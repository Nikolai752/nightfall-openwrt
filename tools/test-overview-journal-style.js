'use strict';
// Page-context snapshot of the real access journal. Render() replaces the
// button when a poll resolves; a Locator's ElementHandle may already be detached
// when its subsequent evaluate runs. Query and measure one connected node in
// one browser task. Never accept absent/empty CSS values or a wrong link state.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const SELECTOR = '#view .nf-block.nf-fold .nf-blk-log-toggle';
const expected = { background: 'rgba(0, 0, 0, 0)', image: 'none', shadow: 'none' };
async function journalStyle(page, state, expanded) {
	const h = await page.waitForFunction(({selector, state, expanded}) => {
		const el = document.querySelector(selector);
		if (!el || !el.isConnected || !el.getClientRects().length || el.getAttribute('aria-expanded') !== expanded) return false;
		if (state === 'hover' && !el.matches(':hover')) return false;
		if (state === 'focus' && document.activeElement !== el) return false;
		const c = getComputedStyle(el);
		if (c.visibility === 'hidden') return false;
		return { background: c.backgroundColor, image: c.backgroundImage, shadow: c.boxShadow };
	}, {selector: SELECTOR, state, expanded});
	try { return await h.jsonValue(); } finally { await h.dispose(); }
}
module.exports = { journalStyle, expected };

// Focused reproduction with the exported production blockCard(), real CSS,
// actual refresh button and delayed fake RPC data. No production code is patched.
async function checkRace(browser, root, mobile) {
	const assets = path.join(root, 'luci-theme-nightfall/htdocs/luci-static');
	const src = fs.readFileSync(path.join(assets, 'resources/nightfall-overview.js'), 'utf8');
	const page = await browser.newPage({ viewport: mobile ? {width:390,height:844} : {width:1280,height:900}, isMobile:mobile, hasTouch:mobile });
	const errors=[]; page.on('pageerror', e=>errors.push(String(e)));
	try {
		await page.route('**/*', r=>{
			const u=new URL(r.request().url());
			if(u.hostname!=='journal.test')return r.abort();
			if(u.pathname==='/')return r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/cascade.css"></head><body class="nf-app"><div id="view"><h2>Демонстрационные данные</h2></div></body></html>'});
			if(u.pathname==='/cascade.css')return r.fulfill({path:path.join(assets,'nightfall/cascade.css')});
			return r.fulfill({status:404,body:''});
		});
		await page.goto('http://journal.test/');
		await page.evaluate(src=>{
			function E(tag, attrs, data) {
				const el=document.createElement(tag);
				if(attrs!=null && (typeof attrs!=='object'||Array.isArray(attrs)||attrs instanceof Node)){data=attrs;attrs={};}
				for(const [k,v] of Object.entries(attrs||{})){
					if(typeof v==='function')el.addEventListener(k,v);else if(k==='class')el.className=v;else if(v===true||v==='')el.setAttribute(k,'');else if(v!==false&&v!=null)el.setAttribute(k,v);
				}
				const add=d=>{if(d==null||d===false)return;if(Array.isArray(d))d.forEach(add);else if(d instanceof Node)el.appendChild(d);else el.appendChild(document.createTextNode(String(d)));};add(data);return el;
			}
			window.E=E;window._=s=>s;const ok=v=>Promise.resolve(v);
			window.L={env:{dispatchpath:['admin','status','overview']},require:name=>ok(name==='nightfall-devid'?null:{}),resolveDefault:(p,d)=>Promise.resolve(p).catch(()=>d)};
			const baseclass={extend:o=>o},rpc={declare:()=>()=>ok({})};
			const calls=window.__journalCalls=[];
			const dev={mac:'02:00:00:00:00:01',ip:'192.0.2.1',name:'Демо-устройство',online:true,wifi:true,active:false};
			const fs={exec:(cmd,args)=>{
				const response=data=>({code:0,stdout:JSON.stringify(data),stderr:''});
				if(cmd.endsWith('/nightfall-block')){
					calls.push(args[0]);
					if(args[0]==='list'){
						const data=response({ok:true,devices:[Object.assign({},dev)],groups:[],hm:'1200',dow:2});
						if(window.__holdJournalList){window.__holdJournalList=false;return new Promise(resolve=>{window.__releaseJournalList=()=>{delete window.__releaseJournalList;resolve(data);};});}
						return ok(data);
					}
					if(args[0]==='log')return ok(response({ok:true,log:[[1798545600,dev.mac,dev.name,'off','демо-запись']]}));
				}
				return ok(response({ok:true,ports:[],members:[]}));
			}, read:()=>ok(''),stat:()=>ok(null),lines:()=>ok([])};
			const mod=new Function('baseclass','fs','rpc','NfQr',src.replace(/^'require[^\n]*\n/gm,''))(baseclass,fs,rpc,{});
			// Opening the card invokes the real load() through the fold event.
			// Do not start its unrelated 20-second timer in this focused fixture;
			// every refresh below has an explicit gate. The full smoke keeps polling.
			const card=mod.blockCard(true);document.querySelector('#view').append(card.el);
		},src);
		const card=page.locator('#view .nf-block.nf-fold'), link=page.locator(SELECTOR), refresh=card.getByRole('button',{name:'Проверить сейчас',exact:true});
		await card.locator(':scope > .cbi-title').click();await link.waitFor({state:'visible'});await refresh.waitFor({state:'visible'});
		let detachedEmpty=0;
		for(let round=0;round<12;round++){
			const skin=['fluent','glass','mac'][Math.floor(round/2)%3],dark=round>=6,expanded=round%2===0?'false':'true';
			await page.evaluate(({skin,dark})=>{const h=document.documentElement;h.dataset.nfStyle=skin;h.dataset.darkmode=String(dark);h.dataset.nfTheme=dark?'dark':'light';h.dataset.nfGlass='on';h.dataset.nfGtone=dark?'dark':'light';}, {skin,dark});
			// Acquire the same handle that Locator.evaluate() acquires internally,
			// then schedule the documented real refresh between find and evaluate.
			const old=await link.elementHandle();assert(old);
			await page.evaluate(()=>{window.__holdJournalList=true;});
			await refresh.click();await page.waitForFunction(()=>typeof window.__releaseJournalList==='function');
			await link.focus();await journalStyle(page,'focus',expanded);
			await page.evaluate(()=>window.__releaseJournalList());await page.waitForFunction(el=>!el.isConnected,old);
			try{
				const stale=await old.evaluate(el=>{const c=getComputedStyle(el);return {background:c.backgroundColor,image:c.backgroundImage,shadow:c.boxShadow};});
				if(Object.values(stale).every(v=>v===''))detachedEmpty++;
			}finally{await old.dispose();}
			// The replacement must keep keyboard focus, the real state and strict transparency.
			assert.deepEqual(await journalStyle(page,'focus',expanded),expected);
			if(!mobile)await page.mouse.move(0,0);await page.evaluate(()=>document.activeElement?.blur());
			assert.deepEqual(await journalStyle(page,'normal',expanded),expected);
			if(!mobile){await link.hover();assert.deepEqual(await journalStyle(page,'hover',expanded),expected);}
			await link.focus();assert.deepEqual(await journalStyle(page,'focus',expanded),expected);
			await link.press('Enter');
			const next=expanded==='false'?'true':'false';
			assert.deepEqual(await journalStyle(page,'normal',next),expected); // also wait for the real async log response
			if(next==='true'){const log=card.locator('.nf-blk-log');await log.waitFor();assert.match(await log.innerText(),/Демо-устройство.*демо-запись/s);}
			else await card.locator('.nf-blk-log').waitFor({state:'detached'});
		}
		// Negative control: the atomic snapshot must expose an actual styling
		// regression, rather than wait for the desired values or accept empties.
		// Isolate the artificial shadow from CSS transitions during both injection
		// and removal. Leave the actual interaction checks above untouched.
		const instant=await page.addStyleTag({content:'html button.nf-blk-log-toggle{transition:none!important}'});
		const forced=await page.addStyleTag({content:'html button.nf-blk-log-toggle{background-color:rgb(214,37,37)!important;background-image:linear-gradient(red,blue)!important;box-shadow:0 0 3px red!important}'});
		const wrong=await journalStyle(page,'normal','false');
		assert.equal(wrong.background,'rgb(214, 37, 37)');assert.notEqual(wrong.image,'none');assert.notEqual(wrong.shadow,'none');assert.notDeepEqual(wrong,expected);
		await forced.evaluate(e=>e.remove());await forced.dispose();assert.deepEqual(await journalStyle(page,'normal','false'),expected);
		await instant.evaluate(e=>e.remove());await instant.dispose();
		assert.deepEqual(await page.evaluate(()=>__journalCalls.filter(op=>!['list','log'].includes(op))),[],'journal/refresh must not send writes');
		assert.deepEqual(errors,[]);
		if(process.env.NF_TEST_EXPECT_DETACHED_EMPTY==='1')assert.equal(detachedEmpty,12,'expected original Chromium detached-handle symptom');
		console.log('Journal refresh race '+(mobile?'mobile':'desktop')+': 12 replacements; '+detachedEmpty+'/12 old handles returned empty CSS, 12/12 current native links PASSED (normal, '+(mobile?'':'hover, ')+'focus; open/close; read-only RPC)');
	}finally{await page.close();}
}
if(require.main===module)(async()=>{
	const {chromium}=require('playwright');
	const b=await chromium.launch(process.env.NF_TEST_BROWSER_EXEC?{executablePath:process.env.NF_TEST_BROWSER_EXEC}:{});
	try{const root=process.env.NF_TEST_REPO||path.join(__dirname,'..');await checkRace(b,root,false);await checkRace(b,root,true);}finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
