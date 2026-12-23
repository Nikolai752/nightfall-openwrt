"""Read-only authenticated Cudy LuCI client (experimental nonce/RSA flow).

Protocol reference: usersaynoso/ha-cudy-router, custom_components/cudy_router/router.py,
newer LuCI nonce/RSA authentication. RE3000 firmware compatibility is unverified.
No legacy password submissions, alternate hosts, or administrative writes.
"""
import base64
import hashlib
import hmac
import http.client
import ipaddress
import json
import re
import socket
import ssl
import threading
import time
from html.parser import HTMLParser
from http.cookies import CookieError, SimpleCookie
from email.utils import parsedate_to_datetime
from urllib.parse import urlencode, urljoin, urlsplit


_PRIVATE = tuple(ipaddress.ip_network(n) for n in ('10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16'))
_LOGIN = '/cgi-bin/luci'
_LOGIN_PATHS = ('/', _LOGIN, _LOGIN + '/', _LOGIN + '/admin', _LOGIN + '/admin/')
_LOGIN_DESTINATIONS = _LOGIN_PATHS + (_LOGIN + '/admin/panel', _LOGIN + '/admin/panel/')
_FORM_PATHS = _LOGIN_PATHS[1:]
_CHALLENGE = _LOGIN + '/admin/login'
_TABLE = _LOGIN + '/admin/network/devices/devlist?detail=1'
_COOKIE_NAMES = ('sysauth_https', 'sysauth')
_HTTP_COOKIE_NAMES = ('sysauth_http', 'sysauth')
_RESPONSE_LIMIT = 512 * 1024
_SOCKET_TIMEOUT = 5
_TOTAL_TIMEOUT = 30
_COOKIE_TTL = 300
_REDIRECTS = (301, 302, 303, 307, 308)
_HEX = re.compile(r'[0-9a-fA-F]+\Z')
_TOKEN = re.compile(r'[A-Za-z0-9_.=~+/-]{1,256}\Z')
_CODES = {'invalid_address', 'invalid_interface', 'invalid_mode', 'invalid_pin', 'invalid_password', 'tls_untrusted', 'pin_mismatch',
          'timeout', 'network', 'response_limit', 'redirect', 'unsupported', 'auth_failed',
          'no_clients', 'dependency_missing'}


class CudyError(Exception):
    """Stable non-secret error code only."""

    def __init__(self, code):
        self.code = code if code in _CODES else 'network'
        super().__init__(self.code)


def _address(value):
    try:
        if not isinstance(value, str):
            raise ValueError()
        ip = ipaddress.IPv4Address(value)
        if str(ip) != value or not any(ip in net for net in _PRIVATE):
            raise ValueError()
        return value
    except ValueError:
        raise CudyError('invalid_address') from None


def _pin(value):
    if value is None:
        return None
    if not isinstance(value, str) or not re.fullmatch(r'(?:[a-fA-F0-9]{64}|(?:[a-fA-F0-9]{2}:){31}[a-fA-F0-9]{2})', value):
        raise CudyError('invalid_pin')
    return bytes.fromhex(value.replace(':', ''))


def _remaining(deadline):
    remaining = deadline - time.monotonic()
    if remaining <= 0:
        raise CudyError('timeout')
    return min(_SOCKET_TIMEOUT, remaining)


def _destination(path, location, allowed):
    """Never allow absolute, scheme-relative, encoded or unlisted destinations."""
    if not isinstance(location, str) or not location or len(location) > 160 or not re.fullmatch(r'[A-Za-z0-9_/-]+', location):
        raise CudyError('redirect')
    parts = urlsplit(location)
    if parts.scheme or parts.netloc or location.startswith('//'):
        raise CudyError('redirect')
    result = urljoin(path, location)
    if result not in allowed:
        raise CudyError('redirect')
    return result


class _Forms(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.forms = []
        self.current = None
        self.password = False

    def handle_starttag(self, tag, attrs):
        keys = [k for k, _ in attrs]
        a = dict(attrs)
        if tag == 'form':
            if self.current is not None or len(self.forms) >= 32:
                raise CudyError('unsupported')
            self.current = {'action': a.get('action') or '', 'method': a.get('method') or '',
                            'fields': {}, 'invalid': len(keys) != len(set(keys))}
        if tag == 'input' and a.get('name') == 'luci_password':
            self.password = True
        if tag == 'input' and self.current is not None:
            name = a.get('name')
            if name in ('_csrf', 'luci_username', 'luci_password'):
                if name in self.current['fields'] or len(keys) != len(set(keys)):
                    self.current['invalid'] = True
                self.current['fields'][name] = a.get('value') or ''

    def handle_endtag(self, tag):
        if tag == 'form' and self.current is not None:
            self.forms.append(self.current)
            self.current = None


def _forms(body):
    p = _Forms()
    try:
        p.feed(body)
        p.close()
    except (ValueError, AssertionError, RecursionError):
        raise CudyError('unsupported') from None
    return p


def _login_form(body, page):
    parsed = _forms(body)
    candidates = [f for f in parsed.forms if 'luci_password' in f['fields']]
    if len(candidates) != 1:
        raise CudyError('unsupported')
    form = candidates[0]
    fields = form['fields']
    csrf = fields.get('_csrf')
    if form['invalid'] or form['method'].lower() != 'post' or 'luci_username' not in fields or not csrf or not _TOKEN.fullmatch(csrf):
        raise CudyError('unsupported')
    if form['action']:
        action = _destination(page, form['action'], _FORM_PATHS)
    elif page in _FORM_PATHS:
        action = page
    else:
        raise CudyError('unsupported')
    return action, csrf


def _challenge(data, require_nonce=False):
    """Strictly parse only the published modern RSA challenge."""
    try:
        from cryptography.exceptions import UnsupportedAlgorithm
        from cryptography.hazmat.primitives import serialization
        from cryptography.hazmat.primitives.asymmetric import rsa
    except ImportError:
        raise CudyError('dependency_missing') from None
    try:
        def unique_object(pairs):
            obj = {}
            for k, v in pairs:
                if k in obj:
                    raise ValueError()
                obj[k] = v
            return obj

        if len(data) > 32768:
            raise ValueError()
        challenge = json.loads(data, object_pairs_hook=unique_object)
        if not isinstance(challenge, dict):
            raise ValueError()
        salt, key = challenge['salt'], challenge['key']
        nonce = challenge.get('nonce')
        rounds = challenge['kdfiter']
        if isinstance(rounds, str) and re.fullmatch(r'[0-9]{1,7}', rounds):
            rounds = int(rounds)
        if type(rounds) is not int or not 0 <= rounds <= 1_000_000:
            raise ValueError()
        if not isinstance(salt, str) or not 2 <= len(salt) <= 128 or len(salt) % 2 or not _HEX.fullmatch(salt):
            raise ValueError()
        if (require_nonce or 'nonce' in challenge) and (not isinstance(nonce, str) or not 8 <= len(nonce) <= 256 or not _TOKEN.fullmatch(nonce)):
            raise ValueError()
        if not isinstance(key, str) or not 32 <= len(key) <= 8192:
            raise ValueError()
        pem = base64.b64decode(key, validate=True)
        public = serialization.load_pem_public_key(pem)
        if not isinstance(public, rsa.RSAPublicKey) or not 2048 <= public.key_size <= 4096:
            raise ValueError()
        spki = public.public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)
        return public, hashlib.sha256(spki).digest(), salt, nonce, rounds
    except (KeyError, ValueError, TypeError, UnicodeError, RecursionError, UnsupportedAlgorithm):
        raise CudyError('unsupported') from None


def _challenge_response(data, password, auth_pin=None, require_nonce=False):
    """Encrypt only a modern challenge proof, never the raw password."""
    public, fingerprint, salt, nonce, rounds = _challenge(data, require_nonce)
    if require_nonce and (auth_pin is None or not hmac.compare_digest(fingerprint, auth_pin)):
        raise CudyError('pin_mismatch')
    try:
        from cryptography.hazmat.primitives import hashes
        from cryptography.hazmat.primitives.asymmetric import padding
        if rounds:
            first = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), bytes.fromhex(salt), rounds, 32).hex()
        else:
            first = hashlib.sha256((password + salt).encode('utf-8')).hexdigest()
        if nonce is not None:
            proof = hashlib.sha256((first + nonce).encode('utf-8')).hexdigest()
        else:
            # The published modern challenge may omit nonce and request both
            # hashes. Never fall back to this branch when a nonce is present
            # (even if it is malformed), or submit the password itself.
            second = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'),
                                         bytes.fromhex(salt), 1_000_000, 32).hex()
            proof = first + ':' + second
        proof = proof.encode('ascii')
        encrypted = public.encrypt(proof, padding.OAEP(mgf=padding.MGF1(hashes.SHA256()),
                                                       algorithm=hashes.SHA256(), label=None))
        return base64.b64encode(encrypted).decode('ascii')
    except (ValueError, TypeError, UnicodeError):
        raise CudyError('unsupported') from None


class _LoginMarker(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.password = False

    def handle_starttag(self, tag, attrs):
        if tag == 'input' and ('name', 'luci_password') in attrs:
            self.password = True


def _looks_like_login(body):
    parser = _LoginMarker()
    try:
        parser.feed(body)
        parser.close()
    except (ValueError, AssertionError, RecursionError):
        raise CudyError('unsupported') from None
    return parser.password


class _BoundConnection(http.client.HTTPConnection):
    """Fixed numeric destination; bind the verified LAN interface before TCP."""

    def __init__(self, address, interface, context, timeout):
        super().__init__(address, 443 if context is not None else 80, timeout=timeout)
        self._lan_interface = interface
        self._lan_context = context

    def connect(self):
        raw = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        try:
            raw.settimeout(self.timeout)
            try:
                raw.setsockopt(socket.SOL_SOCKET, socket.SO_BINDTODEVICE,
                               self._lan_interface.encode('ascii') + b'\0')
            except (OSError, AttributeError):
                raise CudyError('invalid_interface') from None
            raw.connect((self.host, self.port))
            self.sock = self._lan_context.wrap_socket(raw, server_hostname=self.host) if self._lan_context else raw
        except BaseException:
            raw.close()
            raise


class CudySession:
    """One process-local authenticated session for a single fixed private IPv4.

    HTTP-LAN must be explicitly opted into after the owner independently checks
    the RSA SPKI pin: this authenticates the login key, NOT the HTTP channel.
    Cleartext cookies and client data remain visible to the LAN.
    The immutable destination/interface/mode and short-lived process-local cookie
    avoid repeated RSA logins; every new login validates the configured SPKI.
    """

    def __init__(self, address, cert_sha256=None, *, interface=None,
                 mode='https', auth_key_sha256=None):
        self._initialize(address, interface, mode, cert_sha256, auth_key_sha256)

    def _initialize(self, address, interface, mode, cert_sha256, auth_key_sha256, *, inspect_only=False):
        self._address = _address(address)
        if not isinstance(interface, str) or not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_.:-]{0,14}', interface):
            raise CudyError('invalid_interface')
        self._interface = interface
        if mode not in ('https', 'http-lan'):
            raise CudyError('invalid_mode')
        self._mode = mode
        self._auth_pin = None
        self._pin = None
        self._context = None
        self._origin = ('https://' if mode == 'https' else 'http://') + self.address
        if mode == 'http-lan':
            if cert_sha256 is not None:
                raise CudyError('invalid_pin')
            if not inspect_only:
                if not isinstance(auth_key_sha256, str) or not re.fullmatch(r'[0-9a-fA-F]{64}', auth_key_sha256):
                    raise CudyError('invalid_pin')
                self._auth_pin = bytes.fromhex(auth_key_sha256)
            self.clear()
            return
        if auth_key_sha256 is not None or inspect_only:
            raise CudyError('invalid_pin')
        self._pin = _pin(cert_sha256)
        try:
            self._context = ssl.create_default_context()
            self._context.minimum_version = ssl.TLSVersion.TLSv1_2
            if self._pin is not None:
                # A separately verified exact leaf fingerprint is the trust
                # anchor instead of the CA chain/IP SAN. Verify on every
                # connection before writing *any* HTTP data.
                self._context.check_hostname = False
                self._context.verify_mode = ssl.CERT_NONE
        except (ssl.SSLError, OSError, ValueError):
            raise CudyError('tls_untrusted') from None
        self.clear()

    @property
    def address(self):
        return self._address

    @property
    def interface(self):
        return self._interface

    @property
    def mode(self):
        return self._mode

    def clear(self):
        self._cookie = None
        self._cookie_until = 0

    def _remember_cookie(self, headers):
        found = {}
        names = _HTTP_COOKIE_NAMES if self.mode == 'http-lan' else _COOKIE_NAMES
        for name, value in headers:
            if name.lower() != 'set-cookie':
                continue
            if len(value) > 4096:
                raise CudyError('response_limit')
            try:
                cookies = SimpleCookie(value)
            except (ValueError, TypeError, CookieError):
                raise CudyError('unsupported') from None
            for key in names:
                if key not in cookies:
                    continue
                m = cookies[key]
                if key in found or m['domain'] not in ('', self.address) or m['path'] not in ('', '/', _LOGIN, _LOGIN + '/'):
                    raise CudyError('unsupported')
                if m.value and not _TOKEN.fullmatch(m.value):
                    raise CudyError('unsupported')
                ttl = _COOKIE_TTL
                if m['max-age']:
                    if not re.fullmatch(r'-?[0-9]{1,9}', m['max-age']):
                        raise CudyError('unsupported')
                    ttl = min(ttl, int(m['max-age']))
                elif m['expires']:
                    try:
                        expire = parsedate_to_datetime(m['expires'])
                        if expire.tzinfo is None:
                            raise ValueError()
                        ttl = min(ttl, expire.timestamp() - time.time())
                    except (ValueError, OverflowError, TypeError):
                        raise CudyError('unsupported') from None
                found[key] = (m.value, ttl) if m.value and ttl > 0 else None
        for key in names:
            if key in found:
                if found[key] is None:
                    self.clear()
                else:
                    since = time.monotonic() + found[key][1]
                    # Do not let a GET refresh extend the local cache beyond
                    # the original short lifetime; a new login starts clear.
                    if self._cookie and self._cookie_until:
                        since = min(since, self._cookie_until)
                    self._cookie = (key, found[key][0])
                    self._cookie_until = since
                return

    def _request(self, method, path, deadline, fields=None, referer=None, ajax=False, cookies=True):
        conn = None
        timer = None
        try:
            if path not in _LOGIN_DESTINATIONS + (_CHALLENGE, _TABLE):
                raise CudyError('redirect')
            conn = _BoundConnection(self.address, self.interface, self._context,
                                         timeout=_remaining(deadline))
            conn.connect()
            sock = conn.sock
            if self._pin is not None:
                peer = sock.getpeercert(binary_form=True)
                if not peer or not hmac.compare_digest(hashlib.sha256(peer).digest(), self._pin):
                    raise CudyError('pin_mismatch')
            # Bound a response even if a peer drips headers/body data slowly.
            def abort():
                try:
                    sock.shutdown(socket.SHUT_RDWR)
                except OSError:
                    pass

            remaining = deadline - time.monotonic()
            if remaining <= 0:
                raise CudyError('timeout')
            timer = threading.Timer(remaining, abort)
            timer.daemon = True
            timer.start()
            sock.settimeout(_remaining(deadline))
            headers = {'Accept': 'application/json' if ajax else 'text/html',
                       'Accept-Encoding': 'identity', 'Connection': 'close',
                       'User-Agent': 'Nightfall-Cudy/1'}
            if referer:
                headers['Referer'] = self._origin + referer
            if fields is not None:
                headers['Origin'] = self._origin
                headers['Content-Type'] = 'application/x-www-form-urlencoded'
            if ajax:
                headers['X-Requested-With'] = 'XMLHttpRequest'
            if cookies and self._cookie and time.monotonic() < self._cookie_until:
                headers['Cookie'] = '='.join(self._cookie)
            body = urlencode(fields).encode('ascii') if fields is not None else None
            conn.request(method, path, body=body, headers=headers)
            response = conn.getresponse()
            hdr = response.getheaders()
            status = response.status
            if sum(len(k) + len(v) for k, v in hdr) > 65536:
                raise CudyError('response_limit')
            lengths = [v for k, v in hdr if k.lower() == 'content-length']
            if lengths and (len(lengths) != 1 or not lengths[0].isdigit() or len(lengths[0]) > 8 or int(lengths[0]) > _RESPONSE_LIMIT):
                raise CudyError('response_limit')
            encoding = response.getheader('Content-Encoding', 'identity').lower()
            if encoding not in ('', 'identity'):
                raise CudyError('unsupported')
            data = bytearray()
            while True:
                _remaining(deadline)
                more = response.read1(min(8192, _RESPONSE_LIMIT + 1 - len(data)))
                if not more:
                    break
                data.extend(more)
                if len(data) > _RESPONSE_LIMIT:
                    raise CudyError('response_limit')
            if lengths and len(data) != int(lengths[0]):
                raise CudyError('network')
            if deadline <= time.monotonic():
                raise CudyError('timeout')
            if cookies:
                self._remember_cookie(hdr)
            locations = [v for k, v in hdr if k.lower() == 'location']
            if len(locations) > 1:
                raise CudyError('redirect')
            try:
                decoded = data.decode('utf-8')
            except UnicodeError:
                raise CudyError('unsupported') from None
            return status, locations[0] if locations else None, decoded
        except CudyError:
            raise
        except (ssl.SSLCertVerificationError, ssl.SSLError):
            raise CudyError('tls_untrusted') from None
        except (TimeoutError, socket.timeout):
            raise CudyError('timeout') from None
        except (OSError, http.client.HTTPException, ValueError):
            raise CudyError('timeout' if deadline <= time.monotonic() else 'network') from None
        finally:
            if timer:
                timer.cancel()
            if conn:
                conn.close()

    def _fetch_challenge(self, deadline, *, cookies=True):
        page = _LOGIN + '/'
        status, location, body = self._request('GET', page, deadline, cookies=cookies)
        for _ in range(2):
            if status not in _REDIRECTS:
                break
            page = _destination(page, location, _LOGIN_PATHS)
            status, location, body = self._request('GET', page, deadline, cookies=cookies)
        if status in _REDIRECTS:
            raise CudyError('redirect')
        if status not in (200, 403):
            raise CudyError('unsupported')
        action, csrf = _login_form(body, page)
        status, location, data = self._request('POST', _CHALLENGE, deadline,
                                               {'username': 'admin'}, page, ajax=True, cookies=cookies)
        if status in _REDIRECTS:
            raise CudyError('redirect')
        if status != 200:
            raise CudyError('unsupported')
        return action, csrf, page, data

    @staticmethod
    def inspect_http_key(address, *, interface):
        """Read only the public challenge; no password or session cookie is sent."""
        session = CudySession.__new__(CudySession)
        session._initialize(address, interface, 'http-lan', None, None, inspect_only=True)
        try:
            _, _, _, data = session._fetch_challenge(time.monotonic() + _TOTAL_TIMEOUT, cookies=False)
            _, fingerprint, _, _, _ = _challenge(data, require_nonce=True)
            return fingerprint.hex()
        finally:
            session.clear()

    def _login(self, password, deadline):
        if self.mode == 'http-lan' and self._auth_pin is None:
            raise CudyError('invalid_pin')
        action, csrf, page, data = self._fetch_challenge(deadline)
        encrypted = _challenge_response(data, password, self._auth_pin, require_nonce=self.mode == 'http-lan')
        status, location, result = self._request('POST', action, deadline, {
            '_csrf': csrf, 'zonename': 'UTC', 'timeclock': str(int(time.time())),
            'luci_language': 'en', 'luci_username': 'admin', 'luci_password': encrypted
        }, page)
        if status in _REDIRECTS:
            if status not in (302, 303):
                raise CudyError('redirect')
            _destination(action, location, _LOGIN_DESTINATIONS)
            # Do not follow the redirect, or resubmit secret form fields.
        elif status != 200 or _looks_like_login(result):
            raise CudyError('auth_failed')
        if self._cookie is None:
            raise CudyError('auth_failed')

    def _get_table(self, deadline):
        status, location, body = self._request('GET', _TABLE, deadline, referer=_LOGIN + '/admin/panel')
        if status in _REDIRECTS:
            _destination(_TABLE, location, _LOGIN_DESTINATIONS)
            return None
        if status in (401, 403):
            return None
        if status != 200:
            raise CudyError('unsupported')
        if _looks_like_login(body):
            return None
        return body

    def read_table(self, password):
        """Return bounded device-page HTML in process memory, or raise CudyError.

        Caller must canonicalize the table and must never persist or expose this HTML.
        """
        try:
            if not isinstance(password, str) or not password or len(password.encode('utf-8')) > 1024 or '\x00' in password:
                raise CudyError('invalid_password')
        except UnicodeError:
            raise CudyError('invalid_password') from None
        deadline = time.monotonic() + _TOTAL_TIMEOUT
        try:
            if self._cookie and time.monotonic() < self._cookie_until:
                table = self._get_table(deadline)
                if table is not None:
                    return table
            self.clear()
            self._login(password, deadline)
            table = self._get_table(deadline)
            if table is None:
                raise CudyError('auth_failed')
            return table
        except CudyError as error:
            if error.code != 'no_clients':
                self.clear()
            raise
        finally:
            # Password is owned by the caller; never save it to this object.
            password = None


def inspect_http_key(address, *, interface):
    return CudySession.inspect_http_key(address, interface=interface)
