'use strict';
// Independent pixel checks of actual button glyphs and focus indicators. All
// telemetry and clipboard output are fixture-only, entirely within this page.
const fs=require('node:fs'),path=require('node:path'),root=process.env.NF_TEST_REPO||path.join(__dirname,'..'),{lab,errors}=require('./test-overview-studio.cjs'),{chromium,webkit}=require('playwright'),{PNG}=require('playwright-core/lib/utilsBundle'),assert=require('node:assert/strict');
const n=fs.readFileSync(root+'/luci-theme-nightfall/htdocs/luci-static/resources/nightfall-netbar.js','utf8');
const lum=c=>c.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0),ratio=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
(async()=>{const engine=process.env.NF_TEST_ENGINE||'chromium',launch=engine==='chromium'?{args:['--disable-gpu']}:{};if(engine==='chromium'&&process.env.NF_TEST_BROWSER_EXEC)launch.executablePath=process.env.NF_TEST_BROWSER_EXEC;const b=await (engine==='webkit'?webkit:chromium).launch(launch);let count=0,min=Infinity,ringMin=Infinity,ringCount=0;const failures=[];try{
const p=await lab(b,'overview',{width:1000,height:840});
await p.emulateMedia({reducedMotion:'reduce'});await p.addStyleTag({content:'*,*::before,*::after{transition:none!important;animation-duration:0s!important}'});
const frame=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const set=async o=>{await p.evaluate(o=>{for(const [k,v]of Object.entries(o))Nightfall.set(k,v)},o);await frame()};
const shot=async loc=>PNG.sync.read(await loc.screenshot({animations:'disabled'}));
await p.evaluate(()=>{window.__testCopy=[];Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{window.__testCopy.push(t)}},configurable:true});document.execCommand=(s)=>{if(s==='copy'){window.__testCopy.push(document.activeElement?.value||'');return true}return false}});
async function focusRing(loc,tag,name){
 await loc.evaluate(e=>e.blur());await p.mouse.move(3,3);await frame();
 const box=await loc.boundingBox(),x=Math.floor(box.x)-4,y=Math.floor(box.y)-4,w=Math.ceil(box.width)+8,h=Math.ceil(box.height)+8;
 const grab=async()=>PNG.sync.read(await p.screenshot({clip:{x,y,width:w,height:h},animations:'disabled'}));
 const a=await grab();await p.keyboard.press('Tab');await loc.focus();await frame();const f=await grab();
 const c=await loc.evaluate(e=>{const s=getComputedStyle(e);return {focus:e.matches(':focus-visible'),outline:s.outline,offset:s.outlineOffset}});
 const vals=[];
 for(let iy=0;iy<h;iy++)for(let ix=0;ix<w;ix++){
  const outside=x+ix<box.x||x+ix>=box.x+box.width||y+iy<box.y||y+iy>=box.y+box.height;
  if(!outside)continue;
  const i=(iy*w+ix)*4,v=[...a.data.subarray(i,i+3)],z=[...f.data.subarray(i,i+3)];
  if(Math.max(...v.map((q,j)=>Math.abs(q-z[j])))>10)vals.push(ratio(v,z));
 }
 vals.sort((a,b)=>a-b);const q=vals[Math.floor(vals.length*.95)]||0;
 // An almost invisible thin outline must not pass simply because one
 // anti-aliased pixel changed. At least one visible ink edge must persist.
 ringCount++;ringMin=Math.min(ringMin,q);
 console.log(engine,tag,name,'focus outline pixel ratio p95',q.toFixed(2),JSON.stringify(c),'points',vals.length);
 if(!c.focus||q<3||vals.filter(v=>v>=3).length<12)failures.push({tag,name,focusRing:q,points:vals.length,c});
}
async function verify(loc,tag){
 const name=await loc.evaluate(e=>e.getAttribute('aria-label')||e.textContent.trim());
 await focusRing(loc,tag,name);
 for(const state of ['idle','focus-visible','hover']){
  await loc.evaluate(e=>e.blur());
  await p.mouse.move(3,3);
  if(state==='focus-visible'){await p.keyboard.press('Tab');await loc.focus()}
  if(state==='hover')await loc.hover();
  await frame();
  const c=await loc.evaluate(e=>{const s=getComputedStyle(e);return {focus:e.matches(':focus-visible'),hover:e.matches(':hover'),color:s.color,background:s.backgroundColor,outline:s.outline,disabled:e.disabled}});
  const a=await shot(loc);
  // Hide only the glyphs; compare exact same rendered pixel against its
  // own backdrop. Ignore borders (currentColor may be used there).
  await loc.evaluate(e=>{e.style.setProperty('color','transparent','important');e.style.setProperty('text-shadow','none','important')});
  await frame();
  const z=await shot(loc);
  await loc.evaluate(e=>{e.style.removeProperty('color');e.style.removeProperty('text-shadow')});
  const values=[];
  for(let y=4;y<a.height-4;y++)for(let x=4;x<a.width-4;x++){
   const i=(y*a.width+x)*4;
   if(a.width!==z.width||a.height!==z.height)throw Error('button moved '+tag+' '+name);
   const v=[...a.data.subarray(i,i+3)],w=[...z.data.subarray(i,i+3)];
   if(Math.max(...v.map((q,j)=>Math.abs(q-w[j])))>20)values.push(ratio(v,w));
  }
  values.sort((a,b)=>a-b);
  const peak=values[Math.floor(values.length*.95)]||0;
  min=Math.min(min,peak);count++;
  console.log(tag,name,state,'pixel ratio p95',peak.toFixed(2),JSON.stringify(c));
  if(peak<4.5||state==='focus-visible'&&!c.focus||state==='hover'&&!c.hover||state==='idle'&&(c.focus||c.hover))failures.push({tag,name,state,peak,c});
 }
}
async function contrast(parent,type,bg,tag){
 await parent.evaluate((e,{type,bg})=>{const s=document.createElement('div');s.id='nf-button-bg';s.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:'+(type==='watch'?219:1)+';background:'+bg;e.before(s)}, {type,bg});
 try{const btns=parent.locator('button');for(let i=0;i<await btns.count();i++)await verify(btns.nth(i),tag)}
 finally{await p.locator('#nf-button-bg').evaluate(e=>e.remove())}
}
await set({ovQuickCustomize:true,ovQuickOrder:'copy,wifi,wake,reboot,qr,board',ovQuickHidden:'wake,qr,board',ovSafeDiag:true});
await p.evaluate(source=>{const f={exec:(c,a)=>window.__exec(c,a||[]).then(stdout=>({stdout}))};const m=new Function('baseclass','fs','E','_',source.replace(/^'require[^\n]*\n/gm,''))({extend:o=>o},f,window.E,window._);m.__init__();},n);
for(const preset of ['glass','materialglass'])for(const [mode,tone,bg,accent] of [['light','dark','#fff','#ffff00'],['dark','light','#000','#111100']]){
const tag=[preset,mode,tone,accent].join('/');
await set({style:preset==='glass'?'glass':'',materialMode:preset!=='glass',materialGlass:preset==='materialglass',bg:preset==='glass'?'mica':'material',mode,glass:'on',glassTone:tone,glassBlur:28,glassAlpha:40,accent});
const copy=p.locator('.nf-quick-b .nf-qa').first();await copy.click();await copy.click();const report=p.locator('dialog.nf-safe-report[open]');await report.waitFor();
await contrast(report,'report',bg,tag);
const btn=report.locator('.nf-safe-foot .cbi-button-positive'),beforeCopy=await p.evaluate(()=>window.__testCopy.length);await p.keyboard.press('Tab');await btn.focus();await p.keyboard.press('Enter');await frame();assert.equal(await p.evaluate(()=>window.__testCopy.length),beforeCopy+1,'keyboard copy did not fire exactly once');assert(await p.evaluate(()=>!/(192\.0\.2\.|02:00:00|Demo OpenWrt|SSID|wireless|interface)/.test(window.__testCopy.at(-1))),'private fixture identifiers in report');
const close=report.locator('.nf-safe-head button');await close.focus();await p.keyboard.press('Enter');await report.waitFor({state:'detached'});
assert(await copy.evaluate(e=>e===document.activeElement),'close should restore focus');
await set({ovWatch:true,ovWatchMobile:true});
const opener=p.locator('.nf-watch-chip').first();await opener.focus();await p.keyboard.press('Enter');const watch=p.locator('.nf-watch-fly:not([hidden])');await watch.waitFor();
assert.equal(await opener.getAttribute('aria-expanded'),'true');
await contrast(watch,'watch',bg,tag);
await watch.locator('button').focus();await p.keyboard.press('Enter');await watch.waitFor({state:'hidden'});await p.locator('.nf-pop.open').waitFor();
await p.evaluate(()=>document.querySelector('.nf-pop.open .nf-pop-x')?.click());
assert.equal(await opener.getAttribute('aria-expanded'),'false');await set({ovWatch:false});
}
console.log('RESULT',engine,count,'UI states, minimum pixel p95',min,ringCount,'focus rings, minimum pixel p95',ringMin,'failures',JSON.stringify(failures),errors);if(failures.length||errors.length)process.exitCode=1;
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
