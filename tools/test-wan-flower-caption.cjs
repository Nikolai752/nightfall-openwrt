'use strict';
// Regression: the WAN duplex legend must fit the actual curved contour, including Android ovals and capsules.
// Real built theme/Overview and live synthetic telemetry; no router or writes.
const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');
const {stockGeometry,assertStockRestored,refreshSyntheticHistory,stabilizeSyntheticLayoutClock}=require('./stock-tile-geometry.cjs');
const { lab, errors } = require('./test-overview-studio.cjs');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const engine = process.env.NF_TEST_ENGINE || 'chromium';
const launch = engine === 'chromium' ? {args:['--disable-gpu','--renderer-process-limit=1'], ...(process.env.NF_TEST_BROWSER_EXEC ? {executablePath:process.env.NF_TEST_BROWSER_EXEC}: {})} : {};
const presets = vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../luci-theme-nightfall/modules/theme/preferences-sync.js.part'),'utf8').match(/var PRESETS = (\[[\s\S]*?\n\s*\]);/)[1]);
const selected = ['win11','glass','material','materialglass'];
const widths = [320,390,725,1450];
const fonts = ['normal','large','fallback'];
const set = (p,prefs) => p.evaluate(prefs => Object.entries(prefs).forEach(([k,v])=>Nightfall.set(k,v)),prefs);
const frame = p => p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
// Turning the age option off/on with an existing meter must retain the
// original age-before-meter DOM and stock geometry for every instrument.
async function verifyAgeOrder(p,context){
 const keys=['net','wan','cpu','mem','temp'];
 const get=async()=>Promise.all(keys.map(k=>stockGeometry(p,k,'.nf-tile-instrument small')));
 await set(p,{ovAge:true,ovTileForm:'stock'});await frame(p);
 const before=await get();for(const v of before)assert.equal(v.optionalOrder,'nf-ov-age|nf-tile-instrument',context);
 await set(p,{ovAge:false});await frame(p);
 const hidden=await get();for(const v of hidden)assert.equal(v.optionalOrder,'nf-tile-instrument',context);
 await set(p,{ovAge:true});await frame(p);
 const after=await get();for(let i=0;i<keys.length;i++)assertStockRestored(before[i],after[i],context+' '+keys[i]);
 await set(p,{ovAge:true});await frame(p);
 const repeated=await get();for(let i=0;i<keys.length;i++)assertStockRestored(after[i],repeated[i],context+' repeated '+keys[i]);
 return keys.length;
}
(async()=>{
 let count=0,orderChecks=0;
 for(const width of widths){
  const b=await (engine==='chromium'?chromium:webkit).launch(launch);
  try{
   const p=await lab(b,'overview',{width,height:900});await p.emulateMedia({reducedMotion:'reduce'});
   await p.evaluate(()=>{const old=window.__exec;window.__nfWanScaledSamples=0;window.__exec=async(c,a)=>{const s=await old(c,a);if(String(c).endsWith('nightfall-stats')){try{const d=JSON.parse(s);d.net[0][1]*=100;d.net[0][5]*=100;window.__nfWanScaledSamples++;return JSON.stringify(d)}catch{}}return s;}});
   // The first scaled reply can look like a spike relative to the preceding
   // unscaled counter. Wait for steady genuine large rates and fresh history
   // before comparing stock geometry, not across unrelated live data changes.
   await set(p,{ovAge:true});await refreshSyntheticHistory(p);
   await p.waitForFunction(()=>window.__nfWanScaledSamples>=2&&document.querySelector('[data-tile=wan] .nf-tile-v')?.textContent.includes('Гбит/с'),null,{timeout:20000});
   await stabilizeSyntheticLayoutClock(p);
   for(const id of selected){
    const index=presets.findIndex(v=>v[0]===id);assert(index>=0,id);
    await p.evaluate(index=>{document.querySelector('.nf-pers-main').click();document.querySelector('[data-pane=theme] .nf-presets').children[index].click();document.querySelector('.nf-pop.open .nf-pop-x').click()},index);
    await set(p,{ovTilePhoneFace:'same',ovTileFace:'instruments',ovGroup:false,ovHide:'',ovAge:true});
    orderChecks+=await verifyAgeOrder(p,JSON.stringify({engine,width,id}));
    // The larger Material rate can wrap with some system-font metrics. A
    // separate taller shaped-reading fixture reproduces the CI's lower
    // contour collision without replacing any of the original font cases.
    const shapedRatePressure = width>=900 && id.startsWith('material');
    for(const mode of ['light','dark'])for(const font of (shapedRatePressure?[...fonts,'fallback-tall','fallback-tall-wide']:fonts)){
     await set(p,{mode,font:font==='normal'?'md':'lg',ovTileForm:'stock'});
     const tallRate = font.startsWith('fallback-tall') ? '.nf-live-grid:is([data-nf-form=pebble],[data-nf-form=flower],[data-nf-form=star])[data-nf-face=instruments] .nf-tile[data-tile="wan"] .nf-tile-v {max-width:120px;line-height:1.4!important}' : '';
     // Wider installed system fonts can clip the heading at the opposite
     // petal even when the lower duplex legend fits. Reproduce the exact
     // CI-like heading width with DejaVu Sans, including age/subtitle metrics.
     const widerFlower = font==='fallback-tall-wide' ? '.nf-live-grid[data-nf-form=flower][data-nf-face=instruments] .nf-tile[data-tile="wan"] :is(.nf-tile-k,.nf-tile-s,.nf-ov-age,.nf-tile-v,.nf-ov-meter-caption){font-family:"DejaVu Sans","Liberation Sans",sans-serif!important;letter-spacing:0!important;} .nf-live-grid[data-nf-form=flower][data-nf-face=instruments] .nf-tile[data-tile="wan"] .nf-ov-age {line-height:1.35!important}' : '';
     const pressure=tallRate+widerFlower;
     const fallback=font.startsWith('fallback')?await p.addStyleTag({content:'.nf-live-grid .nf-tile[data-tile="wan"] .nf-ov-meter-caption {font-family:"DejaVu Sans","Liberation Sans",sans-serif!important;letter-spacing:.5px;line-height:1.3}'+pressure}):null;
     try{
      await frame(p);
      const stock=await stockGeometry(p,'wan','.nf-ov-meter-caption');assert(!stock.contour);
      if(fallback){const family=await p.locator('.nf-tile[data-tile=wan] .nf-ov-meter-caption').evaluate(e=>getComputedStyle(e).fontFamily);assert(family.includes('DejaVu Sans'));}
      const shapes=font==='fallback-tall-wide'?['flower']:['flower','pebble','star'];if(font!=='fallback-tall-wide'&&(id==='material'||id==='materialglass'))shapes.push('oval','capsule');
      let wideFlowerOff=null;
      for(const shape of shapes)for(const age of (shape==='oval'||shape==='capsule'||font==='fallback-tall-wide'?[false,true]:[true])){
       await set(p,{ovAge:age,ovTileForm:shape});await p.waitForFunction(shape=>{const t=document.querySelector('.nf-tile[data-tile=wan]'),r=t?.getBoundingClientRect();return t?.nfContour?.shape===shape&&Math.abs(t.nfContour.width-r.width)<1&&Math.abs(t.nfContour.height-r.height)<1},shape,{timeout:5000});await frame(p);
       const check=await p.locator('.nf-tile[data-tile=wan]').evaluate(t=>{const r=t.getBoundingClientRect(),c=t.nfContour,e=t.querySelector('.nf-ov-meter-caption');if(!e||!e.textContent.trim()||!e.getClientRects().length)return{bad:['caption missing']};function inside(x,y){let v=false;for(let i=0,j=c.points.length-1;i<c.points.length;j=i++){const a=c.points[i],b=c.points[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])v=!v;}return v}const range=document.createRange();range.selectNodeContents(e);const bad=[];let lines=0;for(const q of range.getClientRects()){if(q.width<2||q.height<2)continue;lines++;const x=(q.left+q.width/2-r.left)/r.width,y=(q.top+q.height/2-r.top)/r.height;const pts=[[q.left+2,q.top+2],[q.right-2,q.top+2],[q.left+2,q.bottom-2],[q.right-2,q.bottom-2]].map(([a,b])=>[(a-r.left)/r.width,(b-r.top)/r.height]);if(!inside(x,y)||pts.filter(([a,b])=>!inside(a,b)).length>=2)bad.push([q.left-r.left,q.top-r.top,q.width,q.height]);}return{bad,lines,text:e.textContent.trim(),font:getComputedStyle(e).fontFamily,rect:[r.width,r.height]}});
       assert(check.text&&check.lines>0&&!check.bad.length,JSON.stringify({engine,width,id,mode,font,shape,age,check}));count++;
       if(font==='fallback-tall-wide'){
        const diameter=await p.locator('.nf-tile[data-tile=wan]').evaluate(t=>({width:t.getBoundingClientRect().width,height:t.getBoundingClientRect().height,span:getComputedStyle(t).gridColumnStart,headingFont:getComputedStyle(t.querySelector('.nf-tile-k>span:first-child')).fontFamily}));
        assert(diameter.headingFont.includes('DejaVu Sans'),'actual alternate heading font required');
        assert(diameter.width<=214.5&&diameter.span!=='span 2','flower must keep its original column/width '+JSON.stringify(diameter));
        if(!age){wideFlowerOff=diameter;assert(Math.abs(diameter.width-diameter.height)<=.5,'age-off flower remains square');}
        else {assert(wideFlowerOff&&Math.abs(diameter.width-wideFlowerOff.width)<=.5,'age-on flower retains age-off width');assert(diameter.height>=240-.5&&diameter.height<=240+.5,'only age-on flower receives the bounded vertical reserve '+JSON.stringify(diameter));}
       }
       if(font.startsWith('fallback-tall')&&['flower','star','pebble'].includes(shape)){
        const clipped=await p.locator('.nf-tile[data-tile=wan]').evaluate(t=>{const r=t.getBoundingClientRect(),c=t.nfContour;
         function inside(x,y){let v=false;for(let i=0,j=c.points.length-1;i<c.points.length;j=i++){const a=c.points[i],b=c.points[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])v=!v;}return v}
         const bad=[];for(const e of t.querySelectorAll('.nf-tile-k>span:first-child,.nf-tile-v,.nf-tile-s,.nf-ov-age,.nf-ov-meter-caption')){const range=document.createRange();range.selectNodeContents(e);
          for(const q of range.getClientRects()){if(q.width<2||q.height<2)continue;
           const pts=[[q.left+2,q.top+2],[q.right-2,q.top+2],[q.left+2,q.bottom-2],[q.right-2,q.bottom-2]].map(([a,b])=>[(a-r.left)/r.width,(b-r.top)/r.height]);
           if(!inside((q.left+q.width/2-r.left)/r.width,(q.top+q.height/2-r.top)/r.height)||pts.filter(x=>!inside(...x)).length>=2)bad.push([e.className,e.textContent,[q.x-r.x,q.y-r.y,q.width,q.height]]);
          }
         }return bad
        });assert.deepEqual(clipped,[],JSON.stringify({engine,width,id,mode,font,shape,age})+' entire tall WAN content');
       }

      }
      await set(p,{ovAge:true,ovTileForm:'stock'});await frame(p);const restored=await stockGeometry(p,'wan','.nf-ov-meter-caption');assertStockRestored(stock,restored,JSON.stringify({engine,width,id,mode,font}));
     }finally{if(fallback)await fallback.evaluate(e=>e.remove());await set(p,{font:'md',ovTileForm:'stock'});await frame(p);}
    }
    console.log('PASS',engine,width,id,'WAN contours × 2 tones × '+(shapedRatePressure?5:3)+' font setups');
   }
   await p.close();
  }finally{await b.close()}
 }
 assert.deepEqual(errors,[]);console.log('PASS',engine,count,'WAN contour caption and stock restoration checks;',orderChecks,'meter/age ordering and exact stock restoration checks');
})().catch(err=>{console.error(err);process.exit(1)});
