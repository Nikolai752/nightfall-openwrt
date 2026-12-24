#!/usr/bin/env python3
"""Synthetic regression for the server's real ucode implementation and ACL.

Use a verified OpenWrt x86 rootfs (no router access):
  python3 tools/test-relay-name-lookup.py --rootfs /path/to/rootfs
Optionally use --native-auth to exercise stock rpcd/uhttpd on isolated loopback.
"""
import argparse
import copy
import os
import sys
import time
import urllib.request
import urllib.error
import json
from pathlib import Path
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
PKG = ROOT / 'luci-app-nightfall-monitor' / 'root'
CORE = PKG / 'usr/share/nightfall/relay-name-lookup-core.uc'
ACL = PKG / 'usr/share/rpcd/acl.d/nightfall-relay-names.json'
RPC = PKG / 'usr/libexec/rpcd/nightfall.relay.names'
PEER, OTHER = '02:00:00:00:00:10', '02:00:00:00:00:20'
A, B, C = ('02:00:00:00:00:11', '02:00:00:00:00:12', '02:00:00:00:00:13')
FOREIGN, UNKNOWN = '02:00:00:00:00:21', '02:00:00:00:00:22'
PORT, PORT2 = 'phy1-ap0.sta2', 'phy0-ap0.sta3'
EPOCH = 1800000000
EMPTY, FAIL = {'ok': True, 'rows': []}, {'ok': False, 'rows': []}
CFG = {'enabled': True, 'peer': PEER, 'exclude': []}
WDS = {'ok': True, 'ports': [[PORT, 'phy1-ap0', PEER, 5180], [PORT2, 'phy0-ap0', OTHER, 2412]],
       'members': [[PORT, A, '192.0.2.11', 'REACHABLE'], [PORT, B, '192.0.2.12', 'REACHABLE'],
                   [PORT, C, '2001:db8::13', 'REACHABLE'], [PORT2, FOREIGN, '192.0.2.21', 'REACHABLE']]}
MANUAL = f'{A}|Телефон "семья"\\пример|phone|private\n{C}|IPv6-only|pc|private\n{FOREIGN}|NEVER_LEAK|pc|private\n'
LEASES = (f'{EPOCH+100} {A} 192.0.2.11 old-DHCP *\n'
          f'{EPOCH+100} {B} 192.0.2.12 tablet.local *\n'
          f'{EPOCH+100} {FOREIGN} 192.0.2.21 NEVER_LEAK *\n'
          f'{EPOCH+100} {UNKNOWN} 192.0.2.22 NOT_MEMBER *\n')
M = {'mac': A, 'name': 'Телефон "семья"\\пример', 'source': 'manual'}
D = {'mac': B, 'name': 'tablet.local', 'source': 'dhcp'}
V6 = {'mac': C, 'name': 'IPv6-only', 'source': 'manual'}


def response(*rows):
    return {'ok': True, 'rows': list(rows)}


def extended_response(*rows, epoch=EPOCH):
    return {'ok': True, 'now': epoch, 'rows': list(rows)}


def expires(row, expiry):
    return {**row, 'expires': expiry}


def case(name, request, expected, config=CFG, wds=WDS, manual=MANUAL, leases=LEASES, epoch=EPOCH):
    return {'name': name, 'args': [request, config, wds, manual, leases, epoch], 'expected': expected}


def mod_wds(fn):
    data = copy.deepcopy(WDS)
    fn(data)
    return data


def stale_wds(*macs):
    return mod_wds(lambda x: [r.__setitem__(3, 'STALE') for r in x['members'] if r[1] in macs])


def cases():
    out = [
        case('manual precedence plus DHCP-only plus IPv6 exact manual; foreign and unknown absent', {'macs': [A, B, C, FOREIGN, UNKNOWN, PEER, OTHER]}, response(M, D, V6)),
        case('no whole-client expansion from one requested MAC', {'macs': [B]}, response(D)),
        case('canonical reserved rpcd transport key is accepted but not disclosed', {'macs':[B], 'ubus_rpc_session':'a'*32}, response(D)),
        case('control characters are not returned', {'macs':[A]}, EMPTY, manual=f'{A}|unsafe\x01name|pc|private\n', leases=''),
        case('bidirectional controls are not returned', {'macs':[A]}, EMPTY, manual=f'{A}|unsafe\u202ename|pc|private\n', leases=''),
        case('Unicode non-BMP labels preserve UTF-8', {'macs':[A]}, response({'mac':A,'name':'Дом 🏠 家','source':'manual'}), manual=f'{A}|Дом 🏠 家|pc|private\n', leases=''),
        case('empty request never expands', {'macs': []}, EMPTY),
        case('default off', {'macs': [A]}, FAIL, config={}),
        case('explicit disabled', {'macs': [A]}, FAIL, config={'enabled': False, 'peer': PEER, 'exclude': []}),
        case('not wildcard paired', {'macs': [A]}, FAIL, config={'enabled': True, 'peer': '*', 'exclude': []}),
        case('pair points to different peer', {'macs': [A]}, EMPTY, config={'enabled': True, 'peer': OTHER, 'exclude': []}),
        case('paired peer not found', {'macs': [A]}, FAIL, config={'enabled': True, 'peer': UNKNOWN, 'exclude': []}),
        case('excluded infrastructure MAC', {'macs': [A, B]}, response(D), config={'enabled': True, 'peer': PEER, 'exclude': [A]}),
        case('two ports with paired peer are ambiguous', {'macs': [A]}, FAIL, wds=mod_wds(lambda x: x['ports'].append(['phy0-ap0.sta7', 'phy0-ap0', PEER, 2412]))),
        case('local topology unavailable', {'macs': [A]}, FAIL, wds={'ok': False, 'ports': [], 'members': []}),
        case('malformed tuple rejected', {'macs': [A]}, FAIL, wds=mod_wds(lambda x: x['members'].append([PORT, A]))),
        case('STALE manual exact MAC+paired FDB admits name with matching lease', {'macs': [A]}, response(M), wds=stale_wds(A)),
        case('DELAY not fresh', {'macs': [A]}, EMPTY, wds=mod_wds(lambda x: x['members'][0].__setitem__(3, 'DELAY'))),
        case('PROBE not fresh', {'macs': [A]}, EMPTY, wds=mod_wds(lambda x: x['members'][0].__setitem__(3, 'PROBE'))),
        case('MAC observed on different WDS ports', {'macs': [A]}, EMPTY, wds=mod_wds(lambda x: x['members'].append([PORT2, A, '2001:db8::11', 'REACHABLE']))),
        case('proxy-like multiple IPv4 addresses', {'macs': [A]}, EMPTY, wds=mod_wds(lambda x: x['members'].append([PORT, A, '192.0.2.99', 'REACHABLE']))),
        case('claimed IP has another owner', {'macs': [A]}, EMPTY, wds=mod_wds(lambda x: x['members'].append([PORT2, FOREIGN, '192.0.2.11', 'REACHABLE']))),
        case('the requested MAC is a radio peer even when in member rows', {'macs': [PEER]}, EMPTY, wds=mod_wds(lambda x: x['members'].append([PORT, PEER, '192.0.2.10', 'REACHABLE'])), manual=MANUAL+f'{PEER}|peer|pc|private\n'),
        case('DHCP only (no manual)', {'macs': [B]}, response(D), manual=''),
        case('DHCP expiry at now', {'macs': [B]}, EMPTY, leases=f'{EPOCH} {B} 192.0.2.12 expired *\n'),
        case('DHCP expired before now', {'macs': [B]}, EMPTY, leases=f'{EPOCH-1} {B} 192.0.2.12 expired *\n'),
        case('DHCP addresses must match observed member', {'macs': [B]}, EMPTY, leases=f'{EPOCH+100} {B} 192.0.2.99 wrong-IP *\n'),
        case('manual exact WDS evidence without leases', {'macs': [A]}, response(M), leases=''),
        case('manual denied on DHCP IP conflict', {'macs': [A]}, EMPTY, leases=LEASES+f'{EPOCH+100} {UNKNOWN} 192.0.2.11 impostor *\n'),
        case('same DHCP MAC conflicting active IPv4 pairs', {'macs': [B]}, EMPTY, leases=LEASES+f'{EPOCH+100} {B} 192.0.2.98 wrong-IP *\n'),
        case('no fallback from unnamed DHCP', {'macs': [B]}, EMPTY, leases=f'{EPOCH+100} {B} 192.0.2.12 * *\n'),
        case('DHCP names do not apply to IPv6-only members', {'macs': [C]}, EMPTY, manual='', leases=f'{EPOCH+100} {C} 192.0.2.13 old-DHCP *\n'),
        case('manual alias conflicting duplicate names', {'macs': [A]}, EMPTY, manual=MANUAL+f'{A}|Another Name|phone|private\n', leases=''),
        case('request valid at exact 32 cap', {'macs': [A] + [f'02:00:00:00:01:{i:02x}' for i in range(31)]}, response(M)),
        case('missing manual and lease source no disclosure', {'macs': [A, B]}, EMPTY, manual='', leases=''),
    ]
    # STALE is limited to the observer's current paired WDS FDB evidence;
    # lease and ownership contradictions must suppress even a manual name.
    out += [
        case('STALE DHCP unique exact active lease', {'macs':[B]}, response(D), wds=stale_wds(B), manual=''),
        case('STALE DHCP permanent lease', {'macs':[B]}, response(D), wds=stale_wds(B), manual='', leases=f'0 {B} 192.0.2.12 tablet.local *\n'),
        case('STALE DHCP expires exactly now', {'macs':[B]}, EMPTY, wds=stale_wds(B), manual='', leases=f'{EPOCH} {B} 192.0.2.12 tablet.local *\n'),
        case('STALE DHCP expired earlier', {'macs':[B]}, EMPTY, wds=stale_wds(B), manual='', leases=f'{EPOCH-1} {B} 192.0.2.12 tablet.local *\n'),
        case('STALE DHCP with different IP on same MAC', {'macs':[B]}, EMPTY, wds=stale_wds(B), manual='', leases=f'{EPOCH+100} {B} 192.0.2.99 tablet.local *\n'),
        case('STALE DHCP no lease or name sources', {'macs':[B]}, EMPTY, wds=stale_wds(B), manual='', leases=''),
        case('STALE manual exact MAC without lease', {'macs':[A]}, response(M), wds=stale_wds(A), leases=''),
        case('STALE manual without active lease still works if expired lease is the only record', {'macs':[A]}, response(M), wds=stale_wds(A), leases=f'{EPOCH} {A} 192.0.2.11 old-DHCP *\n'),
        case('STALE IPv6-only manual exact MAC', {'macs':[C]}, response(V6), wds=stale_wds(C), leases=''),
        case('STALE IPv6-only cannot use unrelated IPv4 DHCP name', {'macs':[C]}, EMPTY, wds=stale_wds(C), manual='', leases=f'{EPOCH+100} {C} 192.0.2.13 old-DHCP *\n'),
        case('STALE foreign paired peer does not leak', {'macs':[FOREIGN]}, EMPTY, wds=stale_wds(FOREIGN)),
        case('STALE unknown or departed MAC not in current topology never resolves', {'macs':[A]}, EMPTY, wds=mod_wds(lambda x:x['members'].pop(0))),
        case('STALE valid topology but wrong configured peer does not leak', {'macs':[A]}, EMPTY, config={'enabled':True,'peer':OTHER,'exclude':[]}, wds=stale_wds(A)),
        case('STALE no paired port is failure', {'macs':[A]}, FAIL, wds={'ok':True,'ports':[], 'members':[]}),
        case('STALE member roamed to other port', {'macs':[A]}, EMPTY, wds=mod_wds(lambda x:x['members'][0].__setitem__(slice(None),[PORT2,A,'192.0.2.11','STALE']))),
        case('STALE MAC simultaneously on paired and foreign ports', {'macs':[A]}, EMPTY, wds=mod_wds(lambda x:(x['members'][0].__setitem__(3,'STALE'), x['members'].append([PORT2,A,'2001:db8::11','REACHABLE'])))),
        case('STALE multiple IPv4 endpoints suppress shared proxy', {'macs':[A]}, EMPTY, wds=mod_wds(lambda x:(x['members'][0].__setitem__(3,'STALE'),x['members'].append([PORT,A,'192.0.2.99','STALE'])))),
        case('STALE old IP also claimed by another observed MAC on foreign port', {'macs':[A]}, EMPTY, wds=mod_wds(lambda x:(x['members'][0].__setitem__(3,'STALE'),x['members'].append([PORT2,FOREIGN,'192.0.2.11','REACHABLE'])))),
        case('STALE old IP now leased to a different MAC suppresses old manual and DHCP name', {'macs':[A]}, EMPTY, wds=stale_wds(A), leases=f'{EPOCH-1} {A} 192.0.2.11 old-DHCP *\n{EPOCH+100} {UNKNOWN} 192.0.2.11 new-owner *\n'),
        case('STALE old and new active leases on same IP are ambiguous for both', {'macs':[A]}, EMPTY, wds=stale_wds(A), leases=LEASES+f'{EPOCH+100} {UNKNOWN} 192.0.2.11 duplicate-new-owner *\n'),
        case('STALE same DHCP MAC with conflicting active IPs suppressed', {'macs':[B]}, EMPTY, wds=stale_wds(B), leases=LEASES+f'{EPOCH+100} {B} 192.0.2.98 wrong-IP *\n'),
        case('STALE duplicate active same MAC/IP different names suppressed', {'macs':[B]}, EMPTY, wds=stale_wds(B), leases=LEASES+f'{EPOCH+50} {B} 192.0.2.12 another-name *\n'),
        case('STALE cannot override explicit exclude', {'macs':[A]}, EMPTY, wds=stale_wds(A), config={'enabled':True,'peer':PEER,'exclude':[A]}),
        case('STALE radio peer remains excluded', {'macs':[PEER]}, EMPTY, wds=mod_wds(lambda x:x['members'].append([PORT,PEER,'192.0.2.10','STALE'])), manual=MANUAL+f'{PEER}|peer|pc|private\n'),
        case('DELAY DHCP lease does not establish FDB member readiness', {'macs':[B]}, EMPTY, wds=mod_wds(lambda x:x['members'][1].__setitem__(3,'DELAY'))),
        case('PROBE DHCP lease does not establish FDB member readiness', {'macs':[B]}, EMPTY, wds=mod_wds(lambda x:x['members'][1].__setitem__(3,'PROBE'))),
        # Optional TTL must preserve legacy callers' old three-field rows.
        case('legacy STALE and mixed sources have exact old shape with no now/expires', {'macs':[A,B,C]}, response(M,D,V6), wds=stale_wds(A,B,C)),
        case('TTL 1 is smallest valid request', {'macs':[A,B,C],'ttl':1}, extended_response(expires(M,EPOCH+1), expires(D,EPOCH+1), expires(V6,EPOCH+1)), wds=stale_wds(A,B,C)),
        case('TTL 300 is largest valid request, finite DHCP capped by actual lease', {'macs':[A,B,C,FOREIGN,UNKNOWN],'ttl':300}, extended_response(expires(M,EPOCH+300),expires(D,EPOCH+100),expires(V6,EPOCH+300)), wds=stale_wds(A,B,C,FOREIGN)),
        case('TTL manual name uses full requested ttl even with short finite lease', {'macs':[A],'ttl':120}, extended_response(expires(M,EPOCH+120)), leases=f'{EPOCH+5} {A} 192.0.2.11 old-DHCP *\n'),
        case('TTL finite DHCP longer than requested ttl', {'macs':[B],'ttl':30}, extended_response(expires(D,EPOCH+30))),
        case('TTL finite DHCP expiry exactly matches ttl', {'macs':[B],'ttl':100}, extended_response(expires(D,EPOCH+100))),
        case('TTL finite DHCP expiry before requested ttl', {'macs':[B],'ttl':300}, extended_response(expires(D,EPOCH+100)), wds=stale_wds(B)),
        case('TTL finite DHCP active for one second', {'macs':[B],'ttl':300}, extended_response(expires(D,EPOCH+1)), wds=stale_wds(B), leases=f'{EPOCH+1} {B} 192.0.2.12 tablet.local *\n'),
        case('TTL permanent DHCP lease bounded by requested ttl', {'macs':[B],'ttl':300}, extended_response(expires(D,EPOCH+300)), wds=stale_wds(B), leases=f'0 {B} 192.0.2.12 tablet.local *\n'),
        case('TTL duplicate identical active lease rows choose earliest finite expiry', {'macs':[B],'ttl':300}, extended_response(expires(D,EPOCH+25)), leases=LEASES+f'{EPOCH+25} {B} 192.0.2.12 tablet.local *\n'),
        case('TTL duplicate earliest finite first is order-independent', {'macs':[B],'ttl':300}, extended_response(expires(D,EPOCH+25)), leases=f'{EPOCH+25} {B} 192.0.2.12 tablet.local *\n'+LEASES),
        case('TTL duplicate permanent and finite lease chooses finite', {'macs':[B],'ttl':300}, extended_response(expires(D,EPOCH+100)), leases=LEASES+f'0 {B} 192.0.2.12 tablet.local *\n'),
        case('TTL duplicate permanent first then finite chooses finite', {'macs':[B],'ttl':300}, extended_response(expires(D,EPOCH+100)), leases=f'0 {B} 192.0.2.12 tablet.local *\n'+LEASES),
        case('TTL duplicate inactive earlier row is ignored', {'macs':[B],'ttl':300}, extended_response(expires(D,EPOCH+100)), leases=LEASES+f'{EPOCH} {B} 192.0.2.12 tablet.local *\n'),
        case('TTL exact expiry instant drops row and includes now', {'macs':[B],'ttl':300}, extended_response(), leases=f'{EPOCH} {B} 192.0.2.12 tablet.local *\n'),
        case('TTL expired by one second drops row and includes now', {'macs':[B],'ttl':300}, extended_response(), leases=f'{EPOCH-1} {B} 192.0.2.12 tablet.local *\n'),
        case('TTL old stale MAC drops when address reused; new lease alone cannot confirm new owner', {'macs':[A,UNKNOWN],'ttl':300}, extended_response(), wds=stale_wds(A), leases=f'{EPOCH-1} {A} 192.0.2.11 old-DHCP *\n{EPOCH+50} {UNKNOWN} 192.0.2.11 new-owner *\n'),
        case('TTL same IP old/new WDS members are ambiguous, suppress both', {'macs':[A,UNKNOWN],'ttl':300}, extended_response(), wds=mod_wds(lambda x:(x['members'][0].__setitem__(3,'STALE'),x['members'].append([PORT,UNKNOWN,'192.0.2.11','REACHABLE']))), leases=f'{EPOCH+50} {UNKNOWN} 192.0.2.11 new-owner *\n'),
        case('TTL new owner after old stale member vanished receives only new name', {'macs':[A,UNKNOWN],'ttl':300}, extended_response(expires({'mac':UNKNOWN,'name':'new-owner','source':'dhcp'}, EPOCH+50)), wds=mod_wds(lambda x:x['members'][0].__setitem__(slice(None),[PORT,UNKNOWN,'192.0.2.11','STALE'])), leases=f'{EPOCH+50} {UNKNOWN} 192.0.2.11 new-owner *\n'),
        case('TTL empty request has now but never expands', {'macs':[],'ttl':300}, extended_response()),
        case('TTL empty request disabled has exact old failure shape', {'macs':[],'ttl':300}, FAIL, config={}),
        case('TTL no matching MAC returns valid now with empty rows', {'macs':[UNKNOWN,FOREIGN],'ttl':300}, extended_response()),
        case('TTL full 32-MAC request valid, only one known returned', {'macs':[B]+[f'02:00:00:00:01:{i:02x}' for i in range(31)],'ttl':300}, extended_response(expires(D,EPOCH+100))),
        case('TTL optional reserved rpcd session key remains accepted without disclosure', {'macs':[B],'ttl':90,'ubus_rpc_session':'a'*32}, extended_response(expires(D,EPOCH+90))),
        case('TTL extended source absence produces now and empty', {'macs':[A,B,C],'ttl':300}, extended_response(), manual='', leases=''),
        case('TTL invalid topology produces strict old failure shape', {'macs':[A],'ttl':300}, FAIL, wds={'ok':False,'ports':[],'members':[]}),
        case('TTL unsupported epoch is rejected', {'macs':[A],'ttl':300}, FAIL, epoch=0),
        case('TTL extended 64-bit epoch supported', {'macs':[A],'ttl':300}, extended_response(expires(M,4102444800+300),epoch=4102444800), epoch=4102444800, leases=''),
    ]
    for i, ttl in enumerate((None, 0, -1, 301, 1000000000, True, False, '30', '', 1.0, 1.5, [], {}, [30])):
        out.append(case(f'invalid TTL {i}', {'macs':[A],'ttl':ttl}, FAIL))
    out += [case('TTL 33-MAC request still rejected', {'macs':[f'02:00:00:00:01:{i:02x}' for i in range(33)],'ttl':300}, FAIL),
            case('TTL duplicate MAC still rejected', {'macs':[A,A],'ttl':300}, FAIL),
            case('TTL invalid supplied even when request empty', {'macs':[],'ttl':0}, FAIL),
            case('TTL unknown parameter rejected', {'macs':[A],'ttl':300,'expires':EPOCH+99}, FAIL)]
    invalid = [None, [], {}, {'macs': None}, {'macs': '02:00:00:00:00:11'}, {'macs': {A: True}},
               {'macs': [True]}, {'macs': [A, A]}, {'macs': [A, '01:00:00:00:00:11']},
               {'macs': ['00:00:00:00:00:00']}, {'macs': ['ff:ff:ff:ff:ff:ff']},
               {'macs': ['02:00:00:00:aa:AB']}, {'macs': ['02-00-00-00-00-11']},
               {'macs': ['02:00:00:00:00:11\n']}, {'macs': ['02:00:00:00:00:1']},
               {'macs': ['02:00:00:00:00:111']}, {'macs': [A, '; echo unexpected']},
               {'macs': [f'02:00:00:00:01:{i:02x}' for i in range(33)]}, {'macs': [A], 'peer': OTHER}, {'macs':[A],'ubus_rpc_session':'bad'}, {'macs':[A],'ubus_rpc_session':True}]
    out += [case(f'invalid input {i}', req, FAIL) for i, req in enumerate(invalid)]
    return out


def ucode_command(rootfs):
    if rootfs:
        exe = rootfs / 'usr/bin/ucode'
        loader = rootfs / 'lib/ld-musl-x86_64.so.1'
        assert exe.is_file() and loader.is_file(), 'Expected verified x86_64 OpenWrt rootfs'
        return [str(loader), '--library-path', f'{rootfs}/lib:{rootfs}/usr/lib', str(exe), '-L', str(rootfs / 'usr/lib/ucode')]
    exe = shutil.which('ucode')
    if not exe:
        raise SystemExit('Provide --rootfs or install the native OpenWrt ucode interpreter')
    return [exe]


def verify_acl():
    acl = json.loads(ACL.read_text(encoding='utf-8'))
    assert len(acl) == 1, acl
    role, definition = next(iter(acl.items()))
    assert role == 'nightfall-relay-names', role
    assert set(definition) <= {'description', 'read'}, definition
    assert definition['read'] == {'ubus': {'nightfall.relay.names': ['lookup']}}, definition
    print('PASS: dedicated read-only ACL, only nightfall.relay.names.lookup; no write, file, exec or other ubus permissions', flush=True)


def verify_core(rootfs):
    tests = cases()
    with tempfile.TemporaryDirectory(prefix='nf-lookup-core-') as d:
        runner = Path(d) / 'runner.uc'
        runner.write_text('import { readfile } from "fs";\nimport { lookup } from '+json.dumps(str(CORE))+';\nlet cases=json(readfile("/dev/stdin"));\nfor(let v in cases) printf("%J\\n",lookup(...v.args));\n', encoding='utf-8')
        run = subprocess.run(ucode_command(rootfs)+[str(runner)], input=json.dumps(tests, ensure_ascii=False), text=True, capture_output=True)
        assert run.returncode == 0, run.stderr
        output = run.stdout
    lines = output.splitlines()
    assert len(lines) == len(tests), (len(lines), len(tests), output)
    for t, line in zip(tests, lines):
        actual = json.loads(line)
        wanted = t['expected']
        assert isinstance(actual,dict) and set(actual) == set(wanted), (t['name'],actual,wanted)
        if 'now' in wanted:
            assert type(actual['now']) is int and actual['now']==wanted['now'], (t['name'],actual,wanted)
        assert type(actual['ok']) is bool and isinstance(actual['rows'], list), (t['name'],actual)
        # Ordering is not contractual. Match exactly by canonical MAC; no extra information.
        assert actual['ok'] == wanted['ok'] and sorted(actual['rows'],key=lambda x:x['mac']) == sorted(wanted['rows'],key=lambda x:x['mac']), (t['name'],actual,wanted)
        assert all(set(row) == ({'mac','name','source','expires'} if 'now' in wanted else {'mac','name','source'}) for row in actual['rows']), (t['name'],actual)
        if 'now' in wanted:
            assert all(type(row['expires']) is int and actual['now'] < row['expires'] <= actual['now']+300 for row in actual['rows']), (t['name'],actual)
    print(f'PASS: {len(tests)} native ucode lookup cases; strict inputs, disabled, exact WDS scope, fresh/STALE ambiguity, manual/DHCP, bounded TTL and legacy compatibility, no disclosure', flush=True)



# This credential is synthetic, intentionally public, and exists only in the
# disposable test chroot. Its hash is generated over stdin (never argv).
FIXTURE_USER = 'nightfall-relay-names'
FIXTURE_PASSWORD = 'not-a-real-credential-test-only'
ZERO_SESSION = '0'*32


def native_auth(rootfs, wrapper_only=False):
    if not shutil.which('unshare') or not shutil.which('openssl'):
        raise SystemExit('--native-auth requires unshare and openssl')
    with tempfile.TemporaryDirectory(prefix='nf-lookup-native-auth-') as d:
        target = Path(d) / 'rootfs'
        shutil.copytree(rootfs, target, symlinks=True)
        # Only this disposable synthetic root is changed. Keep standard ACLs
        # for the denied-method checks and add the real dedicated ACL.
        for src in (RPC, ACL, CORE):
            dst = target / src.relative_to(PKG)
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, dst)
        # Copy any runtime entrypoint that is part of the server component.
        for src in (PKG/'usr/share/nightfall').glob('relay-name-lookup*.uc'):
            shutil.copy2(src, target/'usr/share/nightfall'/src.name)
        (target/'usr/libexec').mkdir(parents=True, exist_ok=True)
        fake = target/'usr/libexec/nightfall-wds'
        fake.write_text('#!/bin/sh\ncat /tmp/nf-wds-fixture.json\n')
        fake.chmod(0o755)
        (target/'tmp/nf-wds-fixture.json').write_text(json.dumps(WDS))
        (target/'etc/nightfall-devices.list').write_text(MANUAL, encoding='utf-8')
        leases = LEASES.replace(str(EPOCH+100),str(int(time.time())+3600))
        (target/'tmp/dhcp.leases').write_text(leases)
        hashed = subprocess.run(['openssl','passwd','-6','-stdin'],input=FIXTURE_PASSWORD+'\n', text=True, capture_output=True, check=True).stdout.strip()
        assert hashed.startswith('$6$')
        # No real Unix account and no shell. The synthetic rpcd-only login
        # has exactly one read role and no write role. Never print its token.
        (target/'etc/config/rpcd').write_text("config rpcd\n\toption socket '/var/run/ubus/ubus.sock'\n\toption timeout '30'\n\nconfig login 'nf_fixture'\n\toption username '"+FIXTURE_USER+"'\n\toption password '"+hashed+"'\n\tlist read 'nightfall-relay-names'\n")
        for path in ('tmp/run/ubus','tmp/run/rpcd','www','dev'):
            (target/path).mkdir(exist_ok=True,parents=True)
        for dev in ('null','urandom','random'):
            (target/'dev'/dev).touch()
        for fd, name in enumerate(('stdin','stdout','stderr')):
            (target/'dev'/name).symlink_to('/proc/self/fd/'+str(fd))
        (target/'proc').mkdir(exist_ok=True)
        userns = [] if os.geteuid()==0 else ['--user','--map-root-user']
        mode = '--_native-wrapper-child' if wrapper_only else '--_native-auth-child'
        subprocess.run(['unshare',*userns,'--mount','--net','--pid','--fork',sys.executable,str(Path(__file__).resolve()),mode,str(target)],check=True)


def verify_extended_entrypoint(lookup, target):
    """The actual executable and stock HTTP fixture share identical wire checks."""
    wds_path = target/'tmp/nf-wds-fixture.json'
    leases_path = target/'tmp/dhcp.leases'
    manual_path = target/'etc/nightfall-devices.list'
    original_wds, original_leases, original_manual = [x.read_bytes() for x in (wds_path, leases_path, manual_path)]

    def assert_ttl(req, *rows, finite=None):
        start = int(time.time())
        result = lookup(req)
        finish = int(time.time())
        assert set(result)=={'ok','now','rows'} and result['ok'] is True, result
        now = result['now']
        assert type(now) is int and start <= now <= finish, ('invalid wall clock', result)
        bounds = finite or {}
        expected = [expires(row,min(now+req['ttl'],bounds[row['mac']]) if row['mac'] in bounds else now+req['ttl']) for row in rows]
        assert sorted(result['rows'],key=lambda x:x['mac'])==sorted(expected,key=lambda x:x['mac']), (result,expected)

    try:
        wds_path.write_text(json.dumps(stale_wds(A,B,C,FOREIGN)))
        expiry = int(time.time())+60
        leases_path.write_text(f'{expiry} {A} 192.0.2.11 old-DHCP *\n{expiry} {B} 192.0.2.12 tablet.local *\n')
        # Same method accepts omitted TTL and retains the exact legacy format.
        assert lookup({'macs':[A,B,C,FOREIGN]})==response(M,D,V6)
        assert_ttl({'macs':[A,B,C,FOREIGN],'ttl':300},M,D,V6,finite={B:expiry})
        assert_ttl({'macs':[B],'ttl':1},D,finite={B:expiry})
        assert_ttl({'macs':[],'ttl':300})
        assert lookup({'macs':[A],'ttl':0})==FAIL
        assert lookup({'macs':[A],'ttl':301})==FAIL
        assert lookup({'macs':[A,A],'ttl':100})==FAIL
        # A stale address cannot inherit a different active lease's name.
        leases_path.write_text(f'{expiry} {UNKNOWN} 192.0.2.11 reused-ip *\n0 {B} 192.0.2.12 tablet.local *\n')
        assert_ttl({'macs':[A,B,UNKNOWN],'ttl':300},D)
        # Authoritative source disappearance must not emit cached names.
        leases_path.unlink()
        assert_ttl({'macs':[A,B,C],'ttl':300},M,V6)
        manual_path.unlink()
        assert_ttl({'macs':[A,B,C],'ttl':300})
        assert lookup({'macs':[A,B,C]})==EMPTY
    finally:
        for path, content in ((wds_path,original_wds),(leases_path,original_leases),(manual_path,original_manual)):
            path.write_bytes(content)


def native_auth_child(target, wrapper_only=False):
    # The network namespace contains only loopback, and all daemons use this
    # temporary chroot and socket. It is not the host's network or rpcd.
    assert os.geteuid()==0, 'native fixture must be invoked via unshare'
    subprocess.run(['mount','--make-rprivate','/'],check=True)
    for dev in ('null','urandom','random'):
        subprocess.run(['mount','--bind','/dev/'+dev,str(target/'dev'/dev)],check=True)
    subprocess.run(['mount','-t','proc','proc',str(target/'proc')],check=True)
    subprocess.run(['chroot',str(target),'/bin/busybox','ifconfig','lo','up'],check=True)
    base=['chroot',str(target)]
    if wrapper_only:
        def lookup(req):
            run=subprocess.run(base+['/usr/libexec/rpcd/nightfall.relay.names','call','lookup'], input=json.dumps(req), text=True, capture_output=True, check=True)
            return json.loads(run.stdout)
        listed=subprocess.check_output(base+['/usr/libexec/rpcd/nightfall.relay.names','list'],text=True)
        assert json.loads(listed)=={'lookup':{'macs':[], 'ttl':0}}, listed
        assert lookup({'macs':[A]})==FAIL
        (target/'etc/config/nightfall_relay_names').write_text("config lookup 'lookup'\n\toption enabled '1'\n\toption peer '"+PEER+"'\n")
        result=lookup({'macs':[A,B,FOREIGN]})
        assert result==response(M,D),result
        assert lookup({'macs':[A,A]})==FAIL
        assert lookup({'macs':[]})==EMPTY
        verify_extended_entrypoint(lookup,target)
        for ttl in (None,True,'30',1.0,1.5,{},[]):
            assert lookup({'macs':[A],'ttl':ttl})==FAIL, ('invalid wrapper TTL',ttl)
        (target/'etc/nightfall-devices.list').unlink()
        assert lookup({'macs':[A]})==response({'mac':A,'name':'old-DHCP','source':'dhcp'})
        (target/'etc/config/nightfall_relay_names').unlink()
        assert lookup({'macs':[A]})==FAIL
        print('PASS: actual executable rpcd lookup wrapper, native UCI, fixture WDS and leases in disposable chroot; OFF/ON/reread, STALE, typed bounded TTL, source absence, no foreign MAC/name leakage',flush=True)
        return
    procs=[]
    port=18087
    def daemon(*argv):
        p=subprocess.Popen(base+list(argv),stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
        procs.append(p)
        return p
    def rpc(session,obj,method,args):
        payload=json.dumps({'jsonrpc':'2.0','id':1,'method':'call','params':[session,obj,method,args]}).encode()
        req=urllib.request.Request(f'http://127.0.0.1:{port}/ubus',data=payload,headers={'Content-Type':'application/json'})
        try:
            with urllib.request.urlopen(req,timeout=4) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as e:
            if e.code in (401,403): return {'error':{'code':-32002}}
            raise
    def data(result):
        assert result.get('result',[-1])[0]==0, {'error_code':result.get('error',{}).get('code'),'ubus_status':result.get('result',[None])[0]}
        return result['result'][1]
    def denied(result):
        return ('error' in result and result['error'].get('code') in (-32002,-32003,-32601)) or ('result' in result and result['result'][0]!=0)
    try:
        daemon('/sbin/ubusd','-s','/var/run/ubus/ubus.sock')
        for _ in range(100):
            if (target/'tmp/run/ubus/ubus.sock').exists():break
            time.sleep(.05)
        else: raise AssertionError('ubusd socket not created: '+str(procs[0].poll())+' '+(procs[0].stderr.read().decode(errors='replace') if procs[0].poll() is not None else 'still running'))
        daemon('/sbin/rpcd','-s','/var/run/ubus/ubus.sock')
        daemon('/usr/sbin/uhttpd','-f','-p',f'127.0.0.1:{port}','-h','/www','-u','/ubus','-U','/var/run/ubus/ubus.sock')
        for _ in range(100):
            try:
                login=rpc(ZERO_SESSION,'session','login',{'username':FIXTURE_USER,'password':FIXTURE_PASSWORD,'timeout':60})
                if login.get('result',[1])[0]==0:break
            except (OSError,ValueError,urllib.error.URLError):pass
            time.sleep(.05)
        else: raise AssertionError('stock rpcd/uhttpd synthetic login failed')
        assert data(login)['timeout']==60 and 0<data(login)['expires']<=60
        sid=data(login)['ubus_rpc_session']
        assert isinstance(sid,str) and len(sid)==32
        assert denied(rpc(ZERO_SESSION,'nightfall.relay.names','lookup',{'macs':[A]})), 'anonymous lookup unexpectedly authorized'
        # The restricted role intentionally does not grant remote session.access.
        # Inspect the real rpcd ACL through *local root* in the disposable chroot,
        # without expanding the remote role. The session ID is synthetic and
        # never included in an assertion message or printed command.
        for obj,fun in [('nightfall.relay.names','lookup'),('file','exec'),('file','read'),('luci-rpc','getHostHints'),('uci','get'),('uci','set'),('service','list')]:
            params={'ubus_rpc_session':sid,'scope':'ubus','object':obj,'function':fun}
            acl_call=subprocess.run(base+['/bin/ubus','-S','-s','/var/run/ubus/ubus.sock','call','session','access',json.dumps(params)],capture_output=True,text=True)
            assert acl_call.returncode==0, ('isolated local ACL check failed',obj,fun)
            got=json.loads(acl_call.stdout)
            assert got['access']==(obj=='nightfall.relay.names'), (obj,fun,got['access'])
        result=data(rpc(sid,'nightfall.relay.names','lookup',{'macs':[A]}))
        assert result==FAIL, result
        (target/'etc/config/nightfall_relay_names').write_text("config lookup 'lookup'\n\toption enabled '1'\n\toption peer '"+PEER+"'\n")
        result=data(rpc(sid,'nightfall.relay.names','lookup',{'macs':[A,B,FOREIGN]}))
        assert result['ok'] is True and sorted(result['rows'],key=lambda x:x['mac'])==[M,D], result
        assert data(rpc(sid,'nightfall.relay.names','lookup',{'macs':[A,A]}))==FAIL
        assert data(rpc(sid,'nightfall.relay.names','lookup',{'macs':[]}))==EMPTY
        verify_extended_entrypoint(lambda req:data(rpc(sid,'nightfall.relay.names','lookup',req)),target)
        # Typed RPC may reject the wrong JSON type before the handler, or
        # the handler must reject it; neither may silently become legacy.
        for ttl in ('30',True,1.5,{},[]):
            invalid=rpc(sid,'nightfall.relay.names','lookup',{'macs':[A],'ttl':ttl})
            assert denied(invalid) or data(invalid)==FAIL, ('invalid native RPC ttl',ttl)
        # Reread on every lookup, with no need to restart or cache stale names.
        (target/'etc/nightfall-devices.list').unlink()
        assert data(rpc(sid,'nightfall.relay.names','lookup',{'macs':[A]}))==response({'mac':A,'name':'old-DHCP','source':'dhcp'})
        (target/'etc/config/nightfall_relay_names').unlink()
        assert data(rpc(sid,'nightfall.relay.names','lookup',{'macs':[A]}))==FAIL
        print('PASS: stock rpcd HTTP authenticated lookup OFF/ON/reread, STALE, typed TTL, source absence, no foreign MAC/name leakage',flush=True)
        # Actual uhttpd enforces session ACL, not merely checks the JSON file.
        assert denied(rpc(sid,'file','exec',{'command':'/bin/true'})), 'read-only credential unexpectedly can execute files'
        assert denied(rpc(sid,'uci','get',{'config':'network'})), 'read-only credential unexpectedly can read UCI'
        assert denied(rpc(sid,'file','read',{'path':'/etc/openwrt_release'})), 'read-only credential unexpectedly can read files'
        assert denied(rpc(sid,'luci-rpc','getHostHints',{})), 'read-only credential unexpectedly can list host hints'
        # procd/service is absent in this stripped native fixture. Its
        # local rpcd ACL was explicitly denied above; an object-not-found
        # error from HTTP is not the same protocol code as access denied.
        service=rpc(sid,'service','list',{})
        assert 'error' in service or denied(service), 'read-only credential unexpectedly obtained service data'
        assert denied(rpc(sid,'uci','set',{'config':'network','section':'lan','values':{}})), 'read-only credential unexpectedly can write UCI'
        destroy=rpc(sid,'session','destroy',{})
        if not denied(destroy):
            assert denied(rpc(sid,'nightfall.relay.names','lookup',{'macs':[A]}))
        short=data(rpc(ZERO_SESSION,'session','login',{'username':FIXTURE_USER,'password':FIXTURE_PASSWORD,'timeout':2}))
        assert short['timeout']==2 and 0<short['expires']<=2
        time.sleep(3)
        assert denied(rpc(short['ubus_rpc_session'],'nightfall.relay.names','lookup',{'macs':[A]})), 'idle session did not expire'
        print('PASS: dedicated session destroy remains best-effort; short idle session expired',flush=True)
        print('PASS: stock OpenWrt rpcd + uhttpd authenticated lookup on isolated loopback; anonymous denied, dedicated role cannot execute/read/configure, OFF/ON/reread, no foreign MAC/name leakage',flush=True)
    finally:
        for p in reversed(procs):
            if p.poll() is None:p.terminate()
            try:p.wait(timeout=2)
            except subprocess.TimeoutExpired:p.kill();p.wait()
            if p.stderr:p.stderr.close()


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--rootfs',type=Path)
    p.add_argument('--_native-auth-child',type=Path,help=argparse.SUPPRESS)
    p.add_argument('--_native-wrapper-child',type=Path,help=argparse.SUPPRESS)
    p.add_argument('--native-wrapper',action='store_true',help='Run the real rpcd executable and UCI in an isolated disposable chroot (no socket or daemon needed)')
    p.add_argument('--native-auth',action='store_true',help='Also run stock rpcd and uhttpd in a disposable isolated user+network namespace')
    args=p.parse_args()
    if args._native_auth_child or args._native_wrapper_child:
        native_auth_child((args._native_auth_child or args._native_wrapper_child).resolve(),wrapper_only=bool(args._native_wrapper_child))
        return
    verify_acl()
    verify_core(args.rootfs.resolve() if args.rootfs else None)
    for enabled,wrapper_only in ((args.native_wrapper,True),(args.native_auth,False)):
        if enabled:
            if not args.rootfs: p.error('native wrapper/auth requires --rootfs')
            native_auth(args.rootfs.resolve(),wrapper_only=wrapper_only)


if __name__ == '__main__':
    main()
