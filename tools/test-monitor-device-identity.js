#!/usr/bin/env node
'use strict';

// Regression tests for authoritative DHCP identity, proxy neighbours and ordinary networks.
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root,
  'luci-app-nightfall-monitor/htdocs/luci-static/resources/nightfall-monitor-traffic.js'), 'utf8');
const savedAliases = { '02:31:70:22:00:1E': 'Планшет' };
const context = {
  _: msgid => msgid,
  window: { localStorage: { getItem: key => key === 'nightfall-names-v1' ? JSON.stringify(savedAliases) : null } }
};
context.baseclass = { extend: methods => methods };
Object.assign(context, vm.runInNewContext('(function () {\n' + source + '\n})()', context));

const repeater = '02:31:70:22:00:1D';
const station24 = '02:31:70:22:00:1B';
const reMgmt = '02:31:70:22:00:1C';
const pad = '02:31:70:22:00:1E';
const yandex = '02:31:70:22:00:19';
const iphone = '02:31:70:22:00:1A';
const unknown = '02:31:70:22:00:15';
const direct = '02:31:70:22:00:13';

const leases = [
  ['192.168.7.110', unknown, ''],
  ['192.168.7.132', yandex, 'Example-Speaker'],
  ['192.168.7.180', iphone, 'iPhone'],
  ['192.168.7.191', pad, 'Example-Tablet'],
  ['192.168.7.216', reMgmt, 'RE3000'],
  ['192.168.7.214', direct, 'Example-Desktop']
];
const hints = {
  [repeater]: {
    ipaddrs: ['192.168.7.110', '192.168.7.132', '192.168.7.180', '192.168.7.191', '192.168.7.216'],
    ip6addrs: ['fe80::413:2dc3:bce4:21a9'], name: 'Example-Tablet.lan'
  },
  [unknown]: { ipaddrs: ['192.168.7.110'], ip6addrs: [] },
  [yandex]: { ipaddrs: ['192.168.7.132'], ip6addrs: [], name: 'Example-Speaker.lan' },
  [iphone]: { ipaddrs: ['192.168.7.180'], ip6addrs: [], name: 'iPhone.lan' },
  [pad]: { ipaddrs: ['192.168.7.191'], ip6addrs: [], name: 'Example-Tablet.lan' },
  [reMgmt]: { ipaddrs: ['192.168.7.216'], ip6addrs: [], name: 'RE3000.lan' },
  [direct]: { ipaddrs: ['192.168.7.214'], ip6addrs: [], name: 'Example-Desktop.lan' }
};
const neighbours = [
  ['192.168.7.110', repeater, 'REACHABLE'],
  ['192.168.7.132', repeater, 'REACHABLE'],
  ['192.168.7.180', repeater, 'STALE'],
  ['192.168.7.191', repeater, 'REACHABLE'],
  ['192.168.7.216', repeater, 'REACHABLE'],
  ['192.168.7.214', direct, 'REACHABLE']
];
const wifi = [
  { mac: station24, signal: -53, ssid: '2.4 GHz', band: '2g' },
  { mac: repeater, signal: -64, ssid: '5 GHz', band: '5g' },
  { mac: direct, signal: -51, ssid: '2.4 GHz', band: '2g' }
];

// Unmapped IPv6 flows must remain separate by normalized address, not collapse into one row.
const v6a = 'fd42:7a:1:1::805';
const v6b = 'fd42:7a:1:1::806';
assert.notStrictEqual(context.monitorDeviceRowKey(v6a, '', false),
  context.monitorDeviceRowKey(v6b, '', false), 'different unidentified IPv6 clients keep separate traffic rows');
assert.strictEqual(context.monitorDeviceRowKey('fd42:7a:1:1::805', '', false),
  context.monitorDeviceRowKey(v6a, '', false), 'equivalent IPv6 spellings share one traffic row');
assert.strictEqual(context.monitorDeviceRowKey(v6a, pad, false), pad,
  'a DHCP/host-hint-resolved IPv6 address groups under its endpoint MAC');
assert.strictEqual(context.monitorDeviceRowKey(v6a, '', true), 'router',
  'router-owned IPv6 traffic remains excluded from client rows');

const resolved = context.monitorBuildIpMacMap(hints, neighbours, wifi, leases);
assert.strictEqual(resolved['192.168.7.110'], unknown, 'DHCP MAC must beat the false proxy host-hint');
assert.strictEqual(resolved['192.168.7.132'], yandex, 'Yandex Station must keep its DHCP MAC');
assert.strictEqual(resolved['192.168.7.180'], iphone, 'iPhone must keep its DHCP MAC');
assert.strictEqual(resolved['192.168.7.191'], pad, 'Redmi Pad must keep its own DHCP MAC');
assert.strictEqual(resolved['192.168.7.216'], reMgmt, 'range-extender management lease must keep its own MAC');
assert.strictEqual(resolved['192.168.7.214'], direct, 'direct Wi-Fi client keeps its real MAC');
assert.notStrictEqual(resolved['192.168.7.110'], repeater, 'proxy station MAC must never replace endpoint MAC');
assert.strictEqual(context.monitorCustomDeviceName(pad), 'Планшет', 'theme MAC alias is visible to the monitor');
assert.strictEqual(context.monitorDeviceDisplayName('192.168.7.191', pad, hints, leases), 'Планшет', 'MAC alias overrides DHCP hostname in the device list');
assert.strictEqual(context.monitorDeviceDisplayName('192.168.7.110', unknown, { [unknown]: { name: 'Example-Tablet.lan' } }, leases), '192.168.7.110', 'stale host hint cannot copy a hostname owned by another leased MAC');

const totals = context.sumMonitorDeviceDailyTraffic([
  ['192.168.7.110', 100, 10], ['192.168.7.132', 200, 20],
  ['192.168.7.180', 300, 30], ['192.168.7.191', 400, 40],
  ['192.168.7.214', 500, 50]
], hints, neighbours, wifi, new Set(), leases);
const totalsByMac = Object.fromEntries(totals.map(x => [x.mac, x.total]));
assert.strictEqual(totalsByMac[unknown], 110);
assert.strictEqual(totalsByMac[yandex], 220);
assert.strictEqual(totalsByMac[iphone], 330);
assert.strictEqual(totalsByMac[pad], 440);
assert.strictEqual(totalsByMac[direct], 550);
assert(!Object.prototype.hasOwnProperty.call(totalsByMac, repeater), 'traffic is not merged into repeater radio MAC');

const wifiRows = context.monitorBuildWifiDisplayRows(wifi, hints, neighbours, leases);
const stationRow = wifiRows.find(x => x.mac === repeater);
assert(stationRow && stationRow.proxyStation, 'shared active neighbour is marked as a bridge station');
assert.strictEqual(stationRow.displayName, 'RE3000', 'bridge station uses infrastructure lease name, not downstream alias');
const downstream = wifiRows.filter(x => x.proxy);
assert.strictEqual(downstream.length, 4, 'four endpoints are shown behind bridge; management record is not duplicated');
assert.deepStrictEqual(new Set(downstream.map(x => x.mac)), new Set([unknown, yandex, iphone, pad]));
assert.strictEqual(downstream.find(x => x.mac === pad).displayName, 'Планшет', 'MAC alias is used for a client behind the repeater');

// Ordinary network, no repeater: a direct client remains one row and gets no special marker.
const ordinaryHints = { [direct]: { ipaddrs: ['192.0.2.10'], ip6addrs: [], name: 'Phone.lan' } };
const ordinaryLeases = [['192.0.2.10', direct, 'Phone']];
const ordinaryWifi = [{ mac: direct, signal: -55, band: '5g', ssid: 'Home' }];
const ordinary = context.monitorBuildWifiDisplayRows(ordinaryWifi, ordinaryHints,
  [['192.0.2.10', direct, 'REACHABLE']], ordinaryLeases);
assert.strictEqual(ordinary.length, 1, 'no repeater means no synthetic downstream rows');
assert(!ordinary[0].proxy && !ordinary[0].proxyStation);
assert.strictEqual(context.monitorBuildIpMacMap(ordinaryHints,
  [['192.0.2.10', direct, 'REACHABLE']], ordinaryWifi, ordinaryLeases)['192.0.2.10'], direct);

// A shared proxy MAC without DHCP evidence cannot identify several downstream IPs.
const noLeaseProxy = context.monitorBuildIpMacMap({}, [
  ['192.0.2.20', repeater, 'REACHABLE'], ['192.0.2.21', repeater, 'STALE']
], [{ mac: repeater }], []);
assert(!noLeaseProxy['192.0.2.20'] && !noLeaseProxy['192.0.2.21']);

// Conflicting DHCP leases stay unresolved; hints and neighbour data cannot choose one.
const ambiguousIp = '192.0.2.30';
const ambiguous = context.monitorBuildIpMacMap({
  [unknown]: { ipaddrs: [ambiguousIp], ip6addrs: [] }
}, [[ambiguousIp, direct, 'REACHABLE']], [{ mac: direct }], [
  [ambiguousIp, unknown, 'client-a'], [ambiguousIp, direct, 'client-b']
]);
assert(!ambiguous[ambiguousIp], 'ambiguous DHCP IP is not assigned to an arbitrary MAC');

// Legacy/static configurations retain a unique host-hint fallback without DHCP.
const legacy = context.monitorBuildIpMacMap({
  [direct]: { ipaddrs: ['192.0.2.50'], ip6addrs: [], name: 'Legacy.lan' }
}, [['192.0.2.50', direct, 'REACHABLE']], [{ mac: direct }], []);
assert.strictEqual(legacy['192.0.2.50'], direct);
assert(context.monitorIsInfrastructureName('RE3000.lan'));
assert(!context.monitorIsInfrastructureName('Example-Tablet.lan'));

// The production history endpoint exposes live DHCP leases to the UI.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nightfall-identity-'));
try {
  const leaseFile = path.join(tmp, 'dhcp.leases');
  const neighFile = path.join(tmp, 'neigh');
  const now = Math.floor(Date.now() / 1000);
  fs.writeFileSync(leaseFile, [
    [now + 3600, unknown.toLowerCase(), '192.168.7.110', '*'].join(' '),
    [now + 3600, reMgmt.toLowerCase(), '192.168.7.216', 'RE3000'].join(' ')
  ].join('\n') + '\n');
  fs.writeFileSync(neighFile, '');
  const history = path.join(root, 'luci-app-nightfall-monitor/root/usr/libexec/nightfall-history');
  const output = execFileSync('sh', [history, 'devices'], {
    encoding: 'utf8',
    env: { ...process.env, NF_DIR: path.join(tmp, 'state'), NF_LEASES: leaseFile, NF_NEIGH: neighFile }
  });
  const payload = JSON.parse(output);
  assert.deepStrictEqual(payload.leases, [
    ['192.168.7.110', unknown, ''], ['192.168.7.216', reMgmt, 'RE3000']
  ], 'devices endpoint returns valid DHCP leases with names');

  // Exercise the real access helper against the same repeater topology as the Wi-Fi card.
  const block = path.join(root, 'luci-app-nightfall-monitor/root/usr/libexec/nightfall-block');
  const wifiFile = path.join(tmp, 'wifi'), probe = path.join(tmp, 'probe');
  const called = path.join(tmp, 'called'), rules = path.join(tmp, 'rules');
  const env = { ...process.env, NF_DIR: tmp, NF_LEASES: leaseFile, NF_NEIGH: neighFile, NF_WIFI: wifiFile,
    NF_IP: probe, NF_PING: probe, NF_PORTMAP: '/dev/null', NF_PROC: tmp, NF_DEVICES: path.join(tmp,'devices'),
    NF_BLOCK: rules, NF_GROUPS: path.join(tmp,'groups'), NF_BLOCKLOG: path.join(tmp,'log'), NF_NFT: 'true', NF_NOTIFY: 'true' };
  fs.writeFileSync(probe, '#!/bin/sh\necho "$*" >> "$NF_DIR/called"\nexit 1\n', {mode:0o755});
  const run = (...args) => execFileSync('sh', [block, ...args], {encoding:'utf8', env});
  fs.writeFileSync(wifiFile, [station24,repeater,direct].join('\n')+'\n');
  const clients = [
    ['192.168.7.155',pad,station24,'DELAY'],
    ['192.168.7.180',iphone,repeater,'PROBE'],
    ['192.168.7.110',unknown,repeater,'REACHABLE'],
    ['192.168.7.185','02:00:00:00:00:85',repeater,'REACHABLE'],
    ['192.168.7.132',yandex,repeater,'STALE']
  ];
  fs.writeFileSync(leaseFile, clients.map(([ip,m])=>'0 '+m+' '+ip+' * *\n').join(''));
  fs.writeFileSync(neighFile, clients.map(([ip,,hop,s])=>ip+' dev br-lan lladdr '+hop+' '+s+'\n').join(''));
  const diag=run('diagnose');
  assert(diag.includes('RELAY 192.168.7.155 '+pad.toLowerCase()+' '+station24.toLowerCase()+' DELAY online'));
  assert(!fs.existsSync(called) && !fs.existsSync(rules),'diagnosis must be passive');
  const devices=()=>JSON.parse(run('list','access')).devices;
  const rows=devices();
  const inferred=context.monitorBuildWifiDisplayRows(wifi,{},clients.map(([ip,,m,s])=>[ip,m,s]),clients.map(([ip,m])=>[ip,m,''])).filter(r=>r.proxy);
  assert.strictEqual(inferred.length,5);
  for (const client of inferred) {
    const row=rows.find(d=>d.ip===client.ip);
    assert.strictEqual(row.mac,client.mac.toLowerCase());
    assert.strictEqual(row.upstream,client.upstream.toLowerCase());
    assert.strictEqual(row.proxyState,client.proxyState);
    assert.strictEqual(row.online,['REACHABLE','DELAY','PROBE'].includes(client.proxyState));
    assert(!row.wifi && !row.connection,'no fabricated direct link or LAN port');
  }
  assert(!fs.existsSync(called),'relay neighbour entries must not be flushed');
  assert(rows.find(d=>d.mac===direct.toLowerCase()).wifi);
  assert(!rows.some(d=>[station24,repeater].includes(d.mac.toUpperCase())));
  for (const args of [['block',repeater],['sadd',station24,'12:00','13:00'],['quota',repeater,'128']])
    assert.strictEqual(JSON.parse(run(...args)).ok,false);
  assert(!fs.existsSync(rules),'never write a shared relay rule');
  assert(JSON.parse(run('block',pad,'Pad')).ok);
  assert.strictEqual(fs.readFileSync(rules,'utf8').split('|')[0],pad.toLowerCase());
  assert(JSON.parse(run('unblock',pad)).ok);

  // Neither duplicate leases nor an expired lease establish an endpoint identity.
  fs.appendFileSync(leaseFile,'0 02:00:00:00:00:01 192.168.7.155 other *\n1 02:00:00:00:00:02 192.168.7.200 old *\n');
  fs.appendFileSync(neighFile,'192.168.7.200 dev br-lan lladdr '+repeater+' REACHABLE\n');
  const ambiguous=devices().filter(d=>['192.168.7.155','192.168.7.200'].includes(d.ip));
  assert(ambiguous.every(d=>!d.online && !d.upstream));
  assert(run('diagnose').includes('UNKNOWN 192.168.7.155'));
  console.log('OK: repeater presence, passive diagnosis, per-client MAC and shared radio protection.');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log('OK: DHCP identity wins, proxy MACs do not merge clients, and non-repeater networks remain unchanged.');
