'use strict';
// The real ACL-filtered menu renderer, native page links and common icon modes.
const assert=require('node:assert/strict'),pw=require('playwright'),{fixture}=require('./test-navigation-search');
const engine=process.env.NF_TEST_ENGINE||'chromium';
const ids=['admin/status/overview','admin/services/monitor','admin/network/routes','admin/network/firewall','admin/status/devices'];
(async()=>{const b=await pw[engine].launch(engine==='chromium'?{executablePath:process.env.NF_TEST_BROWSER_EXEC||undefined,args:['--disable-gpu','--renderer-process-limit=1']}:{});let cells=0,icons=0;
try{const f=await fixture(b,{width:1450,mini:true,favoriteTestPages:true});const p=f.page;
try{await p.evaluate(ids=>{history.replaceState(null,'','/cgi-bin/luci/'+ids[0]);const key='nightfall-ui-favorites-v1';localStorage.setItem(key,JSON.stringify(ids));window.dispatchEvent(new StorageEvent('storage',{key}));},ids);
await p.locator('.nf-ui-favorites a').first().waitFor();await p.locator('.nf-pers-main').evaluate(e=>e.click());const pop=p.locator('.nf-pop.open');await pop.waitFor();
assert.equal(await pop.locator('[data-pane=theme] .nf-presets button').count(),33);
for(let index=0;index<33;index++){const res=await p.evaluate(async({index,ids})=>{
 const issues=[],expected=['fav-overview','top','network','fav-firewall','fav-devices'],rn=document.documentElement;
 const frame=()=>new Promise(r=>requestAnimationFrame(r)); const buttons=document.querySelector('[data-pane=theme] .nf-presets').children;
 buttons[index].click();Nightfall.set('motion',false);Nightfall.set('navMini',true);
 for(const tone of ['light','dark'])for(const mode of ['line','duo','big']){
  Nightfall.set('mode',tone);Nightfall.set('icStyle',mode);await frame();
  const links=[...document.querySelectorAll('.nf-ui-favorites a')];
  if(links.length!==5||rn.dataset.nfNav!=='mini'||rn.dataset.nfIc!==mode)issues.push('missing links or prefs');
  links.forEach((a,i)=>{const ico=a.firstElementChild,css=getComputedStyle(ico),pseudo=getComputedStyle(ico,'::before'),r=a.getBoundingClientRect(),ir=ico.getBoundingClientRect(),s=getComputedStyle(a);
   if(!a.href.endsWith('/'+ids[i])||a.origin!==location.origin||a.title!==a.getAttribute('aria-label')||a.title!==a.textContent.trim()||!a.title)issues.push('link/accessible name');
   if((a.getAttribute('aria-current')==='page')!==(i===0))issues.push('current route');
   if(ico.dataset.i!==expected[i]||ico.getAttribute('aria-hidden')!=='true'||a.hasAttribute('data-ui-index'))issues.push('unexpected icon '+i);
   if(s.fontSize!=='0px'||![null,'','none','normal'].includes(getComputedStyle(a,'::before').content)||css.display==='none'||ir.width<10||ir.height<10||ir.right>r.right+1||Math.abs((ir.x+ir.width/2)-(r.x+r.width/2))>1)issues.push('bad icon box '+i);
   const mask=[css.maskImage,css.webkitMaskImage,pseudo.maskImage,pseudo.webkitMaskImage].filter(x=>x&&x!=='none').join(' ');if(!mask.includes('data:image/svg+xml'))issues.push('missing local path '+i);
  });
 }
 return issues;
},{index,ids});assert.deepEqual(res,[],'preset '+index+': '+res.join('; '));cells+=6;icons+=30;}
await p.evaluate(()=>{Nightfall.set('navMini',false);});assert(await p.locator('.nf-ui-favorites .nf-ui-fav-icon').first().isHidden());assert(await p.locator('.nf-ui-favorites a').evaluateAll(a=>a.every(x=>parseFloat(getComputedStyle(x).fontSize)>0)));
await p.evaluate(()=>{Nightfall.set('navMini',true);Nightfall.set('mode','dark');});const first=p.locator('.nf-ui-favorites a').first();await first.focus();await p.keyboard.press('Tab');assert(await p.locator('.nf-ui-favorites a').nth(1).evaluate(x=>x===document.activeElement));
await p.setViewportSize({width:390,height:844});await p.locator('.nf-pop.open .nf-pop-x').evaluate(e=>e.click());await p.locator('#nf-tabbar button[data-nf-category=network]').click();
const sheet=p.locator('#nf-sheet.open .nf-ui-sheet-favorites a');assert.equal(await sheet.count(),5);assert(await sheet.evaluateAll(x=>x.every(a=>a.title===a.textContent.trim()&&getComputedStyle(a.firstElementChild).display==='none')));
assert.deepEqual(f.errors,[]);console.log('PASS favorite icons',engine,b.version(),cells,'preset/tone/icon modes;',icons,'page icons. Expanded text, focus and mobile sheet preserved.');
}finally{await f.ctx.close();}}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
