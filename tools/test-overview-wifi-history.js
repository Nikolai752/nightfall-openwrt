'use strict';
// Run the real overview modal with synthetic collector records. No router operations.
const assert = require('node:assert/strict');

function installHistoryFixture() {
	const base = Date.UTC(2024, 2, 1, 20, 30) / 1000, mac = '02:00:00:00:00:01', mb = 1048576;
	const timers = new Map(), origSet = window.setInterval.bind(window), origClear = window.clearInterval.bind(window);
	const origNow = performance.now.bind(performance), exec = window.__exec;
	let offset = 0, hidden = false, timerId = -1000;
	const f = window.__historyFixture = {
		wifi: [], devhr: 0, live: false, empty: false, hold: false, fail: false,
		tick(ms) { offset += ms; for (const fn of timers.values()) fn(); },
		visibility(hide) { hidden = hide; document.dispatchEvent(new Event('visibilitychange')); },
		count() { return [f.wifi.length, f.devhr]; },
	};
	Object.defineProperty(performance, 'now', { value: () => origNow() + offset });
	Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
	window.setInterval = (fn, ms, ...args) => {
		if (ms !== 60000) return origSet(fn, ms, ...args);
		timers.set(--timerId, fn); return timerId;
	};
	window.clearInterval = id => { if (!timers.delete(id)) origClear(id); };
	window.__exec = async (c, a) => {
		if (!c.endsWith('/nightfall-history') || !['wifi', 'devhr'].includes(a[0])) return exec(c, a);
		const now = base + (f.live ? 60 : 0);
		if (a[0] === 'wifi') {
			f.wifi.push(a[1]); if (f.hold) await new Promise(resolve => { f.release = resolve; });
			if (f.fail) throw Error('History unavailable');
			const rows = Array.from({ length: 60 }, (_, i) => [base - 3600 + i * 60, mac,
				i === 0 ? -74 : i === 59 ? -58 : -63 + Math.round(6 * Math.sin(i / 5)), 'wlan0'])
				.filter((_, i) => i < 19 || i > 24);
			rows.push([base - 3601, mac, -112, 'wlan0'], [base + 900, mac, -14, 'wlan0'],
				[base, mac, 0, 'wlan0'], [base, '02:00:00:00:00:02', -9, 'wlan1']);
			if (f.live) rows.push([base + 55, mac, -52, 'wlan0']);
			return JSON.stringify({ now, info: { step: '15' }, rows: f.empty ? [] : rows.reverse() });
		}
		f.devhr++;
		const rows = Array.from({ length: 23 }, (_, i) => [base - (23 - i) * 3600 - 240, '192.0.2.2',
			i === 0 ? 0 : (1 + i % 4) * mb, (1 + i % 3) * mb / 4]).filter((_, i) => i !== 1 && i !== 5);
		rows.push([base - 60, '192.0.2.2', 4 * mb, 1.5 * mb], [base - 60, '2001:db8::2', mb, .5 * mb],
			[base - 86400, '192.0.2.2', 100 * mb, 0], [base + 900, '192.0.2.2', 100 * mb, 0],
			[base - 60, '192.0.2.99', 100 * mb, 100 * mb], [base - 60, '192.0.2.2', null, mb]);
		return JSON.stringify({ now, rows: f.empty ? [] : rows });
	};
}

async function checkHistory(page, card, mobile) {
	const count = () => page.evaluate(() => window.__historyFixture.count());
	const tick = ms => page.evaluate(m => window.__historyFixture.tick(m), ms);
	const visibility = hidden => page.evaluate(h => window.__historyFixture.visibility(h), hidden);
	const bridge = card.locator('.nf-wifi-name-toggle'), child = card.locator('.nf-relay .nf-wifi-detail-trigger');
	const modal = page.locator('.nf-w-detail'), signal = modal.locator('.nf-wchart').nth(0), traffic = modal.locator('.nf-wchart').nth(1);
	const plot = signal.getByRole('slider'), bars = traffic.getByRole('slider');
	const background = await count(); assert.deepEqual(background, [0, 1]); // Top clients already read devhr.
	await tick(1100); assert.deepEqual(await count(), background);
	const opener = card.locator('.nf-wifi-detail-trigger').first(), close = modal.getByRole('button', { name: 'Закрыть', exact: true });
	const size = page.viewportSize();
	if (mobile) {
		// Real mobile.css is loaded in the Nightfall header on these devices, after cascade.css.
		await page.addStyleTag({ path: require('node:path').join(__dirname, '../luci-theme-nightfall/htdocs/luci-static/nightfall/mobile.css') });
		await page.setViewportSize({ width: size.width, height: Math.min(size.height, 650) });
	}
	await opener.scrollIntoViewIfNeeded();
	const backgroundAt = () => page.evaluate(() => [scrollX,scrollY]);
	await opener.evaluate(el => el.addEventListener('click', () => { window.__wifiScrollBeforeOpen = [scrollX, scrollY]; }, { once: true, capture: true }));
	if (mobile) await opener.tap(); else await opener.click();
	await signal.getByText('Сигнал Wi-Fi', { exact: true }).waitFor();
	await plot.waitFor();
	if (mobile) {
		// A desktop WebKit/Chromium runner has no physical notch. Supply nonzero values at
		// the CSS env() boundary only; exercise the real viewport/layout and hit testing.
		await modal.evaluate(d => {
			const bg = d.parentElement;
			for (const [side,px] of [['top',59],['right',0],['bottom',34],['left',0]]) bg.style.setProperty('--nf-w-safe-'+side, px+'px');
		});
		const scroll = modal.locator('.nf-w-detail-scroll');
		const geometry = () => modal.evaluate(d => {
			const x = d.querySelector('.nf-dlg-x'), r = x.getBoundingClientRect(), s = d.querySelector('.nf-w-detail-scroll');
			const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
			return { top:r.top, bottom:d.getBoundingClientRect().bottom, width:r.width, height:r.height,
				hit:x.contains(hit), overflow:s.scrollHeight-s.clientHeight, at:s.scrollTop };
		});
		await page.waitForFunction(() => {
			const d = document.querySelector('.nf-w-detail'), r = d.getBoundingClientRect(), x = d.querySelector('.nf-dlg-x').getBoundingClientRect();
			return r.top >= 59 && x.height >= 44 && x.width >= 44 && getComputedStyle(d).transform === 'none';
		}, null, { timeout: 5000 });
		const before = await geometry();
		assert(before.top >= 59 && before.bottom <= page.viewportSize().height - 34 + 1 && before.hit && before.overflow > 30, JSON.stringify(before));
		await scroll.evaluate(s => { s.scrollTop = s.scrollHeight; });
		const after = await geometry();
		assert(after.at > 30 && Math.abs(before.top-after.top) < 1 && after.hit, 'fixed close target after scrolling details: '+JSON.stringify(after));
		// Tap the measured screen position without Playwright auto-scrolling an offscreen control.
		const pos = await close.boundingBox(); await page.touchscreen.tap(pos.x+pos.width/2, pos.y+pos.height/2);
	} else await close.press('Escape');
	await modal.waitFor({ state: 'detached' });
	assert(await opener.evaluate(el => document.activeElement === el), 'restore opener focus');
	assert.deepEqual(await backgroundAt(), await page.evaluate(() => window.__wifiScrollBeforeOpen), 'opening, scrolling and closing must not jump the page');
	if (mobile) await page.setViewportSize(size);

	// A stock card may arrive late and cause the Overview to re-sort its live cards.
	await opener.evaluate(el => {
		const stock = document.createElement('div');
		stock.className = 'cbi-section'; stock.id = 'late-network-card';
		stock.innerHTML = '<div class="cbi-title"><h3>Internet</h3></div>';
		el.closest('#view').appendChild(stock);
	});
	await page.waitForFunction(() => {
		const a = document.getElementById('late-network-card'), b = document.querySelector('#view .nf-wifi');
		return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING;
	});
	assert(await opener.evaluate(el => document.activeElement === el), 'restore opener focus through late Overview card ordering');
	await page.locator('#late-network-card').evaluate(el => el.remove());

	if (mobile) {
		// A pointer-restored focus need not match :focus-visible. An actual refresh keeps
		// updating that row and must carry focus to the replacement, not pause indefinitely.
		const keyboardFocus = await opener.evaluate(el => el.matches(':focus-visible'));
		if (page.context().browser().browserType().name() === 'chromium') assert.equal(keyboardFocus, false);
		await page.evaluate(async () => {
			const f = window.__overviewFixture;
			f.signal = -73; await f.poll(); delete f.signal;
		});
		if (!keyboardFocus) assert.match(await card.locator('.nf-sig').first().textContent(), /-73/);
		assert(await opener.evaluate(el => document.activeElement === el), 'restore opener focus through a Wi-Fi refresh');
	}
	const before = await count(); assert.deepEqual(before, [1, 1]);
	await child.click(); await plot.waitFor(); await bars.waitFor();
	assert.equal(await modal.locator('.nf-wchart').count(), 2);
	assert.equal(await bridge.getAttribute('aria-expanded'), 'true');
	assert.match(await signal.textContent(), /Сигнал ретранслятора.*Роутер → RE3000/);
	assert.match(await modal.locator('.nf-sta-d').textContent(), /С полуночи ↓9[,.]00 МБС полуночи ↑3[,.]00 МБ/);
	assert.deepEqual(await page.evaluate(() => window.__historyFixture.wifi), ['02:00:00:00:00:01']);
	assert.match(await plot.getAttribute('aria-valuetext'), /Последний замер: 12:29:00 · -58 дБм/);
	assert.deepEqual(await signal.locator('.nf-waxis span').allTextContents(), ['-30', '-60', '-90']);
	assert.equal((await signal.locator('.nf-wline').getAttribute('d')).match(/M/g).length, 2); // Not connected over a gap.
	assert.equal(await signal.locator('.nf-wlast').count(), 1);
	assert.match(await traffic.textContent(), /↓ Загрузка↑ ОтдачаЗаписано за 24 часа/);
	assert.match(await traffic.locator('.nf-wtimes').innerText(), /29 фев.*12:30[\s\S]*1 мар.*12:30/);
	assert.match(await bars.getAttribute('aria-valuetext'), /11:30–12:30 · ↓ 5[,.]00 МБ · ↑ 2[,.]00 МБ/);
	assert.equal(await traffic.locator('svg rect.nf-wdown').count(), 21);
	assert.equal(await traffic.locator('svg rect.nf-wup').count(), 22);
	await bars.press('Home'); assert.match(await bars.getAttribute('aria-valuetext'), /↓ 0 Б · ↑ 256 КБ/);
	await bars.press('ArrowRight'); assert.match(await bars.getAttribute('aria-valuetext'), /Нет записей/);
	assert.doesNotMatch(await bars.getAttribute('aria-valuetext'), /0 Б/);

	// Real pointer events (including capture on a touch device); no SVG title/hover dependency.
	await bars.scrollIntoViewIfNeeded();
	const r = await bars.boundingBox(), y = Math.round(r.y + r.height / 2);
	const x = ratio => Math.round(r.x + r.width * ratio);
	if (mobile && page.context().browser().browserType().name() === 'chromium') {
		const cdp = await page.context().newCDPSession(page);
		const touch = (type, xpos) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: xpos == null ? [] : [{ x: xpos, y, id: 0 }] });
		await touch('touchStart', x(.02)); await touch('touchMove', x(.98)); await touch('touchEnd'); await cdp.detach();
	} else if (mobile) {
		await page.touchscreen.tap(x(.02), y); await page.touchscreen.tap(x(.98), y);
	} else {
		await page.mouse.move(x(.02), y); await page.mouse.down(); await page.mouse.move(x(.98), y, { steps: 4 }); await page.mouse.up();
	}
	assert.equal(await bars.getAttribute('aria-valuenow'), '24');
	assert.match(await traffic.locator('.nf-wreadout').innerText(), /↓ 5[,.]00 МБ · ↑ 2[,.]00 МБ/);

	// The colour key must match the painted series and stay readable in both glass overrides.
	for (const [dark, tone, expected] of [[false, '', '0, 121, 107'], [true, '', '45, 212, 191'],
		[true, 'light', '0, 121, 107'], [false, 'dark', '45, 212, 191']]) {
		const colors = await page.evaluate(([dark, tone]) => {
			const root = document.documentElement;
			root.setAttribute('data-darkmode', String(dark)); root.setAttribute('data-nf-style', tone ? 'glass' : 'fluent');
			root.setAttribute('data-nf-glass', tone ? 'on' : 'off'); root.setAttribute('data-nf-gtone', tone);
			const key = cls => getComputedStyle(document.querySelector('.nf-wkey .' + cls)).backgroundColor;
			const dot = cls => getComputedStyle(document.querySelector('.nf-wcanvas .' + cls)).fill;
			return [key('nf-wdown'), dot('nf-wdown'), key('nf-wup'), dot('nf-wup'), key('nf-wlevel'), dot('nf-wlast')];
		}, [dark, tone]);
		assert.equal(colors[0], 'rgb(' + expected + ')'); assert.equal(colors[0], colors[1]);
		assert.equal(colors[2], colors[3]); assert.equal(colors[4], colors[5]); assert.notEqual(colors[0], colors[2]);
	}
	await page.evaluate(() => {
		const root = document.documentElement; root.setAttribute('data-darkmode', 'true');
		root.removeAttribute('data-nf-gtone'); root.removeAttribute('data-nf-glass'); root.removeAttribute('data-nf-style');
	});
	if (mobile && process.env.NF_WIFI_CAPTURE) {
		await modal.locator('.nf-w-detail-scroll').evaluate(el => { el.scrollTop = 0; }); await page.screenshot({ path: process.env.NF_WIFI_CAPTURE });
	}
	await plot.press('Home');
	assert.match(await signal.locator('.nf-wreadout').innerText(), /11:30:00 · -74 дБм/);
	await plot.press('ArrowRight');
	await page.evaluate(() => { window.__historyFixture.live = true; });
	await tick(60100);
	await page.waitForFunction(() => document.querySelector('.nf-wcanvas').getAttribute('aria-valuenow') === '1');
	assert.equal(await plot.evaluate(e => e === document.activeElement), true);
	await plot.press('End');
	assert.match(await plot.getAttribute('aria-valuetext'), /12:30:55 · -52 дБм/);
	assert.deepEqual(await count(), [2, 1]); // More frequent signal; no repeated all-device devhr read.
	await visibility(true); await tick(300100); assert.deepEqual(await count(), [2, 1]);
	await visibility(false); await page.waitForFunction(() => window.__historyFixture.devhr === 2);
	await page.evaluate(() => { window.__historyFixture.fail = true; });
	await tick(60100); await signal.locator('.nf-werror').waitFor();
	assert.match(await plot.getAttribute('aria-valuetext'), /-52 дБм/); // Last good sample, explicitly stale.
	await page.evaluate(() => { window.__historyFixture.fail = false; });
	await visibility(true); await tick(15100); await visibility(false);
	await signal.locator('.nf-werror').waitFor({ state: 'hidden' });
	await page.evaluate(() => { window.__historyFixture.empty = true; });
	await tick(300100);
	await signal.getByText('Нет замеров за час', { exact: true }).waitFor();
	await traffic.getByText('Нет почасовых данных', { exact: true }).waitFor();
	assert.equal(await modal.getByRole('slider').count(), 0);

	// Closing even during RPC must discard the response and remove the visibility listener/timer.
	await page.evaluate(() => { const f = window.__historyFixture; f.empty = false; f.hold = true; });
	await tick(60100); await page.waitForFunction(() => typeof window.__historyFixture.release === 'function');
	await modal.locator('.nf-dlg-x').click();
	await page.evaluate(() => { const f = window.__historyFixture; f.hold = false; f.release(); });
	const after = await count(); await visibility(true); await visibility(false); await tick(600000);
	assert.deepEqual(await count(), after);
	assert.equal(await modal.count(), 0); assert.ok(await child.evaluate(e => e === document.activeElement));
	await opener.click(); await close.waitFor();
	await close.press('Shift+Tab');
	assert(await modal.locator('.nf-rn').evaluate(el => el === document.activeElement), 'dialog tab cycle includes the last scrollable action');
	await page.keyboard.press('Tab'); assert(await close.evaluate(el => el === document.activeElement));
	if (mobile) await page.touchscreen.tap(2, 2); else await page.mouse.click(2, 2);
	await modal.waitFor({ state: 'detached' }); assert(await opener.evaluate(el => el === document.activeElement), 'backdrop dismissal');
	console.log('OK: Interactive Wi-Fi signal and directional traffic, gaps, relay, visibility, cleanup (' + (mobile ? 'touch' : 'keyboard/mouse') + ').');
}

module.exports = { installHistoryFixture, checkHistory };
