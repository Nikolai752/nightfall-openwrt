#!/usr/bin/env python3
"""Local-only tests for the executable RPC and settings boundary; no service or network calls."""
import importlib.util
import json
import os
import pathlib
import stat
import subprocess
import tempfile
import unittest
import sys

sys.dont_write_bytecode = True
ROOT = pathlib.Path(__file__).resolve().parents[1]
BASE = ROOT / 'luci-app-nightfall-monitor/root/usr/libexec'
SPEC = importlib.util.spec_from_file_location('settings', BASE / 'nightfall-cudy/settings.py')
settings = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(settings)
CONFIG = {'address': '192.168.10.2', 'password': 'synthetic secret', 'cert_sha256': 'a' * 64}
ROW = {'mac': '02:00:00:00:00:01', 'ip': '192.168.10.3', 'name': 'Fixture', 'band': '5g', 'rssi': -60, 'seconds': 12}


class SettingsTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = pathlib.Path(self.tmp.name)
        self.actions = []
        self.now = 1800000000
        self.fail = None
        self.api = settings.Settings(self.root/'private', self.root/'cache', owner=os.getuid(),
                                     controller=self.controller, clock=lambda: self.now,
                                     dependency_check=lambda: True)

    def controller(self, action):
        self.actions.append(action)
        return action != self.fail

    def put(self, value):
        self.api.cache_dir.mkdir(mode=0o700, exist_ok=True)
        self.api.cache.write_text(json.dumps(value))
        self.api.cache.chmod(0o600)

    def configure(self):
        out = self.api.configure(CONFIG)
        self.assertEqual(out, {'ok':True,'state':'waiting','enabled':True,'address':CONFIG['address'],'mode':'https','pinConfigured':True,'authKeyConfigured':False})
        self.assertEqual(self.actions, ['stop','enable','restart'])
        self.assertEqual(stat.S_IMODE(self.api.config_dir.stat().st_mode), 0o700)
        self.assertEqual(stat.S_IMODE(self.api.credentials.stat().st_mode), 0o600)
        self.assertEqual(json.loads(self.api.credentials.read_text()), dict(CONFIG,mode='https',auth_key_sha256=''))
        self.assertNotIn(CONFIG['password'], json.dumps(out))
        self.assertNotIn(CONFIG['cert_sha256'], json.dumps(out))

    def test_api_contract(self):
        self.assertEqual(self.api.status(), {'ok':True,'state':'disabled','enabled':False})
        self.configure()
        self.put({'state':'ok','observed':self.now,'rows':[ROW]})
        self.assertEqual(self.api.status()['rows'], [ROW])
        self.now += 300
        stale = self.api.status()
        self.assertEqual(stale['state'], 'stale'); self.assertNotIn('rows',stale)
        self.now += 3300
        expired = self.api.status()
        self.assertEqual(expired['state'],'waiting'); self.assertNotIn('observed',expired); self.assertFalse(self.api.cache.exists())
        self.put({'state':'ok','observed':self.now,'rows':[ROW]})
        self.assertEqual(self.api.disable(), {'ok':True,'state':'disabled','enabled':False})
        self.assertEqual(self.actions[-2:], ['stop','disable'])
        self.assertFalse(self.api.credentials.exists()); self.assertFalse(self.api.cache.exists())

    def test_invalid_input(self):
        for addr in ('0.0.0.0','127.0.0.1','169.254.1.1','192.0.2.1','192.168.1.0','192.168.1.255','8.8.8.8','239.1.2.3','192.168.1.2:443','192.168.001.2','http://192.168.1.2','::1'):
            self.assertEqual(self.api.configure(dict(CONFIG,address=addr))['error'], 'invalid_input',addr)
        for bad in (dict(CONFIG,password=''),dict(CONFIG,password='x'*257),dict(CONFIG,password='x\n'),dict(CONFIG,password=1),dict(CONFIG,password='\ud800'),dict(CONFIG,cert_sha256='xyz'),dict(CONFIG,cert_sha256=1),dict(CONFIG,extra='x')):
            self.assertEqual(self.api.configure(bad)['error'],'invalid_input')
        self.assertEqual(settings.rpc(self.api,'configure',b'{"address":"192.168.1.2","address":"192.168.1.3"}')['error'],'invalid_input')
        self.assertEqual(settings.rpc(self.api,'status',b'{"x":1}')['error'],'invalid_input')
        self.assertEqual(settings.rpc(self.api,'disable',b'[]')['error'],'invalid_input')
        self.assertEqual(settings.rpc(self.api,'configure',b'x'*9000)['error'],'invalid_input')
        self.assertEqual(self.actions,[])
        self.assertFalse(self.api.credentials.exists())

    def test_luci_transport_context(self):
        # The HTTP/JSON gateway checks the logged-in session's ACL, then injects
        # this RPC transport field. Direct local ubus/SSH does not inject it.
        # An inert synthetic marker is not a credential and grants no permissions.
        ctx = {'ubus_rpc_session': 'da' * 16}
        def call(method,data): return settings.rpc(self.api,method,json.dumps(data).encode())
        def private(result):
            self.assertNotIn(ctx['ubus_rpc_session'],json.dumps(result))
            self.assertNotIn(CONFIG['password'],json.dumps(result))
        private(call('status',ctx))
        self.assertEqual(call('status',ctx),call('status',{}))
        cfg=dict(CONFIG,mode='http-lan',cert_sha256='',auth_key_sha256='e3'*32,accept_http=True)
        result=call('configure',dict(cfg,**ctx));private(result)
        self.assertTrue(result['ok'])
        self.assertNotIn(ctx['ubus_rpc_session'],self.api.credentials.read_text())
        self.put({'state':'ok','observed':self.now,'rows':[ROW]})
        visible=call('status',ctx);private(visible)
        self.assertEqual(visible,call('status',{}))
        self.assertEqual((visible['state'],visible['mode'],visible['rows']),('ok','http-lan',[ROW]))
        self.assertNotIn(ctx['ubus_rpc_session'],self.api.cache.read_text())
        actions=list(self.actions)
        for method,params in [('status',{}),('disable',{}),('configure',cfg)]:
            for value in (None,1,{},[],False,'','x'*32,'a'*31,'a'*33,'a'*32+'\n'):
                self.assertEqual(call(method,dict(params,ubus_rpc_session=value))['error'],'invalid_input')
            self.assertEqual(call(method,dict(params,unexpected=True,**ctx))['error'],'invalid_input')
        duplicate = ('{"ubus_rpc_session":"%s","ubus_rpc_session":"%s"}' % ((ctx['ubus_rpc_session'],)*2)).encode()
        self.assertEqual(settings.rpc(self.api,'status',duplicate)['error'],'invalid_input')
        self.assertEqual(actions,self.actions)
        self.assertEqual(call('disable',ctx),{'ok':True,'state':'disabled','enabled':False})
        self.assertFalse(self.api.credentials.exists())
        self.assertFalse(self.api.cache.exists())

    def test_rpcd_executable_status_with_luci_context(self):
        # Exercise the shipped rpcd shell entry, argv/stdin, Python main and
        # actual private cache. Only absolute router paths, uid & clock are
        # substituted in this temporary root; no services/network or real SIDs.
        self.configure()
        self.put({'state':'ok','observed':self.now,'rows':[ROW]})
        rpc_script=(BASE/'rpcd/nightfall.cudy').read_text()
        shim=self.root/'entry.py'
        shim.write_text('import sys,os\n'
            'sys.path.insert(0,'+repr(str(BASE/'nightfall-cudy'))+')\n'
            'import settings as m\n'
            'S=m.Settings\n'
            'm.Settings=lambda: S(m.Path('+repr(str(self.api.config_dir))+'),m.Path('+
                repr(str(self.api.cache_dir))+'),owner=os.getuid(),clock=lambda:'+str(self.now)+')\n'
            'm.os.geteuid=lambda:0\n'
            'raise SystemExit(m.main())\n')
        harness=self.root/'nightfall.cudy'
        harness.write_text(rpc_script.replace('/etc/nightfall-cudy-private/credentials.json',str(self.api.credentials))
                                     .replace('/usr/libexec/nightfall-cudy/settings.py',str(shim)))
        def invoke(raw):
            p=subprocess.run(['/bin/sh',str(harness),'call','status'],input=raw,
                             capture_output=True,timeout=10,check=True)
            self.assertEqual(p.stderr,b'')
            self.assertNotIn(CONFIG['password'].encode(),p.stdout)
            self.assertNotIn(('ab'*16).encode(),p.stdout)
            return json.loads(p.stdout)
        # Represents post-ACL traffic from the official LuCI/uhttpd gateway.
        browser=invoke(json.dumps({'ubus_rpc_session':'ab'*16}).encode())
        self.assertEqual(browser,invoke(b'{}'))
        self.assertEqual((browser['state'],browser['rows']),('ok',[ROW]))
        self.assertEqual(invoke(b'{"ubus_rpc_session":[],"other":true}')['error'],'invalid_input')
        self.assertEqual(invoke(json.dumps({'ubus_rpc_session':'ab'*16,'other':True}).encode())['error'],'invalid_input')

    def test_explicit_http_mode(self):
        key='b'*64
        valid=dict(CONFIG,mode='http-lan',cert_sha256='',auth_key_sha256=key,accept_http=True)
        for bad in (dict(valid,accept_http=False),dict(valid,accept_http='true'),dict(valid,auth_key_sha256=''),dict(valid,auth_key_sha256='zz'),dict(valid,cert_sha256='a'*64),dict(valid,mode='https'),dict(valid,mode='auto'),dict(valid,mode='HTTP-LAN')):
            self.assertEqual(self.api.configure(bad)['error'],'invalid_input')
        self.assertEqual(self.api.configure({k:v for k,v in valid.items() if k!='accept_http'})['error'],'invalid_input')
        self.assertEqual(self.actions,[])
        out=self.api.configure(valid)
        self.assertTrue(out['ok']); self.assertEqual(out['mode'],'http-lan')
        self.assertTrue(out['authKeyConfigured']); self.assertFalse(out['pinConfigured'])
        self.assertNotIn(key,json.dumps(out)); self.assertNotIn(CONFIG['password'],json.dumps(out))
        stored=json.loads(self.api.credentials.read_text())
        self.assertEqual(stored,{k:v for k,v in valid.items() if k!='accept_http'})
        self.assertEqual(self.api.status(),out)
        self.put({'state':'ok','observed':self.now,'rows':[dict(ROW,name=key)]})
        self.assertEqual(self.api.status()['error'],'invalid_cache')
        stored['accept_http']=True
        self.api.credentials.write_text(json.dumps(stored))
        self.assertEqual(self.api.status()['error'],'invalid_config')
        # Previous HTTPS credentials without mode continue working.
        self.api.credentials.write_text(json.dumps(CONFIG))
        self.api.cache.unlink()
        out=self.api.status(); self.assertTrue(out['ok']); self.assertEqual(out['mode'],'https')
        self.assertTrue(out['pinConfigured']); self.assertFalse(out['authKeyConfigured'])

    def test_rpc_and_lock(self):
        encode=lambda v:json.dumps(v).encode()
        out=settings.rpc(self.api,'configure',encode(CONFIG))
        self.assertTrue(out['ok']); self.assertEqual(out['state'],'waiting')
        self.assertEqual(settings.rpc(self.api,'status',b'{}'),out)
        with self.api.locked():
            denied=settings.rpc(self.api,'configure',encode(dict(CONFIG,password='other secret')))
            self.assertFalse(denied['ok']); self.assertEqual(denied['error'],'settings_failed')
            self.assertEqual(json.loads(self.api.credentials.read_text())['password'],CONFIG['password'])
        self.put({'state':'error','error':'auth'})
        status=settings.rpc(self.api,'status',b'{}')
        self.assertFalse(status['ok']); self.assertNotIn('rows',status)
        self.assertTrue(settings.rpc(self.api,'disable',b'{}')['ok'])

    def test_failure_is_safe(self):
        self.api.dependency_check=lambda:False
        self.assertEqual(self.api.configure(CONFIG)['error'],'unavailable')
        self.assertEqual(self.actions,[])
        self.api.dependency_check=lambda:True
        self.fail='stop'
        self.assertEqual(self.api.configure(CONFIG)['error'],'stop_failed')
        self.assertFalse(self.api.credentials.exists())
        self.fail='restart'
        out=self.api.configure(CONFIG)
        self.assertEqual(out,{'ok':False,'state':'error','enabled':False,'error':'start_failed'})
        self.assertFalse(self.api.credentials.exists())
        self.assertEqual(self.actions[-5:],['stop','enable','restart','stop','disable'])

    def test_cache_sanitized(self):
        self.configure()
        for row in (dict(ROW,name=CONFIG['password']),dict(ROW,name='<b>bad</b>'),dict(ROW,name='\u202eunsafe'),dict(ROW,name='x'*81),dict(ROW,rssi=True),dict(ROW,rssi=0),dict(ROW,mac='03:00:00:00:00:01'),dict(ROW,ip='255.1.2.3'),dict(ROW,seconds=-1),dict(ROW,band=''),dict(ROW,unexpected='x')):
            self.put({'state':'ok','observed':self.now,'rows':[row]})
            out=self.api.status(); self.assertEqual(out['error'],'invalid_cache',row); self.assertNotIn('rows',out)
        self.put({'state':'ok','observed':self.now,'rows':[ROW,ROW]})
        self.assertEqual(self.api.status()['error'],'invalid_cache')
        self.put({'state':'ok','observed':self.now+1,'rows':[ROW]})
        self.assertEqual(self.api.status()['error'],'invalid_cache')
        self.put({'state':'ok','observed':self.now,'rows':[ROW],'password':CONFIG['password']})
        self.assertEqual(self.api.status()['error'],'invalid_cache')
        self.put({'state':'error','observed':self.now,'rows':[],'error':CONFIG['password']})
        out=self.api.status(); self.assertEqual(out['error'],'worker_error'); self.assertNotIn(CONFIG['password'],json.dumps(out))
        self.put({'state':'error','error':'auth'})
        self.assertEqual(self.api.status()['error'],'auth')

    def test_parse_detail_allowlist_and_lifecycle(self):
        self.configure()
        for detail in ('http_limit','table_size','table_shape','row_format','identity_conflict','empty_response'):
            with self.subTest(detail=detail):
                self.put({'state':'error','error':'parse','detail':detail})
                out=settings.rpc(self.api,'status',b'{}')
                self.assertEqual((out['error'],out['detail']),('parse',detail))
                self.assertNotIn('rows',out)
        self.put({'state':'error','error':'parse'})
        self.assertNotIn('detail',settings.rpc(self.api,'status',b'{}'))
        for invalid in (None,123,True,[],{},CONFIG['password'],CONFIG['cert_sha256'],'192.168.10.2','<table>secret</table>','row_format\nsecret','TABLE_SHAPE'):
            with self.subTest(invalid=invalid):
                self.put({'state':'error','error':'parse','detail':invalid})
                out=settings.rpc(self.api,'status',b'{}')
                self.assertEqual(out['error'],'invalid_cache')
                self.assertNotIn('detail',out)
                self.assertNotIn(CONFIG['password'],json.dumps(out))
                self.assertNotIn(CONFIG['cert_sha256'],json.dumps(out))
        for cache in ({'state':'error','error':'auth','detail':'row_format'},
                      {'state':'error','detail':'table_shape'},
                      {'state':'ok','error':'parse','detail':'table_shape','observed':self.now,'rows':[ROW]},
                      {'state':'waiting','error':'parse','detail':'table_size'}):
            self.put(cache)
            out=settings.rpc(self.api,'status',b'{}')
            self.assertEqual(out['error'],'invalid_cache'); self.assertNotIn('detail',out); self.assertNotIn('rows',out)
        self.put({'state':'stale','error':'parse','detail':'identity_conflict','observed':self.now})
        out=settings.rpc(self.api,'status',b'{}'); self.assertEqual(out['detail'],'identity_conflict'); self.assertNotIn('rows',out)
        self.now += 3600
        out=settings.rpc(self.api,'status',b'{}'); self.assertEqual(out['state'],'waiting'); self.assertNotIn('detail',out)
        self.assertFalse(self.api.cache.exists())
        self.put({'state':'error','error':'parse','detail':'table_size'})
        out=settings.rpc(self.api,'configure',json.dumps(CONFIG).encode())
        self.assertTrue(out['ok']); self.assertFalse(self.api.cache.exists()); self.assertNotIn('detail',out)
        self.assertNotIn('detail',settings.rpc(self.api,'status',b'{}'))
        self.put({'state':'error','error':'parse','detail':'http_limit'})
        self.assertTrue(settings.rpc(self.api,'disable',b'{}')['ok']); self.assertFalse(self.api.cache.exists())
        self.assertNotIn('detail',settings.rpc(self.api,'status',b'{}'))

    def test_strict_storage(self):
        self.configure()
        self.put({'state':'ok','observed':self.now,'rows':[ROW]})
        self.api.cache.chmod(0o644)
        self.assertEqual(self.api.status()['error'],'invalid_cache')
        self.api.cache.chmod(0o600); self.api.cache.write_bytes(b'x'*(settings.MAX_CACHE+1))
        self.assertEqual(self.api.status()['error'],'invalid_cache')
        self.api.cache.unlink()
        self.api.cache.symlink_to(self.api.credentials)
        result=self.api.status(); self.assertEqual(result['error'],'invalid_cache'); self.assertNotIn(CONFIG['password'],json.dumps(result))
        self.api.cache.unlink(); os.mkfifo(self.api.cache,0o600)
        self.assertEqual(self.api.status()['error'],'invalid_cache')
        self.api.cache.unlink()
        self.api.credentials.chmod(0o644)
        self.assertEqual(self.api.status()['error'],'invalid_config')
        self.api.credentials.chmod(0o600)
        self.api.config_dir.chmod(0o755)
        self.assertEqual(self.api.status()['error'],'invalid_config')

    def test_acl_list(self):
        acl=json.loads((BASE.parent/'share/rpcd/acl.d/nightfall-cudy.json').read_text())['nightfall-cudy']
        self.assertEqual(acl['read']['ubus']['nightfall.cudy'],['status'])
        self.assertEqual(acl['write']['ubus']['nightfall.cudy'],['configure','disable'])
        listing=subprocess.check_output(['/bin/sh',str(BASE/'rpcd/nightfall.cudy'),'list'],env={'PATH':'/absent'})
        self.assertEqual(json.loads(listing),{'status':{},'configure':{'address':'','password':'','cert_sha256':'','mode':'','accept_http':False,'auth_key_sha256':''},'disable':{}})
        self.assertTrue(os.access(BASE/'rpcd/nightfall.cudy',os.X_OK))
        self.assertTrue(os.access(BASE/'nightfall-cudy-setup',os.X_OK))


if __name__ == '__main__':
    unittest.main()
