#!/usr/bin/env node
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

let now = 1000000, stored;
const context = vm.createContext({
  baseclass: { extend: methods => methods }, _: text => text, Date: { now: () => now },
  document: {}, window: { localStorage: { getItem: key => key === 'nfm_diag' ? stored : null } },
  E(tag, attrs, children) {
    const node = { tag, ...attrs, children, textContent: children, addEventListener() {},
      replaceChildren(...items) { this.children = items; } };
    nodes.push(node);
    return node;
  }
});
vm.runInContext("String.prototype.format = function (v) { return this.replace('%s', v); }", context);
function load(name) {
  const file = path.join(__dirname, '../luci-app-nightfall-monitor/htdocs/luci-static/resources/nightfall-monitor-' + name + '.js');
  return vm.runInContext('(function () {\n' + fs.readFileSync(file, 'utf8') + '\n})()', context);
}
const Diagnostics = load('diagnostics'), Collector = load('collector');
const nodes = [], alerts = [], calls = [], T = {}, cfgInputs = { SPEED_URL: {} };
const ui = { addNotification: (_, node) => alerts.push(node.textContent) };
let startReply, saveReply, historyError = false;
const speed = { info: { speed_hours: '0' }, now: 1000, rows: [[998, 13, 400000, 1, 0, 'ok'], [999, 0, 0, 1, 0, 'fail']] };
const rpc = {
  async exec(file, args) {
    calls.push(args.join(' '));
    if (file.endsWith('/nightfall-speed')) return startReply();
    if (file.endsWith('/nightfall-config')) return saveReply();
    if (file.endsWith('/nightfall-stats'))
      return { stdout: JSON.stringify({ mem: { total: 1, avail: 1 }, up: 1, net: [], cpu: [[1,0,0,0,0,0,0,0]] }) };
    if (args[0] === 'speed' && historyError) throw Error('unavailable');
    return { stdout: args[0] === 'speed' ? JSON.stringify(speed) : '{}' };
  }
};
const { S, createTick, callCfg } = Collector.build({
  fs: rpc, ui, CFG: '/usr/libexec/nightfall-config', INTERVAL: 2, SelfMonitor: { createSampler: () => ({ ingest() {} }) }
});
function build(raw) {
  stored = raw;
  nodes.length = 0;
  return Diagnostics.build({
    S, T, fs: rpc, ui, callCfg, cfgInputs, trCfgErr: String,
    card() {}, chart: () => ({ update() {} }), xLabels() {}, fmtTs: String,
    Format: { nf1: { format: String }, niceCeil: Number, fmtBytes: String }
  });
}

async function test() {
  for (const raw of ['{', 'null', '{}', '"abc"', '[null,{}]']) {
    build(raw);
    assert.ok(nodes.some(n => n.class === 'nfm-empty'));
  }
  const good = { cmd: 'ping', t: 10, host: 'test.invalid', out: 'line 1\n✅ ok' };
  const panel = build(JSON.stringify([null, { ...good, out: 1 }, { ...good, cmd: 'constructor' }, good]));
  const history = nodes.find(n => n.class === 'nfm-evlist nfm-diag-history');
  assert.equal(history.children.length, 1);
  const entry = history.children[0];
  assert.equal(entry.children[2].children[0], 'Пинг · test.invalid — ✅ ok');
  entry.click();
  assert.equal(nodes.find(n => n.tag === 'pre').textContent, good.out);

  const source = nodes.find(n => n.title === 'Откуда качать тестовый файл');
  const hours = nodes.find(n => n.title === 'Автоматический замер');
  const btn = nodes.find(n => n.textContent === 'Измерить сейчас');
  const values = { SPEED_URL: source.children[1].value, SPEED_HOURS: '3' };
  const tick = createTick({
    pill: { classList: { contains() {}, add() {} } }, onTab: (...tabs) => tabs.includes(S.tab),
    fetchWifi: async () => [], setMode() {}, refresh: panel.renderSpeed,
    ensureTgConfig: async () => (S.cfg = { values })
  });
  S.tab = 'diag';
  assert.ok(btn.disabled);
  await tick();
  assert.equal(source.value, values.SPEED_URL);
  assert.equal(hours.value, '3');
  assert.equal(T.sLast.textContent, '–');
  assert.equal(T.sAvg.textContent, '13 Мбит/с');

  let resolveSave;
  saveReply = () => new Promise(resolve => { resolveSave = resolve; });
  const next = source.value = source.children[2].value;
  const pending = source.change({ target: source });
  panel.renderSpeed();
  assert.equal(source.value, next);
  assert.ok(btn.disabled && source.disabled && hours.disabled);
  await btn.click();
  assert.equal(calls.at(-1), 'set SPEED_URL=' + next);
  resolveSave({ stdout: '{"ok":true}' });
  await pending;
  assert.equal(values.SPEED_URL, next);
  assert.equal(cfgInputs.SPEED_URL.value, next);
  saveReply = () => ({ stdout: '{"ok":false,"error":"busy"}' });
  hours.value = '6';
  await hours.change({ target: hours });
  assert.equal(hours.value, '3');
  assert.match(alerts.pop(), /busy/);
  saveReply = () => ({ stdout: '{"ok":true}' });
  hours.value = '0';
  await hours.change({ target: hours });
  assert.equal(values.SPEED_HOURS, '0');

  S.paused = true;
  for (const reply of [() => ({ code: 1, stderr: 'failed' }), () => ({ stdout: '{}' }), () => { throw Error('denied'); }]) {
    startReply = reply;
    await btn.click();
    assert.match(alerts.pop(), /Не удалось запустить замер/);
    assert.ok(!btn.disabled && !S.spdRun);
  }
  startReply = () => ({ code: 0, stdout: '{"ok":true,"running":true}' });
  await btn.click();
  assert.ok(btn.disabled && S.spdRun);
  calls.length = 0;
  now += 5000;
  speed.rows.push([1000, 15, 500000, 1, 0, 'ok']);
  await tick();
  assert.deepEqual(calls, ['speed']);
  assert.ok(!btn.disabled && !S.spdRun && S.paused);
  assert.equal(T.sLast.textContent, '15 Мбит/с');
  assert.equal(T.sAvg.textContent, '14 Мбит/с');
  await btn.click();
  historyError = true;
  now += 5000;
  await tick();
  assert.ok(btn.disabled && S.spdRun);
  now += 60000;
  await tick();
  assert.match(alerts.pop(), /результат не прочитан/);
  assert.ok(!btn.disabled && !S.spdRun);
  assert.equal(T.sLast.textContent, '–');
  S.cfg = { values: {} }; // get-view omits SPEED_URL and SPEED_HOURS.
  panel.renderSpeed();
  assert.ok(btn.disabled && source.disabled && hours.disabled);
}

test().then(() => console.log('Monitor diagnostics tests passed.')).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
