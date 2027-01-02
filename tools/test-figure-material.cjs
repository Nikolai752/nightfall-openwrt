'use strict';
// Regression for the physical test.1397 reports. Use the actual Overview and
// preset buttons. The added nested WAN marker is only a synthetic LuCI DOM
// control; this test never contacts a router. NF_TEST_ENGINE=webkit supported.
const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');
const { PNG } = require('playwright-core/lib/utilsBundle');
const { lab, errors } = require('./test-overview-studio.cjs');
const engine = process.env.NF_TEST_ENGINE || 'chromium';
const frame = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
async function prefs(page, values) {
  await page.evaluate(v => { for (const [k, x] of Object.entries(v)) Nightfall.set(k, x); }, values);
  await frame(page);
}
async function theme(page, name, mode) {
  await page.locator('.nf-pers-main').evaluate(e => e.click());
  const pop = page.locator('.nf-pop.open');
  await pop.locator('button[data-t="theme"]').click();
  await pop.locator('.nf-presets[aria-label="Стиль"]').getByRole('button', {name, exact:true}).click();
  await pop.locator('.nf-pop-x').click();
  await prefs(page, {mode, ovTileForm:'squircle', ovTileFace:'trends', ovTilePhoneFace:'same', ovHide:'', motion:false});
  await page.locator('[data-tile="mem"] .nf-tile-contour path').waitFor({state:'attached'});
}
async function material(page) {
  return page.evaluate(() => {
    const ctx = document.createElement('canvas').getContext('2d');
    const rgba = x => {ctx.clearRect(0,0,1,1);ctx.fillStyle=x;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data]};
    const get = selector => {const e=document.querySelector(selector);const s=getComputedStyle(e);return {rgba:rgba(s.backgroundColor),blur:s.backdropFilter||s.webkitBackdropFilter||'none'}};
    return {tile:get('[data-tile="mem"]'), lower:get('.nf-access-overview'), wan:get('.nf-access-overview .ifacebox')};
  });
}
async function singleRim(page) {
  const tile = page.locator('[data-tile="mem"]');
  await page.mouse.move(0,0);
  await page.evaluate(() => document.activeElement?.blur());
  const img = PNG.sync.read(await tile.screenshot());
  const rgb = y => [...img.data.subarray(4*(y*img.width+Math.floor(img.width/2)),4*(y*img.width+Math.floor(img.width/2))+3)];
  const inside = rgb(6);
  const hits = Array.from({length:6},(_,i)=>rgb(i)).map(v=>Math.max(...v.map((a,j)=>Math.abs(a-inside[j]))));
  assert(hits[0]>=6 && hits.slice(2).every(d=>d<=4),'An inside highlight is painting the top edge twice: '+hits);
  await page.keyboard.press('Tab'); await tile.focus();
  assert(await tile.evaluate(e=>e.matches(':focus-visible') && parseFloat(getComputedStyle(e.querySelector('.nf-tile-contour path')).strokeWidth)>=3),'Keyboard focus disappears');
}
(async()=>{
  const flags=engine==='chromium'?{args:['--disable-gpu','--renderer-process-limit=2']}: {};
  if(engine==='chromium' && process.env.NF_TEST_BROWSER_EXEC) flags.executablePath=process.env.NF_TEST_BROWSER_EXEC;
  const browser = await (engine==='webkit'?webkit:chromium).launch(flags);
  try {
    const p = await lab(browser,'overview',{width:1450,height:940});
    await p.addStyleTag({content:'*,*::before,*::after{transition:none!important;animation-duration:0s!important}'});
    await p.evaluate(()=>{const box=document.createElement('div');box.className='ifacebox';box.setAttribute('aria-hidden','true');document.querySelector('.nf-access-overview').append(box);});
    await theme(p,'Liquid Glass','dark');
    await p.locator('.nf-live').evaluate(e=>e.style.setProperty('background','#533852','important'));
    await singleRim(p);
    for(const mode of ['light','dark']){
      await theme(p,'Android 17 Glass',mode);
      let m=await material(p);
      assert.deepEqual(m.tile.rgba,m.lower.rgba,mode+' mismatched upper/lower Glass');
      const lo=mode==='light'?118:150,hi=mode==='light'?152:183;
      assert(m.tile.rgba[3]>=lo&&m.tile.rgba[3]<=hi,mode+' near-opaque Glass');
      assert(m.tile.blur.includes('blur(')&&m.wan.blur==='none'&&m.wan.rgba[3]<120,mode+' nested WAN layers');
      await prefs(p,{glass:'off'});m=await material(p);assert.equal(m.tile.rgba[3],255);assert.equal(m.tile.blur,'none');
    }
    await theme(p,'Южный берег','light');
    let m=await material(p),[r,g,b,a]=m.tile.rgba;
    assert(a>130&&a<184&&r-g>20&&b-g>6,'Washed-out Vice Coast light: '+m.tile.rgba);
    await theme(p,'Android · Material','light');m=await material(p);
    assert.equal(m.tile.rgba[3],255);assert.equal(m.tile.blur,'none');
    assert.deepEqual(errors,[]);
    console.log('PASS',engine,'single physical edge, keyboard focus, Android both tones + OFF/native WAN, warm Vice Coast, opaque Material');
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exit(1)});
