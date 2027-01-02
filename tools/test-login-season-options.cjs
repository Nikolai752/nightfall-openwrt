'use strict';
// Exercise the real pre-auth gear in a synthetic, isolated login fixture.
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const {native}=require('./smoke-login-studio.js');
const labels={
 ru:['Сезонный эффект','Выключено','Авто','Зима','Весна','Лето','Осень'],
 en:['Seasonal effect','Off','Auto','Winter','Spring','Summer','Autumn'],
 zh:['季节效果','关闭','自动','冬季','春季','夏季','秋季']
};
const values=['off','seasonal','winter','spring','summer','autumn'];
async function scenario(browser,engine,c){
 const {w,h,lang,style,tone}=c,tag=JSON.stringify({engine,...c});
 const page=await browser.newPage({viewport:{width:w,height:h},isMobile:w<750,hasTouch:w<750});
 try{
  const {errors,calls}=await native(page,'lan',tone,{style,loginSeason:'off',noEffects:true},{},{constLogin:false,motion:false},{lang});
  await page.locator('.nf-ls-gear').click();
  const group=page.getByRole('group',{name:labels[lang][0],exact:true}),buttons=group.getByRole('button');
  assert.deepEqual(await buttons.allTextContents(),labels[lang].slice(1),tag);
  await group.scrollIntoViewIfNeeded();
  const metrics=await group.evaluate(el=>{
   const rect=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]};
   return {group:rect(el),buttons:[...el.querySelectorAll('button')].map(e=>{
    const range=document.createRange();range.selectNodeContents(e);
    const textRects=[...range.getClientRects()].map(r=>[r.x,r.y,r.width,r.height]);
    return {box:rect(e),textRects,scroll:[e.scrollWidth,e.clientWidth,e.scrollHeight,e.clientHeight]};
   }),scroll:[el.scrollWidth,el.clientWidth],groups:[...el.parentElement.querySelectorAll('.nf-ls-options')].map(g=>({label:g.getAttribute('aria-label'),box:rect(g),rows:[...g.children].map(rect)}))};
  });
  const rows=[];
  for(const b of metrics.buttons){let row=rows.find(r=>Math.abs(r.y-b.box[1])<1);if(!row)rows.push(row={y:b.box[1],widths:[]});row.widths.push(b.box[2]);}
  console.log('GEOMETRY',tag,JSON.stringify({rows,buttons:metrics.buttons.map(x=>x.box),others:metrics.groups.map(g=>({label:g.label,orphan:g.rows.length>1&&g.rows.at(-1)[2]>=g.box[2]-1}))}));
  if(process.env.NF_CAPTURE_DIR&&lang==='ru'&&style==='stock'&&[390,1450].includes(w)){
   await group.evaluate(g=>g.scrollIntoView({block:'center',inline:'nearest'}));
   await page.screenshot({path:path.join(process.env.NF_CAPTURE_DIR,engine+'-'+w+'.png')});
  }
  if(process.env.NF_SEASON_LAYOUT_PROBE)return;
  assert.equal(rows.length,w<=360?3:2,tag);
  assert(rows.every(r=>r.widths.length===(w<=360?2:3)),tag);
  const widths=rows.flatMap(r=>r.widths);
  assert(Math.max(...widths)-Math.min(...widths)<=1,tag);
  assert(metrics.scroll[0]<=metrics.scroll[1]+1,tag);
  for(const b of metrics.buttons){
   const [x,y,bw,bh]=b.box,[gx,gy,gw,gh]=metrics.group;
   assert(x>=gx-.5&&x+bw<=gx+gw+.5&&bh>=40,tag);
   assert(b.scroll[0]<=b.scroll[1]+1&&b.scroll[2]<=b.scroll[3]+1,tag);
   for(const [tx,ty,tw,th] of b.textRects)assert(tx>=x-.5&&tx+tw<=x+bw+.5&&ty>=y-.5&&ty+th<=y+bh+.5,tag);
  }
  assert.equal(await buttons.nth(0).getAttribute('aria-pressed'),'true',tag);
  // A mobile/touch selection followed by reload must still be restored.
  // Desktop keyboard navigation and native buttons must work in the same order.
  for(let i=0;i<values.length;i++){
   const button=buttons.nth(i);
   if(w<750)await button.tap();else{await button.focus();assert.equal(await button.evaluate(e=>document.activeElement===e),true,tag);await page.keyboard.press('Space');}
   assert.equal(await group.locator('[aria-pressed=true]').count(),1,tag);
   assert.equal(await button.getAttribute('aria-pressed'),'true',tag);
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('nightfall-login-local-v1')).loginSeason),values[i],tag);
  }
  await page.keyboard.press('Escape');
  await page.locator('.nf-ls-gear').click();
  assert.equal(await buttons.nth(5).getAttribute('aria-pressed'),'true',tag);
  assert.deepEqual(errors,[],tag);
  assert(!calls.some(c=>c[0]!=='GET'),tag);
 }finally{await page.close();}
}
(async()=>{for(const engine of (process.env.NF_ENGINE?[process.env.NF_ENGINE]:['chromium','webkit'])){
 const b=await (engine==='chromium'?chromium:webkit).launch(engine==='chromium'&&process.env.NF_CHROME?{executablePath:process.env.NF_CHROME,args:['--disable-gpu','--renderer-process-limit=1','--no-zygote']}:{});let n=0;
 try{
  for(const lang of Object.keys(labels))
   for(const [w,h] of [[280,760],[320,760],[390,844],[1450,980]])
    for(const style of process.env.NF_SEASON_LAYOUT_PROBE?['stock']:['stock','fluent','mac','material','gnome']){
     await scenario(b,engine,{w,h,lang,style,tone:w===320||w===1450?'dark':'light'});n++;
    }
  console.log('TOTAL',engine,n,'sign-in season groups',process.env.NF_SEASON_LAYOUT_PROBE?'(baseline)':'(equal geometry, bounds, 6 selections, persistence)');
 }finally{await b.close();}
}})().catch(e=>{console.error(e);process.exit(1)});
