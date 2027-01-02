'use strict';
const fs=require('fs'),path=require('path'),vm=require('module');
const root=process.env.NF_TEST_REPO||path.join(__dirname,'..');
// Tests use fictional telemetry and BCP-38/documentation addresses only.
const studioFixture={temperature:57000,wds:false};
const src=fs.readFileSync(root+'/tools/smoke-monitor.js','utf8');
const core=src.slice(0,src.indexOf('// Regression: the real router log severity'));
const wrapper=new vm(root+'/tools/_nf368_local.js');wrapper.filename=root+'/tools/_nf368_local.js';wrapper.paths=vm._nodeModulePaths(path.dirname(wrapper.filename));wrapper._compile(core+'\nmodule.exports={EXEC,SRC,MODULES,BOOT};',wrapper.filename);const {EXEC,SRC,MODULES,BOOT}=wrapper.exports;

const bgLinks=Array.from(fs.readdirSync(root+'/luci-theme-nightfall/htdocs/luci-static/nightfall/backgrounds')).filter(x=>x.endsWith('.css')).sort().map(x=>'<link rel="stylesheet" href="/luci-static/nightfall/backgrounds/'+x+'">').join('')+'<link rel="stylesheet" media="only screen and (max-device-width: 854px)" href="/luci-static/nightfall/mobile.css">';
const ovFile=fs.readFileSync(root+'/tools/smoke-overview.js','utf8');
const OVSRC=fs.readFileSync(root+'/luci-theme-nightfall/htdocs/luci-static/resources/nightfall-overview.js','utf8');
let ovBoot=ovFile.slice(ovFile.indexOf('const BOOT = ')+13,ovFile.indexOf('\n(async () =>')).trim().replace(/;$/,'');
ovBoot=eval(ovBoot).replace('window.Nightfall = { set() {}, layout() {}, prefs: () => ({}) };','').replace("spec.object === 'service'","spec.method === 'getHostHints' ? { '02:00:00:00:00:10': {name:'Ноутбук'}, '02:00:00:00:00:20':{name:'Телефон'},'02:00:00:00:00:30':{name:'Телевизор'},'02:00:00:00:00:40':{name:'Планшет'} } : spec.object === 'service'").replace("{ interface: [] }","{ interface: [{interface:'wan',up:true,l3_device:'wan',device:'wan',route:[{target:'0.0.0.0'}]}] }");
const now=Math.floor(Date.now()/1000);
let j=0;
const histRows=Array.from({length:240},(_,i)=>[now-(239-i)*15,Math.round(22+10*Math.sin(i*.65)+5*Math.cos(i*.22)),32,57,Math.round(6e6+4e6*Math.sin(i*.5)*Math.cos(i*.23)),Math.round(8e5+4e5*Math.sin(i*.35)),4,12+Math.round(5*Math.sin(i*.8)),0,96]);
const fakeClients=[['192.0.2.10','02:00:00:00:00:10','Ноутбук'],['192.0.2.20','02:00:00:00:00:20','Телефон'],['192.0.2.30','02:00:00:00:00:30','Телевизор'],['192.0.2.40','02:00:00:00:00:40','Планшет']];
async function safeFixture(c,a=[]){
 const n=path.basename(c);
 if(n==='nightfall-stats'){if(studioFixture.statsFailures>0){studioFixture.statsFailures--;return '{';}if(!studioFixture.seedAdversity)j++;return JSON.stringify({up:521000+j*8,load:[.32,.42,.29],cpu:[[2000+j*90,0,500+j*40,9000+j*670,0,0,0,0],[1000+j*43,0,200+j*20,4500+j*337,0,0,0,0]],mem:{total:524288,free:172000,avail:351000,buffers:15000,cached:140000,shmem:2000,sreclaim:6000,swap:0,swapfree:0},flash:[190000,35200],tmp:[250000,6500],temps:[['cpu-thermal',studioFixture.temperature]],fans:[],net:[['wan',900e6+j*48e6,900000,0,0,120e6+j*7.4e6,300000,0,0],['br-lan',.5e9+j*44e6,800000,0,0,430e6+j*5e6,700000,0,0]],ct:[324,32768],procs:[[100,'collector',2048,100],[101,'observer',1024,30]],self:[[100,'collector',2048,100,1],[101,'observer',1024,30,1]],selfMeta:{lite:0,observer:1,bot:0,step:15,dnsRecords:42,timing:[now,2,0],persistState:0}})}
 if(n==='nightfall-history'){
 // Optional synthetic responses for focused snapshot/keyboard/missing-data tests.
 if(a[0]==='devices'&&studioFixture.panelDevices)return JSON.stringify(studioFixture.panelDevices);
 if(a[0]==='series'&&a[1]==='fine'&&studioFixture.panelHistory)return JSON.stringify(studioFixture.panelHistory);
 if(studioFixture.seedAdversity&&a[0]==='series'&&a[1]==='fine'){
  const clock=now+3600, row=(t,cpu)=>[t,cpu,32,57,6e6,8e5,4,12,0,96];
  return JSON.stringify({now:clock,info:{started:clock-600,mode:'full'},rows:[row(clock-1,75),row(clock+20,99),null,row(clock-700,44),row(clock-8,20),row(clock-1,null),row(clock-15,15)]});
 }
 if(a[0]==='alerts'){
  // The standalone geometry matrix compares the same live content before
  // and after each optional contour. A long WebKit run must not turn a
  // single fixed fixture history sample into a genuinely expired reading.
  // Imported labs keep their original history unless explicitly opted in;
  // the adverse/stock fixture tests can deliberately exercise the 90s edge.
  const fixedSource=studioFixture.stockHistorySource;
  const sampleNow=studioFixture.freshLayoutHistory?Math.floor(Date.now()/1000):Number.isFinite(fixedSource)?fixedSource+(studioFixture.stockHistoryAge||0):now;
  const source=studioFixture.freshLayoutHistory?sampleNow:Number.isFinite(fixedSource)?fixedSource:now-(studioFixture.stockHistoryAge||0);
  if(studioFixture.freshLayoutHistory)studioFixture.lastLayoutHistorySource=source;
  return JSON.stringify({now:sampleNow,active:[],info:{started:now-600,mode:'full'},last:[[source,...histRows.at(-1).slice(1)]],rows:[[now-120,'boot','Сборщик запущен']]});
 }
 if(['series','fine','samples','history','net','hour','minute'].includes(a[0])||!a.length)return JSON.stringify({now,rows:histRows,info:{started:now-600,mode:'full'}});
 if(a[0]==='devices')return JSON.stringify({neigh:fakeClients.map(x=>[x[0],x[1],'REACHABLE']),leases:fakeClients,day:fakeClients.map((x,i)=>[x[0],(7-i)*1073741824,2e7]),rate:fakeClients.map((x,i)=>[x[0],(5-i)*220000,(4-i)*33000]),now,ts:now,info:{started:now-600,mode:'full'}});
 if(a[0]==='traffic')return JSON.stringify({rows:[[new Date().toISOString().slice(0,10).replace(/-/g,''),18*1073741824,800*1048576]]});
 if(a[0]==='apps')return JSON.stringify({enabled:true,lite:false,observer_supported:true,dnsmap:1,today:new Date().toISOString().slice(0,10).replace(/-/g,''),day:[[fakeClients[2][0],'YouTube','Direct',5*1073741824,40e6],[fakeClients[0][0],'Telegram','Direct',8*1073741824,90e6],[fakeClients[3][0],'Прочее · media.test','Direct',700e6,7e6]],hist:[],icons:[],localDns:[[5054,true]]});
 if(a[0]==='wifi-wds')return JSON.stringify(studioFixture.wds?{ok:true,ports:[['phy1-ap0.sta7','phy1-ap0','',5220]],members:[['phy1-ap0.sta7','02:00:00:00:00:66','192.0.2.66','REACHABLE']]}:{ok:true,ports:[],members:[]});
 }
 if(n==='nightfall-apps')return '{"ok":true,"revision":"sample","rules":[],"catalog":[]}';
 if(n==='nightfall-block')return '{"ok":true,"devices":[],"log":[]}';
 if(n==='nightfall-notify')return '{}';
 if(n==='nightfall-history'&&a[0]==='wifi')return '{"now":0,"rows":[]}';
 return fixture(c,a);
}

const {chromium,webkit}=require('playwright');
const assets=root+'/luci-theme-nightfall/htdocs/luci-static/nightfall';
const menuSrc=fs.readFileSync(root+'/luci-theme-nightfall/htdocs/luci-static/resources/menu-nightfall.js','utf8').replace(/^'require[^\n]*\n/gm,'');
const errors=[],options={viewport:{width:1280,height:850},deviceScaleFactor:1};
const html='<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><script src="/luci-static/nightfall/nightfall.js"></script><script defer src="/luci-static/nightfall/seasons/loader.js"></script><link id="nf-css" rel="stylesheet" href="/luci-static/nightfall/cascade.css"></head><body class="nf-app lang_ru" data-page="admin-status-overview"><header><a class="brand">Nightfall · Demo</a><label class="nf-find"><input type="search" id="nf-find" placeholder="Найти страницу"></label><ul id="topmenu" class="nav"></ul><div id="indicators"></div><button class="nf-pers" type="button" aria-expanded="false"><span>Персонализация</span></button><button type="button" class="nf-burger" aria-label="Menu" aria-expanded="false" onclick="var o=document.body.classList.toggle(&quot;nf-nav-open&quot;);this.setAttribute(&quot;aria-expanded&quot;,o)"></button></header><main id="maincontent" class="container"><div id="nf-crumb" class="nf-crumb">Статус / Монитор ресурсов</div><div id="view"><div id="m"></div></div></main><footer><span>OpenWrt · демонстрационный стенд</span></footer></body></html>';
const seasonal=['spring','summer','leaves','snow'];const tabkeys=['overview','net','wifi','devs','apps','procs','svcs','diag','sec','log','hist','tg','settings'];
function fixture(c,a){if(/^(network|wifi|etherwake|wakeonlan|reboot)$/.test(path.basename(c))||a.some(x=>x==='restart'||x==='reload'||x==='reboot'))throw Error('refused writes '+c);return EXEC(c,a);}
async function lab(b,kind="monitor",vp={width:1440,height:1000}){
 const p=await b.newPage({...options,viewport:vp,isMobile:vp.width<750,hasTouch:vp.width<750});p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(String(e)));
 await p.exposeFunction('__exec',safeFixture);
 await p.addInitScript(()=>{String.prototype.format ||= function(...args){let i=0;return this.replace(/%[sdif%]/g,x=>x==='%%'?'%':String(args[i++]??''));};localStorage.setItem('nightfall-prefs-v1',JSON.stringify({style:'glass',mode:'light',glass:'on',glassTone:'auto',glassBlur:28,glassAlpha:100,bg:'mica',preset:'glass',accent:'#1266a4',worldTime:'night',worldWeather:'clear',worldAnimals:false,worldQuality:'normal',worldInteract:false,snowDensity:30,snowPile:60,snowPileScaleV2:true,navMini:false,motion:false}));localStorage.setItem('nightfall-prefs-t',String(Date.now()));});
 await p.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!=='http://nf-material.test')return r.abort(); if(u.pathname==='/page')return r.fulfill({contentType:'text/html; charset=utf-8',body:html.replace('<link id="nf-css"',bgLinks+'<link id="nf-css"')});

  if(u.pathname.startsWith('/luci-static/nightfall/')){const name=u.pathname.split('/luci-static/nightfall/')[1];const file=path.resolve(assets,name);if(file.startsWith(assets+'/')&&fs.existsSync(file)&&fs.statSync(file).isFile())return r.fulfill({path:file});}
  if(u.pathname.endsWith('.json'))return r.fulfill({json:{}});return r.fulfill({status:404,body:''});});
 await p.goto('http://nf-material.test/page');await p.waitForFunction(()=>window.Nightfall);
 if(kind==='monitor'){
 await p.addScriptTag({content:'const SRC='+JSON.stringify(SRC)+';const MODULES='+JSON.stringify(MODULES)+';\n'+BOOT});
 await p.evaluate(async()=>document.querySelector('#m').append(window.__mod.render(await window.__mod.load())));
 await p.waitForFunction(()=>window.__mod._state.last);
 }else{
 await p.evaluate(()=>{document.querySelector('#nf-crumb').textContent='Статус / Обзор';document.querySelector('#view').innerHTML='<h2>Обзор</h2><div class="cbi-section"><div class="cbi-title"><h3>Система</h3></div><div class="table"><div class="tr"><div class="td left">Имя хоста</div><div class="td left">Demo OpenWrt</div></div><div class="tr"><div class="td left">Модель</div><div class="td left">Тестовое устройство</div></div><div class="tr"><div class="td left">Версия прошивки</div><div class="td left">OpenWrt 25.12</div></div></div></div>';});
 await p.evaluate(({clients,traffic})=>{const api=traffic?new Function('baseclass','_',traffic)({extend:v=>v},v=>v):{};window.__overviewFixture={
 module:n=>n==='nightfall-monitor-traffic'?api:{identify:()=>null},
 rpc(spec,dev){
  if(spec.method==='status')return Promise.resolve({radio0:{up:true,config:{band:'5g'},interfaces:[{ifname:'phy0-ap0',config:{mode:'ap',ssid:'Demo Wi-Fi'}}]}});
  if(spec.method==='devices')return Promise.resolve({devices:['phy0-ap0']});
  if(spec.method==='assoclist')return Promise.resolve({results:clients.map((x,i)=>({mac:x[1],signal:-48-i*5,noise:-95,rx:{rate:288000},tx:{rate:432000}}))});
  if(spec.method==='info')return Promise.resolve({mode:'Master',ssid:'Demo Wi-Fi',frequency:5180});
  return Promise.resolve({});
 }
};},{clients:fakeClients,traffic:studioFixture.wds?fs.readFileSync(root+'/luci-app-nightfall-monitor/htdocs/luci-static/resources/nightfall-monitor-traffic.js','utf8'):null});
 await p.addScriptTag({content:'const SRC='+JSON.stringify(OVSRC)+';\n'+ovBoot});
 await p.locator('.nf-live').waitFor();
 }
 await p.evaluate(({src,kind})=>{
 const E=(tag,attrs,children)=>{if(Array.isArray(tag))return document.createDocumentFragment();let e=document.createElement(tag);for(const [k,v] of Object.entries(attrs||{}))e.setAttribute(k,v);if(Array.isArray(children))e.append(...children);return e;};
 const n=(name,title,children=[])=>({name,title,children});
 const t=n('admin','LuCI',[n('status','Статус',[n('overview','Обзор'),n('devices','Устройства'),n('monitor','Монитор ресурсов')]),n('system','Система',[n('system','Система'),n('admin','Администрирование')]),n('services','Сервисы',[n('uhttpd','Веб-сервер')]),n('network','Сеть',[n('network','Интерфейсы'),n('wireless','Wi-Fi'),n('dhcp','DHCP и DNS')]),n('vpn','VPN',[n('wg','WireGuard')]),n('statistics','Статистика',[n('graphs','Графики')]),n('docker','Контейнеры',[n('containers','Контейнеры')])]);
 const L={env:{dispatchpath:['admin','status',kind==='monitor'?'monitor':'overview']},url:(...a)=>'/cgi-bin/luci/'+a.join('/')};const m=new Function('baseclass','ui','L','E','_',src)({extend:x=>x},{menu:{getChildren:t=>t.children||[]}},L,E,x=>x);document.querySelector('#topmenu').replaceChildren();m.renderMainMenu(t,'admin',0);m.bindSearch();
 },{src:menuSrc,kind});
 await p.waitForTimeout(800);
 return p;
}
async function set(p,opts){await p.evaluate(o=>{for(const [k,v] of Object.entries(o))Nightfall.set(k,v)},opts);}
async function tab(p,k){await p.locator('.nfm-ti[data-ic="'+k+'"]').click();await p.evaluate(()=>window.__runMonitorTick());}



const assert=require('node:assert/strict');
async function main(){
 // Only the standalone non-adverse layout/season matrix uses continuously
 // fresh synthetic alerts. Real rendering, geometry equality and all
 // imported negative fixtures remain unchanged.
 studioFixture.freshLayoutHistory=true;
 const engine=process.env.NF_TEST_ENGINE||'chromium',launch=engine==='chromium'?{args:['--disable-gpu','--renderer-process-limit=2']}:{};
 if(engine==='chromium'&&process.env.NF_TEST_BROWSER_EXEC)launch.executablePath=process.env.NF_TEST_BROWSER_EXEC;
 const widths=(process.env.NF_STUDIO_WIDTHS||'320,390,1450').split(',').map(Number);
 const shapes=['stock','circle','oval','squircle','bevel','capsule','hex','asym','flower','organic','pebble','star'];
 let count=0,flows=0,seasonStates=0;
 for(const width of widths){
  const b=await (engine==='webkit'?webkit:chromium).launch(launch);
  try {
   const p=await lab(b,'overview',{width,height:900});
   // Geometry comparisons must use each real preset, not a reset to Mica.
   // Request reduced motion at the browser boundary without clearing the preset.
   await p.emulateMedia({reducedMotion:'reduce'});
   await p.waitForFunction(()=>!!document.querySelector('[data-tile=wan] .nf-wan-number'));
   await p.evaluate(()=>document.querySelector('.nf-pers-main').click());
   await p.locator('.nf-pop.open').waitFor();
   const n=await p.locator('[data-pane=theme] .nf-presets button').count();assert(n>=30,'real preset list not rendered');
   const ids=process.env.NF_STUDIO_FUNCTION_ONLY?[]:process.env.NF_STUDIO_SMOKE?[0,1,2]:Array.from({length:n},(_,i)=>i);
   for(const i of ids){
    const result=process.env.NF_STUDIO_SEASONS_ONLY==='1'?(await p.evaluate(i=>document.querySelector('[data-pane=theme] .nf-presets').children[i].click(),i),0):await p.evaluate(async({i,shapes,width})=>{
     const q=s=>document.querySelector(s),grid=q('.nf-live-grid');
     q('[data-pane=theme] .nf-presets').children[i].click();
     const name=Nightfall.prefs().preset;
     const set=(k,v)=>Nightfall.set(k,v);
     const frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
     const presetBg=Nightfall.prefs().bg;
     set('ovTilePhoneFace','same');set('ovTileFace','trends');set('ovTileForm','stock');set('ovAge',false);set('ovAttention',false);set('ovGroup',false);
     const pass=(cond,msg)=>{if(!cond)throw Error(name+' '+width+': '+msg);};
     let states=0;
     for(const tone of ['light','dark']){
      set('mode',tone);const tiles=()=>Array.from(grid.querySelectorAll('.nf-tile')).filter(t=>t.getClientRects().length&&getComputedStyle(t).display!=='none');
      const vals=()=>tiles().map(t=>[t.dataset.tile,!!t.querySelector('.nf-tile-v'),t.querySelector('.nf-tile-v')?.textContent]);
      const baseline=vals().map(a=>a.slice(0,2));pass(baseline.length>=5,'missing baseline tiles');
      const geometry=()=>tiles().map(t=>{const r=t.getBoundingClientRect();return [t.dataset.tile,r.width,r.height];});
      const stockGeometry=async()=>{
       await frame();if(document.fonts)await document.fonts.ready;
       let previous='';
       for(let f=0;f<12;f++){await frame();const current=geometry(),key=JSON.stringify(current);
        if(key===previous){pass(!grid.hasAttribute('data-nf-form')&&tiles().every(t=>!t.nfContour&&!t.style.clipPath&&!t.querySelector(':scope > .nf-tile-contour')),'stock contour residue');return current;}
        previous=key;
       }
       throw Error(name+' '+width+': stock layout did not settle');
      };
      pass(Nightfall.prefs().preset===name&&Nightfall.prefs().bg===presetBg,'original preset/background lost');
      const baseShape=await stockGeometry();
      // All forms for every preset/tone/width; no I/O beyond the original fixture polling.
      for(const sh of shapes){
       set('ovTileForm',sh);await frame();pass((grid.dataset.nfForm||'stock')===sh,'form preference '+sh);
       const ts=tiles();pass(ts.length===baseline.length,'missing metrics '+sh);
       for(const t of ts){const r=t.getBoundingClientRect();pass((sh==='stock'||r.left>=-1&&r.right<=width+1)&&r.width>0&&r.height>0,'tile bounds '+sh+' '+t.dataset.tile+' '+r.left+' '+r.right);
        pass(!!t.querySelector('.nf-tile-v'),'value preserved '+sh);
        if(sh==='stock'){pass(!t.nfContour&&!t.style.clipPath,'stock clip');continue;}
        pass(t.nfContour?.shape===sh&&t.nfContour.points.length>=6&&Math.abs(t.nfContour.width-r.width)<1,'contour not synchronized '+sh);
        if(sh==='circle')pass(Math.abs(r.width-r.height)<2,'not a true circle');
        const v=t.querySelector('.nf-tile-v'),vr=v.getBoundingClientRect(),c=t.nfContour;const x=(vr.left+vr.width/2-r.left)/r.width,y=(vr.top+vr.height/2-r.top)/r.height;
        pass(c.top(x)!=null&&y>=c.top(x)-.02,'value outside '+sh);
       }states++;
      }
      set('ovTileForm','stock');const restored=await stockGeometry();
      pass(JSON.stringify(restored)===JSON.stringify(baseShape),'stock geometry not restored; before '+JSON.stringify(baseShape)+'; after '+JSON.stringify(restored));
      for(const face of ['instruments','list']){set('ovTileFace',face);await frame();pass(grid.dataset.nfFace===face&&tiles().length===baseline.length,'face '+face+' lost data');for(const t of tiles()){const r=t.getBoundingClientRect();pass(face==='instruments'||r.left>=-1&&r.right<=width+1,'face overflow '+face);
       if(face==='list'){const c=getComputedStyle(t);if(parseFloat(c.borderTopWidth)>0)pass([c.borderTopLeftRadius,c.borderTopRightRadius,c.borderBottomLeftRadius,c.borderBottomRightRadius].every(n=>parseFloat(n)===0),'rounded inner divider '+t.dataset.tile);}}states++;}
      set('ovTileFace','trends');set('ovGroup',true);await frame();pass(grid.querySelectorAll('.nf-ov-group-label').length===3,'group headings');set('ovGroup',false);await frame();pass(!grid.querySelector('.nf-ov-group-label'),'group restoration');
     }return states;
    },{i,shapes,width});count+=result;
    if(i%5===0)console.log(engine,width,i+1+'/'+n,'states',count);
    if(process.env.NF_STUDIO_SEASON_MATRIX==='1'){
     // All four real seasonal scene modules, both tones, every preset.
     for(const tone of ['light','dark'])for(const season of seasonal){
      await set(p,{mode:tone,bg:season,motion:false,worldTime:'theme',ovTileForm:'circle'});
      await p.waitForFunction(()=>{const c=document.getElementById('nf-snow-canvas');return c&&c.width>0&&c.height>0;},null,{timeout:8000});
      await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      const ok=await p.evaluate(({season,width})=>document.documentElement.getAttribute('data-nf-bg')===season&&Array.from(document.querySelectorAll('.nf-live-grid .nf-tile')).filter(t=>t.getClientRects().length&&getComputedStyle(t).display!=='none').every(t=>t.nfContour?.shape==='circle'&&t.getBoundingClientRect().right<=width+1),{season,width});assert(ok,'season presentation incompatible');seasonStates++;
     }
     await set(p,{bg:'mica',ovTileForm:'stock'});
    }
   }
   // Use real authored buttons (Range reports a second rectangle when a word splits).
   await p.locator('.nf-pop button[data-t=ov]').evaluate(b=>b.click());
   const broken=await p.locator('.nf-ov-options[data-ov-choice]').evaluateAll(groups=>groups.flatMap(g=>Array.from(g.querySelectorAll('button')).flatMap(b=>{
    const t=b.firstChild;if(!t||t.nodeType!==3)return [];
    return Array.from(t.textContent.matchAll(/[^\s]+/gu)).filter(m=>{
     const range=new Range();range.setStart(t,m.index);range.setEnd(t,m.index+m[0].length);
     const rects=Array.from(range.getClientRects()).filter(r=>r.width>0&&r.height>0),box=b.getBoundingClientRect();
     return new Set(rects.map(r=>Math.round(r.top*8))).size>1||rects.some(r=>r.left<box.left-1.25||r.right>box.right+1.25);
    }).map(m=>m[0]);})));
   assert.deepEqual(broken,[],'personalization choices must not cut or split words');
   await p.evaluate(()=>document.querySelector('.nf-pop.open .nf-pop-x')?.click());
   await set(p,{ovClientsView:'share',ovAge:true,ovAttention:true,ovCompareNet:true,ovQuickCustomize:true,ovQuickHidden:'qr,board'});
   await p.locator('.nf-top-share').waitFor({timeout:12000});
   assert(await p.locator('.nf-ov-filter').count()===1);
   if(width>=900){
    const original=await p.evaluate(()=>{const v=Nightfall.prefs();return {ovThrTemp:v.ovThrTemp,ovHide:v.ovHide,ovTileFace:v.ovTileFace,ovTileForm:v.ovTileForm,ovGroup:v.ovGroup};});
    await set(p,{ovTileFace:'trends',ovTileForm:'stock',ovGroup:false,ovThrTemp:'20,25',ovHide:'net,wan,cpu,mem,ct,up,cli,loss,sig,day,stor'});
    const filter=p.locator('.nf-ov-filter [data-mode=issues]');await filter.click();
    await p.waitForFunction(()=>document.querySelector('.nf-ov-filter [data-mode=issues]').textContent.includes('(1)'));
    const rect=await p.locator('.nf-live-grid').evaluate(g=>({grid:g.clientWidth,tile:g.querySelector('[data-tile=temp]').getBoundingClientRect().width}));
    if(rect.grid>=650)assert(rect.tile>0&&rect.tile<=295,'a single issue stretched across '+rect.grid+'px');
    await p.locator('.nf-ov-filter [data-mode=all]').click();await set(p,original);
   }
   await set(p,{ovClientsView:'bars',ovAge:false,ovAttention:false,ovCompareNet:false,ovQuickCustomize:false});
   assert(await p.locator('.nf-top-share').count()===0);
   assert(await p.locator('.nf-ov-filter').count()===0);
   // List presents the existing tiles as rows, even with mobile grouping. Keyboard
   // details and live spark-lines must keep the original elements and handlers.
   const listOriginal=await p.evaluate(()=>{const v=Nightfall.prefs();window.__nfListTiles=[...document.querySelectorAll('.nf-live-grid>.nf-tile')];window.__nfListSparks=window.__nfListTiles.map(t=>t.querySelector('.nf-spark'));return {ovTileFace:v.ovTileFace,ovTilePhoneFace:v.ovTilePhoneFace,ovTileForm:v.ovTileForm,ovGroup:v.ovGroup,ovHide:v.ovHide};});
   await set(p,{ovTileFace:'list',ovTilePhoneFace:'same',ovGroup:true,ovHide:''});
   const list=p.locator('.nf-live-grid[data-nf-list]');assert.equal(await list.locator(':scope > .nf-tile').count(),12);
   assert(await list.evaluate(g=>getComputedStyle(g).gridTemplateColumns.split(' ').length===1&&window.__nfListTiles.every(t=>g.contains(t)&&t.querySelectorAll('.nf-list-icon[aria-hidden=true]').length===1&&t.querySelectorAll('.nf-list-more[aria-hidden=true]').length===1&&t.querySelector('.nf-spark')===window.__nfListSparks[window.__nfListTiles.indexOf(t)])),'list must keep one column and 12 real interactive tiles');
   const cpu=list.locator('[data-tile="cpu"]');await cpu.focus();await cpu.press('Enter');await p.locator('.nf-chart-dialog').waitFor();
   await p.keyboard.press('Escape');await p.locator('.nf-chart-dialog').waitFor({state:'detached'});
   await p.waitForFunction(()=>document.activeElement?.dataset.tile==='cpu');
   await set(p,{ovTileFace:'trends',ovTilePhoneFace:'same',ovGroup:false});assert.equal(await p.locator('.nf-list-icon,.nf-list-more,.nf-list-status').count(),0);
   assert(await p.locator('.nf-live-grid').evaluate(g=>window.__nfListTiles.every(t=>g.contains(t))));
   await set(p,listOriginal);
   // Use real Overview and Monitor actions, rather than a parallel mock UI.
   const stock=await p.locator('.nf-quick-b .nf-qa').allTextContents();assert.equal(stock.length,4);
   await p.locator('.nf-quick-b .nf-qa').first().click();assert.equal(await p.locator('.nf-quick-b .nf-qa.arm').count(),1);
   await set(p,{ovQuickCustomize:true,ovQuickOrder:'copy,wifi,wake,reboot,qr,board',ovQuickHidden:'wake,qr,board'});
   const customized=await p.locator('.nf-quick-b .nf-qa').allTextContents();assert.deepEqual(customized,[stock[3],stock[0],stock[1]]);assert.equal(await p.locator('.nf-quick-b .nf-qa.arm').count(),0,'armed dangerous button survived reorder');
   await set(p,{ovSafeDiag:true});const copy=p.locator('.nf-quick-b .nf-qa').first();await copy.click();await copy.click();
   const report=p.locator('dialog.nf-safe-report[open]');await report.waitFor();const val=await report.locator('textarea').inputValue();assert(!/(192\.0\.2\.|02:00:00|Demo OpenWrt|SSID|wireless|interface)/.test(val),'private diagnostic fields');
   await p.keyboard.press('Escape');await report.waitFor({state:'detached'});await p.waitForFunction(()=>document.activeElement===document.querySelector('.nf-quick-b .nf-qa'),null,{timeout:1500}).catch(async e=>{throw Error('safe report focus restoration: '+await p.evaluate(()=>document.activeElement?.outerHTML.slice(0,200)));});
   await set(p,{ovQuickCustomize:false,ovSafeDiag:false});assert.deepEqual(await p.locator('.nf-quick-b .nf-qa').allTextContents(),stock);
   const netbar=fs.readFileSync(root+'/luci-theme-nightfall/htdocs/luci-static/resources/nightfall-netbar.js','utf8');
   await p.evaluate(source=>{const f={exec:(c,a)=>window.__exec(c,a||[]).then(stdout=>({stdout}))};const m=new Function('baseclass','fs','E','_',source.replace(/^'require[^\n]*\n/gm,''))({extend:o=>o},f,window.E,window._);m.__init__();},netbar);
   assert.equal(await p.locator('.nf-watch-mini').count(),0);
   await set(p,{ovWatch:true,ovWatchMobile:true});await p.locator('.nf-watch-chip').first().waitFor();assert.equal(await p.locator('.nf-watch-chip').count(),width<350?1:width<900?2:3);
   await p.locator('.nf-watch-chip').first().click();await p.locator('.nf-watch-fly:not([hidden])').waitFor();await p.keyboard.press('Escape');assert(await p.locator('.nf-watch-fly').isHidden());
   await set(p,{ovWatch:false});assert.equal(await p.locator('.nf-watch-mini').count(),0);
   await p.close();
   const mon=await lab(b,'monitor',{width,height:900});const trigger=mon.locator('.nfm-quick-trigger');await trigger.click();const dlg=mon.locator('dialog.nfm-quick[open]');await dlg.waitFor();const original=await dlg.locator(':scope > button').allTextContents();assert.equal(original.length,8);const before=await dlg.boundingBox();await mon.keyboard.press('Escape');await dlg.waitFor({state:'hidden'});
   await set(mon,{ovMonitorCustomize:true,ovMonitorOrder:'wake,check,update,save,copy,wifi,net,reboot',ovMonitorHidden:'check,net'});await trigger.click();await dlg.waitFor();const reordered=await dlg.locator(':scope > button').allTextContents();assert.deepEqual(reordered,[original[2],original[0],original[4],original[3],original[5],original[7]]);assert.equal(await dlg.locator('hr').count(),2);const after=await dlg.boundingBox();assert(Math.abs(before.width-after.width)<=1&&after.x>=-1&&after.x+after.width<=width+1,'native quick menu geometry');await mon.keyboard.press('Escape');await dlg.waitFor({state:'hidden'});
   await set(mon,{ovMonitorCustomize:false});await trigger.click();assert.deepEqual(await dlg.locator(':scope > button').allTextContents(),original);await mon.keyboard.press('Escape');await mon.close();flows++;
  }finally{await b.close();}
 }
 assert.deepEqual(errors,[],'page errors');console.log('PASS',engine,count,'real mounted overview form/face states;',flows,'complete native action/watch/report flows;',seasonStates,'season/theme/tone states');
}
module.exports={lab,errors,studioFixture};
if(require.main===module)main().catch(e=>{console.error(e);process.exit(1);});
