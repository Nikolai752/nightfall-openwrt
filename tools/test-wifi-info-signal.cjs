'use strict';
// Open the real Overview Wi-Fi, storage, and daily traffic dialogs in the
// production browser fixture. Only the RPC boundary is synthetic.
const assert=require('node:assert/strict');
const {lab,errors}=require('./test-overview-studio.cjs'),pw=require('playwright');
const engine=process.env.NF_TEST_ENGINE||'chromium';
const opts={...(engine==='chromium'?{args:['--disable-gpu','--renderer-process-limit=1']}:{}),...(process.env.NF_TEST_BROWSER_EXEC?{executablePath:process.env.NF_TEST_BROWSER_EXEC}:{})};
const cases=[
 [-48,'signal-ok','отлично'],[-59,'signal-ok','отлично'],[-60,'signal-ok','отлично'],
 [-61,'signal-ok','хорошо'],[-67,'signal-ok','хорошо'],
 [-68,'signal-warn','слабовато'],[-75,'signal-warn','слабовато'],
 [-76,'signal-bad','плохо'],[-85,'signal-bad','плохо'],[-119,'signal-bad','плохо'],
 [-120,'signal-bad','плохо'],[-127,'signal-bad','плохо'],['-55','signal-ok','отлично'],
 [null,null,null],[0,null,null],[1,null,null],[-128,null,null],['',null,null],['invalid',null,null]
].map(([value,kind,label],i)=>({value,kind,label,mac:'02:00:00:00:00:'+String((160+i).toString(16)).padStart(2,'0')}));
const frame=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
async function open(p,key){const tile=p.locator('[data-tile='+key+']');await tile.click();const d=p.locator('.nf-dlg[aria-modal=true]');await d.waitFor({state:'visible'});await p.waitForFunction(()=>{const e=document.querySelector('.nf-dlg[aria-modal=true]');return e&&e.closest('.nf-dlg-bg').classList.contains('on')&&!e.textContent.includes('Загружаю…')},null,{timeout:10000});await frame(p);assert(await d.locator('.nf-dlg-x').evaluate(e=>e===document.activeElement));return {tile,d};}
async function close(p,o){await p.keyboard.press('Escape');await o.d.waitFor({state:'detached'});assert(await o.tile.evaluate(e=>document.activeElement===e));}
async function set(p,o){await p.evaluate(o=>Object.entries(o).forEach(([k,v])=>Nightfall.set(k,v)),o);await frame(p)}
async function theme(p,preset,tone,width){
 const styles={macos:['macOS','mac'],glass:['Liquid Glass','glass']};
 const [label,style]=styles[preset];
 // Use visible controls, exactly as on the router (including the Theme tab).
 const pers=p.locator('.nf-pers-main');
 if(!await pers.isVisible())await p.locator('.nf-burger').click();
 await pers.click();
 await p.locator('.nf-pop.open button[data-t="theme"]').click();
 const button=p.locator('.nf-pop.open [data-pane=theme] .nf-presets[aria-label="Стиль"] button').filter({hasText:new RegExp('^'+label+'$')});
 await button.click();
 await p.locator('.nf-pop.open .nf-pop-x').click();
 const openNav=p.locator('body.nf-nav-open .nf-burger');if(await openNav.isVisible())await openNav.click();
 await set(p,{mode:tone,ovHide:'',ovGroup:false,ovTileFace:'trends',ovTilePhoneFace:'same',ovTileForm:width===320?'circle':'stock',ovAge:true,ovAttention:false,ovDetailsPlace:'center'});
 const actual=await p.evaluate(()=>[Nightfall.prefs().preset,document.documentElement.getAttribute('data-nf-style')]);
 assert.deepEqual(actual,[preset,style]);
}
async function reading(o){
 return o.d.locator('.nf-info-row').evaluateAll(rows=>rows.map(r=>{const b=r.querySelector('b'),bar=r.querySelector('.nf-info-bar i');return {name:r.querySelector('span')?.textContent||'',text:b?.textContent||'',kind:bar?.className??null,width:bar?.style.width??null,color:bar?getComputedStyle(bar).backgroundColor:null};}));
}
async function verifySignal(o){
 const rows=await reading(o);assert.equal(rows.length,cases.length);
 const colors={};
 for(const c of cases){const r=rows.find(x=>x.name.toLowerCase().includes(c.mac));assert(r,'missing synthetic radio station '+c.mac);
  if(c.kind){assert(r.text.includes(c.value+' дБм')&&r.text.includes(c.label),'signal label '+JSON.stringify([c,r]));assert.equal(r.kind,c.kind,'semantic signal class '+JSON.stringify([c,r]));const p=Math.max(2,Math.min(100,(Number(c.value)+95)*100/50));assert.equal(r.width,p+'%','original signal width');assert(r.color&&r.color!=='rgba(0, 0, 0, 0)');colors[c.kind]=r.color;}
  else{assert(r.text.startsWith('–'),'unknown signal rendered as data '+JSON.stringify([c,r]));assert.equal(r.kind,null,'unknown signal must have no bar');assert.equal(r.color,null);}
 }
 assert.equal(new Set(Object.values(colors)).size,3);
 const [gr,gg,gb]=colors['signal-ok'].match(/\d+/g).map(Number),[wr,wg,wb]=colors['signal-warn'].match(/\d+/g).map(Number),[br,bg,bb]=colors['signal-bad'].match(/\d+/g).map(Number);
 assert(gg>gr&&gg>gb&&wr>wg&&wg>wb&&br>bg&&br>bb,'semantic green/amber/red '+JSON.stringify(colors));
 return colors;
}
(async()=>{
 let checked=0,opens=0;
 for(const [width,preset,tone] of [[320,'macos','light'],[1450,'glass','dark']]){
  const b=await pw[engine].launch(opts);try{
   const p=await lab(b,'overview',{width,height:900});await theme(p,preset,tone,width);
   // Matched real screenshot: stock fixture's four clients, same theme, same
   // viewport, before modifying synthetic RPC. No screenshot by default.
   let o=await open(p,'cli');opens++;
   if(process.env.NF_WIFI_INFO_SHOT&&width===320){await p.keyboard.press('Tab');await p.keyboard.press('Shift+Tab');await p.screenshot({path:process.env.NF_WIFI_INFO_SHOT,fullPage:false});}
   await close(p,o);
   await p.evaluate(cases=>{
    const f=window.__overviewFixture,old=f.rpc;window.__wifiInfoMode='values';
    f.rpc=(spec,dev)=>{if(spec.method!=='assoclist')return old(spec,dev);if(window.__wifiInfoMode==='outage')return Promise.reject(Error('synthetic unavailable radio'));if(window.__wifiInfoMode==='empty')return Promise.resolve({results:[]});
     return Promise.resolve({results:cases.map(c=>({mac:c.mac,signal:c.value,noise:-95,rx:{rate:288000},tx:{rate:432000}}))});
    };
    const exec=window.__exec;window.__exec=async(c,a=[])=>{
     const k=String(c).split('/').pop();
     if(k==='nightfall-stats'){const d=JSON.parse(await exec(c,a));d.flash=[1000,950];d.tmp=[1000,800];d.mem={total:1000,avail:500};return JSON.stringify(d)}
     if(k==='nightfall-history'&&a[0]==='traffic'){const now=new Date(),date=n=>new Date(now.getTime()-n*86400000).toISOString().slice(0,10).replace(/-/g,'');return JSON.stringify({today:date(0),rows:[[date(0),950,50],[date(1),750,50],[date(2),450,50]]})}
     return exec(c,a);
    };
   },cases);
   o=await open(p,'cli');opens++;const colors=await verifySignal(o);checked+=cases.length;
   for(const palette of ['warm','mono','contrast']){await set(p,{chartPal:palette});assert.equal(await p.locator('html').getAttribute('data-nf-gpal'),palette);assert.deepEqual(await verifySignal(o),colors,'decorative palette must not change semantic color');checked+=cases.length;}
   await set(p,{uiStateMarks:true});assert.deepEqual(await verifySignal(o),colors);checked+=cases.length;
   await set(p,{uiStateMarks:false,chartPal:'accent'});await close(p,o);
   await p.evaluate(()=>window.__wifiInfoMode='outage');o=await open(p,'cli');opens++;assert((await o.d.innerText()).includes('Не удалось получить данные Wi‑Fi'));assert.equal((await reading(o)).length,0);await close(p,o);
   await p.evaluate(()=>window.__wifiInfoMode='empty');o=await open(p,'cli');opens++;assert((await o.d.innerText()).includes('Сейчас по Wi‑Fi никто не подключён'));assert.equal((await reading(o)).length,0);await close(p,o);
   await p.evaluate(()=>window.__wifiInfoMode='values');o=await open(p,'cli');opens++;await verifySignal(o);checked+=cases.length;await close(p,o);
   // High utilization and highest relative day remain exactly as previously
   // displayed, including thresholds/widths, not the radio color system.
   o=await open(p,'stor');opens++;assert.deepEqual((await reading(o)).filter(r=>r.kind!==null).map(r=>[r.kind,r.width]),[['low','95%'],['mid','80%'],['','50%']]);await close(p,o);
   o=await open(p,'day');opens++;assert.deepEqual((await reading(o)).filter(r=>r.kind!==null).map(r=>[r.kind,r.width]),[['low','100%'],['mid','80%'],['','50%']]);await close(p,o);
   console.log('PASS',engine,width,preset,tone,cases.length+' boundary/unknown rows, 3 decorative palettes, semantic marks, outage/empty/recovery, unchanged resource and day bars');
  }finally{await b.close()}
 }
 assert.deepEqual(errors,[]);console.log('PASS Wi-Fi info semantics',engine,checked,'row-checks,',opens,'real dialog opens');
})().catch(e=>{console.error(e);process.exit(1)});
