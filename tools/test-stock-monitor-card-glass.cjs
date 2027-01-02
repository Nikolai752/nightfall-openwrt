'use strict';
// Exercise the ordinary metrics and actual nested card surfaces on the real
// Resource Monitor route using synthetic collector/RPC data only.
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {PNG}=require('playwright-core/lib/utilsBundle');
const {lab,errors}=require('./test-overview-studio.cjs');
const frame=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const set=(p,o)=>p.evaluate(o=>{for(const [k,v] of Object.entries(o))Nightfall.set(k,v)},o);
const rgb=(png,x,y)=>[...png.data.subarray(4*(y*png.width+x),4*(y*png.width+x)+3)];
const delta=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));
const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
const lum=c=>c.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
const ratio=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
const nested='.nfm .nfm-card :is(.nfm-self-diag-tile,.nfm-self-disk,.nfm-tile,.nfm-flash-stat,.nfm-wk-t),.nfm .nfm-card .nfm-card';
async function sample(p,selector,glassy,label,nestedMode=false){
 const cards=await p.evaluate(sel=>{const ctx=document.createElement('canvas').getContext('2d');const rgba=v=>{ctx.clearRect(0,0,1,1);ctx.fillStyle=v;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data]};return [...document.querySelectorAll(sel)].filter(e=>e.getClientRects().length&&e.offsetWidth>50&&e.offsetHeight>24).map(e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return {name:e.className,rect:[r.x+scrollX,r.y+scrollY,r.width,r.height],fill:rgba(s.backgroundColor),filter:s.backdropFilter||s.webkitBackdropFilter||'none',ink:rgba(getComputedStyle(e.querySelector('b,strong,.nfm-card-title')||e).color),dim:rgba(getComputedStyle(e.querySelector('small,.nfm-dim')||e).color)}})},selector);
 if(!cards.length)return 0;
 const shot=async color=>{await p.evaluate(c=>{document.body.style.setProperty('background',c,'important');document.documentElement.style.setProperty('background',c,'important')},color);await frame(p);return PNG.sync.read(await p.screenshot({fullPage:true,animations:'disabled'}))};
 const a=await shot('#000'),z=await shot('#fff');
 let minGlass=255,maxGlass=0,minContrast=Infinity;
 for(const e of cards){const [x,y,w,h]=e.rect,black=[],white=[];
  for(let yy=Math.round(y+4);yy<Math.round(y+7);yy++)for(let xx=Math.round(x+w*.35);xx<Math.round(x+w*.65);xx++)if(xx>0&&yy>0&&xx<a.width&&yy<a.height&&xx<z.width&&yy<z.height){black.push(rgb(a,xx,yy));white.push(rgb(z,xx,yy))}
  assert(black.length>10,label+' no sample '+e.name);
  const d=median(black.map((v,i)=>delta(v,white[i])));
  assert(glassy?e.fill[3]<255&&d>=15:d<=6,label+' rendered material '+JSON.stringify({name:e.name,d,e}));
  assert.equal(e.filter.includes('blur('),glassy&&!nestedMode,label+' blur ownership '+e.name);
  minGlass=Math.min(minGlass,d);maxGlass=Math.max(maxGlass,d);
  if(glassy&&nestedMode){
   const b=[0,1,2].map(c=>median(black.map(v=>v[c]))),w=[0,1,2].map(c=>median(white.map(v=>v[c])));
   const contrast=Math.min(ratio(b,e.ink),ratio(w,e.ink),ratio(b,e.dim),ratio(w,e.dim));
   minContrast=Math.min(minContrast,contrast);
   assert(contrast>=4.5,label+' text contrast '+JSON.stringify({name:e.name,contrast,b,w,e}));
  }
 }
 await p.evaluate(()=>{document.body.style.removeProperty('background');document.documentElement.style.removeProperty('background')});
 console.log(label,'cards',cards.length,'actual delta',minGlass,maxGlass,'nested text min',minContrast.toFixed(2));
 return cards.length;
}
(async()=>{
 const engine=process.env.NF_TEST_ENGINE||'chromium',launch=engine==='chromium'?{args:['--disable-gpu','--renderer-process-limit=2']}:{};if(engine==='chromium'&&process.env.NF_TEST_BROWSER_EXEC)launch.executablePath=process.env.NF_TEST_BROWSER_EXEC;
 const b=await (engine==='chromium'?chromium:webkit).launch(launch);
 try{const p=await lab(b,'monitor',{width:1450,height:940});await p.emulateMedia({reducedMotion:'reduce'});await p.addStyleTag({content:'*,*::before,*::after{transition:none!important;animation-duration:0s!important}'});
 let states=0;
 const choose=async tab=>{await p.locator('.nfm-ti[data-ic="'+tab+'"]').click();await p.evaluate(()=>window.__runMonitorTick());await frame(p)};
 // New nested metrics appear on these production tabs. Other 13 routes are
 // already audited by the regular Monitor suite; controls are not flattened.
 for(const mode of ['light','dark']){
  await set(p,{style:'',materialMode:true,materialGlass:true,bg:'material',mode,glass:'on',glassTone:'auto',glassAlpha:100,accent:'#6157a4'});
  for(const tab of ['overview','apps','procs','diag','sec','log','hist']){
   await choose(tab);
   const count=await sample(p,nested,true,engine+'/AndroidGlass/'+mode+'/'+tab,true);assert(count>0,tab+' no nested metric target');states+=count;
  }
  await choose('overview');
  // Opaque Material and the Glass Off setting must retain the old metric
  // paint, not inherit the new selector; also guard original outer cards.
  await set(p,{glass:'off',materialGlass:true});states+=await sample(p,nested,false,engine+'/AndroidGlassOff/'+mode,true);
  await set(p,{glass:'off',materialGlass:false});states+=await sample(p,nested,false,engine+'/AndroidMaterial/'+mode,true);
  await set(p,{style:'glass',materialMode:false,materialGlass:false,bg:'mica',mode,glass:'on'});states+=await sample(p,'.nfm .nfm-card',true,engine+'/LiquidGlass/outer/'+mode);
 }
 assert.deepEqual(errors,[]);console.log('PASS',engine,states,'real monitor card states');
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exit(1)});
