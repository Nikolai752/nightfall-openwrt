const fs=require('fs'),{chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('path');
(async()=>{let b=await chromium.launch({channel:process.env.NF_CHROME_CHANNEL||undefined});try{
for(let width of [390,1280]){
 const page=await b.newPage({viewport:{width,height:820},hasTouch:width<600});
 let errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.route('http://winter.test/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html data-darkmode="true" data-nf-bg="snow"><body style="background:#0b1c34;margin:0"><div id="maincontent"><div class="cbi-section" style="border-radius:16px;position:fixed;top:170px;left:8%;width:84%;height:220px;background:#282c35"></div></div><canvas style="position:fixed;pointer-events:none" id="nf-snow-canvas" width="'+width+'" height="820"></canvas></body></html>'}));
 await page.goto('http://winter.test/');
 await page.evaluate(()=>{localStorage.setItem('nightfall.winter.blue.v9',JSON.stringify({pace:17,mode:4,village:true,react:true,walk:true,network9:true,train:true,secrets:true,quests:[1]}));localStorage.setItem('nightfall.winter.blue.v9.devices','{"sample":[]}')});
 let source=fs.readFileSync(path.join(__dirname,'../luci-theme-nightfall/htdocs/luci-static/nightfall/seasons/winter.js'),'utf8');
 // The retired world implementation itself must be absent, not merely disabled.
 for(const fn of ['tickVillage','tick8','init9','scan9','showEvent','actDown','actUp','goodbye','tick9','gift','nature','enterHouse','train','routerState']){
  assert(!new RegExp('function '+fn+'\\s*\\(').test(source),fn+' remains');
 }
 await page.evaluate(()=>{window.privateReads=0;let get=Storage.prototype.getItem;Storage.prototype.getItem=function(key){if(key.includes('.devices'))window.privateReads++;return get.call(this,key);}});
 await page.addScriptTag({content:source.replace('startGallery();','startGallery();window.test=()=>({prefs,age,quality8,weights,snowFactor,spills,surfaces,sweep,top,floor,deflect,ambientEvent,ambientNext});')});
 let data=await page.evaluate(width=>{
  let cfg={density:55,pile:150,wind:30,interaction:true},settings=()=>cfg;
  let api={root:document.documentElement,width,height:820,dpr:1,settings,random:(a,b)=>(a+b)/2,clamp:(x,a,b)=>Math.max(a,Math.min(x,b)),pointer:{active:false}};
  let scene=NFSeasonModules.winter(api),ctx=document.querySelector('#nf-snow-canvas').getContext('2d');
  let {prefs}=test();
  if(prefs.mode!==4||prefs.village||prefs.react||prefs.network9||prefs.ambientEvents)throw Error('migration or legacy activation');
  let counter=0;function step(n){for(let i=0;i<n;i++){scene.update(1,++counter*1000/60,true,api.pointer,cfg);if(i%15===0){ctx.clearRect(0,0,width,820);scene.draw(ctx)}}}
  step(4);let {floor,sweep,surfaces,deflect}=test(),sx=70;
  let f={plane:0,d:.1,v:1,x:surfaces[0].x+6,y:151},before=f.x;deflect(f,1);
  if(before===f.x)throw Error('flow');
  let a=floor.cur.slice();sweep(sx,819,sx+42,819);
  if(!a.some((v,i)=>floor.cur[i]>v)||!a.some((v,i)=>floor.cur[i]<v))throw Error('bank');
  // Simulate 100s: no old world state, no old network lookup, no autonomous events by default.
  step(6000);let t=test();
  if(t.ambientEvent||t.ambientNext||window.privateReads||document.querySelectorAll("dialog,.nfw-row").length)throw Error('retired state active');
  if(localStorage.getItem('nightfall.winter.blue.v11.devices')!==null)throw Error('private legacy device migration');
  scene.destroy();return {width,age:t.age,mode:prefs.mode};
 },width);
 console.log('Snow-only physics and legacy isolation',data);
 assert.deepEqual(errors,[]);await page.close();
}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
