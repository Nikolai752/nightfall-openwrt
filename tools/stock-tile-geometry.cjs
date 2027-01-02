'use strict';
// A live grid can settle at neighboring fractional layout coordinates on a
// CI renderer. Require the exact stock CSS and typography; a geometry change
// of one physical pixel still fails. Never apply this epsilon to glyph bounds.
const assert=require('node:assert/strict');
async function stockGeometry(p,key,text){
 return p.evaluate(async({key,text})=>{
  const selector='.nf-live-grid .nf-tile[data-tile="'+key+'"]';
  await document.fonts.ready;
  const frame=()=>new Promise(r=>requestAnimationFrame(r));let last=null,repeat=0;
  for(let i=0;i<30;i++){
   await frame();
   // Polling replaces live nodes; always sample the connected current tile.
   const t=document.querySelector(selector);if(!t||!t.isConnected)continue;
   const body=t.querySelector(text);if(!body||!body.isConnected)continue;
   const r=t.getBoundingClientRect(),s=getComputedStyle(t);
   const v={w:r.width,h:r.height,dpr:devicePixelRatio||1,font:getComputedStyle(body).fontSize,
    radius:s.borderRadius,padding:s.padding,boxSizing:s.boxSizing,minHeight:s.minHeight,
    clip:s.clipPath,contour:!!t.nfContour,optionalOrder:[...t.children].filter(e=>e.classList.contains('nf-ov-age')||e.classList.contains('nf-tile-instrument')).map(e=>e.className).join('|')};
   if(v.contour||r.width<=0||r.height<=0){last=null;repeat=0;continue;}
   if(last&&JSON.stringify(v)===JSON.stringify(last)){if(++repeat>=2)return v;}else repeat=0;
   last=v;
  }
  throw Error('Stock tile did not settle: '+key+' '+JSON.stringify(last));
 },{key,text});
}
function assertStockRestored(stock,restored,context){
 const {w,h,...style}=stock,{w:rw,h:rh,...rs}=restored;
 assert.deepEqual(rs,style,context);
 const limit=.5/Math.max(1,stock.dpr);
 assert(Math.abs(w-rw)<=limit&&Math.abs(h-rh)<=limit,context+' '+JSON.stringify({stock,restored,limit}));
}
// Only use in synthetic layout suites. The shared lab publishes one fixed
// Collector history timestamp. Over a long browser matrix the production
// sampler correctly marks that old reading stale and renders a taller
// wrapped age label, stretching every card in the horizontal stock row.
// Provide successive still-valid synthetic samples without changing any
// metrics, sampler code, UI labels, or the strict geometry comparator.
async function refreshSyntheticHistory(p){
 await p.evaluate(()=>{
  const old=window.__exec;window.__nfFreshHistoryReplies=0;
  window.__exec=async(c,a)=>{
   const s=await old(c,a);
   if(String(c).endsWith('nightfall-history')&&a[0]==='alerts'){
    const h=JSON.parse(s);if(Array.isArray(h.last?.[0])){
     h.now=Math.floor(Date.now()/1000);h.last[0][0]=h.now;
     window.__nfFreshHistoryReplies++;return JSON.stringify(h);
    }
   }
   return s;
  };
 });
 await p.waitForFunction(()=>window.__nfFreshHistoryReplies>0&&
  ['net','loss'].every(k=>{
   const t=document.querySelector('[data-tile='+k+']'),age=t?.querySelector('.nf-ov-age');
   // A valid elapsed-time label contains a number. The separate stale markers
   // exclude a cached reading; lack of a measurement has no elapsed value.
   return age&&/\d/.test(age.textContent)&&!age.hasAttribute('data-stale')&&!t.hasAttribute('data-nf-stale');
  }),null,{timeout:35000});
}
// A geometry comparison must compare the same synthetic reading age. E.g.
// at narrow widths the second digit in "10 seconds ago" legitimately adds
// a line to the reading and therefore changes every tile in the grid row.
// Freeze ONLY the browser wall clock in this deterministic rendering lab.
// Real timers, requestAnimationFrame, RPC updates and all strict contour
// and stock invariance assertions still execute normally. Dedicated age and
// invalid/stale state suites continue to exercise a changing clock.
async function stabilizeSyntheticLayoutClock(p){
 const now=await p.evaluate(()=>Date.now());
 await p.clock.setFixedTime(new Date(now));
 assert.equal(await p.evaluate(()=>Date.now()),now,'synthetic layout clock must remain fixed');
}
module.exports={stockGeometry,assertStockRestored,refreshSyntheticHistory,stabilizeSyntheticLayoutClock};
