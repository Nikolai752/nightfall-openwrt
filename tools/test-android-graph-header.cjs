'use strict';
// Production Overview chart dialog; synthetic fixture, no router or network.
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {lab,errors}=require('./test-overview-studio.cjs');
const set=(p,o)=>p.evaluate(o=>{for(const [k,v] of Object.entries(o))Nightfall.set(k,v)},o);
const frame=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const legacy='html[data-nf-material="on"][data-md-variant="glass"][data-nf-glass="on"] .nf-chart-dialog-bg:not(.nf-chart-side) .nf-chart-dialog {display:block!important;overflow:auto!important;padding-bottom:20px!important} html[data-nf-material="on"][data-md-variant="glass"][data-nf-glass="on"] .nf-chart-dialog-bg:not(.nf-chart-side) .nf-chart-dialog .nf-dlg-h {position:sticky!important;top:-18px!important;background:inherit!important;backdrop-filter:blur(14px)!important;-webkit-backdrop-filter:blur(14px)!important} html[data-nf-material="on"][data-md-variant="glass"][data-nf-glass="on"] .nf-chart-dialog-bg:not(.nf-chart-side) .nf-chart-dialog-scroll {display:contents!important;overflow:visible!important;padding-bottom:0!important}';
async function measure(dlg){
 return dlg.evaluate(e=>{
  const head=e.querySelector('.nf-dlg-h'),body=e.querySelector('.nf-chart-dialog-scroll'),close=e.querySelector('.nf-dlg-x'),plot=e.querySelector('.nf-dplot');
  const box=x=>{const r=x.getBoundingClientRect();return [r.x,r.y,r.width,r.height]};
  const css=x=>{const s=getComputedStyle(x);return {background:s.backgroundColor,filter:s.backdropFilter||s.webkitBackdropFilter||'none',position:s.position,display:s.display,overflow:s.overflow,scrollTop:x.scrollTop,scrollHeight:x.scrollHeight,clientHeight:x.clientHeight,scrollWidth:x.scrollWidth,clientWidth:x.clientWidth}};
  return {panel:box(e),head:box(head),body:box(body),close:box(close),plot:box(plot),panelCSS:css(e),headCSS:css(head),bodyCSS:css(body)};
 });
}
const distance=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));
async function geometry(p,dlg,engine,label){
 const fixed=await measure(dlg),sty=await p.addStyleTag({content:legacy});
 await frame(p);
 const before=await measure(dlg);
 await sty.evaluate(e=>e.remove());await frame(p);
 console.log(engine,label,'geometry old/new',before.panel,fixed.panel,'close',before.close,fixed.close,'plot',before.plot,fixed.plot);
 // Outer dimensions, height and position must match; WebKit may give an
 // additional scrollbar gutter to the previously scrollable outer box.
 assert(distance(fixed.panel,before.panel)<=2,label+' outer geometry changed');
 // Moving the scroll container gives the header back a classic scrollbar
 // gutter. On a threshold width that legitimately puts its actions on one
 // fewer row. Compare layout at equal real widths rather than tolerating an
 // arbitrary height difference. Separately test the natural header's hit
 // targets, scroll position and overflow below.
 if(Math.abs(fixed.head[3]-before.head[3])>2){
  const gutter=fixed.panelCSS.clientWidth-before.panelCSS.clientWidth;
  assert(gutter>0&&gutter<=14&&Math.abs(fixed.head[2]-before.head[2]-gutter)<=2&&fixed.head[3]<before.head[3],
    label+' header changed independently of the measured scrollbar gutter: '+JSON.stringify({gutter,before:before.head,after:fixed.head}));
  const widthControl=await p.addStyleTag({content:'.nf-chart-dialog .nf-dlg-h{box-sizing:border-box!important;inline-size:'+before.head[2]+'px!important;max-inline-size:none!important}'});
  try{
   await frame(p);
   const equalWidth=await measure(dlg);
   assert(Math.abs(equalWidth.head[2]-before.head[2])<=1&&Math.abs(equalWidth.head[3]-before.head[3])<=2,
    label+' header changed at the same width: '+JSON.stringify({gutter,before:before.head,after:fixed.head,equalWidth:equalWidth.head}));
  }finally{await widthControl.evaluate(e=>e.remove());await frame(p);}
 }
 assert(Math.abs(fixed.plot[3]-before.plot[3])<=2,label+' plot height changed');
 assert(Math.abs(fixed.close[2]-before.close[2])<=1&&Math.abs(fixed.close[3]-before.close[3])<=1,label+' close size changed');
 assert(Math.abs(fixed.close[0]-before.close[0])<=14&&Math.abs(fixed.plot[2]-before.plot[2])<=14,label+' excessive scrollbar width change');
}
async function pixels(p,dlg,mode,engine){
 const head=dlg.locator('.nf-dlg-h'),point=async()=>{const r=await head.boundingBox();return {x:Math.round(r.x+r.width/2-50),y:Math.round(r.y+7)}};
 const sample=async()=>{const pt=await point(),png=(await p.screenshot()).toString('base64');return p.evaluate(async ({pt,png})=>{const im=new Image();im.src='data:image/png;base64,'+png;await im.decode();const cv=document.createElement('canvas');cv.width=im.width;cv.height=im.height;const c=cv.getContext('2d');c.drawImage(im,0,0);const data=c.getImageData(pt.x,pt.y,100,1).data;return [0,1,2].map(channel=>Array.from({length:100},(_,i)=>data[i*4+channel]).reduce((a,b)=>a+b,0)/100)}, {pt,png})};
 await dlg.evaluate(e=>{const ref=document.createElement('div');ref.id='nf-graph-header-reference';ref.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:3799;background:#000';e.parentElement.before(ref)});
 const ref=p.locator('#nf-graph-header-reference');
 const black=await sample();await ref.evaluate(e=>e.style.background='#fff');const white=await sample();
 await ref.evaluate((e,mode)=>e.style.background=mode==='light'?'#000':'#fff',mode);
 const fixed=await sample();
 await head.evaluate(e=>e.style.setProperty('background','inherit','important'));
 const doubled=await sample();
 await head.evaluate(e=>e.style.removeProperty('background'));await ref.evaluate(e=>e.remove());
 console.log(engine,'header pixels',mode,{black,white,fixed,doubled});
 // Changing the actual backdrop must be visible through the header. Temporarily
 // reintroducing only the old duplicate layer must visibly hide that backdrop.
 assert(distance(black,white)>18,mode+' no real header transparency');
 assert(distance(fixed,doubled)>18,mode+' duplicate material had no measurable effect');
}
async function flow(p,width,height,engine){
 await set(p,{style:'',materialMode:true,materialGlass:true,bg:'material',mode:'light',glass:'on',glassTone:'auto',chartSelect:true,chartCompare:true,chartEvents:true,ovDetailsPlace:'center'});
 await p.locator('.nf-tile[data-tile=cpu]').click();
 const dlg=p.locator('.nf-chart-dialog');await dlg.waitFor();
 await p.locator('.nf-chart-selection:not([hidden])').waitFor();
 await frame(p);
 const h=dlg.locator('.nf-dlg-h'),scroller=dlg.locator('.nf-chart-dialog-scroll');
 if(width>640){
  await geometry(p,dlg,engine,width+'x'+height+' initial');
  const cmp=p.locator('.nf-chart-analysis-head button');await cmp.click();await p.locator('.nf-chart-ab:not([hidden])').waitFor();
  await scroller.evaluate(e=>e.scrollTop=0);await frame(p);
  await geometry(p,dlg,engine,width+'x'+height+' A/B');
  for(const mode of ['light','dark']){
   await set(p,{mode,glass:'on'});await scroller.evaluate(e=>e.scrollTop=0);await frame(p);
   const top=await measure(dlg);
   assert.equal(top.headCSS.background,'rgba(0, 0, 0, 0)');
   assert.equal(top.headCSS.filter,'none');assert.equal(top.panelCSS.overflow,'hidden');
   assert.equal(top.bodyCSS.overflow,'auto');assert(top.bodyCSS.scrollHeight>top.bodyCSS.clientHeight);
   assert(top.body[1]>=top.head[1]+top.head[3]-1,'scroll viewport overlaps fixed header');
   assert(top.bodyCSS.scrollWidth<=top.bodyCSS.clientWidth+2,'horizontal overflow');
   if(width===1450)await pixels(p,dlg,mode,engine);
   await scroller.evaluate(e=>e.scrollTop=e.scrollHeight);await frame(p);const bottom=await measure(dlg);
   assert(bottom.bodyCSS.scrollTop>0,'content did not scroll');
   assert.equal(bottom.panelCSS.scrollTop,0,'outer dialog scrolled');
   assert(distance(top.head,bottom.head)<=1,'header moved when content scrolled');
   assert(distance(top.close,bottom.close)<=1,'close moved when content scrolled');
   const hit=await h.evaluate(e=>{const r=e.getBoundingClientRect();const x=document.elementFromPoint(r.x+r.width/2,r.y+6);return x===e||e.contains(x)});
   assert(hit,'scrolling content covers the header');
   console.log(engine,width,height,mode,'scroll',bottom.bodyCSS.scrollTop,'head',top.head);
  }
  for(const mode of ['light','dark'])for(const materialGlass of [true,false]){
   await set(p,{mode,glass:'off',materialGlass});await dlg.evaluate(e=>e.scrollTop=0);await frame(p);
   const old=await measure(dlg);
   assert.equal(old.bodyCSS.display,'contents','Material/OFF must retain legacy layout');
   assert.equal(old.panelCSS.overflow,'auto');
   assert.equal(old.headCSS.position,'sticky');
   assert.equal(old.headCSS.filter,'none');assert(/^rgb\(/.test(old.headCSS.background),'Material/OFF header remains solid');
   await dlg.evaluate(e=>e.scrollTop=e.scrollHeight);await frame(p);
   assert((await measure(dlg)).panelCSS.scrollTop>0,'Material/OFF scroll broken');
  }
  if(width>=1250){
   await set(p,{glass:'on',materialGlass:true,mode:'light',ovDetailsPlace:'right'});await frame(p);
   const side=await measure(dlg);
   assert.equal(side.headCSS.background,'rgba(0, 0, 0, 0)');assert.equal(side.headCSS.filter,'none');assert.equal(side.bodyCSS.overflow,'auto');assert.equal(side.panel[2],412);
  }
 }else{
  const mobile=await measure(dlg);
  assert.equal(mobile.headCSS.background,'rgba(0, 0, 0, 0)');assert.equal(mobile.headCSS.filter,'none');assert.equal(mobile.bodyCSS.overflow,'auto');
 }
 await p.keyboard.press('Escape');await dlg.waitFor({state:'detached'});
}
(async()=>{
 const engine=process.env.NF_TEST_ENGINE||'chromium',launch=engine==='chromium'?{args:['--disable-gpu','--renderer-process-limit=2']}:{};if(engine==='chromium'&&process.env.NF_TEST_BROWSER_EXEC)launch.executablePath=process.env.NF_TEST_BROWSER_EXEC;
 const b=await (engine==='webkit'?webkit:chromium).launch(launch);
 try{for(const [width,height] of [[1450,900],[850,500],[670,560],[390,844]]){
  const p=await lab(b,'overview',{width,height});await p.emulateMedia({reducedMotion:'reduce'});await flow(p,width,height,engine);await p.close();
 }}finally{await b.close()}
 assert.deepEqual(errors,[]);console.log('PASS',engine,'Android Glass chart header, scroll/geometry/optical and Material/OFF/mobile/docked controls');
})().catch(err=>{console.error(err);process.exit(1)});
