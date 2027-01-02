'use strict';
// Real Overview and live counter polling. No DOM-supplied rate labels.
const assert=require('node:assert/strict'),{lab,errors}=require('./test-overview-studio.cjs'),{chromium,webkit}=require('playwright');
const engines=process.env.NF_TEST_ENGINE?[process.env.NF_TEST_ENGINE]:['chromium','webkit'];
const fs=require('node:fs'),path=require('node:path');
const srcText=fs.readFileSync(path.join(__dirname,'../luci-theme-nightfall/modules/theme/preferences-sync.js.part'),'utf8');
const presetSource=srcText.slice(srcText.indexOf('var PRESETS'),srcText.indexOf('var BGS'));
const specs={
 glass:{label:'Liquid Glass',style:'glass',material:'off',variant:'solid'},
 win11:{label:'Windows 11',style:'',material:'off',variant:'solid'},
 macos:{label:'macOS',style:'mac',material:'off',variant:'solid'},
 material:{label:'Android · Material',style:'',material:'on',variant:'solid'},
 materialglass:{label:'Android 17 Glass',style:'',material:'on',variant:'glass'}
};
const themes=Object.entries(specs).filter(([id])=>new RegExp(`\\[\\s*['"]${id}['"]\\s*,`).test(presetSource));
assert(themes.filter(([id])=>['glass','win11','macos'].includes(id)).length===3,'base presets missing');
const primary=themes.some(([id])=>id==='material')?'material':'glass';
const frames=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const read=p=>p.locator('.nf-live-grid:not([data-nf-form]) [data-tile=wan]').evaluate(tile=>{
 const box=tile.getBoundingClientRect(),data=[];
 for(const node of tile.querySelectorAll(':scope > .nf-tile-v,:scope > .nf-tile-s')){
  const b=node.getBoundingClientRect(),s=getComputedStyle(node),ranges=[],unitRanges=[];
  const walk=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);let n;
  while(n=walk.nextNode()){const r=document.createRange();r.selectNodeContents(n);
   for(const q of r.getClientRects())if(q.width&&q.height)ranges.push({left:q.left,right:q.right,top:q.top,bottom:q.bottom});
   const unit=/[^\s]+\/с$/.exec(n.nodeValue);
   if(unit){r.setStart(n,unit.index);r.setEnd(n,n.nodeValue.length);for(const q of r.getClientRects())if(q.width&&q.height)unitRanges.push({left:q.left,right:q.right});}
  }
  data.push({text:node.textContent,scroll:node.scrollWidth-node.clientWidth,white:s.whiteSpace,clip:s.textOverflow,b:{left:b.left,right:b.right,top:b.top,bottom:b.bottom},ranges,unitRanges});
 }
 return {tile:{width:box.width,left:box.left,right:box.right,top:box.top,bottom:box.bottom},data};
});
const set=(p,o)=>p.evaluate(o=>Object.entries(o).forEach(([k,v])=>Nightfall.set(k,v)),o);
async function selectPreset(p,id){
 // Select through the same visible personalization controls as the owner.
 await p.locator('.nf-pers-main').click();
 await p.locator('.nf-pop.open button[data-t="theme"]').click();
 const spec=specs[id],button=p.locator('.nf-pop.open [data-pane=theme] .nf-presets button').filter({hasText:new RegExp('^'+spec.label+'$')});
 assert.equal(await button.count(),1,'preset not present: '+id);
 await button.click();
 await p.locator('.nf-pop.open .nf-pop-x').click();
 const state=await p.evaluate(()=>{const d=document.documentElement;return {style:d.getAttribute('data-nf-style'),material:d.getAttribute('data-nf-material'),variant:d.getAttribute('data-md-variant'),preset:Nightfall.prefs().preset}});
 assert.equal(state.preset,id);assert.equal(state.style,spec.style);
 if(spec.material==='on'){assert.equal(state.material,spec.material);assert.equal(state.variant,spec.variant);}
 else{assert([null,'off'].includes(state.material));assert([null,'solid'].includes(state.variant));}
}
function faults(z){
 return z.data.flatMap(x=>x.ranges.filter(r=>r.left<Math.max(z.tile.left,x.b.left)-1.5||r.right>Math.min(z.tile.right,x.b.right)+1.5||r.top<x.b.top-2||r.bottom>x.b.bottom+2).map(r=>({text:x.text,r,element:x.b,w:z.tile.width})));
}
async function missingWan(b){
 // Stock entry with no default WAN route, not simply unavailable counters.
 const bootText=fs.readFileSync(path.join(__dirname,'smoke-overview.js'),'utf8');
 const boot=eval(bootText.split('const BOOT = ')[1].split('\n(async () =>')[0].trim().replace(/;$/,''));
 const src=fs.readFileSync(path.join(__dirname,'../luci-theme-nightfall/htdocs/luci-static/resources/nightfall-overview.js'),'utf8');
 const noWan=await b.newPage({viewport:{width:390,height:900}});noWan.on('pageerror',e=>errors.push(String(e)));
 const now=Math.floor(Date.now()/1000);
 await noWan.exposeFunction('__exec',(cmd,args)=>String(cmd).endsWith('nightfall-stats')?JSON.stringify({up:1234,cpu:[[100,0,20,900,0,0,0,0]],mem:{total:500000,avail:200000},temps:[],net:[],ct:[0,20],flash:[1000,0]}):String(cmd).endsWith('nightfall-history')?JSON.stringify({now,rows:[],events:[],active:[],info:{started:now-600,step:15,mode:'full'}}):'{}');
 await noWan.route('**/*',r=>new URL(r.request().url()).pathname==='/page'?r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><html lang="ru"><body class="nf-app" data-page="admin-status-overview"><header><a class="brand">Demo</a><ul id="topmenu" class="nav"></ul></header><main id="maincontent"><div id="view"><h2>Обзор</h2><div class="cbi-section"><div class="cbi-title"><h3>Система</h3></div><div class="table"><div class="tr"><div class="td">Demo</div></div></div></div></div></main></body></html>'}):r.abort());
 await noWan.goto('http://nf-wan-missing.test/page');await noWan.addScriptTag({content:'const SRC='+JSON.stringify(src)+';\n'+boot});
 await noWan.waitForFunction(()=>document.querySelector('[data-tile=wan] .nf-tile-v')?.textContent==='WAN не найден');
 const absent=noWan.locator('[data-tile=wan]');assert.equal(await absent.locator('.nf-tile-s').textContent(),'–');assert.equal(await absent.locator('.nf-wan-unit').count(),0);await noWan.close();
}
(async()=>{
 for(const engine of engines){
  const opts=engine==='chromium'?{args:['--disable-gpu','--renderer-process-limit=1'],...(process.env.NF_TEST_BROWSER_EXEC?{executablePath:process.env.NF_TEST_BROWSER_EXEC}:{})}:{};
  const b=await (engine==='chromium'?chromium:webkit).launch(opts);
  try{
   const p=await lab(b,'overview',{width:1450,height:1000});
   await set(p,{ovHide:'',ovGroup:false,ovTileForm:'stock',ovTileFace:'trends',ovCols:'0',motion:false,ovSize:'md',font:'md',mode:'light'});
   await selectPreset(p,primary);
   await set(p,{mode:'light'});
   await p.waitForFunction(()=>document.querySelector('[data-tile=wan] .nf-tile-v')?.textContent.startsWith('↓'));
   await frames(p);
   const initial=await read(p);
   console.log(engine,'normal 1450 '+primary,JSON.stringify(initial),'faults',faults(initial).length);
   assert.deepEqual(faults(initial),[]);
   assert(Math.min(...initial.data[0].ranges.map(r=>r.bottom))>Math.max(...initial.data[0].ranges.map(r=>r.top)),'ordinary RX stays on one line');
   assert.equal(initial.data[0].unitRanges.length,1,'ordinary Мбит/с is intact');
   assert.equal(await p.getByRole('button',{name:/Трафик WAN.*48,0 Мбит\/с/}).count(),1,'accessible button still announces full rate and unit');
   // Font fallback differs between Debian and Ubuntu (especially the arrow).
   // Recheck the same real, ordinary rate with a wider system number face:
   // no clipping, no line break, and no shrinkage of the theme's numeric size.
   const fontBefore=await p.locator('[data-tile=wan] > .nf-tile-v .nf-wan-number').evaluate(n=>getComputedStyle(n).fontSize);
   const wide=await p.addStyleTag({content:'[data-tile=wan] > .nf-tile-v .nf-wan-number {font-family:monospace!important;letter-spacing:0}'});
   await frames(p);const fallback=await read(p);
   assert.deepEqual(faults(fallback),[]);
   assert(Math.min(...fallback.data[0].ranges.map(r=>r.bottom))>Math.max(...fallback.data[0].ranges.map(r=>r.top)),'ordinary RX fits wider system glyphs');
   assert.equal(await p.locator('[data-tile=wan] > .nf-tile-v .nf-wan-number').evaluate(n=>getComputedStyle(n).fontSize),fontBefore);
   await wide.evaluate(n=>n.remove());await frames(p);
   if(process.env.NF_WAN_SHOT)await p.locator('[data-tile=wan]').screenshot({path:'wan-after-'+engine+'.png'});
   // Simulate real consecutive WAN counters with the requested bytes/s.
   await p.evaluate(()=>{const old=window.__exec;window.__rate={rx:6e6,tx:1e6,rxCounter:1e12,txCounter:1e12,calls:0};
    window.__exec=async(c,a)=>{const s=await old(c,a);if(!String(c).endsWith('nightfall-stats'))return s;const d=JSON.parse(s),h=window.__rate;h.calls++;d.up=1e6+4*h.calls;
     if(h.rx==null){d.net=[];return JSON.stringify(d);}
     h.rxCounter+=h.rx*4;h.txCounter+=h.tx*4;d.net[0][1]=h.rxCounter;d.net[0][5]=h.txCounter;return JSON.stringify(d);};
   });
   const rates=[[6e6,1e6,'Мбит/с','Мбит/с'],[125000,125,'Мбит/с','Кбит/с'],[125,10,'Кбит/с','бит/с'],[1250000000,125000000,'Гбит/с','Гбит/с'],[1e12,1e12,'Гбит/с','Гбит/с'],[0,0,'бит/с','бит/с'],[null,null,null,null]];
   let checks=0;
   for(const [rx,tx,ru,tu] of rates){
    const n=await p.evaluate(([rx,tx])=>{const h=window.__rate;h.rx=rx;h.tx=tx;return h.calls;},[rx,tx]);
    await p.waitForFunction(n=>window.__rate.calls>=n+2,n,{timeout:15000});
    await p.waitForFunction(([ru,tu])=>{const v=document.querySelector('[data-tile=wan] .nf-tile-v')?.textContent,s=document.querySelector('[data-tile=wan] .nf-tile-s')?.textContent;return ru?v?.startsWith('↓')&&v?.endsWith(' '+ru)&&s?.startsWith('↑')&&s?.endsWith(' '+tu):v==='–'&&s==='–';},[ru,tu],{timeout:10000});
    for(const [theme] of themes){
     await selectPreset(p,theme);
     for(const width of [320,390,725,1450]){
      await p.setViewportSize({width,height:1000});
      for(const mode of ['light','dark'])for(const face of ['trends','instruments']){
       await set(p,{mode,ovTileFace:face});
       await frames(p);const z=await read(p);assert.deepEqual(faults(z),[],JSON.stringify({engine,width,theme,mode,face,rx,tx,z}));
       assert(z.data.every(x=>x.text&&x.scroll<=1.5),JSON.stringify({engine,width,theme,mode,face,rx,z}));
       if(rx===0)assert.deepEqual(z.data.map(x=>x.text),['↓ 0 бит/с','↑ 0 бит/с']);
       if(rx==null)assert.deepEqual(z.data.map(x=>x.text),['–','–']);
       if(rx===6e6)assert(z.data.every(x=>x.unitRanges.length===1),JSON.stringify({engine,width,theme,mode,face,rx,z}));
       checks++;
      }
     }
    }
    await p.setViewportSize({width:1450,height:1000});await selectPreset(p,primary);await set(p,{mode:'light',ovTileFace:'trends'});
    await p.evaluate(()=>document.documentElement.style.zoom='2');await frames(p);
    const z=await read(p);assert.deepEqual(faults(z),[],JSON.stringify({engine,zoom:2,rx,z}));checks++;
    await p.evaluate(()=>document.documentElement.style.zoom='');
    console.log(engine,'PASS rate',rx,tx,'total checks',checks);
   }
   await p.close();await missingWan(b);assert.deepEqual(errors,[]);
   console.log(engine,'PASS',checks,'stock WAN geometry checks (CSS zoom reflow, not native browser zoom); no-WAN');
  }finally{await b.close()}
 }
})().catch(e=>{console.error(e);process.exit(1)});
