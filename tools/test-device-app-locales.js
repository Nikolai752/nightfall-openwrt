'use strict';
// Invoke the monitor's device-row click and render the asynchronously loaded apps.
// Stub LuCI DOM/RPC only; aggregation, device card and display-name code are real.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const pkg = path.join(__dirname, '../luci-app-nightfall-monitor');
const source = name => fs.readFileSync(path.join(pkg, 'htdocs/luci-static/resources/nightfall-monitor-' + name + '.js'), 'utf8');
const names = ['Кинопоиск', 'Яндекс Музыка', 'Яндекс · стриминг', 'Custom radio'];
const labelsByLanguage = {
	ru: names,
	en: ['Kinopoisk', 'Yandex Music', 'Yandex · streaming', 'Custom radio'],
	zh_Hans: ['Kinopoisk', 'Yandex 音乐', 'Yandex · 流媒体', 'Custom radio']
};

async function check(locale, expected) {
	const po = locale === 'ru' ? '' : fs.readFileSync(path.join(pkg, 'po', locale, 'nightfall-monitor.po'), 'utf8');
	const translations = new Map(Array.from(po.matchAll(/^msgid "([^"\\\n]*)"\r?\nmsgstr "([^"\\\n]+)"$/gm), m => [m[1], m[2]]));
	const nodes = [];
	const E = (tag, attrs = {}, contents = []) => {
		const el = { tag, attrs, children: [contents].flat(Infinity),
			replaceChildren(...args) { this.children = args.flat(Infinity); }, toggleAttribute() {} };
		nodes.push(el);
		return el;
	};
	const ctx = vm.createContext({ E, _: s => translations.get(s) || s, baseclass: { extend: x => x } });
	vm.runInContext("String.prototype.format = function (...v) { let i=0; return this.replace(/%s/g, () => v[i++]); }", ctx);
	const load = n => vm.runInContext('(function () {\n' + source(n) + '\n})()', ctx);
	const Traffic = load('traffic'), devices = load('devices'), ip = '192.0.2.77';
	const rows = names.map((name, i) => [ip, name, 'Direct', 30 - i, 1]);
	const historyBefore = JSON.stringify(rows);
	let modal;
	const view = devices.build({ S: { devDay: 'day', devs: { day: [[ip, 120, 4]] } }, T: {}, Traffic,
		Format: { fmtBytes: String, rateText: String }, card: (title, body) => E('section', {}, [title, body]),
		DevId: {}, hints: {}, names: {}, routerIps: { learn() {}, has: () => false },
		ui: { hideModal() {}, showModal(title, parts) { modal = parts[0]; } },
		callHistory: async args => args[0] === 'apps' ? { day: rows } : { rows: [] }
	});
	view.renderDevices();
	nodes.find(el => el.tag === 'tr' && el.attrs.class === 'nfm-rowlink').attrs.click();
	await new Promise(resolve => setImmediate(resolve));
	const rendered = modal.children.filter(el => el.attrs.class === 'nfm-host')
		.map(el => el.children[0].children[0]);
	assert.deepEqual(Array.from(rendered), expected, locale + ': names displayed in device popup');
	assert.equal(JSON.stringify(rows), historyBefore, locale + ': stored names and byte counters unchanged');
}
(async () => {
	for (const [locale, expected] of Object.entries(labelsByLanguage)) await check(locale, expected);
	console.log('Device popup app labels passed: RU, EN, zh_Hans and custom name');
})().catch(err => { console.error(err); process.exitCode = 1; });
