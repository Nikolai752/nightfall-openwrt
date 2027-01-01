'use strict';
// A real Glass card over two high-contrast backgrounds. The three controls
// have different meanings: theme density, explicit surface opacity, and the
// OS accessibility preference. A list has exactly one such surface.
const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');
const { PNG } = require('playwright-core/lib/utilsBundle');
const { lab, errors } = require('./test-overview-studio.cjs');
const engine = process.env.NF_TEST_ENGINE || 'chromium';
const forms = [['stock','trends'], ['oval','instruments'], ['stock','list']];
const glassPresets = ['Liquid Glass','Android 17 Glass'];
const frame = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
async function selectPreset(page,title) {
 await page.evaluate(title => {
  document.querySelector('.nf-pers-main').click();
  [...document.querySelectorAll('.nf-presets button')].find(e => e.textContent.trim() === title).click();
  document.querySelector('.nf-pop.open .nf-pop-x').click();
 },title);
 await frame(page);
}
async function configure(page,mode,form,face,alpha) {
 await page.evaluate(o => { for (const [k,v] of Object.entries(o)) Nightfall.set(k,v); },{mode,ovTileForm:form,ovTileFace:face,ovTilePhoneFace:'same',uiCardAlpha:alpha,motion:false,ovGroup:false});
 await page.waitForFunction(([form,face]) => { const g=document.querySelector('.nf-live-grid'); return (g.dataset.nfForm || 'stock')===form && (g.dataset.nfFace || 'trends')===face; },[form,face]);
 await frame(page);
}
async function sample(page,bg) {
 const tile=page.locator('.nf-live-grid [data-tile=cpu]');
 await page.locator('.nf-live').evaluate((e,bg) => e.style.setProperty('background',bg,'important'),bg);
 await frame(page);
 const im=PNG.sync.read(await tile.screenshot({animations:'disabled'})),i=((im.height>>1)*im.width+(im.width>>1))*4;
 return [...im.data.subarray(i,i+3)];
}
async function delta(page) { const a=await sample(page,'#184c96'),b=await sample(page,'#ee7f24'); return Math.max(...a.map((v,i)=>Math.abs(v-b[i]))); }
(async () => {
 const opts=engine==='chromium'?{args:['--disable-gpu','--renderer-process-limit=2']}:{};
 if(engine==='chromium' && process.env.NF_TEST_BROWSER_EXEC)opts.executablePath=process.env.NF_TEST_BROWSER_EXEC;
 const browser=await (engine==='chromium'?chromium:webkit).launch(opts);
 try {
  const page=await lab(browser,'overview',{width:1450,height:940});
  await page.waitForFunction(()=>document.querySelector('[data-tile=wan] .nf-wan-number'));
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addStyleTag({content:'*,*::before,*::after{transition:none!important;animation-duration:0s!important}.nf-tile>:not(.nf-tile-contour){visibility:hidden!important}'});
  let optics=0,accessibility=0;
  // The chosen 100% card opacity is solid. Returning to the theme default
  // returns actual transparency; opaque Android Material stays opaque.
  for(const name of [...glassPresets,'Android · Material']){
   await selectPreset(page,name);
   for(const [form,face] of forms)for(const alpha of [100,70,0]){
    await configure(page,'light',form,face,alpha);
    const d=await delta(page),solid=alpha===100||name==='Android · Material';
    assert(solid?d<=4:d>=24,`${name}/${form}/${face}/${alpha} wrong backdrop delta ${d}`);optics++;
   }
  }
  // Chromium supports direct emulation of this OS preference. Do not count
  // a simulated WebKit test as native or assume WebKit exposes that switch.
  if(engine==='chromium'){
   const session=await page.context().newCDPSession(page);
   await session.send('Emulation.setEmulatedMedia',{media:'screen',features:[{name:'prefers-reduced-transparency',value:'reduce'}]});
   assert(await page.evaluate(()=>matchMedia('(prefers-reduced-transparency:reduce)').matches));
   for(const name of glassPresets){
    await selectPreset(page,name);
    for(const mode of ['light','dark'])for(const [form,face] of forms)for(const alpha of [0,70]){
     await configure(page,mode,form,face,alpha);
     const why=`${name}/${mode}/${form}/${face}/${alpha}`;
     // Wait for real CSS transitions/poll re-renders to settle, not an
     // arbitrary timeout. The same candidate must work on stock and shapes.
     await page.waitForFunction(face=>{
      const test=(e,wanted)=>{const s=getComputedStyle(e),c=document.createElement('canvas').getContext('2d');c.fillStyle=s.backgroundColor;c.fillRect(0,0,1,1);return c.getImageData(0,0,1,1).data[3]===wanted && (s.backdropFilter||s.webkitBackdropFilter)==='none';};
      const cpu=document.querySelector('[data-tile=cpu]'),section=document.querySelector('.nf-fold'),surface=face==='list'?document.querySelector('.nf-live-grid'):cpu;
      return test(surface,255)&&test(section,255)&&(face!=='list'||test(cpu,0));
     },face,{timeout:3500}).catch(()=>{throw Error(why+' did not respect system reduced transparency')});
     assert(await delta(page)<=4,why+' remained optically translucent');accessibility++;
    }
   }
   await session.send('Emulation.setEmulatedMedia',{media:'screen',features:[]});
   await configure(page,'light','stock','trends',0);
   assert(await delta(page)>=24,'normal material must return when OS preference is removed');
   await session.detach();
  }
  assert.deepEqual(errors,[]);
  console.log(engine,`${optics} real opacity choices; ${accessibility} native reduced-transparency checks; no page errors`);
 } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exit(1)});
