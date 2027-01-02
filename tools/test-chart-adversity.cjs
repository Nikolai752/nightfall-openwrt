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
const BOOT=eval(rawBoot).replace("s => ({ code: 0, stdout: s, stderr: '' })", 's => typeof s === "string" ? { code: 0, stdout: s, stderr: "" } : s');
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
let sampleNo=0;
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
 if(name==='nightfall-stats'){const i=++sampleNo;return JSON.stringify({up:521000+5*i,load:[.32,.42,.29],cpu:[[2000+100*i,0,500+40*i,9000+360*i,0,0,0,0]],mem:{total:524288,free:172000,avail:351000,buffers:15000,cached:140000,shmem:2000,sreclaim:6000,swap:0,swapfree:0},flash:[190000,35200],tmp:[250000,6500],temps:[['cpu-thermal',57000]],fans:[],net:[['wan',900e6+25e6*i,900000,0,0,120e6+2e6*i,300000,0,0],['br-lan',.5e9,800000,0,0,430e6,700000,0,0]],ct:[324,32768],procs:[],self:[],selfMeta:{lite:0,observer:1,bot:0,step:15}});}
 if(name==='nightfall-apps')return '{"ok":true,"revision":"sample","rules":[],"catalog":[]}';
 if(name==='nightfall-block')return '{"ok":true,"devices":[],"log":[]}';
 return '{}';
}
const html='<!doctype html><html lang="ru" data-nf-style="glass" data-nf-glass="on" data-nf-bg="mica" data-nf-hide=" ct up cli loss sig day stor " data-nf-ring="on" data-nf-thr-cpu="60,85" data-nf-thr-mem="70,88" data-nf-thr-temp="70,85"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>'+CSS+'</style></head><body class="nf-app" data-page="admin-status-overview"><header><a class="brand">Nightfall · Demo</a><ul id="topmenu" class="nav"></ul></header><main id="maincontent" class="container"><div id="view"><h2>Обзор</h2><div class="cbi-section"><div class="cbi-title"><h3>Система</h3></div><div class="table"><div class="tr"><div class="td">Router</div><div class="td">Test</div></div></div></div></div></main></body></html>';
const close=async(p,key)=>{await p.keyboard.press('Escape');await p.locator('.nf-dlg').waitFor({state:'detached'});assert.equal(await p.evaluate(()=>document.activeElement?.dataset.tile),key)};
const set=async(p,obj)=>p.evaluate(o=>Object.entries(o).forEach(([k,v])=>document.documentElement.setAttribute('data-nf-'+k,v)),obj);

const mk=(t,rx=6000000,tx=800000)=>[t,30,40,57,rx,tx,4,15,0,96];
let scenario='normal';
const scenarioData=()=>{const info={started:now-8640000,step:15,mode:'full'};const data=r=>JSON.stringify({now,rows:r,events:[],info});
 switch(scenario){
 case 'rpc-missing':throw Error('synthetic unavailable RPC');
 case 'corrupt-json':return '{not complete';
 case 'null-json':return 'null';
 case 'pending':return new Promise(resolve=>setTimeout(()=>resolve(data([])),1000));
 case 'no-collector':return JSON.stringify({now,rows:[],info:{started:0}});
 case 'missing-rows':return JSON.stringify({now,info});
 case 'wrong-rows':return JSON.stringify({now,rows:{bad:1},info});
 case 'invalid-only-values':return data([mk(now-300,null,'bad'),mk(now-600,-1,null)]);
 case 'empty':return data([]);
 case 'nonzero-code':return {code:1,stdout:data(rows),stderr:'synthetic timeout'};
 case 'duplicate-partial':return data([mk(now-300,125000,0),mk(now-600,0,125000),mk(now-300,null,250000),mk(now-900,250000,375000)]);
 case 'unphysical':return data([mk(now-600,1e308,0),mk(now-300,1e308,0)]);
 case 'overlimit':return data(Array.from({length:4321},(_,i)=>mk(now-i*15)));
 case 'coarse-full':return data(Array.from({length:2016},(_,i)=>mk(now-i*300,125000*(i%3),0)));
 case 'slow-old':return new Promise(resolve=>setTimeout(()=>resolve(data([mk(now-600,1e6),mk(now-300,1e6)])),1200));
 case 'timeout':return new Promise((_,reject)=>setTimeout(()=>reject(Error('synthetic timeout')),500));
 case 'zero':return data([mk(now-300,0,0),mk(now-600,0,0)]);
 case 'outside-window':return data([mk(now-172800),mk(now+60)]);
 case 'invalid-now':return JSON.stringify({now:'bad',rows:rows,info});
 case 'mixed':return data([mk(now-600,2e6),null,['invalid',30],mk(now-300,3e6),mk(now-600,4e6),mk(now+60,1e12),mk(now-900,'not a number',-1)]);
 case 'stale':return data([mk(now-7200),mk(now-6900)]);
 case 'large':return data([mk(now-600,2**64-4096,2**53),mk(now-300,2**63,2**53-1)]);
 case 'long':return JSON.stringify({now,info,rows:Array.from({length:4320},(_,i)=>mk(now-(4319-i)*1800,6e6+i*1e4)),events:[...Array.from({length:78},(_,i)=>[now-i*120-1,i%3===0?'crit':'ok','Демо '+i]).reverse(),[now+10,'crit','future'],[now-86400*91,'crit','old']]});
 }
 return data(rows);
};
(async()=>{
 const engines=process.env.NF_TEST_ENGINE?[process.env.NF_TEST_ENGINE]:['chromium','webkit'];
 for(const engine of engines){
  sampleNo=0;
  const opts=engine==='chromium'?{args:['--disable-dev-shm-usage','--renderer-process-limit=2']}:{};
  if(engine==='chromium'&&process.env.NF_TEST_BROWSER_EXEC)opts.executablePath=process.env.NF_TEST_BROWSER_EXEC;
  const b=await (engine==='chromium'?chromium:webkit).launch(opts);
  try{
   // Enter the real Overview with the backend maximum and corrupted oversized
   // RAM replies; valid live samples continue independently after seed rejection.
   const seedFailures=[];
   for(const count of [240,241,20000]){
    const q=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errs=[];
    q.on('pageerror',e=>errs.push(String(e)));sampleNo=0;
    let startup=true;
    const hrows=Array.from({length:count},(_,i)=>[now-(i%241),99,42,57,125000,0,4,15,0,96]).reverse();
    const raw=JSON.stringify({now,rows:hrows,events:[],info:{started:now-600,step:15,mode:'full'}});
    await q.exposeFunction('__exec',(cmd,args)=>path.basename(cmd)==='nightfall-history'&&args?.[0]==='series'&&args[1]==='fine'&&startup?raw:exec(cmd,args));
    await q.route('**/*',r=>new URL(r.request().url()).pathname==='/page'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.abort());
    await q.goto('http://nf-chart.test/page');await set(q,{chart:'line-points'});
    const t=Date.now();await q.addScriptTag({content:'const SRC='+JSON.stringify(SOURCE)+';\n'+BOOT});
    const cpu=q.locator('.nf-tile[data-tile="cpu"]'),mem=q.locator('.nf-tile[data-tile="mem"] .nf-tile-v');
    await q.waitForFunction(()=>document.querySelector('.nf-tile[data-tile="mem"] .nf-tile-v')?.textContent.includes('%'));
    startup=false;
    const d=await cpu.locator('.nf-spark path.nf-chart-dots.nf-c-cpu').getAttribute('d');
    const before=await cpu.locator('.nf-tile-v').innerText();
    console.log(engine,'initial seed',count,'bytes',raw.length,'wall-ms',Date.now()-t,'cpu',before,'path bytes',d.length);
    if(before!==(count===240?'99%':'–')||(d.length>0)!==(count===240))seedFailures.push({count,before,pathBytes:d.length});
    await q.waitForFunction(()=>document.querySelector('.nf-tile[data-tile="cpu"] .nf-tile-v')?.textContent.includes('28%'),null,{timeout:10000});
    await cpu.click();await q.locator('.nf-chart-dialog .nf-dstats > .nf-ds').first().waitFor();
    assert.equal((await q.locator('.nf-chart-dialog .nf-dchart .nf-chart-dots.nf-c-cpu').getAttribute('d')).match(/M/g).length,240);
    assert.deepEqual(errs,[]);await q.close();
    console.log(engine,'PASS initial seed cap and live/next valid detail recovery',count);
   }
   assert.deepEqual(seedFailures,[],'oversized startup reply must not publish bogus CPU values');
   if(process.env.NF_TEST_SEED_ONLY)continue;
   sampleNo=0;
   const p=await b.newPage({viewport:{width:320,height:844},isMobile:true,hasTouch:true}),errors=[];p.on('pageerror',e=>errors.push(String(e)));
   await p.exposeFunction('__exec',(cmd,args)=>path.basename(cmd)==='nightfall-history'&&args?.[0]==='series'&&args[1]!=='fine'?scenarioData():exec(cmd,args));
   await p.route('**/*',r=>new URL(r.request().url()).pathname==='/page'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.abort());
   await p.goto('http://nf-chart.test/page');
   await p.evaluate(()=>{window.__intervals=0;const old=window.setInterval.bind(window);window.setInterval=(...a)=>{window.__intervals++;return old(...a)};});
   await set(p,{chart:'line-points','chart-select':'on','chart-compare':'on','chart-events':'on',gpal:'cmyk'});
   await p.addScriptTag({content:'const SRC='+JSON.stringify(SOURCE)+';\n'+BOOT});await p.locator('.nf-live').waitFor();
   const dlg=p.locator('.nf-chart-dialog'),note=dlg.locator('.nf-dnote'),stats=dlg.locator('.nf-chart-dialog-scroll > .nf-dstats > .nf-ds');
   await p.locator('.nf-tile[data-tile="wan"]').click();await stats.first().waitFor();
   const base=await p.evaluate(()=>window.__intervals);
   assert.equal((await dlg.locator('.nf-dchart .nf-chart-dots.nf-c-down').getAttribute('d')).match(/M/g).length,240);
   console.log(engine,'PASS exact fine maximum 240');
   // Extras are exclusively a local selection in the same detail, never a
   // change to the graph preference or the state of another tile.
   await set(p,{'chart-duplex':'on','chart-correlation':'on'});
   await p.evaluate(()=>document.dispatchEvent(new Event('nf-prefs')));
   await dlg.locator('.nf-chart-mode-switch [data-mode=duplex]').click();
   assert(await dlg.locator('.nf-chart-zero').count());
   scenario='pending';
   await dlg.locator('.nf-dseg button').filter({hasText:'Сутки'}).click();
   await dlg.locator('.nf-chart-mode-switch [data-mode=correlation]').click();
   assert.match(await note.innerText(),/Загружаю/);
   await p.waitForFunction(()=>document.querySelector('.nf-chart-dialog .nf-dnote')?.textContent.includes('Пока мало данных'));
   assert.equal(await stats.count(),0);assert.equal(await dlg.locator('.nf-dchart').count(),1);
   scenario='mixed';await dlg.locator('.nf-dseg button').filter({hasText:'Сутки'}).click();
   await p.waitForFunction(()=>document.querySelector('.nf-chart-dialog .nf-dnote')?.textContent.includes('Пар измерений'));
   assert((await dlg.locator('.nf-dchart .nf-chart-dots').getAttribute('d')).includes('M'));
   assert.equal(await p.locator('html').getAttribute('data-nf-chart'),'line-points');
   await dlg.locator('.nf-chart-mode-switch [data-mode=base]').click();
   await set(p,{'chart-duplex':'off','chart-correlation':'off'});await p.evaluate(()=>document.dispatchEvent(new Event('nf-prefs')));
   await dlg.locator('.nf-dseg button').filter({hasText:'Час'}).click();await stats.first().waitFor();
   assert.equal(await dlg.locator('.nf-chart-mode-switch').isVisible(),false);
   console.log(engine,'PASS optional graph pending/empty/recovery without global style change');

   const cdp=engine==='chromium'?await p.context().newCDPSession(p):null;
   const heap=async()=>{if(!cdp)return null;await cdp.send('HeapProfiler.collectGarbage');return (await cdp.send('Runtime.getHeapUsage')).usedSize};
   const heapBefore=await heap();

   assert((await stats.allTextContents()).some(t=>t.includes('сейчас')),'fresh hourly label preserved');
   async function coarse(s,tab='Сутки'){scenario=s;await dlg.locator('.nf-dseg button').filter({hasText:tab}).click();await p.waitForFunction(()=>!document.querySelector('.nf-chart-dialog .nf-dnote')?.textContent.includes('Загружаю'),null,{timeout:5000});};
   scenario='pending';await dlg.locator('.nf-dseg button').filter({hasText:'Сутки'}).click();assert.match(await note.innerText(),/Загружаю/,'pending still displays loader');await p.waitForFunction(()=>document.querySelector('.nf-chart-dialog .nf-dnote')?.textContent.includes('Пока мало данных'));console.log(engine,'PASS pending resolves to empty');
   for(const name of ['rpc-missing','corrupt-json','null-json','no-collector','missing-rows','wrong-rows','empty','outside-window','invalid-now','invalid-only-values']){
    await coarse(name);assert.match(await note.innerText(),/Сборщик истории не запущен|Пока мало данных|История недоступна/);
    assert.equal(await stats.count(),0);assert.equal(await dlg.locator('.nf-chart-selected,.nf-chart-event-marker').count(),0);
    console.log(engine,'PASS',name);
   }
   await coarse('mixed');
   const mark=await dlg.locator('.nf-dchart .nf-chart-dots.nf-c-down').getAttribute('d');
   assert.equal(mark.match(/M/g).length,2,'valid unique two rates (future/corrupt excluded)');
   assert(!/NaN|Infinity/.test(mark));assert(!(await stats.allTextContents()).some(t=>t.includes('1000000')));console.log(engine,'PASS mixed timestamps/duplicate/future/invalid values');
   await coarse('stale');const staleStats=await stats.allTextContents();assert(staleStats.some(x=>x.includes('Последний замер'))&&!staleStats.some(x=>x.includes('сейчас')),'old data is not labeled now');console.log(engine,'PASS stale date labeling',JSON.stringify(staleStats));
   // Actual tab click + native-RPC status, non-finite math and field-level duplicates.
   const failures=[];
   async function trial(name,fn){try{await fn();console.log(engine,'PASS additional',name)}catch(e){failures.push(name+': '+e.message);console.log(engine,'FAIL additional',name,e.message)}}
   const values=()=>stats.locator('b').allTextContents();
   await trial('nonzero-status',async()=>{await coarse('nonzero-code');assert.equal(await stats.count(),0);assert.match(await note.innerText(),/История недоступна/);});
   await trial('preserve valid duplicate fields',async()=>{await coarse('duplicate-partial');const v=await values();assert.deepEqual(v.slice(0,4),['1,0 Мбит/с','0 бит/с','1,0 Мбит/с','2,0 Мбит/с']);});
   await trial('unphysical finite and zero',async()=>{await coarse('unphysical');const v=await values();assert.deepEqual(v.slice(0,4),['0 бит/с','0 бит/с','0 бит/с','0 бит/с']);assert(!/NaN|Infinity|∞/.test(await dlg.innerText()));assert(await dlg.locator('svg [d]').evaluateAll(es=>es.every(e=>!/(NaN|Infinity)/.test(e.getAttribute('d')))));});
   await trial('overlimit',async()=>{await coarse('overlimit','3 мес.');assert.equal(await stats.count(),0);assert.match(await note.innerText(),/История недоступна/);});
   await trial('coarse exact maximum',async()=>{const t=Date.now();await coarse('coarse-full','Неделя');assert.equal((await dlg.locator('.nf-dchart .nf-chart-dots.nf-c-down').getAttribute('d')).match(/M/g).length,2016); console.log(engine,'max 2016 wall-ms',Date.now()-t,'heap',await p.evaluate(()=>performance.memory?.usedJSHeapSize??null));});
   await trial('out of order range + timeout recovery',async()=>{
      scenario='slow-old';await dlg.locator('.nf-dseg button').filter({hasText:'Сутки'}).click();
      await coarse('zero','Неделя');await p.waitForTimeout(1400);assert.deepEqual(await values(),Array(8).fill('0 бит/с'));assert.equal(await dlg.locator('[aria-pressed=true]').innerText(),'Неделя');
      await coarse('timeout','Сутки');assert.match(await note.innerText(),/История недоступна/);await coarse('zero','Неделя');assert.deepEqual(await values(),Array(8).fill('0 бит/с'));
   });
   assert.deepEqual(failures,[]);
   await coarse('large');const paths=await dlg.locator('.nf-dchart path').evaluateAll(es=>es.map(e=>e.getAttribute('d')||''));
   assert(paths.every(d=>!/(NaN|Infinity)/.test(d)));assert((await stats.allTextContents()).some(t=>t.includes('Гбит/с')));
   assert(await dlg.evaluate(e=>e.scrollWidth-e.clientWidth<=1),'large counter dialog overflow');
   console.log(engine,'PASS 64bit-scale rates with finite SVG and no outer overflow');
   await coarse('long','3 мес.');assert.equal(await dlg.locator('.nf-dchart .nf-chart-dots.nf-c-down').count(),1);
   const longMark=await dlg.locator('.nf-dchart .nf-chart-dots.nf-c-down').getAttribute('d');assert.equal(longMark.match(/M/g).length,4320);
   const noteEvents=await dlg.locator('.nf-chart-events .nf-chart-analysis-note').innerText();assert(noteEvents.includes(': 78.'),noteEvents);
   const markers=dlg.locator('.nf-chart-event-button');assert(await markers.count()>0);assert(await markers.count()<=78);
   await markers.first().focus();await markers.first().press('Enter');const ev=await dlg.locator('.nf-chart-event-detail').innerText();assert(!/future|old/.test(ev));
   console.log(engine,'PASS 4320 long records + 80 event inputs, range-filtered and grouped');
   await set(p,{glass:'off',gtone:'dark','details-place':'right'});await p.setViewportSize({width:320,height:844});
   const g=await dlg.evaluate(e=>({blur:getComputedStyle(e).backdropFilter||getComputedStyle(e).webkitBackdropFilter||'none',over:e.scrollWidth-e.clientWidth,width:e.getBoundingClientRect().width,side:e.parentElement.classList.contains('nf-chart-side')}));
   assert(g.over<=1&&!g.side&&!/blur\([1-9]/.test(g.blur),JSON.stringify(g));
   console.log(engine,'PASS 320 opaque/no blur',g);
   // With a nonsemantic graph palette, the healthy temperature line
   // remains green when threshold coloring is explicitly enabled.
   await close(p,'wan');
   await set(p,{thr:'on',gpal:'cmyk'});
   const temp=p.locator('.nf-tile[data-tile="temp"]');assert.equal(await temp.getAttribute('data-lvl'),'ok');
   const stroke=await temp.locator('.nf-spark path.l.nf-c-temp').evaluateAll(es=>es.map(e=>getComputedStyle(e).stroke));
   assert(stroke.length&&stroke.every(c=>c==='rgb(19, 161, 14)'),'threshold green remains semantic for line and points '+stroke);console.log(engine,'PASS threshold semantic green');
   await p.locator('.nf-tile[data-tile="wan"]').click();await stats.first().waitFor();
   if(engine==='chromium'){
    await p.emulateMedia({forcedColors:'active'});assert(await p.evaluate(()=>matchMedia('(forced-colors:active)').matches));
    assert(await dlg.evaluate(e=>e.scrollWidth-e.clientWidth<=1));console.log(engine,'PASS forced-colors 320 bounds');
   }
   await close(p,'wan');
   const timings=[];
   for(let i=0;i<8;i++){
     await p.locator('.nf-tile[data-tile="wan"]').click();await stats.first().waitFor();
     const t=Date.now();await coarse('long','3 мес.');assert.equal((await dlg.locator('.nf-dchart .nf-chart-dots.nf-c-down').getAttribute('d')).match(/M/g).length,4320);
     timings.push(Date.now()-t);
     scenario='slow-old';await dlg.locator('.nf-dseg button').filter({hasText:'Сутки'}).click();await close(p,'wan');
     await p.locator('.nf-tile[data-tile="cpu"]').click();await stats.first().waitFor(); assert.equal(await dlg.getAttribute('aria-label'),'Процессор');await close(p,'cpu');
   }
   await p.waitForTimeout(1400);assert.equal(await dlg.count(),0);
   assert(sampleNo>=3,'regular live stats continued during dialog stress');assert.match(await temp.locator('.nf-tile-v').innerText(),/57/);
   console.log(engine,'8 full-history + delayed-close/reopen cycles wall-ms',JSON.stringify(timings),'live samples',sampleNo,'GC heap bytes before/after',heapBefore,await heap());
   assert.equal(await p.evaluate(()=>window.__intervals),base);assert.deepEqual(errors,[]);
   await p.close();console.log('PASS adversity',engine);
  }finally{await b.close()}
 }
})().catch(err=>{console.error(err);process.exit(1)});
