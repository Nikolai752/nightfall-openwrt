'use strict';
// Physical ledges consume the exact same polygon as the rendered tiles.
// This is an isolated deterministic scene, not a router or real client.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),pw=require('playwright');
const root=path.join(__dirname,'..'),assets=path.join(root,'luci-theme-nightfall/htdocs/luci-static/nightfall');
const winter=fs.readFileSync(path.join(assets,'seasons/winter.js'),'utf8');
const contour=fs.readFileSync(path.join(root,'luci-theme-nightfall/modules/overview/live-personalization.js.part'),'utf8').split('function personalizeLive')[0];
assert(winter.includes('startGallery();'));
const probe=winter.replace('startGallery();','startGallery(); window.ledgeProbe=()=>({surfaces,floor,baseY,top,dig,bank,layout});');
(async()=>{
 const engine=process.env.NF_TEST_ENGINE||'chromium',opts={};if(engine==='chromium'&&process.env.NF_TEST_BROWSER_EXEC)opts.executablePath=process.env.NF_TEST_BROWSER_EXEC;
 const browser=await pw[engine].launch(opts);let checked=0;
 try { for(const [w,h] of [[320,844],[390,844],[1450,900]]){
  const page=await browser.newPage({viewport:{width:w,height:h}});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.setContent(`<html data-darkmode="true" data-nf-bg="snow"><body class="nf-app" style="margin:0"><main id="maincontent"><div class="nf-live-grid" data-nf-form="circle"><div class="nf-tile" style="position:fixed;left:8%;width:${w<600?170:208}px;top:185px;height:${w<600?170:208}px">Demo</div></div></main><canvas id="nf-snow-canvas" width="${w}" height="${h}" style="position:fixed;inset:0;pointer-events:none"></canvas></body></html>`);
  await page.addScriptTag({content:contour+'\n'+probe});
  const res=await page.evaluate(({w,h})=>{
   const cfg={density:55,pile:150,wind:30,interaction:true},pointer={active:false,type:'mouse'},climate={night:1,dark:true,month:12,animals:false,actual:'',mode:'random',snow:true,wind:0,t:0,gust:0,perch(){}};
   const api={root:document.documentElement,width:w,height:h,dpr:1,settings:()=>cfg,random:(a,b)=>(a+b)/2,clamp:(x,a,b)=>Math.max(a,Math.min(x,b)),pointer,world:true,climate};
   const el=document.querySelector('.nf-tile'),grid=el.parentElement;let n=0;
   const fail=(condition,msg)=>{if(!condition)throw Error(msg);};
   for(const kind of ['circle','oval','squircle','bevel','capsule','hex','asym','flower','organic','pebble','star']){
    const r=el.getBoundingClientRect();grid.dataset.nfForm=kind;el.nfContour=ovContour(kind,r.width,r.height);el.style.clipPath='polygon('+el.nfContour.points.map(p=>p.map(x=>x*100+'%').join(' ')).join(',')+')';
    const scene=NFSeasonModules.winter(api);scene.update(0,0,false,pointer,cfg);const t=ledgeProbe(),s=t.surfaces.find(s=>s!==t.floor);fail(s?.profile,kind+' no contour ledge');
    const exact=el.nfContour, p=s.profile;for(let i=0;i<p.y.length;i++){let x=s.x+i*p.step,actual=t.baseY(s,x),expected=r.top+exact.top((x-r.left)/r.width)*r.height;fail(Math.abs(actual-expected)<1,kind+' floating snow '+actual+' '+expected);}
    const initial=s.cur.reduce((a,b)=>a+b,0);fail(initial>0,kind+' empty cap');const x=s.x+s.w*.5;const dig=t.dig(s,x,t.baseY(s,x)-1,28);fail(dig>0&&s.cur.reduce((a,b)=>a+b,0)<initial,kind+' dig failed');
    for(let i=0;i<60;i++)scene.update(1,i*1000/60,true,pointer,cfg);fail(s.cur.every((v,i)=>Number.isFinite(v)&&v>=0&&v<=s.cap[i]+200),kind+' invalid depth');scene.destroy();n++;
   }
   // Same-size shape transition: geometry can be awaiting RAF even though
   // grid data-nf-form already changed. Never reuse stale old contour.
   {const rr=el.getBoundingClientRect();grid.dataset.nfForm='circle';el.nfContour=ovContour('circle',rr.width,rr.height);
    const transition=NFSeasonModules.winter(api);transition.update(0,0,false,pointer,cfg);
    fail(ledgeProbe().surfaces.some(s=>s!==ledgeProbe().floor&&s.profile),'initial curved ledge');
    grid.dataset.nfForm='flower';ledgeProbe().layout(999);
    const stale=ledgeProbe().surfaces.some(s=>s!==ledgeProbe().floor);
    fail(!stale,'stale same-size circle ledge under flower');
    el.nfContour=ovContour('flower',rr.width,rr.height);ledgeProbe().layout(999);
    const next=ledgeProbe().surfaces.find(s=>s!==ledgeProbe().floor);fail(next?.profile?.key.startsWith('flower:'),'new curved ledge missing');
    const before=el.getBoundingClientRect();el.style.width=(before.width+16)+'px';ledgeProbe().layout(999);
    fail(!ledgeProbe().surfaces.some(s=>s!==ledgeProbe().floor),'old geometry after resize');
    const after=el.getBoundingClientRect();el.nfContour=ovContour('flower',after.width,after.height);ledgeProbe().layout(999);
    fail(ledgeProbe().surfaces.find(s=>s!==ledgeProbe().floor)?.profile,'resized contour missing');transition.destroy();n+=4;
   }
   // A changing shape whose geometry has not been measured yet must not
   // temporarily acquire a floating rectangular cap; stock returns normally.
   // Native rounded cards must also support their snow at the actual
   // corner shoulder. The floor, interaction and custom contour stay intact.
   {
    grid.removeAttribute('data-nf-form');delete el.nfContour;el.style.removeProperty('clip-path');
    for(const radius of [12,26,38]){
      el.style.borderRadius=radius+'px';
      const native=NFSeasonModules.winter(api);native.update(0,0,false,pointer,cfg);
      const q=ledgeProbe(),s=q.surfaces.find(s=>s!==q.floor),r=el.getBoundingClientRect();
      fail(s?.profile?.key.startsWith('rounded:'),'native rounded cap missing');
      const dx=s.x-r.left,actual=q.baseY(s,s.x)-r.top,expected=radius*(1-Math.sqrt(1-Math.pow(1-dx/radius,2)));
      fail(Math.abs(actual-expected)<1,'unsupported native card snow');
      fail(Math.abs(q.top(s,s.x)-q.baseY(s,s.x))<.05&&Math.abs(q.top(s,s.x+s.w)-q.baseY(s,s.x+s.w))<.05,'abrupt native card snow ends');
      native.destroy();n++;
    }
    el.style.removeProperty('border-radius');grid.dataset.nfForm='flower';
   }
   delete el.nfContour;const scene=NFSeasonModules.winter(api);scene.update(0,0,false,pointer,cfg);fail(!ledgeProbe().surfaces.some(s=>s!==ledgeProbe().floor),'unmeasured tile floating cap');grid.removeAttribute('data-nf-form');el.style.removeProperty('clip-path');ledgeProbe().layout(999);fail(ledgeProbe().surfaces.some(s=>s!==ledgeProbe().floor&&!s.profile),'stock ledge not restored');scene.destroy();return n+2;
  },{w,h});checked+=res;assert.deepEqual(errors,[]);await page.close();
 }}finally{await browser.close();}console.log('PASS',engine,checked,'contour snow, lane, dig and fallback cases');
})().catch(e=>{console.error(e);process.exit(1)});
