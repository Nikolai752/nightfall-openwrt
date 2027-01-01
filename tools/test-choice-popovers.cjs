'use strict';
// Actual Nightfall-owned selects in the production Overview, Monitor,
// personalization, seasonal and login routes. No real router/RPC access.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const {lab,errors}=require('./test-overview-studio.cjs');
const {native}=require('./smoke-login-studio.js');
const root=path.join(__dirname,'..'),assets=root+'/luci-theme-nightfall/htdocs/luci-static/nightfall';
const frame=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const set=(p,o)=>p.evaluate(o=>{for(const [k,v] of Object.entries(o))Nightfall.set(k,v)},o);
const list=p=>p.locator('.nf-csel-popup[data-nf-csel-open]');
const highlight=p=>list(p).locator('[data-nf-csel-highlight]');
let states=0;
async function opened(p,s,label){
 const popup=list(p);await popup.waitFor();assert.equal(await popup.count(),1,label+' duplicate popup');
 const v=await popup.evaluate(e=>{const r=e.getBoundingClientRect(),vv=visualViewport,active=e.querySelector('[data-nf-csel-highlight]'),a=active?.getBoundingClientRect(),x=a&&document.elementFromPoint(Math.max(r.left+5,Math.min(r.right-5,a.left+a.width/2)),Math.max(r.top+5,Math.min(r.bottom-5,a.top+a.height/2)));const c=getComputedStyle(e);return {r:[r.left,r.top,r.right,r.bottom],viewport:[vv?vv.offsetLeft:0,vv?vv.offsetTop:0,vv?vv.offsetLeft+vv.width:innerWidth,vv?vv.offsetTop+vv.height:innerHeight],top:e.matches(':popover-open'),hit:x&&e.contains(x),role:e.getAttribute('role'),bg:c.backgroundColor,radius:c.borderRadius,filter:c.backdropFilter||c.webkitBackdropFilter||'none'}});
 assert(v.top&&v.hit&&v.role==='listbox',label+' list not in visible top layer '+JSON.stringify(v));
 assert(v.r[0]>=v.viewport[0]-1&&v.r[1]>=v.viewport[1]-1&&v.r[2]<=v.viewport[2]+1&&v.r[3]<=v.viewport[3]+1,label+' viewport overflow '+JSON.stringify(v));
 assert(await s.evaluate(e=>e===document.activeElement),label+' native anchor not focused');
 assert.equal(await s.getAttribute('aria-expanded'),'true');assert(await s.getAttribute('aria-controls'));assert(await s.getAttribute('aria-activedescendant'));
 assert(await popup.locator('[aria-selected=true]').count()<=1,label+' invalid selected count');
 console.log(label,'popup',v);
}
async function choice(p,s,label,{touch=false,commit=true}={}){
 await s.waitFor();assert(await s.isEnabled(),label+' select disabled');await s.scrollIntoViewIfNeeded();
 const original=await s.evaluate(e=>{window.__choiceAnchor=e;window.__choiceEvents={input:0,change:0};for(const k of ['input','change'])e.addEventListener(k,()=>window.__choiceEvents[k]++,{capture:true});return {value:e.value,index:e.selectedIndex,options:[...e.options].map((o,i)=>({i,value:o.value,disabled:o.disabled||o.parentElement.disabled===true}))}});
 const events=()=>p.evaluate(()=>window.__choiceEvents);
 if(touch)await s.tap();else await s.click();
 await opened(p,s,label);
 if(!touch){const other=list(p).locator('[role=option][aria-disabled=false][aria-selected=false]').first();if(await other.count()){
  const before=await other.evaluate(e=>getComputedStyle(e).backgroundColor);await other.hover();const after=await other.evaluate(e=>getComputedStyle(e).backgroundColor);
  assert.notEqual(after,before,label+' pointer hover has no feedback');assert.equal(await s.inputValue(),original.value);assert.deepEqual(await events(),{input:0,change:0});
 }}
 await s.press('End');await frame(p);const last=original.options.filter(o=>!o.disabled).at(-1);assert.equal(Number(await highlight(p).getAttribute('data-index')),last.i,label+' End failed');assert.equal(await s.inputValue(),original.value,label+' highlighting changed value');
 await s.press('Home');assert.equal(Number(await highlight(p).getAttribute('data-index')),original.options.find(o=>!o.disabled).i,label+' Home failed');
 await s.press('Escape');await list(p).waitFor({state:'detached'});assert.deepEqual(await events(),{input:0,change:0});assert.equal(await s.inputValue(),original.value);assert(await s.evaluate(e=>e===document.activeElement));assert.equal(await s.getAttribute('aria-expanded'),'false');
 await s.press('Space');await opened(p,s,label+' keyboard');
 await s.press('ArrowDown');assert.equal(await s.inputValue(),original.value);await s.press('Tab');await list(p).waitFor({state:'detached'});assert.deepEqual(await events(),{input:0,change:0});
 await s.focus();await s.press('Space');await list(p).waitFor();
 if(commit){const chosen=original.options.find(o=>!o.disabled&&o.i!==original.index);if(chosen){
  const ranges=await p.locator('input[type=range]:visible').evaluateAll(nodes=>nodes.map(e=>e.value));const target=list(p).locator('[role=option][data-index="'+chosen.i+'"]');if(touch)await target.tap();else await target.click();await list(p).waitFor({state:'detached'});await frame(p);if(label==='graph metric')assert.deepEqual(await p.locator('input[type=range]:visible').evaluateAll(nodes=>nodes.map(e=>e.value)),ranges,label+' changed underlying slider');assert.deepEqual(await events(),{input:1,change:1},label+' event count');if(await s.count()&&await s.isVisible()){assert.equal(await s.inputValue(),chosen.value);assert(await s.evaluate(e=>e===document.activeElement),label+' focus '+JSON.stringify(await s.evaluate(e=>({connected:window.__choiceAnchor.isConnected,same:e===window.__choiceAnchor,focused:document.activeElement?.outerHTML.slice(0,250)}))));}
 }else{await s.press('Escape');await list(p).waitFor({state:'detached'});assert.deepEqual(await events(),{input:0,change:0});}}
 else{await s.press('Escape');await list(p).waitFor({state:'detached'});assert.deepEqual(await events(),{input:0,change:0});}
 states++;
}
async function openSettings(p,width){
 if(width<750&&!(await p.locator('.nf-pers-main').isVisible()))await p.locator('.nf-burger').click();
 await p.locator('.nf-pers-main').click();await p.locator('.nf-pop.open').waitFor();
}
async function tab(p,name,expand=true){
 await p.locator('.nf-pop.open .nf-tabs button').filter({hasText:name}).click();
 if(expand)await p.evaluate(()=>document.querySelectorAll('.nf-pop.open details').forEach(e=>e.open=true));
}
async function settings(p,width,mode){
 await set(p,{mode,style:'glass',glass:'on',motion:false});await openSettings(p,width);
 await tab(p,'Тема');const disabled=p.locator('select[data-ui-key=uiDayPreset]');assert(await disabled.isDisabled());await disabled.evaluate(e=>e.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,pointerType:'mouse'})));assert.equal(await list(p).count(),0);
 await set(p,{schedule:true});assert(await disabled.isEnabled());await disabled.scrollIntoViewIfNeeded();await disabled.focus();await disabled.press('Space');await opened(p,disabled,'schedule long list');
 assert(await list(p).evaluate(e=>e.scrollHeight>e.clientHeight),'long schedule list has no scroll');await disabled.press('End');assert(await list(p).evaluate(e=>e.scrollTop>0),'End did not scroll');
 await disabled.press('n');const txt=(await highlight(p).innerText()).trim();assert(/^Nord/i.test(txt),'typeahead failed '+txt);await disabled.press('Escape');await list(p).waitFor({state:'detached'});
 await choice(p,p.locator('select[data-ui-key=uiAutoAccent]'),'accent source',{touch:width<750});
 // The native color input is deliberately not substituted; named thematic
 // swatches remain real buttons, with a persisted visible selected state.
 const sw=p.locator('.nf-pop.open .nf-sw').nth(2);const old=await p.evaluate(()=>Nightfall.prefs().accent);await sw.click();assert.notEqual(await p.evaluate(()=>Nightfall.prefs().accent),old,'swatch did not change accent');assert.equal(await p.locator('.nf-color').getAttribute('type'),'color');assert.equal(await p.locator('.nf-color[data-nf-csel-active]').count(),0);
 // Real seasonal native dialog, opened from the theme library.
 await tab(p,'Вид');await p.locator('.nf-world-launch').click();const season=p.locator('dialog.nf-world[open]');await season.waitFor();
 for(const [i,name] of ['time','weather','quality'].entries())await choice(p,season.locator('select').nth(i),'season '+name,{touch:width<750});assert(await season.isVisible(),'parent seasonal dialog closed');
 await season.locator('.nf-world-close').click();await season.waitFor({state:'hidden'});
 await tab(p,'Вид');for(const key of ['uiMenuAlpha','uiCardAlpha','uiMenuWidth','uiTabStyle'])await choice(p,p.locator('select[data-ui-key="'+key+'"]'),'look '+key,{touch:width<750});
 assert.equal(await p.locator('.nf-pop.open').count(),1,'parent personalization closed');
 await tab(p,'Вход');await choice(p,p.locator('.nf-pop.open select[aria-label="Карточка 1"]'),'legacy login cell',{touch:width<750});
 for(const name of ['Обзор','Ещё']){await tab(p,name);assert.equal(await p.locator('.nf-pop.open .nf-pane:visible select').count(),0,name+' expected segmented choices');}
 // Explicit excluded native controls. Actual keyboard actions remain native;
 // the standard LuCI and multi-row controls must never gain custom state.
 await p.evaluate(()=>{const h=document.createElement('section');h.id='nf-choice-native-controls';h.innerHTML='<select id="ordinary" class="cbi-input-select"><option value="a">A</option><option value="b">B</option></select>';document.querySelector('#view').prepend(h);const m=document.createElement('select');m.id='owned-multi';m.multiple=true;m.className='nf-sel';m.innerHTML='<option>A</option><option>B</option>';[...document.querySelectorAll('.nf-pop.open .nf-pane')].find(x=>x.getClientRects().length)?.append(m);});
 await p.locator('#ordinary').focus();await p.locator('#ordinary').press('End');assert.equal(await p.locator('#ordinary').inputValue(),'b');assert.equal(await list(p).count(),0);assert.equal(await p.locator('#ordinary[data-nf-csel-active]').count(),0);
 await p.locator('#owned-multi').focus();await p.locator('#owned-multi').press('End');assert.equal(await list(p).count(),0);await p.locator('.nf-pop.open .nf-pop-x').click();
}
async function overview(p,width){
 await set(p,{chartSelect:true,chartCompare:true,glass:'on',motion:false});await p.locator('.nf-tile[data-tile=wan]').click();const chart=p.locator('.nf-chart-dialog');await chart.waitFor();await p.locator('.nf-chart-analysis select').waitFor();await choice(p,p.locator('.nf-chart-analysis select'),'graph metric',{touch:width<750});assert(await chart.isVisible());await chart.locator('.nf-dlg-x').click();
 const apps=p.locator('.nf-apps');if(!(await apps.locator('.nf-apps-dev').isVisible()))await apps.locator(':scope > .cbi-title').click();await choice(p,apps.locator('.nf-apps-dev'),'Overview app device',{touch:width<750});
}
async function monitor(p,width){
 for(const [tabid,selector,commit] of [['net','.nfm-sel',true],['apps','.nfm-sel',true],['procs','.nfm-sel',true],['devs','.nfm-sel',true],['log','.nfm-sel',true],['diag','.nfm-sel',false],['settings','.nfm-sel',false]]){
  await p.locator('.nfm-ti[data-ic="'+tabid+'"]').click();
  if(tabid==='diag'||tabid==='settings')await p.evaluate(()=>{const st=window.__mod._state;st.cfg ||= {};st.cfg.values ||= {};st.cfg.values.SPEED_URL='https://speed.cloudflare.com/__down?bytes=25000000';st.cfg.values.SPEED_HOURS='0';st.cfg.values.FAN_MODE='auto';});
  await p.evaluate(()=>window.__runMonitorTick());
  if(tabid==='settings'){
   const group=p.locator('details.nfm-cfg-g').filter({has:p.locator('select[aria-label="Источник данных вентилятора"]')});
   if(!(await group.evaluate(e=>e.open)))await group.locator('summary').click();
  }
  const s=tabid==='settings'?p.locator('select[aria-label="Источник данных вентилятора"]'):p.locator('.nfm :is('+selector+',select.nfm-in):enabled').filter({visible:true}).first();await choice(p,s,'Monitor '+tabid,{touch:width<750,commit});
  if(tabid==='apps'){
   const device=p.locator('select[aria-label="Устройство для статистики приложений"]');
   await choice(p,device,'Monitor app device',{touch:width<750});
   const before=await device.evaluate(e=>{window.__liveChoiceAnchor=e;window.__liveChoiceToolbar=e.parentElement;return e.value;});
   await device.focus();await device.press('Space');await opened(p,device,'Monitor device while refresh');
   const popupId=await list(p).getAttribute('id');
   await p.evaluate(()=>window.__runMonitorTick());await frame(p);
   assert.equal(await list(p).getAttribute('id'),popupId,'live render closed/replaced the popup');
   assert(await device.evaluate(e=>e===window.__liveChoiceAnchor&&e.parentElement===window.__liveChoiceToolbar&&e===document.activeElement),'live render reparented or unfocused the control');
   assert.equal(await device.inputValue(),before);await device.press('Escape');await list(p).waitFor({state:'detached'});
  }
 }
}
async function admin(b,width){
 const p=await b.newPage({viewport:{width,height:844},isMobile:width<750,hasTouch:width<750}),calls=[];
 await p.addInitScript(()=>{window.L={env:{sessionid:'synthetic-admin',ubuspath:'/ubus/'}};window._=s=>s;String.prototype.format ||=function(...a){let i=0;return this.replace(/%[sd]/g,()=>a[i++])};localStorage.setItem('nightfall-prefs-v1',JSON.stringify({style:'glass',mode:'light',glass:'on',motion:false,loginClock:true,loginCells:['net','up','fw']}));localStorage.setItem('nightfall-prefs-t','10');});
 await p.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!=='http://nf-admin.test')return r.abort();if(u.pathname==='/page')return r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><html lang="ru"><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><script src="/nightfall/nightfall.js"></script><link rel=stylesheet href="/nightfall/cascade.css"></head><body class="nf-app"><header><button class=nf-pers type=button><span>Персонализация</span></button><button class=nf-burger onclick="document.body.classList.toggle(&quot;nf-nav-open&quot;)"></button></header><main id=maincontent></main></body></html>'});if(u.pathname==='/ubus/'){const q=r.request().postDataJSON();if(q.params[1]==='nightfall.login'){calls.push(q.params.slice(1));return r.fulfill({json:{jsonrpc:'2.0',id:1,result:[0,{ok:true,rev:4,summary:'lan',visual:{clockFace:'analog'}}]}});}return r.fulfill({json:{jsonrpc:'2.0',id:1,result:[0,{}]}});}if(u.pathname==='/nightfall/prefs.json')return r.fulfill({json:{t:10,p:{loginClock:true,loginCells:['net','up','fw']}}});const f=path.resolve(assets,u.pathname.slice(11));if(u.pathname.startsWith('/nightfall/')&&f.startsWith(assets+'/')&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.fulfill({status:404,body:''});});
 await p.goto('http://nf-admin.test/page');await openSettings(p,width);await tab(p,'Вход',false);await p.getByRole('button',{name:'Настроить вход для всех устройств'}).click();await p.locator('.nf-ls-admin-security select').waitFor();
 await choice(p,p.locator('.nf-ls-admin-security select'),'admin privacy policy',{touch:width<750});
 await p.locator('[data-inherit="style"]').click();await choice(p,p.locator('[data-admin-key="style"] select'),'admin login visual style',{touch:width<750});assert.equal(calls.length,1,'choice must not save admin settings');await p.getByRole('button',{name:'Отмена',exact:true}).click();await p.close();
}
async function preauth(b,width){
 const p=await b.newPage({viewport:{width,height:844},isMobile:width<750,hasTouch:width<750});const {calls}=await native(p,'lan','light',null,{}, {constLogin:false,motion:false});
 await p.locator('.nf-ls-gear').click();const dlg=p.locator('.nf-ls-dialog[open]'),cell=dlg.locator('.nf-ls-cell').first().locator('button').first();await cell.click();const choices=dlg.locator('.nf-ls-list[role=listbox]');await choices.waitFor();await p.keyboard.press('ArrowDown');await p.keyboard.press('Escape');assert(await cell.evaluate(e=>e===document.activeElement));await cell.click();await choices.locator('[role=option]').filter({hasText:'Память'}).click();assert.equal(await choices.count(),0);assert(await cell.evaluate(e=>e===document.activeElement));assert(await dlg.isVisible());assert(!calls.some(c=>c[0]==='POST'));await dlg.locator('.nf-ls-close').click();await p.close();states++;
}
(async()=>{
 const engine=process.env.NF_TEST_ENGINE||'chromium',launch=engine==='chromium'?{args:['--disable-gpu','--renderer-process-limit=2']}:{};if(engine==='chromium'&&process.env.NF_TEST_BROWSER_EXEC)launch.executablePath=process.env.NF_TEST_BROWSER_EXEC;
 const b=await (engine==='chromium'?chromium:webkit).launch(launch);
 const failures=[];try{for(const width of [390,1450]){
  const run=async(name,fn)=>{try{await fn()}catch(err){console.error('FAIL',width,name,err);failures.push(width+':'+name+':'+err.message);}};
  await run('settings',async()=>{const p=await lab(b,'overview',{width,height:844});try{await p.emulateMedia({reducedMotion:'reduce'});await settings(p,width,width===390?'dark':'light');}finally{await p.close()}});
  await run('overview',async()=>{const p=await lab(b,'overview',{width,height:844});try{await overview(p,width);}finally{await p.close()}});
  await run('monitor',async()=>{const mon=await lab(b,'monitor',{width,height:844});try{await set(mon,{style:'',materialMode:true,materialGlass:true,bg:'material',mode:width===390?'dark':'light',glass:'on'});await monitor(mon,width);}finally{await mon.close()}});
  await run('admin',()=>admin(b,width));await run('preauth',()=>preauth(b,width));
 }}finally{await b.close()}
 assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);console.log('PASS',engine,states,'real choice popovers/keyboard/native fallback states');
})().catch(err=>{console.error(err);process.exit(1)});
