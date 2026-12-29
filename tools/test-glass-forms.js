'use strict';
// Run after assembling cascade.css with luci-theme-nightfall/modules/build.sh.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const assets = path.join(__dirname, '../luci-theme-nightfall/htdocs/luci-static/nightfall');

(async () => {
	const browser = await chromium.launch();
	try {
		const p = await browser.newPage({ viewport: { width: 1280, height: 760 } });
		await p.setContent(`<!doctype html><html lang="ru" data-nf-glass="on" data-nf-style="glass" data-nf-gtone="auto">
			<body class="nf-app"><div id="stripes"></div><div id="maincontent" class="container">
			<div id="view"><div class="cbi-map"><div class="cbi-section">
				<div style="height:100px"></div>
				<input class="cbi-input-text" type="text"><textarea class="cbi-input-textarea"></textarea>
				<div class="cbi-section-create"><div><input class="cbi-section-create-name" type="text"></div>
				<button class="cbi-button cbi-button-add">Добавить экземпляр сервера</button></div>
			</div></div></div></div></body></html>`);
		await p.addStyleTag({ content: fs.readFileSync(path.join(assets, 'cascade.css'), 'utf8') +
			'#stripes { position:fixed; inset:0; background:repeating-linear-gradient(90deg,black 0 5px,white 5px 10px); }' });
		await p.evaluate(() => Promise.all(document.getAnimations().filter(a =>
			a.effect.getTiming().iterations === 1).map(a => a.finished.catch(() => {}))));
		const r = await p.locator('.cbi-section').boundingBox();
		// Check the actual pixels. A computed blur radius can be correct while the
		// named view transition still isolates the wallpaper from the filter.
		async function stripeContrast() {
			const png = await p.screenshot({clip:{x:Math.ceil(r.x+180), y:Math.ceil(r.y+84), width:100, height:4}});
			return p.evaluate(async base64 => {
				const image = new Image();
				image.src = 'data:image/png;base64,' + base64;
				await image.decode();
				const ctx = document.createElement('canvas').getContext('2d');
				ctx.drawImage(image, 0, 0);
				const red = ctx.getImageData(0, 0, 100, 1).data.filter((_, i) => i % 4 === 0);
				return Math.max(...red) - Math.min(...red);
			}, png.toString('base64'));
		}
		const blurred = await stripeContrast();
		const off = await p.addStyleTag({ content: 'html[data-nf-style="glass"] #view .cbi-section { backdrop-filter:none !important; }' });
		const sharp = await stripeContrast();
		await off.evaluate(el => el.remove());
		assert(sharp > 100 && blurred < sharp / 3, JSON.stringify({blurred, sharp}));
		await p.addStyleTag({content:'* { transition:none !important; animation:none !important; }'});
		for (const width of [320, 390, 430, 768, 1280]) {
			await p.setViewportSize({width, height:760});
			for (const style of ['', 'mac', 'glass']) for (const dark of ['true', 'false']) {
				const result = await p.evaluate(({style, dark}) => {
					const root = document.documentElement;
					Object.assign(root.dataset, {nfStyle:style, darkmode:dark});
					const input = getComputedStyle(document.querySelector('.cbi-input-text'));
					const notes = getComputedStyle(document.querySelector('textarea'));
					const button = document.querySelector('.cbi-button-add').getBoundingClientRect();
					return [input.borderRadius === notes.borderRadius, input.backgroundColor === notes.backgroundColor,
						button.left >= 0 && button.right <= innerWidth + 1, root.scrollWidth <= innerWidth + 1];
				}, {style, dark});
				assert.deepEqual(result, [true,true,true,true], JSON.stringify({style,dark,width,result}));
			}
		}
		console.log('Glass rendered, LuCI notes and server controls OK (5 widths, 6 palettes)');
	} finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
