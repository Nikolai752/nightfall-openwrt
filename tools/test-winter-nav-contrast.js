'use strict';
// Actual Nightfall personalization / seasonal lifecycle; synthetic page only.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const assets=process.env.NF_TEST_ASSETS||path.join(__dirname,'../luci-theme-nightfall/htdocs/luci-static/nightfall');
const SEL='body > header .nf-navbtn,body > header .nf-pers';
const markup='<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><script src="/nightfall.js"></script><script defer src="/seasons/loader.js"></script><link rel="stylesheet" href="/cascade.css"></head><body class="nf-app" data-page="admin-status-overview"><header class="nf-mini-ready"><a class="brand" href="#">Demo OpenWrt</a><label class="nf-find"><input type="search" id="nf-find"></label><ul class="nav" id="topmenu">'+['status','system','network','services'].map(n=>`<li data-name="${n}"><a href="#">${n}</a><ul class="dropdown-menu"><li><a href="#">Demo</a></li></ul></li>`).join('')+'</ul><div id="indicators" class="pull-right"></div><button class="nf-pers"><span>Персонализация</span></button></header><div id="maincontent" class="container"><section class="cbi-section"><h3>Demo</h3></section></div><footer><span>Demo footer</span></footer></body></html>';
const transparent=x=>x==='rgba(0, 0, 0, 0)'||Number((x.match(/rgba\([^)]*,\s*([\d.]+)\)$/)||[])[1])<.02;
async function test(browser,style){
 const p=await browser.newPage({viewport:{width:1739,height:920},colorScheme:'light',reducedMotion:'reduce',timezoneId:'UTC'});p.setDefaultTimeout(7500);const errors=[],external=[];p.on('pageerror',e=>errors.push(String(e)));
 await p.route('**/*',r=>{const u=new URL(r.request().url()),f=u.pathname.slice(1);if(u.hostname!=='nightfall-nav.test'){external.push(u.origin);return r.abort();}if(!f)return r.fulfill({contentType:'text/html; charset=utf-8',body:markup});if(f.endsWith('.json'))return r.fulfill({json:{}});if(f==='logo.svg')return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" fill="#4683b9"/></svg>'});if(!/^(?:cascade\.css|nightfall\.js|season-core\.js|seasons\/[a-z-]+\.js)$/.test(f))return r.abort();if(f==='seasons/winter.js'){const s=fs.readFileSync(path.join(assets,f),'utf8'),mark='startGallery();';assert(s.includes(mark));return r.fulfill({contentType:'application/javascript; charset=utf-8',body:s.replace(mark,mark+'window.__navAudit=()=>({floor,growFloor});')});}return r.fulfill({path:path.join(assets,f)});});
 await p.addInitScript(style=>{String.prototype.format=function(){return this.toString()};let seed=1276347;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296};const Native=Date,fixed=Date.UTC(2026,11,24,12,0,0),offset=fixed-Native.now();window.Date=class extends Native{constructor(...a){super(...(a.length?a:[Native.now()+offset]))}static now(){return Native.now()+offset}};localStorage.setItem('nightfall-prefs-v1',JSON.stringify({bg:'snow',mode:'dark',navMini:false,style,worldTime:'night',worldWeather:'random',worldQuality:'normal',worldAnimals:false,worldInteract:true,snowInteraction:true,snowDensity:55,snowWind:30,snowPile:200,snowPileScaleV2:true}));localStorage.setItem('nightfall-prefs-t',String(Date.now()));},style);
 try{
  await p.goto('http://nightfall-nav.test/');await p.waitForFunction(()=>window.__navAudit&&__navAudit().floor.cur.length>10);
  const stats=()=>p.locator(SEL).evaluateAll(els=>els.map(e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return {bg:s.backgroundColor,filter:s.filter,ink:e.hasAttribute('data-nf-snow-ink'),color:s.color,pointer:s.pointerEvents,width:r.width,height:r.height};}));
  const idle=async()=>{await p.mouse.move(600,150);await p.waitForTimeout(600);const a=await stats();assert.equal(a.length,3);for(const x of a){assert(transparent(x.bg),JSON.stringify(x));assert.equal(x.pointer,'auto');assert.equal(x.height,40);}return a;};
  let a=await idle();assert(a.every(x=>!x.ink&&x.filter.includes('drop-shadow')),'thin snow uses native white icon ink');
  await p.emulateMedia({reducedMotion:'no-preference'});await p.waitForTimeout(150);await p.evaluate(()=>__navAudit().growFloor(120*60,55));
    await p.waitForFunction(sel=>Array.from(document.querySelectorAll(sel)).some(e=>e.hasAttribute('data-nf-snow-ink')),SEL);
  a=await idle();assert(a.some(x=>x.ink)&&a.every(x=>!x.ink||x.color==='rgb(34, 57, 81)'),'dark ink on the white bank, no button backplates');
  // Native hover and collapse retain their size and click action.
  await p.locator('.nf-navbtn').hover();await p.waitForTimeout(300);assert.notEqual((await stats())[0].bg,'rgba(24, 43, 69, 0.94)');
  await p.locator('.nf-navbtn').click();await p.waitForFunction(()=>document.documentElement.dataset.nfNav==='mini');
  a=await idle();assert(a.every(x=>x.width===56&&!x.ink&&x.filter.includes('drop-shadow')),'mini rail restores light icon against the actual dark scene');
  await p.locator('.nf-navbtn').click();await p.waitForFunction(()=>document.documentElement.dataset.nfNav==='full');await idle();
  // Dark -> auto -> light via the real quick theme button: no stale ink.
  await p.locator('.nf-qmode').click();await p.waitForFunction(()=>document.documentElement.dataset.darkmode!=='true');
  a=await idle();assert(a.every(x=>!x.ink&&x.filter==='none'),'light theme keeps native ink');
  await p.locator('.nf-qmode').click();await p.locator('.nf-qmode').click();await p.waitForFunction(()=>document.documentElement.dataset.darkmode==='true');
  await idle();await p.waitForFunction(sel=>Array.from(document.querySelectorAll(sel)).some(e=>e.hasAttribute('data-nf-snow-ink')),SEL);
  // Use the real Seasons dialog; the injected winter style and attributes must
  // disappear on every switch, without touching preferences of other scenes.
  await p.locator('.nf-pers-main').click();await p.locator('.nf-pop [data-t="look"]').click();await p.locator('.nf-world-launch').click();const dialog=p.locator('dialog.nf-world[open]');await dialog.waitFor();
  for(const name of ['spring','summer','leaves']){
   await dialog.locator(`[data-season="${name}"]`).click();await p.waitForFunction(name=>document.documentElement.dataset.nfBg===name&&!document.querySelector('#nf-winter-lake'),name);
   a=await stats();for(const x of a)assert(!x.ink&&x.filter==='none',JSON.stringify(x));
  }
  await dialog.getByRole('button',{name:'Закрыть',exact:true}).click();
  // Mica uses the existing background catalog. The menu styling remains native.
  await p.locator('.nf-bg-search').fill('Mica');const mica=p.locator('.nf-bg-card[data-bg="mica"]');if(await mica.count())await mica.first().evaluate(e=>e.click());else{await p.locator('.nf-bg-search').fill('');await p.locator('.nf-bg-card[data-bg="mica"]').first().evaluate(e=>e.click());}
  await p.waitForFunction(()=>document.documentElement.dataset.nfBg==='mica');
  await p.keyboard.press('Escape');a=await idle();assert(a.every(x=>!x.ink&&x.filter==='none'));
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log('PASS winter sidebar',style||'fluent','native idle/hover, adaptive ink, mini/full, dark/light, 4 non-winter backgrounds');
 }finally{await p.close();}
}
(async()=>{const b=await chromium.launch(process.env.NF_TEST_BROWSER_EXEC?{executablePath:process.env.NF_TEST_BROWSER_EXEC}:{});try{for(const style of ['','glass','mac'])await test(b,style);}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
