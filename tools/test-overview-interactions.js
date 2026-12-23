'use strict';
// Run from smoke-overview on its real LuCI page. Only the RPC/history boundary and the poll clock are faked.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { installHistoryFixture, checkHistory } = require('./test-overview-wifi-history');
module.exports = async function checkOverviewData(page, boot, mobile) {
	const traffic = fs.readFileSync(path.join(__dirname, '../luci-app-nightfall-monitor/htdocs/luci-static/resources/nightfall-monitor-traffic.js'), 'utf8');
	await page.goto('http://t.local/page');
	await page.evaluate(installHistoryFixture);
	// Optional compatibility run against an installed/upstream LuCI rpc.js; normal CI is offline.
	if (process.env.NF_TEST_LUCI_RPC_JS) await page.evaluate(source => {
		const rpc = new Function('baseclass', 'L', '_', source)({ extend: v => v }, {
			env: {}, url: () => '', isObject: v => v != null && typeof v === 'object',
			raise: (type, msg) => { throw Error(msg); }
		}, v => v);
		window.__parseLuciReply = (spec, frame) => new Promise((resolve, reject) =>
			rpc.handleCallReply(Object.assign({}, spec, { resolve, reject, raise: spec.reject }), frame));
	}, fs.readFileSync(process.env.NF_TEST_LUCI_RPC_JS, 'utf8'));
	await page.evaluate(source => {
		localStorage.clear();
		document.documentElement.setAttribute('data-nf-hide', '');
		const api = new Function('baseclass', '_', source)({ extend: v => v }, v => v);
		const relay = '02:00:00:00:00:01', child = '02:00:00:00:00:02', timers = [];
		const origInterval = window.setInterval.bind(window);
		window.setInterval = (fn, ms, ...args) => {
			if (ms === 8000) { timers.push(fn); return -timers.length; }
			return origInterval(fn, ms, ...args);
		};
		const exec = window.__exec;
		window.__exec = async (c, a) => {
			if (c.endsWith('/nightfall-history') && a[0] === 'wifi-wds') return JSON.stringify(window.__wdsFixture || {ok:true,ports:[],members:[]});
			if (c.endsWith('/nightfall-history') && a[0] === 'devices') return JSON.stringify({
				neigh: [['192.0.2.2', relay, 'REACHABLE'], ['192.0.2.1', relay, 'REACHABLE']],
				leases: [['192.0.2.2', child, 'Tablet'], ['2001:db8::2', child, 'Tablet'], ['192.0.2.1', '02:00:00:00:00:11', 'RE3000']],
				day: [['192.0.2.2', 9 * 1048576, 3 * 1048576]]
			});
			if (c.endsWith('/nightfall-history') && a[0] === 'traffic') return JSON.stringify({
				today: '20240301', rows: [['20240229', 2097152, 1024], ['20240301', 1048576, 2048]]
			});
			return exec(c, a);
		};
		const fixture = window.__overviewFixture = {
			mode: 'ok', poll: () => Promise.all(timers.map(fn => fn())),
			module: name => name === 'nightfall-monitor-traffic' ? { monitorBuildWifiDisplayRows(...args) {
				if (fixture.mode === 'names-fail') throw Error('optional identity history unavailable');
				return api.monitorBuildWifiDisplayRows(...args);
			} } : { identify: () => null },
			irrelevant: [],
			async rpc(spec, dev) {
				// LuCI unwraps JSON-RPC result [ubus status, payload], then applies expect's type check.
				let payload, status = 0;
				const mode = fixture.mode, ap0 = 'phy0-ap0', ap1 = 'phy1-ap0';
				if (spec.method === 'status') {
					if (['fallback', 'no-radio', 'discovery-denied'].includes(mode)) status = 6;
					else if (mode === 'stale' || mode === 'stale-mixed') payload = { radio0: { up: true, interfaces:
						(mode === 'stale' ? ['gone0'] : ['gone0', ap1]).map(ifname => ({ ifname, config: { mode: 'ap' } })) } };
					else {
						const iface = (ifname, cfg = {}) => ({ ifname, config: Object.assign({ mode: 'ap', ssid: 'Lab' }, cfg) });
						payload = { radio0: { up: true, config: { band: '2g' }, interfaces: [iface(ap0), iface(ap0), iface('phy0-sta0', { mode: 'sta' }), iface('disabled', { disabled: '1' })] },
							radio1: { up: true, config: { band: '5g' }, interfaces: [iface(ap1)] },
							radio2: { up: false, interfaces: [iface('down-guest')] } };
					}
				} else if (spec.method === 'devices') {
					if (['discovery-denied', 'status-only', 'mixed-device-denied'].includes(mode)) status = 6;
					else payload = { devices: mode === 'no-radio' ? [] : [ap1, ap0, ap0] };
				}
				else if (spec.method === 'assoclist') {
					if (dev !== ap0 && dev !== ap1 && dev !== 'gone0') fixture.irrelevant.push(dev);
					if (dev === ap0 && mode === 'hold')
						await new Promise(resolve => { fixture.release = resolve; });
					if (dev === 'gone0' || mode === 'denied' || dev === ap1 && ['mixed', 'mixed-empty', 'mixed-device-denied'].includes(mode)) status = 6;
					else if (mode === 'invalid' || dev === ap1 && mode === 'mixed-invalid') payload = {};
					else payload = { results: dev !== ap0 || ['empty', 'mixed-empty'].includes(mode) ? [] : [{ mac: relay, signal: fixture.signal ?? -64 }] };
				} else if (spec.method === 'info') payload = { mode: 'Master', ssid: 'Lab', frequency: 5180 };
				else payload = {};
				const frame = { jsonrpc: '2.0', result: status ? [status] : [0, payload] };
				if (window.__parseLuciReply) return window.__parseLuciReply(spec, frame);
				if (spec.reject && frame.result[0] !== 0) throw Error('ubus ' + frame.result[0]);
				let value = frame.result.length > 1 ? frame.result[1] : frame.result[0];
				if (spec.expect) {
					const [field, fallback] = Object.entries(spec.expect)[0];
					if (field) value = value?.[field];
					if (value == null || Object.prototype.toString.call(value) !== Object.prototype.toString.call(fallback)) value = fallback;
				}
				return value;
			}
		};
	}, traffic);
	await page.addScriptTag({ content: boot });
	const card = page.locator('#view .nf-wifi'), detail = card.locator('.nf-wifi-detail-trigger').first();
	const toggle = card.locator('.nf-wifi-name-toggle'), cli = page.locator('[data-tile="cli"]');
	const day = page.locator('[data-tile="day"]'), msg = 'Не удалось получить данные Wi‑Fi', partial = 'Данные не со всех интерфейсов Wi‑Fi';
	const poll = mode => page.evaluate(async m => {
		if (m) window.__overviewFixture.mode = m;
		await window.__overviewFixture.poll();
	}, mode);
	const refreshTiles = () => page.evaluate(() => { // A tile-preference change refreshes counters immediately.
		const root = document.documentElement;
		root.setAttribute('data-nf-hide', root.getAttribute('data-nf-hide') === '' ? ' ' : '');
	});
	await toggle.waitFor({ state: 'visible' });
	await checkHistory(page, card, mobile);
	// Use the real history RPC boundary, Wi-Fi renderer, group toggle and device modal.
	await page.evaluate(() => {
		const now=Date.now.bind(Date); window.__wdsOffset=6000; Date.now=()=>now()+window.__wdsOffset;
		window.__wdsFixture={ok:true,ports:[['phy1-ap0.sta7','phy1-ap0','',5220]],
			members:[['phy1-ap0.sta7','02:00:00:00:00:66','192.0.2.66','REACHABLE'],
				['phy1-ap0.sta7','02:00:00:00:00:66','2001:db8::66','STALE']]};
		document.activeElement.blur();
	});
	await poll('ok');
	const wdsToggle = card.getByRole('button',{name:/WDS · phy1-ap0.sta7/}).last();
	const wdsRow = card.locator('.nf-sta-w.nf-relay').filter({hasText:'192.0.2.66'});
	await wdsRow.waitFor(); await wdsToggle.click(); await wdsRow.waitFor({state:'hidden'});
	await wdsToggle.click(); await wdsRow.getByRole('button').click();
	const wdsDialog=page.locator('.nf-w-detail');
	await wdsDialog.getByText('192.0.2.66 · 2001:db8::66',{exact:true}).waitFor();
	assert(!/дБм/.test(await wdsDialog.locator('.nf-sta-d').innerText()), 'no downstream signal is inferred');
	await wdsDialog.locator('.nf-dlg-x').click();
	await page.evaluate(() => {window.__wdsFixture=null;window.__wdsOffset+=6000;document.activeElement.blur();});
	await poll('ok');

	if (mobile) return;
	await day.locator('.nf-tile-v').filter({ hasText: /1[.,]00\s*МБ/ }).waitFor();
	await day.click();
	const days = page.locator('.nf-dlg-day .nf-info-row');
	assert.match(await days.nth(0).textContent(), /Сегодня.*1[.,]00\s*МБ/);
	assert.match(await days.nth(1).textContent(), /Вчера.*2[.,]00\s*МБ/);
	assert.match(await days.nth(4).textContent(), /1\s+мар/); // Midnight UTC displayed on a browser west of UTC must still be March 1.
	assert.match(await days.nth(5).textContent(), /29\s+фев/);
	await page.locator('.nf-dlg-x').click();
	await page.locator('.nf-dlg-day').waitFor({ state: 'detached' });

	await card.locator(':scope > .cbi-title').focus();
	await page.keyboard.press('Tab');
	assert.ok(await detail.evaluate(e => e === document.activeElement));
	await poll();
	assert.ok(await detail.evaluate(e => e === document.activeElement));
	await page.keyboard.press('Tab');
	assert.ok(await toggle.evaluate(e => e === document.activeElement));
	await toggle.press('Enter');
	assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
	await poll();
	assert.ok(await toggle.evaluate(e => e === document.activeElement));
	await card.locator(':scope > .cbi-title').focus();
	// Start a poll, then focus/open the device details before it finishes.
	await page.evaluate(() => { const f = window.__overviewFixture; f.mode = 'hold'; f.pending = f.poll(); });
	await page.waitForFunction(() => typeof window.__overviewFixture.release === 'function');
	await detail.focus();
	await detail.press('Enter');
	const modal = page.locator('.nf-w-detail');
	await modal.waitFor({ state: 'visible' });
	await page.evaluate(() => { const f = window.__overviewFixture; f.mode = 'invalid'; f.release(); return f.pending; });
	await modal.locator('.nf-dlg-x').press('Escape');
	assert.ok(await detail.evaluate(e => e === document.activeElement && e.isConnected));
	await card.locator(':scope > .cbi-title').focus();

	for (const [mode, title, count, infoText, tileNote] of [
		['mixed', 'Tablet', '2', 'Tablet', partial], ['mixed-invalid', 'Tablet', '2', 'Tablet', partial],
		['mixed-empty', partial, '–', partial, partial], ['mixed-device-denied', 'Tablet', '2', 'Tablet', partial],
		['denied', msg, '–', msg, msg], ['invalid', msg, '–', msg, msg], ['discovery-denied', msg, '–', msg, msg],
		['empty', 'ни одно устройство', '0', 'никто не подключён'],
		['no-radio', 'Wi‑Fi не найден', '0', 'никто не подключён'],
		['fallback', 'Tablet', '2', 'Tablet'], ['status-only', 'Tablet', '2', 'Tablet'],
		['stale', 'Tablet', '2', 'Tablet'], ['stale-mixed', 'Tablet', '2', 'Tablet'],
		['names-fail', '02:00:00:00:00:01', '1', '02:00:00:00:00:01'], ['ok', 'Tablet', '2', 'Tablet']
	]) {
		await poll(mode);
		await refreshTiles();
		await card.getByText(title, { exact: false }).first().waitFor({ state: 'attached' });
		assert.equal(await card.getByText(partial, { exact: true }).count(), Number(tileNote === partial), mode);
		await page.waitForFunction(([v, sub]) => {
			const tile = document.querySelector('[data-tile="cli"]');
			return tile.querySelector('.nf-tile-v').textContent === v && (!sub || tile.querySelector('.nf-tile-s').textContent === sub);
		}, [count, tileNote || 'подключено по Wi‑Fi']);
		await cli.click();
		const info = page.locator('.nf-dlg-info .nf-info');
		await info.getByText(infoText, { exact: false }).first().waitFor();
		assert.equal(await info.getByText(partial, { exact: true }).count(), Number(tileNote === partial), mode);
		await page.locator('.nf-dlg-info .nf-dlg-x').press('Escape');
		await info.waitFor({ state: 'detached' });
	}
	assert.deepEqual(await page.evaluate(() => window.__overviewFixture.irrelevant), []);
	console.log('OK: per-AP Wi-Fi errors, valid empties, partial data, fallback and recovery, polling focus and router-local days.');
};
