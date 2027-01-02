'use strict';
// Real rendered overview meters, through personalization UI and synthetic RPC.
// This validates system-color emulation in the selected browser, not Windows itself.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {lab,errors}=require('./test-overview-studio.cjs'),pw=require('playwright');
const engine=process.env.NF_TEST_ENGINE||'chromium',opts={...(engine==='chromium'?{args:['--disable-gpu','--renderer-process-limit=1']}:{}),...(process.env.NF_TEST_BROWSER_EXEC?{executablePath:process.env.NF_TEST_BROWSER_EXEC}:{})};
const repo=process.env.NF_TEST_REPO||path.join(__dirname,'..');
const ids=vm.runInNewContext(fs.readFileSync(repo+'/luci-theme-nightfall/modules/theme/preferences-sync.js.part','utf8').match(/var PRESETS = (\[[\s\S]*?\n\s*\]);/)[1]).map(p=>p[0]);
const frame=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
async function open(p){let b=p.locator('.nf-pers-main:visible').first();if(!await b.count()){await p.locator('.nf-burger:visible').first().click();b=p.locator('.nf-pers-main:visible').first();}await b.click();await p.locator('.nf-pop.open').waitFor({state:'visible'});}
async function pane(p,id){await p.locator('.nf-pop.open [data-t="'+id+'"]').click()}
async function choice(p,k,v){await p.locator('.nf-pop.open [data-ov-choice='+k+'] [data-value='+v+']').click();assert.equal(await p.evaluate(k=>Nightfall.prefs()[k],k),v)}
async function group(p,label,name){await p.locator('.nf-pop.open [aria-label="'+label+'"]').getByRole('button',{name,exact:true}).click()}
async function close(p){await p.locator('.nf-pop.open .nf-pop-x').click();await frame(p);const b=p.locator('.nf-burger:visible');if(await b.count()&&await b.first().getAttribute('aria-expanded')==='true')await b.first().click();await frame(p)}
async function pixels(tile,forced,key,uploadOnly=false){await tile.scrollIntoViewIfNeeded();const p=tile.page();await frame(p);
 const geo=await tile.evaluate(t=>{const box=t.getBoundingClientRect(),track=t.querySelector('.nf-ov-meter-track'),q=track.getBoundingClientRect(),fill=[...track.querySelectorAll('i')],marks=[...track.querySelectorAll('mark')],samples=[];const color=e=>getComputedStyle(e).backgroundColor;
  const probe=document.createElement('span');probe.style.cssText='position:fixed;left:0;top:0;width:1px;height:1px;visibility:hidden;forced-color-adjust:none';track.append(probe);
  const palette={};for(const k of ['Canvas','CanvasText','Highlight','Mark']){probe.style.backgroundColor=k;palette[k]=color(probe)}probe.remove();
  const point=(e,name)=>{const r=e.getBoundingClientRect();return {name,x:(r.left+r.right)/2-box.left,y:(r.top+r.bottom)/2-box.top,color:color(e),width:r.width}};
  fill.forEach((e,i)=>{if(e.getBoundingClientRect().width>0.5)samples.push(point(e,'fill'+i))});marks.forEach((e,i)=>samples.push(point(e,'mark'+i)));
  if(!track.classList.contains('duplex')){const end=fill[0].getBoundingClientRect().right,points=[.3,.5,.7].map(a=>end+(q.right-end)*a);let x=points.find(a=>marks.every(m=>Math.abs(a-(m.getBoundingClientRect().left+1))>4));if(x!==undefined)samples.push({name:'empty',x:x-box.left,y:(q.top+q.bottom)/2-box.top,color:color(track)});}
  return {box:[box.width,box.height],width:q.width,samples,palette,fillWidths:fill.map(e=>e.getBoundingClientRect().width),track:color(track),text:t.querySelector('.nf-tile-v').textContent,markCount:marks.length};});
 const shot=await tile.screenshot({animations:'disabled'});
 const actual=await p.evaluate(async({png,geo})=>{const img=new Image();img.src='data:image/png;base64,'+png;await img.decode();const cv=document.createElement('canvas');cv.width=img.width;cv.height=img.height;const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);
 const col=c=>{const x=document.createElement('canvas');x.width=x.height=1;const a=x.getContext('2d');a.fillStyle=geo.track;a.fillRect(0,0,1,1);a.fillStyle=c;a.fillRect(0,0,1,1);return Array.from(a.getImageData(0,0,1,1).data).slice(0,3)};
 return geo.samples.map(s=>{const x=Math.min(cv.width-1,Math.max(0,Math.floor(s.x*cv.width/geo.box[0]))),y=Math.min(cv.height-1,Math.max(0,Math.floor(s.y*cv.height/geo.box[1])));return {...s,px:Array.from(g.getImageData(x,y,1,1).data).slice(0,3),rgb:col(s.color)}});},{png:shot.toString('base64'),geo});
 assert(geo.width>20&&geo.text.trim()&&!/NaN|Infinity|undefined/.test(geo.text));assert.equal(geo.markCount,key==='wan'?0:2);assert(actual.every(x=>x.width===undefined||x.width>0),'expected nonzero measured fill and marks');
 if(forced){
  // Match actual pixels to the resolved CSS inks, not an assumed OS RGB palette.
  for(const x of actual)assert(x.px.every((v,i)=>Math.abs(v-x.rgb[i])<=25),key+' genuine painted pixel '+JSON.stringify(x));
  const first=actual.find(x=>x.name=== (uploadOnly?'fill1':'fill0'));
  assert(first&&first.color!==geo.track,key+' level indistinguishable from track');
  for(const m of actual.filter(x=>x.name.startsWith('mark')))assert.notEqual(m.color,geo.track,key+' invisible threshold');
  if(key==='wan'){if(uploadOnly){assert(geo.fillWidths[0]<0.5&&geo.fillWidths[1]>20,'zero download must not paint a segment');assert(!actual.some(x=>x.name==='fill0'));}else{assert(geo.fillWidths.every(w=>w>0.5));const up=actual.find(x=>x.name==='fill1');assert(up&&up.color!==geo.track,'upload indistinguishable from track');assert.notEqual(first.color,up.color,'fixture OS palette must distinguish duplex directions');}}
 }
 else{assert.notEqual(geo.track,actual[0].color,key+' regular track/level contrast');}
 return {key,forced,geo,actual};}
(async()=>{const b=await pw[engine].launch(opts);let count=0;try{const p=await lab(b,'overview',{width:725,height:900});await p.emulateMedia({forcedColors:'active',contrast:'more',colorScheme:'dark'});assert(await p.evaluate(()=>matchMedia('(forced-colors:active)').matches));for(const id of ['glass',ids.includes('materialglass')?'materialglass':'win11'].filter(k=>ids.includes(k))){await open(p);await pane(p,'theme');await p.locator('.nf-pop.open [data-pane=theme] .nf-presets').first().locator('button').nth(ids.indexOf(id)).click();assert.equal(await p.evaluate(()=>Nightfall.prefs().preset),id);await pane(p,'look');await group(p,'Шрифт','Гуманист');await group(p,'Цвета графиков','Контраст');await pane(p,'ov');await choice(p,'ovTilePhoneFace','same');await choice(p,'ovTileFace','instruments');await close(p);await p.evaluate(()=>Nightfall.set('mode','dark'));await p.waitForFunction(()=>['cpu','mem','temp','wan'].every(k=>document.querySelector('[data-tile='+k+'] .nf-ov-meter-track')));
 for(const [w,shape] of [[724,'hex'],[725,'oval'],[726,'star']]){await p.setViewportSize({width:w,height:900});await open(p);await pane(p,'ov');await choice(p,'ovTileForm',shape);await close(p);await p.waitForFunction(s=>['cpu','mem','temp','wan'].every(k=>document.querySelector('[data-tile='+k+']')?.nfContour?.shape===s),shape);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),w);for(const k of ['cpu','mem','temp','wan']){const result=await pixels(p.locator('[data-tile='+k+']'),true,k);count++;console.log('PASS',engine,id,w,shape,k,result.actual.map(v=>[v.name,v.px]));}}
 // Disabling forced colors restores authored fills; no permanent forced palette.
 await p.emulateMedia({forcedColors:'none',contrast:'more',colorScheme:'dark'});assert(!(await p.evaluate(()=>matchMedia('(forced-colors:active)').matches)));await open(p);await pane(p,'look');await group(p,'Стекло и размытие','Выключено');await close(p);for(const k of ['cpu','mem','temp','wan']){await pixels(p.locator('[data-tile='+k+']'),false,k);count++;}await p.emulateMedia({forcedColors:'active',contrast:'more',colorScheme:'dark'});}
 await p.evaluate(()=>{const old=window.__exec;let held=null;window.__exec=async(c,a)=>{const s=await old(c,a);if(!String(c).endsWith('nightfall-stats'))return s;const d=JSON.parse(s);if(held===null)held=d.net[0][1];d.net[0][1]=held;return JSON.stringify(d)}});await p.waitForFunction(()=>{const t=document.querySelector('[data-tile=wan]');return t.querySelector('.nf-tile-v')?.textContent.includes('0 бит/с')&&t.querySelector('.nf-ov-meter-track i+i')?.style.flex.startsWith('1')},null,{timeout:25000});await pixels(p.locator('[data-tile=wan]'),true,'wan',true);count++;console.log('PASS',engine,'upload-only zero down');
 assert.deepEqual(errors,[]);console.log('PASS forced-color meter pixel regression',engine,count);}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
