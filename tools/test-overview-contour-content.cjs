'use strict';
// Live card contour content regression for standalone and combined presets.
// 725px CSS viewport models 200% zoom of 1450px desktop reflow (not a
// claimed native-browser zoom setting). All telemetry is synthetic.
const assert=require('node:assert/strict'),{lab,errors}=require('./test-overview-studio.cjs'),{chromium,webkit}=require('playwright');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const engine=process.env.NF_TEST_ENGINE||'chromium',opts=engine==='chromium'?{args:['--disable-gpu','--renderer-process-limit=1'],...(process.env.NF_TEST_BROWSER_EXEC?{executablePath:process.env.NF_TEST_BROWSER_EXEC}:{})}:{};
const base=process.env.NF_TEST_REPO||path.join(__dirname,'..');
const presets=vm.runInNewContext(fs.readFileSync(path.join(base,'luci-theme-nightfall/modules/theme/preferences-sync.js.part'),'utf8').match(/var PRESETS = (\[[\s\S]*?\n\s*\]);/)[1]);
const shapes=['circle','oval','squircle','bevel','capsule','hex','asym','flower','organic','pebble','star'];
async function verifyCardContent(p,widths,resize=true,fallback=false){
 let checks=0;const failures=[];
 const forms=shapes;
 if(fallback){
  // Synthetic alternate *real* system font, not a rescaled screenshot: CI/Linux
  // may not have Inter/Segoe. Preserve the normal full 11-form baseline separately.
  await p.addStyleTag({content:'.nf-live-grid[data-nf-form] .nf-tile :is(.nf-tile-k,.nf-tile-k span,.nf-badge,.nf-tile-fan-text,.nf-tile-s,.nf-ov-age,.nf-tile-instrument small){font-family:"DejaVu Sans","Liberation Sans",sans-serif!important;letter-spacing:.5px;line-height:1.3}'});
  await p.evaluate(()=>Nightfall.set('ovTileForm','star'));
  const signature=await p.locator('.nf-tile[data-tile="temp"] .nf-tile-k>span:first-child').evaluate(e=>{
   const style=getComputedStyle(e),canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');ctx.font=style.fontSize+' '+style.fontFamily;
   return {stack:style.fontFamily,tracking:style.letterSpacing,label:e.textContent,pixels:ctx.measureText(e.textContent).width};
  });
  assert(signature.stack.includes('DejaVu Sans')&&signature.pixels>0&&parseFloat(signature.tracking)===.5,'fallback label needs a usable font');console.log(engine,'alternate Linux system font',signature);
 }
 await p.evaluate(()=>{const old=window.__exec;window.__nfContourNet='online';window.__exec=async(c,a)=>{const s=await old(c,a);
  // A fixed module-load history timestamp goes stale during a slower matrix
  // and silently hides the status badge. Supply fresh, independent samples.
  if(String(c).endsWith('nightfall-history')&&a[0]==='alerts'){
   const h=JSON.parse(s);h.now=Math.floor(Date.now()/1000);
   if(window.__nfContourNet==='unknown'){h.last=[];return JSON.stringify(h)}
   h.last[0][0]=h.now;h.last[0][7]=window.__nfContourNet==='offline'?-1:23;h.last[0][8]=window.__nfContourNet==='offline'?100:0;return JSON.stringify(h);
  }
  if(!String(c).endsWith('nightfall-stats'))return s;const d=JSON.parse(s);d.up+=1234*86400;d.mem={total:80*1048576,avail:123456};d.flash=[1099511627776,987654321000];d.ct=[1048576,2097152];d.temps=[['cpu-thermal',99900]];d.fans=[{percent:99,pwm:4095,max:4096,rpm:65000}];d.load=[12345.67,123.45,99.99];d.net[0][1]*=100;d.net[0][5]*=100;return JSON.stringify(d);};});
 await p.waitForFunction(()=>document.querySelector('[data-tile=cpu] .nf-tile-s')?.textContent.includes('12')&&document.querySelector('.nf-tile-fan-text')?.textContent.includes('RPM'),null,{timeout:10000});
 await p.waitForFunction(()=>document.querySelector('[data-tile=wan] .nf-tile-v')?.textContent.includes('Гбит/с')&&document.querySelector('[data-tile=net] .nf-badge')?.textContent.includes('Онлайн'),null,{timeout:20000});
 for(const width of widths){if(resize)await p.setViewportSize({width,height:width===725?450:900});else assert.equal(await p.evaluate(()=>innerWidth),width);
  for(const id of (process.env.NF_CARD_PRESETS||(presets.some(v=>v[0]==='material')?'material,materialglass':'glass,win11')).split(',')){
   const i=presets.findIndex(v=>v[0]===id);assert(i>=0,'combined preset missing '+id);
   const report=await p.evaluate(async({i,shapes,width,id})=>{
    document.querySelector('.nf-pers-main').click();document.querySelector('[data-pane=theme] .nf-presets').children[i].click();document.querySelector('.nf-pop.open .nf-pop-x').click();
    const set=(k,v)=>Nightfall.set(k,v), frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    set('bg','mica');set('motion',false);set('ovHide','');set('ovAge',true);set('ovAttention',false);set('ovGroup',false);set('ovTilePhoneFace','same');set('font','lg');
    function visible(){return [...document.querySelectorAll('.nf-live-grid .nf-tile')].filter(e=>e.getClientRects().length&&getComputedStyle(e).display!=='none')}
    function inside(x,y,pts){let c=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const a=pts[i],b=pts[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;}
    let checks=0,bad=[];
    for(const tone of ['light','dark']){
     set('mode',tone);set('ovTileFace','trends');set('ovTileForm','stock');await frame();const stock=visible().map(t=>[t.dataset.tile,getComputedStyle(t.querySelector('.nf-tile-v')).fontSize,getComputedStyle(t).borderRadius]);
     for(const face of ['trends','instruments'])for(const sh of shapes){
      set('ovTileFace',face);set('ovTileForm',sh);await frame();
      // Real polling, font layout and ResizeObserver may change a row after
      // the first frame. Require all current contours to synchronize before
      // performing strict glyph geometry checks; a missed update still fails.
      const deadline=performance.now()+1500;
      while(performance.now()<deadline&&!visible().every(t=>{const c=t.nfContour,r=t.getBoundingClientRect();return c?.shape===sh&&Math.abs(c.width-r.width)<1&&Math.abs(c.height-r.height)<1;}))await frame();
      const netStatus=document.querySelector('[data-tile=net] .nf-badge');
      if(!netStatus||netStatus.textContent!=='Онлайн'||!netStatus.getClientRects().length||getComputedStyle(netStatus).display==='none'||netStatus.closest('[hidden]'))bad.push([tone,face,sh,'net','online badge not observable']);
      const tiles=visible();if(tiles.length!==12)bad.push([tone,face,sh,'COUNT',tiles.length]);
      for(const t of tiles){const r=t.getBoundingClientRect(),key=t.dataset.tile,c=t.nfContour;
       if(r.width<=0||r.height<=0||r.left<-.5||r.right>width+.5||c?.shape!==sh||Math.abs(c.width-r.width)>1||Math.abs(c.height-r.height)>1)bad.push([tone,face,sh,key,'outer/contour',r.x,r.width]);
       if(c&&key==='net'&&face==='instruments'){
        const markers=t.querySelectorAll('.nf-ov-meter-track.link i');
        if(markers.length!==2)bad.push([tone,face,sh,key,'missing link markers']);
        for(const m of markers){const q=m.getBoundingClientRect();for(const [x,y] of [[q.left+1,q.top+q.height/2],[q.right-1,q.top+q.height/2],[q.left+q.width/2,q.top+1],[q.left+q.width/2,q.bottom-1]])if(!inside((x-r.left)/r.width,(y-r.top)/r.height,c.points))bad.push([tone,face,sh,key,'clipped link marker']);}
       }
       if(c)for(const e of t.querySelectorAll('.nf-tile-k>span:first-child,.nf-tile-k .nf-badge,.nf-tile-v,.nf-tile-s:not(.nf-tile-fan),.nf-tile-fan-text,.nf-ov-age,.nf-tile-instrument small')){
        if(!e.getClientRects().length||getComputedStyle(e).display==='none'||e.closest('[hidden]'))continue;
        const text=e.textContent.trim();if(!text)continue;const range=document.createRange();range.selectNodeContents(e);
        for(const q of range.getClientRects()){
         if(q.width<2||q.height<2)continue;
         const x=(q.left+q.width/2-r.left)/r.width,y=(q.top+q.height/2-r.top)/r.height;
         const pts=[[q.left+2,q.top+2],[q.right-2,q.top+2],[q.left+2,q.bottom-2],[q.right-2,q.bottom-2]].map(([a,b])=>[(a-r.left)/r.width,(b-r.top)/r.height]);
         if(!inside(x,y,c.points)||pts.filter(([a,b])=>!inside(a,b,c.points)).length>=2)bad.push([tone,face,sh,key,'clipped',text.slice(0,40)]);
        }
       }checks++;
      }
     }
     set('ovTileFace','trends');set('ovTileForm','stock');await frame();if(JSON.stringify(visible().map(t=>[t.dataset.tile,getComputedStyle(t.querySelector('.nf-tile-v')).fontSize,getComputedStyle(t).borderRadius]))!==JSON.stringify(stock))bad.push([tone,'stock style not restored']);
    }
    return {checks,bad};
   },{i,shapes:forms,width,id});
   checks+=report.checks;console.log(engine,id,width,report.checks,'contour/card checks; issues',report.bad.length,JSON.stringify(report.bad.slice(0,15)));
   if(report.bad.length)failures.push({id,width,issues:report.bad});
  }
 }
 assert.deepEqual(failures,[],'visible contour/card content');
 return checks;
}
// Keep negative network statuses visible and readable on the same live
// polling path. These focused checks run only in the normal CLI matrix;
// the native browser zoom helper still calls verifyCardContent unchanged.
async function verifyNegativeNet(p,widths){
 let checks=0;const failures=[];
 const ids=(process.env.NF_CARD_PRESETS||(presets.some(v=>v[0]==='material')?'material,materialglass':'glass,win11')).split(',');
 for(const [state,label] of [['offline','Нет связи'],['unknown','Нет данных']]){
  await p.evaluate(state=>window.__nfContourNet=state,state);
  await p.waitForFunction(label=>document.querySelector('[data-tile=net] .nf-badge')?.textContent===label,label,{timeout:21000});
  for(const width of widths){await p.setViewportSize({width,height:width===725?450:900});
   for(const id of ids){
    const i=presets.findIndex(v=>v[0]===id);assert(i>=0);
    const report=await p.evaluate(async({i,shapes,width,label})=>{
     document.querySelector('.nf-pers-main').click();document.querySelector('[data-pane=theme] .nf-presets').children[i].click();document.querySelector('.nf-pop.open .nf-pop-x').click();
     const set=(k,v)=>Nightfall.set(k,v), frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
     set('bg','mica');set('motion',false);set('ovHide','');set('ovAge',true);set('ovAttention',false);set('ovGroup',false);set('ovTilePhoneFace','same');set('font','lg');
     const t=document.querySelector('[data-tile=net]'), bad=[];
     const inside=(x,y,pts)=>{let c=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const a=pts[i],b=pts[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;};
     let checks=0;
     for(const tone of ['light','dark'])for(const face of ['trends','instruments'])for(const sh of shapes){
      set('mode',tone);set('ovTileFace',face);set('ovTileForm',sh);await frame();
      const deadline=performance.now()+1500;
      while(performance.now()<deadline){const c=t.nfContour,r=t.getBoundingClientRect();if(c?.shape===sh&&Math.abs(c.width-r.width)<1&&Math.abs(c.height-r.height)<1)break;await frame();}
      const r=t.getBoundingClientRect(),c=t.nfContour,badge=t.querySelector('.nf-badge');
      if(!badge||badge.textContent!==label||!badge.getClientRects().length||badge.closest('[hidden]')||getComputedStyle(badge).display==='none')bad.push([tone,face,sh,'missing badge',label]);
      if(!c||c.shape!==sh||Math.abs(c.width-r.width)>1||Math.abs(c.height-r.height)>1||r.left<-.5||r.right>width+.5){bad.push([tone,face,sh,'contour not synchronized',label]);continue;}
      if(face==='instruments'&&label==='Нет связи'){
       const markers=t.querySelectorAll('.nf-ov-meter-track.link i');if(markers.length!==2)bad.push([tone,face,sh,'missing offline link markers']);
       for(const m of markers){const q=m.getBoundingClientRect();for(const [x,y] of [[q.left+1,q.top+q.height/2],[q.right-1,q.top+q.height/2],[q.left+q.width/2,q.top+1],[q.left+q.width/2,q.bottom-1]])if(!inside((x-r.left)/r.width,(y-r.top)/r.height,c.points))bad.push([tone,face,sh,'clipped offline link marker']);}
      }
      for(const e of t.querySelectorAll('.nf-tile-k>span:first-child,.nf-badge,.nf-tile-v,.nf-tile-s,.nf-ov-age,.nf-tile-instrument small')){
       if(!e.getClientRects().length||getComputedStyle(e).display==='none'||e.closest('[hidden]')||!e.textContent.trim())continue;
       const range=document.createRange();range.selectNodeContents(e);
       for(const q of range.getClientRects()){
        if(q.width<2||q.height<2)continue;
        const x=(q.left+q.width/2-r.left)/r.width,y=(q.top+q.height/2-r.top)/r.height;
        const pts=[[q.left+2,q.top+2],[q.right-2,q.top+2],[q.left+2,q.bottom-2],[q.right-2,q.bottom-2]].map(([a,b])=>[(a-r.left)/r.width,(b-r.top)/r.height]);
        if(!inside(x,y,c.points)||pts.filter(([a,b])=>!inside(a,b,c.points)).length>=2)bad.push([tone,face,sh,'clipped',e.textContent.trim()]);
       }
      }checks++;
     }
     set('ovTileFace','trends');set('ovTileForm','stock');return {checks,bad};
    },{i,shapes,width,label});
    checks+=report.checks;console.log(engine,id,width,label,report.checks,'negative network contour checks; issues',report.bad.length,JSON.stringify(report.bad.slice(0,12)));
    if(report.bad.length)failures.push({id,width,label,issues:report.bad});
   }
  }
 }
 assert.deepEqual(failures,[],'negative network label/indicator content');
 return checks;
}
module.exports={verifyCardContent};
if(require.main===module)(async()=>{
 const b=await (engine==='webkit'?webkit:chromium).launch(opts);try{
 const p=await lab(b,'overview',{width:320,height:900});
 const widths=(process.env.NF_CARD_WIDTHS||'320,390,725,1450').split(',').map(Number);
 const fallback=process.env.NF_CARD_EXTRA_SYSTEM_FONT==='1';
 const checks=await verifyCardContent(p,widths,true,fallback),negative=fallback?0:await verifyNegativeNet(p,widths);await p.close();assert.deepEqual(errors,[]);console.log('PASS',engine,checks,'long-data contour/card checks with stock style restoration;',negative,'negative network badge checks');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
