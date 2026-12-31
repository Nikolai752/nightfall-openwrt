'use strict';
// Run against the genuine Resource Monitor rendered by the existing smoke fixture.
// Reuse its synthetic RPCs and never activate real Quick Actions.
const assert=require('node:assert/strict');
module.exports=async function checkViceCoastMonitor(page){
 const tabs=['overview','net','wifi','devs','apps','procs','svcs','diag','sec','log','hist','tg','settings'];
 const saved=await page.evaluate(()=>{
  const r=document.documentElement,attrs=['data-nf-style','data-nf-glass','data-nf-gtone','data-darkmode','data-nf-bg','style'];
  return attrs.map(a=>[a,r.getAttribute(a)]);
 });
 try{
  for(const dark of [true,false]){
   await page.evaluate(d=>{
    const r=document.documentElement;
    Object.assign(r.dataset,{nfStyle:'glass',nfGlass:'on',nfGtone:'auto',darkmode:String(d),nfBg:'vicecoast'});
    r.style.setProperty('--nf-gblur','28px');r.style.setProperty('--nf-gk','1');r.style.setProperty('--nf-overlay-floor','0');
   },dark);
   for(const tab of tabs){
    await page.locator('.nfm-ti[data-ic="'+tab+'"]').click();
    await page.evaluate(()=>window.__runMonitorTick());
    const geometry=await page.evaluate(()=>({outer:document.documentElement.scrollWidth,viewport:innerWidth}));
    assert(geometry.outer<=geometry.viewport+1,JSON.stringify({tab,dark,geometry}));
   }
   await page.locator('.nfm-ti[data-ic="overview"]').click();
   for(const [glass,tone] of [['on','auto'],['on','dark'],['on','light'],['off','auto']]){
    await page.evaluate(({glass,tone})=>Object.assign(document.documentElement.dataset,{nfGlass:glass,nfGtone:tone}),{glass,tone});
    const trigger=page.locator('.nfm-top .nfm-quick-trigger'),panel=page.locator('dialog.nfm-quick');
    await trigger.click();await panel.waitFor({state:'visible'});
    assert.equal(await panel.locator('.nfm-act').count(),8);
    const g=await panel.evaluate(e=>{const b=e.getBoundingClientRect(),s=getComputedStyle(e),c=document.createElement('canvas').getContext('2d',{willReadFrequently:true});c.fillStyle=s.backgroundColor;c.fillRect(0,0,1,1);return {alpha:c.getImageData(0,0,1,1).data[3],blur:s.backdropFilter||s.webkitBackdropFilter||'none',x:b.x,y:b.y,right:b.right,bottom:b.bottom,width:innerWidth,height:innerHeight,scroll:e.scrollWidth-e.clientWidth};});
    assert(g.x>=-1&&g.y>=-1&&g.right<=g.width+1&&g.bottom<=g.height+1&&g.scroll<=1,JSON.stringify({dark,glass,tone,g}));
    assert.equal(/blur\([1-9]/.test(g.blur),glass==='on',JSON.stringify({dark,glass,tone,g}));
    assert.equal(g.alpha===255,glass==='off',JSON.stringify({dark,glass,tone,g}));
    await page.keyboard.press('Escape');await panel.waitFor({state:'hidden'});
   }
  }
  console.log('Vice Coast monitor: '+page.viewportSize().width+'px, 26 tab states, 8 real action dialogs passed');
 }finally{
  await page.evaluate(attrs=>attrs.forEach(([a,v])=>v==null?document.documentElement.removeAttribute(a):document.documentElement.setAttribute(a,v)),saved);
 }
};
