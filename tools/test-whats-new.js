'use strict';
const fs = require('fs');
const vm = require('vm');

const source = fs.readFileSync('luci-theme-nightfall/htdocs/luci-static/nightfall/nightfall.js', 'utf8');
const start = source.indexOf('\tfunction versionParts(');
const end = source.indexOf('\n\tfunction updCache()', start);
if (start < 0 || end < 0) throw new Error('Version comparison helpers were not found');

const context = {};
vm.runInNewContext(source.slice(start, end) + '\nglobalThis.compareVersions = isNewer;', context);

const cases = [
  ['1.27.7-alpha.1-test5', '1.27.7', true],
  ['1.27.7', '1.27.7-alpha.1-test5', false],
  ['1.27.6', '1.27.7', true],
  ['1.27.7', '1.27.7', false],
  ['1.27.7-alpha.1', '1.27.7-alpha.2', true],
  ['1.27.7-alpha.2', '1.27.7-alpha.1', false],
  ['1.27.7-beta.1', '1.27.7-rc.1', true],
  ['1.27.7-rc.1', '1.27.7', true]
];
for (const [oldVersion, newVersion, expected] of cases) {
  const actual = context.compareVersions(oldVersion, newVersion);
  if (actual !== expected) {
    throw new Error(oldVersion + ' -> ' + newVersion + ': expected ' + expected + ', got ' + actual);
  }
}
console.log('Version precedence tests passed.');

// Exercise the exact LuCI changelog parser. Pending entries must never show up
// as notes for an already released version or disturb version selection.
const cf = source.indexOf('\tfunction nfUiLang()');
const ce = source.indexOf('\t/* **жирный**', cf);
if (cf < 0 || ce < cf) throw new Error('Changelog language helpers were not found');
const md = fs.readFileSync('CHANGELOG.md', 'utf8');
const published = md.slice(md.search(/^## v[0-9]/m));
const draft = '## Unreleased · Pending\n- RU pending\n### English\n- EN pending\n### 中文\n- ZH pending\n\n';
for (const lang of ['ru', 'en', 'zh-cn']) {
  const ctx = { document: { documentElement: { lang } } };
  vm.runInNewContext(source.slice(cf,ce) + '\nglobalThis.readNotes = md => parseChangelog(filterChangelogLang(md));',ctx);
  const a = JSON.stringify(ctx.readNotes(published));
  if (a !== JSON.stringify(ctx.readNotes(draft + published)) || a !== JSON.stringify(ctx.readNotes(md))) {
    throw new Error('Unreleased changed published LuCI release notes for '+lang);
  }
}
console.log('Unreleased stays out of published LuCI notes in Russian, English and Chinese.');
