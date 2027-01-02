// Браузерный тест страницы «Статус → Обзор» (v1.26.0): запускает настоящий nightfall-overview.js с имитацией LuCI и проверяет
// строку-вывод, меню «Вид», режим раскладки (значки перетаскивания видны только в нём) и свёрнутые карточки.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const os = require('os'); const cp = require('child_process');
const checkOverviewAccess = require('./test-overview-access');
const checkWirelessWds = require('./test-wireless-wds');
const checkOverviewData = require('./test-overview-interactions');
const { journalStyle } = require('./test-overview-journal-style');
const ROOT = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'luci-theme-nightfall/htdocs/luci-static/resources/nightfall-overview.js'), 'utf8');
const CSS = path.join(ROOT, 'luci-theme-nightfall/htdocs/luci-static/nightfall/cascade.css');
const LIB = path.join(ROOT, 'luci-app-nightfall-monitor/root/usr/libexec');
const OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'nfoverview-'));
const FAN_SYS = path.join(T, 'sys');
const FAN_HW = path.join(FAN_SYS, 'class', 'hwmon', 'hwmon2');
fs.mkdirSync(FAN_HW, { recursive: true });
fs.writeFileSync(path.join(FAN_HW, 'name'), 'pwmfan\n');
fs.writeFileSync(path.join(FAN_HW, 'pwm1'), '115\n');
fs.writeFileSync(path.join(FAN_HW, 'pwm1_max'), '255\n');
fs.writeFileSync(path.join(FAN_HW, 'fan1_input'), '1200\n');
let fail = 0, statsExecError = ''; const bad = m => { console.log('ОШИБКА: ' + m); fail = 1; };
const initialAppsFixture = () => ({ enabled: true, lite: false, observer_supported: true, dnsmap: 1, today: '20261212', day: [[ '192.168.1.10', 'YouTube', 'VPN', 100, 200 ], [ '192.168.1.10', 'Прочее · media.test', 'Direct', 300, 400 ]], hist: [], icons: [], localDns: [[5054, false]] });
let appFixture = initialAppsFixture();
// Geometry requires 14 known days (including explicit zero counters), not
// missing rows presented as false zero traffic. The router calendar is fixed
// to the New Year in Moscow while the browser is west of UTC.
const dayFixture = (today, now, amounts) => {
	const start = Date.UTC(+today.slice(0, 4), +today.slice(4, 6) - 1, +today.slice(6));
	const key = d => String(d.getUTCFullYear()) + String(d.getUTCMonth() + 1).padStart(2, '0') + String(d.getUTCDate()).padStart(2, '0');
	return { today, now, rows: amounts.flatMap((gb, i) => gb == null ? [] : [[key(new Date(start - i * 86400000)), gb * 1024 ** 3, gb ? 256 * 1024 ** 2 : 0]]) };
};
const initialTrafficFixture = () => dayFixture('20270101', Date.UTC(2026, 11, 31, 21, 1) / 1000, [15, 34, 104, 185, 23, 0, 0, 9, 0, 42, 4, 0, 16, 1]);
let trafficFixture = initialTrafficFixture();
const EXEC = (cmd, args) => {
	const n = path.basename(cmd);
	if (n === 'nightfall-stats') {
		try {
			let raw = '';
			try {
				raw = cp.execFileSync('sh', [path.join(LIB, 'nightfall-stats')].concat(args), { env: Object.assign({}, process.env, { NIGHTFALL_SYS: FAN_SYS }), timeout: 20000, stdio: [ 'ignore', 'pipe', 'pipe' ] }).toString();
			} catch (e) {
				// LuCI's fs.exec exposes stdout even when a command exits non-zero;
				// keep the browser fixture faithful and only fail when no JSON was emitted.
				raw = e && e.stdout ? e.stdout.toString() : '';
				if (!raw) throw e;
			}
			const data = JSON.parse(raw);
			// This browser test isolates rendering: keep the real stats script covered
			// by smoke-monitor, and supply a deterministic fan payload here.
			const pwmPath = path.join(FAN_HW, 'pwm1');
			const pwmExists = fs.existsSync(pwmPath);
			const pwmValue = pwmExists ? +fs.readFileSync(pwmPath, 'utf8').trim() : null;
			// Deterministic capacities for the actual storage dialog.
			data.flash = [ 128 * 1024, 37 * 1024 ];
			data.tmp = [ 120 * 1024, 512 ];
			data.mem = Object.assign({}, data.mem, { total: 256 * 1024, avail: 164 * 1024 });
			data.fans = pwmExists ? [ { name: 'pwmfan', channel: 1, pwm: pwmValue, max: 255, percent: Math.floor(pwmValue * 100 / 255), rpm: 1200 } ] : [];
			console.log('[overview fixture] pwmExists=' + pwmExists + ' pwm=' + pwmValue + ' fans=' + JSON.stringify(data.fans));
			return JSON.stringify(data);
		} catch (e) {
			statsExecError = (e && e.message ? e.message : String(e)) + (e && e.stdout ? '\\nstdout: ' + e.stdout.toString().slice(0, 500) : '') + (e && e.stderr ? '\\nstderr: ' + e.stderr.toString().slice(0, 500) : '');
			return '';
		}
	}
	if (n === 'nightfall-block' && args[0] === 'list') return JSON.stringify({ ok: true, devices: [] });
	if (n === 'nightfall-block' && args[0] === 'log') return JSON.stringify({ ok: true, log: [] });
	if (n === 'nightfall-history' && args[0] === 'traffic') return JSON.stringify(trafficFixture);
	if (n === 'nightfall-apps' && args[0] === 'rules')
		return JSON.stringify({ ok: true, revision: 'sample', rules: [[ 3, 'Video', 'stream.test', '192.0.2.1/tcp/80', 'play', 1, 1 ]], catalog: [ 'YouTube' ] });
	if (n === 'nightfall-history' && args[0] === 'apps') return JSON.stringify(appFixture);
	if (n === 'nightfall-history' && args[0] === 'alerts') return '{"now":' + Math.floor(Date.now() / 1000) + ',"active":[],"rows":[]}';
	return '{}';
};
const BOOT = `
function E(tag, attr, data) {
	const el = document.createElement(tag);
	if (attr != null && (typeof attr !== 'object' || Array.isArray(attr) || attr instanceof Node)) { data = attr; attr = {}; }
	for (const k in (attr || {})) { const v = attr[k];
		if (typeof v === 'function') el.addEventListener(k, v); else if (k === 'class') el.className = v; else if (v === true || v === '') el.setAttribute(k, ''); else if (v === false || v == null) continue; else el.setAttribute(k, v); }
	const add = d => { if (d == null || d === false) return; if (Array.isArray(d)) d.forEach(add); else if (d instanceof Node) el.appendChild(d); else el.appendChild(document.createTextNode(String(d))); };
	add(data); return el;
}
window.E = E;
const translations = { 'DNS Observer': 'DNS 观察器', 'Collector': '流量采集器', 'VPN / Direct': 'VPN / 直连' };
window._ = s => translations[s] || s;
const ok = v => Promise.resolve(v);
window.L = { env: { dispatchpath: [ 'admin', 'status', 'overview' ] }, require: name => ok(window.__overviewFixture ? window.__overviewFixture.module(name) : {}), resolveDefault: (p, d) => Promise.resolve(p).catch(() => d) };
window.Nightfall = { set() {}, layout() {}, prefs: () => ({}) };
const baseclass = { extend: o => o };
const fs = {
	exec: (c, a) => window.__exec(c, a || []).then(s => ({ code: 0, stdout: s, stderr: '' })),
	exec_direct: (c, a, type) => window.__exec(c, a || []).then(s => type === 'json' ? JSON.parse(s) : s),
	read: () => ok(''), stat: () => ok(null), lines: () => ok([])
};
const rpc = { declare: spec => (...a) => window.__overviewFixture && ['network.wireless', 'iwinfo'].includes(spec.object) ? window.__overviewFixture.rpc(spec, ...a) : ok(spec.object === 'service' && spec.method === 'list' ? { 'nightfall-collector': { instances: { instance1: { running: true, command: ['/usr/libexec/nightfall-collector'] }, 'dns-observer': { running: true, command: ['/usr/sbin/nightfall-dns-observer'] } } } } : spec.method === 'dump' ? { interface: [] } : {}) };
const mod = (new Function('baseclass', 'fs', 'rpc', 'NfQr', SRC.replace(/^'require[^\\n]*\\n/gm, '')))(baseclass, fs, rpc, {});
window.__mod = mod; mod.__init__();
`;
(async () => {
	const b = await (process.env.NF_ACCESS_ONLY && process.env.NF_ACCESS_BROWSER === 'webkit' ? require('playwright').webkit : chromium).launch(process.env.NF_TEST_BROWSER_EXEC ? {executablePath:process.env.NF_TEST_BROWSER_EXEC} : {});
	for (const [vn, vp] of [ [ 'desktop', { width: 1280, height: 1000 } ], [ 'mobile', { width: 390, height: 900 } ] ]) {
		appFixture = initialAppsFixture();
		trafficFixture = initialTrafficFixture();
		fs.writeFileSync(path.join(FAN_HW, 'pwm1'), '115\n');
		const p = await b.newPage({ viewport: vp, isMobile: vn === 'mobile', hasTouch: vn === 'mobile', timezoneId: 'America/Los_Angeles' });
		const errs = []; p.on('pageerror', e => errs.push(e.message));
		await p.exposeFunction('__exec', (c, a) => EXEC(c, a));
		await p.route('**/*', r => {
			const u = new URL(r.request().url());
			if (u.pathname === '/page') return r.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="ru" data-nf-theme="dark"><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><link rel=stylesheet href="/c.css"></head><body><main><div id="view"><h2>Статус</h2>' +
				[ 'Система', 'Память', 'Сеть', 'Wi-Fi' ].map(t => '<div class="cbi-section"><div class="cbi-title"><h3>' + t + '</h3></div><div class="table"><div class="tr"><div class="td left">Строка</div><div class="td left">значение</div></div></div></div>').join('') +
				'<div class="ifacebox"><div class="ifacebox-head">lan1</div><div class="ifacebox-body"><img src="/icons/port_down.svg"><br>no link</div></div>' +
				'</div></main></body></html>' });
			if (u.pathname === '/c.css') return r.fulfill({ contentType: 'text/css', body: fs.readFileSync(CSS) });
			return r.fulfill({ status: 404, body: '' });
		});
		await checkWirelessWds(p, 'const SRC = ' + JSON.stringify(SRC) + ';\n' + BOOT, vn === 'mobile');
		await checkWirelessWds(p, 'const SRC = ' + JSON.stringify(SRC) + ';\n' + BOOT, vn === 'mobile', true);
		if (process.env.NF_ACCESS_ONLY) { await checkOverviewAccess(p, 'const SRC = ' + JSON.stringify(SRC) + ';\n' + BOOT, vn === 'mobile'); await p.close(); continue; }
		await p.goto('http://t.local/page');
		await p.addScriptTag({ content: 'const SRC = ' + JSON.stringify(SRC) + ';\n' + BOOT });
		await p.waitForTimeout(3500);
		const fanLine = p.locator('.nf-tile[data-tile="temp"] .nf-tile-fan');
		const fanIcon = fanLine.locator('.nf-tile-fan-icon');
		// Intl number formatting may insert NBSP/narrow-NBSP group separators (e.g. "1 200 RPM").
		// Ignore whitespace only for comparisons; keep the assertions on the actual PWM and RPM values.
		const initialFanText = (await fanLine.textContent()).replace(/\s+/g, '');
		if (!(await fanLine.isVisible()) || !initialFanText.includes('Кулер') || !/45%/.test(initialFanText) || !/115\/255/.test(initialFanText) || !/1200RPM/.test(initialFanText)) {
			const state = await fanLine.evaluate(el => ({ hidden: el.hidden, display: getComputedStyle(el).display, text: el.textContent, html: el.outerHTML }));
			bad(vn + ': карточка температуры не показала PWM/RPM; state=' + JSON.stringify(state));
		}
		const initialSpin = await fanIcon.evaluate(el => getComputedStyle(el).animationDuration);
		if (initialSpin === '0s' || initialSpin === 'none') bad(vn + ': значок вентилятора не вращается при PWM > 0');
		fs.writeFileSync(path.join(FAN_HW, 'pwm1'), '180\n');
		await p.waitForTimeout(3500);
		if (!/Кулер/.test(await fanLine.textContent()) || !/70%/.test(await fanLine.textContent()) || !/180 \/ 255/.test(await fanLine.textContent())) bad(vn + ': показатели PWM не обновились после изменения sysfs');
		const fasterSpin = await fanIcon.evaluate(el => getComputedStyle(el).animationDuration);
		if (fasterSpin === initialSpin) bad(vn + ': скорость анимации не изменилась вместе с PWM');
		fs.writeFileSync(path.join(FAN_HW, 'pwm1'), '0\n');
		await p.waitForTimeout(3500);
		const stopped = await fanIcon.evaluate(el => el.classList.contains('is-stopped') && getComputedStyle(el).animationName === 'none');
		if (!stopped) bad(vn + ': значок не остановился при PWM 0%');
		fs.unlinkSync(path.join(FAN_HW, 'pwm1'));
		await p.waitForTimeout(3500);
		if (await fanLine.isVisible()) bad(vn + ': строка вентилятора осталась видимой без PWM-датчика');
		if (await p.locator('.ifacebox .nf-port-edit').count() !== 1) bad(vn + ': не появилась кнопка переименования порта с текстовым заголовком LuCI');
		await p.evaluate(() => { window.prompt = () => 'Тестовый порт'; });
		await p.click('.ifacebox .nf-port-edit');
		const portName = await p.locator('.ifacebox .nf-port-title').textContent().catch(() => '');
		if (portName !== 'Тестовый порт') bad(vn + ': пользовательская подпись порта не применилась');
		if (await p.evaluate(() => JSON.parse(localStorage.getItem('nightfall-port-labels-v1') || '{}').lan1) !== 'Тестовый порт') bad(vn + ': подпись порта не сохранилась в localStorage');
		const appHealth = p.locator('.nf-apps .nf-app-health');
			if (await appHealth.count() !== 1) bad(vn + ': индикаторы служб не находятся в карточке «Трафик по приложениям» на Статус → Обзор');
			const appHealthText = await appHealth.innerText().catch(() => '');
			for (const label of [ 'DNS 观察器', '流量采集器', 'VPN / 直连', 'работает', 'учёт активен' ]) if (!appHealthText.includes(label)) bad(vn + ': неверные индикаторы в карточке трафика приложений: ' + appHealthText);
					const t0 = await p.evaluate(() => document.body.textContent);
		if (!/Всё в порядке|Есть замечания|Требует внимания/.test(t0)) bad(vn + ': нет строки-вывода');
		if (!t0.includes('⚙ Вид')) bad(vn + ': нет меню «Вид»');
		// App details have their own scrolling list: the fixed header must not
		// inherit a second backdrop blur from the sticky graph dialog header.
		// The production applications card starts folded. Open it through its
		// public header and restore it so the default-fold assertions stay valid.
		const appsCard = p.locator('#view .nf-apps.nf-fold');
		const appsHeader = appsCard.locator(':scope > .cbi-title');
		const appsWasOpen = await appsHeader.getAttribute('aria-expanded') === 'true';
		if (!appsWasOpen) await appsHeader.click();
		await p.waitForFunction(() => document.querySelector('#view .nf-apps.nf-fold')?.classList.contains('nf-open'));
		const glassAttrs = await p.evaluate(() => {
			const root = document.documentElement;
			const keys = ['data-nf-style', 'data-nf-gtone', 'data-nf-theme'];
			return keys.map(key => [key, root.getAttribute(key)]);
		});
		for (const tone of ['light', 'dark']) {
			await p.evaluate(tone => {
				const root = document.documentElement;
				root.setAttribute('data-nf-style', 'glass');
				root.setAttribute('data-nf-gtone', tone);
				root.setAttribute('data-nf-theme', tone);
			}, tone);
			for (const title of ['Не распознано', 'Диагностика распознавания']) {
				const trigger = appsCard.locator('button.nf-apps-open').filter({ hasText: title });
				if (await trigger.count() !== 1) { bad(vn + ': missing app dialog trigger: ' + title); continue; }
				await trigger.click();
				const dialog = p.locator('.nf-apps-dialog');
				await dialog.waitFor({ state: 'visible' });
				const surface = await dialog.evaluate(el => {
					const header = getComputedStyle(el.querySelector('.nf-dlg-h'));
					return { headerBlur: header.backdropFilter, headerWebkitBlur: header.webkitBackdropFilter,
						background: header.backgroundColor, position: header.position,
						dialogBlur: getComputedStyle(el).backdropFilter };
				});
				if (surface.headerBlur !== 'none' || (surface.headerWebkitBlur && surface.headerWebkitBlur !== 'none') ||
					surface.background !== 'rgba(0, 0, 0, 0)' || surface.position !== 'static' || surface.dialogBlur === 'none')
					bad(vn + ': ' + tone + ': incorrect glass header for ' + title + ': ' + JSON.stringify(surface));
				if (title === 'Не распознано') {
					await dialog.locator('[data-rule-seed="media.test"]').click();
					await dialog.locator('.nf-rules > label select').first().selectOption('u3');
					const targets = dialog.locator('.nf-rule-address input:first-of-type');
					const hosts = await targets.evaluateAll(inputs => inputs.map(el => el.value));
					if (hosts.join(',') !== 'stream.test,192.0.2.1,media.test')
						bad(vn + ': добавление домена потеряло прежние адреса ' + JSON.stringify(hosts));
					if (await dialog.locator('.nf-apps-scroll').evaluate(el => el.scrollWidth > el.clientWidth + 2))
						bad(vn + ': форма правила шире диалога');
					p.once('dialog', d => d.accept());
					await dialog.locator('.nf-rule-address .danger').last().click();
					if (await targets.count() !== 2) bad(vn + ': удаление одного адреса');
				}
				await dialog.locator('.nf-dlg-x').click();
				await dialog.waitFor({ state: 'detached' });
			}
		}
		await p.evaluate(attrs => {
			for (const [key, value] of attrs) {
				if (value === null) document.documentElement.removeAttribute(key);
				else document.documentElement.setAttribute(key, value);
			}
		}, glassAttrs);
		if (!appsWasOpen) {
			await appsHeader.click();
			await p.waitForFunction(() => !document.querySelector('#view .nf-apps.nf-fold')?.classList.contains('nf-open'));
		}

		// A modal can look correct while the keyboard acts on the page behind it.
		// Use genuine entry points and check both tab edges, Escape and focus return.
		const viewToggle = p.locator('.nf-viewmenu > summary');
		const checkKeys = async (trigger, surface, restored = trigger) => {
			await trigger.focus(); await trigger.press('Enter');
			const modal = p.locator(surface);
			await modal.waitFor({state:'visible'});
			if (!(await modal.evaluate(e=>e.contains(document.activeElement))) ||
			    await modal.getAttribute('aria-modal') !== 'true') bad(vn + ': initial focus/semantics: ' + surface);
			const edges = modal.locator('button:visible:enabled, input:visible:enabled, select:visible:enabled, [tabindex="0"]:visible');
			for (const [edge, key] of [[edges.last(), 'Tab'], [edges.first(), 'Shift+Tab']]) {
				await edge.focus(); await p.keyboard.press(key);
				if (!(await modal.evaluate(e=>e.contains(document.activeElement)))) bad(vn + ': ' + key + ' escaped ' + surface);
			}
			await p.keyboard.press('Escape');
			await modal.waitFor({state:'detached'});
			await p.waitForFunction(el=>el === document.activeElement, await restored.elementHandle(), {timeout:3000});
		};
		await checkKeys(p.locator('.nf-tile[data-tile="net"]'), '.nf-dlg');
		// Usually hidden by the stock layout; test the ordinary enabled tile.
		const priorHide = await p.evaluate(() => {
			const root = document.documentElement, old = root.getAttribute('data-nf-hide');
			root.setAttribute('data-nf-hide', (old || '').split(/\s+/).filter(k=>k !== 'up').join(' '));
			return old;
		});
		await checkKeys(p.locator('.nf-tile[data-tile="up"]'), '.nf-dlg');
		await p.evaluate(old => { if (old == null) document.documentElement.removeAttribute('data-nf-hide'); else document.documentElement.setAttribute('data-nf-hide',old); }, priorHide);
		await viewToggle.click();
		await checkKeys(p.locator('.nf-viewmenu').getByRole('button',{name:'QR Wi-Fi'}), '.nf-qr-box', viewToggle);
		await checkKeys(p.getByRole('button',{name:'Табло',exact:true}), '.nf-board');
		// Removing a fullscreen element queues the native window transition.
		// Playwright resizes the window next, so require actual restoration,
		// not merely a detached modal/focus return; never force the state.
		const boardCdp = await p.context().newCDPSession(p);
		try {
			const { windowId } = await boardCdp.send('Browser.getWindowForTarget');
			let windowState, full;
			const deadline = Date.now() + 3000;
			do {
				windowState = (await boardCdp.send('Browser.getWindowBounds', {windowId})).bounds.windowState;
				full = await p.evaluate(() => !!document.fullscreenElement);
				if (windowState === 'normal' && !full) break;
				await p.waitForTimeout(50);
			} while (Date.now() < deadline);
			if (windowState !== 'normal' || full) throw Error(vn + ': fullscreen board window did not restore: ' + windowState + ', ' + full);
		} finally { await boardCdp.detach(); }
		// 701–899px uses a left-aligned action row but (unlike phones) an absolute menu.
		if (vn === 'desktop') {
			for (const width of [701,768,899]) {
				await p.setViewportSize({width,height:vp.height});
				await viewToggle.click();
				const menu = p.locator('.nf-viewmenu[open] .nf-viewlist');
				const inside = await menu.evaluate(e=>{ const r=e.getBoundingClientRect();return r.left>=0 && r.right<=innerWidth+1; });
				if (!inside) bad(width + 'px: View menu extends outside the viewport');
				await menu.getByRole('button',{name:'QR Wi-Fi'}).click();
				await p.locator('.nf-qr-box button[data-close]').click();
			}
			await p.setViewportSize(vp);
		}
		// Native WOL prompt, invalid input: no packet, an inline error and a reusable button.
		const wake = p.locator('.nf-quick button.nf-qa').filter({hasText:'Разбудить устройство'});
		await wake.click();
		p.once('dialog', d=>d.accept('invalid-synthetic-input'));
		await p.locator('.nf-quick').getByRole('button',{name:'Введите MAC в окне',exact:true}).click();
		await p.locator('.nf-quick [role="status"]').filter({hasText:'некорректный MAC-адрес'}).waitFor();
		if (!(await wake.isEnabled())) bad(vn + ': WOL validation left the button disabled');
		// In the narrowest supported viewport the last chart range must be on-screen
		// and clickable without scrolling the whole Internet dialog sideways.
		if (vn === 'mobile') {
			await p.setViewportSize({width:320, height:vp.height});
			await p.locator('.nf-tile[data-tile="net"]').click();
			const detail = p.locator('.nf-dlg-bg.on .nf-dlg');
			const ranges = detail.locator('.nf-dseg button');
			await ranges.last().waitFor({state:'visible'});
			const fits = await detail.evaluate(el => {
				const box = el.getBoundingClientRect(), buttons = [...el.querySelectorAll('.nf-dseg button')];
				return buttons.length === 5 && el.scrollWidth <= el.clientWidth + 1 &&
					buttons.every(btn => { const r = btn.getBoundingClientRect(); return r.width > 0 && r.left >= box.left && r.right <= box.right; });
			});
			if (!fits) bad('320px: history ranges overflow the Internet dialog');
			await ranges.last().click();
			await detail.locator('.nf-dseg button:last-child[aria-pressed="true"]').waitFor();
			await p.keyboard.press('Escape');
			await p.locator('.nf-dlg-bg').waitFor({state:'detached'});
			await p.setViewportSize(vp);
		}
		// Real overview dialogs, not a duplicate HTML mock. Mixed-length and zero totals.
		// The real theme sets data-nf-hide from its tile preferences. This
		// fixture stubs Nightfall, so the stylesheet hides day/stor by default.
		// Enable both for this scenario without changing production defaults.
		const originalTileHide = await p.evaluate(() => {
			const root = document.documentElement;
			const original = root.getAttribute('data-nf-hide');
			root.setAttribute('data-nf-hide', (original || '').split(/\s+/).filter(k => k && k !== 'day' && k !== 'stor').join(' '));
			return original;
		});
		for (const [tile, dialogClass, count] of [['day', 'nf-dlg-day', 14], ['stor', 'nf-dlg-storage', 3]]) {
			await p.locator('.nf-tile[data-tile="' + tile + '"]').click();
			const dialog = p.locator('.' + dialogClass);
			const tracks = dialog.locator('.nf-info-bar');
			await tracks.first().waitFor({ state: 'visible' });
			await p.waitForTimeout(300);
			if (await tracks.count() !== count) bad(vn + ': ' + tile + ': неверное количество полос');
			const geom = await dialog.evaluate(el => {
				const rect = e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width }; };
				const rows = [...el.querySelectorAll('.nf-info-row')].filter(row => row.querySelector('b')).map(row => {
					const bar = row.querySelector('.nf-info-bar');
					return { row: rect(row), label: rect(row.querySelector('span:first-child')), value: rect(row.querySelector('b')), bar: bar ? rect(bar) : null, overflow: row.scrollWidth > row.clientWidth + 1 };
				});
				return { rows, dialog: rect(el) };
			});
			const bars = geom.rows.filter(r => r.bar), first = bars[0];
			if (!first || first.bar.w < 20) bad(vn + ': ' + tile + ': полоса отсутствует или слишком узкая');
			if (first && bars.some(r => Math.abs(r.bar.l - first.bar.l) > 1 || Math.abs(r.bar.r - first.bar.r) > 1))
				bad(vn + ': ' + tile + ': полосы не выровнены');
			if (geom.rows.length && geom.rows.some(r => r.overflow || Math.abs(r.value.r - geom.rows[0].value.r) > 1 || r.value.r > r.row.r + 1 || r.label.l < r.row.l - 1))
				bad(vn + ': ' + tile + ': значения не выровнены или выходят за строку');
			if (bars.some(r => vn === 'mobile' ? r.bar.t < Math.max(r.label.b, r.value.b) - 1 : r.bar.l < r.label.r - 1 || r.bar.r > r.value.l + 1))
				bad(vn + ': ' + tile + ': полоса перекрывает текст');
			await p.screenshot({ path: path.join(OUT, 'overview-' + tile + '-' + vn + '.png') });
			await dialog.locator('.nf-dlg-x').click();
			await dialog.waitFor({ state: 'detached' });
		}
		// Actual router day takes precedence over the browser's day; absent
		// records stay unknown and are not given a zero-valued bar. Test the
		// New Year, a UTC day, and both leap/non-leap month boundaries.
		for (const [today, now, d0, d1] of [
			['20270101', Date.UTC(2026, 11, 31, 21, 1) / 1000, /1\s+янв/, /31\s+дек/],
			['20261231', Date.UTC(2026, 11, 31, 0, 1) / 1000, /31\s+дек/, /30\s+дек/],
			['20260501', Date.UTC(2026, 3, 30, 21, 1) / 1000, /1\s+ма[йя]/, /30\s+апр/],
			['20240301', Date.UTC(2024, 1, 29, 21, 1) / 1000, /1\s+мар/, /29\s+фев/]
		]) {
			trafficFixture = dayFixture(today, now, [0, null, 2]);
			const invalidDay = dayFixture(today, now, [null, 1]).rows[0][0];
			trafficFixture.rows.push([invalidDay, '1073741824', 0], [invalidDay, -1, 0], ['not-a-day', 1, 1], null);
			await p.locator('.nf-tile[data-tile="day"]').click();
			const dlg = p.locator('.nf-dlg-day'), rows = dlg.locator('.nf-info-row');
			await rows.last().waitFor({ state: 'visible' });
			const data = await rows.evaluateAll(rr => rr.map(r => [r.querySelector('span').textContent, r.querySelector('b').textContent, !!r.querySelector('.nf-info-bar')]));
			if (data.length !== 18 || !d0.test(data[4]?.[0]) || !d1.test(data[5]?.[0])) bad(vn + ': traffic calendar ' + today + ': ' + JSON.stringify(data));
			if (data[4]?.[1] !== '0 Б' || !data[4]?.[2] || data[5]?.[1] !== '–' || data[5]?.[2] || !data[6]?.[2] || !/2\/7/.test(data[2]?.[1]) || !/2\/14/.test(data[3]?.[1]) || await dlg.locator('.nf-info-bar').count() !== 2)
				bad(vn + ': traffic zero/missing/sparse ' + today + ': ' + JSON.stringify(data));
			await dlg.locator('.nf-dlg-x').click(); await dlg.waitFor({ state: 'detached' });
		}
		// Mixed-version backend without a router-day key: the UI falls back
		// to the browser's own calendar, not Node's clock or UTC by accident.
		const browserToday = await p.evaluate(() => {
			const d = new Date(); return String(d.getFullYear()) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
		});
		trafficFixture = { rows: dayFixture(browserToday, 0, [15, 34, 104, 185, 23, 0, 0]).rows };
		await p.locator('.nf-tile[data-tile="day"]').click();
		const legacyTraffic = p.locator('.nf-dlg-day');
		await legacyTraffic.locator('.nf-info-bar').first().waitFor({ state: 'visible' });
		if (await legacyTraffic.locator('.nf-info-bar').count() !== 7 || await legacyTraffic.locator('.nf-info-row').count() !== 18) bad(vn + ': legacy traffic day fallback');
		await legacyTraffic.locator('.nf-dlg-x').click(); await legacyTraffic.waitFor({ state: 'detached' });
		trafficFixture = dayFixture('20270101', Date.UTC(2026, 11, 31, 21, 1) / 1000, []);
		await p.locator('.nf-tile[data-tile="day"]').click();
		const emptyTraffic = p.locator('.nf-dlg-day');
		await emptyTraffic.getByText('Счётчики пока не накопились.', {exact:true}).waitFor();
		if (await emptyTraffic.locator('.nf-info-bar').count() !== 0) bad(vn + ': empty traffic fabricated a bar');
		await emptyTraffic.locator('.nf-dlg-x').click(); await emptyTraffic.waitFor({ state: 'detached' });
		trafficFixture = initialTrafficFixture();
		await p.evaluate(original => {
			if (original === null) document.documentElement.removeAttribute('data-nf-hide');
			else document.documentElement.setAttribute('data-nf-hide', original);
		}, originalTileHide);
		// Exercise the shared access card and both journal link states.
		// Use the real overview card: it is folded by default, including
		// independently created blockCard instances. Open it through its
		// public header and restore the original state afterwards.
		const blockCard = p.locator('#view .nf-block.nf-fold');
		const blockHeader = blockCard.locator(':scope > .cbi-title');
		const originalExpanded = await blockHeader.getAttribute('aria-expanded');
		if (originalExpanded !== 'true') await blockHeader.click();
		const journal = blockCard.locator('.nf-blk-log-toggle');
		await journal.waitFor({ state: 'visible' });
		try {
			for (const expanded of ['false', 'true']) {
				// Exercise the link's normal state before pointer/keyboard states.
				// Snapshot the current connected node, not a handle that a refresh
				// could detach between locating and evaluating it.
				if (vn === 'desktop') await p.mouse.move(0, 0);
				await p.evaluate(() => document.activeElement?.blur());
				const checkStyle = async state => {
					const style = await journalStyle(p, state, expanded);
					if (style.background !== 'rgba(0, 0, 0, 0)' || style.image !== 'none' || style.shadow !== 'none')
						bad(vn + ': у ссылки журнала появился фон (' + state + '): ' + JSON.stringify(style));
				};
				await checkStyle('normal');
				if (vn === 'desktop') { await journal.hover(); await checkStyle('hover'); }
				await journal.focus();
				await checkStyle('focus');
				await journal.click();
				await journal.and(blockCard.locator('[aria-expanded="' + (expanded === 'false' ? 'true' : 'false') + '"]')).waitFor({ state: 'visible' });
			}
		} finally {
			if (originalExpanded !== 'true') await blockHeader.click();
		}

		const unknownRouteStyle = await p.evaluate(() => {
			const row = document.createElement('div'); row.className = 'nf-apps-other-row';
			row.innerHTML = '<div class="nf-apps-other-label"><span class="nf-apps-other-domain">video-convert.pro</span><small class="nf-apps-other-route nf-apps-route-direct">Напрямую</small></div><b class="nf-apps-other-size">13,45 МБ</b><span class="nf-apps-other-share">10,2%</span>';
			document.body.appendChild(row);
			const label = row.querySelector('.nf-apps-other-label'), domain = row.querySelector('.nf-apps-other-domain'), route = row.querySelector('.nf-apps-other-route'), size = row.querySelector('.nf-apps-other-size');
			const style = getComputedStyle(route), result = { background: style.backgroundColor, padding: style.padding, border: style.borderWidth, radius: style.borderRadius, gap: route.getBoundingClientRect().left - domain.getBoundingClientRect().right, beforeAmount: route.getBoundingClientRect().right <= size.getBoundingClientRect().left + 1, labelDisplay: getComputedStyle(label).display };
			row.remove(); return result;
		});
		if (unknownRouteStyle.background !== 'rgba(0, 0, 0, 0)' || unknownRouteStyle.padding !== '0px' || unknownRouteStyle.border !== '0px' || unknownRouteStyle.radius !== '0px') bad(vn + ': маршрут в нераспознанном списке всё ещё выглядит как залитая плашка');
		if (unknownRouteStyle.labelDisplay !== 'flex' || unknownRouteStyle.gap > 12 || !unknownRouteStyle.beforeAmount) bad(vn + ': маршрутная подпись не стоит рядом с доменом');
		const vis = sel => p.evaluate(s => Array.from(document.querySelectorAll(s)).filter(e => e.offsetParent !== null || getComputedStyle(e).display !== 'none').length, sel);
		if (await p.evaluate(() => document.querySelectorAll('.nf-grip').length) === 0) bad(vn + ': карточки не получили значков перемещения (проверка бессмысленна)');
		const shown = () => p.evaluate(() => Array.from(document.querySelectorAll('.nf-grip')).filter(e => getComputedStyle(e).display !== 'none').length);
		if (await shown() !== 0) bad(vn + ': значки перемещения видны вне режима раскладки');
		await p.click('.nf-viewmenu > summary'); await p.waitForTimeout(200);
		if (!(await p.evaluate(() => document.querySelector('.nf-viewmenu').open))) bad(vn + ': меню «Вид» не открылось');
		await p.screenshot({ path: path.join(OUT, 'overview-menu-' + vn + '.png') });
		await p.click('.nf-editbtn'); await p.waitForTimeout(300);
		if (await shown() === 0) bad(vn + ': в режиме раскладки значки перемещения не появились');
		if (!(await p.evaluate(() => document.documentElement.hasAttribute('data-nf-edit')))) bad(vn + ': режим раскладки не включился');
		await p.screenshot({ path: path.join(OUT, 'overview-edit-' + vn + '.png') });
		await p.click('.nf-viewmenu > summary'); await p.click('.nf-editbtn');
		await p.waitForTimeout(300);
		if (await shown() !== 0) bad(vn + ': после «Готово» значки остались');
		// Wi-Fi opens by default so clients are visible; the other cards stay folded.
		const folds = await p.evaluate(() => Array.from(document.querySelectorAll('.nf-fold')).map(e => ({
			t: (e.querySelector('h3') || {}).textContent,
			wifi: e.classList.contains('nf-wifi'),
			open: e.classList.contains('nf-open'),
			bodyHidden: Array.from(e.children).filter(c => !c.classList.contains('cbi-title') && !c.classList.contains('nf-rs')).every(c => getComputedStyle(c).display === 'none')
		})));
		if (folds.filter(f => f.wifi).length !== 1 || folds.length < 3)
			bad(vn + ': ожидали карточку Wi-Fi и не менее двух других сворачиваемых карточек');
		for (const f of folds) {
			if (f.open !== f.wifi || f.bodyHidden === f.wifi)
				bad(vn + ': неверное состояние карточки «' + f.t + '» по умолчанию');
		}
		const foldWifi = p.locator('#view .nf-wifi.nf-fold');
		const foldWifiHeader = foldWifi.locator(':scope > .cbi-title');
		const foldWifiBody = foldWifi.locator(':scope > .nf-wifi-b');
		await foldWifiHeader.click();
		if (await foldWifiHeader.getAttribute('aria-expanded') !== 'false' || await foldWifiBody.isVisible())
			bad(vn + ': карточка Wi-Fi не свернулась по нажатию');
		const otherFold = p.locator('#view .nf-fold:not(.nf-wifi)').first();
		const otherHead = otherFold.locator(':scope > .cbi-title');
		await otherHead.click();
		if (await otherHead.getAttribute('aria-expanded') !== 'true')
			bad(vn + ': свёрнутая карточка не раскрылась по нажатию');
		await otherHead.click();
		await p.screenshot({ path: path.join(OUT, 'overview-' + vn + '.png'), fullPage: true });
		// A historic VPN row must not make today's indicator green when today's
		// only accounting is Unknown (or absent).
		appFixture = { enabled: true, lite: false, observer_supported: false, dnsmap: 1, today: '20261212', day: [[ '192.168.1.10', 'YouTube', 'VPN', 100, 200, 0, 150 ]], hist: [],
			now: 100, steerActive: true };
		await p.goto('http://t.local/page');
		await p.addScriptTag({ content: 'const SRC = ' + JSON.stringify(SRC) + ';\n' + BOOT });
		await p.waitForTimeout(3000);
		if (await foldWifiHeader.getAttribute('aria-expanded') !== 'false' || await foldWifiBody.isVisible())
			bad(vn + ': карточка Wi-Fi не запомнила закрытое состояние после перезагрузки');
		await foldWifiHeader.focus();
		await foldWifiHeader.press('Enter');
		if (await foldWifiHeader.getAttribute('aria-expanded') !== 'true' || !(await foldWifiBody.isVisible()))
			bad(vn + ': карточка Wi-Fi не раскрылась с клавиатуры');
		const unsupported = p.locator('.nf-apps .nf-app-health-item').filter({ hasText: 'DNS 观察器' });
		const unsupportedText = await unsupported.innerText().catch(() => '');
		const steerText = await p.locator('.nf-steer-summary').first().innerText().catch(() => '');
		if (await p.locator('.nf-app-coverage progress').first().getAttribute('value') !== '100') bad(vn + ': app coverage');
		if (!/50[.,]0%[\s\S]*\s0[.,]0%/.test(steerText)) bad(vn + ': Steer summary: ' + steerText);
		const unsupportedClass = await unsupported.getAttribute('class').catch(() => '');
		if (!unsupportedText.includes('недоступен на этой архитектуре') || !unsupportedClass.includes(' off')) bad(vn + ': Observer on non-AArch64 must be informational, not red: ' + unsupportedText + ' / ' + unsupportedClass);
		appFixture = { enabled: true, lite: false, observer_supported: true, dnsmap: 1, today: '20261212', day: [[ '192.168.1.10', 'Unknown app', 'Unknown', 100, 200 ]], hist: [[ '20261211', '192.168.1.10', 'YouTube', 'VPN', 9000, 9000 ]] };
		await p.goto('http://t.local/page');
		await p.addScriptTag({ content: 'const SRC = ' + JSON.stringify(SRC) + ';\n' + BOOT });
		await p.waitForTimeout(3000);
		const staleHealth = await p.locator('.nf-apps .nf-app-health').innerText().catch(() => '');
		if (!staleHealth.includes('маршрут не определён') || staleHealth.includes('учёт активен сегодня')) bad(vn + ': исторический VPN или Unknown ошибочно подтвердил сегодняшнюю маршрутизацию: ' + staleHealth);
		appFixture = { enabled: true, lite: false, observer_supported: true, dnsmap: 1, today: '20261212', day: [[ '192.168.1.10', 'YouTube', 'VPN', 100, 200 ]], hist: [] };
		if (errs.length) bad(vn + ': ошибки страницы: ' + errs.slice(0, 3).join(' | '));
		await checkOverviewAccess(p, 'const SRC = ' + JSON.stringify(SRC) + ';\n' + BOOT, vn === 'mobile');
		await checkOverviewData(p, 'const SRC = ' + JSON.stringify(SRC) + ';\n' + BOOT, vn === 'mobile');
		await p.close();
	}
	await b.close();
	if (statsExecError) bad('nightfall-stats не смог подготовить фикстуру: ' + statsExecError);
	console.log(fail ? 'ТЕСТ ОБЗОРА НЕ ПРОЙДЕН' : 'ТЕСТ ОБЗОРА ПРОЙДЕН'); process.exit(fail);
})();
