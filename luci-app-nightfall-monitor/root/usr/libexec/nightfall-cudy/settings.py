#!/usr/bin/env python3
"""Local Cudy configuration boundary. Never return credentials or raw process output."""
import sys
try:
    import contextlib
    import fcntl
    import getpass
    import ipaddress
    import json
    import os
    import re
    import stat
    import subprocess
    import tempfile
    import time
    import warnings
    from pathlib import Path
except (ImportError, OSError):
    # Python may be installed without the optional OpenWrt stdlib packages.
    print('{"ok":false,"state":"error","enabled":false,"error":"unavailable"}')
    sys.exit(0)


MAX_REQUEST = 8192
MAX_CACHE = 128 * 1024
PRIVATE = tuple(ipaddress.IPv4Network(x) for x in ('10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16'))
SAFE_ERRORS = frozenset(('auth', 'network', 'tls', 'pin', 'timeout', 'parse', 'unsupported',
                         'http', 'unavailable', 'config', 'stopped', 'worker_error'))
PARSE_DETAILS = frozenset(('http_limit', 'table_size', 'table_shape', 'row_format',
                           'identity_conflict', 'empty_response'))
MAC = re.compile(r'(?:[0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}\Z')
PIN = re.compile(r'[0-9a-fA-F]{64}\Z')
NAME_UNSAFE = re.compile(r'[\x00-\x1f\x7f-\x9f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff<>&"\'`]')


class Invalid(Exception):
    pass


def require(ok):
    if not ok:
        raise Invalid()


def pairs(items):
    obj = {}
    for key, value in items:
        require(key not in obj)
        obj[key] = value
    return obj


def reject_constant(_):
    raise Invalid()


def parse_json(raw):
    return json.loads(raw.decode('utf-8'), object_pairs_hook=pairs, parse_constant=reject_constant)


def validate_config(data, stored=False):
    fields = {'address', 'password', 'cert_sha256', 'mode', 'auth_key_sha256'}
    require(type(data) is dict and {'address', 'password'} <= data.keys() <= (fields if stored else fields | {'accept_http'}))
    address, password, pin = data['address'], data['password'], data.get('cert_sha256', '')
    mode, key = data.get('mode', 'https'), data.get('auth_key_sha256', '')
    confirm = data.get('accept_http', False)
    require(all(type(v) is str for v in (address, password, pin, mode, key)) and type(confirm) is bool)
    ip = ipaddress.IPv4Address(address)
    require(str(ip) == address and any(ip in net for net in PRIVATE) and ip.packed[-1] not in (0, 255))
    require(1 <= len(password) <= 256 and not any(ord(c) < 32 or ord(c) == 127 for c in password))
    if mode == 'https':
        require((not pin or PIN.fullmatch(pin)) and not key and not confirm)
    elif mode == 'http-lan':
        # Authorization is a write-only acknowledgement. Existing credentials
        # persist the selected mode and pinned key, never the consent field.
        require(not pin and PIN.fullmatch(key) and (stored or confirm is True))
    else:
        raise Invalid()
    password.encode('utf-8')
    return {'address': address, 'password': password, 'cert_sha256': pin.lower(),
            'mode': mode, 'auth_key_sha256': key.lower()}


def safe_rows(rows, config):
    require(type(rows) is list and 0 <= len(rows) <= 128)
    result, macs, ips = [], set(), set()
    for row in rows:
        require(type(row) is dict and set(row) == {'mac', 'ip', 'name', 'band', 'rssi', 'seconds'})
        mac, ip, name, band, rssi, seconds = (row[k] for k in ('mac', 'ip', 'name', 'band', 'rssi', 'seconds'))
        require(type(mac) is str and MAC.fullmatch(mac))
        mac = mac.upper()
        require(not int(mac[:2], 16) & 1 and mac != '00:00:00:00:00:00' and mac not in macs)
        require(type(ip) is str)
        if ip:
            addr = ipaddress.IPv4Address(ip)
            require(str(addr) == ip and 0 < addr.packed[0] < 224 and ip not in ips)
        require(type(name) is str and len(name) <= 80 and not NAME_UNSAFE.search(name))
        name.encode('utf-8')
        password = config['password']
        require(name != password and (len(password) < 8 or password not in name))
        for fingerprint in (config['cert_sha256'], config['auth_key_sha256']):
            require(not fingerprint or fingerprint.lower() not in name.lower())
        require(type(band) is str and band in ('', '2g', '5g', '6g'))
        require(rssi is None or (type(rssi) is int and -127 <= rssi <= -1 and bool(band)))
        require(seconds is None or type(seconds) is int and 0 <= seconds <= 366 * 86400)
        result.append({'mac': mac, 'ip': ip, 'name': name, 'band': band, 'rssi': rssi, 'seconds': seconds})
        macs.add(mac)
        if ip:
            ips.add(ip)
    return result


def safe_error(state, enabled, code):
    return {'ok': False, 'state': state, 'enabled': enabled, 'error': code}


def service(action):
    require(action in ('stop', 'restart', 'enable', 'disable'))
    try:
        return subprocess.run(['/etc/init.d/nightfall-cudy', action], stdin=subprocess.DEVNULL,
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=30,
                              env={'PATH': '/usr/sbin:/usr/bin:/sbin:/bin'}, check=False).returncode == 0
    except (OSError, subprocess.SubprocessError):
        return False


def dependencies():
    try:
        import ssl, http.client, hashlib
        import socket, base64, hmac, threading, html.parser, http.cookies, email.utils, urllib.parse
        from cryptography.exceptions import UnsupportedAlgorithm
        from cryptography.hazmat.primitives import hashes, serialization
        from cryptography.hazmat.primitives.asymmetric import padding, rsa
        return True
    except Exception:
        return False


class Settings:
    def __init__(self, config_dir=Path('/etc/nightfall-cudy-private'), cache_dir=Path('/tmp/nightfall-cudy'),
                 owner=0, controller=service, clock=time.time, dependency_check=dependencies):
        self.config_dir, self.cache_dir = Path(config_dir), Path(cache_dir)
        self.credentials = self.config_dir / 'credentials.json'
        self.cache = self.cache_dir / 'cache.json'
        self.owner, self.controller, self.clock = owner, controller, clock
        self.dependency_check = dependency_check

    def directory(self, path, create=False):
        if create:
            try:
                path.mkdir(mode=0o700)
            except FileExistsError:
                pass
        st = path.lstat()
        require(stat.S_ISDIR(st.st_mode) and st.st_uid == self.owner and stat.S_IMODE(st.st_mode) == 0o700)

    def read_file(self, path, limit):
        self.directory(path.parent)
        fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
        try:
            st = os.fstat(fd)
            require(stat.S_ISREG(st.st_mode) and st.st_uid == self.owner and st.st_nlink == 1 and
                    stat.S_IMODE(st.st_mode) == 0o600 and 0 < st.st_size <= limit)
            with os.fdopen(fd, 'rb', closefd=False) as reader:
                raw = reader.read(limit + 1)
            require(0 < len(raw) <= limit)
            return parse_json(raw), st
        finally:
            os.close(fd)

    def remove_file(self, path, previous=None):
        try:
            self.directory(path.parent)
            if previous is not None:
                cur = path.lstat()
                if (cur.st_dev, cur.st_ino) != (previous.st_dev, previous.st_ino):
                    return
            path.unlink()
        except FileNotFoundError:
            pass

    @contextlib.contextmanager
    def locked(self):
        self.directory(self.config_dir, create=True)
        lock_path = self.config_dir / '.lock'
        fd = os.open(lock_path, os.O_WRONLY | os.O_CREAT | os.O_NOFOLLOW | os.O_NONBLOCK, 0o600)
        try:
            st = os.fstat(fd)
            require(stat.S_ISREG(st.st_mode) and st.st_nlink == 1 and st.st_uid == self.owner and stat.S_IMODE(st.st_mode) == 0o600)
            # Never keep RPC waiting indefinitely due to a competing write.
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
            yield
        finally:
            os.close(fd)

    def save(self, data):
        fd, tmp = tempfile.mkstemp(prefix='.credentials-', dir=self.config_dir)
        try:
            os.fchmod(fd, 0o600)
            with os.fdopen(fd, 'w', encoding='utf-8') as out:
                fd = -1
                json.dump(data, out, ensure_ascii=True, separators=(',', ':'))
                out.write('\n')
                out.flush()
                os.fsync(out.fileno())
            os.replace(tmp, self.credentials)
            dirfd = os.open(self.config_dir, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
            try:
                os.fsync(dirfd)
            finally:
                os.close(dirfd)
        finally:
            if fd >= 0:
                os.close(fd)
            try:
                os.unlink(tmp)
            except FileNotFoundError:
                pass

    def status(self):
        try:
            config = validate_config(self.read_file(self.credentials, MAX_REQUEST)[0], stored=True)
        except FileNotFoundError:
            return {'ok': True, 'state': 'disabled', 'enabled': False}
        except Exception:
            return safe_error('error', False, 'invalid_config')
        out = {'ok': True, 'state': 'waiting', 'enabled': True, 'address': config['address'],
               'mode': config['mode'], 'pinConfigured': bool(config['cert_sha256']),
               'authKeyConfigured': bool(config['auth_key_sha256'])}
        try:
            cache, old = self.read_file(self.cache, MAX_CACHE)
        except FileNotFoundError:
            return out
        except Exception:
            return dict(out, ok=False, state='error', error='invalid_cache')
        try:
            require(type(cache) is dict and set(cache) <= {'state', 'observed', 'error', 'rows', 'detail'} and 'state' in cache)
            state = cache['state']
            require(type(state) is str and state in ('waiting', 'ok', 'stale', 'error'))
            observed, error, rows = cache.get('observed'), cache.get('error'), cache.get('rows', [])
            require(error is None or type(error) is str)
            if 'detail' in cache:
                detail = cache['detail']
                require(error == 'parse' and state in ('error', 'stale') and
                        type(detail) is str and detail in PARSE_DETAILS)
            require(observed is None or type(observed) is int and 0 < observed <= int(self.clock()))
            require(state not in ('ok', 'stale') or observed is not None)
            cleaned = safe_rows(rows, config)
            require(state in ('ok', 'stale') or not cleaned)
            if observed is not None and int(self.clock()) - observed >= 3600:
                self.remove_file(self.cache, old)
                return out
            out['state'] = ('stale' if state in ('ok', 'stale') and int(self.clock()) - observed >= 300 else state)
            out['ok'] = out['state'] != 'error'
            if observed is not None:
                out['observed'] = observed
            if out['state'] == 'ok':
                out['rows'] = cleaned
            if error is not None:
                out['error'] = error if error in SAFE_ERRORS else 'worker_error'
            if 'detail' in cache:
                out['detail'] = detail  # validated exact enum, never exception or response text
            return out
        except Exception:
            return dict(out, ok=False, state='error', error='invalid_cache')

    def configure(self, data):
        try:
            config = validate_config(data)
        except Exception:
            return safe_error('error', self.status()['enabled'], 'invalid_input')
        if not self.dependency_check():
            return safe_error('error', self.status()['enabled'], 'unavailable')
        try:
            with self.locked():
                if not self.controller('stop'):
                    return safe_error('error', self.status()['enabled'], 'stop_failed')
                code = 'settings_failed'
                try:
                    self.remove_file(self.cache)
                    self.save(config)
                    code = 'start_failed'
                    if not self.controller('enable') or not self.controller('restart'):
                        raise Invalid()
                except Exception:
                    # No previous worker remains active after the stop. Fail closed
                    # instead of reporting enabled merely because a file exists.
                    stopped = self.controller('stop')
                    disabled = self.controller('disable')
                    try:
                        self.remove_file(self.credentials)
                        self.remove_file(self.cache)
                    except Exception:
                        code = 'settings_failed'
                    if not stopped or not disabled:
                        code = 'settings_failed'
                    return safe_error('error', False, code)
            # Saving configuration is distinct from knowing whether the worker's
            # first network poll succeeded. Let status report that later.
            return {'ok': True, 'state': 'waiting', 'enabled': True, 'address': config['address'],
                    'mode': config['mode'], 'pinConfigured': bool(config['cert_sha256']),
                    'authKeyConfigured': bool(config['auth_key_sha256'])}
        except Exception:
            return safe_error('error', self.status()['enabled'], 'settings_failed')

    def disable(self):
        try:
            with self.locked():
                stopped = self.controller('stop')
                disabled = self.controller('disable')
                self.remove_file(self.credentials)
                self.remove_file(self.cache)
            if not stopped or not disabled:
                return safe_error('error', False, 'stop_failed')
            return {'ok': True, 'state': 'disabled', 'enabled': False}
        except Exception:
            return safe_error('error', self.status()['enabled'], 'settings_failed')


def rpc(settings, method, raw):
    try:
        require(len(raw) <= MAX_REQUEST)
        data = parse_json(raw) if raw.strip() else {}
        require(type(data) is dict)
        # LuCI/uhttpd adds this transport field after applying the existing
        # ubus ACL. Never use it to authenticate/authorize, log or persist it.
        # All actual method arguments still use the strict allowlists below.
        if 'ubus_rpc_session' in data:
            sid = data.pop('ubus_rpc_session')
            require(type(sid) is str and re.fullmatch(r'[0-9a-f]{32}', sid))
        if method == 'status':
            require(not data)
            return settings.status()
        if method == 'configure':
            return settings.configure(data)
        if method == 'disable':
            require(not data)
            return settings.disable()
        raise Invalid()
    except Exception:
        return safe_error('error', settings.status()['enabled'], 'invalid_input')


def setup(settings):
    # Refuse non-TTY input rather than falling back to an echoed password.
    if not sys.stdin.isatty() or not sys.stderr.isatty():
        return safe_error('error', settings.status()['enabled'], 'tty_required')
    try:
        action = input('Cudy [configure/disable/status]: ').strip().lower()
        if action == 'status':
            return settings.status()
        if action == 'disable':
            return settings.disable()
        require(action == 'configure')
        address = input('Private IPv4 address: ').strip()
        mode = input('Connection mode [https/http-lan] (default https): ').strip().lower() or 'https'
        if mode == 'https':
            pin = input('SHA-256 certificate pin (optional): ').strip()
            key, confirm = '', False
        elif mode == 'http-lan':
            print('WARNING: LAN HTTP is unencrypted. Session cookies and device data may be visible on the local network.', file=sys.stderr)
            print('Use only a trusted LAN. Independently verify the stock login public-key fingerprint before entering it.', file=sys.stderr)
            key = input('Verified login public-key SHA-256 fingerprint: ').strip()
            require(PIN.fullmatch(key))
            require(input('Type I ACCEPT LAN HTTP RISK to continue: ').strip() == 'I ACCEPT LAN HTTP RISK')
            pin, confirm = '', True
        else:
            raise Invalid()
        with warnings.catch_warnings():
            warnings.simplefilter('error', getpass.GetPassWarning)
            password = getpass.getpass('Cudy password (hidden): ')
        return settings.configure({'address': address, 'password': password, 'cert_sha256': pin,
                                   'mode': mode, 'accept_http': confirm, 'auth_key_sha256': key})
    except (Exception, KeyboardInterrupt):
        return safe_error('error', settings.status()['enabled'], 'cancelled')


def main():
    os.umask(0o077)
    if os.geteuid() != 0:
        print(json.dumps(safe_error('error', False, 'root_required')))
        return 1
    settings = Settings()
    try:
        if len(sys.argv) == 3 and sys.argv[1] == 'rpc' and sys.argv[2] in ('status', 'configure', 'disable'):
            result = rpc(settings, sys.argv[2], sys.stdin.buffer.read(MAX_REQUEST + 1))
        elif sys.argv[1:] == ['setup']:
            result = setup(settings)
        else:
            result = safe_error('error', False, 'invalid_input')
    except Exception:
        result = safe_error('error', False, 'settings_failed')
    print(json.dumps(result, ensure_ascii=True, separators=(',', ':')))
    return 0


if __name__ == '__main__':
    sys.exit(main())
