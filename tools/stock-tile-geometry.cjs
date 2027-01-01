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
    clip:s.clipPath,contour:!!t.nfContour};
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
module.exports={stockGeometry,assertStockRestored};
