"""On-link-only Cudy worker. No configuration edits, proxy, stateful router actions or traffic inputs."""
import ipaddress
import json
import os
import re
import select
import signal
import subprocess
import sys
import tempfile
import threading
import time

from settings import MAX_REQUEST, PARSE_DETAILS, PRIVATE, Settings, safe_rows, validate_config
from table import TableError, parse_table

PERIOD = 60
PATH = '/usr/sbin:/usr/bin:/sbin:/bin'
NETDEV = re.compile(r'[A-Za-z0-9_][A-Za-z0-9_.:-]{0,14}\Z')
ERRORS = {
    'invalid_address': 'config', 'invalid_pin': 'config', 'invalid_password': 'config',
    'invalid_interface': 'config', 'invalid_mode': 'config',
    'tls_untrusted': 'tls', 'pin_mismatch': 'pin', 'timeout': 'timeout', 'network': 'network',
    'response_limit': 'parse', 'redirect': 'unsupported', 'unsupported': 'unsupported',
    'auth_failed': 'auth', 'no_clients': 'parse', 'dependency_missing': 'unavailable',
}
# Wrong credentials, unsupported forms and changed certificates require the owner's attention.
# In particular, do not loop through passwords, endpoints or login methods on a failed attempt.
LATCH = {'auth', 'pin', 'tls', 'unsupported', 'config', 'unavailable'}


class LinkError(ValueError):
    pass


def output(args, limit=65536):
    """Run only caller-supplied fixed local tools; bound time and memory, even on failure."""
    env = {'PATH': PATH, 'LC_ALL': 'C'}
    try:
        proc = subprocess.Popen(args, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                                stderr=subprocess.DEVNULL, env=env, close_fds=True)
    except OSError:
        raise LinkError() from None
    data = bytearray()
    deadline = time.monotonic() + 4
    try:
        fd = proc.stdout.fileno()
        while len(data) <= limit:
            remain = deadline - time.monotonic()
            if remain <= 0 or not select.select([fd], [], [], remain)[0]:
                raise LinkError()
            chunk = os.read(fd, min(8192, limit + 1 - len(data)))
            if not chunk:
                if proc.wait(timeout=max(0.01, deadline-time.monotonic())) != 0:
                    raise LinkError()
                return data.decode('utf-8')
            data.extend(chunk)
        raise LinkError()
    except (OSError, UnicodeError, subprocess.SubprocessError):
        raise LinkError() from None
    finally:
        if proc.poll() is None:
            proc.kill()
        proc.wait()
        proc.stdout.close()


def lan_device(value, run=output):
    """Require private numeric unicast *and* current directly attached route, never WAN/VPN/policy default."""
    try:
        ip = ipaddress.IPv4Address(value)
        if str(ip) != value or not any(ip in prefix for prefix in PRIVATE):
            raise LinkError()
        lan = json.loads(run(['ubus', '-S', 'call', 'network.interface.lan', 'status']))
        dev = lan.get('l3_device')
        if lan.get('up') is not True or not isinstance(dev, str) or not NETDEV.fullmatch(dev):
            raise LinkError()
        addrs = lan.get('ipv4-address')
        if not isinstance(addrs, list) or not 1 <= len(addrs) <= 64:
            raise LinkError()
        sources = set()
        for row in addrs:
            if not isinstance(row, dict) or type(row.get('mask')) is not int or not 1 <= row['mask'] <= 32:
                raise LinkError()
            iface = ipaddress.IPv4Interface(str(row['address']) + '/' + str(row['mask']))
            if ip == iface.ip:  # no self access, even if there is another matching prefix
                raise LinkError()
            if ip in iface.network and (iface.network.prefixlen >= 31 or
                    ip not in (iface.network.network_address, iface.network.broadcast_address)):
                sources.add(str(iface.ip))
        if not sources:
            raise LinkError()
        route = run(['ip', '-4', 'route', 'get', value]).splitlines()[0].split()
        if (route[0] != value or route.count('dev') != 1 or route[route.index('dev')+1] != dev or
                'via' in route or route.count('src') != 1 or route[route.index('src')+1] not in sources):
            raise LinkError()
        return dev
    except (ValueError, KeyError, TypeError, IndexError, AttributeError):
        raise LinkError() from None


def write_cache(settings, result):
    """Private RAM cache. Only normalized fields passed by Worker may be published."""
    settings.directory(settings.cache_dir, create=True)
    fd, tmp = tempfile.mkstemp(prefix='.snapshot-', dir=settings.cache_dir)
    try:
        os.fchmod(fd, 0o600)
        with os.fdopen(fd, 'w', encoding='utf-8') as out:
            fd = -1
            json.dump(result, out, ensure_ascii=False, separators=(',', ':'))
            out.write('\n')
        os.replace(tmp, settings.cache)
    finally:
        if fd >= 0:
            os.close(fd)
        try:
            os.unlink(tmp)
        except FileNotFoundError:
            pass


def identity(st):
    return st.st_dev, st.st_ino, st.st_mtime_ns, st.st_size


def new_session(config, interface):
    from transport import CudySession
    return CudySession(config['address'], config.get('cert_sha256') or None, interface=interface,
                       mode=config.get('mode', 'https'), auth_key_sha256=config.get('auth_key_sha256') or None)


class Worker:
    def __init__(self, settings, route=lan_device, session=new_session, now=time.time):
        self.settings, self.route, self.factory, self.now = settings, route, session, now
        self.generation = self.peer = self.session = self.blocked = None
        self.observed = self.failures = 0

    def forget(self):
        if self.session is not None:
            self.session.clear()
        self.session = self.peer = None

    def publish(self, result):
        # Serialize just the final cache publication with disable/reconfigure,
        # not the network request. A pending old poll cannot disclose retired rows.
        try:
            with self.settings.locked():
                st = self.settings.credentials.lstat()
                if self.generation != identity(st):
                    return
                write_cache(self.settings, result)
        except (FileNotFoundError, BlockingIOError):
            pass

    def once(self):
        try:
            values, st = self.settings.read_file(self.settings.credentials, MAX_REQUEST)
            config = validate_config(values, stored=True)
        except FileNotFoundError:
            self.forget()
            return None
        except Exception:
            self.forget()
            return 900  # never contact anything using invalid or non-private configuration
        gen = identity(st)
        if gen != self.generation:
            self.forget()
            self.generation, self.blocked, self.observed, self.failures = gen, None, 0, 0
        if self.blocked:
            return 900
        detail = None
        try:
            interface = self.route(config['address'])
            if self.peer != interface or self.session is None:
                self.forget()
                self.session = self.factory(config, interface)
                self.peer = interface
            table = self.session.read_table(config['password'])
            rows = safe_rows(parse_table(table), config)
        except (ImportError, ModuleNotFoundError):
            code = 'unavailable'
        except LinkError:
            self.forget()  # do not reuse an old interface/session if LAN is reconfigured
            code = 'network'
        except TableError as exc:
            code = 'parse'
            reason = getattr(exc, 'reason', None)
            detail = reason if type(reason) is str and reason in PARSE_DETAILS else 'table_shape'
        except Exception as exc:
            transport_code = getattr(exc, 'code', None)
            code = ERRORS.get(transport_code, 'worker_error') if type(transport_code) is str else 'worker_error'
            if transport_code == 'response_limit':
                detail = 'http_limit'
            elif transport_code == 'no_clients':
                detail = 'empty_response'
        else:
            observed = int(self.now())
            self.publish({'state': 'ok', 'observed': observed, 'rows': rows})
            self.observed, self.failures = observed, 0
            return PERIOD if config.get('mode', 'https') == 'https' else 2 * PERIOD
        self.failures = min(self.failures + 1, 5)
        if code in LATCH:
            self.blocked = code
            self.forget()
        result = {'state': 'stale' if self.observed else 'error', 'error': code}
        if code == 'parse' and detail in PARSE_DETAILS:
            result['detail'] = detail
        if self.observed:
            result['observed'] = self.observed
        self.publish(result)
        return 900 if self.blocked else min(900, PERIOD * 2 ** (self.failures - 1))


def main():
    if len(sys.argv) != 1 or os.geteuid() != 0:
        return 1
    os.umask(0o077)
    stop = threading.Event()
    for sig in (signal.SIGTERM, signal.SIGINT):
        signal.signal(sig, lambda *_: stop.set())
    worker = Worker(Settings())
    try:
        while not stop.is_set():
            try:
                delay = worker.once()
            except Exception:
                delay = 300  # never emit exceptions: an underlying library may include private data
            if delay is None:
                break
            stop.wait(delay)
    finally:
        worker.forget()
    return 0


if __name__ == '__main__':
    sys.exit(main())
