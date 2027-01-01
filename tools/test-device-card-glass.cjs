'use strict';
// The production Devices route is mounted using the same read-only RPC fixture
// as its behavior suite. Real page background, not an injected inner panel.
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {PNG}=require('playwright-core/lib/utilsBundle');
const root=process.env.NF_TEST_REPO||path.join(__dirname,'..');
const file=path.join(root,'tools/test-status-devices.js'),source=fs.readFileSync(file,'utf8');
const fixture=new Module(file);fixture.filename=file;fixture.paths=Module._nodeModulePaths(path.dirname(file));fixture._compile(source.slice(0,source.indexOf('const row ='))+'\nmodule.exports={start}',file);
const theme=fs.readFileSync(root+'/luci-theme-nightfall/htdocs/luci-static/nightfall/nightfall.js','utf8');
const frame=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const set=(p,o)=>p.evaluate(o=>{for(const [k,v] of Object.entries(o))Nightfall.set(k,v)},o);
const rgb=(png,x,y)=>[...png.data.subarray(4*(y*png.width+x),4*(y*png.width+x)+3)];
const delta=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));
const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
const lum=c=>c.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
const ratio=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
async function backdrop(p,background){
 await p.evaluate(c=>{document.body.style.setProperty('background',c,'important');document.documentElement.style.setProperty('background',c,'important')},background);await frame(p);
}
async function pixels(p,loc,reference=false){
 await loc.scrollIntoViewIfNeeded();const box=await loc.boundingBox();
 // Thin blank padding strip, not a row label, graph or icon.
 const sample=async color=>{await backdrop(p,color);if(reference)await p.locator('#nf-device-glass-ref').evaluate((e,c)=>e.style.background=c,color);await frame(p);const png=PNG.sync.read(await p.screenshot());const out=[];for(let yy=Math.round(box.y+box.height*.4);yy<Math.round(box.y+box.height*.6);yy++)for(let xx=Math.round(box.x+4);xx<Math.round(box.x+7);xx++)if(xx>0&&yy>0&&xx<png.width&&yy<png.height)out.push(rgb(png,xx,yy));assert(out.length>10,'visible blank strip not captured');return out};
 const blue=await sample('rgb(24 76 150)'),orange=await sample('rgb(238 127 36)'),black=await sample('#000'),white=await sample('#fff');
 return {delta:median(blue.map((v,i)=>delta(v,orange[i]))),black:[0,1,2].map(c=>median(black.map(v=>v[c]))),white:[0,1,2].map(c=>median(white.map(v=>v[c])))};
}
async function material(loc){
 return loc.evaluate(e=>{const s=getComputedStyle(e),ctx=document.createElement('canvas').getContext('2d');const rgba=v=>{ctx.clearRect(0,0,1,1);ctx.fillStyle=v;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data]};return {fill:rgba(s.backgroundColor),filter:s.backdropFilter||s.webkitBackdropFilter||'none',ink:rgba(getComputedStyle(e.querySelector('b,strong')||e).color),dim:rgba(getComputedStyle(e.querySelector('small')||e).color),cls:e.className}});
}
async function card(p,loc,label,glassy,contrast=true){
 const m=await material(loc),v=await pixels(p,loc);
 console.log(label,m,v);
 if(glassy){assert(m.fill[3]<255,label+' opaque material');if(!label.includes('/detail'))assert(v.delta>=18,label+' wallpaper not rendered');
  if(label.includes('/detail')){
   // Native dialog scrim plus glass cards behind it attenuate real wallpaper.
   // Independently put a reference behind the actual top-layer dialog and
   // compare its own material to the old opaque child on the same DOM.
   await loc.evaluate(e=>{const ref=document.createElement('div');ref.id='nf-device-glass-ref';ref.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:9999;background:#000';e.closest('.nf-dv-dialog').before(ref)});
   try{const through=await pixels(p,loc,true);await loc.evaluate(e=>e.style.setProperty('background','var(--dv-ctrl)','important'));const opaque=await pixels(p,loc,true);await loc.evaluate(e=>e.style.removeProperty('background'));console.log(label,'real page backdrop',v.delta,'direct backdrop control',through.delta,'old opaque child',opaque.delta);assert(through.delta>=18&&opaque.delta<=2,label+' failed nested glass optical control');if(label.startsWith('chromium/'))assert(v.delta>=3,label+' actual composed page signal lost');else if(v.delta<3)console.log(label,'LIMITATION: WebKit captures no independent page-level signal through all underlying glass cards and native dark scrim; direct top-layer control above those cards remains mandatory.');}finally{await p.locator('#nf-device-glass-ref').evaluate(e=>e.remove())}
  }
 }
 else assert(v.delta<=6,label+' Material/OFF unexpectedly sees wallpaper');
 if(contrast&&glassy){const min=Math.min(ratio(v.black,m.ink),ratio(v.white,m.ink),ratio(v.black,m.dim),ratio(v.white,m.dim));console.log(label,'actual worst contrast',min.toFixed(2));assert(min>=4.5,label+' text contrast '+min);}
 // The nested cards share their parent glass; no second optical filter.
 assert.equal(m.filter,'none',label+' nested backdrop filter');
 return v.delta;
}
(async()=>{
 const engine=process.env.NF_TEST_ENGINE||'chromium',launch=engine==='chromium'?{args:['--disable-gpu','--renderer-process-limit=2']}:{};if(engine==='chromium'&&process.env.NF_TEST_BROWSER_EXEC)launch.executablePath=process.env.NF_TEST_BROWSER_EXEC;
 const b=await (engine==='chromium'?chromium:webkit).launch(launch);
 try{const p=await b.newPage({viewport:{width:1450,height:940}});
 await p.route('**/*',r=>r.request().url()==='http://devices.test/'?r.fulfill({body:'<!doctype html>'}):r.abort());await p.goto('http://devices.test/');
 await fixture.exports.start(p);await p.addScriptTag({content:theme});await p.waitForFunction(()=>window.Nightfall);await p.evaluate(()=>document.body.classList.add('nf-app'));await p.emulateMedia({reducedMotion:'reduce'});await p.addStyleTag({content:'*,*::before,*::after{transition:none!important;animation-duration:0s!important}'});
 await p.getByRole('button',{name:'Карта',exact:true}).click();
 await p.locator('.nf-dv-map-node').first().waitFor();
 let n=0;
 for(const preset of ['glass','materialglass','material','win11'])for(const mode of ['light','dark'])for(const glass of ['glass','materialglass'].includes(preset)?['on','off']:['off']){
  const glassy=['glass','materialglass'].includes(preset)&&glass==='on';
  await set(p,{style:preset==='glass'?'glass':'',materialMode:['material','materialglass'].includes(preset),materialGlass:preset==='materialglass',bg:['material','materialglass'].includes(preset)?'material':'mica',mode,glass,glassTone:'auto',glassAlpha:100,accent:'#6157a4'});await frame(p);
  const label=engine+'/'+preset+'/'+mode+'/'+glass;
  const node=p.locator('.nf-dv-map-node:not(.sel)').first();await p.mouse.move(10,10);
  await card(p,node,label+'/map',glassy,true);n++;
  if(glassy){await set(p,{glassAlpha:40});await frame(p);await card(p,node,label+'/map-density40',true,true);n++;await set(p,{glassAlpha:100});await frame(p);}
  // Selected state is reached through the actual detail action. The selected
  // node stays behind the dialog, so test its semantic outline after close,
  // and test the actual device-detail fact/traffic/chart cards now.
  if(preset==='materialglass'&&glassy){
   await node.click();await p.locator('.nf-dv-dialog[open]').waitFor();
   const panel=p.locator('.nf-dv-dialog .nf-dv-panel');
   for(const cls of ['.nf-dv-kv > div','.nf-dv-pair','.nf-dv-devlive']){
    const child=panel.locator(cls).first();await card(p,child,label+'/detail'+cls,true,true);n++;
   }
   await p.locator('.nf-dv-x').click();
   await p.locator('.nf-dv-catalog > summary').click();const group=p.locator('.nf-dv-grp').first();await card(p,group,label+'/group',true,true);n++;await p.locator('.nf-dv-catalog > summary').click();
  }
 }
 console.log('PASS',engine,n,'real map/group/detail material and pixel states');
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exit(1)});
