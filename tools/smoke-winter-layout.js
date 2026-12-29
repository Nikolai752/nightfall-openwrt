'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const theme = 'luci-theme-nightfall/';
const assets = theme + 'htdocs/luci-static/nightfall/';
const part = name => fs.readFileSync(theme + 'modules/' + name + '.part', 'utf8');

async function overview(browser, observer) {
	const page = await browser.newPage();
	await page.setContent('<body data-page="admin-status-overview"><div id="view"></div></body>');
	await page.addStyleTag({ content: part('cascade/overview-glass.css') });
	const order = part('overview/order-drag.js');
	await page.addScriptTag({ content: order.slice(order.indexOf('function cardsOf('), order.indexOf('function rank('))
		+ part('overview/card-layout.js').slice(part('overview/card-layout.js').indexOf('function applyColumns(')) });
	await page.evaluate(enabled => {
		if (!enabled) window.ResizeObserver = undefined;
		const view = document.querySelector('#view');
		for (let i = 0; i < 6; i++) {
			const el = document.createElement('section');
			el.className = 'cbi-section fade-in';
			el.innerHTML = (i % 2 ? '<div class="cbi-title"><h3>B</h3></div>' : '<h3>A</h3>') + '<table><tr><td>data</td></tr></table>';
			if (!i) el.hidden = true;
			view.append(el);
		}
		const radio = document.createElement('section');
		radio.className = 'cbi-section';
		radio.innerHTML = '<div>radio0</div><h3>Clients</h3>';
		view.append(radio);
		if (cardsOf(view).length !== 6 || radio.firstElementChild.nextElementSibling.tagName !== 'H3' ||
			view.querySelectorAll(':scope > section > .cbi-title > h3').length !== 6) throw Error('LuCI headings');
		applyColumns(view, gridLayout(view));
	}, observer);
	const check = async () => {
		await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
		assert(await page.evaluate(() => {
			const rects = Array.from(document.querySelector('#view').children, e => e.getBoundingClientRect()).filter(r => r.height);
			return rects.every((a, i) => rects.slice(i + 1).every(b =>
				a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top));
		}), 'Cards overlap');
	};
	await check();
	assert.equal(await page.locator('#view').evaluate(e => e.style.gridAutoRows), observer ? '8px' : 'auto');
	await page.evaluate(() => {
		const view = document.querySelector('#view');
		view.firstChild.hidden = false;
		view.append(view.lastChild.cloneNode(true));
		view.querySelector('table').style.height = '320px';
	});
	await check();
	await page.close();
}

async function winter(browser, width) {
	const page = await browser.newPage({ viewport: { width, height: 840 } });
	const errors = [];
	page.on('pageerror', e => errors.push(e.message));
	await page.route('http://winter.test/', r => r.fulfill({ contentType: 'text/html', body: '<body></body>' }));
	await page.goto('http://winter.test/');
	await page.evaluate(() => localStorage.setItem('nightfall.winter.blue.v10', JSON.stringify({
		wallet: 50, scores: [30], wood: [0,0,0,0,0,0], quests: [1], favTabs: [8,9,14,22,25], props: [[2,0.5,-13]]
	})));
	await page.setContent('<html data-nf-bg="snow"><body><div class="nf-snow-settings"></div></body></html>');
	await page.addStyleTag({ content: 'input[type=search]{box-sizing:content-box!important;min-width:215px!important;padding:10px!important}canvas{pointer-events:none}' });
	await page.addStyleTag({ path: assets + 'cascade.css' });
	await page.addScriptTag({ path: assets + 'seasons/winter.js' });
	await page.addScriptTag({ path: assets + 'season-core.js' });
	await page.click('.nfw-open');
    const tabs=page.locator('.nfw-dlg .v5nav button:visible');
    assert.deepEqual(await tabs.allTextContents(),['Галерея','Конструктор']);
    assert.equal(await page.locator('.nfw-item').count(),85);
    for(const name of ['Деревушка','Игры','Находки','Приключения','Роутер','Карта'])assert(!(await tabs.allTextContents()).includes(name));
    async function fit(){
        assert(await page.locator('.nfw-dlg').evaluate(el=>{let r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&el.scrollWidth<=el.clientWidth+1;}),'Winter dialog horizontal overflow');
    }
    await fit();
    await tabs.nth(1).click();await fit();
    await page.locator('.nfw-close').click();
    await page.locator('.nfw-constructor-open').click();
    assert.equal(await tabs.nth(1).getAttribute('aria-pressed'),'true');
    await page.locator('.v5save').click();
    const profile=await page.evaluate(()=>JSON.parse(localStorage.getItem('nightfall.winter.blue.v11')));
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('nightfall.winter.blue.v10')).wallet),50);
    assert.deepEqual(profile.favTabs,[8,9,14,22,25]);
    assert.deepEqual(profile.props,[[2,0.5,-13]]);
    assert.equal(profile.wallet,50);
    assert.equal(profile.mode,0);
    assert.equal(await page.locator('.nfw-fall-effect option').count(),8);
    assert.equal(await page.locator('.nfw-cursor-effect option').count(),11);
    assert.equal(await page.locator('.nfw-row').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
	assert.deepEqual(errors, []);
	await page.close();
}

async function login(browser, width) {
	const page = await browser.newPage({ viewport: { width, height: 740 } });
	const errors = [];
	page.on('pageerror', e => errors.push(e.message));
	await page.setContent('<html data-nf-login-season="winter"><body class="nf-blank modal-overlay-active"><div id="modal_overlay"><form class="modal login"><input type="password"></form></div></body></html>');
	await page.addStyleTag({ content: '#modal_overlay{position:fixed;inset:0;z-index:10000;display:grid;place-items:center}canvas{pointer-events:none}' });
	await page.addStyleTag({ path: assets + 'cascade.css' });
	await page.addScriptTag({ path: assets + 'seasons/winter.js' });
	await page.addScriptTag({ path: assets + 'season-core.js' });
	const gear = page.getByRole('button', {name:'Настройки зимы'});
	await page.fill('input[type=password]', 'test');
	await gear.click({ timeout: 3500 });
	assert(await page.locator('dialog').isVisible());
	assert.equal(await page.locator('.v5nav button:visible').count(), 2);
	await page.click('.nfw-close');
	assert.equal(await page.inputValue('input[type=password]'), 'test');
	for (const value of ['off', 'winter', 'off']) {
		await page.evaluate(v => {
			document.documentElement.dataset.nfLoginSeason = v;
			document.dispatchEvent(new Event('nf-prefs'));
		}, value);
		assert.equal(await gear.count(), value === 'off' ? 0 : 1);
	}
	assert.deepEqual(errors, []);
	await page.close();
}


(async () => {
	const browser = await chromium.launch({ channel: process.env.NF_CHROME_CHANNEL || undefined });
	try {
		for (const width of [390, 1440]) await login(browser, width);
		for (const enabled of [true, false]) await overview(browser, enabled);
		for (const width of [320,390,1280,1440]) await winter(browser, width);
		console.log('Overview layout and Winter Blue snow-only layout OK');
	} finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
