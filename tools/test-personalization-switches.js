'use strict';
// Regression: the real panel must reflect stored chart switches, not just
// their DOM defaults. Use a disposable browser and a synthetic router origin.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const assets = path.join(__dirname, '../luci-theme-nightfall/htdocs/luci-static/nightfall');
const defaults = {chartGrid:true, ovRing:true, chartShine:true, chartThr:false};
const controls = {
	chartGrid: ['Сетка на графиках', 'nfGrid'],
	ovRing: ['Кольца на плитках Обзора', 'nfRing'],
	chartShine: ['Бегущий блик по линии', 'nfShine'],
	chartThr: ['Цвет линии по нагрузке (зелёный, жёлтый, красный)', 'nfThr']
};

(async () => {
	const browser = await chromium.launch(process.env.NF_TEST_BROWSER_EXEC ? {executablePath:process.env.NF_TEST_BROWSER_EXEC} : {});
	try {
		const page = await browser.newPage({viewport:{width:1280,height:850}});
		const errors=[];
		page.on('pageerror', e => errors.push(e.message));
		await page.addInitScript(() => {
			String.prototype.format = function (...args) { let i=0; return this.replaceAll('%s', () => args[i++] ?? ''); };
		});
		await page.route('**/*', async r => {
			const u=new URL(r.request().url());
			if (u.origin!=='http://preferences.test') return r.abort();
			if (u.pathname==='/') return r.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><html lang="ru"><head>
				<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
				<script src="/nightfall.js"></script><link rel="stylesheet" href="/cascade.css"></head>
				<body class="nf-app" data-page="admin-status-overview"><header><a class="brand">Demo</a>
				<ul id="topmenu" class="nav"></ul><div id="indicators"></div><button class="nf-pers">Персонализация</button></header>
				<main id="maincontent"><div id="view"></div></main></body></html>`});
			const file=u.pathname.slice(1);
			if (['nightfall.js','cascade.css','season-core.js'].includes(file) && fs.existsSync(path.join(assets,file)))
				return r.fulfill({path:path.join(assets,file)});
			return r.fulfill({status:404,body:''});
		});
		const checked = key => page.locator('.nf-pane[data-pane="look"] label.nf-pop-row')
			.filter({has:page.getByText(controls[key][0], {exact:true})}).locator('input');
		async function panel(){
			if (!await page.locator('.nf-pop.open').count()) await page.locator('.nf-pers-main').click();
			await page.getByRole('tab',{name:'Вид',exact:true}).click();
		}
		async function expectState(values, label){
			for (const [k,v] of Object.entries(values)){
				assert.equal(await checked(k).isChecked(),v,label+': '+k+' checkbox');
				assert.equal(await page.evaluate(a=>document.documentElement.dataset[a],controls[k][1]),v?'on':'off',label+': '+k+' effect');
			}
		}

		await page.goto('http://preferences.test/');
		await panel();
		await expectState(defaults,'initial defaults');
		const different=Object.fromEntries(Object.entries(defaults).map(([k,v])=>[k,!v]));
		for (const [k,v] of Object.entries(different)){
			await checked(k).locator('../..').click();
			assert.equal(await checked(k).isChecked(),v,k+' click');
		}
		await expectState(different,'after clicks');
		const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('nightfall-prefs-v1')));
		for (const [k,v] of Object.entries(different)) assert.equal(saved[k],v,k+' stored');
		await page.locator('.nf-pop-x').click();
		await panel();
		await expectState(different,'reopened');
		await page.reload();
		await panel();
		await expectState(different,'reloaded');
		for (const k of Object.keys(defaults)) await checked(k).locator('../..').click();
		await expectState(defaults,'restored defaults');
		await page.reload();
		await panel();
		await expectState(defaults,'defaults reloaded');
		assert.deepEqual(errors,[]);
		console.log('Personalization chart switches: default, changed, reopened and reloaded states verified.');
	} finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
