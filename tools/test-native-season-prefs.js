'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const repo=process.argv[2]||path.resolve(__dirname,'..');
const assets=path.resolve(repo,'luci-theme-nightfall/htdocs/luci-static/nightfall');
const oldGallery={mode:12,favs:[4,12],styles:{12:[19,5,4,3]},fall9:4,magic:7,hue:2,lights:true,gifts:true,legacySentinel:'keep'};
const modernGallery={mode:84,favs:[84],styles:{84:[18,4,5,2]},fall9:6,magic:10,hue:3,lights:true,ambientEvents:true,legacySentinel:'modern'};
const KEY='nightfall-prefs-v1', V10='nightfall.winter.blue.v10',V11='nightfall.winter.blue.v11';
async function scenario(browser,name,viewport,given,gallery,expected){
 let p=await browser.newPage({viewport,hasTouch:viewport.width<600});
 p.setDefaultTimeout(7500);
 let errors=[],external=[],loaded=[];
 p.on('pageerror',e=>errors.push(String(e)));
 await p.route('**/*',r=>{
  const u=new URL(r.request().url()),file=u.pathname.slice(1);
  if(u.hostname!=='season-prefs.test'){external.push(u.origin);return r.abort();}
  if(!file)return r.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><script src="/nightfall.js"></script><script defer src="/seasons/loader.js"></script><link rel="stylesheet" href="/cascade.css"><body class="nf-app"><header><button class="nf-pers">Тема</button></header><main id="maincontent"><div id="view"></div></main></body></html>'});
  if(file.endsWith('.json'))return r.fulfill({json:{}});
  if(!/^(nightfall\.js|cascade\.css|season-core\.js|seasons\/[a-z-]+\.js)$/.test(file))return r.abort();
  loaded.push(file);return r.fulfill({path:path.join(assets,file)});
 });
 await p.addInitScript(({given,gallery,KEY,V10,V11})=>{
    String.prototype.format=function(){return this.toString();};
    if(sessionStorage.getItem('prefsFixtureInitialized'))return;
    localStorage.setItem(KEY,JSON.stringify(given));
    localStorage.setItem('nightfall-prefs-t',String(Date.now()));
    localStorage.setItem(given.snowPileScaleV2?V11:V10,JSON.stringify(gallery));
    sessionStorage.setItem('prefsFixtureInitialized','1');
 },{given,gallery,KEY,V10,V11});
 try{
  async function open(){
   await p.evaluate(()=>document.querySelector('.nf-pers-main').click());
   await p.locator('.nf-pop [data-t="look"]').click();
   await p.locator('.nf-world-launch').click();
   const d=p.locator('dialog.nf-world[open]');await d.waitFor();
   await d.locator('.nfw-open').waitFor();
   return d;
  }
  async function verify(d,wind){
   assert.equal(await d.getByLabel('Высота сугроба',{exact:true}).inputValue(),String(expected.pile));
   assert.equal(await d.getByLabel('Сила ветра',{exact:true}).inputValue(),String(wind));
   assert.equal(await d.getByLabel('Интерактивность',{exact:true}).isChecked(),false);
   assert.equal(await d.getByLabel('Животные',{exact:true}).isChecked(),expected.animals);
   assert.equal(await d.getByLabel('Время суток',{exact:true}).inputValue(),expected.time);
   assert.equal(await d.getByLabel('Погода',{exact:true}).inputValue(),expected.weather);
   assert.equal(await d.getByLabel('Производительность',{exact:true}).inputValue(),expected.quality);
   assert.equal(await d.locator('.nfw-fall-effect').inputValue(),String(gallery.fall9));
   assert.equal(await d.locator('.nfw-cursor-effect').inputValue(),String(gallery.magic));
   assert.equal(await d.locator('.nfw-aurora-hue').inputValue(),String(gallery.hue));
   assert.equal(await d.locator('.nfw-garland').isChecked(),true);
   assert.deepEqual(await p.evaluate(()=>{let a=document.documentElement.dataset;return [a.nfBg,a.nfSnowPile,a.nfWorldTime,a.nfWorldWeather,a.nfWorldQuality,a.nfWorldAnimals,a.nfWorldInteract,a.nfSnowInteraction]}),['snow',String(expected.pile),expected.time,expected.weather,expected.quality,expected.animals?'on':'off','off','off']);
   assert.equal(await p.locator('#nf-winter-lake').count(),1);
   await d.locator('.nfw-open').click();
   let dlg=p.locator('.nfw-dlg[open]');assert.equal(await dlg.locator('.nfw-item').count(),85);
   assert.equal(await dlg.locator('.nfw-item').nth(gallery.mode).getAttribute('aria-pressed'),'true');
   for(const i of gallery.favs)assert.equal(await dlg.locator('.v5heart').nth(i).getAttribute('aria-pressed'),'true');
   assert.equal(await dlg.locator('.v5heart[aria-pressed=true]').count(),gallery.favs.length);
   await dlg.getByRole('button',{name:'Конструктор',exact:true}).click();
   assert.equal(await dlg.locator('select.v5picker').inputValue(),String(gallery.mode));
   const a=await dlg.locator('.v5strip').evaluateAll(rows=>rows.map(row=>Array.from(row.querySelectorAll('button')).findIndex(b=>b.getAttribute('aria-pressed')==='true')));
   assert.deepEqual(a,gallery.styles[gallery.mode]);
   await dlg.locator('.v5save').click();
   assert.equal(await dlg.count(),0);
  }
  await p.goto('http://season-prefs.test/');
  let d=await open();await verify(d,given.snowWind);
  // One genuine range keyboard event makes the normalized preference profile persist.
  const wind=d.getByLabel('Сила ветра',{exact:true});await wind.focus();await wind.press('ArrowRight');
  let saved=await p.evaluate(KEY=>JSON.parse(localStorage.getItem(KEY)),KEY);
  assert.equal(saved.snowPile,expected.pile);assert.equal(saved.snowPileScaleV2,true);
  assert.equal(saved.worldInteract,false);assert.equal(saved.snowInteraction,false);
  assert.equal(saved.snowWind,given.snowWind+5);
  if(!given.snowPileScaleV2)assert.deepEqual(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),V10),gallery);
  let winter=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),V11);
  for(const [k,v]of Object.entries(gallery))assert.deepEqual(winter[k],v);
  await d.getByRole('button',{name:'Закрыть',exact:true}).click();
  await p.reload();
  d=await open();await verify(d,given.snowWind+5);
  saved=await p.evaluate(KEY=>JSON.parse(localStorage.getItem(KEY)),KEY);
  assert.equal(saved.snowPile,expected.pile);assert.equal(saved.snowPileScaleV2,true);
  assert.equal(saved.worldInteract,false);assert.equal(saved.snowInteraction,false);
  assert.equal(saved.worldTime,expected.time);assert.equal(saved.worldWeather,expected.weather);assert.equal(saved.worldQuality,expected.quality);assert.equal(saved.worldAnimals,expected.animals);
  assert.equal(await p.locator('#nf-snow-canvas').count(),1);
  assert.deepEqual(errors,[]);
  // All non-local routes are intercepted; real weather with no coordinates must not make any external calls.
  assert.deepEqual(external,[]);
  assert(loaded.includes('seasons/winter.js')&&loaded.includes('seasons/landscape.js'));
  console.log('PASS',name,'pile',given.snowPile,'->',expected.pile,'reload stable; gallery',gallery.mode,'wind',saved.snowWind,'no external traffic');
 }finally{await p.close()}
}
(async()=>{let b=await chromium.launch();try{
 await scenario(b,'v1.33.2 old desktop',{width:1280,height:840},{bg:'snow',mode:'dark',snowInteraction:false,snowPile:70,snowWind:35},oldGallery,{pile:105,animals:true,time:'auto',weather:'random',quality:'auto'});
 await scenario(b,'v1.33.2 old mobile low value',{width:390,height:844},{bg:'snow',mode:'light',snowInteraction:false,snowPile:50,snowWind:35},oldGallery,{pile:75,animals:true,time:'auto',weather:'random',quality:'auto'});
 await scenario(b,'test.6 modern mobile',{width:390,height:844},{bg:'snow',mode:'dark',snowInteraction:true,worldInteract:false,snowPile:200,snowPileScaleV2:true,snowWind:85,worldTime:'night',worldWeather:'real',worldQuality:'eco',worldAnimals:false},modernGallery,{pile:200,animals:false,time:'night',weather:'real',quality:'eco'});
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
