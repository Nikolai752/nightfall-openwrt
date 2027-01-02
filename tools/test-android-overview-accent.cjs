'use strict';
// Exercise the production personalization panel and real Overview. Identity
// alone must not alter a card's material; semantic thresholds are independent.
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {PNG}=require('playwright-core/lib/utilsBundle');
const {lab,errors,studioFixture}=require('./test-overview-studio.cjs');
const engine=process.env.NF_TEST_ENGINE||'chromium';
const forms=['stock','circle','oval','squircle','bevel','capsule','hex','asym','flower','organic','pebble','star'];
const keys=['net','wan','cpu','temp','mem','ct','up','cli','loss','sig','day','stor'];
const frame=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const set=async(p,o)=>{await p.evaluate(o=>{for(const [k,v]of Object.entries(o))Nightfall.set(k,v)},o);await frame(p)};
let states=0,pixel=0,tabs=0,semantic=0;
const failures=[];
function check(ok,msg){if(!ok)failures.push(msg);}
async function openPanel(p){
 await p.evaluate(()=>{if(!document.querySelector('.nf-pop.open'))document.querySelector('.nf-pers-main').click()});
 await p.locator('.nf-pop.open').waitFor();
}
async function closePanel(p){await p.evaluate(()=>document.querySelector('.nf-pop.open .nf-pop-x')?.click());await frame(p);}
async function preset(p,name){
 await openPanel(p);await p.locator('.nf-pop.open .nf-tabs>button[data-t=theme]').click();
 await p.locator('[data-pane=theme] .nf-presets button').filter({hasText:name==='material'?'Android · Material':'Android 17 Glass'}).click();await frame(p);
 assert.equal(await p.evaluate(()=>Nightfall.prefs().preset),name);
}
async function userAccent(p,hex){
 await openPanel(p);await p.locator('.nf-pop.open .nf-tabs>button[data-t=theme]').click();
 const input=p.locator('.nf-pop.open [data-pane=theme] input[type=color][aria-label="Свой цвет"]');await input.waitFor();
 // Playwright drives the real color input through its input/change events.
 await input.fill(hex);await frame(p);
 assert.equal(await p.evaluate(()=>Nightfall.prefs().accent),hex);
 const role=await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--md-primary').trim());
 assert(role,'palette not applied');return role;
}
async function read(p){
 return p.evaluate(()=>[...document.querySelectorAll('.nf-live-grid .nf-tile')].filter(e=>e.getClientRects().length).map(e=>{
  const c=getComputedStyle(e),k=getComputedStyle(e.querySelector('.nf-tile-k')),s=getComputedStyle(e.querySelector('.nf-tile-s')),v=getComputedStyle(e.querySelector('.nf-tile-v'));
  return {id:e.dataset.tile,level:e.dataset.lvl||'',fill:c.backgroundColor,image:c.backgroundImage,filter:c.backdropFilter||c.webkitBackdropFilter,label:k.color,detail:s.color,value:v.color,role:e.getAttribute('role'),tab:e.tabIndex,contour:!!e.querySelector('.nf-tile-contour')};
 }));
}
function equalCards(items,label,form,face){
 check(items.length===12&&items.map(x=>x.id).join(',')===keys.join(','),label+' missing/reordered real metrics');
 for(const k of ['fill','image','filter','label','detail']){
  check(new Set(items.map(x=>x[k])).size===1,label+' inconsistent '+k+': '+JSON.stringify(items.map(x=>[x.id,x[k]])));
 }
 // Normal values have the same material ink; alerts are checked separately.
 const neutral=items.filter(x=>['','ok'].includes(x.level));
 check(new Set(neutral.map(x=>x.value)).size===1,label+' inconsistent value ink '+JSON.stringify(neutral.map(x=>[x.id,x.value])));
 check(items.every(x=>x.tab>=0&&x.role==='button'),label+' lost keyboard semantics');
 check(items.every(x=>x.contour===(form!=='stock'&&face!=='list')),label+' contour mismatch');
 if(face==='list')check(items.every(x=>(label.includes('forced-colors')||x.fill==='rgba(0, 0, 0, 0)')&&x.filter==='none'),label+' list has row-level fills/blur');
 states++;
}
async function pixels(p,label){
 const grid=p.locator('.nf-live-grid');
 // Uniform, colored synthetic backdrop plus actual card surfaces. Ignore
 // text and charts for the patch only; decorative SVG contours remain visible.
 const style=await p.addStyleTag({content:'.nf-live .nf-tile > :not(.nf-tile-contour){visibility:hidden!important}'});
 await p.locator('.nf-live').evaluate(e=>e.style.setProperty('background','rgb(24 76 150)','important'));await frame(p);
 try{
  const rects=await grid.evaluate(e=>{const r=e.getBoundingClientRect();return [...e.querySelectorAll('.nf-tile')].filter(t=>t.getClientRects().length).map(t=>{const z=t.getBoundingClientRect();return {id:t.dataset.tile,x:z.left-r.left+z.width/2,y:z.top-r.top+z.height/2}})});
  const im=PNG.sync.read(await grid.screenshot({animations:'disabled'}));
  const cols=rects.map(({id,x,y})=>{const i=(Math.round(y)*im.width+Math.round(x))*4;return [id,[...im.data.subarray(i,i+3)]]});
  const base=cols[2][1];const delta=Math.max(...cols.map(([,c])=>Math.max(...c.map((v,i)=>Math.abs(v-base[i])))));
  check(cols.length===12&&cols.every(x=>x[1].length===3)&&delta<=3,label+' optical fills diverge '+JSON.stringify({delta,cols}));
  pixel++;console.log(engine,label,'actual surface delta',delta,base);
 }finally{await style.evaluate(e=>e.remove());await p.locator('.nf-live').evaluate(e=>e.style.removeProperty('background'))}
}
async function personalTabs(p,label){
 await openPanel(p);const buttons=p.locator('.nf-pop.open .nf-tabs>button');
 const n=await buttons.count();assert(n>=5);
 for(let i=0;i<n;i++){
  await buttons.nth(i).click();await p.mouse.move(3,3);await frame(p);
  const a=await buttons.evaluateAll(es=>es.map(e=>{const s=getComputedStyle(e);return {id:e.dataset.t,selected:e.getAttribute('aria-selected')==='true',fill:s.backgroundColor,ink:s.color}}));
  const active=a.filter(x=>x.selected),inactive=a.filter(x=>!x.selected);
  check(active.length===1&&active[0].id===a[i].id&&new Set(inactive.map(x=>x.fill)).size===1&&active[0].fill!==inactive[0].fill,label+' personalization selection '+JSON.stringify(a));tabs++;
 }
}
async function navTabs(p,label){
 const btns=p.locator('#nf-tabbar button');assert(await btns.count()>=5);
 for(let i=1;i<await btns.count();i++){
  await btns.nth(i).click();await p.locator('#nf-sheet.open').waitFor();await p.mouse.move(3,3);await frame(p);
  const a=await btns.evaluateAll(es=>es.map(e=>{const s=getComputedStyle(e),q=getComputedStyle(e,'::before');return {id:e.dataset.nfCategory||'more',current:e.hasAttribute('aria-current'),selected:e.classList.contains('sel'),fill:s.backgroundColor,indicator:q.content!=='none'&&q.content!=='normal'?q.backgroundColor:'none'}}));
  const unselected=a.filter(x=>!x.current&&!x.selected),selected=a.filter(x=>x.current||x.selected);
  check(a[i].selected&&selected.every(x=>x.indicator!=='none')&&unselected.every(x=>x.indicator==='none')&&new Set(unselected.map(x=>x.fill)).size===1,label+' navigation selected state '+JSON.stringify(a));tabs++;
  await p.keyboard.press('Escape');await p.locator('#nf-sheet.open').waitFor({state:'hidden'});
 }
}
async function thresholds(p,label){
 await set(p,{ovTileForm:'stock',ovTileFace:'trends'});
 const tile=p.locator('[data-tile=temp]'),semanticColors=[];
 for(const [t,level,verdict] of [[75000,'mid','warn'],[95000,'bad','bad'],[57000,'ok','ok']]){
  studioFixture.temperature=t;await p.waitForFunction(({level,verdict})=>document.querySelector('[data-tile=temp]')?.dataset.lvl===level&&(level==='ok'||document.querySelector('.nf-verdict')?.dataset.k===verdict),{level,verdict},{timeout:20000}).catch(()=>{});
  const data=await tile.evaluate(e=>{const badge=e.querySelector('.nf-tile-k .nf-badge'),v=document.querySelector('.nf-verdict'),s=badge&&getComputedStyle(badge);return {level:e.dataset.lvl,verdict:v.dataset.k,value:e.querySelector('.nf-tile-v').textContent,sign:badge?.textContent,kind:badge?.className,ink:s?.color,fill:s?.backgroundColor,dot:getComputedStyle(v.querySelector('.nf-vd')).backgroundColor}});
  // A normal temperature can coexist with an unrelated warning (e.g. unavailable ping).
  check(data.level===level&&(level==='ok'||data.verdict===verdict)&&data.value.includes(String(t/1000))&&data.kind?.split(' ').includes(level==='mid'?'warn':level),label+' semantic threshold '+JSON.stringify(data));semantic++;semanticColors.push([data.ink,data.fill,data.dot]);console.log(engine,label,'semantic',JSON.stringify(data));
 }
 check(JSON.stringify(semanticColors[0])!==JSON.stringify(semanticColors[1]),label+' warning/critical semantic colors collapsed');
 await p.keyboard.press('Tab');await tile.focus();check(await tile.evaluate(e=>e.matches(':focus-visible')),label+' keyboard focus lost');
 await p.keyboard.press('Enter');const dialog=p.locator('.nf-dlg[aria-modal=true]');await dialog.waitFor();
 await p.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
 check(await tile.evaluate(e=>document.activeElement===e),label+' keyboard dismissal failed');
}
(async()=>{
 const options=engine==='chromium'?{args:['--disable-gpu','--renderer-process-limit=2']}:{};
 if(engine==='chromium'&&process.env.NF_TEST_BROWSER_EXEC)options.executablePath=process.env.NF_TEST_BROWSER_EXEC;
 const b=await (engine==='webkit'?webkit:chromium).launch(options);
 try{
  const p=await lab(b,'overview',{width:1450,height:940});
  await p.emulateMedia({reducedMotion:'reduce'});await p.addStyleTag({content:'*,*::before,*::after{transition:none!important;animation-duration:0s!important}'});
  await p.waitForFunction(()=>document.querySelector('[data-tile=wan] .nf-wan-number'));
  // Default Overview deliberately shows only five cards. Select the real
  // Admin layout, leaving the user's production defaults unchanged.
  await p.locator('.nf-view-trigger').click();await p.locator('.nf-laysel button[data-l=admin]').click();await p.locator('.nf-view-trigger').click();await frame(p);
  assert.equal(await p.locator('.nf-live-grid .nf-tile:visible').count(),12,'Admin layout did not expose all cards');
  for(const name of ['material','materialglass']){
   await preset(p,name);
   let previous='';const previousFill={};
   for(const accent of ['#6157a4','#008877']){
    const role=await userAccent(p,accent);if(previous)check(role!==previous,name+' user color input failed to propagate');previous=role;
    await personalTabs(p,name+'/'+accent);await closePanel(p);
    for(const mode of ['light','dark']){
     await set(p,{mode,motion:false,ovGroup:false,ovTilePhoneFace:'same',ovAttention:false,glassTone:'auto'});
     const cases=[...forms.map(f=>[f,'trends']),['stock','instruments'],['oval','instruments'],['stock','list']];
     for(const [form,face] of cases){
      await set(p,{ovTileForm:form,ovTileFace:face});
      const label=[name,accent,mode,form,face].join('/');
      const items=await read(p);equalCards(items,label,form,face);
      if(form==='stock'&&face==='trends'){if(previousFill[mode])check(items[0].fill!==previousFill[mode],label+' actual surface did not respond to accent control');previousFill[mode]=items[0].fill;}
      if(form==='stock'||form==='oval')await pixels(p,label);
     }
    }
   }
   await thresholds(p,name);
   await p.emulateMedia({forcedColors:'active'});await frame(p);
   if(await p.evaluate(()=>matchMedia('(forced-colors:active)').matches)){
    for(const [form,face] of [['stock','trends'],['oval','instruments'],['stock','list']]){
     await set(p,{ovTileForm:form,ovTileFace:face});const xs=await read(p);equalCards(xs,name+'/forced-colors',form,face);
     check(xs.every(x=>x.filter==='none'),name+' blur under forced colors');
    }
   }else console.log(engine,'forced colors emulation not supported');
   await p.emulateMedia({forcedColors:'none'});
  }
  await p.close();
  const mobile=await lab(b,'overview',{width:390,height:850});await mobile.emulateMedia({reducedMotion:'reduce'});
  await mobile.addStyleTag({content:'*,*::before,*::after{transition:none!important;animation-duration:0s!important}'});
  for(const name of ['material','materialglass']){
   await preset(mobile,name);await userAccent(mobile,'#008877');await personalTabs(mobile,name+'/mobile');await closePanel(mobile);
   for(const mode of ['light','dark']){await set(mobile,{mode,glassTone:'auto'});await navTabs(mobile,name+'/'+mode)}
  }
  await mobile.close();
 }finally{studioFixture.temperature=57000;await b.close()}
 console.log(engine,'RESULT',states,'card matrix states',pixel,'pixel states',tabs,'real selection states',semantic,'threshold states','failures',failures.length);
 if(failures.length)console.error(failures.join('\n'));
 assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);
})().catch(e=>{console.error(e);process.exit(1)});
