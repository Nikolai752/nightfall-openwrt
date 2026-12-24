'use strict';
// Exercise the Overview entry point and the real Monitor Devices embedding with local fake router data only.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const blockCatalog = require('./test-block-error-catalog');
module.exports = async function checkAccess(p, boot, mobile) {
	const devicesSrc = fs.readFileSync(path.join(__dirname, '../luci-app-nightfall-monitor/htdocs/luci-static/resources/nightfall-monitor-devices.js'),'utf8');
	const css = fs.readFileSync(path.join(__dirname, '../luci-theme-nightfall/htdocs/luci-static/nightfall/mobile.css'),'utf8');
	if (process.env.NF_TEST_LUCI_DOM_JS) {
		const luci = fs.readFileSync(process.env.NF_TEST_LUCI_DOM_JS, 'utf8');
		const methods = ['elem','parse','attr','append','create'].map(k => luci.match(new RegExp('^\\t\\t'+k+'\\([^)]*\\) \\{[\\s\\S]*?^\\t\\t\\},','m'))[0]);
		boot = boot.replace('window.E = E;', () => 'const dom25 = {'+methods.join('\n')+'}; E = dom25.create.bind(dom25); window.E = E;');
	}
	function fixture(mode) {
		localStorage.clear(); document.body.setAttribute('data-page','admin-status'); // landing alias
		localStorage.setItem('nightfall-names-v1', JSON.stringify({'02:00:00:00:00:AF':'RE3000 5GHz'}));
		const origExec = window.__exec, calls = window.__accessCalls = [];
		const devs = Array.from({length:9},(_,i)=>({mac:'02:00:00:00:00:0'+i,ip:'192.0.2.'+(i+1),name:i===0?'Ноутбук':i===1?'Телефон':i===2?'':i===3?'Очень длинное имя устройства с пробелами и дополнительным текстом':'Устройство '+i,online:i!==1,wifi:i!==1,connection:i===1?'LAN1':'',group:i===3?'Семья':'', active:false}));
		Object.assign(devs[2], { wifi:false, connection:'LAN4', quota:5120, used:2147483648 });
		Object.assign(devs[4], { wifi:false,upstream:'02:00:00:00:00:af',proxyState:'PROBE',from:'23:00', to:'07:00', days:'2', rules:'13:00-14:00@67' });
		Object.assign(devs[5], { active:true, reason:'sched', group:'Семья', from:'23:00', to:'06:00', days:'1', rules:'05:30-07:00@2' });
		const groups=[{name:'Семья', from:'06:30', to:'08:00', days:'2'}, {name:'Гости',quota:5120}];
		Object.assign(devs[2], {group:'Гости',ownQuota:0});
		Object.assign(devs[6], { active:true, reason:'quota', quota:1024, used:1610612736, wifi:false });
		Object.assign(devs[7], { snoozed:true, from:'23:00', to:'07:00', quota:5120, used:2147483648 });
		Object.assign(devs[8], { active:true, reason:'gmanual', group:'Семья' });
		window.__relayClient = devs[4];
		if (mode) {
			devs.push({mac:'02:00:00:00:00:af',name:'Bridge radio',online:true,wifi:true,active:false});
			devs.push({mac:'02:00:00:00:00:b0',ip:'192.0.2.50',name:'RE3000 management',online:true,wifi:false,active:true,reason:'manual'});
			devs.push({mac:'02:00:00:00:00:b1',name:'Old bridge',online:true,wifi:true,active:false,shared:true});
			window.__wdsAccessFixture = mode === 'mixed' ? {ok:true,ports:[['phy1-ap0.sta7','phy1-ap0','02:00:00:00:00:AF',5220]],members:[
				['phy1-ap0.sta7','02:00:00:00:00:b0','192.0.2.50','REACHABLE']]} : {ok:false};
		}
		window.__overviewFixture = { module: n => n==='nightfall-devid' ? {identify: () => ({kind:'pc',priv:true,vendor:'Example'}), icon: () => '<svg viewBox="0 0 16 16"></svg>'} : {}, rpc: async () => ({}) };
		window.__exec = async (c,args) => {
			if (/nightfall-history$/.test(c) && args[0]==='wifi-wds' && mode) {
				if(mode==='unavailable') await new Promise(resolve => { window.__finishWdsAccessRead=resolve; });
				return JSON.stringify(window.__wdsAccessFixture);
			}
			if (!/nightfall-(block|wol)$/.test(c)) return origExec(c,args);
			const [op,mac]=args; calls.push([...args]);
			if (op === 'block' && window.__blockRejected)
				return JSON.stringify({ok:false,error:'общий MAC ретранслятора: выберите отдельное устройство'});
			if (op==='list') return JSON.stringify({ok:true,devices:devs,hm:'0100',dow:'2',groups});
			if (op==='log') return JSON.stringify({ok:true,log:[]});
			if (op==='block' || op==='unblock') Object.assign(devs.find(d=>d.mac===mac), { active:op==='block', reason:op==='block'?'manual':'' });
			return JSON.stringify({ok:true});
		};
	}
	async function start(monitor, mode = null) {
		await p.goto('http://t.local/page'); await p.evaluate(fixture, mode);
		if (mobile) await p.addStyleTag({content:css});
		await p.addScriptTag({content:monitor ? boot.replace("[ 'admin', 'status', 'overview' ]","[ 'admin', 'status', 'nightfall-monitor' ]") : boot});
	}
	// A bridge may be reclassified between the snapshot and the click. Keep the
	// production command and display path, mocking only the backend reply/catalog.
	for (const [catalog, expected] of [
		[blockCatalog, '这是中继器的共享 MAC：请选择单独的设备'],
		[{}, 'общий MAC ретранслятора: выберите отдельное устройство']
	]) {
		await start(false);
		const section=p.locator('#view .nf-access-overview');
		await section.locator(':scope > .cbi-title').click();
		await section.locator('.nf-access-summary').filter({hasText:'Ноутбук'}).click();
		await p.evaluate(catalog=>{
			window.__blockRejected=true;
			const old=window._;
			window._=text=>catalog[text] || old(text);
		},catalog);
		await section.getByRole('button',{name:'Отключить',exact:true}).click();
		const note=section.locator('.nf-blk-note');
		await note.waitFor();
		assert.equal(await note.textContent(),expected,'Overview → Internet access: localized backend rejection');
	}
	await start(false);
	const card=p.locator('#view .nf-access-overview'), toggle=card.locator(':scope > .cbi-title');
	await toggle.click(); const rows=card.locator('.nf-access-summary'), first=rows.filter({hasText:'Ноутбук'}), search=card.getByRole('searchbox');
	await first.waitFor(); assert.equal(await rows.count(),9);
	assert.equal(await card.locator('.nf-access-section').count(),0,'no infrastructure evidence, keep the old layout');
	assert(!/частный MAC|Отключить|⏰/.test(await first.innerText()));
	const columns=card.locator('.nf-access-columns'), rule=loc=>loc.locator('.nf-access-policy');
	assert.deepEqual(await columns.locator('span').allTextContents(),['Устройство','Доступ','Подключение','Действия']);
	for (const [label, policy, link] of [
		['Ноутбук','Разрешён','Wi-Fi'], ['Телефон','Разрешён',''], ['192.0.2.3','Разрешён','LAN4'],
		['Очень длинное имя','Разрешён','Wi-Fi'], ['Устройство 4','Разрешён','Через RE3000 5GHz'], ['Устройство 5','Заблокирован','Wi-Fi'],
		['Устройство 6','Лимит исчерпан',''], ['Устройство 7','Разрешён','Wi-Fi'], ['Устройство 8','Заблокирован','Wi-Fi']
	]) {
		const row=rows.filter({hasText:label}), state=row.locator('.nf-access-state');
		assert.equal(await rule(row).locator('.nf-access-tag').textContent(),policy);
		assert.equal(await state.locator('.nf-access-level').textContent(),label==='Телефон'?'Не в сети':'В сети');
		assert.equal((await state.locator('.nf-access-link').allTextContents()).join(''),link);
	}
	const quota=rows.filter({hasText:'192.0.2.3'}), timed=rows.filter({hasText:'Устройство 4'});
	assert.match(await rule(quota).textContent(), /2,00 ГБ \/ 5 ГБ/);
	assert.match(await rule(timed).textContent(), /Блокировка в 23:00/);
	assert.match(await rule(rows.filter({hasText:'Устройство 5'})).textContent(), /До 08:00/);
	assert.match(await rule(rows.filter({hasText:'Устройство 7'})).textContent(), /Пауза до завтра/);
	assert.match(await rule(rows.filter({hasText:'Устройство 8'})).textContent(), /Группа: Семья/);
	assert.equal(await columns.locator('span').last().isVisible(),false);
	assert.equal(await card.locator('.nf-blk-a:visible').count(),0);
	assert.deepEqual(await p.evaluate(()=>__accessCalls[0]),['list','access']);
	// Check the actual grid before exercising artificial column widths.
	if (!mobile) assert(await card.evaluate(c=>c.clientWidth <= c.parentElement.clientWidth/2), 'Overview must stay in one column');
	if (process.env.NF_TEST_ACCESS_PREVIEW) await card.screenshot({path:process.env.NF_TEST_ACCESS_PREVIEW + (mobile ? '-phone.png' : '-desktop.png')});
	await quota.click();
	assert.match(await card.locator('.nf-access-details').innerText(),/Лимит группы/);
	await card.getByRole('button',{name:'Расписание и лимит'}).click();
	assert.equal(await card.locator('input[type=number]').inputValue(),'','inherited quota cannot be edited as personal');
	await quota.click();
	await search.fill('RE3000'); assert.equal(await rows.count(),1); await search.fill('');
	await timed.click();
	assert.match(await card.locator('.nf-access-details').innerText(),/PROBE/);
	assert.match(await card.locator('.nf-access-details').innerText(),/только IPv4.*IPv6 не блокируется/);
	assert(await card.getByRole('button',{name:'Отключить IPv4'}).isVisible());
	assert.match(await card.locator('.nf-access-details').innerText(),/23:00–07:00 Вт, 13:00–14:00 выходные/); await timed.click();
	const check=card.getByRole('button',{name:'Проверить сейчас',exact:true}); await check.click(); await check.waitFor();
	for (const [mode, label] of [['pending','Не подтверждено'],['ipv4','Заблокирован IPv4'],['none','Разрешён']]) {
		await p.evaluate(enforcement => Object.assign(window.__relayClient, {
			enforcement, manual:enforcement!=='none', active:enforcement==='ipv4'
		}), mode);
		await check.click();
		await rule(timed).getByText(label,{exact:true}).waitFor();
		assert.equal(await card.locator('.nf-access-device.blocked').count(),mode==='ipv4'?4:3);
	}
	await search.fill('192.0.2.1'); assert.equal(await rows.count(),1); await search.fill('');
	await card.getByRole('button',{name:/^Не в сети/}).click(); assert.equal(await rows.count(),1); assert.match(await rows.innerText(),/Телефон/);
	await card.getByRole('button',{name:/^Заблокированы/}).click(); assert.equal(await rows.count(),3);
	assert.equal(await card.locator('.nf-access-device.blocked').count(),3);
	await rows.filter({hasText:'Устройство 8'}).click();
	assert.equal(await card.getByRole('button',{name:'Вернуть',exact:true}).count(),0);
	assert.match(await card.locator('.nf-access-details').innerText(),/Верните доступ всей группе/);
	await card.getByRole('button',{name:/^С правилами/}).click(); assert.equal(await rows.count(),7);
	await card.getByRole('button',{name:/^Все/}).click();
	await first.focus(); await first.press('Enter'); assert.equal(await first.getAttribute('aria-expanded'),'true');
	assert(await first.evaluate(e=>document.activeElement===e));
	const details=card.locator('.nf-access-details');
	assert.match(await details.innerText(),/02:00:00:00:00:00.*частный MAC/);
	const schedule=card.getByRole('button',{name:'Расписание и лимит'}); await schedule.click();
	assert(await card.locator('input[type=time]').first().isVisible()); await schedule.click();
	assert(!(await card.locator('input[type=time]').count()));
	assert(!(await p.evaluate(()=>__accessCalls.some(a=>!['list','log'].includes(a[0])))), 'disclosure/filter/search must never send a command');
	const order=await rows.locator('.nf-dv-t').allTextContents();
	// Simulate a delayed poll racing a manual block.
	await p.evaluate(()=>{
		const exec=window.__exec;
		window.__exec=async (c,a)=>{
			if (a[0]!=='list') return exec(c,a);
			window.__exec=exec;
			const old=await exec(c,a);
			return new Promise(resolve=>{window.__releaseList=()=>resolve(old);});
		};
	});
	await check.click();
	await p.waitForFunction(()=>typeof window.__releaseList==='function');
	await card.getByRole('button',{name:'Отключить',exact:true}).click();
	await card.getByRole('button',{name:'Вернуть',exact:true}).waitFor();
	await p.evaluate(()=>{window.__releaseList();return new Promise(resolve=>requestAnimationFrame(()=>resolve()));});
	assert.deepEqual(await rows.locator('.nf-dv-t').allTextContents(),order);
	assert.equal(await card.locator('.nf-access-device.blocked').count(),4);
	assert.equal(await rule(first).locator('.nf-access-tag').textContent(),'Заблокирован');
	assert.equal(await first.locator('.nf-access-level').textContent(),'В сети');
	await card.getByRole('button',{name:'Вернуть',exact:true}).click();
	await card.getByRole('button',{name:'Отключить',exact:true}).waitFor();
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
	await start(true);
	await p.evaluate(src=>{
		const overview=window.__mod, old=window.L.require; window.L.require = n => n==='nightfall-overview'?Promise.resolve(overview):old(n);
		const dep=new Function('baseclass',src)({extend:v=>v});
		const devs=dep.build({S:{},T:{},Traffic:{},Format:{},card:(t,b)=>E('div',{},b)});
		devs.devsTab.hidden=false; document.querySelector('#view').append(devs.devsTab); devs.renderDevBlock();
	},devicesSrc);
	const monitor=p.locator('#view .nf-access-monitor');
	await monitor.locator(':scope > .cbi-title').click();
	const device=monitor.locator('.nf-access-device').filter({hasText:'Ноутбук'});
	await device.waitFor();
	assert.equal(await monitor.locator('.nf-access-summary').filter({hasText:'Устройство 4'}).locator('.nf-access-link').textContent(),'Через RE3000 5GHz');
	assert.equal(await monitor.locator('.nf-access-summary').count(),9);
	assert.equal(await monitor.locator('.nf-access-columns span').last().isVisible(),!mobile);
	assert.equal(await device.locator('.nf-blk-a').isVisible(),!mobile);
	if (process.env.NF_TEST_ACCESS_PREVIEW) await monitor.screenshot({path:process.env.NF_TEST_ACCESS_PREVIEW + (mobile ? '-monitor-phone.png' : '-monitor.png')});
	await monitor.getByRole('button',{name:/^В сети/}).click();
	if (mobile) await device.locator('.nf-access-summary').click();
	const action=name=>device.getByRole('button',{name,exact:true});
	await action('Отключить').click(); await action('Вернуть').waitFor();
	assert.equal(await device.locator('.nf-access-level').textContent(),'В сети');
	assert.equal(await device.locator('.nf-access-tag').textContent(),'Заблокирован');
	assert.equal(await device.locator('.nf-access-rule-sub').textContent(),'Вручную');
	await monitor.getByRole('button',{name:/^Заблокированы/}).click();
	assert.equal(await monitor.locator('.nf-access-device').count(),4);
	await action('Вернуть').click(); await device.waitFor({state:'detached'});
	await monitor.getByRole('button',{name:/^Все/}).click();
	if (mobile) await device.locator('.nf-access-summary').click();
	await action('Расписание и лимит').click();
	await action('Будни').click(); await action('Добавить').click();
	await device.locator('input[type=time]').first().waitFor({state:'detached'});
	await action('Расписание и лимит').click();
	await device.locator('input[type=number]').fill('2'); await action('Задать').click();
	await device.locator('input[type=number]').waitFor({state:'detached'});
	const mac='02:00:00:00:00:00';
	assert.deepEqual(await p.evaluate(()=>__accessCalls.filter(a=>a[0]!=='list')),[
		['block',mac,'Ноутбук'],['unblock',mac,'Ноутбук'],['sadd',mac,'23:00','07:00','12345'],['quota',mac,'2048','Ноутбук']
	]);
	// Actual entry point with a mix of direct, legacy and transparent WDS.
	await start(false,'mixed');
	await toggle.click();
	const row = suffix=>card.locator('[data-nf-access-key="row:02:00:00:00:00:'+suffix+'"]');
	const wds = row('af'), mgmt = row('b0'), legacy = row('b1');
	await wds.locator('.nf-access-link').getByText('WDS',{exact:true}).waitFor();
	assert.equal(await rows.count(),12,'all original plus equipment interfaces kept');
	assert.deepEqual(await card.locator('.nf-access-section span:first-child').allTextContents(),['Другие устройства','Сетевое оборудование']);
	const partition = await card.locator('.nf-blk-b').evaluate(el=>{
		let section=''; const parts={};
		for(const e of el.children) {
			if(e.classList.contains('nf-access-section')) section=e.firstElementChild.textContent;
			if(e.classList.contains('nf-access-device')) (parts[section] ||= []).push(e.querySelector('.nf-access-summary').dataset.nfAccessKey);
		}
		return parts;
	});
	assert.equal(partition['Другие устройства'].length,10);
	assert(partition['Другие устройства'].includes('row:02:00:00:00:00:b0'),'management-like name or same WDS port is not proof of infrastructure');
	assert.deepEqual(new Set(partition['Сетевое оборудование']),new Set(['row:02:00:00:00:00:af','row:02:00:00:00:00:b1']));
	assert.equal(await wds.locator('.nf-dv-t').textContent(),'RE3000 5GHz','user alias kept');
	assert.equal(await wds.locator('.nf-access-link').textContent(),'WDS');
	assert.equal(await legacy.locator('.nf-access-link').textContent(),'Ретранслятор');
	assert.equal(await mgmt.locator('.nf-access-tag').textContent(),'Заблокирован');
	assert.equal(await mgmt.locator('.nf-access-level').textContent(),'В сети');
	for (const [skin,dark] of [['fluent',false],['fluent',true],['mac',false],['mac',true],['glass',false],['glass',true]]) {
		await p.evaluate(([style,dark])=>{const h=document.documentElement; h.setAttribute('data-nf-style',style);h.setAttribute('data-darkmode',dark);h.setAttribute('data-nf-theme',dark?'dark':'light');h.setAttribute('data-nf-gtone',dark?'dark':'light');},[skin,dark]);
		for (const h of await card.locator('.nf-access-section').all()) {
			assert(await h.isVisible());
			assert(await h.evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.clientHeight>=22),'heading fits '+skin+' dark='+dark);
		}
	}
	await card.getByRole('button',{name:/^Заблокированы/}).click();
	assert(await mgmt.isVisible() && !await wds.count());
	assert.equal(await card.locator('.nf-access-section').count(),0,'ordinary filtered results retain ordinary layout');
	await card.getByRole('button',{name:/^Все/}).click();
	await search.fill('192.0.2.50'); assert.equal(await rows.count(),1); assert(await mgmt.isVisible()); await search.fill('');
	await legacy.click(); assert.equal(await legacy.locator('..').getByRole('button',{name:'Отключить',exact:true}).count(),0,'legacy shared blocking protection unchanged');
	await wds.click(); assert.match(await card.locator('.nf-access-details').innerText(),/Блокировка общего адреса затронет других клиентов/);
	assert(await wds.locator('..').getByRole('button',{name:'Расписание и лимит'}).isVisible());
	await mgmt.click(); await card.getByRole('button',{name:'Вернуть',exact:true}).click();
	await mgmt.getByText('Разрешён',{exact:true}).waitFor();
	assert.deepEqual(await p.evaluate(()=>__accessCalls.filter(a=>a[0]!=='list')), [['unblock','02:00:00:00:00:b0','RE3000 management']],'management command uses its own MAC, not the radio');
	await start(false,'unavailable');
	await toggle.click(); await wds.waitFor();
	assert.equal(await rows.count(),12); // optional WDS read is still held
	await p.waitForFunction(()=>typeof window.__finishWdsAccessRead==='function');
	await p.evaluate(()=>window.__finishWdsAccessRead());
	assert.equal(await wds.locator('.nf-access-link').textContent(),'Wi-Fi');
	assert.equal(await card.locator('.nf-access-section-count').last().textContent(),'1','failure does not invent WDS; known legacy remains');
	console.log('WDS access grouping '+(mobile?'mobile':'desktop')+': mixed, six themes, independent actions, filter and unavailable topology OK');
	console.log('Internet access '+(mobile?'mobile':'desktop')+': Overview and Monitor controls, rules, filters, six themes OK');
};
