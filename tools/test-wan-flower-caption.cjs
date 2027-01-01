'use strict';
// Regression: the WAN duplex legend must fit the actual curved contour, including Android ovals and capsules.
// Real built theme/Overview and live synthetic telemetry; no router or writes.
const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');
const {stockGeometry,assertStockRestored}=require('./stock-tile-geometry.cjs');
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
(async()=>{
 let count=0;
 for(const width of widths){
  const b=await (engine==='chromium'?chromium:webkit).launch(launch);
  try{
   const p=await lab(b,'overview',{width,height:900});await p.emulateMedia({reducedMotion:'reduce'});
   await p.evaluate(()=>{const old=window.__exec;window.__exec=async(c,a)=>{const s=await old(c,a);if(String(c).endsWith('nightfall-stats')){try{const d=JSON.parse(s);d.net[0][1]*=100;d.net[0][5]*=100;return JSON.stringify(d)}catch{}}return s;}});
   await p.waitForFunction(()=>document.querySelector('[data-tile=wan] .nf-tile-v')?.textContent.includes('↓'),null,{timeout:20000});
   for(const id of selected){
    const index=presets.findIndex(v=>v[0]===id);assert(index>=0,id);
    await p.evaluate(index=>{document.querySelector('.nf-pers-main').click();document.querySelector('[data-pane=theme] .nf-presets').children[index].click();document.querySelector('.nf-pop.open .nf-pop-x').click()},index);
    await set(p,{ovTilePhoneFace:'same',ovTileFace:'instruments',ovGroup:false,ovHide:'',ovAge:true});
    for(const mode of ['light','dark'])for(const font of fonts){
     await set(p,{mode,font:font==='normal'?'md':'lg',ovTileForm:'stock'});
     const fallback=font==='fallback'?await p.addStyleTag({content:'.nf-live-grid .nf-tile[data-tile="wan"] .nf-ov-meter-caption {font-family:"DejaVu Sans","Liberation Sans",sans-serif!important;letter-spacing:.5px;line-height:1.3}'}):null;
     try{
      await frame(p);
      const stock=await stockGeometry(p,'wan','.nf-ov-meter-caption');assert(!stock.contour);
      if(fallback){const family=await p.locator('.nf-tile[data-tile=wan] .nf-ov-meter-caption').evaluate(e=>getComputedStyle(e).fontFamily);assert(family.includes('DejaVu Sans'));}
      const shapes=['flower','pebble','star'];if(id==='material'||id==='materialglass')shapes.push('oval','capsule');
      for(const shape of shapes)for(const age of (shape==='oval'||shape==='capsule'?[false,true]:[true])){
       await set(p,{ovAge:age,ovTileForm:shape});await p.waitForFunction(shape=>{const t=document.querySelector('.nf-tile[data-tile=wan]'),r=t?.getBoundingClientRect();return t?.nfContour?.shape===shape&&Math.abs(t.nfContour.width-r.width)<1&&Math.abs(t.nfContour.height-r.height)<1},shape,{timeout:5000});await frame(p);
       const check=await p.locator('.nf-tile[data-tile=wan]').evaluate(t=>{const r=t.getBoundingClientRect(),c=t.nfContour,e=t.querySelector('.nf-ov-meter-caption');if(!e||!e.textContent.trim()||!e.getClientRects().length)return{bad:['caption missing']};function inside(x,y){let v=false;for(let i=0,j=c.points.length-1;i<c.points.length;j=i++){const a=c.points[i],b=c.points[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])v=!v;}return v}const range=document.createRange();range.selectNodeContents(e);const bad=[];let lines=0;for(const q of range.getClientRects()){if(q.width<2||q.height<2)continue;lines++;const x=(q.left+q.width/2-r.left)/r.width,y=(q.top+q.height/2-r.top)/r.height;const pts=[[q.left+2,q.top+2],[q.right-2,q.top+2],[q.left+2,q.bottom-2],[q.right-2,q.bottom-2]].map(([a,b])=>[(a-r.left)/r.width,(b-r.top)/r.height]);if(!inside(x,y)||pts.filter(([a,b])=>!inside(a,b)).length>=2)bad.push([q.left-r.left,q.top-r.top,q.width,q.height]);}return{bad,lines,text:e.textContent.trim(),font:getComputedStyle(e).fontFamily,rect:[r.width,r.height]}});
       assert(check.text&&check.lines>0&&!check.bad.length,JSON.stringify({engine,width,id,mode,font,shape,age,check}));count++;
      }
      await set(p,{ovAge:true,ovTileForm:'stock'});await frame(p);const restored=await stockGeometry(p,'wan','.nf-ov-meter-caption');assertStockRestored(stock,restored,JSON.stringify({engine,width,id,mode,font}));
     }finally{if(fallback)await fallback.evaluate(e=>e.remove());await set(p,{font:'md',ovTileForm:'stock'});await frame(p);}
    }
    console.log('PASS',engine,width,id,'WAN contours × 2 tones × 3 font setups');
   }
   await p.close();
  }finally{await b.close()}
 }
 assert.deepEqual(errors,[]);console.log('PASS',engine,count,'WAN contour caption and stock restoration checks');
})().catch(err=>{console.error(err);process.exit(1)});
