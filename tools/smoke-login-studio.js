'use strict';
const {chromium,webkit}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'../luci-theme-nightfall/htdocs/luci-static'),assets=root+'/nightfall', raw=fs.readFileSync(root+'/resources/view/nightfall/login.js','utf8').replace(/^'require[^\n]*\n/gm,'');
const P={style:'glass',mode:'light',glass:'on',motion:true,liteAuto:false,constLogin:true,constKind:'net',loginClock:true,loginInfo:true,loginBg:'mica',loginCells:['net','up','fw']};
const h=(policy,theme,admin)=>`<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><script src="/nightfall/nightfall.js"></script>${fs.readdirSync(assets+'/backgrounds').filter(x=>x.endsWith('.css')).map(x=>'<link rel="stylesheet" href="/nightfall/backgrounds/'+x+'">').join('')}<link rel="stylesheet" href="/nightfall/cascade.css"></head><body class="nf-blank lang_ru"><section hidden><form method="post" class="cbi-map"><div class="cbi-section"><div class="cbi-section-node"><div class="cbi-value"><label class="cbi-value-title" for="luci_username">Имя пользователя</label><div class="cbi-value-field"><input name="luci_username" id="luci_username" type="text" autocomplete="username" value="root"></div></div><div class="cbi-value"><label class="cbi-value-title" for="luci_password">Пароль</label><div class="cbi-value-field"><input name="luci_password" id="luci_password" type="password" autocomplete="current-password"></div></div></div></div></form><hr><button class="btn cbi-button-positive important">Войти</button></section><div id="view" data-login-policy="${policy}" data-login-defaults="${JSON.stringify(admin||{}).replace(/&/g,'&amp;').replace(/"/g,'&quot;')}" data-local="${policy==='off'?0:1}" ${policy==='off'?'':'data-host="Demo" data-model="Test" data-net="up" data-ms="14" data-up="187200" data-rel="25.12" data-temp="57" data-cpu="16" data-mem="33" data-rx="6000000" data-tx="925000" data-spd="48" data-cl="4"'}></div><div id="modal_overlay"></div></body></html>`;
async function native(p,policy,tone,initial,admin,preset={},fault={}){
 const errors=[],calls=[];p.on('pageerror',e=>errors.push(String(e)));
 await p.addInitScript(({P,initial,fault})=>{String.prototype.format ||=function(...args){let i=0;return this.replace(/%[sdif%]/g,x=>x==='%%'?'%':String(args[i++]??''))};if(!localStorage.getItem('nightfall-prefs-v1')){localStorage.setItem('nightfall-prefs-v1',JSON.stringify(P));localStorage.setItem('nightfall-prefs-t',String(Date.now()));}if(initial)localStorage.setItem('nightfall-login-local-v1',JSON.stringify(initial));window.__qaStorage=window.localStorage;if(fault.sharedRaw!==undefined)localStorage.setItem('nightfall-prefs-v1',fault.sharedRaw);if(fault.localRaw!==undefined)localStorage.setItem('nightfall-login-local-v1',fault.localRaw);if(fault.storage==='denied')Object.defineProperty(window,'localStorage',{configurable:true,get(){throw new DOMException('Denied','SecurityError')}});else if(fault.storage==='quota')Storage.prototype.setItem=function(){throw new DOMException('Full','QuotaExceededError')};},{P:{...P,...preset,mode:tone},initial,fault});
 await p.route('**/*',r=>{const u=new URL(r.request().url());calls.push([r.request().method(),u.pathname]);if(u.origin!=='http://nf-login.test')return r.abort();if(u.pathname==='/page'){let html=h(policy,tone,admin).replace('<html lang="ru">','<html lang="'+(fault.lang||'ru')+'">');if(fault.adminRaw!==undefined)html=html.replace(/data-login-defaults="[^"]*"/,'data-login-defaults="'+fault.adminRaw.replace(/&/g,'&amp;').replace(/"/g,'&quot;')+'"');return r.fulfill({contentType:'text/html; charset=utf-8',body:html});}if(fault.offline&&u.pathname.endsWith('.json'))return r.abort();if(fault.remoteRaw!==undefined&&u.pathname.endsWith('/prefs.json'))return r.fulfill({contentType:'application/json',body:fault.remoteRaw});if(u.pathname.startsWith('/nightfall/')){const f=path.resolve(assets,u.pathname.slice(11));if(f.startsWith(assets+'/')&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});}return r.fulfill({status:404,body:''});});
 await p.goto('http://nf-login.test/page');await p.evaluate(()=>{window._=s=>({'Authorization Required':'Требуется авторизация','Show password':'Показать пароль'}[s]||s);});
 await p.evaluate(source=>{const E=(tag,attrs={},children=[])=>{const a=document.createElement(tag);for(const[k,v]of Object.entries(attrs)){if(k==='click')a.onclick=v;else if(k==='hidden')a.hidden=true;else a.setAttribute(k,v)};(Array.isArray(children)?children:[children]).forEach(x=>a.append(x));return a;};const ui={showModal(title,nodes,k){const m=E('div',{class:'modal '+k},[E('h4',{},title),...nodes]);document.querySelector('#modal_overlay').append(m);document.body.classList.add('modal-overlay-active');return m;}};new Function('E','ui','view','_',source)(E,ui,{extend:x=>x},window._).render();document.querySelector('form').addEventListener('submit',ev=>{ev.preventDefault();window.__submitted=true;});window.__form=document.querySelector('form');window.__pw=document.querySelector('#luci_password');},raw);
 await p.locator('.nf-ls-gear').waitFor();return {errors,calls};
}


// Corrupt legacy storage must not make the pre-auth settings gear unusable.
// Adversity fixtures never contact a real router or submit real credentials.
async function verifyLoginAdversity(b,engine){
 const shared=cells=>JSON.stringify({...P,loginCells:cells}),defaults=['Интернет','Работает','Прошивка'],empty='— пусто —';
 const cases=[
  ['non-array',{sharedRaw:shared({bad:true})},defaults,['net','mem','fw']],
  ['short',{sharedRaw:shared(['cpu'])},['Процессор',empty,empty],['cpu','mem','none']],
  ['overflow/wrong types',{sharedRaw:shared(['net',42,'fw','cpu'])},['Интернет',empty,'Прошивка'],['net','mem','fw']],
  ['duplicates',{sharedRaw:shared(['cpu','cpu','net'])},['Процессор','Процессор','Интернет'],['cpu','mem','net']],
  ['corrupt JSON',{sharedRaw:'{bad',localRaw:'{bad',adminRaw:'{bad',remoteRaw:'{bad'},defaults,['net','mem','fw']],
  ['invalid local/global',{localRaw:JSON.stringify({layout:'invalid',style:'invalid',loginCells:['net','x','fw'],photoBlur:100,title:'x'.repeat(41),clockFace:{}}),offline:true},defaults,['net','mem','fw']],
  ['storage denied',{storage:'denied',offline:true},defaults,null],
  ['storage quota',{storage:'quota',offline:true},defaults,null],
  ['long English',{lang:'en',offline:true},null,null],['long Chinese',{lang:'zh-cn',offline:true},null,null]
 ];
 for(const [id,fault,labels,edited] of cases){const p=await b.newPage({viewport:{width:320,height:760},isMobile:true,hasTouch:true});try{
  const admin={title:'界'.repeat(40),welcome:'W'.repeat(70),layout:'invalid',clockFace:'x',loginCells:{bad:1}}, {errors,calls}=await native(p,'lan','light',null,admin,{},fault);
  const before=await p.evaluate(()=>[window.__qaStorage.getItem('nightfall-prefs-v1'),window.__qaStorage.getItem('nightfall-login-local-v1')]);
  assert.equal(await p.locator('html').getAttribute('data-nf-ls-layout'),'stock');await p.locator('.nf-ls-gear').click();assert(await p.locator('.nf-ls-dialog').isVisible(),id);assert.equal(await p.locator('.nf-ls-cell').count(),3,id);
  assert.deepEqual(await p.evaluate(()=>[window.__qaStorage.getItem('nightfall-prefs-v1'),window.__qaStorage.getItem('nightfall-login-local-v1')]),before,'opening gear must not rewrite persisted prefs');
  if(labels)assert.deepEqual(await p.locator('.nf-ls-cell>button>span').allTextContents(),labels,id);
  if(edited){const cell=p.locator('.nf-ls-cell').nth(1).locator('button').first();await cell.click();await p.locator('.nf-ls-list [role=option]').filter({hasText:'Память'}).click();assert.deepEqual(await p.evaluate(()=>JSON.parse(window.__qaStorage.getItem('nightfall-login-local-v1')).loginCells),edited,id);}
  // The actual localized option, not a direct state injection, changes layout.
  await p.locator('.nf-ls-options').nth(1).locator('button').nth(1).click();
  if(fault.storage){assert(await p.locator('.nf-ls-store-status').isVisible());assert.match(await p.locator('.nf-ls-store-status').innerText(),/только на этой странице/);assert.equal(await p.evaluate(()=>window.__qaStorage.getItem('nightfall-login-local-v1')),before[1]);}
  const dialog=await p.locator('.nf-ls-dialog').evaluate(x=>({w:x.clientWidth,s:x.scrollWidth}));assert(dialog.s<=dialog.w+1,JSON.stringify({id,dialog}));
  await p.locator('.nf-ls-close').click();const z=await p.evaluate(()=>{const m=document.querySelector('.modal.login');return {w:m.clientWidth,scroll:m.scrollWidth,doc:document.documentElement.scrollWidth-innerWidth,layout:document.documentElement.dataset.nfLsLayout,title:m.querySelector('h4').textContent,welcome:m.querySelector('.nf-ls-welcome').textContent,form:window.__form===document.querySelector('form')&&window.__pw===document.querySelector('#luci_password')};});
  assert(z.layout==='wide'&&z.scroll<=z.w+1&&z.doc<=1&&z.form,JSON.stringify({id,z}));if(fault.adminRaw===undefined){assert.equal(z.title,admin.title);assert.equal(z.welcome,admin.welcome);}
  await p.locator('#luci_username').fill('fixture');await p.locator('#luci_password').fill('fixture-secret');await p.locator('button.important').click();assert(await p.evaluate(()=>window.__submitted));assert(!(await p.evaluate(()=>JSON.stringify(Object.entries(window.__qaStorage)))).includes('fixture-secret'));
  assert.equal(await p.evaluate(()=>window.__qaStorage.getItem('nightfall-prefs-v1')),before[0],id);assert(!calls.some(c=>c[0]==='POST'));assert.deepEqual(errors,[],id);
 }finally{await p.close();}}
 // The renderer's real canvas must stop drawing during an injected hidden-page
 // state and resume after the page is shown; the browser's real reduced-motion
 // media updates must then remove and recreate the canvas.
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});try{const {errors}=await native(p,'lan','light',null,{});await p.locator('#nf-const').waitFor({state:'attached'});const frozen=await p.evaluate(()=>{window.__qaHidden=true;Object.defineProperty(document,'hidden',{configurable:true,get:()=>window.__qaHidden});document.dispatchEvent(new Event('visibilitychange'));return document.querySelector('#nf-const').toDataURL();});await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))));assert.equal(await p.locator('#nf-const').evaluate(x=>x.toDataURL()),frozen);await p.evaluate(()=>{window.__qaHidden=false;document.dispatchEvent(new Event('visibilitychange'));});await p.waitForFunction(v=>document.querySelector('#nf-const').toDataURL()!==v,frozen,{timeout:5000});await p.emulateMedia({reducedMotion:'reduce'});await p.locator('#nf-const').waitFor({state:'detached',timeout:5000});await p.emulateMedia({reducedMotion:'no-preference'});await p.locator('#nf-const').waitFor({state:'attached',timeout:5000});assert.deepEqual(errors,[]);}finally{await p.close();}
 console.log('PASS',engine,'login adversity:',cases.length,'storage/legacy/network/translated native-form cases + hidden/reduced-motion canvas');
}


// Both stock and custom clocks show their own date when the optional
// calendar tile is off. When enabled, the date belongs only to the tile.
async function verifyCalendarDate(b,engine) {
 const update=(p,value)=>p.evaluate(value=>{const key='nightfall-login-local-v1',v=JSON.stringify(value);localStorage.setItem(key,v);window.dispatchEvent(new StorageEvent('storage',{key,newValue:v}));},value);
 let count=0,monthCount=0;
 const monthsRu=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
 const monthsEn=['January','February','March','April','May','June','July','August','September','October','November','December'];
 for(const lang of ['ru-RU','en-US','zh-CN'])for(const width of [1450,390,320]) {
  const p=await b.newPage({viewport:{width,height:width===1450?980:844},isMobile:width<750,hasTouch:width<750,locale:lang,timezoneId:'Europe/Moscow',reducedMotion:'reduce'});
  try {
   await p.clock.setFixedTime(new Date('2027-01-02T10:00:00Z'));
   const {errors,calls}=await native(p,'off','light',{calendar:false}, {}, {constLogin:false}, {lang});
   const state=()=>p.evaluate(()=>{
    const visible=x=>!!x&&!!x.getClientRects().length&&getComputedStyle(x).visibility!=='hidden';
    const lock=document.querySelector('.nf-lock'),native=!lock.classList.contains('nf-ls-custom-clock');
    const date=native?lock.querySelector(':scope > span'):lock.querySelector('.nf-ls-date');
    const clock=native?lock.querySelector(':scope > b'):lock.querySelector('.nf-ls-clock-value');
    const tile=document.querySelector('.nf-ls-calendar'), box=clock.getBoundingClientRect();
    return {date:visible(date),clock:visible(clock),calendar:visible(tile),dateText:date.textContent,tileText:tile.textContent,height:box.height,font:getComputedStyle(clock).fontSize,overflow:document.documentElement.scrollWidth-innerWidth,clockTop:box.top};
   });
   for(const layout of ['stock','compact','wide'])for(const clockFace of ['stock','analog','flip','expressive','minimal','stack','segment','seconds','dual','outline']) {
    const opts={layout,clockFace,clockSize:'stock',loginClock:true,loginInfo:false,calendar:false};
    await update(p,opts);await p.locator('.nf-lock').waitFor();
    const off=await state();
    await update(p,{...opts,calendar:true});
    const on=await state();
    assert(off.clock&&off.date&&!off.calendar,JSON.stringify({engine,lang,width,opts,off}));
    assert(on.clock&&!on.date&&on.calendar,JSON.stringify({engine,lang,width,opts,on}));
    assert(on.tileText.includes('2')&&on.tileText.includes('2027'),JSON.stringify(on));
    if(lang==='ru-RU')assert.match(on.tileText,/2января /,JSON.stringify(on));
    assert.equal(on.font,off.font,JSON.stringify({engine,lang,width,opts,off,on}));
    assert(Math.abs(on.height-off.height)<=1,JSON.stringify({engine,lang,width,opts,off,on}));
    assert(on.overflow<=1&&off.overflow<=1,JSON.stringify({engine,lang,width,opts,off,on}));
    if(process.env.NF_CAPTURE_DIR&&lang==='ru-RU'&&width===1450&&layout==='wide'&&clockFace==='stock')await p.screenshot({path:process.env.NF_CAPTURE_DIR+'/calendar-'+engine+'.png'});
    await update(p,{...opts,loginClock:false,calendar:true});const clockOff=await state();assert(!clockOff.date&&!clockOff.clock&&clockOff.calendar,JSON.stringify({engine,lang,width,opts,clockOff}));
    await update(p,opts);const restored=await state();assert(restored.clock&&restored.date&&!restored.calendar,JSON.stringify(restored));count++;
   }
   // 21:00 UTC on the first is midnight on the second in Moscow. Use
   // literal expected month names, independent of the implementation's Intl
   // formatter, so a nominative Russian month cannot pass the test.
   for(let i=0;i<12;i++){
    const iso='2027-'+String(i+1).padStart(2,'0')+'-01T21:00:00Z';
    await p.clock.setFixedTime(new Date(iso));await update(p,{layout:'wide',calendar:true});
    const day=await p.locator('.nf-ls-calendar strong').textContent(),caption=await p.locator('.nf-ls-calendar span').textContent();
    assert.equal(day,'2',JSON.stringify({engine,lang,width,iso,day,caption}));
    const full=day+' '+caption,weekday=await p.evaluate(()=>new Date().toLocaleDateString(document.documentElement.lang,{weekday:'long'}));
    assert(caption.includes(weekday),JSON.stringify({engine,lang,width,iso,caption,weekday}));
    if(lang==='ru-RU'){assert(full.startsWith('2 '+monthsRu[i]+' 2027'),JSON.stringify({engine,lang,width,iso,full}));}
    else if(lang==='en-US'){assert(caption.startsWith(monthsEn[i]+' 2027'),JSON.stringify({engine,lang,width,iso,caption}));}
    else {assert(caption.startsWith('2027年'+(i+1)+'月'),JSON.stringify({engine,lang,width,iso,caption}));}
    monthCount++;
   }
   for(const [iso,day,ruMonth] of [['2027-01-02T20:59:00Z','2','января'],['2027-01-02T21:00:00Z','3','января'],['2027-03-05T05:00:00Z','5','марта']]){
    await p.clock.setFixedTime(new Date(iso));await update(p,{layout:'wide',calendar:true});
    const label=await p.locator('.nf-ls-calendar span').textContent();
    assert.equal(await p.locator('.nf-ls-calendar strong').textContent(),day);
    if(lang==='ru-RU')assert(label.includes(ruMonth),label);
    const expected=await p.evaluate(()=>new Intl.DateTimeFormat(document.documentElement.lang,{day:'numeric',month:'long'}).formatToParts(new Date()).find(x=>x.type==='month').value);
    assert(label.includes(expected),label);
   }
   assert.deepEqual(errors,[]);assert(!calls.some(c=>c[0]==='POST'));
  }finally{await p.close();}
 }
 console.log('PASS',engine,count,'calendar/clock cases;',monthCount,'calendar/month cases (all 12 months × 3 locales × 3 widths; local midnight); RU/EN/ZH, 10 faces, 3 layouts, 3 widths, clock/date toggle and stock sizing');
}

// Deterministic browser clocks: real Intl rules, local browser time and IANA
// DST boundaries. These fixtures never alter the host or router clock.
async function verifyClockBoundaries(b,engine){
 const update=(p,value)=>p.evaluate(value=>{const key='nightfall-login-local-v1',v=JSON.stringify(value);localStorage.setItem(key,v);window.dispatchEvent(new StorageEvent('storage',{key,newValue:v}));},value);
 const time=async(p,iso,value)=>{await p.clock.setFixedTime(new Date(iso));await update(p,value);};
 for(const lang of ['ru-RU','en-US','zh-CN']){const p=await b.newPage({viewport:{width:320,height:760},isMobile:true,hasTouch:true,locale:lang,timezoneId:'America/New_York'});try{
  const midnight='2027-01-01T05:00:00Z',noon='2027-01-01T17:00:00Z';await p.clock.setFixedTime(new Date(midnight));const {errors}=await native(p,'lan','light',{clockFace:'stack',hourFormat:'24',calendar:true},{},{},{lang});const digits=()=>p.locator('.nf-ls-clock-value').getAttribute('aria-label');
  assert.equal(await digits(),'00:00');assert.equal(await p.locator('.nf-ls-calendar strong').innerText(),'1');assert.equal(await p.locator('.nf-ls-date').innerText(),await p.evaluate(()=>new Date().toLocaleDateString(document.documentElement.lang,{weekday:'long',day:'numeric',month:'long'})));
  await time(p,midnight,{clockFace:'stack',hourFormat:'12',calendar:true});assert((await digits()).startsWith('12:00 '));const am=await p.locator('.nf-ls-period').innerText();assert(am);
  await time(p,noon,{clockFace:'stack',hourFormat:'12',calendar:true});assert((await digits()).startsWith('12:00 '));const pm=await p.locator('.nf-ls-period').innerText();assert(pm&&pm!==am);await time(p,noon,{clockFace:'stack',hourFormat:'24',calendar:true});assert.equal(await digits(),'12:00');assert.deepEqual(errors,[]);
 }finally{await p.close();}}
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'en-US',timezoneId:'America/New_York'});try{
  const {errors}=await native(p,'lan','light',{clockFace:'dual',hourFormat:'24',clockZone1:'America/New_York',clockZone2:'UTC'}, {}, {}, {lang:'en-US'});
  const boundaries=[['2027-03-14T06:59:00Z','America/New_York','01:59','06:59'],['2027-03-14T07:00:00Z','America/New_York','03:00','07:00'],['2027-11-07T05:59:00Z','America/New_York','01:59','05:59'],['2027-11-07T06:00:00Z','America/New_York','01:00','06:00'],['2027-03-28T00:59:00Z','Europe/London','00:59','00:59'],['2027-03-28T01:00:00Z','Europe/London','02:00','01:00'],['2027-10-31T00:59:00Z','Europe/London','01:59','00:59'],['2027-10-31T01:00:00Z','Europe/London','01:00','01:00']];
  for(const [iso,zone,h1,h2] of boundaries){await time(p,iso,{clockFace:'dual',hourFormat:'24',clockZone1:zone,clockZone2:'UTC'});assert.deepEqual(await p.locator('.nf-ls-zone-time').allTextContents(),[h1,h2],iso);}
  await time(p,'2027-01-01T05:00:00Z',{clockFace:'dual',hourFormat:'24',clockZone1:'Invalid/Zone',clockZone2:'Invalid/Zone'});assert.deepEqual(await p.locator('.nf-ls-zone-time').allTextContents(),['00:00','05:00']);
  await p.evaluate(()=>document.documentElement.lang='en_US');await update(p,{clockFace:'stack',hourFormat:'24',calendar:true});assert.equal(await p.locator('.nf-ls-clock-value').getAttribute('aria-label'),'00:00');assert((await p.locator('.nf-ls-date').innerText()).length>0);
  await p.evaluate(()=>{document.documentElement.lang='en-US';const RealDate=Date;window.__qaValidDate=RealDate;function BrokenDate(...args){if(new.target)return new RealDate(...(args.length?args:[NaN]));return new RealDate(NaN).toString();}BrokenDate.prototype=RealDate.prototype;Object.setPrototypeOf(BrokenDate,RealDate);window.Date=BrokenDate;});
  await update(p,{clockFace:'analog',hourFormat:'24',calendar:true});assert.equal(await p.locator('.nf-ls-clock-value').innerText(),'—');assert.equal(await p.locator('.nf-ls-clock-value').getAttribute('aria-label'),'Time unavailable');assert.equal(await p.locator('.nf-ls-calendar strong').innerText(),'—');
  await p.evaluate(()=>window.Date=window.__qaValidDate);await update(p,{clockFace:'stack',hourFormat:'24',calendar:true});assert.equal(await p.locator('.nf-ls-clock-value').getAttribute('aria-label'),'00:00');assert.deepEqual(errors,[]);
 }finally{await p.close();}
 console.log('PASS',engine,'clock fixtures: RU/EN/ZH midnight/noon, 8 exact NY/London DST values, invalid zone/locale/date and recovery');
}
async function verifyPolicyTransition(b,engine){
 const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});try{
  const first=await ctx.newPage(),oldAdmin={style:'material',layout:'compact',title:'Old global title'},local={style:'mac',layout:'wide',title:'Local title',loginInfo:true,loginCells:['net','cpu','mem']};const a=await native(first,'lan','light',local,oldAdmin);
  assert.equal(await first.locator('html').getAttribute('data-nf-ls-style'),'mac');const shared=await first.evaluate(()=>localStorage.getItem('nightfall-prefs-v1'));await first.close();
  const newer={style:'gnome',layout:'compact',title:'New global title',loginInfo:true,loginCells:['cpu','none','none']};const second=await ctx.newPage(),b2=await native(second,'off','light',null,newer);assert.equal(await second.locator('html').getAttribute('data-nf-ls-style'),'mac');assert.equal(await second.locator('.modal.login>h4').innerText(),'Local title');assert.equal(await second.locator('.nf-stats').count(),0);
  await second.locator('.nf-ls-gear').click();assert.equal(await second.locator('.nf-ls-cell').count(),0);await second.getByRole('button',{name:'Как установлено администратором'}).click();await second.locator('.nf-ls-close').click();assert.equal(await second.locator('html').getAttribute('data-nf-ls-style'),'gnome');assert.equal(await second.locator('.modal.login>h4').innerText(),'New global title');assert.equal(await second.locator('.nf-stats').count(),0);assert.equal(await second.evaluate(()=>localStorage.getItem('nightfall-login-local-v1')),null);await second.close();
  const one=await ctx.newPage(),two=await ctx.newPage(),c=await native(one,'lan','light',null,newer),d=await native(two,'lan','light',null,newer);assert.equal(await one.locator('.nf-stats .nf-st').count(),1);assert.equal(await two.locator('.nf-stats .nf-st').count(),1);
  await one.locator('.nf-ls-gear').click();await one.getByRole('group',{name:'Компоновка',exact:true}).getByRole('button',{name:'Широкая',exact:true}).click();await two.locator('html[data-nf-ls-layout=wide]').waitFor();await one.getByRole('button',{name:'Как установлено администратором'}).click();await two.locator('html[data-nf-ls-layout=compact]').waitFor();await one.locator('.nf-ls-close').click();assert.equal(await two.evaluate(()=>localStorage.getItem('nightfall-prefs-v1')),shared);for(const q of [a,b2,c,d]){assert(!q.calls.some(x=>x[0]==='POST'));assert.deepEqual(q.errors,[]);}
 }finally{await ctx.close();}console.log('PASS',engine,'global policy old→new Off→LAN + browser local reset + real two-tab storage events');
}

// A local style must actually change the native login surface, controls and gear;
// checking the data attribute alone misses stronger Material/Glass CSS rules.
async function verifyPresetStyles(b,engine) {
 const source=fs.readFileSync(path.join(__dirname,'../luci-theme-nightfall/modules/theme/preferences-sync.js.part'),'utf8');
 const match=source.match(/var PRESETS = (\[[\s\S]*?\n\s*\]);/);assert(match);
 const presets=require('node:vm').runInNewContext(match[1]);
 const ids=new Set(presets.map(x=>x[0])),addons=['vicecoast','material','materialglass'].filter(k=>ids.has(k)),hasMaterial=ids.has('material'),hasVice=ids.has('vicecoast');
 assert.equal(ids.size,presets.length,'duplicate preset identifiers');assert.equal(presets.length,30+addons.length,'preset baseline mismatch');assert.equal(ids.has('materialglass'),hasMaterial,'Material variants must be paired');
 const styles=[['fluent','Windows 11 / Fluent',12,8,8],['mac','macOS',22,14,14],['material','Android / Material',30,24,24],['gnome','GNOME',25,14,20]];
 let count=0;
 for(const width of [1450,390,320]) for(const [id,,preset] of presets) for(const tone of ['light','dark']) for(const disableGlass of (['glass','materialglass'].includes(id)?[false,true]:[false])) {
  const p=await b.newPage({viewport:{width,height:width===320?760:width===390?844:980},isMobile:width<750,hasTouch:width<750,reducedMotion:'reduce'});
  try {
   const {calls,errors}=await native(p,'lan',tone,null,{}, {...preset,...(disableGlass?{glass:'off'}:{}),constLogin:false,motion:false});
   const saved=await p.evaluate(()=>localStorage.getItem('nightfall-prefs-v1'));
   const read=()=>p.evaluate(()=>{
    const root=document.documentElement,m=document.querySelector('.modal.login'),s=getComputedStyle(m),i=getComputedStyle(document.querySelector('#luci_password')),btn=getComputedStyle(m.querySelector('button.important')),gear=getComputedStyle(document.querySelector('.nf-ls-gear'));
    function alpha(c){if(c.startsWith('rgba('))return Number(c.split(',').pop().replace(')',''));if(c.includes('/'))return Number(c.split('/').pop().replace(')','').trim());return 1;}
    return {style:root.dataset.nfStyle,material:root.dataset.nfMaterial,variant:root.dataset.mdVariant,local:root.dataset.nfLsStyle,layout:root.dataset.nfLsLayout,radius:s.borderRadius,bg:s.backgroundColor,alpha:alpha(s.backgroundColor),bgImage:s.backgroundImage,blur:s.backdropFilter||s.webkitBackdropFilter,field:i.borderRadius,submit:btn.borderRadius,gearRadius:gear.borderRadius,gearBlur:gear.backdropFilter||gear.webkitBackdropFilter,clock:getComputedStyle(document.querySelector('.nf-lock>b')).fontSize,summary:document.querySelectorAll('.nf-stats .nf-st').length,w:m.clientWidth,scroll:m.scrollWidth,overflow:root.scrollWidth-innerWidth,form:window.__form===document.querySelector('form')&&window.__pw===document.querySelector('#luci_password')};
   });
   const stock=await read();assert.equal(stock.local,'stock');assert.equal(stock.clock,width===320?'56px':'84px');assert.equal(stock.material,hasMaterial?(preset.materialMode?'on':'off'):undefined);if(preset.materialMode)assert.equal(stock.variant,preset.materialGlass?'glass':'solid');
   if(disableGlass){assert.equal(stock.blur,'none',JSON.stringify({engine,width,id,tone,stock}));assert(stock.alpha>.99,JSON.stringify({engine,width,id,tone,stock}));}
   const patch=async(value)=>p.evaluate(value=>{const key='nightfall-login-local-v1',v=value?JSON.stringify(value):null;if(v)localStorage.setItem(key,v);else localStorage.removeItem(key);window.dispatchEvent(new StorageEvent('storage',{key,newValue:v}));},value);
   const colours=new Set();
   for(const [style,label,radius,field,submit] of styles) {
    // Use real gear controls on the new presets and native storage-event
    // listener for the wider 33-preset matrix (another browser tab's choice).
    if(/material|vicecoast|^glass$|^macos$|^win11$/.test(id)&&width===390){await p.locator('.nf-ls-gear').click();await p.getByRole('group',{name:'Стиль экрана входа',exact:true}).getByRole('button',{name:label,exact:true}).click();const dialog=await p.locator('.nf-ls-dialog').evaluate(x=>{const c=getComputedStyle(x);return {radius:c.borderRadius,blur:c.backdropFilter||c.webkitBackdropFilter};});assert.equal(dialog.radius,radius+'px');assert.equal(dialog.blur,style==='mac'?'blur(32px)':'none');await p.locator('.nf-ls-close').click();}else await patch({style});
    const v=await read(),desc=JSON.stringify({engine,width,id,tone,disableGlass,style,v});
    assert.equal(v.local,style,desc);assert.equal(v.radius,radius+'px',desc);assert.equal(v.field,field+'px',desc);assert.equal(v.submit,submit+'px',desc);assert.equal(v.gearRadius,radius+'px',desc);
    assert.equal(v.blur,style==='mac'?'blur(32px)':'none',desc);assert.equal(v.gearBlur,v.blur,desc);assert(style==='mac'?v.alpha<.99:v.alpha>.99,desc);assert.equal(v.bgImage,'none',desc);colours.add(v.bg);
    assert.equal(v.style,stock.style,desc);assert.equal(v.material,stock.material,desc);assert.equal(v.variant,stock.variant,desc);assert(v.form&&v.summary===3&&v.scroll<=v.w+1&&v.overflow<=1,desc);
   }
   assert.equal(colours.size,4,JSON.stringify({engine,width,id,tone,disableGlass,colours:[...colours]}));
   await patch({layout:'wide',clockSize:'xl',clockFace:'stack',cardFace:'asymmetric',calendar:true});const wide=await read();assert(wide.layout==='wide'&&wide.scroll<=wide.w+1&&wide.overflow<=1&&wide.form&&wide.summary===3,JSON.stringify({engine,width,id,tone,disableGlass,wide}));
   await patch(null);assert.deepEqual(await read(),stock,JSON.stringify({engine,width,id,tone,disableGlass,stock}));
   if(hasVice&&/material|vicecoast/.test(id)&&width===390){await p.locator('.nf-ls-gear').click();await p.getByRole('group',{name:'Фон входа',exact:true}).getByRole('button',{name:'Южный берег',exact:true}).click();await p.locator('.nf-ls-close').click();assert.equal(await p.locator('html').getAttribute('data-nf-login-bg'),'vicecoast');assert((await p.evaluate(()=>getComputedStyle(document.body).backgroundImage)).includes('vicecoast.webp'));await patch(null);}
   assert.equal(await p.evaluate(()=>localStorage.getItem('nightfall-prefs-v1')),saved);assert.equal(await p.evaluate(()=>localStorage.getItem('nightfall-login-local-v1')),null);assert(!calls.some(c=>c[0]==='POST'));assert.deepEqual(errors,[]);count++;
  }finally{await p.close();}
 }
 console.log('PASS',engine,'explicit login materials, native geometry, gear and exact inherited reset:',count,'preset/viewport scenarios');
}

// Share the production login fixture with narrow visual regressions without launching the smoke suite.
module.exports={native};
if(require.main===module)(async()=>{for(const engine of (process.env.NF_ENGINE?[process.env.NF_ENGINE]:['chromium','webkit'])){
 const b=await (engine==='chromium'?chromium:webkit).launch(engine==='chromium'&&process.env.NF_CHROME?{executablePath:process.env.NF_CHROME,args:['--disable-gpu','--renderer-process-limit=1','--no-zygote']}:{});
 try{if(process.env.NF_LOGIN_CALENDAR_ONLY){await verifyCalendarDate(b,engine);continue;}if(process.env.NF_LOGIN_ADVERSITY_ONLY){await verifyLoginAdversity(b,engine);await verifyClockBoundaries(b,engine);await verifyPolicyTransition(b,engine);continue;}if(process.env.NF_LOGIN_PRESETS_ONLY){await verifyPresetStyles(b,engine);continue;}for(const w of (process.env.NF_EXTRA_ONLY?[]:[1450,390,320]))for(const tone of ['light','dark']){
 const p=await b.newPage({viewport:{width:w,height:w===320?760:w<750?844:980},isMobile:w<750,hasTouch:w<750});let {errors,calls}=await native(p,'lan',tone,null);
 const old=await p.evaluate(()=>localStorage.getItem('nightfall-prefs-v1'));assert.equal(await p.locator('.nf-lock>b').evaluate(x=>getComputedStyle(x).fontSize),w===320?'56px':'84px');assert.equal(await p.locator('.nf-stats .nf-st').count(),3);assert.equal(await p.evaluate(()=>localStorage.getItem('nightfall-login-local-v1')),null);
 const gear=()=>p.locator('.nf-ls-gear').click(),close=()=>p.locator('.nf-ls-close').click(),pick=(group,label)=>p.getByRole('group',{name:group,exact:true}).getByRole('button',{name:label,exact:true}).click();
 await gear();await pick('Компоновка','Широкая');await close();
 const layoutBounds=async(position)=>{const a=await p.evaluate(()=>{const m=document.querySelector('.modal.login'),side=document.querySelector('.nf-ls-summary'),form=document.querySelector('form'),r=side.getBoundingClientRect(),f=form.getBoundingClientRect();return {width:m.clientWidth,scroll:m.scrollWidth,side:side.clientWidth,sideTop:r.bottom<=f.top+1,sideLeft:r.right<=f.left+1,sideRight:r.left>=f.right-1};});assert(a.scroll<=a.width+1&&a.side>=180,JSON.stringify({w,position,a}));if(w>=750){assert(a.width>=(position==='top'?630:850));assert(position==='top'?a.sideTop:position==='left'?a.sideLeft:a.sideRight,JSON.stringify(a));}else assert(a.sideTop,JSON.stringify(a));};
 await layoutBounds('auto');for(const [position,label] of [['left','Слева'],['right','Справа'],['top','Сверху']]){await gear();await pick('Расположение сводки',label);await close();await layoutBounds(position);}await gear();await pick('Расположение сводки','Авто');await pick('Цвет часов','Холодный');await pick('Размер часов','XL');await pick('Формат времени','12 h (AM/PM)');await pick('Тип часов','Контурные');
 const cell=p.locator('.nf-ls-cell').nth(1).locator('button').first();await cell.click();assert.equal(await p.locator('.nf-ls-list [role=option]').count(),10);await p.keyboard.press('Escape');assert(await cell.evaluate(x=>x===document.activeElement));await cell.click();await p.locator('.nf-ls-list [role=option]').filter({hasText:'Процессор'}).click();await close();
 assert(await p.locator('.nf-lock').evaluate(x=>x.firstElementChild.tagName==='B'&&x.lastElementChild.tagName==='SPAN'));
 for(let [face,label] of [['stock','Как у темы'],['analog','Аналоговые'],['flip','Перекидные'],['expressive','Expressive'],['minimal','Минимальные'],['stack','Вертикальные'],['segment','Сегментные'],['seconds','Секундная дуга'],['dual','Два часовых пояса'],['outline','Контурные']]){await gear();await pick('Тип часов',label);await close();assert.equal(await p.locator('html').getAttribute('data-nf-ls-clockface'),face);const z=await p.evaluate(()=>{const l=document.querySelector('.nf-lock').getBoundingClientRect(),v=document.querySelector('.nf-ls-clock-value').getBoundingClientRect(),date=document.querySelector('.nf-ls-date').getBoundingClientRect(),d=document.documentElement;return {cx:Math.abs(l.x+l.width/2-v.x-v.width/2),date:Math.abs(l.x+l.width/2-date.x-date.width/2),w:v.width,avail:l.width,overflow:d.scrollWidth-innerWidth,form:window.__form===document.querySelector('form')&&window.__pw===document.querySelector('#luci_password')}});assert(z.cx<1.6&&z.date<1.6&&z.w<=z.avail+1&&z.overflow<=1&&z.form,JSON.stringify({engine,w,tone,face,z}));}
 for(let label of ['Как у темы','Капсулы','Круги','Шкалы','Сводная','Модульные','Строка состояния','Вертикальные','Цветные','Асимметричные']){await gear();await pick('Вид карточек',label);await close();assert.equal(await p.locator('.nf-stats .nf-st').count(),3);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);const a=await p.evaluate(()=>{const m=document.querySelector('.modal.login');return [m.scrollWidth,m.clientWidth]});assert(a[0]<=a[1]+1,JSON.stringify({label,a}));}
 await gear();for(let label of ['Как у темы','Windows 11 / Fluent','macOS','Android / Material','GNOME'])await pick('Стиль экрана входа',label);await close();
 await p.emulateMedia({reducedMotion:'reduce'});await p.locator('#nf-const').waitFor({state:'detached',timeout:5000});assert.equal(await p.locator('#nf-const').count(),0);await p.emulateMedia({reducedMotion:'no-preference'});await p.locator('#nf-const').waitFor({state:'attached',timeout:5000});assert.equal(await p.locator('#nf-const').count(),1);
 await gear();await p.getByRole('button',{name:'Как установлено администратором'}).click();await close();assert.equal(await p.evaluate(()=>localStorage.getItem('nightfall-login-local-v1')),null);assert.equal(await p.evaluate(()=>localStorage.getItem('nightfall-prefs-v1')),old);assert.equal(await p.locator('html').getAttribute('data-nf-ls-layout'),'stock');assert.equal(await p.locator('.nf-lock>b').evaluate(x=>getComputedStyle(x).fontSize),w===320?'56px':'84px');assert(await p.locator('#luci_password').isVisible());assert(!calls.some(c=>c[0]==='POST'));assert.equal(errors.length,0);console.log('PASS',engine,w,tone,errors);await p.close();
 }const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const {errors,calls}=await native(p,'off','light',{loginInfo:true,loginCells:['cpu','mem','net']});assert.equal(await p.locator('.nf-stats').count(),0);await p.locator('.nf-ls-gear').click();assert.equal(await p.locator('.nf-ls-cell').count(),0);assert.equal(await p.locator('html').getAttribute('data-nf-login-info'),'off');assert(!calls.some(c=>c[0]==='POST'));assert.deepEqual(errors,[]);await p.close();
 const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 let second=await ctx.newPage(),result=await native(second,'lan','light',{clockFace:'stack',layout:'wide',loginCells:['net','cpu','mem'],noEffects:false,photoDim:45,photoBlur:12,clockSize:'xl',junk:'unexpected',title:'<b>safe</b>'});
 assert.equal(await second.locator('.modal.login>h4').innerText(),'<b>safe</b>');
 assert.equal(await second.locator('.modal.login>h4 b').count(),0);
 await second.waitForTimeout(11000);assert(await second.locator('.nf-ls-face .nf-ls-clock-value').isVisible());assert(await second.locator('.nf-lock').evaluate(x=>x.firstElementChild.tagName==='B'&&x.lastElementChild.tagName==='SPAN'));
 await second.locator('.nf-ls-gear').click();await second.getByRole('checkbox',{name:'Без эффектов'}).check();assert.equal(await second.locator('#nf-const').count(),0);await second.getByRole('checkbox',{name:'Без эффектов'}).uncheck();await second.getByRole('group',{name:'Вид анимации',exact:true}).getByRole('button',{name:'Код',exact:true}).click();
 await second.getByRole('slider',{name:'Интенсивность частиц',exact:true}).evaluate(x=>{x.value=0;x.dispatchEvent(new Event('input',{bubbles:true}))});assert.equal(await second.locator('#nf-const').count(),0);
 await second.getByRole('slider',{name:'Интенсивность частиц',exact:true}).evaluate(x=>{x.value=150;x.dispatchEvent(new Event('input',{bubbles:true}))});assert.equal(await second.locator('#nf-const').getAttribute('data-nf-intensity'),'150');
 await second.locator('.nf-ls-close').click();await second.close();second=await ctx.newPage();result=await native(second,'lan','light',null);
 assert.equal(await second.locator('html').getAttribute('data-nf-ls-clockface'),'stack');assert.equal(await second.locator('#nf-const').getAttribute('data-nf-intensity'),'150');assert(!result.calls.some(c=>c[0]==='POST'));
 await second.locator('#nf-remember').check();await second.locator('#luci_username').fill('synthetic-user');await second.locator('#luci_password').fill('synthetic-secret');await second.locator('button.important').click();assert(await second.evaluate(()=>window.__submitted));assert(await second.evaluate(()=>localStorage.getItem('nightfall-login-user')==='synthetic-user'));assert(!(await second.evaluate(()=>JSON.stringify(Object.entries(localStorage)))).includes('synthetic-secret'));assert.deepEqual(result.errors,[]);await ctx.close();

 const ap=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const ar=await native(ap,'lan','dark',{clockFace:'stack',layout:'compact',title:'Local title'}, {clockFace:'analog',layout:'wide',title:'Admin title'});
 assert.equal(await ap.locator('html').getAttribute('data-nf-ls-clockface'),'stack');assert.equal(await ap.locator('.modal.login>h4').innerText(),'Local title');
 await ap.locator('.nf-ls-gear').click();await ap.getByRole('button',{name:'Как установлено администратором'}).click();await ap.locator('.nf-ls-close').click();
 assert.equal(await ap.locator('html').getAttribute('data-nf-ls-clockface'),'analog');assert.equal(await ap.locator('html').getAttribute('data-nf-ls-layout'),'wide');assert.equal(await ap.locator('.modal.login>h4').innerText(),'Admin title');
 await ap.evaluate(()=>{const c=document.createElement('canvas');c.width=64;c.height=64;const g=c.getContext('2d');const grad=g.createLinearGradient(0,0,64,64);grad.addColorStop(0,'#e5a56c');grad.addColorStop(1,'#136c95');g.fillStyle=grad;g.fillRect(0,0,64,64);localStorage.setItem('nightfall-photo-v1',c.toDataURL('image/jpeg',.8));});
 await ap.locator('.nf-ls-gear').click();await ap.getByRole('group',{name:'Фон входа',exact:true}).getByRole('button',{name:'Своё фото',exact:true}).click();
 for(const [name,value] of [['Затемнение фото',45],['Размытие фото',12]])await ap.getByRole('slider',{name,exact:true}).evaluate((x,v)=>{x.value=v;x.dispatchEvent(new Event('input',{bubbles:true}))},value);
 await ap.getByRole('checkbox',{name:'Календарная плитка'}).check();await ap.locator('.nf-ls-close').click();assert(await ap.locator('.nf-ls-calendar').isVisible());const photo=await ap.evaluate(()=>{const css=getComputedStyle(document.body,'::before');return {bg:css.backgroundImage,filter:css.filter}});assert(photo.bg.includes('data:image/jpeg')&&photo.filter.includes('blur(12px)'),JSON.stringify(photo));
assert(!ar.calls.some(c=>c[0]==='POST'));assert.deepEqual(ar.errors,[]);await ap.close();
 console.log('PASS',engine,'live clock native tick, persistence, no-effects, intensity, real native form');
 if(!process.env.NF_EXTRA_ONLY){await verifyCalendarDate(b,engine);await verifyLoginAdversity(b,engine);await verifyClockBoundaries(b,engine);await verifyPolicyTransition(b,engine);await verifyPresetStyles(b,engine);}

 }finally{await b.close()}
}})().catch(e=>{console.error(e);process.exit(1)});
