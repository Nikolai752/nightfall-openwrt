#!/usr/bin/env python3
"""Isolated worker/route/cache/expiry checks: no device, credential store or external network."""
import contextlib
import io
import importlib.util
import json
import os
from pathlib import Path
import stat
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] /
        'luci-app-nightfall-monitor/root/usr/libexec/nightfall-cudy'))
from key import main as key_main
from settings import Settings, rpc, validate_config
from worker import LinkError, Worker, lan_device
from table import TableError


ADDR = '192.168.89.42'
MAC = '02:00:00:00:00:09'
TABLE = '<table><tr><th>Device name</th><th>IP</th><th>MAC</th></tr><tr>' + ''.join(
    '<td>' + x + '</td>' for x in ('1', 'Test tablet Wi-Fi 5 GHz', '192.0.2.9', MAC,
                                    '-61 dBm', '0 Kbit/s', '00:01:02')) + '</tr></table>'
EMPTY = '<table><tr><th>Device name</th><th>IP</th><th>MAC</th></tr></table>'
LAN = {'up': True, 'l3_device': 'br-lan.test', 'ipv4-address': [{'address': '192.168.89.1', 'mask': 24}]}
ROUTE = ADDR + ' dev br-lan.test src 192.168.89.1 uid 0\n   cache\n'
PRIVATE_TEST_PASSWORD = 'not-an-account-credential/synthetic'


class RemoteError(Exception):
    code = 'auth_failed'


class Mock:
    def __init__(self):
        self.payload = TABLE
        self.reads = 0
        self.cleared = 0

    def read_table(self, password):
        self.reads += 1
        self.asserted = password == PRIVATE_TEST_PASSWORD
        if isinstance(self.payload, Exception):
            raise self.payload
        return self.payload

    def clear(self):
        self.cleared += 1


class WorkerTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.base = Path(self.tmp.name)
        self.time = 1900000000
        self.settings = Settings(self.base / 'settings', self.base / 'cache', owner=os.getuid(),
                                 clock=lambda: self.time, controller=lambda _: True)
        self.settings.directory(self.settings.config_dir, create=True)
        self.settings.save(validate_config({'address': ADDR, 'password': PRIVATE_TEST_PASSWORD}))
        self.mock = Mock()
        self.bindings = []
        self.route = lambda _: 'br-lan.test'
        def factory(config, dev):
            self.bindings.append((dev, config['mode']))
            return self.mock
        self.worker = Worker(self.settings, lambda a: self.route(a), factory, lambda: self.time)

    def test_inventory_and_no_secret_cache(self):
        self.assertEqual(self.worker.once(), 60)
        out = self.settings.status()
        self.assertEqual(out['state'], 'ok')
        self.assertTrue(self.mock.asserted)
        self.assertEqual([(r['mac'],r['band'],r['rssi']) for r in out['rows']], [(MAC,'5g',-61)])
        self.assertNotIn(PRIVATE_TEST_PASSWORD, self.settings.cache.read_text())
        self.assertNotIn('<table>', self.settings.cache.read_text())
        self.assertEqual(stat.S_IMODE(self.settings.cache.stat().st_mode), 0o600)
        self.assertEqual(stat.S_IMODE(self.settings.cache_dir.stat().st_mode), 0o700)
        self.mock.payload = EMPTY
        self.assertEqual(self.worker.once(), 60)
        self.assertEqual(self.settings.status()['rows'], [])
        self.assertEqual(self.bindings, [('br-lan.test','https')])

    def test_transient_and_rejected_auth(self):
        self.worker.once()
        self.mock.payload = RemoteError('never export the response, cookie or ' + PRIVATE_TEST_PASSWORD)
        self.assertEqual(self.worker.once(), 900)
        out = self.settings.status()
        self.assertEqual(out['state'], 'stale')
        self.assertEqual(out['error'], 'auth')
        self.assertFalse(out.get('rows'))
        self.assertNotIn(PRIVATE_TEST_PASSWORD, self.settings.cache.read_text())
        self.assertEqual(self.worker.once(),900)
        self.assertEqual(self.mock.reads,2)  # latch, no further attempts until reconfiguration
        self.time += 3600
        self.assertFalse(self.settings.status().get('rows'))

    def test_parse_reasons_to_rpc(self):
        for reason in ('table_size','table_shape','row_format','identity_conflict','empty_response',
                       PRIVATE_TEST_PASSWORD,'<html>private response</html>',None,42,[]):
            with self.subTest(reason=reason):
                # Explicitly exercise the parser/worker exception contract. We
                # set .reason independently so a malformed/older parser
                # instance cannot inject anything into the cache or RPC.
                err = TableError('table_shape')
                err.reason = reason
                with patch('worker.parse_table', side_effect=err):
                    self.worker.once()
                expected = reason if type(reason) is str and reason in {
                    'table_size','table_shape','row_format','identity_conflict','empty_response'} else 'table_shape'
                out = rpc(self.settings, 'status', b'{}')
                self.assertEqual((out['state'],out['error'],out['detail']),('error','parse',expected))
                self.assertNotIn('rows',out)
                for data in (json.dumps(out),self.settings.cache.read_text()):
                    self.assertNotIn(PRIVATE_TEST_PASSWORD,data)
                    self.assertNotIn('<html>',data)
        self.mock.payload = TABLE
        self.assertEqual(self.worker.once(),60)
        good=rpc(self.settings,'status',b'{}'); self.assertEqual(good['state'],'ok'); self.assertNotIn('detail',good)
        for code,detail in (('response_limit','http_limit'),('no_clients','empty_response')):
            err=RuntimeError(PRIVATE_TEST_PASSWORD); err.code=code; self.mock.payload=err
            self.worker.once()
            out=rpc(self.settings,'status',b'{}')
            self.assertEqual((out['state'],out['error'],out['detail']),('stale','parse',detail))
            self.assertNotIn('rows',out); self.assertNotIn(PRIVATE_TEST_PASSWORD,json.dumps(out))
        self.mock.payload = RemoteError(PRIVATE_TEST_PASSWORD)
        self.worker.once(); out=rpc(self.settings,'status',b'{}')
        self.assertEqual(out['error'],'auth'); self.assertNotIn('detail',out)

    def test_parser_payload_reasons_through_worker(self):
        data_row=TABLE.split('</tr>',1)[1].removesuffix('</table>')
        fixtures = [('', 'empty_response'),
                    ('～'*50000, 'table_size'),
                    ('<div>'+PRIVATE_TEST_PASSWORD+'</div>', 'table_shape'),
                    (TABLE.replace('</table>','<tr><td>'+PRIVATE_TEST_PASSWORD+'</td></tr></table>'), 'row_format'),
                    (TABLE.replace('</table>',data_row.replace('-61 dBm','-62 dBm')+'</table>'), 'identity_conflict')]
        for markup,reason in fixtures:
            with self.subTest(reason=reason):
                self.mock.payload=markup
                self.worker.once()
                out=rpc(self.settings,'status',b'{}')
                self.assertEqual((out['state'],out['error'],out['detail']),('error','parse',reason))
                self.assertNotIn(PRIVATE_TEST_PASSWORD,json.dumps(out))
                self.assertNotIn(PRIVATE_TEST_PASSWORD,self.settings.cache.read_text())
                self.assertNotIn('rows',out)

    def test_reconfigure_discards_pending_parse_detail(self):
        self.worker.once()
        def changed(_):
            response=rpc(self.settings,'configure',json.dumps({'address':ADDR,'password':'new synthetic password'}).encode())
            self.assertTrue(response['ok']); self.assertEqual(response['state'],'waiting')
            err=RuntimeError(PRIVATE_TEST_PASSWORD); err.code='response_limit'
            raise err
        self.mock.read_table=changed
        self.worker.once()
        self.assertFalse(self.settings.cache.exists())
        out=rpc(self.settings,'status',b'{}')
        self.assertEqual(out['state'],'waiting'); self.assertNotIn('detail',out); self.assertNotIn('observed',out)

    def test_address_change_or_deletion_discards_in_flight_response(self):
        def changed(_):
            self.settings.remove_file(self.settings.credentials)
            return TABLE
        self.mock.read_table = changed
        self.worker.once()
        self.assertFalse(self.settings.cache.exists())
        self.assertIsNone(self.worker.once())

    def test_invalid_and_offlink_do_not_send(self):
        self.route = lambda _: (_ for _ in ()).throw(LinkError())
        self.assertEqual(self.worker.once(),60)
        self.assertEqual(self.worker.once(),120)
        self.assertEqual(self.mock.reads,0)
        self.settings.credentials.chmod(0o644)
        self.assertEqual(self.worker.once(),900)
        self.assertFalse(self.bindings)

    def test_http_separate_flag_and_cadence(self):
        self.settings.save(validate_config({'address':ADDR, 'mode':'http-lan',
            'auth_key_sha256':'ab'*32, 'password':PRIVATE_TEST_PASSWORD, 'accept_http':True}))
        self.assertEqual(self.worker.once(),120)
        self.assertEqual(self.bindings, [('br-lan.test','http-lan')])

    def test_route_scope_and_no_self_access(self):
        def test(addr=ADDR,lan=LAN,route=ROUTE):
            return lan_device(addr, lambda args: json.dumps(lan) if args[0]=='ubus' else route)
        self.assertEqual(test(),'br-lan.test')
        for addr in ('192.168.89.0','192.168.89.255','192.168.89.1','192.168.90.10',
                     '127.0.0.1','203.0.113.8','link.test','192.168.89.42:443','10.0.0.1/9'):
            with self.subTest(addr=addr), self.assertRaises(LinkError):
                test(addr=addr)
        for r in ('', 'local '+ADDR+' dev lo src '+ADDR, ADDR+' via 192.168.89.1 dev br-lan.test src 192.168.89.1',
                  ADDR+' dev wg0 src 192.168.89.1',ADDR+' dev br-lan.test src 10.1.1.1'):
            with self.subTest(r=r), self.assertRaises(LinkError):
                test(route=r)
        with self.assertRaises(LinkError):
            test(lan=dict(LAN,up=False))

    def test_settings_to_authenticated_loopback_to_visible_rows(self):
        # Exercise the actual service boundary, worker, authorized HTTP client,
        # parser and status together. Only OpenWrt topology, procd and the
        # physical network endpoint are substituted by the loopback fixture.
        path = Path(__file__).with_name('test-cudy-transport.py')
        spec = importlib.util.spec_from_file_location('nf_transport_fixture', path)
        fixture = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(fixture)
        stock = Path(__file__).with_name('fixtures').joinpath('cudy-re3000-stock-2533.html').read_text(encoding='utf-8')
        fixture.PAGE = stock
        for native_http in (False, True):
            with self.subTest(native_http=native_http), fixture.router(native_http=native_http) as (repeater, leaf, _, connects):
                fixture.PAGE = stock
                opts = {'address':fixture.ADDRESS, 'password':fixture.PASSWORD}
                if native_http:
                    pin = fixture.transport.inspect_http_key(fixture.ADDRESS, interface=fixture.LAN)
                    opts.update(mode='http-lan', accept_http=True, auth_key_sha256=pin)
                else:
                    opts['cert_sha256'] = leaf
                response = rpc(self.settings, 'configure', json.dumps(opts).encode())
                self.assertTrue(response['ok'])
                self.assertEqual(response['state'], 'waiting')
                service = Worker(self.settings, route=lambda a: fixture.LAN, now=lambda: self.time)
                self.assertEqual(service.once(), 120 if native_http else 60)
                visible = rpc(self.settings, 'status', b'{}')
                self.assertEqual(visible['state'], 'ok')
                names = ('Планшет', 'Phone', 'Test-TV', '测试终端', 'Guest')
                self.assertEqual([(r['name'], r['mac'], r['ip'], r['band'], r['rssi'], r['seconds'])
                                  for r in visible['rows']],
                                 [(name, f'02:00:00:00:00:{21+i}', f'192.0.2.{21+i}', '5g', -60-i, 61+i)
                                  for i,name in enumerate(names)])
                self.assertTrue(repeater.proofs and all(repeater.proofs))
                self.assertEqual(repeater.login_count, 1)
                self.assertTrue(connects)
                for secret in (fixture.PASSWORD, fixture.TOKEN, fixture.NONCE, 'SYNTHETIC_IGNORED_FIELD',
                               'example_editor_field', 'Редактор', '<td>'):
                    self.assertNotIn(secret, json.dumps(visible, ensure_ascii=False))
                    self.assertNotIn(secret, self.settings.cache.read_text())
                # Five rows in the original stock template succeeded. The owner then
                # observed the same NAME IPv4 pair twice in one mobile-only cell;
                # same hostnames across distinct clients are routine. Exercise the
                # complete service boundary, not just a parser example.
                fixture.PAGE = Path(__file__).with_name('fixtures').joinpath(
                    'cudy-re3000-stock-2533-mobile-pairs.html').read_text(encoding='utf-8')
                self.assertEqual(service.once(), 120 if native_http else 60)
                seven = rpc(self.settings, 'status', b'{}')
                self.assertEqual(seven['state'], 'ok')
                self.assertNotIn('error', seven)
                self.assertEqual([(r['name'],r['ip'],r['mac'],r['band'],r['rssi'],r['seconds'])
                                  for r in seven['rows']],
                    [(name,f'192.0.2.{41+i}',f'02:CA:00:00:00:0{i+1}',band,signal,seconds)
                     for i,(name,band,signal,seconds) in enumerate((
                        ('Планшет тест','5g',-51,121),('Laptop A','5g',-55,86522),
                        ('Guest','5g',-67,123),('Guest','2g',-69,124),('Music Box','2g',-73,125),
                        ('Guest','2g',-55,126),('Guest','5g',-55,127)))])
                self.assertEqual(repeater.login_count, 1)
                # Change only the second IPv4 occurrence in one mobile name cell,
                # leaving the designated IP/MAC cell untouched. Never publish the
                # first address, the last address, or a stale active row on conflict.
                fixture.PAGE = fixture.PAGE.replace(
                    '192.0.2.41</span><br><span>Планшет тест</span><br><span>192.0.2.41',
                    '192.0.2.41</span><br><span>Планшет тест</span><br><span>192.0.2.211', 1)
                service.once()
                conflict = rpc(self.settings, 'status', b'{}')
                self.assertEqual((conflict['state'],conflict['error'],conflict['detail']),
                                 ('stale','parse','identity_conflict'))
                self.assertNotIn('rows', conflict)
                for secret in (fixture.PASSWORD,fixture.TOKEN,fixture.NONCE,'SYNTHETIC_IGNORED_FIELD'):
                    self.assertNotIn(secret, json.dumps(seven))
                    self.assertNotIn(secret, json.dumps(conflict))
                    self.assertNotIn(secret, self.settings.cache.read_text())
                # The stock worker requests English; the authenticated page may differ
                # from the device owner's browser. This fixture has two possible text
                # labels but exactly one primary MAC/IP per client; no explicit band.
                english_page = Path(__file__).with_name('fixtures').joinpath(
                    'cudy-re3000-stock-2533-english-worker.html').read_text(encoding='utf-8')
                fixture.PAGE = english_page
                self.assertEqual(service.once(), 120 if native_http else 60)
                # Browser data arrives with transport metadata after the gateway's
                # normal ACL check. It must see exactly the same inventory as SSH.
                http_envelope = json.dumps({'ubus_rpc_session':'c9'*16}).encode()
                english = rpc(self.settings, 'status', http_envelope)
                self.assertEqual(english,rpc(self.settings, 'status', b'{}'))
                self.assertNotIn('c9'*16, json.dumps(english))
                self.assertNotIn('c9'*16, self.settings.cache.read_text())
                expected_names = ('Example A','Example B','Guest','Guest','Example E','Guest','Guest')
                self.assertEqual(english['state'], 'ok')
                self.assertEqual([(r['name'],r['ip'],r['mac'],r['band'],r['rssi'],r['seconds'])
                                  for r in english['rows']],
                    [(name,f'192.0.2.{61+i}',f'02:BC:00:00:00:{i+1:02X}','',None,181+i)
                     for i,name in enumerate(expected_names)])
                self.assertEqual(repeater.login_count, 1)
                # Same IPv4 for two distinct hardware identities still invalidates the batch.
                fixture.PAGE = english_page.replace('192.0.2.62','192.0.2.61')
                service.once()
                bad_owner = rpc(self.settings, 'status', b'{}')
                self.assertEqual((bad_owner['state'],bad_owner['error'],bad_owner['detail']),
                                 ('stale','parse','identity_conflict'))
                self.assertNotIn('rows',bad_owner)
                # Go through the same authenticated transport and real parser,
                # then the read-only RPC, using malformed/oversize loopback replies.
                fixture.PAGE = TABLE.replace('</table>', '<tr><td>'+fixture.PASSWORD+'</td></tr></table>')
                service.once()
                malformed = rpc(self.settings, 'status', b'{}')
                self.assertEqual((malformed['state'],malformed['error'],malformed['detail']),('stale','parse','row_format'))
                self.assertNotIn('rows',malformed)
                repeater.mode = 'oversize'
                service.once()
                overlimit = rpc(self.settings, 'status', b'{}')
                self.assertEqual((overlimit['state'],overlimit['error'],overlimit['detail']),('stale','parse','http_limit'))
                for secret in (fixture.PASSWORD,fixture.TOKEN,fixture.NONCE):
                    self.assertNotIn(secret,json.dumps(malformed))
                    self.assertNotIn(secret,json.dumps(overlimit))
                    self.assertNotIn(secret,self.settings.cache.read_text())
                self.assertEqual(rpc(self.settings, 'disable', b'{}')['state'], 'disabled')
                self.assertIsNone(service.once())
                self.assertFalse(self.settings.cache.exists())

    def test_candidate_key_never_accepts_credentials(self):
        seen = []
        def inspect(address, *, interface):
            seen.append((address, interface))
            return 'ab'*32
        with contextlib.redirect_stdout(io.StringIO()) as capture:
            self.assertEqual(key_main([ADDR], route=lambda _: 'br-lan.test', inspect=inspect),0)
        self.assertEqual(seen,[(ADDR,'br-lan.test')])
        self.assertIn('Compare independently',capture.getvalue())
        self.assertNotIn(PRIVATE_TEST_PASSWORD,capture.getvalue())
        self.assertEqual(key_main([ADDR,'secret'],route=lambda _: 'bad',inspect=inspect),2)


if __name__ == '__main__':
    unittest.main()
