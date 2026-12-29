'use strict';
// Run after assembling the theme and monitor. All requests stay in the fixture.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const assets = path.join(__dirname, '../luci-theme-nightfall/htdocs/luci-static/nightfall');
const resources = path.join(__dirname, '../luci-app-nightfall-monitor/htdocs/luci-static/resources');
const read = file => fs.readFileSync(path.join(resources, file), 'utf8');
const monitor = new Function('baseclass', read('nightfall-monitor-styles.js'))({ extend: x => x });
const devices = read('view/nightfall/devices.js').match(/const DVCSS = \x60([\s\S]*?)\x60;/)[1];

const fixture = [
	'<!doctype html><html lang="ru"><head><meta charset="utf-8">',
	'<script src="/nightfall.js"></script><link rel="stylesheet" href="/cascade.css"></head>',
	'<body class="nf-app" data-page="admin-system-system"><header><a class="brand">LuCI</a>',
	'<ul class="nav" id="topmenu"></ul><div id="indicators"></div><button class="nf-pers"></button></header>',
	'<main id="maincontent" class="container"><div id="view"><div class="cbi-map"><section class="cbi-section">',
	'<input type="text" class="cbi-input-text"><select class="cbi-input-select"></select>',
	'<textarea class="cbi-input-textarea"></textarea></section></div>',
	'<div class="nfm"><div class="nfm-card">Monitor</div></div>',
	'<div class="nf-dv"><div class="nf-dv-stat">Device</div><div class="nf-dv-roster">List</div></div>',
	'</div></main></body></html>'
].join('');

(async () => {
	const browser = await chromium.launch();
	try {
		const p = await browser.newPage({ reducedMotion: 'reduce' });
		const errors = [];
		p.on('pageerror', e => errors.push(e.message));
		await p.route('**/*', r => {
			const u = new URL(r.request().url()), file = u.pathname.slice(1);
			if (u.host !== 'preset.test') return r.abort();
			if (!file) return r.fulfill({ contentType: 'text/html', body: fixture });
			if (file.endsWith('.json')) return r.fulfill({ json: {} });
			if (!['nightfall.js', 'cascade.css'].includes(file)) return r.abort();
			return r.fulfill({ path: path.join(assets, file) });
		});
		await p.addInitScript(() => {
			String.prototype.format = function (...args) { let i = 0; return this.replace(/%s/g, () => args[i++]); };
			localStorage.setItem('nightfall-prefs-v1', JSON.stringify({ bg: 'flat', cusShadow: 'deep' }));
			localStorage.setItem('nightfall-prefs-t', String(Date.now()));
		});
		await p.goto('http://preset.test/');
		await p.addStyleTag({ content: monitor.dashboard + monitor.telegram + devices +
			'* { animation: none !important; transition: none !important; }' });
		await p.locator('.nf-pers-main').evaluate(e => e.click());
		const results = await p.evaluate(() => {
			const results = [], root = document.documentElement;
			const buttons = document.querySelectorAll('.nf-presets[aria-label="Стиль"] button');
			const style = selector => getComputedStyle(document.querySelector(selector));
			function sample(name) {
				root.classList.remove('nf-tx');
				const card = selector => {
					const s = style(selector);
					return [s.backgroundColor, s.color, s.borderRadius, s.fontFamily, s.backdropFilter];
				};
				results.push({
					name, luci: card('.cbi-section'), monitor: card('.nfm-card'),
					device: card('.nf-dv-stat'), list: card('.nf-dv-roster'),
					fields: ['input.cbi-input-text', 'select.cbi-input-select', 'textarea.cbi-input-textarea']
						.map(s => style('#view ' + s).borderRadius),
					shadow: Nightfall.prefs().cusShadow,
					season: style('dialog.nf-world').color, text: style('.nf-pop').color
				});
			}
			let glass;
			for (const b of buttons) {
				b.click();
				const id = Nightfall.prefs().preset;
				if (id === 'glass') glass = b;
				sample(id);
			}
			glass.click();
			for (const [mode, tone] of [['light', 'dark'], ['dark', 'light']]) {
				Nightfall.set('mode', mode);
				Nightfall.set('glassTone', tone);
				sample('forced-' + tone);
			}
			Nightfall.set('glass', 'off');
			sample('off');
			return results;
		});
		assert.ok(new Set(results.map(r => r.name)).size >= 33);
		for (const r of results) {
			for (const key of ['monitor', 'device', 'list'])
				assert.deepEqual(r[key], r.luci, r.name + ' ' + key);
			assert.equal(new Set(r.fields).size, 1, r.name + ' form controls');
			assert.notEqual(r.shadow, 'deep', r.name + ' inherited editor shadow');
			assert.equal(r.season, r.text, r.name + ' season dialog');
			if (r.name === 'off') assert.equal(r.luci[4], 'none');
			if (r.name === 'glass') assert.match(r.luci[4], /blur/);
		}
		assert.deepEqual(errors, []);
		console.log('Preset consistency passed for ' + results.length + ' combinations');
	} finally {
		await browser.close();
	}
})().catch(err => { console.error(err); process.exitCode = 1; });
