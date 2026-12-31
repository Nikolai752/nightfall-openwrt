#!/usr/bin/env node
'use strict';
const fs = require('fs');
const vm = require('vm');
const source = fs.readFileSync('luci-app-nightfall-monitor/htdocs/luci-static/resources/nightfall-monitor-traffic.js', 'utf8');
const api = vm.runInNewContext('(function () {\n' + source + '\n})()', {
  baseclass: { extend: methods => methods }, _: msgid => msgid
});
const check = (ok, message) => { if (!ok) throw new Error('FAIL: ' + message); };
const data = {
  today: '20261118',
  enabled: 1,
  day: [
    ['192.0.2.10', 'ВКонтакте', 'VPN', 700, 30],
    ['192.0.2.10', 'ВКонтакте', 'Direct', 200, 10],
    ['192.0.2.10', 'Прочее · okcdn.ru', 'Direct', 900, 50],
    ['192.0.2.10', 'Прочее · Нет DNS-имени', 'Unknown', 300, 20],
    ['192.0.2.11', 'Telegram', 'VPN', 500, 10],
    ['192.0.2.11', 'Прочее · doubleclick.net', 'Direct', 100, 5]
  ],
  hist: [
    ['20261117', '192.0.2.10', 'Прочее · rtbcdn.ru', 'Direct', 100, 5],
    ['20261117', '192.0.2.11', 'Telegram', 'VPN', 200, 5],
    ['20261101', '192.0.2.10', 'YouTube', 'VPN', 999, 1]
  ]
};
for (const name of ['Кинопоиск', 'Яндекс Музыка', 'Яндекс · стриминг']) check(api.appTrafficCategory(name) === 'Видео и развлечения', name + ' category');
check(api.appTrafficCategory('Яндекс') === 'Поиск и сервисы', 'generic Yandex stays in search and services');
const all = api.sumMonitorAppTraffic(data, 7, '');
check(all.routes.VPN === 1445, 'VPN total across today and history');
check(all.routes.Direct === 1370, 'Direct total across today and history');
check(all.routes.Unknown === 320, 'Unknown route total');
check(all.total === 3135, 'grand total');
check(all.categories.reduce((sum, category) => sum + category.total, 0) === all.total, 'category totals reconcile with grand total');
check(all.categories.find(x => x.name === 'Социальные сети').total === 940, 'social category aggregation');
check(all.categories.find(x => x.name === 'CDN и инфраструктура').total === 950, 'shared CDN stays infrastructure, not a social app');
check(all.categories.find(x => x.name === 'Реклама и аналитика').total === 105, 'ad and analytics classification');
check(all.categories.find(x => x.name === 'Не определено').total === 425, 'missing DNS and uncertain domains remain unclassified');
const sharedIp = '192.0.2.10', ownerA = '02:00:00:00:00:11', ownerB = '02:00:00:00:00:22';
const owners = [['20261117',sharedIp,700,50,ownerA],['20261117',sharedIp,450,30,ownerB],
  ['20261117',sharedIp,33,11,'?'],['20261116',sharedIp,42,8,ownerA]];
const shared = {hist:[['20261117',sharedIp,'Google','VPN',1183,91],['20261116',sharedIp,'Google','VPN',42,8]]};
check(api.sumMonitorDeviceApps(shared,new Set(),owners,ownerA)[0][1]===50,'only the exclusively owned previous day counts for A');
check(api.sumMonitorDeviceApps(shared,new Set([sharedIp]),owners,ownerB).length===0,'B cannot inherit the shared daily aggregate');
const deviceApps = api.sumMonitorDeviceApps({
  day: [
    ['192.0.2.10', 'YouTube', 'Direct', 1000, 100],
    ['2001:db8::10', 'YouTube', 'VPN', 2000, 200],
    ['192.0.2.10', 'Broken route', 'Direct', 'Direct', 50],
    ['192.0.2.99', 'Other device', 'VPN', 9000, 900]
  ],
  hist: [
    ['20261117', '2001:db8::10', 'YouTube', 'VPN', 3000, 300],
    ['20261117', '192.0.2.10', 'Legacy row', 400, 40]
  ]
}, new Set(['192.0.2.10', '2001:db8::10']));
check(deviceApps.find(x => x[0] === 'YouTube')[1] === 6600, 'device app totals include all IPv4/IPv6 addresses and history');
check(deviceApps.find(x => x[0] === 'Broken route')[1] === 50, 'route labels are not parsed as byte counts');
check(deviceApps.find(x => x[0] === 'Legacy row')[1] === 440, 'legacy app row format remains readable');
check(!deviceApps.some(x => x[0] === 'Other device'), 'device app filter excludes unrelated IPs');
check(api.normalizeMonitorIp('2001:db8::10') === api.normalizeMonitorIp('2001:0db8:0000:0000:0000:0000:0000:0010'), 'compressed and expanded IPv6 addresses normalize to the same device identity');
const v6Apps = api.sumMonitorAppTraffic({
  today: '20261118',
  day: [['2001:0db8:0000:0000:0000:0000:0000:0010', 'YouTube', 'VPN', 100, 20]],
  hist: [['20261117', '2001:db8::10', 'YouTube', 'Direct', 300, 40]]
}, 7, new Set(['2001:db8::10']));
check(v6Apps.total === 460 && v6Apps.routes.VPN === 120 && v6Apps.routes.Direct === 340, 'IPv6-normalized app filters include daily and historical traffic');
const weeklyDevices = api.sumMonitorAppDeviceTraffic({
  today: '20261118',
  day: [
    ['192.0.2.10', 'YouTube', 'Direct', 1000, 100],
    ['2001:db8::10', 'YouTube', 'VPN', 2000, 200]
  ],
  hist: [
    ['20261117', '192.0.2.10', 'YouTube', 'Direct', 3000, 300],
    ['20261117', '2001:0db8:0000:0000:0000:0000:0000:0010', 'YouTube', 'VPN', 4000, 400]
  ]
}, 20261112, {
  'AA:BB:CC:DD:EE:FF': { ipaddrs: ['192.0.2.10'], ip6addrs: ['2001:0db8:0000:0000:0000:0000:0000:0010'], name: 'Tablet' }
}, { has: () => false });
check(weeklyDevices.length === 1 && weeklyDevices[0].mac === 'AA:BB:CC:DD:EE:FF', 'weekly app traffic groups all addresses by a unique MAC');
check(weeklyDevices[0].total === 11000, 'weekly totals sum the actual byte columns, not the route label');
const destinations = api.sumMonitorDestinationTraffic({
  today: '20261210',
  ipday: [
    ['192.0.2.10', '203.0.113.10', 'VPN', 1000, 100],
    ['192.0.2.11', '203.0.113.10', 'Direct', 500, 50],
    ['192.0.2.10', '203.0.113.11', 'Unknown', 300, 30]
  ],
  iphist: [
    ['20261209', '192.0.2.10', '203.0.113.10', 'VPN', 2000, 200],
    ['20261201', '192.0.2.10', '203.0.113.12', 'VPN', 9000, 900]
  ]
}, 7, ['192.0.2.10']);
check(destinations.length === 2, 'destination ledger filters by selected device and period');
check(destinations[0].ip === '203.0.113.10' && destinations[0].route === 'VPN' && destinations[0].total === 3300, 'same destination and route aggregate current and historical byte counters');
check(destinations[1].ip === '203.0.113.11' && destinations[1].route === 'Unknown' && destinations[1].total === 330, 'unknown route remains separate in destination detail');
const dailyDevices = api.sumMonitorDeviceDailyTraffic([
  ['192.0.2.10', 1000, 100],
  ['2001:db8::10', 2000, 300],
  ['192.0.2.11', 50, 10]
], {
  'AA:BB:CC:DD:EE:FF': { ipaddrs: ['192.0.2.10'], ip6addrs: ['2001:0db8:0000:0000:0000:0000:0000:0010'], name: 'Tablet' }
}, [], [], { has: () => false });
check(dailyDevices.length === 2 && dailyDevices[0].mac === 'AA:BB:CC:DD:EE:FF', 'daily top devices group IPv4 and IPv6 by MAC');
check(dailyDevices[0].total === 3400, 'daily device total includes download and upload on every address');
const ambiguousDaily = api.sumMonitorDeviceDailyTraffic([['192.0.2.10', 50, 10]], {
  'AA:BB:CC:DD:EE:FF': { ipaddrs: ['192.0.2.10'] },
  '11:22:33:44:55:66': { ipaddrs: ['192.0.2.10'] }
}, [], [], { has: () => false });
check(ambiguousDaily.length === 1 && !ambiguousDaily[0].mac, 'ambiguous IP is not attributed to an arbitrary MAC');
const repeaterMac = '02:31:70:22:00:1D';
const behindRepeater = api.sumMonitorDeviceDailyTraffic([
  ['192.168.7.110', 14000000000, 400000000],
  ['192.168.7.191', 23000000000, 400000000],
  ['192.168.7.180', 5000000000, 80000000],
  ['192.168.7.132', 4700000000, 370000000]
], {
  '02:31:70:22:00:15': { ipaddrs: ['192.168.7.110'] },
  '02:31:70:22:00:1E': { ipaddrs: ['192.168.7.191'] },
  '02:31:70:22:00:1A': { ipaddrs: ['192.168.7.180'] },
  '02:31:70:22:00:19': { ipaddrs: ['192.168.7.132'] }
}, [
  ['192.168.7.110', repeaterMac],
  ['192.168.7.191', repeaterMac],
  ['192.168.7.180', repeaterMac],
  ['192.168.7.132', repeaterMac]
], [{ mac: repeaterMac }], { has: () => false });
check(behindRepeater.length === 4, 'repeater MAC shared by several downstream IPs does not merge their traffic');
check(behindRepeater.every(row => row.mac !== repeaterMac), 'shared repeater MAC never replaces per-IP DHCP identities');
check(behindRepeater.find(row => row.ip === '192.168.7.110').mac === '02:31:70:22:00:15', 'DHCP identity wins over repeater proxy neighbour');
const unknownBehindRepeater = api.sumMonitorDeviceDailyTraffic([
  ['192.168.7.174', 2000, 100],
  ['192.168.7.185', 3000, 200]
], {}, [
  ['192.168.7.174', repeaterMac],
  ['192.168.7.185', repeaterMac]
], [{ mac: repeaterMac }], { has: () => false });
check(unknownBehindRepeater.length === 2 && unknownBehindRepeater.every(row => !row.mac), 'unknown downstream clients remain separate by IP when only a shared repeater MAC is visible');
const singleNeighbour = api.sumMonitorDeviceDailyTraffic([['192.0.2.50', 100, 20]], {}, [['192.0.2.50', 'AA:BB:CC:DD:EE:01']], [], { has: () => false });
check(singleNeighbour.length === 1 && singleNeighbour[0].mac === 'AA:BB:CC:DD:EE:01', 'unique neighbour MAC remains a valid fallback when no DHCP identity exists');
const oldIpSet = new Set(['192.0.2.20']);
check(api.monitorDeviceOwnsHistoricalRow('AA:BB:CC:DD:EE:FF', oldIpSet, '192.0.2.99', 'aa:bb:cc:dd:ee:ff'), 'historical row follows exact MAC after the device changes IP');
check(!api.monitorDeviceOwnsHistoricalRow('AA:BB:CC:DD:EE:FF', oldIpSet, '192.0.2.20', '11:22:33:44:55:66'), 'different historical MAC never matches merely because IP is reused');
check(api.monitorDeviceOwnsHistoricalRow('AA:BB:CC:DD:EE:FF', oldIpSet, '192.0.2.20', '-'), 'legacy history without MAC may use the known IP fallback');
check(!api.monitorDeviceOwnsHistoricalRow('AA:BB:CC:DD:EE:FF', oldIpSet, '192.0.2.20', '?'), 'an uncertain interval is never assigned to the current DHCP client');
check(!api.monitorDeviceOwnsHistoricalRow('', oldIpSet, '192.0.2.20', '11:22:33:44:55:66'), 'MAC-tagged history is not assigned to a MAC-less row by IP fallback');
const one = api.sumMonitorAppTraffic(data, 7, '192.0.2.10');
check(one.routes.VPN === 730, 'device filter VPN');
check(one.routes.Direct === 1265, 'device filter Direct');
check(one.routes.Unknown === 320, 'device filter unknown');
check(api.appTrafficCategory('Прочее · Общий IP (CDN)') === 'Не определено', 'shared IP remains unclassified');
check(api.appTrafficCategory('Прочее · aaplimg.com') === 'Системные службы', 'Apple infrastructure classification');
check(api.appTrafficCategory('Прочее · rtbcdn.ru') === 'Не определено', 'uncertain RTB domain is not guessed');
check(api.appTrafficCategory('RuStore') === 'Магазины приложений', 'app store has a dedicated category');
check(api.appTrafficCategory('Прочее · shalltry.com') === 'Не определено', 'unknown domains are not guessed');
check(api.appTrafficCategory('Прочее · giants-software.com') === 'Игры', 'Farming Simulator publisher is grouped with games');
check(api.appTrafficCategory('Прочее · dbankcloud.ru') === 'Облака и хранилища', 'Huawei cloud domains are grouped as cloud storage');
check(api.appTrafficCategory('Прочее · tamtam.chat') === 'Мессенджеры и звонки', 'TamTam is grouped with messengers');
check(api.appTrafficCategory('Прочее · sberbank.ru') === 'Банки и платежи', 'Sberbank domain is grouped with banking');
check(api.appTrafficCategory('Прочее · 5ka.ru') === 'Продукты и магазины', 'grocery retailer domain has its own category');
check(api.appTrafficCategory('Прочее · snapchat.com') === 'Социальные сети', 'Snapchat is grouped with social networks');
check(api.appTrafficCategory('Прочее · palmplaystore.com') === 'Магазины приложений', 'Palm app store has a dedicated category');
check(api.appTrafficCategory('Прочее · revenuecat.com') === 'Платежи в приложениях', 'in-app billing stays distinct');
check(api.appTrafficCategory('Прочее · rtcdn.ru') === 'Видео и развлечения', 'RuTube CDN is grouped with video');
for (const name of ['Ассистент','AnyDesk','RustDesk','TeamViewer','Splashtop','Chrome Remote Desktop'])
  check(api.appTrafficCategory(name) === 'Удалённый доступ', 'remote category: ' + name);
for (const name of ['Plati.Market','DigiSeller']) check(api.appTrafficCategory(name) === 'Магазины и маркетплейсы', 'store category: ' + name);
check(api.appTrafficCategory('Прочее · apptracer.ru') === 'Реклама и аналитика', 'application telemetry is grouped with analytics');
check(api.appTrafficDisplayName('Прочее · Нет DNS-имени') === 'IP без DNS-имени', 'missing DNS label is user friendly');
check(api.appTrafficDisplayName('Прочее · Общий IP (CDN)') === 'Общий IP / CDN', 'shared CDN label is explicit');
const view = fs.readFileSync('luci-app-nightfall-monitor/htdocs/luci-static/resources/nightfall-monitor-apps.js', 'utf8');
check(view.includes('...(coverageNote ? [ coverageNote ] : [])'), 'empty coverage note is omitted instead of rendering literal null');
// Presentation and responsive-layout assertions belong to the browser smoke tests.
// Keep this unit test focused on production data aggregation and classification logic.
console.log('Resource monitor application traffic logic tests: all passed.');
