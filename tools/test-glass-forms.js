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
				<div class="cbi-dynlist nf-test-dynlist"><div class="add-item"><input class="cbi-input-text" type="text"><button class="cbi-button">Добавить SSH-ключ</button></div></div>
				<div class="cbi-dynlist nf-test-plus"><div class="add-item"><input class="cbi-input-text" type="text"><div class="cbi-button cbi-button-add">+</div></div></div>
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
					const labelled = document.querySelector('.nf-test-dynlist button'), rect = labelled.getBoundingClientRect();
					const range = document.createRange(); range.selectNodeContents(labelled);
					const fits = [...range.getClientRects()].every(r => r.left >= rect.left && r.right <= rect.right && r.top >= rect.top && r.bottom <= rect.bottom);
					const plus = document.querySelector('.nf-test-plus .cbi-button-add').getBoundingClientRect();
					return [input.borderRadius === notes.borderRadius, input.backgroundColor === notes.backgroundColor,
						button.left >= 0 && button.right <= innerWidth + 1, root.scrollWidth <= innerWidth + 1,
						fits && rect.right <= innerWidth + 1, innerWidth > 899 || plus.width === 44];
				}, {style, dark});
				assert.deepEqual(result, [true,true,true,true,true,true], JSON.stringify({style,dark,width,result}));
			}
		}
		// Native LuCI UITextfield password markup (including the separate mobile.css).
		// The row used to have height 30px with 44px children, covering the hint.
		const passwordPage = await browser.newPage({ viewport: {width:320,height:760}, isMobile:true, hasTouch:true });
		try {
			await passwordPage.setContent('<!doctype html><html data-nf-style="glass" data-nf-glass="on"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body class="nf-app"><main id="maincontent"><div id="view"><div class="cbi-section"><div class="cbi-value"><label class="cbi-value-title">Password</label><div class="cbi-value-field"><div><div class="control-group"><input class="cbi-input-password" type="password"><button class="cbi-button cbi-button-neutral" aria-label="Reveal/hide password">∗</button></div></div><div class="cbi-value-description">Password strength: Strong</div></div></div></div></div></main></body></html>');
			await passwordPage.addStyleTag({content:fs.readFileSync(path.join(assets,'cascade.css'),'utf8') + '\n@media only screen and (max-device-width:854px){' + fs.readFileSync(path.join(assets,'mobile.css'),'utf8') + '}'});
			for (const width of [320,390,768,1280]) {
				await passwordPage.setViewportSize({width,height:760});
				const failures = await passwordPage.evaluate(() => {
					const bad=[], root=document.documentElement, field=document.querySelector('.cbi-input-password');
					const group=field.parentElement, button=group.querySelector('button'), desc=document.querySelector('.cbi-value-description');
					for(const nfStyle of ['', 'glass', 'mac']) for(const darkmode of ['true','false']) for(const nfGlass of ['on','off']) for(const type of ['password','text']) {
						Object.assign(root.dataset,{nfStyle,darkmode,nfGlass});field.type=type;
						const a=group.getBoundingClientRect(), b=field.getBoundingClientRect(), c=button.getBoundingClientRect(), d=desc.getBoundingClientRect();
						if(a.bottom+1 < Math.max(b.bottom,c.bottom) || d.top+1 < Math.max(b.bottom,c.bottom) || c.right>innerWidth+1 || (innerWidth<=899 && (b.right>c.left+1 || c.width<44)))
							bad.push([nfStyle,darkmode,nfGlass,type,a.bottom,b.bottom,c.bottom,c.width,d.top]);
					}return bad;
				});
				assert.deepEqual(failures, [], 'Password field containment at '+width+': '+JSON.stringify(failures));
			}
		} finally { await passwordPage.close(); }
		// Check the effective paint, including sticky headers and nested cards.
		// A fixed 94% tint still passed the old "has backdrop-filter" check.
		await p.evaluate(() => {
			document.body.classList.add('nf-nav-open');
			document.body.innerHTML = `
				<header><ul class="nav" id="topmenu"></ul></header>
				<div class="nf-dlg-bg on"><div class="nf-dlg"><div class="nf-dlg-h">Internet</div>
					<div class="nf-w-detail"><div class="nf-wcharts"><div class="nf-wchart"></div></div></div>
				</div></div>
				<div class="nf-dv nf-dv-modal"><dialog class="nf-dv-dialog"></dialog></div>
				<div class="nf-dv"><aside class="nf-dv-side"><div class="nf-dv-panel"></div></aside>
					<details class="nf-dv-catalog" open><div class="nf-dv-grp"></div></details></div>
				<div class="nfm"><div class="nfm-tg-page"><dialog class="nfm-tg-dialog"><div class="nfm-tg-head"></div></dialog></div>
					<dialog class="nfm-quick"></dialog><div class="nfm-card"><div class="nfm-card"></div><div class="nfm-cfg-actions"></div></div>
				</div>
				<div id="modal_overlay">
					<div class="modal"><div class="nfm nfm-dr"></div><div class="button-row"></div></div>
					<div class="modal"><textarea class="nfm-diag"></textarea><div class="button-row"></div></div>
					<div class="modal"><div class="nfm-evlist"></div><div class="button-row"></div></div>
					<div class="modal"><select class="nfm-sel"></select><div class="alert-message warning nf-test-nested-alert">Invalid form input</div><div class="button-row"></div></div>
				</div>
				<div class="nf-pop">
					<div class="nf-tabs"><button aria-selected="true">More</button></div>
					<div class="nf-seg nf-seg-grid"><button aria-pressed="true">Click</button></div>
					<section class="nf-bg-group"><button class="nf-bg-group-head">Nature</button>
						<button class="nf-bg-card">Ocean</button></section>
				</div><div class="nf-qr-box"></div><div class="nf-upd-box"></div>
				<div class="nf-quick-menu"></div><details class="nf-viewmenu" open><div class="nf-viewlist"></div></details>
				<div class="nf-community-pop"></div><div class="nf-board"></div>
				<div class="nf-dlg-bg nf-apps-overlay"><div class="nf-dlg nf-apps-dialog"></div></div>
				<div class="nf-pop nf-ed"><dialog class="nf-world" open>
					<div class="nf-world-scenes"><button class="nf-season-card">Winter</button></div>
					<label class="nf-world-field"><select class="nf-sel"></select></label>
					<details class="nf-world-snow" open><div class="nf-snow-settings"><div class="nfw-row">
						<div class="nfw-atmos-grid"><label class="nfw-toggle">Lights</label></div>
						<dialog class="nfw-dlg" open><button class="nfw-item">Snowman</button></dialog>
					</div></div></details>
				</dialog></div>
				<div id="view"><div class="cbi-section">
					<div class="network-status-table"><div class="ifacebox"><div class="ifacebox-head active">radio0</div></div></div>
					<table id="wifi_assoclist_table"></table>
				</div></div>
				<div id="nf-sheet" class="open"><div class="nf-sheet-p"></div></div>
				<div id="nf-tip"></div><div class="nf-dtip"></div>
				<div class="nf-dv"><div class="nf-dv-note nf-dv-toast">Saved</div></div>
				<div id="maincontent"><div class="alert-message notice">Notice</div><div class="alert-message warning">Warning</div><div class="alert-message danger">Error</div><div class="alert-message success">Success</div></div>
				<div class="nfm"><div class="nfm-card"><div class="nfm-tip"></div></div></div>
				<div id="view"><div class="cbi-section"><div class="cbi-tooltip"></div>
					<div class="cbi-dropdown" open><ul class="dropdown" data-nf-mobile-menu><li>Network</li></ul></div>
				</div><div class="cbi-page-actions"><div class="cbi-dropdown btn cbi-button-apply" open>
					<ul class="dropdown"><li><span>Apply</span></li></ul></div></div></div>`;
		});
		for (const width of [320, 390, 768, 1280]) {
			await p.setViewportSize({width, height:760});
			const failures = await p.evaluate(() => {
				const root = document.documentElement, bad = [];
				const ctx = document.createElement('canvas').getContext('2d');
				function paint(el) {
					const s = getComputedStyle(el);
					ctx.clearRect(0,0,1,1);
					ctx.fillStyle = s.backgroundColor;
					ctx.fillRect(0,0,1,1);
					const alpha = ctx.getImageData(0,0,1,1).data[3];
					ctx.fillStyle = s.color;
					ctx.fillRect(0,0,1,1);
					return {alpha, blur:s.backdropFilter, image:s.backgroundImage, ink:ctx.getImageData(0,0,1,1).data[0]};
				}
				for (const darkmode of ['true','false']) for (const nfGtone of ['auto','light','dark']) {
					Object.assign(root.dataset, {nfStyle:'glass', nfGlass:'on', darkmode, nfGtone});
					root.style.setProperty('--nf-gblur', '21px');
					root.style.setProperty('--nf-gk', '1');
					const panels = [...document.querySelectorAll([
						'.modal, .nf-dlg, dialog, .nf-pop, .nf-qr-box, .nf-upd-box, .nf-quick-menu, .nf-viewlist',
						'.nf-community-pop, .nf-board, .nf-sheet-p, #nf-tip, .nf-dtip, .nf-dv-toast, .nfm-tip',
						'#maincontent > .alert-message, .cbi-tooltip, .cbi-dropdown > ul.dropdown, header, .nf-dv-side > .nf-dv-panel'
					].join(','))];
					const dark = nfGtone === 'dark' || (nfGtone === 'auto' && darkmode === 'true');
					for (const item of document.querySelectorAll('ul.dropdown li, ul.dropdown span')) {
						if ((paint(item).ink > 128) !== dark) bad.push([darkmode,nfGtone,item.outerHTML]);
					}
					const baseline = panels.map(paint);
					const inner = document.querySelectorAll('.nf-season-card, .nf-world-field select, .nf-world-snow, .nfw-toggle, .nfw-item, .ifacebox');
					for (const item of inner) {
						const s = paint(item);
						if (s.alpha <= 0 || s.alpha > 110 || s.image !== 'none' || s.blur !== 'none' || (s.ink > 128) !== dark)
							bad.push([darkmode,nfGtone,item.className,s]);
					}
					for (const item of document.querySelectorAll('.nf-pop .nf-bg-group, .nf-pop .nf-bg-group button')) {
						if (paint(item).alpha > 110) bad.push([darkmode,nfGtone,item.className,'opaque gallery']);
					}
					for (const group of document.querySelectorAll('.nf-pop .nf-tabs, .nf-pop .nf-seg')) {
						const track = paint(group), selected = paint(group.firstElementChild);
						if (track.alpha <= 0 || track.alpha >= selected.alpha || selected.alpha > 110 ||
							track.blur !== 'none' || selected.blur !== 'none' || (selected.ink > 128) !== dark)
							bad.push([darkmode,nfGtone,group.className,track,selected]);
					}
					for (const el of document.querySelectorAll('.nf-dlg-h, .nfm-tg-head, .button-row, .nf-wchart, .nf-dv-grp, .nfm-card .nfm-card, .nfm-cfg-actions')) {
						const s = paint(el);
						// Only sticky action bars need their own blur over scrolling form fields.
						if (el.matches('.button-row') && getComputedStyle(el).position === 'sticky') {
							if (s.alpha > 190 || s.blur === 'none') bad.push([darkmode,nfGtone,el.className,s]);
							continue;
						}
						if (s.alpha > 110 || s.blur !== 'none') bad.push([darkmode,nfGtone,el.className,s]);
					}
					root.style.setProperty('--nf-gk', '1.4');
					panels.forEach((el,i) => {
						const s = baseline[i], dense = paint(el);
						if (!s.blur.includes('blur(21px)') || s.alpha < 100 || s.alpha > 190 || dense.alpha <= s.alpha ||
							s.image !== 'none' || (s.ink > 128) !== dark)
							bad.push([darkmode,nfGtone,el.className || el.id,s,dense]);
					});
					root.dataset.nfGlass = 'off';
					for (const item of inner) {
						if (paint(item).alpha < 240) bad.push([darkmode,nfGtone,item.className,'disabled']);
					}
					if (paint(document.querySelector('.nf-dlg')).blur !== 'none') bad.push('disabled');
				}
				return bad;
			});
			assert.deepEqual(failures, [], 'Floating panels at ' + width + ': ' + JSON.stringify(failures));
		}
		// Exercise the real preset definitions, including custom card/text colours
		// and radii. Keep the fixture local and skip persistence and RPC calls.
		const core = ['preferences-sync', 'colors', 'login', 'backgrounds-animation', 'appearance-weather', 'backup']
			.map(name => fs.readFileSync(path.join(__dirname, '../luci-theme-nightfall/modules/theme', name + '.js.part'), 'utf8'))
			.join('\n');
		await p.addScriptTag({content: core + `
			window.setPanelBlur = function (mode, glassTone, glassBlur, android) {
				prefs = Object.assign({}, DEFAULTS, { style:android?'':'glass', materialMode:!!android, materialGlass:!!android, glass:'on', glassAlpha:40, mode, glassTone, glassBlur, motion:false });
				applyMode(); applyLook(); applyCustom();
			};
			window.checkPresets = function (check) {
				for (const [id, , options] of PRESETS) {
					for (const mode of ['light', 'dark']) {
						for (const glass of ['on', 'off']) {
							prefs = Object.assign({}, DEFAULTS, options, { mode, glass, motion:false });
							applyMode(); applyLook(); applyCustom();
							check(id, mode, glass, options.style);
						}
					}
				}
			};
		})();`});
		const leaks = await p.evaluate(() => {
			const bad = [];
			const panels = document.querySelectorAll('.modal, .nf-dlg, dialog, .nf-pop, .nf-community-pop, .nf-qr-box, .nf-upd-box, .nf-sheet-p, .nf-viewlist, .nf-quick-menu, #nf-tip, .nfm-tip, .cbi-tooltip, ul.dropdown');
			const ctx = document.createElement('canvas').getContext('2d', {willReadFrequently:true});
			for (const android of [false,true]) for (const mode of ['light', 'dark']) for (const tone of ['auto', 'light', 'dark']) {
				for (const blur of [0, 8, 28]) {
					window.setPanelBlur(mode, tone, blur, android);
					for (const panel of panels) {
						ctx.clearRect(0,0,1,1);
						ctx.fillStyle = getComputedStyle(panel).backgroundColor;
						ctx.fillRect(0,0,1,1);
						const alpha = ctx.getImageData(0,0,1,1).data[3];
						if (blur <= 8 ? alpha !== 255 : alpha === 255) bad.push([mode, tone, blur, panel.className, alpha]);
					}
				}
			}
			return bad;
		});
		assert.deepEqual(leaks, [], 'Panels must be solid at low blur and regain glass at normal blur');
		for (const width of [320, 375, 390, 430, 768, 899, 900, 1280, 1920]) {
			await p.setViewportSize({width, height:760});
			const errors = await p.evaluate(() => {
				const bad = [];
				const panels = document.querySelectorAll('.modal, .nf-dlg, dialog, .nf-pop, .nf-community-pop, .nf-qr-box, .nf-upd-box, .nf-sheet-p, .nf-viewlist, .nf-quick-menu, .nf-dtip, .nfm-tip, #nf-tip, .nf-dv-toast, .cbi-tooltip, ul.dropdown');
				const probe = document.body.appendChild(document.createElement('span'));
				probe.style.color = 'var(--nf-text)';
				probe.style.borderTopLeftRadius = 'var(--nf-dialog-radius)';
				const menus = '.nf-viewlist, .nf-quick-menu, #nf-tip, .nf-dtip, .nfm-tip, .nf-dv-toast, .cbi-tooltip, ul.dropdown';
				const alphaCtx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
				window.checkPresets((id, mode, glass, style) => {
					const activeGlass = style === 'glass' && glass === 'on';
					const androidGlass = id === 'materialglass' && glass === 'on';
					const blur = glass === 'on' && (style === 'mac' || style === 'glass' || androidGlass);
					probe.style.color = androidGlass ? 'var(--md-g-text)' : 'var(--nf-text)';
					const base = style === '' || (style === 'mac' && glass === 'on') ? '--nf-flyout' : '--nf-card';
					const expected = getComputedStyle(probe);
					if (glass === 'off') {
						const nested = document.querySelector('.nf-test-nested-alert');
						if (style === 'glass') {
							probe.style.backgroundColor = 'var(--nf-warn-bg)';
							const ns = getComputedStyle(nested);
							if (ns.backgroundColor !== expected.backgroundColor || ns.backdropFilter !== 'none')
								bad.push([id, mode, 'nested form warning remains translucent', ns.backgroundColor]);
						}
						{
							const banner = document.querySelector('#maincontent > .alert-message.warning');
							const colors = ['--nf-warn-bg','--nf-error-bg','--nf-ok-bg','--nf-info-bg'];
							const banners = [banner, document.querySelector('#maincontent > .alert-message.danger'), document.querySelector('#maincontent > .alert-message.success'), document.querySelector('#maincontent > .alert-message.notice')];
							banners.forEach((el, i) => {
								probe.style.backgroundColor = 'var(' + colors[i] + ')';
								if (getComputedStyle(el).backgroundColor !== expected.backgroundColor)
									bad.push([id, mode, 'severity fill not preserved', el.className, getComputedStyle(el).backgroundColor, expected.backgroundColor]);
							});
						}
					}
					for (const el of panels) {
						const s = getComputedStyle(el);
						const token = activeGlass ? (el.matches(menus) ? '--nf-menu-fill' : '--nf-popup-fill') : base;
						probe.style.backgroundColor = androidGlass ? 'color-mix(in srgb,var(--md-g-surface) var(--md-fill-popup),transparent)' : 'var(' + token + ')';
						if (androidGlass) {
								alphaCtx.clearRect(0,0,1,1); alphaCtx.fillStyle=s.backgroundColor; alphaCtx.fillRect(0,0,1,1);
								const alpha=alphaCtx.getImageData(0,0,1,1).data[3];
								if(alpha===0 || alpha===255)bad.push([id,mode,glass,el.className,'expected genuine alpha material',alpha]);
							}
						if (s.backgroundColor !== expected.backgroundColor || s.color !== expected.color ||
							s.backdropFilter.includes('blur(') !== blur ||
							(el.matches('dialog') && s.borderTopLeftRadius !== expected.borderTopLeftRadius))
							bad.push([id, mode, glass, el.className || el.id, s.backgroundColor, s.color, s.borderTopLeftRadius]);
					}
				});
				probe.remove();
				return bad;
			});
			assert.deepEqual(errors, [], 'Preset panels at ' + width + ': ' + JSON.stringify(errors.slice(0, 5)));
		}
		console.log('Glass rendered, LuCI forms, popup density/blur and preset palettes OK');
	} finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
