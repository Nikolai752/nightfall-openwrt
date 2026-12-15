'use strict';
'require view';
'require rpc';
'require fs';
'require poll';
'require ui';
'require network';
'require nightfall-devid as DevId';
'require nightfall-monitor-charts as Charts';
'require nightfall-monitor-styles as Styles';
'require nightfall-monitor-format as Format';
'require nightfall-monitor-telegram as Telegram';
'require nightfall-monitor-traffic as Traffic';
'require nightfall-monitor-logs as Logs';
'require nightfall-monitor-services as Services';
'require nightfall-monitor-diagnostics as Diagnostics';
'require nightfall-monitor-telegram-panel as TelegramPanel';
'require nightfall-monitor-wifi as WifiPanel';
'require nightfall-monitor-history as HistoryPanel';
'require nightfall-monitor-overview as OverviewPanel';
'require nightfall-monitor-devices as DevicesPanel';
'require nightfall-monitor-apps as AppsPanel';
'require nightfall-monitor-network as NetworkPanel';
'require nightfall-monitor-processes as ProcessesPanel';
'require nightfall-monitor-security as SecurityPanel';
'require nightfall-monitor-settings as SettingsPanel';

/*
 * Nightfall resource monitor: CPU, memory, temperature, flash and network
 * activity in a Windows 11 / Fluent style dashboard.
 * Data comes from /usr/libexec/nightfall-stats (one JSON object per call).
 */

const {
	NF_LOC, nf0, nf1,
	nf2, portLabel, fmtMB,
	fmtBytes, fmtRate, rateText,
	fmtUptime, fmtTemp, fmtSyslogDay,
	niceCeil
} = Format;

const { SVG } = Telegram;

const {
	normalizeMonitorIp, monitorCustomDeviceName, monitorDhcpNameConflicts,
	trafficBytes, appTrafficCategory, appTrafficDisplayName,
	sumMonitorAppTraffic, sumMonitorDestinationTraffic, sumMonitorDeviceApps,
	monitorBuildDhcpIdentity, monitorDeviceRowKey, monitorDeviceDisplayName,
	monitorSharedNeighbourMacs, monitorBuildIpMacMap, monitorIsInfrastructureName,
	monitorBuildWifiDisplayRows, sumMonitorAppDeviceTraffic, sumMonitorDeviceDailyTraffic,
	monitorDeviceOwnsHistoricalRow
} = Traffic;

const STATS = '/usr/libexec/nightfall-stats';
const HIST = '/usr/libexec/nightfall-history';
const CFG = '/usr/libexec/nightfall-config';
const WINDOW = 300;          /* seconds shown in charts */
const ring = Charts.ring, chart = Charts.chart, sparkline = Charts.sparkline;
const INTERVAL = 2;          /* poll interval, seconds */
const FULL_EVERY = 5;        /* full (process) sample every N ticks */
const ALERTS_EVERY = 8;      /* collector alerts / last ping every N ticks */
const DEVICES_EVERY = 4;     /* per-device traffic every N ticks (network tab) */
const HIST_EVERY = 8;        /* history charts every N ticks (history tab) */
const RANGES = { h: [ 'fine', 3600, _('1 час') ], d: [ 'coarse', 86400, _('24 часа') ], w: [ 'coarse', 604800, _('7 дней') ], m: [ 'long', 2592000, _('30 дней') ], q: [ 'long', 7776000, _('90 дней') ] };
const STORE_KEY = 'nightfall-monitor-v1';

const callBoard = rpc.declare({ object: 'system', method: 'board' });
const callIfaces = rpc.declare({ object: 'network.interface', method: 'dump' });
const callHints = rpc.declare({ object: 'luci-rpc', method: 'getHostHints' });
const callWifi = rpc.declare({ object: 'network.wireless', method: 'status' });
const callAssoc = rpc.declare({ object: 'iwinfo', method: 'assoclist', params: [ 'device', 'mac' ], expect: { results: [] } });
const callReboot = rpc.declare({ object: 'system', method: 'reboot' });
const callInitList = rpc.declare({ object: 'luci', method: 'getInitList', params: [ 'name' ], expect: { '': {} } });
const callInitAction = rpc.declare({ object: 'luci', method: 'setInitAction', params: [ 'name', 'action' ], expect: { result: false } });
const callServiceList = rpc.declare({ object: 'service', method: 'list', params: [ 'name' ], expect: { '': {} } });

const SECBIN = '/usr/libexec/nightfall-sec';

/* ---------- widgets ---------- */

const CARD_ICONS = [
	[ /Доступность бота/i, 'health' ], [ /^Уведомления$/i, 'events' ], [ /Управление ботом/i, 'telegram' ], [ /Доступ и расширенные/i, 'top' ],
	[ /Данные подключения|Обнаруженная интеграция/i, 'network' ], [ /Маршрут Telegram|Статус маршрута/i, 'net' ],
	[ /Адреса Telegram/i, 'telegram' ], [ /Сохранение настроек/i, 'settings' ],
	[ /^Wi.Fi:|сигнал Wi.Fi|Wi-Fi 信号/i, 'wifi' ], [ /журнал|日志|更新/i, 'events' ], [ /хранен|износ|存储|闪存|损耗/i, 'disk' ], [ /канал|信道|带宽|频段/i, 'net' ], [ /служб|服务/i, 'quick' ],
	[ /сводка|汇总|概览/i, 'events' ], [ /процессор|программ|ядр|处理ить|CPU|核心|进程/i, 'system' ], [ /памят|内存/i, 'mem' ], [ /температур|温度/i, 'temp' ], [ /хранилищ|флеш|flash|存储/i, 'disk' ],
	[ /wi-?fi/i, 'wifi' ], [ /устройств|клиент|кто держит|设备|客户端/i, 'top' ], [ /интерфейс|скорост|трафик|интернет|сеть|связ|接口|速率|流量|互联网|网络|链路|连接|断开|地址|查询/i, 'net' ],
	[ /событ|предупрежд|истори|事件|警报|历史|异常|活动/i, 'events' ], [ /настройк|设置|建议|配置|检查/i, 'quick' ]
];

function card(title, body, extra) {
	const first = Array.isArray(title) ? title.find(x => typeof x === 'string') : title;
	const ic = typeof first === 'string' ? (CARD_ICONS.find(x => x[0].test(first)) || [ 0, 'generic' ])[1] : null;
	return E('section', { class: 'nfm-card' + (extra ? ' ' + extra : '') }, [
		title ? E('h3', { class: 'nfm-card-title' }, ic ? [ E('i', { class: 'nf-ci', 'data-i': ic }) ].concat(title) : title) : null, body ]);
}

/* «как обычно в это время»: среднее значение колонки по 15-минутным отрезкам суток за все дни, что есть в сводке (до 7 дней) */
function usualCurve(rows, times, i) {
	if (!rows || rows.length < 288) return times.map(() => null);   /* меньше суток данных — сравнивать не с чем */
	const sum = new Array(96).fill(0), cnt = new Array(96).fill(0), bin = t => { const d = new Date(t * 1000); return d.getHours() * 4 + Math.floor(d.getMinutes() / 15); };
	for (const r of rows) { const v = r[i]; if (v == null || v < 0) continue; const b = bin(r[0]); sum[b] += v; cnt[b]++; }
	return times.map(t => { const b = bin(t); return cnt[b] ? sum[b] / cnt[b] : null; });
}

function legendDot(cls, text) {
	return E('span', { class: 'nfm-leg' }, [ E('i', { class: 'nfm-dot ' + cls }), text ]);
}

/* Dark/light detection for non-nightfall themes: --nf-* and --background-color-*
   are absent there, so the fallbacks must match the host theme. Walk the
   ancestors of the monitor root — the first opaque background is what sits
   behind the cards; if everything is transparent (background-image themes
   like kucat), fall back to body text luminance, then prefers-color-scheme. */
function nfmParseRgb(s) {
	const m = /^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)/.exec(s || '');
	if (!m) return null;
	let a = 1;
	if (m[4] !== undefined) a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
	return { r: +m[1], g: +m[2], b: +m[3], a: a };
}

function nfmLum(c) { return (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255; }

function nfmDetectDark(root) {
	const de = document.documentElement;
	if (de.dataset.darkmode === 'true') return true;
	if (de.dataset.darkmode === 'false') return false;
	for (let el = root; el; el = el.parentElement) {
		const c = nfmParseRgb(getComputedStyle(el).backgroundColor);
		if (c && c.a > 0.5) return nfmLum(c) < 0.45;
		if (el === de) break;
	}
	const fg = nfmParseRgb(getComputedStyle(document.body).color);
	if (fg && fg.a > 0.5) return nfmLum(fg) > 0.6;
	return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
}

function nfmApplyTheme(root) {
	root.classList.toggle('nfm-dark', nfmDetectDark(root));
}

return view.extend({
	handleSaveApply: null,
	handleSave: null,
	handleReset: null,

	load() {
		return Promise.all([
			L.resolveDefault(callBoard(), {}),
			L.resolveDefault(callIfaces(), { interface: [] }),
			L.resolveDefault(callHints(), {})
		]);
	},

	render(data) {
		const board = data[0] || {}, ifdump = (data[1] || {}).interface || [], hints = data[2] || {};

		/* Names are filled only after the DHCP-backed identity resolver is available. */
		const names = {}, routerNameIps = new Set();
		/* собственные адреса роутера (LAN и WAN) подписываем «Роутер» */
		/* адреса самого роутера: текущие, прежние внешние (провайдер их меняет) и вся внешняя подсеть. Их трафик повторяет трафик устройств (VPN, прокси)
		   или служебный, поэтому в «устройства» не входит */
		const routerIps = (() => {
			const ips = new Set(), nets = [];
			const n = ip => { const a = String(ip).split('.'); return a.length === 4 && a.every(x => /^\d+$/.test(x)) ? ((+a[0] * 256 + +a[1]) * 256 + +a[2]) * 256 + +a[3] : -1; };
			return {
				add: ip => ips.add(ip),
				has: ip => { if (ips.has(ip)) return true; const x = n(ip); return x >= 0 && nets.some(([ b, sz ]) => x >= b && x < b + sz); },
				learn: info => {
					if (!info) return;
					String(info.router_ips || '').split(/\s+/).filter(Boolean).forEach(ip => ips.add(ip));
					String(info.router_nets || '').split(/\s+/).filter(Boolean).forEach(c => { const [ ip, bits ] = c.split('/'), b = n(ip), sz = Math.pow(2, 32 - (+bits || 32)); if (b >= 0 && !nets.some(x => x[0] === b - b % sz)) nets.push([ b - b % sz, sz ]); });
				}
			};
		})();
		for (const i of ifdump) for (const a of (i['ipv4-address'] || [])) if (a.address) { routerIps.add(a.address); routerNameIps.add(a.address); names[a.address] = _('Роутер'); }

		const S = {
			times: [], cpu: [], mem: [], temp: [], fan: [], cores: [], net: {},
			prev: null, last: null, full: null, wifi: undefined, prevProcs: null, procRate: {},
			paused: false, rlAuto: true, rlLimit: 300, rlExpanded: {}, tick: 0, iface: null, tab: 'overview', sort: 'mem', filter: '',
				at: {}, alerts: undefined, devs: undefined, devDay: 'day', hist: undefined, range: 'h', appTraffic: undefined, appPeriod: 'day', appDevice: ''
		};

		const MISSING = _('Сборщик истории не запущен. На роутере выполните: /etc/init.d/nightfall-collector enable && /etc/init.d/nightfall-collector start');
		const onTab = (...k) => k.indexOf(S.tab) >= 0;

		try {
			const saved = JSON.parse(window.sessionStorage.getItem(STORE_KEY) || 'null');
			if (saved && Array.isArray(saved.times)) {
				const cut = Date.now() / 1000 - WINDOW;
				const keep = saved.times.map((t, i) => t >= cut ? i : -1).filter(i => i >= 0);
				S.times = keep.map(i => saved.times[i]);
				for (const k of [ 'cpu', 'mem', 'temp', 'fan' ]) S[k] = keep.map(i => saved[k] && saved[k][i] != null ? saved[k][i] : null);
				for (const n in saved.net)
					S.net[n] = { rx: keep.map(i => saved.net[n].rx[i]), tx: keep.map(i => saved.net[n].tx[i]) };
			}
		} catch (e) {}

		/* ---------- build DOM ---------- */
		const T = {};  /* text refs */
		const t = (key, cls) => (T[key] = E('span', { class: cls || '' }, '–'));
		const { net, lanDev, networkSample, renderNetwork, renderChannel, renderDns,
			renderExtIp } = NetworkPanel.build({
			S, T, t, card, chart, legendDot,
			Format, Traffic, ifdump, hints, names, MISSING,
			fmtTs, refresh
		});
		const { overview, renderMetrics, renderNetworkSummary, renderAlerts, renderHot } = OverviewPanel.build({
			S, T, t, card, legendDot, Charts,
			SVG, Format, Traffic, fs, ui, hints,
			names, routerIps, lanDev, callReboot, copyDiag: () => copyDiag(), groupedProcs: () => groupedProcs(),
			pickFan, refresh, fmtTs
		});

		const { procs, groupedProcs, renderProcMem, renderResources, renderProcesses } = ProcessesPanel.build({
			S, T, t, card, SVG, Format,
			refresh, tick
		});
		const { settingsTab, copyDiag, cfgBoolKeys, cfgInputs, cfgField, trCfgErr,
			fillCfg, renderDisks, flashBox, dskBody, loadDisks, dskMsg,
			renderFlash } = SettingsPanel.build({
			S, card, SVG, Format, fs, ui,
			board, callCfg, callHistory, fmtTs, groupedProcs
		});
		const { tgTab, renderTelegram, ensureTgConfig, loadTgHealth, loadTelegram } = TelegramPanel.build({
			S, card, fs, Styles, Telegram, CFG,
			cfgBoolKeys, cfgInputs, cfgField, callCfg, trCfgErr, fillCfg,
			renderDisks
		});

		const { devsTab, devId, devIcon, devName, refreshIdentityNames, renderDevices,
			renderDevExtra, renderDevBlock } = DevicesPanel.build({
			S, T, card, Traffic, Format, DevId,
			names, routerNameIps, routerIps, hints, refresh, wifiDisplayRows: () => wifiDisplayRows(),
			fmtTs, MISSING, fs, ui, callHistory
		});

		const { hist, renderHist, renderDay, renderHeat, renderWeek, renderMon,
			renderCmp } = HistoryPanel.build({
			S, T, card, ui, chart, Format,
			Traffic, RANGES, MISSING, refresh, tick, hints,
			routerIps, names, devId, devIcon, callHistory, legendDot,
			flashBox, dskBody, loadDisks, dskMsg, xLabels, usualCurve,
			fmtTs, trEv
		});
		/* ---- новые вкладки (v1.21.0): готовые карточки перенесены из «Сети» и «Истории», добавлено недостающее ---- */
		const { logTab, renderJournal, renderLogTools, renderRouterLog } = Logs.build({
			S, T, card, fs, Format, MISSING,
			fmtDur, fmtTs, trEv, trBlkReason
		});
		const { wifiTab, fetchWifi, renderClients, wifiDisplayRows, renderWifiExtra, renderWq,
			renderWHeat, renderAir } = WifiPanel.build({
			S, T, card, ui, network, Format,
			MISSING, SVG, hints, devName, devId, devIcon,
			monitorBuildWifiDisplayRows, callHistory, callWifi, callAssoc, fmtTs, fmtDur,
			onTab
		});
		const { appsTab, renderAppTraffic, invalidateAppTraffic } = AppsPanel.build({
			S, card, Traffic, Format, hints, names,
			routerIps
		});
		const { diagTab, renderSpeed } = Diagnostics.build({
			S, T, card, fs, ui, chart,
			Format, MISSING, callCfg, cfgInputs, trCfgErr, fmtTs,
			xLabels
		});
		const { secTab, renderSec } = SecurityPanel.build({
			S, T, card, fs, SECBIN, MISSING,
			fmtSyslogDay, fmtTs
		});
		const modeBadge = E('span', { class: 'nfm-mode', hidden: true });
		const setMode = r => {
			if (!r || (r.mode !== 'lite' && r.mode !== 'full')) { modeBadge.hidden = true; return; }
			const lite = r.mode === 'lite';
			modeBadge.hidden = false;
			modeBadge.className = 'nfm-mode' + (lite ? ' lite' : '');
			modeBadge.textContent = _('Режим: ') + (lite ? 'Lite' : _('Мощный')) + (+r.step ? _(' · опрос раз в ') + r.step + _(' с') : '');
			modeBadge.title = lite ? _('Lite для слабых роутеров: опрос раз в минуту, без учёта по приложениям и истории Wi‑Fi. Меняется во вкладке «Настройки» (LITE).') : _('Мощный режим: опрос каждые 15 секунд, доступны все функции. Для слабого роутера включите Lite во вкладке «Настройки» (LITE).');
		};
		const pill = E('span', { class: 'nfm-pill' }, _('обновляется каждые %s с').format(INTERVAL));
		const pauseBtn = E('button', { class: 'nfm-btn', click: () => setPaused(!S.paused) }, _('Пауза'));
		const TAB_KEYS = [ 'overview', 'net', 'wifi', 'devs', 'apps', 'procs', 'svcs', 'diag', 'sec', 'log', 'hist', 'tg', 'settings' ];
		const tabBtns = {};
		let topDeviceHeader = null;
		const tabs = E('div', { class: 'nfm-tabs', role: 'tablist' }, [
			[ 'overview', _('Обзор') ],
			[ 'net', _('Сеть') ],
			[ 'wifi', 'Wi‑Fi' ],
			[ 'devs', _('Устройства'), _('Устр.') ],
			[ 'apps', _('Трафик') ],
			[ 'procs', _('Программы'), _('Прогр.') ],
			[ 'svcs', _('Службы') ],
			[ 'diag', _('Диагностика'), _('Диагн.') ],
			[ 'sec', _('Безопасность'), _('Защита') ],
			[ 'log', _('Журнал') ],
			[ 'hist', _('История') ],
			[ 'tg', 'TG Bot' ],
			[ 'settings', _('Настройки'), _('Настр.') ]
		].map(([ k, full, compact ]) => tabBtns[k] = E('button', {
			class: 'nfm-tab nfm-ti', 'data-ic': k, role: 'tab', title: full, 'aria-label': full,
			click: () => { S.tab = k; if (topDeviceHeader) topDeviceHeader.hidden = k === 'tg'; refresh(); if (k === 'tg') loadTgHealth(true); }
		}, compact || full)));

		const { svcs, renderServices } = Services.build({
			S, card, ui, fs, callInitAction, tick
		});
		{ const hv = (window.location.hash || '').replace('#', ''); if (TAB_KEYS.includes(hv)) S.tab = hv; }
		topDeviceHeader = E('div', { class: 'nfm-top-device', hidden: S.tab === 'tg' }, [ E('h2', {}, _('Монитор ресурсов')),
			E('div', { class: 'nfm-sub' }, [ (board.model || board.hostname || 'OpenWrt') + _(' · работает '), t('uptime') ]) ]);
		const root = E('div', { class: 'nfm' }, [
			E('style', {}, Styles.dashboard),
			E('div', { class: 'nfm-top' }, [ topDeviceHeader,
				E('span', { class: 'nfm-spacer' }), modeBadge, pill, pauseBtn, tabs ]),
			overview, net, wifiTab, devsTab, appsTab, procs, svcs, diagTab, secTab, logTab, hist, tgTab, settingsTab
		]);

		/* host-theme dark/light adaptation: re-check after insertion, on theme
		   attribute toggles and on system scheme changes */
		requestAnimationFrame(() => {
			nfmApplyTheme(root);
			new MutationObserver(() => nfmApplyTheme(root)).observe(document.documentElement, { attributes: true, attributeFilter: [ 'data-darkmode', 'data-theme', 'class', 'style' ] });
			if (window.matchMedia)
				window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => nfmApplyTheme(root));
		});

		function fmtDur(sec) {
			const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60);
			return h ? _('%s ч %s мин').format(h, m) : (m ? _('%s мин').format(m) : _('%s с').format(Math.floor(sec)));
		}

		/* Collector event texts are written backend-side in Russian; rebuild the
		   known shapes through catalog templates at display time. Unknown texts
		   pass through unchanged. */
		function trEvDur(s) {
			let m;
			if ((m = /^(\d+) ч (\d+) мин$/.exec(s))) return _('%s ч %s мин').format(m[1], m[2]);
			if ((m = /^(\d+) мин (\d+) с$/.exec(s))) return _('%s мин %s с').format(m[1], m[2]);
			if ((m = /^(\d+) с$/.exec(s))) return _('%s с').format(m[1]);
			return s;
		}

	function trBlkReason(tx) {
		var m = { manual: _('вручную'), gmanual: _('группа отключена вручную'), quota: _('достигнут суточный лимит трафика'), sched: _('расписание') };
		return m[tx] || tx;
	}

		function trEv(tx) {
			if (typeof tx !== 'string') return tx;
			let m;
			if (tx === 'Сборщик истории запущен') return _('Сборщик истории запущен');
			if (tx === 'Нет доступа в интернет') return _('Нет доступа в интернет');
			if (tx === 'Постоянное хранение Nightfall снова работает') return _('Постоянное хранение Nightfall снова работает');
			if ((m = /^Нет связи со шлюзом (\S+)$/.exec(tx))) return _('Нет связи со шлюзом %s').format(m[1]);
			if ((m = /^Процессор перегрет: ([\d.]+) °C \(порог (\d+) °C\)$/.exec(tx))) return _('Процессор перегрет: %s °C (порог %s °C)').format(m[1], m[2]);
			if ((m = /^Критическая температура процессора: ([\d.]+) °C$/.exec(tx))) return _('Критическая температура процессора: %s °C').format(m[1]);
			if ((m = /^Мало свободной памяти: занято (\d+)%$/.exec(tx))) return _('Мало свободной памяти: занято %s%').format(m[1]);
			if ((m = /^Флеш-память почти заполнена: (\d+)%$/.exec(tx))) return _('Флеш-память почти заполнена: %s%').format(m[1]);
			if ((m = /^Таблица соединений заполнена на (\d+)%$/.exec(tx))) return _('Таблица соединений заполнена на %s%').format(m[1]);
			if ((m = /^Процессор загружен на (\d+)% дольше (\d+) мин$/.exec(tx))) return _('Процессор загружен на %s% дольше %s мин').format(m[1], m[2]);
			if ((m = /^Снова в норме: (.+) \(длилось (\d+.*)\)$/.exec(tx))) return _('Снова в норме: %s (длилось %s)').format(trEv(m[1]), trEvDur(m[2]));
			if ((m = /^Новое устройство в сети: (.+)$/.exec(tx))) {
				let rest = m[1], priv = '';
				const pm = / \(частный адрес Wi-Fi, у телефона он может меняться\)$/.exec(rest);
				if (pm) { priv = ' ' + _('(частный адрес Wi-Fi, у телефона он может меняться)'); rest = rest.slice(0, pm.index); }
				rest = rest.replace(/^без имени,/, _('без имени') + ',');
				return _('Новое устройство в сети:') + ' ' + rest + priv;
			}
			if (/^Сохранение во внутреннюю флеш-память запрещено\./.exec(tx)) return _('Сохранение во внутреннюю флеш-память запрещено. Включите «Разрешить запись во внутреннюю флеш-память» и учитывайте износ и свободное место');
			if ((m = /^Постоянная история недоступна: (\S+) не находится/.exec(tx))) return _('Постоянная история недоступна: %s не находится на подключённом накопителе с разрешённым типом хранения. Сбор данных продолжается в RAM').format(m[1]);
			if ((m = /^Недостаточно свободного места во внутренней флеш-памяти \(нужно не менее (\d+) КБ\)/.exec(tx))) return _('Недостаточно свободного места во внутренней флеш-памяти (нужно не менее %s КБ). История продолжает собираться в RAM').format(m[1]);
			if ((m = /^Роутер загружен(; данных не было (.+))?$/.exec(tx))) return m[2] ? _('Роутер загружен; данных не было %s').format(trEvDur(m[2])) : _('Роутер загружен');
			if (tx === 'нет связи со шлюзом (кабель, модем или провайдер)') return _('нет связи со шлюзом (кабель, модем или провайдер)');
			if (tx === 'шлюз отвечал, нет выхода в интернет (провайдер или DNS)') return _('шлюз отвечал, нет выхода в интернет (провайдер или DNS)');
			return tx;
		}

		/* ---------- history collector (nightfall-history) ---------- */
		function callHistory(args) {
			/* Large application history can exceed ubus stdout limits. */
			if (args && args[0] === 'apps')
				return fs.exec_direct(HIST, args, 'json').catch(() => false);
			return fs.exec(HIST, args).then(res => {
				try { return JSON.parse(res.stdout); } catch (e) { return false; }
			}).catch(() => false);
		}

		function due(key, sec) {
			const n = Date.now();
			if (n - (S.at[key] || 0) < sec * 1000 - 300) return false;
			S.at[key] = n;
			return true;
		}

		function fetchExtras() {
			const jobs = [];
			if (due('alerts', ALERTS_EVERY * INTERVAL)) jobs.push(callHistory([ 'alerts' ]).then(r => { S.alerts = r; }));
			if (onTab('net', 'devs', 'overview', 'wifi', 'apps') && due('devs', DEVICES_EVERY * INTERVAL)) jobs.push(callHistory([ 'devices' ]).then(r => { S.devs = r; refreshIdentityNames(); if (S.tab === 'apps') invalidateAppTraffic(); }));
			if (due('mode', 60)) jobs.push(callHistory([ 'mode' ]).then(setMode));
			if (onTab('hist', 'log') && due('hist', HIST_EVERY * INTERVAL)) jobs.push(callHistory([ 'series', RANGES[S.range][0] ]).then(r => { S.hist = r; }));
			if (S.tab === 'hist' && due('tr', 300)) jobs.push(callHistory([ 'traffic' ]).then(r => { S.tr = r; }));
			if (S.tab === 'hist' && due('day', 60)) jobs.push(Promise.all([ callHistory([ 'series', 'coarse' ]), callHistory([ 'devices' ]) ]).then(r => { S.day = { h: r[0], d: r[1] }; }));
			if (S.tab === 'hist' && due('wkA', 300)) jobs.push(callHistory([ 'apps' ]).then(r => { S.wkA = r || null; }));
			if (onTab('hist', 'wifi', 'devs') && due('wq', 60)) jobs.push(callHistory([ 'wifi' ]).then(r => { S.wq = r || null; }));
			if (onTab('hist', 'wifi') && due('whr', 120)) jobs.push(callHistory([ 'wifi-hr' ]).then(r => { S.whr = r || null; }));
			if (S.tab === 'hist' && due('lg', 300)) jobs.push(callHistory([ 'series', 'long' ]).then(r => { S.lg = r || null; }));
			if (S.tab === 'net' && due('chan', DEVICES_EVERY * INTERVAL)) jobs.push(callHistory([ 'channel' ]).then(r => { S.chan = r; }));
			if (S.tab === 'procs' && due('pm', 120)) jobs.push(callHistory([ 'procmem', String(S.pmH || 24) ]).then(r => { S.pm = r || null; }).catch(() => { S.pm = null; }));
			if (S.tab === 'devs' && due('dd', 600)) jobs.push(callHistory([ 'devdaily' ]).then(r => { S.dd = r || null; }).catch(() => { S.dd = null; }));
			if (S.tab === 'apps' && due('appTraffic', 30)) jobs.push(callHistory([ 'apps' ]).then(r => { S.appTraffic = r || null; }).catch(() => { S.appTraffic = null; }));
			if (S.tab === 'net' && due('extip', 120)) jobs.push(callHistory([ 'extip' ]).then(r => { S.extip = r || null; }).catch(() => { S.extip = null; }));
			if (S.tab === 'net' && due('dns', 30)) jobs.push(fs.exec('/usr/libexec/nightfall-dns', [ 'top' ]).then(r => { try { S.dns = JSON.parse(r.stdout); } catch (e) { S.dns = null; } }).catch(() => { S.dns = null; }));
			if (S.tab === 'sec' && due('sec', 60)) jobs.push(fs.exec(SECBIN, [ 'summary' ]).then(r => { try { S.sec = JSON.parse(r.stdout); S.secErr = ''; } catch (e) { S.sec = null; S.secErr = _('ответ скрипта не разобран') + (r.stderr ? ': ' + String(r.stderr).slice(0, 120) : ''); } }).catch(e => { S.sec = null; S.secErr = String((e && e.message) || e).slice(0, 120); }));
			if (S.tab === 'sec' && due('bans', 30)) jobs.push(fs.exec(SECBIN, [ 'bans' ]).then(r => { try { S.bans = JSON.parse(r.stdout); } catch (e) { S.bans = null; } }).catch(() => { S.bans = null; }));
			if (S.tab === 'sec' && due('secu', 600)) jobs.push(fs.exec(SECBIN, [ 'updates' ]).then(r => { try { S.secu = JSON.parse(r.stdout); } catch (e) { S.secu = null; } }).catch(() => { S.secu = null; }));
			if (S.tab === 'log' && (S.rlog === undefined || (S.rlAuto !== false && due('rlog', 20)))) jobs.push(fs.exec('/usr/libexec/nightfall-log', [ 'read', '800' ]).then(r => { try { S.rlog = JSON.parse(r.stdout); S.rlogUpdated = Date.now(); } catch (e) { S.rlog = null; } }).catch(() => { S.rlog = null; }));
			if (S.tab === 'log' && due('blog', 30)) jobs.push(fs.exec('/usr/libexec/nightfall-block', [ 'log' ]).then(r => { try { S.blog = JSON.parse(r.stdout); } catch (e) { S.blog = null; } }).catch(() => { S.blog = null; }));
			if (onTab('hist', 'log') && due('jrn', 30)) jobs.push(callHistory([ 'journal' ]).then(r => { S.jrn = r; }));
			if (onTab('hist', 'diag') && due('spd', S.spdRun ? 3 : 30)) jobs.push(callHistory([ 'speed' ]).then(r => { S.spd = r; if (S.spdRun && Date.now() - (S.spdT || 0) > 4000 && (!r || !r.running)) { S.spdRun = false; if (r === false) ui.addNotification(null, E('p', {}, _('Замер завершён, но результат не прочитан: ') + MISSING), 'danger'); } }));
			if (S.tab === 'svcs' && due('svc', 6)) jobs.push(Promise.all([ L.resolveDefault(callInitList(), null), L.resolveDefault(callServiceList(), null) ]).then(r => { S.svc = { init: r[0], run: r[1] }; }));
			if (onTab('hist', 'tg', 'settings') && (!S.cfg || !S.cfg.values) && due('cfg', 30)) {
				jobs.push(ensureTgConfig(false).then(r => {
					if (S.tab === 'tg' && r && r.values) loadTgHealth(true);
				}));
			}
			if (S.tab === 'hist' && S.dsk === undefined) { S.dsk = null; jobs.push(loadDisks()); }
			return Promise.all(jobs);
		}

		function callCfg(args) {
			return fs.exec(CFG, args).then(res => {
				try { return JSON.parse(res.stdout); } catch (e) { return false; }
			}).catch(() => false);
		}

		function fmtTs(ts) {
			return new Date(ts * 1000).toLocaleString(NF_LOC, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
		}

		function xLabels(end, win) {
			const out = [];
			for (let i = 0; i <= 5; i++) {
				const d = new Date((end - win * (5 - i) / 5) * 1000);
				out.push(i === 5 ? _('сейчас') : win > 2 * 86400
					? d.toLocaleDateString(NF_LOC, { day: 'numeric', month: 'short' })
					: d.toLocaleTimeString(NF_LOC, { hour: '2-digit', minute: '2-digit' }));
			}
			return out;
		}

		/* ---------- logic ---------- */
		function setPaused(p) {
			S.paused = p;
			pauseBtn.textContent = p ? _('Продолжить') : _('Пауза');
			pill.classList.toggle('paused', p);
			pill.textContent = p ? _('приостановлено') : _('обновляется каждые %s с').format(INTERVAL);
		}

		const show = (el, v) => el.toggleAttribute('hidden', !v);

		function cpuDelta(a, b) {
			const sum = x => x[0] + x[1] + x[2] + x[3] + x[4] + x[5] + x[6] + x[7];
			const dt = sum(b) - sum(a);
			if (dt <= 0) return null;
			const idle = (b[3] + b[4]) - (a[3] + a[4]);
			return {
				pct: 100 * (1 - idle / dt),
				apps: 100 * ((b[0] + b[1]) - (a[0] + a[1])) / dt,
				sys: 100 * (b[2] - a[2]) / dt,
				irq: 100 * ((b[5] + b[6]) - (a[5] + a[6])) / dt,
				io: 100 * (b[4] - a[4]) / dt
			};
		}

		function pickFan(list) {
			if (!Array.isArray(list)) return null;
			return list.find(f => f && Number.isFinite(+f.percent) && +f.percent >= 0 && +f.percent <= 100
				&& Number.isFinite(+f.pwm) && Number.isFinite(+f.max) && +f.max > 0) || null;
		}

		function pickTemps(list) {
			const wifi = [], cpu = [];
			for (const [ n, v ] of list || []) {
				const c = v / 1000;
				if (!isFinite(c) || c <= 0) continue;
				(/phy|mt76|mt79|wifi|wlan|ath|iwlwifi/i.test(n) ? wifi : cpu).push([ n, c ]);
			}
			const main = cpu.find(x => /cpu|soc|core|a53|a73|thermal/i.test(x[0])) || cpu[0] || wifi[0];
			return { main: main ? main[1] : null, wifi: wifi.map(x => x[1]) };
		}

		function ingest(d) {
			const now = Date.now() / 1000;
			const prev = S.last;
			S.last = d;

			/* temperature, memory */
			const tp = pickTemps(d.temps);
			S.temps = tp;
			const memUsed = d.mem.total - d.mem.avail;

			let cpuNow = null;
			if (prev) cpuNow = cpuDelta(prev.cpu[0], d.cpu[0]);
			const cores = [];
			if (prev) for (let i = 1; i < d.cpu.length; i++) cores.push(cpuDelta(prev.cpu[i], d.cpu[i]));
			S.cores = cores;
			if (cpuNow) S.cpuNow = cpuNow;

			/* network rates */
			const dtUp = prev ? d.up - prev.up : 0;
			const rates = {};
			if (prev && dtUp > 0) {
				const pm = {};
				for (const n of prev.net) pm[n[0]] = n;
				for (const n of d.net) {
					const p = pm[n[0]];
					if (!p) continue;
					rates[n[0]] = { rx: Math.max(0, (n[1] - p[1]) / dtUp), tx: Math.max(0, (n[5] - p[5]) / dtUp) };
				}
			}
			S.rates = rates;

			if (prev && cpuNow) {
				S.times.push(now);
				S.cpu.push(cpuNow.pct);
				S.mem.push(100 * memUsed / d.mem.total);
				const fan = pickFan(d.fans);
				S.temp.push(tp.main);
				S.fan.push(fan ? fan.percent : null);
				for (const n of d.net) {
					const h = S.net[n[0]] || (S.net[n[0]] = { rx: [], tx: [] });
					while (h.rx.length < S.times.length - 1) { h.rx.unshift(null); h.tx.unshift(null); }
					h.rx.push(rates[n[0]] ? rates[n[0]].rx : null);
					h.tx.push(rates[n[0]] ? rates[n[0]].tx : null);
				}
				while (S.times.length && S.times[0] < now - WINDOW) {
					S.times.shift(); S.cpu.shift(); S.mem.shift(); S.temp.shift(); S.fan.shift();
					for (const n in S.net) { S.net[n].rx.shift(); S.net[n].tx.shift(); }
				}
				try {
					window.sessionStorage.setItem(STORE_KEY, JSON.stringify({ times: S.times, cpu: S.cpu, mem: S.mem, temp: S.temp, fan: S.fan, net: S.net }));
				} catch (e) {}
			}

			if (d.procs) {
				const rate = {};
				if (S.prevProcs && S.prevProcs.up < d.up) {
					const dtp = d.up - S.prevProcs.up;
					for (const p of d.procs) {
						const o = S.prevProcs.t[p[0]];
						if (o != null) rate[p[0]] = Math.max(0, (p[3] - o) / 100 / dtp * 100);
					}
				}
				S.procRate = rate;
				S.prevProcs = { up: d.up, t: Object.fromEntries(d.procs.map(p => [ p[0], p[3] ])) };
				S.full = d;
			}
		}

		function refresh() {
			const d = S.last;
			for (const k in tabBtns) {
				tabBtns[k].classList.toggle('on', S.tab === k);
				tabBtns[k].setAttribute('aria-selected', S.tab === k);
			}
			show(overview, S.tab === 'overview'); show(net, S.tab === 'net'); show(procs, S.tab === 'procs'); show(svcs, S.tab === 'svcs'); show(hist, S.tab === 'hist'); show(settingsTab, S.tab === 'settings');
			show(wifiTab, S.tab === 'wifi'); show(devsTab, S.tab === 'devs'); show(appsTab, S.tab === 'apps'); show(diagTab, S.tab === 'diag'); show(secTab, S.tab === 'sec'); show(logTab, S.tab === 'log'); show(tgTab, S.tab === 'tg');
			if (!d) return;

			T.uptime.textContent = fmtUptime(d.up);

			renderMetrics(d);
			renderResources(d);
			const sample = networkSample(d);
			renderNetworkSummary(sample);
			if (S.tab === 'net') renderNetwork(d, sample);

			renderAlerts();
			if (onTab('net', 'devs')) renderDevices();
			if (S.tab === 'devs') renderDevExtra();
			if (S.tab === 'procs') renderProcMem();
			if (S.tab === 'apps') renderAppTraffic();
			if (S.tab === 'net') { renderChannel(); renderDns(); renderExtIp(); }
			if (S.tab === 'svcs') renderServices();
			if (S.tab === 'hist') { renderHist(); renderDay(); renderHeat(); renderWeek(); renderCmp(); renderMon(); renderWq(); renderWHeat(); renderAir(); renderJournal(); renderSpeed(); renderFlash(); }
			if (S.tab === 'wifi') { renderWq(); renderWHeat(); renderAir(); renderWifiExtra(); }
			if (S.tab === 'log') { renderHist(); renderJournal(); renderLogTools(); renderRouterLog(); }
			if (S.tab === 'diag') renderSpeed();
			if (S.tab === 'sec') renderSec();
			if (S.tab === 'tg') { renderTelegram(); if (!S.tgInfo || Date.now() - (S.tgInfoAt || 0) > 30000) loadTelegram(false); loadTgHealth(false); }
			if (S.tab === 'devs') renderDevBlock();

			renderHot();

			renderClients();

			renderProcesses();
		}

		const self = this;
		function tick() {
			if (S.paused) return Promise.resolve();
			const wantFull = S.tick++ % FULL_EVERY === 0 || (S.tab !== 'overview' && !S.full);
			const extras = fetchExtras();
			return Promise.all([ fs.exec(STATS, wantFull ? [ 'full' ] : []), wantFull ? fetchWifi() : Promise.resolve(undefined), extras ]).then(([ res, wifi ]) => {
				if (wifi !== undefined) S.wifi = wifi;
				let d = null;
				try { d = JSON.parse(res.stdout); } catch (e) {}
				if (!d) throw new Error(res.stderr || _('нет данных'));
				ingest(d);
				if (!S.paused && pill.classList.contains('paused')) pill.classList.remove('paused');
				if (!S.paused) pill.textContent = _('обновляется каждые %s с').format(INTERVAL);
				refresh();
			}).catch(err => {
				pill.textContent = _('нет данных: ') + (err.message || err);
				pill.classList.add('paused');
			});
		}

		refresh();
		tick();
		poll.add(tick, INTERVAL);
		self._state = S;
		return root;
	}
});
