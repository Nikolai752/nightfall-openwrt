#!/usr/bin/env node
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname,
  '../luci-app-nightfall-monitor/htdocs/luci-static/resources/nightfall-monitor-collector.js'), 'utf8');

function testSelfBackend() {
  const os = require('node:os');
  const { spawnSync } = require('node:child_process');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nightfall-self-'));
  try {
    const proc = path.join(tmp, 'proc'), data = path.join(tmp, 'data').split(path.sep).join('/'), conf = path.join(tmp, 'conf');
    fs.mkdirSync(proc); fs.mkdirSync(data);
    // Both source and mount path can contain spaces. A malformed row only
    // invalidates its own metric, not the entire stats response.
    fs.writeFileSync(path.join(tmp, 'df'), [
      '#!/bin/sh',
      'echo "Filesystem 1024-blocks Used Available Capacity Mounted on"',
      'case "$2" in',
      '  /tmp) echo "tmpfs unknown 3 4 42% /tmp" ;;',
      '  *) echo "Test drive 5000000000 3000000000 2000000000 60% /mnt/Test drive" ;;',
      'esac', ''
    ].join('\n'), { mode: 0o755 });
    function fixture(pid, ppid, name, argv, rss, ticks, start, state = 'S') {
      const dir = path.join(proc, String(pid)); fs.mkdirSync(dir);
      const fields = Array(30).fill(0);
      fields[0] = state; fields[1] = ppid; fields[11] = ticks; fields[19] = start;
      fs.writeFileSync(path.join(dir, 'stat'), pid + ' (' + name + ') ' + fields.join(' ') + '\n');
      fs.writeFileSync(path.join(dir, 'status'), 'Name:\t' + name + '\nPid:\t' + pid + '\nVmRSS:\t' + rss + ' kB\n');
      fs.writeFileSync(path.join(dir, 'cmdline'), argv.join('\0') + '\0');
    }
    fixture(100, 1, 'nightfall-colle', ['/bin/sh', '/usr/libexec/nightfall-collector'], 1000, 20, 1);
    fixture(101, 100, 'sleep', ['sleep', '15'], 200, 1, 2);
    fixture(102, 100, 'nightfall-notif', ['/bin/sh', '/usr/libexec/nightfall-notify', 'send'], 300, 10, 3);
    fixture(103, 102, 'curl', ['curl', 'https://example.invalid'], 400, 5, 4);
    fixture(104, 1, 'nightfall-dns-o', ['/usr/sbin/nightfall-dns-observer'], 500, 33, 5);
    fixture(105, 1, 'sh', ['/bin/sh', '-c', '/usr/libexec/nightfall-collector'], 900, 999, 6);
    fixture(106, 100, 'sleep', ['sleep'], 800, 22, 7, 'Z');
    fixture(107, 1, 'busybox', ['/bin/busybox', 'sh', '/usr/libexec/nightfall-bot'], 600, 4, 8);
    fixture(108, 104, 'sleep', ['sleep'], 200, 2, 1); // reused parent: child is older than parent
    fs.writeFileSync(conf, 'LITE=0\nAPPS=0\nTG=0\nPERSIST_DIR=' + data + '\n');
    const expires = Math.floor(Date.now()/1000) + 3600;
    fs.writeFileSync(path.join(data, 'dns-observer.map'), [
      '# Nightfall DNS Observer map v2: IP|hostname|expires_epoch|client_ip|client_mac',
      '192.0.2.1|one.example|' + expires + '|192.0.2.8|-',
      '192.0.2.2|two.example|' + expires + '|192.0.2.9',
      '192.0.2.3|expired.example|100|192.0.2.9|-', '', 'incomplete', ''
    ].join('\n'));
    fs.writeFileSync(path.join(data, 'collector.timing'), 'start=100 dns_start=103 dev_done=109 rc=0\n');
    fs.writeFileSync(path.join(data, 'info'), 'step=15\npersist=1\npersist_dir=' + data + '\npersist_kb=123\npersist_last=100\n');
    const script = path.join(__dirname, '../luci-app-nightfall-monitor/root/usr/libexec/nightfall-stats');
    const exec = args => {
      const r = spawnSync('sh', [script, ...args], { encoding: 'utf8', env: {
        ...process.env, PATH: tmp + path.delimiter + process.env.PATH,
        NF_SELF_PROC: proc, NF_SELF_DIR: data, NF_CONF: conf, NIGHTFALL_CT: path.join(tmp, 'missing')
      } });
      assert.equal(r.status, 0, r.stderr);
      return JSON.parse(r.stdout);
    };
    const d = exec(['full']);
    assert.deepEqual(d.flash, [5000000000, 3000000000]);
    assert.equal(d.tmp, null);
    assert.deepEqual(d.self.sort((a,b) => a[0]-b[0]), [
      [100,'collector',1000,20,1], [101,'collector',200,1,2], [102,'notify',300,10,3],
      [103,'notify',400,5,4], [104,'observer',500,33,5], [107,'bot',600,4,8]
    ]);
    assert.deepEqual(d.selfMeta.timing, [100,6,0]);
    assert.equal(d.selfMeta.dnsRecords, 2);
    assert.equal(d.selfMeta.step, 15);
    assert.equal(d.selfMeta.persistState, 1);
    assert.equal(d.selfMeta.persistKb, 123);
    assert.equal(exec([]).self, undefined);
    const status = path.join(data, 'steer-dns.status');
    fs.writeFileSync(status, 'state=ready checked=1795032000 retry_seconds=30 pages=1 elapsed_ms=120 helper_peak_kib=3072 entries=6 unique_ips=4\n');
    assert.equal(exec(['full']).selfMeta.steer, undefined);
    fs.writeFileSync(conf, 'LITE=0\nAPPS=1\n');
    const steer = exec(['full']).selfMeta.steer;
    assert.deepEqual([steer.state, steer.entries, steer.uniqueIps, steer.pages, steer.ms, steer.peakKiB], ['ready',6,4,1,120,3072]);
    fs.writeFileSync(status, 'state=failed checked=1795032000 entries=6 unique_ips=4\n');
    assert.equal(exec(['full']).selfMeta.steer.entries, undefined);
    fs.writeFileSync(conf, 'LITE=1\nAPPS=1\n');
    assert.equal(exec(['full']).selfMeta.steer, undefined);
    fs.rmSync(path.join(data, 'collector.timing'));
    assert.equal(exec(['full']).selfMeta.timing, null);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

async function test() {
  testSelfBackend();
  let now = 1000000, broken = false, updates = 0, invalidations = 0;
  const samples = [], history = [], classes = new Set(), cache = new Map();
  const context = vm.createContext({
    baseclass: { extend: methods => methods }, _: text => text,
    Date: { now: () => now },
    window: { sessionStorage: { getItem: key => cache.get(key), setItem: (key, value) => cache.set(key, value) } }
  });
  vm.runInContext("String.prototype.format = function (v) { return this.replace('%s', v); }", context);
  const collector = vm.runInContext('(function () {\n' + source + '\n})()', context);
  const selfSource = fs.readFileSync(path.join(__dirname, '../luci-app-nightfall-monitor/htdocs/luci-static/resources/nightfall-monitor-self.js'), 'utf8');
  const SelfMonitor = vm.runInContext('(function () {\n' + selfSource + '\n})()', context);
  let iface = 'eth0', selfRows = [];
  const rpc = {
    async exec(file, args) {
      if (file.endsWith('/nightfall-history')) {
        history.push(args[0]);
        return { stdout: '{}' };
      }
      assert.equal(file, '/usr/libexec/nightfall-stats');
      samples.push(args[0] || 'brief');
      if (broken) return { stdout: '{', stderr: 'bad sample' };
      const up = now / 1000;
      const cpu = [[up, 0, 0, up, 0, 0, 0, 0]];
      if (samples.length > 1) cpu.push([up, 0, 0, up * 3, 0, 0, 0, 0]);
      return { stdout: JSON.stringify({
        up, cpu, mem: { total: 400, avail: 100 },
        temps: [['cpu', 52000]], net: [[iface, up * 100, 0, 0, 0, up * 20]],
        self: args[0] === 'full' ? selfRows : undefined,
        procs: args[0] === 'full' ? [] : undefined
      }) };
    },
    async exec_direct(file, args, type) {
      assert.equal(type, 'json');
      assert.equal(args[0], 'apps');
      return { enabled: 1 };
    }
  };
  const options = { fs: rpc, INTERVAL: 2, SelfMonitor };
  const { S, createTick } = collector.build(options);
  const pill = { classList: {
    add: key => classes.add(key), remove: key => classes.delete(key), contains: key => classes.has(key)
  } };
  const tick = createTick({
    pill, onTab: (...tabs) => tabs.includes(S.tab), refresh: () => updates++,
    fetchWifi: async () => [], setMode() {}, refreshIdentityNames() {},
    invalidateAppTraffic: () => invalidations++
  });

  selfRows = [[42, 'collector', 1000, 100, 20], [43, 'notify', 500, 10, 21]];
  await tick();
  assert.equal(S.selfMonitor.current.count, 2);
  assert.equal(S.selfMonitor.current.cpu, null);
  S.paused = true;
  await tick();
  assert.equal(samples.length, 1);
  S.paused = false;
  for (let i = 1; i <= 5; i++) {
    now += 2000;
    if (i === 4) S.tab = 'apps';
    if (i === 5) selfRows = [[42, 'collector', 1200, 102, 20], [43, 'notify', 600, 900, 99]];
    await tick();
    if (i === 1) assert.equal(S.cores[0], null);
    if (i === 2) assert.equal(S.cores[0].pct, 25);
  }
  assert.deepEqual(samples, ['full', 'brief', 'brief', 'brief', 'brief', 'full']);
  assert.equal(history.filter(k => k === 'devices').length, 2);
  assert.equal(invalidations, 1);
  assert.equal(S.appTraffic.enabled, 1);
  assert.equal(S.cpuNow.pct, 50);
  assert.equal(S.selfMonitor.current.cpu, 10);
  assert.equal(S.selfMonitor.current.groups.notify.cpu, null);
  assert.equal(S.selfMonitor.current.rss, 1800);
  assert.equal(S.selfMonitor.current.groups.collector.count, 1);
  assert.equal(S.mem.at(-1), 75);
  assert.equal(S.temp.at(-1), 52);
  assert.equal(S.rates.eth0.rx, 100);
  assert.equal(S.rates.eth0.tx, 20);
  assert.equal(updates, 6);
  assert.equal(collector.build(options).S.times.length, 5);

  broken = true;
  await tick();
  assert.equal(updates, 6);
  assert.ok(classes.has('paused'));
  broken = false;
  now += 301000;
  await tick();
  assert.equal(updates, 7);
  assert.ok(!classes.has('paused'));
  assert.equal(S.times.length, 1);
  assert.equal(S.net.eth0.rx.length, 1);
  now += 2000;
  await tick();
  iface = 'vpn0';
  now += 2000;
  await tick();
  assert.equal(S.net.eth0.rx.at(-1), null);
  assert.equal(S.net.eth0.rx.at(-2), 100);
  assert.equal(S.net.vpn0.rx.length, S.times.length);
  assert.equal(collector.build(options).S.net.vpn0, undefined);
  for (let i = 0; i < 160; i++) { now += 2000; await tick(); }
  assert.deepEqual(Object.keys(S.net), ['vpn0']);
  assert.equal(S.net.vpn0.rx.length, 151);
  assert.equal(S.net.vpn0.tx.length, 151);
  assert.deepEqual(Object.keys(collector.build(options).S.net), ['vpn0']);
}

test().then(() => console.log('Monitor collector tests passed.')).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
