const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
fs.mkdirSync(path.join(__dirname,'out'),{recursive:true});
const source=fs.readFileSync(path.join(__dirname,'../luci-theme-nightfall/htdocs/luci-static/nightfall/seasons/winter.js'),'utf8');
(async()=>{
 const browser=await chromium.launch();
 try{
  for(const mobile of [false,true]){
   const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1100,height:740}});
   const errors=[];page.on('pageerror',e=>errors.push(String(e)));
   await page.route('http://winter.test/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html data-darkmode="true" data-nf-bg="snow"><body class="nf-app" style="background:#102943;color:#efefff;font:16px system-ui"><canvas id="nf-snow-canvas" style="position:fixed;inset:0;pointer-events:none"></canvas><div class="nf-snow-settings" style="position:relative;max-width:570px;margin:auto;padding:20px;background:#1a324b;border-radius:20px"></div></body></html>'}));
   await page.goto('http://winter.test/');
   await page.addStyleTag({path:path.join(__dirname,'../luci-theme-nightfall/htdocs/luci-static/nightfall/cascade.css')});
   await page.evaluate(()=>localStorage.setItem('nightfall.winter.blue.v11',JSON.stringify({mode:84,favs:[4,84],styles:{84:[19,5,5,3]},fall9:7,lights:true,gifts:true,hue:2,village:true,inventory:[3,7],react:true})));
   await page.addScriptTag({content:source.replace('startGallery();','startGallery();window.inspectLite=()=>({prefs,balls,flakes,visitor,crashes,floor,peek,ambientEvent,ambientNext,ambientTick});window.testAmbient=(i,t)=>{ambientEvent={i,t};};')});
   await page.evaluate(()=>{
    let cfg={density:55,pile:150,wind:30,interaction:true},canvas=document.querySelector('#nf-snow-canvas');canvas.width=innerWidth;canvas.height=innerHeight;
    let api={root:document.documentElement,width:innerWidth,height:innerHeight,dpr:1,settings:()=>cfg,random:(a,b)=>(a+b)/2,clamp:(x,a,b)=>Math.max(a,Math.min(x,b)),world:{},climate:{night:1,dark:true,month:12,animals:true,actual:'',mode:'auto',snow:true,wind:0,t:0,gust:0,perch(){}}};
    window.scene=NFSeasonModules.winter(api);window.api=api;
    for(let i=0;i<300;i++)scene.update(1,i*1000/60,true,{active:false},cfg);
    scene.draw(canvas.getContext('2d'));
   });
   assert.equal(await page.locator('canvas').count(),1);
   assert.equal(await page.locator('.nfw-fall-effect').inputValue(),'7');
   assert.equal(await page.locator('.nfw-garland').isChecked(),true);
   assert.equal(await page.locator('.nfw-aurora-hue').inputValue(),'2');
   assert.equal(await page.evaluate(()=>Object.hasOwn(inspectLite().prefs,"village")),false);
   assert.ok(await page.evaluate(()=>inspectLite().visitor));
   assert.equal(await page.evaluate(()=>inspectLite().ambientNext),0);
   await page.getByLabel('Случайные события',{exact:true}).check();
   const event=await page.evaluate(()=>{
    let cfg={density:0,pile:150,wind:30,interaction:true};let oldRandom=Math.random;Math.random=()=>0;
    try{for(let i=0;i<5302;i++)scene.update(1,i*1000/60,true,{active:false},cfg);scene.draw(document.querySelector('#nf-snow-canvas').getContext('2d'));return inspectLite().ambientEvent.i;}finally{Math.random=oldRandom;}
   });assert.equal(event,1);
   await page.evaluate(()=>{let ctx=document.querySelector('#nf-snow-canvas').getContext('2d');for(let i of [1,2,4,5,6,8]){testAmbient(i,160);scene.draw(ctx);}});
   await page.evaluate(()=>{api.climate.animals=false;testAmbient(4,160);scene.update(1,1,true,{active:false},{density:0,pile:150,wind:30,interaction:true});});
   assert.equal(await page.evaluate(()=>inspectLite().ambientEvent),null);
   await page.evaluate(()=>{api.climate.animals=true;testAmbient(5,160);});
   await page.getByLabel('Случайные события',{exact:true}).uncheck();
   assert.equal(await page.evaluate(()=>inspectLite().ambientEvent),null);
   assert.equal(await page.evaluate(()=>api.auroraHue),2);
   await page.locator('.nfw-fall-effect').selectOption('2');
   await page.locator('.nfw-garland').uncheck();
   await page.locator('.nfw-open').click();
   assert.equal(await page.locator('.nfw-dlg .v5nav button').count(),2);
   assert.equal(await page.locator('.nfw-dlg .nfw-item').count(),85);
   assert.equal(await page.locator('.v5heart[aria-pressed=true]').count(),2);
   await page.screenshot({path:path.join(__dirname,'out/winter-lite-gallery-'+(mobile?'mobile':'desktop')+'.png')});
   await page.locator('.nfw-dlg').getByRole('button',{name:'Конструктор',exact:true}).click();
   assert.equal(await page.locator('.nfw-dlg .v5picker').inputValue(),'84');
   assert.equal(await page.locator('.v5strip').count(),4);
   await page.locator('.v5strip').first().locator('button').first().click();
   await page.locator('.v5save').click();
   assert.equal(await page.locator('.nfw-dlg[open]').count(),0);
   let saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('nightfall.winter.blue.v11')));
   assert.deepEqual(saved.styles['84'],[0,5,5,3]);assert.equal(saved.lights,false);assert.equal(saved.fall9,2);
   assert.deepEqual(saved.inventory,[3,7]);assert.equal(saved.gifts,true);assert.equal(saved.village,true);assert.equal(saved.react,true);
   await page.screenshot({path:path.join(__dirname,'out/winter-lite-settings-'+(mobile?'mobile':'desktop')+'.png')});
   await page.evaluate(()=>scene.destroy());
   assert.equal(await page.locator('.nfw-row').count(),0);
   assert.deepEqual(errors,[]);
   console.log('PASS',mobile?'mobile':'desktop');
   await page.close();
  }
  const login=await browser.newPage({viewport:{width:390,height:844}});
  await login.route('http://winter.test/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html data-darkmode="true" data-nf-login-season="winter"><body class="nf-blank"><canvas id="nf-snow-canvas" width="390" height="844"></canvas></body></html>'}));
  await login.goto('http://winter.test/');
  await login.addStyleTag({path:path.join(__dirname,'../luci-theme-nightfall/htdocs/luci-static/nightfall/cascade.css')});
  await login.evaluate(()=>localStorage.setItem('nightfall.winter.blue.v10',JSON.stringify({mode:12,favs:[12],styles:{12:[4,3,2,1]},lights:true,fall9:4,inventory:[1]})));
  await login.addScriptTag({content:source});
  await login.evaluate(()=>{let cfg={density:45,pile:150,wind:30,interaction:true},api={root:document.documentElement,width:390,height:844,dpr:1,settings:()=>cfg,random:(a,b)=>(a+b)/2,clamp:(x,a,b)=>Math.max(a,Math.min(x,b))};window.scene=NFSeasonModules.winter(api);scene.update(1,1,true,{active:false},cfg);scene.draw(document.querySelector('#nf-snow-canvas').getContext('2d'));});
  const gear=login.locator('.nfw-login .nfw-open');
  await gear.click();assert.equal(await login.locator('.nfw-item[aria-pressed=true]').count(),1);
  assert.equal(await login.locator('.nfw-fall-effect').inputValue(),'4');
  await login.locator('.nfw-fall-effect').selectOption('6');
  await login.keyboard.press('Escape');
  assert.equal(await login.locator('.nfw-dlg[open]').count(),0);
  assert.equal(await gear.evaluate(el=>document.activeElement===el),true);
  const old=await login.evaluate(()=>JSON.parse(localStorage.getItem('nightfall.winter.blue.v10')));
  const newer=await login.evaluate(()=>JSON.parse(localStorage.getItem('nightfall.winter.blue.v11')));
  assert.equal(old.fall9,4);assert.equal(newer.fall9,6);assert.deepEqual(newer.inventory,[1]);assert.deepEqual(newer.styles['12'],[4,3,2,1]);
  await login.evaluate(()=>scene.destroy());
  assert.equal(await login.locator('canvas').count(),1);
  console.log('PASS login and v10 migration');
  await login.close();
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
