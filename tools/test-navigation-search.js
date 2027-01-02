'use strict';
// Exercise the shipped LuCI menu renderer, search handlers and Nightfall shell.
// Synthetic access-filtered menu + same-origin intercepted routes, no router/network.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const vm=require('node:vm');
const {chromium,webkit}=require('playwright');
const repo=process.env.NF_TEST_REPO||path.join(__dirname,'..');
const theme=path.join(repo,'luci-theme-nightfall'),assets=path.join(theme,'htdocs/luci-static/nightfall');
const menuSource=fs.readFileSync(path.join(theme,'htdocs/luci-static/resources/menu-nightfall.js'),'utf8').split(/\r?\n/).filter(l=>!l.startsWith("'require")).join('\n');
const presetSource=fs.readFileSync(path.join(theme,'modules/theme/preferences-sync.js.part'),'utf8').match(/var PRESETS = (\[[\s\S]*?\n\s*\]);/)[1];
const presets=vm.runInNewContext(presetSource);
assert.equal(presets.length,33,'Update the search matrix when the supported preset list changes');
assert.equal(presets.filter(p=>p[0]==='vicecoast').length,1);
assert.deepEqual(Array.from(presets.filter(p=>p[0]!=='vicecoast'),p=>p[0]),[
 'win11','glass','macos','night','aurora','graphite','sakura','nord','dracula','tokyo','gruvbox',
 'mocha','rosepine','oled','terminal','paper','newyear','autumn','solard','solarl','latte',
 'mountains','city','space','lava','synthwave','rainy','nightforest','fogpeaks','material','materialglass','deepsea'
],'All original preset choices remain available in the original order');

const labels={
 ru:['Статус','Обзор','Сеть','Интерфейсы','Службы','Монитор ресурсов','Диагностика'],
 en:['Status','Overview','Network','Interfaces','Services','Resource Monitor','Diagnostics'],
 zh:['状态','概览','网络','接口','服务','资源监视器','诊断']
};
const translation={en:{'Найти страницу':'Find a page','Ничего не найдено':'No results'},zh:{'Найти страницу':'查找页面','Ничего не найдено':'没有找到结果'}};
const widths=[320,360,390,540,768,899,900,1024,1280,1440,1920];
function markup(lang){
 return `<!doctype html><html lang="${lang}"><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><link rel="stylesheet" href="/nightfall/backgrounds/flat.css"><link rel="stylesheet" href="/nightfall/backgrounds/dots.css"><link rel="stylesheet" href="/nightfall/backgrounds/grid.css"><link rel="stylesheet" href="/nightfall/backgrounds/stars.css"><link rel="stylesheet" href="/nightfall/backgrounds/scenes.css"><link rel="stylesheet" href="/nightfall/backgrounds/aurora-waves.css"><link rel="stylesheet" href="/nightfall/backgrounds/mesh-drift-neon.css"><link rel="stylesheet" href="/nightfall/backgrounds/sunset-ocean.css"><link rel="stylesheet" href="/nightfall/backgrounds/rain-tod-weather.css"><link rel="stylesheet" href="/nightfall/backgrounds/garland-rainglass-forest.css"><link rel="stylesheet" href="/nightfall/backgrounds/fogmount-underwater-live.css"><link rel="stylesheet" href="/nightfall/cascade.css"><link rel="stylesheet" media="only screen and (max-device-width: 854px)" href="/nightfall/mobile.css"><script src="/nightfall/nightfall.js"></script></head><body class="nf-app" data-page="admin-status-overview"><header><a class="brand" href="/">Demo OpenWrt</a><label class="nf-find"><input type="search" id="nf-find" placeholder="Найти страницу" autocomplete="off" aria-label="Найти страницу"></label><ul id="topmenu" class="nav" style="display:none"></ul><div id="indicators" class="pull-right"></div><button type="button" class="nf-pers" aria-expanded="false"><span>Персонализация</span></button><button type="button" class="nf-burger" aria-label="Menu" aria-expanded="false" onclick="var o=document.body.classList.toggle('nf-nav-open');this.setAttribute('aria-expanded',o)"></button></header><main id="maincontent" class="container"><div id="nf-crumb" class="nf-crumb"></div><div id="tabmenu"></div><div id="view"><h2>Demo</h2><button id="outside">Outside</button><input id="typing" aria-label="Typing"><div class="cbi-section" style="min-height:1100px">Synthetic data</div></div></main><footer><ul id="modemenu" style="display:none"></ul></footer></body></html>`;
}
async function fixture(browser,{width=1280,mini=false,lang='ru',touch=false,preservePrefsOnNavigation=false,storageStress=null,longLabels=false,favoriteTestPages=false}={}){
 const ctx=await browser.newContext({viewport:{width,height:800},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
 const page=await ctx.newPage(),errors=[],destinations=[];
 page.setDefaultTimeout(5000);
 page.on('pageerror',e=>errors.push(String(e)));
 await ctx.route('**/*',r=>{
  const u=new URL(r.request().url());
  if(u.hostname!=='search.test')return r.abort();
  if(u.pathname==='/')return r.fulfill({contentType:'text/html; charset=utf-8',body:markup(lang)});
  if(u.pathname.startsWith('/cgi-bin/luci/admin/')){destinations.push(u.pathname);return r.fulfill({contentType:'text/html',body:markup(lang)});}
  if(u.pathname.endsWith('.json'))return r.fulfill({json:{}});
  if(!u.pathname.startsWith('/nightfall/')||u.pathname.includes('..'))return r.abort();
  const file=path.join(assets,u.pathname.slice('/nightfall/'.length));
  return fs.existsSync(file)&&fs.statSync(file).isFile()?r.fulfill({path:file}):r.abort();
 });
 await page.addInitScript(({mini,dict,preservePrefsOnNavigation,storageStress,longLabels})=>{
  const stressLabels={
   'Непрозрачность меню':'Independent opacity of the expanded navigation menu',
   'Непрозрачность карточек':'Independent opacity of all information cards',
   'Ширина развёрнутого меню':'Expanded navigation panel maximum horizontal dimensions',
   'Вид вкладок':'Independent appearance of navigation and monitor tabs',
   'Форма и подпись состояния':'Accessible non-colour shape and status description for all current resource indicators',
   'Моя панель':'My carefully selected favourite administration pages',
   'Дневной стиль':'Appearance for the selected daytime schedule',
   'Ночной стиль':'Appearance for the selected nighttime schedule'
  };
  window._=x=>(longLabels&&stressLabels[x])||dict[x]||x;
  String.prototype.format=function(...a){let i=0;return this.replace(/%[sd]/g,()=>a[i++]??'');};
  if(!preservePrefsOnNavigation||!localStorage.getItem('nightfall-prefs-v1')){
   localStorage.setItem('nightfall-prefs-v1',JSON.stringify({style:'glass',mode:'light',bg:'flat',navMini:mini,glass:'on',motion:false,updCheck:false}));
   localStorage.setItem('nightfall-prefs-t',String(Date.now()));
  }
  if(storageStress){
   const proto=Storage.prototype,get=proto.getItem,put=proto.setItem,remove=proto.removeItem;
   const telemetry=window.__nfStress={writes:[],reads:[],intervals:[],posts:[],storageEvents:[],rawRead:k=>get.call(localStorage,k)};
   window.addEventListener('storage',e=>telemetry.storageEvents.push(e.key));
   const fail=operation=>{if(storageStress==='denied')throw new DOMException('Storage unavailable','SecurityError');
    if(operation!=='read'&&storageStress==='quota')throw new DOMException('Quota exhausted','QuotaExceededError');
    if(storageStress==='throw')throw Error('Storage disabled');};
   proto.getItem=function(k){telemetry.reads.push(k);fail('read');return get.call(this,k);};
   proto.setItem=function(k,v){telemetry.writes.push(k);fail('write');return put.call(this,k,v);};
   proto.removeItem=function(k){telemetry.writes.push(k);fail('write');return remove.call(this,k);};
   const interval=window.setInterval.bind(window);window.setInterval=(cb,ms,...a)=>{telemetry.intervals.push(ms);return interval(cb,ms,...a);};
   const fetch=window.fetch.bind(window);window.fetch=(url,options)=>{if(options?.method==='POST')telemetry.posts.push(String(url));return fetch(url,options);};
  }
 },{mini,dict:translation[lang]||{},preservePrefsOnNavigation,storageStress,longLabels});
 async function start(){
  await page.goto('http://search.test/');
  await page.waitForFunction(()=>window.Nightfall&&document.querySelector('.nf-navbtn'));
  await page.evaluate(({source,titles,longLabels,favoriteTestPages})=>{
   const E=(tag,attrs,children)=>{if(Array.isArray(tag))return document.createDocumentFragment();let e=document.createElement(tag);for(const [k,v] of Object.entries(attrs||{}))e.setAttribute(k,v);if(Array.isArray(children))e.append(...children);return e;};
   const node=(name,title,children=[])=>({name,title,children});
   // The LuCI ui.menu.getChildren API exposes only authorized pages. A denied
   // page deliberately does not exist in this tree, nor in generated links.
   const tree=node('admin','LuCI',[node('status',titles[0],[node('overview',titles[1])]),node('network',titles[2],[node('interfaces',titles[3]),node('diagnostics',titles[6])]),node('services',titles[4],[node('monitor',titles[5]),...Array.from({length:28},(_,i)=>node('app'+i,longLabels&&i===27?'AuthorizedLongPageName'.repeat(10):'Demo '+String(i+1).padStart(2,'0'))),node('long','Demo '+('VeryLongPageName'.repeat(12)))])]);
   if(favoriteTestPages){tree.children[0].children.push(node('devices','Devices'));tree.children[1].children.push(node('routes','Routes'),node('firewall','Firewall'));}
   const L={env:{dispatchpath:['admin','status','overview']},url:(...a)=>'/cgi-bin/luci/'+a.join('/')};
   const menu=new Function('baseclass','ui','L','E','_',source)({extend:x=>x},{menu:{getChildren:t=>t.children||[]}},L,E,window._);
   const top=document.querySelector('#topmenu'),pill=top.querySelector('.nf-pill');top.replaceChildren(...(pill?[pill]:[]));
   menu.renderMainMenu(tree,'admin',0);menu.bindSearch();
  },{source:menuSource,titles:labels[lang],longLabels,favoriteTestPages});
 }
 await start();
 return {ctx,page,errors,destinations,start};
}
async function run(browser){
 const panelSel='#nf-search-panel',inputSel='#nf-search-query',triggerSel='.nf-search-trigger';
 async function open(p,action='hotkey'){
  if(action==='hotkey')await p.keyboard.press('Control+k');
  else if(action==='meta')await p.keyboard.press('Meta+k');
  else if(action==='tap')await p.locator('#nf-find').tap();
  else await p.locator(triggerSel).click();
  await p.locator(panelSel).waitFor();
  assert(await p.locator(inputSel).evaluate(e=>e===document.activeElement),'Visible search input receives focus');
 }
 async function closed(p){await p.locator(panelSel).waitFor({state:'hidden'});}
 const options=p=>p.locator(panelSel).getByRole('option');
 async function checkGeometry(p,desc,overflow){
  const g=await p.locator(panelSel).evaluate(e=>{
   const rect=x=>{const r=x.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
   const r=rect(e),input=e.querySelector('#nf-search-query'),list=e.querySelector('#nf-search-results'),first=list.querySelector('[role=option]');
   const hit=x=>{if(!x)return false;const b=rect(x),y=Math.max(0,b.top)+Math.min(b.height/2,Math.max(1,innerHeight-b.top-1));return x.contains(document.elementFromPoint(b.left+b.width/2,y));};
   const style=getComputedStyle(e),tab=document.querySelector('#nf-tabbar');
   return {r,viewport:[innerWidth,innerHeight],overflow:document.documentElement.scrollWidth,input:hit(input),first:hit(first),listOverflow:list.scrollWidth-list.clientWidth,
    bg:style.backgroundColor,blur:style.backdropFilter||style.webkitBackdropFilter||'none',shadow:style.boxShadow,border:style.borderStyle,
    styleName:document.documentElement.getAttribute('data-nf-style')||'',dark:document.documentElement.getAttribute('data-darkmode'),
    visibleTab:tab&&tab.getClientRects().length?rect(tab):null};
  });
  const msg=desc+' '+JSON.stringify(g);
  assert(g.r.left>=-1&&g.r.top>=-1&&g.r.right<=g.viewport[0]+1&&g.r.bottom<=g.viewport[1]+1&&g.r.width>0&&g.r.height>0,msg);
  assert(g.input&&g.first,msg+' — input/result must be hittable');
  assert(g.listOverflow<=1,msg+' — no horizontal list overflow');
  assert(g.overflow<=Math.max(overflow,g.viewport[0])+1,msg+' — no new viewport overflow');
  assert(g.shadow!=='none'||g.border!=='none',msg+' — panel must have a visual boundary');return g;
 }
 // Real viewport and keyboard. Hold only RAF during a resize so that a user
 // shortcut can arrive before a slow browser has processed the new layout.
 // Resolve real animation frames rather than sleeping or ignoring focus errors.
 async function holdLayout(p){
  await p.evaluate(()=>{
   const raf=window.requestAnimationFrame.bind(window),caf=window.cancelAnimationFrame.bind(window);
   const callbacks=new Map();let ticket=0;
   window.requestAnimationFrame=cb=>{const n=--ticket;callbacks.set(n,cb);return n;};
   window.cancelAnimationFrame=n=>{if(!callbacks.delete(n))caf(n);};
   window.__nfReleaseLayout=()=>{window.requestAnimationFrame=raf;window.cancelAnimationFrame=caf;
    for(const cb of callbacks.values())raf(cb);
    delete window.__nfReleaseLayout;return new Promise(done=>raf(()=>raf(done)));};
  });
 }
 async function resizeChecks(){
  for(const [from,to,mini] of [[390,1280,true],[1280,390,true],[390,1280,false]]){
   const f=await fixture(browser,{width:from,mini}),p=f.page;try{
    if(from<900)await p.locator('.nf-burger').click();
    await open(p);await holdLayout(p);await p.setViewportSize({width:to,height:800});
    await p.keyboard.press('Control+k');await p.evaluate(()=>window.__nfReleaseLayout());
    const full=to>=900&&!mini;const id=full?'nf-find':'nf-search-query';
    assert.deepEqual(await p.evaluate(()=>({hidden:document.querySelector('#nf-search-panel').hidden,id:document.activeElement?.id})),
     {hidden:full,id},'Ctrl+K before the resize frame must honor the new mode '+from+'→'+to+' mini='+mini);
    if(!full){await p.locator(inputSel).fill('Demo');await checkGeometry(p,'resized search',await p.evaluate(()=>document.documentElement.scrollWidth));await p.keyboard.press('Escape');await closed(p);}
    assert.deepEqual(f.errors,[]);
   }finally{await f.ctx.close();}
  }
  // No mocked frames here: WebKit can deliver a cached MediaQueryList's
  // change event after the shortcut even though a fresh CSS query is current.
  {const f=await fixture(browser,{width:1280,mini:true}),p=f.page;try{
   await open(p);
   for(let turn=0;turn<16;turn++){
    const width=turn%2===0?390:1280;
    await p.setViewportSize({width,height:800});await p.keyboard.press('Control+k');
    await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    assert.deepEqual(await p.evaluate(()=>({hidden:document.querySelector('#nf-search-panel').hidden,id:document.activeElement?.id})),
     {hidden:false,id:'nf-search-query'},'Shortcut must survive the viewport media transition '+turn+' at '+width);
    if(turn%4===0){await p.keyboard.press('Escape');await closed(p);}
   }
   assert.deepEqual(f.errors,[]);
  }finally{await f.ctx.close();}}
  // With no new open request the old mobile dialog must close and a usable
  // desktop rail control must receive focus before a new Ctrl+K opens it again.
  const f=await fixture(browser,{width:390,mini:true}),p=f.page;try{
   await p.locator('.nf-burger').click();await open(p);await p.setViewportSize({width:1280,height:800});await closed(p);
   await p.waitForFunction(()=>document.activeElement===document.querySelector('.nf-search-trigger'));
   await open(p);await p.keyboard.press('Escape');await closed(p);assert.deepEqual(f.errors,[]);
  }finally{await f.ctx.close();}
 }
 async function viceCoast(){
  for(const [width,touch] of [[1280,false],[390,true]]){
   const f=await fixture(browser,{width,touch,preservePrefsOnNavigation:true}),p=f.page;
   try {
    if(touch)await p.locator('.nf-burger').click();
    await p.locator('header .nf-pers-main').click();await p.locator('.nf-pop.open').waitFor();
    const preset=p.locator('.nf-presets[aria-label="Стиль"]').getByRole('button',{name:'Южный берег',exact:true});
    assert.equal(await preset.count(),1);
    await preset.click();
    assert.deepEqual(await p.evaluate(()=>{const q=Nightfall.prefs();return [q.preset,q.style,q.bg];}),['vicecoast','glass','vicecoast']);
    await p.waitForFunction(()=>getComputedStyle(document.body).backgroundImage.includes('vicecoast.webp'));
    const img=await p.evaluate(async()=>{const im=new Image();im.src='/nightfall/backgrounds/vicecoast.webp';await im.decode();return [im.naturalWidth,im.naturalHeight]});
    assert.deepEqual(img,[1488,840],'The bundled illustration decodes locally');
    await p.keyboard.press('Escape');
    await p.locator('.nf-pop.open').waitFor({state:'hidden'});
    if(touch&&await p.locator('.nf-burger').getAttribute('aria-expanded')==='true')await p.locator('.nf-burger').click();
    // A scheduled style must update the palette without replacing the saved theme or login.
    const states=await p.evaluate(()=>{
     const nf=window.Nightfall,root=document.documentElement;
     nf.set('loginBg','vicecoast');
     nf.set('schedule',true);
     return ['materialglass','material','win11','vicecoast'].map(id=>{
      nf.set('uiDayPreset',id);
      nf.set('uiNightPreset',id);
      return [root.dataset.nfBg,root.dataset.nfMaterial,root.dataset.mdVariant,
       !!root.style.getPropertyValue('--md-primary'),root.dataset.nfLoginBg,nf.prefs().preset];
     });
    });
    assert.deepEqual(states,[
     ['material','on','glass',true,'vicecoast','vicecoast'],
     ['material','on','solid',true,'vicecoast','vicecoast'],
     ['mica','off','solid',false,'vicecoast','vicecoast'],
     ['vicecoast','off','solid',false,'vicecoast','vicecoast']
    ]);
    await p.evaluate(()=>Nightfall.set('schedule',false));
    assert.equal(await p.locator('html').getAttribute('data-nf-bg'),'vicecoast');
    for(const mode of ['dark','light'])for(const [glass,tone] of [['on','auto'],['on','light'],['on','dark'],['off','auto']]){
     await p.evaluate(({mode,glass,tone})=>{Nightfall.set('mode',mode);Nightfall.set('glass',glass);Nightfall.set('glassTone',tone);},{mode,glass,tone});
     const card=p.locator('#view .cbi-section').first();
     const on=glass==='on';
     await p.waitForFunction(({on})=>{
      const s=getComputedStyle(document.querySelector('#view .cbi-section'));
      return on?s.backdropFilter.includes('blur('): s.backdropFilter==='none'&&!/^rgba/.test(s.backgroundColor);
     },{on});
     const content=await card.evaluate(e=>{
      const s=getComputedStyle(e),canvas=document.createElement('canvas'),g=canvas.getContext('2d',{willReadFrequently:true});
      const rgba=c=>{g.clearRect(0,0,1,1);g.fillStyle=c;g.fillRect(0,0,1,1);return Array.from(g.getImageData(0,0,1,1).data);};
      const lum=c=>c.slice(0,3).reduce((a,v,i)=>{const t=v/255;return a+[.2126,.7152,.0722][i]*(t<=.04045?t/12.92:((t+.055)/1.055)**2.4);},0);
      const bg=rgba(s.backgroundColor),fg=rgba(s.color);const y=lum(bg.map((v,i)=>i===3?255:v*bg[3]/255+(lum(fg)>.5?255:0)*(1-bg[3]/255))),z=lum(fg);
      return {alpha:bg[3],contrast:(Math.max(y,z)+.05)/(Math.min(y,z)+.05),width:document.documentElement.scrollWidth,viewport:innerWidth};
     });
     assert.equal(content.alpha===255,!on,JSON.stringify({width,mode,glass,tone,content}));
     assert(content.width<=content.viewport+1,JSON.stringify({width,mode,glass,tone,content}));
     // Forced tones have the existing contrast rules; the coastal automatic tone must remain readable.
     if(tone==='auto')assert(content.contrast>=4.5,JSON.stringify({width,mode,glass,tone,content}));
    }
    await p.evaluate(()=>{Nightfall.set('glass','on');Nightfall.set('glassTone','auto');Nightfall.set('bg','snow');});
    assert.equal(await p.locator('html').getAttribute('data-nf-bg'),'snow');
    assert(!(await p.evaluate(()=>getComputedStyle(document.body).backgroundImage)).includes('vicecoast.webp'));
    await p.evaluate(()=>Nightfall.set('bg','summer'));
    assert.equal(await p.locator('html').getAttribute('data-nf-bg'),'summer');
    assert(!(await p.evaluate(()=>getComputedStyle(document.body).backgroundImage)).includes('vicecoast.webp'));
    if(!touch){
     await p.locator('header .nf-pers-main').click();await p.locator('.nf-pop.open').waitFor();
     await p.locator('.nf-pop .nf-tabs').getByRole('tab',{name:'Вид',exact:true}).click();
     await p.locator('.nf-pop .nf-bg-search').fill('Южный берег');
     await p.locator('.nf-bg-card[data-bg="vicecoast"]').click();
     assert.equal(await p.evaluate(()=>Nightfall.prefs().bg),'vicecoast');
     await p.keyboard.press('Escape');
     await p.reload();await p.waitForFunction(()=>window.Nightfall);
     assert.equal(await p.locator('html').getAttribute('data-nf-bg'),'vicecoast');
    }
    assert.deepEqual(f.errors,[]);
   }finally{await f.ctx.close();}
  }
  console.log('Vice Coast: real preset selection, local wallpaper, 16 material/viewport states, tones, contrast, seasons and persistence passed');
 }
 if(process.env.NF_TEST_VICE_ONLY==='1'){await viceCoast();return;}
 await viceCoast();
 if(process.env.NF_TEST_SEARCH_RESIZE_ONLY==='1'){await resizeChecks();console.log('Navigation search resize + focus handoff OK');return;}
 // Original expanded desktop affordance still filters real rendered category links.
 {const f=await fixture(browser);const p=f.page;try{
 const original=p.locator('#nf-find');
 await original.fill('  МОНИТОР РЕСУРСОВ  ');
 assert(await p.locator('#topmenu a[href$="/services/monitor"]').isVisible(),'Existing expanded menu filter still works');
 assert(!await p.locator('#topmenu a[href$="/network/interfaces"]').isVisible());
 await original.fill('no-such-page-42');
 assert(await p.locator('#topmenu .nf-nores').isVisible());
 await original.fill('');
 assert(!await p.locator('#topmenu .nf-nores').isVisible());
 await original.fill('Интерфейсы');await original.press('Escape');
 assert.equal(await original.inputValue(),'');
 assert.deepEqual(f.errors,[]);
 }finally{await f.ctx.close();}}
 // Real mini desktop keyboard, pointer, clear, no results and navigation.
 {const f=await fixture(browser,{mini:true});const p=f.page;try{
 const input=p.locator(inputSel),outside=p.locator('#outside');
 await outside.focus();await open(p);
 assert(await p.locator(panelSel).getByRole('combobox').count()===1);
 assert(await p.locator(panelSel).getByRole('listbox').count()===1);
 await input.fill('  СЛУЖБЫ  ');
 assert(await options(p).count()>=2,'Category search returns its accessible pages');
 // Search lives under body. A forced glass tone must change its ink as well as its fill.
 const mismatches=await p.evaluate(()=>{
  const root=document.documentElement, keys=['data-nf-style','data-nf-glass','data-nf-gtone','data-darkmode'];
  const old=keys.map(k=>root.getAttribute(k)),bad=[];
  try {
   for(const tone of ['light','dark']){
    Object.assign(root.dataset,{nfStyle:'glass',nfGlass:'on',nfGtone:tone,darkmode:String(tone==='light')});
    for(const sel of ['#nf-search-title','#nf-search-query','.nf-search-option']){
     const ink=getComputedStyle(document.querySelector(sel)).color;
     if(ink!==(tone==='dark'?'rgb(242, 244, 248)':'rgb(20, 23, 31)'))bad.push([tone,sel,ink]);
    }
   }
  }finally{keys.forEach((k,i)=>old[i]==null?root.removeAttribute(k):root.setAttribute(k,old[i]));}
  return bad;
 });
 assert.deepEqual(mismatches,[],'Forced glass tones must also apply to search text');
 await input.fill('denied-private-page-123');
 assert(await p.locator('.nf-search-empty').isVisible());assert.equal(await options(p).count(),0);assert.equal(await p.locator('.nf-search-count').textContent(),'Найдено: 0');
 await input.press('Enter');assert.deepEqual(f.destinations,[]);
 await p.locator('.nf-search-clear').click();assert.equal(await input.inputValue(),'');
 await input.fill('Demo');assert(await options(p).count()>=8);
 // A long unbroken title must fit without leaking outside even on a narrow panel.
 await input.fill('VeryLongPageName');assert.equal(await options(p).count(),1);
 await checkGeometry(p,'mini long title',await p.evaluate(()=>document.documentElement.scrollWidth));
 await input.press('Escape');await closed(p);
 assert(await outside.evaluate(e=>e===document.activeElement)||await p.locator(triggerSel).evaluate(e=>e===document.activeElement),'Escape restores a visible opener');
 await p.locator('#typing').focus();await p.keyboard.press('/');assert.equal(await p.locator('#typing').inputValue(),'/');await p.keyboard.press('Control+k');await closed(p);
 await outside.focus();await p.keyboard.press('/');await p.locator(panelSel).waitFor();await input.press('Escape');await closed(p);
 await outside.focus();await open(p,'meta');await input.fill('Demo 0');
 await input.press('ArrowDown');
 const active1=await input.getAttribute('aria-activedescendant');
 await input.press('ArrowDown');const active2=await input.getAttribute('aria-activedescendant');
 assert(active1&&active2&&active1!==active2,'ArrowDown moves the active option');
 assert.equal(await p.locator(panelSel+' [role=option][aria-selected=true]').count(),1);
 await input.press('ArrowUp');assert.equal(await input.getAttribute('aria-activedescendant'),active1);
 const selected=await p.locator(panelSel+' [role=option][aria-selected=true]').evaluate(e=>{const a=e.closest('a')||e.querySelector('a');if(a)return a.getAttribute('href');const m=e.textContent.match(/Demo (\d+)/);return m?'/cgi-bin/luci/admin/services/app'+(Number(m[1])-1):null;});assert(selected,'Selected row identifies the real destination');
 await Promise.all([p.waitForURL(/\/cgi-bin\/luci\/admin\/services\/app\d+$/),input.press('Enter')]);
 assert.equal(f.destinations.length,1);assert.equal(f.destinations[0],selected);
 await f.start();await open(p,'click');await input.fill('Интерфейсы');
 await Promise.all([p.waitForURL('**/admin/network/interfaces'),options(p).first().click()]);
 assert.equal(f.destinations.at(-1),'/cgi-bin/luci/admin/network/interfaces');
 assert.deepEqual(f.errors,[]);
 }finally{await f.ctx.close();}}
 // Selected and hovered menu entries must also delegate ink to the user's
 // contrast palette, not just the unselected network entry in the regular matrix.
 {const f=await fixture(browser,{mini:true}),p=f.page;try{
  await p.emulateMedia({forcedColors:'active'});
  if(await p.evaluate(()=>matchMedia('(forced-colors:active)').matches)){
   for(const style of ['','glass','mac']){
    await p.evaluate(s=>Nightfall.set('style',s),style);
    await p.locator('#topmenu>li[data-name="network"]>a').hover();
    const wrong=await p.evaluate(()=>{
     const reference=document.createElement('span');reference.style.cssText='color:ButtonText;forced-color-adjust:none';
     document.body.append(reference);try{const expected=getComputedStyle(reference).color;
      const links=Array.from(document.querySelectorAll('#topmenu>li[data-name]>a'));
      if(!links.some(a=>a.parentElement.classList.contains('active')))return ['missing active category'];
      return links.filter(a=>getComputedStyle(a,'::before').backgroundColor!==expected).map(a=>a.parentElement.dataset.name);
     }finally{reference.remove();}
    });
    assert.deepEqual(wrong,[],'Forced colours in navigation: '+style);
   }
  }
 }finally{await f.ctx.close();}}
 // Do not steal Ctrl+K inside an existing real Nightfall personalization dialog.
 {const f=await fixture(browser,{mini:true});const p=f.page;try{
  await p.locator('header .nf-pers-main').click();await p.locator('.nf-pop.open').waitFor();
  await p.keyboard.press('Control+k');await closed(p);assert(await p.locator('.nf-pop.open').isVisible());
  await p.keyboard.press('Escape');await p.locator('.nf-pop.open').waitFor({state:'hidden'});await open(p);
  await p.keyboard.press('Escape');await closed(p);assert.deepEqual(f.errors,[]);
 }finally{await f.ctx.close();}}
 // Mobile uses touch on actual drawer search, never an artificially forced hidden input.
 for(const lang of ['ru','en','zh']){const f=await fixture(browser,{width:320,lang,touch:true});const p=f.page;try{
 const legacy=p.locator('#nf-find'),input=p.locator(inputSel),burger=p.locator('.nf-burger');
 assert(!await legacy.isVisible());
 await p.keyboard.press('Control+k');await p.locator(panelSel).waitFor();
 await input.press('Escape');await closed(p);assert(!await legacy.isVisible());assert(await burger.evaluate(e=>e===document.activeElement));
 await burger.tap();
 await open(p,'tap');
 await input.fill(labels[lang][3].toUpperCase());
 assert.equal(await options(p).count(),1);
 await checkGeometry(p,'mobile long translated title',await p.evaluate(()=>document.documentElement.scrollWidth));
 await p.locator('.nf-search-close').tap();await closed(p);
 assert(await legacy.isVisible());assert(await legacy.evaluate(e=>e===document.activeElement));
 await open(p,'tap');await input.fill(labels[lang][3]);
 await Promise.all([p.waitForURL('**/admin/network/interfaces'),options(p).first().tap()]);
 assert.equal(f.destinations.at(-1),'/cgi-bin/luci/admin/network/interfaces');
 assert.deepEqual(f.errors,[]);
 }finally{await f.ctx.close();}}
 // State matrix: one real opening at every width, then production preference
 // reload as used for another browser tab, preserving actual preset semantics.
 // 33 presets x 11 widths (320–1920px) x two modes x material on/off = 1452 states.
 // The E2E cases are separate; a real open at every width is mandatory.
 let states=0;
 for(const width of widths){const f=await fixture(browser,{width,mini:true,touch:width<768});const p=f.page;try{
 const overflow=await p.evaluate(()=>document.documentElement.scrollWidth);
 await open(p);await p.locator(inputSel).fill('Demo');
 for(const [id,,config] of presets)for(const mode of ['light','dark'])for(const glass of ['on','off']){
  await p.evaluate(({id,config,glass,mode})=>{
   const key='nightfall-prefs-v1';
   localStorage.setItem(key,JSON.stringify({style:'',mode:'light',bg:'flat',cusOn:false,cusBg:'',cusCard:'',cusText:'',cusFont:'',cusRadius:0,cusShadow:'',...config,preset:id,mode,glass,navMini:true,motion:false,updCheck:false}));
   localStorage.setItem('nightfall-prefs-t',String(Date.now()));
   dispatchEvent(new StorageEvent('storage',{key}));
  },{id,config,glass,mode});
  assert.equal(await p.locator('html').getAttribute('data-nf-glass'),glass,'Production preference reload applies material');
  const cell=await checkGeometry(p,'preset '+id+' / '+mode+' / '+glass+' / '+width,overflow);
  assert.equal(cell.dark,String(mode==='dark'),'Production preference reload applies '+mode);
  const usesBlur=glass==='on'&&(['glass','mac'].includes(cell.styleName)||config.materialGlass===true);
  assert.equal(await p.locator('html').getAttribute('data-nf-material'),config.materialMode?'on':'off','Material family marker for '+id);
  if(config.materialMode)assert.equal(await p.locator('html').getAttribute('data-md-variant'),config.materialGlass?'glass':'solid','Material variant for '+id);
  assert.equal(/blur\([1-9]/.test(cell.blur),usesBlur,'Panel blur for '+[id,mode,glass,width,cell.styleName,cell.blur].join(' / '));
  // A collapsed menu still identifies core categories when a preset changes.
  // Read the painted mask/tile of the rendered menu link, not just the root setting.
  if((width===320||width===1280)&&glass==='on'){
   const icon=await p.locator('#topmenu>li[data-name="network"]>a').evaluate(e=>{
    const s=getComputedStyle(e,'::before');
    return {mask:s.maskImage||s.webkitMaskImage,tile:s.backgroundImage,
     outline:s.getPropertyValue('--nf-glyph-ink').trim(),fluent:s.getPropertyValue('--nf-fluent-ink').trim()};
   });
   assert.equal(cell.styleName,config.style||'','Expected base for '+id);
   if(cell.styleName==='mac')assert(icon.tile.includes('data:image/svg+xml')&&icon.mask==='none','macOS tile: '+id);
   else {
    assert(icon.mask.includes('data:image/svg+xml'),'Visible glyph mask: '+id);
    if(config.materialMode)assert(decodeURIComponent(icon.mask).includes('M3 12h18M12 3c3.4'),'Expected Material network glyph: '+id);
    else assert(cell.styleName==='glass'?icon.outline:icon.fluent,'Expected icon family: '+id);
   }
  }
  states++;
 }
 await p.locator(inputSel).fill('Demo');
 const list=p.locator('#nf-search-results');
 const scrollable=await list.evaluate(e=>e.scrollHeight>e.clientHeight+1);
 if(scrollable&&width>=768){
  await list.hover();await p.mouse.wheel(0,500);
  await p.waitForFunction(()=>document.querySelector('#nf-search-results').scrollTop>0);
 }
 await p.locator(inputSel).fill('VeryLongPageName');await checkGeometry(p,'long '+width,overflow);
 await p.locator(inputSel).press('Escape');await closed(p);
 assert.deepEqual(f.destinations,[]);assert.deepEqual(f.errors,[]);
 }finally{await f.ctx.close();}}
 await resizeChecks();
 if(process.env.NF_TEST_SEARCH_PIXELS==='1')for(const width of [320,1280]){
  const f=await fixture(browser,{width,mini:true,touch:width===320}),p=f.page,dlg=p.locator(panelSel);
  try{
   await open(p);await dlg.evaluate(e=>{
    const ref=document.createElement('div');ref.id='nf-search-optical-reference';
    ref.style.cssText='pointer-events:none;position:fixed;inset:0;background:repeating-linear-gradient(90deg,black 0 16px,white 16px 32px);z-index:'+(Number(getComputedStyle(e).zIndex)-1);
    e.before(ref);
   });
   // The synthetic stripes are behind the actual panel. Only change the filter
   // between measurements, not its opacity, its fill, the scene or the viewport.
   async function range(){
    const b=await dlg.boundingBox(),x=Math.floor(b.x+b.width/2-48),y=Math.floor(b.y+8);
    const png=(await p.screenshot({clip:{x,y,width:96,height:1},scale:'css'})).toString('base64');
    return p.evaluate(async data=>{const im=new Image();im.src='data:image/png;base64,'+data;await im.decode();const cv=document.createElement('canvas');cv.width=96;cv.height=1;const g=cv.getContext('2d');g.drawImage(im,0,0);const r=g.getImageData(0,0,96,1).data.filter((_,i)=>i%4===0);return Math.max(...r)-Math.min(...r);},png);
   }
   const blurred=await range();
   await dlg.evaluate(e=>{e.style.setProperty('-webkit-backdrop-filter','none','important');e.style.setProperty('backdrop-filter','none','important');});
   const raw=await range();assert(raw>35&&blurred<raw/3,'Search panel pixel proof: '+JSON.stringify({width,blurred,raw}));
   console.log('Actual search panel pixel proof: '+JSON.stringify({width,blurred,raw}));
  }finally{await f.ctx.close();}
 }
 console.log('Navigation search: expanded desktop, collapsed keyboard/click, touch drawer RU/EN/ZH, '+states+' preset/material/width states, geometry, keyboard, navigation and resize OK');
}
if(require.main===module)(async()=>{const engine=process.env.NF_TEST_ENGINE||'chromium';assert(['chromium','webkit'].includes(engine),'Unknown navigation test engine');const browser=await ({chromium,webkit})[engine].launch(process.env.NF_TEST_BROWSER_EXEC?{executablePath:process.env.NF_TEST_BROWSER_EXEC}:{});try{await run(browser);}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
module.exports=run;
module.exports.fixture=fixture; // Share the genuine ACL-filtered LuCI shell with additive preference regressions.
