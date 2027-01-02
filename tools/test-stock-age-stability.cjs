'use strict';
// Isolated real Overview: a changing reading age must not stretch a stock
// card's age row. The original, full localized text remains accessible.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {chromium,webkit}=require('playwright'),{lab,errors,studioFixture}=require('./test-overview-studio.cjs');
const engine=process.env.NF_TEST_ENGINE||'chromium',launch=engine==='chromium'?{args:['--disable-gpu','--renderer-process-limit=1'],...(process.env.NF_TEST_BROWSER_EXEC?{executablePath:process.env.NF_TEST_BROWSER_EXEC}:{})}:{};
const fresh='Последний замер: %s с назад',stale=fresh+' · данные устарели',absent='Нет достоверных данных';
const presets=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../luci-theme-nightfall/modules/theme/preferences-sync.js.part'),'utf8').match(/var PRESETS = (\[[\s\S]*?\n\s*\]);/)[1]);
const ids=(process.env.NF_AGE_ALL_PRESETS==='1'?presets.map(v=>v[0]):['glass','win11','macos','material','materialglass','vicecoast']);
const selected=ids.map(id=>({id,index:presets.findIndex(v=>v[0]===id)}));assert(selected.every(x=>x.index>=0));
function words(lang){
 if(lang==='ru')return {};
 const m={},po=fs.readFileSync(path.join(__dirname,'../luci-theme-nightfall/po',lang,'nightfall.po'),'utf8');
 for(const pair of po.matchAll(/^msgid ("[^\n]*")\nmsgstr ("[^\n]*")$/gm)){try{m[JSON.parse(pair[1])]=JSON.parse(pair[2])}catch{}}
 for(const s of [fresh,stale,absent])assert(m[s],lang+' missing '+s);
 return m;
}
(async()=>{studioFixture.freshLayoutHistory=true;const b=await (engine==='chromium'?chromium:webkit).launch(launch);let states=0;try{
 for(const width of (process.env.NF_AGE_WIDTHS||'320,390,1450,1900').split(',').map(Number)){const p=await lab(b,'overview',{width,height:900});await p.emulateMedia({reducedMotion:'reduce'});await p.waitForFunction(()=>!!document.querySelector('[data-tile=wan] .nf-wan-number'));
  const r=await p.evaluate(({width,maps,fresh,stale,absent,selected})=>{
   const set=(k,v)=>Nightfall.set(k,v),root=document.documentElement,records=[];
   for(const {id:preset,index} of selected){
    window._=s=>s;document.querySelector('.nf-pers-main').click();
    const b=document.querySelector('[data-pane=theme] .nf-presets').children[index];
    if(!b)throw Error('Missing preset '+preset);b.click();if(Nightfall.prefs().preset!==preset)throw Error('Incorrect theme '+preset);document.querySelector('.nf-pop.open .nf-pop-x').click();
    // CI Linux font metrics can put a bold warning on three lines where the
    // regular face reserves two. The narrow Glass reference reproduces it
    // with an installed DejaVu Sans and with spaced Liberation Sans.
    const fontCases=width===320&&preset==='glass'?[null,['DejaVu Sans',0],['Liberation Sans',.75]]:[null];
    for(const lang of ['ru','en','zh_Hans'])for(const tone of ['light','dark'])for(const face of ['trends','instruments'])for(const fontCase of fontCases){
     const m=maps[lang];window._=s=>s===fresh||s===stale||s===absent||s==='Нет свежих данных'?(m[s]||s):s;root.lang=lang==='zh_Hans'?'zh-CN':lang;
     set('ovAge',false);set('ovTileFace',face);set('ovTilePhoneFace','same');set('ovGroup',false);set('ovTileForm','stock');set('ovAttention',false);set('ovHide',width===1900?'cpu,temp,ct,up,cli,loss,sig,day,stor':'');set('mode',tone);set('font','md');
     const grid=document.querySelector('.nf-live-grid'),visible=()=>Array.from(grid.querySelectorAll(':scope>.nf-tile')).filter(t=>t.getClientRects().length&&getComputedStyle(t).display!=='none'),R=e=>e.getBoundingClientRect();
     const dims=()=>visible().map(t=>[t.dataset.tile,R(t).width,R(t).height]);const clock=Date.now,base=clock();
     const fallback=fontCase?document.createElement('style'):null;
     if(fallback){fallback.textContent='.nf-live-grid:not([data-nf-form]):not([data-nf-list]) .nf-tile>.nf-ov-age {font-family:"'+fontCase[0]+'",sans-serif!important;letter-spacing:'+fontCase[1]+'px!important}';document.head.append(fallback);}
     try{
      Date.now=()=>base;document.dispatchEvent(new Event('nf-prefs'));const off=dims();
      set('ovAge',true);const row=grid.querySelector('[data-tile=mem]'),age=row.querySelector('.nf-ov-age');const offset=Number(age.textContent.match(/\d+/)?.[0]);if(!Number.isFinite(offset))throw Error('missing real memory measurement');
      const points=[];
      for(const dt of [0,9,10,59,60,91,-600,0]){
       Date.now=()=>base+(dt-offset)*1000;document.dispatchEvent(new Event('nf-prefs'));
       const ages=visible().map(t=>{const el=t.querySelector('.nf-ov-age'),a=R(el),copy=el.querySelector('.nf-ov-age-text'),q=R(copy);const p=getComputedStyle(el,'::before'),raw=copy.textContent;return [t.dataset.tile,a.height,p.visibility,a.width,q.width,q.height,el.textContent===raw,p.fontWeight,getComputedStyle(el).fontFamily]});
       points.push({dt,ages,dims:dims(),text:age.textContent,marked:row.hasAttribute('data-nf-stale'),track:!!row.querySelector('.nf-tile-instrument>.nf-ov-meter-track'),meterText:row.querySelector('.nf-tile-instrument>small')?.textContent});
      }
      Date.now=()=>base;document.dispatchEvent(new Event('nf-prefs'));set('ovAge',false);const after=dims();const removed=!grid.querySelector('.nf-ov-age,[data-nf-age-space]');
      records.push({preset,lang,tone,face,fontCase,off,after,removed,points,dpr:devicePixelRatio||1});
     }finally{Date.now=clock;document.dispatchEvent(new Event('nf-prefs'));set('ovAge',false);if(fallback)fallback.remove();}
    }
   }return records;
  },{width,maps:{ru:words('ru'),en:words('en'),zh_Hans:words('zh_Hans')},fresh,stale,absent,selected});
  for(const x of r){const ctx=JSON.stringify({width,preset:x.preset,lang:x.lang,tone:x.tone,face:x.face,fontCase:x.fontCase}),m=words(x.lang),fmt=(s,n)=>(m[s]||s).replace('%s',String(n));
   assert.deepEqual(x.off,x.after,ctx+' age OFF geometry');assert(x.removed,ctx+' age OFF decorations');
   const original=x.points[0],limit=.5/x.dpr;
   const sameGeometry=(a,b,message)=>{assert.equal(a.length,b.length,message);for(let i=0;i<a.length;i++){assert.equal(a[i][0],b[i][0],message+' metric');for(const j of [1,2])assert(Math.abs(a[i][j]-b[i][j])<=limit,message+' '+JSON.stringify([a[i],b[i],limit]));}};
   for(const q of x.points){const message=ctx+' age '+q.dt;assert.equal(q.text,q.dt<0?(m[absent]||absent):fmt(q.dt>15?stale:fresh,q.dt),message+' actual/full text');assert.equal(q.marked,q.dt>15,message+' stale marked');
    for(let i=0;i<q.ages.length;i++){const a=q.ages[i],v=original.ages[i];assert.equal(a[0],v[0],message+' metric order');assert.equal(a[1],v[1],message+' age line height');assert.equal(a[2],'hidden',message+' reserve invisible');assert.equal(a[7],'650',message+' stable maximum reserve weight');if(x.fontCase)assert(a[8].includes(x.fontCase[0]),message+' alternate system font');assert(a[4]<=a[3]+.5&&a[5]<=a[1]+.5&&a[6],message+' full visible reading');}
    // Ensure the stale/unknown meter actually disappears, with no synthetic
    // data visualized, while its optional age-on footprint is stable.
    if(x.face==='instruments'){const valid=q.dt>=0&&q.dt<=15;assert.equal(q.track,valid,message+' real meter track');if(!valid)assert.equal(q.meterText,m['Нет свежих данных']||'Нет свежих данных',message+' real no-data status');}
    sameGeometry(q.dims,original.dims,message+' unchanged stock dimensions');
    states++;
   }
  }
  await p.close();
 }assert.deepEqual(errors,[]);console.log('PASS',engine,states,'stock reading age/visibility/geometry states across RU EN and ZH');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
