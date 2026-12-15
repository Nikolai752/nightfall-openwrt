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
        temps: [['cpu', 52000]], net: [['eth0', up * 100, 0, 0, 0, up * 20]],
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

  await tick();
  S.paused = true;
  await tick();
  assert.equal(samples.length, 1);
  S.paused = false;
  for (let i = 1; i <= 5; i++) {
    now += 2000;
    if (i === 4) S.tab = 'apps';
    await tick();
  }
  assert.deepEqual(samples, ['full', 'brief', 'brief', 'brief', 'brief', 'full']);
  assert.equal(history.filter(k => k === 'devices').length, 2);
  assert.equal(invalidations, 1);
  assert.equal(S.appTraffic.enabled, 1);
  assert.equal(S.cpuNow.pct, 50);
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
}

test().then(() => console.log('Monitor collector tests passed.')).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
