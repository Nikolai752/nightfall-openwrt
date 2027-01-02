'use strict';
const {chromium,webkit}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const assets=path.join(__dirname,'../luci-theme-nightfall/htdocs/luci-static/nightfall');
(async()=>{for(const kind of (process.env.NF_ENGINE?[process.env.NF_ENGINE]:['chromium','webkit'])){const b=await (kind==='webkit'?webkit:chromium).launch(kind==='chromium'&&process.env.NF_CHROME?{executablePath:process.env.NF_CHROME}:{});try{for(const width of [1450,390,320]){
 const p=await b.newPage({viewport:{width,height:width===320?760:width===390?844:980},isMobile:width<750,hasTouch:width<750});const calls=[],errors=[];let server={ok:true,rev:4,summary:'lan',visual:{clockFace:'analog'}},staleOnce=false,getFailure='',setFailure='',holdSet=null;
 p.on('pageerror',e=>errors.push(String(e)));
 await p.addInitScript(cells=>{window.L={env:{sessionid:'synthetic-admin',ubuspath:'/ubus/'}};window._=s=>s;String.prototype.format ||=function(...a){let i=0;return this.replace(/%[sd]/g,()=>a[i++])};localStorage.setItem('nightfall-prefs-v1',JSON.stringify({style:'glass',mode:'light',glass:'on',motion:false,loginClock:true,loginCells:cells}));localStorage.setItem('nightfall-prefs-t','10');localStorage.setItem('nightfall-login-local-v1',JSON.stringify({title:'Not promoted'}));},width===1450?{bad:1}:width===390?['cpu']:['net','net','fw']);
 await p.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!=='http://nf-admin.test')return r.abort();if(u.pathname==='/page')return r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><html lang="ru"><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><script src="/nightfall/nightfall.js"></script><link rel=stylesheet href="/nightfall/cascade.css"></head><body class="nf-app"><header><button class=nf-pers type=button><span>Персонализация</span></button><button class=nf-burger onclick="document.body.classList.toggle(&quot;nf-nav-open&quot;)"></button></header><main id=maincontent></main></body></html>'});if(u.pathname==='/ubus/'){const q=r.request().postDataJSON();if(q.params[1]==='nightfall.login'){calls.push(q.params.slice(1));const method=q.params[2],data=q.params[3];let response=server;if(method==='set'&&holdSet){const pending=holdSet;pending.entered();await pending.until;}if(method==='get'&&getFailure){const fail=getFailure;getFailure='';if(fail==='offline')return r.abort();return r.fulfill({json:{jsonrpc:'2.0',id:1,result:[6]}});}if(method==='set'&&setFailure==='offline'){setFailure='';return r.abort();}if(method==='set'&&setFailure==='storage'){setFailure='';return r.fulfill({json:{jsonrpc:'2.0',id:1,result:[0,{ok:false,error:'storage'}]}});}if(method==='set'){if(staleOnce){staleOnce=false;server.rev++;response={ok:false,error:'stale'};}else if(data.rev!==server.rev)response={ok:false,error:'stale'};else{server={ok:true,rev:server.rev+1,summary:data.summary,visual:{...server.visual}};for(const [k,v] of Object.entries(data.visual)){if(v===null)delete server.visual[k];else server.visual[k]=v;}response=server;}}return r.fulfill({json:{jsonrpc:'2.0',id:1,result:[0,response]}});}return r.fulfill({json:{jsonrpc:'2.0',id:1,result:[0,{}]}});}if(u.pathname==='/nightfall/prefs.json')return r.fulfill({json:{t:10,p:{loginClock:true,loginCells:['net','up','fw']}}});const f=path.resolve(assets,u.pathname.slice(11));if(u.pathname.startsWith('/nightfall/')&&f.startsWith(assets+'/')&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.fulfill({status:404,body:''});});

 await p.goto('http://nf-admin.test/page');if(!(await p.locator('.nf-pers-main').isVisible()))await p.locator('.nf-burger').click();await p.locator('.nf-pers-main').click();
 const pane=p.locator('.nf-ls-admin').locator('..'), key=await pane.evaluate(x=>x.closest('.nf-pane')?.dataset.pane);assert(key);await p.locator('.nf-tabs [data-t="'+key+'"]').click();
 const launch=p.getByRole('button',{name:'Настроить вход для всех устройств'});const baseWidth=await p.locator('.nf-pop.open').evaluate(x=>x.getBoundingClientRect().width);
 const open=async()=>{await launch.click();await p.locator('.nf-ls-admin-security select').waitFor();};await open();assert.equal(calls.length,1);
 const panel=p.locator('.nf-pop.open'),expanded=await panel.evaluate(x=>x.getBoundingClientRect().width);
 if(width>=900)assert(expanded>=500&&expanded>baseWidth+100,JSON.stringify({baseWidth,expanded}));else assert(expanded<=width);
 const group=(id)=>p.locator('.nf-ls-admin-tabs [data-group="'+id+'"]'),row=k=>p.locator('[data-admin-key="'+k+'"]'),pill=k=>p.locator('[data-inherit="'+k+'"]'),save=p.getByRole('button',{name:'Сохранить для всех устройств'}),cancel=p.getByRole('button',{name:'Отмена',exact:true});
 assert(await save.isDisabled());assert.equal(await pill('title').getAttribute('aria-pressed'),'true');
 if(process.env.NF_CAPTURE_DIR){await p.locator('.nf-ls-admin .nf-pop-l').evaluate(x=>x.scrollIntoView({block:'start'}));await p.screenshot({path:process.env.NF_CAPTURE_DIR+'/admin-grouped-initial-'+kind+'-'+width+'.png',animations:'disabled'});await group('clocks').click();await p.screenshot({path:process.env.NF_CAPTURE_DIR+'/admin-grouped-clock-'+kind+'-'+width+'.png',animations:'disabled'});await group('display').click();}

 await pill('title').focus();await p.keyboard.press('Enter');assert.equal(await pill('title').getAttribute('aria-pressed'),'false');await row('title').locator('input[type=text]').fill('Discard me');assert(await save.isEnabled());
 await group('display').focus();await p.keyboard.press('ArrowRight');assert.equal(await group('clocks').getAttribute('aria-selected'),'true');assert(await group('clocks').evaluate(x=>document.activeElement===x));
 await group('display').click();assert.equal(await row('title').locator('input[type=text]').inputValue(),'Discard me');await cancel.click();assert.equal(calls.length,1);assert.equal(await p.locator('.nf-ls-admin-security').count(),0);
 await open();assert.equal(calls.length,2);assert.equal(await pill('title').getAttribute('aria-pressed'),'true');assert(await save.isDisabled());
 await group('clocks').click();assert.equal(await pill('clockFace').getAttribute('aria-pressed'),'false');await pill('clockFace').click();assert.equal(await pill('clockFace').getAttribute('aria-pressed'),'true');assert(await save.isEnabled());await pill('clockFace').click();assert(await save.isDisabled());
 await group('cards').click();assert.equal(await pill('loginCells').getAttribute('aria-pressed'),'true');assert.deepEqual(await row('loginCells').locator('select').evaluateAll(nodes=>nodes.map(x=>x.value)),width===1450?['net','up','fw']:width===390?['cpu','none','none']:['net','net','fw']);assert(await save.isDisabled());await pill('loginInfo').click();const sw=row('loginInfo').getByRole('switch');assert.equal(await sw.getAttribute('aria-checked'),'true');await sw.click();assert.equal(await sw.getAttribute('aria-checked'),'false');await pill('loginInfo').click();assert(await save.isDisabled());
 await group('display').click();await pill('title').click();await row('title').locator('input[type=text]').fill('Global title');await p.locator('.nf-ls-admin-security select').selectOption('off');assert.equal(calls.length,2);
 await group('effects').click();const overflow=await panel.evaluate(x=>({w:x.clientWidth,s:x.scrollWidth,doc:document.documentElement.scrollWidth-innerWidth}));assert(overflow.s<=overflow.w+1&&overflow.doc<=1,JSON.stringify({width,overflow}));await group('display').click();
 if(process.env.NF_CAPTURE_DIR){await p.locator('.nf-ls-admin .nf-pop-l').evaluate(x=>x.scrollIntoView({block:'start'}));await p.screenshot({path:process.env.NF_CAPTURE_DIR+'/admin-grouped-'+kind+'-'+width+'.png',animations:'disabled'});}
 staleOnce=true;await save.click();await p.locator('.nf-ls-admin>.nf-pop-note').filter({hasText:'Настройки изменились'}).waitFor();assert.equal(calls.length,3);assert.equal(await row('title').locator('input[type=text]').inputValue(),'Global title');assert(await save.isEnabled());await cancel.click();
 await open();assert.equal(calls.length,4);await pill('title').click();await row('title').locator('input[type=text]').fill('Global title');await p.locator('.nf-ls-admin-security select').selectOption('off');await save.click();await p.locator('.nf-ls-admin>.nf-pop-note').filter({hasText:'Сохранено.'}).waitFor();assert.equal(calls.length,5);assert.deepEqual(calls[4],[ 'nightfall.login','set',{rev:5,summary:'off',visual:{title:'Global title'}}]);assert.equal(await p.evaluate(()=>localStorage.getItem('nightfall-login-local-v1')),JSON.stringify({title:'Not promoted'}));assert.deepEqual(errors,[]);
 // Transport failures and backend disk failure leave a recoverable draft, with
 // no implicit retry or changed server revision. A failed initial get is retryable.
 await cancel.click();for(const failure of ['offline','denied']){getFailure=failure;await launch.click();await p.locator('.nf-ls-admin>.nf-pop-note').filter({hasText:'Нет доступа к настройкам администратора.'}).waitFor();assert(await launch.isEnabled());assert.equal(await p.locator('.nf-ls-admin-security').count(),0);}
 await open();await group('display').click();await row('title').locator('input[type=text]').fill('Retry title');const beforeFailure=JSON.stringify(server),n=calls.length;
 const note=p.locator('.nf-ls-admin>.nf-pop-note');
 for(const failure of ['storage','offline']){
  let entered,release;const received=new Promise(r=>{entered=r;});
  holdSet={entered,until:new Promise(r=>{release=r;})};setFailure=failure;
  try{
   await save.click();await received;
   assert.equal(await note.textContent(),'Сохранение…','an old error must not look like the result of the pending retry');
   assert(await save.isDisabled());assert(await cancel.isDisabled());assert.equal(await editorBusy(),'true');
  }finally{holdSet=null;release();}
  await note.filter({hasText:'Не удалось сохранить.'}).waitFor();assert(await save.isEnabled());assert(await cancel.isEnabled());
  assert.equal(await editorBusy(),null);assert.equal(await row('title').locator('input[type=text]').inputValue(),'Retry title');assert.equal(JSON.stringify(server),beforeFailure);
 }
 function editorBusy(){return p.locator('.nf-ls-admin-editor').getAttribute('aria-busy');}
 assert.equal(calls.length,n+2);
 // A server can stop sending an HTTP response without rejecting fetch. The
 // maintained browser clock advances only the bounded timeout; the fake
 // transport records AbortSignal and never contacts or changes a router.
 if(width===1450){
  await p.clock.install();
  await p.evaluate(()=>{const original=window.fetch;window.__nfTestAborted=false;window.__nfTestHangs=1;window.fetch=(url,options)=>{
   if(window.__nfTestHangs&&String(url).includes('ubus')&&JSON.parse(options.body).params[2]==='set'){window.__nfTestHangs--;return new Promise((_res,rej)=>{options.signal?.addEventListener('abort',()=>{window.__nfTestAborted=true;rej(new DOMException('Aborted','AbortError'));},{once:true});});}
   return original.call(window,url,options);
  };});
  await save.click();assert.equal(await note.textContent(),'Сохранение…');assert(await save.isDisabled());
  await p.clock.fastForward(12500);await note.filter({hasText:'Сохранение не подтверждено'}).waitFor();
  assert(await p.evaluate(()=>window.__nfTestAborted),'hung fetch aborted');assert.equal(await editorBusy(),null);assert(await save.isEnabled());assert(await cancel.isEnabled());
  assert.equal(await row('title').locator('input[type=text]').inputValue(),'Retry title');assert.equal(JSON.stringify(server),beforeFailure);assert.equal(calls.length,n+2,'no automatic retry');
 }
 await save.click();await p.locator('.nf-ls-admin>.nf-pop-note').filter({hasText:'Сохранено.'}).waitFor();assert.equal(server.visual.title,'Retry title');assert.equal(server.rev,7);assert.equal(calls.length,n+3);assert.equal(await p.evaluate(()=>localStorage.getItem('nightfall-login-local-v1')),JSON.stringify({title:'Not promoted'}));assert.deepEqual(errors,[]);
 console.log('PASS',kind,width,'panel',baseWidth,expanded,'CAS/Cancel/keyboard/grouped/patch + inherited invalid/short/duplicate + failed get/storage/network retry',calls.length);
 await p.close();}}finally{await b.close()}}})().catch(e=>{console.error(e);process.exit(1)});
