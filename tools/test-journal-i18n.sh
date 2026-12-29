#!/bin/sh
# Регрессия: actual journal rendering, complete Collector cause coverage and
# seconds in zh_Hans. Keep all assertions in one process (no subshell status).
cd "$(dirname "$0")/.." || exit 1
exec node - <<'JS'
const fs = require('fs');
const vm = require('vm');
const assert = require('assert/strict');
const path = 'luci-app-nightfall-monitor/';
const resources = path + 'htdocs/luci-static/resources/';
const read = f => fs.readFileSync(f, 'utf8');
const data = {
  logs: read(resources + 'nightfall-monitor-logs.js'),
  monitor: read(resources + 'view/nightfall/monitor.js'),
  collector: read(path + 'root/usr/libexec/nightfall-collector'),
  po: read(path + 'po/zh_Hans/nightfall-monitor.po')
};

// Exercise the real renderJournal/trEv/formatting functions with a small DOM
// text fixture and the real catalogue. LuCI canonicalizes whitespace in keys.
function fn(s, name, next) {
  const a = s.indexOf('function ' + name + '('), b = s.indexOf('function ' + next + '(', a);
  assert(a >= 0 && b > a, 'missing function: ' + name);
  return s.slice(a, b);
}
function verify(d) {
  const messages = Object.create(null);
  for (const m of d.po.matchAll(/^msgid ("(?:[^"\\]|\\.)*")\nmsgstr ("(?:[^"\\]|\\.)*")/gm)) {
    // These known messages use single-line PO entries. Unrelated entries may
    // use PO-specific escaping; canonical-key validation is a separate suite.
    try { messages[JSON.parse(m[1])] = JSON.parse(m[2]); } catch (_) {}
  }
  const causes = [...new Set([...d.collector.matchAll(/\bcz="([^"]+)"/g)].map(m => m[1]))];
  assert(causes.length >= 2, 'missing Collector outage causes');
  const reboot = 'Роутер загружен', gap = reboot + '; данных не было 1 мин 30 с';
  for (const key of [...causes, reboot, 'Роутер загружен; данных не было %s', 'Обрыв связи:', '%s с', '%s мин %s с', '%s мин']) {
    assert(messages[key] && messages[key].trim() && !/[А-Яа-яЁё]/.test(messages[key]), 'missing zh_Hans translation: ' + key);
  }
  assert.equal(messages['с'], ' 秒 ', 'seconds unit (with LuCI composition spacing)');
  const rows = [...causes, reboot, gap].map((s, i) => [1000 - i, i < causes.length ? 'outage' : 'boot', i < causes.length ? 35 : 0, s]);
  const ctx = {
    messages, E: (tag, attrs, children) => ({tag, children}),
    nf2: {format: v => String(v)}, S: {jrn: {now: 1000, rows}}, MISSING: 'missing', fmtTs: v => String(v),
    T: {jCnt: {}, jSum: {}, jAv: {}, jBoot: {}}, rendered: []
  };
  ctx.jrnBox = {replaceChildren(...args) { ctx.rendered = args; }};
  vm.createContext(ctx);
  vm.runInContext(`String.prototype.format=function(...args){let i=0;return this.replace(/%s/g,()=>String(args[i++]));};
    function _(s){return messages[s.trim().replace(/\\s+/g,' ')]||s;}
    ${fn(d.monitor,'fmtDur','trEvDur')}
    ${fn(d.monitor,'trEvDur','trBlkReason')}
    ${fn(d.monitor,'trEv','fmtTs')}
    ${fn(d.logs,'renderJournal','renderLogTools')}
    renderJournal(); unit= _(' с'); duration=fmtDur(60);`,ctx);
  const flatten = x => x == null ? '' : Array.isArray(x) ? x.map(flatten).join(' ') : typeof x === 'object' ? flatten(x.children) : String(x);
  const actual = ctx.rendered.map(flatten);
  assert.equal(actual.length, rows.length);
  for (let i=0; i<causes.length; i++) {
    assert(actual[i].includes(messages['Обрыв связи:'] + messages[causes[i]]), 'untranslated outage: ' + actual[i]);
    assert(actual[i].includes('35 秒'), 'wrong outage duration: ' + actual[i]);
  }
  assert(actual[causes.length].includes(messages[reboot]), 'untranslated reboot');
  assert(actual[causes.length+1].includes(messages['Роутер загружен; данных не было %s'].replace('%s','1 分钟 30 秒')), 'untranslated reboot gap');
  assert(actual.every(s => !/[А-Яа-яЁё]/.test(s)), 'Cyrillic residue: ' + actual.join(' | '));
  assert.equal(ctx.unit, ' 秒 '); assert.equal(ctx.duration, '1 分钟');
  return causes.length;
}
const count = verify(data);
// Negative controls must fail for each independent regression, including
// both ternary branches, a missing shim/translation and the incorrect unit.
const edits = [
  ['outage branch', 'logs', "_('Обрыв связи: ') + trEv(r[3]) : trEv(r[3])", "_('Обрыв связи: ') + r[3] : trEv(r[3])"],
  ['boot branch', 'logs', "_('Обрыв связи: ') + trEv(r[3]) : trEv(r[3])", "_('Обрыв связи: ') + trEv(r[3]) : r[3]"],
  ['missing shim', 'monitor', "if (tx === 'нет связи со шлюзом (кабель, модем или провайдер)')", "if (tx === 'TEST missing outage')"],
  ['missing Chinese translation', 'po', 'msgid "нет связи со шлюзом (кабель, модем или провайдер)"', 'msgid "TEST missing outage"'],
  ['wrong seconds unit', 'po', 'msgid "с"\nmsgstr " 秒 "', 'msgid "с"\nmsgstr " 从 "']
];
for (const [label, key, from, to] of edits) {
  const altered = {...data, [key]: data[key].replace(from,to)};
  assert.notEqual(altered[key], data[key], 'negative fixture missing: ' + label);
  assert.throws(() => verify(altered), {name:'AssertionError'}, 'regression escaped: ' + label);
}
console.log(`OK: ${count} Collector outage causes, two reboot forms, Chinese seconds; ${edits.length}/${edits.length} independent negative controls rejected`);
JS
