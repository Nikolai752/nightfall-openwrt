#!/usr/bin/env python3
"""Exercise Nightfall's native LuCI templates and rpcd ACLs using only synthetic lab data.
Requires an OpenWrt x86_64 root with LuCI, rpcd-mod-ucode, uhttpd-mod-ubus;
unshare with user/network/mount/PID namespaces and localhost. Never uses the host network.
Usage: python3 tools/test-login-policy-native.py --rootfs path/to/copied/stock/openwrt/root [--direct]
"""
import argparse
import contextlib
import concurrent.futures
import html.parser
from http.client import HTTPConnection
import json
import os
from pathlib import Path
import shutil
import stat
import subprocess as sp
import sys
import tempfile
import time
from urllib.parse import urlencode

REPO = Path(__file__).resolve().parents[1]
THEME = REPO / 'luci-theme-nightfall'
POLICY = 'etc/nightfall-login-page.json'
ACL = 'nightfall-login-admin'
ZERO = '0' * 32
HOST = 'fixture-node-no-real-host'
MODEL = 'Fixture-Router-Model'
ALL_ATTRS = 'host model net ms up cpu mem temp rx tx spd cl rel'.split()
METRICS = ALL_ATTRS[2:]
VISUAL = {
    'style':'material','layout':'wide','position':'left','clockFace':'dual','clockSize':'xl',
    'clockAccent':'cool','hourFormat':'24','clockZone1':'Asia/Tokyo','clockZone2':'local',
    'calendar':True,'cardFace':'circle','loginClock':True,'loginInfo':True,'constLogin':False,
    'noEffects':True,'soft':False,'loginCells':['net','clients','none'],'loginBg':'vicecoast',
    'loginSeason':'winter','constKind':'net','intensity':95,'photoDim':30,'photoBlur':8,
    'title':'Привет ✨','welcome':'A < B & C "test"'
}

class Fields(html.parser.HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.view = {}; self.names = []; self.has_form = False
    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        if tag == 'div' and d.get('id') == 'view': self.view = d
        if tag == 'input': self.names.append(d.get('name'))
        if tag == 'form' and d.get('method') == 'post': self.has_form = True

def fixture_copy(root):
    for name in ('usr/share/rpcd/ucode/nightfall-login','usr/share/rpcd/acl.d/nightfall-login-admin.json',
                 'lib/upgrade/keep.d/nightfall-login-page'):
        dest = root / name
        dest.parent.mkdir(parents=True,exist_ok=True)
        shutil.copy2(THEME/'root'/name,dest)
    monitor_acl=Path('usr/share/rpcd/acl.d/luci-app-nightfall-monitor.json')
    shutil.copy2(REPO/'luci-app-nightfall-monitor/root'/monitor_acl,root/monitor_acl)
    shutil.copytree(THEME/'ucode',root/'usr/share/ucode/luci',dirs_exist_ok=True,symlinks=True,
                    ignore=shutil.ignore_patterns('nightfall-light','nightfall-dark'))
    (root/'tmp/nightfall').mkdir(exist_ok=True,parents=True)
    (root/'tmp/nightfall/hist.fine').write_text(f'{int(time.time())} 13 26 44 12 42 ignored 19\n')
    (root/'tmp/nightfall/speed.log').write_text(f'{int(time.time())} 987.6\n')
    for n in ('dev/null','dev/urandom','dev/random'):
        (root/n).parent.mkdir(parents=True,exist_ok=True); (root/n).touch(exist_ok=True)
    for n in ('tmp/run/ubus','tmp/run/rpcd','www','proc'):
        (root/n).mkdir(parents=True,exist_ok=True)
    # This ACL fixture does not copy any account or password from the input image.
    pwd='nf-test-only-not-a-real-password'
    phash=sp.run(['openssl','passwd','-6','-stdin'],input=pwd+'\n',text=True,check=True,capture_output=True).stdout.strip()
    conf=root/'etc/config/rpcd'
    conf.write_text("config rpcd\n option socket '/var/run/ubus/ubus.sock'\n option timeout '60'\n"+
        ''.join(f"""\nconfig login\n option username 'fixture{role}'\n option password '{phash}'\n list {role} '{ACL}'\n"""
                for role in ('read','write'))+
        f"\nconfig login\n option username 'fixturemonitor'\n option password '{phash}'\n list read 'luci-app-nightfall-monitor'\n list write 'luci-app-nightfall-monitor'\n")
    # The kernel is not an actual router. instrument only its regular board/info
    # producers: Lua/LuCI templates, ucode, uhttpd, rpcd, ACLs and wire format are real.
    (root/'usr/share/rpcd/ucode/nightfall-fixture-system').write_text(
        """'use strict'; import * as fs from 'fs';
        function tick(s) { let f=fs.open('/tmp/nf-system-calls','a'); if(f){f.write(s+'\\n'); f.close();} }
        return { system: { board:{call:function(){tick('board');return {hostname:'"""+HOST+"""',model:'"""+MODEL+"""',release:{version:'fixture-fw-1'}};}},
        info:{call:function(){tick('info');return {uptime:7919};}} } };
        """)
    luci=root/'etc/config/luci'
    import re
    conf=luci.read_text()
    conf=re.sub(r"(option\s+mediaurlbase\s+)[^\n]+",r"\1'/luci-static/nightfall'",conf)
    luci.write_text(conf)
    shutil.copy2(REPO/'tools/fixtures/login-policy-render.uc',root/'tmp/fixture-render.uc')
    install_fixtures(root)

def install_fixtures(root):
    # Use the stock OpenWrt verifier with an ephemeral, test-only key pair.
    # No production key or verification decision is changed.
    lab=root/'tmp/login-lifecycle'
    lab.mkdir()
    key=root.parent/'fixture.sec';pub=root.parent/'fixture.pub'
    usign=[str(root/'lib/libc.so'),'--library-path',f'{root}/lib:{root}/usr/lib',str(root/'usr/bin/usign')]
    sp.run([*usign,'-G','-s',str(key),'-p',str(pub)],check=True)
    public=(THEME/'root/etc/nightfall-release.pub').read_text().splitlines()[-1]
    src=(REPO/'install-update.sh').read_text();assert src.splitlines().count(public)==1
    (lab/'install-update.sh').write_text(src.replace(public,pub.read_text().splitlines()[-1]))
    shutil.copy2(REPO/'uninstall.sh',lab/'uninstall.sh')
    for old in (True,False):
        tree=lab/('legacy' if old else 'current'); theme=tree/'www/luci-static/nightfall'
        theme.mkdir(parents=True)
        version='1.0.0' if old else '2.0.0'
        (theme/'version.json').write_text(json.dumps({'version':version}))
        (theme/'cascade.css').write_text('/* dedicated fixture */\n')
        if not old:
            rel=Path('usr/share/ucode/luci/nightfall-login-policy.uc')
            (tree/rel).parent.mkdir(parents=True);shutil.copy2(root/rel,tree/rel)
            rel=Path('lib/upgrade/keep.d/nightfall-login-page')
            (tree/rel).parent.mkdir(parents=True);shutil.copy2(root/rel,tree/rel)
        dest=lab/(version+'.tar.gz')
        for directory in (tree, *tree.rglob('*')):
            if directory.is_dir(): directory.chmod(0o755)
        sp.run(['tar','-czf',str(dest),'-C',str(tree),'.'],check=True)
        sp.run([*usign,'-S','-s',str(key),'-m',str(dest),'-x',str(dest)+'.sig'],check=True)
    key.unlink()

def installed_lifecycle(root):
    lab='/tmp/login-lifecycle'; target='/tmp/login-target'; files=root/'tmp/login-target'
    files.mkdir()
    (files/'etc').mkdir()
    env={**os.environ,'PATH':'/usr/bin:/bin:/usr/sbin:/sbin','NF_ROOT':target,'NF_TMP':'/tmp','LC_ALL':'C'}
    def run(script,*args,ok=True):
        p=sp.run(['chroot',str(root),'/bin/ash',lab+'/'+script,*args],capture_output=True,env=env,text=True,timeout=25)
        assert (p.returncode==0)==ok,(script,args,p.returncode,p.stdout[-600:],p.stderr[-300:])
        return p.stdout+p.stderr
    def install(ver,ok=True):
        return run('install-update.sh','--lang','en','--file',lab+'/'+ver+'.tar.gz','--allow-downgrade','--force',ok=ok)
    state=files/POLICY;verfile=files/'www/luci-static/nightfall/version.json'
    def version(): return json.loads(verfile.read_text())['version']
    install('1.0.0'); assert version()=='1.0.0' and not state.exists()
    install('2.0.0'); assert version()=='2.0.0'
    initial=json.dumps({'schema':1,'rev':32,'summary':'off','visual':{'clockFace':'dual'}})
    state.write_text(initial);state.chmod(0o600)
    install('2.0.0'); assert state.read_text()==initial and stat.S_IMODE(state.stat().st_mode)==0o600
    for keep in (initial,'broken',json.dumps({'schema':2,'rev':32,'summary':'lan','visual':{}})):
        state.write_text(keep)
        out=install('1.0.0',False); assert 'cannot enforce login privacy' in out and state.read_text()==keep and version()=='2.0.0'
    state.write_text(json.dumps({'schema':1,'rev':33,'summary':'lan','visual':{}}))
    install('1.0.0'); assert version()=='1.0.0'
    # Simulate the known admin flow: preserve by default; remove only on wipe.
    before=state.read_bytes()
    run('uninstall.sh'); assert state.read_bytes()==before
    (Path(str(state)+'.new')).write_text('fixture leftover')
    run('uninstall.sh','--wipe');assert not state.exists() and not Path(str(state)+'.new').exists()
    print('PASS stock BusyBox ash + usign, isolated signed TAR install/update/downgrade, OFF/corrupt target guard, default uninstall preserves settings and explicit wipe removes them.',flush=True)

def check_no_ubus(root):
    # Run the actual CGI in the private root before starting any daemon.
    # This exercises the dispatcher and its stock sysauth fallback too.
    env = dict(PATH='/usr/bin:/bin:/usr/sbin:/sbin', REQUEST_METHOD='GET',
               PATH_INFO='/admin/status/overview', SCRIPT_NAME='/cgi-bin/luci',
               DOCUMENT_ROOT='/www', SERVER_PROTOCOL='HTTP/1.1', SERVER_NAME='localhost',
               SERVER_PORT='80', HTTP_HOST='localhost')
    for peer in ('127.0.0.1', '203.0.113.7'):
        p = sp.run(['chroot', str(root), '/usr/bin/ucode', '/www/cgi-bin/luci'],
                   env={**env, 'REMOTE_ADDR':peer}, text=True, capture_output=True,
                   timeout=10, check=True)
        headers, _, body = p.stdout.partition('\n\n')
        assert headers.startswith('Status: 503 '), headers
        assert 'cache-control: no-store' in headers.lower()
        assert 'content-type: text/plain' in headers.lower()
        assert 'ubus' in body and len(body) < 300 and '<' not in body
        assert not any(key in body for key in ('runtime.uc', 'luci_password', HOST, MODEL, 'data-login'))
    print('PASS stock LuCI CGI without ubus: temporary failure, no sign-in form or device data',flush=True)

def child(root,direct):
    assert os.geteuid()==0
    if direct:
        check_no_ubus(root)
    run=lambda v,**kw: sp.run(v,check=True,**kw)
    if not direct:
        run(['mount','--make-rprivate','/'])
        for n in ('null','urandom','random'): run(['mount','--bind','/dev/'+n,str(root/'dev'/n)])
        run(['mount','-t','proc','proc',str(root/'proc')])
        run(['chroot',str(root),'/bin/busybox','ifconfig','lo','127.0.0.1','netmask','255.0.0.0','up'])
        # Additional loopback-only source for a real WAN-vs-LAN peer check.
        run(['chroot',str(root),'/bin/busybox','ifconfig','lo:doc','203.0.113.7','netmask','255.255.255.255','up'])
    port=18999
    server=[]
    def native(method,args=None,peer=None):
        cmd=['chroot',str(root),'/usr/bin/ucode','/tmp/fixture-render.uc',method,*([peer] if peer else [])]
        ret=sp.run(cmd,input=json.dumps(args or {}),capture_output=True,text=True,timeout=10)
        assert not ret.returncode,('native ucode',ret.stderr[:1200])
        return ret.stdout if method=='render' else json.loads(ret.stdout)
    def daemon(*args):
        p=sp.Popen(['chroot',str(root),*args],stdin=sp.DEVNULL,stdout=sp.DEVNULL,stderr=sys.stderr)
        server.append(p)
    def http(method,path,body=None,peer='127.0.0.1',headers=None):
        h=HTTPConnection('127.0.0.1',port,timeout=5,source_address=(peer,0))
        try:
            h.request(method,path,body=body,headers=headers or {})
            r=h.getresponse(); return r.status,r.read().decode()
        finally: h.close()
    def rpc(sid,obj,member,args):
        body=json.dumps({'jsonrpc':'2.0','id':1,'method':'call','params':[sid,obj,member,args]})
        status,body=http('POST','/ubus',body,headers={'Content-Type':'application/json'})
        return {'error':{'code':-32002}} if status in (401,403) else json.loads(body)
    def data(resp):
        assert resp.get('result',[-1])[0]==0,('unexpected ubus status',resp.get('result',[])[:1],resp.get('error',{}).get('code'))
        return resp['result'][1]
    # Some uhttpd backends mask a denied method as 'not found'. Only accept
    # this alongside a native session.access denial + a working admin method.
    def denied(resp): return resp.get('error',{}).get('code') in (-32002,-32003,-32601) or (
        resp.get('result',[None])[0] in (6,4))
    def permitted(sid,obj,member):
        req={'ubus_rpc_session':sid,'scope':'ubus','object':obj,'function':member}
        ans=sp.run(['chroot',str(root),'/bin/ubus','call','session','access',json.dumps(req)],
                   capture_output=True,text=True,timeout=5)
        # Never put a session ID or command with credentials in a test log.
        assert ans.returncode==0,('stock session.access failed',ans.returncode,obj,member)
        return json.loads(ans.stdout)['access']
    def login(role):
        return data(rpc(ZERO,'session','login',{'username':'fixture'+role,'password':'nf-test-only-not-a-real-password'}))['ubus_rpc_session']
    count=root/'tmp/nf-system-calls'
    def form(peer='127.0.0.1',post=False):
        count.write_bytes(b'')
        # A normal POST changes no server presentation settings; these fields
        # are not a login-settings endpoint.
        method='POST' if post else 'GET'
        text=urlencode({'summary':'lan','loginInfo':'true','visual':'{}'}) if post else None
        if direct:
            status,body=None,native('render',peer=peer)
        else:
            status,body=http(method,'/cgi-bin/luci/admin/status/overview',text,peer,
                             {'Content-Type':'application/x-www-form-urlencoded'} if post else {})
        z=Fields(); z.feed(body)
        assert (direct or status==403) and z.view and z.has_form and 'luci_username' in z.names and 'luci_password' in z.names, (
            'not the native Nightfall login form',status,body[:680])
        return body,z.view,count.read_text().splitlines()
    def check_off(peer,post=False):
        raw,d,c=form(peer,post)
        assert not any('data-'+k in d for k in ALL_ATTRS) and d['data-local']=='0'
        assert d['data-login-policy']=='off' and HOST not in raw and MODEL not in raw and 'fixture-fw-1' not in raw
        assert '<title>Nightfall' in raw and c==[],('system data read during protected render',c)
    @contextlib.contextmanager
    def unreadable_metrics():
        # A read would block and hit the strict request timeout. Use only our
        # fixture files, not /proc on the real host or an actual router.
        files=[root/'tmp/nightfall'/f for f in ('hist.fine','speed.log')]
        if direct:
            arp=root/'proc/net/arp'; arp.parent.mkdir(parents=True,exist_ok=True)
            arp.touch(); files.append(arp)
        for f in files:
            f.rename(str(f)+'.saved');os.mkfifo(f)
        try: yield
        finally:
            for f in files:
                f.unlink(); Path(str(f)+'.saved').rename(f)
    path=root/POLICY
    try:
        acl=json.loads((root/'usr/share/rpcd/acl.d/nightfall-login-admin.json').read_text())
        assert list(acl)==[ACL] and set(acl[ACL])=={'description','write'}
        assert acl[ACL]['write']=={'ubus':{'nightfall.login':['get','set']}}
        other=json.loads((root/'usr/share/rpcd/acl.d/luci-app-nightfall-monitor.json').read_text())['luci-app-nightfall-monitor']
        for level in ('read','write'):
            assert 'nightfall.login' not in other[level].get('ubus',{}) and '*' not in other[level].get('ubus',{})
        if direct:
            print('PASS native RPC handler + installed ACL shape (direct mode, no socket/auth transport)',flush=True)
            def g():return native('get')
            def put(rev,s,v):return native('set',{'rev':rev,'summary':s,'visual':v})
        else:
            daemon('/sbin/ubusd','-s','/var/run/ubus/ubus.sock')
            for _ in range(100):
                if (root/'tmp/run/ubus/ubus.sock').exists(): break
                time.sleep(.03)
            daemon('/sbin/rpcd','-s','/var/run/ubus/ubus.sock')
            daemon('/usr/sbin/uhttpd','-f','-p',f'127.0.0.1:{port}','-h','/www','-x','/cgi-bin','-u','/ubus','-U','/var/run/ubus/ubus.sock')
            for _ in range(120):
                try: admin=login('write'); break
                except (OSError,ValueError,AssertionError) as err: last=repr(err); time.sleep(.035)
            else: raise AssertionError(('stock rpcd/uhttpd did not start',last,[p.poll() for p in server]))
            reader=login('read'); monitor=login('monitor')
            def g():return data(rpc(admin,'nightfall.login','get',{}))
            def put(rev,s,v):return data(rpc(admin,'nightfall.login','set',{'rev':rev,'summary':s,'visual':v}))
        assert g()=={'ok':True,'rev':0,'summary':'lan','visual':{}}
        before=(root/'etc/nightfall-prefs.json'); before.write_text('{"t":123,"p":{"ovLive":true,"wxLat":"fixture-local"} }')
        old=before.read_bytes(); oldt=before.stat().st_mtime_ns
        if not direct:
            for role in (ZERO,reader,monitor):
                for m,p in [('get',{}),('set',{'rev':0,'summary':'off','visual':{}})]:
                    assert permitted(role,'nightfall.login',m) is False and denied(rpc(role,'nightfall.login',m,p)),('missing session role restriction',m)
            assert all(permitted(admin,'nightfall.login',m) is True for m in ('get','set'))
            assert all(permitted(admin,obj,m) is False for obj,m in [('uci','set'),('file','write')])
            print('PASS native uhttpd/rpcd wire: anonymous, read-only and resource-monitor accounts denied both methods; explicit login-admin allowed without generic file/UCI write',flush=True)
        b,d,c=form(); assert d['data-host']==HOST and d['data-model']==MODEL and d['data-spd']=='987.6' and d['data-up']=='7919' and '<title>'+HOST in b
        b,d,c=form('203.0.113.7'); assert d['data-host']==HOST and all('data-'+k not in d or not d['data-'+k] for k in METRICS)
        # Preserves old LAN UI/default baseline; first explicit LAN is a privacy decision.
        assert put(0,'lan',{})['rev']==1 and g()['visual']=={}
        b,d,c=form('203.0.113.7');assert d['data-local']=='0' and all('data-'+k not in d for k in ALL_ATTRS) and HOST not in b and c==[]
        b,d,c=form(); assert d['data-host']==HOST and d['data-spd']=='987.6' and d['data-local']=='1'
        assert put(1,'off',VISUAL)=={'ok':True,'rev':2,'summary':'off','visual':VISUAL}
        with unreadable_metrics():
            for peer in ('127.0.0.1','203.0.113.7'):
                check_off(peer)
                if not direct: check_off(peer,True)
        body,attrs,_=form(); assert json.loads(attrs['data-login-defaults'])==VISUAL and 'fixture-local' not in body
        assert stat.S_IMODE(path.stat().st_mode)==0o600 and g()['summary']=='off'
        assert before.read_bytes()==old and before.stat().st_mtime_ns==oldt
        backed=sp.run(['chroot',str(root),'/sbin/sysupgrade','-l'],text=True,capture_output=True,timeout=30,check=True)
        assert '/'+POLICY in backed.stdout.splitlines()
        assert not any(ent.is_symlink() and os.readlink(ent)=='/'+POLICY for ent in (root/'www').rglob('*'))
        print('PASS native LuCI raw HTML; '+('injected LAN/WAN peer context' if direct else 'anonymous HTTP GET/POST with LAN + WAN peers')+'; Off emits zero metrics/identity including title, zero board/info calls. Legacy/default, explicit LAN, escaped visual attrs, untouched prefs timestamp.',flush=True)
        x=path.read_bytes()
        for v in [{'unknownSetting':'x'},{'loginClock':1},{'clockFace':{}},{'photoBlur':21},{'style':'other'},
                  {'loginCells':['net','fw']},{'title':'Я'*41},{'welcome':'bad\nline'},{'ip':'192.0.2.3'},{'loginSeason':False},
                  {'arbitrary':None},{'constKind':'unknown'},{'loginCells':['net','fw',None]}]:
            assert put(2,'lan',v)['error']=='invalid' and path.read_bytes()==x,v
        assert put(1,'lan',{})['error']=='stale' and path.read_bytes()==x
        assert put(2,'always',{})['error']=='invalid' and path.read_bytes()==x
        mtime=path.stat().st_mtime_ns
        assert put(2,'off',{'calendar':True})['rev']==2 and path.stat().st_mtime_ns==mtime
        with concurrent.futures.ThreadPoolExecutor(2) as ex: pair=list(ex.map(lambda n:put(2,'off',{'intensity':n}),(31,32)))
        assert sum(bool(s.get('ok')) for s in pair)==1 and g()['rev']==3
        assert g()['visual']['intensity'] in (31,32) and g()['visual']['welcome']==VISUAL['welcome']
        un=put(3,'off',{'welcome':None}); assert un['ok'] and 'welcome' not in un['visual'] and 'title' in un['visual']
        x=path.read_bytes(); spool=Path(str(path)+'.new')
        spool.mkdir()
        try: assert put(4,'lan',{})['error']=='storage' and path.read_bytes()==x; check_off('127.0.0.1')
        finally: spool.rmdir()
        path.write_text('not a valid policy')
        assert g()=={'ok':False,'error':'storage'} and put(4,'lan',{})['error']=='storage'; check_off('127.0.0.1')
        path.write_bytes(x); assert g()['summary']=='off'
        print('PASS native malformed/unknown inputs; stale and concurrent editors, atomic write failure rollback, no-op wear, per-key reset, corrupt-file fail-closed, clean recovery',flush=True)
        installed_lifecycle(root)
    finally:
        for p in reversed(server): p.terminate()
        for p in reversed(server):
            try: p.wait(timeout=2)
            except sp.TimeoutExpired: p.kill(); p.wait()

def main():
    a=argparse.ArgumentParser();a.add_argument('--rootfs',type=Path);a.add_argument('--child',type=Path);a.add_argument('--direct',action='store_true',help='native templates/handlers only; no network, HTTP or session transport');p=a.parse_args()
    if p.child: child(p.child,p.direct);return
    if not p.rootfs or not (p.rootfs/'usr/share/ucode/luci/dispatcher.uc').is_file(): a.error('need x86_64 OpenWrt root with LuCI')
    with tempfile.TemporaryDirectory(prefix='nf-login-policy-native-') as name:
        root=Path(name)/'root';shutil.copytree(p.rootfs,root,symlinks=True)
        if (root/POLICY).exists(): (root/POLICY).unlink()
        fixture_copy(root)
        user=[] if os.geteuid()==0 else ['--user','--map-root-user']
        ns=[] if p.direct else ['--net','--mount','--pid','--fork']
        sp.run(['unshare',*user,*ns,sys.executable,str(Path(__file__).resolve()),'--child',str(root),*(['--direct'] if p.direct else [])],check=True)
if __name__=='__main__': main()
