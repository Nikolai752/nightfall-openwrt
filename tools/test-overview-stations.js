'use strict';
// Offline fixture of luci-mod-status/include/60_wifi + ui.Table (25.12). Exercise the
// real Overview initializer/observer, including a complete table replacement at poll.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const pkg = process.env.NF_TEST_STOCK_ASSETS || path.join(__dirname, '../luci-theme-nightfall/htdocs/luci-static');
const source = fs.readFileSync(path.join(pkg, 'resources/nightfall-overview.js'), 'utf8');
const css = fs.readFileSync(path.join(pkg, 'nightfall/cascade.css'), 'utf8');
const mobileCss = fs.readFileSync(path.join(pkg, 'nightfall/mobile.css'), 'utf8');
function install({ source, route, requested }) {
	window.L = { env: { dispatchpath: route.split('-'), requestpath: requested ? requested.split('-') : [] } };
	const dict = { Signal:'Сигнал', Host:'Хост', Interface:'Интерфейс', 'RX Rate':'Скорость приёма', 'TX Rate':'Скорость передачи', dBm:'дБм' };
	window._ = s => dict[s] || s;
	window.E = (tag, attrs, value) => {
		const el = document.createElement(tag);
		for (const [k,v] of Object.entries(attrs || {})) if (typeof v === 'function') el.addEventListener(k,v); else if (v !== undefined && v !== null) el.setAttribute(k,v);
		if (Array.isArray(value)) value.forEach(x => el.append(x instanceof Node ? x : String(x)));
		else if (value instanceof Node) el.append(value); else if (value != null) el.innerHTML = String(value);
		return el;
	};
	// This layout-only fixture has no WDS topology. Supply the newly used
	// read-only boundary explicitly instead of an empty fs mock.
	const fs = { exec: (file,args) => {
		if (file !== '/usr/libexec/nightfall-history' || args.join() !== 'wifi-wds') throw Error('Unexpected layout-test command');
		return Promise.resolve({code:0, stdout:JSON.stringify({ok:true,ports:[],members:[]}), stderr:''});
	} };
	const mod = new Function('baseclass','fs','rpc','NfQr',source)({ extend: v => v }, fs, { declare: () => () => Promise.resolve({}) }, {});
	mod.__init__();
	const mount = document.getElementById('stations');
	window.clicks = 0;
	window.drawStations = function({ signal=-48, readonly=false, empty=false, body=false, legacy=false, reverse=false } = {}) {
		const table = E('table', { class:'table assoclist', id:'wifi_assoclist_table' });
		const parent = body ? table.appendChild(E('tbody')) : table;
		const captions = ['Сеть','MAC-адрес','Хост','Сигнал / Шум','Скорость приёма / Скорость передачи'];
		if (!readonly) captions.push('');
		const hr = E('tr', { class:'tr table-titles' }, captions.map(t => E('th',{class:'th'},[t]))); parent.append(hr);
		const clients = [ ['Ноутбук','192.0.2.21','Дом 5 GHz',signal], ['Планшет','192.0.2.62','Дом 2.4 GHz',-67], ['Колонка','','Гости',-78], ['', '2001:db8::4','Лаборатория с очень длинным названием', null] ];
		if (reverse) clients.reverse();
		clients.forEach(([host,ip,ssid,dbm], n) => {
			if (empty) return;
			const tail = host === 'Ноутбук' ? '01' : host === 'Планшет' ? '02' : host ? '03' : '04';
			const net = E('span', { class:'ifacebadge', title:'Точка доступа '+ssid, 'data-ifname':'phy1-ap0','data-ssid':ssid }, [ E('img', { alt:'', style:'width:32px;height:32px' }), E('span', {}, [' Точка доступа «'+ssid+'»', E('small',{},[' (phy1-ap0)'])]) ]);
			if (host === 'Ноутбук') net.prepend(E('div',{class:'zonebadge'},['VLAN 10']));
			if (legacy) net.removeAttribute('data-ifname');
			const mac = '02:00:00:00:00:'+tail, ips = host === 'Ноутбук' ? ip+', 2001:db8::21' : ip;
			const sign = E('span',{class:'ifacebadge',title:'Сигнал: '+dbm+' дБм / Шум: -92 дБм','data-signal':dbm == null ? '' : dbm,'data-noise':-92},[E('img',{alt:''}),E('span',{},[dbm+'/−92 дБм'])]);
			const rates = E('span',{},[E('span',{},['72,2 Мбит/с, 20 МГц, HE-MCS 7']),E('br'),E('span',{},['864.8 Мбит/с, 80 МГц, HE-MCS 9'])]);
			const row = E('tr',{class:'tr cbi-rowstyle-'+(n%2+1)}), cells = [net,mac,host && ip ? E('span',{},[host+' ',E('span',{class:'hide-xs'},['('+ips+')'])]) : host || ip,sign,rates];
			if (!readonly) {
				const button=E('button',{class:'cbi-button cbi-button-remove',click:() => window.clicks++},['Отключить']);
				const combo = host === 'Колонка' ? E('div',{class:'cbi-dropdown',tabindex:'0'},[E('span',{},['Отключить'])]) : null;
				cells.push(host === 'Планшет' ? '-' : combo || button);
			}
			cells.forEach((v,i) => row.append(E('td',{class:'td'+(i===1?' hide-xs':''),'data-title':captions[i]},[v]))); parent.append(row);
		});
		if (empty) parent.append(E('tr',{class:'tr placeholder'},[E('td',{class:'td'},[E('em',{},['Нет данных'])])]));
		mount.replaceChildren(table);
	};
	window.drawStations();
}
module.exports = async function checkStations(browser) {
	const overview = 'admin-status-overview', wireless = 'admin-network-wireless';
	// LuCI can dispatch an explicit Overview, the default child of Status, or the
	// router home page to the same module. Nightfall's body is the *requested* URL.
	const routes = [[overview,overview], [overview,'admin-status'], [overview,''], [overview,null], [wireless,wireless]];
	for (const width of [1280,768,390,320]) for (const [route, requested] of routes) {
		const mobile=width<=768, ctx=await browser.newContext({viewport:{width,height:880},screen:{width,height:880},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
		try {
			const p=await ctx.newPage();
			const errors=[]; p.on('pageerror', e => errors.push(e.message));
			const bodyAttr = requested == null ? '' : ' data-page="'+requested+'"';
			await p.setContent('<!doctype html><html lang="ru"><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>'+css+'</style>'+(width<900?'<style>'+mobileCss+'</style>':'')+'</head><body'+bodyAttr+'><main><div id="view"><section class="cbi-section" id="sample"><div id="radio">radio0 · radio1</div><h3>Подключённые клиенты</h3><div id="stations"></div></section></div></main></body></html>');
			await p.evaluate(install,{source,route,requested});
			const table=p.locator('#wifi_assoclist_table'), first=table.locator('.nf-ac-row').first();
			if (route==='admin-network-wireless') {
				assert.equal(await table.locator('.nf-ac-row,.nf-ac-toggle,.nf-ac-head,.nf-host').count(),0,'no overview decorator on wireless settings');
				assert(await table.locator('.cbi-button').first().isVisible(),'stock disconnect remains visible');
				assert.equal(await table.locator('.ifacebadge[data-ifname]').count(),4); assert.equal(await table.locator('.nf-wds-badge').count(),0); assert.deepEqual(errors,[]); continue;
			}
			await first.waitFor(); assert.equal(await table.locator('.nf-ac-row').count(),4);
			assert.equal(await first.evaluate(el=>getComputedStyle(el).display),'grid', `${width}px data-page=${JSON.stringify(requested)}: decorated row must use CSS even via the LuCI firstchild route`);
			assert(!(await first.locator('.cbi-button').isVisible()), 'disconnect is hidden until details open');
			assert.match(await first.innerText(),/Ноутбук/); assert.match(await first.innerText(),/192\.0\.2\.21/);
			assert(!/HE-MCS|Отключить|VLAN|2001:/.test(await first.innerText()),'compact first paint');
			assert.match(await first.innerText(),/72,2\s+Мбит/); assert.match(await first.innerText(),/-48\s+дБм/);
			assert.equal((await table.locator('.nf-ac-row').last().locator('.nf-ac-reading').innerText()).trim(),'—','no zero made into excellent RSSI');
			assert.equal(await table.locator('.nf-ac-facts').count(),0,'no hidden details constructed for closed clients');
			assert.equal(await table.locator('.nf-wds-badge').count(),0,'empty topology preserves existing rows');
			const rowHeight=await first.evaluate(e=>e.getBoundingClientRect().height);
			for (const [style,dark,tone] of [['fluent',false,''],['fluent',true,''],['mac',false,''],['mac',true,''],['glass',false,'light'],['glass',true,'dark']]) {
				await p.evaluate(([style,dark,tone])=>{const h=document.documentElement; h.setAttribute('data-darkmode',dark); h.setAttribute('data-nf-style',style); h.setAttribute('data-nf-glass',style==='glass'?'on':'off'); h.setAttribute('data-nf-gtone',tone); },[style,dark,tone]);
				const metrics=await first.evaluate(r=>{const b=r.getBoundingClientRect(),t=r.closest('table');return { h:b.height, sw:t.scrollWidth-t.clientWidth, page:document.documentElement.scrollWidth-innerWidth, overlap:r.children[2].getBoundingClientRect().right>r.children[3].getBoundingClientRect().left+1 };});
				assert(metrics.h<=(width<=700?106:65),`${width}/${style}: tall row ${JSON.stringify(metrics)}`); assert(metrics.sw<=2 && metrics.page<=2 && !metrics.overlap,`${width}/${style} overflow ${JSON.stringify(metrics)}`);
			}
			if (process.env.NF_STATION_PREVIEW && [1280,390].includes(width)) await p.locator('#sample').screenshot({path:process.env.NF_STATION_PREVIEW+'-'+width+'.png'});
			if (width===1280) {
				// applyColumns intentionally clears inline width when repacking the
				// real Overview grid. Give this container-query fixture a stable
				// width independent of that writer, and explicitly exercise resize.
				const normalWidth=await p.locator('#sample').evaluate(el=>el.getBoundingClientRect().width);
				const narrow=await p.addStyleTag({content:'html #view #sample{width:360px!important;max-width:360px!important;box-sizing:border-box}'});
				try {
					await p.evaluate(()=>window.dispatchEvent(new Event('resize')));
					assert(Math.abs(await p.locator('#sample').evaluate(el=>el.getBoundingClientRect().width)-360)<1,'card fixture must actually be 360 px');
					assert(!(await table.locator('.nf-ac-head').isVisible()),'personalized narrow card responds to card width on desktop');
					assert(await table.evaluate(el=>el.scrollWidth-el.clientWidth<=2));
				} finally { await narrow.evaluate(el=>el.remove()); await narrow.dispose(); }
				await p.evaluate(()=>window.dispatchEvent(new Event('resize')));
				assert(Math.abs(await p.locator('#sample').evaluate(el=>el.getBoundingClientRect().width)-normalWidth)<2,'normal fixture width restored');
			}
			if (width===768 && requested===overview) {
				// Tablet CSS also gives the stock table's header cells mobile field labels.
				// An extra, unwrapped Cyrillic rate label used to leak 5+ px and duplicate PHY.
				await p.locator('#stations').evaluate(el=>el.style.width='625px');
				const head = await table.locator('.nf-ac-head > :nth-child(5)').evaluate(el=>({
					label:getComputedStyle(el,'::before').content, overflow:el.closest('table').scrollWidth-el.closest('table').clientWidth
				}));
				assert(head.label==='none' && head.overflow<=2, 'tablet header must not inherit mobile field labels: '+JSON.stringify(head));
				await p.locator('#stations').evaluate(el=>el.style.width='');
			}
			const combo=table.locator('.nf-ac-row').nth(2);
			await combo.locator('.nf-ac-toggle').click(); assert(await combo.locator('.cbi-dropdown').isVisible(),'preserve original LuCI ComboButton too');
			await combo.locator('.nf-ac-toggle').click(); assert(!(await combo.locator('.cbi-dropdown').isVisible()));
			const toggle=first.locator('.nf-ac-toggle'); await toggle.focus(); await toggle.press('Enter');
			assert.equal(await toggle.getAttribute('aria-expanded'),'true'); assert.match(await first.innerText(),/HE-MCS\s+9/);
			for (const s of ['02:00:00:00:00:01','VLAN 10','2001:db8::21','phy1-ap0','-92']) assert((await first.innerText()).includes(s));
			assert.equal(await p.evaluate(()=>clicks),0); assert(await first.locator('.cbi-button').isVisible());
			const opened = await first.evaluate(row=>{
				const details=row.querySelector('.nf-ac-facts').getBoundingClientRect(), box=row.getBoundingClientRect(), action=row.querySelector('.cbi-button').getBoundingClientRect();
				return { row:box.width, width:details.width, actionAfterDetails:action.top>=details.bottom-1, actionInRow:action.right<=box.right+1 && action.left>=box.left-1 };
			});
			assert(opened.width>=opened.row-32 && opened.actionAfterDetails && opened.actionInRow, `${width}px: details span the row and include the action below ${JSON.stringify(opened)}`);
			await p.evaluate(()=>drawStations({signal:-73,body:true,reverse:true}));
			const fresh=table.locator('.nf-ac-row').filter({has: p.getByRole('button',{name:'Подробнее · Ноутбук'})}), control=fresh.locator('.nf-ac-toggle'); await fresh.waitFor();
			assert.equal(await control.getAttribute('aria-expanded'),'true','disclosure survives poll and reordering');
			assert.match(await fresh.innerText(),/-73/); assert(await control.evaluate(b=>b===document.activeElement),'keyboard focus survives poll');
			await fresh.locator('.cbi-button').click(); assert.equal(await p.evaluate(()=>clicks),1,'original action');
			await control.click(); assert.equal(await control.getAttribute('aria-expanded'),'false'); assert(!(await fresh.locator('.cbi-button').isVisible()));
			assert((await fresh.evaluate(r=>r.getBoundingClientRect().height))<=rowHeight+2,'no retained expanded min-height');
			await p.evaluate(()=>drawStations({readonly:true})); await first.waitFor(); await first.locator('.nf-ac-toggle').click();
			assert.equal(await first.locator('.cbi-button').count(),0,'readonly stays readonly');
			await p.evaluate(()=>drawStations({empty:true})); assert(await table.locator('em').isVisible());
			await p.evaluate(()=>drawStations({legacy:true})); assert.equal(await table.locator('.nf-ac-row').count(),0,'do not compact unknown fields');
			assert.equal(await p.locator('#radio').innerText(),'radio0 · radio1'); assert.deepEqual(errors,[]);
			console.log('stock Overview stations: '+width+'px (data-page '+JSON.stringify(requested)+'), closed row '+rowHeight+'px; keyboard, polling, readonly and six themes passed');
		} finally { await ctx.close(); }
	}
};
if (require.main === module) (async()=>{const browser=await require('playwright')[process.env.NF_ENGINE || 'chromium'].launch(); try {await module.exports(browser);} finally {await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
