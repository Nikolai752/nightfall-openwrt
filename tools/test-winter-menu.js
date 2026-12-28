const fs=require('fs'),{chromium}=require('playwright')
const assert=require('node:assert/strict');
const dir=require('path').join(__dirname,'../luci-theme-nightfall/htdocs/luci-static/'),a=dir+'nightfall/';
(async()=>{let b=await chromium.launch({channel:process.env.NF_CHROME_CHANNEL||undefined});try{
let p=await b.newPage({viewport:{width:1280,height:720}});const errors=[];p.on('pageerror',e=>errors.push(String(e)))
await p.setContent('<!doctype html><html data-darkmode="true" data-nf-nav="mini" data-nf-bg="snow"><body class="nf-app"><header><a class="brand" href="#">OpenWrt</a><label class="nf-find"><input id="nf-find"></label><ul class="nav" id="topmenu"></ul><div id="indicators" class="pull-right"></div><button class="nf-pers">⚙</button><button class="nf-navbtn">❯</button></header><div id="maincontent" class="container"><div id="view"><div class="cbi-section">Test</div></div></div></body></html>')
await p.addStyleTag({path:a+'cascade.css'})
await p.evaluate(src=>{
window.L={env:{dispatchpath:['admin','status']},url:(a,b)=>'#'+a+'/'+b}
window._=s=>s;window.E=(tag,attrs,children)=>{if(Array.isArray(tag))return document.createDocumentFragment();let el=document.createElement(tag);for(let k in attrs)el.setAttribute(k,attrs[k]);if(children)el.append(...children);return el};
let menu=new Function('baseclass','ui',src)({extend:x=>x},{menu:{getChildren:t=>t.children||[]}})
window.draw=n=>{topmenu.replaceChildren();menu.renderMainMenu({children:Array.from({length:n},(_,i)=>({name:i==n-1?'logout':'status',title:i==n-1?'Выйти':'Статус',children:i==n-1?[]:[{title:'Обзор',name:'overview'}]}))},'admin')}
window.clicks=0;topmenu.addEventListener('click',e=>{if(e.target.closest('[data-name=logout] a')){clicks++;e.preventDefault()}})
},fs.readFileSync(dir+'resources/menu-nightfall.js','utf8'))
const theme=fs.readFileSync(a+'nightfall.js','utf8')
await p.addScriptTag({content:theme.slice(theme.indexOf('function initMiniFlyouts('),theme.indexOf('function initPill()'))+';initMiniFlyouts(topmenu)'})
for(const path of ['seasons/winter.js','season-core.js'])await p.addScriptTag({path:a+path})

let expected=0
for(const [n,height] of [[7,720],[14,720],[18,600],[22,720]]){
	await p.setViewportSize({width:1280,height})
	await p.evaluate(n=>draw(n),n)
	const logout=p.locator('[data-name=logout] > a')
	await p.mouse.move(36,200)
	await p.mouse.wheel(0,2400)
	await p.waitForFunction(()=>{const h=document.querySelector('header');return h.scrollTop+h.clientHeight>=h.scrollHeight-1})
	const r=await logout.boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2
	assert(r.y>=0&&r.y+r.height<=height,'Logout must be visible')
	await p.mouse.move(x,y-44)
	await p.waitForTimeout(190)
	const sub=p.locator('li.dropdown').last().locator('.dropdown-menu')
	const box=await sub.boundingBox()
	assert(box&&box.y>=0&&box.y+box.height<=height,'Flyout must fit')
	await p.mouse.move(box.x+22,box.y+box.height/2,{steps:10})
	assert(await sub.isVisible(),'Flyout must stay open across the gap')
	await p.mouse.click(x,y)
	await p.mouse.click(x,r.y+1)
	await p.mouse.click(x,r.y+r.height-1)
	await logout.focus();await p.keyboard.press('Enter')
	expected+=4
	assert.equal(await p.evaluate(()=>clicks),expected)
	console.log(n,height,expected)
}
assert.deepEqual(errors,[])
}finally{await b.close()}})()
