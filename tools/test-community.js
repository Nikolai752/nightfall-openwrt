'use strict';
// Render the shipped Nightfall JS/CSS against the same header structure as
// LuCI. Router data and requests are synthetic. Catalog translations are
// separately exercised by test-lmo-i18n.js using actual compiled LMO files.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const theme = path.resolve(__dirname, '../luci-theme-nightfall');
const assets = path.join(theme, 'htdocs/luci-static/nightfall');
const urls = ['https://t.me/nightfall_openwrt', 'https://t.me/nightfall_openwrt_community'];
const labels = {
	ru: ['Telegram проекта','Nightfall в Telegram','Новости и релизы','Сообщество и поддержка'],
	en: ['Project Telegram','Nightfall on Telegram','News and releases','Community and support'],
	'zh-cn': ['项目 Telegram','Nightfall 官方 Telegram','公告与版本发布','社区与支持']
};
function translations(lang) {
	if (lang === 'ru') return {};
	const po=fs.readFileSync(path.join(theme, 'po', lang==='en'?'en':'zh_Hans', 'nightfall.po'),'utf8');
	return Object.fromEntries([...po.matchAll(/^msgid (".+")\r?\nmsgstr (".*")/gm)].map(m=>[JSON.parse(m[1]),JSON.parse(m[2])]));
}
function markup(lang, login) {
	return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/nightfall/cascade.css"><script>String.prototype.format=function(){return this.toString();};</script><script src="/nightfall/nightfall.js"></script></head><body class="${login?'nf-blank':'nf-app'}">` + (login?'':`<header><a class="brand" href="#home">Demo OpenWrt</a><label class="nf-find"><input type="search" id="nf-find"></label><ul class="nav" id="topmenu" style="display:none"><li data-name="status" class="active"><a href="#status">Status</a><ul><li class="active"><a href="#overview">Overview</a></li></ul></li><li data-name="system"><a href="#system">System</a><ul><li><a href="#settings">Settings</a></li></ul></li><li data-name="services"><a href="#services">Services</a></li><li data-name="network"><a href="#network">Network</a></li></ul><div id="indicators" class="pull-right"></div><button type="button" class="nf-pers" aria-expanded="false"><span>Personalization</span></button><button type="button" class="nf-burger" aria-label="Menu" aria-expanded="false" onclick="var o=document.body.classList.toggle('nf-nav-open');this.setAttribute('aria-expanded',o)"></button></header>`) + '<div id="maincontent" class="container"><div id="view"><h2>Demo</h2><button id="outside">Outside</button><div class="cbi-section">Synthetic data</div></div></div></body></html>';
}
async function scenario(browser, lang, width, style, mode, checkNavigation) {
	const mobile=width<900, safari=browser.browserType().name()==='webkit';
	const ctx=await browser.newContext({viewport:{width,height:800},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
	const p=await ctx.newPage(), errors=[], tgRequests=[];
	p.setDefaultTimeout(8000);
	p.on('pageerror', e=>errors.push(e.message));
	await ctx.route('**/*',r=>{
		const u=new URL(r.request().url());
		if(u.hostname==='t.me') { tgRequests.push(u.href); return r.fulfill({contentType:'text/html',body:'<p>Local navigation test</p>'}); }
		if(u.hostname!=='community.test')return r.abort();
		if(u.pathname==='/')return r.fulfill({contentType:'text/html; charset=utf-8',body:markup(lang,false)});
		if(u.pathname==='/login')return r.fulfill({contentType:'text/html; charset=utf-8',body:markup(lang,true)});
		if(u.pathname.endsWith('.json'))return r.fulfill({json:{}});
		const prefix='/nightfall/';if(!u.pathname.startsWith(prefix)||u.pathname.includes('..'))return r.abort();
		const file=path.join(assets,u.pathname.slice(prefix.length));
		return fs.existsSync(file)&&fs.statSync(file).isFile()?r.fulfill({path:file}):r.abort();
	});
	await p.addInitScript(({dict,style,mode})=>{
		window._=s=>dict[s.trim()]||s;
		localStorage.setItem('nightfall-prefs-v1',JSON.stringify({style,mode,bg:'flat',navMini:false,glass:'on',motion:false}));
		localStorage.setItem('nightfall-prefs-t',String(Date.now()));
	},{dict:translations(lang),style,mode});
	try {
		await p.goto('http://community.test/');
		const trigger=p.locator('.nf-community'), panel=p.locator('#nf-community-pop'), burger=p.locator('.nf-burger'), pers=p.locator('.nf-pers-main');
		await trigger.waitFor({state:'attached'});
		assert.equal(await trigger.count(),1);
		assert.equal(await trigger.getAttribute('aria-controls'),'nf-community-pop');
		assert.equal(await trigger.getAttribute('aria-label'),labels[lang][1]);
		assert.equal(await trigger.locator('span').first().textContent(),labels[lang][0]);
		assert(await trigger.evaluate(e=>e.nextElementSibling.classList.contains('nf-pers-main')),'Community precedes Personalization');
		if(mobile){assert(!await trigger.isVisible());await burger.click();}
		await trigger.waitFor();
		const initialOverflow=await p.evaluate(()=>document.documentElement.scrollWidth);
		async function open(keyboard) {
			if(keyboard){await trigger.focus();await p.keyboard.press('Enter');}else await trigger.click();
			await panel.waitFor();
			assert.equal(await trigger.getAttribute('aria-expanded'),'true');
			assert.equal(await panel.getAttribute('role'),'dialog');
			assert.deepEqual(await panel.locator('a').evaluateAll(as=>as.map(a=>[a.href,a.target,a.rel])), urls.map(u=>[u,'_blank','noopener noreferrer']));
			assert.deepEqual(await panel.locator('a b').allTextContents(),labels[lang].slice(2));
			assert(await panel.locator('a').first().evaluate(e=>e===document.activeElement));
			const geo=await panel.evaluate(e=>{
				const r=e.getBoundingClientRect(), bar=document.querySelector('#nf-tabbar');
				return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:innerWidth,height:innerHeight,navTop:bar&&bar.getClientRects().length?bar.getBoundingClientRect().top:innerHeight,hit:[...e.querySelectorAll('a')].every(a=>{const x=a.getBoundingClientRect();return a.contains(document.elementFromPoint(x.left+x.width/2,x.top+x.height/2));})};
			});
			assert(geo.left>=0&&geo.top>=0&&geo.right<=geo.width&&geo.bottom<=geo.height,JSON.stringify(geo));
			if(mobile)assert(geo.bottom+2<=geo.navTop,'Mobile community must clear bottom navigation');
			assert(geo.hit,'Both official links are unobstructed');
			assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),initialOverflow,'Popover introduces no overflow');
		}
		async function closed(focus) {
			assert(!await panel.isVisible());assert.equal(await trigger.getAttribute('aria-expanded'),'false');
			if(focus)assert(await trigger.evaluate(e=>e===document.activeElement),'Focus returned to trigger');
		}
		await open(true);if(!safari){await p.keyboard.press('Shift+Tab');assert(await panel.locator('.nf-community-close').evaluate(e=>e===document.activeElement));await p.keyboard.press('Tab');assert(await panel.locator('a').first().evaluate(e=>e===document.activeElement));}await p.keyboard.press('Escape');await closed(true);
		await open(false);await panel.locator('.nf-community-close').click();await closed(true);
		await open(false);await p.locator('#outside').click();await closed(false);if(!safari)assert(await p.locator('#outside').evaluate(e=>e===document.activeElement));
		await open(false);await pers.click();await closed(false);assert(await p.locator('.nf-pop.open').count()===1,'Personalization stays exclusive');
		await open(true);assert.equal(await p.locator('.nf-pop.open').count(),0,'Community closes personalization');await p.keyboard.press('Escape');await closed(true);
		if(mobile){await open(false);await burger.click();await closed(false);assert(!await trigger.isVisible());}
		else {
			await p.locator('.nf-navbtn').click();await p.waitForFunction(()=>document.documentElement.dataset.nfNav==='mini');
			assert(await trigger.evaluate(e=>e.getBoundingClientRect().width<76&&getComputedStyle(e.querySelector('span')).display==='none'&&getComputedStyle(e.querySelector('.nf-community-chevron')).display==='none'));
			await open(false);await p.keyboard.press('Escape');await closed(true);
			await p.locator('.nf-navbtn').click();await p.waitForFunction(()=>document.documentElement.dataset.nfNav!=='mini');
		}
		assert.equal(tgRequests.length,0,'Rendering/opening the menu must never request Telegram');
		if(checkNavigation){
			await open(false);
			const [tab]=await Promise.all([ctx.waitForEvent('page'),panel.locator('a').first().click()]);
			await tab.waitForLoadState();assert.equal(tab.url(),urls[0]);await tab.close();
			assert.deepEqual(tgRequests,[urls[0]],'Only explicitly selected navigation occurs');
			await closed(true);
			await open(false);await p.setViewportSize({width:320,height:800});await panel.waitFor({state:'hidden'});assert(!await trigger.isVisible());
			await p.goto('http://community.test/login');await p.waitForFunction(()=>window.Nightfall);assert.equal(await trigger.count(),0,'No project menu on login');
		}
		assert.deepEqual(errors,[]);
		console.log('Community menu:',lang,width,style||'fluent',mode,'OK');
	}finally{await ctx.close();}
}
async function testCommunity(browser, mobileOnly = false) {
	for(const lang of ['ru','en','zh-cn']) for(const width of mobileOnly?[320]:[1280,320]) for(const style of ['','glass','mac']) for(const mode of ['light','dark']) {
		await scenario(browser,lang,width,style,mode,browser.browserType().name()==='chromium'&&lang==='ru'&&width===1280&&style==='glass'&&mode==='dark');
	}
}
module.exports=testCommunity;
if(require.main===module) (async()=>{const browser=await chromium.launch(process.env.NF_TEST_BROWSER_EXEC?{executablePath:process.env.NF_TEST_BROWSER_EXEC}:{});try{await testCommunity(browser);}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
