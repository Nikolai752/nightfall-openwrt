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
console.log('PASS: shareable diagnostics and literal UI text');
