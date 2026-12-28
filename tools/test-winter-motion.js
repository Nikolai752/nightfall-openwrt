const fs=require('fs'),{chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{let b=await chromium.launch({channel:process.env.NF_CHROME_CHANNEL||undefined});try{
let series=[]
for(let quality of [0,1,2]){
let p=await b.newPage({viewport:{width:1100,height:740}})
await p.setContent('<html data-nf-bg="snow"><body><canvas id="nf-snow-canvas" width="1100" height="740"></canvas></body></html>')
await p.addScriptTag({content:fs.readFileSync(require('path').join(__dirname,'../luci-theme-nightfall/htdocs/luci-static/nightfall/seasons/winter.js'),'utf8').replace('startGallery();','startGallery(); window.inspect10=()=>({prefs,actors,metrics,flakes,adaptDetail,quality8});')})
let res=await p.evaluate(quality=>{
let settings=()=>({density:55,pile:150,wind:30,interaction:true})
let api={root:document.documentElement,width:1100,height:740,dpr:1,settings,random:(a,b)=>(a+b)/2,clamp:(x,a,b)=>Math.max(a,Math.min(x,b)),pointer:{active:false}}
let scene=NFSeasonModules.winter(api),ctx=document.querySelector('#nf-snow-canvas').getContext('2d')
let {prefs,actors,adaptDetail,quality8}=inspect10()
Object.assign(prefs,{quality,pace:20,people:1,auto8:false,stories:false,walk:true,village:true,route:[],weatherMode:0,climate:0,quiet8:false})
let x
for(let i=0;i<=600;i++){scene.update(1,i*1000/60,true,api.pointer,settings());ctx.clearRect(0,0,1100,740);scene.draw(ctx);if(i===0)x=actors[0].x}
prefs.auto8=true
for(let i=0;i<160;i++)adaptDetail(2.5)
let down=quality8()
for(let i=0;i<1100;i++)adaptDetail(1)
return {quality,dx:actors[0].x-x,down,up:quality8()}
},quality)
console.log(res);series.push(res.dx);assert.equal(res.down,0);assert.equal(res.up,quality);await p.close()}
assert(Math.min(...series)>78 && Math.max(...series)<84);assert(Math.max(...series)-Math.min(...series)<1)
}finally{await b.close()}})()
