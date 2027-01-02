'use strict';
// Regression for the real foreground-bank renderer, no network/real router.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const assets = process.env.NF_TEST_ASSETS || path.join(__dirname, '../luci-theme-nightfall/htdocs/luci-static/nightfall');
const source = fs.readFileSync(path.join(assets, 'seasons/winter.js'), 'utf8');
const marker = 'startGallery();';
assert(source.includes(marker));
const instrumented = source.replace(marker, marker + 'window.inspectBank=()=>({floor,surfaces,top,prefs,cursorMagic,brush,held,balls});');
const close = (a,b) => assert(Math.abs(a-b) < 1e-8, `${a} != ${b}`);
const avg = a => a.reduce((x,y) => x+y,0)/a.length;
function originalDepth(width, pile) {
    return Array.from({length:Math.ceil(width/6)+1},(_,i)=>{
        const u=Math.min(1,i*6/width);
        return Math.max(0,(26+54*Math.pow(Math.abs(2*u-1),1.6)+7*Math.sin(u*17)+4*Math.sin(u*41+2))*.46*pile/150*(width<=767?.5:1));
    });
}
async function test(browser, width, height, touch) {
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',e=>errors.push(String(e)));
    await page.setContent(`<html data-darkmode="true" data-nf-bg="snow" data-nf-demo-month="12"><body class="nf-app" style="margin:0">
      <main id="maincontent" style="position:relative;z-index:1"><div class="cbi-section" style="position:fixed;left:8%;width:84%;top:160px;height:80px">Demo</div>
      <div class="cbi-section" style="position:fixed;bottom:2px;left:8%;width:max(120px,24%);height:44px;background:#224467"><span id="native-text" style="position:absolute;bottom:4px;left:5px" onclick="window.textClicked=(window.textClicked||0)+1">Port information</span></div>
      <div class="cbi-page-actions" style="position:fixed;bottom:15px;left:40%;width:20%;height:34px"><button id="native" style="width:100%;height:100%" onclick="window.clicked=(window.clicked||0)+1">Apply</button></div></main>
      <canvas id="nf-snow-canvas" width="${width}" height="${height}" style="position:fixed;inset:0;pointer-events:none;z-index:799"></canvas></body></html>`);
    await page.addScriptTag({path:path.join(assets,'seasons/landscape.js')});
    await page.addScriptTag({content:instrumented});
    await page.evaluate(({width,height})=>{
        let seed=1276347;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296};
        const cfg={density:0,pile:150,wind:30,interaction:true}, pointer={active:false,type:'mouse'};
        const extended=height+(width<768?120:0);
        const api={root:document.documentElement,width,height:extended,dpr:1,settings:()=>cfg,random:(a,b)=>(a+b)/2,clamp:(x,a,b)=>Math.max(a,Math.min(x,b)),pointer,world:true};
        Object.assign(document.documentElement.dataset,{nfWorldTime:'night',nfWorldWeather:'random',nfWorldAnimals:'off',nfWorldInteract:'on',nfWorldQuality:'normal'});
        const scene=NFScenery.winter(api,NFSeasonModules.winter(api)),ctx=document.querySelector('#nf-snow-canvas').getContext('2d');
        scene.resize(width,extended,1);
        window.addEventListener('pointermove',e=>Object.assign(pointer,{active:true,type:e.pointerType,x:e.clientX,y:e.clientY}));
        inspectBank().prefs.stars=false;inspectBank().prefs.storm=false;
        let clock=0;
        window.scene=scene;window.stepBank=(pile,animate=false,n=1,density=0,dt=1)=>{cfg.pile=pile;cfg.density=density;for(let i=0;i<n;i++){clock+=dt;scene.update(animate?dt:0,clock*1000/60,animate,pointer,cfg);}ctx.clearRect(0,0,width,height);scene.shouldDraw(true);scene.draw(ctx,width,extended,clock*1000/60,pointer,cfg);};
        window.bankState=()=>{const t=inspectBank();return {cap:t.floor.cap.slice(),cur:t.floor.cur.slice(),base:t.floor.base.slice(),cards:t.surfaces.filter(s=>s!==t.floor).map(s=>s.cap.slice()),layers:document.querySelectorAll("body > canvas").length};};
        window.alphaAt=(x,y)=>ctx.getImageData(Math.round(x),Math.round(y),1,1).data[3];
        window.groundAt=(x,y)=>{const lake=document.querySelector('#nf-winter-lake'),r=lake.getBoundingClientRect();return [...lake.getContext('2d').getImageData(Math.floor(x*lake.width/r.width),Math.floor(y*lake.height/r.height),1,1).data];};
    },{width,height});
    const states={};
    for(const pile of [25,100,150,175,200]){
        await page.evaluate(p=>stepBank(p),pile);const state=await page.evaluate(()=>bankState());states[pile]=state;
        assert.equal(state.cards.length,2);assert.equal(state.layers,2);
        assert.equal(state.cap.length,originalDepth(width,pile).length);
        if(pile<=150)state.cap.forEach((v,i)=>close(v,originalDepth(width,pile)[i]));
        if(pile===25)state.cur.forEach((v,i)=>assert(v<=Math.min(7,state.cap[i]*.33)+1e-8));else assert.deepEqual(state.cur,states[25].cur);
    }
    for(const pile of [25,100,175,200])states[pile].cards[0].forEach((v,i)=>close(v,states[150].cards[0][i]*pile/150));
    for(let i=0;i<states[200].cap.length;i++)assert(states[200].cap[i]>=states[175].cap[i]&&states[175].cap[i]>=states[150].cap[i]);
    // Exercise the real January enrichment independently of the runner's date.
    // The >150% foreground boost follows the requested slider, not the
    // climate-adjusted pile; card ledges only scale up to the 200% cap.
    await page.evaluate(()=>document.documentElement.dataset.nfDemoMonth='1');
    for(const pile of [25,100,150,175,200]){
        await page.evaluate(p=>stepBank(p),pile);
        const january=await page.evaluate(()=>bankState()),effective=Math.min(200,pile*1.18);
        const t=Math.max(0,(pile-150)/50),high=t*t*(3-2*t);
        const expected=originalDepth(width,effective).map(d=>high?Math.min(Math.max(d,height*.22),d+high*((width<=767?30:32)+d*(width<=767?2.60:1.50))):d);
        january.cap.forEach((v,i)=>close(v,expected[i]));
        january.cards.forEach((card,j)=>card.forEach((v,i)=>close(v,states[150].cards[j][i]*effective/150)));
        assert.deepEqual(january.cur,states[25].cur,'calendar switch must not deposit snow');
    }
    await page.evaluate(()=>{document.documentElement.dataset.nfDemoMonth='12';stepBank(200);});
    assert.deepEqual(await page.evaluate(()=>bankState()),states[200],'calendar switch back must restore caps without changing loose snow');
    const previousMax=originalDepth(width,200).map(d=>Math.min(Math.max(d,height*.16),d+(width<=767?12:15)+d*(width<=767?.94:.60)));
    assert(avg(states[200].cap)>=avg(previousMax)*(touch?2:1.6));
    assert(Math.max(...states[200].cap)<=height*.22+1e-8);
    // Max is a target now. Allow actual scene time to settle the layer first.
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.evaluate(()=>stepBank(200,true,2100,55,3));
    const settled=await page.evaluate(()=>bankState());assert(avg(settled.cur)>avg(settled.cap)*.95);settled.base.forEach((v,i)=>close(v,settled.cap[i]));
    await page.emulateMedia({reducedMotion:'reduce'});await page.evaluate(()=>stepBank(200));
    // The user selected the continuous foreground snow. At maximum depth it
    // must not have even-odd rectangular holes around labels or controls.
    const pixels=()=>page.evaluate(({width,height})=>{const r=document.getElementById('native').getBoundingClientRect(),t=document.getElementById('native-text').getBoundingClientRect(),p=[[width*.04,height-4],[t.left+t.width/2,t.top+t.height/2],[r.left+r.width/2,r.top+r.height/2],[width*.75,height-4]];let line=[];for(let x=2;x<width-2;x+=4)line.push(alphaAt(x,height-4));return {front:p.map(([x,y])=>alphaAt(x,y)),continuous:line.every(v=>v===255),line};},{width,height});
    const opaque=await pixels();assert.deepEqual(opaque.front,[255,255,255,255],'the bank stays continuous over the bottom of the page');assert(opaque.continuous);
    const css=await page.evaluate(()=>{let b=document.querySelector('#nf-winter-lake'),f=document.querySelector('#nf-snow-canvas'),m=document.querySelector('#maincontent');return [getComputedStyle(b).zIndex,getComputedStyle(m).zIndex,getComputedStyle(f).zIndex,getComputedStyle(b).pointerEvents,getComputedStyle(f).pointerEvents,b.offsetHeight];});
    assert.deepEqual(css,['0','1','799','none','none',height]);
    await page.emulateMedia({reducedMotion:'no-preference'});await page.evaluate(()=>stepBank(200,true,1,0));
    if(touch){await page.locator('#native').tap();await page.locator('#native-text').tap();}else{await page.locator('#native').click();await page.locator('#native-text').click();}
    assert.deepEqual(await page.evaluate(()=>[window.clicked,window.textClicked,inspectBank().balls.length,!!inspectBank().held]),[1,1,0,false]);
    // Real trusted mouse/touch on an exposed bank still creates and settles
    // a snowball, which is painted on the same foreground snow.
    const ballSpot=await page.evaluate(x=>({x,y:Math.round(inspectBank().top(inspectBank().floor,x)+12)}),width*.04);
    if(touch)await page.touchscreen.tap(ballSpot.x,ballSpot.y);else await page.mouse.click(ballSpot.x,ballSpot.y);
    await page.evaluate(()=>stepBank(200,true,100,0));
    const settledBall=await page.evaluate(()=>{const t=inspectBank(),b=t.balls[0];return b&&[b.surf===t.floor,!!t.held,b.r,alphaAt(b.x,b.y)];});
    assert(settledBall&&settledBall[0]&&!settledBall[1]&&settledBall[2]>=7&&settledBall[3]>200,'actual exposed snowball is in front');
    await page.evaluate(()=>{inspectBank().balls.length=0;});
    // At a genuine label under the high bank, movement alone sweeps the snow
    // away, without claiming native clicks or putting a ball into the card.
    if(!touch){
        const r=await page.locator('#native-text').boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;
        await page.evaluate(()=>stepBank(200,true,1,0));
        const before=await page.evaluate(x=>inspectBank().floor.cur[Math.round(x/6)],x);
        assert(before>height-y,'label begins below the drift');
        for(let i=0;i<18;i++){await page.mouse.move(x-32,y);await page.mouse.move(x+32,y,{steps:12});}
        await page.evaluate(()=>stepBank(200,true,30,0));
        const cleared=await page.evaluate(({x,y})=>({depth:inspectBank().floor.cur[Math.round(x/6)],alpha:alphaAt(x,y),balls:inspectBank().balls.length}),{x,y});
        console.log('Native card snow cleared',before.toFixed(2),'→',cleared.depth.toFixed(2),'px; label depth',height-y,'alpha',cleared.alpha);assert(cleared.depth<before*.5,'ordinary mouse movement clears a track atop a native card');assert(cleared.alpha<20,'the swept label is visible again');assert.equal(cleared.balls,0);
        await page.locator('#native-text').click();assert.equal(await page.evaluate(()=>textClicked),2);
    }
    // Dense tables do not punch any holes in the snow or require control
    // geometry reads, even when hundreds of controls are present.
    await page.emulateMedia({reducedMotion:'reduce'});await page.evaluate(()=>stepBank(200));const beforeDense=await pixels();
    await page.evaluate(()=>{const dense=document.createElement('div');dense.id='dense';dense.style.cssText='position:absolute;top:2000px';window.denseReads=0;for(let i=0;i<520;i++){const b=document.createElement('button');const read=b.getBoundingClientRect.bind(b);b.getBoundingClientRect=()=>{denseReads++;return read();};dense.appendChild(b);}document.getElementById('maincontent').appendChild(dense);stepBank(200);});
    assert.deepEqual((await pixels()).line,beforeDense.line);assert.equal(await page.evaluate(()=>denseReads),0);
    await page.evaluate(()=>{document.getElementById('dense').remove();stepBank(200);});
    assert.deepEqual((await page.evaluate(()=>bankState())).cap,states[200].cap);
    // A real snow brush on a >64 px bank must not shave it down to the old cap.
    if(!touch){
        await page.emulateMedia({reducedMotion:'no-preference'});
        await page.evaluate(()=>{inspectBank().prefs.magic=7;});
        const x=width*.04,y=await page.evaluate(x=>inspectBank().top(inspectBank().floor,x)+5,x);
        const before=await page.evaluate(x=>inspectBank().floor.cur[Math.round(x/6)],x);
        assert(before>80);
        await page.mouse.move(x,y);await page.evaluate(()=>stepBank(200,true));
        const brush=await page.evaluate(x=>{const t=inspectBank();return {effect:t.cursorMagic,marks:t.brush.length,depth:t.floor.cur[Math.round(x/6)]};},x);
        assert.equal(brush.effect,7);assert(brush.marks>0&&brush.depth>64);
    }
    await page.evaluate(()=>scene.destroy());assert.deepEqual(errors,[]);await page.close();
    console.log(`Deep bank ${width}x${height}: mean ${avg(previousMax).toFixed(2)} -> ${avg(states[200].cap).toFixed(2)}, continuous front, native control/label clicks, mouse clearing, dense tables and card ledges OK`);
}
(async()=>{
    const browser=await chromium.launch(process.env.NF_TEST_BROWSER_EXEC?{executablePath:process.env.NF_TEST_BROWSER_EXEC}:{channel:process.env.NF_CHROME_CHANNEL||undefined});
    try{await test(browser,1739,920,false);await test(browser,390,844,true);}finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
