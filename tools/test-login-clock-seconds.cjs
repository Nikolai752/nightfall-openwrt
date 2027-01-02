'use strict';
// Entry point: the login view, actual assembled theme, and its settings gear.
// This fixture uses only synthetic data and allows no external network requests.
const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const {native}=require('./smoke-login-studio.js');
const faces=['stock','analog','flip','expressive','minimal','stack','segment','seconds','dual','outline'];
const styles=['off','face','digits','ring'],key='nightfall-login-local-v1';
const patch=(p,v)=>p.evaluate(({key,v})=>{const s=JSON.stringify(v);localStorage.setItem(key,s);dispatchEvent(new StorageEvent('storage',{key,newValue:s}));},{key,v});
const expectedKind=(face,style)=>face==='seconds'?'embedded':style==='off'?'off':style!=='face'?style:({analog:'hand',flip:'flip',segment:'segment'}[face]||'digits');
const evidence=process.env.NF_LOGIN_SECONDS_PROOF;
async function state(p){
 return p.evaluate(()=>{
  const q=(sel,r=document)=>r.querySelector(sel),shown=x=>!!x&&!!x.getClientRects().length&&getComputedStyle(x).visibility!=='hidden';
  const lock=q('.nf-lock'),native=!lock.classList.contains('nf-ls-custom-clock'),v=native?q(':scope>b',lock):q('.nf-ls-clock-value',lock),readout=native?v:q('.nf-ls-second-readout,.nf-ls-second-ring,.nf-ls-second-hand',v);
  const kind=native?(v.dataset.nfLsSecKind||'off'):!readout?'off':readout.classList.contains('nf-ls-second-hand')?'hand':!readout.classList.contains('nf-ls-second-readout')?'embedded':['digits','ring','flip','segment'].find(k=>readout.classList.contains('nf-ls-second-'+k));
  let digits=null;if(readout&&kind!=='off'){if(native)digits=readout.dataset.nfLsSec;else if(kind==='hand')digits=String(Number(readout.getAttribute('transform').match(/rotate\((\d+)/)[1])/6).padStart(2,'0');else if(kind==='segment')digits=[...readout.querySelectorAll('svg')].map(s=>s.dataset.digit).join('');else digits=(readout.querySelector('.nf-ls-second-number')||readout).textContent.padStart(2,'0');}
  const geom=x=>{const r=x.getBoundingClientRect();return [r.left,r.top,r.width,r.height];},date=native?q(':scope>span',lock):q('.nf-ls-date',lock),el=q('.nf-ls-hours,.nf-ls-analog,.nf-ls-segments,.nf-ls-zone-time',v)||v;
  let g=geom(el);if(native){const r=new Range();r.selectNodeContents(el);const b=r.getBoundingClientRect();g=[b.left,b.top,b.width,b.height];}
  const vw=innerWidth,readbox=!native&&readout?geom(readout):null,scrollWidth=document.documentElement.scrollWidth;
  return {native,kind,digits,label:v.getAttribute('aria-label'),role:v.getAttribute('role'),live:v.getAttribute('aria-live'),n:native?(kind==='off'?0:1):v.querySelectorAll('.nf-ls-second-readout,.nf-ls-second-ring:not(.nf-ls-second-readout),.nf-ls-second-hand').length,
   date:shown(date),tile:shown(q('.nf-ls-calendar')),font:getComputedStyle(el).fontSize,g,readbox,vw,scrollWidth,form:window.__form===q('form')&&window.__pw===q('#luci_password'),nativeText:native?el.textContent:null,
   zones:[...v.querySelectorAll('.nf-ls-zone-time')].map(x=>x.textContent),circle:native?el.style.getPropertyValue('--seconds'):readout&&readout.style.getPropertyValue('--seconds'),
   pseudo:native?getComputedStyle(el,'::after').content:null,cssMotion:readout&&getComputedStyle(readout).animationName,metrics:q('.nf-stats')!==null};
 });
}
async function matrix(b,engine){
 let n=0;
 for(const [w,h] of [[1450,980],[390,844],[320,760]])for(const [lang,tone,cal] of [['ru-RU','light',false],['en-US','dark',true],['zh-CN','light',false]]){
  const p=await b.newPage({viewport:{width:w,height:h},locale:lang,timezoneId:'America/New_York',reducedMotion:'reduce'});try{
   await p.clock.setFixedTime(new Date('2027-01-02T17:34:47Z'));
   const {errors,calls}=await native(p,'off',tone,null,{}, {constLogin:false,motion:false},{lang});
   const names=lang==='ru-RU'?['Показывать секунды','Вид секунд','По циферблату','Цифры','Дуга']:lang==='en-US'?['Show seconds','Seconds style','Match clock face','Digits','Arc']:['显示秒数','秒数样式','随时钟样式','数字','圆弧'];
   await p.locator('.nf-ls-gear').click();const sw=p.getByRole('switch',{name:names[0],exact:true});await sw.check();const grp=p.getByRole('group',{name:names[1],exact:true});for(const nm of names.slice(2))assert(await grp.getByRole('button',{name:nm,exact:true}).isVisible());await sw.uncheck();await p.locator('.nf-ls-close').click();
   const original=await p.evaluate(()=>localStorage.getItem('nightfall-prefs-v1'));
   for(const format of ['locale','12','24'])for(const face of faces){
    const base={clockFace:face,clockSize:'stock',hourFormat:format,clockZone1:'Asia/Tokyo',clockZone2:'Europe/London',calendar:cal,loginClock:true};
    let off;
    for(const style of styles){
     await patch(p,{...base,clockSeconds:style!=='off',secondsStyle:style==='off'?'face':style});
     const v=await state(p),kind=expectedKind(face,style),mark=[engine,w,lang,format,face,style].join('/');
     assert.equal(v.kind,kind,mark+' presentation');assert.equal(v.n,kind==='off'?0:1,mark+' duplicates');assert(v.form&&!v.metrics,mark+' privacy');assert.equal(v.date,!cal,mark+' date');assert.equal(v.tile,cal,mark+' tile');assert(v.scrollWidth<=v.vw+1,mark+' overflow');
     if(v.readbox)assert(v.readbox[0]>=-1&&v.readbox[0]+v.readbox[2]<=w+1,mark+' indicator cut '+v.readbox);
     if(kind!=='off'){
      assert.equal(v.digits,'47',mark);assert.equal(v.role,'timer',mark);assert.equal(v.live,'off',mark);assert(v.label.includes(':47'),mark);assert(!v.cssMotion||v.cssMotion==='none',mark);
      if(v.native)assert(v.pseudo.includes('47'),mark+' generated seconds');if(kind==='ring'||kind==='embedded')assert(Math.abs(parseFloat(v.circle)-47/60*100)<0.01,mark+' arc');
     }
     if(face==='dual'){assert.equal(v.zones.length,2,mark);assert(v.zones[0].includes('02:34'),mark+' Tokyo');assert((format==='12'||format==='locale'&&lang==='en-US'?/(05|5):34/:/17:34/).test(v.zones[1]),mark+' London');if(kind!=='off')assert(v.label.includes('Asia/Tokyo')&&v.label.includes('Europe/London'),mark+' accessible zones');}
     if(style==='off')off=v;else{assert.equal(v.font,off.font,mark+' main font');assert(Math.abs(v.g[0]+v.g[2]/2-(off.g[0]+off.g[2]/2))<=1.5,mark+' center off='+JSON.stringify(off.g)+' on='+JSON.stringify(v.g));if(v.native)assert.deepEqual(v.g,off.g,mark+' original native glyph rectangle');}
     n++;
    }
   }
   assert.deepEqual(errors,[]);assert(calls.every(c=>c[0]!=='POST'));assert.equal(await p.evaluate(()=>localStorage.getItem('nightfall-prefs-v1')),original);
  }finally{await p.close();}
 }
 return n;
}
async function interactions(b,engine){
 const ctx=await b.newContext({viewport:{width:390,height:844},locale:'ru-RU',timezoneId:'Europe/Moscow',reducedMotion:'reduce'});try{
  const p=await ctx.newPage();await p.clock.install({time:new Date('2027-01-02T20:59:54Z')});await p.clock.pauseAt(new Date('2027-01-02T20:59:57Z'));
  const r=await native(p,'off','light',null,{clockSeconds:true,secondsStyle:'ring'}, {constLogin:false,motion:false},{lang:'ru-RU'});
  assert.equal((await state(p)).kind,'off','server cannot set browser-only pref');const shared=await p.evaluate(()=>localStorage.getItem('nightfall-prefs-v1'));
  const open=()=>p.getByRole('button',{name:'Настройки входа',exact:true}).click(),close=()=>p.getByRole('button',{name:'Закрыть',exact:true}).click();
  await open();const sw=p.getByRole('switch',{name:'Показывать секунды',exact:true});assert(!(await sw.isChecked()));assert(!(await p.getByRole('group',{name:'Вид секунд',exact:true}).isVisible()));
  await sw.focus();await p.keyboard.press('Space');assert(await sw.isChecked());const modes=p.getByRole('group',{name:'Вид секунд',exact:true});
  await modes.getByRole('button',{name:'Дуга',exact:true}).click();await close();let v=await state(p);assert(v.native&&v.kind==='ring'&&v.digits==='57');
  await p.clock.runFor(3150);v=await state(p);assert.equal(v.digits,'00');assert(v.label.startsWith('00:00:00')&&v.nativeText.includes('00:00'),'minute+day rollover');
  await open();await p.getByRole('group',{name:'Тип часов',exact:true}).getByRole('button',{name:'Перекидные',exact:true}).click();await modes.getByRole('button',{name:'По циферблату',exact:true}).click();await close();
  await p.evaluate(()=>{window.__secondsNode=document.querySelector('.nf-ls-second-readout');window.__clockDate=document.querySelector('.nf-ls-date');window.__clockValue=document.querySelector('.nf-ls-clock-value');});
  await p.clock.runFor(1000);assert(await p.evaluate(()=>window.__secondsNode===document.querySelector('.nf-ls-second-readout')&&window.__clockDate===document.querySelector('.nf-ls-date')&&window.__clockValue===document.querySelector('.nf-ls-clock-value')));assert.equal((await state(p)).digits,'01');
  await p.evaluate(()=>{window.__qaHidden=true;Object.defineProperty(document,'hidden',{configurable:true,get:()=>window.__qaHidden});document.dispatchEvent(new Event('visibilitychange'));});await p.clock.runFor(2100);assert.equal((await state(p)).digits,'01','no visual ticks when hidden');await p.evaluate(()=>{window.__qaHidden=false;document.dispatchEvent(new Event('visibilitychange'));});assert.equal((await state(p)).digits,'03','instant resume');
  await open();await p.getByRole('group',{name:'Тип часов',exact:true}).getByRole('button',{name:'Секундная дуга',exact:true}).click();assert(await sw.isChecked()&&await sw.isDisabled());assert(!(await modes.isVisible()));await p.getByRole('group',{name:'Тип часов',exact:true}).getByRole('button',{name:'Аналоговые',exact:true}).click();assert(!(await sw.isDisabled()));await close();assert.equal((await state(p)).kind,'hand');
  const p2=await ctx.newPage();const r2=await native(p2,'off','light',null,{}, {constLogin:false,motion:false},{lang:'ru-RU'});assert.equal((await state(p2)).kind,'hand','new tab persistence');
  await open();await sw.uncheck();await close();await p2.waitForFunction(()=>!document.querySelector('.nf-ls-second-hand'));assert.equal((await state(p2)).kind,'off','two-tab propagation');
  await open();await p.getByRole('button',{name:'Как установлено администратором',exact:true}).click();await close();assert.equal(await p.evaluate(()=>localStorage.getItem('nightfall-login-local-v1')),null);assert.equal((await state(p)).kind,'off');assert.equal(await p.evaluate(()=>localStorage.getItem('nightfall-prefs-v1')),shared);
  assert([...r.calls,...r2.calls].every(c=>c[0]!=='POST'));assert.deepEqual([...r.errors,...r2.errors],[]);
 }finally{await ctx.close();}
}
async function proof(b){
 if(!evidence)return;fs.mkdirSync(evidence,{recursive:true});
 const p=await b.newPage({viewport:{width:980,height:850},locale:'ru-RU',timezoneId:'Europe/Moscow',reducedMotion:'reduce'});try{
  await p.clock.setFixedTime(new Date('2027-01-02T11:35:47Z'));await native(p,'off','light',null,{}, {constLogin:false,motion:false},{lang:'ru-RU'});
  for(const [id,face,on,mode] of [['stock-off','stock',false,'face'],['stock-on','stock',true,'face'],['stock-arc','stock',true,'ring'],['analog-on','analog',true,'face'],['flip-on','flip',true,'face'],['segment-on','segment',true,'face'],['dual-on','dual',true,'ring'],['stack-on','stack',true,'digits']]){
   await patch(p,{clockFace:face,clockSeconds:on,secondsStyle:mode,clockSize:'stock',clockZone1:'Europe/Moscow',clockZone2:'Asia/Tokyo',loginClock:true,loginInfo:false,calendar:false});await p.evaluate(()=>document.fonts.ready);await p.locator('.nf-lock').scrollIntoViewIfNeeded();
   const box=await p.locator('.nf-lock').boundingBox();await p.screenshot({path:path.join(evidence,id+'.png'),clip:{x:Math.max(0,box.x+box.width/2-210),y:Math.max(0,box.y-10),width:420,height:Math.ceil(Math.min(820,box.height+35))},animations:'disabled'});
  }
  await p.setViewportSize({width:390,height:844});await patch(p,{clockFace:'flip',clockSeconds:true,secondsStyle:'face',clockSize:'stock',calendar:false,loginInfo:false});await p.screenshot({path:path.join(evidence,'mobile.png'),animations:'disabled'});
  await p.locator('.nf-ls-gear').click();await p.locator('.nf-ls-sec-label').evaluate(x=>x.scrollIntoView({block:'center',behavior:'instant'}));const rb=await p.locator('.nf-ls-sec-label').boundingBox();await p.screenshot({path:path.join(evidence,'controls.png'),clip:{x:5,y:Math.max(0,rb.y-35),width:380,height:Math.min(190,840-Math.max(0,rb.y-35))},animations:'disabled'});
 }finally{await p.close();}
}
(async()=>{for(const engine of (process.env.NF_ENGINE?[process.env.NF_ENGINE]:['chromium','webkit'])){
 const b=await (engine==='chromium'?chromium:webkit).launch(engine==='chromium'&&process.env.NF_CHROME?{executablePath:process.env.NF_CHROME,args:['--disable-gpu','--renderer-process-limit=1','--no-zygote']}:{});try{
 if(engine==='chromium')await proof(b);if(process.env.NF_LOGIN_SECONDS_PROOF_ONLY)continue;const n=await matrix(b,engine);await interactions(b,engine);console.log('PASS',engine,n,'seconds states; switch, retained native clock, zone semantics, midnight, hidden/resume, local persistence/reset, no pre-auth writes');
 }finally{await b.close();}
}})().catch(e=>{console.error(e);process.exitCode=1;});
