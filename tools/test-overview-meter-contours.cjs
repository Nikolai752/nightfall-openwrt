'use strict';
const assert=require('node:assert/strict'),{lab,errors}=require('./test-overview-studio.cjs'),{chromium,webkit}=require('playwright');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const engine=process.env.NF_TEST_ENGINE||'chromium',opts=engine==='chromium'?{args:['--disable-gpu','--renderer-process-limit=1'],...(process.env.NF_TEST_BROWSER_EXEC?{executablePath:process.env.NF_TEST_BROWSER_EXEC}:{})}:{};
const presets=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../luci-theme-nightfall/modules/theme/preferences-sync.js.part'),'utf8').match(/var PRESETS = (\[[\s\S]*?\n\s*\]);/)[1]);
const shapes=['circle','oval','squircle','bevel','capsule','hex','asym','flower','organic','pebble','star'];
(async()=>{const b=await (engine==='webkit'?webkit:chromium).launch(opts);let total=0,bad=[];
 try{
 const p=await lab(b,'overview',{width:390,height:900});
 // The actual live sampler sees monotonic counters, not fake DOM labels.
 // High: CPU/RAM100%, temp120°C, WAN duplex. Low: CPU/RAM0%, temp20°C,
 // WAN upload only; hold prior download/cpu busy counters without reset.
 await p.evaluate(()=>{const old=window.__exec;window.__meterMode='high';window.__meterHold=null;window.__exec=async(c,a)=>{
  const s=await old(c,a);if(!String(c).endsWith('nightfall-stats'))return s;const d=JSON.parse(s);
  d.net[0][1]*=100;d.net[0][5]*=200;
  if(window.__meterMode==='high'){
   d.cpu[0][3]=9000;d.cpu[0][4]=0;d.mem.avail=0;d.temps=[['cpu-thermal',120000]];d.fans=[{percent:99,pwm:4095,max:4096,rpm:65000}];
   window.__meterHold=[d.cpu[0][0],d.cpu[0][2],d.net[0][1]];
  }else if(window.__meterHold){
   d.cpu[0][0]=window.__meterHold[0];d.cpu[0][2]=window.__meterHold[1];d.net[0][1]=window.__meterHold[2];d.mem.avail=d.mem.total;d.temps=[['cpu-thermal',20000]];d.fans=[{percent:0,pwm:0,max:4096,rpm:0}];
  }
  return JSON.stringify(d);
 };});
 for(const state of ['high','low']){
 await p.evaluate(state=>window.__meterMode=state,state);
 await p.waitForFunction(state=>['cpu','mem'].every(k=>document.querySelector('[data-tile='+k+'] .nf-tile-v')?.textContent===(state==='high'?'100%':'0%'))&&document.querySelector('[data-tile=temp] .nf-tile-v')?.textContent.startsWith(state==='high'?'120':'20')&&(state==='high'?document.querySelector('[data-tile=wan] .nf-tile-v')?.textContent.includes('Гбит/с'):document.querySelector('[data-tile=wan] .nf-tile-v')?.textContent.includes('0 бит/с')&&document.querySelector('[data-tile=wan] .nf-tile-s')?.textContent.includes('Гбит/с')),state,{timeout:25000}).catch(async e=>{console.error('meter fixture '+state,await p.locator('.nf-tile-v,.nf-tile-s').allTextContents());throw e});
 for(const width of (process.env.NF_CARD_WIDTHS||'320,390,1450').split(',').map(Number)){await p.setViewportSize({width,height:900});
  for(const id of (process.env.NF_CARD_PRESETS||(presets.some(v=>v[0]==='material')?'material,materialglass':'glass,win11')).split(',')){
   const i=presets.findIndex(v=>v[0]===id);assert(i>=0);
   const report=await p.evaluate(async({i,shapes,width,id,state})=>{
    document.querySelector('.nf-pers-main').click();document.querySelector('[data-pane=theme] .nf-presets').children[i].click();document.querySelector('.nf-pop.open .nf-pop-x').click();
    const set=(k,v)=>Nightfall.set(k,v),frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    for(const [k,v] of Object.entries({bg:'mica',motion:false,ovHide:'',ovAge:true,ovAttention:false,ovGroup:false,ovTilePhoneFace:'same',font:'lg',ovThrCpu:'5,100',ovThrMem:'5,100',ovThrTemp:'20,120',ovTileFace:'instruments'}))set(k,v);
    function inside(x,y,pts){let c=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const a=pts[i],b=pts[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;}
    const tiles=['wan','cpu','mem','temp'].map(k=>document.querySelector('[data-tile='+k+']'));let checks=0,bad=[];
    for(const tone of ['light','dark']){set('mode',tone);set('ovTileForm','stock');await frame();
     // Ordinary meter geometry stays intact after coming from a shaped card.
     const stock=tiles.map(t=>{const box=t.querySelector('.nf-tile-instrument'),track=box?.querySelector('.nf-ov-meter-track');return track&&[t.dataset.tile,Math.round(track.getBoundingClientRect().width/box.getBoundingClientRect().width*100)]});
     if(stock.some(x=>!x||x[1]!==100))bad.push([tone,'stock track altered',JSON.stringify(stock)]);
     for(const sh of shapes){set('ovTileForm',sh);await frame();const deadline=performance.now()+1500;
      while(performance.now()<deadline&&!tiles.every(t=>{const c=t.nfContour,r=t.getBoundingClientRect();return c?.shape===sh&&Math.abs(c.width-r.width)<1&&Math.abs(c.height-r.height)<1;}))await frame();
      for(const t of tiles){const k=t.dataset.tile,r=t.getBoundingClientRect(),c=t.nfContour,track=t.querySelector('.nf-ov-meter-track');
       if(!c||c.shape!==sh||Math.abs(c.width-r.width)>1||Math.abs(c.height-r.height)>1||!track){bad.push([tone,sh,k,'missing track/contour']);continue;}
       const marks=track.querySelectorAll('mark');
       if(k!=='wan'&&marks.length!==2)bad.push([tone,sh,k,'missing threshold marks']);
       if(['cpu','mem'].includes(k)&&track.querySelector('i')?.style.width!==(state==='high'?'100%':'0%'))bad.push([tone,sh,k,'unexpected actual fill',track.querySelector('i')?.style.width]);
       if(k==='wan'&&state==='low'&&(Number(track.querySelector('i')?.style.flex.split(' ')[0])!==0||Number(track.querySelector('i+i')?.style.flex.split(' ')[0])!==1))bad.push([tone,sh,k,'unexpected upload-only meter']);
       const elements=[track,...marks,...track.querySelectorAll('i')];
       for(const el of elements){const q=el.getBoundingClientRect();if(q.width<=0||q.height<=0)continue;
        // Actual painted endpoints, not blank rounded rectangle corners.
        for(const [x,y] of [[q.left+Math.min(.5,q.width/3),q.top+q.height/2],[q.right-Math.min(.5,q.width/3),q.top+q.height/2],[q.left+q.width/2,q.top+.5],[q.left+q.width/2,q.bottom-.5]]){
         if(!inside((x-r.left)/r.width,(y-r.top)/r.height,c.points)){bad.push([tone,sh,k,el.tagName,el.className,'clipped',Math.round((x-r.left)*10)/10,Math.round((y-r.top)*10)/10,r.width,r.height]);break;}
        }
       }checks++;
      }
     }
    }return {checks,bad};
   },{i,shapes,width,id,state});
   total+=report.checks;bad.push(...report.bad);console.log(engine,id,width,state,report.checks,'instrument contour checks; issues',report.bad.length,JSON.stringify(report.bad.slice(0,20)));
  }
 }
 }
 console.log('SUMMARY',total,bad.length,JSON.stringify(bad));assert.deepEqual(bad,[]);assert.deepEqual(errors,[]);await p.close();
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
