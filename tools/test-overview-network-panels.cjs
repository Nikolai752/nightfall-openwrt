'use strict';
// The real personalization presets, Overview controller, DOM and built CSS.
// Only source telemetry is fictional. No live credentials, devices or requests.
const {lab,errors,studioFixture}=require('./test-overview-studio.cjs');
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const engine=process.env.NF_TEST_ENGINE||'chromium',before=process.env.NF_PANELS_BEFORE==='1',dir=process.env.NF_PANELS_CAPTURE;
const clock=Date.UTC(2027,0,1,12)/1000,parts=[527,174,85,61,55,42,38,18];
const baseRows=Array.from({length:61},(_,i)=>[clock-600+10*i,31,53,42,i===59?null:i===1?0:Math.round((2+2*Math.sin(i/4)**2+i/30)*1e6),Math.round((.49+.4*Math.sin(i/3))*1e6),0,i===59||i>=22&&i<=27?null:i===1?0:17+Math.round(9*Math.cos(i/6)),0,3]);
function devices(amounts=parts){const leases=amounts.map((_,i)=>['192.0.2.'+(110+i),'02:00:00:01:00:'+String(i+10),'Демо '+String.fromCharCode(65+i)]);return {now:clock,ts:clock,info:{},leases,neigh:leases.map(r=>[r[0],r[1],'REACHABLE']),rate:leases.map((r,i)=>[r[0],300+i,100]),day:leases.map((r,i)=>[r[0],amounts[i]*1024*1024,0])}}
studioFixture.panelDevices=devices();
studioFixture.panelHistory={now:clock,info:{mode:'full',step:10,started:clock-6000},rows:baseRows};
const tick=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const select=p=>p.evaluate(()=>{const q=s=>document.querySelector(s);q('.nf-pers-main').click();q('.nf-pop.open button[data-t="theme"]').click();const bs=[...q('.nf-pop.open .nf-presets[aria-label="Стиль"]').children];window.__panelPresets=bs;q('.nf-pop.open .nf-pop-x').click();return bs.length});
async function open(p,i,tone){await p.evaluate(({i,tone})=>{window.__panelPresets[i].click();Nightfall.set('mode',tone);Nightfall.set('ovClientsView','share');Nightfall.set('ovCompareNet',true);const fold=document.querySelector('.nf-top .cbi-title');if(fold?.getAttribute('aria-expanded')==='false')fold.click();const b=document.querySelector('.nf-chart-compare-toggle');if(b.getAttribute('aria-expanded')!=='true')b.click();},{i,tone});await p.locator('.nf-chart-net-svg').waitFor({state:'attached'});await p.locator('.nf-top-share-key').waitFor({state:'attached'});await tick(p);}
async function visual(p){return p.evaluate(()=>{
 const q=s=>document.querySelector(s), b=e=>e.getBoundingClientRect(),c=e=>getComputedStyle(e),size=e=>[b(e).width,b(e).height], visible=e=>c(e).display!=='none'&&b(e).width>0;
 const share=q('.nf-top-share'),track=q('.nf-top-share-map'),pane=q('.nf-chart-net-compare'),axis=q('.nf-net-axis'),mark=q('.nf-net-times'),svg0=q('.nf-chart-net-svg'),values=q('.nf-chart-compare-values'),kr=q('.nf-top-share-key'),svgLabel=svg0.querySelector('text');
 const segment=[...track.children].map(e=>{const s=e.firstElementChild;return {w:b(e).width,width:Number.parseFloat(e.style.flexBasis),label:s.textContent,visible:visible(s),fits:b(s).left>=b(e).left-.6&&b(s).right<=b(e).right+.6}});
 const slider=pane.querySelector('input[type=range]');const layoutOK=!mark||(b(mark).top>=b(svg0.querySelectorAll('.nf-net-plot')[1]).bottom-.5&&b(slider).top>=b(mark).bottom+1);const plots=[...svg0.querySelectorAll('.nf-net-plot')],cur=[...svg0.querySelectorAll('.nf-chart-zero')];
 const ink=[...svg0.querySelectorAll('path.l')].map(e=>[c(e).stroke,e.getAttribute('d')]);
 return {name:Nightfall.prefs().preset,root:document.documentElement.dataset.nfStyle,glass:Nightfall.prefs().glass,androidGlass:Nightfall.prefs().materialMode&&Nightfall.prefs().materialGlass,
  layoutOK,shareBg:c(share).backgroundColor,shareBlur:c(share).backdropFilter||'none',names:[...kr.querySelectorAll('b')].map(e=>e.textContent),pct:[...kr.querySelectorAll('small')].map(e=>e.textContent),keyBounds:[...kr.children].every(e=>b(e).left>=b(kr).left-.6&&b(e).right<=b(kr).right+.6),
  overflow:[share,pane,values,track,kr].map(e=>e.scrollWidth-e.clientWidth),segment,aria:track.getAttribute('aria-label'),values:[...values.querySelectorAll('b')].map(e=>e.textContent),
  matrix:svgLabel?[svgLabel.getScreenCTM().a,svgLabel.getScreenCTM().d]:null,axis:axis?[...axis.children].map(e=>({label:e.textContent,font:c(e).fontSize,transform:c(e).transform,wrap:e.scrollWidth-e.clientWidth})):[],times:mark?[...mark.children].map(e=>e.textContent):[],axes:[...svg0.querySelectorAll('.nf-net-lane-title')].map(e=>e.textContent),plots:plots.map(e=>[b(e).left,b(e).right]),ink,cur:cur.map(e=>e.getAttribute('x1')),bg:c(pane).backgroundColor,blur:c(pane).backdropFilter||c(pane).webkitBackdropFilter||'none',
  styles:[c(pane).color,c(share).color],bounds:[size(pane),size(share)],full:document.documentElement.scrollWidth-innerWidth};
 });}
async function capture(p,name,tone,w){if(!dir||engine!=='chromium'||name!=='glass'||tone!=='dark'||![390,1450].includes(w))return;
 for(const [suffix,selector] of [['speed','.nf-chart-net-compare'],['share','.nf-top-share']]){const e=p.locator(selector);await e.evaluate(el=>el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));await tick(p);await e.screenshot({path:path.join(dir,[before?'before':'after',suffix,w].join('-')+'.png'),animations:'disabled'});}}
(async()=>{
 const options=engine==='chromium'?{args:['--disable-gpu','--renderer-process-limit=2'],...(process.env.NF_TEST_BROWSER_EXEC?{executablePath:process.env.NF_TEST_BROWSER_EXEC}:{})}:{};
 const browser=await (engine==='webkit'?webkit:chromium).launch(options);if(dir)fs.mkdirSync(dir,{recursive:true});
 try {
 let n=0,hidden=0,visible=0,oldDistortion=0,oldClips=0,oldNoPing=0;
 const presetIds=new Set();
 const widths=(process.env.NF_PANELS_WIDTHS||'320,390,1450').split(',').map(Number);
 for(const w of widths){
  const p=await lab(browser,'overview',{width:w,height:w<700?844:980});
  try {
   // CSS fixes alone must not change any synthetic history or device counts.
   await p.emulateMedia({reducedMotion:'reduce'});const count=await select(p);assert.equal(count,33);
   const ids=before||process.env.NF_PANELS_SMOKE?[1]:Array.from({length:count},(_,i)=>i);
   for(const i of ids)for(const tone of ['light','dark']){
    await open(p,i,tone);const a=await visual(p),ctx=[engine,a.name,tone,w].join(' ');assert(a.name,ctx+' real preset identity');presetIds.add(a.name);
    assert.deepEqual(a.names,parts.map((_,i)=>'Демо '+String.fromCharCode(65+i)),ctx+' sorted, complete devices');
    assert.deepEqual(a.pct,parts.map(v=>(v/10).toLocaleString('ru-RU',{maximumFractionDigits:1})+'%'),ctx+' shares');
    assert(a.segment.every((s,i)=>Math.abs(s.width-parts[i]/10)<.0002),ctx+' shares preserved in strip');
    assert(a.aria.includes('Демо H')&&a.aria.includes('1,8%'));assert.equal(a.values.at(-1),String(baseRows.at(-1)[7])+' мс');
    if(before){if(a.ink[2]?.[0]==='none')oldNoPing++;if(a.matrix&&Math.abs(a.matrix[0]/a.matrix[1]-1)>.05)oldDistortion++;oldClips+=a.segment.filter(s=>s.visible&&!s.fits).length;}
    else {
     assert(a.shareBg==='rgba(0, 0, 0, 0)'&&a.shareBlur==='none',ctx+' only outer ranking has a surface');
     assert(a.keyBounds&&a.overflow.every(v=>v<=1),ctx+' no clipped panel/legend/stat: '+a.overflow);
     assert(a.segment.every(s=>!s.visible||s.fits),ctx+' no clipped in-strip labels');
     hidden+=a.segment.filter(s=>!s.visible).length;visible+=a.segment.filter(s=>s.visible).length;
     assert.deepEqual(a.axes,['WAN · Мбит/с','Пинг · мс']);assert(a.axis.length===3&&a.matrix===null&&a.axis.every(x=>x.transform==='none'&&parseFloat(x.font)>=11&&x.wrap<=1),ctx+' legible untransformed axis labels');
     assert(a.layoutOK,ctx+' timestamp labels below ping plot and above slider');assert.equal(a.plots.length,2);assert(Math.abs(a.plots[0][0]-a.plots[1][0])<.6&&Math.abs(a.plots[0][1]-a.plots[1][1])<.6);assert.equal(a.times.length,3);assert.equal(a.cur[0],a.cur[1]);
     assert(a.ink.length===3&&a.ink.every(([color,d])=>color&&color!=='none'&&d.length>5&&!/NaN|Infinity/.test(d)),ctx+' three visible series');
     assert(a.ink[2][1].split('M').length>=4,ctx+' gaps in ping are not connected');
     const useGlass=(a.root==='glass'||a.androidGlass)&&a.glass==='on';
     assert(useGlass?a.blur!=='none':a.blur==='none',ctx+' correct card material: '+a.blur);
    }
    await capture(p,a.name,tone,w);n++;
   }
   if(!before){
    const sl=p.locator('.nf-chart-net-compare input[type=range]');await sl.focus();await p.keyboard.press('End');await p.keyboard.press('ArrowLeft');const missing=await visual(p);assert.equal(missing.values[1],'—');assert.equal(missing.values[3],'—');
    await p.keyboard.press('Home');await p.keyboard.press('ArrowRight');const zero=await visual(p);assert.match(zero.values[1],/^0\s/);assert.equal(zero.values[3],'0 мс');assert.match(await sl.getAttribute('aria-valuetext'),/Пинг: 0 мс/);
    const close=p.locator('.nf-chart-net-compare .nf-chart-analysis-head button');
    // No ping at all and no sample cadence: one independent observation per
    // valid time, and no fabricated baseline/bridge through missing packets.
    const save=studioFixture.panelHistory;studioFixture.panelHistory={now:clock,info:{},rows:baseRows.map(r=>r.map((v,k)=>k===7?null:v))};
    await close.click();await p.locator('.nf-chart-compare-toggle').click();await p.locator('.nf-net-empty').waitFor();
    assert.equal(await p.locator('.nf-net-empty').innerText(),'Нет данных');
    const absent=await visual(p);assert.equal(absent.ink[2][1],'');assert.equal(absent.values[3],'—');assert(!absent.ink[0][1].includes('L')&&absent.ink[0][1].includes('h0'));
    studioFixture.panelHistory=save;await close.click();assert(await p.locator('.nf-chart-compare-toggle').evaluate(e=>e===document.activeElement));await p.evaluate(()=>{Nightfall.set('ovClientsView','bars');Nightfall.set('ovCompareNet',false)});assert.equal(await p.locator('.nf-top-share').count(),0);assert(!(await p.locator('.nf-chart-net-compare').isVisible()));
   }
  }finally{await p.close()}
 }
 assert.deepEqual(errors,[]);if(before){assert(oldDistortion>0&&oldNoPing>0);console.log('BEFORE',engine,n,'cells; distorted text',oldDistortion,'clipped labels',oldClips,'missing ping stroke',oldNoPing)}else{assert(hidden>0&&visible>0);if(!process.env.NF_PANELS_SMOKE)assert.equal(presetIds.size,33);console.log('PASS',engine,browser.version(),presetIds.size,'unique presets /',n,'preset/tone/width cells:',visible,'intact in-strip labels;',hidden,'narrow duplicates omitted, every exact share in legend; keyboard, fallback and data checks passed');}
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exit(1)});
