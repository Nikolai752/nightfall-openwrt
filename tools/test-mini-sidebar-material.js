'use strict';
// Browser coverage for real LuCI mini sidebar menu materials; synthetic tree only.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),{chromium,webkit}=require(process.env.NF_TEST_PLAYWRIGHT_PATH||'playwright');
const repo=process.env.NF_TEST_REPO||path.join(__dirname,'..');
const assets=path.join(repo,'luci-theme-nightfall/htdocs/luci-static/nightfall');
const source=fs.readFileSync(path.join(repo,'luci-theme-nightfall/htdocs/luci-static/resources/menu-nightfall.js'),'utf8').split(String.fromCharCode(10)).filter(l=>!l.startsWith("'require")).join(String.fromCharCode(10));
function markup(){const filler=Array.from({length:7},(_,i)=>`<section class="cbi-section"><div class="cbi-title"><h3>Демонстрационная карточка ${i+1}</h3></div><div class="table"><div class="tr"><div class="td left">Статус</div><div class="td">Тестовые данные</div></div></div><div style="height:90px"></div></section>`).join('');const ports=Array.from({length:4},(_,i)=>`<div class="ifacebox" data-nf-port="up" style="flex:1 1 0;min-width:0;margin:0"><div class="ifacebox-head"><strong class="nf-port-title">LAN ${i+1}</strong><button class="nf-port-edit" title="Переименовать порт" style="margin-left:6px;border:0;background:transparent;color:inherit;cursor:pointer;opacity:.7;padding:2px 5px;border-radius:6px;font:inherit" onclick="window.portClicks=(window.portClicks||0)+1">✎</button></div><div class="ifacebox-body"><span style="font-size:30px">▣</span><br><span class="fixture-port-text">1000 Мбит/с · полный дуплекс</span></div></div>`).join('');return `<!doctype html><html lang="ru"><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><script src="/nightfall.js"></script><script defer src="/seasons/loader.js"></script><link rel="stylesheet" href="/cascade.css"><style>@media(max-width:899px){.fixture-ports{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px!important}}</style></head><body class="nf-app lang_ru" data-page="admin-status-overview"><header><a class="brand" href="#">Demo OpenWrt</a><label class="nf-find"><input type="search" id="nf-find" placeholder="Найти страницу"></label><ul class="nav" id="topmenu"><li class="active" data-name="status"><a href="#">Статус</a><ul><li><a href="#overview">Обзор</a></li></ul></li><li data-name="system"><a href="#">Система</a><ul><li><a href="#system">Настройки</a></li></ul></li><li data-name="network"><a href="#">Сеть</a><ul><li><a href="#network">Интерфейсы</a></li></ul></li><li data-name="services"><a href="#">Службы</a><ul><li><a href="#services">Монитор</a></li></ul></li></ul><div id="indicators" class="pull-right"></div><button class="nf-pers">Персонализация</button></header><div id="maincontent" class="container"><div id="nf-crumb" class="nf-crumb">Статус / Обзор</div><div id="view"><h2>Статус · Обзор / синтетические данные</h2>${filler}<section id="fixture-bottom" class="cbi-section"><div class="cbi-title"><h3>Порты Ethernet</h3></div><div class="fixture-ports" style="display:flex;gap:12px;padding:8px 0">${ports}</div></section></div></div><footer><span>Powered by <a id="footer-link" href="#luci" onclick="event.preventDefault();window.footerClicks=(window.footerClicks||0)+1">LuCI · тестовая ссылка</a> / <a href="#openwrt">OpenWrt 25.12</a></span><ul class="breadcrumb pull-right" id="modemenu" style="display:none"></ul></footer></body></html>`;}



function rgba(v){
 const x=v.match(/[\d.]+/g).map(Number);
 return v.startsWith('color(srgb')?[x[0],x[1],x[2],x[3]??1]:[x[0]/255,x[1]/255,x[2]/255,x[3]??1];
}
function mix(f,b){return f.slice(0,3).map((v,i)=>v*f[3]+b[i]*(1-f[3]));}
function lum(c){return c.slice(0,3).reduce((sum,x,i)=>sum+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4),0);}
function contrast(a,b){const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
const alpha=v=>rgba(v)[3];
const near=(a,b,tol=.015)=>Math.abs(a-b)<=tol;

async function checkMiniSidebar(browser){
 const page=await browser.newPage({viewport:{width:1440,height:620},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 try{
  await page.route('**/*',async r=>{
   const u=new URL(r.request().url()),file=u.pathname.slice(1);
   if(u.hostname!=='scene.test')return r.abort();
   if(!file)return r.fulfill({contentType:'text/html; charset=utf-8',body:markup()});
   if(file.endsWith('.json'))return r.fulfill({json:{}});
   if(file==='logo.svg')return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg"/>'});
   if(!(['cascade.css','nightfall.js','season-core.js'].includes(file)||file.startsWith('seasons/')&&file.endsWith('.js')))return r.abort();
   const p=path.join(assets,file);return r.fulfill({path:p});
  });
  await page.addInitScript(()=>{
   String.prototype.format=function(...a){let i=0;return this.replaceAll('%s',()=>a[i++]??'')};
   localStorage.setItem('nightfall-prefs-v1',JSON.stringify({bg:'mica',mode:'dark',style:'glass',navMini:true,worldTime:'night',worldWeather:'random',worldQuality:'normal',worldAnimals:false,snowDensity:55,snowPile:100,snowPileScaleV2:true}));
   localStorage.setItem('nightfall-prefs-t',String(Date.now()));
  });
  await page.goto('http://scene.test');
  await page.waitForFunction(()=>window.Nightfall&&document.querySelector('header.nf-mini-ready'));
  await page.evaluate(source=>{
    // LuCI E's small markup contract; use real menu-nightfall renderer and handlers.
    const E=(tag,attrs,children)=>{if(Array.isArray(tag))return document.createDocumentFragment();let e=document.createElement(tag);for(const [k,v] of Object.entries(attrs||{}))e.setAttribute(k,v);if(Array.isArray(children))e.append(...children);return e;};
    const node=(name,title,children=[])=>({name,title,children});
    const tree=node('admin','LuCI',[node('status','Статус',[node('overview','Обзор')]),node('system','Система',[node('admin','Администрирование')]),node('services','Приложения',[node('apps','Приложения'),node('monitor','Монитор ресурсов'),...Array.from({length:20},(_,i)=>node('app'+i,'Демо приложение '+(i+1)))]),node('network','Сеть',[node('lan','Интерфейсы')]),...Array.from({length:15},(_,i)=>node('group'+i,'Раздел '+(i+1),[node('page','Страница')]))]);
    const L={env:{dispatchpath:['admin','services','apps']},url:(...a)=>'#'+a.join('/')};
    const menu=new Function('baseclass','ui','L','E','_',source)({extend:x=>x},{menu:{getChildren:t=>t.children||[]}},L,E,x=>x);
    const top=document.querySelector('#topmenu'),pill=top.querySelector('.nf-pill');top.replaceChildren(...(pill?[pill]:[]));menu.renderMainMenu(tree,'admin',0);
  },source);
  const target=page.locator('#topmenu > li[data-name=services]'),link=target.locator(':scope > a'),panel=target.locator(':scope > ul.dropdown-menu');
  const inactive=page.locator('#topmenu > li[data-name=system] > a');
  async function prefs(p){
   await page.mouse.move(1300,590);
   await page.evaluate(p=>{document.activeElement?.blur();for(const [k,v] of Object.entries(p))Nightfall.set(k,v);},p);
   await page.waitForTimeout(40);
  }
  async function read(){return target.evaluate(t=>{
   const panel=t.querySelector(':scope > ul'),material=document.querySelector('body > .nf-mini-flyout-material'),link=t.querySelector(':scope > a'),current=panel.querySelector('li.active > a'),pill=document.querySelector('.nf-pill'),header=document.querySelector('header');
   const css=e=>{const c=getComputedStyle(e),r=e.getBoundingClientRect();return {bg:c.backgroundColor,blur:c.backdropFilter,radius:c.borderRadius,position:c.position,pointer:c.pointerEvents,display:c.display,z:c.zIndex,color:c.color,x:r.x,y:r.y,w:r.width,h:r.height,scrollHeight:e.scrollHeight,overflowY:c.overflowY}};
   return {fly:css(panel),material:material&&css(material),materialAria:material&&material.getAttribute('aria-hidden'),materialBefore:material&&!!(material.compareDocumentPosition(header)&Node.DOCUMENT_POSITION_FOLLOWING),marked:panel.hasAttribute('data-nf-mini-material'),icon:css(link),current:css(current),pill:css(pill),header:css(header),indicator:getComputedStyle(current,'::before').display};
  });}
  async function show(mini){
   if(mini)await link.hover();else if(!await panel.isVisible())await link.click();
   await panel.waitFor({state:'visible'});await panel.evaluate(e=>e.scrollTop=0);
   await page.waitForTimeout(60);
  }
  const layer=page.locator('body > .nf-mini-flyout-material');
  async function noLayer(){
   await page.waitForFunction(()=>!document.querySelector('body > .nf-mini-flyout-material')&&!document.querySelector('#topmenu .dropdown-menu[data-nf-mini-material]'));
  }
  function materialMatches(v,blur,desc){
   assert(v.material&&v.marked&&v.materialBefore&&v.materialAria==='true',desc);
   assert(v.material.display!=='none'&&v.material.position==='fixed'&&v.material.pointer==='none',desc);
   assert.equal(v.material.z,v.header.z,desc);
   for(const coord of ['x','y','w','h'])assert(Math.abs(v.material[coord]-v.fly[coord])<=1,desc);
   assert.equal(v.material.radius,v.fly.radius,desc);
   assert.equal(alpha(v.material.bg),0,desc);
   assert(v.material.blur.includes('blur('+blur+'px)'),desc);
   assert.equal(v.fly.blur,'none',desc);
  }
  async function stripeSigma(rect){
   const image=(await page.screenshot({clip:rect})).toString('base64');
   return page.evaluate(async data=>{
    const pic=new Image();pic.src='data:image/png;base64,'+data;await pic.decode();
    const c=document.createElement('canvas');c.width=pic.width;c.height=pic.height;
    const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(pic,0,0);
    const rgb=g.getImageData(0,0,c.width,c.height).data;let sum=0,sq=0,n=0;
    for(let i=0;i<rgb.length;i+=4){const x=.2126*rgb[i]+.7152*rgb[i+1]+.0722*rgb[i+2];sum+=x;sq+=x*x;n++;}
    return Math.sqrt(Math.max(0,sq/n-(sum/n)**2));
   },image);
  }
  async function pixelControl(){
   // Independent body-level filter on a high-contrast background; only allow WPE
   // to skip the optical assertion if the compositor fails this simple control.
   const clip={x:1000,y:100,width:64,height:64};
   await page.evaluate(r=>{
    const outer=document.createElement('div');outer.id='nf-test-blur-control';outer.style.cssText='position:fixed;left:'+r.x+'px;top:'+r.y+'px;width:'+r.width+'px;height:'+r.height+'px;z-index:10000;pointer-events:none;background:repeating-linear-gradient(90deg,#000 0 4px,#fff 4px 8px)';
    const overlay=document.createElement('div');overlay.id='nf-test-blur-control-layer';overlay.style.cssText='position:fixed;left:'+r.x+'px;top:'+r.y+'px;width:'+r.width+'px;height:'+r.height+'px;z-index:10001;pointer-events:none;background:rgba(255,255,255,.5);backdrop-filter:blur(28px);-webkit-backdrop-filter:blur(28px)';document.body.append(outer,overlay);
   },{x:960,y:60,width:144,height:144});
   await page.waitForTimeout(100);
   const blur=await stripeSigma(clip);
   await page.locator('#nf-test-blur-control-layer').evaluate(e=>{e.style.backdropFilter='none';e.style.webkitBackdropFilter='none';});
   await page.waitForTimeout(100);
   const raw=await stripeSigma(clip);
   await page.evaluate(()=>{document.querySelector('#nf-test-blur-control-layer').remove();document.querySelector('#nf-test-blur-control').remove();});
   assert(raw>10,'independent optical control must contain real stripes');
   const available=blur<raw*.3;
   const engine=browser.browserType().name();
   console.log('Independent pixel control',JSON.stringify({engine,blur,raw,available}));
   if(engine!=='webkit')assert(available,'Chromium optical control must render blur');
   return available;
  }
  const optical=await pixelControl();
  async function pixelProof(){
   const rect=await panel.boundingBox();
   const clip={x:Math.round(rect.x+12),y:Math.round(rect.y+255),width:24,height:40};
   await page.evaluate(r=>{
    const pattern=document.createElement('div');pattern.id='nf-test-blur-pattern';pattern.style.cssText='position:fixed;left:'+r.x+'px;top:'+r.y+'px;width:'+r.width+'px;height:'+r.height+'px;z-index:2;pointer-events:none;background:repeating-linear-gradient(90deg,#000 0 4px,#fff 4px 8px)';document.body.append(pattern);
   },rect);
   await page.waitForTimeout(100);
   const blur=await stripeSigma(clip);
   await layer.evaluate(e=>{e.style.setProperty('backdrop-filter','none','important');e.style.setProperty('-webkit-backdrop-filter','none','important');});
   await page.waitForTimeout(100);
   const raw=await stripeSigma(clip);
   await layer.evaluate(e=>{e.style.removeProperty('backdrop-filter');e.style.removeProperty('-webkit-backdrop-filter');});
   await page.evaluate(()=>document.querySelector('#nf-test-blur-pattern').remove());
   console.log('Native material pixel probe',JSON.stringify({blur,raw}));
   assert(raw>10,'actual menu optical probe must contain stripes');
   if(optical)assert(blur<raw*.3,'actual backdrop stripes should blur: '+JSON.stringify({blur,raw}));
   else console.log('WebKit headless optical assertion skipped: independent control did not render backdrop blur; structural/interaction assertions remain mandatory.');
  }
  async function hitscroll(){
   await panel.locator('a').first().hover();
   assert(await panel.isVisible(),'pointer enters actual native flyout');
   assert(await panel.locator('a').first().evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),'no clipping/occluding backdrop root');
   await page.mouse.wheel(0,250);await page.waitForFunction(()=>document.querySelector('#topmenu > li[data-name=services] > ul').scrollTop>0);
   await page.mouse.move(1300,590);await panel.waitFor({state:'hidden'});await noLayer();
  }
  let count=0;
  for(const bg of ['snow','spring','summer','leaves','mica','stars']){
   await prefs({bg});await page.waitForFunction(b=>document.documentElement.dataset.nfBg===b,bg);await page.waitForTimeout(250);
   for(const style of ['','glass','mac'])for(const mode of ['light','dark'])for(const mini of [true,false]){
    await prefs({style,mode,navMini:mini,glass:'on',glassAlpha:100,glassBlur:28});await show(mini);
    const v=await read(),desc=JSON.stringify({bg,style,mode,mini,v});
    if(mini){
     assert(v.fly.x>=v.icon.x+v.icon.w-1&&v.fly.y>=0&&v.fly.y+v.fly.h<=620.5&&v.fly.z==='60',desc);
     assert.equal(v.pill.display,'none',desc);
     assert(alpha(v.icon.bg)>0&&alpha(v.icon.bg)<.85&&near(alpha(v.current.bg),.15),desc);
     assert.equal(v.indicator,'block',desc);
     if(style==='glass'){assert(near(alpha(v.fly.bg),mode==='dark'?.73:.68),desc);materialMatches(v,28,desc);}
     else if(style==='mac'){assert(near(alpha(v.fly.bg),.86),desc);materialMatches(v,22,desc);}
     else{assert.equal(alpha(v.fly.bg),1,desc);assert.equal(v.fly.blur,'none',desc);await noLayer();}
     if(style==='glass' && (bg==='snow' || (bg==='mica' && mode==='light')))await pixelProof();
     if(bg==='mica'&&style==='mac'&&mode==='light')await pixelProof();
     if(bg==='mica'&&style==='glass'&&mode==='dark'){
      await page.evaluate(()=>document.body.classList.add('modal-overlay-active'));await noLayer();
      await page.evaluate(()=>document.body.classList.remove('modal-overlay-active'));await page.mouse.move(1300,590);await show(true);
     }
     await hitscroll();
     await inactive.hover();
     assert(alpha(await inactive.evaluate(e=>getComputedStyle(e).backgroundColor))>0,'inactive mini icon has hover feedback');
     await page.mouse.move(1300,590);
     if(bg==='mica'){
      // Existing CSS keyboard contract: a focus-visible icon opens its flyout.
      // No new expectation about browser's sequential navigation of a hidden panel.
      await page.keyboard.press('Tab');await link.focus();await page.keyboard.press('ArrowDown');
      assert(await link.evaluate(e=>e.matches(':focus-visible')),'keyboard focus-visible');
      assert(await panel.isVisible(),'keyboard focus opens flyout');
      await page.evaluate(()=>document.activeElement?.blur());
     }
    }else{
     assert.equal(alpha(v.fly.bg),0,desc);assert.equal(v.fly.blur,'none',desc);assert.equal(v.fly.radius,'0px',desc);await noLayer();
     await link.click();assert(await panel.isHidden(),'full menu click closes');await link.click();assert(await panel.isVisible(),'full menu click reopens');
    }
    count++;
   }
  }
  await prefs({bg:'mica',style:'glass',navMini:true});
  for(const mode of ['light','dark'])for(const glass of ['on','off'])for(const [a,blur] of [[40,0],[40,48],[160,48]]){
   await prefs({mode,glass,glassAlpha:a,glassBlur:blur});await show(true);
   const v=await read(),desc=JSON.stringify({mode,glass,a,blur,v});
   // The native Overview marks both upstreams and Ethernet ports as ifacebox.
   // Only the outside is tinted. Off must restore the opaque palette material.
   const port=await page.locator('#fixture-bottom .ifacebox').first().evaluate(e=>{
    const inner=getComputedStyle(e.querySelector('.ifacebox-body'));
    return [getComputedStyle(e).backgroundColor,inner.backgroundColor,inner.backdropFilter];
   });
   assert(near(alpha(port[0]),glass==='on'?.10:1),JSON.stringify({mode,glass,port}));
   assert.equal(alpha(port[1]),0);assert.equal(port[2],'none');
   if(glass==='off'){assert.equal(alpha(v.fly.bg),1,desc);assert.equal(v.fly.blur,'none',desc);await noLayer();}
   else{
    // At zero blur, protect text even at minimum density. With blur restored,
    // the same density must return to the menu's normal translucent tint.
    if(blur===0)assert.equal(alpha(v.fly.bg),1,desc);
    else assert(near(alpha(v.fly.bg),a===40?(mode==='dark'?.72:.62):(mode==='dark'?.94:.92)),desc);
    materialMatches(v,blur,desc);
    assert(v.icon.blur.includes('blur('+Math.min(blur,12)+'px)'),desc);
    const base=mode==='dark'?[1,1,1]:[0,0,0],bg=mix(rgba(v.fly.bg),base),active=mix(rgba(v.current.bg),bg),text=rgba(v.current.color);
    assert(contrast(text,bg)>=4.5&&contrast(text,active)>=4.5,'worst-case panel text contrast '+desc);
   }
   await hitscroll();count++;
  }
  // Stars and the optional constellation mode intentionally lower the
  // native header z-index. The material must follow it, never cover text.
  for(const style of ['glass','mac'])for(const mode of ['light','dark']){
   await prefs({bg:'mica',style,mode,glass:'on',glassAlpha:100,glassBlur:28,navMini:true,constApp:true});await show(true);
   const v=await read(),desc=JSON.stringify({style,mode,constApp:true,v});
   assert.equal(v.header.z,'5',desc);materialMatches(v,style==='mac'?22:28,desc);
   await hitscroll();count++;
  }
  await prefs({constApp:false});
  await page.setViewportSize({width:390,height:844});await prefs({style:'glass',mode:'dark',glass:'on',navMini:true});await noLayer();
  const tab=page.locator('#nf-tabbar');await tab.waitFor({state:'visible'});const b=tab.locator('button').first();
  await b.click();await page.locator('#nf-sheet.open').waitFor();await noLayer();
  await b.click();await page.locator('#nf-sheet.open').waitFor({state:'hidden'});await noLayer();
  assert.deepEqual(errors,[]);
  console.log('Mini sidebar: '+count+' actual cases, six backgrounds plus constellation mode, three styles, light/dark, full/mini, opacity/blur/off, pointer/scroll/focus OK');
 }finally{await page.close();}
}
module.exports=checkMiniSidebar;
if(require.main===module)(async()=>{
 const engine=process.env.NF_TEST_ENGINE==='webkit'?webkit:chromium;
 const browser=await engine.launch(process.env.NF_TEST_BROWSER_EXEC?{executablePath:process.env.NF_TEST_BROWSER_EXEC}:{});
 try{await checkMiniSidebar(browser);if(process.env.NF_TEST_ENGINE==='webkit')await require('./test-community')(browser,true);}finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
