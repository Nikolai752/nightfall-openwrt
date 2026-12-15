#!/usr/bin/env node
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname,
  '../luci-app-nightfall-monitor/htdocs/luci-static/resources/nightfall-monitor-collector.js'), 'utf8');

async function test() {
  let now = 1000000, broken = false, updates = 0, invalidations = 0;
  const samples = [], history = [], classes = new Set(), cache = new Map();
  const context = vm.createContext({
    baseclass: { extend: methods => methods }, _: text => text,
    Date: { now: () => now },
    window: { sessionStorage: { getItem: key => cache.get(key), setItem: (key, value) => cache.set(key, value) } }
  });
  vm.runInContext("String.prototype.format = function (v) { return this.replace('%s', v); }", context);
  const collector = vm.runInContext('(function () {\n' + source + '\n})()', context);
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
      return { stdout: JSON.stringify({
        up, cpu: [[up, 0, 0, up, 0, 0, 0, 0]], mem: { total: 400, avail: 100 },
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
  const options = { fs: rpc, INTERVAL: 2 };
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
