'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assets=process.env.NF_TEST_ASSETS||path.resolve(__dirname,'../luci-theme-nightfall/htdocs/luci-static/nightfall');
const source=fs.readFileSync(path.join(assets,'seasons/landscape.js'),'utf8');
const window={};const injection='window.NFScenery=';assert(source.includes(injection));
vm.runInNewContext(source.replace(injection,'window.__firSnow=firSnow;'+injection),{window,document:{},Math});
const step=window.__firSnow;
const close=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const off={active:false,x:-999,y:-999},over={active:true,x:100,y:120};
const expected=t=>{let q=Math.max(0,Math.min(1,t/.85));return 1-q*q*(3-2*q);};
for(const fps of [20,30,60]){
 let s={t:0,scale:1,shedX:100,firShed:[]};
 const value=(time,hit=false,p=off,i=0,x=100)=>{s.t=time;return step(s,i,x,200,120,p,hit);};
 close(value(0,true,over),1); // start snow-cover alpha must not jump to zero
 for(let n=1;n<=Math.floor(.85*fps);n++){
  const t=n/fps,got=value(t,n%2===0,over);
  close(got,expected(t));close(value(t,true,over,1,300),1);
 }
 close(value(.85,false,over),0);
 close(value(1.5,true,over),0); // bare while pointer remains, no repeated fade
 close(value(2.35),0);close(value(5.35),.5);
 const current=value(5.35,true,over);close(current,.5); // re-shed from partial snow
 close(value(5.35+.425,true,over),.25);close(value(5.35+.425,true,over),.25); // frozen scene time (reduced motion)
 close(value(6.20,false,off),0);close(value(7.05,false,off),0);
 close(value(10.05,false,off),.5);close(value(13.05,false,off),1);
 assert.equal(s.firShed[0],null);assert.equal(s.firShed[1],undefined);
 console.log(`PASS fir shed/hold/regrow at ${fps} fps with repeated shakes, re-shed, frozen scene and untouched neighbor`);
}
