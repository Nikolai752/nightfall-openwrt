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
			module: name => name === 'nightfall-monitor-traffic' ? api : { identify: () => null },
			async rpc(spec, dev) {
				let reply;
				if (spec.method === 'status') reply = { radio: { config: { band: '5g' }, interfaces:
					['wlan0', 'wlan1'].map(ifname => ({ ifname, config: { mode: 'ap', ssid: 'Lab' } })) } };
				else if (spec.method === 'devices') reply = { devices: ['wlan0', 'wlan1'] };
				else if (spec.method === 'assoclist') {
					if (dev === 'wlan0' && fixture.mode === 'hold')
						await new Promise(resolve => { fixture.release = resolve; });
					if (dev === 'wlan1' && fixture.mode === 'denied') {
						if (spec.reject) throw Error('Permission denied'); // LuCI resolves an unhandled ubus status by default.
						reply = 6;
					} else if (dev === 'wlan1' && fixture.mode === 'invalid') reply = {};
					else reply = { results: dev === 'wlan1' || fixture.mode === 'empty' ? [] : [{ mac: relay, signal: -64 }] };
				} else reply = {};
				if (spec.expect) { // Emulate LuCI's field selection and default on a missing field.
					const [field, fallback] = Object.entries(spec.expect)[0];
					return field ? reply[field] ?? fallback : reply;
				}
				return reply;
			}
		};
	}, traffic);
	await page.addScriptTag({ content: boot });
	const card = page.locator('#view .nf-wifi'), detail = card.locator('.nf-wifi-detail-trigger').first();
	const toggle = card.locator('.nf-wifi-name-toggle'), cli = page.locator('[data-tile="cli"]');
	const day = page.locator('[data-tile="day"]'), msg = 'Нет доступа к данным Wi‑Fi';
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

	for (const mode of ['denied', 'invalid', 'empty', 'ok']) {
		await poll(mode);
		await refreshTiles();
		const bad = mode === 'denied' || mode === 'invalid';
		const title = bad ? msg : mode === 'empty' ? 'ни одно устройство' : 'Tablet';
		await card.getByText(title, { exact: false }).first().waitFor({ state: 'attached' });
		const count = cli.locator('.nf-tile-v');
		await page.waitForFunction(v => document.querySelector('[data-tile="cli"] .nf-tile-v').textContent === v, bad ? '–' : mode === 'empty' ? '0' : '2');
		if (bad) assert.equal(await cli.locator('.nf-tile-s').textContent(), msg);
		assert.equal(await count.textContent(), bad ? '–' : mode === 'empty' ? '0' : '2');
		await cli.click();
		const info = page.locator('.nf-dlg-info .nf-info');
		await info.getByText(bad ? msg : mode === 'empty' ? 'никто не подключён' : 'Tablet', { exact: false }).first().waitFor();
		await page.locator('.nf-dlg-info .nf-dlg-x').press('Escape');
		await info.waitFor({ state: 'detached' });
	}
	console.log('OK: Wi-Fi errors/empty/recovery, polling focus, router-local day and leap-day labels.');
};
