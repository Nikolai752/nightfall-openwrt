'use strict';
// Run the actual Status → Devices LuCI view with isolated RPC fixtures (no router access).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { chromium, webkit } = require('playwright');
const repo = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(repo, f), 'utf8');
const resources = 'luci-app-nightfall-monitor/htdocs/luci-static/resources/';
const theme = 'luci-theme-nightfall/htdocs/luci-static/nightfall/';
const route = 'admin/status/nightfall-devices';
const modulePath = JSON.parse(read('luci-app-nightfall-monitor/root/usr/share/luci/menu.d/luci-app-nightfall-monitor.json'))[route].action.path;
const src = read(resources + 'view/' + modulePath + '.js');
const fmt = read(resources + 'nightfall-monitor-format.js');
const externalDOM = process.env.NF_TEST_LUCI_DOM_JS || (process.env.PO2LMO
	? path.resolve(path.dirname(process.env.PO2LMO), '../htdocs/luci-static/resources/luci.js')
	: path.join(os.tmpdir(), 'nightfall-po2lmo/modules/luci-base/htdocs/luci-static/resources/luci.js'));
const domMethods = fs.existsSync(externalDOM) ? (() => {
	const js = fs.readFileSync(externalDOM, 'utf8');
	return [ 'elem', 'parse', 'attr', 'append', 'create' ].map(k => js.match(new RegExp('^\\t\\t' + k + '\\([^)]*\\) \\{[\\s\\S]*?^\\t\\t\\},', 'm'))[0]).join('\n');
})() : '';
const blockCatalog = require('./test-block-error-catalog');
const asciiLong = 'PC' + 'LongDeviceName'.repeat(7);

async function start(page, dark = false, initial = null) {
	await page.setContent('<!doctype html><html lang="ru" data-nf-style="fluent" data-darkmode="' + dark + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>' +
		'<body data-page="' + route.replaceAll('/', '-') + '"><main id="maincontent"><div id="view"></div></main></body></html>');
	await page.addStyleTag({ content: read(theme + 'cascade.css') + read(theme + 'mobile.css') });
	await page.evaluate(({ src, fmt, domMethods, asciiLong, initial }) => {
		const fixtureDOM = (tag, attrs, body) => {
			const el = document.createElement(tag);
			for (const [k,v] of Object.entries(attrs || {})) {
				if (typeof v === 'function') el.addEventListener(k,v);
				else if (v != null) el.setAttribute(k,v);
			}
			if (Array.isArray(body)) el.append(...body);
			else if (body && body.nodeType) el.append(body);
			else if (body != null) el.innerHTML = body;
			return el;
		};
		const dom = domMethods ? new Function('return {' + domMethods + '}')() : null;
		window.E = dom ? dom.create.bind(dom) : fixtureDOM;
		window._ = x => x;
		const mac = i => '02:00:00:00:00:' + i.toString(16).padStart(2, '0');
		const names = [ 'iPhone <em>Семья</em>', asciiLong, 'Планшет', 'За репитером', 'Телевизор', 'Недоступен',
			...Array.from({ length: 10 }, (_,i) => 'Ночной клиент ' + i) ];
		const groups = [{ name: 'Семья', quota: 100 }, { name: 'Гости', manual: false }];
		const devices = names.map((name,i) => ({ mac:mac(i), name, ip:'192.0.2.'+(i+1), online:i!==5,
			quota:i===0?100:0, used:i===0?2097152:0, group:i===0||i===3?'Семья':(i===4?'Гости':''),
			wifi:i===2, connection:i===1?'LAN4':(i===2?'LAN2':''), active:i===4, reason:i===4?'sched':'',
			...(i===0?{from:'02:00',to:'06:00',days:'12345'}:{}) }));
		// Deterministic router timestamps, independent of the host clock.
		const history = { now:10000, ts:9990, today:'20261222', info:{step:15}, rate:[['192.0.2.1',750000,500000]], day:[['192.0.2.1',2097152,1048576]] };
		Object.assign(history,initial || {});
		const calls = [];
		const fs = { exec: async (cmd, args) => {
			calls.push([ cmd, ...args ]);
			const [op,key,...v] = args;
			const d = devices.find(x=>x.mac===key);
			let reply = {ok:true};
			if (op === 'pause' && window.__pauseError)
				return { code: 1, stdout: JSON.stringify({ok:false, error:window.__pauseError}) };
			if (cmd.endsWith('nightfall-history')) {
				if (op === 'known') reply = {now:10000,rows:[[mac(1),'Old',8000],[mac(0),'New',9500]]};
				else if (op === 'devdaily') reply = {now:10000,rows:[['20261221','192.0.2.7',1048576,0,mac(0)],['20261221','192.0.2.1',2097152,0,mac(1)]]};
				else reply = history;
			}
			else if (op === 'list') reply = {ok:true, devices};
			else if (op === 'groups') {
				if (window.failGroups) throw new Error('groups unavailable');
				reply = {ok:true, groups};
			}
			else if (op === 'meta') [ d.name, d.icon, d.group ] = v;
			else if (op === 'block' || op === 'unblock') { d.manual = d.active = op === 'block'; d.reason = d.active ? 'manual' : ''; }
			else if (op === 'quota') d.quota = +v[0] || 0;
			else if (op === 'sadd') d.rules = v[0]+'-'+v[1]+'@'+v[2];
			else if (op === 'pause') { d.active = true; d.reason = 'pause'; d.pauseLeft = 3600; }
			else if (op === 'gdel') groups.splice(groups.findIndex(g=>g.name===key),1);
			else throw new Error('Unexpected mocked command: '+args);
			return {stdout:JSON.stringify(reply)};
		} };
		const rpc = { declare: def => async () => def.method === 'devices' ? [ 'phy0-ap0' ] : [ { mac:mac(0).toUpperCase(), signal:-54 } ] };
		const poll = { add: fn => { window.__devTick = fn; } };
		const view = { extend: x => x }, Format = new Function('baseclass', fmt)(view);
		const page = new Function('view','rpc','fs','poll','Format',src)(view,rpc,fs,poll,Format).render();
		document.getElementById('view').append(page);
		window.__devicesTest = { devices, groups, history, calls };
	}, { src, fmt, domMethods, asciiLong, initial });
}

const row = (page, suffix) => page.locator('.nf-dv-item[data-mac="02:00:00:00:00:' + suffix + '"]');
const searchBox = page => page.getByRole('searchbox', { name: 'Поиск устройств' });
const panel = page => page.locator('.nf-dv-panel').filter({ has: page.locator('.nf-dv-x') });
const skin = async (page, style, dark) => page.evaluate(([style,dark]) => {
	document.documentElement.setAttribute('data-nf-style',style);
	document.documentElement.setAttribute('data-darkmode',dark);
	document.documentElement.setAttribute('data-nf-theme',dark?'dark':'light');
	document.documentElement.setAttribute('data-nf-gtone',dark?'dark':'light');
}, [style,dark]);
const y = page => page.locator('.nf-dv-list').evaluate(e => [e.getBoundingClientRect().top + scrollY, scrollY]);
// WebKit can round scrollY by 2px when keyboard focus enters a sticky side panel.
// The list's document position must stay fixed; do not allow a scroll-to-focus jump.
async function assertStationary(page, before, message) {
	const [top, scroll] = await y(page);
	assert(Math.abs(top-before[0]) < 1 && Math.abs(scroll-before[1]) <= 2, message+' '+JSON.stringify([before,[top,scroll]]));
}
const active = l => l.evaluate(e => e === document.activeElement);
const overflow = page => page.evaluate(() => {
	const d = document.documentElement, roster = document.querySelector('.nf-dv-roster'), panel = document.querySelector('.nf-dv-panel .nf-dv-detail-scroll');
	return [ d.scrollWidth-d.clientWidth, roster.scrollWidth-roster.clientWidth, panel ? panel.scrollWidth-panel.clientWidth : 0 ];
});

// Assert rendered geometry rather than just CSS class names. Shared details
// must group identity, live rates and charts before quota and actions in every skin.
async function assertDetailLayout(card) {
	assert.equal(await card.locator(".nf-dv-detail-charts").count(),1,"detail charts must share one responsive grid");
	const g = await card.evaluate(el => {
		const pane = el.querySelector('.nf-dv-detail-scroll');
		const child = s => pane.querySelector(s);
		const rect = e => { const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}; };
		return { width:el.clientWidth, order:[...pane.children].map(c=>c.className),
			facts:[...child('.nf-dv-kv').children].map(rect), rates:[...child('.nf-dv-traffic').children].map(rect),
			charts:[...child('.nf-dv-detail-charts').children].map(rect), actions:rect(child('.nf-dv-access')),
			quotaHidden:child('.nf-dv-bar').hidden,
			quota:rect(child('.nf-dv-bar')), closed:[...pane.querySelectorAll('.nf-dv-disclosure')].every(e=>!e.open) };
	});
	const sameRow=(a,b)=>Math.abs(a.y-b.y)<2 && a.x+a.w<=b.x+2;
	const below=(a,b)=>a.y+a.h<=b.y+2;
	assert.deepEqual(g.order.filter(c=>/nf-dv-(kv|traffic|detail-charts|bar|access|disclosure)/.test(c)),
		['nf-dv-kv','nf-dv-traffic','nf-dv-detail-charts','nf-dv-bar','nf-dv-row nf-dv-access','nf-dv-disclosure','nf-dv-disclosure']);
	assert.equal(g.facts.length,3); assert.equal(g.rates.length,2); assert.equal(g.charts.length,2);
	if(g.width>540) {
		assert(sameRow(g.facts[0],g.facts[1])&&sameRow(g.facts[1],g.facts[2]),JSON.stringify(g));
		assert(sameRow(g.charts[0],g.charts[1]),JSON.stringify(g));
	} else {
		assert(below(g.facts[0],g.facts[2])&&below(g.facts[1],g.facts[2]),JSON.stringify(g));
		assert(below(g.charts[0],g.charts[1]),JSON.stringify(g));
	}
	assert(sameRow(g.rates[0],g.rates[1]),JSON.stringify(g));
	assert(below(g.facts.reduce((a,b)=>a.y+a.h>b.y+b.h?a:b),g.rates[0]),JSON.stringify(g));
	assert(below(g.rates[0],g.charts[0]),JSON.stringify(g));
	assert(below(g.charts.reduce((a,b)=>a.y+a.h>b.y+b.h?a:b),g.quotaHidden?g.actions:g.quota),JSON.stringify(g));
	if(!g.quotaHidden)assert(below(g.quota,g.actions),JSON.stringify(g));
	assert(g.closed);
}

async function run(browser, width, deep) {
	const mobile = width < 900;
	const page = await browser.newPage({ viewport: { width, height: 765 }, screen: { width, height: 765 }, hasTouch: width < 500, isMobile: width < 500 });
	const errors = [];
	page.on('pageerror', e => errors.push(e.message));
	try {
		await start(page, mobile);
		const first = row(page,'00'), search = searchBox(page);
		await first.waitFor();
		assert.equal(await page.locator('.nf-dv-item').count(), 16);
		assert(await page.locator('#nf-dv-map').isHidden());
		assert.match(await first.innerText(), /iPhone <em>Семья<\/em>/);
		assert.equal(await first.locator('.nf-dv-identity em').count(), 0, 'names must be text with the real LuCI DOM');
		assert.match(await first.innerText(), /Wi-Fi/);
		assert.match(await row(page,'01').innerText(), /LAN4/);
		assert.match(await row(page,'02').innerText(), /Wi-Fi/);
		assert.doesNotMatch(await row(page,'02').innerText(), /LAN2/);
		assert.match(await row(page,'03').innerText(), /Не определено/);
		assert.doesNotMatch(await page.locator('.nf-dv-list').innerText(), /кабель/i);
		assert.match(await first.locator('.nf-dv-traffic').innerText(), /Сейчас[\s\S]*6,0 Мбит\/с[\s\S]*4,0 Мбит\/с[\s\S]*Сегодня[\s\S]*2,0 МБ[\s\S]*1,0 МБ/);
		await page.evaluate(async () => { window.__devicesTest.history.ts=9900; await window.__devTick(); });
		assert.match(await page.locator('.nf-dv-live').innerText(),/↓ —[\s\S]*↑ —/);
		assert.match(await first.locator('.nf-dv-traffic').innerText(),/Сейчас[\s\S]*↓ —[\s\S]*↑ —[\s\S]*Сегодня[\s\S]*2,0 МБ[\s\S]*1,0 МБ/);
		await page.evaluate(async () => { window.__devicesTest.history.ts=9990; await window.__devTick(); });
		assert.match(await first.locator('.nf-dv-traffic').innerText(),/6,0 Мбит\/с/);
		await search.fill('192.0.2.2'); assert.equal(await page.locator('.nf-dv-item').count(), 1);
		await search.fill('нет-такого'); assert.match(await page.locator('.nf-dv-list').innerText(), /Ничего не найдено/);
		await search.fill(''); assert(await active(search));
		await page.locator('.nf-dv-chips').getByRole('button', {name:'Семья', exact:true}).click();
		assert.equal(await page.locator('.nf-dv-item').count(), 2);
		await page.locator('.nf-dv-chips').getByRole('button', {name:'Все', exact:true}).click();

		await first.scrollIntoViewIfNeeded();
		const before = await y(page);
		await first.evaluate(e=>{window.__originalDeviceRow=e; e.focus({preventScroll:true});});
		await page.keyboard.press('Enter');
		const card = panel(page), close = card.getByRole('button', {name:'Закрыть'});
		assert(await active(close));
		await assertStationary(page, before, 'opening must not move the list at '+width);
		assert.equal(await page.locator('dialog[open]').count(), 1, 'device opens in a window at every width');
		const box = await page.locator('dialog[open]').boundingBox();
		assert(Math.abs(box.x + box.width / 2 - width / 2) < 12, 'window is centered at '+width);
		if (!mobile) assert(box.y > 0 && box.y + box.height < 765, 'window floats on desktop');
		assert.match(await card.locator('.nf-dv-kv').innerText(), /Wi-Fi · -54 дБм/);
		await assertDetailLayout(card);
		assert(await card.locator('.nf-dv-bar').isVisible(), 'configured quota visible');
		assert.equal(await first.getAttribute('aria-expanded'), 'true');
		assert(await card.getByRole('textbox',{name:'Имя устройства'}).isHidden());
		assert(await card.getByRole('button',{name:'Отключить интернет'}).isVisible());
		if (deep) {
			await card.getByText('Имя и группа',{exact:true}).click();
			const field = card.getByRole('textbox',{name:'Имя устройства'});
			await field.fill('Набираю новое имя');
			await page.evaluate(async () => { __devicesTest.history.rate[0][1] = 1250000; await __devTick(); });
			assert.equal(await field.inputValue(), 'Набираю новое имя');
			assert(await active(field));
			assert(await first.evaluate(e=>e===window.__originalDeviceRow));
			assert.match(await card.locator('.nf-dv-traffic').innerText(), /10 Мбит\/с/);
			await card.getByText('Доступ и расписание',{exact:true}).click();
			const timer = card.locator('input[type=time]').first();
			await timer.fill('22:30');
			await page.evaluate(() => __devTick());
			assert.equal(await timer.inputValue(), '22:30');
			assert(await active(timer));
			assert(await page.evaluate(() => __devicesTest.calls.every(c=>['list','groups','devices','known','devdaily'].includes(c[1]))), 'viewing and drafting do not mutate router settings');
			await card.getByRole('button',{name:'Отключить интернет',exact:true}).click();
			await card.getByRole('button',{name:'Вернуть интернет',exact:true}).click();
			await card.getByRole('button',{name:'Добавить окно',exact:true}).click();
			await card.getByText('22:30–07:00 · каждый день',{exact:true}).waitFor();
			await card.getByRole('button',{name:'Отключить на 1 час',exact:true}).click();
			await card.getByText(/Пауза, осталось минут: 60/).waitFor();
			assert(await card.getByRole('button',{name:'Отключить на 1 час',exact:true}).isHidden());
			assert(await page.evaluate(()=>__devicesTest.calls.some(c=>c[1]==='pause' && c[3]==='60')));
			await card.getByRole('button',{name:'Вернуть интернет',exact:true}).click();
			await card.getByRole('button',{name:'Отключить интернет',exact:true}).waitFor();
			const limit = card.getByRole('spinbutton',{name:'Лимит в сутки, МБ'});
			await limit.fill('150');
			await card.locator('.nf-dv-disclosure').last().getByRole('button',{name:'Сохранить',exact:true}).click();
			await card.locator('.nf-dv-bar').getByText(/150 МБ/).waitFor();
			await page.evaluate(async () => {
				Object.assign(__devicesTest.devices[0], { upstream:'02:00:00:00:00:af', manual:true, active:false, enforcement:'pending' });
				await __devTick();
			});
			assert.match(await card.innerText(), /Не подтверждено/);
			assert.match(await card.innerText(), /только IPv4.*IPv6 не блокируется/);
			assert(await card.getByRole('button',{name:'Вернуть интернет',exact:true}).isEnabled());
			await page.evaluate(async () => {
				Object.assign(__devicesTest.devices[0], { active:true, enforcement:'ipv4' });
				await __devTick();
			});
			assert.match(await card.innerText(), /Заблокирован IPv4/);
			await page.evaluate(async () => {
				Object.assign(__devicesTest.devices[0], { upstream:'', active:false, manual:false, enforcement:'none' });
				await __devTick();
			});
			assert.deepEqual(await page.evaluate(()=>__devicesTest.calls.filter(c=>['block','unblock','quota','sadd','pause'].includes(c[1])).map(c=>c.slice(1))), [
				['block','02:00:00:00:00:00','iPhone <em>Семья</em>'], ['unblock','02:00:00:00:00:00'],
				['sadd','02:00:00:00:00:00','22:30','07:00',''],
				['pause','02:00:00:00:00:00','60'], ['unblock','02:00:00:00:00:00'],
				['quota','02:00:00:00:00:00','150','iPhone <em>Семья</em>']
			]);
		}
		if (mobile || width === 900) await page.keyboard.press('Escape');
		else await close.click();
		assert.equal(await page.locator('dialog[open]').count(), 0);
		assert(await active(first), 'closing returns focus to original device');
		await assertStationary(page, before, 'closing must not move the list at '+width);

		await row(page,'01').click();
		const updated = panel(page);
		for (const [style,dark] of [['fluent',false],['fluent',true],['mac',false],['mac',true],['glass',false],['glass',true]]) {
			await skin(page,style,dark);
			await assertDetailLayout(updated);
			assert(await updated.locator('.nf-dv-bar').isHidden(), 'no quota = no artificial progress bar');
			const spill = await overflow(page);
			assert(spill.every(n=>n<=2), 'horizontal overflow '+ JSON.stringify({ width, style, dark, spill }));
			const x = await updated.getByRole('button',{name:'Закрыть'}).boundingBox(), vp = page.viewportSize();
			assert(x && x.width>=43 && x.height>=43 && x.x>=0 && x.x+x.width<=vp.width+1 && x.y>=0 && x.y<vp.height, 'close visible: '+JSON.stringify({width,style,dark,x}));
		}
		assert.equal(await updated.locator('#nf-dv-device-name').innerText(), asciiLong);
		if(process.env.NF_TEST_DEVICES_PREVIEW && [390,1280].includes(width))
			await page.screenshot({path:process.env.NF_TEST_DEVICES_PREVIEW+'-'+width+'.png'});
		await updated.getByRole('button',{name:'Закрыть'}).click();

		await page.getByRole('button',{name:'Карта',exact:true}).click();
		assert(await page.locator('#nf-dv-list').isHidden());
		assert.equal(await page.locator('#nf-dv-map .nf-dv-map-node').count(), 15);
		assert.deepEqual(await page.locator('.nf-dv-lanes h3').allTextContents(), ['LAN4','Wi-Fi']);
		assert.match(await page.locator('.nf-dv-lane.unknown').innerText(), /За репитером/);
		const mapDevice=page.locator('.nf-dv-lane.unknown').getByRole('button',{name:/За репитером/});
		await mapDevice.scrollIntoViewIfNeeded(); await mapDevice.evaluate(e=>e.focus({preventScroll:true}));
		await page.evaluate(() => __devTick()); assert(await active(mapDevice));
		await page.keyboard.press('Enter'); assert.match(await panel(page).locator('.nf-dv-kv').innerText(), /Не определено/);
		await panel(page).getByRole('button',{name:'Закрыть'}).click(); assert(await active(mapDevice));
		await page.getByRole('button',{name:'Список',exact:true}).click();
		assert(await page.locator('#nf-dv-map').isHidden());
		if (deep) {
			const catalog = page.locator('.nf-dv-catalog');
			assert(!await catalog.locator('input[type=text]').isVisible());
			await catalog.locator(':scope > summary').click(); assert(await catalog.locator('input[type=text]').isVisible());
			const guests = catalog.locator('.nf-dv-grp').filter({hasText:'Гости'});
			page.once('dialog', d=>d.dismiss());
			await guests.getByRole('button',{name:'Удалить группу'}).click();
			assert(!await page.evaluate(()=>__devicesTest.calls.some(c=>c[1]==='gdel')));
			page.once('dialog', d=>d.accept());
			await guests.getByRole('button',{name:'Удалить группу'}).click();
			await guests.waitFor({state:'detached'});
			assert(await page.evaluate(()=>__devicesTest.calls.some(c=>c[1]==='gdel' && c[2]==='Гости')));
		}
		assert.deepEqual(errors, []);
	} finally { await page.close(); }
}

// The router may reject a pause if the device has just been blocked elsewhere.
async function checkBlockMessages(browser) {
	const page = await browser.newPage();
	try {
		await start(page);
		await row(page,'00').click();
		const card = panel(page), pause = card.getByRole('button',{name:'Отключить на 1 час',exact:true});
		if (!await pause.isVisible()) await card.getByText('Доступ и расписание',{exact:true}).click();
		for (const [source, catalog, expected] of [
			['сначала снимите ручную блокировку', blockCatalog, '请先解除手动封锁'],
			['сначала снимите ручную блокировку', {}, 'сначала снимите ручную блокировку'],
			['Новая ошибка проверки', blockCatalog, 'Новая ошибка проверки']
		]) {
			await page.evaluate(([key,catalog]) => {
				window.__pauseError = key;
				window._ = text => catalog[text] || text;
			}, [source, catalog]);
			const n = await page.evaluate(() => __devicesTest.calls.filter(c=>c[1]==='pause').length);
			await pause.click();
			await page.waitForFunction(count => __devicesTest.calls.filter(c=>c[1]==='pause').length > count, n);
			const notice = card.locator('[role=status]');
			await notice.waitFor();
			const actual = await notice.textContent();
			assert.equal(actual,expected,'Status → Devices: backend pause error in the selected language');
		}
	} finally { await page.close(); }
}

async function checkServerSpeed(browser) {
	const context = await browser.newContext({ viewport:{width:1280,height:800} });
	await context.route('http://devices.test/', r=>r.fulfill({ contentType:'text/html', body:'<!doctype html>' }));
	const key='nightfall-devices-live-total-v1';
	async function open(initial) {
		const p=await context.newPage(); await p.goto('http://devices.test/'); await start(p,false,initial);
		await row(p,'00').waitFor();
		return p;
	}
	const totalCurve = p=>p.locator('.nf-dv-live .nf-dv-spark path').nth(1);
	const status=p=>p.locator('.nf-dv-live-status');
	// At first opening after three minutes without a browser, the real backend
	// already has consecutive 15s rows including IPv6/other LAN clients.
	const rows=Array.from({length:12},(_,i)=>[9825+i*15,15,1250000+i*1000,1000000,0]);
	try {
		const p=await open({clientSpeed:{state:'ok',rows}});
		assert.equal(await p.locator('.nf-dv-live-time span').count(),4);
		assert.equal((await totalCurve(p).getAttribute('d')).match(/L/g).length,11);
		assert.match(await p.locator('.nf-dv-live').innerText(),/10 Мбит\/с[\s\S]*8,0 Мбит\/с/);
		assert.match(await p.locator('.nf-dv-live-scope').innerText(),/IPv4 и IPv6/);
		assert.match(await row(p,'00').locator('.nf-dv-traffic').innerText(),/6,0 Мбит\/с[\s\S]*4,0 Мбит\/с/);
		const before=await totalCurve(p).getAttribute('d');
		assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),null,'RAM history does not write browser storage');
		await row(p,'00').click();
		assert.match(await panel(p).locator('.nf-dv-spark path').nth(1).getAttribute('d'),/^M283\.3 [0-9.]+h-1$/,'aggregate history cannot become MAC history');
		await p.close();
		const q=await open({clientSpeed:{state:'ok',rows}});
		assert.equal(await totalCurve(q).getAttribute('d'),before,'server history available on reopening without browser cache');
		await q.evaluate(async()=>{
			const h=__devicesTest.history;
			h.clientSpeed={state:'ok',rows:h.clientSpeed.rows.filter((_,i)=>i!==6)};
			await __devTick();
		});
		assert.equal((await totalCurve(q).getAttribute('d')).match(/M/g).length,2,'even one missed server interval leaves a real gap');
		assert.equal(await status(q).innerText(),'Есть пропуски замеров');
		await q.evaluate(async()=>{__devicesTest.history.clientSpeed.state='partial';await __devTick();});
		assert.equal(await status(q).innerText(),'Ускорение может скрывать часть трафика');
		for(const state of ['gap','stale','disabled','unavailable']) {
			await q.evaluate(async state=>{__devicesTest.history.clientSpeed.state=state;await __devTick();},state);
			assert.match(await q.locator('.nf-dv-live').innerText(),/↓ —[\s\S]*↑ —/,'missing fresh sample must not become zero');
			assert.equal(await status(q).innerText(),'Нет данных');
		}
		await q.evaluate(async()=>{__devicesTest.history.clientSpeed={state:'ok',rows:[[9990,15,0,0,0]]};await __devTick();});
		assert.match(await q.locator('.nf-dv-live').innerText(),/↓ 0,0 Мбит\/с[\s\S]*↑ 0,0 Мбит\/с/,'confirmed idle sample is a true zero');
		assert.equal(await status(q).innerText(),'История накапливается');
		await q.evaluate(async()=>{__devicesTest.history.clientSpeed={state:'ok',rows:[[9990,15,100,100,0],[9990,15,100,100,0]]};await __devTick();});
		assert.equal(await totalCurve(q).getAttribute('d'),'','invalid server rows fail closed');
		await q.close();
	} finally { await context.close(); }
}

async function checkDevices(browser) {
	await checkBlockMessages(browser);
	await checkServerSpeed(browser);
	const replay = await browser.newPage({ timezoneId:'Pacific/Honolulu' });
	try {
		await start(replay);
		await row(replay,'00').click();
		const card = panel(replay), days = card.locator('.nf-dv-week > span');
		assert.equal(await days.count(),7);
		assert.match(await days.nth(5).innerText(),/1,0 МБ/);
		assert.match(await days.last().innerText(),/вт/i);
		const curve = card.locator('.nf-dv-spark path').nth(1);
		const before = await curve.getAttribute('d');
		assert(before);
		await replay.evaluate(async () => {
			const {devices,history}=__devicesTest;
			devices[0].online=false;devices[5].online=true;devices[5].ip=devices[0].ip;
			await __devTick();
			history.ts+=15;history.now+=15;await __devTick();
		});
		assert.match(await curve.getAttribute('d'),/^M258\.3 /,'old MAC retains its original point');
		await replay.keyboard.press('Escape');
		await row(replay,'05').click();
		assert.match(await curve.getAttribute('d'),/^M283\.3 [0-9.]+h-1$/,'the new MAC cannot inherit an earlier point');
		await replay.evaluate(async () => { __devicesTest.history.now+=200; await __devTick(); });
		assert.equal(await curve.getAttribute('d'),'','old samples expire even after a polling gap');
	} finally { await replay.close(); }
	const page = await browser.newPage();
	try {
		await page.evaluate(() => { window.failGroups = true; });
		await start(page);
		await row(page,'00').click();
		const details = panel(page).locator('details').first();
		await details.locator('summary').click();
		const save = details.getByRole('button', { name:'Сохранить' });
		assert(await save.isDisabled());
		assert.equal(await details.locator('select').last().inputValue(), 'Семья');
		await details.locator('input').fill('Новое имя');
		await page.evaluate(() => { window.failGroups = false; return __devTick(); });
		assert(await save.isEnabled());
		await save.click();
		assert.deepEqual(await page.evaluate(() => [__devicesTest.devices[0].name, __devicesTest.devices[0].group]), ['Новое имя', 'Семья']);
	} finally { await page.close(); }
	for (const width of [320,390,768,900,1280]) await run(browser, width, width===390 || width===1280);
	console.log('Status → Devices: 320/390/768/900/1280px, six themes, keyboard, refresh and mocked commands ('+(domMethods?'LuCI DOM':'DOM fixture')+') OK');
}
module.exports = checkDevices;
if (require.main === module) (async () => {
	const type = process.env.NF_TEST_BROWSER === 'webkit' ? webkit : chromium;
	const browser = await type.launch(process.env.NF_TEST_BROWSER_EXEC ? { executablePath:process.env.NF_TEST_BROWSER_EXEC } : {});
	try { await checkDevices(browser); } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
