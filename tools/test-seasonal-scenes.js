'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { chromium } = require('playwright');
const theme = path.resolve(__dirname, '../luci-theme-nightfall');
const assets = path.join(theme, 'htdocs/luci-static/nightfall');
const background = fs.readFileSync(path.join(theme, 'modules/theme/backgrounds-animation.js.part'), 'utf8');
for (let month = 0; month < 12; month++) {
	const calendar = vm.runInNewContext(background.split('function applyBg()')[0] + 'calendarScene', {
		Date: class { getMonth() { return month; } }
	});
	const expected = 'winter winter spring spring spring summer summer summer autumn autumn autumn winter'.split(' ')[month];
	assert.equal(calendar('seasonal', true), expected);
	assert.equal(calendar('seasonal'), ({winter:'snow', autumn:'leaves'})[expected] || expected);
	assert.equal(calendar('summer'), 'summer');
	assert.equal(calendar('off', true), 'off');
}
async function verifyWorkshop(page, dialog, dark, nativeSheet) {
    const title = await page.evaluate(()=>/^en(?:[-_]|$)/i.test(document.documentElement.lang)?'Snow Workshop':'Снежная мастерская');
    const en = title === 'Snow Workshop';
    const checkEnglish = async () => {
        if (!en) return;
        const labels = await dialog.evaluate(el => [el.textContent, ...Array.from(el.querySelectorAll('[aria-label],[title]'),
            n => [n.title,n.getAttribute('aria-label')].join(' '))].join(' '));
        assert.doesNotMatch(labels, /[а-яё]/i);
    };
    assert.equal(await dialog.getAttribute('aria-label'),title);
    assert.equal(await dialog.locator('.nfw-title').textContent(),title);
    assert(await dialog.evaluate(el => {
        const c = getComputedStyle(el);
        return el.scrollWidth <= el.clientWidth+1 && el.getBoundingClientRect().width <= innerWidth && c.colorScheme === (el.ownerDocument.documentElement.dataset.darkmode === 'true' ? 'dark':'light');
    }));
    const palette = await dialog.evaluate(el=>{
        const c=getComputedStyle(el), item=el.querySelector('.nfw-item'), parent=el.closest('.nf-world');
        return [c.backgroundColor,c.color,item&&getComputedStyle(item).backgroundColor,parent&&getComputedStyle(parent).backgroundColor];
    });
    assert.notEqual(palette[0],palette[1]);
    assert.notEqual(palette[2],'rgba(24, 49, 77, 0.6)'); // old hard-coded neon gallery card
    if(nativeSheet) assert.equal(palette[0],palette[3]);
    else assert.equal(palette[0],dark?'rgb(11, 32, 53)':'rgb(245, 249, 254)');
    assert.equal(await dialog.locator('.nfw-item').count(),85);
    assert.equal(await dialog.locator('.v5heart').count(),85);
    if (en) await dialog.locator('.v5heart').first().click();
    await checkEnglish();
    await dialog.getByRole('button',{name:en?'Builder':'Конструктор',exact:true}).click();
    assert.equal(await dialog.locator('select.v5picker option').count(),85);
    assert(await dialog.locator('.v5swatch').count() > 20);
    assert(await dialog.locator('.v5save').isVisible());
    assert(await dialog.evaluate(el=>el.scrollWidth <= el.clientWidth+1));
    await checkEnglish();
    await dialog.getByRole('button',{name:en?'Gallery':'Галерея',exact:true}).click();
}
async function test(browser, width, login) {
	const page = await browser.newPage({ viewport:{width, height:760}, hasTouch:width < 768 });
	const errors = [], loaded = [];
	if (login && width === 1280) {
		const po = fs.readFileSync(path.join(theme, 'po/en/nightfall.po'), 'utf8');
		const catalog = Object.fromEntries([...po.matchAll(/^msgid (".+")\r?\nmsgstr (".*")/gm)]
			.map(m => [JSON.parse(m[1]), JSON.parse(m[2])]));
		await page.addInitScript(dict => { window._ = s => dict[s.trim()] || s; }, catalog);
	}
	page.on('pageerror', e => errors.push(e.message));
	await page.route('http://scene.test/**', route => {
		const file = new URL(route.request().url()).pathname.slice(1);
		if (!file) return route.fulfill({ contentType:'text/html', body:
			'<!doctype html><html lang="'+(login && width===1280?'en':'ru')+'" data-nf-bg="spring" data-nf-login-season="summer"><meta charset="utf-8">' +
			'<link rel="stylesheet" href="/cascade.css"><script defer src="/seasons/loader.js?v=test"></script>' +
			'<body class="'+(login ? 'nf-blank' : 'nf-app')+'"><div id="maincontent"><button id="hit">OK</button></div></body></html>' });
		if (!/^(cascade\.css|season-core\.js|seasons\/[a-z]+\.js)$/.test(file)) return route.abort();
		loaded.push(file); return route.fulfill({ path:path.join(assets, file) });
	});
	await page.addInitScript(() => {
		window.paints = 0;
		const clear = CanvasRenderingContext2D.prototype.clearRect;
		CanvasRenderingContext2D.prototype.clearRect = function (...args) {
			if (this.canvas.id === 'nf-snow-canvas') window.paints++;
			return clear.apply(this, args);
		};
	});
	await page.goto('http://scene.test');
	const ready = () => page.waitForFunction(() => window.paints > 2, null, {timeout:4000});
	await ready();
	assert(loaded.includes(login ? 'seasons/summer.js' : 'seasons/spring.js'));
	assert(!loaded.includes('seasons/winter.js'));
	await page.locator('#hit').click({timeout:2000});
	async function change(value) {
		await page.evaluate(({login, value}) => {
			window.paints = 0;
			document.documentElement.setAttribute(login ? 'data-nf-login-season' : 'data-nf-bg', value);
			document.dispatchEvent(new Event('nf-prefs'));
		}, {login, value});
		await ready();
	}
	for (const value of (login ? ['spring','winter','autumn','summer'] : ['summer','snow','leaves','spring'])) {
		await change(value);
		const result = await page.evaluate(() => {
			const canvases = document.querySelectorAll('#nf-snow-canvas'), cv = canvases[0];
			const css = getComputedStyle(cv);
			return [canvases.length, css.display, css.pointerEvents, cv.offsetHeight];
		});
		if (!login) assert.equal(await page.locator('#nf-winter-lake').count(), value === 'snow' ? 1 : 0);
		assert.deepEqual(result, [1, 'block', 'none', width < 768 && ['snow','winter'].includes(value) ? 880 : 760]);
        if(login && value === 'winter') {
            const gear=page.locator('.nfw-login .nfw-open'), dialog=page.locator('.nfw-login .nfw-dlg');
            await gear.waitFor();
            for(const dark of [false,true]) {
                await page.evaluate(d=>document.documentElement.dataset.darkmode=String(d),dark);
                await gear.click();
                await verifyWorkshop(page,dialog,dark,false);
                assert.equal(await dialog.locator('.nfw-atmosphere').getByRole('checkbox').count(),5);
                assert.equal(await dialog.getByText('Подарки',{exact:true}).count(),0);
                await page.keyboard.press('Escape');
                assert.equal(await dialog.isVisible(),false);
                assert(await gear.evaluate(el=>el===document.activeElement));
            }
        }
	}
	assert.equal(loaded.filter(f => f === 'seasons/landscape.js').length, 1);
	await page.emulateMedia({reducedMotion:'reduce'});
	await page.waitForTimeout(140);
	const paused = await page.evaluate(() => window.paints);
	await page.waitForTimeout(160);
	assert.equal(await page.evaluate(() => window.paints), paused);
	await page.emulateMedia({reducedMotion:'no-preference'});
	await page.waitForFunction(n => window.paints > n, paused, {timeout:2000});
	await page.setViewportSize({width:840,height:440});
	await page.waitForFunction(() => document.getElementById('nf-snow-canvas').offsetHeight === 440);
	assert.deepEqual(errors, []);
	await page.close();
}
async function settings(browser) {
	const page = await browser.newPage({ viewport:{width:390,height:844},hasTouch:true });
	page.setDefaultTimeout(5000);
	const errors = [];
	page.on('pageerror', e => errors.push(e.message));
	await page.route('http://panel.test/**', route => {
		const file = new URL(route.request().url()).pathname.slice(1);
		if (!file) return route.fulfill({ contentType:'text/html', body:
			'<!doctype html><html lang="ru"><meta charset="utf-8"><script src="/nightfall.js"></script>'+
			'<script defer src="/seasons/loader.js"></script><link rel="stylesheet" href="/cascade.css">'+
			'<body class="nf-app"><header><button class="nf-pers">Тема</button></header>'+
			'<main id="maincontent"><div id="view"></div></main></body></html>' });
		if (file.endsWith('.json')) return route.fulfill({json:{}});
		if (!/^(nightfall\.js|cascade\.css|season-core\.js|seasons\/[a-z]+\.js)$/.test(file)) return route.abort();
		if (file === 'seasons/winter.js') {
            const source=fs.readFileSync(path.join(assets,file),'utf8').replace('startGallery();',
                'startGallery();window.__winterCursor=()=>({mode:prefs.magic,effect:cursorMagic,brush:brush.length});');
            return route.fulfill({contentType:'application/javascript',body:source});
        }
        return route.fulfill({path:path.join(assets,file)});
	});
	await page.addInitScript(() => {
		String.prototype.format = function(){return this.toString();};
		localStorage.setItem('nightfall-prefs-v1', JSON.stringify({bg:'spring',snowWind:35,mode:'light',snowInteraction:false}));
		localStorage.setItem('nightfall-prefs-t', String(Date.now()));
        // Existing local profiles must survive removal of the decorative gift feature.
        localStorage.setItem('nightfall.winter.blue.v11', JSON.stringify({gifts:true,mode:0,legacySentinel:'preserve'}));
	});
	await page.goto('http://panel.test');
	await page.evaluate(()=>document.querySelector('.nf-pers-main').click());
	await page.locator('.nf-pop [data-t="look"]').click();
	await page.locator('.nf-world-launch').click();
	const d=page.locator('dialog.nf-world');
	assert.equal(await page.locator('select[aria-label="Сезон"]').count(),0);
	assert.equal(await d.locator('.nf-season-card').count(),5);
	assert.equal(await d.locator('.nf-world-switches input').last().isChecked(),false);
	await d.locator('.nf-world-switches label').last().tap();
	await d.locator('[data-season=snow]').click();
	await d.locator('.nfw-open').waitFor();
	assert.equal(await page.evaluate(()=>document.documentElement.dataset.nfSnowInteraction),'on');
	for (const width of [320,390,700,1280]) {
		await page.setViewportSize({width,height:720});
		assert(await d.locator('.nf-world-body').evaluate(n=>n.scrollWidth<=n.clientWidth));
	}
    const winter = d.locator('.nf-world-snow');
    await winter.locator('summary.nf-world-snow-heading').click();
    assert.equal(await winter.locator('.nfw-open').isVisible(), false);
    await winter.locator('summary.nf-world-snow-heading').click();
    assert.equal(await winter.locator('.nfw-open').isVisible(), true);
    const effect = winter.locator('.nfw-fall-effect');
    const garland = winter.locator('.nfw-garland');
    // The gifts experiment is removed, with the other five Atmosphere switches retained.
    const atmosphere = winter.locator('.nfw-atmosphere');
    assert.equal(await atmosphere.getByRole('checkbox').count(), 5);
    for (const name of ['Северное сияние','Падающие звёзды','Автоматическая метель','Гирлянда','Случайные события'])
        assert.equal(await atmosphere.getByRole('checkbox',{name,exact:true}).count(),1);
    assert.equal(await winter.getByText('Подарки',{exact:true}).count(), 0);
    assert.equal(await effect.locator('option').count(), 8);
    await effect.selectOption('4');
    const wasGarland = await garland.isChecked();
    await garland.click();
    assert.equal(await garland.isChecked(), !wasGarland);
    const events = winter.getByRole('checkbox',{name:'Случайные события',exact:true});
    assert.equal(await events.isChecked(),false);
    await events.click();
    assert.equal(await events.isChecked(),true);
    const hue = winter.locator('.nfw-aurora-hue');
    assert.equal(await hue.locator('option').count(),4);
    await hue.selectOption('2');
    const cursor = winter.locator('.nfw-cursor-effect');
    assert.equal(await cursor.locator('option').count(),11);
    await cursor.selectOption('2');
    assert.deepEqual(await page.evaluate(()=>{
        const p=JSON.parse(localStorage.getItem('nightfall.winter.blue.v11'));
        return [p.gifts,p.mode,p.legacySentinel,p.magic];
    }),[true,0,'preserve',2]);
    assert.equal(await d.getByLabel('Производительность',{exact:true}).inputValue(),'auto');
    // Explicit light/dark selectors must remain readable after host theme changes.
    await page.evaluate(()=>document.documentElement.dataset.darkmode='true');
    await page.waitForTimeout(180);
    assert(await d.getByLabel('Производительность',{exact:true}).evaluate(el=>{
        const c=getComputedStyle(el);return c.backgroundColor !== 'rgb(255, 255, 255)' && c.colorScheme === 'dark';
    }));
    await page.evaluate(()=>document.documentElement.dataset.darkmode='false');
    await winter.locator('.nfw-constructor-open').click();
    assert.equal(await d.locator('.nfw-dlg').getByRole('button',{name:'Конструктор',exact:true}).getAttribute('aria-pressed'),'true');
    await page.keyboard.press('Escape');
    assert(await winter.locator('.nfw-constructor-open').evaluate(el=>el===document.activeElement));


    const gallery=d.locator('.nfw-dlg');
    for (const width of [320,390,1280]) for (const dark of [false,true]) {
        await page.setViewportSize({width,height:720});
        await page.evaluate(d=>document.documentElement.dataset.darkmode=String(d),dark);
        await winter.locator('.nfw-open').click();
        await verifyWorkshop(page,gallery,dark,true);
        await page.keyboard.press('Escape');
        assert(await d.isVisible());
        assert.equal(await gallery.isVisible(),false);
        assert(await winter.locator('.nfw-open').evaluate(el=>el===document.activeElement));
    }
    await page.evaluate(()=>document.documentElement.dataset.darkmode='false');

	await d.locator('[aria-label="Сила ветра"]').focus();
	await page.keyboard.press('ArrowRight');
	assert.equal(await page.evaluate(()=>document.documentElement.dataset.nfSnowWind),'40');
	await d.locator('[data-season=summer]').click();
	assert(!await d.locator('.nf-world-snow').isVisible());
    await d.locator('[data-season=snow]').click();
    await d.locator('.nfw-open').waitFor();
    assert.equal(await d.locator('.nfw-fall-effect').inputValue(),'4');
    assert.equal(await d.locator('.nfw-garland').isChecked(),!wasGarland);
    assert.equal(await d.getByRole('checkbox',{name:'Случайные события',exact:true}).isChecked(),true);
    assert.equal(await d.locator('.nfw-aurora-hue').inputValue(),'2');
    assert.equal(await d.locator('.nfw-cursor-effect').inputValue(),'2');

    await d.locator('[data-season=summer]').click();

	for (const option of ['real','clear']) {
		await d.locator('select[aria-label="Погода"]').selectOption(option);
		assert.equal(await d.locator('[aria-label="Город"]').isVisible(),option==='real');
	}
	await page.keyboard.press('Escape');
	await d.waitFor({state:'hidden'});
	assert(await page.locator('.nf-pop').isVisible());
    // Close the settings pane, but leave its existing DOM mounted; the chosen
    // effect must resume on actual pointer movement outside controls.
    await page.locator('.nf-world-launch').click();
    await d.locator('[data-season=snow]').click();
    await page.keyboard.press('Escape');
    await d.waitFor({state:'hidden'});
    // The modeless sidebar remains mounted and open after closing Seasons.
    // Reproduce the original Studio behavior: effects on unobstructed page
    // background, but not over the sidebar or genuine interactive controls.
    const pop = page.locator('.nf-pop.open');
    assert(await pop.isVisible());
    await page.mouse.move(900,340);
    await page.waitForFunction(()=>window.__winterCursor && window.__winterCursor().effect===2);
    const pb = await pop.boundingBox();
    await page.mouse.move(pb.x+pb.width/2,pb.y+Math.min(50,pb.height/2));
    await page.waitForFunction(()=>window.__winterCursor().effect===0 && window.__winterCursor().brush===0);
    await page.mouse.move(900,340);
    await page.waitForFunction(()=>window.__winterCursor().effect===2);
    await page.keyboard.press('Escape');
    await page.locator('.nf-pop.open').waitFor({state:'detached'});
    await page.mouse.move(900,340);
    await page.waitForFunction(()=>window.__winterCursor && window.__winterCursor().effect===2);
    await page.mouse.move(940,380);
    await page.waitForFunction(()=>window.__winterCursor().brush>0);
    // Touch interaction must not trigger the additional mouse-only cursor effect.
    await page.touchscreen.tap(920,340);
    await page.waitForFunction(()=>window.__winterCursor().effect===0 && window.__winterCursor().brush===0);
    await page.mouse.move(950,410);
    await page.waitForFunction(()=>window.__winterCursor().effect===2);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(()=>window.__winterCursor().effect===0 && window.__winterCursor().brush===0);

	assert.deepEqual(errors,[]);
	await page.close();
}


(async () => {
	const browser = await chromium.launch(process.env.NF_TEST_BROWSER_EXEC ? {executablePath:process.env.NF_TEST_BROWSER_EXEC} : {channel:process.env.NF_CHROME_CHANNEL || undefined});
	try {
		await settings(browser);
		for (const width of [390,1280]) for (const login of [false,true]) await test(browser, width, login);
		console.log('Season calendar, loader, login, resize and reduced motion OK');
	} finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
