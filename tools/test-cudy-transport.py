#!/usr/bin/env python3
"""Exercise the actual Cudy client against loopback-only synthetic TLS fixtures."""
import base64
import datetime
import hashlib
import importlib.util
import ipaddress
import json
import pathlib
import socket
import ssl
import sys
import tempfile
import time
import threading
import unittest
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from unittest.mock import patch
from urllib.parse import parse_qs

sys.dont_write_bytecode = True
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.x509.oid import NameOID

root = pathlib.Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('transport', root / 'luci-app-nightfall-monitor/root/usr/libexec/nightfall-cudy/transport.py')
transport = importlib.util.module_from_spec(spec)
spec.loader.exec_module(transport)
ADDRESS = '192.168.99.17'
PASSWORD = 'synthetic-only-fixture-password'
LAN = 'fixture-lan'
LOGIN = '/cgi-bin/luci/'
CHALLENGE = '/cgi-bin/luci/admin/login'
TABLE = '/cgi-bin/luci/admin/network/devices/devlist?detail=1'
FORM = ('<html><form method="post" action="/cgi-bin/luci/">'
        '<input type="hidden" name="_csrf" value="fixturecsrf">'
        '<input name="luci_username"><input name="luci_password" type="hidden">'
        '<input type="password" id="luci_password2"></form></html>')
PAGE = '<html><body><table><tr><th>IP</th><th>MAC</th></tr><tr><td>192.168.99.21</td><td>02:aa:bb:cc:dd:ee</td></tr></table></body></html>'
TOKEN = 'synthetic_session_token_123'
SALT = '11223344556677889900aabbccddeeff'
NONCE = 'fixture-per-attempt-nonce'


class Fixture:
    def __init__(self, mode):
        self.mode = mode
        self.calls = []
        self.proofs = []
        self.key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        self.public = base64.b64encode(self.key.public_key().public_bytes(
            serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo)).decode()
        self.expire = False
        self.login_count = 0


@contextmanager
def router(mode='normal', cert_ip=ADDRESS, native_http=False):
    fixture = Fixture(mode)
    cookie_name = 'sysauth_http' if native_http else 'sysauth_https'

    class Handler(BaseHTTPRequestHandler):
        protocol_version = 'HTTP/1.1'

        def log_message(self, *args):
            pass

        def respond(self, status, text='', headers=()):
            data = text.encode('utf-8')
            self.send_response(status)
            for k, v in headers:
                self.send_header(k, v)
            self.send_header('Content-Length', str(len(data)))
            self.send_header('Connection', 'close')
            self.end_headers()
            try:
                self.wfile.write(data)
            except (BrokenPipeError, ConnectionResetError, ssl.SSLError):
                # The client correctly terminates oversized/untrusted replies.
                pass

        def do_GET(self):
            fixture.calls.append(('GET', self.path, self.headers.get('Cookie')))
            if self.path == LOGIN:
                if fixture.mode == 'slow':
                    time.sleep(0.35)
                    return self.respond(200, FORM)
                if fixture.mode == 'external_redirect':
                    return self.respond(302, headers=(('Location', 'https://other.invalid/cgi-bin/luci/'),))
                if fixture.mode == 'relative_redirect':
                    return self.respond(302, headers=(('Location', '/cgi-bin/luci/admin/'),))
                if fixture.mode == 'form_external':
                    return self.respond(200, FORM.replace('action="/cgi-bin/luci/"', 'action="https://other.invalid/"'))
                if fixture.mode == 'form_duplicate':
                    return self.respond(200, FORM.replace('</form>', '<input name="_csrf" value="second"></form>'))
                if fixture.mode == 'inspection_cookie':
                    return self.respond(403, FORM, headers=(('Set-Cookie',cookie_name+'=synthetic_inspection; Path=/'),))
                return self.respond(403, FORM)
            if self.path == '/cgi-bin/luci/admin/':
                return self.respond(200, FORM)
            if self.path == TABLE:
                if fixture.expire:
                    fixture.expire = False
                    return self.respond(403)
                if self.headers.get('Cookie') != cookie_name + '=' + TOKEN:
                    return self.respond(403)
                if fixture.mode == 'table_redirect':
                    return self.respond(307, headers=(('Location', '//other.invalid/capture'),))
                if fixture.mode == 'oversize':
                    return self.respond(200, 'x' * (transport._RESPONSE_LIMIT + 1))
                if fixture.mode == 'login_in_table':
                    return self.respond(200, FORM)
                return self.respond(200, PAGE)
            return self.respond(404)

        def do_POST(self):
            fixture.calls.append(('POST', self.path, self.headers.get('Cookie')))
            data = parse_qs(self.rfile.read(int(self.headers['Content-Length'])).decode(), keep_blank_values=True)
            if self.path == CHALLENGE:
                if data != {'username': ['admin']}:
                    return self.respond(400)
                if fixture.mode == 'challenge_redirect':
                    return self.respond(302, headers=(('Location', 'https://other.invalid/'),))
                payload = {'salt': SALT, 'key': fixture.public, 'kdfiter': 1000, 'nonce': NONCE}
                if fixture.mode == 'bad_rounds':
                    payload['kdfiter'] = 1_000_001
                elif fixture.mode == 'no_nonce':
                    payload.pop('nonce')
                elif fixture.mode == 'invalid_nonce':
                    payload['nonce'] = ''
                elif fixture.mode == 'zero_kdf':
                    payload['kdfiter'] = 0
                return self.respond(200, json.dumps(payload))
            if self.path == LOGIN:
                fixture.login_count += 1
                try:
                    if set(data) != {'_csrf','zonename','timeclock','luci_language','luci_username','luci_password'}:
                        return self.respond(400)
                    if data['_csrf'] != ['fixturecsrf'] or data['luci_username'] != ['admin']:
                        return self.respond(400)
                    encrypted = base64.b64decode(data['luci_password'][0], validate=True)
                    proof = fixture.key.decrypt(encrypted, padding.OAEP(
                        mgf=padding.MGF1(hashes.SHA256()), algorithm=hashes.SHA256(), label=None)).decode()
                    first = hashlib.sha256((PASSWORD + SALT).encode()).hexdigest() if fixture.mode == 'zero_kdf' else \
                        hashlib.pbkdf2_hmac('sha256', PASSWORD.encode(), bytes.fromhex(SALT), 1000, 32).hex()
                    expected = first + ':' + hashlib.pbkdf2_hmac('sha256', PASSWORD.encode(), bytes.fromhex(SALT), 1_000_000, 32).hex() \
                        if fixture.mode == 'no_nonce' else hashlib.sha256((first + NONCE).encode()).hexdigest()
                    fixture.proofs.append(proof == expected and proof != PASSWORD)
                    if not fixture.proofs[-1] or fixture.mode == 'auth_fail':
                        return self.respond(403)
                except (ValueError, KeyError, TypeError):
                    return self.respond(403)
                if fixture.mode == 'post_redirect':
                    return self.respond(307, headers=(('Location', '/cgi-bin/luci/admin/'),))
                if fixture.mode == 'post_external':
                    return self.respond(302, headers=(('Location', 'https://other.invalid/leak'),))
                return self.respond(302, headers=(('Location', '/cgi-bin/luci/admin/panel'),
                    ('Set-Cookie', cookie_name+'=' + TOKEN + ('; Secure' if not native_http else '') + '; HttpOnly; Path=/cgi-bin/luci')))
            return self.respond(404)

    with tempfile.TemporaryDirectory(prefix='nf-cudy-tls-') as tmp:
        tmp = pathlib.Path(tmp)
        key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, 'Synthetic fixture')])
        now = datetime.datetime.now(datetime.timezone.utc)
        cert = (x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key())
                .serial_number(x509.random_serial_number()).not_valid_before(now - datetime.timedelta(days=1))
                .not_valid_after(now + datetime.timedelta(days=1))
                .add_extension(x509.BasicConstraints(ca=True, path_length=None), critical=True)
                .add_extension(x509.SubjectAlternativeName([x509.IPAddress(ipaddress.ip_address(cert_ip))]), critical=False)
                .sign(key, hashes.SHA256()))
        cert_file = tmp / 'cert.pem'
        cert_file.write_bytes(cert.public_bytes(serialization.Encoding.PEM))
        key_file = tmp / 'key.pem'
        key_file.write_bytes(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8,
                                               serialization.NoEncryption()))
        ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        ctx.load_cert_chain(cert_file, key_file)
        server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        if not native_http:
            server.socket = ctx.wrap_socket(server.socket, server_side=True)
        def handle_error(request, client_address):
            if not isinstance(sys.exc_info()[1], (BrokenPipeError, ConnectionResetError, ssl.SSLError)):
                raise sys.exc_info()[1]
        server.handle_error = handle_error
        worker = threading.Thread(target=server.serve_forever, kwargs={'poll_interval':0.02}, daemon=True)
        worker.start()
        actual_connect, actual_set = socket.socket.connect, socket.socket.setsockopt
        bound = set()
        connects = []

        def bind(sock, level, option, value, *args):
            if level == socket.SOL_SOCKET and option == socket.SO_BINDTODEVICE:
                assert value == LAN.encode() + b'\x00'
                if fixture.mode == 'bind_error':
                    raise PermissionError()
                bound.add(sock)
                return
            return actual_set(sock, level, option, value, *args)

        def connect(sock, address):
            assert address == (ADDRESS, 80 if native_http else 443), 'only fixed selected destination permitted'
            assert sock in bound, 'LAN binding must occur before TCP'
            connects.append(address)
            return actual_connect(sock, ('127.0.0.1', server.server_port))

        try:
            # Patch only TCP destination and interface binding. TLS, requests,
            # response parsing, crypto, and redirects are the actual code.
            with patch.object(socket.socket, 'setsockopt', bind), patch.object(socket.socket, 'connect', connect):
                yield fixture, cert.fingerprint(hashes.SHA256()).hex(), cert_file, connects
        finally:
            server.shutdown()
            server.server_close()
            worker.join(timeout=2)


class TransportTests(unittest.TestCase):
    def assert_code(self, code, function):
        with self.assertRaises(transport.CudyError) as err:
            function()
        self.assertEqual(err.exception.code, code)
        self.assertEqual(str(err.exception), code)

    def test_authenticated_sequence_and_expiry(self):
        with router() as (r, pin, _, connects):
            s = transport.CudySession(ADDRESS, pin, interface=LAN)
            self.assertEqual(s.read_table(PASSWORD), PAGE)
            self.assertEqual(r.calls, [('GET',LOGIN,None), ('POST',CHALLENGE,None), ('POST',LOGIN,None),
                                       ('GET',TABLE,'sysauth_https='+TOKEN)])
            self.assertEqual(r.proofs, [True])
            self.assertEqual(len(connects), 4)
            self.assertEqual(s.read_table(PASSWORD), PAGE)
            self.assertEqual(r.login_count, 1)
            r.expire = True
            self.assertEqual(s.read_table(PASSWORD), PAGE)
            self.assertEqual(r.login_count, 2)
            s.clear()
            self.assertIsNone(s._cookie)

    def test_alternate_documented_branches(self):
        for mode in ('relative_redirect', 'no_nonce', 'zero_kdf'):
            with self.subTest(mode=mode), router(mode) as (r, pin, _, _):
                self.assertEqual(transport.CudySession(ADDRESS, pin, interface=LAN).read_table(PASSWORD), PAGE)
                self.assertEqual(r.proofs, [True])
                self.assertEqual(r.login_count, 1)

    def test_pin_and_untrusted_ca_pre_http(self):
        with router() as (r, pin, _, _):
            self.assert_code('pin_mismatch', lambda: transport.CudySession(ADDRESS, '00'*32, interface=LAN).read_table(PASSWORD))
            self.assert_code('tls_untrusted', lambda: transport.CudySession(ADDRESS, interface=LAN).read_table(PASSWORD))
            self.assertEqual(r.calls, [])

    def test_ca_and_ip_san(self):
        factory = ssl.create_default_context
        for ip, expect in ((ADDRESS, None), ('192.168.99.18', 'tls_untrusted')):
            with router(cert_ip=ip) as (r, _, cert_file, _):
                with patch.object(ssl, 'create_default_context', lambda: factory(cafile=str(cert_file))):
                    action = lambda: transport.CudySession(ADDRESS, interface=LAN).read_table(PASSWORD)
                    if expect:
                        self.assert_code(expect, action)
                        self.assertEqual(r.calls, [])
                    else:
                        self.assertEqual(action(), PAGE)

    def test_failure_paths_no_retry_or_unsafe_redirect(self):
        cases = [('external_redirect','redirect',0), ('form_external','redirect',0),
                 ('form_duplicate','unsupported',0), ('challenge_redirect','redirect',0),
                 ('bad_rounds','unsupported',0), ('invalid_nonce','unsupported',0),
                 ('auth_fail','auth_failed',1), ('post_redirect','redirect',1),
                 ('post_external','redirect',1), ('table_redirect','redirect',1),
                 ('login_in_table','auth_failed',1), ('oversize','response_limit',1),
                 ('bind_error','invalid_interface',0)]
        for mode, code, count in cases:
            with self.subTest(mode=mode), router(mode) as (r, pin, _, connects):
                s = transport.CudySession(ADDRESS, pin, interface=LAN)
                self.assert_code(code, lambda: s.read_table(PASSWORD))
                self.assertEqual(r.login_count, count)
                self.assertIsNone(s._cookie)
                if mode == 'external_redirect':
                    self.assertEqual(r.calls, [('GET', LOGIN, None)])
                if mode == 'bind_error':
                    self.assertEqual(connects, [])

    def test_deadline_and_cookie_hard_expiry(self):
        with router('slow') as (r, pin, _, _):
            s = transport.CudySession(ADDRESS, pin, interface=LAN)
            with patch.object(transport, '_TOTAL_TIMEOUT', 0.1):
                self.assert_code('timeout', lambda: s.read_table(PASSWORD))
            self.assertEqual(r.login_count, 0)
        s = transport.CudySession(ADDRESS, '00'*32, interface=LAN)
        header = [('Set-Cookie','sysauth_https=synthetic_session; Path=/cgi-bin/luci')]
        with patch.object(transport.time, 'monotonic', return_value=100):
            s._remember_cookie(header)
            self.assertEqual(s._cookie_until, 400)
        with patch.object(transport.time, 'monotonic', return_value=300):
            s._remember_cookie(header)
            self.assertEqual(s._cookie_until, 400)

    def test_native_http_inspect_pin_and_cookie_cache(self):
        with router('inspection_cookie', native_http=True) as (r, _, _, _):
            pin = transport.inspect_http_key(ADDRESS, interface=LAN)
            expected = hashlib.sha256(r.key.public_key().public_bytes(
                serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)).hexdigest()
            self.assertEqual(pin, expected)
            self.assertEqual(r.calls, [('GET', LOGIN, None), ('POST', CHALLENGE, None)])
            self.assertEqual(r.login_count, 0)
        with router(native_http=True) as (r, _, _, _):
            pin = transport.CudySession.inspect_http_key(ADDRESS, interface=LAN)
            s = transport.CudySession(ADDRESS, interface=LAN, mode='http-lan', auth_key_sha256=pin)
            r.calls.clear()
            self.assertEqual(s.read_table(PASSWORD), PAGE)
            self.assertEqual(r.proofs, [True])
            self.assertEqual(r.calls, [('GET',LOGIN,None), ('POST',CHALLENGE,None), ('POST',LOGIN,None),
                                       ('GET',TABLE,'sysauth_http='+TOKEN)])
            self.assertEqual(s.read_table(PASSWORD), PAGE)
            self.assertEqual(r.login_count, 1)
            # If the key changes at a new login, no proof or credentials are
            # submitted. Expired cookie causes exactly one new challenge.
            r.expire = True
            r.key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
            r.public = base64.b64encode(r.key.public_key().public_bytes(
                serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo)).decode()
            self.assert_code('pin_mismatch', lambda: s.read_table(PASSWORD))
            self.assertEqual(r.login_count, 1)
            self.assertIsNone(s._cookie)

    def test_native_http_blocked_flows(self):
        for mode, code in [('no_nonce','unsupported'), ('invalid_nonce','unsupported'),
                           ('form_external','redirect'), ('external_redirect','redirect'),
                           ('challenge_redirect','redirect'), ('bad_rounds','unsupported')]:
            with self.subTest(mode=mode), router(mode, native_http=True) as (r, _, _, _):
                pin = hashlib.sha256(r.key.public_key().public_bytes(
                    serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)).hexdigest()
                s = transport.CudySession(ADDRESS, interface=LAN, mode='http-lan', auth_key_sha256=pin)
                self.assert_code(code, lambda: s.read_table(PASSWORD))
                self.assertEqual(r.login_count, 0)
        with router(native_http=True) as (r, _, _, _):
            s = transport.CudySession(ADDRESS, interface=LAN, mode='http-lan', auth_key_sha256='00'*32)
            self.assert_code('pin_mismatch', lambda: s.read_table(PASSWORD))
            self.assertEqual(r.calls, [('GET',LOGIN,None),('POST',CHALLENGE,None)])
            self.assertEqual(r.login_count, 0)
        with router('no_nonce', native_http=True) as (r, _, _, _):
            self.assert_code('unsupported', lambda: transport.inspect_http_key(ADDRESS, interface=LAN))
            self.assertEqual(r.login_count, 0)

    def test_input_validation(self):
        for address in ('127.0.0.1','169.254.1.1','100.64.1.2','8.8.8.8','192.168.99.17:443','https://192.168.99.17','192.168.099.17'):
            self.assert_code('invalid_address', lambda: transport.CudySession(address, interface=LAN))
        self.assert_code('invalid_pin', lambda: transport.CudySession(ADDRESS, 'bad', interface=LAN))
        for interface in (None, '', '-bad', 'lan;bad', 'longer-than-15-chars'):
            self.assert_code('invalid_interface', lambda: transport.CudySession(ADDRESS, interface=interface))
        self.assert_code('invalid_mode', lambda: transport.CudySession(ADDRESS, interface=LAN, mode='http'))
        self.assert_code('invalid_pin', lambda: transport.CudySession(ADDRESS, interface=LAN, mode='http-lan'))
        self.assert_code('invalid_pin', lambda: transport.CudySession(ADDRESS, '00'*32, interface=LAN, mode='http-lan', auth_key_sha256='01'*32))
        self.assert_code('invalid_pin', lambda: transport.CudySession(ADDRESS, interface=LAN, auth_key_sha256='01'*32))
        s = transport.CudySession(ADDRESS, interface=LAN)
        for password in ('', 'x'*1025, '\x00', None):
            self.assert_code('invalid_password', lambda: s.read_table(password))


if __name__ == '__main__':
    unittest.main()
