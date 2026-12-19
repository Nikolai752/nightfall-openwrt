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
		Object.assign(devs[2], { wifi:false, connection:'LAN4', quota:5120, used:2147483648 });
		Object.assign(devs[4], { from:'23:00', to:'07:00', days:'12345', rules:'13:00-14:00@67' });
		Object.assign(devs[5], { active:true, reason:'sched', group:'Семья' });
		Object.assign(devs[6], { active:true, reason:'quota', quota:1024, used:1610612736, wifi:false });
		Object.assign(devs[7], { snoozed:true, from:'23:00', to:'07:00', quota:5120, used:2147483648 });
		Object.assign(devs[8], { active:true, reason:'gmanual', group:'Семья' });
		window.__overviewFixture = { module: n => n==='nightfall-devid' ? {identify: () => ({kind:'pc',priv:true,vendor:'Example'}), icon: () => '<svg viewBox="0 0 16 16"></svg>'} : {}, rpc: async () => ({}) };
		window.__exec = async (c,args) => {
			if (!/nightfall-(block|wol)$/.test(c)) return origExec(c,args);
			const [op,mac]=args; calls.push([...args]);
			if (op==='list') return JSON.stringify({ok:true,devices:devs});
			if (op==='log') return JSON.stringify({ok:true,log:[]});
			if (op==='block' || op==='unblock') Object.assign(devs.find(d=>d.mac===mac), { active:op==='block', reason:op==='block'?'manual':'' });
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
	const columns=card.locator('.nf-access-columns'), rule=loc=>loc.locator('.nf-access-policy');
	assert.deepEqual(await columns.locator('span').allTextContents(),['Устройство','Доступ','Подключение']);
	for (const [label, policy, link] of [
		['Ноутбук','Без правил','Wi-Fi'], ['Телефон','Без правил',''], ['192.0.2.3','Лимит 5 ГБ','LAN4'],
		['Очень длинное имя','Нет блокировки','Wi-Fi'], ['Устройство 4','Расписание','Wi-Fi'], ['Устройство 5','Отключено','Wi-Fi'],
		['Устройство 6','Лимит исчерпан',''], ['Устройство 7','Пауза до завтра','Wi-Fi'], ['Устройство 8','Отключено','Wi-Fi']
	]) {
		const row=rows.filter({hasText:label}), state=row.locator('.nf-access-state');
		assert.equal(await rule(row).locator('.nf-access-tag').textContent(),policy);
		assert.equal(await state.locator('.nf-access-level').textContent(),label==='Телефон'?'Не в сети':'В сети');
		assert.equal((await state.locator('.nf-access-link').allTextContents()).join(''),link);
	}
	const quota=rows.filter({hasText:'192.0.2.3'}), timed=rows.filter({hasText:'Устройство 4'});
	assert.match(await rule(quota).textContent(), /2,00 ГБ \/ 5 ГБ/);
	assert.match(await rule(timed).textContent(), /23:00–07:00 · \+1/);
	await timed.click(); assert.match(await card.locator('.nf-access-details').innerText(),/23:00–07:00 будни, 13:00–14:00 выходные/); await timed.click();
	const check=card.getByRole('button',{name:'Проверить сейчас',exact:true}); await check.click();
	await search.fill('192.0.2.1'); assert.equal(await rows.count(),1); await search.fill('');
	await card.getByRole('button',{name:/^Не в сети/}).click(); assert.equal(await rows.count(),1); assert.match(await rows.innerText(),/Телефон/);
	await card.getByRole('button',{name:/^С правилами/}).click(); assert.equal(await rows.count(),6);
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
	await details.getByRole('button',{name:'Вернуть',exact:true}).waitFor();
	assert.equal(await rule(first).locator('.nf-access-tag').textContent(),'Отключено');
	assert.equal(await first.locator('.nf-access-level').textContent(),'В сети');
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
	// The production grid clears inline width when it repacks. Set test dimensions
	// via a custom property so the normal grid/poll code can keep running.
	await p.addStyleTag({content:'html #view .cbi-section.nf-access-overview { width:var(--test-access-width) !important; max-width:none !important; box-sizing:border-box !important; transition:none !important; animation:none !important; }'});
	// CI's wider Cyrillic glyphs must not add a third line to mobile rows.
	await p.addStyleTag({content:'html #view .nf-access-overview[data-test-access-wide-font] .nf-access-summary { font-family:"DejaVu Sans",sans-serif !important; }'});
	const sizes = mobile ? [[285,false],[285,true],[345,false],[390,false]] : [[370,false],[488,false],[620,false]];
	for(const [skin,dark] of [['fluent',false],['fluent',true],['mac',false],['mac',true],['glass',false],['glass',true]]) {
		await p.evaluate(([style,dark])=>{const h=document.documentElement; h.setAttribute('data-nf-style',style);h.setAttribute('data-darkmode',dark);h.setAttribute('data-nf-theme',dark?'dark':'light');h.setAttribute('data-nf-gtone',dark?'dark':'light');},[skin,dark]);
		for (const [width, wideFont] of sizes) {
			await card.evaluate((e,[w,font])=>{
				e.style.setProperty('--test-access-width',w+'px');
				e.toggleAttribute('data-test-access-wide-font',font);
			},[width,wideFont]);
			assert(Math.abs(await card.evaluate(e=>e.getBoundingClientRect().width)-width)<1,'card never settled at '+width);
			const wide=width>=488;
			assert.equal(await columns.isVisible(),wide);
			const layouts=await rows.evaluateAll(rr=>rr.map(e=>{
				const b=e.getBoundingClientRect(),c=e.closest('.nf-block'),n=e.querySelector('.nf-blk-n').getBoundingClientRect();
				const s=e.querySelector('.nf-access-state').getBoundingClientRect(),a=e.querySelector('.nf-access-policy').getBoundingClientRect();
				const tag=e.querySelector('.nf-access-tag'), arrow=e.querySelector('.nf-access-chevron').getBoundingClientRect();
				return { ruleText:tag.textContent, h:Math.round(b.height), overflow:c.scrollWidth-c.clientWidth, name:n.right, net:s.left, netRight:s.right,
					rule:a.left, ruleRight:a.right, below:a.top-s.bottom, arrow:arrow.left, tagOverflow:tag.scrollWidth-tag.clientWidth };
			}));
			for (const g of layouts) {
				assert(g.h>=44 && g.h<=53 && g.overflow<=2 && g.tagOverflow<=1 && g.netRight<g.arrow && g.name<g.rule,'compact geometry '+[width,skin,dark,wideFont?'wide font':'default font',JSON.stringify(g)]);
				assert(wide ? g.ruleRight < g.net : Math.abs(g.rule-g.net)<1 && g.below>=0,'rule and connection positions '+[width,skin,dark,wideFont?'wide font':'default font',JSON.stringify(g)]);
			}
			if (wide) {
				const x=await columns.locator('span').evaluateAll(cs=>cs.map(e=>e.getBoundingClientRect().left));
				assert(Math.abs(x[1]-layouts[0].rule)<1 && Math.abs(x[2]-layouts[0].net)<1,'headers must align with row columns');
			}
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
	assert(!await legacy.locator('.nf-access-summary,.nf-access-help,.nf-access-check,.nf-access-policy,.nf-access-columns').count());
	assert.equal(await legacy.locator('.nf-blk-a button').filter({hasText:'⏰'}).count(),9);
	assert(await legacy.locator('.nf-apps-f > span').isVisible());
	console.log('Overview Internet Access '+(mobile?'mobile':'desktop')+': disclosure, controls, six themes, Monitor exemption OK');
};
