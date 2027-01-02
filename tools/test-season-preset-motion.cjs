'use strict';
// Observe repeated real scene painting on the synthetic router Overview. A
// visually correct first frame is not evidence that the seasonal loop runs.
const assert = require('node:assert/strict');
const pw = require('playwright');
const {lab, errors} = require('./test-overview-studio.cjs');
const scenes = [['snow', 'Зима'], ['spring', 'Весна'], ['summer', 'Лето'], ['leaves', 'Осень']];
const presets = [['material', 'Android · Material'], ['materialglass', 'Android 17 Glass']];
async function open(p, tab) {
  if (!await p.locator('.nf-pop.open').count()) await p.evaluate(() => document.querySelector('.nf-pers-main').click());
  await p.locator('.nf-pop.open .nf-tabs>button[data-t='+tab+']').click();
}
const close = p => p.evaluate(() => document.querySelector('.nf-pop.open .nf-pop-x').click());
async function preset(p, id, label) {
  await open(p, 'theme');
  await p.locator('[data-pane=theme] .nf-presets button').filter({hasText: label}).click();
  assert.equal(await p.evaluate(() => Nightfall.prefs().preset), id);
  await close(p);
}
async function season(p, id, label) {
  await open(p, 'look');
  await p.locator('.nf-bg-search').fill(label);
  await p.locator('.nf-pop.open [data-pane=look] .nf-bg-card[data-bg='+id+']').first().click();
  await close(p);
  await p.waitForFunction(id => document.documentElement.dataset.nfBg === id &&
    document.querySelector('#nf-snow-canvas')?.width > 0, id);
}
function fingerprint() {
  const c=document.querySelector('#nf-snow-canvas'), probe=document.createElement('canvas');
  probe.width=88;probe.height=60;
  const ctx=probe.getContext('2d');ctx.drawImage(c,0,0,88,60);
  const a=ctx.getImageData(0,0,88,60).data;let h=0;
  for(let i=0;i<a.length;i+=4) h=(h*31+a[i]+3*a[i+1]+7*a[i+2]+13*a[i+3])|0;
  return h;
}
(async () => {
  const engine=process.env.NF_TEST_ENGINE||'chromium',launch=engine==='chromium'?{args:['--disable-gpu']}: {};
  if(engine==='chromium'&&process.env.NF_TEST_BROWSER_EXEC)launch.executablePath=process.env.NF_TEST_BROWSER_EXEC;
  const browser=await pw[engine].launch(launch);
  try {
    const p=await lab(browser,'overview',engine==='webkit'?{width:390,height:844}:{width:1216,height:830});
    await p.emulateMedia({reducedMotion:'no-preference'});
    await p.evaluate(()=>{Nightfall.set('liteAuto',false);Nightfall.set('worldInteract',true);Nightfall.set('motion',true);});
    for(const [id,label] of presets) {
      await preset(p,id,label);
      assert.equal(await p.evaluate(()=>Nightfall.prefs().motion), true, id+': preset disabled previously enabled motion');
      for(const [bg,name] of scenes) {
        await season(p,bg,name);
        assert.equal(await p.locator('html').getAttribute('data-nf-motion'),null, id+'/'+bg);
        // Keep sampling independently of setup redraws. Three distinct changed
        // samples, after settling, rule out a single initialization frame.
        await p.waitForTimeout(300);
        const distinct=new Set();
        for(let i=0;i<14&&distinct.size<3;i++){distinct.add(await p.evaluate(fingerprint));await p.waitForTimeout(125);}
        assert.ok(distinct.size>=3,id+'/'+bg+': seasonal canvas stopped repainting');
      }
    }
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.waitForFunction(()=>document.documentElement.dataset.nfMotion==='off');
    await p.waitForTimeout(300);const paused=await p.evaluate(fingerprint);
    await p.waitForTimeout(350);assert.equal(await p.evaluate(fingerprint),paused,'reduced motion was not static');
    await p.emulateMedia({reducedMotion:'no-preference'});
    await p.evaluate(()=>Nightfall.set('motion',false));
    for(const [id,label] of presets) {
      await preset(p,id,label);
      assert.equal(await p.evaluate(()=>Nightfall.prefs().motion),false,id+': preset enabled explicitly disabled motion');
    }
    assert.deepEqual(errors,[]);
    console.log('PASS '+engine+': 2 Android presets × 4 continuously painted seasons; reduced and explicit OFF preserved.');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
