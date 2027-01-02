// Браузерный тест «Монитора ресурсов»: подставляет вместо LuCI имитацию и запускает настоящие скрипты роутера
// (nightfall-stats, nightfall-sec, nightfall-diag) на заглушках; открывает каждую вкладку и проверяет, что она рисуется без ошибок.
const { chromium } = require('playwright'); const fs = require('fs'); const os = require('os'); const path = require('path'); const cp = require('child_process'); const vm = require('vm');
const { checkWifiClients, checkNativeWdsEntry, wifiHistoryFixture } = require('./smoke-monitor-wifi');
const THEME_SRC = fs.readFileSync(path.join(__dirname, '../luci-theme-nightfall/htdocs/luci-static/nightfall/nightfall.js'), 'utf8');
const PRESET_START = THEME_SRC.indexOf('var PRESETS = ['), PRESET_END = THEME_SRC.indexOf('\n\t];', PRESET_START) + 4;
if (PRESET_START < 0 || PRESET_END <= PRESET_START) throw new Error('Nightfall theme presets not found');
const PRESETS = vm.runInNewContext(THEME_SRC.slice(PRESET_START, PRESET_END) + '\nPRESETS');
const ROOT = path.join(__dirname, '..');
const LIB = path.join(ROOT, 'luci-app-nightfall-monitor/root/usr/libexec');
const SRC = fs.readFileSync(path.join(ROOT, 'luci-app-nightfall-monitor/htdocs/luci-static/resources/view/nightfall/monitor.js'), 'utf8');
const MODULES = {};
for (const [, id, alias] of SRC.matchAll(/^'require (nightfall-monitor-[\w-]+) as (\w+)';/gm)) {
	MODULES[alias] = fs.readFileSync(path.join(ROOT, 'luci-app-nightfall-monitor/htdocs/luci-static/resources/', id + '.js'), 'utf8');
}
const CSS = path.join(ROOT, 'luci-theme-nightfall/htdocs/luci-static/nightfall/cascade.css');
const OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'nfmon-'));
const FAN_SYS = path.join(T, 'sys');
const FAN_HW = path.join(FAN_SYS, 'class', 'hwmon', 'hwmon2');
fs.mkdirSync(FAN_HW, { recursive: true });
fs.writeFileSync(path.join(FAN_HW, 'name'), 'pwmfan\n');
fs.writeFileSync(path.join(FAN_HW, 'pwm1'), '115\n');
fs.writeFileSync(path.join(FAN_HW, 'pwm1_max'), '255\n');
fs.writeFileSync(path.join(FAN_HW, 'fan1_input'), '1200\n');
const FAN_CONF = path.join(T, 'fan.conf');
fs.writeFileSync(FAN_CONF, 'FAN_MODE=auto\nFAN_PWM_PATH=\nFAN_PWM_MAX=255\nFAN_RPM_PATH=\n');
const CFG_SET_CALLS = [];
let TG_ROUTE_OUTPUT = 'steer:zm_vpn2';
let TG_ROUTE_ACTIVE = true;
let TG_ROUTE_STATUS_OK = true;
let TG_TEST_STARTS = 0;
let TG_HEALTH_LOG_DELAY_MS = 0;
let TG_HEALTH_LOG_GATE = null;
const TG_HEALTH_LOG_RANGES = [];
const NOW = Math.floor(Date.now() / 1000);
cp.execFileSync('sh', [path.join(__dirname, 'sec-fixtures.sh'), T]);
// Run the actual check script without depending on this runner's route, ICMP or DNS.
const DIAG_BIN = path.join(T, 'diagnostic-bin');
fs.mkdirSync(DIAG_BIN);
const diagFixtures = {
	ip: `case "$*" in
'-4 route get 1.1.1.1') echo '1.1.1.1 via 192.0.2.1 dev wan src 192.0.2.2' ;;
*) exit 2 ;;
esac`,
	ping: `case "$*" in
'-c 3 -W 2 -I wan 192.0.2.1'|'-c 3 -W 2 1.1.1.1'|'-c 3 -W 2 8.8.8.8')
	echo 'round-trip min/avg/max = 8.0/9.0/10.0 ms' ;;
*) exit 2 ;;
esac`,
	nslookup: `case "$1" in ya.ru|google.com) exit 0 ;; *) exit 2 ;; esac`
};
for (const [command, contents] of Object.entries(diagFixtures))
	fs.writeFileSync(path.join(DIAG_BIN, command), '#!/bin/sh\n' + contents + '\n', { mode: 0o700 });
const ENV = Object.assign({}, process.env, { NF_LOGREAD: path.join(T, 'logread'), NF_PROC: path.join(T, 'proc'), NF_KNOWN: path.join(T, 'known'), NF_UCI: path.join(T, 'uci'), NF_UPDATEBIN: path.join(T, 'upd'), NF_SHADOW: path.join(T, 'shadow'), NF_DIR: path.join(T, 'd'), NF_NFT: path.join(T, 'nft'), NFT_LOG: path.join(T, 'nft.log'), NIGHTFALL_SYS: FAN_SYS, NF_CONF: FAN_CONF });
const run = (script, args, extra) => { try { return cp.execFileSync('sh', [path.join(LIB, script)].concat(args), { env: Object.assign({}, ENV, extra || {}), timeout: 20000 }).toString(); } catch (e) { return String(e.stdout || ''); } };
let fail = 0; const bad = m => { console.log('ОШИБКА: ' + m); fail = 1; };
const EXEC = async (cmd, args) => {
	const n = path.basename(cmd);
	if (n === 'nightfall-stats') {
		const raw = run('nightfall-stats', args);
		try {
			const data = JSON.parse(raw);
			/* Keep the temperature series deterministic in this browser fixture. */
			data.temps = [ [ 'cpu-thermal', 52000 ] ];
			if (args[0] === 'full') {
				data.self = [[100,'collector',2048,100,1],[101,'observer',1024,30,1]];
				data.selfMeta = { lite: 0, observer: 1, bot: 0, step: 15, dnsRecords: 42, timing: [NOW,2,0], persistState: 0 };
				data.selfMeta.steer = { state: 'ready', checked: NOW, age: 2, entries: 486, uniqueIps: 213, pages: 8, ms: 175, peakKiB: 3072 };
			}
			return JSON.stringify(data);
		} catch (e) { return raw; }
	}
	if (n === 'nightfall-telegram-route') {
		if (args[0] === 'inspect') return JSON.stringify({ ok: true, steer: { found: true, version: '2.1.4' }, outputs: [
			{ id: 'steer:zm_vpn2', label: 'zm_vpn2 · group · wg2', table: 304, mark: '0x00500000', device: 'wg2', ready: true },
			{ id: 'steer:groupvpn', label: 'groupvpn · group · wg1', table: 300, mark: '0x00400000', device: 'wg1', ready: true },
			{ id: 'steer:offline', label: 'offline · interface · wg3', table: 305, mark: '0x00600000', device: 'wg3', ready: false }
		], interfaces: [] });
		if (args[0] === 'probe') {
			const candidate = args[1];
			const item = candidate === 'steer:zm_vpn2' ? { device: 'wg2', table: 304 } : candidate === 'steer:groupvpn' ? { device: 'wg1', table: 300 } : null;
			return JSON.stringify(item ? { ok: true, verified: true, source: 'steer', output: candidate, device: item.device, table: item.table } : { ok: false, error: 'выход недоступен' });
		}
		if (args[0] === 'apply') {
			const item = TG_ROUTE_OUTPUT === 'steer:groupvpn' ? { device: 'wg1', table: 300 } : { device: 'wg2', table: 304 };
			TG_ROUTE_ACTIVE = true;
			return JSON.stringify({ ok: true, active: true, mode: 'vpn', source: 'steer', uid: 104, table: item.table, device: item.device, output: TG_ROUTE_OUTPUT });
		}
		if (args[0] === 'status') {
			if (!TG_ROUTE_STATUS_OK) return JSON.stringify({ ok: false, error: 'fixture: route status unavailable' });
			const item = TG_ROUTE_OUTPUT === 'steer:groupvpn' ? { device: 'wg1', table: 300 } : { device: 'wg2', table: 304 };
			return JSON.stringify(TG_ROUTE_ACTIVE ? { ok: true, active: true, mode: 'vpn', source: 'steer', uid: 104, table: item.table, device: item.device, output: TG_ROUTE_OUTPUT } : { ok: true, active: false, mode: 'vpn', output: TG_ROUTE_OUTPUT });
		}
		const item = TG_ROUTE_OUTPUT === 'steer:groupvpn' ? { device: 'wg1', table: 300 } : { device: 'wg2', table: 304 };
		return JSON.stringify({ ok: true, active: TG_ROUTE_ACTIVE, mode: 'vpn', source: 'steer', uid: 104, table: item.table, device: item.device, output: TG_ROUTE_OUTPUT });
	}
	if (n === 'nightfall-notify') {
		if (args[0] === 'test-start') { TG_TEST_STARTS++; return '{"ok":true,"state":"running"}'; }
		if (args[0] === 'test-status') return '{"ok":true}';
		if (args[0] === 'health') return JSON.stringify({ ok: true, api: true, ms: 42, bot: 'fixture_bot', ts: NOW });
		if (args[0] === 'health-log') {
			const requestedRange = args[1] || '24h';
			TG_HEALTH_LOG_RANGES.push(requestedRange);
			/*
			 * Deterministic gate for the queued-range regression test. The test
			 * explicitly releases this exact RPC after observing pendingRange.
			 */
			const gate = TG_HEALTH_LOG_GATE;
			if (gate && !gate.started) {
				gate.range = requestedRange;
				gate.started = true;
				gate.startResolve();
				await gate.releasePromise;
				if (TG_HEALTH_LOG_GATE === gate) TG_HEALTH_LOG_GATE = null;
			}
			if (TG_HEALTH_LOG_DELAY_MS) {
				const delay = TG_HEALTH_LOG_DELAY_MS;
				TG_HEALTH_LOG_DELAY_MS = 0;
				await new Promise(resolve => setTimeout(resolve, delay));
			}
			const buckets = Array.from({ length: 48 }, (_, i) => i === 5 ? [ 0, 0 ] : i === 20 ? [ 40, 8 ] : i === 21 ? [ 10, 30 ] : [ 58, 0 ]);
			const api = Array.from({ length: 583 }, (_, i) => {
				const failed = i % 97 === 0;
				return [ NOW - 86399 + Math.round(i * 86399 / 582), failed ? 0 : 1, failed ? -1 : 150 + (i * 13) % 400, 10, 0, 20, 120 ];
			});
			return JSON.stringify({ ok: true, now: NOW, bot: { buckets, events: [ { kind: 'outage', ts: NOW - 120, start: NOW - 240, duration: 120 }, { kind: 'recovered', ts: NOW - 240, start: NOW - 365, duration: 125 }, { kind: 'recovered', ts: NOW - 500, start: NOW - 505, duration: 5 } ], last: [ NOW - 12, 1 ], start: NOW - 7200, err: { ts: NOW - 4000, text: 'fixture: timeout' } },
				stat: { n: 59, fail: 1, avg: 48, max: 77, parts: [ 10, 9, 20, 9 ] },
				probe: { enabled: true, interval: 300, last: NOW - 12, next: NOW + 288 }, api_last: NOW - 12, range: args[1] || '24h', api, outage: [ 0, 0 ],
				calls: [ [ 'bot', 'getUpdates', 2800, 12 ], [ 'bot', 'sendMessage', 41, 0 ], [ 'bot', 'answerCallbackQuery', 37, 1 ], [ 'notify', 'sendMessage', 9, 0 ], [ 'health', 'getMe', 48, 2 ] ] });
		}
		return '{"ok":true}';
	}
	if (n === 'nightfall-config' && args[0] === 'set') {
		CFG_SET_CALLS.push(args.slice());
		const value = args.find(x => x.startsWith('TG_ROUTE_OUTPUT='));
		if (value) TG_ROUTE_OUTPUT = value.slice('TG_ROUTE_OUTPUT='.length);
		return '{"ok":true}';
	}
	if (n === 'nightfall-config' && args[0] === 'get') return JSON.stringify({ ok: true, values: { FAN_MODE: 'auto', FAN_PWM_PATH: '', FAN_PWM_MAX: '255', FAN_RPM_PATH: '', FAN_ALERTS: '0', FAN_ALERT_PWM: '100', FAN_ALERT_HOLD: '300', FAN_ALERT_RISE: '2', FAN_ALERT_COOLDOWN: '21600', TG: '1', TG_ALERTS: '1', TG_BOT: '1', TG_CLEAN: '0', TG_UPDATES: '1', TG_SEC: '1', TG_WIDGETS: '0', TG_REPORT: '', TG_TOKEN: '123456:TESTTOKEN', TG_CHAT: '123456789', TG_USERS: '', TG_PROXY: '', TG_IFACE: '', TG_ROUTE_MODE: 'vpn', TG_ROUTE_OUTPUT: 'steer:zm_vpn2' } });
	if (n === 'nightfall-diag' && args[0] === 'check') return run(n, args, { PATH: DIAG_BIN + path.delimiter + ENV.PATH });
	if (n === 'nightfall-log' && args[0] === 'read' && args[1] === '1500')
		return JSON.stringify({ rows: [ ['12:00:00','err','uhttpd','Synthetic long token: ' + 'token'.repeat(100)] ] });
	if (n === 'nightfall-sec' || n === 'nightfall-diag' || n === 'nightfall-log') return run(n, args);
	if (n === 'nightfall-dns') return run(n, args, { NF_LOGREAD: path.join(T, 'dnslogread'), NF_UCI: path.join(T, 'uci_dns') });
	if (n === 'nightfall-history' && args[0] === 'wifi') {
		const history = wifiHistoryFixture(args, NOW);
		if (history) return JSON.stringify(history);
	}
	if (n === 'nightfall-history') return args[0] === 'apps' ? JSON.stringify({ enabled: 1, lite: 0, today: '20261118', iphist: args[1] === 'archive' ? [['20261112','192.168.1.20','203.0.113.42','VPN',1200,300]] : undefined, day: [["192.168.1.20", "ВКонтакте", "VPN", 1048576, 51200], ["192.168.1.20", "Прочее · okcdn.ru", "Direct", 2097152, 1024], ["192.168.1.20", "Прочее · Нет DNS-имени", "Unknown", 512000, 1000], ["192.168.1.20", "Telegram", "VPN", 256000, 1000]], hist: [] }) : args[0] === 'devices' ? JSON.stringify({ now: NOW, ts: NOW - 10, rate: [], day: [["192.168.1.20", 5000000, 1000000]], yday: [], neigh: [["192.168.1.20", "aa:bb:cc:dd:ee:01"]], info: {} }) : args[0] === 'wifi' && !args[1] ? JSON.stringify({ now: NOW, rows: [], events: [[NOW - 60, "aa:bb:cc:dd:ee:01", "join", "phy0"], [NOW - 120, "aa:bb:cc:dd:ee:01", "leave", "phy0"]] }) : args[0] === 'extip' ? JSON.stringify({ now: NOW, rows: [[NOW - 86400, "203.0.113.7", 0], [NOW - 60, "100.64.3.9", 1]] }) : args[0] === 'procmem' ? JSON.stringify({ now: NOW, rows: Array.from({ length: 8 }, (_, i) => [NOW - (7 - i) * 900, [["dnsmasq", 10000 + i * 3000], ["uhttpd", 3000]]]) }) : args[0] === 'known' ? '{"now":1794786100,"rows":[["AA:BB:CC:DD:EE:01","x",1794700000]]}' : args[0] === 'mode' ? '{"mode":"full","step":15}' : args[0] === 'journal' ? JSON.stringify({ now: NOW, rows: [[ NOW - 120, 'outage', 120, 'нет интернета' ], [ NOW - 600, 'boot', 0, 'Загрузка роутера' ]] }) : '{}';
	if (n === 'nightfall-block') return args[0] === 'log' ? JSON.stringify({ ok: true, log: [[ NOW - 20, 'aa:bb', 'Камера', 'on', 'вручную (интерфейс)' ], [ NOW - 10, 'aa:bb', 'Камера', 'off', 'по расписанию' ]] }) : '{"ok":true}';
	return '';
};
const BOOT = `
function E(tag, attr, data) {
	const el = document.createElement(tag);
	if (attr != null && (typeof attr !== 'object' || Array.isArray(attr) || attr instanceof Node)) { data = attr; attr = {}; }
	for (const k in (attr || {})) {
		const v = attr[k];
		if (typeof v === 'function') el.addEventListener(k, v);
		else if (k === 'class') el.className = v;
		else if (v === true || v === '') el.setAttribute(k, '');
		else if (v === false || v == null) continue;
		else el.setAttribute(k, v);
	}
	const add = d => { if (d == null || d === false) return; if (d instanceof Node) el.appendChild(d); else el.appendChild(document.createTextNode(String(d))); };
	// LuCI accepts a single element or a flat array at a card boundary.
	// Match that behavior here so a nested body cannot pass as two live DOM nodes.
	if (Array.isArray(data) && tag === 'section' && data[0]?.textContent?.includes('Wi-Fi клиенты'))
		data.forEach(add);
	else {
		const addNested = d => Array.isArray(d) ? d.forEach(addNested) : add(d);
		addNested(data);
	}
	return el;
}
window.E = E; window._ = s => s;
// LuCI's translate() result supports String.format(); emulate it only in this isolated test page.
if (!String.prototype.format) Object.defineProperty(String.prototype, 'format', {
	value: function() {
		const args = arguments; let i = 0;
		return String(this).replace(/%([%sdif])/g, (match, type) => {
			if (type === '%') return '%';
			const value = args[i++];
			if (value == null) return '';
			if (type === 'd' || type === 'i') return parseInt(value, 10);
			if (type === 'f') return parseFloat(value);
			return String(value);
		});
	},
	configurable: true
});
function SVG(tag, attrs, children) {
	const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
	for (const k in (attrs || {})) if (attrs[k] != null) el.setAttribute(k, attrs[k]);
	const add = d => { if (d == null) return; if (Array.isArray(d)) d.forEach(add); else el.appendChild(d); };
	add(children);
	return el;
}
window.SVG = SVG;
const ok = v => Promise.resolve(v);
window.L = { resolveDefault: (p, d) => Promise.resolve(p).catch(() => d), require: n => /overview/.test(n) ? ok({ blockCard: () => ({ el: E('div', { class: 'cbi-section' }, [ E('h3', {}, 'Доступ в интернет'), E('div', {}, 'карточка') ]), start() {} }) }) : ok({ identify: () => null, parseUA: () => null }), bind: (f, o) => f.bind(o) };
const viewM = { extend: o => o };
const rpcM = { declare: spec => (...a) => ok(spec.object === 'system' ? { model: 'Тестовый роутер', hostname: 'test' } : spec.object === 'luci' && spec.method === 'getInitList' ? { uhttpd: { enabled: true }, sysfixtime: { enabled: true }, example_script: { enabled: false } } : spec.object === 'service' && spec.method === 'list' ? { uhttpd: { instances: { main: { running: true } } } } : spec.object === 'network.interface' ? { interface: [] } : spec.object === 'luci-rpc' ? {} : spec.expect && Array.isArray(spec.expect.results) ? [] : {}) };
window.__historyAppCalls = { exec: [], exec_direct: [] };
const fsM = {
	exec: (c, a) => {
		if (String(c).split('/').pop() === 'nightfall-history' && a && a[0] === 'apps') window.__historyAppCalls.exec.push(a.slice());
		return window.__exec(c, a || []).then(s => ({ code: 0, stdout: s, stderr: '' }));
	},
	exec_direct: (c, a, type) => {
		if (String(c).split('/').pop() === 'nightfall-history' && a && a[0] === 'apps') window.__historyAppCalls.exec_direct.push({ args: a.slice(), type });
		return window.__exec(c, a || []).then(s => type === 'json' ? JSON.parse(s) : s);
	},
	read: () => ok(''), stat: () => ok(null), lines: () => ok([])
};
// Match LuCI's overlay, heading and .modal geometry: appending a bare panel
// below the page makes WebKit scroll the page instead of the dialog body.
const uiM = { addNotification() {}, showModal(t, c) {
	const overlay = document.getElementById('modal_overlay') || document.createElement('div');
	overlay.id = 'modal_overlay';
	if (!overlay.hasAttribute('tabindex')) {
		overlay.setAttribute('tabindex', '-1');
		// LuCI UI.cancelModal() clicks the first matching .btn, not the last.
		overlay.addEventListener('keydown', ev => {
			if (ev.key === 'Escape') overlay.querySelector('.right > button, .right > .btn, .button-row > .btn')?.click();
		});
	}
	const d = document.createElement('div'); d.id = 'mock-modal'; d.className = 'modal';
	const h = document.createElement('h4'); h.append(t); d.append(h); [].concat(c).forEach(x => d.append(x));
	overlay.replaceChildren(d); document.body.append(overlay); document.body.classList.add('modal-overlay-active'); overlay.focus(); return d;
}, hideModal() { document.getElementById('modal_overlay')?.remove(); document.body.classList.remove('modal-overlay-active'); }, tabs: {}, createHandlerFn: f => f };
// Smoke-тест проверяет статичный набор фикстур. Таймер LuCI-поллинга здесь отключён:
// периодический rerender заменял DOM вкладок во время Playwright click и вызывал случайные таймауты.
// Polling остаётся управляемым: тест запускает один tick после каждого переключения вкладки.
const pollM = { fn: null, add(f) { this.fn = f; }, remove() {}, start() {}, stop() {} };
window.__runMonitorTick = () => pollM.fn ? pollM.fn() : Promise.resolve();
const netM = { getWifiNetworks: () => ok([]), getHostHints: () => ok({ getMACHints: () => [] }) };
const baseclass = { extend: o => o };
const charts = new Function('baseclass', MODULES.Charts)(baseclass);
const modules = Object.entries(MODULES).map(([name, source]) => name === 'Charts' ? charts :
	new Function('baseclass', 'Charts', source)(baseclass, charts));
window.__mod = (new Function('view', 'rpc', 'fs', 'poll', 'ui', 'network', 'DevId', ...Object.keys(MODULES), SRC.replace(/^'require[^\\n]*\\n/gm, '')))(viewM, rpcM, fsM, pollM, uiM, netM, { identify: () => null }, ...modules);
`;
// Regression: the real router log severity controls must fit and be operable,
// including the filters previously clipped by .nfm-card on phones.
async function checkJournalFilterLayout(p, vn, vp, mobile) {
	const keys = ['all', 'warn', 'err', 'info', 'debug'];
	const attrs = ['data-nf-style', 'data-darkmode', 'data-nf-glass', 'data-nf-gtone'];
	const previous = await p.evaluate(attrs => ({values:attrs.map(a => document.documentElement.getAttribute(a)), maxWidth:document.getElementById('m').style.maxWidth}), attrs);
	const palettes = ['', 'mac', 'glass'].flatMap(style => ['false', 'true'].map(dark => [style, dark, dark === 'true' ? 'dark' : 'light']));
	palettes.push(['glass', 'true', 'light'], ['glass', 'false', 'dark']);
	try {
		for (const width of (mobile ? [320, vp.width] : [768, 900, vp.width])) {
			await p.setViewportSize({width, height:vp.height});
			// Simulate the native desktop sidebar at the 900px breakpoint; the
			// Monitor fixture itself has no LuCI sidebar.
			await p.evaluate(({width,previous}) => {document.getElementById('m').style.maxWidth=width===900?'580px':previous.maxWidth;}, {width,previous});
			for (const [style, dark, tone] of palettes) {
				await p.evaluate(({style, dark, tone}) => Object.assign(document.documentElement.dataset, {nfStyle:style, darkmode:dark, nfGlass:'on', nfGtone:tone}), {style,dark,tone});
				const label = `${vn}/${width}/${style || 'fluent'}/${dark}/${tone}`;
				const tabs = p.locator('.nfm-log-tabs');
				const geometry = await tabs.evaluate(el => {
					const t = el.getBoundingClientRect(), c = el.closest('.nfm-card').getBoundingClientRect();
					return { fits:t.left >= c.left - 1 && t.right <= c.right + 1 && t.right <= innerWidth + 1,
						wrap:getComputedStyle(el).flexWrap, rows:new Set([...el.querySelectorAll('button')].map(e=>Math.round(e.getBoundingClientRect().top))).size, buttons:[...el.querySelectorAll('button')].map(e => {const r=e.getBoundingClientRect(); return r.left >= c.left - 1 && r.right <= c.right + 1 && r.right <= innerWidth + 1;})};
				});
				if (!geometry.fits || geometry.buttons.length !== 5 || geometry.buttons.some(x => !x) || geometry.wrap !== 'wrap' || (width >= 1280 && geometry.rows !== 1)) {
					bad(label + ': clipped severity filter: ' + JSON.stringify(geometry)); continue;
				}
				for (const key of keys) {
					const btn = tabs.locator('button[data-k="' + key + '"]');
					await btn.scrollIntoViewIfNeeded();
					const hit = await btn.evaluate(e => {const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));});
					if (!hit) { bad(label + ': severity control is covered: ' + key); continue; }
					if (mobile) await btn.tap(); else await btn.click();
					if (!(await btn.evaluate(e => e.classList.contains('on')))) bad(label + ': severity click did not select ' + key);
				}
				const all = tabs.locator('button[data-k="all"]');
				await all.focus(); await all.press('Enter');
				if (!(await all.evaluate(e => e.classList.contains('on')))) bad(label + ': severity keyboard selection failed');
			}
		}
	} finally {
		await p.evaluate(({attrs,previous}) => {attrs.forEach((a,i) => previous.values[i] == null ? document.documentElement.removeAttribute(a) : document.documentElement.setAttribute(a,previous.values[i]));document.getElementById('m').style.maxWidth=previous.maxWidth;}, {attrs,previous});
		await p.setViewportSize(vp);
	}
}
// The actual Monitor opens these via ui.showModal() (the fixture supplies its shell).
async function checkReportModalContainment(p, vn, vp, kind) {
	const panel = p.locator('#mock-modal');
	const attrs = ['data-nf-style','data-darkmode','data-nf-glass','data-nf-gtone'];
	const old = await p.evaluate(attrs => attrs.map(a => [a,document.documentElement.getAttribute(a)]),attrs);
	try {
		for (const width of [320,375,390,768,1280]) {
			await p.setViewportSize({width,height:vp.height});
			for (const style of ['', 'glass', 'mac']) for (const dark of ['false','true']) for (const glass of ['on','off']) {
				await p.evaluate(({style,dark,glass}) => {
					Object.assign(document.documentElement.dataset,{nfStyle:style,darkmode:dark,nfGlass:glass,nfGtone:'auto'});
				},{style,dark,glass});
				const geometry = await panel.evaluate(el => {
					const r=el.getBoundingClientRect(), log=el.querySelector(':scope > .nfm-evlist');
					const buttons=[...el.querySelectorAll(':scope > .button-row > button')];
					return {modal:el.scrollWidth-el.clientWidth,
						log:log ? log.scrollWidth-log.clientWidth : 0,
						buttons:buttons.map(b=>{const x=b.getBoundingClientRect();return x.width>0 && x.left>=r.left-1 && x.right<=r.right+1;})};
				});
				if (geometry.modal>2 || geometry.log>2 || geometry.buttons.length!==(kind==='service'?1:3) || geometry.buttons.some(ok=>!ok))
					bad(vn + '/' + width + '/' + style + '/' + dark + '/' + glass + ': ' + kind + ' dialog overflow ' + JSON.stringify(geometry));
			}
		}
	} finally {
		await p.evaluate(old => old.forEach(([a,v])=>v===null ? document.documentElement.removeAttribute(a) : document.documentElement.setAttribute(a,v)),old);
		await p.setViewportSize(vp);
	}
}

(async () => {
	const b = await (process.env.NF_WIFI_ONLY && process.env.NF_WIFI_BROWSER === 'webkit' ? require('playwright').webkit : chromium).launch(process.env.NF_TEST_BROWSER_EXEC ? { executablePath: process.env.NF_TEST_BROWSER_EXEC } : {});
	const names = { wifi: 'Wi-Fi клиенты', devs: 'Доступ в интернет', apps: 'Трафик по категориям', diag: 'Диагностика сети', sec: 'Сводка безопасности', log: 'Журнал событий' };
	for (const [vn, vp] of [
		[ 'desktop', { width: 1280, height: 900 } ],
		[ 'mobile', { width: 390, height: 800 } ],
		[ 'iphone-15-pro-max', { width: 430, height: 932 } ],
		[ 'iphone-16-pro-max', { width: 440, height: 956 } ]
	]) {
		// Each viewport is an independent browser session; reset shared RPC fixtures and counters.
		TG_ROUTE_OUTPUT = 'steer:zm_vpn2';
		TG_ROUTE_ACTIVE = true;
		TG_ROUTE_STATUS_OK = true;
		TG_TEST_STARTS = 0;
		TG_HEALTH_LOG_DELAY_MS = 0; TG_HEALTH_LOG_RANGES.length = 0;
		CFG_SET_CALLS.length = 0;
		const mobile = vn !== 'desktop';
		// Each viewport starts with an available PWM sensor; the preceding viewport removes it to test disappearance.
		fs.writeFileSync(path.join(FAN_HW, 'pwm1'), '115\n');
		const p = await b.newPage({ viewport: vp, isMobile: mobile, hasTouch: mobile });
		const errs = [];
		p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
		await p.exposeFunction('__exec', (c, a) => EXEC(c, a));
		await p.exposeFunction('__setTgRouteActive', active => { TG_ROUTE_ACTIVE = !!active; });
		await p.exposeFunction('__setTgRouteStatusOk', ok => { TG_ROUTE_STATUS_OK = !!ok; });
		await p.exposeFunction('__getTgTestStarts', () => TG_TEST_STARTS);
		await p.exposeFunction('__getTgHealthLogRanges', () => TG_HEALTH_LOG_RANGES.slice());
		await p.exposeFunction('__setTgHealthLogDelay', ms => { TG_HEALTH_LOG_DELAY_MS = Math.max(0, Number(ms) || 0); });
		await p.exposeFunction('__holdNextTgHealthLog', () => {
			if (TG_HEALTH_LOG_GATE) return false;
			let startResolve, releaseResolve;
			const startedPromise = new Promise(resolve => { startResolve = resolve; });
			const releasePromise = new Promise(resolve => { releaseResolve = resolve; });
			TG_HEALTH_LOG_GATE = { range: '', started: false, startedPromise, releasePromise, startResolve, releaseResolve };
			return true;
		});
		await p.exposeFunction('__waitForHeldTgHealthLog', async () => {
			const gate = TG_HEALTH_LOG_GATE;
			if (!gate) return null;
			const started = await Promise.race([gate.startedPromise.then(() => true), new Promise(resolve => setTimeout(() => resolve(false), 5000))]);
			return started && gate === TG_HEALTH_LOG_GATE ? gate.range : null;
		});
		await p.exposeFunction('__releaseHeldTgHealthLog', () => {
			const gate = TG_HEALTH_LOG_GATE;
			if (!gate) return false;
			TG_HEALTH_LOG_GATE = null;
			gate.releaseResolve();
			return true;
		});
		await p.exposeFunction('__getHeldTgHealthLog', () => TG_HEALTH_LOG_GATE ? { range: TG_HEALTH_LOG_GATE.range, started: TG_HEALTH_LOG_GATE.started } : null);
		await p.route('**/*', r => {
			const u = new URL(r.request().url());
			if (u.pathname === '/page') return r.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="ru"><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><link rel=stylesheet href="http://t.local/c.css"></head><body><div id=m></div></body></html>' });
			if (u.pathname === '/c.css') return r.fulfill({ contentType: 'text/css', body: fs.readFileSync(CSS) });
			if (u.pathname === '/backgrounds/vicecoast.webp') return r.fulfill({ path: path.join(path.dirname(CSS), 'backgrounds/vicecoast.webp') });
			return r.fulfill({ status: 404, body: '' });
		});
		await p.goto('http://t.local/page');
		await p.addScriptTag({ content: 'const SRC = ' + JSON.stringify(SRC) + ';\nconst MODULES = ' + JSON.stringify(MODULES) + ';\n' + BOOT });
		await p.evaluate(async () => { const m = window.__mod; const d = await m.load(); document.getElementById('m').appendChild(m.render(d)); });
		await p.waitForTimeout(2500);
		await p.waitForFunction(() => window.__mod._state.last);
		if (process.env.NF_MONITOR_MATERIAL_ONLY || vn === 'desktop') {
			await require('./test-monitor-action-material')(p, !!process.env.NF_MONITOR_MATERIAL_ONLY && vn === 'desktop');
			if (process.env.NF_MONITOR_MATERIAL_ONLY) {
				await require('./test-monitor-vice-coast')(p);
				const materialErrors = errs.filter(e => !/Failed to load resource|404/.test(e));
				if (materialErrors.length) bad(vn + ': ' + materialErrors.join('; '));
				await p.close(); continue;
			}
		}
		await checkNativeWdsEntry(p, vn);
		if (process.env.NF_WIFI_ONLY) {
			await p.waitForFunction(() => window.__mod._state.last);
			await checkWifiClients(p, vn, vp, OUT);
			if (errs.length) bad(vn + ': ' + errs.join('; '));
			console.log('Wi-Fi clients: ' + vn + ' OK'); await p.close(); continue;
		}
		if (process.env.NF_UI_LAYOUT_ONLY) {
			await p.locator('.nfm-ti[data-ic="log"]').click();
			await p.evaluate(() => window.__runMonitorTick());
			await checkJournalFilterLayout(p, vn, vp, mobile);
			errs.filter(e => !/Failed to load resource|404/.test(e)).forEach(e => bad(vn + ': ' + e));
			await p.close(); continue;
		}
		const fanLegendSelector = '.nfm-legend .nfm-leg:has(.c-fan)';
		const initialFanLegend = (await p.locator(fanLegendSelector).textContent()).replace(/\s+/g, '');
		if (!(await p.locator(fanLegendSelector).isVisible()) || !initialFanLegend.includes('Кулер:45%(115/255)'))
			bad(vn + ': легенда PWM не показывает актуальное значение 45% (115/255): ' + initialFanLegend);

		/* The live chart needs at least one poll after the initial snapshot to have a time-series sample. */
		await p.evaluate(() => window.__runMonitorTick());
		await p.waitForTimeout(100);

		/* The fan tooltip row is present while the sensor supplies readings. */
		const plotWithFan = p.locator('.nfm-chart .nfm-plotw').first();
		/* On mobile, the chart is below the first viewport. Scroll it into the hit-test area before moving the pointer. */
		await plotWithFan.scrollIntoViewIfNeeded();
		const plotBoxWithFan = await plotWithFan.boundingBox();
		if (plotBoxWithFan) await p.mouse.move(plotBoxWithFan.x + plotBoxWithFan.width / 2, plotBoxWithFan.y + plotBoxWithFan.height / 2);
		const fanTipWithSensor = await p.evaluate(() => {
			const tip = document.querySelector('.nfm-chart .nfm-tip');
			return !!tip && !tip.hidden && Array.from(tip.querySelectorAll('.nfm-tip-r')).some(row => row.querySelector('.c-fan'));
		});
		if (!fanTipWithSensor) bad(vn + ': всплывающая подсказка графика «Последние 5 минут» не показывает PWM при наличии датчика');

		/* Exercise the dynamic legend at the boundaries and midpoint of the PWM range. */
		for (const sample of [ { pwm: 0, label: 'Кулер:0%(0/255)' }, { pwm: 128, label: 'Кулер:50%(128/255)' }, { pwm: 255, label: 'Кулер:100%(255/255)' } ]) {
			fs.writeFileSync(path.join(FAN_HW, 'pwm1'), sample.pwm + '\n');
			await p.evaluate(() => window.__runMonitorTick());
			await p.waitForTimeout(150);
			const value = (await p.locator(fanLegendSelector).textContent()).replace(/\s+/g, '');
			if (!value.includes(sample.label)) bad(vn + ': PWM ' + sample.pwm + ' не обновил числовую подпись: ' + value);
		}

		/* The fan series must not replace or hide CPU, memory, or temperature. */
		const otherSeries = await p.evaluate(() => {
			const plot = document.querySelector('.nfm-chart .nfm-plot');
			return [ 'cpu', 'mem', 'temp' ].map(key => {
				const legend = Array.from(document.querySelectorAll('.nfm-legend .nfm-leg')).find(el => el.querySelector('.c-' + key));
				const line = plot && plot.querySelector('.nfm-line.c-' + key + ':not(.nf-chart-dots)');
				return { key, legendVisible: !!legend && !legend.hidden, linePresent: !!line, lineData: !!line && !!line.getAttribute('d') };
			});
		});
		for (const item of otherSeries)
			if (!item.legendVisible || !item.linePresent || !item.lineData)
				bad(vn + ': серия ' + item.key + ' затронута добавлением PWM: ' + JSON.stringify(item));
		const fanModeUI = await p.evaluate(() => {
			const select = document.querySelector('select[aria-label="Источник данных вентилятора"]');
			const pwm = document.querySelector('input[aria-label="Путь к файлу PWM"]');
			const max = document.querySelector('input[aria-label="Максимальное значение PWM"]');
			const rpm = document.querySelector('input[aria-label="Путь к RPM (необязательно)"]');
			if (!select || !pwm || !max || !rpm) return { missing: true };
			const rows = [ pwm, max, rpm ].map(el => el.closest('.nfm-cfg-i'));
			const visibility = () => rows.map(el => getComputedStyle(el).display !== 'none');
			const auto = visibility();
			select.value = 'manual'; select.dispatchEvent(new Event('change', { bubbles: true }));
			const manual = visibility();
			select.value = 'off'; select.dispatchEvent(new Event('change', { bubbles: true }));
			const off = visibility();
			select.value = 'auto'; select.dispatchEvent(new Event('change', { bubbles: true }));
			return { auto, manual, off };
		});
		if (fanModeUI.missing || fanModeUI.auto.some(Boolean) || fanModeUI.manual.some(v => !v) || fanModeUI.off.some(Boolean))
			bad(vn + ': поля ручного sysfs-источника не переключаются по режиму: ' + JSON.stringify(fanModeUI));
		const fanCardCount = await p.evaluate(() => Array.from(document.querySelectorAll('.nfm-metric')).filter(x => x.textContent.includes('Вентилятор')).length);
		if (fanCardCount) bad(vn + ': лишняя карточка вентилятора вместо серии графика');
		fs.rmSync(path.join(FAN_HW, 'pwm1'), { force: true });
		await p.evaluate(() => window.__runMonitorTick()); await p.waitForTimeout(300);
		const fanLegendHidden = await p.evaluate(() => !Array.from(document.querySelectorAll('.nfm-legend .nfm-leg')).some(x => x.querySelector('.c-fan') && !x.hidden));
		if (!fanLegendHidden) bad(vn + ': легенда PWM осталась видимой без датчика');

		/* With no samples from the sensor, omit only the fan row from the tooltip. */
		await plotWithFan.scrollIntoViewIfNeeded();
		const plotBoxWithoutFan = await plotWithFan.boundingBox();
		if (plotBoxWithoutFan) await p.mouse.move(plotBoxWithoutFan.x + plotBoxWithoutFan.width / 2, plotBoxWithoutFan.y + plotBoxWithoutFan.height / 2);
		const tipStateWithoutSensor = await p.evaluate(() => {
			const tip = document.querySelector('.nfm-chart .nfm-tip');
			return { visible: !!tip && !tip.hidden, rows: tip ? Array.from(tip.querySelectorAll('.nfm-tip-r')).map(row => ({ text: row.textContent, fan: !!row.querySelector('.c-fan') })) : [] };
		});
		if (!tipStateWithoutSensor.visible) bad(vn + ': всплывающая подсказка графика «Последние 5 минут» не открылась без датчика вентилятора');
		if (tipStateWithoutSensor.rows.some(row => row.fan)) bad(vn + ': подсказка продолжает показывать PWM при отсутствии датчика');
		const otherTipRows = tipStateWithoutSensor.rows.map(row => row.text);
		for (const label of [ 'Процессор', 'Память', 'Температура' ])
			if (!otherTipRows.some(row => row.includes(label))) bad(vn + ': при отсутствии вентилятора пропала строка ' + label + ' из подсказки');
		const tabs = await p.$$eval('.nfm-tab.nfm-ti', els => els.map(e => e.getAttribute('data-ic')));
		for (const k of [ 'overview', 'net', 'wifi', 'devs', 'apps', 'procs', 'svcs', 'diag', 'sec', 'log', 'hist', 'tg', 'settings' ]) if (!tabs.includes(k)) bad(vn + ': нет вкладки ' + k);
		const navLayout = await p.$eval('.nfm-top .nfm-tabs', el => {
			const buttons = Array.from(el.querySelectorAll('.nfm-tab.nfm-ti'));
			const rects = buttons.map(b => b.getBoundingClientRect());
			return {
				count: buttons.length,
				clientWidth: el.clientWidth,
				scrollWidth: el.scrollWidth,
				overflowX: getComputedStyle(el).overflowX,
				rows: new Set(rects.map(r => Math.round(r.top))).size,
				rightOverflow: rects.length ? Math.max(...rects.map(r => r.right)) - el.getBoundingClientRect().right : 0
			};
		});
		/* На телефонах все 13 вкладок не должны сжиматься до нечитаемого размера:
		 * они остаются в одной строке и доступны горизонтальным свайпом.
		 * На десктопе сохраняем проверку отсутствия переполнения. */
		if (navLayout.count !== 13 || navLayout.rows !== 1)
			bad(vn + ': верхняя панель должна содержать 13 вкладок в одной строке: ' + JSON.stringify(navLayout));
		if (mobile) {
			if (!['auto', 'scroll'].includes(navLayout.overflowX) || navLayout.scrollWidth <= navLayout.clientWidth + 1)
				bad(vn + ': мобильные вкладки должны прокручиваться по горизонтали: ' + JSON.stringify(navLayout));
		} else if (navLayout.scrollWidth > navLayout.clientWidth + 1 || navLayout.rightOverflow > 1) {
			bad(vn + ': верхняя панель на десктопе не должна переполнять контейнер: ' + JSON.stringify(navLayout));
		}
		for (const k of [ 'overview', 'procs', 'wifi', 'devs', 'apps', 'svcs', 'diag', 'sec', 'log', 'net', 'hist', 'tg', 'settings' ]) {
			await p.click(`.nfm-tab.nfm-ti[data-ic="${k}"]`); await p.evaluate(() => window.__runMonitorTick()); await p.waitForTimeout(k === 'sec' || k === 'log' ? 3000 : 1500);
			const vis = await p.evaluate(() => Array.from(document.querySelectorAll('.nfm > div[hidden], .nfm > div:not([hidden])')).filter(x => !x.hasAttribute('hidden') && x.className === '').map(x => x.textContent.slice(0, 4000)).join('\n'));
			if (names[k] && !vis.includes(names[k])) bad(vn + ': вкладка ' + k + ' не показала «' + names[k] + '»');
			if (k === 'sec') {
				for (const w of [ 'неудачных входов', '203.0.113.5', 'dropbear', 'uhttpd', 'Камера', 'Web: TCP 8080', 'v1.0.0' ]) if (!vis.includes(w)) bad(vn + ': в «Безопасности» нет «' + w + '»');
				await p.screenshot({ path: path.join(OUT, 'monitor-sec-' + vn + '.png'), fullPage: true });
			}
			if (k === 'svcs') {
				const details = p.locator('.nfm-svc-scripts');
				const summary = details.locator('.nfm-disclosure-summary');
				const icon = summary.locator('.nfm-disclosure-chevron');
				await summary.waitFor({ state: 'visible' });
				const before = await icon.evaluate(el => ({ transform: getComputedStyle(el, '::before').transform, marker: getComputedStyle(el.parentElement).listStyleType, width: el.getBoundingClientRect().width }));
				if (before.marker !== 'none' || before.width < 14 || await details.evaluate(el => el.open))
					bad(vn + ': некорректный закрытый значок списка скриптов');
				await summary.click();
				await p.waitForTimeout(200);
				const after = await icon.evaluate(el => getComputedStyle(el, '::before').transform);
				if (!(await details.evaluate(el => el.open)) || before.transform === after || !(await details.locator('.nfm-svc').first().isVisible()))
					bad(vn + ': значок или список скриптов не раскрылся');
				// Actual refresh() rebuilds the service rows every poll. The summary
				// must survive, preserving native open state and keyboard focus.
				await summary.focus();
				await summary.evaluate(el => { el.dataset.nfTestIdentity = 'original'; });
				for (let i = 0; i < 3; i++) {
					await p.evaluate(() => window.__runMonitorTick());
					if (!(await details.evaluate(el => el.open)) || !(await details.locator('.nfm-svc').first().isVisible()) ||
						await summary.getAttribute('data-nf-test-identity') !== 'original' ||
						!(await summary.evaluate(el => document.activeElement === el)))
						bad(vn + ': список скриптов свернулся или потерял фокус при обновлении');
				}
				await p.screenshot({ path: path.join(OUT, 'monitor-services-' + vn + '.png') });
				await summary.focus();
				await p.keyboard.press('Enter');
				if (await details.evaluate(el => el.open)) bad(vn + ': список скриптов не свернулся с клавиатуры');
				await p.evaluate(() => window.__runMonitorTick());
				if (await details.evaluate(el => el.open)) bad(vn + ': закрытый список скриптов сам раскрылся при обновлении');
				await summary.click();
				const search = p.locator('input.nfm-in[type="search"]:visible');
				await search.fill('nf-no-such-service-fixture');
				if (await details.count()) bad(vn + ': пустой результат поиска оставил список скриптов');
				await search.fill('');
				if (!(await details.evaluate(el => el.open))) bad(vn + ': список скриптов потерял состояние после очистки поиска');
				await summary.click();
				await p.locator('.nfm-svc').filter({ hasText: 'uhttpd' }).getByRole('button', { name:'Журнал', exact:true }).click();
				await p.locator('#mock-modal .nfm-evlist').getByText(/Synthetic long token/).waitFor();
				await checkReportModalContainment(p,vn,vp,'service');
				await p.locator('#mock-modal').getByRole('button',{name:'Закрыть',exact:true}).click();
			}
			if (k === 'log') {
				for (const w of [ 'Обрыв связи', 'Камера: доступ закрыт', 'Камера: доступ открыт' ]) if (!vis.includes(w)) bad(vn + ': в «Журнале» нет «' + w + '»');
				await p.fill('.nfm-search[aria-label="Поиск по журналу"]', 'расписанию'); await p.waitForTimeout(300);
				const f = await p.evaluate(() => Array.from(document.querySelectorAll('.nfm-ev-i')).filter(e => e.offsetParent).map(e => e.textContent).join('|'));
				if (!f.includes('открыт') || f.includes('Обрыв')) bad(vn + ': поиск по журналу не отфильтровал: ' + f);
				await p.screenshot({ path: path.join(OUT, 'monitor-log-' + vn + '.png') });
			}
			if (k === 'sec') {
				p.once('dialog', d => d.accept());
				await p.click('text=Закрыть на 24 ч >> nth=0'); await p.waitForTimeout(800);
				const lg = fs.readFileSync(path.join(T, 'nft.log'), 'utf8');
				if (!lg.includes('add element inet nightfall_ban b4 { 203.0.113.5 timeout 24h }')) bad(vn + ': кнопка «Закрыть на 24 ч» не закрыла адрес: ' + lg);
				await p.waitForTimeout(1500);
				const t2 = await p.evaluate(() => document.body.textContent);
				if (!t2.includes('23h59m10s')) bad(vn + ': список закрытых адресов не показал срок');
			}
			if (k === 'log') {
				await p.waitForTimeout(1500);
				const rl = await p.evaluate(() => Array.from(document.querySelectorAll('.nfm-rlog .nfm-ev-i')).map(e => e.textContent).join('|'));
				if (!rl.includes('dropbear') || !rl.includes('Bad password attempt')) bad(vn + ': журнал роутера пуст: ' + rl.slice(0, 80));
				const severity = await p.evaluate(() => ({
					err: document.querySelectorAll('.nfm-rlog-item > .nfm-ev-i.crit').length,
					warn: document.querySelectorAll('.nfm-rlog-item > .nfm-ev-i.warn').length,
					detail: !!document.querySelector('.nfm-rlog-item > .nfm-ev-i.crit + .nfm-log-detail'),
					controls: !!document.querySelector('.nfm-log-tools') && !!document.querySelector('.nfm-log-summary')
				}));
				if (severity.err < 1) bad(vn + ': уровень kern.err не выделен как ошибка');
				if (severity.warn < 1) bad(vn + ': метка steer[warn] не распознана как предупреждение');
				const cronDispatch = await p.evaluate(() => Array.from(document.querySelectorAll('.nfm-rlog-item')).some(e => e.textContent.includes('backend.sh zm_watch') && !!e.querySelector('.nfm-log-level.notice')));
				if (!cronDispatch) bad(vn + ': обычный запуск cron ошибочно классифицирован как ошибка');
				if (!severity.detail || !severity.controls) bad(vn + ': не отображаются подробности или инструменты журнала');
				const intelligence = await p.evaluate(() => ({
					wan: Array.from(document.querySelectorAll('.nfm-log-diagnostic')).some(e => e.textContent.includes('WAN / интернет')),
					dns: Array.from(document.querySelectorAll('.nfm-log-diagnostic')).some(e => e.textContent.includes('DNS')),
					repeat: Array.from(document.querySelectorAll('.nfm-log-repeat')).some(e => e.textContent.includes('× 3'))
				}));
				if (!intelligence.wan || !intelligence.dns) bad(vn + ': диагностика не выявила тестовые WAN/DNS события');
				if (!intelligence.repeat) bad(vn + ': одинаковые сообщения не сгруппированы');
				const repeatedGroup = p.locator('.nfm-rlog-item:has(.nfm-log-repeat)').first();
				const repeatedKey = await repeatedGroup.getAttribute('data-log-key');
				const fullWidth = () => p.locator('.nfm-log-workspace').evaluate(box =>
					!box.querySelector('.nfm-rlog-item[open]') && box.querySelector('.nfm-rlog').offsetWidth >= box.clientWidth - 1);
				if (!await fullWidth()) bad(vn + ': без выбора под детали осталось пустое место');
				await repeatedGroup.locator('summary').click();
				await p.waitForTimeout(100);
				const layout = await repeatedGroup.evaluate(item => {
					const box = item.closest('.nfm-log-workspace').getBoundingClientRect();
					const list = item.closest('.nfm-rlog').getBoundingClientRect();
					const row = item.querySelector('summary').getBoundingClientRect();
					const panel = item.querySelector('.nfm-log-detail').getBoundingClientRect();
					return panel.width > 0 && panel.right <= box.right + 1 &&
						(box.width >= 960 ? panel.left >= list.right - 1 : panel.top >= row.bottom - 1);
				});
				if (!layout) bad(vn + ': детали перекрывают журнал или выходят за границы');
				await p.evaluate(() => window.__runMonitorTick());
				const stayedOpen = await p.evaluate(key => { const el = Array.from(document.querySelectorAll('.nfm-rlog-item')).find(x => x.getAttribute('data-log-key') === key); return !!el && el.open; }, repeatedKey);
				if (!stayedOpen) bad(vn + ': раскрытая группа повторов свернулась после обновления интерфейса');
				const currentRepeated = p.locator('.nfm-rlog-item[data-log-key]').filter({ has: p.locator('.nfm-log-repeat') }).first();
				for (const selector of ['.nfm-log-close', '.nfm-log-detail > button']) {
					const control = currentRepeated.locator(selector);
					await control.focus();
					await p.evaluate(() => window.__runMonitorTick());
					if (!await control.evaluate(el => el === document.activeElement)) bad(vn + ': опрос журнала сбросил фокус с ' + selector);
				}
				await p.keyboard.press('Escape');
				if (!await currentRepeated.locator('summary').evaluate(el => !el.parentElement.open && el === document.activeElement))
					bad(vn + ': Escape после опроса не закрыл детали с возвратом фокуса к записи');
				await p.evaluate(() => window.__runMonitorTick());
				if (!await currentRepeated.locator('summary').evaluate(el => el === document.activeElement))
					bad(vn + ': опрос сбросил фокус с закрытой записи');
				const stayedClosed = await p.evaluate(key => { const el = Array.from(document.querySelectorAll('.nfm-rlog-item')).find(x => x.getAttribute('data-log-key') === key); return !!el && !el.open; }, repeatedKey);
				if (!stayedClosed) bad(vn + ': закрытая группа самопроизвольно раскрылась после обновления интерфейса');
				if (!await fullWidth()) bad(vn + ': после закрытия журнал не вернулся на всю ширину');
				await currentRepeated.locator('summary').click();
				// Local LuCI often runs over HTTP: its copy fallback must not strand keyboard focus on body.
				await p.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined }));
				try {
					const copyGroup = currentRepeated.locator('.nfm-log-detail > button');
					await copyGroup.focus();
					await p.keyboard.press('Enter');
					if (!await copyGroup.evaluate(el => document.activeElement === el)) bad(vn + ': HTTP-копирование сбросило фокус с кнопки');
					await p.keyboard.press('Escape');
					if (!await fullWidth()) bad(vn + ': после HTTP-копирования Escape не закрыл детали');
				} finally { await p.evaluate(() => { delete navigator.clipboard; }); }
				await currentRepeated.locator('summary').click();
				await currentRepeated.locator('.nfm-log-close').click();
				if (!await fullWidth()) bad(vn + ': кнопка закрытия не вернула полный список');
				await p.locator('.nfm-log-diagnostic').filter({ hasText: 'WAN / интернет' }).click();
				await p.waitForTimeout(200);
				const diagFits = await p.locator('.nfm-log-diagnostic-list').evaluate(list => {
					const buttons = Array.from(list.children, button => button.getBoundingClientRect());
					return list.scrollWidth <= list.clientWidth + 1 && buttons.every((a, i) => buttons.slice(i + 1).every(b =>
						a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top));
				});
				if (!diagFits) bad(vn + ': подсказка активного фильтра перекрывает соседние кнопки');
				const activeDiagnostic = p.locator('.nfm-log-diagnostic.on');
				await activeDiagnostic.focus();
				await p.evaluate(() => window.__runMonitorTick());
				if (!await activeDiagnostic.evaluate(el => el === document.activeElement))
					bad(vn + ': опрос сбросил фокус с диагностики');
				const logSearch = p.locator('.nfm-log-filters input');
				await logSearch.focus();
				await p.evaluate(() => window.__runMonitorTick());
				if (!await logSearch.evaluate(el => el === document.activeElement))
					bad(vn + ': опрос журнала перехватил фокус у поиска');
				const focused = await p.evaluate(() => ({
					text: Array.from(document.querySelectorAll('.nfm-rlog-item')).map(e => e.textContent).join('|'),
					active: Array.from(document.querySelectorAll('.nfm-log-diagnostic.on')).map(e => e.textContent).join('|')
				}));
				if (!focused.active.includes('WAN / интернет') || !focused.text.includes('netifd') || focused.text.includes('dropbear') || focused.text.includes('dnsmasq')) bad(vn + ': фильтр WAN не ограничил записи: ' + focused.text.slice(0, 160));
				await p.locator('.nfm-log-diagnostic.on').filter({ hasText: 'WAN / интернет' }).click();
				await p.click('button:has-text("Повторы: сгруппированы")');
				await p.waitForTimeout(200);
				if (await p.locator('.nfm-log-repeat').count()) bad(vn + ': отключение группировки не показало отдельные записи');
				await p.click('button:has-text("Повторы: отдельно")');
				await p.fill('.nfm-search[aria-label="Поиск по журналу роутера"]', 'luci'); await p.waitForTimeout(300);
				const f2 = await p.evaluate(() => Array.from(document.querySelectorAll('.nfm-rlog .nfm-ev-i')).map(e => e.textContent).join('|'));
				if (f2.includes('dropbear') || !f2.includes('failed login')) bad(vn + ': поиск по журналу роутера не сработал: ' + f2.slice(0, 80));
			}
			if (k === 'overview') {
				await p.waitForTimeout(1500);
				const ot = await p.evaluate(() => document.body.textContent);
				for (const w of [ 'Сейчас больше всех', 'Сеть сейчас', 'Перезагрузить роутер', 'Подробнее во вкладке «Сеть»' ]) if (!ot.includes(w)) bad(vn + ': в «Обзоре» нет «' + w + '»');
				if (!/Всё в порядке|Есть замечания|Требует внимания/.test(ot)) bad(vn + ': нет строки-вывода в «Обзоре»');
				const trigger = p.locator('.nfm-top .nfm-quick-trigger'), panel = p.locator('dialog.nfm-quick');
				if (await panel.isVisible()) bad(vn + ': панель открыта по умолчанию');
				await trigger.click();
				if (!await panel.isVisible() || await panel.locator('.nfm-act').count() !== 8 ||
					await panel.evaluate(el => el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().bottom > innerHeight + 1))
					bad(vn + ': неверная геометрия или состав быстрых действий');
				await p.keyboard.press('Escape');
				await panel.waitFor({ state: 'hidden' });
				if (await p.locator('.nfm-shortcuts .nfm-act').count() !== 5 || await panel.locator('.nfm-act.danger').count() !== 1)
					bad(vn + ': проверьте профильные действия и перезагрузку в меню');
				const self = p.locator('.nfm-self-monitor');
				if (await self.count() !== 1) bad(vn + ': нет блока мониторинга Nightfall');
				else {
					const own = await self.textContent();
					const steer = await self.locator('.nfm-self-steer').innerText();
					for (const w of ['Steer DNS Map','486','213','175']) if (!steer.includes(w)) bad(vn + ': Steer missing ' + w);
					for (const w of ['Ресурсы Nightfall','Collector','DNS Observer','Telegram Bot','Telegram Notify','42']) if (!own.includes(w)) bad(vn + ': в мониторинге Nightfall нет ' + w);
					const geom = await self.evaluate(el => ({ right: el.getBoundingClientRect().right, width: innerWidth, scroll: el.scrollWidth, client: el.clientWidth }));
					if (geom.right > geom.width + 1 || geom.scroll > geom.client + 3) bad(vn + ': мониторинг Nightfall выходит за ширину экрана');
					if (await self.evaluate(el => el.classList.contains('nfm-card'))) bad(vn + ': внешняя карточка мониторинга вернулась');
					if (await self.locator('.nfm-self-table .nfm-self-state.ok').count() !== 2) bad(vn + ': неверные активные компоненты мониторинга');
					const selfLayout = await self.evaluate(el => {
						const cards = Array.from(el.querySelector('.nfm-self-content').children);
						const a = cards[0].getBoundingClientRect(), b = cards[1].getBoundingClientRect();
						const plot = cards[0].querySelector('.nfm-chart').getBoundingClientRect();
						return { sameRow: Math.abs(a.top - b.top) < 2, delta: Math.abs(a.bottom - b.bottom),
							plotHeight: plot.height, chartGap: a.bottom - plot.bottom, count: el.querySelectorAll('.nfm-self-diag-tile').length,
							success: !!el.querySelector('.nfm-self-diag-value .nfm-self-state.ok') };
					});
					if (selfLayout.sameRow && selfLayout.delta > 2) bad(vn + ': карточки графика и компонентов разной высоты');
					if (selfLayout.plotHeight < 156 || selfLayout.chartGap > 25) bad(vn + ': график не заполняет карточку');
					if (selfLayout.count !== 4 || !selfLayout.success) bad(vn + ': неверное оформление диагностических показателей');
					// The full sample fixture reports 3 MiB RSS, so the right axis
					// is 0..5 MiB. On the chart's 100-unit SVG the line must be
					// at y=40.1, not clipped to the CPU axis maximum (y=0.5).
					const memLine = self.locator('.nfm-self-chart-card .nfm-plot .nfm-line.c-mem:not(.nf-chart-dots)');
					const memPath = await memLine.getAttribute('d');
					const memDots = self.locator('.nfm-self-chart-card .nfm-plot .nf-chart-dots.c-mem');
					if (await memDots.count() && (await memDots.getAttribute('d') || '').trim()) bad(vn + ': штатный вид RSS не должен рисовать точки измерений');
					const memY = memPath && memPath.match(/^M[\d.]+\s+([\d.]+)/);
					if (!memY || Math.abs(Number(memY[1]) - 40.1) > 0.2)
						bad(vn + ': линия RSS не соответствует правой шкале: ' + memPath);
					const summary = self.locator('.nfm-self-summary');
					const heading = await summary.locator('.nfm-self-heading').evaluate(el => {
						const icon = el.querySelector('svg').getBoundingClientRect();
						const style = getComputedStyle(el);
						return { iconWidth: icon.width, iconHeight: icon.height, height: el.getBoundingClientRect().height, nowrap: style.whiteSpace === 'nowrap' };
					});
					if (heading.iconWidth > 18 || heading.iconHeight > 18 || heading.height > 22 || !heading.nowrap)
						bad(vn + ': заголовок ресурсов Nightfall слишком большой или переносится');
					const details = self.locator('.nfm-self-details');
					const storage = self.locator('.nfm-self-footer-meta');
					if (await storage.locator('details, summary').count()) bad(vn + ': хранилище не должно сворачиваться');
					if (await storage.locator('.nfm-self-disk:visible').count() !== 2) bad(vn + ': отсутствуют видимые плитки файловых систем');
					if (await storage.locator('.nfm-self-time-tile').count() !== 2) bad(vn + ': отсутствуют плитки времени хранилища');
					if (!(await storage.locator('.nfm-self-time-tile time').first().getAttribute('datetime'))) bad(vn + ': время последнего учёта не отображается');
					if (!(await self.locator('.nfm-self-diagnostics > .nfm-self-sample time').getAttribute('datetime'))) bad(vn + ': время последнего замера не отображается в четвёртой плитке');
					const diag = await self.locator('.nfm-self-footer > .nfm-self-diagnostics').evaluate(el => {
						const rects = Array.from(el.children, c => c.getBoundingClientRect());
						return { widths: rects.map(r => r.width), overflow: el.scrollWidth > el.clientWidth + 3 };
					});
					if (diag.overflow || Math.max(...diag.widths) - Math.min(...diag.widths) > 2) bad(vn + ': диагностические плитки несимметричны');
					const storageGeom = await storage.evaluate(el => ({ scroll: el.scrollWidth, client: el.clientWidth, right: el.getBoundingClientRect().right, width: innerWidth }));
					if (storageGeom.scroll > storageGeom.client + 3 || storageGeom.right > storageGeom.width + 1) bad(vn + ': хранилище выходит за ширину экрана');
					await summary.click();
					if (await details.evaluate(el => el.open)) bad(vn + ': мониторинг Nightfall не сворачивается');
					await summary.click();
					if (!(await details.evaluate(el => el.open))) bad(vn + ': мониторинг Nightfall не раскрывается');
				}
				await p.screenshot({ path: path.join(OUT, 'monitor-overview-' + vn + '.png') });
			}
			if (k === 'wifi') {
				await checkWifiClients(p, vn, vp, OUT);
				const wt = await p.evaluate(() => document.body.textContent);
				for (const w of [ 'Диапазоны: 2,4 и 5 ГГц', 'Рекомендации', 'Подключения и отключения', 'подключился', 'отключился' ]) if (!wt.includes(w)) bad(vn + ': в «Wi‑Fi» нет «' + w + '»');
			}
			if (k === 'sec') {
				const st = await p.evaluate(() => document.body.textContent);
				for (const w of [ 'Проверки настроек', 'Пароль root не задан', 'Сеть «Guest» без пароля', 'LuCI доступен по http' ]) if (!st.includes(w)) bad(vn + ': в «Безопасности» нет «' + w + '»');
			}
			if (k === 'log') {
				const csv = await p.evaluate(() => !!Array.from(document.querySelectorAll('button')).find(b => b.textContent === 'Скачать CSV'));
				if (!csv) bad(vn + ': нет кнопки «Скачать CSV»');
				await p.selectOption('select[aria-label="Период"]', '86400'); await p.waitForTimeout(300);
			}
			if (k === 'net') {
				await p.waitForTimeout(1500);
				const dn = await p.evaluate(() => document.body.textContent);
				if (!dn.includes('DNS-запросы') || !dn.includes('Куда чаще обращаются')) bad(vn + ': нет карточки DNS во вкладке «Сеть»');
				if (!dn.includes('Адрес WAN и CGNAT') || !dn.includes('CGNAT')) bad(vn + ': нет карточки CGNAT во вкладке «Сеть»');
			}
			if (k === 'diag') {
				await p.click('text=Проверить всё: шлюз, интернет, DNS');
				await p.waitForFunction(() => document.querySelector('.nfm-diag-out')?.textContent.includes('DNS: google.com'), null, { timeout: 10000 });
				const o = await p.evaluate(() => document.querySelector('.nfm-diag-out').textContent);
				if (!['Шлюз 192.0.2.1: 9 мс', 'Интернет: 1.1.1.1 — 9 мс', 'DNS: google.com разрешается'].every(x => o.includes(x)))
					bad(vn + ': неожиданный вывод проверки сетевой диагностики: ' + o);
			}
			if (k === 'settings') {
				const settings = p.locator('.nfm-settings');
				const groups = settings.locator('.nfm-cfg-g');
				if (await groups.count() !== 7 || await settings.locator('.nfm-cfg-g[open]').count() !== (mobile ? 1 : 7))
					bad(vn + ': неверный набор открытых разделов настроек');
				if (await settings.locator('.nfm-act.danger').count() || !await settings.locator('input[aria-label="Режим Lite"]').isVisible())
					bad(vn + ': ожидается режим мониторинга без кнопки перезагрузки');
				for (const group of await groups.all()) {
					if (!await group.evaluate(el => el.open)) await group.locator('summary').click();
				}
				const layout = await settings.evaluate(el => {
					const columns = [...el.querySelectorAll('.nfm-cfg-column')];
					const rows = [...el.querySelectorAll('.nfm-cfg-i,.nfm-cfg-g,.nfm-act')];
					return {
						cols: new Set(columns.map(c => c.getBoundingClientRect().left)).size,
						overflow: rows.some(r => r.scrollWidth > r.clientWidth + 2),
						storage: !!el.querySelector('.nfm-cfg-backup')?.closest('details').querySelector('input[aria-label="Папка для сохранения истории"]')
					};
				});
				if (layout.cols !== (mobile ? 1 : 2) || layout.overflow || !layout.storage)
					bad(vn + ': компоновка настроек ' + JSON.stringify(layout));
				// Glass settings fields and secondary actions must retain their outline
				// before focus; exercise the real settings card in both tones.
				const savedSettingsTheme = await p.evaluate(() => {
					const root = document.documentElement;
					return ['data-nf-style','data-nf-glass','data-nf-gtone','data-darkmode'].map(k => [k,root.getAttribute(k)]);
				});
				for (const style of ['glass','mac']) {
					for (const tone of ['light','dark']) {
						await p.evaluate(({style,tone}) => {
							const root = document.documentElement;
							root.setAttribute('data-nf-style',style); root.setAttribute('data-nf-glass','on');
							root.setAttribute('data-nf-gtone',tone);
							if (tone === 'dark') root.setAttribute('data-darkmode','true'); else root.removeAttribute('data-darkmode');
							if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
						},{style,tone});
						// Read settled borders, not the initial frame of a CSS color transition.
						await p.evaluate(async () => {
							const card = document.querySelector('.nfm-cfg-settings-card');
							const transitions = card.getAnimations({ subtree: true }).filter(a => a instanceof CSSTransition);
							await Promise.allSettled(transitions.map(a => a.finished));
						});
						const outlines = await p.evaluate(() => {
							const card = document.querySelector('.nfm-cfg-settings-card');
							const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
							const ctx = canvas.getContext('2d');
							return [...card.querySelectorAll('input.nfm-in,select.nfm-in,textarea.nfm-in,.nfm-cfg-actions .nfm-act:not(:first-child),.nfm-cfg-backup .nfm-act')]
								.filter(el => el.getClientRects().length && getComputedStyle(el).visibility === 'visible')
								.map(el => {
									const css = getComputedStyle(el);
									ctx.clearRect(0,0,1,1); ctx.fillStyle = css.borderTopColor; ctx.fillRect(0,0,1,1);
									const alpha = ctx.getImageData(0,0,1,1).data[3], width = parseFloat(css.borderTopWidth);
									return { name: el.getAttribute('aria-label') || el.textContent.trim(), color: css.borderTopColor,
										style: css.borderTopStyle, width, alpha, ok: css.borderTopStyle === 'solid' && width >= 1 && alpha >= 60 };
								});
						});
						if (outlines.length < 4 || outlines.some(x => !x.ok))
							bad(vn + ': ' + style + '/' + tone + ': invisible settings control outline: ' + JSON.stringify(outlines.filter(x => !x.ok)) + ' count=' + outlines.length);
					}
				}
				await p.evaluate(attrs => {
					for (const [k,v] of attrs) { if (v === null) document.documentElement.removeAttribute(k); else document.documentElement.setAttribute(k,v); }
				},savedSettingsTheme);
				const help = p.locator('.nfm-cfg-help');
				const helpSummary = help.locator('.nfm-disclosure-summary');
				const helpIcon = helpSummary.locator('.nfm-disclosure-chevron');
				await helpSummary.waitFor({ state: 'visible' });
				const before = await helpIcon.evaluate(el => ({ transform: getComputedStyle(el, '::before').transform, marker: getComputedStyle(el.parentElement).listStyleType, width: el.getBoundingClientRect().width }));
				if (before.marker !== 'none' || before.width < 14 || await help.evaluate(el => el.open))
					bad(vn + ': некорректный закрытый значок справки');
				await helpSummary.click();
				await p.waitForTimeout(200);
				const after = await helpIcon.evaluate(el => getComputedStyle(el, '::before').transform);
				if (!(await help.evaluate(el => el.open)) || before.transform === after || !(await help.locator(':scope > div').isVisible()))
					bad(vn + ': значок или справка не раскрылись');
				await helpSummary.focus();
				await p.keyboard.press('Enter');
				if (await help.evaluate(el => el.open)) bad(vn + ': справка не свернулась с клавиатуры');
				const st = await p.locator('.nfm-settings').textContent();
				if (!st.includes('Настройки мониторинга') || !st.includes('Хранение истории'))
					bad(vn + ': во вкладке «Настройки» отсутствуют общие параметры мониторинга');
				if (st.includes('Токен бота') || st.includes('Маршрут Telegram'))
					bad(vn + ': настройки Telegram должны находиться только во вкладке TG Bot');
			}
			if (k === 'tg') {
				const tt = await p.evaluate(() => document.querySelector('.nfm-tg-page')?.textContent || '');
				for (const w of [ 'Telegram-бот', 'Маршрут Telegram', 'Система', 'Прокси', 'VPN', 'Сохранить настройки' ])
					if (!tt.includes(w)) bad(vn + ': во вкладке TG Bot нет «' + w + '»');
								const legacyTopVisible = await p.locator('.nfm-top-device').evaluate(el => !el.hasAttribute('hidden'));
				if (legacyTopVisible) bad(vn + ': старая строка модели и аптайма должна скрываться на вкладке TG Bot');
const tgIcon = await p.$eval('.nfm-tab[data-ic="tg"]', el => {
					const css = getComputedStyle(el, '::before');
					return css.maskImage || css.webkitMaskImage || css.getPropertyValue('--ic');
				});
				if (!tgIcon || tgIcon === 'none') bad(vn + ': у вкладки TG Bot отсутствует SVG-значок');
				if (!tt.includes('Маршрут ядра активен')) bad(vn + ': не показано фактическое состояние активного маршрута');
				const outputList = p.locator('.nfm-tg-output-list');
				const openTg = async key => {
					await p.locator('.nfm-tg-page [data-open="' + key + '"]').first().click();
					const modal = p.locator('dialog.nfm-tg-dialog[open][data-panel="' + key + '"]');
					await modal.waitFor({ state: 'visible', timeout: 4000 });
					const overflow = await modal.locator('.nfm-tg-scroll').evaluate(el => el.scrollWidth - el.clientWidth);
					if (overflow > 2) bad(vn + ': horizontal overflow in ' + key + ': ' + overflow);
				};
				const closeTg = async () => {
					await p.keyboard.press('Escape');
					await p.waitForFunction(() => !document.querySelector('.nfm-tg-dialog[open]'));
				};
				if (await p.locator('.nfm-tg-metric').count() !== 4 || await p.locator('.nfm-tg-dialog[open]').count())
					bad(vn + ': TG Bot compact dashboard missing');
				// The dashboard strip/metrics and shared top controls are not .nfm-card.
				// Exercise their real DOM across appearance modes, including the opposite
				// glass tone, and ensure the ordinary cards still use the same material.
				const materialFailures = await p.evaluate(() => {
					const root = document.documentElement, failures = [];
					const attrs = ['data-nf-style','data-nf-glass','data-nf-gtone','data-darkmode'];
					const saved = attrs.map(k => [k,root.getAttribute(k)]);
					const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
					const ctx = canvas.getContext('2d');
					const pixel = color => {
						ctx.clearRect(0,0,1,1); ctx.fillStyle = color; ctx.fillRect(0,0,1,1);
						return [...ctx.getImageData(0,0,1,1).data];
					};
					const styleOf = el => {
						const css = getComputedStyle(el);
						return { bg: pixel(css.backgroundColor), fg: pixel(css.color),
							blur: css.backdropFilter, tone: css.colorScheme };
					};
					try {
						for (const style of ['', 'mac', 'glass']) for (const dark of [false,true]) {
							for (const [glass,tone] of style === 'glass' ?
								[['off','auto'],['on','auto'],['on','light'],['on','dark']] :
								[['off','auto'],['on','auto']]) {
								root.setAttribute('data-nf-style',style);
								root.setAttribute('data-nf-glass',glass);
								root.setAttribute('data-nf-gtone',tone);
								if (dark) root.setAttribute('data-darkmode','true'); else root.removeAttribute('data-darkmode');
								const ref = document.querySelector('.nfm-tg-page .nfm-card');
								const items = [...document.querySelectorAll('.nfm-tg-strip,.nfm-tg-metric,.nfm-top > .nfm-btn')];
								const standard = styleOf(ref);
								const on = style === 'glass' && glass === 'on';
								for (const el of items) {
									const actual = styleOf(el);
									// Color-mix uses a tinted fill for the strip; it must still be translucent.
									const strip = el.classList.contains('nfm-tg-strip');
									const isTop = el.parentElement.classList.contains('nfm-top');
									const sameTone = actual.fg.every((v,i) => Math.abs(v-standard.fg[i]) <= 1);
									const matchFill = actual.bg.every((v,i) => Math.abs(v-standard.bg[i]) <= 1);
									const material = on ? actual.bg[3] > 0 && actual.bg[3] < 255 &&
										(actual.blur.includes('blur(')) && sameTone &&
										(strip ? actual.bg[3] > standard.bg[3] : matchFill) &&
										(isTop || actual.blur === standard.blur) :
										actual.bg[3] === 255 && actual.blur === 'none';
									if (!material) failures.push({style,dark,glass,tone,classes:el.className,actual,standard});
								}
							}
						}
					} finally {
						for (const [k,v] of saved) { if(v === null) root.removeAttribute(k); else root.setAttribute(k,v); }
					}
					return failures;
				});
				if (materialFailures.length) bad(vn + ': TG/Monitor glass material ' + JSON.stringify(materialFailures.slice(0,8)));
				const destinations = await p.locator('.nfm-tg-page [data-open]').evaluateAll(nodes => nodes.map(n => n.dataset.open));
				if (destinations.length !== 12 || new Set(destinations).size !== destinations.length)
					bad(vn + ': повторяющиеся или отсутствующие окна TG Bot ' + destinations.join(', '));
				for (const section of ['polls','history','api','loss','timing','integration','status','system']) {
					await openTg(section);
					if (section === 'history') {
						const statuses = p.locator('.nfm-tg-dialog[open] .nfm-tg-event-status');
						await statuses.first().waitFor({ state: 'visible' });
						const offsets = await statuses.evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().left));
						if (offsets.length < 3 || Math.max(...offsets) - Math.min(...offsets) > 1)
							bad(vn + ': смещение статусов в истории доступности ' + offsets.join(', '));
					}
					await closeTg();
				}
				// Table headings must scroll with the rows in every style.
				const checkTgTableHeader = async (modal, section, appearance) => {
					const tableHeader = await modal.evaluate(el => {
						const scroll = el.querySelector('.nfm-tg-scroll');
						const table = el.querySelector('.nfm-tg-table');
						if (!table) return null;
						const heading = table.querySelector('thead th');
						if (!heading) return null;
						const nodes = [...table.querySelectorAll('thead,thead tr,thead th')];
						const transparent = nodes.every(node => {
							const css = getComputedStyle(node);
							return css.backgroundColor === 'rgba(0, 0, 0, 0)' && css.backgroundImage === 'none';
						});
						const normal = [...table.querySelectorAll('thead th')].every(node => getComputedStyle(node).position === 'static');
						scroll.scrollTop = 0;
						const before = heading.getBoundingClientRect().top;
						scroll.scrollTop = 120;
						const moved = scroll.scrollTop;
						const delta = before - heading.getBoundingClientRect().top;
						scroll.scrollTop = 0;
						return { transparent, normal, moved, delta };
					});
					if ((section === 'polls' && (!tableHeader || tableHeader.moved < 20)) ||
						(tableHeader && (!tableHeader.transparent || !tableHeader.normal || Math.abs(tableHeader.delta - tableHeader.moved) > 2)))
						bad(vn + ': ' + appearance + ': TG table header overlaps scrolling rows in ' + section + ': ' + JSON.stringify(tableHeader));
				};
				// Verify every real TG dialog in both glass tones. Unfocused form
				// fields must have a distinguishable border, not just a focus ring.
				const savedThemeAttrs = await p.evaluate(() => {
					const root = document.documentElement;
					return ['data-nf-style','data-nf-glass','data-nf-gtone','data-darkmode'].map(k => [k, root.getAttribute(k)]);
				});
				for (const tone of ['light','dark']) {
					await p.evaluate(tone => {
						const root = document.documentElement;
						root.setAttribute('data-nf-style','glass');
						root.setAttribute('data-nf-glass','on');
						root.setAttribute('data-nf-gtone',tone);
						if (tone === 'dark') root.setAttribute('data-darkmode','true');
						else root.removeAttribute('data-darkmode');
					}, tone);
					for (const section of ['polls','loss','timing','history','api','integration','route','status','connection','notify','bot','system']) {
						await openTg(section);
						const modal = p.locator('.nfm-tg-dialog[open]');
						const geometry = await modal.evaluate(el => {
							const r = el.getBoundingClientRect(), head = el.querySelector('.nfm-tg-head').getBoundingClientRect();
							const close = el.querySelector('.nfm-tg-close').getBoundingClientRect();
							return r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1 &&
								close.left >= head.left && close.right <= head.right + 1;
						});
						if (!geometry) bad(vn + ': ' + tone + ': TG dialog or close button out of viewport: ' + section);
						const surface = await modal.evaluate(el => {
							const css = getComputedStyle(el), canvas = document.createElement('canvas');
							canvas.width = canvas.height = 1;
							const ctx = canvas.getContext('2d');
							ctx.fillStyle = css.backgroundColor; ctx.fillRect(0,0,1,1);
							return { alpha: ctx.getImageData(0,0,1,1).data[3], blur: css.backdropFilter };
						});
						if (surface.alpha <= 0 || surface.alpha >= 255 || surface.blur === 'none')
							bad(vn + ': ' + tone + ': TG dialog missing translucent glass surface: ' + section);
						if (section === 'polls' || section === 'loss') await checkTgTableHeader(modal, section, 'glass/' + tone);
						if (section === 'integration') {
							const ring = modal.locator('.nfm-tg-integration-ring');
							const shape = await ring.evaluate(el => {
								const css = getComputedStyle(el), outline = getComputedStyle(el,'::before');
								return { hollow: css.backgroundImage === 'none' && css.backgroundColor === 'rgba(0, 0, 0, 0)' &&
									outline.backgroundColor === 'rgba(0, 0, 0, 0)', width: parseFloat(outline.borderTopWidth),
									style: outline.borderTopStyle, size: el.getBoundingClientRect().width };
							});
							if (!shape.hollow || shape.width < 5 || shape.style !== 'solid' || shape.size < 60)
								bad(vn + ': ' + tone + ': integration indicator is not a hollow ring: ' + JSON.stringify(shape));
						}
						const fields = await modal.evaluate(el => {
							const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
							const ctx = canvas.getContext('2d');
							const pixel = (base, top) => {
								ctx.clearRect(0,0,1,1);
								ctx.fillStyle = base; ctx.fillRect(0,0,1,1);
								if (top) { ctx.fillStyle = top; ctx.fillRect(0,0,1,1); }
								return [...ctx.getImageData(0,0,1,1).data].slice(0,3);
							};
							const surface = getComputedStyle(el).backgroundColor;
							const base = pixel(surface);
							return [...el.querySelectorAll('input.nfm-in,select.nfm-in,textarea.nfm-in')]
								.filter(field => field.getClientRects().length && getComputedStyle(field).visibility === 'visible')
								.map(field => {
									const css = getComputedStyle(field);
									const border = pixel(surface, css.borderTopColor);
									const diff = Math.max(...border.map((v,i) => Math.abs(v-base[i])));
									const normal = css.borderTopStyle !== 'none' && parseFloat(css.borderTopWidth) >= 1 && diff >= 25;
									const transition = field.style.getPropertyValue('transition');
									const priority = field.style.getPropertyPriority('transition');
									field.style.setProperty('transition','none','important');
									const normalBorder = getComputedStyle(field).borderTopColor;
									field.focus({ preventScroll: true });
									const focused = getComputedStyle(field);
									const focus = field.disabled || (document.activeElement === field &&
										(focused.borderTopColor !== normalBorder || focused.boxShadow !== 'none'));
									el.querySelector('.nfm-tg-close').focus({ preventScroll: true });
									if (transition) field.style.setProperty('transition',transition,priority);
									else field.style.removeProperty('transition');
									return { label: field.getAttribute('aria-label'), normal, focus };
								});
						});
						if (section === 'connection' && fields.length !== 2) bad(vn + ': expected token and chat fields in connection dialog');
						if (fields.some(field => !field.normal || !field.focus))
							bad(vn + ': ' + tone + ': invisible TG field border in ' + section + ': ' + JSON.stringify(fields));
						await closeTg();
					}
				}
				// Glass effects are independent of the selected appearance style.
				// Reproduce macOS + glass enabled, and cover the default Fluent style.
				for (const style of ['mac','']) {
					for (const tone of ['light','dark']) {
						await p.evaluate(({style,tone}) => {
							const root = document.documentElement;
							root.setAttribute('data-nf-style',style);
							root.setAttribute('data-nf-glass','on');
							root.setAttribute('data-nf-gtone',tone);
							if (tone === 'dark') root.setAttribute('data-darkmode','true');
							else root.removeAttribute('data-darkmode');
						}, {style,tone});
						for (const section of ['polls','loss']) {
							await openTg(section);
							await checkTgTableHeader(p.locator('.nfm-tg-dialog[open]'),section,(style || 'fluent') + '/' + tone);
							await closeTg();
						}
					}
				}
				await p.evaluate(attrs => {
					const root = document.documentElement;
					for (const [k,v] of attrs) { if (v === null) root.removeAttribute(k); else root.setAttribute(k,v); }
				}, savedThemeAttrs);
				await p.waitForFunction(() => document.querySelector('.nfm-tg-availability[data-range="24h"] .nfm-line'), null, { timeout: 8000 }).catch(() => {});
				for (const selector of ['.nfm-tg-health-api .nfm-tg-line', '.nfm-tg-availability']) {
					const graph = p.locator(selector);
					if (await graph.getAttribute('data-range') !== '24h' || !(await graph.locator('.nfm-xl').textContent()).includes('−24'))
						bad(vn + ': ожидалась суточная шкала ' + selector);
					await graph.locator('.nfm-plotw').dispatchEvent('pointermove', { clientX: 120 });
					if (!await graph.locator('.nfm-tip').isVisible()) bad(vn + ': нет подсказки ' + selector);
					await graph.locator('.nfm-plotw').dispatchEvent('pointerleave');
				}
				const mon = await p.evaluate(() => {
					const q = s => document.querySelector(s), txt = (q('.nfm-tg-page') || {}).textContent || '';
					return {
						buckets: Number(q('.nfm-tg-availability')?.dataset.sampleCount),
						ring: !!q('.nfm-tg-ring text') && q('.nfm-tg-ring text').textContent,
						line: !!q('.nfm-tg-health-api .nfm-tg-line path'),
						failMarks: document.querySelectorAll('.nfm-tg-health-api .nfm-tg-line rect').length,
						sampleCount: Number((q('.nfm-tg-health-api .nfm-tg-line') || {}).getAttribute('data-sample-count') || 0),
						successCount: Number((q('.nfm-tg-health-api .nfm-tg-line') || {}).getAttribute('data-success-count') || 0),
						range: (q('.nfm-tg-health-api .nfm-tg-line') || {}).getAttribute('data-range') || '',
						calls: document.querySelectorAll('.nfm-tg-call').length,
						callText: txt.includes('getUpdates') && txt.includes('sendMessage') && txt.includes('2800'),
						schedule: ((q('.nfm-tg-schedule') || {}).textContent || ''),
						botState: ((q('.nfm-tg-hero-route:not(.is-active):not(.is-system)') || q('.nfm-tg-hero-route.is-active:last-of-type') || {}).textContent) || '',
						heroBot: [ ...document.querySelectorAll('.nfm-tg-hero-route') ].map(e => e.textContent).join('|'),
						hasNull: /(^|\s)null(\s|$)|undefined|NaN/.test(txt),
						detailChart: !!q('.nfm-tg-detail .nfm-tg-line path'),
						botAvailabilityHistory: ((q('.nfm-tg-history') || {}).textContent || ''),
						legacyHealthNodes: [ 'tgRouteApiHealth', 'tgRouteBotHealth', 'tgRouteHealth' ]
							.filter(id => !!document.getElementById(id)).join(',')
					};
				});
				if (mon.buckets !== 48) bad(vn + ': график доступности бота должен иметь 48 интервалов, получено ' + mon.buckets);
				if (!mon.ring || !/%/.test(mon.ring)) bad(vn + ': нет кольца доступности бота');
				if (!mon.line || mon.failMarks < 1) bad(vn + ': график задержки API не построен или не отмечает сбой: ' + JSON.stringify(mon));
				if (mon.sampleCount !== 583 || mon.successCount < 500 || mon.range !== '24h')
					bad(vn + ': история через LuCI RPC должна отрисовать все 583 точки 24h: ' + JSON.stringify(mon));
				if (mon.calls < 4 || !mon.callText) bad(vn + ': не показан учёт вызовов API по методам: ' + JSON.stringify(mon));
				if (!mon.schedule.includes('Следующий фоновый опрос примерно через')) bad(vn + ': не показано расписание следующей фоновой проверки Telegram API: ' + mon.schedule);
				if (!mon.schedule.includes('Последняя проверка API:')) bad(vn + ': расписание не показывает время последней проверки API: ' + mon.schedule);
				if (!/Онлайн/.test(mon.heroBot)) bad(vn + ': плашка бота должна показывать «Онлайн»: ' + mon.heroBot);
				if (mon.hasNull) bad(vn + ': во вкладке TG Bot виден текст null/undefined/NaN');
				if (!mon.detailChart) bad(vn + ': в панели активного выхода нет графика пинга и стабильности');
				if (!mon.botAvailabilityHistory || !/Сбой → восстановлено/.test(mon.botAvailabilityHistory) || !/2 мин/.test(mon.botAvailabilityHistory)) bad(vn + ': история доступности не показывает интервал сбоя, восстановление и точную длительность: ' + mon.botAvailabilityHistory);
				if (mon.legacyHealthNodes) bad(vn + ': обнаружены устаревшие DOM-узлы Telegram health: ' + mon.legacyHealthNodes);
				/* Range changes must fetch their own data. A second selection made while
				 * the first history RPC is pending must be queued, not silently dropped. */
				await p.click('.nfm-tg-range button:has-text("1 час")');
				await p.waitForFunction(() => {
					const svg = document.querySelector('.nfm-tg-health-api .nfm-tg-line');
					return svg && svg.getAttribute('data-range') === '1h' && Number(svg.getAttribute('data-sample-count')) > 0;
				}, null, { timeout: 5000 }).catch(() => {});
				const oneHour = await p.locator('.nfm-tg-health-api .nfm-tg-line').getAttribute('data-sample-count').catch(() => '0');
				if (Number(oneHour) < 20 || Number(oneHour) > 30)
					bad(vn + ': период 1 час должен отобразить около 25 точек из 583: ' + oneHour);
				/* Do not start the queue scenario while the preceding 1h RPC is still
				 * active; otherwise the test measures three overlapping requests. */
				await p.waitForFunction(() => {
					const d = window.__mod._state.tgHealthRpcDiag || {};
					return d.busy === false && !d.queued && d.range === '1h';
				}, null, { timeout: 5000 });
				/*
				 * Hold the exact 24h RPC, select 7d while it is still active, and
				 * inspect the live queue before releasing the request. This removes
				 * timing guesses and proves which side of the queue loses the range.
				 */
				const beforeRanges = (await p.evaluate(() => window.__getTgHealthLogRanges())).length;
				const gateCreated = await p.evaluate(() => window.__holdNextTgHealthLog());
				if (!gateCreated) bad(vn + ': не удалось создать управляемую блокировку health-log');
				await p.click('.nfm-tg-range button:has-text("24 часа")');
				const heldRange = await p.evaluate(() => window.__waitForHeldTgHealthLog());
				if (heldRange !== '24h') bad(vn + ': управляемая блокировка захватила не запрос 24h: ' + heldRange);
				if (heldRange === '24h') {
					await p.click('.nfm-tg-range button:has-text("7 дней")');
					await p.waitForFunction(() => {
						const active = document.querySelector('.nfm-tg-range button.is-active');
						return active && active.textContent.includes('7 дней');
					}, null, { timeout: 3000 }).catch(() => {});
					await p.waitForFunction(() => {
						const d = window.__mod._state.tgHealthRpcDiag || {};
						return d.queued === true && d.pendingRange === '7d';
					}, null, { timeout: 3000 }).catch(() => {});
					const queuedState = await p.evaluate(() => ({
						selectedRange: window.__mod._state.tgRange,
						diag: Object.assign({}, window.__mod._state.tgHealthRpcDiag || {}),
						held: window.__getHeldTgHealthLog()
					}));
					if (queuedState.selectedRange !== '7d' || !queuedState.diag.queued || queuedState.diag.pendingRange !== '7d')
						bad(vn + ': выбор 7d не попал в очередь до завершения 24h RPC: ' + JSON.stringify(queuedState));
				}
				await p.evaluate(() => window.__releaseHeldTgHealthLog());
				await p.waitForFunction(async (baseline) => {
					const ranges = await window.__getTgHealthLogRanges();
					return ranges.length >= baseline + 2 && ranges.slice(-2).join(',') === '24h,7d';
				}, beforeRanges, { timeout: 8000 }).catch(() => {});
				const rangesAfterQueue = await p.evaluate(() => window.__getTgHealthLogRanges());
				if (rangesAfterQueue.length < beforeRanges + 2 || rangesAfterQueue.slice(-2).join(',') !== '24h,7d')
					bad(vn + ': очередь не отправила последний запрос после освобождения 24h: ' + rangesAfterQueue.slice(-6).join(','));
				await p.waitForFunction(() => {
					const svg = document.querySelector('.nfm-tg-health-api .nfm-tg-line');
					return svg && svg.getAttribute('data-range') === '7d' && Number(svg.getAttribute('data-sample-count')) === 583;
				}, null, { timeout: 5000 }).catch(() => {});
				const sevenDays = await p.locator('.nfm-tg-health-api .nfm-tg-line').getAttribute('data-sample-count').catch(() => '0');
				if (Number(sevenDays) !== 583)
					bad(vn + ': период 7 дней должен отобразить все 583 точки: ' + sevenDays);
				await openTg('route');
				const routeActionButtons = p.locator('.nfm-tg-route-actions button');
				const routeActions = await routeActionButtons.count();
				const routeActionLabels = await routeActionButtons.allTextContents();
				if (routeActions !== 4 || !routeActionLabels.some(x => x.includes('Обновить выходы')) || !routeActionLabels.some(x => x.includes('Проверить выбранный выход') || x.includes('Проверить ещё раз')) || !routeActionLabels.some(x => x.includes('Проверить все выходы')) || !routeActionLabels.some(x => x.includes('Применить выбранный выход')))
					bad(vn + ': панель маршрута должна содержать обновление, проверку выбранного выхода, матрицу всех выходов и применение: ' + JSON.stringify(routeActionLabels));
				let selectedRoute = await outputList.locator('.nfm-tg-output-choice[aria-pressed="true"]').getAttribute('data-output');
				if (selectedRoute !== 'steer:zm_vpn2') bad(vn + ': TG Bot должен показывать активный steer:zm_vpn2, получено: ' + selectedRoute);
				const outputRows = outputList.locator('.nfm-tg-output-choice');
				if (await outputRows.count() !== 3) bad(vn + ': selector cards должны показать все три тестовых выхода');
				const outputText = await outputList.textContent();
				if (!outputText.includes('АКТИВЕН') || !outputText.includes('ПРОВЕРИТЬ') || !outputText.includes('НЕДОСТУПЕН')) bad(vn + ': selector cards не различают активный, найденный и недоступный выходы');
				const firstRowLocator = p.locator('.nfm-tg-output-choice[data-output="steer:groupvpn"]');
				await firstRowLocator.scrollIntoViewIfNeeded();
				const firstRow = await firstRowLocator.evaluate(el => { const r=el.getBoundingClientRect(), s=getComputedStyle(el), hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2); return {w:r.width,h:r.height,pointer:s.pointerEvents,cursor:s.cursor,display:s.display,disabled:el.disabled,ariaDisabled:el.getAttribute('aria-disabled'),hit:!!hit && (hit===el || el.contains(hit)),hitTag:hit&&hit.tagName,hitClass:hit&&hit.className}; });
				if (firstRow.w < 160 || firstRow.h < 40 || firstRow.pointer === 'none' || firstRow.cursor !== 'pointer' || firstRow.display === 'none' || firstRow.disabled || firstRow.ariaDisabled === 'true' || !firstRow.hit) bad(vn + ': карточка VPN-выхода перекрыта, заблокирована или показывает запрещающий курсор: ' + JSON.stringify(firstRow));
				/* Select a different Steer output with a real delegated button click (mouse/touch). */
				await p.click('.nfm-tg-output-choice[data-output="steer:groupvpn"]'); await p.waitForTimeout(100);
				if (await outputList.locator('.nfm-tg-output-choice[aria-pressed="true"]').getAttribute('data-output') !== 'steer:groupvpn') bad(vn + ': ручной выбор groupvpn нажатием не сработал');
				await p.evaluate(() => window.__runMonitorTick()); await p.waitForTimeout(100);
				if (await outputList.locator('.nfm-tg-output-choice[aria-pressed="true"]').getAttribute('data-output') !== 'steer:groupvpn') bad(vn + ': выбранный VPN-выход сбросился после обычного обновления монитора');
				await p.click('.nfm-tg-route-actions button:nth-child(2)'); await p.waitForTimeout(200);
				if (!(await p.locator('.nfm-tg-output-selection').textContent()).includes('Проверка пройдена')) bad(vn + ': предварительная проверка groupvpn не подтвердилась');
				await p.click('button:has-text("Применить выбранный выход")'); await p.waitForTimeout(250);
				if (!CFG_SET_CALLS[CFG_SET_CALLS.length - 1].includes('TG_ROUTE_OUTPUT=steer:groupvpn')) bad(vn + ': применение не сохранило выбранный groupvpn');
				if (!(await p.locator('.nfm-tg-output-choice[data-output="steer:groupvpn"]').evaluate(el => el.classList.contains('is-active')))) bad(vn + ': groupvpn не стал фактически активным после применения');
				/* Return to the known-good route and verify it remains independently selectable. */
				await p.click('.nfm-tg-output-choice[data-output="steer:zm_vpn2"]'); await p.waitForTimeout(100);
				await p.click('.nfm-tg-route-actions button:nth-child(2)'); await p.waitForTimeout(200);
				if (!(await p.locator('.nfm-tg-output-selection').textContent()).includes('Проверка пройдена')) bad(vn + ': повторная проверка zm_vpn2 не прошла');
				await p.click('button:has-text("Применить выбранный выход")'); await p.waitForTimeout(250);
				selectedRoute = await outputList.locator('.nfm-tg-output-choice[aria-pressed="true"]').getAttribute('data-output');
				if (selectedRoute !== 'steer:zm_vpn2') bad(vn + ': не удалось вернуть проверенный маршрут zm_vpn2');
				await p.click('.nfm-tg-dialog[open] button:has-text("Сохранить настройки")'); await p.waitForTimeout(200);
				const savedTgConfig = CFG_SET_CALLS[CFG_SET_CALLS.length - 1] || [];
				if (!savedTgConfig.includes('TG_ROUTE_MODE=vpn') || !savedTgConfig.includes('TG_ROUTE_OUTPUT=steer:zm_vpn2')) bad(vn + ': сохранение TG Bot потеряло маршрут zm_vpn2');
				const tgAfterSwitch = await p.evaluate(() => document.querySelector('.nfm-tg-page')?.textContent || '');
				if (!tgAfterSwitch.includes('zm_vpn2') || !tgAfterSwitch.includes('wg2')) bad(vn + ': UI не показывает восстановленный активный zm_vpn2 / wg2');
				const unavailable = await outputList.locator('.nfm-tg-output-choice:disabled').count();
				if (unavailable !== 0) bad(vn + ': обнаруженные VPN-выходы должны оставаться выбираемыми даже при ready=false');
				await p.click('.nfm-tg-output-choice[data-output="steer:offline"]'); await p.waitForTimeout(100);
				if (await outputList.locator('.nfm-tg-output-choice[aria-pressed="true"]').getAttribute('data-output') !== 'steer:offline') bad(vn + ': не удалось выбрать обнаруженный, но неготовый VPN-выход для диагностики');
				await p.click('.nfm-tg-route-actions button:nth-child(2)'); await p.waitForTimeout(200);
				if (!(await p.locator('.nfm-tg-output-selection').textContent()).includes('выход недоступен')) bad(vn + ': диагностика не показала причину отказа для неготового выхода');
				if (!(await p.locator('button:has-text("Применить выбранный выход")').isDisabled())) bad(vn + ': неготовый выход нельзя применять до успешной проверки');
				await p.click('.nfm-tg-output-choice[data-output="steer:zm_vpn2"]'); await p.waitForTimeout(100);
				await closeTg();
				const switchSizes = selector => p.locator(selector + ' .nfm-cfg-toggle input.nfm-toggle:visible')
					.evaluateAll(els => els.map(el => { const { width, height } = el.getBoundingClientRect(); return { width, height }; }));
				const tgSwitches = await switchSizes('.nfm-tg-strip');
				for (const section of ['notify','bot']) {
					await openTg(section);
					if (section === 'notify') {
						const recovery = p.locator('.nfm-tg-dialog[open] input[aria-label="Восстановление связи с Telegram"]');
						if (!await recovery.isChecked()) bad(vn + ': отсутствующее значение восстановления связи должно быть включено');
						const saved = [];
						for (const value of ['0', '1']) {
							await recovery.click();
							if (await recovery.isChecked() !== (value === '1')) bad(vn + ': переключатель восстановления связи не изменился');
							const beforeSave = CFG_SET_CALLS.length;
							await p.locator('.nfm-tg-dialog[open] button:has-text("Сохранить настройки")').click();
							await p.waitForFunction(() => document.querySelector('.nfm-tg-dialog[open] [role="status"]')?.textContent === 'Настройки Telegram сохранены.');
							const args = CFG_SET_CALLS[beforeSave] || [];
							if (CFG_SET_CALLS.length !== beforeSave + 1 || !args.includes('TG_RECOVERY_NOTICE=' + value) || !args.includes('TG_ALERTS=1') || !args.includes('TG_BOT=1'))
								bad(vn + ': нет отдельного числового сохранения восстановления связи или изменены предупреждения/кнопки бота');
							saved.push(args.filter(arg => !arg.startsWith('TG_RECOVERY_NOTICE=')).sort().join('\n'));
						}
						if (saved[0] !== saved[1]) bad(vn + ': переключение восстановления связи меняет другие настройки Telegram');
					}
					tgSwitches.push(...await switchSizes('.nfm-tg-dialog[open]'));
					await closeTg();
				}
				await openTg('connection');
				if (tgSwitches.length !== 9) bad(vn + ': TG Bot должен содержать девять переключателей в раскрытых разделах, найдено=' + tgSwitches.length);
				if (!await p.locator('.nfm-tg-page input.nfm-toggle[aria-label="Восстановление связи с Telegram"]').count()) bad(vn + ': отсутствует отдельный переключатель восстановления связи');
				if (!await p.locator('.nfm-tg-page input.nfm-toggle[aria-label*="Предупреждать о перегреве при максимальном PWM"]').count()) bad(vn + ': отсутствует отдельный переключатель FAN_ALERTS в настройках Telegram');
				if (tgSwitches.some(x => Math.abs(x.width - 40) > 1 || Math.abs(x.height - 23) > 1))
					bad(vn + ': переключатели TG Bot имеют неправильный размер: ' + JSON.stringify(tgSwitches));
				await p.locator('.nfm-tg-disclosure').evaluateAll(els => els.forEach(el => { el.open = false; }));
				if (await p.locator('.nfm-tg-disclosure[open]').count()) bad(vn + ': дополнительные разделы должны быть свёрнуты по умолчанию');
								/* A confirmed active route may send the test. A stale saved output alone may not. */
				await p.locator('.nfm-tg-test-button').click();
				await p.waitForFunction(() => window.__getTgTestStarts() >= 1, { timeout: 5000 }).catch(() => {});
				if (await p.evaluate(() => window.__getTgTestStarts()) !== 1) bad(vn + ': тест Telegram не стартовал при активном zm_vpn2 (starts=' + await p.evaluate(() => window.__getTgTestStarts()) + ')');
				await p.evaluate(() => window.__setTgRouteActive(false));
				await p.locator('.nfm-tg-test-button').evaluate(el => { el.disabled = false; el.click(); });
				await p.waitForTimeout(1200);
				if (await p.evaluate(() => window.__getTgTestStarts()) !== 1) bad(vn + ': Telegram отправил тест при неактивном маршруте и только сохранённом выборе (starts=' + await p.evaluate(() => window.__getTgTestStarts()) + ')');
				if (!(await p.locator('.nfm-tg-test-button').isDisabled())) bad(vn + ': кнопка теста должна блокироваться при неактивном VPN-маршруте');
				await p.evaluate(() => window.__setTgRouteActive(true));
				await p.locator('.nfm-tg-test-button').evaluate(el => { el.disabled = false; el.click(); });
				await p.waitForFunction(() => window.__getTgTestStarts() >= 2, { timeout: 5000 }).catch(() => {});
				if (await p.evaluate(() => window.__getTgTestStarts()) !== 2) bad(vn + ': повторная проверка не возобновилась после восстановления активного маршрута (starts=' + await p.evaluate(() => window.__getTgTestStarts()) + ')');
				await p.evaluate(() => window.__setTgRouteStatusOk(false));
				await p.locator('.nfm-tg-test-button').evaluate(el => { el.disabled = false; el.click(); }); await p.waitForTimeout(1200);
				if (await p.evaluate(() => window.__getTgTestStarts()) !== 2) bad(vn + ': старый кэш маршрута разрешил тест при ошибке свежего route status (starts=' + await p.evaluate(() => window.__getTgTestStarts()) + ')');
				if (!(await p.locator('.nfm-tg-test-button').isDisabled())) bad(vn + ': кнопка теста должна блокироваться при ошибке свежего route status');
				await p.evaluate(() => window.__setTgRouteStatusOk(true));
				await closeTg(); await openTg('route');
				await p.click('button:has-text("Обновить выходы")'); await p.waitForTimeout(200);
				await closeTg(); await openTg('connection');
				await p.locator('.nfm-tg-test-button').click();
				await p.waitForFunction(() => window.__getTgTestStarts() >= 3, { timeout: 5000 }).catch(() => {});
				if (await p.evaluate(() => window.__getTgTestStarts()) !== 3) bad(vn + ': тест Telegram не стартовал при подтверждённом активном zm_vpn2 после восстановления маршрута (starts=' + await p.evaluate(() => window.__getTgTestStarts()) + ')');
				await closeTg();
				await p.screenshot({ path: path.join(OUT, 'monitor-tg-' + vn + '.png'), fullPage: true });
			}
			if (k === 'hist') {
				// LuCI-compatible modal shell with deliberately oversized report content.
				// The production report, device and Wi-Fi body classes share this CSS.
				const reportGeometry = await p.evaluate(() => {
					const root = document.documentElement;
					const keys = ['data-nf-style','data-nf-glass','data-nf-gtone','data-darkmode','data-nf-motion'];
					const saved = keys.map(k => [k,root.getAttribute(k)]);
					const active = document.body.classList.contains('modal-overlay-active');
					const results = [];
					try {
						root.setAttribute('data-nf-glass','on'); root.setAttribute('data-nf-motion','off');
						for (const style of ['glass','mac']) for (const tone of ['light','dark']) {
							root.setAttribute('data-nf-style',style);
							root.setAttribute('data-nf-gtone',tone);
							if (tone === 'dark') root.setAttribute('data-darkmode','true'); else root.removeAttribute('data-darkmode');
							for (const cls of ['nfm-dr','nfm-dc','nfm-wd']) {
								const overlay = document.createElement('div'); overlay.id = 'modal_overlay';
								overlay.innerHTML = '<div class="modal"><h4>Report</h4><div class="nfm '+cls+'"><div style="height:1800px">Long report</div></div><div class="button-row"><button class="btn">Close</button></div></div>';
								document.body.appendChild(overlay); document.body.classList.add('modal-overlay-active');
								const modal = overlay.firstElementChild, body = modal.querySelector('.'+cls), footer = modal.querySelector('.button-row');
								const box = modal.getBoundingClientRect(), content = body.getBoundingClientRect(), foot = footer.getBoundingClientRect();
								body.scrollTop = 300;
								results.push({ style, tone, cls, ok: getComputedStyle(modal).overflowY === 'hidden' && getComputedStyle(body).overflowY === 'auto' &&
									body.scrollTop > 0 && content.right < box.right - 5 && content.left > box.left + 5 &&
									foot.bottom <= box.bottom + 1 && box.bottom <= innerHeight + 1 && box.top >= -1 });
								overlay.remove();
							}
						}
					} finally {
						document.getElementById('modal_overlay')?.remove();
						document.body.classList.toggle('modal-overlay-active',active);
						for (const [k,v] of saved) { if (v === null) root.removeAttribute(k); else root.setAttribute(k,v); }
					}
					return results;
				});
				if (reportGeometry.some(x => !x.ok)) bad(vn + ': glass report scroll escapes rounded modal: ' + JSON.stringify(reportGeometry));
				const cfgInHistory = await p.evaluate(() => !!document.querySelector('.nfm-history .nfm-cfg-settings-card'));
				if (cfgInHistory) bad(vn + ': настройки всё ещё находятся в конце вкладки «История»');
				const ht = await p.evaluate(() => document.body.textContent);
				for (const w of [ 'Сводка за день', 'Сводка недели', 'Трафик по месяцам', 'Сравнение периодов', 'Тепловая карта по часам', 'Процессор, память, температура', 'Интернет: задержка', 'Качество связи', 'Скорость интернета (WAN)', 'Хранение истории и износ флеш-памяти', 'Экспорт данных в CSV', 'Накопители' ])
					if (!ht.includes(w)) bad(vn + ': во вкладке «История» нет «' + w + '»');
				if (/NaN|undefined|не число Б/.test(ht)) bad(vn + ': во вкладке «История» отображается некорректное числовое значение');
				const geometry = await p.evaluate(() => {
					const cards = Array.from(document.querySelectorAll('.nfm-history > .nfm-grid > *')).map(el => {
						const r = el.getBoundingClientRect();
						return {
							tag: el.tagName, className: typeof el.className === 'string' ? el.className : '',
							text: (el.textContent || '').trim().slice(0, 90),
							left: r.left, right: r.right, width: r.width,
							scroll: el.scrollWidth, client: el.clientWidth
						};
					});
					const charts = Array.from(document.querySelectorAll('.nfm-history .nfm-chart')).map(el => {
						const r = el.getBoundingClientRect();
						return { width: r.width, height: r.height };
					});
					const switches = Array.from(document.querySelectorAll('.nfm-cfg-toggle input.nfm-toggle')).filter(el => el.getClientRects().length > 0).map(el => {
						const r = el.getBoundingClientRect();
						return { width: r.width, height: r.height };
					});
					return { viewportWidth: window.innerWidth, cards, charts, switches };
				});
				if (geometry.charts.length < 3 || geometry.charts.some(x => x.width < 80 || x.height < 60)) bad(vn + ': графики истории не получили корректный размер; найдено=' + geometry.charts.length + ', размеры=' + JSON.stringify(geometry.charts.map(x => ({ width: Math.round(x.width), height: Math.round(x.height) }))));
				if (vn !== 'desktop') {
					const rangeLayout = await p.evaluate(() => {
						const el = document.querySelector('.nfm-history-range-tabs');
						if (!el) return null;
						const buttons = Array.from(el.querySelectorAll('.nfm-tab'));
						const rects = buttons.map(b => b.getBoundingClientRect());
						return {
							count: buttons.length, clientWidth: el.clientWidth, scrollWidth: el.scrollWidth,
							rows: new Set(rects.map(r => Math.round(r.top))).size,
							rightOverflow: rects.length ? Math.max(...rects.map(r => r.right)) - el.getBoundingClientRect().right : 0
						};
					});
					if (!rangeLayout || rangeLayout.count !== 5 || rangeLayout.rows !== 1 ||
						rangeLayout.scrollWidth > rangeLayout.clientWidth + 1 || rangeLayout.rightOverflow > 1)
						bad(vn + ': периоды графика истории должны помещаться в одну строку без обрезки: ' + JSON.stringify(rangeLayout));
				}
				const cardOverflow = geometry.cards.filter(x => x.right > geometry.viewportWidth + 1 || x.scroll > x.client + 3);
				if (cardOverflow.length) bad(vn + ': карточка истории выходит за границы или обрезает содержимое: ' + JSON.stringify(cardOverflow));
				for (const dark of [ false, true ]) {
					await p.evaluate(d => d ? document.documentElement.setAttribute('data-darkmode', 'true') : document.documentElement.removeAttribute('data-darkmode'), dark);
					await p.evaluate(isDark => {
						const root = document.documentElement.style;
						root.setProperty('--nf-accent', '#1688f8');
						root.setProperty('--nf-card', isDark ? '#202631' : '#ffffff');
						root.setProperty('--nf-card-alt', isDark ? '#293342' : '#f1f4f8');
						root.setProperty('--nf-stroke', isDark ? '#424a58' : '#d6dce5');
						root.setProperty('--text-color-highest', isDark ? '#f5f7fb' : '#20242b');
						root.setProperty('--text-color-medium', isDark ? '#aab2c0' : '#687181');
						root.setProperty('--nf-radius', '12px');
					}, dark);
					const chartCount = await p.locator('.nfm-history .nfm-chart').count();
					if (chartCount < 3) bad(vn + ': графики исчезли в ' + (dark ? 'тёмном' : 'светлом') + ' режиме');
				}
				await p.evaluate(() => { for (const k of [ '--nf-accent', '--nf-card', '--nf-card-alt', '--nf-stroke', '--text-color-highest', '--text-color-medium', '--nf-radius' ]) document.documentElement.style.removeProperty(k); document.documentElement.removeAttribute('data-darkmode'); });
				await p.screenshot({ path: path.join(OUT, 'monitor-history-' + vn + '.png'), fullPage: true });
				if (vn === 'desktop') {
					for (const [id, label, preset] of PRESETS) {
						const darkPreset = preset.mode === 'dark';
						const accent = preset.accent || (darkPreset ? '#60cdff' : '#0067c0');
						const bg = preset.cusBg || (darkPreset ? '#2b2b2b' : '#fcfcfc');
						const card = preset.cusCard || (darkPreset ? '#333333' : '#f3f3f3');
						const text = preset.cusText || (darkPreset ? '#f2f2f2' : '#202020');
						const radius = preset.cusRadius != null ? preset.cusRadius : preset.radius === 'round' ? 16 : preset.radius === 'sharp' ? 4 : 8;
						await p.evaluate(v => {
							const root = document.documentElement, style = root.style;
							if (v.dark) root.setAttribute('data-darkmode', 'true'); else root.removeAttribute('data-darkmode');
							style.setProperty('--nf-accent', v.accent);
							style.setProperty('--nf-card', v.card);
							style.setProperty('--nf-card-alt', v.bg);
						style.setProperty('--nf-stroke', v.dark ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.12)');
						style.setProperty('--text-color-highest', v.text);
						style.setProperty('--text-color-medium', v.dark ? '#aab2c0' : '#687181');
						style.setProperty('--nf-radius', v.radius + 'px');
						}, { dark: darkPreset, accent, card, bg, text, radius });
						const result = await p.evaluate(() => {
							const root = getComputedStyle(document.querySelector('.nfm'));
							const cards = Array.from(document.querySelectorAll('.nfm-grid > *')).map(el => {
								const r = el.getBoundingClientRect(); return { right: r.right, scroll: el.scrollWidth, client: el.clientWidth };
							});
							return { viewportWidth: window.innerWidth, card: root.getPropertyValue('--nfm-card').trim(), text: root.getPropertyValue('--nfm-text').trim(), accent: root.getPropertyValue('--nfm-accent').trim(), cards };
						});
						if (!result.card || !result.text || !result.accent) bad('тема ' + label + ' (' + id + '): не применились переменные Nightfall');
						if (result.cards.some(x => x.right > result.viewportWidth + 1 || x.scroll > x.client + 3)) bad('тема ' + label + ' (' + id + '): карточки истории выходят за границы');
					}
					await p.evaluate(() => { for (const k of [ '--nf-accent', '--nf-card', '--nf-card-alt', '--nf-stroke', '--text-color-highest', '--text-color-medium', '--nf-radius' ]) document.documentElement.style.removeProperty(k); document.documentElement.removeAttribute('data-darkmode'); });
				}
			}
			if (k === 'devs') {
				const dt = await p.evaluate(() => document.body.textContent);
				for (const w of [ 'Кто дома', 'Необычная активность' ]) if (!dt.includes(w)) bad(vn + ': в «Устройствах» нет «' + w + '»');
			}
			if (k === 'apps') {
				const at = await p.evaluate(() => document.body.textContent);
				for (const w of [ 'Трафик приложений', 'Трафик по категориям', 'Распределение по категориям', 'Социальные сети', 'CDN и инфраструктура', 'Не распознано', 'VPN', 'Напрямую' ]) if (!at.includes(w)) bad(vn + ': во вкладке «Трафик» нет «' + w + '»');
				const appHistoryCalls = await p.evaluate(() => window.__historyAppCalls);
				if (!appHistoryCalls.exec_direct.some(c => c.args[1] === 'today') || appHistoryCalls.exec_direct.some(c => c.args[1] === 'archive')) bad(vn + ': unexpected IP archive poll');
				if (!appHistoryCalls.exec_direct.some(c => c.type === 'json' && c.args[0] === 'apps')) bad(vn + ': история приложений не загружена через fs.exec_direct(..., \'json\')');
				if (appHistoryCalls.exec.some(a => a[0] === 'apps')) bad(vn + ': большой запрос приложений всё ещё отправляется через fs.exec');
				const donut = await p.evaluate(() => {
					const el = document.querySelector('.nfm-app-donut');
					return el ? getComputedStyle(el).backgroundImage : '';
				});
				if (!donut.includes('conic-gradient')) bad(vn + ': диаграмма категорий не отрисовалась');
				await p.evaluate(() => document.documentElement.setAttribute('data-darkmode', 'true'));
				const darkDonut = await p.evaluate(() => getComputedStyle(document.querySelector('.nfm-app-donut')).backgroundImage);
				if (!darkDonut.includes('conic-gradient')) bad(vn + ': диаграмма исчезла в тёмной теме');
				await p.evaluate(() => document.documentElement.removeAttribute('data-darkmode'));
				await p.click('.nfm-app-category summary >> nth=0');
				await p.evaluate(() => window.__runMonitorTick());
				if (!(await p.$eval('.nfm-app-category', el => el.open))) bad(vn + ': раскрытая категория закрылась при обычном обновлении монитора');
				await p.selectOption('select[aria-label="Устройство для статистики приложений"]', '192.168.1.20');
				await p.selectOption('select[aria-label="Период статистики приложений"]', '7');
				await p.getByText('203.0.113.42', { exact: true }).first().waitFor();
				await p.evaluate(() => window.__runMonitorTick());
				const archiveCalls = await p.evaluate(() => window.__historyAppCalls.exec_direct.filter(c => c.args[1] === 'archive'));
				if (archiveCalls.length !== 1 || archiveCalls[0].args[2] !== '20261112') bad(vn + ': wrong archive window or duplicate fetch');
				await p.waitForTimeout(250);
				const geometry = await p.evaluate(() => {
					const panel = document.querySelector('.nfm-app-distribution');
					const donut = document.querySelector('.nfm-app-donut');
					const legend = document.querySelector('.nfm-app-legend');
					const a = panel.getBoundingClientRect(), d = donut.getBoundingClientRect(), l = legend.getBoundingClientRect();
					return { panelRight: a.right, viewport: innerWidth, donutTop: d.top, donutBottom: d.bottom, donutRight: d.right, legendTop: l.top, legendLeft: l.left, legendWidth: l.width, panelWidth: a.width };
				});
				if (geometry.panelRight > geometry.viewport + 1) bad(vn + ': панель распределения выходит за ширину экрана');
				if (mobile && geometry.legendTop < geometry.donutBottom - 12) bad(vn + ': легенда не расположена под диаграммой на телефоне');
				if (!mobile && geometry.legendLeft < geometry.donutRight - 12) bad(vn + ': легенда не расположена справа от диаграммы на десктопе');
				await p.screenshot({ path: path.join(OUT, 'monitor-app-traffic-' + vn + '.png'), fullPage: true });
			}
			if (k === 'procs') {
				await p.waitForTimeout(1500);
				const pt = await p.evaluate(() => document.body.textContent);
				if (!pt.includes('Память по программам за период') || !pt.includes('возможна утечка')) bad(vn + ': нет карточки памяти по программам с признаком утечки');
			}
			if (k === 'log') {
				if (vn === 'desktop' || vn === 'mobile') await checkJournalFilterLayout(p, vn, vp, mobile);
				/* Reset search and date range before testing pinning. Fixture timestamps are relative to now. */
				await p.fill('.nfm-search[aria-label="Поиск по журналу"]', '');
				await p.selectOption('select[aria-label="Период"]', '0');
				await p.waitForTimeout(300);
				await p.click('.nfm-pin >> nth=0'); await p.waitForTimeout(300);
				const pn = await p.evaluate(() => window.localStorage.getItem('nfm_pins'));
				if (!pn || pn === '[]') bad(vn + ': закрепление записи журнала не сохранилось');
				await p.click('.nfm-tabs button[data-k="pin"]'); await p.waitForTimeout(300);
				const pc = await p.evaluate(() => document.querySelectorAll('.nfm-evlist .nfm-ev-i .nfm-pin.on').length);
				if (pc < 1) bad(vn + ': фильтр «Закреплённые» пуст');
				await p.click('.nfm-tabs button[data-k="all"]');
			}
			if (k === 'settings') {
				const cfg = await p.evaluate(() => {
					const tab = document.querySelector('.nfm-settings');
					const card = tab && tab.querySelector('.nfm-cfg-settings-card');
					const lite = card && card.querySelector('input[type="checkbox"][aria-label^="Режим Lite"]');
					const switches = Array.from(tab ? tab.querySelectorAll('.nfm-cfg-toggle input.nfm-toggle') : []).map(el => {
						const r = el.getBoundingClientRect();
						return { width: r.width, height: r.height };
					});
					return { visible: !!tab && !tab.hidden, card: !!card, lite: !!lite, switches };
				});
				if (!cfg.visible || !cfg.card || !cfg.lite) bad(vn + ': во вкладке «Настройки» нет карточки конфигурации или переключателя Lite');
				if (cfg.switches.some(x => Math.abs(x.width - 40) > 1 || Math.abs(x.height - 23) > 1)) bad(vn + ': переключатели настроек имеют неправильный размер');
				await p.screenshot({ path: path.join(OUT, 'monitor-settings-' + vn + '.png'), fullPage: true });
				const saveCount = CFG_SET_CALLS.length;
				await p.locator('.nfm-settings input[aria-label="Основной адрес"]').fill('192.0.2.77');
				await p.locator('.nfm-settings .nfm-cfg-actions button').first().click();
				await p.locator('.nfm-cfg-actions [role="status"]').filter({ hasText: 'Сохранено' }).waitFor({ timeout: 5000 });
				const savedSettings = CFG_SET_CALLS[saveCount] || [];
				if (!savedSettings.includes('PING_TARGET=192.0.2.77') || savedSettings.some(x => /^(TG|FAN_ALERT)/.test(x)))
					bad(vn + ': сохранение параметров монитора затрагивает Telegram или теряет адрес проверки');
			}
			if (k === 'diag') {
				const gt = await p.evaluate(() => document.body.textContent);
				for (const w of [ 'Потери по маршруту', 'Тест задержки под нагрузкой', 'История проверок' ]) if (!gt.includes(w)) bad(vn + ': в «Диагностике» нет «' + w + '»');
			}
			if (k === 'devs') {
				await p.waitForTimeout(1200);
				await p.click('tr.nfm-rowlink >> nth=0'); await p.waitForTimeout(1200);
				const mt = await p.evaluate(() => (document.getElementById('mock-modal') || { textContent: '' }).textContent);
				if (!mt.includes('Трафик за 14 дней') || !mt.includes('192.168.1.20') || !mt.includes('Впервые замечено')) bad(vn + ': карточка устройства не открылась: ' + mt.slice(0, 120));
				if (/NaN|undefined|не число Б/.test(mt)) bad(vn + ': карточка устройства содержит нечисловой трафик');
				if (!/МБ|ГБ|КБ|Б/.test(mt)) bad(vn + ': карточка устройства не отформатировала объём трафика');
				await checkReportModalContainment(p,vn,vp,'device');
				await p.screenshot({ path: path.join(OUT, 'monitor-devcard-' + vn + '.png') });
				let escapedConfirm = false;
				const reject = async d => { escapedConfirm = true; await d.dismiss(); };
				p.on('dialog', reject);
				try {
					await p.locator('#modal_overlay').focus();
					await p.keyboard.press('Escape');
					if (escapedConfirm || await p.locator('#mock-modal').isVisible())
						bad(vn + ': Escape must close the device card and must not invoke an action');
				} finally { p.off('dialog', reject); }
				await p.evaluate(() => { document.getElementById('modal_overlay')?.remove(); document.body.classList.remove('modal-overlay-active'); });
			}
			if (k === 'devs') await p.screenshot({ path: path.join(OUT, 'monitor-devs-' + vn + '.png') });
		}
		const hs = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
		if (hs > 2) bad(vn + ': горизонтальная прокрутка страницы (' + hs + 'px)');
		errs.filter(e => !/Failed to load resource|404/.test(e)).forEach(e => bad(vn + ': ошибка в консоли: ' + e));
		await p.close();
	}
	await b.close(); fs.rmSync(T, { recursive: true, force: true });
	console.log(fail ? 'ТЕСТ МОНИТОРА НЕ ПРОЙДЕН' : 'ТЕСТ МОНИТОРА ПРОЙДЕН'); process.exit(fail);
})();
