'use strict';
// Actual native login.js form navigation held by a loopback-only browser fixture.
// No real router, credentials, signing, or external traffic.
const {chromium,webkit}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {PNG}=require('playwright-core/lib/utilsBundle');
const root=path.join(__dirname,'../luci-theme-nightfall/htdocs/luci-static'),assets=root+'/nightfall';
const raw=fs.readFileSync(root+'/resources/view/nightfall/login.js','utf8').replace(/^'require[^\n]*\n/gm,'');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function html(dir,failed=false,phase=null){
 const phaseCSS=phase===null?'':`html body.nf-blank #modal_overlay > .nf-login-progress::before {animation-delay:-${phase}ms!important;animation-play-state:paused!important}`;
 return `<!doctype html><html lang="ru" dir="${dir}"><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><script src="/nightfall/nightfall.js"></script><link rel=stylesheet href="/nightfall/cascade.css"><style>@view-transition {navigation:none}${phaseCSS}</style></head><body class="nf-blank lang_ru"><section hidden>${failed?'<p class="alert-message">Synthetic error</p>':''}<form method="post" action="/auth" class="cbi-map"><div class=cbi-section><div class=cbi-section-node><div class=cbi-value><label class=cbi-value-title for=luci_username>Имя пользователя</label><div class=cbi-value-field><input name=luci_username id=luci_username type=text autocomplete=username value=root></div></div><div class=cbi-value><label class=cbi-value-title for=luci_password>Пароль</label><div class=cbi-value-field><input name=luci_password id=luci_password type=password autocomplete=current-password></div></div></div></div></form><hr><button class="btn cbi-button-positive important">Войти</button></section><div id=view data-login-policy=lan data-login-defaults="{}" data-local=1 data-host=Demo data-model=Test data-net=up data-ms=14 data-up=187200 data-rel=25.12 data-temp=57 data-cpu=16 data-mem=33 data-rx=6000000 data-tx=925000 data-spd=48 data-cl=4></div><div id=modal_overlay></div></body></html>`;}
async function render(p){
 await p.evaluate(source=>{window._=s=>s==='Logging in…'?'Вход…':s;const E=(tag,attrs={},children=[])=>{const a=document.createElement(tag);for(const[k,v]of Object.entries(attrs)){if(k==='click')a.onclick=v;else if(k==='hidden')a.hidden=true;else a.setAttribute(k,v)};(Array.isArray(children)?children:[children]).forEach(x=>a.append(x));return a;};const ui={showModal(title,nodes,k){const m=E('div',{class:'modal '+k},[E('h4',{},title),...nodes]);document.querySelector('#modal_overlay').append(m);document.body.classList.add('modal-overlay-active');return m;}};new Function('E','ui','view','_',source)(E,ui,{extend:x=>x},window._).render();
 window.__submitEvidence=[];document.querySelector('form').addEventListener('submit',()=>{const f=document.querySelector('form'),pw=f.querySelector('input[type=password]');const panel=f.closest('.modal.login'),box=panel.getBoundingClientRect(); window.__submitEvidence.push({modal:[box.x,box.y,box.width,box.height],radius:getComputedStyle(panel).borderRadius,visible:!!(f.getClientRects().length&&pw.getClientRects().length),spinner:!!document.querySelector('#modal_overlay > .nf-login-progress')});});
 },raw);
 await p.locator('.nf-ls-gear').waitFor();
}
function inspect(){
 const e=document.querySelector('#modal_overlay > .nf-login-progress'),m=document.querySelector('#modal_overlay > .modal.login'),r=e.getBoundingClientRect(),v=m.getBoundingClientRect(),s=getComputedStyle(e),a=getComputedStyle(e,'::before'),o=document.querySelector('#modal_overlay');
 const transform=new DOMMatrixReadOnly(a.transform==='none'?undefined:a.transform),center=[r.left+parseFloat(a.left)+transform.e+parseFloat(a.width)/2,r.top+parseFloat(a.top)+transform.f+parseFloat(a.height)/2];
 const vp=window.visualViewport?{x:visualViewport.offsetLeft,y:visualViewport.offsetTop,w:visualViewport.width,h:visualViewport.height}:{x:0,y:0,w:innerWidth,h:innerHeight};
 const textRange=document.createRange();textRange.selectNodeContents(e.lastChild);const chars=[...textRange.getClientRects()].filter(r=>r.width>0&&r.height>0).map(r=>[r.x,r.y,r.width,r.height]);
 return {viewport:vp,center,delta:[center[0]-vp.x-vp.w/2,center[1]-vp.y-vp.h/2],modal:[v.x,v.y,v.width,v.height],radius:getComputedStyle(m).borderRadius,progress:[r.x,r.y,r.width,r.height],pseudo:[a.width,a.height,a.position,a.transform],caption:chars,scroll:[o.scrollTop,o.scrollHeight,o.clientHeight],direction:s.direction,role:e.getAttribute('role'),live:e.getAttribute('aria-live'),atomic:e.getAttribute('aria-atomic'),reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,mask:a.maskImage||a.webkitMaskImage,ring:[a.borderTopWidth,a.borderTopStyle,a.borderTopColor,a.borderRadius],rotation:a.animationName,submit:window.__submitEvidence,inert:m.inert,controls:[...m.querySelectorAll('form,input,button')].filter(x=>x.getClientRects().length&&getComputedStyle(x).visibility!=='hidden').length,overflow:document.documentElement.scrollWidth-innerWidth,clock:!![...document.querySelectorAll('.nf-lock')].find(x=>x.getClientRects().length&&getComputedStyle(x).visibility!=='hidden')};
 }
async function scenario(b,engine,c){const {w,h,layout,pos,tone,dir,reduce,network,method,short,style='stock',resize=null,themeMotionOff=false,phase=null,dpr=1}=c;
 const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:dpr,isMobile:w<750,hasTouch:w<750,reducedMotion:reduce?'reduce':'no-preference'});p.setDefaultTimeout(7500);
 const cdp=engine==='chromium'?await p.context().newCDPSession(p):null;
 let seenResolve,releaseResolve,reportResolve,resizeResolve;const resized=new Promise(r=>resizeResolve=r);const seen=new Promise(r=>seenResolve=r),release=new Promise(r=>releaseResolve=r),reported=new Promise(r=>reportResolve=r);let posts=0,unexpected=0,initialWidth,err=[];
 try{
 p.on('pageerror',e=>err.push(String(e)));
 await p.addInitScript(({layout,pos,tone,short,style,themeMotionOff})=>{if(location.origin!=='http://nf-submit.test')return;String.prototype.format ||=function(...args){let i=0;return this.replace(/%[sdif%]/g,x=>x==='%%'?'%':String(args[i++]??''));};if(!localStorage.getItem('nightfall-prefs-v1')){localStorage.setItem('nightfall-prefs-v1',JSON.stringify({style:'glass',mode:tone,glass:'on',motion:!themeMotionOff,liteAuto:false,constLogin:false,loginClock:true,loginInfo:true,loginCells:['net','up','fw']}));localStorage.setItem('nightfall-prefs-t',String(Date.now()));}localStorage.setItem('nightfall-login-local-v1',JSON.stringify({style,layout,position:pos,...(short?{clockFace:'stack',clockSize:'xl',calendar:true}:{})}));},{layout,pos,tone,short,style,themeMotionOff});
 await p.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!=='http://nf-submit.test'){unexpected++;return r.abort();}
  if(u.pathname==='/page')return r.fulfill({contentType:'text/html; charset=utf-8',body:html(dir,false,phase)});
  if(u.pathname==='/auth'&&r.request().method()==='POST'){posts++;seenResolve();await release;if(network==='abort')return r.abort('failed');if(network==='error')return r.fulfill({status:403,contentType:'text/html; charset=utf-8',body:html(dir,true)});return r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><html><head><link rel=stylesheet href=/nightfall/cascade.css><style>@view-transition {navigation:none}</style></head><body><main id=fixture-success>Fixture accepted</main></body></html>'});}
  if(u.pathname.startsWith('/nightfall/')){const f=path.resolve(assets,u.pathname.slice(11));if(f.startsWith(assets+'/')&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});}
  return r.fulfill({status:404,body:''});
 });
 await p.exposeFunction('__nfSubmitReport',reportResolve);
 if(resize)await p.exposeFunction('__nfResizeReport',resizeResolve);
 await p.goto('http://nf-submit.test/page');await render(p);
 // Measure the chosen panel, not its temporary entry transform.
 await p.locator('.modal.login').evaluate(e=>Promise.all(e.getAnimations().filter(a=>a.effect.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{}))));
 // Browser-side fixture observation continues on the old page while the
 // network route is held. This avoids Playwright navigation auto-wait.
 await p.evaluate(source=>{const measure=new Function('return ('+source+')')();const o=document.getElementById('modal_overlay');
  const obs=new MutationObserver(()=>{if(!o.querySelector('#modal_overlay > .nf-login-progress[role=status]'))return;obs.disconnect();window.__nfSubmitReport(measure());});
  obs.observe(o,{subtree:true,childList:true});
  if(window.__nfResizeReport)window.addEventListener('resize',()=>{
   // Recalculate the normal form at the new viewport synchronously, without
   // painting or navigating: a responsive layout must not freeze its old pixels.
   const e=o.querySelector('.nf-login-progress'),m=o.querySelector('.modal.login');if(!e)return;
   const pending=measure(),next=e.nextSibling;e.remove();m.classList.remove('nf-login-pending');
   const r=m.getBoundingClientRect(),native=[r.x,r.y,r.width,r.height];
   m.classList.add('nf-login-pending');o.insertBefore(e,next);window.__nfResizeReport({pending,native});
  },{once:true});
 },inspect.toString());
 // A held top-level navigation can suspend viewport emulation itself in
 // WebKit/Chromium. Only the two live-rotation cases target the real POST at
 // an isolated response iframe, so the form's source viewport can be resized.
 if(resize)await p.evaluate(()=>{const f=document.createElement('iframe');f.hidden=true;f.name='nf-resize-response';document.body.appendChild(f);document.querySelector('form').target=f.name;});
 initialWidth=await p.locator('.modal.login').evaluate(e=>e.getBoundingClientRect().width);
 if(short){await p.evaluate(()=>{const o=document.querySelector('#modal_overlay');o.scrollTop=o.scrollHeight;const m=o.querySelector('.modal.login');m.scrollTop=m.scrollHeight;});}
 // The native view receives a real form event with the inputs still visible.
 await p.locator('#luci_password').fill('fixture-only-not-a-real-password');
 const btn=p.locator('button.important');await btn.scrollIntoViewIfNeeded();
 const bb=await btn.boundingBox();assert(bb);
 if(method==='key'){await p.locator('#luci_password').focus();await p.keyboard.press('Enter');}
 else if(method==='double'){await p.mouse.dblclick(bb.x+bb.width/2,bb.y+bb.height/2,{delay:0});}
 else if(w<750){await p.touchscreen.tap(bb.x+bb.width/2,bb.y+bb.height/2);}
 else await p.mouse.click(bb.x+bb.width/2,bb.y+bb.height/2);
 await Promise.race([seen,wait(6000).then(()=>{throw Error('fixture never received actual form POST');})]);
 // Playwright locator actions auto-wait for navigation; the real POST is
 // deliberately held. Read the still-visible pre-navigation document directly.
 const d=await Promise.race([reported,wait(6000).then(()=>{throw Error('native pending spinner not rendered while actual POST was held');})]);
 const tag=JSON.stringify({engine,c,d,posts,initialWidth});
 assert(Math.abs(d.delta[0])<1.6&&Math.abs(d.delta[1])<1.6,tag);
 assert(d.role==='status'&&d.live==='polite'&&d.atomic==='true'&&d.submit.length===1&&d.submit[0].visible&&!d.submit[0].spinner,tag);
 assert(d.inert && d.modal.every((n,i)=>Math.abs(n-d.submit[0].modal[i])<=1) && d.radius===d.submit[0].radius,tag);
 assert(d.controls===0&&d.overflow<=1&&!d.clock&&d.direction===dir,tag);
 assert(d.mask==='none'&&parseFloat(d.ring[0])>=4&&d.ring[1]==='solid',tag);
 assert.equal(d.rotation,reduce||themeMotionOff?'none':'nf-login-progress-rotate',tag);
 assert(d.caption.length&&d.caption.every(x=>x[0]>=-1&&x[1]>=-1&&x[0]+x[2]<=w+1&&x[1]+x[3]<=h+1),tag);
 // Circle center and caption are distinct; text remains below the circle.
 assert(d.caption[0][1]>=d.center[1]+parseFloat(d.pseudo[1])/2-1,tag);
 // A browser may mask a still-unpainted SVG during provisional navigation.
 // Assert actual pixels of the ring on the held POST, not only CSS geometry.
 let pixels=null;
 if(layout==='wide'&&pos==='left'&&([390,1450].includes(w)&&!short||phase!==null||dpr!==1||h<=220)){ 
  await wait(60);
  const bytes=cdp?Buffer.from((await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false})).data,'base64'):await p.screenshot({animations:'allow',timeout:5000});
  const im=PNG.sync.read(bytes),sx=im.width/w,sy=im.height/h,cx=d.center[0]*sx,cy=d.center[1]*sy;
  const px=(x,y)=>{const i=(Math.round(y)*im.width+Math.round(x))*4;return [im.data[i],im.data[i+1],im.data[i+2]];};
  const radius=parseFloat(d.pseudo[0])/2,bg=px(cx+(radius+7)*sx,cy),diff=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));
  let ringPixels=0,total=0;const points=[];
  // Read every raster pixel of the whole component extent, not just
  // CSS-sampled positions or a computed transform matrix; DPR may be fractional.
  for(let y=Math.floor(cy-(radius+7)*sy);y<=Math.ceil(cy+(radius+7)*sy);y++)for(let x=Math.floor(cx-(radius+7)*sx);x<=Math.ceil(cx+(radius+7)*sx);x++){
   const dx=(x+.5-cx)/sx,dy=(y+.5-cy)/sy,rd=Math.hypot(dx,dy),delta=diff(px(x,y),bg);
   if(rd>=radius-5&&rd<=radius){total++;if(delta>35)ringPixels++;}
   if(delta>35)points.push({x,y,dx,dy,delta});
  }
  assert(ringPixels>total*.25,JSON.stringify({tag,ringPixels,total,bg,png:[im.width,im.height]}));
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
  const boxCenter=[((Math.min(...xs)+Math.max(...xs)+1)/2-cx)/sx,((Math.min(...ys)+Math.max(...ys)+1)/2-cy)/sy];
  assert(Math.abs(boxCenter[0])<=1.5&&Math.abs(boxCenter[1])<=1.5,JSON.stringify({tag,boxCenter,ringPixels,total}));
  pixels={ringPixels,total,boxCenter,radius,dpr:[sx,sy]};
  if(phase!==null){
   // Fix the phase of the existing rotation only, not its geometry. A
   // pending navigation may suspend normal animation (notably WPE), so
   // exercise four distinct positions via the real submitted document.
   const arc=points.filter(p=>p.delta>160);
   assert(arc.length>25,JSON.stringify({tag,arc:arc.length}));
   const angle=Math.atan2(arc.reduce((n,p)=>n+p.dy,0),arc.reduce((n,p)=>n+p.dx,0));
   const expected=-Math.PI/2+phase/1000*Math.PI*2;
   const error=Math.abs(Math.atan2(Math.sin(angle-expected),Math.cos(angle-expected)));
   assert(error<.60,JSON.stringify({tag,angle,expected,error,arc:arc.length}));
   pixels.phase={ms:phase,angle,error,arc:arc.length};
  }
  if(process.env.NF_CAPTURE_DIR)fs.writeFileSync(process.env.NF_CAPTURE_DIR+'/submit-'+engine+'-'+layout+'-'+pos+'-'+w+'-'+tone+'-'+dir+(h!==844&&h!==980?'-h'+h:'')+(themeMotionOff?'-noMotion':'')+(dpr!==1?'-dpr'+dpr:'')+(phase!==null?'-phase'+phase:'')+'.png',bytes);
 }
 if(resize){await Promise.race([p.setViewportSize({width:resize[0],height:resize[1]}),wait(6000).then(()=>{throw Error('pending viewport could not be resized');})]);
  const update=await Promise.race([resized,wait(5000).then(()=>{throw Error('pending resize not observed');})]);
  assert(update.pending.modal.every((n,i)=>Math.abs(n-update.native[i])<=1),JSON.stringify(update));
  assert(update.pending.delta.every(n=>Math.abs(n)<=1.5)&&Math.abs(update.pending.viewport.w-resize[0])<=1,JSON.stringify(update));}
 await wait(network==='slow'?180:30);assert.equal(posts,1,tag);
 releaseResolve();
 if(resize){const response=p.frame({name:'nf-resize-response'});await response.waitForURL('http://nf-submit.test/auth');assert.equal(await response.locator('section .alert-message').count(),1);}
 else if(network==='abort'){
  // Browser transport failure is browser-owned. Never retry/authenticate here.
  await wait(180);assert.equal(posts,1,tag);
 }else{
  await p.waitForURL('http://nf-submit.test/auth',{waitUntil:'domcontentloaded'});
  if(network==='error'){await render(p);assert(await p.locator('#luci_password.nf-bad').isVisible(),tag);assert.equal(await p.locator('#modal_overlay > .nf-login-progress').count(),0,tag);}
  else{await p.locator('#fixture-success').waitFor();assert.equal(await p.locator('#modal_overlay > .nf-login-progress').count(),0,tag);}
 }
 assert.equal(posts,1,tag);assert.equal(unexpected,0,tag);
 // Cross-document ViewTransition is disabled in this synthetic navigation
 // fixture only, to isolate login progress rather than another UI subsystem.
 assert.deepEqual(err,[],tag);
 return {engine,c,modal:d.modal,center:d.center,delta:d.delta,submit:d.submit,posts,pixels};
 }finally{releaseResolve();await p.close();}}
(async()=>{for(const engine of process.env.NF_ENGINE?[process.env.NF_ENGINE]:['chromium','webkit']){
 const b=await (engine==='chromium'?chromium:webkit).launch(engine==='chromium'&&process.env.NF_CHROME?{executablePath:process.env.NF_CHROME,args:['--disable-gpu','--renderer-process-limit=1','--no-zygote']}:{});let n=0;
 try{
 const cases=[];
 for(const w of [1450,390])for(const [layout,pos] of [['stock','auto'],['compact','auto'],['wide','auto'],['wide','left'],['wide','right'],['wide','top']])for(const tone of ['light','dark'])for(const dir of ['ltr','rtl'])cases.push({w,h:w===390?844:980,layout,pos,tone,dir,reduce:dir==='rtl',network:'slow',method:'click'});
 cases.push({w:390,h:844,layout:'wide',pos:'left',tone:'dark',dir:'ltr',reduce:false,themeMotionOff:true,network:'slow',method:'click'});
 for(const phase of [0,250,500,750])cases.push({w:1450,h:980,layout:'wide',pos:'left',tone:'light',dir:'ltr',reduce:false,network:'slow',method:'click',phase});
 for(const phase of [0,250,500,750])cases.push({w:640,h:210,layout:'wide',pos:'left',tone:'light',dir:'ltr',reduce:false,network:'slow',method:'click',phase,short:true});
 cases.push({w:390,h:200,layout:'wide',pos:'left',tone:'dark',dir:'rtl',reduce:true,network:'slow',method:'click',short:true});
 cases.push({w:390,h:844,layout:'wide',pos:'left',tone:'light',dir:'ltr',reduce:false,network:'slow',method:'click',dpr:1.25});
 for(const [w,h] of [[390,430],[320,430],[670,390]])for(const [layout,pos] of [['wide','left'],['stock','auto']])cases.push({w,h,layout,pos,tone:'dark',dir:'rtl',reduce:true,short:true,network:'slow',method:'click'});
 for(const w of [1450,390])for(const network of ['error','abort','slow'])cases.push({w,h:w===390?844:980,layout:'wide',pos:'right',tone:'dark',dir:'ltr',reduce:false,network,method:network==='slow'?'double':network==='error'?'key':'click'});
 for(const [w,h,resize,pos] of [[1450,980,[700,600],'right'],[390,844,[844,390],'left']])cases.push({w,h,layout:'wide',pos,resize,tone:'light',dir:'ltr',reduce:true,network:'error',method:'key'});
 for(const style of ['stock','fluent','mac','material','gnome'])
  for(const [layout,pos] of [['stock','auto'],['compact','auto'],['wide','auto'],['wide','left'],['wide','right'],['wide','top']])
   for(const w of [1450,390])cases.push({w,h:w===390?844:980,layout,pos,style,tone:w===390?'dark':'light',dir:'ltr',reduce:w===390,network:layout==='compact'?'error':'slow',method:'click'});
 for(const c of (process.env.NF_SUBMIT_PROBE?cases.filter(c=>c.layout==='wide'&&c.pos==='left'&&([390,1450].includes(c.w)&&!c.short||c.phase!==undefined||c.h<=220)):cases)){const r=await scenario(b,engine,c);n++;console.log('PASS',JSON.stringify(r));}
 console.log('TOTAL',engine,n,'actual synthetic POST cases; centered spinner, native submit/password-manager visibility, no duplicate posts or external network');
 }finally{await b.close();}
}})().catch(e=>{console.error(e);process.exit(1)});
