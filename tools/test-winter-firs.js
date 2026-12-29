const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
fs.mkdirSync(path.join(__dirname,'out'),{recursive:true});
const source=fs.readFileSync(path.join(__dirname,'../luci-theme-nightfall/htdocs/luci-static/nightfall/seasons/winter.js'),'utf8');
(async()=>{let b=await chromium.launch({channel:process.env.NF_CHROME_CHANNEL||undefined});try{
 for(let touch of [false,true]){
 const width=touch?390:1100,height=820;
 const page=await b.newPage({viewport:{width,height},hasTouch:touch});
 let errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.route('http://winter.test/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html data-darkmode="true" data-nf-bg="snow"><body class="nf-app" style="margin:0;background:#11243a"><canvas id="nf-snow-canvas" width="'+width+'" height="'+height+'" style="position:fixed;inset:0;pointer-events:none"></canvas><button id="native" style="position:fixed;bottom:0;right:0">Native</button><dialog id="modal">Modal</dialog></body></html>'}));
 await page.goto('http://winter.test/');
 await page.addScriptTag({content:source.replace('startGallery();','startGallery();window.inspectFir=()=>({plantedFirs,firTap,firPress,balls,floor,top,age,prefs});')});
 await page.evaluate(({width,height})=>{
  let cfg={density:0,pile:150,wind:30,interaction:true},api={root:document.documentElement,width,height,dpr:1,settings:()=>cfg,random:(a,b)=>(a+b)/2,clamp:(x,a,b)=>Math.max(a,Math.min(x,b)),pointer:{active:false}};
  let scene=NFSeasonModules.winter(api),ctx=document.querySelector('#nf-snow-canvas').getContext('2d');
  inspectFir().prefs.stars=false;inspectFir().prefs.storm=false;
  window.scene=scene;window.cfg=cfg;let clock=0;
  window.step=(n,animate=true)=>{for(let i=0;i<n;i++)scene.update(1,++clock*1000/60,animate,api.pointer,cfg);ctx.clearRect(0,0,width,height);scene.draw(ctx);};
  step(1);
 },{width,height});
 const cdp=touch?await page.context().newCDPSession(page):null;
 const tap=async(x,y)=>{if(!touch){await page.mouse.click(x,y);return;}await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});};
 const drag=async(x,y,dx)=>{if(!touch){await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y-40,{steps:5});await page.mouse.move(x,y,{steps:5});await page.mouse.up();return;}await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx,y:y-40}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});};
 const count=()=>page.evaluate(()=>inspectFir().plantedFirs.length);
 // Two trusted releases, floor only.
 const x=Math.round(width*.21),y=height-3;
 await tap(x,y);assert.equal(await count(),0);
 await tap(x,y);assert.equal(await count(),1);
 await page.evaluate(()=>step(70));
 assert.equal(await page.evaluate(()=>inspectFir().plantedFirs.length),1);
 // The actual pine raster changes above the floor at the planted coordinate.
 let pixels=await page.evaluate(({x})=>{let {floor,top}=inspectFir(),ctx=document.querySelector('#nf-snow-canvas').getContext('2d'),im=ctx.getImageData(x-12,Math.floor(top(floor,x)-55),24,35);return [...im.data].filter((v,i)=>i%4===3&&v>0).length;},{x});assert(pixels>40,'visible pine');
 await page.screenshot({path:path.join(__dirname,'out/winter-fir-'+(touch?'phone':'desktop')+'.png')});
 // A drag returning to its origin, followed by a tap, is not a double-tap.
 const x2=Math.round(width*.50);
 await drag(x2,y,27);await tap(x2,y);assert.equal(await count(),1);
 await page.evaluate(()=>step(30));
 // A slow pair cannot plant.
 const x3=Math.round(width*.70);
 await tap(x3,y);await page.waitForTimeout(425);await tap(x3,y);assert.equal(await count(),1);
 // Native control and modal interfere with neither click nor snow state.
 await page.locator('#native').click();await page.locator('#native').click();assert.equal(await count(),1);
 await page.evaluate(()=>document.querySelector('#modal').showModal());
 await tap(x,y);await tap(x,y);assert.equal(await count(),1);
 await page.evaluate(()=>document.querySelector('#modal').close());
 await page.evaluate(()=>{cfg.interaction=false;step(1);});
 await tap(x,y);await tap(x,y);assert.equal(await count(),1);
 await page.evaluate(()=>{cfg.interaction=true;document.documentElement.dataset.nfMotion='off';step(1,false)});
 await tap(x,y);await tap(x,y);assert.equal(await count(),1);
 await page.evaluate(()=>{document.documentElement.dataset.nfMotion='on';step(30);});
 if(!touch){
  for(let i=0;i<13;i++){let px=35+i*73;await tap(px,y);await tap(px,y);await page.evaluate(()=>step(30));}
  assert.equal(await count(),12,'bounded 12 firs');
 }
 await page.evaluate(()=>scene.destroy());assert.equal(await count(),0,'destroy clears trees');
 assert.deepEqual(errors,[]);await page.close();
 console.log('PASS fir gestures '+(touch?'trusted CDP touch':'trusted mouse'),pixels);
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
