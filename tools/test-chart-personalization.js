'use strict';
// Browser regression on the real compiled Overview and monitor chart modules.
// Only the LuCI RPC and collector files are simulated; never runs commands on
// the router or accesses live history. Build packages first.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const ROOT=path.join(__dirname,'..'),read=n=>fs.readFileSync(path.join(ROOT,n),'utf8');
const SOURCE=read('luci-theme-nightfall/htdocs/luci-static/resources/nightfall-overview.js');
const CSS=read('luci-theme-nightfall/htdocs/luci-static/nightfall/cascade.css');
const MON=read('luci-app-nightfall-monitor/htdocs/luci-static/resources/nightfall-monitor-charts.js');
const rawBoot=read('tools/smoke-overview.js').split('const BOOT = ')[1].split('\n(async () =>')[0].trim().replace(/;$/,'');
const BOOT=eval(rawBoot);
const kinds=['area','line','bars','step','points','line-points','range','heat','distribution','duplex','zones','correlation'];
const newPal=['contrast','forest','jewel','solar','ink','terminal','cmyk'];
// Pure transformations: preserve invalid/missing values, coverage and exact time boundaries.
const helper=read('luci-theme-nightfall/modules/overview/chart-personalization.js.part');
const api=new Function(helper.slice(helper.indexOf('function nfChartValue'),helper.indexOf('function nfChartPath'))+';return {nfChartRows,nfChartValue,nfChartSummary,nfChartSeriesPath,nfChartStep,nfChartSelectionWindow}')();
assert.deepEqual(api.nfChartRows({rows:[[4,5],[2,8],[2,9],[7,10],[3,-1],[5,11]]},2,5),[[2,9],[3,-1],[4,5]]);
assert.deepEqual(api.nfChartSummary([[1,0],[2,-1],[3,null],[4,20]],1),{n:2,min:0,max:20,mean:10});
assert.equal(api.nfChartValue(null),null);assert.equal(api.nfChartValue('',true),null);assert.equal(api.nfChartValue(-10,true),-10);
assert.match(api.nfChartSeriesPath([[0,1],[15,2],[60,5]],r=>r[1],x=>x,y=>y,15),/M60/);
assert(!api.nfChartSeriesPath([[0,1],[15,2]],r=>r[1],x=>x,y=>y,null).includes('L'),'unknown cadence cannot imply continuity');
assert.equal(api.nfChartStep({info:{}},'h'),null);assert.equal(api.nfChartStep({info:{step:'60'}},'h'),60);
for(const range of ['h','d','w','m','q']){
 const step=api.nfChartStep({info:{step:15}},range,'sig');
 assert.equal(step,['m','q'].includes(range)?3600:60);
 const path=api.nfChartSeriesPath([[0,-50],[step,-60],[step*3,-70]],r=>r[1],x=>x,y=>y,step);
 assert.match(path,new RegExp('L'+(step)+'\\.00'));assert.match(path,new RegExp('M'+(step*3)+'\\.00'));
}
assert.deepEqual(api.nfChartSelectionWindow(2592000,1800),{snap:1800,low:2590200,high:2592000});
assert.deepEqual(api.nfChartSelectionWindow(7776000,3600),{snap:3600,low:7772400,high:7776000});
assert.deepEqual(api.nfChartSelectionWindow(3600,7),{snap:1,low:2700,high:3600});
const now=1798473600;
const rows=Array.from({length:240},(_,i)=>[now-(239-i)*15,15+(i*7)%73,32+(i%11),54+(i%5),Math.round(6e6+4e6*Math.sin(i*.5)*Math.cos(i*.23)),800000+(i%5)*40000,4,12+(i%7),0,96]);
for(const r of rows) if(r[0]>=now-1485&&r[0]<now-1395){r[7]=-1;r[8]=100}
const events=[[now-3700,'crit','Старая тестовая запись'],[now-1485,'crit','Нет доступа в интернет'],[now-1395,'ok','Снова в норме: Нет доступа в интернет'],[now+60,'crit','Будущая тестовая запись']];
function exec(cmd,args=[]){
 const name=path.basename(cmd);
 if(name==='nightfall-history'){
  if(args[0]==='series')return JSON.stringify({now,range:args[1],rows:args[1]==='long'?Array.from({length:24},(_,i)=>[now-(23-i)*1800,15+i,42,55,6000000,800000,4,15,0,96]):rows,events,info:{started:now-43200,step:15,mode:'full'}});
  if(args[0]==='wifi'||args[0]==='wifi-hr'){const step=args[0]==='wifi-hr'?3600:60;return JSON.stringify({now,info:{started:now-86400,step:15},rows:[4,3,1,0].map((n,i)=>[now-n*step,'demo-device',-50-i])})}
  if(args[0]==='alerts')return JSON.stringify({now,active:[],rows:[],info:{started:now-3600,mode:'full'}});
  if(args[0]==='traffic')return JSON.stringify({rows:[]});
  if(args[0]==='devices')return JSON.stringify({neigh:[],leases:[],day:[],rate:[],now});
  if(args[0]==='wifi-wds')return '{"ok":true,"ports":[],"members":[]}';
 }
 if(name==='nightfall-stats')return JSON.stringify({up:521000,load:[.32,.42,.29],cpu:[[2000,0,500,9000,0,0,0,0]],mem:{total:524288,free:172000,avail:351000,buffers:15000,cached:140000,shmem:2000,sreclaim:6000,swap:0,swapfree:0},flash:[190000,35200],tmp:[250000,6500],temps:[['cpu-thermal',57000]],fans:[],net:[['wan',900e6,900000,0,0,120e6,300000,0,0],['br-lan',.5e9,800000,0,0,430e6,700000,0,0]],ct:[324,32768],procs:[],self:[],selfMeta:{lite:0,observer:1,bot:0,step:15}});
 if(name==='nightfall-apps')return '{"ok":true,"revision":"sample","rules":[],"catalog":[]}';
 if(name==='nightfall-block')return '{"ok":true,"devices":[],"log":[]}';
 return '{}';
}
const html='<!doctype html><html lang="ru" data-nf-style="glass" data-nf-glass="on" data-nf-bg="mica" data-nf-hide=" ct up cli loss sig day stor " data-nf-ring="on" data-nf-thr-cpu="60,85" data-nf-thr-mem="70,88" data-nf-thr-temp="70,85"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>'+CSS+'</style></head><body class="nf-app" data-page="admin-status-overview"><header><a class="brand">Nightfall · Demo</a><ul id="topmenu" class="nav"></ul></header><main id="maincontent" class="container"><div id="view"><h2>Обзор</h2><div class="cbi-section"><div class="cbi-title"><h3>Система</h3></div><div class="table"><div class="tr"><div class="td">Router</div><div class="td">Test</div></div></div></div></div></main></body></html>';
const close=async(p,key)=>{await p.keyboard.press('Escape');await p.locator('.nf-dlg').waitFor({state:'detached'});assert.equal(await p.evaluate(()=>document.activeElement?.dataset.tile),key)};
const set=async(p,obj)=>p.evaluate(o=>Object.entries(o).forEach(([k,v])=>document.documentElement.setAttribute('data-nf-'+k,v)),obj);
// DOM nodes can be replaced by a live RPC render between Playwright's
// selector resolution and ElementHandle evaluation. Read the actual current
// status and chart ink together, after a rendered frame, in one page task.
const readPaletteFrame=p=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
 const badge=document.querySelector('.nf-tile[data-tile="net"] .nf-badge');
 const path=document.querySelector('.nf-tile[data-tile="wan"] .nf-spark path.l.nf-c-down');
 const bs=badge?.isConnected?getComputedStyle(badge):null,cs=path?.isConnected?getComputedStyle(path):null;
 resolve({palette:document.documentElement.getAttribute('data-nf-gpal'),
  status:badge?.isConnected?{label:badge.textContent.trim(),kind:badge.className,color:bs.color,visible:badge.getClientRects().length>0}:null,
  stroke:cs?.stroke||'',token:cs?.getPropertyValue('--nf-chart-d').trim()||''});
}))));
function assertPaletteFrame(sample,pal,baseline){
 assert(sample.status?.color&&sample.status.visible,'status badge missing/disconnected or empty computed color');
 assert.equal(sample.status.label,baseline.label,'fixture status changed; color comparison would be invalid');
 assert.equal(sample.status.kind,baseline.kind,'fixture status changed; color comparison would be invalid');
 assert.equal(sample.status.color,baseline.color,'palette must not recolor status');
 assert.equal(sample.palette,pal,'selected palette must be active in the rendered frame');
 const hex=/^#([0-9a-f]{6})$/i.exec(sample.token);
 assert(hex&&sample.stroke&&sample.stroke!=='none','selected palette must produce a computed chart ink');
 const rgb='rgb('+hex[1].match(/../g).map(x=>parseInt(x,16)).join(', ')+')';
 assert.equal(sample.stroke,rgb,'rendered chart ink must match the selected palette token');
}
async function testContext(b,width,mode){
 const p=await b.newPage({viewport:{width,height:900},isMobile:width<750,hasTouch:width<750});
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 try{
  let longReads=0,statsReads=0,online=false,holdNextStats=null;
  await p.exposeFunction('__exec',async(cmd,args)=>{
   const name=path.basename(cmd);
   if(name==='nightfall-stats'){
    statsReads++;
    const gate=holdNextStats;if(gate){holdNextStats=null;gate.reached(statsReads);await gate.release;}
   }
   if(name==='nightfall-history'&&args?.[0]==='series'&&args[1]==='long')longReads++;
   if(name==='nightfall-history'&&args?.[0]==='alerts'&&online)return JSON.stringify({now,active:[],last:[rows.at(-1)],info:{started:now-3600,mode:'full'}});
   return exec(cmd,args);
  });
  await p.route('**/*',r=>new URL(r.request().url()).pathname==='/page'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.abort());
  await p.goto('http://nf-chart.test/page');
  await p.evaluate(()=>{window.__intervals=0;const old=window.setInterval.bind(window);window.setInterval=(...a)=>{window.__intervals++;if(a[1]===3000&&a[0]?.name==='tick')window.__liveTestTick=a[0];return old(...a)};});
  await set(p,{theme:mode});await p.evaluate(m=>document.documentElement.setAttribute('data-darkmode',String(m==='dark')),mode);
  await p.addScriptTag({content:'const SRC='+JSON.stringify(SOURCE)+';\n'+BOOT});
  await p.locator('.nf-live').waitFor();
  const tile=k=>p.locator('.nf-tile[data-tile="'+k+'"]');
  async function open(k){await tile(k).click();await p.locator('.nf-dlg .nf-dstats .nf-ds').first().waitFor()}
  // The initial skeleton is replaced by the first real stats render. Capture
  // its populated status atomically; WebKit returns '' for a detached node.
  const baseline=await p.waitForFunction(()=>{const e=document.querySelector('.nf-tile[data-tile="net"] .nf-badge');if(!e||!e.isConnected||e.textContent.trim()!=='Нет данных')return false;const color=getComputedStyle(e).color;return color&&e.getClientRects().length?{label:e.textContent.trim(),kind:e.className,color}:false;});
  const oldStatus=await baseline.jsonValue(),baseCount=await p.evaluate(()=>window.__intervals);
  assert(oldStatus.color,'status must have a computed color before changing the chart palette');
  assert.equal(await p.locator('.nf-chart-compare-toggle').isVisible(),false);
  let oldPath=null;
  const extras=kinds.slice(6), switches=on=>Object.fromEntries(extras.map(k=>['chart-'+k,on.includes(k)?'on':'off']));
  for(const kind of kinds){
   const key=kind==='duplex'?'wan':kind==='correlation'?'net':'cpu';
   const extra=extras.includes(kind);await set(p,{chart:extra?'area':kind,...switches(extra?[kind]:[])});await open(key);
   if(extra){const modes=p.locator('.nf-chart-mode-switch');assert(await modes.isVisible());assert.equal(await modes.locator('[aria-pressed=true]').getAttribute('data-mode'),'base');await modes.locator('[data-mode='+kind+']').click();}
   const detail=p.locator('.nf-chart-dialog');
   assert.equal(await detail.getAttribute('role'),'dialog');
   assert.equal(await p.locator('.nf-chart-analysis').count(),0);
   if(['area','line','bars','step'].includes(kind)){
    const paths=await p.locator('.nf-dchart path').evaluateAll(es=>es.map(e=>e.getAttribute('d')));
    if(oldPath===null)oldPath=paths;else assert.deepEqual(paths,oldPath,'legacy detail chart unchanged');
   }else{
    assert((await p.locator('.nf-dnote').textContent()).length>0);
    if(kind==='points'||kind==='line-points'||kind==='correlation')assert((await p.locator('.nf-dchart .nf-chart-dots').count())>0);
    if(kind==='heat')assert((await p.locator('.nf-dchart rect').count())>0);
    if(kind==='distribution')assert.equal(await p.locator('.nf-dchart .nf-chart-distribution').count(),4);
    if(['range','heat','distribution'].includes(kind)){
      const plot=p.locator('.nf-dplot');await plot.scrollIntoViewIfNeeded();const r=await plot.boundingBox();
      await plot.dispatchEvent('pointermove',{clientX:r.x+r.width*.5,clientY:r.y+r.height*.5,pointerType:'mouse'});
      assert(await p.locator('.nf-dtip').isVisible(),'non-time mode tooltip '+kind);
      assert((await p.locator('.nf-dtip').innerText()).includes('Записей'));
    }
   }
   const overflow=await detail.evaluate(e=>e.scrollWidth-e.clientWidth);
   assert(overflow<=1,'dialog overflow '+[width,mode,kind,overflow]);
   await close(p,key);
  }
  await set(p,{chart:'line-points',...switches(extras)});
  const expected={cpu:['range','heat','distribution','zones'],mem:['range','heat','distribution','zones'],temp:['range','zones'],wan:['duplex','correlation'],net:['correlation']};
  for(const key of Object.keys(expected)){
   await open(key);
   const modes=p.locator('.nf-chart-mode-switch'),svg=p.locator('.nf-dchart');
   assert.deepEqual(await modes.locator('button').evaluateAll(bs=>bs.map(b=>b.dataset.mode)),['base',...expected[key]]);
   const base=await svg.innerHTML(),stats=await p.locator('.nf-dstats').innerText(),reads=longReads;
   for(const kind of expected[key]){
    await modes.locator('[data-mode='+kind+']').focus();
    await modes.locator('[data-mode='+kind+']').press('Enter');
    assert.equal(await modes.locator('[aria-pressed=true]').getAttribute('data-mode'),kind);
    assert.equal(await p.locator('.nf-dstats').innerText(),stats);
    assert.equal(await p.locator('html').getAttribute('data-nf-chart'),'line-points');
    assert.equal(await p.locator('.nf-dchart').count(),1);
    assert(await modes.evaluate(e=>e.scrollWidth-e.clientWidth<=1));
    await modes.locator('[data-mode=base]').click();assert.equal(await svg.innerHTML(),base);
   }
   assert.equal(longReads,reads);
   const first=expected[key][0];
   await modes.locator('[data-mode='+first+']').click();
   await set(p,switches([]));await p.evaluate(()=>document.dispatchEvent(new Event('nf-prefs')));
   assert.equal(await modes.isVisible(),false);assert.equal(await svg.innerHTML(),base);
   await close(p,key);await set(p,switches(extras));
  }
  await set(p,{chart:'line-points',...switches(['duplex'])});await open('cpu');
  assert.equal(await p.locator('.nf-chart-mode-switch').isVisible(),false);
  assert(await p.locator('.nf-dchart .nf-chart-dots').count());await close(p,'cpu');await set(p,switches([]));
  await set(p,{chart:'area','chart-select':'on','chart-compare':'on','chart-events':'on','compare-net':'on'});
  await open('net');
  const analysis=p.locator('.nf-chart-analysis');assert(await analysis.isVisible());assert(await p.locator('.nf-chart-selection').isVisible());
  const firstRange=await p.locator('.nf-chart-range-control input').first().inputValue();
  const input=p.locator('.nf-chart-range-control input').first();await input.focus();await input.press('ArrowLeft');assert.notEqual(await input.inputValue(),firstRange);
  if(width>=1250){
   const plot=p.locator('.nf-dplot'),r=await plot.boundingBox();await p.mouse.move(r.x+r.width*.55,r.y+r.height*.5);await p.mouse.down();await p.mouse.move(r.x+r.width*.75,r.y+r.height*.5,{steps:5});await p.mouse.up();
   assert(await p.locator('.nf-chart-selected rect').count()===1);
   assert((await p.locator('.nf-chart-range-stats').innerText()).includes('Записей'));
  }
  const cbtn=p.locator('.nf-chart-analysis-head button').first();await cbtn.click();assert(await p.locator('.nf-chart-ab').isVisible());
  assert((await p.locator('.nf-chart-ab-a,.nf-chart-ab-b').count())===2);
  const marks=p.locator('.nf-chart-event-button');assert(await marks.first().isVisible());await marks.first().focus();await marks.first().press('Enter');
  const txt=await p.locator('.nf-chart-event-detail').innerText();assert(txt.includes('Нет доступа'));assert(!txt.includes('Будущая')&&!txt.includes('Старая'));
  await p.locator('.nf-dseg button').filter({hasText:'Сутки'}).click();await p.waitForFunction(()=>document.querySelector('.nf-chart-events .nf-chart-analysis-note')?.textContent.includes(': 3.'));
  await p.locator('.nf-dseg button').filter({hasText:'Час'}).click();await p.waitForFunction(()=>document.querySelector('.nf-chart-events .nf-chart-analysis-note')?.textContent.includes(': 2.'));
  const d=p.locator('.nf-chart-dialog'),measured=await d.evaluate(e=>{const h=e.querySelector('.nf-dlg-h'),body=e.querySelector('.nf-chart-dialog-scroll');return {overflow:e.scrollWidth-e.clientWidth,bg:getComputedStyle(h).backgroundColor,bodyOver:body.scrollWidth-body.clientWidth,header:getComputedStyle(h).position}});
  assert(measured.overflow<=1);if(width<=640){assert(measured.bodyOver<=1);assert.equal(measured.bg,'rgba(0, 0, 0, 0)');assert.equal(measured.header,'relative')}
  // Actual sig.load aggregation uses one-minute or one-hour buckets, not collector step.
  await close(p,'net');await set(p,{chart:'line-points',hide:' ct up cli loss day stor '});
  await open('sig');
  const signalPath=()=>p.locator('.nf-chart-dialog .nf-dchart path.l.nf-c-down:not(.nf-chart-dots)').getAttribute('d');
  assert.equal((await signalPath()).match(/L/g)?.length,2,'hour signal joins only neighboring minute records');
  assert.equal(await p.locator('.nf-chart-dialog .nf-chart-events .nf-chart-analysis-note').innerText(),'История недоступна.','signal chart without journal does not claim zero events');
  await p.locator('.nf-dseg button').filter({hasText:'Месяц'}).click();await p.locator('.nf-chart-dialog .nf-dstats .nf-ds').first().waitFor();
  assert.equal((await signalPath()).match(/L/g)?.length,2,'month signal joins only neighboring hour records');
  const ranges=p.locator('.nf-chart-dialog .nf-chart-range-control input');
  const aligned=await ranges.evaluateAll(es=>es.map(e=>({value:+e.value,step:+e.step,max:+e.max})));
  assert.equal(aligned[0].step,3600);assert.equal(aligned[1].value-aligned[0].value,3600);
  assert((await p.locator('.nf-chart-dialog .nf-chart-selection .nf-chart-analysis-note').first().innerText()).includes('3600'));
  await close(p,'sig');await set(p,{hide:' ct up cli loss sig day stor ',chart:'area'});
  await open('cpu');await p.locator('.nf-dseg button').filter({hasText:'Месяц'}).click();await p.locator('.nf-chart-dialog .nf-dstats .nf-ds').first().waitFor();
  const monthly=await ranges.evaluateAll(es=>es.map(e=>({value:+e.value,step:+e.step,max:+e.max})));
  assert.equal(monthly[0].step,1800);assert.equal(monthly[1].value-monthly[0].value,1800);
  await close(p,'cpu');
  await p.locator('.nf-chart-compare-toggle').click();await p.locator('.nf-chart-net-svg').waitFor();
  assert.equal(await p.locator('.nf-chart-net-svg path').count(),3);await p.locator('.nf-chart-net-compare input').focus();await p.keyboard.press('ArrowLeft');assert(await p.locator('.nf-chart-compare-values').isVisible());
  await p.locator('.nf-chart-net-compare .nf-chart-analysis-head button').click();
  assert.equal(await p.locator('.nf-chart-net-compare').isVisible(),false);
  const inks=new Set();
  for(const pal of newPal){
   await set(p,{gpal:pal});
   const sample=await readPaletteFrame(p);assertPaletteFrame(sample,pal,oldStatus);
   inks.add(sample.stroke);
  }
  assert.equal(inks.size,newPal.length,'each selected palette must render a distinct chart ink');
  if(width===320&&mode==='dark'){
   // A real stats RPC replaces the badge with an identical semantic status.
   // Hold the old element handle across that repaint: the old assertion
   // would read an empty computed color, although the current badge is valid.
   const tick=()=>p.evaluate(()=>window.__liveTestTick());
   // Gate the next fixture RPC before resolving the stale handle, so even
   // the normal scheduled poll cannot race this deterministic reproduction.
   let reached,release,timer,stale;
   const entered=new Promise(r=>{reached=r}),gate=new Promise(r=>{release=r}),before=statsReads;
   holdNextStats={reached,release:gate};
   try{
    await p.evaluate(()=>{window.__liveTestTick()});
    const heldRead=await Promise.race([entered,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('live stats RPC did not reach test gate')),10000)})]);
    assert(heldRead>before,'real live stats RPC must reach the gate');
    stale=await tile('net').locator('.nf-badge').elementHandle();
    assert(stale&&await stale.evaluate(e=>e.isConnected),'capture the attached badge before the real RPC completes');
   }finally{clearTimeout(timer);holdNextStats=null;release();}
   await p.waitForFunction(e=>!e.isConnected,stale,{timeout:10000});
   assert.equal(await stale.evaluate(e=>getComputedStyle(e).color),'','detached old status reproduces the former empty-color result');
   await stale.dispose();
   const pal=newPal.at(-1),current=await readPaletteFrame(p);
   assertPaletteFrame(current,pal,oldStatus);
   console.log('PASS real RPC replaced badge, stale handle empty, rendered status unchanged',mode);
   // Deliberate negative controls use exactly the same atomic checker.
   const badStyle=await p.addStyleTag({content:'[data-tile="net"] .nf-badge {color: rgb(1, 2, 3) !important}'});
   const recolored=await readPaletteFrame(p);
   assert.equal(recolored.status?.color,'rgb(1, 2, 3)');
   assert.throws(()=>assertPaletteFrame(recolored,pal,oldStatus),/palette must not recolor status/);
   await badStyle.evaluate(e=>e.remove());
   assertPaletteFrame(await readPaletteFrame(p),pal,oldStatus);
   await p.evaluate(()=>{
    const holder=document.querySelector('[data-tile="net"] .nf-badge').parentElement;
    const remove=()=>holder.querySelectorAll('.nf-badge').forEach(e=>e.remove());
    window.__missingBadgeTest=new MutationObserver(remove);
    window.__missingBadgeTest.observe(holder,{childList:true});remove();
   });
   const missing=await readPaletteFrame(p);
   assert.throws(()=>assertPaletteFrame(missing,pal,oldStatus),/status badge missing\/disconnected/);
   await p.evaluate(()=>{window.__missingBadgeTest.disconnect();delete window.__missingBadgeTest});
   await tick();
   await p.waitForFunction(()=>document.querySelector('[data-tile="net"] .nf-badge')?.textContent==='Нет данных');
   assertPaletteFrame(await readPaletteFrame(p),pal,oldStatus);
   // A genuine changed alert from the collector is a semantic state change,
   // not palette recoloring. Drive the existing polling entry, not fake DOM.
   online=true;
   for(let i=0;i<6;i++)await tick();
   await p.waitForFunction(()=>document.querySelector('[data-tile="net"] .nf-badge')?.textContent==='Онлайн');
   const connected=await readPaletteFrame(p);
   assert(connected.status?.color&&connected.status.color!==oldStatus.color);
   assert.throws(()=>assertPaletteFrame(connected,pal,oldStatus),/fixture status changed/);
   online=false;
   for(let i=0;i<6;i++)await tick();
   await p.waitForFunction(()=>document.querySelector('[data-tile="net"] .nf-badge')?.textContent==='Нет данных');
   assertPaletteFrame(await readPaletteFrame(p),pal,oldStatus);
   console.log('PASS negative attached recolor and missing badge; actual online transition distinguished from recolor',mode);
  }
  await set(p,{chart:'area','chart-select':'off','chart-compare':'on','chart-events':'off','details-place':'right'});
  await open('cpu');
  assert.equal(await p.locator('.nf-chart-analysis').count(),0,'compare cannot bypass disabled selection');
  if(width>=1250){
   assert(await p.locator('.nf-chart-side').isVisible());
   await p.locator('.nf-dseg button').filter({hasText:'Месяц'}).click();await p.locator('.nf-chart-dialog .nf-dstats .nf-ds').first().waitFor();
   const prefChange=async attrs=>{await set(p,attrs);await p.evaluate(()=>document.dispatchEvent(new Event('nf-prefs')))};
   const readCount=longReads, sentinel=await p.evaluate(()=>{const e=document.createElement('button');e.id='test-settings-focus';document.body.append(e);e.focus();return document.activeElement.id});
   await prefChange({'chart-select':'on','chart-compare':'on','chart-events':'on',chart:'line-points'});
   assert.equal(await p.locator('.nf-chart-dialog .nf-chart-analysis').count(),1);
   assert((await p.locator('.nf-chart-dialog .nf-chart-event-button').count())>0);
   assert(await p.locator('.nf-chart-dialog .nf-dchart .nf-chart-dots').count()>0);
   await prefChange({density:'compact'});
   assert.equal(await p.locator('.nf-chart-dialog .nf-chart-analysis').count(),1);
   await prefChange({'chart-select':'off','chart-compare':'off','chart-events':'off',chart:'area'});
   assert.equal(await p.locator('.nf-chart-dialog .nf-chart-analysis,.nf-chart-dialog .nf-chart-event-track,.nf-chart-dialog .nf-chart-selected,.nf-chart-dialog .nf-chart-dots').count(),0);
   assert.equal(await p.locator('.nf-dseg button[aria-pressed=true]').innerText(),'Месяц');
   assert.equal(await p.evaluate(()=>document.activeElement.id),sentinel,'settings focus retained on redraw');
   assert.equal(longReads,readCount,'cached current range redraw does not fetch again');
   await p.locator('#test-settings-focus').evaluate(e=>e.remove());
   await tile('mem').click();await p.locator('.nf-chart-dialog[aria-label="Память"] .nf-dstats .nf-ds').first().waitFor();
   assert.equal(await p.locator('.nf-chart-dialog').count(),1);
   await p.setViewportSize({width:390,height:900});await p.locator('.nf-chart-dialog[role="dialog"]').waitFor();assert.equal(await p.locator('.nf-chart-side').count(),0);
   await p.setViewportSize({width,height:900});await p.locator('.nf-chart-side').waitFor();await close(p,'mem');
  }else{assert.equal(await p.locator('.nf-chart-side').count(),0);await close(p,'cpu')}
  // Native Monitor renderer is independent, its two general point modes work
  // with explicit gaps; contextual modes fall back to the old graph.
  const monitor=await p.evaluate(src=>{
   const mod=new Function('baseclass','E','_',src.replace(/^'require[^\n]*\n/gm,''))({extend:v=>v},window.E,x=>x);
   const chart=mod.chart({series:[{key:'cpu',cls:'c-cpu',gaps:true}],fmtLeft:String});
   document.body.append(chart.el);
   const times=[1,16,31,76],data={cpu:[10,20,null,50]};const root=document.documentElement;
   let out={};for(const k of ['area','line','bars','step','points','line-points','range']){
    root.setAttribute('data-nf-chart',k);chart.update(times,data,{left:100},{win:90,end:90});
    const marks=chart.el.querySelector('.nf-chart-dots'),line=chart.el.querySelector('.nfm-line:not(.nf-chart-dots)');
    out[k]={marks:marks.getAttribute('d'),line:line.getAttribute('d')};
   }chart.el.remove();return out;
  },MON);
  assert(monitor.points.marks&&monitor['line-points'].marks);assert.equal(monitor.points.line,'');assert(monitor['line-points'].line.includes('M'));assert(!monitor.range.marks);assert.equal(monitor.area.line,monitor.range.line);
  assert.equal(await p.evaluate(()=>window.__intervals),baseCount,'new tools must not add polling');
  assert.deepEqual(errors,[]);
  console.log('PASS',width,mode,'6 normal + 6 optional graphs; independent switches, events, compare, palette scope and detail focus');
 }finally{await p.close()}
}
(async()=>{
 const engines=process.env.NF_CHART_BROWSER?[process.env.NF_CHART_BROWSER]:['chromium','webkit'];
 for(const engine of engines){
  const launch=engine==='webkit'?{headless:true}:{headless:true,args:['--disable-gpu','--renderer-process-limit=1','--no-zygote']};
  if(engine==='chromium'&&process.env.NF_TEST_BROWSER_EXEC)launch.executablePath=process.env.NF_TEST_BROWSER_EXEC;
  const b=await (engine==='webkit'?webkit:chromium).launch(launch);
  try{
   for(const width of (process.env.NF_CHART_WIDTH?[+process.env.NF_CHART_WIDTH]:[320,390,1450]))for(const mode of ['light','dark'])await testContext(b,width,mode);
  }finally{await b.close()}
 }
})().catch(err=>{console.error(err);process.exit(1)});
