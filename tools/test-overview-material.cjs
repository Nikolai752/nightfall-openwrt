'use strict';
// Pixel regression: the generic native chart surface must never paint over
// the Overview's decorative SVG outline. A CSS blur string alone is not proof.
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {lab,errors}=require('./test-overview-studio.cjs');
const {PNG}=require('playwright-core/lib/utilsBundle');
const engine=process.env.NF_TEST_ENGINE||'chromium';
const shapes=['circle','oval','squircle','bevel','capsule','hex','asym','flower','organic','pebble','star'];
const failures=[];
const check=(condition,message)=>{if(!condition)failures.push(message);};
const frame=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const set=(p,o)=>p.evaluate(o=>{for(const [k,v] of Object.entries(o))Nightfall.set(k,v)},o);
async function shot(el){
 return PNG.sync.read(await el.screenshot({animations:'disabled'}));
}
function center(im){
 const result=[];
 // Centered patch stays inside even the narrow waist of a star.
 for(let y=Math.floor(im.height*.46);y<Math.floor(im.height*.54);y++)
 for(let x=Math.floor(im.width*.35);x<Math.floor(im.width*.65);x++){
  const i=(y*im.width+x)*4;result.push([...im.data.subarray(i,i+3)]);
 }
 return result;
}
const median=xs=>xs.sort((a,b)=>a-b)[Math.floor(xs.length/2)];
function change(a,b){return median(a.map((v,i)=>Math.max(...v.map((c,j)=>Math.abs(c-b[i][j])))));}
function range(a){
 // With black/white stripes all channels should co-vary. Use a robust range
 // (ignore a handful of anti-aliased pixels) rather than one arbitrary sample.
 const vals=a.map(v=>v[0]).sort((a,b)=>a-b);
 return vals[Math.floor(vals.length*.9)]-vals[Math.floor(vals.length*.1)];
}
const stripes='repeating-linear-gradient(90deg, #000 0 6px, #fff 6px 12px)';
async function nativeControl(p){
 await p.evaluate(stripes=>{
  const host=document.createElement('div');host.id='nf-native-blur-control';host.style.cssText='position:fixed;top:80px;left:300px;width:220px;height:130px;z-index:100000;pointer-events:none;background:'+stripes;
  const panel=document.createElement('div');panel.style.cssText='position:absolute;inset:10px;background:rgba(255,255,255,.4);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px)';host.append(panel);document.body.append(host);
 },stripes);
 const control=p.locator('#nf-native-blur-control > div');
 await frame(p);
 const filtered=range(center(await shot(control)));
 await control.evaluate(e=>{e.style.setProperty('backdrop-filter','none','important');e.style.setProperty('-webkit-backdrop-filter','none','important')});
 await frame(p);
 const raw=range(center(await shot(control)));
 await p.locator('#nf-native-blur-control').evaluate(e=>e.remove());
 const optical=raw>80&&filtered<raw*.3;
 console.log(engine,'native optical control',{filtered,raw,optical});
 check(raw>80,'Native optical negative control: no stripe signal');
 if(engine==='chromium')check(optical,'Chromium compositor did not pass the independent blur control');
 if(!optical)console.log(engine,'LIMITATION: native backdrop blur not optically demonstrated; transparency remains independently mandatory.');
 return optical;
}
async function preset(p,id){
 await p.evaluate(id=>document.querySelector('[data-pane=theme] .nf-presets').children[id].click(),id);
 await frame(p);
 return p.evaluate(()=>Nightfall.prefs());
}
async function run(){
 const launch=engine==='chromium'?{args:['--disable-gpu','--renderer-process-limit=2']}:{};
 if(engine==='chromium'&&process.env.NF_TEST_BROWSER_EXEC)launch.executablePath=process.env.NF_TEST_BROWSER_EXEC;
 const b=await (engine==='webkit'?webkit:chromium).launch(launch);
 try{
 const p=await lab(b,'overview',{width:1450,height:940});
 await p.emulateMedia({reducedMotion:'reduce'});
 await p.addStyleTag({content:'*,*::before,*::after{transition:none!important;animation-duration:0s!important}'});
 await p.waitForFunction(()=>!!document.querySelector('[data-tile=wan] .nf-wan-number'));
 const optical=await nativeControl(p);
 await p.evaluate(()=>document.querySelector('.nf-pers-main').click());
 await p.locator('.nf-pop.open').waitFor();
 const n=await p.locator('[data-pane=theme] .nf-presets button').count();
 check(n>=33,'Missing presets: '+n);
 const tile=p.locator('[data-tile=cpu]'),g=p.locator('.nf-live');
 let dom=0,pixel=0;
 const known={};
 for(let i=0;i<n;i++){
  const pref=await preset(p,i), name=pref.preset;
  known[name]=i;
  // All real presets: verify several actual outlines in each tone. The
  // exhaustive form matrix is already covered by test-overview-studio.cjs;
  // exercise all eleven in Liquid Glass and Android Glass here.
  for(const mode of ['light','dark']){
   await set(p,{mode,motion:false,ovTilePhoneFace:'same',ovTileFace:'trends',ovGroup:false});
   for(const form of ['glass','materialglass'].includes(name)?shapes:['oval','star']){
    await set(p,{ovTileForm:form});await frame(p);
    const bad=await p.evaluate(()=>{
     return [...document.querySelectorAll('.nf-live-grid .nf-tile')].flatMap(t=>{
      if(!t.getClientRects().length)return [];
      const o=t.querySelector(':scope > .nf-tile-contour'),path=o?.querySelector('path');
      if(!o||!path||!t.nfContour||getComputedStyle(t).clipPath==='none')return [t.dataset.tile+': missing contour'];
      const s=getComputedStyle(o),v=getComputedStyle(path);
      return (s.backgroundColor!=='rgba(0, 0, 0, 0)'&&s.backgroundColor!=='transparent')||s.backgroundImage!=='none'||v.fill!=='none'||v.stroke==='none'||parseFloat(v.strokeWidth)<1||s.pointerEvents!=='none'?[t.dataset.tile+': '+s.backgroundColor+' '+v.fill+' '+v.stroke]:[];
     });
    });
    check(!bad.length,name+'/'+mode+'/'+form+' contour: '+bad.slice(0,2).join(', ')+' ('+bad.length+' tiles)');
    dom++;
   }
  }
  if(i%8===0)console.log(engine,'preset contour matrix',i+1+'/'+n);
 }
 await p.evaluate(()=>document.querySelector('.nf-pop.open .nf-pop-x')?.click());
 // Optical suite: hide only the labels/meters (not the outline or surface)
 // so telemetry polling and font antialiasing cannot contaminate the patch.
 // Control CSS is not part of the production surface.
 await p.addStyleTag({content:'.nf-live .nf-tile > :not(.nf-tile-contour){visibility:hidden!important}'});
 for(const name of ['glass','materialglass','material','macos','win11']){
  check(known[name]!=null,'Missing preset '+name);
  await p.evaluate(()=>document.querySelector('.nf-pers-main').click());
  await preset(p,known[name]);
  await p.evaluate(()=>document.querySelector('.nf-pop.open .nf-pop-x')?.click());
  const variants=['glass','materialglass'].includes(name)?['on','off']:['on'];
  // Material preference is intentionally not changed from its opaque default.
  for(const glass of variants)for(const mode of ['light','dark']){
   const glassy=['glass','materialglass'].includes(name)&&glass==='on';
   await set(p,{mode,...(['glass','materialglass'].includes(name)?{glass}:{}),motion:false,ovGroup:false,ovTilePhoneFace:'same'});
   const cases=name==='glass'&&glass==='on'?
    [['stock','trends'],...shapes.map(x=>[x,'instruments']),['stock','list']]:
    [['stock','trends'],['oval','instruments'],['stock','list']];
   for(const [form,face] of cases){
    await set(p,{ovTileForm:form,ovTileFace:face});await frame(p);
    const label=name+'/'+glass+'/'+mode+'/'+form+'/'+face;
    const surface=face==='list'?p.locator('.nf-live-grid'):tile;
    const desc=await surface.evaluate(t=>{const s=getComputedStyle(t);return [s.backgroundColor,s.backdropFilter||s.webkitBackdropFilter]});
    check(glassy?/blur\(/.test(desc[1]):desc[1]==='none',label+' filter property '+desc);
    if(face==='list')check(await tile.evaluate(t=>{const s=getComputedStyle(t);return s.backgroundColor==='rgba(0, 0, 0, 0)'&&(s.backdropFilter||s.webkitBackdropFilter)==='none';}),label+' list should own exactly one optical surface');
    const capture=async background=>{
     await g.evaluate((e,b)=>e.style.setProperty('background',b,'important'),background);
     await frame(p);
     return center(await shot(tile));
    };
    const blue=await capture('rgb(24 76 150)'),orange=await capture('rgb(238 127 36)');
    const delta=change(blue,orange);
    check(glassy?delta>=20:delta<=6,label+' rendered backdrop delta '+delta+' '+desc);
    // Compare the enabled filter to a disabled-filter capture of the exact
    // same real card. Flat opaque tiles and transparent-but-sharp tiles fail.
    if(glassy){
     const filtered=range(await capture(stripes));
     await surface.evaluate(t=>{t.style.setProperty('backdrop-filter','none','important');t.style.setProperty('-webkit-backdrop-filter','none','important')});
     const raw=range(await capture(stripes));
     await surface.evaluate(t=>{t.style.removeProperty('backdrop-filter');t.style.removeProperty('-webkit-backdrop-filter')});
     check(raw>35,label+' optical negative control raw='+raw);
     if(optical)check(filtered<raw*.45,label+' backdrop is transparent but does not blur: filtered='+filtered+' raw='+raw);
     console.log(engine,label,{delta,filtered,raw});
    }else console.log(engine,label,{delta});
    pixel++;
   }
  }
 }
 await g.evaluate(e=>e.style.removeProperty('background'));
 // Focus on the actual keyboard target; the SVG outline must remain visible.
 await p.evaluate(()=>document.querySelector('.nf-pers-main').click());
 await preset(p,known.glass);
 await p.evaluate(()=>document.querySelector('.nf-pop.open .nf-pop-x')?.click());
 await set(p,{ovTileFace:'trends',ovTileForm:'oval'});
 await frame(p);
 await p.keyboard.press('Tab');
 await tile.focus();
 const focus=await tile.evaluate(t=>{
  const o=t.querySelector('.nf-tile-contour path'),s=getComputedStyle(o);
  return {focused:t.matches(':focus-visible'),stroke:s.stroke,width:parseFloat(s.strokeWidth),fill:s.fill};
 });
 check(focus.focused&&focus.stroke!=='none'&&focus.width>=2.5&&focus.fill==='none','Keyboard focus contour '+JSON.stringify(focus));
 assert.deepEqual(errors,[]);
 console.log(engine,'tested',dom,'preset/tone/form DOM states;',pixel,'pixel states; optical proof',optical,'failures',failures.length);
 if(failures.length){console.error(failures.join('\n'));process.exitCode=1;}
 }finally{await b.close();}
}
run().catch(e=>{console.error(e);process.exit(1)});
