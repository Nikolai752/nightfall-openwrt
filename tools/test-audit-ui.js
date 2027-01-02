'use strict';
const fs = require('fs'), assert = require('assert');
const M = 'luci-app-nightfall-monitor/htdocs/luci-static/resources/', T = 'luci-theme-nightfall/modules/';
const src = p => fs.readFileSync(p, 'utf8');
function section(p, a, b) { const s = src(p), i=s.indexOf(a), j=s.indexOf(b,i+1); assert(i>=0 && j>i, a); return s.slice(i,j); }
function bind(body, fn, vars) { return Function(...Object.keys(vars), body + ';return ' + fn)(...Object.values(vars)); }
String.prototype.format = function(...v) { let i=0; return this.replace(/%s/g,()=>v[i++]); };
const marker='PRIVATE_TEST_MARKER', cfg={values:{TG_PROXY:marker,TG_TOKEN:marker,TG_USERS:marker,TG_CHAT:marker,PING_TARGET:marker,TEMP_WARN:'74',HIST_DAYS:marker}};
const hd={active:[[0,0,0,marker]],events:[[0,'info',marker]],info:{gateway:marker,targets:marker,wan_dev:marker}};
const report = bind(section(M+'nightfall-monitor-settings.js','function buildDiag(','function copyDiag('),'buildDiag',{
 S:{last:{net:[[marker]],temps:[[marker,42000]]},full:true},board:{model:marker,kernel:'6.12.2',release:{version:'25.12.1'}},NF_LOC:'en',_:s=>s
})(hd,cfg);
assert(!report.includes(marker)); assert(report.includes('TEMP_WARN=74')); assert(report.includes('6.12.2'));
const log=src(M+'nightfall-monitor-logs.js'), wifi=src(M+'nightfall-monitor-wifi.js');
// LuCI accepts arrays as literal text children; exercise the real expressions
// with an ordinary entity spelling (no HTML or executable fixture).
const text='Kitchen &amp; Hall';
const logCall=log.match(/E\('pre', \{ class: 'nfm-log-full' \}, [^\n]+?\)\s*$/m)[0].trim();
const E=(tag,attrs,children)=>children;
assert.deepStrictEqual(Function('E','x','return '+logCall)(E,[0,'info','demo',text]),[text]);
assert(wifi.includes("E('td', {}, [ x.ssid ||"));
const series=bind(section(T+'overview/temperature.js.part','function seriesOf(','function tile('),'seriesOf',{});
assert.deepStrictEqual(series({rows:[[1777777777,42]]},-1,600),{t:[],v:[]}); assert.deepStrictEqual(series({rows:[[1777777777,42]]},0,600).v,[42]);
const h=bind(section(T+'theme/settings-panel.js.part','function h(','var refs'),'h',{document:{createElement:()=>({attrs:{},setAttribute(k,v){this.attrs[k]=v}})}});
assert(!('checked' in h('input',{checked:null}).attrs)); assert('checked' in h('input',{checked:'checked'}).attrs);
const man=JSON.parse(src('luci-theme-nightfall/htdocs/luci-static/nightfall/manifest.json'));
assert(man.shortcuts.find(s=>s.name==='Wi-Fi клиенты').url.endsWith('#wifi'));
const devid=Function('baseclass','_',src(M+'nightfall-devid.js'))({extend:x=>x},x=>x);
assert.equal(devid.identify('','Android-TV').kind,'tv');assert.equal(devid.identify('','Android Phone').kind,'phone');
const updates=section(T+'theme/updates.js.part','function runUpdate(','var SNZKEY');
assert(!updates.slice(updates.indexOf('.catch(function ()')).includes('finish(true'));
assert(!/lastPct\s*[>=]+\s*\d+\)\s*return finish\(true/.test(updates));
const disc=src(T+'overview/discovery.js.part');
const clickText=disc.slice(disc.indexOf('click: ev2 =>')+6,disc.indexOf("} }, tr('Отключить интернет')")+1);
async function tryBlock(reply){
 const button={},el={hidden:false};let marked=false;
 const click=Function('fs','BLOCKBIN','mac','name','el','mark','lastEv','tr','return '+clickText)(
  {exec:()=>Promise.resolve(reply)},'/demo','02:00:00:00:00:01','demo',el,()=>{marked=true},[100],x=>x);
 click({currentTarget:button});await new Promise(r=>setImmediate(r));return {marked,button,el};
}
const acc=src(T+'overview/access.js.part');
assert(acc.indexOf("overview && el.classList.contains('nf-fold')")<acc.indexOf("run([ 'list', 'access' ])",acc.indexOf('function load(force')));
assert(acc.includes("el.addEventListener('nf-fold-change'"));
const colors=src('luci-app-nightfall-monitor/modules/monitor-styles/alerts-logs-diagnostics.js.part');
const lum=h=>h.match(/[0-9a-f]{2}/g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
for(const k of ['crit','warn','info']){
 const [,light]=colors.match(new RegExp('--nfm-log-'+k+':#([0-9a-f]{6})'));
 assert((lum('efefef')+.05)/(lum(light)+.05)>4.5,k);
}
// Period labels are fetched separately from the table filter; stale rate rows
// do not stop the day ledger from being displayed.
const rowSource=src(M+'nightfall-monitor-devices.js');
assert(rowSource.includes('for (const [ ip, down, up ] of (dv.day || []))'));
assert(rowSource.includes('days[today] = r.today || 0;'));
const detail=src(M+'view/nightfall/devices.js'), freshness=detail.match(/const step = Number\(h && h\.info[^\n]+\n\s*S\.history = [^;]+;/)[0];
const fresh=(h)=>Function('S','h',freshness+';return S.history;')({},h);
assert(fresh({now:900,ts:800,info:{step:60}}));assert(!fresh({now:900,ts:600}));assert(!fresh({now:900,ts:0}));assert(!fresh({now:899,ts:900}));
const verdictSrc=section(M+'nightfall-monitor-overview.js','function updVerdict()','const cardsRow');
const badge={},title={},vdMoreAttrs={},vdMore={toggleAttribute(){},setAttribute(k,v){vdMoreAttrs[k]=v;}};bind(verdictSrc,'updVerdict',{hotBox:{hasAttribute:()=>true},alertsBox:{hasAttribute:()=>true},S:{alerts:{active:[['mem',10,'crit','active']]}},T:{},verdictBox:badge,vdTitle:title,vdSub:{},vdMore,detailsWrap:{setAttribute(){}},_:x=>x})();assert(badge.className.endsWith('bad'));assert.equal(vdMoreAttrs['aria-expanded'],'false');assert.equal(vdMore.textContent,'Подробности');
// Exported configurations must survive a round trip, including long CSVs, signed coordinates and cell arrays.
const sysDef=section(T+'theme/system-personalization.js.part','function systemDefaults()', 'function systemScheduled()');
const sysKey=section(T+'theme/system-personalization.js.part','function systemKey(', '/* Store only canonical');
const defs=Function(sysDef+sysKey+section(T+'theme/preferences-sync.js.part','var EXTRA_PREF_SCHEMA =','var BG_CATEGORIES')+';return {DEFAULTS,PRESETS,BGS,systemKey,systemValid,EXTRA_PREF_SCHEMA,validExtraPref,normalizeLegacyChart,CHART_EXTRAS}')();
const tileIds=Object.fromEntries(defs.DEFAULTS.ovOrder.split(',').map(k=>[k,k]));
const clean=bind(section(T+'theme/backup.js.part','function cleanPrefs(','function importPrefs('),'cleanPrefs',{...defs,TILE_NAMES:tileIds,LAYOUTS:[['std'],['min']]});
assert.deepStrictEqual(clean(defs.DEFAULTS),defs.DEFAULTS);
let custom={...defs.DEFAULTS, wxLat:'-55.321',wxLon:'-119.19',ovThrTemp:'66.5,91',ovOrder:defs.DEFAULTS.ovOrder.split(',').reverse().join(','),loginCells:['none','cpu','clients']};
assert.deepStrictEqual(clean(custom),custom);
assert.strictEqual(clean({ovTileFace:'unsupported',ovWatchKeys:'net,net',ovQuickOrder:'wifi,rm',ovMonitorOrder:'update,check,wake,copy,save,wifi,net,ssh'}),null);
assert.deepStrictEqual(clean({ovTileFace:'list',ovWatch:true,ovWatchKeys:'net,cpu'}),{ovTileFace:'list',ovWatch:true,ovWatchKeys:'net,cpu'});
for(const form of defs.EXTRA_PREF_SCHEMA.ovTileForm[2].split(' ')) assert.deepStrictEqual(clean({ovTileForm:form}),{ovTileForm:form});
for(const chart of ['area','line','bars','step','points','line-points']) for(const chartPal of ['accent','vivid','mono','warm','cool','sunset','neon','pastel','nord','dracula','contrast','forest','jewel','solar','ink','terminal','cmyk']) assert.deepStrictEqual(clean({chart,chartPal}),{chart,chartPal});
for(const [chart,key] of Object.entries(defs.CHART_EXTRAS)){
 assert.deepStrictEqual(clean({chart}),{chart:'area',[key]:true});
 assert.deepStrictEqual(clean({chart,line:'invalid',[key]:false}),{chart:'area',[key]:false});
 assert.deepStrictEqual(clean({chart:'line',[key]:true}),{chart:'line',[key]:true});
 assert.deepStrictEqual(clean({chart:'line',[key]:'true'}),{chart:'line'});
}
assert.strictEqual(clean({chart:'unsupported',chartPal:'outside'}),null);
assert.strictEqual(clean({summary:'off',rev:42,visual:{}}),null,'server policy does not travel in theme JSON');
assert.strictEqual(clean({mode:'unsupported',loginCells:['x'],wxLon:'181',nightFrom:'25:00',ovOrder:'cpu,cpu',ovThrCpu:'99,10'}),null);
const air=bind(section(M+'nightfall-monitor-wifi.js','const NODFS5','const airLv'),'airModel',{});
const allowed=(mhz,channel,flags=[])=>({mhz,channel,flags,restricted:false});
const radio={dev:'radio0',ch:5,ghz:5.975,ht:'HE20',allowed:[allowed(5975,5),allowed(5995,9),allowed(5190,38),allowed(6015,13,['NO_IR'])]};
const six=air(radio,[]); assert.strictEqual(six.band,'6g');assert.deepStrictEqual(six.col.map(x=>x.ch),[5,9]);assert.strictEqual(six.best.ch,5);
assert.strictEqual(air({...radio,ht:'HE80'},[]).best,null);assert.strictEqual(air({...radio,ghz:0},[]).best,null);
assert.strictEqual(air({...radio,allowed:[]},[]).best,null);assert.strictEqual(air({...radio,ghz:2.437,ch:6,allowed:[allowed(2437,6)]},[]).best.ch,6);

// Exercise the actual Wi-Fi tab, including mixed success on different radios.
{
 const S = { airT: Date.now() };
 let body;
 function element(tag, attrs, children) {
   const el = { attrs, children, replaceChildren(...items) { this.children = items; } };
   if (attrs && attrs.class === 'nfm-air') body = el;
   return el;
 }
 const panel = Function('baseclass', '_', 'E', wifi)({extend:x=>x}, x=>x, element);
 const {renderAir} = panel.build({S, card:element, Format:{nf1:{format:String}}});
 const text = x => Array.isArray(x) ? x.map(text).join('') : typeof x === 'string' ? x : x ? text(x.children) : '';
 const ap = ['radio0','Test AP','02:00:00:00:00:02',5,-40];
 S.air = {radios:[{...radio,scan:'ok'}, {...radio,dev:'radio1',scan:'failed'}],aps:[ap]};
 renderAir();
 assert.match(text(body.children[0]), /Test AP/);
 assert.match(text(body.children[0]), /Свободнее канал 9/);
 assert.match(text(body.children[1]), /Не удалось просканировать/);
 assert.doesNotMatch(text(body.children[1]), /не найдено|свободен|Свободнее канал/);
 S.air = {radios:[{...radio,scan:'partial'}],aps:[ap]};
 renderAir();
 assert.match(text(body), /неполные данные/);
 assert.match(text(body), /Test AP/);
 assert.doesNotMatch(text(body), /Свободнее канал|свободен/);
 assert.strictEqual(air(S.air.radios[0], [ap]).best, null);
 for (const scan of ['empty',undefined]) {
   S.air = {radios:[{...radio,scan}],aps:[]};
   renderAir();
   assert.match(text(body), /Соседних сетей не найдено/);
   assert.doesNotMatch(text(body), /свободен|Свободнее канал/);
 }
}

const radios=bind(section(M+'nightfall-monitor-wifi.js','function collectRadios(','function fetchWifiModel('),'collectRadios',{});
async function lazyScenes() {
 const vm=require('vm'), listeners={}, events=[], pending={}, counts={}; let bg='mica';
 const doc={currentScript:{src:'/static/seasons/loader.js?v=t'},body:{classList:{contains:()=>false}},documentElement:{getAttribute:()=>bg},
  addEventListener:(k,fn)=>{listeners[k]=fn},createElement:()=>({}),dispatchEvent:e=>events.push(e.type),
  head:{appendChild(s){const p=s.src.split('?')[0];pending[p]=s;counts[p]=(counts[p]||0)+1;}}};
 vm.runInNewContext(src('luci-theme-nightfall/htdocs/luci-static/nightfall/seasons/loader.js'),{document:doc,window:{addEventListener(){},matchMedia:()=>({matches:false})},Event:class{constructor(t){this.type=t}}});
 const tick=()=>new Promise(r=>setImmediate(r)); assert.deepStrictEqual(counts,{});
 bg='stars';listeners['nf-prefs']();bg='summer';listeners['nf-prefs']();
 pending['/static/seasons/stars.js'].onload();await tick();assert(!counts['/static/season-core.js']);
 pending['/static/seasons/landscape.js'].onload();await tick();
 pending['/static/seasons/summer.js'].onload();await tick();pending['/static/season-core.js'].onload();await tick();
 assert.deepStrictEqual(events,['nf-season-ready']);bg='stars';listeners['nf-prefs']();await tick();
 assert.strictEqual(counts['/static/season-core.js'],1);assert.strictEqual(counts['/static/seasons/stars.js'],1);
 assert(!counts['/static/seasons/winter.js']);assert(!counts['/static/seasons/winter-landscape.js']);
}
(async()=>{
 await lazyScenes();
 for (const [code, stdout, expected] of [
  [0, '{"ok":true}', 'Пакет отправлен.'], [1, '{"ok":true}', 'Не получилось.'],
  [0, '{"ok":false,"error":"WoL unavailable"}', 'WoL unavailable'], [0, 'bad', 'Не получилось.']
 ]) {
  const alerts=[];
  const wake=bind(section(M+'nightfall-monitor-devices.js', 'function wakeDevice(', 'function openDevCard('), 'wakeDevice',
   {fs:{exec:async()=>({code,stdout})},window:{alert:s=>alerts.push(s)},_:s=>s});
  await wake('02:11:22:33:44:55');
  assert.deepStrictEqual(alerts,[expected]);
 }
 for (const state of ['error','rolledback','rollback_failed']) {
  const queue=[]; let reads=0;
  const ctx={updBusy:false,h:()=>({style:{}}),openUpd(){},closeUpd(){},tr:t=>t,trUpd:t=>t,
   updExec:async cmd=>{ if(cmd==='status') reads++; return {state,pct:100,msg:'fixture'}; },
   window:{setTimeout:f=>queue.push(f)}};
  require('vm').runInNewContext(updates+';runUpdate("1.31.0");',ctx);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(queue.length,1);queue.shift()();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(reads,1);assert.equal(queue.length,0,state);assert.strictEqual(ctx.updBusy,false,state);
 }
 const fail=await tryBlock({code:0,stdout:'{"ok":false}'}), ok=await tryBlock({code:0,stdout:'{"ok":true}'}); assert(!fail.marked && !fail.el.hidden && !fail.button.disabled); assert(ok.marked && ok.el.hidden);
 assert.deepStrictEqual(await radios(['main','guest'], s=>s==='main'?[s]:Promise.reject(Error())),['main']);
 await assert.rejects(radios(['off'],()=>{throw Error('offline')}));
 assert.deepStrictEqual(await radios([],()=>[]),[]);
 console.log('PASS: private diagnostics, literal labels, partial radios, temperature history, display controls and status handling');
})().catch(e=>{console.error(e);process.exitCode=1;});
