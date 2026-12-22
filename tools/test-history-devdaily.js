#!/usr/bin/env node
'use strict';

// Run the production nightfall-history serializer against large archived counters.
// Values deliberately exceed signed 32-bit range (2 GiB); JSON must retain them.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const history = path.join(root, 'luci-app-nightfall-monitor/root/usr/libexec/nightfall-history');
const historySource = fs.readFileSync(history, 'utf8');
const serializer = historySource.split('devdaily)')[1]?.split('known)')[0] || '';
assert(serializer.includes('%.0f,%.0f'),
  'production devdaily serializer must use floating-point-safe integer formatting (%.0f)');
assert(!serializer.includes('%d,%d'),
  'production devdaily serializer must not use narrow %d formatting');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nightfall-devdaily-'));

try {
  fs.writeFileSync(path.join(dir, 'dev.daily'), [
    '20261119 192.168.7.191 25160614811 414815153 02:31:70:22:00:1e',
    '20261119 192.168.7.110 14532914559 2453589016 02:31:70:22:00:15',
    '20261119 192.168.7.214 2541146251 5769244553 02:31:70:22:00:13'
  ].join('\n') + '\n');

  const output = execFileSync('sh', [history, 'devdaily'], {
    encoding: 'utf8',
    env: { ...process.env, NF_DIR: dir }
  });
  const result = JSON.parse(output);
  assert.strictEqual(result.rows.length, 3, 'all archived device rows must be serialized');

  const byIp = Object.fromEntries(result.rows.map(row => [row[1], row]));
  assert.strictEqual(byIp['192.168.7.191'][2], 25160614811,
    'RX above 2 GiB must not be truncated');
  assert.strictEqual(byIp['192.168.7.110'][3], 2453589016,
    'TX above 2 GiB must not be truncated');
  assert.strictEqual(byIp['192.168.7.214'][2], 2541146251,
    'second RX counter above 2 GiB must remain exact');
  assert.strictEqual(byIp['192.168.7.214'][3], 5769244553,
    'second TX counter above 2 GiB must remain exact');
  assert.strictEqual(byIp['192.168.7.191'][4], '02:31:70:22:00:1e',
    'archived MAC must remain unchanged');

  // The frontend needs a civil date from the same clock that labels the WAN counters.
  // Just after spring-forward or just before midnight at fall-back, "now - 24h" is not yesterday.
  fs.writeFileSync(path.join(dir, 'date'), '#!/bin/sh\nif [ "$1" = "+%s" ]; then echo "$TEST_NOW"; else exec /bin/date "$@"; fi\n', { mode: 0o755 });
  for (const [TZ, instant, today, yesterday] of [
    ['Europe/Berlin', '2026-03-29T22:30:00Z', '20260330', '20260329'],
    ['Europe/Berlin', '2026-10-25T22:30:00Z', '20261025', '20261024'],
    ['Pacific/Kiritimati', '2024-02-29T12:15:00Z', '20240301', '20240229']
  ]) {
    const env = { ...process.env, TZ, NF_DIR: dir, NF_IP: '/bin/false', TEST_NOW: String(Date.parse(instant) / 1000),
      PATH: dir + ':' + process.env.PATH };
    fs.writeFileSync(path.join(dir, 'traffic.daily'), yesterday + ' 10 20\n' + today + ' 30 40\n');
    fs.writeFileSync(path.join(dir, 'day.date'), today + '\n');
    fs.writeFileSync(path.join(dir, 'dev.yday'), '192.0.2.2 500000000 100000000\n');
    const wan = JSON.parse(execFileSync('sh', [history, 'traffic'], { env, encoding: 'utf8' }));
    assert.strictEqual(wan.today, today);
    assert.deepStrictEqual(wan.rows, [[yesterday, 500000000, 100000000, 1], [today, 30, 40, 0]]);
  }
  console.log('OK: WAN traffic uses the router calendar, including both DST boundaries and leap day.');
  console.log('OK: devdaily JSON preserves RX/TX counters above 2 GiB and archived MACs.');
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
