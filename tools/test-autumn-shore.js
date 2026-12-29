'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const assets=process.env.NF_TEST_ASSETS||path.resolve(__dirname,'../luci-theme-nightfall/htdocs/luci-static/nightfall');
(async()=>{const browser=await chromium.launch({channel:process.env.NF_CHROME_CHANNEL||undefined,executablePath:process.env.NF_CHROME_EXECUTABLE||undefined});try{
 for(const dark of [false,true]){
  const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.route('http://scene.test/**',r=>{
   const file=new URL(r.request().url()).pathname.slice(1);
   if(!file)return r.fulfill({contentType:'text/html',body:`<!doctype html><html data-darkmode="${dark}" data-nf-theme="${dark?'dark':'light'}" data-nf-bg="leaves" data-nf-world-time="${dark?'night':'day'}" data-nf-world-quality="auto" data-nf-world-animals="off" data-nf-world-interact="on"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/cascade.css"><script defer src="/seasons/loader.js"></script><body class="nf-app"><div id="maincontent"></div></body></html>`});
   if(!/^(?:cascade\.css|season-core\.js|seasons\/[a-z-]+\.js)$/.test(file))return r.abort();
   const p=path.join(assets,file);
   if(file==='seasons/landscape.js')return r.fulfill({contentType:'application/javascript',body:fs.readFileSync(p,'utf8')+`\nwindow.__groveRoots=[];(function(){const old=NFScenery.groveTree;NFScenery.groveTree=function(c,s,x,y,r,side){window.__groveRoots.push({w:s.w,h:s.h,scale:s.scale,x,y,r,bank:c.getTransform().a<0?1:0});return old.apply(this,arguments);};})();`});
   return r.fulfill({path:p});
  });
  await page.goto('http://scene.test');
  for(const [w,h] of [[1440,900],[390,844],[844,390],[280,500],[1920,1080]]){
   await page.evaluate(()=>window.__groveRoots&& (window.__groveRoots.length=0));
   await page.setViewportSize({width:w,height:h});
   // On first iteration the dimensions may already match. Force a palette update.
   await page.evaluate(()=>{window.dispatchEvent(new Event('resize'));document.dispatchEvent(new Event('nf-prefs'));});
   await page.waitForFunction(({w,h})=>window.__groveRoots?.filter(p=>p.w===w&&p.h===h).length>=16,{w,h},{timeout:5000});
   let roots=await page.evaluate(({w,h})=>window.__groveRoots.filter(p=>p.w===w&&p.h===h).slice(-16),{w,h});
   assert.equal(roots.length,16);assert.equal(roots.filter(p=>p.bank===0).length,8);
   for(const p of roots){
    const span=w*(p.bank?.32:.47),rise=h*(p.bank?.13:.2),rootEnd=p.x+8*p.r*.021;
    assert(rootEnd<span,'grove stays inside the lateral bank span');
    const surface=h-rise*Math.pow(1-rootEnd/span,1.65);
    assert(p.y>=surface+Math.min(1,p.scale),`floating autumn root: bank=${p.bank}, ${w}x${h}, local x=${p.x}, root ${p.y.toFixed(2)} / shore ${surface.toFixed(2)}`);
    assert(p.y<h,'root visible inside viewport');
   }
   console.log(`PASS all 16 autumn roots ${dark?'night':'day'} ${w}x${h}`);
  }
  assert.deepEqual(errors,[]);await page.close();
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
