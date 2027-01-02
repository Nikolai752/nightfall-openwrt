'use strict';
// Exercise the production Monitor and Nightfall preference controller using
// synthetic transport fixtures; no real LuCI login or device actions.
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {lab,studioFixture,errors}=require('./test-overview-studio.cjs');
const widths=(process.env.NF_TAB_WIDTHS||'1450,390').split(',').map(Number);
(async()=>{
 const engine=process.env.NF_TEST_ENGINE||'chromium';
 const browser=await (engine==='webkit'?webkit:chromium).launch(engine==='chromium'&&process.env.NF_CHROME?{executablePath:process.env.NF_CHROME,args:['--disable-gpu','--renderer-process-limit=1']}:{});let checked=0,native=0,glassOff=0,controls=0;
 try{
  studioFixture.freshLayoutHistory=true;
  for(const width of widths){
   const p=await lab(browser,'monitor',{width,height:900});
   await p.emulateMedia({reducedMotion:'reduce'});
   await p.evaluate(()=>document.querySelector('.nf-pers-main').click());await p.locator('.nf-pop.open').waitFor();
   const n=await p.locator('[data-pane=theme] .nf-presets button').count();assert.equal(n,33);
   // Representative LuCI pivot markup as a selector/geometry contract; the
   // Monitor mounts its genuine navigation and event handlers in the lab.
   await p.evaluate(()=>{
    document.querySelector('#maincontent').insertAdjacentHTML('beforeend','<section id="nf-test-native"><ul class="tabs"><li class="active"><a href="#x">General</a></li><li><a href="#y">Advanced</a></li></ul><ul class="cbi-tabmenu"><li class="cbi-tab"><a href="#z">General</a></li><li class="cbi-tab-disabled"><a href="#q">Advanced</a></li></ul></section>');
   });
   for(let i=0;i<n;i++){
    const result=await p.evaluate(async i=>{
      const awaitFrame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      const q=s=>document.querySelector(s),root=document.documentElement;
      const button=q('[data-pane=theme] .nf-presets').children[i],name=button.textContent;
      button.click(); const set=(k,v)=>Nightfall.set(k,v);
      set('motion',false);
      const bars=[q('.nfm-top > .nfm-tabs'),q('#nf-test-native .tabs'),q('#nf-test-native .cbi-tabmenu')];
      const test=(ok,msg)=>{if(!ok)throw Error(name+' / '+root.dataset.darkmode+' / '+innerWidth+' / '+root.dataset.nfUiTabs+': '+msg)};
      const active=bar=>bar.querySelector(':scope > :is(.on,.active,.cbi-tab)');
      const alpha=css=>{const c=document.createElement('canvas').getContext('2d');c.fillStyle=css;c.fillRect(0,0,1,1);return c.getImageData(0,0,1,1).data[3]/255;};
      const shape=bar=>{const t=active(bar),s=getComputedStyle(bar),a=getComputedStyle(t),z=getComputedStyle(t,'::after');return [s.backgroundColor,s.borderRadius,a.backgroundColor,a.boxShadow,z.content,z.display];};
      const check=(bar,mode)=>{
        const t=active(bar),g=getComputedStyle(bar),s=getComputedStyle(t),z=getComputedStyle(t,'::after');
        test(z.content==='none'||z.display==='none','duplicate indicator '+bar.className+' '+z.content);
        if(mode==='line'){
         test(alpha(g.backgroundColor)===0&&alpha(s.backgroundColor)===0,'line group or active background opaque '+bar.className+' '+g.backgroundColor+' '+s.backgroundColor);
         test(g.borderBottomWidth==='1px'&&g.borderTopWidth==='0px'&&g.borderLeftWidth==='0px','line border not a single base separator '+bar.className);
         test(/0px -3px 0px 0px inset/.test(s.boxShadow),'line missing single 3px accent '+bar.className+' '+s.boxShadow);
         test(g.backdropFilter==='none'||!g.backdropFilter,'line unexpectedly blurred');
        }else{
         const useGlass=root.dataset.nfGlass==='on'&&(root.dataset.nfStyle==='glass'||root.dataset.nfStyle===''&&root.dataset.nfMaterial==='on'&&root.dataset.mdVariant==='glass');
         const a=alpha(g.backgroundColor);
         test(useGlass?a>0&&a<.995:a>.995,'segment material mismatch '+bar.className+' '+g.backgroundColor+' glass '+useGlass);
         test(alpha(s.backgroundColor)>0&&/0px 0px 0px 1px inset/.test(s.boxShadow),'selected segment not framed '+bar.className+' '+s.boxShadow);
         const supports=CSS.supports('backdrop-filter','blur(1px)')||CSS.supports('-webkit-backdrop-filter','blur(1px)');
         const filter=g.backdropFilter||g.webkitBackdropFilter||'none';
         if(useGlass&&supports)test(filter.includes('blur('),'missing frost '+bar.className+' '+filter);
         if(!useGlass)test(filter==='none','opaque theme unexpectedly blurred '+bar.className);
        }
        const r=bar.getBoundingClientRect();test(r.width>0&&r.right<=innerWidth+2&&r.left>=-2,'outer overflow '+bar.className+' '+r.left+' '+r.right+' vs '+innerWidth);
      };
      let states=0,off=0;
      for(const tone of ['light','dark']){
       set('mode',tone);
       const labels=Array.from(bars[0].querySelectorAll(':scope > .nfm-tab'),t=>t.getAttribute('aria-label')||t.textContent);
       set('uiTabStyle','theme');await awaitFrame(); const original=bars.map(shape);
       for(const mode of ['line','segments']){
        set('uiTabStyle',mode);await awaitFrame();
        test(root.dataset.nfUiTabs===mode,'preference not applied');
        bars.forEach(b=>check(b,mode));states++;
        test(JSON.stringify(labels)===JSON.stringify(Array.from(bars[0].querySelectorAll(':scope > .nfm-tab'),t=>t.getAttribute('aria-label')||t.textContent)),'navigation labels changed');
       }
       if(root.dataset.nfGlass==='on'&&(root.dataset.nfStyle==='glass'||root.dataset.mdVariant==='glass')){
         set('glass','off');await awaitFrame();bars.forEach(b=>check(b,'segments'));off++;set('glass','on');
       }
       set('uiTabStyle','theme');await awaitFrame();
       test(JSON.stringify(bars.map(shape))===JSON.stringify(original),'native style restoration changed '+JSON.stringify([original,bars.map(shape)]));
       states++;
      }
      return {states,off};
    },i);
    checked+=result.states; native+=result.states*2;glassOff+=result.off;
    if(i===n-1||i%10===0)console.log(engine,width,i+1+'/'+n,'states',checked);
   }
   await p.evaluate(()=>document.querySelector('.nf-pop.open .nf-pop-x')?.click());
   await p.evaluate(()=>{Nightfall.set('style','glass');Nightfall.set('glass','on');Nightfall.set('bg','mica');Nightfall.set('mode','dark');Nightfall.set('uiTabStyle','line');});
   const main=p.locator('.nfm-top > .nfm-tabs').first();
   // Real navigation still selects the correct destinations, with a
   // keyboard-visible focus outline and independent diagnostic chips.
   const nav=main.locator(':scope > .nfm-tab');
   assert.equal(await nav.count(),13);
   await nav.nth(1).click();await p.waitForFunction(()=>document.querySelector('.nfm-top > .nfm-tabs .nfm-tab:nth-child(2)')?.classList.contains('on')||document.querySelectorAll('.nfm-top > .nfm-tabs .nfm-tab')[1]?.classList.contains('on'));
   await nav.nth(9).click();await p.locator('.nfm-log-tabs').first().waitFor();
   for(const mode of ['theme','line','segments']){
     await p.evaluate(mode=>Nightfall.set('uiTabStyle',mode),mode);
     const z=await p.locator('.nfm-log-tabs > .nfm-tab.on').first().evaluate(t=>{const p=getComputedStyle(t,'::after');return [p.content,p.display,getComputedStyle(t).boxShadow];});
     if(mode!=='theme')assert(z[0]==='none'||z[1]==='none','nested log duplicate '+z);
     controls++;
   }
   await nav.nth(7).click();await p.locator('.nfm-diag-chips').first().waitFor();
   const diag=p.locator('.nfm-diag-chips').first();
   const snap=()=>diag.evaluate(e=>{const a=e.querySelector('.nfm-tab.on');return [getComputedStyle(e).backgroundColor,a&&getComputedStyle(a,'::after').content,a&&getComputedStyle(a,'::after').display]});
   await p.evaluate(()=>Nightfall.set('uiTabStyle','theme'));const orig=await snap();
   for(const mode of ['line','segments']){await p.evaluate(mode=>Nightfall.set('uiTabStyle',mode),mode);assert.deepEqual(await snap(),orig,'diagnostic filter changed by tab style');controls++;}
   await p.close();
  }
  assert.deepEqual(errors,[],'page errors');
  console.log('PASS',engine,checked,'Monitor preset/tone/width/mode states;',native,'LuCI pivot fixture states;',glassOff,'glass-OFF states;',controls,'real log and diagnostic navigation checks');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1)});
