'use strict';
const {lab,errors}=require('./test-overview-studio.cjs');
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const engine=process.env.NF_TEST_ENGINE||'chromium';
(async()=>{
 const options=engine==='chromium'?{args:['--disable-gpu']}:{};if(engine==='chromium'&&process.env.NF_TEST_BROWSER_EXEC)options.executablePath=process.env.NF_TEST_BROWSER_EXEC;
 const browser=await (engine==='webkit'?webkit:chromium).launch(options);
 try{
 const p=await lab(browser,'overview',{width:1450,height:940});
 await p.addStyleTag({content:'*,*::before,*::after{transition:none!important;animation-duration:0s!important}'});
 const themes=await p.evaluate(()=>{
   document.querySelector('.nf-pers-main').click();
   document.querySelector('.nf-pop.open button[data-t="theme"]').click();
   return Array.from(document.querySelector('.nf-pop.open .nf-presets[aria-label="Стиль"]').children,e=>e.textContent);
 });
 const group=p.locator('.nf-pop.open .nf-seg[aria-label="Скругление углов"]');
 const note='Настройка обычных элементов с изменяемыми углами. Фигурные плитки «Сейчас» сохраняют выбранную форму.';
 const shape=async form=>{
   await p.evaluate(form=>Nightfall.set('ovTileForm',form),form);
   await settleShape(form);
 };
 async function settleShape(form) {
   await p.waitForFunction(form=>{
     const t=document.querySelector('[data-tile="mem"]');
     if(form==='stock')return !t.nfContour&&!t.querySelector('.nf-tile-contour');
     const c=t.nfContour,r=t.getBoundingClientRect();
     return c?.shape===form&&Math.abs(c.width-r.width)<.1&&Math.abs(c.height-r.height)<.1&&!!t.querySelector('.nf-tile-contour path');
   },form,{polling:50,timeout:12000});
 }
 async function read(){return p.evaluate(()=>{
   const q=s=>document.querySelector(s),t=q('[data-tile="mem"]'),css=e=>getComputedStyle(e),editor=q('.nf-ed.open'),panel=q('.nf-pop.open');
   return {p:Nightfall.prefs().radius,v:Nightfall.prefs().cusRadius,vals:[css(q('.nf-access-overview')).borderTopLeftRadius,css(q('.cbi-section')).borderTopLeftRadius,css(t).borderTopLeftRadius,css(panel||editor).borderTopLeftRadius],clip:css(t).clipPath,contour:t.querySelector('.nf-tile-contour path')?.getAttribute('d')};
 })}
 const pick=async index=>p.evaluate(index=>document.querySelector('.nf-pop.open .nf-seg[aria-label="Скругление углов"]').children[index].click(),index);
 const slide=async value=>p.evaluate(value=>{const s=document.querySelector('.nf-ed.open input[type="range"]');s.value=String(value);s.dispatchEvent(new Event('input',{bubbles:true}));},value);
 const cases=[];
 assert.equal(themes.length,33);
 for(let index=0;index<themes.length;index++){
  for(const tone of ['light','dark']){
   const id=await p.evaluate(({index,tone})=>{
      const q=s=>document.querySelector(s);
      q('.nf-pop.open button[data-t="theme"]').click();
      q('.nf-pop.open .nf-presets[aria-label="Стиль"]').children[index].click();
      const id=Nightfall.prefs().preset;
      Nightfall.set('mode',tone);Nightfall.set('ovTileFace','trends');Nightfall.set('motion',false);
      q('.nf-pop.open button[data-t="look"]').click();return id;
   },{index,tone});
   assert.equal(await group.evaluate(e=>e.nextElementSibling.textContent),note);
   const stock=[],shaped=[],sliderStates=[],custom=[];
   await shape('stock');
   for(const i of [0,1,2]){await pick(i);stock.push(await read());}
   await shape('squircle');
   for(const i of [0,1,2]){await pick(i);await settleShape('squircle');shaped.push(await read());}
   await p.evaluate(()=>{const q=s=>document.querySelector(s);q('.nf-pop.open button[data-t="theme"]').click();q('.nf-pop.open .nf-ed-open').click();});
   assert(await p.locator('.nf-ed.open').evaluate((e,n)=>e.textContent.includes(n)&&e.textContent.includes('0 — скругление как в теме.'),note),'Missing editor scope');
   await shape('stock');
   for(const v of [3,25,0]){await slide(v);const r=await read();sliderStates.push({v:r.v,panel:r.vals[0],tile:r.vals[2]});}
   await shape('squircle');const c0=(await read()).clip;
   for(const v of [3,25,0]){await slide(v);await settleShape('squircle');const r=await read();custom.push({v:r.v,clip:r.clip,path:r.contour});}
   await p.evaluate(()=>{document.querySelector('.nf-ed.open .nf-pop-x').click();document.querySelector('.nf-pers-main').click();});
   cases.push({id,tone,stock,shaped,sliderStates,c0,custom});
   if(process.env.NF_TEST_PROGRESS)console.log('Cell',id,tone);
  }
 }
 const android=id=>id==='material'||id==='materialglass';
 assert.equal(cases.length,66);
 for(const c of cases) {
   const key=c.id+' '+c.tone;
   assert.deepEqual(c.stock.map(x=>x.p),['sharp','md','round'],key+' stock settings');
   assert.deepEqual(c.shaped.map(x=>x.p),['sharp','md','round'],key+' shaped settings');
   assert(c.shaped.every(x=>x.contour&&x.clip===c.shaped[0].clip&&x.contour===c.shaped[0].contour),key+' changed figure path');
   assert.deepEqual(c.sliderStates.map(x=>x.v),[3,25,0]);
   assert.deepEqual(c.custom.map(x=>x.v),[3,25,0]);
   assert(c.custom.every(x=>x.path&&x.clip===c.c0&&x.path===c.custom[0].path),key+' slider changed figure path');
   {
     assert(new Set(c.stock.map(x=>x.vals[0])).size===3,key+' ordinary panel choices');
     assert(c.stock[0].vals[2]!==c.stock[2].vals[2],key+' stock tile sharp/round');
     if(android(c.id)) {assert.deepEqual(c.stock.map(x=>x.vals[0]),['2px','14px','24px'],key+' Android original Round'); assert.deepEqual(c.stock.map(x=>x.vals[2]),['2px','14px','20px'],key+' Android stock'); assert.deepEqual(c.stock.map(x=>x.vals[3]),['2px','14px','28px'],key+' Android popup');}
     assert.equal(c.sliderStates[0].panel,'3px',key+' radius 3');
     assert.equal(c.sliderStates[1].panel,'25px',key+' radius 25');
   }
   console.log(key,'stock',c.stock.map(x=>x.vals.join('/')).join(','),'slider',c.sliderStates.map(x=>x.v+':'+x.panel+'/'+x.tile).join(','));
 }
 assert.deepEqual(errors,[]); console.log("PASS",engine,cases.length,"theme/tone states and 792 selections");
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1)});
