'use strict';
// Native production sign-in view and settings gear on synthetic local fixture.
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {native}=require('./smoke-login-studio.js');
const frame=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const patch=(p,o)=>p.evaluate(o=>{const key='nightfall-login-local-v1',value=o?JSON.stringify(o):null;if(value)localStorage.setItem(key,value);else localStorage.removeItem(key);window.dispatchEvent(new StorageEvent('storage',{key,newValue:value}));},o);
const VIEWPORTS=[[320,760],[390,844],[670,390],[1450,980]];
const scenarios=[
 ['stock-xl-stack','stock','stock','stack','xl','asymmetric','auto',true],
 ['compact-xl-flip','mac','compact','flip','xl','circle','auto',true],
 ['compact-stock-stack-off','gnome','compact','stack','stock','stock','auto',false],
 ['stock-xl-dual','fluent','stock','dual','xl','capsule','auto',true],
 ['stock-xl-segment','material','stock','segment','xl','gauge','auto',true],
 ['wide-xl-stack','stock','wide','stack','xl','asymmetric','auto',true],
 ['wide-xl-dual','material','wide','dual','xl','circle','left',true],
 ['wide-xl-analog','gnome','wide','analog','xl','gauge','top',true]
];
function longText(lang){return lang.startsWith('zh')?{title:'安全登录路由器设置与状态'.repeat(4).slice(0,40),welcome:'欢迎访问路由器管理界面请检查登录凭据'.repeat(5).slice(0,70)}:lang.startsWith('ru')?{title:'Безопасный доступ к маршрутизатору и сети'.slice(0,40),welcome:'Добро пожаловать! Проверьте учётные данные для безопасного входа в систему.'.slice(0,70)}:{title:'Router authentication and security status'.slice(0,40),welcome:'Welcome to the router management system. Enter credentials to proceed.'.slice(0,70)}}
async function measure(p){return p.evaluate(()=>{
 const q=s=>document.querySelector(s),r=e=>{const t=e.getBoundingClientRect();return [t.x,t.y,t.width,t.height]},visible=e=>e&&e.getClientRects().length&&getComputedStyle(e).display!=='none'&&getComputedStyle(e).visibility!=='hidden';
 const root=document.documentElement,m=q('.modal.login'),overlay=q('#modal_overlay'),lock=q('.nf-lock'),face=q('.nf-ls-face'),gear=q('.nf-ls-gear'),form=q('form'),submit=q('.modal.login button.important'),password=q('#luci_password'),native=q('.nf-lock>b');
 const custom=visible(face),clockVisible=!!visible(lock);const glyph=custom?q('.nf-ls-clock-value'):native,date=custom?q('.nf-ls-date'):q('.nf-lock>span');
 const cal=q('.nf-ls-calendar'),calVisible=!!visible(cal),calDay=cal?.querySelector('strong'),calCaption=cal?.querySelector('span');
 const fmt=opt=>new Intl.DateTimeFormat(root.lang,opt).formatToParts(new Date());
 const dayMonth=fmt({day:'numeric',month:'long'}),dayText=dayMonth.find(x=>x.type==='day')?.value,monthText=dayMonth.find(x=>x.type==='month')?.value;
 const calendarExpected=[dayText,monthText,fmt({weekday:'long'}).find(x=>x.type==='weekday')?.value,fmt({year:'numeric'}).find(x=>x.type==='year')?.value];
 const textCenter=e=>{if(!visible(e))return null;const range=document.createRange();range.selectNodeContents(e);const t=range.getBoundingClientRect();return t.x+t.width/2};
 const scroll=el=>[el.scrollHeight,el.clientHeight,el.scrollWidth,el.clientWidth];
 return {viewport:[innerWidth,innerHeight],stock:!custom,clockVisible,flow:root.hasAttribute('data-nf-ls-clock-flow'),layout:root.dataset.nfLsLayout,clock:r(lock),glyph:r(glyph),date:r(date),gear:r(gear),modal:r(m),overlay:r(overlay),form:r(form),submit:r(submit),password:r(password),clockInside:m.contains(lock),clockParent:lock.parentElement?.id||lock.parentElement?.className,
 dateVisible:!!visible(date),calVisible,calendar:calVisible?r(cal):null,calendarParts:calVisible?[r(calDay),r(calCaption)]:[],calendarExpected,calDay:calDay?.textContent,calCaption:calCaption?.textContent,
 clockFont:getComputedStyle(glyph).fontSize,center:textCenter(glyph),dateCenter:textCenter(date),dateText:date.textContent,dateExpected:new Date().toLocaleDateString(root.lang,{weekday:'long',day:'numeric',month:'long'}),scrollModal:scroll(m),scrollOverlay:scroll(overlay),docOverflow:root.scrollWidth-innerWidth,
 periodSizes:[...lock.querySelectorAll('.nf-ls-period,.nf-ls-clock-secondary')].filter(visible).map(x=>parseFloat(getComputedStyle(x).fontSize)),zoneSizes:[...lock.querySelectorAll('.nf-ls-zone-label')].filter(visible).map(x=>parseFloat(getComputedStyle(x).fontSize)),
 formSame:window.__form===form&&window.__pw===password,clockText:face?.textContent,title:q('.modal.login > h4').textContent,welcome:q('.nf-ls-welcome')?.textContent};
})}
const right=b=>b[0]+b[2],bottom=b=>b[1]+b[3],center=b=>b[0]+b[2]/2;
const inView=(r,w,h)=>r[0]>=-1&&r[1]>=-1&&right(r)<=w+1&&bottom(r)<=h+1;
const inside=(inner,box,eps=1)=>inner[0]>=box[0]-eps&&right(inner)<=right(box)+eps&&inner[1]>=box[1]-eps&&bottom(inner)<=bottom(box)+eps;
const noOverlap=(a,b)=>right(a)<=b[0]+1||right(b)<=a[0]+1||bottom(a)<=b[1]+1||bottom(b)<=a[1]+1;
function clockGeometry(v,label,wantCalendar=false){
 assert(v.formSame,label+' native form was replaced');
 assert(v.docOverflow<=1&&v.scrollModal[2]<=v.scrollModal[3]+2&&v.scrollOverlay[2]<=v.scrollOverlay[3]+2,label+' horizontal overflow '+JSON.stringify({doc:v.docOverflow,modal:v.scrollModal,overlay:v.scrollOverlay}));
 assert(v.clockVisible,label+' optional clock disappeared');
 // Both the complete data box and actual rendered glyph/date must fit the
 // same clock surface and lie above the form/card, not behind either.
 assert(inside(v.glyph,v.clock),label+' clock digits overflow');
 assert(Math.abs(center(v.glyph)-center(v.clock))<=2,label+' clock digits not centered');
 assert.equal(v.calVisible,wantCalendar,label+' standalone calendar visibility');
 assert.equal(v.dateVisible,!wantCalendar,label+' choose exactly one visible date');
 if(wantCalendar){
  assert(inside(v.calendar,v.modal),label+' calendar outside login panel');
  assert(v.calendarParts.every(r=>inside(r,v.calendar)&&r[2]>0&&r[3]>0),label+' calendar day/caption clipped');
  assert(noOverlap(v.calendarParts[0],v.calendarParts[1]),label+' calendar day overlaps its label');
  assert(noOverlap(v.calendar,v.clock)&&noOverlap(v.calendar,v.form),label+' calendar overlaps clock/form');
  const [day,month,weekday,year]=v.calendarExpected;
  assert(v.calDay===day&&[month,weekday,year].every(x=>x&&v.calCaption.includes(x)),label+' localized calendar date mismatch');
 }else{
  assert(inside(v.date,v.clock),label+' inline date exceeds clock');
  assert(Math.abs(center(v.date)-center(v.clock))<=2,label+' inline date not centered');
  assert.equal(v.dateText,v.dateExpected,label+' localized inline date mismatch');
 }
 if(v.clockInside){assert(bottom(v.clock)<=v.form[1]+1||right(v.clock)<=v.form[0]+1||v.clock[0]>=right(v.form)-1,label+' inside clock overlaps form')}
 else{assert(v.flow&&v.clockParent==='modal_overlay',label+' optional clock still fixed');assert(bottom(v.clock)<=v.modal[1]-1,label+' clock or date behind login card')}
 assert(bottom(v.gear)<=v.clock[1]+1||right(v.gear)<=v.clock[0]||v.gear[0]>=right(v.clock),label+' gear overlaps clock');
 assert(v.periodSizes.every(x=>x<=17.1)&&v.zoneSizes.every(x=>x<=11.1),label+' oversized clock auxiliary label '+JSON.stringify({period:v.periodSizes,zone:v.zoneSizes}));
}
async function focusGear(p){
 const gear=p.locator('.nf-ls-gear');await gear.click();const dlg=p.locator('.nf-ls-dialog[open]');await dlg.waitFor();
 const rect=await dlg.boundingBox(),vp=p.viewportSize();assert(inView([rect.x,rect.y,rect.width,rect.height],vp.width,vp.height),'gear outside viewport');
 await dlg.evaluate(e=>{const nodes=[...e.querySelectorAll('button,input,select')].filter(x=>!x.disabled&&x.tabIndex>=0&&x.getClientRects().length);nodes.at(-1)?.focus()});
 await p.keyboard.press('Tab');
 // The native browser may traverse its chrome (document.hasFocus=false),
 // but the top-layer modal must never focus an underlying page control.
 let focus=await dlg.evaluate(e=>e.contains(document.activeElement)||document.activeElement===e||!document.hasFocus());assert(focus,'Tab escaped modal into page');
 await p.keyboard.press('Tab');
 await p.locator('#luci_password').evaluate(e=>e.focus());assert(await dlg.evaluate(e=>e.contains(document.activeElement)||document.activeElement===e),'underlying input received focus');
 await p.keyboard.press('Escape');await dlg.waitFor({state:'hidden'});assert(await gear.evaluate(e=>e===document.activeElement),'gear focus not restored');
}
(async()=>{
 const engine=process.env.NF_TEST_ENGINE||'chromium',launch=engine==='chromium'?{args:['--disable-gpu','--renderer-process-limit=2']}:{};if(engine==='chromium'&&process.env.NF_TEST_BROWSER_EXEC)launch.executablePath=process.env.NF_TEST_BROWSER_EXEC;
 const b=await (engine==='chromium'?chromium:webkit).launch(launch);let states=0;
 try{for(const [width,height] of VIEWPORTS)for(const mode of ['light','dark'])for(const lang of ['ru-RU','en-US','zh-CN']){
  const p=await b.newPage({viewport:{width,height},isMobile:width<750,hasTouch:width<750,locale:lang,timezoneId:'UTC',reducedMotion:'reduce'});await p.clock.setFixedTime(new Date('2027-09-29T23:59:00Z'));
  const {errors,calls}=await native(p,'lan',mode,null,{}, {constLogin:false,motion:false},{lang});
  await frame(p);const stock=await measure(p);
  assert(!stock.flow&&stock.stock&&!stock.clockInside,'default stock was moved');
  assert.equal(stock.clockVisible,height>600,'default short viewport changed');
  if(stock.clockVisible){assert.equal(stock.clockFont,height<=760?'56px':'84px');assert(Math.abs(stock.center-width/2)<=2,'native stock digits not centered');}
  const text=longText(lang);
  for(const [name,style,layout,clockFace,clockSize,cardFace,position,info] of scenarios){
   const label=[engine,width,height,mode,lang,name].join('/');
   await patch(p,{style,layout,position,clockFace,clockSize,cardFace,hourFormat:'12',clockZone1:'America/New_York',clockZone2:'Asia/Yekaterinburg',calendar:info,loginInfo:info,loginCells:['test','fw','mem'],...text});
   await p.evaluate(()=>{document.querySelector('#modal_overlay').scrollTop=0;document.querySelector('.modal.login').scrollTop=0});await frame(p);
   const v=await measure(p);clockGeometry(v,label,info);assert.equal(v.title,text.title,label+' long title');assert.equal(v.welcome,text.welcome,label+' long welcome');
   await p.locator('.nf-lock').scrollIntoViewIfNeeded();const clock=await measure(p);assert(inView(clock.glyph,width,height)&&(info||inView(clock.date,width,height)),label+' complete clock/date cannot be seen in one viewport '+JSON.stringify(clock));
   if(info){await p.locator('.nf-ls-calendar').scrollIntoViewIfNeeded();assert(inView((await measure(p)).calendar,width,height),label+' separate calendar cannot be fully seen');}
   await p.locator('#luci_password').scrollIntoViewIfNeeded();assert(inView((await measure(p)).password,width,height),label+' password unreachable');
   await p.locator('.modal.login button.important').scrollIntoViewIfNeeded();assert(inView((await measure(p)).submit,width,height),label+' submit unreachable');
   states++;
  }
  await focusGear(p);
  if(width===390){await p.locator('#luci_password').focus();await p.setViewportSize({width,height:430});await frame(p);await p.locator('#luci_password').scrollIntoViewIfNeeded();assert(inView((await measure(p)).password,width,430),'simulated keyboard resize hides password');await p.locator('.modal.login button.important').scrollIntoViewIfNeeded();assert(inView((await measure(p)).submit,width,430),'simulated keyboard resize hides submit');await p.setViewportSize({width,height});}
  // Explicit clock OFF must remove optional flow, without touching auth.
  await patch(p,{layout:'stock',clockFace:'stack',clockSize:'xl',loginClock:false});await frame(p);const disabled=await measure(p);assert(!disabled.flow&&!disabled.clockVisible&&disabled.formSame,'clock Off leaves visible flow');
  // Reset restores the identical native clock, its stock position/size and
  // its original parent; the custom scroll container leaves no state behind.
  await patch(p,null);await p.evaluate(()=>{document.querySelector('#modal_overlay').scrollTop=0;document.querySelector('.modal.login').scrollTop=0});await frame(p);const reset=await measure(p);
  assert(!reset.flow&&reset.stock&&reset.clockParent===stock.clockParent);
  assert.deepEqual(reset.clock,stock.clock,'stock clock geometry changed by reset');
  assert.equal(reset.clockVisible,stock.clockVisible);
  assert.equal(reset.clockFont,stock.clockFont);
  assert(reset.formSame);assert(!calls.some(c=>c[0]==='POST'));assert.deepEqual(errors,[]);
  console.log(engine,width,height,mode,lang,'PASS 8 optional layouts + exact stock reset and native gear');await p.close();
 }
 // Real privacy Off policy and absent summary data must remain independent
 // from the new integrated clock geometry.
 for(const [width,height] of [[320,760],[670,390]]){
  const p=await b.newPage({viewport:{width,height},isMobile:true,hasTouch:true,locale:'en-US',timezoneId:'UTC',reducedMotion:'reduce'});await p.clock.setFixedTime(new Date('2027-09-29T23:59:00Z'));
  const {errors,calls}=await native(p,'off','dark',{style:'gnome',layout:'compact',clockFace:'stack',clockSize:'stock',hourFormat:'12',loginInfo:true,calendar:false,...longText('en-US')},{},{constLogin:false,motion:false},{lang:'en-US'});
  await p.evaluate(()=>document.querySelector('#modal_overlay').scrollTop=0);await frame(p);clockGeometry(await measure(p),engine+'/privacyOff/'+width);
  assert.equal(await p.locator('.nf-stats').count(),0,'private summary appeared');await p.locator('.modal.login button.important').scrollIntoViewIfNeeded();assert(inView((await measure(p)).submit,width,height));
  await p.locator('.nf-ls-gear').click();assert.equal(await p.locator('.nf-ls-cell').count(),0,'private summary settings appeared');await p.keyboard.press('Escape');
  assert(!calls.some(c=>c[0]==='POST'));assert.deepEqual(errors,[]);await p.close();
 }
 }finally{await b.close()}
 console.log('PASS',engine,states,'clock clearance/layout/locale states');
})().catch(err=>{console.error(err);process.exit(1)});
