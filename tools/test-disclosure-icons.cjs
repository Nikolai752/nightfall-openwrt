'use strict';
// Run with chromium and webkit using actual mounted Nightfall components;
// only the RPC boundary is synthetic. No network or router state changes.
const {lab,errors,studioFixture}=require('./test-overview-studio.cjs');
const assert=require('node:assert/strict');
const pw=require('playwright');
const kind=process.env.NF_TEST_ENGINE||'chromium';
const opts=kind==='chromium'?{args:['--disable-dev-shm-usage','--renderer-process-limit=2']}: {};
if(process.env.NF_TEST_BROWSER_EXEC)opts.executablePath=process.env.NF_TEST_BROWSER_EXEC;
const frame=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const shapeInfo=(el,pseudo)=>{const s=getComputedStyle(el,pseudo);return {connected:el.isConnected,mask:s.maskImage||s.webkitMaskImage||'',transform:s.transform,display:s.display,width:parseFloat(s.width),ink:s.backgroundColor};};
async function iconCheck(l,pseudo=null){
 // Overview's real polling may detach/recreate the WDS row at any frame.
 // Chromium returns an empty computed style for a detached handle. Re-query
 // until the current connected node exposes the exact shared SVG and size.
 const deadline=Date.now()+10000,expected=/M6 9l6 6 6-6|M6%209l6%206%206-6/;
 let a;
 do{
  a=await l.evaluate(shapeInfo,pseudo);
  if(a.connected&&expected.test(a.mask)&&a.width>=12&&a.width<=18)return a.transform;
  await frame(l.page());
 }while(Date.now()<deadline);
 assert.fail('Live disclosure SVG/geometry did not settle: '+JSON.stringify(a));
}
async function flip(control,icon,pseudo=null,details=false){
 const prev=await iconCheck(icon,pseudo),before=await control.evaluate((e,d)=>d?e.parentElement.open:e.getAttribute('aria-expanded'),details);
 await control.click();await frame(control.page());
 const now=await iconCheck(icon,pseudo),after=await control.evaluate((e,d)=>d?e.parentElement.open:e.getAttribute('aria-expanded'),details);
 assert.notEqual(after,before); assert.notEqual(now,prev);
 await control.focus();await control.press('Enter');await frame(control.page());
 assert.equal(await control.evaluate((e,d)=>d?e.parentElement.open:e.getAttribute('aria-expanded'),details),before);
 assert.equal(await iconCheck(icon,pseudo),prev);
 assert.equal(await control.evaluate(e=>document.activeElement===e),true,'focus retained on owning control');
 return 2;
}
async function set(p,what){await p.evaluate(what=>{Object.entries(what).forEach(([k,v])=>Nightfall.set(k,v));},what);await frame(p);}
async function presets(p){
 await p.evaluate(()=>document.querySelector('.nf-pers-main').click());await p.locator('.nf-pop.open').waitFor();
 return await p.locator('[data-pane=theme] .nf-presets button').count();
}
async function theme(p,i,tone){
 await p.evaluate(([i,tone])=>{document.querySelector('[data-pane=theme] .nf-presets').children[i].click();Nightfall.set('motion',false);Nightfall.set('mode',tone);Nightfall.set('uiStateMarks',true)},[i,tone]);
}
// Observe trusted native input from the start, without a layout read,
// delay, forced click or JavaScript fallback before the actual action.
const closeCounts=new WeakMap();
async function observePanelClose(p){
 closeCounts.set(p,0);
 await p.evaluate(()=>{
  const proof=window.__nfPanelCloseProof={count:0,events:[]};
  for(const name of ['pointerdown','pointerup','click'])document.addEventListener(name,ev=>{
   const pop=document.querySelector('.nf-pop.open');
   if(!pop||!ev.isTrusted)return;
   const target=ev.target instanceof Element?ev.target:null;
   const owner=target?.closest('.nf-pop-x'),onClose=!!owner&&pop.contains(owner);
   proof.events.push({type:ev.type,tag:target?.tagName,cls:target?.getAttribute('class'),onClose,x:ev.clientX,y:ev.clientY,scroll:Math.round(pop.scrollTop)});
   if(proof.events.length>9)proof.events.shift();
   if(ev.type==='click'&&onClose)proof.count++;
  },{capture:true,passive:true});
 });
}
async function closePanel(p){
 const popup=p.locator('.nf-pop.open'),before=closeCounts.get(p);
 // One genuine Playwright click, no retry that could hide a missed input.
 // Do not start testing obscured page controls until the popup is absent.
 try{
  await popup.locator('.nf-pop-x').click();
  await popup.waitFor({state:'hidden'});
  assert.equal(await p.locator('.nf-pers-main').getAttribute('aria-expanded'),'false');
  const proof=await p.evaluate(()=>window.__nfPanelCloseProof);
  assert.equal(proof.count,before+1,'a trusted click reached the current personalization close button');
  closeCounts.set(p,proof.count);
 }catch(e){
  const proof=await p.evaluate(()=>({open:!!document.querySelector('.nf-pop.open'),expanded:document.querySelector('.nf-pers-main')?.getAttribute('aria-expanded'),pageScroll:scrollY,...window.__nfPanelCloseProof}));
  throw new Error('Personalization close did not complete: '+JSON.stringify(proof),{cause:e});
 }
}
async function main(){
 let count=0,opens=0;
 const widths=(process.env.NF_ICON_WIDTHS||'390,1450').split(',').map(Number);
 const from=+(process.env.NF_ICON_PRESET_FROM||0),until=+(process.env.NF_ICON_PRESETS||33);
 studioFixture.wds=true;studioFixture.temperature=78000;
 for(const width of widths){
  // Blurred desktop panels accumulate compositor resources over repeated
  // real page/theme transitions. A fresh browser per ten desktop presets
  // bounds memory; no preset, tone, opening or keyboard assertion is omitted.
  const shard=kind==="chromium"&&width>=1200?10:Math.max(1,until-from);
  for(let start=from;start<until;start+=shard){
  const stop=Math.min(until,start+shard);
  const b=await pw[kind].launch(opts);
  try {
   const ov=await lab(b,'overview',{width,height:900}),wifi=ov.locator('.nf-wifi'),wds=wifi.locator('.nf-wifi-name-toggle').last(),fold=wifi.locator(':scope > .cbi-title'),badge=ov.locator('[data-tile="temp"] .nf-badge.warn');
   await wds.waitFor({state:'visible'});await badge.waitFor();
   const n=await presets(ov);assert.equal(n,33);await observePanelClose(ov);
   for(let i=start;i<Math.min(n,stop);i++)for(const tone of ['light','dark']){
    await theme(ov,i,tone);
    // All settings sections have a native summary; use the open pane's menu/card section.
    await ov.evaluate(()=>document.querySelector('.nf-pop.open [data-t=look]').click());
    const summary=ov.locator('[data-pane=look] .nf-ui-settings > summary:visible').first();
    opens+=await flip(summary,summary,'::before',true);
    await closePanel(ov);
    // A normal status poll can replace this badge between locator resolution
    // and getComputedStyle(). A detached node has an empty computed style.
    // Require the complete, CURRENT observable accessibility state instead.
    const proof=await ov.waitForFunction(()=>{
     const el=document.querySelector('[data-tile="temp"] .nf-badge.warn');
     if(!el?.isConnected)return false;const st=getComputedStyle(el,'::before');
     const mask=st.maskImage||st.webkitMaskImage||'',aria=el.getAttribute('aria-label')||'';
     return el.textContent==='Тепло'&&el.dataset.nfUiState===''&&mask.includes('M12 7v5m0 4h.01')&&aria.includes('Внимание');
    });await proof.dispose();
    opens+=await flip(fold,fold.locator('.nf-fold-arrow'));
    opens+=await flip(wds,wds.locator('.nf-wifi-name-chevron'));
    assert.equal(await ov.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'page overflow');
    await ov.evaluate(()=>document.querySelector('.nf-pers-main').click());await ov.locator('.nf-pop.open').waitFor();
    count++;
   }
   await closePanel(ov);
   await set(ov,{uiStateMarks:false});
   // The temperature badge is replaced by each live poll. A detached badge
   // is not evidence that the option was disabled on the current render.
   assert.equal(await ov.evaluate(()=>{
    const el=document.querySelector('[data-tile="temp"] .nf-badge.warn');
    return !!(el?.isConnected&&el.textContent==='Тепло'&&!el.hasAttribute('data-nf-ui-state'));
   }),true,'current warning badge exists and marks are disabled');
   await ov.close();
   const mon=await lab(b,'monitor',{width,height:900});
   await presets(mon);await observePanelClose(mon);
   for(let i=start;i<Math.min(n,stop);i++)for(const tone of ['light','dark']){
    await theme(mon,i,tone);await closePanel(mon);
    await mon.locator('.nfm-ti[data-ic="settings"]').click();
    const cfg=mon.locator('.nfm-cfg-g:visible').first().locator(':scope > summary');
    opens+=await flip(cfg,cfg.locator('.nfm-cfg-chevron'),null,true);
    const help=mon.locator('.nfm-cfg-help > summary');
    opens+=await flip(help,help.locator('.nfm-disclosure-chevron'),'::before',true);
    await mon.evaluate(()=>document.querySelector('.nf-pers-main').click());await mon.locator('.nf-pop.open').waitFor();
    count++;
   }
   await mon.close();
  }finally{await b.close();}
  console.log(kind,width,"presets",start+1,"–",stop,"complete");
  }
  console.log(kind,width,count,'preset-page states,',opens,'real click/key transitions');
 }
 assert.deepEqual(errors,[]);console.log('PASS',kind,count,opens);
}
main().catch(e=>{console.error(e);process.exitCode=1;});
