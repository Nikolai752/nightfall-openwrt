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
const now=1798473600;
const rows=Array.from({length:240},(_,i)=>[now-(239-i)*15,15+(i*7)%73,32+(i%11),54+(i%5),Math.round(6e6+4e6*Math.sin(i*.5)*Math.cos(i*.23)),800000+(i%5)*40000,4,12+(i%7),0,96]);
for(const r of rows) if(r[0]>=now-1485&&r[0]<now-1395){r[7]=-1;r[8]=100}
const events=[[now-3700,'crit','Старая тестовая запись'],[now-1485,'crit','Нет доступа в интернет'],[now-1395,'ok','Снова в норме: Нет доступа в интернет'],[now+60,'crit','Будущая тестовая запись']];
function exec(cmd,args=[]){
 const name=path.basename(cmd);
 if(name==='nightfall-history'){
  if(args[0]==='series')return JSON.stringify({now,range:args[1],rows,events,info:{started:now-3600,step:15,mode:'full'}});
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

(async()=>{
 const engine=process.env.NF_TEST_ENGINE||'chromium',opts={headless:true};if(engine==='chromium'&&process.env.NF_TEST_BROWSER_EXEC)opts.executablePath=process.env.NF_TEST_BROWSER_EXEC;const b=await (engine==='webkit'?webkit:chromium).launch(opts);
 async function page(width,mode){
  const p=await b.newPage({viewport:{width,height:width<750?844:1050},isMobile:width<750,hasTouch:width<750});
  await p.exposeFunction('__exec',exec);
  await p.route('**/*',r=>new URL(r.request().url()).pathname==='/page'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.abort());
  await p.goto('http://nf-chart.test/page');
  await set(p,{theme:mode});await p.evaluate(m=>document.documentElement.setAttribute('data-darkmode',String(m==='dark')),mode);
  await p.addScriptTag({content:'const SRC='+JSON.stringify(SOURCE)+';\n'+BOOT});
  await p.locator('.nf-live').waitFor();
  return p;
 }

 const open=async(p,k)=>{await p.locator('.nf-tile[data-tile="'+k+'"]').click();await p.locator('.nf-dlg .nf-dstats .nf-ds').first().waitFor()};
 const measure=async(p)=>p.locator('.nf-tile[data-tile="wan"] .nf-tile-v').evaluate(e=>{
  const r=e.getBoundingClientRect(),rs=[...(()=>{let x=document.createRange();x.selectNodeContents(e);return x.getClientRects()})()];
  return {text:e.textContent,whiteSpace:getComputedStyle(e).whiteSpace,overflow:getComputedStyle(e).overflow,textOverflow:getComputedStyle(e).textOverflow,width:r.width,contentRight:Math.max(...rs.map(t=>t.right))-r.right,contentBottom:Math.max(...rs.map(t=>t.bottom))-r.bottom,margin:document.documentElement.hasAttribute('data-nf-detail-open-right')}
 });
 try{
 for(const width of [1249,1250,1280,1450,1920])for(const mode of ['light','dark']){
  const p=await page(width,mode); await set(p,{chart:'area','chart-heat':'on',gpal:'solar','details-place':'center'});
  await open(p,'cpu');await p.locator('.nf-chart-mode-switch [data-mode=heat]').click(); const center=await measure(p);assert.equal(center.margin,false);await close(p,'cpu');
  await set(p,{'details-place':'right'});await open(p,'cpu');await p.locator('.nf-chart-mode-switch [data-mode=heat]').click();const side=await measure(p);
  console.log('Viewport',width,await p.evaluate(()=>({inner:innerWidth,client:document.documentElement.clientWidth,mq:matchMedia('(min-width: 1250px)').matches,attr:document.documentElement.getAttribute('data-nf-details-place')})));const eligible=await p.evaluate(()=>matchMedia('(min-width: 1250px)').matches);assert.equal(await p.locator('.nf-chart-side').count(),eligible?1:0);
  assert.equal(side.text,center.text);
  if(eligible){assert.equal(side.margin,true);assert.equal(side.whiteSpace,'normal');assert.equal(side.textOverflow,'clip');assert(side.contentRight<=1,JSON.stringify(side));assert(side.contentBottom<=1,JSON.stringify(side));}
  else {assert.equal(side.whiteSpace,center.whiteSpace);assert.equal(side.margin,false);}
  await close(p,'cpu');assert.equal((await measure(p)).whiteSpace,center.whiteSpace);
  console.log('PASS',width,mode,JSON.stringify(side));await p.close();
 }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exit(1)});
