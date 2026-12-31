'use strict';
// A synthetic ACL-filtered LuCI shell with the built production theme. No router,
// service commands or network. Run with both NF_TEST_ENGINE=chromium and webkit.
const {fixture}=require('./test-navigation-search');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const vm=require('node:vm');
const base=path.join(__dirname,'../luci-theme-nightfall/modules/theme');
const pr=vm.runInNewContext(fs.readFileSync(path.join(base,'preferences-sync.js.part'),'utf8').match(/var PRESETS = (\[[\s\S]*?\n\s*\]);/)[1]);
async function insert(p){
 await p.evaluate(()=>{
  document.querySelector('#tabmenu').innerHTML='<ul class="tabs"><li class="active"><a href="#a">Status</a></li><li><a href="#b">System</a></li></ul>';
  const main=document.querySelector('#view');main.insertAdjacentHTML('afterbegin','<section class="cbi-section" id="sample"><span class="nf-badge warn" aria-label="CPU">CPU</span><div class="nfm-tabs"><button class="nfm-tab on">Overview</button><button class="nfm-tab">Traffic</button></div><div class="nf-tile" id="tile">Synthetic measurement</div></section>');
 });
}
async function panel(p,tab){
 await p.evaluate(()=>{if(!document.querySelector('.nf-pop.open'))document.querySelector('.nf-pers-main').click();});
 const pop=p.locator('.nf-pop.open');await pop.waitFor({state:'visible',timeout:15000});
 const target=pop.locator('button[data-t="'+tab+'"]');
 // Slower mobile WebKit can be between the popup's resize/scroll layouts;
 // wait for the real tab to enter the scroll viewport, then use a native
 // actionable click and require the selected tab and visible pane.
 await target.scrollIntoViewIfNeeded({timeout:15000});
 await target.click({timeout:15000});
 await p.waitForFunction(tab=>{const pop=document.querySelector('.nf-pop.open'),button=pop?.querySelector('button[data-t="'+tab+'"]'),pane=pop?.querySelector('[data-pane="'+tab+'"]');return button?.isConnected&&button.getAttribute('aria-selected')==='true'&&pane?.getClientRects().length&&getComputedStyle(pane).display!=='none';},tab,{timeout:15000});
}
async function expand(p,key){
 const control=p.locator('[data-ui-key="'+key+'"]');
 const d=control.locator('xpath=ancestor::details[1]'); if(!await d.getAttribute('open') && !(await d.evaluate(e=>e.open)))await d.locator(':scope > summary').click();return control;
}
async function matrix(browser,sizes,from,to){
 let states=0,opens=0;
 for (const w of sizes){
  const f=await fixture(browser,{width:w});const p=f.page;
  try {
   await insert(p);
   await p.setViewportSize({width:w,height:820});
   await panel(p,'look');await expand(p,'uiTabStyle');
   let count=0;
   for(let id=from;id<to;id++){if(process.env.NF_TEST_PROGRESS)console.log('Cell',w,pr[id][0]);count+=await p.evaluate(({index,w})=>{
    const d=document.documentElement,q=s=>document.querySelector(s),btns=q('[data-pane=theme] .nf-presets').children;
    const set=(k,v)=>Nightfall.set(k,v);
    function fail(msg){throw Error(w+'px: '+msg);}
    let n=0;
    const i=index;for(const tone of ['light','dark']){
     btns[i].click(); set('mode',tone);
     const id=Nightfall.prefs().preset;if(d.getAttribute('data-darkmode')!==String(tone==='dark'))fail(id+' tone');
     // Native values per preset captured before opt-in; disabled is bit-for-bit reversible.
     function sample(){return ['#tabmenu .active','#sample .nfm-tab.on','#sample','#tile','body.nf-app > header','.nf-pop'].map(s=>{let e=q(s),c=getComputedStyle(e);return [c.backgroundColor,c.boxShadow,c.backdropFilter||c.webkitBackdropFilter||'none'];});}
     const old=JSON.stringify(sample());
     for(const style of ['line','segments']){
      const s=q('[data-ui-key=uiTabStyle]');s.value=style;s.dispatchEvent(new Event('change'));
      const native=getComputedStyle(q('#tabmenu .active')), monitor=getComputedStyle(q('#sample .nfm-tab.on'));
      if(native.boxShadow==='none'||monitor.boxShadow==='none')fail(id+' '+style+ ' missing selected marker for native/monitor tabs');
      const badge=q('#sample .nf-badge');set('uiStateMarks',true);
      if(!badge.getAttribute('aria-label').includes('Внимание'))fail(id+' inaccessible state');
      set('uiMenuAlpha',70);set('uiCardAlpha',85);set('uiMenuWidth',344);
      const pop=q('.nf-pop.open'),sel=q('[data-ui-key=uiTabStyle]'),r=pop.getBoundingClientRect();
      if(!pop||r.left < -1 || r.right>innerWidth+1 || r.top < -1 || r.bottom>innerHeight+1.5 || !r.width)fail(id+' popup overflow: '+[r.left,r.right,r.top,r.bottom,innerWidth,innerHeight]);
      if(matchMedia('(min-width:900px)').matches&&d.getAttribute('data-nf-nav')==='full' && Math.abs(q('body > header').getBoundingClientRect().width-344)>1)fail(id+' expanded menu width');
      if(d.getAttribute('data-nf-glass')==='on'){
       const fill=sample();
       if(fill[2][0] === fill[4][0] || fill[3][0]!==fill[2][0])fail(id+' independent menu/card fill: '+[fill[2],fill[3],fill[4]]);
      }
      sel.focus({preventScroll:true});if(document.activeElement!==sel)fail(id+' control focus');
      set('uiMenuWidth',0);set('uiMenuAlpha',0);set('uiCardAlpha',0);set('uiTabStyle','theme');set('uiStateMarks',false);
      if(JSON.stringify(sample())!==old||badge.getAttribute('aria-label')!=='CPU'||badge.hasAttribute('data-nf-ui-state'))fail(id+' original appearance not restored');
      n++;
     }
    }
    return n;
   },{index:id,w});}
   states+=count;opens++;
   await p.keyboard.press('Escape');
   assert(await p.locator('.nf-pop').evaluate(n=>!n.classList.contains('open')));
   if(await p.evaluate(()=>matchMedia('(min-width:900px)').matches)) assert(await p.locator('.nf-pers-main').evaluate(e=>e===document.activeElement));
   assert.equal(f.errors.length,0,f.errors.join('\n'));
  }finally{await f.ctx.close();}
 }
 return {states,opens};
}
async function flows(browser){
 const f=await fixture(browser);const p=f.page;
 try{
  await insert(p);await panel(p,'look');
  const select=await expand(p,'uiMenuAlpha');await select.selectOption('70');
  assert.equal(await select.inputValue(),'70'); const card=await expand(p,'uiCardAlpha');await card.selectOption('85');
  const changes=await p.evaluate(()=>{
   const root=document.documentElement, snap=()=>[root.getAttribute('data-nf-ui-card-alpha'),root.getAttribute('data-nf-ui-menu-alpha'),root.getAttribute('data-nf-ui-menu-width')];
   const before=snap();Nightfall.set('uiMenuAlpha',3);Nightfall.set('uiCardAlpha',-1);Nightfall.set('uiMenuWidth',9999);Nightfall.set('favoritePages',['admin/deny/tokens']);
   return {before,after:snap(),badPrefs:'favoritePages' in Nightfall.prefs()};
  });assert.deepEqual(changes,{before:['85','70',null],after:['85','70',null],badPrefs:false});
  // Real controls and focus after list rebuild. Adding a sixth or a stale/forged route is rejected.
  const check=p.locator('[data-nf-favorite="admin/network/interfaces"]');await check.locator('xpath=ancestor::details[1]/summary').click();await check.check();
  const fav=p.locator('.nf-ui-favorites a');assert.equal(await fav.getAttribute('href'),'/cgi-bin/luci/admin/network/interfaces');
  assert(await check.evaluate(e=>e===document.activeElement));
  const ok=await p.evaluate(()=>{
   const key='nightfall-ui-favorites-v1';const ids=['admin/secret','admin/logout','https://foreign.test/','admin/network/interfaces','admin/services/monitor','admin/services/app0','admin/services/app1','admin/services/app2','admin/services/app3'];
   localStorage.setItem(key,JSON.stringify(ids));window.dispatchEvent(new StorageEvent('storage',{key}));return [document.querySelectorAll('.nf-ui-favorites a').length,[...document.querySelectorAll('.nf-ui-favorites a')].every(a=>a.origin===location.origin&&!a.href.includes('secret')),localStorage.getItem('nightfall-prefs-v1').includes('admin/network/interfaces')];
  });assert.deepEqual(ok,[5,true,false]);
  // Export through UI, restore from the real <input type=file>. Favorites never enter publicly served preferences.
  await panel(p,'more');
  await p.evaluate(()=>{window.nfdExport=null;const make=URL.createObjectURL.bind(URL);URL.createObjectURL=b=>{if(b.type==='application/json')window.nfdExport=b;return make(b);};});
  await p.getByRole('button',{name:'В файл',exact:true}).click();
  const exported=await p.evaluate(async()=>JSON.parse(await window.nfdExport.text()));
  assert.equal(exported.favoritePages.length,5);assert(!('favoritePages' in exported.prefs));assert.equal(exported.prefs.uiMenuAlpha,70);
  const input=p.locator('input[accept="application/json,.json"]');
  async function restore(o){await input.setInputFiles({name:'ui-settings.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(o))});
   await p.waitForFunction(()=>document.querySelector('.nf-pop-ionote:not(.nf-sync-note)')?.textContent?.includes('загружены')||[...document.querySelectorAll('.nf-pop-ionote')].some(e=>e.textContent.includes('загружены')));}
  await restore({v:1,prefs:{uiTabStyle:'line',uiCardAlpha:999,uiMenuWidth:4000,uiNightPreset:'nonexistent'},favoritePages:['admin/secret','admin/services/monitor','admin/services/monitor','//other.test/sneak']});
  assert.deepEqual(await p.evaluate(()=>[Nightfall.prefs().uiTabStyle,Nightfall.prefs().uiCardAlpha,Nightfall.prefs().uiMenuWidth,Nightfall.prefs().uiNightPreset,[...document.querySelectorAll('.nf-ui-favorites a')].map(e=>e.getAttribute('href'))]),['line',85,0,'',['/cgi-bin/luci/admin/services/monitor']]);
  await restore(exported);await p.waitForFunction(()=>document.querySelectorAll('.nf-ui-favorites a').length===5);
  await p.keyboard.press('Escape');await p.setViewportSize({width:390,height:844});await p.locator('#nf-tabbar button[data-nf-category=network]').click();
  assert.equal(await p.locator('#nf-sheet.open .nf-ui-sheet-favorites a').count(),5);
  await p.keyboard.press('Escape');await p.setViewportSize({width:1280,height:800});
  // A schedule boundary must not overwrite the manual look, local value, timestamp or sync state.
  const scheduled=await p.evaluate(()=>{
   const root=document.documentElement;const oldDate=Date; let hour=10;class UiClock extends oldDate{getHours(){return hour;}getMinutes(){return 1;}}window.Date=UiClock;
   try{
    Nightfall.set('schedule',false);Nightfall.set('style','mac');Nightfall.set('mode','dark');Nightfall.set('bg','spring');Nightfall.set('accent','#8764b8');
    Nightfall.set('uiDayPreset','glass');Nightfall.set('uiNightPreset','macos');Nightfall.set('schedule',true);
    const key='nightfall-prefs-v1',before=localStorage.getItem(key),ts=localStorage.getItem('nightfall-prefs-t');
    const day=root.dataset.nfStyle;hour=22;document.dispatchEvent(new Event('visibilitychange'));const dark=root.dataset.nfStyle;
    const noWrite=before===localStorage.getItem(key)&&ts===localStorage.getItem('nightfall-prefs-t');
    const saved=Nightfall.prefs();Nightfall.set('schedule',false);const manual=root.dataset.nfStyle;
    Nightfall.set('uiAutoAccent','background');const spring=getComputedStyle(root).getPropertyValue('--nf-accent');
    Nightfall.set('bg','summer');const summer=getComputedStyle(root).getPropertyValue('--nf-accent');
    Nightfall.set('uiAutoAccent','off');const explicit=Nightfall.prefs().accent;
    return {day,dark,manual,noWrite,prefs: saved.style,distinct:spring!==summer,explicit};
   }finally{window.Date=oldDate;}
  });assert.deepEqual(scheduled,{day:'glass',dark:'mac',manual:'mac',noWrite:true,prefs:'mac',distinct:true,explicit:'#8764b8'});
  await p.emulateMedia({reducedMotion:'no-preference'});await p.addScriptTag({url:'http://search.test/nightfall/seasons/loader.js'});
  await p.evaluate(()=>{Nightfall.set('liteAuto',false);Nightfall.set('motion',true);Nightfall.set('bg','spring');});
  await p.waitForFunction(()=>document.querySelector('#nf-snow-canvas')?.width>0);
  await panel(p,'more');const pause=await expand(p,'temporaryPause');const before=await p.evaluate(()=>localStorage.getItem('nightfall-prefs-v1'));
  await pause.check();await p.waitForFunction(()=>document.documentElement.dataset.nfDecor==='off' && !document.querySelector('#nf-snow-canvas')?.width && !document.querySelector('#nf-const'));
  assert.equal(await p.evaluate(()=>localStorage.getItem('nightfall-prefs-v1')),before);
  await pause.uncheck();await p.waitForFunction(()=>document.querySelector('#nf-snow-canvas')?.width>0);
  assert.equal(await p.evaluate(()=>localStorage.getItem('nightfall-prefs-v1')),before);
  // Probe actual construction / first identical PRNG coordinate at original defaults,
  // bounded caps, wind and optional zero rendering, on all four factories.
  const results=await p.evaluate(()=>{
   const api={root:document.documentElement,clamp:(v,a,b)=>Math.max(a,Math.min(v,b))};
   let totals=[];
   for(const season of [0,1,2,3]){
    let state;const factory=NFScenery.create(api,{season,resize:s=>{state=s;}});
    let nums=[],winds=[];
    for(const n of [100,50,0,100]){
     Nightfall.set('uiSeasonDensity',n);Nightfall.set('uiSeasonWind',n);
     factory.resize(1280,800,1);factory.shouldDraw(true);nums.push(state.particles.length);winds.push(state.particleWind);
    }
    factory.destroy();totals.push({season,nums,winds});
   }return totals;
  });
  for(const a of results){const [full,half,zero,last]=a.nums;assert(full>0&&full<=70&&full===last);
   if([1,3].includes(a.season)){assert.equal(half,Math.round(full/2));assert.equal(zero,0);assert.deepEqual(a.winds,[1,.5,0,1]);}else{assert.deepEqual(a.nums,[full,full,full,full]);assert.deepEqual(a.winds,[1,1,1,1]);}}
  assert.deepEqual(f.errors,[],f.errors.join('; '));return {favorites:5,checkedSeasons:results.length};
 }finally{await f.ctx.close();}
}
// Worst-case alpha composition over white and black scenery. Use actual computed
// ink/card/badge colors, not source tokens; verify the AA label at 70% card fill.
async function statusContrast(browser){
 const f=await fixture(browser);const p=f.page;
 try{
  await insert(p);await panel(p,'look');let minimum=Infinity,minimumIcon=Infinity,states=0;
  for(let i=0;i<pr.length;i++){
   const ratios=await p.evaluate(index=>{
    const card=document.querySelector('#sample'),badge=card.querySelector('.nf-badge'),buttons=document.querySelector('[data-pane=theme] .nf-presets').children;
    buttons[index].click();Nightfall.set('uiStateMarks',true);Nightfall.set('uiCardAlpha',70);
    const cv=document.createElement('canvas');cv.width=cv.height=1;
    const g=cv.getContext('2d',{willReadFrequently:true});
    function rgba(s){g.clearRect(0,0,1,1);g.fillStyle=s;g.fillRect(0,0,1,1);return Array.from(g.getImageData(0,0,1,1).data);}
    function over(front,back){return [0,1,2].map(n=>front[n]*front[3]/255+back[n]*(1-front[3]/255));}
    function lum(c){const x=c.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});return .2126*x[0]+.7152*x[1]+.0722*x[2];}
    const result=[];
    for(const tone of ['light','dark']){
     Nightfall.set('mode',tone);
     for(const state of ['ok','warn','bad','off']){
      badge.className='nf-badge '+state;
      for(const ground of [0,255]){
       const style=getComputedStyle(badge),panel=over(rgba(getComputedStyle(card).backgroundColor),[ground,ground,ground]);
       const bg=over(rgba(style.backgroundColor),panel),ink=over(rgba(style.color),bg),a=lum(bg),b=lum(ink);
       const mark=getComputedStyle(badge,'::before'),c=lum(over(rgba(mark.backgroundColor),bg));
       if(!(mark.maskImage||mark.webkitMaskImage).includes('data:image/svg+xml'))throw Error('Missing outline SVG '+state);
       result.push([(Math.max(a,b)+.05)/(Math.min(a,b)+.05),Nightfall.prefs().preset,tone,state,ground,(Math.max(a,c)+.05)/(Math.min(a,c)+.05)]);
      }
     }
    }return result;
   },i);
   for(const row of ratios){assert(row[0]>=4.5,'Unreadable state label: '+JSON.stringify(row));assert(row[5]>=3,'Unreadable state outline: '+JSON.stringify(row));minimum=Math.min(minimum,row[0]);minimumIcon=Math.min(minimumIcon,row[5]);states++;}
  }
  assert.deepEqual(f.errors,[]);return {statusContrastStates:states,minimumStateLabelContrast:+minimum.toFixed(2),minimumStateIconContrast:+minimumIcon.toFixed(2)};
 }finally{await f.ctx.close();}
}

// Compare the actual pixels in the sticky title over both black and white
// content. Hiding the title is a negative control: the samples must differ.
async function sticky(browser){
 let checks=0;const f=await fixture(browser,{width:390,touch:true}),p=f.page;
 try{
  await panel(p,'look');await expand(p,'uiMenuAlpha');
  for(const style of ['','mac','glass'])for(const tone of ['light','dark']){
   await p.evaluate(({style,tone})=>{Nightfall.set('style',style);Nightfall.set('mode',tone);Nightfall.set('glass','on');Nightfall.set('glassTone',style==='glass'?(tone==='dark'?'light':'dark'):'auto');document.querySelector('.nf-pop').scrollTop=0;},{style,tone});
   const pop=p.locator('.nf-pop'),head=pop.locator(':scope > .nf-pop-h');
   await p.waitForFunction(()=>!document.querySelector('.nf-pop').classList.contains('nf-ui-scrolled'));
   const old=await head.evaluate(e=>{const s=getComputedStyle(e);return[s.backgroundColor,s.backdropFilter||s.webkitBackdropFilter||'none'];});
   await pop.evaluate(e=>e.scrollTop=320);await p.waitForFunction(()=>document.querySelector('.nf-pop').classList.contains('nf-ui-scrolled'));
   const geo=await head.evaluate(h=>{const pop=h.parentNode,a=pop.getBoundingClientRect(),b=h.getBoundingClientRect(),d=document.createElement('i');d.id='nfd-under-header';d.style.cssText='position:absolute;left:8px;right:8px;top:'+pop.scrollTop+'px;height:'+b.height+'px;z-index:2;pointer-events:none;background:black';pop.appendChild(d);const r=d.getBoundingClientRect(),x=Math.floor(b.x+b.width*.64),y=Math.floor(b.y+b.height*.48);return {clip:{x,y,width:18,height:2},covered:x>=r.left&&x+18<=r.right&&y>=r.top&&y+2<=r.bottom,atEdge:Math.abs(b.top-a.top)<=2};});
   assert(geo.covered&&geo.atEdge,'scrolled title at edge and before overlapping content');const probe=p.locator('#nfd-under-header');
   const capture=async()=>{await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));return p.screenshot({clip:geo.clip,scale:'css',animations:'disabled'});};
   const black=await capture();await probe.evaluate(e=>e.style.background='white');const white=await capture();
   assert(black.equals(white),'Scrolled title leaks underlying controls: '+[style,tone]);
   await head.evaluate(e=>e.style.visibility='hidden');const directWhite=await capture();await probe.evaluate(e=>e.style.background='black');const directBlack=await capture();
   assert(!directBlack.equals(directWhite),'Probe did not cover header sample');
   await head.evaluate(e=>e.style.removeProperty('visibility'));await probe.evaluate(e=>e.remove());await pop.evaluate(e=>e.scrollTop=0);
   await p.waitForFunction(()=>!document.querySelector('.nf-pop').classList.contains('nf-ui-scrolled'));
   assert.deepEqual(await head.evaluate(e=>{const s=getComputedStyle(e);return[s.backgroundColor,s.backdropFilter||s.webkitBackdropFilter||'none'];}),old,'restore original top material');checks++;
  }
  assert.deepEqual(f.errors,[]);return {mobileStickySurfaces:checks,opticalControls:checks};
 }finally{await f.ctx.close();}
}

// Negative paths are deterministic: browser storage exceptions, invalid values,
// true cross-tab storage events, 320px long localized labels and a hidden badge.
async function adversity(browser){
 let storageFailures=0,crossTab=0,negative=0,forcedColors=0;
 const snapshot=p=>p.evaluate(()=>{const t=window.__nfStress;return {writes:t.writes.slice(),intervals:t.intervals.length,posts:t.posts.length};});
 for(const fault of ['denied','quota','throw']){
  const f=await fixture(browser,{width:320,touch:true,storageStress:fault,longLabels:true}),p=f.page;
  try{
   await insert(p);await panel(p,'look');const opacity=await expand(p,'uiMenuAlpha');await opacity.selectOption('85');
   assert.equal(await p.evaluate(()=>Nightfall.prefs().uiMenuAlpha),85,'in-memory preferences survive storage denial');
   await panel(p,'look');const favorite=p.locator('[data-nf-favorite="admin/network/interfaces"]');const group=favorite.locator('xpath=ancestor::details[1]');
   if(!await group.evaluate(e=>e.open))await group.locator(':scope > summary').click();await favorite.check();
   assert(await favorite.evaluate(e=>e===document.activeElement));
   assert.equal(await p.locator('.nf-ui-favorites a').count(),1);
   await favorite.uncheck();assert.equal(await p.locator('.nf-ui-favorites a').count(),0);
   await panel(p,'more');const pause=await expand(p,'temporaryPause');const writes=await snapshot(p);await pause.check();await pause.uncheck();
   assert.deepEqual(await snapshot(p),writes,'Temporary decor must not persist, schedule network writes or start a polling loop');
   await panel(p,'look');const tab=await expand(p,'uiTabStyle');await tab.selectOption('line');
   assert.equal(await p.evaluate(()=>Nightfall.prefs().uiTabStyle),'line');
   const geometry=await p.locator('.nf-pop.open').evaluate(el=>({cw:el.clientWidth,sw:el.scrollWidth,rect:el.getBoundingClientRect().toJSON(),vw:innerWidth}));
   assert(geometry.sw<=geometry.cw+1&&geometry.rect.left>=0&&geometry.rect.right<=geometry.vw+1,'Long localized settings overflow '+JSON.stringify([fault,geometry]));
   assert.deepEqual(f.errors,[]);
   assert.equal(await p.evaluate(()=>JSON.parse(window.__nfStress.rawRead('nightfall-prefs-v1')).uiMenuAlpha||0),0,'Faulted storage did not claim successful persistence');
   storageFailures++;
  }finally{await f.ctx.close();}
 }
 const f=await fixture(browser,{width:320,touch:true,storageStress:'track',longLabels:true}),p=f.page;
 try{
  await insert(p);await panel(p,'look');
  const before=await snapshot(p);
  const old=await p.evaluate(()=>JSON.stringify(Nightfall.prefs()));
  const invalid={
   uiDayPreset:'nonexistent',uiNightPreset:'../../bogus',uiAutoAccent:'network',
   uiMenuAlpha:71,uiCardAlpha:'85',uiMenuWidth:4000,uiStateMarks:'true',
   uiTabStyle:'bogus',uiSeasonDensity:-1,uiSeasonWind:101
  };
  await p.evaluate(invalid=>Object.entries(invalid).forEach(([k,v])=>Nightfall.set(k,v)),invalid);
  assert.equal(await p.evaluate(()=>JSON.stringify(Nightfall.prefs())),old);assert.deepEqual(await snapshot(p),before);negative+=Object.keys(invalid).length;
  // Actual storage events from a second page, not a directly injected callback.
  const second=await f.ctx.newPage();try{
   await second.goto('http://search.test/stress.json');
   await second.evaluate(invalid=>{
    const base=JSON.parse(localStorage.getItem('nightfall-prefs-v1'));
    const record=Object.assign({},base,invalid,{schedule:true,style:'mac',accent:'#123456',uiDayPreset:'bad',uiNightPreset:'bad',favoritePages:['admin/secret'],uiFavorites:['admin/logout']});
    localStorage.setItem('nightfall-prefs-v1',JSON.stringify(record));
   },invalid);
   await p.waitForFunction(()=>Nightfall.prefs().accent==='#123456');
   const saved=await p.evaluate(()=>Nightfall.prefs());
   assert.equal(saved.style,'mac');assert.equal(saved.schedule,true);assert.equal(saved.uiDayPreset,'');assert.equal(saved.uiNightPreset,'');assert.equal(saved.uiMenuAlpha,0);assert.equal(saved.uiCardAlpha,0);assert.equal(saved.uiTabStyle,'theme');assert.equal(saved.uiStateMarks,false);assert.equal(saved.uiSeasonDensity,100);assert.equal(saved.uiSeasonWind,100);
   assert(!('favoritePages' in saved)&&!('uiFavorites' in saved));crossTab++;
   for(const malformed of ['{','[1,2]']){
    const eventCount=await p.evaluate(()=>window.__nfStress.storageEvents.length);
    await second.evaluate(value=>localStorage.setItem('nightfall-prefs-v1',value),malformed);
    await p.waitForFunction(n=>window.__nfStress.storageEvents.length>n&&!Nightfall.prefs().schedule&&Nightfall.prefs().uiMenuAlpha===0,eventCount);crossTab++;
   }
   await second.evaluate(()=>localStorage.setItem('nightfall-ui-favorites-v1',JSON.stringify(['admin/secret','admin/logout','https://foreign.test/','admin/services/app0','admin/services/app0','admin/network/interfaces','admin/services/app1','admin/services/app2','admin/services/monitor','admin/services/app3'])));
   await p.waitForFunction(()=>document.querySelectorAll('.nf-ui-favorites a').length===5);
   assert(await p.locator('.nf-ui-favorites').evaluate(el=>[...el.querySelectorAll('a')].every(a=>a.origin===location.origin&&!/secret|logout/.test(a.pathname))));crossTab++;
   await second.evaluate(()=>localStorage.setItem('nightfall-ui-favorites-v1','not json'));
   await p.waitForFunction(()=>!document.querySelector('.nf-ui-favorites'));crossTab++;
   // The final synthetic allowed page has a long unbreakable display name;
   // neither the picker nor the mobile category sheet may overflow horizontally.
   await second.evaluate(()=>localStorage.setItem('nightfall-ui-favorites-v1',JSON.stringify(['admin/services/app27'])));
   await p.waitForFunction(()=>document.querySelector('.nf-ui-favorites a[href$="/admin/services/app27"]'));crossTab++;
  }finally{await second.close();}
  await panel(p,'look');
  const long=p.locator('[data-nf-favorite="admin/services/app27"]');const group=long.locator('xpath=ancestor::details[1]');
  if(!await group.evaluate(e=>e.open))await group.locator(':scope > summary').click();
  const picker=p.locator('.nf-ui-fav-picker');const size=await picker.evaluate(e=>{const box=e.getBoundingClientRect(),edge=box.left+e.clientWidth;
   const rows=[...e.querySelectorAll('label,label > span')].map(x=>({left:x.getBoundingClientRect().left,right:x.getBoundingClientRect().right,cw:x.clientWidth,sw:x.scrollWidth}));
   // WPE reports the full reserved gutter as scrollWidth. Assert every actual
   // row/label/checkbox lies inside the CLIENT edge (never hidden by it).
   return {cw:e.clientWidth,sw:e.scrollWidth,box:box.width,hidden:getComputedStyle(e).overflowX==='hidden',inside:rows.every(x=>x.left>=box.left-1&&x.right<=edge+1&&x.sw<=x.cw+1)};});
  assert(size.inside&&size.hidden&&size.sw<=size.box+1,'Long authorized page overflow '+JSON.stringify(size));
  await p.keyboard.press('Escape');await p.locator('#nf-tabbar button[data-nf-category=network]').click();
  const sheet=p.locator('#nf-sheet.open'),sheetLinks=sheet.locator('.nf-ui-sheet-favorites');
  assert(await sheetLinks.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'Favorite mobile sheet overflow');
  await p.keyboard.press('Escape');
  await p.evaluate(()=>Nightfall.set('uiStateMarks',true));
  const badge=p.locator('#sample .nf-badge');await badge.waitFor();
  assert(await badge.evaluate(e=>e.hasAttribute('data-nf-ui-state')));
  await p.evaluate(()=>Nightfall.set('ovBadges',false));assert(!await badge.evaluate(e=>e.hasAttribute('data-nf-ui-state')));
  await p.evaluate(()=>Nightfall.set('ovBadges',true));assert(await badge.evaluate(e=>e.hasAttribute('data-nf-ui-state')));
  await p.emulateMedia({forcedColors:'active',reducedMotion:'reduce'});
  const color=await badge.evaluate(e=>{const s=getComputedStyle(e,'::before');return {active:matchMedia('(forced-colors:active)').matches,supports:CSS.supports('forced-color-adjust','none'),adjust:s.forcedColorAdjust,mask:s.maskImage||s.webkitMaskImage,ink:s.backgroundColor};});
  if(color.active){
   assert(color.mask.includes('data:image/svg+xml')&&color.ink!=='rgba(0, 0, 0, 0)',JSON.stringify(color));
   if(color.supports)assert.equal(color.adjust,'none');
   else assert.equal(browser.browserType().name(),'webkit','forced-color-adjust should be implemented on Chromium');
   forcedColors++;
  }
  else assert.equal(browser.browserType().name(),'webkit','forced-colors unavailable in Chromium');
  assert.deepEqual(f.errors,[]);return {storageFailures,crossTab,negativePreferences:negative,forcedColors};
 }finally{await f.ctx.close();}
}


async function optical(browser){
 let evidence=[];
 for(const width of [390,1280]){
  const f=await fixture(browser,{width,mini:true,touch:width<500}),p=f.page,d=p.locator('#nf-search-panel');
  try{
   await p.evaluate(()=>{Nightfall.set('style','glass');Nightfall.set('glass','on');Nightfall.set('glassBlur',28);Nightfall.set('uiMenuAlpha',70);Nightfall.set('uiCardAlpha',85);});
   await p.keyboard.press('Control+k');await d.waitFor();
   await d.evaluate(e=>{const r=document.createElement('div');r.id='optics';r.style.cssText='pointer-events:none;position:fixed;inset:0;background:repeating-linear-gradient(90deg,black 0 16px,white 16px 32px);z-index:'+(Number(getComputedStyle(e).zIndex)-1);e.before(r);});
   const range=async(target=d)=>{const r=await target.boundingBox();const png=(await p.screenshot({clip:{x:Math.floor(r.x+r.width/2-48),y:Math.floor(r.y+8),width:96,height:1},scale:'css'})).toString('base64');
    return p.evaluate(async bytes=>{const img=new Image();img.src='data:image/png;base64,'+bytes;await img.decode();const c=document.createElement('canvas');c.width=96;c.height=1;const g=c.getContext('2d');g.drawImage(img,0,0);const a=g.getImageData(0,0,96,1).data.filter((_,i)=>i%4===0);return Math.max(...a)-Math.min(...a);},png);};
   // Independent control on the exact same stripe pattern but outside the theme:
   // WPE can expose CSS backdrop-filter while disabling it in the compositor.
   await d.evaluate(e=>{
    const rect=e.getBoundingClientRect(),c=document.createElement('div');c.id='nfd-optical-control';
    c.style.cssText='pointer-events:none;position:fixed;left:'+rect.left+'px;top:'+rect.top+'px;width:'+rect.width+'px;height:24px;z-index:2147483640;background:rgba(255,255,255,.7);backdrop-filter:blur(28px);-webkit-backdrop-filter:blur(28px)';
    e.style.visibility='hidden';document.body.appendChild(c);
   });
   const ctl=p.locator('#nfd-optical-control'),cb=await range(ctl);await ctl.evaluate(e=>{e.style.backdropFilter='none';e.style.webkitBackdropFilter='none';});const cs=await range(ctl);
   assert(cs>32,'Control must expose stripes');const opticalAvailable=cb<cs/3;
   if(!opticalAvailable && (browser.browserType().name()!=='webkit'||process.env.NF_TEST_GRAPHICS_PROBE==='1'))throw Error('Independent compositor could not render blur: '+JSON.stringify({cb,cs}));
   await ctl.evaluate(e=>e.remove());await d.evaluate(e=>e.style.removeProperty('visibility'));
   for(const tone of ['light','dark']){
    await p.evaluate(t=>{Nightfall.set('mode',t);const d=document.querySelector('#nf-search-panel');d.style.removeProperty('backdrop-filter');d.style.removeProperty('-webkit-backdrop-filter');},tone);
    const blurred=await range();await d.evaluate(e=>{e.style.setProperty('-webkit-backdrop-filter','none','important');e.style.setProperty('backdrop-filter','none','important');});const sharp=await range();
    assert(sharp>32 && (!opticalAvailable || blurred<sharp/3),JSON.stringify({width,tone,blurred,sharp}));evidence.push({width,tone,blurred,sharp,opticalAvailable,control:[cb,cs]});
   }
   await d.evaluate(e=>{e.style.removeProperty('backdrop-filter');e.style.removeProperty('-webkit-backdrop-filter');});
   await p.evaluate(()=>Nightfall.set('glassBlur',0));const flat=await range();assert(flat<=3,'Zero blur must protect text with opaque fill, got '+flat);
   await p.evaluate(()=>Nightfall.set('glass','off'));const off=await range();assert(off<=3,'Glass off must retain opaque fill, got '+off);
   assert.deepEqual(f.errors,[]);
  }finally{await f.ctx.close();}
 }
 return {pixels:evidence};
}

(async()=>{
 const engine=process.env.NF_TEST_ENGINE||'chromium',pw=require('playwright');
 assert(['chromium','webkit'].includes(engine));
 const opts=process.env.NF_TEST_BROWSER_EXEC?{executablePath:process.env.NF_TEST_BROWSER_EXEC}:{};
 if(process.env.NF_TEST_HEADED==='1')opts.headless=false;
 if(engine==='chromium')opts.args=['--disable-dev-shm-usage'];
 let browserVersion;
 async function use(fn){const b=await pw[engine].launch(opts);try{browserVersion=b.version();return await fn(b);}finally{await b.close();}}
 const which=process.env.NF_SYS_CASE||'all', res={};
 if(which==='all'||which==='matrix'){
  const sizes=(process.env.NF_TEST_WIDTHS||'320,390,768,899,900,1280,1920').split(',').map(Number);
  const from=+(process.env.NF_TEST_PRESET_FROM||0),to=Math.min(pr.length,+(process.env.NF_TEST_PRESET_TO||pr.length));
  let states=0,opens=0;
  // Bound the compositor's memory on a full-screen blur test rather than
  // skipping, retrying or dropping any preset. Every shard is a fresh browser.
  for(const w of sizes){const shard=engine==='chromium'&&w>=1600?5:pr.length;for(let i=from;i<to;i+=shard){
   const cell=await use(b=>matrix(b,[w],i,Math.min(i+shard,to)));states+=cell.states;opens+=cell.opens;
  }}
  Object.assign(res,{states,opens});
 }
 if(which==='all'||which==='flow')Object.assign(res,await use(flows));
 if(which==='all'||which==='header')Object.assign(res,await use(sticky));
 if(which==='all'||which==='pixels')Object.assign(res,await use(optical));
 if(which==='all'||which==='adversity')Object.assign(res,await use(adversity));
 if(which==='all'||which==='contrast')Object.assign(res,await use(statusContrast));
 console.log('PASS system personalization',engine,browserVersion,JSON.stringify(res));
})().catch(e=>{console.error(e);process.exitCode=1;});
