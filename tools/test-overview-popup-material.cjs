'use strict';
// Open the production report and watch flyout from real controls. Telemetry is synthetic.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const {lab,errors}=require('./test-overview-studio.cjs');
const root=process.env.NF_TEST_REPO||path.join(__dirname,'..');
const contrastFailures=[];
const netbar=fs.readFileSync(root+'/luci-theme-nightfall/htdocs/luci-static/resources/nightfall-netbar.js','utf8');
const set=(p,o)=>p.evaluate(o=>{for(const [k,v] of Object.entries(o))Nightfall.set(k,v)},o);
const inspect=loc=>loc.evaluate(e=>{
 const css=getComputedStyle(e),r=e.getBoundingClientRect();
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});canvas.width=canvas.height=1;
 const rgba=v=>{ctx.clearRect(0,0,1,1);ctx.fillStyle=v;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data]};
 const controls=[...e.querySelectorAll('button,textarea,.nf-safe-choices label')].filter(el=>el.getClientRects().length).map(el=>{const c=getComputedStyle(el),b=el.getBoundingClientRect();return {name:el.tagName+' '+(el.getAttribute('aria-label')||el.textContent||el.value||'').trim().slice(0,40),rect:[b.x,b.y,b.width,b.height],ink:rgba(c.color),fill:rgba(c.backgroundColor)}});
 return {controls,fill:rgba(css.backgroundColor),ink:rgba(css.color),filter:css.backdropFilter||css.webkitBackdropFilter||'none',
  r:[r.x,r.y,r.width,r.height],viewport:[innerWidth,innerHeight],client:[document.documentElement.clientWidth,document.documentElement.clientHeight],dim:rgba(getComputedStyle(e.querySelector('.nf-safe-note,small')||e).color)};
});
const lum=c=>c.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
const ratio=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
async function material(p,loc,name,width){
 let count=0;
 for(const preset of ['glass','materialglass','material'])for(const mode of ['light','dark'])for(const tone of ['auto','light','dark'])for(const glass of ['on','off']){
  const useGlass=preset!=='material'&&glass==='on';
  const dark=useGlass?tone==='dark'||tone==='auto'&&mode==='dark':mode==='dark';
  await set(p,{style:preset==='glass'?'glass':'',materialMode:preset!=='glass',materialGlass:preset==='materialglass',bg:preset==='glass'?'mica':'material',mode,glass,glassTone:tone,glassBlur:preset==='glass'?28:26,glassAlpha:100,accent:'#6157a4'});
  const s=await inspect(loc),label=JSON.stringify({name,width,preset,mode,tone,glass,s});
  assert.equal(s.filter.includes('blur('),useGlass,label);
  assert.equal(s.fill[3]<255,useGlass,label);
  assert.equal(lum(s.ink)>.5,dark,label);
  const [x,y,w,h]=s.r,[vw,vh]=s.viewport;
  assert(x>=0&&y>=0&&x+w<=vw+1&&y+h<=vh+1,label);
  // Native WebKit reserves 12px for a scrollbar without reducing innerWidth.
  if(name==='report')assert(Math.abs(x+w/2-s.client[0]/2)<=8&&Math.abs(y+h/2-s.client[1]/2)<=2,label);
  // A solid representative surface must maintain normal text contrast. For a translucent
  // surface use the fill's own palette; optical test below verifies actual compositing.
  assert(ratio(s.ink,s.fill)>=4.5&&ratio(s.dim,s.fill)>=4.5,label);
  count++;
 }
 return count;
}
async function sample(p,loc){
 const r=await loc.boundingBox(),png=(await p.screenshot()).toString('base64');
 return p.evaluate(async ({r,png})=>{const im=new Image();im.src='data:image/png;base64,'+png;await im.decode();const cv=document.createElement('canvas');cv.width=im.width;cv.height=im.height;const ctx=cv.getContext('2d');ctx.drawImage(im,0,0);const x=Math.floor(r.x+r.width/2-72),y=Math.floor(r.y+7);const red=[...ctx.getImageData(x,y,144,1).data].filter((_,i)=>i%4===0);return Math.max(...red)-Math.min(...red)}, {r,png});
}
const filterOff=loc=>loc.evaluate(e=>{e.style.setProperty('backdrop-filter','none','important');e.style.setProperty('-webkit-backdrop-filter','none','important')});
async function nativeControl(p,engine){
 await p.evaluate(()=>{const h=document.createElement('div');h.id='nf-native-popup-optical';h.style.cssText='position:fixed;left:300px;top:80px;width:220px;height:130px;z-index:100000;pointer-events:none;background:repeating-linear-gradient(90deg,black 0 16px,white 16px 32px)';const e=document.createElement('div');e.style.cssText='position:absolute;inset:10px;background:rgba(255,255,255,.4);backdrop-filter:blur(28px);-webkit-backdrop-filter:blur(28px)';h.append(e);document.body.append(h)});
 const loc=p.locator('#nf-native-popup-optical > div');
 const filtered=await sample(p,loc);await filterOff(loc);const raw=await sample(p,loc);
 await p.locator('#nf-native-popup-optical').evaluate(e=>e.remove());
 assert(raw>80,'native negative control has no stripe signal');
 const supported=filtered<raw/2;console.log(engine,'native optical control',{filtered,raw,supported});
 if(engine==='chromium')assert(supported,'Chromium native compositor must blur');
 if(!supported)console.log(engine,'LIMITATION: native compositor does not demonstrate backdrop blur; independent real transparency remains mandatory.');
 return supported;
}
async function optical(p,loc,name,preset,supported){
 await set(p,{style:preset==='glass'?'glass':'',materialMode:preset!=='glass',materialGlass:preset==='materialglass',bg:preset==='glass'?'mica':'material',mode:'light',glass:'on',glassTone:'auto',glassBlur:28,glassAlpha:100});
 await loc.evaluate((e,name)=>{const s=document.createElement('div');s.id='nf-popup-optical';s.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:'+(name==='watch'?219:1)+';background:repeating-linear-gradient(90deg,black 0 16px,white 16px 32px)';e.before(s)},name);
 let filtered,unfiltered;
 try{
  filtered=await sample(p,loc);await filterOff(loc);
  unfiltered=await sample(p,loc);
 }finally{await loc.evaluate(e=>{e.style.removeProperty('backdrop-filter');e.style.removeProperty('-webkit-backdrop-filter')});await p.locator('#nf-popup-optical').evaluate(e=>e.remove())}
 console.log('optical',name,preset,{filtered,unfiltered,supported});
 assert(unfiltered>35,name+' '+preset+' has no pixel-level transparency '+JSON.stringify({filtered,unfiltered}));
 if(supported)assert(filtered<unfiltered/2,name+' '+preset+' '+JSON.stringify({filtered,unfiltered}));
}
// Sample a known blank strip inside the production surface, away from border and
// glyphs. Uniform extremes plus alternating bands exercise the actual composited
// panel/backdrop, not merely its declared RGB. Include both real opposite tones.
async function actualContrast(p,loc,name,engine){
 let minimum=Infinity;
 for(const preset of ['glass','materialglass'])for(const [mode,glassTone,density=100] of [['light','auto'],['dark','auto'],['light','dark'],['dark','light'],['light','auto',40],['dark','auto',40],['light','dark',40],['dark','light',40]]){
  await set(p,{style:preset==='glass'?'glass':'',materialMode:preset!=='glass',materialGlass:preset==='materialglass',bg:preset==='glass'?'mica':'material',mode,glass:'on',glassTone,glassBlur:28,glassAlpha:density,accent:'#6157a4'});
  const inkState=await inspect(loc);
  for(const background of (density===40?[(glassTone==='dark'||glassTone==='auto'&&mode==='dark')?'#fff':'#000']:['#000','#fff','repeating-linear-gradient(90deg,black 0 64px,white 64px 128px)'])){
   await loc.evaluate((e,{name,background})=>{const s=document.createElement('div');s.id='nf-popup-contrast';s.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:'+(name==='watch'?219:1)+';background:'+background;e.before(s)}, {name,background});
   let value,controlValues;
   try{
    const r=await loc.boundingBox(),png=(await p.screenshot()).toString('base64');
    const measured=await p.evaluate(async ({r,png,controls})=>{const im=new Image();im.src='data:image/png;base64,'+png;await im.decode();const cv=document.createElement('canvas');cv.width=im.width;cv.height=im.height;const ctx=cv.getContext('2d');ctx.drawImage(im,0,0);const x=Math.round(r.x+r.width/2-72),y=Math.floor(r.y+7);const data=ctx.getImageData(x,y,144,1).data;const strip=Array.from({length:144},(_,i)=>[...data.slice(i*4,i*4+4)]);const controlBg=controls.map(c=>{const [cx,cy,w,h]=c.rect;return [...ctx.getImageData(Math.round(cx+w/2),Math.floor(cy+Math.min(4,h/5)),1,1).data]});return {strip,controlBg}},{r,png,controls:inkState.controls});
    value=Math.min(...measured.strip.flatMap(px=>[ratio(px,inkState.ink),ratio(px,inkState.dim)]));
    controlValues=inkState.controls.map((c,i)=>[c.name,ratio(measured.controlBg[i],c.ink)]);
   }finally{await p.locator('#nf-popup-contrast').evaluate(e=>e.remove())}
   minimum=Math.min(minimum,value);console.log('actual contrast',engine,name,preset,mode,glassTone,density,background,value.toFixed(2),'controls',JSON.stringify(controlValues.map(([n,v])=>[n,v.toFixed(2)])));
   if(value<4.5)contrastFailures.push({name,preset,mode,glassTone,density,background,value});for(const [control,v] of controlValues)if(v<4.5)contrastFailures.push({name,preset,mode,glassTone,density,background,control,value:v});
  }
 }
 console.log('actual contrast minimum',engine,name,minimum.toFixed(2));
}
async function graph(p){
 await set(p,{style:'glass',materialMode:false,materialGlass:false,bg:'mica',mode:'light',glass:'on',glassTone:'auto',chartSelect:true,chartCompare:true,chartEvents:true});
 await p.locator('.nf-tile[data-tile=cpu]').click();
 const dlg=p.locator('.nf-chart-dialog');await dlg.waitFor();
 await p.locator('.nf-chart-selection:not([hidden])').waitFor();
 const cmp=p.locator('.nf-chart-analysis-head button');await cmp.click();await p.locator('.nf-chart-ab:not([hidden])').waitFor();
 const backgrounds=await dlg.evaluate(e=>{
  const sels=['.nf-dlg-h','.nf-chart-dialog-scroll','.nf-chart-analysis','.nf-chart-selection','.nf-chart-ab','.nf-chart-events','.nf-chart-ab>svg'];
  return sels.map(s=>{const target=e.querySelector(s),c=target&&getComputedStyle(target);return [s,c?.backgroundColor,c?.backdropFilter,c?.position,CSS.supports('container-type','scroll-state')]});
 });
 console.log('graph inner',backgrounds);
 for(const [name,bg,filter,position,scrollState] of backgrounds){if(bg){const stickyFallback=name==='.nf-dlg-h'&&position==='sticky'&&!scrollState;assert(!/^rgb\(/.test(bg)&&(filter==='none'||stickyFallback),name+' opaque or nested blur '+bg+' '+filter)}}
 await p.keyboard.press('Escape');await dlg.waitFor({state:'detached'});
}
(async()=>{
 const engine=process.env.NF_TEST_ENGINE||'chromium',launch=engine==='chromium'?{args:['--disable-gpu','--renderer-process-limit=2']}:{};if(engine==='chromium'&&process.env.NF_TEST_BROWSER_EXEC)launch.executablePath=process.env.NF_TEST_BROWSER_EXEC;
 const b=await (engine==='webkit'?webkit:chromium).launch(launch);let states=0;
 try{for(const width of (process.env.NF_POPUP_WIDTHS||'320,390,1450').split(',').map(Number)){
  const p=await lab(b,'overview',{width,height:900});await p.emulateMedia({reducedMotion:'reduce'});const supported=width===1450?await nativeControl(p,engine):false;
  await set(p,{ovQuickCustomize:true,ovQuickOrder:'copy,wifi,wake,reboot,qr,board',ovQuickHidden:'wake,qr,board',ovSafeDiag:true});
  const copy=p.locator('.nf-quick-b .nf-qa').first();await copy.click();await copy.click();const report=p.locator('dialog.nf-safe-report[open]');await report.waitFor();
  states+=await material(p,report,'report',width);
  if(width===1450){for(const preset of ['glass','materialglass'])await optical(p,report,'report',preset,supported);await actualContrast(p,report,'report',engine);}
  await p.keyboard.press('Escape');await report.waitFor({state:'detached'});
  await p.waitForFunction(()=>document.activeElement===document.querySelector('.nf-quick-b .nf-qa'));
  await p.evaluate(source=>{const f={exec:(c,a)=>window.__exec(c,a||[]).then(stdout=>({stdout}))};const m=new Function('baseclass','fs','E','_',source.replace(/^'require[^\n]*\n/gm,''))({extend:o=>o},f,window.E,window._);m.__init__();},netbar);
  await set(p,{ovWatch:true,ovWatchMobile:true});
  const chip=p.locator('.nf-watch-chip').first(),watch=p.locator('.nf-watch-fly:not([hidden])');
  // The report opener is far down the page. Return to the visible header
  // before performing the same native tap/click as a phone/desktop user.
  await chip.scrollIntoViewIfNeeded();
  await p.waitForFunction(()=>{const b=document.querySelector('.nf-watch-chip');if(!b||b.getAttribute('aria-expanded')!=='false')return false;
   const r=b.getBoundingClientRect(),at=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return b.contains(at)});
  if(width<750)await chip.tap();else await chip.click();
  try{await watch.waitFor();assert.equal(await chip.getAttribute('aria-expanded'),'true');}
  catch(e){throw Error(engine+' '+width+' native watch opening: '+await chip.evaluate(b=>JSON.stringify({button:b.outerHTML,focus:document.activeElement?.outerHTML.slice(0,200),fly:b.parentElement.querySelector('.nf-watch-fly')?.outerHTML.slice(0,220),scrollY})),{cause:e});}
  states+=await material(p,watch,'watch',width);
  if(width===1450){for(const preset of ['glass','materialglass'])await optical(p,watch,'watch',preset,supported);await actualContrast(p,watch,'watch',engine);}
  await p.keyboard.press('Escape');await watch.waitFor({state:'hidden'});await set(p,{ovWatch:false});
  await graph(p);await p.close();
 }}finally{await b.close()}
 assert.deepEqual(errors,[]);assert.deepEqual(contrastFailures,[],'actual screenshot contrast failures');console.log('PASS',engine,states,'real popup material states');
})().catch(err=>{console.error(err);process.exit(1)});
