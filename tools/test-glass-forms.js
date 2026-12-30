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
		// Check the effective paint, including sticky headers and nested cards.
		// A fixed 94% tint still passed the old "has backdrop-filter" check.
		await p.evaluate(() => {
			document.body.innerHTML = `
				<div class="nf-dlg-bg on"><div class="nf-dlg"><div class="nf-dlg-h">Internet</div>
					<div class="nf-w-detail"><div class="nf-wcharts"><div class="nf-wchart"></div></div></div>
				</div></div>
				<div class="nf-dv nf-dv-modal"><dialog class="nf-dv-dialog"></dialog></div>
				<div class="nfm"><div class="nfm-tg-page"><dialog class="nfm-tg-dialog"><div class="nfm-tg-head"></div></dialog></div>
					<dialog class="nfm-quick"></dialog><div class="nfm-card"><div class="nfm-card"></div><div class="nfm-cfg-actions"></div></div>
				</div>
				<div id="modal_overlay"><div class="modal"><div class="nfm nfm-dr"></div><div class="button-row"></div></div></div>
				<div class="nf-pop"></div><div class="nf-qr-box"></div><div class="nf-upd-box"></div>
				<div class="nf-quick-menu"></div><div class="nf-viewlist"></div><div class="nf-community-pop"></div>`;
		});
		for (const width of [390, 1280]) {
			await p.setViewportSize({width, height:760});
			const failures = await p.evaluate(() => {
				const root = document.documentElement, bad = [];
				const ctx = document.createElement('canvas').getContext('2d');
				function paint(el) {
					const s = getComputedStyle(el);
					ctx.clearRect(0,0,1,1);
					ctx.fillStyle = s.backgroundColor;
					ctx.fillRect(0,0,1,1);
					return {alpha:ctx.getImageData(0,0,1,1).data[3], blur:s.backdropFilter};
				}
				for (const darkmode of ['true','false']) for (const nfGtone of ['auto','light','dark']) {
					Object.assign(root.dataset, {nfStyle:'glass', nfGlass:'on', darkmode, nfGtone});
					root.style.setProperty('--nf-gblur', '21px');
					root.style.setProperty('--nf-gk', '1');
					const panels = [...document.querySelectorAll('.modal, .nf-dlg, dialog, .nf-pop, .nf-qr-box, .nf-upd-box, .nf-quick-menu, .nf-viewlist, .nf-community-pop')];
					const baseline = panels.map(paint);
					for (const el of document.querySelectorAll('.nf-dlg-h, .nfm-tg-head, .button-row, .nf-wchart, .nfm-card .nfm-card, .nfm-cfg-actions')) {
						const s = paint(el);
						if (s.alpha > 110 || s.blur !== 'none') bad.push([darkmode,nfGtone,el.className,s]);
					}
					root.style.setProperty('--nf-gk', '1.4');
					panels.forEach((el,i) => {
						const s = baseline[i], dense = paint(el);
						if (!s.blur.includes('blur(21px)') || s.alpha < 100 || s.alpha > 190 || dense.alpha <= s.alpha)
							bad.push([darkmode,nfGtone,el.className,s,dense]);
					});
					root.dataset.nfGlass = 'off';
					if (paint(document.querySelector('.nf-dlg')).blur !== 'none') bad.push('disabled');
				}
				return bad;
			});
			assert.deepEqual(failures, [], 'Floating panels at ' + width + ': ' + JSON.stringify(failures));
		}
		console.log('Glass rendered, LuCI forms and popup density/blur OK');
	} finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
