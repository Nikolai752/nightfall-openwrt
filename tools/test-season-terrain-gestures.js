'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assets=process.env.NF_TEST_ASSETS||path.resolve(__dirname,'../luci-theme-nightfall/htdocs/luci-static/nightfall');
const source=fs.readFileSync(path.join(assets,'seasons/landscape.js'),'utf8');
const attrs={},window={},document={documentElement:{getAttribute:k=>attrs[k]||null}};
vm.runInNewContext(source.replace('window.NFScenery=','window.__terrain=sceneArea;window.__tap=tap;window.__feed=summerFeed;window.__skater=skaterPosition;window.NFScenery='),{window,document,Math});
const area=window.__terrain,tap=window.__tap,feed=window.__feed;
for(const [w,h] of [[1440,900],[390,844],[844,390],[280,500],[1920,1080]]){
 const scale=Math.max(.65,Math.min(1.4,w/860,h/650));
 const fresh=season=>({w,h,scale,season,t:10,interact:true,animate:true,animals:true,login:false,dark:false,lite:w<768,ripples:[],drops:[],burst:[],pile:[],growth:0,feed:{x:0,y:0,t:-100},touch:{x:0,y:0,t:-100},lastBurst:-100});
 const ground=[[w*.05,h*.96],[w*.95,h*.97],[w*.128,h*.65+5*scale],[w*.509,h*.65+4*scale],[w*.395,h*.65-23*scale]];
 const water=[w*.5,h*.82],sky=[w*.5,h*.05];
 const geometry=fresh(2);
 ground.forEach(([x,y])=>assert.equal(area(geometry,x,y),'land',`land ${w}x${h} ${x},${y}`));
 assert.equal(area(geometry,...water),'water');assert.equal(area(geometry,...sky),'sky');
 for(const season of [1,2,3]){
  for(const dark of [false,true]){
   const s=fresh(season);s.dark=dark;
   tap(s,...ground[0]);assert.equal(s.ripples.length,0);assert.equal(s.feed.t,-100);
   if(season===2){assert(s.land);assert.equal(s.land.dark,dark);}else assert(s.burst.length>=6);
   tap(s,...water);assert.equal(s.ripples.length,1);assert.equal(s.feed.t,10);assert.equal(area(s,s.feed.x,s.feed.y),'water');
   s.t=11;const time=s.feed.t,land=s.land;
   tap(s,...sky);assert.equal(s.feed.t,time);assert.equal(s.land,land);assert.equal(s.ripples.length,1);const bursts=s.burst.length;
   attrs['data-nf-world-interact']='off';tap(s,...ground[0]);assert.equal(s.feed.t,time);assert.equal(s.land,land);assert.equal(s.burst.length,bursts);delete attrs['data-nf-world-interact'];
   s.animate=false;tap(s,...water);assert.equal(s.feed.t,time);s.animate=true;
   if(season===2){attrs['data-nf-world-animals']='off';tap(s,...water);assert.equal(s.feed.t,time);tap(s,...ground[2]);assert.equal(s.land,land);delete attrs['data-nf-world-animals'];}
  }
 }
 // Feeding near a shoreline stays inside actual water and keeps orbit samples in water.
 for(let x=w*.04;x<w*.96;x+=w*.07)for(let y=h*.66;y<h*.99;y+=h*.062){
  const s=fresh(2);if(area(s,x,y)!=='water')continue;feed(s,x,y);const {x:a,y:b}=s.feed,rx=18+20*scale,ry=7+6*scale;
  for(const [u,v] of [[a,b],[a-rx,b],[a+rx,b],[a,b-ry],[a,b+ry]])assert.equal(area(s,u,v),'water',`fish orbit ${w}x${h}`);
 }
 const lake=fresh(0);let min=w,max=0;
 for(let t=0;t<40;t+=.05){lake.t=t;for(let i=0;i<3;i++){
  const pos=window.__skater(lake,i);min=Math.min(min,pos.x);max=Math.max(max,pos.x);
  for(const x of [pos.x-16*scale,pos.x,pos.x+16*scale])assert.equal(area(lake,x,pos.y+2*scale),'water',`penguin on bank ${w}x${h} ${x},${pos.y}`);
 }}
 assert(min<=w*.142&&max>=w*.858);
 console.log(`PASS seasonal tap classification, water-only splash, summer land, toggles, fish orbit, penguin ${Math.round(min)}..${Math.round(max)} ${w}x${h}`);
}
