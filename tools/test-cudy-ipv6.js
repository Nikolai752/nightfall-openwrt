#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '../luci-app-nightfall-monitor/htdocs/luci-static/resources/nightfall-cudy-ipv6.js'), 'utf8');
const { ipv6For } = new Function('baseclass', src)({ extend: methods => methods });
const client = '02:31:70:22:00:1e', relay = '02:31:70:22:00:1d';
const other = '02:31:70:22:00:1a';
const a = 'fd42:007a:0001:0000:0000:0000:0000:001e', b = 'FD42:7A:1::1E';
const r = (ip, mac = client, state = 'REACHABLE', scope = 'lan') => [ip, mac, state, scope];
const check = (rows, expected, mac = client, radios = [relay]) => assert.deepEqual(ipv6For(mac, rows, radios), expected);

check([r(a), r(b, client.toUpperCase()), r('2001:DB8::22')], ['2001:db8::22', 'fd42:7a:1::1e']);
check([r(a), r(b, other)], []);
check([r(a), r(b, other, 'STALE', 'remote')], []);
check([r(a), r(b, relay)], []);
check([r(a), r(b, '', 'INCOMPLETE')], []);
check([r(a, relay)], []);
check([r(a, relay)], [], relay);
check([r(a)], [], client, [client.toUpperCase()]);
check([r(a)], [], '03:31:70:22:00:1e');
check([r(a)], [], '00:00:00:00:00:00');
check([r(a)], [], client, ['bad']);
check([r(a)], [], client, null);
check([], []);
check([null, {}, r(a, client, 'REACHABLE', 'remote')], []);
check([[a, client, 'REACHABLE']], []); // old RPC payload lacks scope
check([r(a, client, 'REACHABLE', 'br-lan')], []); // unverified scope
check(['STALE', 'DELAY', 'PROBE', 'INCOMPLETE', 'FAILED', 'PERMANENT', 'NOARP', ''].map(s => r(a, client, s)), []);
check([r(a), r('192.168.1.1'), r('192.168.001.001')], ['fd42:7a:1::1e']);
check([r(a), r('192.168.1.1'), r('192.168.1.2')], []); // probable shared MAC
check([r('192.168.1.2'), r(a, relay)], []); // never infer from IPv4
check([r('fd00:::1'), r('fd00:1:2:3:4:5:6:7:8'), r('fd00:1:2:3:4:5:6'), r('fd00::1::2'), r('fd00::10000'),
	r('fd00::1%br-lan'), r('fd00::1/64'), r('::'), r('::1'), r('ff02::1'), r('fe80::1'), r('::ffff:192.0.2.1'),
	r('192.0.2.17'), r('fd00::1\n'), r('fd00::1 ')], []);
check([r('fc00::1'), r('3fff::1'), r('2001:0:0:1:0:0:2:3')], ['2001::1:0:0:2:3','3fff::1','fc00::1']);
const input = [r(a)];
const saved = JSON.stringify(input);
check(input, ['fd42:7a:1::1e']);
assert.equal(JSON.stringify(input), saved);
console.log('OK: optional Cudy IPv6 endpoint evidence (scope, ambiguity, MAC, NUD state, IPv6 normalization)');
