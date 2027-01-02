'use strict';
// Browser regression against production native sign-in markup and its local
// gear. No traffic reaches a router; all credentials and summary data are fixtures.
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {native}=require('./smoke-login-studio.js');
const {PNG}=require('playwright-core/lib/utilsBundle'),engine=process.env.NF_TEST_ENGINE||'chromium';
const lum=c=>c.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0),ratio=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
const median=xs=>xs.sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const frame=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const stripes='repeating-linear-gradient(90deg,black 0 12px,white 12px 24px)';
const failures=[];
const check=(x,msg)=>{if(!x)failures.push(msg);};
async function addBg(p){await p.evaluate(()=>{const z=document.createElement('div');z.id='nf-optical-bg';z.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:2';document.body.insertBefore(z,document.querySelector('#modal_overlay'));});}
const bg=async(p,value)=>{await p.locator('#nf-optical-bg').evaluate((e,v)=>e.style.setProperty('background',v,'important'),value);await frame(p)};
async function patch(p,loc,at=.05){
 const im=PNG.sync.read(await loc.screenshot({animations:'disabled'}));
 const cx=Math.floor(im.width/2),halfw=Math.min(70,Math.floor(im.width*.31)),y=Math.max(5,Math.round(im.height*at)),points=[];
 for(let iy=y;iy<Math.min(y+3,im.height-5);iy++)for(let x=cx-halfw;x<cx+halfw;x++){const i=(iy*im.width+x)*4;points.push([...im.data.subarray(i,i+3)])}return points;
}
const range=a=>{const x=a.map(c=>c[0]).sort((a,b)=>a-b);return x[Math.floor(x.length*.9)]-x[Math.floor(x.length*.1)]};
const diff=(a,b)=>median(a.map((x,i)=>Math.max(...x.map((v,j)=>Math.abs(v-b[i][j])))));
async function control(p){
 await p.evaluate(s=>{const h=document.createElement('div');h.id='nf-optical-control';h.style.cssText='position:fixed;left:200px;top:60px;width:220px;height:110px;z-index:100000;pointer-events:none;background:'+s;const a=document.createElement('div');a.style.cssText='position:absolute;inset:6px;background:rgba(255,255,255,.4);backdrop-filter:blur(28px);-webkit-backdrop-filter:blur(28px)';h.append(a);document.body.append(h)},stripes);
 const loc=p.locator('#nf-optical-control > div'),on=range(await patch(p,loc,.4));await loc.evaluate(e=>{e.style.setProperty('backdrop-filter','none','important');e.style.setProperty('-webkit-backdrop-filter','none','important')});await frame(p);const off=range(await patch(p,loc,.4));await p.locator('#nf-optical-control').evaluate(e=>e.remove());const optical=off>80&&on<off*.3;console.log(engine,'native optical calibration',{on,off,optical});if(!optical)console.log(engine,'LIMITATION: native positive control cannot optically demonstrate backdrop blur; independent transparency required.');assert(off>80&&(!engine.includes('chromium')||optical));return optical;
}
async function optical(p,loc,label,expect,optical,at=.025){
 const prop=await loc.evaluate(e=>{const s=getComputedStyle(e),c=document.createElement('canvas'),x=c.getContext('2d');c.width=c.height=1;x.fillStyle=s.backgroundColor;x.fillRect(0,0,1,1);return {bg:s.backgroundColor,alpha:x.getImageData(0,0,1,1).data[3],blur:s.backdropFilter||s.webkitBackdropFilter,ink:s.color,rect:[e.getBoundingClientRect().width,e.getBoundingClientRect().height]}});
 await bg(p,'rgb(24 76 150)');const blue=await patch(p,loc,at);await bg(p,'rgb(238 127 36)');const orange=await patch(p,loc,at);const delta=diff(blue,orange);
 await bg(p,stripes);const filtered=range(await patch(p,loc,at));
 await loc.evaluate(e=>{e.style.setProperty('backdrop-filter','none','important');e.style.setProperty('-webkit-backdrop-filter','none','important')});await frame(p);const raw=range(await patch(p,loc,at));
 await loc.evaluate(e=>{e.style.removeProperty('backdrop-filter');e.style.removeProperty('-webkit-backdrop-filter')});await frame(p);
 console.log(engine,label,{expect,delta,filtered,raw,...prop});
 check(expect?prop.blur.includes('blur(')&&prop.alpha<254&&delta>=8&&raw>=12:prop.blur==='none'&&prop.alpha>=254&&delta<=4,label+' transparency/filter mismatch '+JSON.stringify({expect,delta,filtered,raw,prop}));
 if(expect&&optical)check(filtered<raw*.45,label+' failed real blur '+JSON.stringify({filtered,raw}));
 return {delta,filtered,raw,prop};
}
function inkPixels(a,z,rect){
 const rs=[],x0=Math.max(0,Math.ceil(rect.x)+3),x1=Math.min(a.width,Math.floor(rect.x+rect.width)-3),y0=Math.max(0,Math.ceil(rect.y)+2),y1=Math.min(a.height,Math.floor(rect.y+rect.height)-2);
 for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
  const i=(y*a.width+x)*4,v=[...a.data.subarray(i,i+3)],w=[...z.data.subarray(i,i+3)];
  if(Math.max(...v.map((q,j)=>Math.abs(q-w[j])))>20)rs.push(ratio(v,w));
 }
 rs.sort((a,b)=>a-b);return {q:rs[Math.floor(rs.length*.95)]||0,n:rs.length};
}
async function glyph(p,loc,label){
 const a=PNG.sync.read(await loc.screenshot({animations:'disabled'}));
 await loc.evaluate(e=>{e.style.setProperty('color','transparent','important');e.style.setProperty('text-shadow','none','important')});await frame(p);
 const z=PNG.sync.read(await loc.screenshot({animations:'disabled'}));
 await loc.evaluate(e=>{e.style.removeProperty('color');e.style.removeProperty('text-shadow')});
 const {q,n}=inkPixels(a,z,{x:0,y:0,width:a.width,height:a.height});
 console.log(engine,label,'glyph contrast p95',q.toFixed(2),'pixels',n);check(q>=4.5,label+' poor glyph contrast '+q);return q;
}
async function glyphGroup(p,label,entries){
 // One actual viewport shot per phase; sample each independent glyph against
 // its own identical rendered background. No geometry or material CSS changes.
 const rects=await Promise.all(entries.map(async ([key,el])=>[key,await el.boundingBox()]));
 const shot=async()=>PNG.sync.read(await p.screenshot({animations:'disabled'}));
 const a=await shot();
 for(const [,el]of entries)await el.evaluate(e=>{e.style.setProperty('color','transparent','important');e.style.setProperty('text-shadow','none','important')});
 await frame(p);const z=await shot();
 for(const [,el]of entries)await el.evaluate(e=>{e.style.removeProperty('color');e.style.removeProperty('text-shadow')});
 const qs=rects.map(([key,r])=>{const {q,n}=inkPixels(a,z,r);console.log(engine,label+'/'+key,'glyph contrast p95',q.toFixed(2),'pixels',n);check(q>=4.5,label+'/'+key+' poor glyph contrast '+q);return q;});
 return Math.min(...qs);
}
async function selected(p,group,label){
 const g=p.getByRole('group',{name:group,exact:true}),a=g.getByRole('button').first(),b=g.getByRole('button').nth(1);
 const grab=async(el)=>PNG.sync.read(await el.screenshot({animations:'disabled'}));
 await a.click();await p.mouse.move(640,5);await frame(p);assert.equal(await a.getAttribute('aria-pressed'),'true');assert.equal(await b.getAttribute('aria-pressed'),'false');const active=await grab(a);
 await b.click();await p.mouse.move(640,5);await frame(p);assert.equal(await a.getAttribute('aria-pressed'),'false');assert.equal(await b.getAttribute('aria-pressed'),'true');const inactive=await grab(a);
 assert.equal(active.width,inactive.width);assert.equal(active.height,inactive.height);
 const ratios=[];for(let i=0;i<active.data.length;i+=4){const x=[...active.data.subarray(i,i+3)],y=[...inactive.data.subarray(i,i+3)];if(Math.max(...x.map((v,j)=>Math.abs(v-y[j])))>8)ratios.push(ratio(x,y))}
 ratios.sort((a,b)=>a-b);const q=ratios[Math.floor(ratios.length*.95)]||1,points3=ratios.filter(v=>v>=3).length;
 console.log(engine,label,group,'selected marker',q.toFixed(2),points3,'pixels at 3:1+');check(q>=3&&points3>=12,label+' invisible selected marker '+group);return q;
}
async function focusRing(p,el,label){
 await el.evaluate(e=>e.blur());await p.mouse.move(3,3);await frame(p);
 const box=await el.boundingBox(),x=Math.floor(box.x)-4,y=Math.floor(box.y)-4,w=Math.ceil(box.width)+8,h=Math.ceil(box.height)+8;
 const grab=async()=>PNG.sync.read(await p.screenshot({clip:{x,y,width:w,height:h},animations:'disabled'}));
 const a=await grab();await p.keyboard.press('Tab');await el.focus();await frame(p);const b=await grab();
 const rs=[];for(let iy=0;iy<h;iy++)for(let ix=0;ix<w;ix++){
  if(!(x+ix<box.x||x+ix>=box.x+box.width||y+iy<box.y||y+iy>=box.y+box.height))continue;
  const i=(iy*w+ix)*4,v=[...a.data.subarray(i,i+3)],z=[...b.data.subarray(i,i+3)];if(Math.max(...v.map((q,j)=>Math.abs(q-z[j])))>8)rs.push(ratio(v,z));
 }
 rs.sort((a,b)=>a-b);const q=rs[Math.floor(rs.length*.95)]||1,n=rs.filter(v=>v>=3).length;
 check(await el.evaluate(e=>e.matches(':focus-visible'))&&q>=3&&n>=12,label+' invisible keyboard focus '+JSON.stringify({q,n}));console.log(engine,label,'focus marker',q.toFixed(2),n);return q;
}
const cases=[
 ['liquid-on',{style:'glass',glass:'on',accent:'#0a84ff'},null,true,true,false],
 ['liquid-off',{style:'glass',glass:'off',accent:'#0a84ff'},null,false,false,false],
 ['android-solid',{style:'',materialMode:true,materialGlass:false,glass:'off',accent:'#6157a4'},null,false,false,false],
 ['android-glass',{style:'',materialMode:true,materialGlass:true,glass:'on',accent:'#6157a4'},null,true,true,false],
 ['android-glass-off',{style:'',materialMode:true,materialGlass:true,glass:'off',accent:'#6157a4'},null,false,false,false],
 ['forced-mac-on-global-off',{style:'glass',glass:'off',accent:'#0a84ff'},'macOS',true,true,true],
 ['forced-material-on-global-glass',{style:'glass',glass:'on',accent:'#0a84ff'},'Android / Material',false,false,false],
 ['forced-fluent-on-android-glass',{style:'',materialMode:true,materialGlass:true,glass:'on',accent:'#6157a4'},'Windows 11 / Fluent',false,false,false],
 ['forced-gnome-on-glass',{style:'glass',glass:'on',accent:'#0a84ff'},'GNOME',false,false,false],
 ['liquid-forced-dark-tone',{style:'glass',glass:'on',glassTone:'dark',glassAlpha:40,accent:'#0a84ff'},null,true,true,false,'light'],
 ['liquid-forced-light-tone',{style:'glass',glass:'on',glassTone:'light',glassAlpha:40,accent:'#0a84ff'},null,true,true,false,'dark'],
];

async function metricSelection(b){
 let count=0,minSelected=Infinity,minFocus=Infinity;
 for(const materialGlass of [false,true])for(const mode of ['light','dark']){
  const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  try{
   const {errors,calls}=await native(p,'lan',mode,null,{}, {style:'',materialMode:true,materialGlass,glass:materialGlass?'on':'off',accent:'#6157a4',motion:false,constLogin:false});
   await p.addStyleTag({content:'*,*::before,*::after{transition:none!important;animation-duration:0s!important}'});
   const shared=await p.evaluate(()=>localStorage.getItem('nightfall-prefs-v1'));
   assert.equal(await p.locator('.nf-stats .nf-st').count(),3,'authorized LAN summary missing');
   await p.locator('.nf-ls-gear').click();
   const opener=p.locator('.nf-ls-cell').first().locator('button').first(),list=p.locator('.nf-ls-list[role=listbox]');
   async function open(){await opener.focus();await p.keyboard.press('Enter');await list.waitFor();assert.equal(await opener.getAttribute('aria-expanded'),'true');}
   async function closeCheck(){await list.waitFor({state:'detached'});assert.equal(await opener.getAttribute('aria-expanded'),'false');assert(await opener.evaluate(e=>document.activeElement===e),'metric picker failed focus restoration');}
   const options=()=>list.getByRole('option');
   const grab=async(el)=>PNG.sync.read(await el.screenshot({animations:'disabled'}));
   const score=(a,z,restrict=null)=>{
    assert(a.width===z.width&&a.height===z.height,'metric geometry changed');const values=[];
    for(let y=0;y<a.height;y++)for(let x=0;x<a.width;x++){if(restrict&&!restrict(x,y))continue;const i=(y*a.width+x)*4,v=[...a.data.subarray(i,i+3)],w=[...z.data.subarray(i,i+3)];if(Math.max(...v.map((q,j)=>Math.abs(q-w[j])))>8)values.push(ratio(v,w))}
    values.sort((a,b)=>a-b);return {p95:values[Math.floor(values.length*.95)]||1,points3:values.filter(v=>v>=3).length};
   };
   for(const a11y of ['normal','forced','reduced']){
    const label=(materialGlass?'android-glass':'android-solid')+'/'+mode+'/metric/'+a11y;
    if(a11y==='reduced'&&engine!=='chromium'){console.log(engine,label,'CDP unavailable');continue}
    await p.emulateMedia({forcedColors:a11y==='forced'?'active':'none'});
    if(a11y==='forced'&&!await p.evaluate(()=>matchMedia('(forced-colors:active)').matches)){console.log(engine,label,'forced colors unavailable');continue}
    let cdp;if(a11y==='reduced'){cdp=await p.context().newCDPSession(p);await cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-transparency',value:'reduce'}]});assert(await p.evaluate(()=>matchMedia('(prefers-reduced-transparency:reduce)').matches));}
    await open();const net=options().nth(0),speed=options().nth(1),last=options().last();
    assert.equal(await net.getAttribute('aria-selected'),'true');
    await p.keyboard.press('ArrowUp');assert(await last.evaluate(e=>document.activeElement===e&&e.matches(':focus-visible')),'ArrowUp did not focus last option');
    assert.equal(await net.getAttribute('aria-selected'),'true','focus movement changed the selected metric');
    await p.keyboard.press('ArrowDown');await p.keyboard.press('ArrowDown');assert(await speed.evaluate(e=>document.activeElement===e&&e.matches(':focus-visible')));
    assert.equal(await speed.getAttribute('aria-selected'),'false');
    const chosen=await grab(net);await speed.scrollIntoViewIfNeeded();
    const box=await speed.boundingBox(),x=Math.max(0,Math.floor(box.x)-4),y=Math.max(0,Math.floor(box.y)-4),w=Math.ceil(box.width)+8,h=Math.ceil(box.height)+8;
    const frameShot=async()=>PNG.sync.read(await p.screenshot({clip:{x,y,width:w,height:h},animations:'disabled'}));
    const focused=await frameShot();await p.keyboard.press('ArrowDown');await frame(p);const unfocused=await frameShot();
    const fr=score(focused,unfocused,(ix,iy)=>(x+ix<box.x||x+ix>=box.x+box.width)&&iy>=h*.25&&iy<h*.75);
    check(fr.p95>=3&&fr.points3>=12,label+' independent keyboard outline missing '+JSON.stringify(fr));minFocus=Math.min(minFocus,fr.p95);
    await p.keyboard.press('ArrowUp');await p.keyboard.press('Enter');await closeCheck();
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('nightfall-login-local-v1')).loginCells[0]),'speed');
    await open();assert.equal(await options().nth(1).getAttribute('aria-selected'),'true');assert.equal(await options().nth(0).getAttribute('aria-selected'),'false');
    const ordinary=await grab(options().nth(0)),sr=score(chosen,ordinary);
    check(sr.p95>=3&&sr.points3>=12,label+' selected metric invisible '+JSON.stringify(sr));minSelected=Math.min(minSelected,sr.p95);
    await p.keyboard.press('ArrowUp');await p.keyboard.press('Escape');await closeCheck();
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('nightfall-login-local-v1')).loginCells[0]),'speed','Escape committed an unselected metric');
    await open();await p.keyboard.press('ArrowUp');await p.keyboard.press('Enter');await closeCheck();assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('nightfall-login-local-v1')).loginCells[0]),'net');
    if(cdp){await cdp.send('Emulation.setEmulatedMedia',{features:[]});await cdp.detach()}
    count++;console.log(engine,label,{selected:sr,focus:fr});
   }
   assert.equal(await p.evaluate(()=>localStorage.getItem('nightfall-prefs-v1')),shared,'metric choice changed global prefs');
   assert(!calls.some(c=>c[0]==='POST'));assert.deepEqual(errors,[]);
  }finally{await p.close()}
 }
 console.log(engine,'metric selection RESULT',{count,minSelected,minFocus});return {count,minSelected,minFocus};
}
(async()=>{
 const options=engine==='chromium'?{args:['--disable-gpu','--renderer-process-limit=2']}:{};if(engine==='chromium'&&process.env.NF_TEST_BROWSER_EXEC)options.executablePath=process.env.NF_TEST_BROWSER_EXEC;
 const b=await (engine==='webkit'?webkit:chromium).launch(options);let count=0,min=Infinity,minMarker=Infinity,minFocus=Infinity,calibrated;
 try{
 for(const [name,preset,local,formGlass,dialogGlass,gearGlass,onlyMode] of cases){
  for(const mode of onlyMode?[onlyMode]:['light','dark']){
   const p=await b.newPage({viewport:{width:1280,height:940},reducedMotion:'reduce'});try{
    const label=name+'/'+mode;
    const {calls,errors}=await native(p,'off',mode,null,{}, {...preset,constLogin:false,motion:false,loginClock:false,loginInfo:true,loginBg:'flat'});
    await p.addStyleTag({content:'*,*::before,*::after{transition:none!important;animation-duration:0s!important}'});
    if(calibrated===undefined)calibrated=await control(p);
    if(local){await p.locator('.nf-ls-gear').click();await p.getByRole('group',{name:'Стиль экрана входа',exact:true}).getByRole('button',{name:local,exact:true}).click();await p.locator('.nf-ls-close').click();}
    const form=p.locator('.modal.login'),gear=p.locator('.nf-ls-gear');
    const before=await p.evaluate(()=>({saved:localStorage.getItem('nightfall-prefs-v1'),local:localStorage.getItem('nightfall-login-local-v1')}));
    const policy=await p.evaluate(()=>({d:{...document.querySelector('#view').dataset},summary:document.querySelectorAll('.nf-stats').length,identity:window.__form===document.querySelector('form')&&window.__pw===document.querySelector('#luci_password')}));
    check(policy.d.loginPolicy==='off'&&policy.d.local==='0'&&policy.summary===0&&policy.identity&&!['net','ms','up','rel','temp','cpu','mem','rx','tx','spd','cl','host','model'].some(x=>x in policy.d),label+' pre-auth policy leak '+JSON.stringify(policy));
    await addBg(p);
    await optical(p,form,label+'/form',formGlass,calibrated,.025);
    await optical(p,gear,label+'/gear',gearGlass,calibrated,.1);
    // Actual panel glyphs against user-visible compositing over contrasting
    // bright and dark scenes. A blank form is still the exact native form.
    await p.locator('#luci_username').fill('fixture');await p.locator('#luci_password').fill('fixture-secret');await p.locator('#luci_password').evaluate(e=>e.blur());
    for(const backdrop of ['#fff','#000']){
     await bg(p,backdrop);
     const q=await glyphGroup(p,label+'/'+backdrop,[['heading',form.locator('h4')],['label',form.locator('label[for=luci_username]')],['username',p.locator('#luci_username')],['password',p.locator('#luci_password')],['submit',form.locator('button.important')],['gear',gear]]);min=Math.min(min,q);
    }
    const submit=form.locator('button.important');await bg(p,mode==='dark'?'#fff':'#000');await submit.hover();min=Math.min(min,await glyph(p,submit,label+'/submit-hover'));await p.mouse.down();try{min=Math.min(min,await glyph(p,submit,label+'/submit-active'));}finally{await p.mouse.move(3,3);await p.mouse.up();}
    minFocus=Math.min(minFocus,await focusRing(p,submit,label+'/submit'));
    await gear.click();const dlg=p.locator('.nf-ls-dialog[open]');await dlg.waitFor();
    check(await p.locator('.nf-ls-cell').count()===0,label+' private summary editor exposed');
    await optical(p,dlg,label+'/gear-dialog',dialogGlass,calibrated,.008);
    await bg(p,mode==='dark'?'#fff':'#000');const close=dlg.locator('.nf-ls-close');min=Math.min(min,await glyph(p,close,label+'/gear-close'));
    if(['android-glass','forced-material-on-global-glass','liquid-on','forced-mac-on-global-off','liquid-forced-dark-tone','liquid-forced-light-tone'].includes(name)){
     for(const g of ['Компоновка','Тип часов'])minMarker=Math.min(minMarker,await selected(p,g,label+'/normal'));
     const markerButton=p.getByRole('group',{name:'Компоновка',exact:true}).getByRole('button').first();
     minFocus=Math.min(minFocus,await focusRing(p,markerButton,label+'/gear-option'));
     await p.emulateMedia({forcedColors:'active'});await frame(p);
     if(await p.evaluate(()=>matchMedia('(forced-colors:active)').matches)){
      for(const g of ['Компоновка','Тип часов'])minMarker=Math.min(minMarker,await selected(p,g,label+'/forced-colors'));
      for(const [part,loc,at] of [['form',form,.025],['gear',gear,.1],['gear-dialog',dlg,.008]])await optical(p,loc,label+'/forced-colors/'+part,false,calibrated,at);
     }else console.log(engine,'forced colors emulation not supported');
     await p.emulateMedia({forcedColors:'none'});
     if(engine==='chromium'){
      const cdp=await p.context().newCDPSession(p);await cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-transparency',value:'reduce'}]});await frame(p);
      assert(await p.evaluate(()=>matchMedia('(prefers-reduced-transparency:reduce)').matches));
      for(const g of ['Компоновка','Тип часов'])minMarker=Math.min(minMarker,await selected(p,g,label+'/reduced-transparency'));
      for(const [part,loc,at] of [['form',form,.025],['gear',gear,.1],['gear-dialog',dlg,.008]])await optical(p,loc,label+'/reduced-transparency/'+part,false,calibrated,at);
      await cdp.send('Emulation.setEmulatedMedia',{features:[]});await cdp.detach();
     }else console.log(engine,'reduced-transparency CDP emulation unavailable; no visual claim');
     // Restore the exact local layout/clock preferences used before testing.
     await p.evaluate(v=>{const k='nightfall-login-local-v1';if(v)localStorage.setItem(k,v);else localStorage.removeItem(k);window.dispatchEvent(new StorageEvent('storage',{key:k,newValue:v}));},before.local);await frame(p);
    }
    await close.click();await dlg.waitFor({state:'detached'});
    const after=await p.evaluate(()=>({saved:localStorage.getItem('nightfall-prefs-v1'),local:localStorage.getItem('nightfall-login-local-v1'),same:window.__form===document.querySelector('form')&&window.__pw===document.querySelector('#luci_password'),pw:document.querySelector('#luci_password').value,all:JSON.stringify(Object.entries(localStorage))}));
    check(before.saved===after.saved&&before.local===after.local&&after.same&&after.pw==='fixture-secret'&&!after.all.includes('fixture-secret'),label+' local / credential state changed');
    check(!calls.some(c=>c[0]==='POST')&&errors.length===0,label+' unexpected POST or page error');
    count++;console.log(engine,label,'COMPLETE');
   }finally{await p.close()}
  }
 }
 const metric=await metricSelection(b);
 console.log(engine,'RESULT',{count,min,minMarker,minFocus,calibrated,metric,failures});
 }finally{await b.close()}if(failures.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exit(1)});
