'use strict';
// Real Nightfall personalization panel, isolated browser/local fixtures only.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const assets=path.join(__dirname,'../luci-theme-nightfall/htdocs/luci-static/nightfall');
const map={chartRange:['range','Диапазон min–max'],chartHeat:['heat','Тепловая лента'],chartDistribution:['distribution','Распределение'],chartZones:['zones','Зоны загрузки'],chartDuplex:['duplex','Два направления WAN'],chartCorrelation:['correlation','Скорость ↔ задержка']};
const keys=Object.keys(map),off=Object.fromEntries(keys.map(k=>[k,false])),on=Object.fromEntries(keys.map(k=>[k,true]));
const kinds=['Заливка','Линия','Столбики','Ступени','Точки измерений','Линия с точками'];
const styles={
 glass:{style:'glass',glass:'on',bg:'mica'},
 fluent:{style:'',glass:'on',bg:'mica'},
 mac:{style:'mac',glass:'on',bg:'flat'},
 material:{style:'',materialMode:true,materialGlass:false,bg:'material',glass:'off'},
 materialglass:{style:'',materialMode:true,materialGlass:true,bg:'material',glass:'on'}
};
const html=`<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><script src="/nightfall.js"></script><link rel="stylesheet" href="/cascade.css"></head><body class="nf-app" data-page="admin-status-overview"><header><a class="brand">Demo</a><ul id="topmenu" class="nav"></ul><div id="indicators"></div><button class="nf-pers">Персонализация</button></header><main id="maincontent"><div id="view"></div></main></body></html>`;
function row(p,k){return p.locator('.nf-pane[data-pane="look"] label.nf-pop-row').filter({has:p.getByText(map[k][1],{exact:true})});}
function ctl(p,k){return row(p,k).locator('input')}
async function panel(p,tab='look'){
 if(!await p.locator('.nf-pop.open').count())await p.locator('.nf-pers-main').evaluate(e=>e.click());
 await p.locator('.nf-pop.open').waitFor({state:'visible'});
 await p.locator('.nf-tabs [data-t="'+tab+'"]').click();
}
async function state(p,expected,chart,{ui=true,stored=false}={}){
 const current=await p.evaluate(({keys,stored})=>{const prefs=stored?JSON.parse(localStorage.getItem('nightfall-prefs-v1')):Nightfall.prefs();
 return {chart:prefs.chart,flags:Object.fromEntries(keys.map(k=>[k,prefs[k]])),domChart:document.documentElement.dataset.nfChart,attrs:Object.fromEntries(keys.map(k=>[k,document.documentElement.getAttribute('data-nf-chart-'+k.slice(5).toLowerCase())]))};},{keys,stored});
 assert.equal(current.chart,chart);assert.equal(current.domChart,chart);assert.deepEqual(current.flags,expected);
 assert.deepEqual(current.attrs,Object.fromEntries(keys.map(k=>[k,expected[k]?'on':'off'])));
 if(ui){
  assert.deepEqual(await p.getByRole('group',{name:'Графики',exact:true}).getByRole('button').allTextContents(),kinds);
  for(const k of keys)assert.equal(await ctl(p,k).isChecked(),expected[k],k+' UI');
 }
}
async function fixture(b,initial,w=1450){
 const p=await b.newPage({viewport:{width:w,height:w<750?844:980},isMobile:w<750,hasTouch:w<750});let remote=null;const errors=[],unexpected=[];
 p.on('pageerror',e=>errors.push(String(e)));
 await p.addInitScript(initial=>{String.prototype.format ||=function(...a){let i=0;return this.replaceAll('%s',()=>a[i++]??'')};if(!localStorage.getItem('nightfall-prefs-v1')){localStorage.setItem('nightfall-prefs-v1',JSON.stringify(initial));localStorage.setItem('nightfall-prefs-t',String(Date.now()));}},{...initial,motion:false,updCheck:false});
 await p.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!=='http://preferences.test'){unexpected.push(u.origin);return r.abort();}
 if(u.pathname==='/')return r.fulfill({contentType:'text/html; charset=utf-8',body:html});
 if(u.pathname==='/prefs.json'&&remote)return r.fulfill({contentType:'application/json',body:JSON.stringify(remote)});
 const f=path.resolve(assets,u.pathname.slice(1));return f.startsWith(assets+'/')&&fs.existsSync(f)&&fs.statSync(f).isFile()?r.fulfill({path:f}):r.fulfill({status:404,body:''});});
 await p.goto('http://preferences.test/');return {p,errors,unexpected,setRemote:d=>remote=d};
}
(async()=>{for(const engine of (process.env.NF_ENGINE?[process.env.NF_ENGINE]:['chromium','webkit'])){
 const b=await (engine==='chromium'?chromium:webkit).launch(engine==='chromium'&&process.env.NF_CHROME?{executablePath:process.env.NF_CHROME,args:['--disable-gpu','--renderer-process-limit=1','--no-zygote']}:{});let checked=0;
 try{
  for(const [style,prefs] of Object.entries(styles))for(const w of [390,1450]){
   const {p,errors,unexpected}=await fixture(b,{...prefs,mode:w<750?'dark':'light',chart:'line-points'},w);
   try {await panel(p);await state(p,off,'line-points');
    const before=await p.evaluate(()=>Nightfall.prefs());
    for(const k of keys){await row(p,k).click();assert.equal(await ctl(p,k).isChecked(),true,k+' toggle');}
    await state(p,on,'line-points',{ui:true,stored:true});
    const after=await p.evaluate(()=>Nightfall.prefs());
    assert.deepEqual(after,Object.assign({},before,on),'no unrelated preferences changed');
    assert(await row(p,'chartRange').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'clipped row');
    if(process.env.NF_CAPTURE_DIR&&style==='glass'&&w===1450){
     await row(p,'chartRange').evaluate(e=>e.scrollIntoView({block:'center',inline:'nearest'}));await p.screenshot({path:path.join(process.env.NF_CAPTURE_DIR,'chart-switches-'+engine+'.png')});
    }
    await p.locator('.nf-pop.open .nf-pop-x').click();await panel(p);await state(p,on,'line-points');
    await p.reload();await panel(p);await state(p,on,'line-points',{stored:true});
    await row(p,'chartDistribution').click();await state(p,{...on,chartDistribution:false},'line-points',{stored:true});
    await p.getByRole('group',{name:'Графики',exact:true}).getByRole('button',{name:'Ступени',exact:true}).click();
    await state(p,{...on,chartDistribution:false},'step',{stored:true});
    assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);checked++;console.log('PASS',engine,style,w);
   }finally{await p.close();}
  }
  const {p,errors,unexpected,setRemote}=await fixture(b,{mode:'light',style:'glass',chart:'area'});
  try{
   // Old local values, remote backup, theme-code imports and JSON exports must
   // migrate the former mutually exclusive mode without modifying other keys.
   for(const k of keys){
    await p.evaluate(({mode})=>{const old=JSON.parse(localStorage.getItem('nightfall-prefs-v1'));for(const key of Object.keys(old))if(/^chart(Range|Heat|Distribution|Zones|Duplex|Correlation)$/.test(key))delete old[key];old.chart=mode;old.chartPal='warm';localStorage.setItem('nightfall-prefs-v1',JSON.stringify(old));},{mode:map[k][0]});
    await p.reload();await panel(p);await state(p,{...off,[k]:true},'area');
    assert.equal(await p.evaluate(()=>Nightfall.prefs().chartPal),'warm');
   }
   await panel(p,'more');const input=p.locator('input[accept="application/json,.json"]');
   await input.setInputFiles({name:'settings.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({v:1,prefs:{chart:'heat',...Object.fromEntries(keys.filter(k=>k!=='chartHeat').map(k=>[k,false])),chartPal:'neon'}}))});
   await p.waitForFunction(()=>Nightfall.prefs().chartHeat===true&&Nightfall.prefs().chartCorrelation===false);
   await panel(p);await state(p,{...off,chartHeat:true},'area');
   await panel(p,'more');
   await p.evaluate(()=>{window.nfChartExport=null;const orig=URL.createObjectURL.bind(URL);URL.createObjectURL=b=>{if(b.type==='application/json')window.nfChartExport=b;return orig(b)}});
   await p.getByRole('button',{name:'В файл',exact:true}).click();
   const exported=await p.evaluate(async()=>JSON.parse(await window.nfChartExport.text()));
   for(const k of keys)assert.equal(exported.prefs[k],k==='chartHeat');
   assert.equal(exported.prefs.chart,'area');assert.equal(exported.prefs.chartPal,'neon');
   setRemote({t:Date.now()+10000,p:{chart:'duplex',chartPal:'cool',style:'glass',mode:'light'}});
   await p.getByRole('button',{name:'С роутера',exact:true}).click();
   await p.waitForFunction(()=>Nightfall.prefs().chartDuplex===true);
   await panel(p);await state(p,{...off,chartDuplex:true},'area',{stored:true});
   await panel(p,'theme');await p.locator('.nf-ed-open').click();
   const code=p.locator('.nf-ed-code');await code.fill('NF1:'+Buffer.from(JSON.stringify({chart:'distribution',...Object.fromEntries(keys.filter(k=>k!=='chartDistribution').map(k=>[k,false]))}),'utf8').toString('base64'));
   await p.getByRole('button',{name:'Применить код',exact:true}).click();
   await state(p,{...off,chartDistribution:true},'area',{ui:false,stored:true});
   await p.getByRole('button',{name:'Показать код моей темы',exact:true}).click();
   const decoded=JSON.parse(Buffer.from((await code.inputValue()).slice(4),'base64').toString('utf8'));for(const k of keys)assert.equal(decoded[k],k==='chartDistribution');
   assert.equal(decoded.chart,'area');
   await p.locator('.nf-ed.open .nf-pop-x').click();await panel(p,'more');
   await p.getByRole('button',{name:'Сбросить всё',exact:true}).click();await panel(p);await state(p,off,'area',{stored:true});
   assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);console.log('PASS',engine,'all 6 legacy local migrations, JSON import/export, remote sync, NF1 theme code import/export, reset');
  }finally{await p.close();}
  console.log('TOTAL',engine,checked,'appearance panels and all preference paths');
 }finally{await b.close();}
}})().catch(e=>{console.error(e);process.exit(1)});
