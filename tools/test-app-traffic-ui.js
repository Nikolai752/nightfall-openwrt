#!/usr/bin/env node
'use strict';
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'luci-theme-nightfall/htdocs/luci-static/resources/nightfall-overview.js'), 'utf8');
const identityStart = source.indexOf('function normIp(');
const identityEnd = source.indexOf('\n/* мини-график строки:', identityStart);
if (identityStart < 0 || identityEnd < 0) throw new Error('top client identity helpers not found');
const identityApi = vm.runInNewContext(source.slice(identityStart, identityEnd) + '\n;({ topClientIdentity, topClientDisplayNames });');
const start = source.indexOf('function sumApps(');
const end = source.indexOf('\nfunction appsCard()', start);
if (start < 0 || end < 0) throw new Error('sumApps() not found');
const sumApps = vm.runInNewContext('(' + source.slice(start, end).replace(/^function sumApps/, 'function') + ')', { ymd: d => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate() });
const diag = vm.runInNewContext('(' + source.slice(source.indexOf('function appDiagnostics('), start) + ')');
const sample = { sources: [['a', 100,0,10,0,0,5,20], ['b',20,0,0,0,0,0,0]], otherFlows: [['a'],['b']] };
check(diag(sample,'a').flows.length === 1 && diag(sample,'a').totals.join() === '100,0,10,0,0,5,20', 'device diagnostics');
check(diag(sample,'').totals[0] === 120, 'all device diagnostics');
const repeater = '02:31:70:22:00:1D';
const clients = identityApi.topClientIdentity({
  leases: [
    ['192.168.7.110', '02:31:70:22:00:15', 'Client A'],
    ['192.168.7.132', '02:31:70:22:00:19', 'Client B'],
    ['192.168.7.185', '02:31:70:22:00:17', 'Client C'],
    ['192.168.7.216', repeater, 'RE3000']
  ],
  neigh: [
    ['192.168.7.110', repeater], ['192.168.7.132', repeater],
    ['192.168.7.185', repeater], ['192.168.7.216', repeater]
  ]
}, {
  [repeater]: { name: 'RE3000', ipaddrs: ['192.168.7.110', '192.168.7.132', '192.168.7.185', '192.168.7.216'] }
});
function check(ok, message) { if (!ok) throw new Error('FAIL: ' + message); }
check(clients.ipMac['192.168.7.110'] === '02:31:70:22:00:15', 'DHCP client MAC wins over the repeater proxy neighbour');
check(clients.ipMac['192.168.7.132'] === '02:31:70:22:00:19', 'second downstream client stays separate');
check(clients.ipMac['192.168.7.185'] === '02:31:70:22:00:17', 'third downstream client stays separate');
check(clients.ipMac['192.168.7.216'] === repeater, 'the repeater itself keeps its own DHCP MAC');
check(new Set(['192.168.7.110', '192.168.7.132', '192.168.7.185'].map(ip => clients.ipMac[ip])).size === 3, 'clients behind the repeater do not collapse into one top-client row');
const duplicateTabletNames = identityApi.topClientDisplayNames([
  { k: 'AA:BB:CC:DD:EE:01', name: 'Example-Tablet.lan', ip: '192.168.7.191' },
  { k: 'AA:BB:CC:DD:EE:02', name: 'Example-Tablet.lan', ip: '192.168.7.132' },
  { k: 'AA:BB:CC:DD:EE:03', name: 'Example-Desktop.lan', ip: '192.168.7.214' }
]);
check(duplicateTabletNames['AA:BB:CC:DD:EE:01'] === 'Example-Tablet.lan · 192.168.7.191', 'first repeated hostname is disambiguated by IP');
check(duplicateTabletNames['AA:BB:CC:DD:EE:02'] === 'Example-Tablet.lan · 192.168.7.132', 'second repeated hostname is disambiguated by IP');
check(duplicateTabletNames['AA:BB:CC:DD:EE:03'] === 'Example-Desktop.lan', 'unique hostname remains unchanged');
const staleTabletHint = identityApi.topClientIdentity({
  leases: [['192.168.7.191', '02:31:70:22:00:1E', 'Example-Tablet']],
  neigh: [['192.168.7.110', '02:31:70:22:00:1D']]
}, {
  '02:31:70:22:00:15': { name: 'Example-Tablet.lan', ipaddrs: ['192.168.7.110'] }
});
check(staleTabletHint.ambiguousHintNames.has('192.168.7.110'), 'a stale host hint cannot copy the DHCP name from a different MAC');
check(!staleTabletHint.ipName['192.168.7.110'], 'conflicting stale hostname is suppressed for the unleased address');
const ipv6Clients = identityApi.topClientIdentity({ neigh: [['fd00::1', 'AA:BB:CC:DD:EE:FF'], ['fd00::2', 'AA:BB:CC:DD:EE:FF']] }, {});
check(ipv6Clients.ipMac['fd00:0000:0000:0000:0000:0000:0000:0001'] === 'AA:BB:CC:DD:EE:FF', 'a MAC with multiple IPv6 privacy addresses is not mistaken for a proxy repeater');
const data = {
  today: '20261118',
  day: [
    ['192.0.2.10', 'YouTube', 'VPN', 700, 30],
    ['192.0.2.10', 'YouTube', 'Direct', 200, 10],
    ['192.0.2.10', 'Прочее · okcdn.ru', 'Direct', 900, 50],
    ['192.0.2.10', 'Прочее', 'Unknown', 300, 20],
    ['192.0.2.11', 'Telegram', 'VPN', 500, 10]
  ],
  hist: [
    ['20261117', '192.0.2.10', 'Прочее · rtbcdn.ru', 'Direct', 100, 5],
    ['20261117', '192.0.2.11', 'Telegram', 'VPN', 200, 5]
  ]
};
let result = sumApps(data, 1, '');
check(result.recognized === 1450 && result.coverage === 1450 / 2720 * 100, 'recognized traffic excludes both Other formats');
check(sumApps({}, 1, '').coverage === null, 'no traffic has no percentage');
check(sumApps({ day: [['a','Прочее','VPN',1,1]] }, 1, '').coverage === 0, 'all unknown');
check(sumApps({ day: [['a','OpenAI','Unknown',2,1,3,3]] }, 1, '').coverage === 100, 'unknown route still identifies app and overlapping Steer is not added');
check(result.routes.VPN === 1240, 'today VPN total');
check(result.routes.Direct === 1160, 'today Direct total');
check(result.routes.Unknown === 320, 'today Unknown total');
check(result.other['okcdn.ru\u001fDirect'][0] === 900, 'domain key uses unit separator');
check(result.other['\u001fUnknown'][0] === 300, 'domainless Unknown bucket');
result = sumApps(data, 7, '192.0.2.10');
check(result.recognized === 940 && result.coverage === 940 / 2315 * 100, 'coverage respects device and history');
check(result.routes.VPN === 730, 'device filter + history VPN');
check(result.routes.Direct === 1265, 'device filter + history Direct');
check(result.routes.Unknown === 320, 'device filter + Unknown');
check(source.includes("fs.exec_direct(HIST, [ 'apps', 'summary' ], 'json')"), 'application history uses direct JSON transport for large responses');
check(!source.includes("fs.exec(HIST, [ 'apps', 'summary' ])"), 'application history no longer uses the oversized ubus response path');
check(source.includes('k.split(String.fromCharCode(31))'), 'Other chip parser splits the actual unit separator');
check(source.includes('fmtBytes(r.routes[route])'), 'route badges expose byte totals without hover');
check(source.includes('nf-apps-other-row'), 'unclassified traffic uses readable structured rows');
check(source.includes('Общие CDN и конфликтующие домены остаются здесь'), 'UI explains why shared CDNs stay unclassified');
check(source.includes("'Неизв.'"), 'unknown route label is explicit, not a question mark');
check(source.includes('IP без DNS-имени'), 'missing DNS is explained separately');
check(source.includes('Общий IP / CDN'), 'shared CDN conflict is visible');
check(source.includes('DoH/DoT, внешний DNS'), 'UI lists possible reasons without claiming certainty');
const steerSample = { today: '20261212', day: [
  ['a', 'OpenAI', 'VPN', 200, 100, 150, 260], ['b', 'YouTube', 'Direct', 30, 20, 50],
  ['a', 'Прочее · Общий IP (CDN)', 'Unknown', 100, 100, 200, 100], ['a', 'Old', 'Direct', 30, 20]
], hist: [['20261211', 'a', 'OpenAI', 'VPN', 500, 300, 400, 500], ['20261101', 'a', 'OpenAI', 'VPN', 100, 50, 150, 100]] };
check(sumApps(steerSample, 1, '').matchBytes === 360, 'IP overlap includes CDN without inferring an app');
check(sumApps(steerSample, 7, 'a').matchBytes === 860, 'IP overlap by device and period');
check(sumApps(steerSample, 1, '').steerBytes === 200, 'Steer excludes ambiguous and legacy rows');
check(sumApps(steerSample, 7, 'a').steerBytes === 550, 'Steer respects device and period filters');
check(sumApps(steerSample, 1, 'a').routes.VPN === 300, 'Steer is a subset, never additional traffic');
check(source.includes("detailsButton(tr('Не распознано')") && source.includes("tr('Диагностика распознавания'), hint"), 'both lists open from the application card');
check(source.includes("class: 'nf-dlg-bg nf-apps-overlay'") && source.includes("'aria-haspopup': 'dialog'"), 'Overview dialog surface and trigger');
check(!source.includes('showFlows ? flows') && !source.includes('showOther ? top'), 'no inline expansion or truncation');
check(source.includes('idle(el) || busy || EDITING || detailsOpen'), 'polling leaves an open dialog and its trigger intact');
// LuCI can render a null child as literal text. Exercise both optional fields.
const buttonSource = source.slice(source.indexOf('function detailsButton('), source.indexOf('const health =', source.indexOf('function detailsButton(')));
for (const amount of ['', '1 GB']) {
  const elements = [];
  function E(tag, attrs, children = []) {
    check(![].concat(children).some(child => child == null), 'no null children in ' + attrs.class);
    const node = { tag, attrs, focus() {}, addEventListener() {}, appendChild() {}, querySelectorAll: () => [] };
    elements.push(node);
    return node;
  }
  const button = vm.runInNewContext('let detailsOpen = false;\n' + buttonSource + '\n;detailsButton', {
    E, tr: text => text, window: { requestAnimationFrame() {} },
    document: { querySelector: () => null, body: { appendChild() {} } }
  });
  button('Test', 'DNS', amount, 'net', 'Today', () => []).attrs.click();
  check(elements.filter(el => ['strong', 'b'].includes(el.tag)).length === (amount ? 3 : 1), 'optional amount in button and dialog');
  check(!elements.some(el => el.attrs.class === 'nf-apps-find'), 'no empty search row');
}
console.log('Application traffic UI tests: all passed.');
