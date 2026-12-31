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
async function verifyCardContent(p,widths,resize=true){
 let checks=0;
 await p.evaluate(()=>{const old=window.__exec;window.__exec=async(c,a)=>{const s=await old(c,a);if(!String(c).endsWith('nightfall-stats'))return s;const d=JSON.parse(s);d.up+=1234*86400;d.mem={total:80*1048576,avail:123456};d.flash=[1099511627776,987654321000];d.ct=[1048576,2097152];d.temps=[['cpu-thermal',99900]];d.fans=[{percent:99,pwm:4095,max:4096,rpm:65000}];d.load=[12345.67,123.45,99.99];d.net[0][1]*=100;d.net[0][5]*=100;return JSON.stringify(d);};});
 await p.waitForFunction(()=>document.querySelector('[data-tile=cpu] .nf-tile-s')?.textContent.includes('12')&&document.querySelector('.nf-tile-fan-text')?.textContent.includes('RPM'),null,{timeout:10000});
 await p.waitForFunction(()=>document.querySelector('[data-tile=wan] .nf-tile-v')?.textContent.includes('Гбит/с'),null,{timeout:20000});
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
      const tiles=visible();if(tiles.length!==12)bad.push([tone,face,sh,'COUNT',tiles.length]);
      for(const t of tiles){const r=t.getBoundingClientRect(),key=t.dataset.tile,c=t.nfContour;
       if(r.width<=0||r.height<=0||r.left<-.5||r.right>width+.5||c?.shape!==sh||Math.abs(c.width-r.width)>1||Math.abs(c.height-r.height)>1)bad.push([tone,face,sh,key,'outer/contour',r.x,r.width]);
       if(c)for(const e of t.querySelectorAll('.nf-tile-k>span:first-child,.nf-tile-k .nf-badge,.nf-tile-v,.nf-tile-s:not(.nf-tile-fan),.nf-tile-fan-text,.nf-ov-age,.nf-ov-meter-caption')){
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
   },{i,shapes,width,id});
   checks+=report.checks;console.log(engine,id,width,report.checks,'contour/card checks; issues',report.bad.length,JSON.stringify(report.bad.slice(0,15)));
   assert.deepEqual(report.bad,[],id+' '+width);
  }
 }
 return checks;
}
module.exports={verifyCardContent};
if(require.main===module)(async()=>{
 const b=await (engine==='webkit'?webkit:chromium).launch(opts);try{
 const p=await lab(b,'overview',{width:390,height:900});
 const widths=(process.env.NF_CARD_WIDTHS||'320,390,725,1450').split(',').map(Number);
 const checks=await verifyCardContent(p,widths);await p.close();assert.deepEqual(errors,[]);console.log('PASS',engine,checks,'long-data contour/card checks with stock style restoration');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
