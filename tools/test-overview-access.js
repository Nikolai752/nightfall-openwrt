'use strict';
// Exercise the Overview entry point and the real Monitor Devices embedding with local fake router data only.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
module.exports = async function checkAccess(p, boot, mobile) {
	const devicesSrc = fs.readFileSync(path.join(__dirname, '../luci-app-nightfall-monitor/htdocs/luci-static/resources/nightfall-monitor-devices.js'),'utf8');
	const css = fs.readFileSync(path.join(__dirname, '../luci-theme-nightfall/htdocs/luci-static/nightfall/mobile.css'),'utf8');
	if (process.env.NF_TEST_LUCI_DOM_JS) {
		const luci = fs.readFileSync(process.env.NF_TEST_LUCI_DOM_JS, 'utf8');
		const methods = ['elem','parse','attr','append','create'].map(k => luci.match(new RegExp('^\\t\\t'+k+'\\([^)]*\\) \\{[\\s\\S]*?^\\t\\t\\},','m'))[0]);
		boot = boot.replace('window.E = E;', () => 'const dom25 = {'+methods.join('\n')+'}; E = dom25.create.bind(dom25); window.E = E;');
	}
	function fixture() {
		localStorage.clear(); document.body.setAttribute('data-page','admin-status'); // landing alias
		const origExec = window.__exec, calls = window.__accessCalls = [];
		const devs = Array.from({length:9},(_,i)=>({mac:'02:00:00:00:00:0'+i,ip:'192.0.2.'+(i+1),name:i===0?'Ноутбук':i===1?'Телефон':i===2?'':i===3?'Очень длинное имя устройства с пробелами и дополнительным текстом':'Устройство '+i,online:i!==1,wifi:i!==1,connection:i===1?'LAN1':'',group:i===3?'Семья':'', active:false}));
		window.__overviewFixture = { module: n => n==='nightfall-devid' ? {identify: () => ({kind:'pc',priv:true,vendor:'Example'}), icon: () => '<svg viewBox="0 0 16 16"></svg>'} : {}, rpc: async () => ({}) };
		window.__exec = async (c,args) => {
			if (!/nightfall-(block|wol)$/.test(c)) return origExec(c,args);
			const [op,mac]=args; calls.push([...args]);
			if (op==='list') return JSON.stringify({ok:true,devices:devs});
			if (op==='log') return JSON.stringify({ok:true,log:[]});
			if (op==='block' || op==='unblock') devs.find(d=>d.mac===mac).active = op==='block';
			return JSON.stringify({ok:true});
		};
	}
	async function start(monitor) {
		await p.goto('http://t.local/page'); await p.evaluate(fixture);
		if (mobile) await p.addStyleTag({content:css});
		await p.addScriptTag({content:monitor ? boot.replace("[ 'admin', 'status', 'overview' ]","[ 'admin', 'status', 'nightfall-monitor' ]") : boot});
	}
	await start(false);
	const card=p.locator('#view .nf-access-overview'), toggle=card.locator(':scope > .cbi-title');
	await toggle.click(); const rows=card.locator('.nf-access-summary'), first=rows.filter({hasText:'Ноутбук'}), search=card.getByRole('searchbox');
	await first.waitFor(); assert.equal(await rows.count(),9);
	assert(!/частный MAC|Отключить|⏰/.test(await first.innerText()));
	const check=card.getByRole('button',{name:'Проверить сейчас',exact:true}); await check.click();
	await search.fill('192.0.2.1'); assert.equal(await rows.count(),1); await search.fill('');
	await card.getByRole('button',{name:/^Не в сети/}).click(); assert.equal(await rows.count(),1); assert.match(await rows.innerText(),/Телефон/);
	await card.getByRole('button',{name:/^Все/}).click();
	await first.focus(); await first.press('Enter'); assert.equal(await first.getAttribute('aria-expanded'),'true');
	assert(await first.evaluate(e=>document.activeElement===e));
	const details=card.locator('.nf-access-details');
	assert.match(await details.innerText(),/02:00:00:00:00:00.*частный MAC/);
	const schedule=card.getByRole('button',{name:'Расписание и лимит'}); await schedule.click();
	assert(await card.locator('input[type=time]').first().isVisible()); await schedule.click();
	assert(!(await card.locator('input[type=time]').count()));
	assert(!(await p.evaluate(()=>__accessCalls.some(a=>!['list','log'].includes(a[0])))), 'disclosure/filter/search must never send a command');
	await details.getByRole('button',{name:'Отключить',exact:true}).click();
	await details.getByRole('button',{name:'Вернуть',exact:true}).click();
	assert.deepEqual(await p.evaluate(()=>__accessCalls.filter(a=>['block','unblock'].includes(a[0]))),[['block','02:00:00:00:00:00','Ноутбук'],['unblock','02:00:00:00:00:00','Ноутбук']]);
	await first.click();
	const offline=rows.filter({hasText:'Телефон'}); await offline.click();
	await card.getByRole('button',{name:'Включить Телефон'}).click();
	assert.deepEqual(await p.evaluate(()=>__accessCalls.filter(a=>a[0]==='send')), [['send','02:00:00:00:00:01']]);
	await offline.click();
	const help=card.locator('.nf-access-help summary'), log=card.locator('.nf-blk-log-toggle');
	assert(!(await card.locator('.nf-access-help p').isVisible())); await help.click(); assert(await card.locator('.nf-access-help p').isVisible());
	await log.click(); await card.locator('.nf-blk-log').waitFor(); assert(await card.locator('.nf-access-help p').isVisible()); await help.click(); await log.click();
	for(const [skin,dark] of [['fluent',false],['fluent',true],['mac',false],['mac',true],['glass',false],['glass',true]]) {
		await p.evaluate(([style,dark])=>{const h=document.documentElement; h.setAttribute('data-nf-style',style);h.setAttribute('data-darkmode',dark);h.setAttribute('data-nf-theme',dark?'dark':'light');h.setAttribute('data-nf-gtone',dark?'dark':'light');},[skin,dark]);
		for (const width of (mobile?[285,345]:[370,620])) {
			await card.evaluate((e,w)=>{e.style.setProperty('width',w+'px','important');},width);
			const g=await first.evaluate(e=>{const b=e.getBoundingClientRect(),c=e.closest('.nf-block'),n=e.querySelector('.nf-blk-n').getBoundingClientRect(),s=e.querySelector('.nf-access-state').getBoundingClientRect();return [Math.round(b.height),c.scrollWidth-c.clientWidth,n.right-s.left];});
			assert(g[0]>=44 && g[0]<66 && g[1]<=2 && g[2]<0,'compact geometry '+[width,skin,dark,g]);
		}
	}
	if (process.env.NF_TEST_ACCESS_PREVIEW) await card.screenshot({path:process.env.NF_TEST_ACCESS_PREVIEW + (mobile ? '-phone.png' : '-desktop.png')});
	await start(true);
	await p.evaluate(src=>{
		const overview=window.__mod, old=window.L.require; window.L.require = n => n==='nightfall-overview'?Promise.resolve(overview):old(n);
		const dep=new Function('baseclass',src)({extend:v=>v});
		const devs=dep.build({S:{},T:{},Traffic:{},Format:{},card:(t,b)=>E('div',{},b)});
		devs.devsTab.hidden=false; document.querySelector('#view').append(devs.devsTab); devs.renderDevBlock();
	},devicesSrc);
	const legacy=p.locator('#view .nf-block'); await legacy.locator(':scope > .cbi-title').click();
	await legacy.locator('.nf-blk-r').first().waitFor();
	assert(!await legacy.locator('.nf-access-summary,.nf-access-help,.nf-access-check').count());
	assert.equal(await legacy.locator('.nf-blk-a button').filter({hasText:'⏰'}).count(),9);
	assert(await legacy.locator('.nf-apps-f > span').isVisible());
	console.log('Overview Internet Access '+(mobile?'mobile':'desktop')+': disclosure, controls, six themes, Monitor exemption OK');
};
