const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
fs.mkdirSync(path.join(__dirname,'out'),{recursive:true});
const source=fs.readFileSync(path.join(__dirname,'../luci-theme-nightfall/htdocs/luci-static/nightfall/seasons/winter.js'),'utf8');
(async()=>{let b=await chromium.launch({channel:process.env.NF_CHROME_CHANNEL||undefined});try{
 for(let touch of [false,true]){
 const width=touch?390:1100,height=820;
 const page=await b.newPage({viewport:{width,height},hasTouch:touch});
 let errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.route('http://winter.test/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html data-darkmode="true" data-nf-bg="snow"><body class="nf-app" style="margin:0;background:#11243a"><canvas id="nf-snow-canvas" width="'+width+'" height="'+height+'" style="position:fixed;inset:0;pointer-events:none"></canvas></body></html>'}));
 await page.goto('http://winter.test/');
 await page.addScriptTag({content:source.replace('startGallery();','startGallery();window.inspectRoll=()=>({rollingTrail,plantedFirs,held,balls,floor,top,age,prefs});')});
 await page.evaluate(({width,height})=>{
  let cfg={density:0,pile:200,wind:30,interaction:true},api={root:document.documentElement,width,height,dpr:1,settings:()=>cfg,random:(a,b)=>(a+b)/2,clamp:(x,a,b)=>Math.max(a,Math.min(x,b)),pointer:{active:false}};
  let scene=NFSeasonModules.winter(api),ctx=document.querySelector('#nf-snow-canvas').getContext('2d');
  inspectRoll().prefs.stars=false;inspectRoll().prefs.storm=false;
  window.scene=scene;window.cfg=cfg;let clock=0;
  window.step=(n,animate=true)=>{for(let i=0;i<n;i++)scene.update(1,++clock*1000/60,animate,api.pointer,cfg);ctx.clearRect(0,0,width,height);scene.draw(ctx);};
  // The maximum is reached by snowfall, rather than initialized full.
  cfg.density=55;step(5701);cfg.density=0;step(1);
 },{width,height});
 const cdp=touch?await page.context().newCDPSession(page):null;
 let id=0;
 const down=async(x,y)=>{if(!touch){await page.mouse.move(x,y);await page.mouse.down();return;}await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:++id}]});};
 const move=async(x,y)=>{if(!touch)await page.mouse.move(x,y);else await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y,id}]});await page.evaluate(()=>step(1));};
 const up=async()=>{if(!touch)await page.mouse.up();else await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});};
 const yAt=x=>page.evaluate(x=>Math.min(innerHeight-2,inspectRoll().top(inspectRoll().floor,x)+3),x);
 const roll=async(from,to)=>{await down(from,await yAt(from));for(let i=1;i<=30;i++){const x=from+(to-from)*i/30;await move(x,await yAt(x));}};
 const state=()=>page.evaluate(()=>{let t=inspectRoll();return {age:t.age,held:t.held?.r,trail:t.rollingTrail.map(a=>({x:a.x,t:a.t})),firs:t.plantedFirs.length,balls:t.balls.map(b=>({x:b.x,y:b.y,r:b.r,on:b.on?t.balls.indexOf(b.on):-1,snowAge:b.snowAge}))}});
 let baseX=width*.65;
 await roll(width*.08,baseX);let before=await state();
 assert(before.held>16,'grown ball >16');assert(before.trail.length>0&&before.trail.length<=90,'bounded route trail');
 await page.evaluate(()=>step(30));let stopped=await state();assert.equal(stopped.trail.length,before.trail.length,'stationary no new marks');
 await page.screenshot({path:path.join(__dirname,'out/winter-roll-'+(touch?'phone':'desktop')+'.png')});
 await up();await page.evaluate(()=>step(60));let afterRelease=await state(),lastMark=afterRelease.trail.at(-1).t;
 await page.evaluate(n=>step(n),184-(afterRelease.age-lastMark));assert((await state()).trail.length>0);await page.evaluate(()=>step(1));assert.equal((await state()).trail.length,0,'exact 185-frame expiry');
 let base=(await state()).balls[0];
 for(let k=0;k<2;k++){
  const from=width*.08,to=width*.31;await roll(from,to);const st=await state();let below=st.balls.slice(0,k+1).sort((a,b)=>a.y-b.y)[0];
  const endY=Math.max(14,below.y-below.r-35);
  for(let i=1;i<=12;i++)await move(to+(below.x-to)*i/12,endY);
  await page.evaluate(()=>step(30));await up();await page.evaluate(()=>step(60));
 }
 let stacked=await state();assert.equal(stacked.balls.filter(b=>b.on>=0).length,2,'native stack');
 let top=stacked.balls.filter(b=>b.on>=0).sort((a,b)=>a.y-b.y)[0];assert(top.snowAge>0);assert(stacked.balls.filter(b=>b!==top).every(b=>b.snowAge==null));
 await page.evaluate(()=>step(180));let cap=(await state()).balls.filter(b=>b.on>=0).sort((a,b)=>a.y-b.y)[0];assert(cap.snowAge>top.snowAge,'cap grows');
 let frozen=cap.snowAge;await page.evaluate(()=>{cfg.interaction=false;step(100)});assert.equal((await state()).balls.filter(b=>b.on>=0).sort((a,b)=>a.y-b.y)[0].snowAge,frozen);
 await page.evaluate(()=>{cfg.interaction=true;document.documentElement.dataset.nfMotion='off';step(100,false)});assert.equal((await state()).balls.filter(b=>b.on>=0).sort((a,b)=>a.y-b.y)[0].snowAge,frozen);
 await page.evaluate(()=>{document.documentElement.dataset.nfMotion='on';step(1);});
 assert.equal((await state()).trail.length,0,'trail expires after 185 active frames');
 await page.evaluate(()=>step(900));cap=(await state()).balls.filter(b=>b.on>=0).sort((a,b)=>a.y-b.y)[0];assert.equal(cap.snowAge,900,'cap max');
 await page.screenshot({path:path.join(__dirname,'out/winter-cap-'+(touch?'phone':'desktop')+'.png')});
 await page.evaluate(()=>{cfg.interaction=false;step(100)});assert.equal((await state()).balls.filter(b=>b.on>=0).sort((a,b)=>a.y-b.y)[0].snowAge,900);
 await page.evaluate(()=>{cfg.interaction=true;document.documentElement.dataset.nfMotion='off';step(100,false)});assert.equal((await state()).balls.filter(b=>b.on>=0).sort((a,b)=>a.y-b.y)[0].snowAge,900);
 await page.evaluate(()=>{document.documentElement.dataset.nfMotion='on';step(1);});
 await down(cap.x,cap.y);let grabbed=await state();assert.equal(grabbed.balls.at(-1).snowAge,undefined,'dismantle resets cap');await up();
 assert.equal((await state()).firs,0,'roll/stack never creates fir');
 await page.evaluate(()=>scene.destroy());assert.equal((await state()).trail.length,0);assert.equal((await state()).balls.length,0);
 assert.deepEqual(errors,[]);await page.close();
 console.log('PASS actual roll, trail expiry, stack and cap '+(touch?'trusted CDP touch':'trusted mouse'),before.trail.length,top.snowAge,cap.snowAge);
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
