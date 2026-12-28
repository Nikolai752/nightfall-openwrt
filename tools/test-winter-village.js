const fs=require('fs'),{chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{let b=await chromium.launch({channel:process.env.NF_CHROME_CHANNEL||undefined});try{
for(let width of [390,1280]){
const p=await b.newPage({viewport:{width,height:820},hasTouch:width<600})
let errors=[];p.on('pageerror',e=>errors.push(String(e)))
await p.route('http://winter.test/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html data-darkmode="true" data-nf-bg="snow"><body style="background:#0b1c34;margin:0"><div id="maincontent"><div class="cbi-section" style="border-radius:16px;position:fixed;top:170px;left:8%;width:84%;height:220px;background:#282c35"></div></div><canvas style="position:fixed;pointer-events:none" id="nf-snow-canvas" width="'+width+'" height="820"></canvas></body></html>'}))
await p.goto('http://winter.test/')
await p.evaluate(()=>{localStorage.setItem('nightfall.winter.blue.v9',JSON.stringify({pace:17,mode:4}));localStorage.setItem('nightfall.winter.blue.v9.devices','{"sample":[]}')})
await p.addScriptTag({content:fs.readFileSync(require('path').join(__dirname,'../luci-theme-nightfall/htdocs/luci-static/nightfall/seasons/winter.js'),'utf8').replace('startGallery();','startGallery();window.test=()=>({prefs,age,quality8,sceneStamps,weights,snowFactor,spills,iceDrops,regionAt,camera,hits,links,surfaces,sweep,top,floor,deflect,tracks,runners,ride8,event8});')})
const data=await p.evaluate(width=>{
let settings=()=>({density:55,pile:150,wind:30,interaction:true})
let api={root:document.documentElement,width,height:820,dpr:1,settings,random:(a,b)=>(a+b)/2,clamp:(x,a,b)=>Math.max(a,Math.min(x,b)),pointer:{active:false}}
let scene=NFSeasonModules.winter(api),ctx=document.querySelector('#nf-snow-canvas').getContext('2d')
let {prefs,links}=test();if(prefs.pace!==17||prefs.mode!==4||!links.sample)throw Error('migration')
Object.assign(prefs,{quality:1,auto8:false,district:0,walk:true,people:4,prints:true,village:true,route:[],weatherMode:0,climate:0,quiet8:false,ice:true})
let counter=0;window.step=(n)=>{for(let i=0;i<n;i++){scene.update(1,++counter*1000/60,true,api.pointer,settings());ctx.clearRect(0,0,width,820);scene.draw(ctx)}}
step(4);let {floor,sweep,surfaces,deflect}=test(),sx=70
let f={plane:0,d:.1,v:1,x:surfaces[0].x+6,y:151},before=f.x;deflect(f,1)
if(before===f.x)throw Error('flow')
// Check the actual strokes of event 41 before and after clearing a slope.
function skiContact(){
	const original=ctx.stroke, move=ctx.moveTo, segment=ctx.lineTo
	let points=[],skis=0
	ctx.moveTo=function(x,y){points=[[x,y]];move.call(this,x,y)}
	ctx.lineTo=function(x,y){points.push([x,y]);segment.call(this,x,y)}
	ctx.stroke=function(){
		if(this.strokeStyle==='#feb855'){
			skis++
			for(const [x,y] of points.slice(0,-1)){
				if(Math.abs(y+1-test().top(floor,x))>.01)throw Error('Ski lost contact with snow')
			}
		}
		original.call(this)
	}
	test().event8(ctx,{i:41,t:430*(width*.5+60)/(width+330)})
	ctx.stroke=original;ctx.moveTo=move;ctx.lineTo=segment
	if(skis<3)throw Error('Skiers missing')
}
skiContact()
let a=floor.cur.slice();sweep(sx,819,sx+42,819)
if(!a.some((v,i)=>floor.cur[i]>v)||!a.some((v,i)=>floor.cur[i]<v))throw Error('bank')
skiContact()
prefs.climate=2;step(15);let start=test().snowFactor;step(300);if(!(start>.74&&start<1.6&&test().snowFactor>1.8))throw Error('weather')
prefs.climate=0;step(135);if(!test().spills.length)throw Error('spill')
let fell=false;for(let i=0;i<350;i++){step(1);fell ||= test().iceDrops.length>0}
if(!fell||test().spills.length)throw Error('ice/fall')
test().ride8(8,false);step(320)
let t=test(),door=t.hits.find(d=>d.type==='door'&&t.regionAt(d.x,d.y)===d)
return {width,cache:t.sceneStamps.size,tracks:t.tracks.length,sled:t.runners.length,x:door?.x,y:door?.y}
},width)
console.log(data)
assert(data.x&&data.cache&&data.tracks&&data.sled)
if(width<600)await p.touchscreen.tap(data.x,data.y);else await p.mouse.click(data.x,data.y)
assert(await p.evaluate(()=>!!test().camera))
await p.evaluate(()=>step(31));
await p.evaluate(()=>step(20));assert(await p.locator('dialog').isVisible());assert(await p.locator('.v5area').innerText().then(s=>s.includes('В гостях')))
assert.deepEqual(errors,[]);await p.close()}
}finally{await b.close()}})()
