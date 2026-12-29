'use strict';
// Actual Winter Blue update loop, elapsed scene-time deposition, no network.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const assets=process.env.NF_TEST_ASSETS||path.join(__dirname,'../luci-theme-nightfall/htdocs/luci-static/nightfall');
const src=fs.readFileSync(path.join(assets,'seasons/winter.js'),'utf8'),mark='startGallery();';assert(src.includes(mark));
const instrumented=src.replace(mark,mark+'window.inspectGrowth=()=>({floor,surfaces,top,dig,bank,growFloor:typeof growFloor==="function"?growFloor:null,prefs,flakes});');
const avg=a=>a.reduce((x,y)=>x+y,0)/a.length, close=(a,b,tol=1e-7)=>assert(Math.abs(a-b)<tol,`${a} != ${b}`);
const nearArray=(a,b,tol=1e-7)=>{assert.equal(a.length,b.length);a.forEach((v,i)=>close(v,b[i],tol));};
async function fixture(browser,width,height,pile){
    const page=await browser.newPage({viewport:{width,height},hasTouch:width<600});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
    await page.setContent(`<html data-darkmode="true" data-nf-bg="snow"><body class="nf-app" style="margin:0"><main id="maincontent"><div class="cbi-section" style="position:fixed;left:8%;width:84%;top:160px;height:80px">Demo</div></main><canvas id="nf-snow-canvas" width="${width}" height="${height}" style="position:fixed;inset:0;pointer-events:none"></canvas></body></html>`);
    await page.addScriptTag({content:instrumented});
    await page.evaluate(({width,height,pile})=>{
        const cfg={density:55,pile,wind:30,interaction:true},pointer={active:false,type:'mouse'};
        const climate={night:1,dark:true,month:12,animals:false,actual:'',mode:'random',snow:true,wind:0,t:0,gust:0,perch(){}};
        const api={root:document.documentElement,width,height,dpr:1,settings:()=>cfg,random:(a,b)=>(a+b)/2,clamp:(x,a,b)=>Math.max(a,Math.min(x,b)),pointer,world:true,climate};
        let scene=NFSeasonModules.winter(api),clock=0;window.scene=scene;window.cfg=cfg;window.api=api;
        const disable=()=>{const p=inspectGrowth().prefs;p.stars=false;p.storm=false;};disable();
        window.stepGrowth=(seconds,dt=2,animate=true)=>{let n=Math.round(seconds*60/dt);if(!n){scene.update(0,clock*1000/60,false,pointer,cfg);return;}if(animate)scene.update(0,clock*1000/60,true,pointer,cfg);for(let i=0;i<n;i++){clock+=dt;scene.update(Math.min(dt,2.5),clock*1000/60,animate,pointer,cfg);}};
        window.jumpGrowth=seconds=>{clock+=seconds*60;scene.update(2.5,clock*1000/60,true,pointer,cfg);};
        window.growthState=()=>{const t=inspectGrowth(),f=t.floor,card=t.surfaces.find(s=>s!==f);return {cap:f.cap.slice(),cur:f.cur.slice(),base:(f.base||[]).slice(),seed:(f.seed||[]).slice(),card:card.cur.slice(),cardCap:card.cap.slice(),flakes:t.flakes.length,w:f.w};};
        window.restartGrowth=()=>{scene.destroy();scene=NFSeasonModules.winter(api);window.scene=scene;disable();stepGrowth(0);};
        stepGrowth(0);
    },{width,height,pile});
    return {page,errors,state:()=>page.evaluate(()=>growthState()),step:(seconds,dt=2,animate=true)=>page.evaluate(({seconds,dt,animate})=>stepGrowth(seconds,dt,animate),{seconds,dt,animate}),close:async()=>{await page.evaluate(()=>scene.destroy());assert.deepEqual(errors,[]);await page.close();}};
}
async function cadence(browser,pile,dt){
    const f=await fixture(browser,390,844,pile);try{
        const start=await f.state(),seconds=pile===100?30:95;
        assert(Math.max(...start.cur)<=7);assert(avg(start.cur)<=avg(start.cap)*.33+1e-8);assert(avg(start.cur)<avg(start.cap));nearArray(start.cur,start.seed);nearArray(start.base,start.seed);nearArray(start.card,start.cardCap);
        const half=pile===100?15:45;await f.step(half,dt);const mid=await f.state();
        mid.base.forEach((v,i)=>close(v,start.seed[i]+(start.cap[i]-start.seed[i])*half/seconds));
        await f.step(seconds-half,dt);const end=await f.state();nearArray(end.base,end.cap);assert(avg(end.cur)>avg(end.cap)*.95,`visible final ${avg(end.cur)}/${avg(end.cap)}`);
        console.log(`${pile}% ${60/dt}fps: initial ${avg(start.cur).toFixed(2)}, ${half}s ${avg(mid.cur).toFixed(2)}, ${seconds}s ${avg(end.cur).toFixed(2)}/${avg(end.cap).toFixed(2)} px`);
        return {start,mid,end};
    }finally{await f.close();}
}
async function changes(browser){
    const f=await fixture(browser,1280,820,200);try{
        const initial=await f.state();await f.page.evaluate(()=>{cfg.density=0;inspectGrowth().growFloor(480,0);});nearArray((await f.state()).cur,initial.cur);await f.step(8);const zero=await f.state();nearArray(zero.base,initial.base);assert.equal(zero.flakes,0); // physical card slides may redistribute old snow
        // Clear / actual rain: intensity >0 but no snowfall. Cards cannot refill.
        for(const weather of [{mode:'clear',actual:''},{mode:'real',actual:'rain'}]){
            const old=await f.page.evaluate(weather=>{cfg.density=55;api.climate.mode=weather.mode;api.climate.actual=weather.actual;api.climate.snow=false;const t=inspectGrowth(),card=t.surfaces.find(s=>s!==t.floor);card.cur.fill(0);return growthState();},weather);
            await f.step(3);const now=await f.state();nearArray(now.base,old.base);assert.equal(now.flakes,0);nearArray(now.card,old.card);
        }
        await f.page.evaluate(()=>{api.climate.mode='random';api.climate.actual='';api.climate.snow=true;});await f.step(20);const moving=await f.state();assert(avg(moving.base)>avg(initial.base));
        await f.page.evaluate(()=>jumpGrowth(300));const resumed=await f.state();assert(avg(resumed.base)-avg(moving.base)<.1,'hidden gap must not catch up');
        // Motion pause must freeze all natural accumulation.
        await f.page.emulateMedia({reducedMotion:'reduce'});const paused=await f.state();await f.step(8,3,false);nearArray((await f.state()).base,paused.base);await f.page.emulateMedia({reducedMotion:'no-preference'});
        // Finish a layer with actual time, place a mound and a track via real helpers.
        await f.step(76,3);const done=await f.state();nearArray(done.base,done.cap);
        const marked=await f.page.evaluate(()=>{const t=inspectGrowth(),f=t.floor,x=f.w*.18;t.dig(f,x,t.top(f,x)+5,15);t.bank(f,f.w*.78,60);return growthState();});
        assert(marked.cur.some((v,i)=>v<marked.base[i]-8));assert(marked.cur.some((v,i)=>v>marked.base[i]+1));
        // Same viewport: lowering and increasing cap do not replace physical cells.
        await f.page.evaluate(()=>{cfg.pile=100;stepGrowth(0);});const lowered=await f.state();nearArray(lowered.cur,marked.cur);nearArray(lowered.base,marked.base);assert(avg(lowered.cap)<avg(lowered.cur));
        const trimmed=await f.page.evaluate(()=>{inspectGrowth().growFloor(60,0);return growthState();});
        trimmed.base.forEach((v,i)=>{const melt=lowered.base[i]-v;assert(melt>=0&&melt<=2.4+1e-8);close(trimmed.cur[i],Math.max(0,lowered.cur[i]-melt));});
        await f.page.evaluate(()=>{cfg.pile=200;stepGrowth(0);});const raised=await f.state();nearArray(raised.cur,trimmed.cur);nearArray(raised.base,trimmed.base);
        // Resize interpolates the existing physical field; it does not reseed or scale by cap ratio.
        await f.page.setViewportSize({width:844,height:390});await f.page.evaluate(()=>{api.width=844;api.height=390;scene.resize(844,390,1);stepGrowth(0);});const resized=await f.state();
        const interpolate=(a,i,n)=>{const j=i*(a.length-1)/(n-1),lo=Math.floor(j),hi=Math.min(a.length-1,lo+1);return a[lo]*(1-j+lo)+a[hi]*(j-lo);};
        nearArray(resized.cur,resized.cur.map((_,i)=>interpolate(raised.cur,i,resized.cur.length)));nearArray(resized.base,resized.base.map((_,i)=>interpolate(raised.base,i,resized.base.length)));assert(Math.max(...resized.cap)<=390*.22+1e-8);
        // A newly mounted/reloaded winter scene starts thin again, not from stale RAM.
        await f.page.evaluate(()=>restartGrowth());const reloaded=await f.state();assert(Math.max(...reloaded.cur)<=7);nearArray(reloaded.cur,reloaded.seed);assert(avg(reloaded.cur)<avg(resized.cur));
        console.log('Growth: density=0, clear/rain, reduced motion, mound/track, slider, resize and remount OK');
    }finally{await f.close();}
}
(async()=>{const browser=await chromium.launch(process.env.NF_TEST_BROWSER_EXEC?{executablePath:process.env.NF_TEST_BROWSER_EXEC}:{channel:process.env.NF_CHROME_CHANNEL||undefined});try{for(const pile of [100,200])for(const dt of [1,2,3])await cadence(browser,pile,dt);await changes(browser);}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
