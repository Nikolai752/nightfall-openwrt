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
'require nightfall-monitor-collector as Collector';

/*
 * Nightfall resource monitor: CPU, memory, temperature, flash and network
 * activity in a Windows 11 / Fluent style dashboard.
 * Data comes from /usr/libexec/nightfall-stats (one JSON object per call).
 */

const { NF_LOC, fmtUptime, fmtSyslogDay } = Format;

const { SVG } = Telegram;

const { monitorBuildWifiDisplayRows } = Traffic;

const CFG = '/usr/libexec/nightfall-config';
const { chart } = Charts;
const INTERVAL = 2;          /* poll interval, seconds */
const RANGES = { h: [ 'fine', 3600, _('1 час') ], d: [ 'coarse', 86400, _('24 часа') ], w: [ 'coarse', 604800, _('7 дней') ], m: [ 'long', 2592000, _('30 дней') ], q: [ 'long', 7776000, _('90 дней') ] };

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

		const MISSING = _('Сборщик истории не запущен. На роутере выполните: /etc/init.d/nightfall-collector enable && /etc/init.d/nightfall-collector start');
		const { S, callCfg, callHistory, pickFan, createTick } = Collector.build({
			fs, ui, CFG, INTERVAL, RANGES, SECBIN,
			MISSING, callInitList, callServiceList
		});
		// Panels receive this callback before the poller is wired to all of them.
		function tick() { return runTick(); }

		const onTab = (...k) => k.indexOf(S.tab) >= 0;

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

		const runTick = createTick({
			onTab, refreshIdentityNames, invalidateAppTraffic, setMode, ensureTgConfig, loadTgHealth,
			loadDisks, fetchWifi, pill, refresh
		});

		refresh();
		tick();
		poll.add(tick, INTERVAL);
		this._state = S;
		return root;
	}
});
