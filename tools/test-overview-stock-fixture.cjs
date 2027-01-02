'use strict';
// Regression for an aged synthetic Collector sample during the standalone
// city/320 stock geometry matrix. Real production DOM, no router or writes.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { chromium, webkit } = require('playwright');
const { lab, errors, studioFixture } = require('./test-overview-studio.cjs');
const engine = process.env.NF_TEST_ENGINE || 'chromium';
const launch = engine === 'chromium' ? {args:['--disable-gpu','--renderer-process-limit=1'], ...(process.env.NF_TEST_BROWSER_EXEC ? {executablePath:process.env.NF_TEST_BROWSER_EXEC}: {})} : {};
const presets = vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../luci-theme-nightfall/modules/theme/preferences-sync.js.part'),'utf8').match(/var PRESETS = (\[[\s\S]*?\n\s*\]);/)[1]);
const city = presets.findIndex(v=>v[0]==='city');
assert(city>=0,'city preset missing');
const frame=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
async function profile(p){
 await p.emulateMedia({reducedMotion:'reduce'});
 await p.evaluate(i=>{document.querySelector('.nf-pers-main').click();document.querySelector('[data-pane=theme] .nf-presets').children[i].click();document.querySelector('.nf-pop.open .nf-pop-x').click();for(const [k,v] of Object.entries({mode:'dark',ovTilePhoneFace:'same',ovTileFace:'trends',ovTileForm:'stock',ovAge:false,ovAttention:false,ovGroup:false}))Nightfall.set(k,v)},city);
 await p.waitForFunction(()=>document.querySelector('[data-tile=wan] .nf-wan-number')&&document.querySelector('[data-tile=net] .nf-badge')?.textContent==='Онлайн',null,{timeout:15000});
 await frame(p);
}
async function snapshot(p){return p.evaluate(()=>{
 const grid=document.querySelector('.nf-live-grid');const net=grid.querySelector('[data-tile=net]'),section=net.querySelector('.nf-tile-s');
 const geometry=[...grid.querySelectorAll('.nf-tile')].filter(e=>e.getClientRects().length&&getComputedStyle(e).display!=='none').map(e=>{const r=e.getBoundingClientRect();return[e.dataset.tile,r.width,r.height]});
 return{geometry,form:grid.getAttribute('data-nf-form'),text:section.textContent,secondaryHeight:section.getBoundingClientRect().height,online:net.querySelector('.nf-badge')?.textContent,age:!!net.querySelector('.nf-ov-age')};
});}
(async()=>{
 const b=await (engine==='chromium'?chromium:webkit).launch(launch);
 try{
  // First render a genuinely fresh sample. Only after capturing that actual
  // stock DOM, retain its source timestamp and advance the synthetic
  // Collector's report age beyond 90s. Production still decides the result
  // on its next real poll: no race against a wall-clock deadline on slow CI.
  studioFixture.freshLayoutHistory=true;studioFixture.stockHistoryAge=0;
  const stale=await lab(b,'overview',{width:320,height:900});await profile(stale);
  const before=await snapshot(stale);assert.equal(before.age,false);assert.equal(before.form,null);assert.equal(before.online,'Онлайн');assert(before.text.includes('до шлюза'));
  assert(Number.isFinite(studioFixture.lastLayoutHistorySource));
  studioFixture.stockHistorySource=studioFixture.lastLayoutHistorySource;studioFixture.stockHistoryAge=95;studioFixture.freshLayoutHistory=false;
  await stale.waitForFunction(()=>document.querySelector('[data-tile=net] .nf-tile-s')?.textContent.includes('история не собирается'),null,{timeout:35000});await frame(stale);
  const after=await snapshot(stale);assert.equal(after.form,null);assert.equal(after.age,false);assert.equal(after.online,'Нет данных');assert.equal(after.secondaryHeight,before.secondaryHeight*2);
  assert.deepEqual(after.geometry.map(x=>x.slice(0,2)),before.geometry.map(x=>x.slice(0,2)));
  for(let i=0;i<before.geometry.length;i++)assert(Math.abs(after.geometry[i][2]-before.geometry[i][2]-(after.secondaryHeight-before.secondaryHeight))<.5,'stale text should stretch the stock row naturally');
  assert.throws(()=>assert.deepEqual(after.geometry,before.geometry),'strict equality must reject comparing different live content states');
  console.log('PASS',engine,'city 320 age-off fixed synthetic history age=95s: before',before.geometry[0],before.text,'after',after.geometry[0],after.text,'row',before.secondaryHeight,'→',after.secondaryHeight);
  await stale.close();
  // Now use the opt-in geometry fixture mode; even a deliberately old default
  // source age does not contaminate the continuously fresh layout scenario.
  delete studioFixture.stockHistorySource;studioFixture.stockHistoryAge=95;studioFixture.freshLayoutHistory=true;
  const fresh=await lab(b,'overview',{width:320,height:900});await profile(fresh);
  const base=await snapshot(fresh);assert.equal(base.online,'Онлайн');assert.equal(base.form,null);assert.equal(base.age,false);
  // True negative: make the visible tallest stock card's natural rendered
  // geometry 20px larger without changing the preset or sample. Use the same
  // exact geometry equality as the standalone studio test, then restore CSS.
  const tallest=base.geometry.reduce((a,x)=>x[2]>a[2]?x:a,base.geometry[0]);
  const card=fresh.locator('.nf-tile[data-tile="'+tallest[0]+'"]');
  const old=await card.evaluate(e=>{const old=e.getAttribute('style'),padding=parseFloat(getComputedStyle(e).paddingBottom);e.style.setProperty('padding-bottom',padding+20+'px','important');return old});
  try{await frame(fresh);const changed=await snapshot(fresh);assert(changed.geometry.some((x,i)=>x[2]>=base.geometry[i][2]+19.5),'negative control must change actual rendered height');assert.throws(()=>assert.deepEqual(changed.geometry,base.geometry),'strict comparison failed to detect a genuine extra 20px');console.log('PASS',engine,'artificial +20px stock geometry rejected',base.geometry[0],changed.geometry[0]);}
  finally{await card.evaluate((e,style)=>{if(style===null)e.removeAttribute('style');else e.setAttribute('style',style)},old)}
  await frame(fresh);const restored=await snapshot(fresh);assert.deepEqual(restored.geometry,base.geometry,'removing negative control must restore exact stock geometry');assert.equal(restored.online,'Онлайн');
  await fresh.close();assert.deepEqual(errors,[]);
  console.log('PASS',engine,'city stock fixture: fresh source, true stale state, strict negative and exact restoration');
 }finally{studioFixture.freshLayoutHistory=false;delete studioFixture.stockHistoryAge;delete studioFixture.stockHistorySource;delete studioFixture.lastLayoutHistorySource;await b.close()}
})().catch(err=>{console.error(err);process.exit(1)});
