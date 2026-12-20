#!/usr/bin/env node
'use strict';

// Exercise the production apps JSON serializer with counters beyond signed 32-bit.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const history = path.join(root, 'luci-app-nightfall-monitor/root/usr/libexec/nightfall-history');
const source = fs.readFileSync(history, 'utf8');
const apps = source.split('\napps)')[1]?.split('\njournal)')[0] || '';
assert(apps.includes('%.0f,%.0f'), 'apps day/history serializers must use %.0f for RX/TX');
assert(!apps.includes('%d,%d'), 'apps day/history serializers must not use %d for RX/TX');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nightfall-apps-json-'));
const bin = path.join(dir, 'bin');
fs.mkdirSync(bin);
const ip = path.join(bin, 'ip');
fs.writeFileSync(ip, '#!/bin/sh\nexit 0\n', { mode: 0o755 });
fs.writeFileSync(path.join(dir, 'info'), 'router_ips=192.168.1.1\nrouter_nets=\n');
fs.writeFileSync(path.join(dir, 'day.date'), '20261210\n');
fs.writeFileSync(path.join(dir, 'apps.day'), [
  '192.168.1.110|Large RX|VPN|4015832144|160577107',
  '192.168.1.214|Large TX|Direct|73376931|3148133191',
  '192.168.1.132|Boundary|Direct|2147483648|2147483647'
].join('\n') + '\n');
fs.writeFileSync(path.join(dir, 'apps.hist'), [
  '20261209|192.168.1.110|History RX|VPN|25160614811|414815153',
  '20261209|192.168.1.214|History TX|Direct|2541146251|5769244553'
].join('\n') + '\n');
const conf = path.join(dir, 'monitor.conf');
fs.writeFileSync(conf, 'APPS=1\nLITE=0\n');

const udp = path.join(dir,'udp');
fs.writeFileSync(udp,'1: 0100007F:13BD 00000000:0000 07\n2: 0101A8C0:13BE 00000000:0000 07\n');
fs.writeFileSync(path.join(bin,'uci'), "#!/bin/sh\necho '127.0.0.1#5054 /example.org/ 127.0.0.1#5053 127.0.0.1#5053 127.0.0.1#99999'\n", {mode:0o755});
const runHistoryApps = (arch, ...args) => JSON.parse(execFileSync('sh', [history, 'apps', ...args], {
  encoding: 'utf8', maxBuffer: 4 * 1024 * 1024,
  env: { ...process.env, PATH: bin + path.delimiter + process.env.PATH, NF_RULES_USER: '/dev/null', NF_UDP_TABLE: udp, NF_DIR: dir, NF_IP: ip, NF_CONF: conf, NF_ARCH: arch }
}));

try {
  fs.writeFileSync(path.join(dir, 'steer-dns.status'), 'state=ready checked=1795032000 retry_seconds=30 pages=32 elapsed_ms=670 helper_peak_kib=3240\n');
  fs.appendFileSync(path.join(dir, 'apps.day'), '192.168.1.110|OpenAI|VPN|4200000000|10|4000000000|4100000000\n');
  fs.appendFileSync(path.join(dir, 'apps.hist'), '20261209|192.168.1.110|OpenAI|VPN|4200000000|10|3900000000|4050000000\n');
  const date = new Date();
  fs.writeFileSync(path.join(dir, 'day.date'), String(date.getFullYear()*10000 + (date.getMonth()+1)*100 + date.getDate()) + '\n');
  fs.writeFileSync(path.join(dir, 'apps.sources'), '192.168.1.214|4200000000|1|2|3|0|50|10\n');
  fs.writeFileSync(path.join(dir, 'apps.other'), '192.168.1.214|2001:db8::1|udp|443|Direct|nodns|50\nbad"ip|1|udp|443|VPN|cdn|30\n');
  const result = runHistoryApps('x86_64');
  assert.deepStrictEqual(result.sources, [['192.168.1.214',4200000000,1,2,3,0,50,10]]);
  assert.deepStrictEqual(result.otherFlows, [['192.168.1.214','2001:db8::1','udp','443','Direct','nodns',50]]);
  assert.deepStrictEqual(result.localDns.sort(), [[5053,true],[5054,false]]);
  assert.strictEqual(result.steerActive, true);
  assert.deepStrictEqual(result.day.pop().slice(5), [4000000000,4100000000]);
  assert.deepStrictEqual(result.hist.pop().slice(6), [3900000000,4050000000]);
  const armResult = runHistoryApps('aarch64');
  assert.strictEqual(result.observer_supported, 0, 'non-AArch64 targets must report Observer as unsupported');
  assert.strictEqual(armResult.observer_supported, 1, 'AArch64 targets must report Observer as supported');
  assert.strictEqual(result.lite, 0, 'Lite state must be present in apps JSON');
  fs.writeFileSync(conf, 'APPS=1\nLITE=1\n');
  const liteResult = runHistoryApps('aarch64');
  assert(!liteResult.localDns && !liteResult.sources && !liteResult.otherFlows);
  assert.strictEqual(liteResult.steerActive, undefined);
  assert.strictEqual(liteResult.lite, 1, 'Lite state must reflect the configured value');
  fs.writeFileSync(conf, 'APPS=1\nLITE=0\n');
  assert.strictEqual(result.day.length, 3, 'all daily app rows must be serialized');
  assert.strictEqual(result.hist.length, 2, 'all historical app rows must be serialized');
  const daily = Object.fromEntries(result.day.map(row => [row[1], row]));
  assert.deepStrictEqual(daily['Large RX'].slice(2), ['VPN', 4015832144, 160577107],
    'daily RX above 2 GiB must remain exact');
  assert.deepStrictEqual(daily['Large TX'].slice(2), ['Direct', 73376931, 3148133191],
    'daily TX above 2 GiB must remain exact');
  assert.deepStrictEqual(daily.Boundary.slice(2), ['Direct', 2147483648, 2147483647],
    'both sides of signed 32-bit boundary must remain exact');
  assert.strictEqual(result.hist[0][4], 25160614811, 'historical RX above 2 GiB must remain exact');
  assert.strictEqual(result.hist[1][5], 5769244553, 'historical TX above 2 GiB must remain exact');
  assert.strictEqual(result.day[0][0], '192.168.1.110', 'daily row schema/IP must remain unchanged');
  assert.strictEqual(result.hist[0][3], 'VPN', 'historical route must remain unchanged');
  assert.deepStrictEqual(result.iphist, [], 'a missing IP archive is an empty array');
  const ipHist = path.join(dir, 'apps.ip.hist');
  fs.writeFileSync(ipHist, '');
  assert.deepStrictEqual(runHistoryApps('aarch64').iphist, [], 'an empty archive is also valid');

  // Record an extra tail even if the command's status is hidden by a pipeline.
  fs.writeFileSync(path.join(bin, 'tail'), `#!/bin/sh
for arg do
  if [ "$arg" = "$NF_DIR/apps.ip.hist" ]; then
    : > "$NF_DIR/iphist.tail"
    exit 1
  fi
done
PATH="\${PATH#*:}" exec tail "$@"
`, { mode: 0o755 });
  const count = 30003;
  const row = i => ['20261209', '192.0.2.2', '203.0.113.7', i % 2 ? 'VPN' : 'Direct', 4300000000 + i, i];
  const lines = Array.from({ length: count }, (_, i) => row(i).join('|'));
  lines.splice(1, 0, 'incomplete', '20261209|192.168.1.1|203.0.113.7|Direct|99|99');
  fs.writeFileSync(ipHist, lines.join('\n') + '\n');
  const summary = runHistoryApps('aarch64', 'summary');
  assert(!('ipday' in summary) && !('iphist' in summary));
  assert.deepStrictEqual(summary.hist, runHistoryApps('aarch64', 'today').hist);
  const todayOnly = runHistoryApps('aarch64', 'today');
  assert(Array.isArray(todayOnly.ipday) && !('iphist' in todayOnly));
  const filtered = runHistoryApps('aarch64', 'archive', '20261210');
  assert.deepStrictEqual(filtered, { today: result.today, iphist: [] });
  const archive = runHistoryApps('aarch64').iphist;
  assert.deepStrictEqual(runHistoryApps('aarch64', 'archive', '20261209').iphist, archive);
  assert.strictEqual(archive.length, count, 'keep the entire archive and exclude invalid and router rows');
  for (let i = 0; i < count; i++) assert.deepStrictEqual(archive[i], row(i), 'IP history row ' + i);
  assert(!fs.existsSync(path.join(dir, 'iphist.tail')), 'do not start tail on an archive already read by awk');
  console.log('OK: apps JSON preserves the full ordered IP archive without a redundant tail.');
  console.log('OK: apps JSON preserves large counters, Lite state and Observer architecture capability.');
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
