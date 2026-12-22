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
const badge={},title={};bind(verdictSrc,'updVerdict',{hotBox:{hasAttribute:()=>true},alertsBox:{hasAttribute:()=>true},S:{alerts:{active:[['mem',10,'crit','active']]}},T:{},verdictBox:badge,vdTitle:title,vdSub:{},vdMore:{toggleAttribute(){}},detailsWrap:{setAttribute(){}},_:x=>x})();assert(badge.className.endsWith('bad'));
const radios=bind(section(M+'nightfall-monitor-wifi.js','function collectRadios(','function fetchWifiModel('),'collectRadios',{});
(async()=>{
 const fail=await tryBlock({code:0,stdout:'{"ok":false}'}), ok=await tryBlock({code:0,stdout:'{"ok":true}'}); assert(!fail.marked && !fail.el.hidden && !fail.button.disabled); assert(ok.marked && ok.el.hidden);
 assert.deepStrictEqual(await radios(['main','guest'], s=>s==='main'?[s]:Promise.reject(Error())),['main']);
 await assert.rejects(radios(['off'],()=>{throw Error('offline')}));
 assert.deepStrictEqual(await radios([],()=>[]),[]);
 console.log('PASS: private diagnostics, literal labels, partial radios, temperature history, display controls and status handling');
})().catch(e=>{console.error(e);process.exitCode=1;});
