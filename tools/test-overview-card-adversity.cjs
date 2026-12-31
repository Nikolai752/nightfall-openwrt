'use strict';
// Actual compiled Overview fixture and its original live polling path; all data synthetic.
const assert=require('node:assert/strict'),{lab,errors,studioFixture}=require('./test-overview-studio.cjs'),{chromium,webkit}=require('playwright');
const engine=process.env.NF_TEST_ENGINE||'chromium',keys=['net','wan','cpu','temp','mem','ct','up','cli','loss','sig','day','stor'];
const opts=engine==='chromium'?{args:['--disable-gpu','--renderer-process-limit=1'],...(process.env.NF_TEST_BROWSER_EXEC?{executablePath:process.env.NF_TEST_BROWSER_EXEC}:{})}:{};
const widths=(process.env.NF_CARD_WIDTHS||'320,390,1450').split(',').map(Number);
(async()=>{
 for(const width of widths){
  const b=await (engine==='webkit'?webkit:chromium).launch(opts);
  try{
   // Real seed path: router clock ahead of browser and unordered duplicate rows.
   studioFixture.seedAdversity=true;
   const seed=await lab(b,'overview',{width,height:900});
   await seed.waitForFunction(()=>document.querySelector('[data-tile=cpu] .nf-tile-v')?.textContent==='75%',null,{timeout:2500});
   const line=await seed.locator('[data-tile=cpu] .nf-spark path.l:not(.nf-chart-dots)').first().getAttribute('d');
   assert.match(line,/9\.5$/,'newest valid seed appears as latest graph point: '+line);
   await seed.close();studioFixture.seedAdversity=false;
   studioFixture.statsFailures=2;
   const p=await lab(b,'overview',{width,height:900});
   await p.evaluate(()=>{
    Nightfall.set('ovHide','');Nightfall.set('ovTileFace','instruments');Nightfall.set('ovAge',true);Nightfall.set('ovAttention',true);
    const old=window.__exec;window.__fixtureCount=0;window.__scenario='normal';
    window.__exec=async(c,a)=>{
     const s=await old(c,a),scenario=window.__scenario;
     if(String(c).endsWith('nightfall-history')&&a[0]==='alerts'&&scenario==='expired'){
      const d=JSON.parse(s);d.last[0][0]=d.now-120;return JSON.stringify(d);
     }
     if(String(c).endsWith('nightfall-history')&&a[0]==='traffic'&&scenario==='expired')return '{"rows":[null,["invalid",23,0]]}';
     if(String(c).endsWith('nightfall-history')&&a[0]==='traffic'&&scenario==='invalid')return JSON.stringify({today:new Date().toISOString().slice(0,10).replace(/-/g,''),rows:[null,['garbage',-10,0],[new Date().toISOString().slice(0,10).replace(/-/g,''),-100,'bad']]});
     if(!String(c).endsWith('nightfall-stats')||!scenario)return s;
     window.__fixtureCount++;
     if(scenario==='corrupt'||scenario==='expired')return '{';
     if(scenario==='empty')return '{}';
     let d;try{d=JSON.parse(s)}catch(e){return s;}
     if(scenario==='invalid'){d.up='bad';d.mem={total:0,avail:100};d.ct=[-8,20];d.flash=[1000,2000];d.tmp=[0,5];d.load=[null,'bad',-1];d.temps=[['cpu-thermal',null]];d.cpu[0]=[0,0,0,0,0,0,0,0];d.net=[];}
     else if(scenario==='missing'){delete d.cpu;delete d.mem;delete d.load;delete d.net;}
     else if(scenario==='zeros'){d.mem.avail=d.mem.total;d.ct=[0,20];d.flash=[1000,0];d.load=[0,0,0];d.temps=[['cpu-thermal',57000]];}
     else if(['meterDown','meterUp','meterIdle'].includes(scenario)){
      const cnt=window.__meterCounts||={user:1e9,rx:1e11,tx:1e11};cnt.user+=800;
      if(scenario==='meterDown')cnt.rx+=40000000;if(scenario==='meterUp')cnt.tx+=9000000;
      d.cpu[0]=[cnt.user,0,0,1e9,0,0,0,0];d.mem.avail=0;d.temps=[['cpu-thermal',120000]];
      d.net[0][1]=cnt.rx;d.net[0][5]=cnt.tx;
     }
     else if(scenario==='excess'){d.ct=[24,20];}
     else if(scenario==='huge'){d.up=Number.MAX_VALUE;d.mem={total:Number.MAX_VALUE,avail:1};d.flash=[Number.MAX_VALUE,Number.MAX_VALUE];d.ct=[Number.MAX_VALUE,1];d.temps=[['cpu-thermal',Number.MAX_VALUE]];d.fans=[{percent:null,pwm:0,max:255}];d.load=[Number.MAX_VALUE,-1,null];}
     else if(scenario==='duplicate'){if(!window.__sameSample)window.__sameSample=JSON.stringify(d);return window.__sameSample;}
     return JSON.stringify(d);
    };
   });
   const read=()=>p.evaluate(()=>Object.fromEntries([...document.querySelectorAll('.nf-tile')].map(e=>[e.dataset.tile,{v:e.querySelector('.nf-tile-v').textContent,lvl:e.dataset.lvl||'',age:e.querySelector('.nf-ov-age')?.textContent||'',sub:e.querySelector('.nf-tile-s').textContent,instrument:e.querySelector('.nf-tile-instrument')?.innerText||''}])));
   const select=async name=>{const n=await p.evaluate(n=>{window.__scenario=n;return window.__fixtureCount;},name);await p.waitForFunction(n=>window.__fixtureCount>n,n,{timeout:12000});await p.waitForTimeout(600);};
   const invalid=(r,k)=>{assert.equal(r[k].v,'–',k);assert.notEqual(r[k].lvl,'ok',k);assert.match(r[k].age,/Нет достоверного образца/,k);};
   const notBogus=/не\s*число|NaN|∞|Infinity|-1,00|undefined|Invalid Date/;
   const tile=k=>p.locator('.nf-tile[data-tile="'+k+'"]');
   async function open(k,key){
    const t=tile(k);await t.scrollIntoViewIfNeeded();
    if(key){await t.focus();await p.keyboard.press(key);}else await t.click();
    const d=p.locator('.nf-dlg[aria-modal=true]');await d.waitFor({timeout:10000});
    // A real query must complete, not leave the window permanently busy.
    await p.waitForFunction(()=>{const d=document.querySelector('.nf-dlg[aria-modal=true]');return d&&!d.textContent.includes('Загружаю…');},null,{timeout:12000});
    assert(await d.locator('.nf-dlg-x').evaluate(e=>e===document.activeElement));
    const box=await d.boundingBox();assert(box&&box.x>=-1&&box.x+box.width<=width+1,k+' modal overflow '+JSON.stringify(box));
    const content=await d.innerText();assert(content.trim().length>0&&!notBogus.test(content),k+' invalid detail: '+content);
    await p.keyboard.press('Escape');await d.waitFor({state:'detached'});
    assert(await t.evaluate(e=>document.activeElement===e),k+' focus not restored');
    return content;
   }
   await p.waitForFunction(()=>document.querySelector('[data-tile=cpu] .nf-tile-v')?.textContent.includes('%')&&document.querySelector('[data-tile=day] .nf-tile-v')?.textContent.includes('↓'),null,{timeout:20000});
   assert.equal(studioFixture.statsFailures,0,'forced first failures consumed');
   const normal=await read();assert.deepEqual(Object.keys(normal),keys);for(const k of keys)assert(normal[k].v&&normal[k].v!=='–',k+' fixture data absent');
   for(let i=0;i<keys.length;i++)await open(keys[i],i%3===0?'Enter':i%3===1?'Space':null);
   await select('invalid');let r=await read();for(const k of ['mem','ct','stor','temp','cpu','wan','up'])invalid(r,k);assert(!notBogus.test(JSON.stringify(r)));assert.equal(await p.locator('.nf-verdict').getAttribute('data-k'),'warn');
   if(process.env.NF_CARD_SHOT&&width===390){await tile('mem').scrollIntoViewIfNeeded();await p.screenshot({path:process.env.NF_CARD_SHOT,fullPage:false});}
   // Information windows describe exactly the same validity as their live card.
   assert((await open('stor','Enter')).includes('Свободно во флеш-памяти'));
   assert((await open('up','Enter')).includes('–'));
   assert((await open('day','Enter')).includes('Счётчики пока не накопились'));
   await select('missing');r=await read();for(const k of ['mem','cpu','wan'])invalid(r,k);assert.match(r.temp.v,/57,0 °C/);assert.match(r.stor.v,/%/);
   await select('empty');r=await read();for(const k of ['cpu','mem','wan','temp','ct','up','stor'])invalid(r,k);
   await select('corrupt');r=await read();for(const k of ['cpu','mem','wan','temp','ct','up','stor'])invalid(r,k);assert.equal(await p.locator('.nf-verdict').getAttribute('data-k'),'warn');
   // Force history stale, Wi-Fi RPC unavailable and daily ledger invalid independently.
   await p.evaluate(()=>{const x=window.__overviewFixture,old=x.rpc;x.rpc=(spec,dev)=>window.__scenario==='expired'&&['devices','assoclist'].includes(spec.method)?Promise.reject(Error('synthetic outage')):old(spec,dev);});
   await select('expired');await p.waitForFunction(()=>['net','loss','cli','sig','day'].every(k=>document.querySelector('[data-tile='+k+'] .nf-tile-v').textContent==='–'),null,{timeout:21000});
   r=await read();for(const k of ['net','loss','cli','sig','day']){assert.equal(r[k].v,'–',k);assert.notEqual(r[k].lvl,'ok',k);}
   await select('zeros');r=await read();assert.equal(r.mem.v,'0%');assert.equal(r.ct.v,'0');assert.equal(r.stor.v,'0%');assert.equal(r.mem.lvl,'ok');assert.equal(r.ct.lvl,'ok');assert.equal(r.stor.lvl,'ok');
   // Physical extents, not a string comparison: threshold endpoints must
   // remain inside the visible track at 100%, 120C and a genuine zero.
   await p.evaluate(()=>{Nightfall.set('ovThrMem','5,100');Nightfall.set('ovThrCpu','5,100');Nightfall.set('ovThrTemp','20,120');});
   // The live poll can replace the track on any new measurement. Resolve it
   // and all its geometry in one synchronous read of the stable tile.
   const meter=async k=>tile(k).evaluate((tile,key)=>{const t=tile.querySelector('.nf-ov-meter-track'),caption=tile.querySelector('.nf-ov-meter-caption');
    if(!t?.isConnected||!caption?.isConnected)throw Error(key+' missing current track or caption');
    const r=t.getBoundingClientRect(),bars=[...t.querySelectorAll('i')].map(e=>e.getBoundingClientRect().width),marks=[...t.querySelectorAll('mark')].map(e=>{const a=e.getBoundingClientRect();return [a.left-r.left,a.right-r.left];});
    if(r.width<=4||bars.length!==(key==='wan'?2:1)||marks.length!==(key==='wan'?0:2))throw Error(key+' invalid current meter geometry '+JSON.stringify({w:r.width,bars,marks}));
    return {w:r.width,bars,marks,caption:caption.textContent};},k);
   function within(m,k){assert(m.w>4&&m.marks.length===2,k+' missing track or marks');m.marks.forEach(([left,right])=>assert(left>=-.15&&right<=m.w+.15&&right>left,k+' threshold overhang '+JSON.stringify(m)));}
   await select('zeros');let m=await meter('mem');within(m,'0% memory');assert(m.bars[0]<=.15);
   await select('meterDown');await p.waitForFunction(()=>document.querySelector('[data-tile=cpu] .nf-tile-v').textContent==='100%'&&document.querySelector('[data-tile=wan] .duplex i+i')?.getBoundingClientRect().width===0,null,{timeout:15000});
   for(const k of ['cpu','mem','temp']){m=await meter(k);within(m,k);assert(Math.abs(m.bars[0]-m.w)<.5,k+' full-scale fill');}
   assert((await meter('temp')).caption.includes('120'));m=await meter('wan');assert(m.bars[0]>=m.w-3&&m.bars[1]<=.15,'download only');
   await select('meterUp');await p.waitForFunction(()=>document.querySelector('[data-tile=wan] .duplex i')?.getBoundingClientRect().width===0,null,{timeout:12000});
   m=await meter('wan');assert(m.bars[0]<=.15&&m.bars[1]>=m.w-3,'upload only');
   await select('meterIdle');await p.waitForFunction(()=>document.querySelector('[data-tile=wan] .nf-tile-instrument')?.textContent==='Нет трафика',null,{timeout:12000});
   assert.equal(await tile('wan').locator('.duplex').count(),0,'0/0 must not show a fictitious split');console.log('PASS',engine,width,'real scales 0/100%, 120C, download/upload only and 0/0; thresholds fully inside');
   await select('excess');r=await read();assert.equal(r.ct.v,'24');assert.equal(r.ct.lvl,'bad');assert.match(r.ct.sub,/120%/);
   await select('huge');r=await read();for(const k of ['mem','temp','stor','up','ct','cpu','wan'])invalid(r,k);assert(!notBogus.test(JSON.stringify(r)));assert(await p.locator('.nf-tile-fan').isHidden());
   // A cached reply of identical uptime cannot reset the original sample age.
   await select('duplicate');await p.waitForFunction(()=>document.querySelector('[data-tile=mem] .nf-tile-v').textContent!=='–');
   await p.evaluate(()=>{window.__realNow=Date.now.bind(Date);Date.now=()=>window.__realNow()+20000;});
   await select('duplicate');r=await read();for(const k of ['mem','stor','up','temp','ct'])invalid(r,k);
   await p.evaluate(()=>Date.now=window.__realNow);await select('normal');assert.notEqual((await read()).mem.v,'–');
   // All preferences optional, existing count/ordering retained even if data is damaged.
   const visible=()=>p.evaluate(()=>[...document.querySelectorAll('.nf-tile')].filter(e=>e.getClientRects().length&&getComputedStyle(e).display!=='none').map(e=>[e.dataset.tile,parseInt(getComputedStyle(e).order)||0]).sort((a,b)=>a[1]-b[1]).map(x=>x[0]));
   await p.evaluate(()=>{Nightfall.set('ovHide','ct,up,cli,loss,sig,day,stor');Nightfall.set('ovGroup',true);Nightfall.set('ovOrder','mem,cpu,temp,wan,net,ct,up,cli,loss,sig,day,stor');});
   await p.waitForFunction(()=>document.querySelectorAll('.nf-ov-group-label').length===3);
   assert.deepEqual((await visible()).sort(),['cpu','mem','net','temp','wan']);
   await p.evaluate(()=>{Nightfall.set('ovHide','');Nightfall.set('ovGroup',false);Nightfall.set('ovAge',false);Nightfall.set('ovAttention',false);Nightfall.set('ovTileFace','trends');});
   await select('invalid');r=await read();for(const k of ['mem','ct','stor','temp','cpu','wan']){assert.equal(r[k].v,'–',k);assert.notEqual(r[k].lvl,'ok',k);}assert.equal(await p.locator('.nf-verdict').getAttribute('data-k'),'warn');
   await p.close();
   // All real Monitor tabs mount and run their existing polling entry point.
   const mon=await lab(b,'monitor',{width,height:900});
   for(const k of ['overview','net','wifi','devs','apps','procs','svcs','diag','sec','log','hist','tg','settings']){
    const t=mon.locator('.nfm-ti[data-ic="'+k+'"]');await t.click();await mon.evaluate(()=>window.__runMonitorTick());assert(await t.isVisible(),k+' monitor tab unavailable');
   }
   await mon.close();
   console.log('PASS',engine,width,'12 actual live tiles and dialogs + initial recovery, invalid/missing/empty/corrupt, expired, genuine zero, conntrack overload, disabled options; 13 monitor tabs');
  }finally{await b.close();}
 }
 assert.deepEqual(errors,[]);
})().catch(e=>{console.error(e);process.exit(1)});
