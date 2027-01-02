'use strict';
// Real login form and seasonal Canvas2D renderer, no router/credentials.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const pw=require('playwright'),{native}=require('./smoke-login-studio.js');
const root=process.env.NF_TEST_REPO||path.join(__dirname,'..');
const source=fs.readFileSync(root+'/luci-theme-nightfall/htdocs/luci-static/nightfall/seasons/winter.js','utf8');
const mark='startGallery();';
assert.equal(source.split(mark).length,2);
const probe=source.replace(mark,mark+'window.__snowLogin=()=>({floor,surfaces,top,height,baseY});');
const views=[[1450,980],[1060,710],[390,844],[320,640],[640,340]];
const layouts=['wide','stock','compact'],styles=['stock','mac','fluent','material','gnome'];
const faces=['stock','capsule','circle','gauge','list','organic','strip','vertical','colors','asymmetric'];
const formGeometry=p=>p.evaluate(()=>['.modal.login','form','#luci_password','.nf-lock','.nf-stats'].map(sel=>{
 const e=document.querySelector(sel);if(!e)return null;const r=e.getBoundingClientRect();return [r.left,r.top,r.width,r.height];
}));
const loadLocal=(p,v)=>p.evaluate(v=>{const key='nightfall-login-local-v1',value=JSON.stringify(v);localStorage.setItem(key,value);window.dispatchEvent(new StorageEvent('storage',{key,newValue:value}));},v);
(async()=>{
 const engine=process.env.NF_TEST_ENGINE||'chromium',launch=engine==='chromium'?{args:['--disable-gpu']}: {};
 if(engine==='chromium'&&process.env.NF_TEST_BROWSER_EXEC)launch.executablePath=process.env.NF_TEST_BROWSER_EXEC;
 const b=await pw[engine].launch(launch);
 try{let i=0,painted=0;
 for(const [width,height]of views)for(const layout of layouts)for(const pile of [10,150,200]){
  const face=faces[i%faces.length],style=styles[i%styles.length],mode=i%2?'light':'dark',position=['right','left','top'][i%3];
  const label=[engine,width+'×'+height,layout,style,face,pile,mode,position].join('/');
  const p=await b.newPage({viewport:{width,height},isMobile:width<750,hasTouch:width<750});
  try{
   const prefs={layout,style,position,cardFace:face,loginSeason:'off',loginClock:true,clockSize:'stock',loginInfo:true,calendar:true,constLogin:false,noEffects:false,soft:false};
   const {errors}=await native(p,'lan',mode,prefs,{}, {style:'glass',glass:'on',mode,snowPile:pile,snowPileScaleV2:true,motion:true,liteAuto:false,worldAnimals:false,worldQuality:'eco'});
   await p.route('**/seasons/winter.js*',r=>r.fulfill({contentType:'text/javascript',body:probe}));
   await p.addScriptTag({url:'http://nf-login.test/nightfall/seasons/loader.js'});
   await p.waitForTimeout(300);await p.waitForTimeout(300);const before=await formGeometry(p);
   await loadLocal(p,{...prefs,loginSeason:'winter'});
   await p.waitForFunction(()=>window.__snowLogin&&__snowLogin().surfaces.some(s=>s!==__snowLogin().floor)&&document.querySelector('#nf-snow-canvas')?.width>0);
   await p.waitForTimeout(300);
   const v=await p.evaluate(()=>{
    const z=__snowLogin(),s=z.surfaces.find(s=>s!==z.floor),el=document.querySelector('.modal.login'),r=el.getBoundingClientRect(),sty=getComputedStyle(el);
    const samples=s.cur.map((v,i)=>{const x=s.x+Math.min(i*6,s.w);return {x,base:z.baseY(s,x),depth:z.height(s,x),cap:s.cap[i],y:z.top(s,x)};});
    const peak=samples.reduce((a,b)=>a.depth>b.depth?a:b);
    const c=document.querySelector('#nf-snow-canvas'),cr=c.getBoundingClientRect(),x=Math.round((peak.x-cr.left)*c.width/cr.width),y=Math.round((peak.base-peak.depth*.6-cr.top)*c.height/cr.height);
    return {rect:[r.left,r.top,r.right,r.height],profile:!!s.profile,peak:peak.depth,capPeak:Math.max(...s.cap),samples,first:z.height(s,s.x),last:z.height(s,s.x+s.w),
      radii:[sty.borderTopLeftRadius,sty.borderTopRightRadius],face:document.documentElement.dataset.nfLsCardface,
      alpha:c.getContext('2d').getImageData(x,y,1,1).data[3],headroom:Math.max(0,Math.floor(r.top)-4)};
   });
   assert.equal(v.face,face,label+' selected card style');
   const [left,top,right]=v.rect;
   assert(v.profile&&v.samples[0].x>=left-1&&v.samples.at(-1).x<=right+1,label+' detached cap');
   assert(v.first<.05&&v.last<.05,label+' square cut-off ends');
   assert(v.peak<=Math.min(76,v.headroom)+1&&v.capPeak<=Math.min(76,v.headroom)+1,label+' oversized or viewport-clipped cap');
   assert(v.samples.every(a=>Number.isFinite(a.depth)&&a.depth>=0&&a.y>=2&&a.base>=top-.2),label+' invalid or clipped snow');
   // The top envelope meets the real rounded shoulder, including deliberately
   // independent material style and radius. No artificial rectangular gap.
   if(parseFloat(v.radii[0])>=12)assert(v.samples[0].base>top+1,label+' square left corner');
   if(parseFloat(v.radii[1])>=12)assert(v.samples.at(-1).base>top+1,label+' square right corner');
   if(v.peak>4){assert(v.alpha>150,label+' cap not painted in the actual canvas');painted++;}
   const after=await formGeometry(p);
   assert(before.every((r,j)=>r===null?after[j]===null:r.every((x,k)=>Math.abs(x-after[j][k])<1.01)),label+' winter changed login form geometry: '+JSON.stringify({before,after}));
   assert.deepEqual(errors,[]);
   console.log(label,'cap',v.peak.toFixed(2),'px; live canvas alpha',v.alpha);
   i++;
  }finally{await p.close()}
 }
 console.log('PASS '+engine+': '+i+' login snow states; '+painted+' visible-pixel witnesses.');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
