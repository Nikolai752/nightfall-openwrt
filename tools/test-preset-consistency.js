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
	'<div class="cbi-value-title">MTU</div><input type="text" class="cbi-input-text"><select class="cbi-input-select"></select>',
	'<textarea class="cbi-input-textarea"></textarea><button class="cbi-button cbi-button-add">Add</button><button class="cbi-button cbi-button-remove">Delete</button></section></div>',
	'<div class="nfm"><div class="nfm-card"><div class="nfm-tg-page"><button class="nfm-act nfm-act-primary">Save settings</button></div></div></div>',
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
		const collect = () => p.evaluate(() => {
			const results = [], root = document.documentElement;
			const buttons = document.querySelectorAll('.nf-presets[aria-label="Стиль"] button');
			const style = selector => getComputedStyle(document.querySelector(selector));
			function contrast(selector) {
				const s = style(selector);
				const lum = v => {
					const a = v.match(/[\d.]+/g).map(Number), scale = v.startsWith('color(srgb') ? 1 : 255;
					return a.slice(0, 3).map(x => x / scale).reduce((n, x, i) => n + [ .2126, .7152, .0722 ][i] * (x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4), 0);
				};
				const a = lum(s.color), b = lum(s.backgroundColor);
				return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
			}
			function sample(name) {
				root.classList.remove('nf-tx');
				const card = selector => {
					const s = style(selector);
					return [s.backgroundColor, s.color, s.borderRadius, s.fontFamily, s.backdropFilter];
				};
				results.push({
					name, tgContrast: contrast('.nfm-tg-page .nfm-act-primary'), nativeContrast: [contrast('.cbi-button-add'), contrast('.cbi-button-remove')], luci: card('.cbi-section'), monitor: card('.nfm-card'),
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
		const results = await collect();
		assert.ok(new Set(results.map(r => r.name)).size >= 33);
		for (const r of results) {
			for (const key of ['monitor', 'device', 'list'])
				assert.deepEqual(r[key], r.luci, r.name + ' ' + key);
			assert.equal(new Set(r.fields).size, 1, r.name + ' form controls');
			assert.notEqual(r.shadow, 'deep', r.name + ' inherited editor shadow');
			assert.equal(r.season, r.text, r.name + ' season dialog');
			assert.ok(r.tgContrast >= 4.5, r.name + ' Telegram text contrast ' + r.tgContrast);
			if (r.name.startsWith('forced-')) assert.ok(r.nativeContrast.every(x => x >= 4.5), r.name + ' native Add/Delete text contrast ' + r.nativeContrast);
			if (r.name === 'off') assert.equal(r.luci[4], 'none');
			if (r.name === 'glass') assert.match(r.luci[4], /blur/);
		}
		for (const width of [320, 390]) {
			await p.setViewportSize({width,height:800});
			for (const r of await collect()) {
				assert.ok(r.tgContrast >= 4.5, width + '/' + r.name + ' Telegram text contrast ' + r.tgContrast);
				if (r.name.startsWith('forced-')) assert.ok(r.nativeContrast.every(x => x >= 4.5), width + '/' + r.name + ' native Add/Delete contrast ' + r.nativeContrast);
			}
		}
		// The native section, monitor and device surfaces share the same stronger
		// text tokens in Android Glass, including adverse underlying colors.
		const androidText = await p.evaluate(() => {
			const buttons = [...document.querySelectorAll('.nf-presets[aria-label="Стиль"] button')];
			const previous = {...Nightfall.prefs()};
			buttons.find(button => button.textContent.includes('Android 17 Glass')).click();
			const canvas = document.createElement('canvas');canvas.width = canvas.height = 1;
			const ctx = canvas.getContext('2d',{willReadFrequently:true});
			const rgba = value => {ctx.clearRect(0,0,1,1);ctx.fillStyle = value;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data];};
			const lum = v => v.slice(0,3).map(x => x/255).reduce((n,x,i)=>n+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4),0);
			const failures = [], selectors = ['.cbi-section','.nfm-card','.nf-dv-stat','.nf-dv-roster'];
			let min = Infinity, count = 0;
			for (const mode of ['light','dark']) for (const glassTone of ['auto','light','dark'])
			for (const glassAlpha of [40,100,150]) for (const accent of ['#6157a4','#008877','#c65336']) {
				Nightfall.set('mode',mode);Nightfall.set('glassTone',glassTone);Nightfall.set('glassAlpha',glassAlpha);Nightfall.set('accent',accent);
				document.documentElement.classList.remove('nf-tx');
				const expected = getComputedStyle(document.querySelector(selectors[0]));
				for (const selector of selectors) {
					const el = document.querySelector(selector), cs = getComputedStyle(el);
					if (cs.color !== expected.color || cs.backgroundColor !== expected.backgroundColor) failures.push({mode,glassTone,glassAlpha,accent,selector,reason:'material mismatch'});
					const probe = document.createElement('span');probe.style.color = 'var(--md-dim)';el.append(probe);
					const fg = [rgba(cs.color),rgba(getComputedStyle(probe).color)], bg = rgba(cs.backgroundColor);probe.remove();
					for (const text of fg) for (const backdrop of [0,255]) {
						const b = bg.slice(0,3).map(x=>bg[3]/255*x+(1-bg[3]/255)*backdrop), a = lum(text), l = lum(b), contrast = (Math.max(a,l)+.05)/(Math.min(a,l)+.05);
						if (contrast<4.5) failures.push({mode,glassTone,glassAlpha,accent,selector,contrast});
						min = Math.min(min,contrast);count++;
					}
				}
			}
			buttons.find(button => button.textContent.includes('Liquid Glass')).click();
			for (const key of ['mode','glass','glassTone','glassAlpha','accent']) Nightfall.set(key,previous[key]);
			return {failures,count,min};
		});
		assert.deepEqual(androidText.failures, [], 'Android Glass card text and contrast');
		assert.equal(androidText.count,864);
		console.log('Android Glass shared card text: ' + androidText.count + ' backdrop contrasts, minimum ' + androidText.min.toFixed(2));
		// Open a real glossary hint, not a pre-positioned tooltip fixture. Resizing
		// while the tooltip is visible must not leave it anchored off-screen.
		await p.setViewportSize({width:1280,height:800});
		await p.keyboard.press('Escape');
		const hint = p.locator('.nf-hint').first(), tip = p.locator('#nf-tip');
		await hint.focus();
		await p.locator('#nf-tip.on').waitFor();
		await p.setViewportSize({width:320,height:800});
		await p.waitForFunction(() => !document.querySelector('#nf-tip.on'), null, {timeout:3000});
		await hint.blur(); await hint.focus();
		await p.locator('#nf-tip.on').waitFor();
		assert(await tip.evaluate(el=> {const r=el.getBoundingClientRect();return r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight;}), 'Fresh tooltip stays within narrow viewport');
		// Native LuCI ui.addNotification() renders two inline flex cells, a
		// potentially long secondary button in the message, and Dismiss.
		// Keep them all reachable on narrow viewports, without hiding overflow.
		await p.evaluate(() => {
			const msg = document.createElement('div');
			msg.className = 'alert-message warning fade-in';
			msg.style.display = 'flex';
			msg.innerHTML = '<div style="flex:10"><h4>Legacy rules detected</h4><p>Mixing nftables and legacy iptables rules is discouraged and can lead to incomplete traffic filtering.</p><button class="btn cbi-button">Open iptables rules overview…</button></div><div style="flex:1 1 auto;display:flex"><button class="btn" style="margin-left:auto;margin-top:auto">Dismiss</button></div>';
			document.querySelector('#maincontent').prepend(msg);
		});
		for (const width of [320,390]) {
			await p.setViewportSize({width,height:800});
			const bad = await p.evaluate(() => {
				const box = document.querySelector('#maincontent>.alert-message'), bad = [];
				for (const button of document.querySelectorAll('.nf-presets button')) {
					button.click();
					for (const mode of ['light','dark']) for (const glass of ['on','off']) {
						Nightfall.set('mode',mode); Nightfall.set('glass',glass);
						document.documentElement.classList.remove('nf-tx');
						const b = box.getBoundingClientRect();
						if(box.scrollWidth>box.clientWidth+1 || [...box.querySelectorAll('button')].some(x=>x.getBoundingClientRect().right>b.right || x.getBoundingClientRect().left<b.left)) bad.push([button.textContent,mode,glass,box.scrollWidth-box.clientWidth]);
					}
				}
				return bad;
			});
			assert.deepEqual(bad, [], 'Native notification actions overflow at '+width);
		}
		assert.deepEqual(errors, []);
		console.log('Preset consistency passed for ' + results.length + ' combinations; action contrast at 320/390/1280');
	} finally {
		await browser.close();
	}
})().catch(err => { console.error(err); process.exitCode = 1; });
