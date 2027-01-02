'use strict';
// Exercise the installed netbar module's first open, tooltip and live refresh.
// Only its poll scheduler and input are controlled; no router requests.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright'),{lab,errors}=require('./test-overview-studio.cjs');
const root=process.env.NF_TEST_REPO||path.join(__dirname,'..'),dir=path.join(root,'luci-theme-nightfall');
const source=fs.readFileSync(path.join(dir,'htdocs/luci-static/resources/nightfall-netbar.js'),'utf8');
const age='Последний замер: %s с назад',empty='Нет свежих данных';
function words(lang){
 if(lang==='ru')return {};
 const m={},po=fs.readFileSync(path.join(dir,'po',lang,'nightfall.po'),'utf8');
 for(const pair of po.matchAll(/^msgid ("[^\n]*")\nmsgstr ("[^\n]*")$/gm)){
  const [k,v]=pair.slice(1).map(s=>{try{return JSON.parse(s)}catch{return ''}});if(k&&v)m[k]=v;
 }
 assert.equal(m[age],lang==='en'?'Last reading: %s s ago':'上次测量：%s 秒前');assert(m[empty]);return m;
}
(async()=>{
 const engine=process.env.NF_TEST_ENGINE||'chromium',launch=engine==='chromium'?{args:['--disable-gpu']}:{};if(engine==='chromium'&&process.env.NF_TEST_BROWSER_EXEC)launch.executablePath=process.env.NF_TEST_BROWSER_EXEC;
 const b=await ({chromium,webkit})[engine].launch(launch);
 try{for(const lang of ['ru','en','zh_Hans']){
  const dict=words(lang),text=(s,age)=>s.replace('%s',String(age));
  const p=await lab(b,'overview',{width:1200,height:840});
  await p.evaluate(({source,dict})=>{
   window._=k=>dict[k]||k;
   Nightfall.set('ovWatchKeys','cpu');Nightfall.set('ovWatch',true);Nightfall.set('ovAge',true);
   // Fix the local wall clock so a busy CI runner cannot turn a 24 s reading into 25 s while focusing.
   const wall=Date.now();Date.now=()=>wall;const now=Math.floor(wall/1000);
   window.__age=24;
   const f={exec:()=>Promise.resolve({stdout:JSON.stringify({now,active:[],info:{started:now-120},last:window.__age===null?[]:[[now-window.__age,27,42,45,300,120,0,9]]})})};
   const mod=new Function('baseclass','fs','E','_',source.replace(/^'require[^\n]*\n/gm,''))({extend:o=>o},f,window.E,window._);
   const orig=window.setInterval;window.setInterval=(cb,ms,...a)=>{if(ms===10000)window.__sampleTick=cb;return 0};
   try{mod.__init__()}finally{window.setInterval=orig}
  },{source,dict});
  const chip=p.locator('.nf-watch-chip[data-key=cpu]'),fly=p.locator('.nf-watch-fly'),note=fly.locator('small');
  const expected=n=>text(dict[age]||age,n),stale=dict[empty]||empty;
  await chip.focus();await p.keyboard.press('Enter');await fly.waitFor({state:'visible'});
  assert.equal(await note.textContent(),expected(24),lang+' first open');
  assert((await chip.getAttribute('title')).includes(expected(24)),lang+' title');
  for(const [a,s] of [[36,expected(36)],[90,expected(90)],[91,stale],[null,stale],[7,expected(7)]]){
   await p.evaluate(a=>{window.__age=a;window.__sampleTick()},a);
   await p.waitForFunction(t=>document.querySelector('.nf-watch-fly small')?.textContent===t,s);
   assert((await chip.getAttribute('title')).includes(s));assert.equal(await chip.getAttribute('aria-expanded'),'true');
  }
  await p.keyboard.press('Escape');
  await p.waitForFunction(t=>[...document.querySelectorAll('.nf-ov-age')].some(x=>x.textContent.startsWith(t)),(dict[age]||age).split('%s')[0]);
  const overviewStates=await p.evaluate(()=>{
   const clock=Date.now;const row=document.querySelector('[data-tile=mem]');
   const note=()=>row.querySelector('.nf-ov-age')?.textContent;
   // Repaint the same genuine reading, without starting another poll. Move its
   // age past the expiry limit, then before the sample (an invalid timestamp).
   try{Date.now=()=>clock()+600000;document.dispatchEvent(new Event('nf-prefs'));const overdue=note(),marked=row.hasAttribute('data-nf-stale');
    Date.now=()=>clock()-600000;document.dispatchEvent(new Event('nf-prefs'));const invalid=note();return {overdue,marked,invalid};}
   finally{Date.now=clock;document.dispatchEvent(new Event('nf-prefs'));}
  });
  const old='Последний замер: %s с назад · данные устарели',absent='Нет достоверных данных';
  assert.equal(overviewStates.overdue.replace(/\d+/,'%s'),dict[old]||old,lang+' expired Overview reading');
  assert.equal(overviewStates.marked,true);assert.equal(overviewStates.invalid,dict[absent]||absent,lang+' unverified Overview reading');
  await p.close();console.log(engine,lang,'tooltip, open, live refresh, expired and invalid Overview labels OK');
 }assert.deepEqual(errors,[])}finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
