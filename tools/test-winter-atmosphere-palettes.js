/* Render actual shared winter lake, with identical calendar/seed and four
 * retained colours. No live weather requests or real router interaction. */
const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const crypto=require('node:crypto');
const asset=path.resolve(__dirname,'../luci-theme-nightfall/htdocs/luci-static/nightfall/seasons/landscape.js');
async function render(browser,file,hue,aurora){
 const p=await browser.newPage({viewport:{width:960,height:600}});
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 try {
  await p.setContent('<!doctype html><html data-nf-preview data-nf-demo-month="12" data-nf-world-time="night" data-nf-world-weather="clear" data-nf-world-quality="normal" data-nf-world-animals="off"><body style="margin:0"><canvas id="front" width="960" height="600"></canvas></body></html>');
  await p.evaluate(()=>{let seed=53873;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);});
  await p.addScriptTag({path:file});
  const sky=await p.evaluate(({hue,aurora})=>{
   const api={width:960,height:600,dpr:1,root:document.documentElement,clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),aurora,auroraHue:hue};
   const stub={resize(){},update(){},shouldDraw(){return true;},draw(){},destroy(){}};
   const scene=NFScenery.winter(api,stub),p={active:false,x:-999,y:-999};
   scene.resize(960,600,1);scene.update(1,16,true,p,{});scene.shouldDraw(true);scene.draw(document.querySelector('#front').getContext('2d'),960,600,16,p,{});
   let canvas=document.querySelector('#nf-winter-lake'),ctx=canvas.getContext('2d');
   let pixel=Array.from(ctx.getImageData(0,0,canvas.width,Math.floor(canvas.height*.36)).data);
   scene.destroy();return {pixel,clean:!document.querySelector('#nf-winter-lake')};
  },{hue,aurora});
  assert.equal(sky.clean,true);assert.deepEqual(errors,[]);
  return crypto.createHash('sha256').update(Buffer.from(sky.pixel)).digest('hex');
 } finally {await p.close();}
}
(async()=>{
 const b=await chromium.launch();
 try {
  const values=[];for(let i=0;i<4;i++)values.push(await render(b,asset,i,true));
  assert.equal(new Set(values).size,4,'Four visually distinct aurora palettes required');
  assert.equal(await render(b,asset,17,true),values[0],'Invalid hue must fall back to polar');
  assert(!values.includes(await render(b,asset,0,false)),'Aurora off must visibly remove it');
  if(process.env.NF_BASELINE_LANDSCAPE)assert.equal(await render(b,process.env.NF_BASELINE_LANDSCAPE,0,true),values[0],'Default Studio polar sky must remain identical');
  console.log('PASS four rendered aurora palettes, invalid fallback, off and original Studio default sky; clean canvas teardown');
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
