'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.resolve(root, f), 'utf8');
const assets = 'luci-theme-nightfall/htdocs/luci-static/';
const source = read(assets + 'resources/nightfall-overview.js');
const theme = ['preferences-sync', 'colors', 'login', 'backgrounds-animation', 'appearance-weather', 'backup']
	.map(n => read('luci-theme-nightfall/modules/theme/' + n + '.js.part')).join('\n');
const bootText = read('tools/smoke-overview.js').match(/const BOOT = `[\s\S]*?\n`;/)[0];
const boot = new Function(bootText + ';return BOOT')();
const titles = ['Не распознано', 'Все приложения', 'Диагностика распознавания', 'Мои правила'];
const now = Math.floor(Date.now() / 1000);
// Demo-only fixture. All modals, controls and preference handlers are production code.
const apps = {
	enabled:true, lite:false, observer_supported:true, dnsmap:1, today:'20261230',
	day:[...Array.from({length:15}, (_, i) => [
		'192.0.2.1', 'App ' + i, i % 2 ? 'VPN' : 'Direct', 1e7 + i * 1e5, 2e5
	]), ['192.0.2.1', 'Прочее · media.test', 'Direct', 3e7, 4e6]],
	hist:[], icons:[], localDns:[[5054,false]]
};
function execFixture(cmd, args) {
	if (cmd.endsWith('nightfall-stats')) return JSON.stringify({
		now, ts:now, up:3000, temps:[], fans:[], cpu:[[1200,0,410,8500,10,5,0]],
		load:[0.5,0.2,0.3], mem:{total:256*1024,avail:172*1024,buffers:8192,cached:20000},
		ct:[42,200], ifs:[], net:[], fs:[], disks:[], procs:[], flash:[131072,38200], tmp:[122880,512]
	});
	if (cmd.endsWith('nightfall-history') && args[0] === 'apps') return JSON.stringify(apps);
	if (cmd.endsWith('nightfall-apps') && args[0] === 'rules') return JSON.stringify({
		ok:true, revision:'demo', rules:[[3,'Video','stream.test','192.0.2.1/tcp/80','play',1,1]], catalog:['Sample']
	});
	return JSON.stringify({now, rows:[], devices:[], ok:true});
}
async function createOverview(browser, zoom = 1) {
	const page = await browser.newPage({viewport:{width:Math.floor(1280/zoom), height:Math.floor(840/zoom)}, deviceScaleFactor:zoom, reducedMotion:'reduce'});
	page.setDefaultTimeout(5000);
	const sections = ['Система','Память','Сеть','Wi-Fi'].map(t => '<div class="cbi-section">' +
		'<div class="cbi-title"><h3>' + t + '</h3></div><div style="height:140px"></div></div>').join('');
	const html = '<!doctype html><html lang="ru" data-nf-motion="off"><head><meta charset="utf-8">' +
		'<meta name="viewport" content="width=device-width,initial-scale=1"></head><body class="nf-app">' +
		'<main id="maincontent" class="container"><div id="view"><h2>Статус</h2>' + sections + '</div></main></body></html>';
	await page.route('**/*', r => r.request().isNavigationRequest()
		? r.fulfill({contentType:'text/html;charset=utf-8', body:html}) : r.abort());
	await page.goto('http://apps.test/');
	await page.addStyleTag({content:read(assets + 'nightfall/cascade.css')});
	await page.addStyleTag({content:'@media only screen and (max-device-width:854px) {' +
		read(assets + 'nightfall/mobile.css') + '} * {animation:none!important;transition:none!important}'});
	await page.exposeFunction('__exec', execFixture);
	await page.addScriptTag({content:'const SRC=' + JSON.stringify(source) + ';\n' + boot});
	await page.addScriptTag({content:theme + `
		window._applyAppPreset = (name, mode, glass, glassTone, glassAlpha, icStyle) => {
			const preset = PRESETS.find(p => p[0] === name);
			prefs = Object.assign({}, DEFAULTS, preset[2], {mode, glass, glassTone, glassAlpha, icStyle, motion:false, bg:'flat'});
			applyMode(); applyLook(); applyBg(); applyCustom(); applyFont();
		};
	})();`});
	await page.locator('.nf-apps .cbi-title').click();
	await page.locator('.nf-apps-open').first().waitFor();
	return page;
}
const apply = (page, name, mode, glass, tone = 'auto', density = 100, icStyle = 'line') =>
	page.evaluate(args => window._applyAppPreset(...args), [name,mode,glass,tone,density,icStyle]);
function alpha(color) {
	const rgba = color.match(/^rgba\([^)]*,\s*([\d.]+)\)$/);
	return rgba ? Number(rgba[1]) : 1;
}

// Do not insert stripes inside the dialog: they must be behind the real scrim.
// Capture the viewport and sample a blank strip inside the dialog's top padding.
// 16px stripes survive the scrim's separate blur(4px). Only the panel filter
// changes between shots; an opaque fill or a fake CSS property cannot pass.
async function redRange(page, dialog) {
	const box = await dialog.boundingBox();
	const point = {x:Math.floor(box.x + box.width / 2 - 80), y:Math.floor(box.y + 8)};
	const png = (await page.screenshot()).toString('base64');
	return page.evaluate(async ({png, point}) => {
		const im = new Image();
		im.src = 'data:image/png;base64,' + png;
		await im.decode();
		const cv = document.createElement('canvas');
		cv.width = im.width; cv.height = im.height;
		const ctx = cv.getContext('2d');
		ctx.drawImage(im, 0, 0);
		const red = ctx.getImageData(point.x, point.y, 160, 1).data.filter((_, i) => i % 4 === 0);
		return Math.max(...red) - Math.min(...red);
	}, {png, point});
}
async function provePanelBlur(page, dialog, title) {
	await dialog.evaluate(e => {
		const overlay = e.parentElement, stripes = document.createElement('div');
		stripes.id = 'nf-optical-reference';
		stripes.style.cssText = 'pointer-events:none;position:fixed;inset:0;' +
			'background:repeating-linear-gradient(90deg,black 0 16px,white 16px 32px);z-index:' +
			Math.max(3,Number(getComputedStyle(overlay).zIndex)-1);
		overlay.before(stripes);
	});
	const filtered = await redRange(page, dialog);
	await dialog.evaluate(e => e.style.setProperty('backdrop-filter','none','important'));
	const unfiltered = await redRange(page, dialog);
	await dialog.evaluate(e => e.style.removeProperty('backdrop-filter'));
	await page.locator('#nf-optical-reference').evaluate(e => e.remove());
	assert(unfiltered > 60 && filtered < unfiltered / 3, title + ': ' + JSON.stringify({filtered,unfiltered}));
	return {filtered, unfiltered};
}
async function checkSurface(page, dialog, title) {
	let count = 0;
	for (const mode of ['light','dark']) for (const tone of ['auto','light','dark']) {
		const expected = (tone === 'dark' || (tone === 'auto' && mode === 'dark'))
			? [.56,.62,.88] : [.44,.50,.80];
		for (const [i, density] of [40,100,160].entries()) {
			await apply(page,'glass',mode,'on',tone,density);
			const v = await dialog.evaluate(e => {
				const panel = getComputedStyle(e), head = getComputedStyle(e.querySelector('.nf-dlg-h'));
				const list = getComputedStyle(e.querySelector('.nf-apps-scroll'));
				return [panel.backgroundColor,panel.backdropFilter,getComputedStyle(e.parentElement).backdropFilter,
					head.backgroundColor,head.backdropFilter,list.backgroundColor];
			});
			assert(Math.abs(alpha(v[0]) - expected[i]) < .02 && v[1].includes('blur(') && v[2] === 'none' &&
				v[3] === 'rgba(0, 0, 0, 0)' && v[4] === 'none' && v[5] === 'rgba(0, 0, 0, 0)',
				title + ': ' + JSON.stringify({mode,tone,density,v}));
			count++;
		}
	}
	for (const width of [320,390,1280]) {
		await page.setViewportSize({width,height:840});
		for (const name of ['win11','glass','macos']) for (const mode of ['light','dark']) for (const glass of ['on','off']) {
			await apply(page,name,mode,glass);
			const v = await dialog.evaluate(e => {
				const s = getComputedStyle(e), r = e.getBoundingClientRect(), scroll = e.querySelector('.nf-apps-scroll');
				return [s.backgroundColor,s.backdropFilter,getComputedStyle(e.querySelector('.nf-dlg-h')).backdropFilter,
					r.left >= 0 && r.right <= innerWidth+1 && r.top >= 0 && r.bottom <= innerHeight+1 &&
						scroll.scrollWidth <= scroll.clientWidth+3];
			});
			const glassy = glass === 'on' && name !== 'win11';
			assert.equal(v[1].includes('blur('), glassy, title);
			assert.equal(alpha(v[0]) < 1, glassy, title);
			assert.equal(v[2], 'none', title);
			assert(v[3], title + ' width ' + width);
			count++;
		}
	}
	return count;
}
// Compare the drawn X, not its mask box. An anonymous grid row once moved the
// ink upwards even though the accessible target and its own box stayed square.
async function checkCloseInk(page, close, style) {
	const shot = async () => (await close.screenshot({scale:'device',animations:'disabled'})).toString('base64');
	const a = await shot();
	const mask = await page.addStyleTag({content:'.nf-apps-dialog .nf-dlg-x::before{visibility:hidden!important}'});
	let b;
	try { b = await shot(); } finally { await mask.evaluate(s => s.remove()); }
	const outcome = await page.evaluate(async ([a,b]) => {
		async function rgba(source) {
			const image=new Image(); image.src='data:image/png;base64,'+source; await image.decode();
			const canvas=document.createElement('canvas'); canvas.width=image.width; canvas.height=image.height;
			const ctx=canvas.getContext('2d'); ctx.drawImage(image,0,0);
			return ctx.getImageData(0,0,image.width,image.height);
		}
		const [one,two] = await Promise.all([rgba(a),rgba(b)]);
		let left=one.width, top=one.height, right=-1, bottom=-1;
		for(let y=0;y<one.height;y++) for(let x=0;x<one.width;x++) {
			const i=4*(y*one.width+x);
			if(![0,1,2].some(c=>Math.abs(one.data[i+c]-two.data[i+c]) >= 22)) continue;
			left=Math.min(left,x); top=Math.min(top,y); right=Math.max(right,x); bottom=Math.max(bottom,y);
		}
		return {found:right>=left && bottom>=top, x:(left+right+1-one.width)/(2*devicePixelRatio),
			y:(top+bottom+1-one.height)/(2*devicePixelRatio)};
	},[a,b]);
	assert(outcome.found && Math.abs(outcome.x)<=1 && Math.abs(outcome.y)<=1,
		style+' close must be visibly centred within 1 CSS pixel: '+JSON.stringify(outcome));
}
async function checkCloseAtScales(browser) {
	for(const z of [1,1.25,1.5]) {
		const page=await createOverview(browser,z);
		try {
			for(const style of ['win11','glass','macos']) for(const mode of ['light','dark']) {
				await apply(page,style,mode,'on');
				const open=page.locator('.nf-apps-open').filter({hasText:'Все приложения'});
				await open.click(); const close=page.getByRole('button',{name:'Закрыть',exact:true});
				await checkCloseInk(page,close,style); await close.focus(); await page.keyboard.press('Enter');
				await page.locator('.nf-apps-overlay').waitFor({state:'detached'});
				assert(await open.evaluate(e=>document.activeElement===e),'Focus returns to the opener');
				const acknowledge=await page.locator('.nf-vd-dismiss').evaluate(e=>({label:e.textContent,
					size:parseFloat(getComputedStyle(e).fontSize),mask:getComputedStyle(e,'::before').maskImage}));
				assert.equal(acknowledge.label,'Понятно'); assert(acknowledge.size>=10 && acknowledge.mask==='none',
					'The warning acknowledgement must stay a text action, not an X');
			}
		} finally { await page.close(); }
	}
}
// A real dialog header carries the same card icon used in Overview. Forced
// colors must beat the dark palette and the user's two-colour/large options.
async function checkAccessibleIcons(page) {
 const opener=page.locator('.nf-apps-open').filter({hasText:'Все приложения'});
 await opener.click();
 try {
  for(const style of ['win11','glass','macos']) for(const mode of ['light','dark']){
   for(const icons of ['line','duo','big']){
    await apply(page,style,mode,'on','auto',100,icons);
    await page.emulateMedia({forcedColors:'active',colorScheme:mode});
    const result=await page.locator('.nf-apps-dialog h4 .nf-ci').evaluate(e=>{
     const reference=document.createElement('span'); reference.style.cssText='color:ButtonText;forced-color-adjust:none';
     document.body.append(reference);
     try {const s=getComputedStyle(e); return {system:getComputedStyle(reference).color,fill:s.backgroundColor,
      mask:s.maskImage!=='none',image:s.backgroundImage};} finally {reference.remove();}
    });
    const label=[style,mode,icons].join('/');
    assert(result.mask&&result.image==='none'&&result.fill===result.system,'High-contrast glyph: '+label+' '+JSON.stringify(result));
    await page.emulateMedia({forcedColors:'none',colorScheme:mode});
    if(icons==='duo')assert(await page.locator('.nf-apps-dialog h4 .nf-ci').evaluate(e=>getComputedStyle(e).backgroundImage.startsWith('linear-gradient')),'Two-colour setting retained: '+label);
   }
  }
 } finally {await page.emulateMedia({forcedColors:null,colorScheme:null}); await page.keyboard.press('Escape');}
}
(async () => {
	const browser = await chromium.launch(process.env.NF_TEST_BROWSER_EXEC ? {executablePath:process.env.NF_TEST_BROWSER_EXEC} : {});
	try {
		const page = await createOverview(browser), errors = [];
		page.on('pageerror', e => errors.push(e.message));
		let count = 0;
		for (const title of titles) {
			await apply(page,'glass','light','on');
			await page.locator('.nf-apps-open').filter({hasText:title}).click();
			const dialog = page.locator('.nf-apps-overlay.on .nf-apps-dialog');
			await dialog.waitFor();
			const pixels = await provePanelBlur(page, dialog, title);
			count += await checkSurface(page, dialog, title);
			await page.keyboard.press('Escape');
			await page.locator('.nf-apps-overlay').waitFor({state:'detached'});
			console.log(title + ': ' + JSON.stringify(pixels));
		}
		await checkAccessibleIcons(page);
		await checkCloseAtScales(browser);
		assert.deepEqual(errors,[]);
		console.log('All 4 actual Overview application dialogs: strict pixel blur and ' + count + ' material/geometry checks passed');
	} finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
