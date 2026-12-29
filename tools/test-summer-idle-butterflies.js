'use strict';
// Deterministic unit test of the actual summer module's registered draw/destroy entry points.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const file=path.resolve(__dirname,'../luci-theme-nightfall/htdocs/luci-static/nightfall/seasons/summer.js');
const source=fs.readFileSync(file,'utf8');const seedMath=()=>{let seed=197335;const M=Object.create(Math);M.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296};return M;};
function fixture(w,h,lite){
 const events=new Map(),attrs=new Map(),calls=[];let config,destructions=0;
 const noop=()=>{};function context(){const stack=[];return {globalAlpha:1,save(){stack.push(this.globalAlpha)},restore(){this.globalAlpha=stack.pop()},beginPath:noop,moveTo:noop,lineTo:noop,ellipse:noop,fill:noop,translate:noop,rotate:noop,drawImage:noop,closePath:noop,fillRect:noop};}
 const doc={hidden:false,createElement(){return {getContext:context}},addEventListener(k,f){assert(!events.has(k));events.set(k,f)},removeEventListener(k,f){assert.equal(events.get(k),f);events.delete(k)}};
 const ground=(s,side,local)=>s.h-s.h*(side?.13:.2)*Math.pow(Math.max(0,1-local/(s.w*(side?.32:.47))),1.65);
 const art={wash:()=>'',halo:noop,oval:noop,foregroundGround:ground,butterfly(c,x,y,t,i,scale,rest){calls.push({x,y,t,scale,rest,alpha:c.globalAlpha})},create(a,b){config=b;return {destroy(){destructions++}}}};
 const env={window:{NFScenery:art},document:doc,Math:seedMath()};vm.runInNewContext(source,env,{filename:'summer.js'});
 const root={getAttribute:k=>attrs.get(k)||null},api={root,clamp:(v,a,b)=>Math.max(a,Math.min(v,b))};const scene=env.window.NFSeasonModules.summer(api),ctx=context();
 const s={w,h,scale:Math.max(.65,Math.min(w/860,h/650,1.4)),lite,dark:false,animate:true,animals:true,interact:true,t:0,cover:0,sun:w*.5,sunY:h*.2,particles:[],touch:{t:-100,x:0,y:0},land:null};config.decorate(ctx,s);
 const draw=(t,dt=.05)=>{s.t=t;calls.length=0;config.draw(ctx,s,dt,{active:false,x:-999,y:-999});return [...calls]};return {s,draw,attrs,doc,events,ground,scene,get destructions(){return destructions}};
}
for(const fps of [20,30,60])for(const [w,h,lite] of [[1440,900,false],[390,844,true]]){
 const f=fixture(w,h,lite);let flight=false,max=0,starts=[],ends=[];
 for(let k=0;k<=fps*60;k++){
  const t=k/fps,cs=f.draw(t,1/fps);max=Math.max(max,cs.length);
  if(cs.length&&!flight)starts.push(t);if(!cs.length&&flight)ends.push(t);flight=!!cs.length;
  for(const a of cs){assert(a.alpha>=0&&a.alpha<=1);const side=a.x>w*.5,local=side?w-a.x:a.x;assert(local<=w*(side?.24:.36)+1e-8);const height=f.ground(f.s,side,local)-a.y;assert(height>=7*f.s.scale&&height<=40*f.s.scale);}
 }
 assert(starts.length>=2&&starts.length<=4);assert(starts[0]>=6&&starts[0]<=13+.05);assert.equal(max,lite?1:2);for(let i=0;i<ends.length;i++){assert(ends[i]-starts[i]>=5&&ends[i]-starts[i]<=7+.05);if(i+1<starts.length)assert(starts[i+1]-ends[i]>=14-.05);}
 console.log(JSON.stringify({fps,w,lite,starts,ends,max}));f.scene.destroy();assert.equal(f.events.size,0);assert.equal(f.destructions,1);
}
// Disabled interaction must disable click animation only. Autonomous wildlife remains.
const f=fixture(1440,900,false);let start;for(let t=0;t<14;t+=.05){if(f.draw(t).length){start=t;break}}
assert(start!==undefined);f.s.land={x:1320,y:850,t:start,dark:false};assert.equal(f.draw(start+.2).length,5);f.s.interact=false;f.attrs.set('data-nf-world-interact','off');assert.equal(f.draw(start+.25).length,2);assert.equal(f.s.land,null);
// Animal OFF, day/night, reduced motion and visibility resets start a fresh quiet period.
f.attrs.set('data-nf-world-animals','off');assert.equal(f.draw(start+.30).length,0);f.attrs.delete('data-nf-world-animals');assert.equal(f.draw(start+.35).length,0);
let next;for(let t=start+.4;t<start+15;t+=.05)if(f.draw(t).length){next=t;break}assert(next!==undefined);f.s.dark=true;assert.equal(f.draw(next+.1).length,0);f.s.dark=false;assert.equal(f.draw(next+.2).length,0);
let again;for(let t=next+.25;t<next+15;t+=.05)if(f.draw(t).length){again=t;break}assert(again!==undefined);f.s.animate=false;assert.equal(f.draw(again+.1).length,0);f.s.animate=true;assert.equal(f.draw(again+.2).length,0);
let visible;for(let t=again+.25;t<again+15;t+=.05)if(f.draw(t).length){visible=t;break}assert(visible!==undefined);f.doc.hidden=true;f.events.get('visibilitychange')();assert.equal(f.draw(visible+.1).length,0);f.doc.hidden=false;f.events.get('visibilitychange')();assert.equal(f.draw(visible+.2).length,0);f.scene.destroy();assert.equal(f.events.size,0);assert.equal(f.destructions,1);
assert(!/setTimeout|setInterval|requestAnimationFrame/.test(source));console.log('PASS autonomous daylight butterflies: seeded cadence, bounds, bank path, independent clicks and lifecycle');
