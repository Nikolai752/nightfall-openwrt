// Feed a deterministic association/neighbour snapshot to the real monitor view.
// No router is contacted; the restart confirmation is deliberately cancelled.
const assert = require('assert');
const path = require('path');
const mac = n => '02:00:00:00:00:' + n;
function wifiHistoryFixture(args, now) {
	if (args[0] === 'wifi' && !args[1])
		return { now,
			events: [[now - 120, mac('10'), 'leave', 'phy0-ap0'], [now - 60, mac('10'), 'join', 'phy0-ap0']],
			rows: [[now - 60, mac('10'), -56, 'phy0-ap0']] };
	if (args[0] !== 'wifi' || !args[1] || !args[1].startsWith('02:00:00:00:00:')) return null;
	if (args[1] === mac('10')) {
		const base = Math.floor((now - 8000) / 300) * 300 + 60;
		const samples = [[base,-30,'a'], [base+300,-28,'a'], [base+900,-42,'a'],
			[now-480,-30,'a'], [now-420,-28,'a'], [now-360,-34,'b'], [now-300,-33,'b'],
			[now-60,-34,'b'], [now-20,null,'b'], [now,0,'b']];
		return { now, info: { step: '15' }, events: [[now-320,args[1],'join','b']],
			rows: samples.reverse().map(([ts,v,radio]) => [ts,args[1],v,radio]) };
	}
	return { now, events: [], rows: args[1] === mac('30') ? [[now - 60, args[1], -103, 'b']] : [] };
}
// Enter through the actual tab, with no background tick and no prepared WDS
// state. Only the read-only router command is mocked, at its normal boundary.
async function checkNativeWdsEntry(p, vn) {
	const snap = {ok:true, ports:[['phy1-ap0.sta7','phy1-ap0','',5220]],
		members:[['phy1-ap0.sta7',mac('66'),'192.0.2.66','REACHABLE'],
			['phy1-ap0.sta7',mac('66'),'2001:db8::66','STALE']]};
	await p.evaluate(() => {
		const saved = window.__exec, state = window.__mod._state;
		const f = window.__wdsReadTest = { saved, requests:0, wifi:state.wifi, fail:false };
		state.wifi = null; // independent of a slow/unavailable direct association list
		window.__exec = (file,args) => {
			if (!file.endsWith('/nightfall-history') || args[0] !== 'wifi-wds') return saved(file,args);
			f.requests++;
			if (f.fail) return Promise.resolve('bad response');
			return new Promise(resolve => { f.release = data => resolve(JSON.stringify(data)); });
		};
	});
	const tab = k => p.locator('.nfm-ti[data-ic="'+k+'"]');
	try {
		const target = vn==='desktop' ? p.locator('.nfm-clients-table tr[data-mac="'+mac('66')+'"]') :
			p.locator('.nfm-wifi-list button[data-mac="'+mac('66')+'"]');
		await tab('wifi').click();
		// The ordinary polling callback is NOT run during this check.
		await p.waitForFunction(() => window.__wdsReadTest.requests === 1, null, {timeout:3000});
		await tab('overview').click(); await tab('wifi').click();
		assert.equal(await p.evaluate(() => window.__wdsReadTest.requests),1,'coalesce entry with in-flight read');
		await p.evaluate(data => window.__wdsReadTest.release(data),snap);
		await target.waitFor({state:'visible', timeout:3000});
		if(vn==='desktop') {
			const cells=target.locator('td');
			assert.equal((await cells.nth(1).innerText()).trim(),'За WDS-мостом','no repeated connection label');
			assert.equal((await cells.nth(2).innerText()).trim(),'—','no invented client signal');
			assert.equal((await cells.nth(5).innerText()).trim(),'Доступен','short status');
		}
		await target.click();
		await p.locator('#mock-modal').getByText(/192[.]0[.]2[.]66, 2001:db8::66/).waitFor();
		await p.locator('#mock-modal').getByText('Сигнал самого клиента здесь не измеряется.').waitFor();
		await p.locator('#mock-modal').getByRole('button',{name:'Закрыть'}).click();
		await tab('overview').click(); await tab('wifi').click();
		assert.equal(await p.evaluate(() => window.__wdsReadTest.requests),1,'reuse the recent snapshot');
		await p.evaluate(() => { window.__wdsReadTest.fail=true; window.__mod._state.at.nativeWds-=11000; });
		await tab('overview').click(); await tab('wifi').click();
		await target.waitFor({state:'detached',timeout:3000});
		assert.equal(await p.evaluate(() => window.__wdsReadTest.requests),2,'drop stale evidence on a failed new read');
	} finally {
		await tab('overview').click();
		await p.evaluate(() => {
			const f=window.__wdsReadTest, s=window.__mod._state;
			window.__exec=f.saved; s.wifi=f.wifi; delete s.at.nativeWds; delete window.__wdsReadTest;
		});
	}
}
async function checkSignalChart(p, vn, out) {
	const plot = p.locator('#mock-modal .nfm-wd-chart'), slider = plot.getByRole('slider');
	await slider.waitFor(); assert.equal(await slider.getAttribute('aria-valuemax'),'8');
	const metrics = await plot.evaluate(el => {
		const trace=el.querySelector('.nfm-wd-trace'), pts=el.querySelector('.nfm-wd-points');
		return { cmds:trace.getAttribute('d').match(/[ML]/g).join(''), pts:(pts.getAttribute('d').match(/M/g)||[]).length,
			ys: Array.from(trace.getAttribute('d').matchAll(/[ML][\d.]+ ([\d.]+)/g),m=>Number(m[1])),
			labels:Array.from(el.querySelectorAll('.nfm-wd-axis span'),s=>Number(s.textContent)),
			overHeight:el.querySelector('.nfm-wd-canvas').clientHeight-el.querySelector('.nfm-wd-plot').clientHeight, overflow:el.scrollWidth-el.clientWidth, marker:parseFloat(el.querySelector('.nfm-wd-marker').style.left) };
	});
	assert.equal(metrics.cmds,'MLMMLMMM','coarse adjacent points connect, missing buckets, roams, joins and missing raw samples break');
	assert.equal(metrics.pts,8,'even isolated points are drawn');
	assert(metrics.labels[0]>-28 && metrics.labels.at(-1)<-42,'scale includes both extremes with space');
	assert(Math.abs(metrics.ys[0]-metrics.ys[1])>=2,'-28 must not be clipped to -30');
	assert(metrics.marker<98 && metrics.marker>90,'stale final sample is not drawn at now');
	assert(metrics.overHeight<=1 && metrics.overflow<=1 && (await plot.locator('.nfm-wd-times span').last().innerText())!=='сейчас');
	assert((await slider.getAttribute('aria-valuetext')).includes('Последний замер'));
	await slider.focus(); await slider.press('Home');
	assert((await slider.getAttribute('aria-valuetext')).includes('Среднее за 5 минут'));
	await slider.press('ArrowRight'); assert((await slider.getAttribute('aria-valuetext')).includes('-28 дБм'));
	await slider.press('End'); assert((await slider.getAttribute('aria-valuetext')).includes('-34 дБм'));
	const b=await slider.boundingBox();
	if(vn==='desktop') await p.mouse.click(b.x+5,b.y+b.height/2);
	else { await slider.scrollIntoViewIfNeeded(); const a=await slider.boundingBox(); await p.touchscreen.tap(a.x+5,a.y+a.height/2); }
	assert.equal(await slider.getAttribute('aria-valuenow'),'1','tap selects actual earlier point');
	await slider.press('End');
	if(vn==='mobile' && process.env.NF_WIFI_ONLY) await plot.screenshot({path:path.join(out,'monitor-device-wifi-signal.png')});
}
async function checkWifiClients(p, vn, vp, out) {
	// A render error is caught by the collector and shown in the status pill.
	// An empty history would skip the quality table entirely.
	for (const tab of [ 'hist', 'wifi' ]) {
		await p.evaluate(k => document.querySelector('.nfm-ti[data-ic="' + k + '"]').click(), tab);
		await p.evaluate(() => window.__runMonitorTick());
		assert.doesNotMatch(await p.locator('.nfm-top .nfm-pill').first().textContent(), /нет данных|is not defined/);
		assert.match(await p.locator('.nfm-wq').textContent(), /-56 дБм/);
	}
	const list = p.locator('.nfm-wifi-list'), table = p.locator('.nfm-clients-table');
	const button = n => list.locator('button[data-mac="' + mac(n) + '"]');
	const direct = button('10'), bridge = button('30'), viaIp = button('41'), stale = button('42');
	const short = text => text.replace(/\s+/gu, ' ').trim();
	const fixture = {
		wifi: [ { mac: mac('10'), ssid: '5 GHz', band: '5g', signal: -56, tx: { rate: 390000 }, rx: { rate: 6000 }, connected_time: 125 },
			{ mac: mac('30'), ssid: 'Home Lab', band: '5g', signal: -74, rx: { rate: 1201000 }, tx: null, connected_time: 42 },
			{ mac: mac('50'), ssid: '2.4 GHz', band: '2g', signal: null } ],
		leases: [ [ '192.0.2.10', mac('10'), 'Телефон' ], [ '192.0.2.30', mac('31'), 'RE3000' ],
			[ '192.0.2.41', mac('41'), '*' ], [ '192.0.2.42', mac('42'), 'Планшет' ], [ '192.0.2.50', mac('50'), 'Датчик' ] ],
		neigh: [ [ '192.0.2.30', mac('30'), 'REACHABLE' ], [ '192.0.2.41', mac('30'), 'REACHABLE' ], [ '192.0.2.42', mac('30'), 'STALE' ] ]
	};
	await p.evaluate(f => {
		const s = window.__mod._state;
		window.__beforeWifiFixture = { wifi: s.wifi, devs: s.devs };
		s.wifi = f.wifi; s.devs = Object.assign({}, s.devs, { leases: f.leases, neigh: f.neigh });
		document.querySelector('.nfm-ti[data-ic="wifi"]').click();
	}, fixture);
	const compact = async () => {
		assert(await list.isVisible() && !await table.isVisible(), 'mobile list must replace the table');
		assert.strictEqual(await list.getByRole('button').count(), 5);
		assert.strictEqual(await p.locator('[data-nfm-wifi] .nfm-shortcuts:visible').count(), 0);
		const text = short(await direct.innerText());
		assert(text.includes('Телефон') && text.includes('-56 дБм') && text.includes('5 ГГц') && text.includes('Линк ↓390 / ↑6 Мбит/с'), text);
		assert(!text.includes('5 GHz') && !text.includes('MAC') && !text.includes('2 мин'), text);
		assert((await bridge.innerText()).includes('Home Lab') && (await bridge.innerText()).includes('↑1'), 'named SSID and one available rate must survive');
		assert(!(await bridge.innerText()).includes('↓'), 'missing TX rate must not get a placeholder');
		assert.strictEqual(short(await viaIp.innerText()), '192.0.2.41 Доступен Через RE3000');
		assert.strictEqual(short(await stale.innerText()), 'Планшет Не подтверждён Через RE3000');
		assert.strictEqual(short(await button('50').innerText()), 'Датчик 2,4 ГГц');
		assert.strictEqual(await viaIp.locator('.nfm-sig').count(), 0);
		const geometry = await list.evaluate(el => {
			const rows = Array.from(el.querySelectorAll('button')), signals = rows.map(r => r.querySelector('.nfm-wifi-level')).filter(Boolean);
			return { heights: rows.map(r => r.getBoundingClientRect().height), overflow: rows.some(r => r.scrollWidth > r.clientWidth + 1),
				right: signals.map(el => el.getBoundingClientRect().right), secondLine: rows.every(r => r.querySelector('.nfm-wifi-meta').getBoundingClientRect().top >= r.querySelector('.nfm-wifi-name').getBoundingClientRect().bottom - 1) };
		});
		assert(geometry.heights.every(h => h >= 44 && h < 76) && !geometry.overflow && geometry.secondLine &&
			Math.max(...geometry.right) - Math.min(...geometry.right) <= 1, JSON.stringify(geometry));
	};
	try {

		if (vn === 'desktop') {
			assert(await table.isVisible() && !await list.isVisible());
			assert.strictEqual(await table.locator('thead th:visible').count(), 6);
			const row = table.getByRole('button', { name: /Телефон/ });
			assert((await row.innerText()).includes('2 мин'));
			assert.strictEqual(await p.locator('[data-nfm-wifi] .nfm-shortcuts button:visible').count(), 1);
			await row.focus();
			await p.evaluate(() => document.querySelector('.nfm-ti[data-ic="wifi"]').click());
			assert(await row.evaluate(el => el === document.activeElement), 'desktop refresh moved keyboard focus');
			await row.press('Enter'); await checkSignalChart(p, vn, out);
			assert((await p.locator('#mock-modal .nfm-wifi-facts').innerText()).includes(mac('10')));
			await p.getByRole('button', { name: 'Закрыть', exact: true }).click();
			await p.setViewportSize({ width: 768, height: 1024 });
			await compact(); // Resizing must not require another polling tick.
			await p.setViewportSize(vp);
		} else {
			await compact();
			const attrs = await p.evaluate(() => [ 'data-nf-style','data-nf-glass','data-nf-gtone','data-darkmode' ].map(k => [k,document.documentElement.getAttribute(k)]));
			try {
				for (const tone of [ 'light', 'dark' ]) {
					await p.evaluate(t => {
						const root = document.documentElement;
						root.setAttribute('data-nf-style', 'glass'); root.setAttribute('data-nf-glass', 'on'); root.setAttribute('data-nf-gtone', t);
						if (t === 'dark') root.setAttribute('data-darkmode', 'true'); else root.removeAttribute('data-darkmode');
					}, tone);
					await compact();
					if (vn === 'mobile') await p.locator('[data-nfm-wifi] .nfm-card').first().screenshot({ path: path.join(out, 'monitor-wifi-clients-' + tone + '.png') });
				}
			} finally {
				await p.evaluate(attrs => { for (const [k,v] of attrs) { if (v == null) document.documentElement.removeAttribute(k); else document.documentElement.setAttribute(k, v); } }, attrs);
			}
			await direct.focus();
			await p.evaluate(() => document.querySelector('.nfm-ti[data-ic="wifi"]').click());
			assert(await direct.evaluate(el => el === document.activeElement), 'refresh moved keyboard focus');
			await direct.press('Enter');
			const modal = p.locator('#mock-modal');
			await checkSignalChart(p, vn, out);
			const facts = await modal.locator('.nfm-wifi-facts').innerText();
			assert(facts.includes(mac('10')) && facts.includes('В сети: 2 мин') && facts.includes('↓390 / ↑6'), facts);
			await modal.getByRole('button', { name: 'Закрыть' }).click();
			await button('50').click(); await modal.getByText('История сигнала копится', { exact: false }).waitFor();
			await modal.getByRole('button', { name: 'Закрыть' }).click();
			await viaIp.click();
			assert.equal(await modal.getByRole('slider').getAttribute('aria-valuemax'),'1');
			assert((await modal.getByRole('slider').getAttribute('aria-valuetext')).includes('-103 дБм'));
			assert((await modal.innerText()).includes('Сигнал ретранслятора: ' + mac('30')), 'proxy graph must identify the upstream station');
			const close = modal.getByRole('button', { name: 'Закрыть' });
			const footer = await close.evaluate(el => { const r = el.getBoundingClientRect(); return { t:r.top, b:r.bottom, h:innerHeight }; });
			assert(footer.t >= -1 && footer.b <= footer.h + 1, 'Wi-Fi close button outside mobile viewport: ' + JSON.stringify(footer));
			await close.click();
			await p.locator('.nfm-quick-trigger').click();
			assert.strictEqual(await p.getByRole('button', { name: 'Перезапустить Wi-Fi', exact: true }).count(), 1);
			await p.getByRole('button', { name: 'Перезапустить Wi-Fi', exact: true }).click();
			await modal.getByText('Беспроводные клиенты ненадолго отключатся.').waitFor();
			await modal.getByRole('button', { name: 'Отмена' }).click();

			await p.evaluate(() => {
				const s = window.__mod._state; s.devs.leases = s.devs.leases.filter(l => l[0] !== '192.0.2.30');
				document.querySelector('.nfm-ti[data-ic="wifi"]').click();
			});
			assert.strictEqual(short(await viaIp.innerText()), '192.0.2.41 Доступен За ретранслятором', 'no guessed bridge name');
			for (const empty of [ [], null ]) {
				await p.evaluate(value => { window.__mod._state.wifi = value; document.querySelector('.nfm-ti[data-ic="wifi"]').click(); }, empty);
				assert.strictEqual(await list.getByRole('button').count(), 0);
				assert((await list.innerText()).includes(empty ? 'клиентов нет' : 'недоступны'));
			}
		}
	} finally {
		await p.evaluate(() => { Object.assign(window.__mod._state, window.__beforeWifiFixture); delete window.__beforeWifiFixture; document.querySelector('.nfm-ti[data-ic="wifi"]').click(); });
	}
}
module.exports = { checkWifiClients, checkNativeWdsEntry, wifiHistoryFixture };
