// Generate literal BusyBox sh cases. No runtime catalogue, eval or format strings
// from translations. The small recovery subset also travels with rollback.sh.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const ru = require('./ru.json');
const en = require('./en.json');
const zh = require('./zh-cn.json');
const keys = Object.keys(en);
const file = path.resolve(__dirname, '../../install-update.sh');
const original = fs.readFileSync(file, 'utf8');
let script = original;

function tokens(value) {
  return (value.match(/\{[1-8]\}|--[a-z-]+|\bMIGRATE\b|sh (?:install-update\.sh|\/etc\/nightfall-migrate\/rollback\.sh)/g) || []).sort();
}
for (const [locale, strings] of Object.entries({ en, ru, 'zh-cn': zh })) {
  assert.deepEqual(Object.keys(strings).sort(), [...keys].sort(), locale + ': message keys differ');
  for (const key of keys) {
    const value = strings[key];
    const id = locale + ':' + key;
    assert.match(key, /^[a-z][a-z0-9_]*$/);
    if (locale === 'zh-cn' && value === '') continue;
    assert.equal(typeof value, 'string', id);
    assert(value.trim(), id);
    assert.doesNotMatch(value.replace(/\{[1-8]\}/g, ''), /[{}\x00-\x1f\x7f]/, id);
    assert.deepEqual(tokens(value), tokens(en[key]), id + ': check placeholders, commands and flags');
  }
}

// Emit constants as single-quoted data and arguments as "$2", "$3", etc.
// $1 is the key. printf always has the same format, even for text containing %.
function render(value) {
  return value.split(/(\{[1-8]\})/).filter(Boolean).map(part => {
    if (part.startsWith('{')) return '"$' + (Number(part[1]) + 1) + '"';
    return "'" + part.replaceAll("'", "'\\''") + "'";
  }).join(' ');
}
for (const fn of ['msg', 'recovery_msg']) {
  const start = '# BEGIN GENERATED ' + fn;
  const end = '# END GENERATED ' + fn;
  const a = script.indexOf(start);
  const b = script.indexOf(end);
  assert(a >= 0 && b > a, 'Missing block: ' + fn);
  const lines = [start, fn + '() {', '\tcase "$LANGUAGE_UI:$1" in'];
  for (const key of keys) {
    if (key.startsWith('recovery_') !== (fn === 'recovery_msg')) continue;
    for (const [lang, text] of [['ru', ru[key]], ['zh-cn', zh[key]], ['*', en[key]]]) {
      if (text) lines.push('\t\t' + lang + ':' + key + ") printf '%s' " + render(text) + ' ;;');
    }
  }
  lines.push('\t\t*) printf \'%s\' "$1" ;;', '\tesac', '}', '');
  script = script.slice(0, a) + lines.join('\n') + script.slice(b);
}
if (process.argv.includes('--check')) {
  assert(script === original, 'Run node tools/installer-i18n/sync.js and commit install-update.sh');
} else if (script !== original) {
  fs.writeFileSync(file, script);
}
console.log('SSH messages: %d RU/EN, %d zh-cn, empty entries use English', keys.length, Object.values(zh).filter(Boolean).length);
