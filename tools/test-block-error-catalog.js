'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const po = fs.readFileSync(path.join(__dirname, '../luci-app-nightfall-monitor/po/zh_Hans/nightfall-monitor.po'), 'utf8');
const errors = [
	'группа изменилась, откройте меню заново',
	'длительность нужна числом минут',
	'пауза от 1 до 1440 минут',
	'сначала снимите ручную блокировку',
	'общий MAC ретранслятора: выберите отдельное устройство'
];
// These entries have no context, plurals, escapes or line continuations.
const entries = [...po.matchAll(/^msgid "([^"\n]+)"\nmsgstr "([^"\n]+)"$/gm)];
module.exports = Object.fromEntries(errors.map(key => {
	const matches = entries.filter(m => m[1] === key);
	assert.equal(matches.length, 1, 'Expected one exact zh_Hans entry: ' + key);
	return [key, matches[0][2]];
}));
