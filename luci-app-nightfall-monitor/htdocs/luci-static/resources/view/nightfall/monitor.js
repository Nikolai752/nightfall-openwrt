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

const HOT_WARN = 80, HOT_CRIT = 90, HOT_SECONDS = 60;

const FAN_LABEL = /^en/i.test(NF_LOC) ? 'Fan' : _('Кулер');

const GROUPS = [
	[ /^dnsmasq$/, 'DNS (dnsmasq)', 'g1' ],
	[ /^(uhttpd|rpcd|ucode|luci|nightfall)/, _('Панель и LuCI'), 'g2' ],
	[ /^(hostapd|wpa_|wpad|iw|mt76|ath)/, 'Wi-Fi', 'g3' ],
	[ /^(ttyd|dropbear|sshd|login|getty)/, _('Терминал'), 'g4' ],
	[ /^(sing-box|xray|v2ray|clash|mihomo|openvpn|wg|tailscale|zerotier|nikki|podkop)/, _('VPN и прокси'), 'g5' ],
	[ /^(nginx|lighttpd|adguard|AdGuard|unbound|stubby|https-dns|smartdns|mosdns)/, _('Сетевые службы'), 'g6' ],
	[ /^(procd|ubusd|netifd|logd|odhcp|crond|ntpd|busybox|sh$|ash$|init|syslog|dnsmasq-|fw4|nft|rngd|urngd|ubox|swconfig|hotplug|sleep|awk|cat)/, 'OpenWrt', 'g7' ]
];

function groupOf(name) {
	for (const g of GROUPS)
		if (g[0].test(name)) return { label: g[1], cls: g[2] };
	return { label: name, cls: 'gx' };
}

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

		/* device -> logical interface, default-route device */
		const devRole = {};
		let wanDev = null, lanDev = 'br-lan';
		for (const i of ifdump) {
			const dev = i.l3_device || i.device;
			if (!dev || i.interface === 'loopback') continue;
			devRole[dev] = i.interface;
			if (i.interface === 'lan') lanDev = dev;
			if (!wanDev && i.up && (i.route || []).some(r => r.target === '0.0.0.0' || r.target === '::'))
				wanDev = dev;
		}

		const S = {
			times: [], cpu: [], mem: [], temp: [], fan: [], cores: [], net: {},
			prev: null, last: null, full: null, wifi: undefined, prevProcs: null, procRate: {},
			paused: false, rlAuto: true, rlLimit: 300, rlExpanded: {}, tick: 0, iface: null, tab: 'overview', sort: 'mem', filter: '',
				at: {}, alerts: undefined, devs: undefined, devDay: 'day', hist: undefined, range: 'h', appTraffic: undefined, appPeriod: 'day', appDevice: ''
		};

		const MISSING = _('Сборщик истории не запущен. На роутере выполните: /etc/init.d/nightfall-collector enable && /etc/init.d/nightfall-collector start');
		const onTab = (...k) => k.indexOf(S.tab) >= 0;
		function refreshIdentityNames() {
			for (const ip of Object.keys(names)) if (!routerNameIps.has(ip)) delete names[ip];
			const dv = S.devs || {};
			/* Older monitor backends do not expose DHCP leases. Do not rebuild
			 * IP labels from host hints alone: they may carry proxy-neighbour aliases. */
			if (!Array.isArray(dv.leases)) return;
			const dhcp = monitorBuildDhcpIdentity(dv.leases);
			const ipMac = monitorBuildIpMacMap(hints, dv.neigh || [], S.wifi, dv.leases);
			const dhcpNameOwners = {};
			for (const ip of Object.keys(dhcp.ipMac)) if (dhcp.ipName[ip]) {
				const key = dhcp.ipName[ip].toLowerCase().replace(/\.lan$/i, ''), mac = dhcp.ipMac[ip];
				(dhcpNameOwners[key] || (dhcpNameOwners[key] = new Set())).add(mac);
			}
			for (const ip of Object.keys(ipMac)) {
				const mac = ipMac[ip], h = hints[mac] || hints[String(mac).toLowerCase()] || {};
				const name = dhcp.ipName[ip] || h.name || '';
				const owners = dhcpNameOwners[String(name).trim().toLowerCase().replace(/\.lan$/i, '')];
				if (name && (!owners || !Array.from(owners).some(owner => owner !== mac))) names[ip] = String(name).trim();
			}
		}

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
		const rCpu = ring('c-cpu'), rTemp = ring('c-temp'), rMem = ring('c-mem'), rNet = ring('c-down');
		const flashFill = E('i'), flashPct = E('b', {}, '–');
		const rFlash = {
			el: E('div', { class: 'nfm-flash-meter' }, E('div', { class: 'nfm-flash-track' }, flashFill)),
			set(pct, text) {
				const p = Math.max(0, Math.min(100, Number(pct) || 0));
				flashFill.style.width = p + '%';
				flashFill.className = p >= 90 ? 'hot' : p >= 75 ? 'warn' : '';
				flashPct.textContent = text || '–';
			}
		};
		const T = {};  /* text refs */
		const t = (key, cls) => (T[key] = E('span', { class: cls || '' }, '–'));

		const metric = (r, k, ...lines) => E('section', { class: 'nfm-card nfm-metric' }, [
			r.el, E('div', { class: 'nfm-metric-info' }, [ E('div', { class: 'nfm-k' }, k) ].concat(lines)) ]);

		const hotBox = E('div', { class: 'alert-message warning', hidden: '', style: 'margin-bottom:12px' }, [ E('h4', {}, _('Процессор перегрет')), E('p') ]);
		const alertsBox = E('div', { class: 'nfm-alerts', hidden: '' });

		const act = (cls, path, label, fn) => {
			const icon = SVG('svg', { viewBox: '0 0 24 24' });
			icon.innerHTML = path;
			return E('button', { class: 'nfm-act ' + cls, click: fn }, [ icon, label ]);
		};

		const actBtns = [
			act('', '<path d="M5 13a10 10 0 0 1 14 0M8.5 16.5a5 5 0 0 1 7 0"/><circle cx="12" cy="20" r=".8"/>', _('Перезапустить Wi-Fi'), () => confirmRun(
				_('Перезапустить Wi-Fi?'), _('Беспроводные клиенты ненадолго отключатся.'), () => fs.exec('/sbin/wifi', [ 'reload' ]), _('Wi-Fi перезапускается…'))),
			act('', '<path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3"/><path d="M18 3v4h-4M6 21v-4h4"/>', _('Перезапустить сеть'), () => confirmRun(
				_('Перезапустить сеть?'), _('Все соединения, включая эту страницу, на время прервутся.'), () => fs.exec('/etc/init.d/network', [ 'restart' ]), _('Сеть перезапускается…'))),
			act('', '<path d="M12 3v8"/><path d="M6.5 6.5a8 8 0 1 0 11 0"/>', _('Разбудить устройство'), () => wakeDialog()),
			act('', '<path d="M9 4h6v3H9z"/><path d="M7 5.5H5.5v14h13v-14H17"/><path d="M9 12h6M9 15.5h4"/>', _('Скопировать диагностику'), () => copyDiag()),
			act('danger', '<path d="M12 3v9"/><path d="M7 7a7.5 7.5 0 1 0 10 0"/>', _('Перезагрузить роутер'), () => confirmRun(
				_('Перезагрузить роутер?'), _('Роутер будет недоступен около минуты.'), () => callReboot(), _('Роутер перезагружается… страница обновится сама.'), true))
		];
		const actions = E('div', { class: 'nfm-actions', style: 'margin-top:12px' }, [ actBtns[0], actBtns[1],
			E('details', { class: 'nfm-more' }, [ E('summary', { class: 'nfm-act', title: _('Ещё: разбудить устройство, скопировать диагностику, перезагрузить роутер') }, '⋯'),
				E('div', { class: 'nfm-more-list' }, actBtns.slice(2)) ]) ]);
		document.addEventListener('click', ev => { const d = actions.querySelector('details'); if (d && d.open && !d.contains(ev.target)) d.open = false; });

		/* ---- строка-вывод «Обзора»: одно слово вместо россыпи предупреждений ---- */
		const vdTitle = E('b', {}, _('Загружаю…')), vdSub = E('small', {}), vdMore = E('button', { type: 'button', class: 'nfm-linkish', hidden: '' }, _('Подробности ▾'));
		const verdictBox = E('div', { class: 'nfm-verdict' }, [ E('i', { class: 'nfm-vd' }), E('div', { class: 'nfm-vd-t' }, [ vdTitle, vdSub ]), vdMore ]);
		const detailsWrap = E('div', { hidden: '' }, [ alertsBox, hotBox ]);
		vdMore.addEventListener('click', () => { const on = detailsWrap.hasAttribute('hidden'); detailsWrap.toggleAttribute('hidden', !on); vdMore.textContent = on ? _('Скрыть ▴') : _('Подробности ▾'); });
		function updVerdict() {
			const hot = !hotBox.hasAttribute('hidden'), al = alertsBox.hasAttribute('hidden') ? [] : Array.from(alertsBox.children);
			const crit = hot || al.some(x => x.classList.contains('crit'));
			const n = al.length + (hot ? 1 : 0);
			verdictBox.className = 'nfm-verdict ' + (crit ? 'bad' : n ? 'warn' : 'ok');
			vdTitle.textContent = crit ? _('Требует внимания') : n ? _('Есть замечания') : _('Всё в порядке');
			const tm = S.temps && S.temps.main != null ? _('температура ') + nf0.format(S.temps.main) + ' °C' : '', net = (T.wanMini && T.wanMini.textContent) || '';
			vdSub.textContent = n ? (hot ? _('Процессор перегрет') : (al[0].querySelector('b') || {}).textContent || '') + (n > 1 ? _(' · и ещё ') + (n - 1) : '') : [ tm, net && net !== '–' ? _('интернет: ') + net : '' ].filter(Boolean).join(' · ');
			vdMore.toggleAttribute('hidden', !n);
			if (!n) { detailsWrap.setAttribute('hidden', ''); vdMore.textContent = _('Подробности ▾'); }
		}

		const cardsRow = E('div', { class: 'nfm-grid nfm-g4' }, [
			metric(rCpu, _('Процессор'), E('div', { class: 'nfm-v' }, [ t('cpuCores') ]), E('div', { class: 'nfm-s' }, [ t('cpuLoad') ])),
			metric(rTemp, _('Температура'), E('div', { class: 'nfm-v' }, [ t('tempMain') ]), E('div', { class: 'nfm-s' }, [ t('tempSub') ])),
			metric(rMem, _('Память'), E('div', { class: 'nfm-v' }, [ t('memMain') ]), E('div', { class: 'nfm-s' }, [ t('memSub') ])),
			metric(rNet, _('Интернет'), E('div', { class: 'nfm-v' }, [ t('netMain') ]), E('div', { class: 'nfm-s' }, [ t('netSub') ]))
		]);
		const flashCard = E('section', { class: 'nfm-card nfm-flash-card' }, [
			E('div', { class: 'nfm-flash-head' }, [
				E('div', { class: 'nfm-flash-heading' }, [
					E('span', { class: 'nfm-flash-icon' }, SVG('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, [
						SVG('ellipse', { cx: 12, cy: 5, rx: 8, ry: 3, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8 }),
						SVG('path', { d: 'M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8 })
					])),
					E('div', {}, [
						E('div', { class: 'nfm-flash-title' }, _('Флеш-память')),
						E('span', { class: 'nfm-flash-caption' }, _('Накопитель роутера'))
					])
				]),
				E('span', { class: 'nfm-flash-percent' }, flashPct)
			]),
			E('div', { class: 'nfm-flash-values' }, [
				E('div', { class: 'nfm-flash-primary' }, [ t('flashMain') ]),
				E('div', { class: 'nfm-flash-secondary' }, [ t('flashSub') ])
			]),
			rFlash.el,
			E('div', { class: 'nfm-flash-stats' }, [
				E('div', { class: 'nfm-flash-stat' }, [
					E('span', {}, _('Всего')),
					E('b', {}, [ t('flashTotal') ])
				]),
				E('div', { class: 'nfm-flash-stat' }, [
					E('span', {}, _('Свободно')),
					E('b', {}, [ t('flashFree') ])
				])
			])
		]);

		const fanLegend = legendDot('c-fan', FAN_LABEL + ', %');
		fanLegend.hidden = true;
		const mainChart = chart({
			right: true,
			series: [ { key: 'cpu', cls: 'c-cpu', label: _('Процессор'), fmt: v => nf0.format(v) + '%' }, { key: 'mem', cls: 'c-mem', label: _('Память'), fmt: v => nf0.format(v) + '%' },
				{ key: 'fan', cls: 'c-fan', label: FAN_LABEL + ', %', fmt: v => nf0.format(v) + '%', hideWhenEmpty: true, gaps: true },
				{ key: 'temp', cls: 'c-temp', axis: 'right', fill: .12, label: _('Температура'), fmt: v => nf1.format(v) + ' °C' } ],
			fmtLeft: v => nf0.format(v) + '%', fmtRight: v => nf0.format(v) + '°'
		});

		const coresBox = E('div');
		const coreRefs = [];
		const tileRefs = {};
		const tiles = E('div', { class: 'nfm-tiles' }, [ [ 'apps', _('программы') ], [ 'sys', _('система') ], [ 'irq', _('прерывания') ], [ 'io', _('ожидание диска') ] ]
			.map(([ k, l ]) => E('div', { class: 'nfm-tile' }, [ l, tileRefs[k] = E('b', {}, '–') ])));

		const sparkDown = sparkline('c-down'), sparkUp = sparkline('c-up');
		const netMini = chart({
			height: 196,
			series: [ { key: 'rx', cls: 'c-down', label: _('Загрузка'), fmt: rateText }, { key: 'tx', cls: 'c-up', fill: .18, label: _('Отдача'), fmt: rateText } ],
			fmtLeft: v => rateText(v), fmtRight: () => ''
		});

		const memStack = E('div', { class: 'nfm-stack' });
		const memLegend = E('div', { class: 'nfm-legend nfm-legend-lg' });

		const top3Box = E('div');
		const netLine = E('div', { class: 'nfm-netline' }, [
			E('div', {}, [ E('small', {}, _('Загрузка')), E('b', {}, [ T.dlN = E('span', {}, '–'), ' ', T.dlU = E('span', { class: 'nfm-u' }, '') ]) ]),
			E('div', {}, [ E('small', {}, _('Отдача')), E('b', {}, [ T.ulN = E('span', {}, '–'), ' ', T.ulU = E('span', { class: 'nfm-u' }, '') ]) ]),
			E('div', {}, [ E('small', {}, _('Соединений')), E('b', {}, [ t('ctMini') ]) ]),
			E('div', {}, [ E('small', {}, _('Wi-Fi клиентов')), E('b', {}, [ t('wifiMini') ]) ]),
			E('div', {}, [ E('small', {}, _('Интернет')), E('b', {}, [ t('wanMini') ]) ]),
			E('button', { type: 'button', class: 'nfm-btn nfm-netgo', click: () => { S.tab = 'net'; refresh(); } }, _('Подробнее во вкладке «Сеть» →')) ]);
		T.netIface = E('span');

		const overview = E('div', {}, [
			verdictBox, detailsWrap, cardsRow,
			E('div', { class: 'nfm-grid nfm-g21' }, [
				card([ _('Последние 5 минут'), E('span', { class: 'nfm-spacer' }),
					E('span', { class: 'nfm-legend' }, [ legendDot('c-cpu', _('Процессор')), legendDot('c-mem', _('Память')), fanLegend, legendDot('c-temp', _('Температура, °C')) ]) ], mainChart.el),
				card(_('Сейчас больше всех'), top3Box)
			]),
			card(_('Сеть сейчас'), netLine),
			actions
		]);

		/* network tab */
		const netSel = E('select', { class: 'nfm-sel', change: ev => { S.iface = ev.target.value; refresh(); } });
		const netBig = chart({ height: 260, series: [ { key: 'rx', cls: 'c-down', label: _('Загрузка'), fmt: rateText }, { key: 'tx', cls: 'c-up', fill: .18, label: _('Отдача'), fmt: rateText } ],
			fmtLeft: v => rateText(v), fmtRight: () => '' });
		const ifBody = E('tbody');
		const hostsBox = E('div');
		const devBody = E('tbody');
		const devNote = E('div', { class: 'nfm-hint', hidden: '' });
		const devSel = E('select', { class: 'nfm-sel', change: ev => { S.devDay = ev.target.value; refresh(); } },
			[ E('option', { value: 'day' }, _('Сегодня')), E('option', { value: 'yday' }, _('Вчера')) ]);
		const dnsBox = E('div', { class: 'nfm-two' }), ipBox = E('div');
		function renderExtIp() {
			const R = S.extip;
			if (!R || !R.rows) { ipBox.replaceChildren(E('div', { class: 'nfm-empty' }, R === null ? _('Нет данных: обновите тему на роутере.') : _('Загружаю…'))); return; }
			const rows = R.rows.slice().reverse();
			if (!rows.length) { ipBox.replaceChildren(E('div', { class: 'nfm-empty' }, _('Адрес WAN появится после ближайшего шага сборщика (раз в 5 минут).'))); return; }
			const cur = rows[0], nat = !!cur[2];
			ipBox.replaceChildren(
				E('div', { class: 'nfm-hint sec-' + (nat ? 'warn' : 'ok') }, nat ? _('Адрес на WAN ') + cur[1] + _(' из диапазона провайдерского NAT (CGNAT или двойной NAT): входящие соединения из интернета и проброс портов, скорее всего, не заработают. Выход: запросить у провайдера «белый» IP.') : _('Адрес на WAN ') + cur[1] + _(' не похож на NAT провайдера: проброс портов и входящие соединения возможны.')),
				E('div', { class: 'nfm-k', style: 'margin:10px 0 6px' }, _('Смены адреса (') + rows.length + ')'),
				E('div', { class: 'nfm-evlist' }, rows.slice(0, 10).map(x => E('div', { class: 'nfm-ev-i' }, [ E('i'), E('time', {}, fmtTs(x[0])), E('span', {}, x[1] + (x[2] ? _(' · за NAT') : '')) ]))));
		}
		const chanSel = E('select', { class: 'nfm-sel', change: ev => { S.chanDev = ev.target.value; renderChannel(); } });
		const chanBox = E('div', { class: 'nfm-two' });
		const chanNote = E('div', { class: 'nfm-note-s', style: 'margin:-4px 0 10px' }, _('Скорость за последние секунды по данным conntrack: по службам (портам) и по адресам в интернете.'));

		const net = E('div', { hidden: true }, [
			E('div', { class: 'nfm-grid nfm-g3' }, [
				card(_('Загрузка'), E('div', {}, [ E('div', { class: 'nfm-rate' }, [ T.nDlN = E('b', {}, '–'), T.nDlU = E('span') ]),
					E('div', { class: 'nfm-s' }, [ _('всего принято '), t('nDlTot') ]) ])),
				card(_('Отдача'), E('div', {}, [ E('div', { class: 'nfm-rate' }, [ T.nUlN = E('b', {}, '–'), T.nUlU = E('span') ]),
					E('div', { class: 'nfm-s' }, [ _('всего отправлено '), t('nUlTot') ]) ])),
				card(_('Соединения'), E('div', {}, [ E('div', { class: 'nfm-rate' }, [ T.ctN = E('b', {}, '–'), T.ctMax = E('span') ]),
					E('div', { class: 'nfm-bar', style: 'margin:8px 0 6px' }, [ T.ctBar = E('div', { class: 'nfm-bar-fill c-cpu' }) ]),
					E('div', { class: 'nfm-s' }, [ t('ctProto') ]) ]))
			]),
			E('div', { class: 'nfm-grid' }, [
				card([ _('Что грузит канал сейчас'), E('span', { class: 'nfm-spacer' }), chanSel ], E('div', {}, [ chanNote, chanBox ]))
			]),
			E('div', { class: 'nfm-grid' }, [ card(_('DNS-запросы'), dnsBox) ]),
			E('div', { class: 'nfm-grid' }, [ card(_('Адрес WAN и CGNAT'), ipBox) ]),
			E('div', { class: 'nfm-grid' }, [
				card([ _('Скорость по интерфейсу'), E('span', { class: 'nfm-spacer' }), netSel,
					E('span', { class: 'nfm-legend' }, [ legendDot('c-down', _('Загрузка')), legendDot('c-up', _('Отдача')) ]) ], netBig.el)
			]),
			E('div', { class: 'nfm-grid nfm-g21' }, [
				card(_('Интерфейсы'), E('table', { class: 'nfm-table' }, [
					E('thead', {}, E('tr', {}, [ E('th', {}, _('Интерфейс')), E('th', { class: 'r' }, _('↓ сейчас')), E('th', { class: 'r' }, _('↑ сейчас')),
						E('th', { class: 'r' }, _('↓ всего')), E('th', { class: 'r' }, _('↑ всего')), E('th', { class: 'r' }, _('Ошибки')) ])), ifBody ])),
				card(_('Кто держит соединения'), hostsBox)
			]),
		]);

		/* processes tab */
		const procBody = E('tbody');
		const sortTh = (key, label, cls) => E('th', { class: 'sort ' + (cls || ''), click: () => { S.sort = key; refresh(); } }, label);
		const pmBox = E('div'), pmPer = E('select', { class: 'nfm-sel', 'aria-label': _('Период памяти'), change: ev => { S.pmH = +ev.target.value; S.at.pm = 0; tick(); } },
			[ [ 6, _('За 6 часов') ], [ 24, _('За 24 часа') ], [ 168, _('За 7 дней') ] ].map(([ v, l ]) => E('option', { value: String(v), selected: v === 24 }, l)));
		function renderProcMem() {
			const R = S.pm;
			if (!R || !R.rows) { pmBox.replaceChildren(E('div', { class: 'nfm-empty' }, R === null ? _('Нет данных: обновите тему на роутере.') : _('Загружаю…'))); return; }
			if (R.rows.length < 3) { pmBox.replaceChildren(E('div', { class: 'nfm-empty' }, _('Данных пока мало: память по программам записывается раз в 15 минут (в режиме Lite не ведётся).'))); return; }
			const ser = {};
			R.rows.forEach((row, i) => { for (const [ n, kb ] of row[1]) (ser[n] = ser[n] || new Array(R.rows.length).fill(null))[i] = kb; });
			const list = Object.keys(ser).map(n => {
				const v = ser[n].filter(x => x != null), first = v[0], last = v[v.length - 1], max = Math.max(...v);
				let up = 0; for (let i = 1; i < v.length; i++) if (v[i] >= v[i - 1]) up++;
				const grow = v.length >= 6 && last > first * 1.3 && last - first > 5120 && up >= 0.75 * (v.length - 1);
				return { n, first, last, max, grow, v: ser[n] };
			}).sort((a, b) => (b.grow - a.grow) || b.max - a.max).slice(0, 10);
			const spark = v => { const pts = v.map((x, i) => x == null ? null : [ i, x ]).filter(Boolean); const mx = Math.max(...pts.map(q => q[1])), mn = Math.min(...pts.map(q => q[1])), w = 90, h = 22, N = Math.max(1, v.length - 1);
				return SVG('svg', { width: w, height: h, viewBox: '0 0 ' + w + ' ' + h }, [ SVG('polyline', { fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, points: pts.map(q => (q[0] / N * w).toFixed(1) + ',' + (h - 2 - (mx === mn ? 0.5 : (q[1] - mn) / (mx - mn)) * (h - 4)).toFixed(1)).join(' ') }) ]); };
			pmBox.replaceChildren(
				E('table', { class: 'nfm-table' }, [ E('thead', {}, E('tr', {}, [ E('th', {}, _('Программа')), E('th', {}, _('Динамика')), E('th', { class: 'r' }, _('В начале')), E('th', { class: 'r' }, _('Сейчас')), E('th', { class: 'r' }, _('Пик')) ])),
					E('tbody', {}, list.map(x => E('tr', {}, [ E('td', {}, [ x.n, x.grow ? E('span', { class: 'nfm-chip priv', title: _('Память растёт почти непрерывно: возможна утечка. Перезапустите службу и понаблюдайте.') }, _('растёт · возможна утечка')) : '' ]),
						E('td', {}, spark(x.v)), E('td', { class: 'r' }, fmtMB(x.first)), E('td', { class: 'r' }, fmtMB(x.last)), E('td', { class: 'r' }, fmtMB(x.max)) ]))) ]),
				E('div', { class: 'nfm-note-s', style: 'margin-top:8px' }, _('Показаны десять самых «толстых» программ. «Возможна утечка» ставится, если память почти все замеры только росла и выросла больше чем на 30% и 5 МБ.')));
		}
		const procs = E('div', { hidden: true }, [
			E('div', { class: 'nfm-grid nfm-g21 nfm-proc-overview' }, [ card(_('Ядра процессора'), E('div', {}, [ coresBox, tiles ])), flashCard ]),
			card([ _('Кто сколько занимает'), E('span', { class: 'nfm-note' }, _('память программ — примерно: общие библиотеки входят в каждую')) ], E('div', {}, [ memStack, memLegend ])),
			card([ _('Память по программам за период'), E('span', { class: 'nfm-spacer' }), pmPer ], pmBox),
			card([ _('Программы'), E('span', { class: 'nfm-spacer' }),
				E('input', { class: 'nfm-search', type: 'search', placeholder: _('Поиск…'), input: ev => { S.filter = ev.target.value.toLowerCase(); refresh(); } }) ],
				E('table', { class: 'nfm-table' }, [
					E('thead', {}, E('tr', {}, [ E('th', {}, _('Имя')), E('th', { class: 'r' }, _('Процессов')),
						sortTh('cpu', _('Процессор ↓'), 'r'), sortTh('mem', _('Память ↓'), 'r') ])), procBody ]))
		]);

		const CFG_FIELDS = [
			[ 'TEMP_WARN', _('Предупреждение о перегреве'), '°C' ], [ 'TEMP_CRIT', _('Критический перегрев'), '°C' ],
			[ 'MEM_MIN_PCT', _('Свободной памяти меньше'), '%' ], [ 'FLASH_MAX_PCT', _('Флеш занят больше'), '%' ],
			[ 'CT_MAX_PCT', _('Таблица соединений заполнена'), '%' ], [ 'CPU_MAX_PCT', _('Загрузка процессора'), '%' ],
			[ 'CPU_MINUTES', _('…и держится дольше'), _('мин') ],
			[ 'PING_TARGET', _('Проверка интернета: адрес 1'), '', 'text' ], [ 'PING_TARGET2', _('Проверка интернета: адрес 2'), '', 'text' ],
			[ 'PERSIST_DIR', _('Папка для сохранения истории'), '', 'text', _('например /mnt/sda1/nightfall; /overlay — только с разрешением') ],
			[ 'PERSIST_HOURS', _('Сохранять историю на накопитель'), _('ч') ], [ 'HIST_DAYS', _('Длинная история (шаг 30 мин), суток 7–90'), _('сут') ], [ 'BACKUP_KEEP', _('Хранить резервных копий на USB/SD (1–20)'), _('шт') ], [ 'PERSIST_ANY', _('Разрешить запись во внутреннюю флеш-память (износ и свободное место)'), '' ], [ 'JOURNAL', _('Журнал обрывов и перезагрузок (0/1)'), '' ], [ 'WIFI_HIST', _('История сигнала Wi-Fi (0/1)'), '' ],
			[ 'SPEED_URL', _('Файл для замера скорости'), '', 'text' ], [ 'SPEED_STREAMS', _('Потоков при замере скорости (1–8)'), '' ],
			[ 'NEWDEV', _('Сообщать о новых устройствах (0/1)'), '' ],
			[ 'LITE', _('Режим Lite для слабого роутера: опрос раз в 60 с, без учёта по приложениям и истории Wi‑Fi (0/1)'), '' ],
			[ 'APPS', _('Учёт трафика по приложениям (0/1)'), '' ],
			[ 'FAN_MODE', _('Источник данных вентилятора'), '', 'select', '', [ [ 'auto', _('Автоматический') ], [ 'manual', _('Ручной') ], [ 'off', _('Выключен') ] ] ],
			[ 'FAN_PWM_PATH', _('Путь к файлу PWM'), '', 'text', _('/sys/class/hwmon/hwmon2/pwm1') ],
			[ 'FAN_PWM_MAX', _('Максимальное значение PWM'), '', 'number', '255' ],
			[ 'FAN_RPM_PATH', _('Путь к RPM (необязательно)'), '', 'text', _('/sys/class/hwmon/hwmon2/fan1_input') ],
			[ 'TG', _('Отправлять уведомления в Telegram (0/1)'), '' ], [ 'TG_ALERTS', _('Слать предупреждения и перезагрузки (0/1)'), '' ],
			[ 'FAN_ALERTS', _('Предупреждать о перегреве при максимальном PWM (0/1)'), '' ],
			[ 'FAN_ALERT_PWM', _('Порог PWM для предупреждения'), '%' ], [ 'FAN_ALERT_HOLD', _('Время непрерывного максимального PWM'), _('сек') ],
			[ 'FAN_ALERT_RISE', _('Рост температуры за это время'), '°C' ], [ 'FAN_ALERT_COOLDOWN', _('Пауза между повторными предупреждениями'), _('сек') ], [ 'TG_BOT', _('Бот с кнопками: меню, блокировка, перезагрузка (0/1)'), '' ], [ 'TG_CLEAN', _('Бот убирает за собой: ответ всегда внизу, команды удаляются (0/1)'), '' ], [ 'TG_UPDATES', _('Сообщать в Telegram о новых версиях темы (0/1)'), '' ], [ 'TG_SEC', _('Сообщать в Telegram о всплеске неудачных входов (0/1)'), '' ], [ 'TG_WIDGETS', _('Живые виджеты в боте: «Статус» с кольцами, только личный чат (0/1)'), '' ], [ 'TG_REPORT', _('Ежедневный отчёт в Telegram, время'), '', 'text', _('например 21:00, пусто = выкл') ],
			[ 'TG_TOKEN', _('Токен бота (от @BotFather)'), '', 'password', _('не задан') ], [ 'TG_CHAT', 'Chat id', '', 'text', _('число, определяется кнопкой') ],
			[ 'TG_USERS', _('Кому управлять ботом в группе (id через запятую)'), '', 'text', _('нужно, только если chat id группы') ],
			[ 'TG_PROXY', _('Прокси для Telegram (если он закрыт)'), '', 'text', _('например socks5h://127.0.0.1:1080') ],
			[ 'TG_IFACE', _('Или интерфейс VPN для Telegram'), '', 'text', _('например wg0') ]
		];
		const cfgInputs = {};
		const cfgRows = {};
		const cfgMsg = E('span', { class: 'nfm-note-s' });
		const backupMsg = E('span', { class: 'nfm-note-s' });
		/* ---- Накопители: найти флешку / SD-карту и одним нажатием хранить на ней историю ---- */
		const dskBody = E('div', {}, E('div', { class: 'nfm-empty' }, _('Ищу накопители…')));
		const dskMsg = E('div', { class: 'nfm-note-s', style: 'margin-top:8px' });
		function loadDisks() { return callCfg([ 'disks' ]).then(r => { S.dsk = r || null; renderDisks(); }).catch(() => { S.dsk = null; renderDisks(); }); }
		function setPersist(dir, hours, msg) {
			dskMsg.textContent = _('Применяю…');
			callCfg(dir ? [ 'set', 'PERSIST_DIR=' + dir, 'PERSIST_HOURS=' + hours ] : [ 'set', 'PERSIST_DIR=' ]).then(r => {
				if (!(r && r.ok)) { dskMsg.textContent = _('Не сохранено: ') + (trCfgErr((r && r.error) || '') || _('нет ответа')); return; }
				dskMsg.textContent = msg; S.at.alerts = 0; S.at.hist = 0;
				callCfg([ 'get' ]).then(c => { S.cfg = c; if (c) fillCfg(c.values); renderDisks(); });
			});
		}
		function renderDisks() {
			const d = S.dsk, cur = ((S.cfg && S.cfg.values) || {}).PERSIST_DIR || '';
			if (d === undefined) return;
			if (!d || !Array.isArray(d.disks)) { dskBody.replaceChildren(E('div', { class: 'nfm-hint' }, _('Не удалось получить список накопителей: обновите тему на роутере до последней версии.'))); return; }
			if (!d.disks.length) {
				const parts = (d.parts || []).filter(x => /^\/dev\/(sd|nvme|vd|mmcblk)/.test(x.dev)), fsl = d.fs || [], msg = [];
				const need = { vfat: 'kmod-fs-vfat', exfat: 'kmod-fs-exfat', ntfs: 'kmod-fs-ntfs3', ext4: 'kmod-fs-ext4', f2fs: 'kmod-fs-f2fs', btrfs: 'kmod-fs-btrfs' };
				if (parts.length) {
					msg.push(_('Роутер видит раздел: ') + parts.map(x => x.dev + ' (' + fmtBytes(x.size_kb * 1024) + (x.type ? ', ' + x.type : '') + ')').join(', ') + _(', но он не смонтирован.'));
					const bad = parts.filter(x => x.type && need[x.type] && !fsl.includes(x.type) && !(x.type === 'ntfs' && fsl.includes('ntfs3')));
					if (bad.length) msg.push(_('Не хватает драйвера файловой системы: установите ') + [ ...new Set(bad.map(x => need[x.type])) ].join(', ') + _(' и перезагрузите роутер.'));
					msg.push(_('Затем откройте «Система → Точки монтирования», нажмите «Добавить», выберите этот раздел, точка монтирования /mnt/sda1, включите и нажмите «Сохранить и применить». Если там уже есть запись с пометкой «не существует», удалите её и добавьте заново.'));
				} else if (d.usb_storage === 0) {
					msg.push(_('Драйвер USB-накопителей не загружен. Установите kmod-usb-storage (для USB 3.0 ещё kmod-usb-storage-uas) и перезагрузите роутер.'));
				} else {
					msg.push(_('Роутер не видит флешку как диск. Проверьте, что она вставлена до конца, попробуйте другой порт или другую флешку (некоторым не хватает питания). Запись в «Точках монтирования» с пометкой «не существует» значит то же самое: раздел с таким UUID сейчас не найден. Подробности на роутере: dmesg | grep -i usb.'));
				}
				msg.push(_('Когда накопитель смонтируется, нажмите «Обновить»: он появится здесь.'));
				dskBody.replaceChildren(...msg.map(t => E('div', { class: 'nfm-hint', style: 'margin-bottom:6px' }, t)));
				return;
			}
			dskBody.replaceChildren(...d.disks.map(k => {
				const dir = k.mount.replace(/\/$/, '') + '/nightfall', used = cur === dir || cur.indexOf(k.mount.replace(/\/$/, '') + '/') === 0;
				return E('div', { class: 'nfm-dsk' }, [
					E('div', { class: 'nfm-dsk-i' }, [ E('b', {}, k.mount), E('span', { class: 'nfm-note-s' }, k.dev + ' · ' + k.fs + ' · ' + fmtBytes(k.size_kb * 1024) + _(', свободно ') + fmtBytes(k.free_kb * 1024)) ]),
					used ? E('button', { type: 'button', class: 'nfm-btn', click: () => setPersist('', 0, _('Сохранение истории на накопитель выключено, история снова только в памяти.')) }, _('✓ История здесь · отключить'))
						: E('button', { type: 'button', class: 'nfm-btn', click: () => setPersist(dir, 1, _('Готово: история сохраняется в ') + dir + _(' раз в час и переживёт перезагрузку роутера.')) }, _('Хранить историю здесь')) ]);
			}));
		}

		const cfgBoolKeys = new Set([ 'PERSIST_ANY', 'JOURNAL', 'WIFI_HIST', 'NEWDEV', 'LITE', 'APPS', 'TG', 'TG_ALERTS', 'FAN_ALERTS', 'TG_BOT', 'TG_CLEAN', 'TG_UPDATES', 'TG_SEC', 'TG_WIDGETS' ]);
		function cfgField(k) {
			const field = CFG_FIELDS.find(f => f[0] === k);
			if (!field) return null;
			const [ key, label, unit, type, placeholder, options ] = field;
			if (cfgBoolKeys.has(key)) {
				cfgInputs[key] = E('input', { class: 'nfm-toggle', type: 'checkbox', role: 'switch', 'aria-label': label });
				return cfgRows[key] = E('label', { class: 'nfm-cfg-i nfm-cfg-toggle' }, [ label.replace(/\s*\(0\/1\)$/, ''), E('span', { class: 'nfm-cfg-f' }, cfgInputs[key]) ]);
			}
			if (type === 'select') {
				cfgInputs[key] = E('select', { class: 'nfm-sel nfm-in', 'aria-label': label }, (options || []).map(([ value, text ]) => E('option', { value }, text)));
			} else {
				cfgInputs[key] = E('input', { class: 'nfm-in', type: type || 'number', placeholder: placeholder || '', 'aria-label': label });
			}
			return cfgRows[key] = E('label', { class: 'nfm-cfg-i' }, [ label,
				E('span', { class: 'nfm-cfg-f' }, [ cfgInputs[key], unit ? E('em', {}, unit) : '' ]) ]);
		}
		function cfgGroup(title, keys, extra, cls) {
			const icons = {
				[_('Температура и память')]: [ 'path', { d: 'M9 18h6M10 22h4M8 14a6 6 0 1 1 8 0c-.8.7-1 1.3-1 2H9c0-.7-.2-1.3-1-2Z' } ],
				[_('Процессор и соединения')]: [ 'fragment', [
					[ 'rect', { x: 6, y: 6, width: 12, height: 12, rx: 2 } ],
					[ 'path', { d: 'M9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4' } ]
				] ],
				[_('Проверка интернета')]: [ 'fragment', [
					[ 'circle', { cx: 12, cy: 12, r: 9 } ],
					[ 'path', { d: 'M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18' } ]
				] ],
				[_('Замер скорости')]: [ 'fragment', [
					[ 'path', { d: 'M4 19a9 9 0 1 1 16 0' } ],
					[ 'path', { d: 'm12 13 4-5M7 19h10' } ],
					[ 'circle', { cx: 12, cy: 13, r: 1 } ]
				] ],
				[_('Хранение истории и резервные копии')]: [ 'fragment', [
					[ 'ellipse', { cx: 12, cy: 5, rx: 8, ry: 3 } ],
					[ 'path', { d: 'M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3' } ]
				] ],
				[_('Режим и функции мониторинга')]: [ 'fragment', [
					[ 'path', { d: 'M12 2v3m0 14v3M4.9 4.9 7 7m10 10 2.1 2.1M2 12h3m14 0h3M4.9 19.1 7 17m10-10 2.1-2.1' } ],
					[ 'circle', { cx: 12, cy: 12, r: 5 } ]
				] ],
				[_('Уведомления')]: [ 'fragment', [
					[ 'path', { d: 'M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4' } ]
				] ],
				[_('Управление ботом')]: [ 'fragment', [
					[ 'rect', { x: 3, y: 7, width: 18, height: 13, rx: 3 } ],
					[ 'path', { d: 'M12 3v4M8 13h.01M16 13h.01M9 17h6' } ]				] ],
				[_('Подключение и инструменты')]: [ 'fragment', [
					[ 'path', { d: 'M8 3v5m8-5v5M6 8h12v3a6 6 0 0 1-12 0V8ZM12 17v4' } ]
				] ]
			};
			function cfgIcon() {
				const spec = icons[title] || [ 'circle', { cx: 12, cy: 12, r: 8 } ];
				const svg = SVG('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' });
				if (spec[0] === 'fragment')
					spec[1].forEach(([ tag, attrs ]) => svg.appendChild(SVG(tag, attrs)));
				else
					svg.appendChild(SVG(spec[0], spec[1]));
				return svg;
			}
			return E('details', { class: 'nfm-cfg-g' + (cls ? ' ' + cls : ''), open: true }, [
				E('summary', { class: 'nfm-cfg-head' }, [
					E('span', { class: 'nfm-cfg-icon', 'aria-hidden': 'true' }, cfgIcon()),
					E('span', { class: 'nfm-cfg-heading' }, title),
					E('span', { class: 'nfm-cfg-chevron', 'aria-hidden': 'true' }, '⌄')
				]),
				E('div', { class: 'nfm-cfg-body' }, [
					E('div', { class: 'nfm-cfg' }, keys.map(cfgField).filter(Boolean)),
					extra || ''
				])
			]);
		}
		const fanSettingsHint = E('div', { class: 'nfm-note-s', style: 'margin-top:8px' });
		function renderFanSettings() {
			const mode = cfgInputs.FAN_MODE.value || 'auto';
			const manual = mode === 'manual';
			for (const key of [ 'FAN_PWM_PATH', 'FAN_PWM_MAX', 'FAN_RPM_PATH' ])
				if (cfgRows[key]) cfgRows[key].style.display = manual ? '' : 'none';
			fanSettingsHint.textContent = mode === 'auto'
				? _('Nightfall сам ищет доступные PWM-каналы hwmon и соответствующий RPM, если он предоставляется драйвером.')
				: mode === 'manual'
					? _('Укажите PWM-путь внутри /sys. Максимум берётся из соседнего файла *_max; если его нет — из поля ниже. RPM-путь необязателен. Все значения только читаются.')
					: _('Сбор данных вентилятора отключён. График и плитка не будут показывать значения вентилятора.');
		}
		const cfgCard = card(_('Настройки предупреждений'), E('div', {}, [
			E('div', { class: 'nfm-cfg-layout' }, [
				cfgGroup(_('Температура и память'), [ 'TEMP_WARN', 'TEMP_CRIT', 'MEM_MIN_PCT', 'FLASH_MAX_PCT' ]),
				cfgGroup(_('Процессор и соединения'), [ 'CPU_MAX_PCT', 'CPU_MINUTES', 'CT_MAX_PCT' ]),
				cfgGroup(_('Проверка интернета'), [ 'PING_TARGET', 'PING_TARGET2' ]),
				cfgGroup(_('Замер скорости'), [ 'SPEED_URL', 'SPEED_STREAMS' ]),
				cfgGroup(_('Хранение истории и резервные копии'), [ 'PERSIST_DIR', 'PERSIST_HOURS', 'HIST_DAYS', 'BACKUP_KEEP', 'PERSIST_ANY', 'JOURNAL', 'WIFI_HIST' ]),
				cfgGroup(_('Режим и функции мониторинга'), [ 'LITE', 'APPS', 'NEWDEV' ]),
				cfgGroup(_('Вентилятор'), [ 'FAN_MODE', 'FAN_PWM_PATH', 'FAN_PWM_MAX', 'FAN_RPM_PATH' ], fanSettingsHint)
			]),

			E('div', { class: 'nfm-cfg-actions' }, [
				E('button', { class: 'nfm-act', click: () => saveCfg() }, _('✓ Сохранить и применить')),
				E('button', { class: 'nfm-act', click: () => (S.cfg ? Promise.resolve(S.cfg) : callCfg([ 'get' ]).then(c => (S.cfg = c))).then(c => fillCfg(c && c.defaults)) }, _('Значения по умолчанию')),
				E('button', { class: 'nfm-act', click: () => copyDiag() }, _('Скопировать диагностику')),
				E('button', { class: 'nfm-act', click: () => {
					backupMsg.textContent = _('Создаю и проверяю резервную копию…');
					fs.exec('/usr/libexec/nightfall-backup', [ 'create' ]).then(r => {
						backupMsg.textContent = trBackupOut(((r.stdout || '') + (r.stderr || '')).trim()) || _('Нет ответа от архиватора.');
					}).catch(e => { backupMsg.textContent = _('Не удалось создать копию: ') + trBackupOut(String((e && e.message) || e)); });
				} }, _('Создать резервную копию сейчас'))
			]),
			cfgMsg,
			backupMsg,
			E('details', { class: 'nfm-cfg-help' }, [
				E('summary', {}, _('Справка по настройкам')),
				E('div', {}, _('Для честного разделения трафика укажите известные VPN-серверы в формате IP:порт (через запятую): их внешний трафик будет показан как «VPN». Содержимое внутри зашифрованного туннеля определить нельзя. Пустой адрес 1 отключает проверку интернета. Историю безопаснее хранить на USB/SD. Путь внутри /overlay разрешается только при включённом переключателе внутренней флеш-памяти: это ускоряет износ и может заполнить системный раздел, поэтому оставляйте запас свободного места. Корневой / и /rom всегда запрещены. Резервные копии лежат отдельно в nightfall-backups; если USB отключён, копия временно создаётся в /tmp. После сохранения сборщик перезапускается, накопленная история не теряется.'))
			])
		]), 'nfm-cfg-settings-card');
		cfgInputs.FAN_MODE.addEventListener('change', renderFanSettings);
		renderFanSettings();

		const { tgTab, renderTelegram, ensureTgConfig, loadTgHealth, loadTelegram } = TelegramPanel.build({
			S, card, fs, Styles, Telegram, CFG,
			cfgBoolKeys, cfgInputs, cfgField, callCfg, trCfgErr, fillCfg,
			renderDisks
		});

		const flashBox = E('div');
		const homeBox = E('div', { class: 'nfm-evlist' }), susBox = E('div', { class: 'nfm-evlist' });
		/* ---- «Кто дома» (по Wi‑Fi) и необычная активность (по трафику за дни) ---- */
		function renderDevExtra() {
			const R = S.wq, cl = wifiDisplayRows(), up = m => String(m).toUpperCase();
			const here = {}, via = {};
			for (const c of cl) if (c.mac && !c.proxyStation && (!c.proxy || [ 'REACHABLE', 'DELAY', 'PROBE' ].includes(c.proxyState))) {
				here[up(c.mac)] = true;
				if (c.proxy) via[up(c.mac)] = true;
			}
			const st = {};
			for (const e of (R && R.events) || []) { const m = up(e[1]), o = st[m] = st[m] || { join: 0, leave: 0 }; if (e[2] === 'join') o.join = Math.max(o.join, e[0]); else o.leave = Math.max(o.leave, e[0]); }
			for (const m in here) st[m] = st[m] || { join: 0, leave: 0 };
			const rows = Object.keys(st).map(m => ({ m, home: !!here[m], t: here[m] ? st[m].join : st[m].leave })).sort((a, b) => (b.home - a.home) || (b.t - a.t));
			homeBox.replaceChildren(...(rows.length ? rows.map(x => E('div', { class: 'nfm-ev-i ' + (x.home ? 'ok' : 'info') }, [ E('i'), E('time', {}, x.home ? _('дома') : _('не в сети')),
				E('span', {}, devName(x.m) + (via[x.m] ? _(' · через ретранслятор') : '') + (x.t ? (x.home ? _(' · подключился ') : _(' · ушёл ')) + fmtTs(x.t) : '')) ])) : [ E('div', { class: 'nfm-empty' }, R || S.wifi ? _('Пока нет данных о подключениях по Wi‑Fi.') : _('Загружаю…')) ]));
			/* необычная активность: сегодня заметно больше обычного или устройство отдаёт много больше, чем получает */
			const base = {};
			for (const x of (S.dd && S.dd.rows) || []) { const k = x[4] && x[4] !== '-' ? up(x[4]) : x[1]; const b = base[k] = base[k] || {}; b[x[0]] = (b[x[0]] || 0) + (+x[2]) + (+x[3]); }
			const out = [];
			for (const r of S.devRows || []) {
				if (r.k === 'router' || r.k.indexOf('v6:') === 0) continue;
				const today = r.dd + r.du, nm = (r.mac && devName(r.mac)) || names[r.ip] || r.ip;
				const b = base[r.mac] || base[r.ip], days = b ? Object.values(b) : [];
				const avg = days.length >= 3 ? days.reduce((a, c) => a + c, 0) / days.length : 0;
				if (avg > 0 && today > 3 * avg && today > 300e6) out.push([ 'warn', nm + _(': сегодня ') + fmtBytes(today) + _(', обычно около ') + fmtBytes(avg) + _(' в день.') ]);
				else if (r.du > 5 * r.dd && r.du > 200e6) out.push([ 'warn', nm + _(': отдано ') + fmtBytes(r.du) + _(', получено только ') + fmtBytes(r.dd) + _('. Это может быть облачная копия камеры или телефона, но стоит убедиться.') ]);
			}
			susBox.replaceChildren(...(out.length ? out.map(o => E('div', { class: 'nfm-ev-i nt warn' }, [ E('i'), E('span', {}, o[1]) ])) : [ E('div', { class: 'nfm-empty' }, S.devRows ? _('Ничего необычного: трафик устройств в пределах их обычного.') : _('Загружаю…')) ]));
		}
		/* ---- устройство по MAC: имя из DHCP, иначе вид и производитель по MAC ---- */
		const devId = (mac, host) => { try { return mac ? DevId.identify(mac, host || '') : null; } catch (e) { return null; } };
		const devIcon = id => { const i = E('i', { class: 'nfm-dv-i' + (id && id.priv ? ' priv' : '') }); i.innerHTML = DevId.icon(id.kind); return i; };
		const devName = mac => {
			const m = String(mac).toUpperCase(), h = hints[m] || hints[String(mac).toLowerCase()] || {}, id = devId(m, h.name);
			return monitorCustomDeviceName(m) || h.name || (id && id.known ? [ id.label || _('Устройство'), id.vendor && id.vendor !== id.label ? id.vendor : '' ].filter(Boolean).join(' ') : '') || (h.ipaddrs || [])[0] || m;
		};

		const { hist, renderHist, renderDay, renderHeat, renderWeek, renderMon,
			renderCmp } = HistoryPanel.build({
			S, T, card, ui, chart, Format,
			Traffic, RANGES, MISSING, refresh, tick, hints,
			routerIps, names, devId, devIcon, callHistory, legendDot,
			flashBox, dskBody, loadDisks, dskMsg, xLabels, usualCurve,
			fmtTs, trEv
		});
		/* General monitor settings stay separate from the Telegram Control Center. */
		const settingsTab = E('div', { class: 'nfm-settings', hidden: true }, [
			E('div', { class: 'nfm-grid' }, [ cfgCard ])
		]);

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
		const appTrafficBody = E('div', { class: 'nfm-app-traffic' }, E('div', { class: 'nfm-empty' }, _('Собираю статистику приложений…')));
		const appPeriod = E('select', { class: 'nfm-sel', 'aria-label': _('Период статистики приложений'), change: ev => { S.appPeriod = ev.target.value; renderAppTraffic(); } }, [
			E('option', { value: 'day' }, _('Сегодня')), E('option', { value: '7' }, _('7 дней')), E('option', { value: '30' }, _('30 дней'))
		]);
		const appDevice = E('select', { class: 'nfm-sel', 'aria-label': _('Устройство для статистики приложений'), change: ev => { S.appDevice = ev.target.value; renderAppTraffic(); } }, E('option', { value: '' }, _('Все устройства')));
		let appRenderedData = null, appRenderedPeriod = null, appRenderedDevice = null;
		function renderAppTraffic() {
			const d = S.appTraffic;
			if (d === undefined) { appTrafficBody.replaceChildren(E('div', { class: 'nfm-empty' }, _('Загружаю статистику приложений…'))); return; }
			if (!d || typeof d.enabled === 'undefined') { appTrafficBody.replaceChildren(E('div', { class: 'nfm-empty' }, _('Не удалось получить статистику. Проверьте, что сборщик Nightfall запущен.'))); return; }
			if (d.lite) { appTrafficBody.replaceChildren(E('div', { class: 'nfm-empty' }, [ E('b', {}, _('Учёт приложений недоступен в режиме Lite')), E('span', {}, _('Для экономии ресурсов режим Lite отключает DNS-журнал и разбор трафика по приложениям. Переключите монитор в режим «Мощный», если роутер справляется с нагрузкой.')) ])); return; }
			if (!d.enabled) { appTrafficBody.replaceChildren(E('div', { class: 'nfm-empty' }, [ E('b', {}, _('Учёт трафика по приложениям выключен')), E('span', {}, _('Включите его в настройках монитора: История → Настройки → «Учёт трафика по приложениям». После включения потребуется время, чтобы накопить DNS-сопоставления.')) ])); return; }
			if (d === appRenderedData && S.appPeriod === appRenderedPeriod && S.appDevice === appRenderedDevice) return;
			const periodDays = S.appPeriod === '30' ? 30 : S.appPeriod === '7' ? 7 : 1;
			const ips = Array.from(new Set([ ...(d.day || []).map(r => r[0]), ...(d.hist || []).map(r => r[1]) ])).filter(Boolean).sort();
			/* Группировка адресов использует тот же resolver, что трафик устройств,
			 * дневной отчёт и карточки. Неоднозначные DHCP/ARP записи не склеиваются. */
			const ipMac = monitorBuildIpMacMap(hints, S.devs && S.devs.neigh, S.wifi, S.devs && S.devs.leases);
			const deviceGroups = {};
			for (const addr of ips) {
				const macValue = ipMac[normalizeMonitorIp(addr)] || '';
				const hint = macValue ? hints[macValue] || hints[macValue.toLowerCase()] || {} : {};
				const knownIps = new Set((hint.ipaddrs || []).concat(hint.ip6addrs || []).map(normalizeMonitorIp));
				/* Для одиночного IP сохраняем старый value select: это совместимо
				 * с сохранённым выбором и существующими сценариями LuCI. */
				const key = macValue && knownIps.size > 1 ? 'mac:' + macValue : addr;
				const group = deviceGroups[key] || (deviceGroups[key] = { key, mac: macValue, ips: new Set(), label: '' });
				group.ips.add(normalizeMonitorIp(addr));
				group.label = hint.name || names[addr] || group.label || addr;
			}
			const options = Object.values(deviceGroups).sort((a, b) => a.label.localeCompare(b.label, NF_LOC));
			if (!options.some(group => group.key === S.appDevice)) {
				const legacy = options.find(group => group.ips.has(normalizeMonitorIp(S.appDevice || '')));
				S.appDevice = legacy ? legacy.key : '';
			}
			appDevice.replaceChildren(E('option', { value: '' }, _('Все устройства')), ...options.map(group =>
				E('option', { value: group.key }, group.label + (group.ips.size > 1 ? ' · ' + group.ips.size + _(' адреса') : ' · ' + Array.from(group.ips)[0]))
			));
			appDevice.value = S.appDevice;
			appPeriod.value = S.appPeriod;
			appRenderedData = d; appRenderedPeriod = S.appPeriod; appRenderedDevice = S.appDevice;
			const selectedGroup = options.find(group => group.key === S.appDevice);
			const result = sumMonitorAppTraffic(d, periodDays, selectedGroup ? selectedGroup.ips : '');
			const total = result.total, fmtShare = n => total ? nf1.format(n / total * 100) + '%' : '0%';
			const summary = E('div', { class: 'nfm-tiles t4 nfm-app-summary' }, [
				[ _('Всего трафика'), total, 'c-cpu' ], [ 'VPN', result.routes.VPN, 'c-mem' ], [ _('Напрямую'), result.routes.Direct, 'c-temp' ], [ _('Неизвестный маршрут'), result.routes.Unknown, 'gx' ]
			].map(x => E('div', { class: 'nfm-tile' }, [ x[0], E('b', {}, fmtBytes(x[1])), E('small', { class: 'nfm-note-s' }, fmtShare(x[1])) ])));
			let coverageNote = null;
			if (periodDays === 1 && !selectedGroup && S.devs && Array.isArray(S.devs.day)) {
				routerIps.learn(S.devs.info);
				const deviceTotal = S.devs.day.reduce((sum, row) => routerIps.has(row[0]) ? sum : sum + trafficBytes(row[1]) + trafficBytes(row[2]), 0);
				const gap = deviceTotal - total;
				if (Math.abs(gap) > Math.max(100e6, deviceTotal * 0.05)) {
					const message = gap > 0
						? _('По устройствам: %s; в разбивке по приложениям: %s — на %s меньше. Если учёт приложений включили в течение дня, предшествующий трафик не попадает в эту разбивку.').format(fmtBytes(deviceTotal), fmtBytes(total), fmtBytes(gap))
						: _('В разбивке по приложениям на %s больше, чем по устройствам (%s). Проверьте, что сравниваются одни и те же сутки и периоды сбора.').format(fmtBytes(-gap), fmtBytes(deviceTotal));
					coverageNote = E('div', { class: 'nfm-note-s', style: 'margin-top:8px' }, message);
				}
			}
			const openCategories = new Set(Array.from(appTrafficBody.querySelectorAll('.nfm-app-category[open]')).map(el => el.getAttribute('data-category')));
			const appPalette = [ 'var(--c-cpu)', 'var(--c-mem)', 'var(--c-temp)', 'var(--c-down)', 'var(--c-up)', 'var(--c-flash)', 'var(--gx)' ];
			const catRows = result.categories.map((c, i) => {
				const apps = Object.values(c.apps).sort((a, b) => b.total - a.total);
				const color = appPalette[i % appPalette.length];
				const share = total ? c.total / total * 100 : 0;
				const details = E('details', { class: 'nfm-app-category', 'data-category': c.name, style: '--nfm-app-color:' + color }, [
					E('summary', {}, [
						E('span', { class: 'nfm-app-category-icon', 'aria-hidden': 'true' }),
						E('span', { class: 'nfm-app-category-name' }, _(c.name)),
						E('span', { class: 'nfm-app-category-bar', 'aria-hidden': 'true' }, E('i', { style: 'width:' + share.toFixed(2) + '%' })),
						E('b', {}, fmtBytes(c.total)), E('small', {}, fmtShare(c.total))
					]),
					E('div', { class: 'nfm-app-category-items' }, apps.map(a => E('div', { class: 'nfm-app-item' }, [
						E('span', { class: 'nfm-app-item-name' }, appTrafficDisplayName(a.name)),
						E('span', { class: 'nfm-app-item-route' }, [ 'VPN', 'Direct', 'Unknown' ].filter(k => a.routes[k] > 0).map(k => E('small', { class: 'nfm-chip', title: (k === 'VPN' ? 'VPN' : k === 'Direct' ? _('Напрямую') : _('Неизвестный маршрут')) + ': ' + fmtBytes(a.routes[k]) }, (k === 'VPN' ? 'VPN' : k === 'Direct' ? _('Напрямую') : _('Неизв.')) + ' ' + fmtBytes(a.routes[k])))),
						E('b', {}, fmtBytes(a.total))
					])))
				]);
				details.open = openCategories.has(c.name);
				return details;
			});
			let donutOffset = 0;
			const donutStops = result.categories.map((c, i) => {
				const from = donutOffset;
				donutOffset += total ? c.total / total * 100 : 0;
				return appPalette[i % appPalette.length] + ' ' + from.toFixed(2) + '% ' + donutOffset.toFixed(2) + '%';
			});
			const donut = E('div', { class: 'nfm-app-donut', style: 'background:' + (total ? 'conic-gradient(' + donutStops.join(',') + ')' : 'var(--nfm-card2)') },
				E('div', { class: 'nfm-app-donut-center' }, [ E('b', {}, fmtBytes(total)), E('small', {}, _('Всего')) ]));
			const legendRows = result.categories.map((c, i) => E('div', { class: 'nfm-app-legend-row' }, [
				E('i', { class: 'nfm-app-legend-dot', style: '--nfm-app-color:' + appPalette[i % appPalette.length] }),
				E('span', {}, _(c.name)), E('b', {}, fmtShare(c.total)), E('small', { class: 'nfm-app-legend-size' }, fmtBytes(c.total))
			]));
			const primaryLegend = E('div', { class: 'nfm-app-legend' }, legendRows.slice(0, 6));
			const remaining = legendRows.slice(6);
			const remainingTotal = result.categories.slice(6).reduce((sum, c) => sum + c.total, 0);
			if (remaining.length) primaryLegend.appendChild(E('details', { class: 'nfm-app-legend-more' }, [
				E('summary', {}, [ E('span', {}, _('Прочие (') + remaining.length + _(' категорий)')), E('span', {}, fmtBytes(remainingTotal)) ]),
				E('div', { class: 'nfm-app-legend' }, remaining)
			]));
			const donutBox = E('div', { class: 'nfm-app-distribution' }, [ donut, primaryLegend ]);
			const top = result.apps.slice(0, 30);
			const unknown = result.apps.filter(a => a.category === 'Не определено').slice(0, 12);
			const unknownBox = E('div', { class: 'nfm-app-unknown-list' }, unknown.length ? unknown.map(a => E('div', { class: 'nfm-host' }, [
				E('span', {}, appTrafficDisplayName(a.name)),
				E('b', {}, fmtBytes(a.total)),
				E('small', {}, [ 'VPN', 'Direct', 'Unknown' ].filter(k => a.routes[k] > 0).map(k => (k === 'VPN' ? 'VPN' : k === 'Direct' ? _('Напрямую') : _('Неизв.')) + ': ' + fmtBytes(a.routes[k])).join(' · '))
			])) : [ E('div', { class: 'nfm-empty' }, _('Нераспознанных записей пока нет.')) ]);
			const destinationRows = sumMonitorDestinationTraffic(d, periodDays, selectedGroup ? selectedGroup.ips : '').slice(0, 15);
			const destinationsBox = E('div', { class: 'nfm-app-unknown-list' }, destinationRows.length ? destinationRows.map(r => E('div', { class: 'nfm-host' }, [ E('span', {}, r.ip), E('b', {}, fmtBytes(r.total)), E('small', {}, (r.route === 'VPN' ? 'VPN' : r.route === 'Direct' ? _('Напрямую') : _('Неизв.')) + ' · ↓ ' + fmtBytes(r.down) + ' · ↑ ' + fmtBytes(r.up)) ])) : [ E('div', { class: 'nfm-empty' }, _('Детализация по IP пока не накоплена.')) ]);
			const appsBox = E('div', { class: 'nfm-app-top-list' }, top.length ? top.map(a => E('div', { class: 'nfm-host' }, [
				E('span', {}, [ appTrafficDisplayName(a.name), E('small', {}, _(a.category)) ]),
				E('b', {}, fmtBytes(a.total)),
				E('div', { class: 'nfm-bar' }, E('div', { class: 'nfm-bar-fill ' + (a.category === 'Не определено' ? 'gx' : 'c-cpu'), style: 'width:' + (a.total / Math.max(1, top[0].total) * 100).toFixed(1) + '%' }))
			])) : [ E('div', { class: 'nfm-empty' }, _('За выбранный период трафик ещё не накоплен.')) ]);
			appTrafficBody.replaceChildren(
				E('div', { class: 'nfm-app-toolbar' }, [ appPeriod, appDevice ]),
				summary,
				...(coverageNote ? [ coverageNote ] : []),
				E('div', { class: 'nfm-grid' }, [
					card(_('Распределение по категориям'), donutBox)
				]),
				E('div', { class: 'nfm-grid' }, [
					card(_('Трафик по категориям'), E('div', { class: 'nfm-app-categories' }, catRows.length ? catRows : [ E('div', { class: 'nfm-empty' }, _('Нет данных по категориям.')) ]))
				]),
				E('div', { class: 'nfm-grid nfm-g21' }, [
					card(_('Топ приложений и доменов'), appsBox),
					card([ _('Не распознано'), E('span', { class: 'nfm-note-s' }, unknown.length ? _('Первые 12 записей · без ложной атрибуции') : _('Проверка неизвестного трафика')) ], unknownBox)
				]),
				E('div', { class: 'nfm-grid' }, [ card([ _('Топ IP назначений'), E('span', { class: 'nfm-note-s' }, _('По устройству и выбранному периоду · без автоматического назначения приложения')) ], destinationsBox) ]),
				E('div', { class: 'nfm-note-s' }, _('Категории строятся по распознанным именам сервисов. Общие CDN, IP без DNS-имени и неоднозначные домены не приписываются приложениям. VPN / Direct / неизвестный маршрут учитываются независимо от категории.'))
			);
		}
		const appsTab = E('div', { hidden: true }, [
			E('div', { class: 'nfm-grid' }, [ card([ _('Трафик приложений'), E('span', { class: 'nfm-spacer' }), E('span', { class: 'nfm-note-s' }, _('Обновление данных раз в 30 секунд')) ], appTrafficBody) ])
		]);
		const devsTab = E('div', { hidden: true }, [
			E('div', { class: 'nfm-grid nfm-g21' }, [ card([ _('Кто дома'), E('span', { class: 'nfm-note-s' }, _('по подключениям к Wi‑Fi')) ], homeBox), card(_('Необычная активность'), susBox) ]),
			E('div', { class: 'nfm-grid' }, [
				card([ _('Трафик по устройствам'), E('span', { class: 'nfm-spacer' }), T.devTotal = E('span', { class: 'nfm-note-s' }), devSel ], E('div', {}, [
					devNote,
					E('table', { class: 'nfm-table' }, [
						E('thead', {}, E('tr', {}, [ E('th', {}, _('Устройство')), E('th', { class: 'r' }, _('↓ сейчас')), E('th', { class: 'r' }, _('↑ сейчас')),
							E('th', { class: 'r' }, _('↓ за день')), E('th', { class: 'r' }, _('↑ за день')) ])), devBody ]) ]))
			]),
		]);
		const { diagTab, renderSpeed } = Diagnostics.build({
			S, T, card, fs, ui, chart,
			Format, MISSING, callCfg, cfgInputs, trCfgErr, fmtTs,
			xLabels
		});
		const secTiles = E('div', { class: 'nfm-tiles t4' }, [ [ 'sFail', _('неудачных входов') ], [ 'sNew', _('новых за неделю') ], [ 'sOpen', _('портов открыто для сети') ], [ 'sFw', _('пробросов из интернета') ] ]
			.map(([ k, l ]) => E('div', { class: 'nfm-tile' }, [ l, T[k] = E('b', {}, '–') ])));
		const secVerdict = E('div', { class: 'nfm-hint' }, _('Собираю данные…'));
		const secLogins = E('div'), secPorts = E('div'), secDev = E('div'), secUpd = E('div'), secBans = E('div'), secChecks = E('div');
		const secTab = E('div', { hidden: true }, [
			E('div', { class: 'nfm-grid' }, [ card(_('Сводка безопасности'), E('div', {}, [ secVerdict, secTiles ])) ]),
			E('div', { class: 'nfm-grid nfm-g21' }, [ card(_('Попытки входа (LuCI и SSH)'), secLogins), card(_('Обновления'), secUpd) ]),
			E('div', { class: 'nfm-grid nfm-g21' }, [ card(_('Открытые порты роутера'), secPorts), card(_('Новые устройства'), secDev) ]),
			E('div', { class: 'nfm-grid' }, [ card(_('Проверки настроек'), secChecks) ]),
			E('div', { class: 'nfm-grid' }, [ card(_('Закрытые адреса'), secBans) ])
		]);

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

		/* ---------- quick actions ---------- */
		function runChecked(fn) {
			return Promise.resolve().then(fn).then(res => {
				if (res && typeof res.code === 'number' && res.code !== 0)
					throw new Error((res.stderr || '').trim() || _('код возврата %s').format(res.code));
				return res;
			});
		}

		function confirmRun(title, text, fn, busy, reboot) {
			ui.showModal(title, [
				E('p', {}, text),
				E('div', { class: 'button-row' }, [
					E('button', { class: 'btn', click: ui.hideModal }, _('Отмена')),
					E('button', { class: 'btn cbi-button-negative important', click: () => {
						ui.showModal(null, [ E('p', { class: 'spinning' }, busy) ]);
						runChecked(fn).then(() => {
							if (reboot) window.setTimeout(() => window.location.reload(), 60000);
							else window.setTimeout(ui.hideModal, 2500);
						}).catch(err => {
							ui.hideModal();
							ui.addNotification(null, E('p', {}, _('Не удалось выполнить: ') + (err.message || err)), 'danger');
						});
					} }, _('Выполнить'))
				])
			]);
		}

		function wakeDialog() {
			const hosts = [];
			for (const mac in hints)
				hosts.push({ mac: mac.toUpperCase(), name: hints[mac].name || (hints[mac].ipaddrs || [])[0] || mac });
			hosts.sort((a, b) => a.name.localeCompare(b.name));

			const sel = E('select', { class: 'nfm-sel', style: 'width:100%' }, [ E('option', { value: '' }, _('— выберите устройство —')) ]
				.concat(hosts.map(h => E('option', { value: h.mac }, `${h.name} (${h.mac})`))));
			const man = E('input', { type: 'text', placeholder: _('или введите MAC-адрес: AA:BB:CC:DD:EE:FF'), style: 'width:100%;margin-top:8px' });

			ui.showModal(_('Разбудить устройство'), [
				E('p', {}, _('Магический пакет будет отправлен в сеть %s. Устройство должно поддерживать Wake-on-LAN.').format(lanDev)),
				sel, man,
				E('div', { class: 'button-row' }, [
					E('button', { class: 'btn', click: ui.hideModal }, _('Отмена')),
					E('button', { class: 'btn cbi-button-positive important', click: () => {
						const mac = (man.value.trim() || sel.value).toUpperCase();
						if (!/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(mac)) {
							ui.addNotification(null, E('p', {}, _('Укажите корректный MAC-адрес.')), 'warning');
							return;
						}
						ui.hideModal();
						runChecked(() => fs.exec('/usr/bin/etherwake', [ '-b', '-i', lanDev, mac ])).then(() => {
							ui.addNotification(null, E('p', {}, _('Пакет пробуждения отправлен: %s').format(mac)), 'success');
						}).catch(err => {
							ui.addNotification(null, E('p', {}, _('Не удалось отправить пакет: ') + (err.message || err) + _('. Нужен пакет etherwake (apk add etherwake).')), 'danger');
						});
					} }, _('Разбудить'))
				])
			]);		}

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

		/* Security audit texts are generated backend-side in Russian with
		   «level|text» prefixes stripped before display; rebuild the known
		   shapes through catalog templates. Unknown texts pass through. */
		function trSec(tx) {
			if (typeof tx !== 'string') return tx;
			let m;
			const exact = {
				'Пароль root задан.': 1, 'Пароль root не задан: зайти в роутер может любой из вашей сети.': 1,
				'SSH: парольный вход root включён (PasswordAuth и RootPasswordAuth). Для защиты отключите парольную аутентификацию и используйте SSH-ключи.': 1,
				'SSH: парольная аутентификация для непривилегированных пользователей разрешена; для root запрещена.': 1,
				'LuCI доступен по http (пароль идёт открытым текстом внутри сети). Включите «Redirect all HTTP to HTTPS».': 1,
				'LuCI: http перенаправляется на https.': 1,
				'Можно закрывать только внешние адреса (не локальные, не адрес самого роутера).': 1,
				'На роутере нет nft: закрытие адресов недоступно.': 1,
				'Некорректный адрес.': 1, 'Не удалось закрыть адрес.': 1, 'Не удалось подготовить правила nft.': 1
			};
			if (exact[tx]) return _(tx);
			if ((m = /^SSH: парольный вход root выключен \((.*)\); вход по ключу остаётся доступен\.$/.exec(tx))) return _('SSH: парольный вход root выключен (%s); вход по ключу остаётся доступен.').format(m[1]);
			if ((m = /^Сеть «(.+)» без пароля: подключиться может любой\.$/.exec(tx))) return _('Сеть «%s» без пароля: подключиться может любой.').format(m[1]);
			if ((m = /^Сеть «(.+)» использует WEP: он взламывается за минуты, включите WPA2 или WPA3\.$/.exec(tx))) return _('Сеть «%s» использует WEP: он взламывается за минуты, включите WPA2 или WPA3.').format(m[1]);
			if ((m = /^Сеть «(.+)»: шифрование (.+)\.$/.exec(tx))) return _('Сеть «%s»: шифрование %s.').format(m[1], m[2]);
			if ((m = /^Сеть «(.+)» допускает устаревшее шифрование \((.+)\): оставьте WPA2 \(psk2\+ccmp\) или WPA3 \(sae\)\.$/.exec(tx))) return _('Сеть «%s» допускает устаревшее шифрование (%s): оставьте WPA2 (psk2+ccmp) или WPA3 (sae).').format(m[1], m[2]);
			if ((m = /^Много неудачных входов в роутер: (\d+) за последнее время \(SSH и LuCI\)\. Откройте «Монитор → Безопасность»: там можно закрыть адрес нарушителя\.$/.exec(tx))) return _('Много неудачных входов в роутер: %s за последнее время (SSH и LuCI). Откройте «Монитор → Безопасность»: там можно закрыть адрес нарушителя.').format(m[1]);
			return tx;
		}

	/* Backend /usr/libexec/nightfall-backup streams Russian progress/error
	   texts; rebuild the known shapes through catalog templates at display
	   time. Unknown texts pass through unchanged. */

	function trBlkReason(tx) {
		var m = { manual: _('вручную'), gmanual: _('группа отключена вручную'), quota: _('достигнут суточный лимит трафика'), sched: _('расписание') };
		return m[tx] || tx;
	}

	function trBackupOut(tx) {
		if (typeof tx !== 'string') return tx;
		return tx.split('\n').map(trBackup).join('\n');
	}

	function trCfgErr(tx) {
		if (typeof tx !== 'string') return tx;
		var m;
		var exact = {
			'PERSIST_DIR: для внутренней флеш-памяти включите «Разрешить сохранение на встроенный накопитель»': 1,
			'PERSIST_DIR: недопустимые символы': 1, 'PERSIST_DIR: нужен абсолютный путь': 1,
			'PERSIST_DIR: слишком длинный путь': 1, 'PERSIST_DIR: этот системный путь запрещён': 1,
			'SPEED_URL: недопустимые символы (разрешены буквы, цифры и . _ ~ : / ? = % + -)': 1,
			'SPEED_URL: нужен адрес http:// или https://': 1, 'SPEED_URL: слишком длинный адрес': 1,
			'TEMP_WARN должен быть меньше TEMP_CRIT': 1,
			'TG_CHAT: нужен числовой chat id': 1, 'TG_IFACE: нужно имя интерфейса, например wg0': 1,
			'TG_PROXY: нужен адрес вида socks5h://127.0.0.1:1080 или http://host:port': 1,
			'TG_REPORT: время вида 21:00 или пусто': 1,
			'TG_TOKEN: ожидался токен вида 123456:ABC… от @BotFather': 1,
			'TG_USERS: числовые id через запятую, например 123456789,987654321': 1,
			'картинка пустая или слишком большая': 1, 'настройки темы пустые или слишком большие': 1,
			'недопустимые символы': 1, 'некорректный JSON': 1, 'нет параметров': 1,
			'не удалось записать картинку': 1, 'не удалось записать конфигурацию': 1,
			'не удалось записать настройки темы': 1, 'не удалось записать фото': 1,
			'нужна картинка png, webp или jpeg': 1, 'нужно фото webp или jpeg': 1,
			'ожидался JSON-объект': 1, 'фото пустое или слишком большое': 1,
			'Бот пока ничего не получал. Откройте бота в Telegram, нажмите Start или напишите ему любое сообщение и повторите.': 1,
			'не найден nightfall-backup': 1, 'не удалось подготовить каталог состояния': 1,
			'не удалось сохранить ссылку на архив': 1, 'не указан chat id': 1, 'не указан токен бота': 1,
			'резервная копия создана, но архив не найден': 1,
			'неверный MAC-адрес': 1,
			'нет способа отправить пакет: установите пакет etherwake (opkg install etherwake или apk add etherwake)': 1,
			'не удалось записать список': 1, 'не удалось записать список групп': 1, 'не удалось записать список устройств': 1,
			'Выберите доступный VPN-выход': 1, 'Укажите VPN-выход для проверки': 1,
			'Выход Steer не готов: интерфейс, таблица или маршрут не прошли базовую проверку': 1,
			'Выход Steer сейчас не готов. Другой активный выход сохранён; отказ текущего выхода блокируется.': 1,
			'Для режима через прокси укажите адрес': 1, 'Для подключения через прокси укажите адрес прокси': 1,
			'Команда ip не найдена': 1, 'Команда su не найдена': 1, 'adduser не найден': 1,
			'Неизвестный режим маршрутизации Telegram': 1, 'Неизвестный тип VPN-выхода': 1,
			'Некорректное имя выхода Steer': 1, 'Некорректный UID пользователя Telegram': 1,
			'Недопустимый UID пользователя Telegram': 1,
			'Нет временного места': 1, 'Нет свободного приоритета policy routing': 1,
			'Нет свободной таблицы маршрутизации Telegram': 1,
			'Не удалось получить steer status; другой активный выход сохранён, отказ текущего выхода заблокирован': 1,
			'Не удалось получить блокировку маршрута': 1,
			'Не удалось установить egress guard для VPN-интерфейса': 1,
			'Не удалось установить метку и egress guard Steer для Telegram': 1,
			'Проверка маршрута Steer не прошла; Telegram заблокирован без обхода через WAN': 1,
			'Проверка маршрута VPN-интерфейса не прошла; Telegram заблокирован без обхода через WAN': 1,
			'Ядро не поддерживает uidrange policy routing': 1,
			'небезопасный каталог теста Telegram': 1, 'не удалось защитить каталог теста Telegram': 1,
			'не удалось создать каталог теста Telegram': 1,
			'недостаточно места в /tmp для временной копии резервного архива': 1,
			'не удалось подготовить временную копию для отправки': 1,
			'не удалось подготовить файл для VPN-маршрута Telegram': 1,
			'не удалось проверить свободное место для отправки резервной копии': 1,
			'проверка Telegram завершилась без результата': 1,
			'Не найдена команда chown для временных файлов Telegram': 1,
			'Не найдена команда su для изолированного VPN-маршрута': 1,
			'Не найден модуль маршрутизации Telegram': 1, 'Не создан системный пользователь Telegram': 1,
			'не найден curl (apk add curl)': 1
		};
		if (exact[tx]) return _(tx);
		if ((m = /^(\S+): допустимо от (\S+) до (\S+)$/.exec(tx))) return _('%s: допустимо от %s до %s').format(m[1], m[2], m[3]);
		if ((m = /^(\S+): нужно число$/.exec(tx))) return _('%s: нужно число').format(m[1]);
		if ((m = /^(\S+): допустимо 0 или 1$/.exec(tx))) return _('%s: допустимо 0 или 1').format(m[1]);
		if ((m = /^(\S+): недопустимые символы$/.exec(tx))) return _('%s: недопустимые символы').format(m[1]);
		if ((m = /^(\S+): слишком длинное значение$/.exec(tx))) return _('%s: слишком длинное значение').format(m[1]);
		if ((m = /^неизвестный параметр: (\S+)$/.exec(tx))) return _('неизвестный параметр: %s').format(m[1]);
		if ((m = /^VPN-интерфейс (\S+) сейчас не поднят$/.exec(tx))) return _('VPN-интерфейс %s сейчас не поднят').format(m[1]);
		if ((m = /^Интерфейс (\S+) не распознан как VPN-туннель или point-to-point$/.exec(tx))) return _('Интерфейс %s не распознан как VPN-туннель или point-to-point').format(m[1]);
		if ((m = /^Интерфейс (\S+) сейчас не активен$/.exec(tx))) return _('Интерфейс %s сейчас не активен').format(m[1]);
		if ((m = /^Не удалось создать IPv4-маршрут через (\S+)$/.exec(tx))) return _('Не удалось создать IPv4-маршрут через %s').format(m[1]);
		if ((m = /^Не удалось создать временный маршрут через (\S+)$/.exec(tx))) return _('Не удалось создать временный маршрут через %s').format(m[1]);
		if ((m = /^Проверка маршрута Steer не пройдена для (\S+); другой активный выход сохранён, отказ текущего выхода заблокирован$/.exec(tx))) return _('Проверка маршрута Steer не пройдена для %s; другой активный выход сохранён, отказ текущего выхода заблокирован').format(m[1]);
		if ((m = /^Не найден (\S+); обновите пакет Nightfall целиком$/.exec(tx))) return _('Не найден %s; обновите пакет Nightfall целиком').format(m[1]);
		if ((m = /^Не удалось передать временный файл Telegram пользователю (\S+)$/.exec(tx))) return _('Не удалось передать временный файл Telegram пользователю %s').format(m[1]);
		return tx ? _(tx) : tx;
	}

	function trBackup(tx) {
		if (typeof tx !== 'string') return tx;
		var exact = {
			'Архив проверен. Состав:': 1, 'Блок принят.': 1, 'Временная загрузка удалена.': 1,
			'Загрузка начата.': 1, 'Настройки Nightfall восстановлены.': 1,
			'TG_TOKEN и TG_PROXY не включены. Сетевые настройки OpenWrt не включены.': 1,
			'Сетевые настройки OpenWrt не менялись. TG_TOKEN сохранён из текущей конфигурации.': 1,
			'Перезапустите сборщик: /etc/init.d/nightfall-collector restart': 1,
			'Предварительный просмотр завершён. Для восстановления выполните:': 1,
			'Проверьте TG_PROXY и при необходимости задайте его заново.': 1,
			'архив изменился или прочитан не полностью': 1, 'архив не найден': 1,
			'архив не найден или недоступен для чтения': 1, 'архив повреждён или не является gzip-архивом': 1,
			'архив пустой': 1, 'архив пустой или превышает 5 МБ': 1,
			'архив содержит недопустимые пути или файлы': 1, 'в архиве нет настроек Nightfall': 1,
			'в архиве обнаружены ссылки или специальные файлы': 1, 'в архиве отсутствует манифест': 1,
			'в распакованной копии обнаружена символическая ссылка': 1,
			'внешний накопитель отключился до создания копии': 1,
			'восстановление отменено; исходные настройки возвращены': 1,
			'загрузка не найдена': 1, 'запрошен пустой блок за концом архива': 1,
			'идентификатор загрузки уже используется': 1, 'имя архива должно оканчиваться на .tar.gz': 1,
			'каталог резервных копий не может быть символической ссылкой': 1,
			'контрольные суммы не совпали; восстановление запрещено': 1,
			'КРИТИЧЕСКАЯ ОШИБКА: не удалось полностью вернуть исходные настройки. Проверьте /etc вручную': 1,
			'на роутере не найдены файлы настроек Nightfall': 1, 'небезопасный каталог резервных копий': 1,
			'неверные параметры загрузки': 1, 'неверный идентификатор загрузки': 1, 'неверный размер блока': 1,
			'недопустимое имя архива': 1, 'недопустимые символы блока': 1, 'неизвестный режим': 1,
			'не найден sha256sum': 1, 'не найден tar': 1,
			'не найдена base64. Установите пакет coreutils-base64 (apk add coreutils-base64) или используйте сборку BusyBox с applet base64': 1,
			'не удалось безопасно декодировать архив': 1, 'не удалось безопасно начать загрузку': 1,
			'не удалось выделить блок архива': 1, 'не удалось закодировать блок архива': 1,
			'не удалось записать блок': 1, 'не удалось определить размер архива': 1, 'не удалось открыть /etc': 1,
			'не удалось передать кодированный блок': 1, 'не удалось подготовить архив': 1,
			'не удалось подготовить временные файлы': 1, 'не удалось подготовить временный блок': 1,
			'не удалось подготовить защищённый файл секретов': 1, 'не удалось подготовить конфигурацию': 1,
			'не удалось подготовить транзакцию восстановления': 1, 'не удалось посчитать контрольные суммы': 1,
			'не удалось проверить архив': 1, 'не удалось проверить кодированный блок': 1,
			'не удалось проверить прочитанный блок': 1, 'не удалось проверить размер блока': 1,
			'не удалось прочитать архив': 1, 'не удалось распаковать архив': 1, 'не удалось собрать архив': 1,
			'не удалось создать временный каталог': 1, 'не удалось создать каталог назначения': 1,
			'не удалось создать каталог резервных копий': 1, 'не удалось сохранить TG_PROXY': 1,
			'не удалось сохранить TG_TOKEN': 1, 'не удалось сохранить архив': 1,
			'не удалось сохранить текущие секреты': 1, 'не удалось удалить секреты из копии': 1,
			'смещение за пределами архива': 1, 'созданный gzip-архив не прошёл проверку целостности': 1,
			'созданный tar-архив не прошёл проверку состава': 1, 'создан пустой архив': 1,
			'точка монтирования изменилась; резервная копия не создана': 1, 'укажите путь к архиву': 1
		};
		if (exact[tx]) return _(tx);
		var m;
		if ((m = /^Архив загружен: (.+)$/.exec(tx))) return _('Архив загружен: %s').format(m[1]);
		if ((m = /^архив не найден: (.+)$/.exec(tx))) return _('архив не найден: %s').format(m[1]);
		if ((m = /^Ошибка: (.+)$/.exec(tx))) return _('Ошибка: %s').format(m[1]);
		if ((m = /^Резервная копия создана: (.+)$/.exec(tx))) return _('Резервная копия создана: %s').format(m[1]);
		if ((m = /^Файлов: (\d+)$/.exec(tx))) return _('Файлов: %s').format(m[1]);
		if ((m = /^неполный base64-блок: (\d+) вместо (\d+) символов$/.exec(tx))) return _('неполный base64-блок: %s вместо %s символов').format(m[1], m[2]);
		if ((m = /^неполный блок архива: (\d+) из (\d+) байт$/.exec(tx))) return _('неполный блок архива: %s из %s байт').format(m[1], m[2]);
		if ((m = /^не удалось подготовить (.+)$/.exec(tx))) return _('не удалось подготовить %s').format(m[1]);
		if ((m = /^не удалось скопировать (.+)$/.exec(tx))) return _('не удалось скопировать %s').format(m[1]);
		if ((m = /^не удалось создать каталог (.+)$/.exec(tx))) return _('не удалось создать каталог %s').format(m[1]);
		if ((m = /^небезопасный тип текущего файла (\/etc\/\S+); восстановление остановлено$/.exec(tx))) return _('небезопасный тип текущего файла %s; восстановление остановлено').format(m[1]);
		if ((m = /^не удалось сохранить текущий файл (\/etc\/\S+)$/.exec(tx))) return _('не удалось сохранить текущий файл %s').format(m[1]);
		if ((m = /^Ошибка установки (\/etc\/\S+)\. Возвращаю исходные настройки…$/.exec(tx))) return _('Ошибка установки %s. Возвращаю исходные настройки…').format(m[1]);
		if ((m = /^Хранилище: USB\/SD \((\S+)\); оставляем последние (\d+) копий\.$/.exec(tx))) return _('Хранилище: USB/SD (%s); оставляем последние %s копий.').format(m[1], m[2]);
		if ((m = /^Хранилище: временное \((\S+)\); постоянный USB\/SD не обнаружен или PERSIST_DIR не настроен\.$/.exec(tx))) return _('Хранилище: временное (%s); постоянный USB/SD не обнаружен или PERSIST_DIR не настроен.').format(m[1]);
		return tx;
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

		function hotInfo() {
			let n = 0, t0 = null, peak = 0;
			for (let i = S.temp.length - 1; i >= 0; i--) {
				const v = S.temp[i];
				if (v == null || v < HOT_WARN) break;
				n++; peak = Math.max(peak, v); t0 = S.times[i];
			}
			if (!n) return null;
			const dur = S.times[S.times.length - 1] - t0;
			return dur >= HOT_SECONDS ? { temp: S.temp[S.temp.length - 1], dur, crit: peak >= HOT_CRIT } : null;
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
			if (onTab('net', 'devs', 'overview', 'wifi', 'apps') && due('devs', DEVICES_EVERY * INTERVAL)) jobs.push(callHistory([ 'devices' ]).then(r => { S.devs = r; refreshIdentityNames(); if (S.tab === 'apps') appRenderedData = null; }));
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

		function fillCfg(v) {
			if (!v) { cfgMsg.textContent = _('Настройки недоступны: нужна служба сборщика и обновлённый пакет.'); return; }
			cfgMsg.textContent = '';
			for (const k in cfgInputs) {
				if (cfgBoolKeys.has(k)) cfgInputs[k].checked = String(v[k] == null ? '0' : v[k]) === '1';
				else cfgInputs[k].value = v[k] != null ? v[k] : '';
			}
			renderFanSettings();
		}

		function saveCfg() {
			const args = [ 'set' ].concat(Object.keys(cfgInputs).filter(k => !k.startsWith('TG')).map(k => k + '=' + (cfgBoolKeys.has(k) ? (cfgInputs[k].checked ? '1' : '0') : cfgInputs[k].value.trim())));
			callCfg(args).then(r => {
				if (r && r.ok) {
					cfgMsg.textContent = _('Сохранено, сборщик перезапущен.');
					S.at.alerts = 0; S.at.hist = 0;
					callCfg([ 'get' ]).then(c => { S.cfg = c; if (c) fillCfg(c.values); cfgMsg.textContent = _('Сохранено, сборщик перезапущен.'); });
					window.setTimeout(() => { cfgMsg.textContent = ''; }, 5000);
				}
				else ui.addNotification(null, E('p', {}, _('Не сохранено: ') + (trCfgErr((r && r.error) || '') || _('нет ответа от nightfall-config'))), 'danger');
			});
		}

		function buildDiag(hd, cfg) {
			const d = S.last || {}, out = [], h = hd || {}, info = h.info || {};
			const rel = board.release || {};
			const fm = kb => fmtMB(kb);
			out.push(_('Nightfall monitor — диагностика, ') + new Date().toLocaleString(NF_LOC));
			out.push(_('Модель: %s · %s · ядро %s').format(board.model || '?', rel.description || rel.version || 'OpenWrt', board.kernel || '?'));
			if (d.up != null) out.push(_('Аптайм: %s · нагрузка %s').format(fmtUptime(d.up), (d.load || []).map(v => nf2.format(v)).join(' / ')));
			if (S.cpuNow) out.push(_('Процессор: %s яд., %s%% (программы %s%%, система %s%%, прерывания %s%%, ожидание диска %s%%)').format((d.cpu || []).length - 1, nf0.format(S.cpuNow.pct), nf0.format(S.cpuNow.apps), nf0.format(S.cpuNow.sys), nf1.format(S.cpuNow.irq), nf1.format(S.cpuNow.io)));
			if (d.temps) out.push(_('Температуры (как отдаёт система): ') + (d.temps.length ? d.temps.map(t => `${t[0]}=${nf1.format(t[1] / 1000)}°C`).join(', ') : _('датчиков нет')));
			if (d.mem) out.push(_('Память: занято %s из %s, кеш %s, swap %s из %s').format(fm(d.mem.total - d.mem.avail), fm(d.mem.total), fm(d.mem.cached + d.mem.buffers), fm(d.mem.swap - d.mem.swapfree), fm(d.mem.swap)));
			if (d.flash) out.push(_('Флеш: %s из %s · /tmp %s').format(fm(d.flash[1]), fm(d.flash[0]), d.tmp ? fm(d.tmp[1]) : '–'));
			if (d.ct) out.push(_('Соединения: %s из %s').format(d.ct[0], d.ct[1]));
			out.push(_('Интерфейсы (сейчас): ') + (d.net || []).map(n => { const r = (S.rates || {})[n[0]] || { rx: 0, tx: 0 }; return `${n[0]} ↓${rateText(r.rx)} ↑${rateText(r.tx)}`; }).join('; '));
			out.push(_('Wi-Fi клиентов: %s').format(S.wifi ? S.wifi.length : '–'));
			out.push(_('Сборщик: %s · WAN %s · шлюз %s · проверка %s · conntrack_acct=%s · flow offloading=%s · история сохраняется: %s').format(info.started ? _('работает') : _('НЕ ЗАПУЩЕН (данных нет)'), info.wan_dev || '–', info.gateway || '–', info.targets || '–', info.acct || '–', info.offload || '–', info.persist === '1' ? _('да') : _('нет')));
			const last = (h.rows || []).slice(-1)[0];
			if (last) out.push(_('Последний замер: CPU %s%%, память %s%%, температура %s, задержка шлюз %s / интернет %s').format(last[1], last[2], last[3] < 0 ? _('н/д') : last[3] + '°C', last[6] < 0 ? _('нет') : last[6] + _(' мс'), last[7] < 0 ? _('нет') : last[7] + _(' мс')));
			if (cfg && cfg.values) out.push(_('Настройки: ') + Object.keys(cfg.values).map(k => `${k}=${cfg.values[k]}`).join(' '));
			const act = h.active || [];
			out.push(_('Активные предупреждения: ') + (act.length ? act.map(a => a[3]).join('; ') : _('нет')));
			const evs = (h.events || []).slice(-10);
			if (evs.length) out.push(_('Последние события:\n') + evs.map(e => `  ${fmtTs(e[0])} [${e[1]}] ${e[2]}`).join('\n'));
			if (S.full) out.push(_('Программы по памяти: ') + groupedProcs().sort((a, b) => b.rss - a.rss).slice(0, 6).map(e => `${e.label} ${fmtMB(e.rss)}`).join(', '));
			return out.join('\n');
		}

		function copyDiag() {
			Promise.all([ callHistory([ 'series', 'fine' ]), callCfg([ 'get' ]) ]).then(([ hd, cfg ]) => {
				const text = buildDiag(hd || {}, cfg);
				const ta = E('textarea', { class: 'nfm-diag', readonly: '' }, text);
				const fallback = () => {
					ui.showModal(_('Диагностика'), [
						E('p', {}, _('Автоматически скопировать не удалось. Выделите текст и скопируйте вручную (Ctrl+C).')), ta,
						E('div', { class: 'button-row' }, [ E('button', { class: 'btn', click: ui.hideModal }, _('Закрыть')) ]) ]);
					ta.select();
				};
				const ok = () => ui.addNotification(null, E('p', {}, _('Диагностика скопирована в буфер обмена. IP- и MAC-адреса устройств в неё не входят.')), 'success');
				const legacy = () => {
					const t = E('textarea', { style: 'position:fixed;opacity:0' }, text);
					document.body.appendChild(t); t.select();
					let res = false;
					try { res = document.execCommand('copy'); } catch (e) {}
					t.remove();
					return res ? ok() : fallback();
				};
				if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(ok, legacy);
				else legacy();
			});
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

		function tempAlertOn() {
			return !!(S.alerts && (S.alerts.active || []).some(a => a[0] === 'temp' || a[0] === 'tempc'));
		}

		function renderAlerts() {
			const a = S.alerts && S.alerts.active || [];
			let dismissed = {};
			try { dismissed = JSON.parse(window.localStorage.getItem('nfm_alerts_dismissed') || '{}') || {}; } catch (e) {}
			const visible = a.filter(x => {
				const key = String(x && x[0] || 'unknown') + ':' + String(x && x[1] || 0);
				return !dismissed[key];
			});
			alertsBox.toggleAttribute('hidden', !visible.length);
			alertsBox.replaceChildren(...visible.map(x => {
				const key = String(x && x[0] || 'unknown') + ':' + String(x && x[1] || 0);
				const title = String(x && x[3] != null && x[3] !== '' ? x[3] : _('Предупреждение без описания'));
				return E('div', { class: 'nfm-alert' + (x[2] === 'crit' ? ' crit' : '') }, [
					E('div', { class: 'nfm-alert-copy' }, [ E('b', {}, title), E('small', {}, _('с ') + (x && x[1] ? fmtTs(x[1]) : _('время неизвестно'))) ]),
					E('button', { type: 'button', class: 'nfm-alert-dismiss', title: _('Скрыть после просмотра'), click: () => {
						dismissed[key] = Date.now();
						try { window.localStorage.setItem('nfm_alerts_dismissed', JSON.stringify(dismissed)); } catch (e) {}
						renderAlerts();
					} }, _('Понятно'))
				]);
			}));

			const last = S.alerts && S.alerts.last && S.alerts.last[0];
			if (!S.alerts) T.wanMini.textContent = S.alerts === false ? _('история не собирается') : '–';
			else if (!last || S.alerts.now - last[0] > 90) T.wanMini.textContent = _('нет данных');
			else T.wanMini.textContent = (last[7] >= 0 ? nf0.format(last[7]) + _(' мс') : _('нет ответа')) + (last[6] >= 0 ? _(' · шлюз ') + nf0.format(last[6]) + _(' мс') : '');
			if (last && S.alerts && S.alerts.now - last[0] <= 90) {
				rNet.set(last[7] >= 0 ? Math.min(100, last[7]) : 100, last[7] >= 0 ? nf0.format(last[7]) : '×');
				T.netMain.textContent = last[7] >= 0 ? _('есть') : _('нет ответа');
				T.netSub.textContent = last[6] >= 0 ? _('шлюз ') + nf0.format(last[6]) + _(' мс') : _('пинг до 1.1.1.1');
			} else { rNet.set(0, '–'); T.netMain.textContent = S.alerts === false ? _('не собирается') : _('нет данных'); T.netSub.textContent = _('нужен сборщик'); }
			updVerdict();
		}

		function renderTop3() {
			const list = (title, rows) => E('div', {}, [ E('div', { class: 'nfm-k', style: 'margin:0 0 4px' }, title) ].concat(rows.length ? rows.map(x => E('div', { class: 'nfm-host' }, [ E('span', {}, x[0]), E('b', {}, x[1]) ])) : [ E('div', { class: 'nfm-empty' }, _('Пока пусто')) ]));
			const progs = S.full ? groupedProcs().sort((a, b) => b.rss - a.rss).slice(0, 3).map(e => [ e.label, fmtMB(e.rss) ]) : [];
			const dv = S.devs && S.devs.day ? sumMonitorDeviceDailyTraffic(S.devs.day, hints, S.devs.neigh, S.wifi, routerIps, S.devs.leases).slice(0, 3) : [];
			const identityMap = monitorBuildIpMacMap(hints, S.devs && S.devs.neigh, S.wifi, S.devs && S.devs.leases);
			const nm = ip => {
				const mac = identityMap[normalizeMonitorIp(ip)];
				const h = mac ? hints[mac] || hints[mac.toLowerCase()] || {} : {};
				return names[ip] || h.name || ip;
			};
			top3Box.replaceChildren(list(_('Программы по памяти'), progs), E('div', { style: 'height:12px' }), list(_('Устройства по трафику сегодня'), dv.map(x => [ x.mac ? (names[x.ip] || (hints[x.mac] || hints[x.mac.toLowerCase()] || {}).name || x.ip) : nm(x.ip), fmtBytes(x.total) ])));
		}

		function renderDevices() {
			const dv = S.devs;
			devNote.toggleAttribute('hidden', true);
			if (!dv) {
				devBody.replaceChildren(E('tr', {}, E('td', { colspan: 5, class: 'nfm-empty' }, dv === false ? MISSING : _('Собираю данные…'))));
				T.devTotal.textContent = '';
				return;
			}
			const notes = [];
			if (dv.info && dv.info.acct === '0') notes.push(_('Учёт байтов в conntrack выключен, цифр не будет. Включите: sysctl -w net.netfilter.nf_conntrack_acct=1 (и добавьте net.netfilter.nf_conntrack_acct=1 в /etc/sysctl.conf).'));
			if (dv.info && dv.info.offload === '1') notes.push(_('Включён flow offloading: ускоренные соединения не попадают в conntrack-учёт, поэтому цифры по устройствам могут быть занижены. Это ограничение способа подсчёта, настройки файрвола менять не нужно.'));
			if (dv.info && dv.info.flow_hw === '1') notes.push(_('Включён аппаратный flow offloading: часть пакетов обрабатывается аппаратно и может обходить программные счётчики. Поэтому трафик WAN, устройств и приложений может заметно различаться; Nightfall не меняет эту настройку автоматически.'));
			if (notes.length) { devNote.textContent = notes.join(' '); devNote.removeAttribute('hidden'); }

			/* conntrack prints IPv6 in full form, DHCP/NDP hints in short form: compare in one form */
			const norm = normalizeMonitorIp;
			/* Keep exact DHCP identity and avoid merging clients behind proxy-ARP/repeaters. */
			const ipMac = monitorBuildIpMacMap(hints, dv.neigh || [], S.wifi, dv.leases || []);
			routerIps.learn(dv.info);

			const rows = {};
			const row = ip => {
				const mac = ipMac[norm(ip)], k = monitorDeviceRowKey(ip, mac, routerIps.has(ip));
				return rows[k] || (rows[k] = { k, mac, ip, rd: 0, ru: 0, dd: 0, du: 0 });
			};
			const fresh = dv.now - dv.ts <= 60;
			if (fresh) for (const [ ip, d, u ] of dv.rate) { const r = row(ip); r.rd += trafficBytes(d); r.ru += trafficBytes(u); }
			for (const [ ip, d, u ] of dv[S.devDay] || []) { const r = row(ip); r.dd += trafficBytes(d); r.du += trafficBytes(u); if (!r.ip || r.ip.indexOf(':') >= 0) r.ip = ip; }

			const all = Object.values(rows).filter(r => r.rd + r.ru + r.dd + r.du > 0)
				.sort((a, b) => (b.dd + b.du) - (a.dd + a.du) || (b.rd + b.ru) - (a.rd + a.ru));
			S.devRows = all;
			const list = all.slice(0, 25);
			const mx = list.length ? Math.max(1, list[0].dd + list[0].du) : 1;
			let td = 0, tu = 0;
			for (const r of Object.values(rows)) { td += r.dd; tu += r.du; }
			T.devTotal.textContent = list.length ? _('всего ↓ %s · ↑ %s').format(fmtBytes(td), fmtBytes(tu)) + (all.length > list.length ? _(' · показаны %s самых активных из %s').format(list.length, all.length) : '') : '';

			const activeWifiMacs = new Set((S.wifi || []).map(c => String(c.mac || '').toUpperCase()).filter(Boolean));
			devBody.replaceChildren(...(list.length ? list.map(r => {
				const h = r.mac ? hints[r.mac] || hints[String(r.mac).toLowerCase()] || {} : {};
				const isUnmappedV6 = r.k.indexOf('v6:') === 0;
				const id = r.mac && r.k !== 'router' && !isUnmappedV6 ? devId(r.mac, h.name) : null;
				/* Для активной станции не используем имя, найденное только по IP:
				 * оно может принадлежать старой аренде другого MAC. */
				const ipName = r.mac && activeWifiMacs.has(String(r.mac).toUpperCase()) ? '' : names[r.ip];
				const displayName = monitorDeviceDisplayName(r.ip, r.mac, hints, dv.leases, ipName);
				const label = isUnmappedV6 ? _('IPv6-адрес: ') + r.ip : r.k === 'router' ? _('Сам роутер (VPN, DNS, обновления)') : displayName !== r.ip ? displayName : id && id.known ? (id.label || _('Устройство')) : r.ip;
				const sub = isUnmappedV6 || r.k === 'router' ? '' : ((h.ipaddrs || [])[0] || r.ip);
				return E('tr', { class: 'nfm-rowlink', tabindex: isUnmappedV6 || r.k === 'router' ? null : '0', title: isUnmappedV6 || r.k === 'router' ? null : _('Нажмите: карточка устройства'),
					click: () => { if (!isUnmappedV6 && r.k !== 'router') openDevCard(r); }, keydown: ev => { if (ev.key === 'Enter' && !isUnmappedV6 && r.k !== 'router') openDevCard(r); } }, [
					E('td', { title: id ? (id.hint ? id.hint + '\n' : '') + r.mac : '' }, [ id ? devIcon(id) : '', label, sub && sub !== label ? E('span', { class: 'nfm-chip' }, sub) : '',
						id && id.vendor ? E('span', { class: 'nfm-chip' }, id.vendor) : '', id && id.priv ? E('span', { class: 'nfm-chip priv' }, _('частный MAC')) : '',
						E('div', { class: 'nfm-bar nfm-bar-sm' }, E('div', { class: 'nfm-bar-fill c-down', style: `width:${100 * (r.dd + r.du) / mx}%` })) ]),
					E('td', { class: 'r' }, rateText(r.rd)), E('td', { class: 'r' }, rateText(r.ru)),
					E('td', { class: 'r' }, fmtBytes(r.dd)), E('td', { class: 'r' }, fmtBytes(r.du)) ]);
			}) : [ E('tr', {}, E('td', { colspan: 5, class: 'nfm-empty' }, _('Пока нет данных: учёт начинается после запуска сборщика, цифры накапливаются в течение дня.'))) ]));
		}

		/* ---- карточка устройства (по нажатию в «Устройствах»): трафик, приложения, сигнал, время появления, действия ---- */
		function openDevCard(r) {
			const mac = String(r.mac || '').toUpperCase(), ip = r.ip || '';
			const h = mac ? hints[mac] || hints[mac.toLowerCase()] || {} : {};
			/* В истории приложений ключом служит IP, поэтому собираем все известные
			 * IPv4/IPv6-адреса устройства, а не только адрес текущей conntrack-строки. */
			const deviceIps = new Set([ ip ].concat(h.ipaddrs || [], h.ip6addrs || []).filter(Boolean).map(normalizeMonitorIp));
			const id = mac ? devId(mac, h.name) : null;
			const label = (mac && devName(mac)) || names[ip] || ip || _('Устройство');
			const body = E('div', { class: 'nfm nfm-dc' }, E('div', { class: 'nfm-empty' }, _('Собираю данные…')));
			const acts = [];
			if (mac) {
				acts.push(E('button', { class: 'btn cbi-button-negative', click: () => { if (window.confirm(_('Заблокировать доступ в интернет для «') + label + '»?')) fs.exec('/usr/libexec/nightfall-block', [ 'block', mac ]).then(() => { ui.hideModal(); window.alert(_('Доступ закрыт. Снять блокировку можно на этой же вкладке в «Доступ в интернет».')); }).catch(() => window.alert(_('Не получилось.'))); } }, _('Заблокировать')));
				acts.push(E('button', { class: 'btn', title: _('Отправить «магический пакет», если устройство поддерживает Wake-on-LAN'), click: () => fs.exec('/usr/libexec/nightfall-wol', [ 'send', mac ]).then(() => window.alert(_('Пакет отправлен.'))).catch(() => window.alert(_('Не получилось.'))) }, _('Разбудить')));
			}
			ui.showModal(label, [ body, E('div', { class: 'button-row' }, acts.concat([ E('button', { class: 'btn', click: ui.hideModal }, _('Закрыть')) ])) ]);
			const J = a => callHistory(a).catch(() => null);
			Promise.all([ J([ 'devdaily' ]), J([ 'apps' ]), mac ? J([ 'wifi', mac ]) : Promise.resolve(null), J([ 'known' ]) ]).then(([ dd, ap, wf, kn ]) => {
				/* В devdaily хранится MAC на момент записи. Добавляем прежние IP,
				 * чтобы app history без MAC тоже попадала в карточку после смены адреса. */
				if (mac) for (const row of (dd && dd.rows) || [])
					if (String(row[4] || '').toUpperCase() === mac && row[1]) deviceIps.add(normalizeMonitorIp(row[1]));
				const ymdOf = d => d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
				const mine = (rowIp, rowMac) => monitorDeviceOwnsHistoricalRow(mac, deviceIps, rowIp, rowMac);
				const asBytes = value => { const n = Number(value); return Number.isFinite(n) && n > 0 ? n : 0; };
				const days = {};
				for (const x of (dd && dd.rows) || []) if (mine(x[1], x[4])) days[x[0]] = (days[x[0]] || 0) + asBytes(x[2]) + asBytes(x[3]);
				const nowD = new Date(), today = ymdOf(nowD);
				days[today] = (r.dd || 0) + (r.du || 0);
				const keys = []; for (let i = 13; i >= 0; i--) keys.push(ymdOf(new Date(nowD.getTime() - i * 86400000)));
				const vals = keys.map(k => days[k] || 0), mx = Math.max(1, ...vals);
				const total30 = Object.keys(days).filter(k => k >= ymdOf(new Date(nowD.getTime() - 29 * 86400000))).reduce((a, k) => a + days[k], 0);
				const yest = days[ymdOf(new Date(nowD.getTime() - 86400000))];
				const topApps = sumMonitorDeviceApps(ap, deviceIps).slice(0, 6);
				const sig = ((wf && wf.rows) || []).filter(x => !mac || String(x[1]).toUpperCase() === mac).map(x => +x[2]).filter(v => v < 0);
				const evs = ((wf && wf.events) || []).filter(x => String(x[1]).toUpperCase() === mac).slice(-6).reverse();
				const first = ((kn && kn.rows) || []).find(x => x[0] === mac);
				const kids = [
					E('div', { class: 'nfm-note-s' }, [ ip, mac ? ' · ' + mac : '', id && id.vendor ? ' · ' + id.vendor : '', id && id.priv ? _(' · частный MAC') : '' ].join('')),
					E('div', { class: 'nfm-mon-sum' }, [
						E('div', {}, [ E('span', {}, _('Сегодня')), E('b', {}, fmtBytes((r.dd || 0) + (r.du || 0))) ]),
						E('div', {}, [ E('span', {}, _('Вчера')), E('b', {}, yest != null ? fmtBytes(yest) : '–') ]),
						E('div', {}, [ E('span', {}, _('За 30 дней')), E('b', {}, fmtBytes(total30)) ]) ]),
					E('div', { class: 'nfm-k', style: 'margin:12px 0 6px' }, _('Трафик за 14 дней')),
					E('div', { class: 'nfm-dc-bars' }, vals.map((v, i) => E('i', { style: 'height:' + Math.max(2, Math.round(60 * v / mx)) + 'px', title: keys[i].slice(6) + '.' + keys[i].slice(4, 6) + ': ' + fmtBytes(v) }))) ];
				if (topApps.length) kids.push(E('div', { class: 'nfm-k', style: 'margin:12px 0 6px' }, _('Что качает (приложения)')), ...topApps.map(a => E('div', { class: 'nfm-host' }, [ E('span', {}, a[0]), E('b', {}, fmtBytes(a[1])) ])));
				if (sig.length) {
					const last = sig[sig.length - 1], avg = Math.round(sig.reduce((s, v) => s + v, 0) / sig.length);
					kids.push(E('div', { class: 'nfm-k', style: 'margin:12px 0 6px' }, 'Wi‑Fi'), E('div', { class: 'nfm-host' }, [ E('span', {}, _('Сигнал сейчас')), E('b', {}, last + _(' дБм')) ]), E('div', { class: 'nfm-host' }, [ E('span', {}, _('Средний за период')), E('b', {}, avg + _(' дБм')) ]));
				}
				if (evs.length) kids.push(E('div', { class: 'nfm-k', style: 'margin:12px 0 6px' }, _('Подключения и отключения')), ...evs.map(x => E('div', { class: 'nfm-host' }, [ E('span', {}, x[2] === 'join' ? _('подключился') : _('отключился')), E('small', {}, fmtTs(x[0])) ])));
				if (first && first[2]) kids.push(E('div', { class: 'nfm-note-s', style: 'margin-top:12px' }, _('Впервые замечено: ') + fmtTs(first[2])));
				body.replaceChildren(...kids);
			});
		}

		/* ---------- что грузит канал ---------- */
		function ipLabel(ip) {
			const map = monitorBuildIpMacMap(hints, S.devs && S.devs.neigh, S.wifi, S.devs && S.devs.leases);
			const mac = map[normalizeMonitorIp(ip)], h = mac ? hints[mac] || hints[mac.toLowerCase()] || {} : {};
			return names[ip] || h.name || ip;
		}

		function renderDns() {
			const d = S.dns;
			if (!d) { dnsBox.replaceChildren(E('div', { class: 'nfm-empty' }, d === false ? MISSING : _('Собираю данные…'))); return; }
			if (!d.enabled) { dnsBox.replaceChildren(E('div', { class: 'nfm-empty' }, _('Журнал DNS-запросов выключен. Включить: uci set dhcp.@dnsmasq[0].logqueries=1; uci commit dhcp; /etc/init.d/dnsmasq restart'))); return; }
			const list = (title, rows, nm) => E('div', {}, [ E('div', { class: 'nfm-k', style: 'margin-bottom:6px' }, title) ].concat(rows.length ? rows.slice(0, 8).map(x => E('div', { class: 'nfm-host' }, [ E('span', {}, nm ? nm(x[0]) : x[0]), E('b', {}, String(x[1])) ])) : [ E('div', { class: 'nfm-empty' }, _('Пока пусто')) ]));
			const who = ip => names[ip] || ip;
			dnsBox.replaceChildren(
				E('div', { class: 'nfm-note-s', style: 'grid-column:1/-1' }, _('Запросов в журнале: ') + d.total + _(', не нашлось имён: ') + d.nx + (d.types && d.types.length ? ' · ' + d.types.slice(0, 4).map(x => x[0] + ' ' + x[1]).join(', ') : '')),
				list(_('Куда чаще обращаются'), d.sites || []), list(_('Кто спрашивает'), d.clients || [], who), list(_('Не нашлось (NXDOMAIN)'), d.nxd || []));
		}

		function renderChannel() {
			const c = S.chan;
			if (!c) { chanBox.replaceChildren(E('div', { class: 'nfm-empty' }, c === false ? MISSING : _('Собираю данные…'))); return; }
			const fresh = c.now - c.ts <= 60;
			const srcs = Array.from(new Set((c.svc || []).map(r => r[0])));
			const want = S.chanDev || '';
			chanSel.replaceChildren(E('option', { value: '' }, _('Все устройства')), ...srcs.map(ip => E('option', { value: ip }, ipLabel(ip))));
			chanSel.value = srcs.includes(want) ? want : '';
			if (!srcs.includes(want)) S.chanDev = '';
			if (!fresh) { chanBox.replaceChildren(E('div', { class: 'nfm-empty' }, _('Нет свежих данных. Нужен включённый учёт байтов в conntrack (см. подсказку выше) и работающий сборщик.'))); return; }

			const sel = S.chanDev || '';
			const svc = {}, dst = {};
			for (const [ ip, proto, port, d, u ] of c.svc || []) {
				if (sel && ip !== sel) continue;
				const k = portLabel(proto, port), e = svc[k] || (svc[k] = { k, d: 0, u: 0 });
				e.d += trafficBytes(d); e.u += trafficBytes(u);
			}
			for (const [ ip, host, d, u ] of c.dst || []) {
				if (sel && ip !== sel) continue;
				const e = dst[host] || (dst[host] = { k: host, d: 0, u: 0 });
				e.d += trafficBytes(d); e.u += trafficBytes(u);
			}
			const list = (obj, what) => {
				const rows = Object.values(obj).filter(r => r.d + r.u > 0).sort((a, b) => (b.d + b.u) - (a.d + a.u)).slice(0, 8);
				const mx = rows.length ? rows[0].d + rows[0].u : 1;
				return E('div', {}, [ E('h4', {}, what), E('div', { class: 'nfm-lst' }, rows.length ? rows.map(r => E('div', { class: 'nfm-li' }, [
					E('span', { class: 'nm' }, r.k), E('span', { class: 'v' }, '↓ ' + rateText(r.d)), E('span', { class: 'v' }, '↑ ' + rateText(r.u)),
					E('div', { class: 'nfm-bar nfm-bar-sm bar' }, E('div', { class: 'nfm-bar-fill c-down', style: `width:${100 * (r.d + r.u) / mx}%` })) ]))
					: [ E('div', { class: 'nfm-empty' }, _('Сейчас нет заметного трафика')) ]) ]);
			};
			chanBox.replaceChildren(list(svc, _('По службам и портам')), list(dst, _('По адресам в интернете')));
		}

		/* ---------- хранение истории и износ флеш-памяти ---------- */
		function renderFlash() {
			const i = (S.hist && S.hist.info) || (S.jrn && S.jrn.info) || (S.spd && S.spd.info) || null;
			if (!i) { flashBox.replaceChildren(E('div', { class: 'nfm-empty' }, _('Загружаю…'))); return; }
			const hrs = +i.persist_hours || 6, kb = +i.persist_kb || 0;
			const rows = [
				[ _('Графики и события'), _('в памяти роутера (/tmp), на флеш-память не пишутся') ],
				[ _('Журнал обрывов и перезагрузок'), i.journal === '1' ? _('на флеш, одна короткая запись на событие, не больше 200 строк') : _('выключен') ],
				[ _('Сохранение между перезагрузками'), i.persist === '1' ? _('в %s раз в %s ч').format(i.persist_dir, hrs) + (kb ? _(', до %s КБ за раз').format(nf0.format(kb)) : '') + _(', неизменённые файлы пропускаются') : _('выключено, история обнуляется при перезагрузке') ]
			];
			const est = i.persist === '1' && kb ? kb * 24 / hrs : 0;
			flashBox.replaceChildren(
				...(i.persist_error === '1' ? [ E('div', { class: 'nfm-hint', style: 'border-color:#e5484d' }, [
					E('b', { class: 'nfm-warn' }, _('Не удалось сохранить историю. ')),
					_('Проверьте, подключён ли накопитель, существует ли папка и есть ли права на запись. После исправления сборщик повторит сохранение автоматически.')
				]) ] : []),
				...(i.persist_blocked === '1' ? [ E('div', { class: 'nfm-hint', style: 'border-color:#e5484d' }, [ E('b', { class: 'nfm-warn' }, _('Запись заблокирована. ')),
					_('Папка %s находится на встроенной флеш-памяти роутера, её нельзя изнашивать. Укажите папку на USB или SD-карте. Если это eMMC, SSD или SD-карта, которую можно писать, поставьте «Разрешить сохранение на встроенный накопитель» в 1.').format(i.persist_dir) ]) ] : []),
				E('div', { class: 'nfm-lst' }, rows.map(([ a, b ]) => E('div', {}, [ E('b', {}, a), E('div', { class: 'nfm-note-s' }, b) ]))),
				E('div', { class: 'nfm-note-s', style: 'margin-top:10px' }, est
					? _('Оценка записи на накопитель: около %s %s в сутки.').format(nf0.format(est / 1024 > 1 ? est / 1024 : est), est / 1024 > 1 ? _('МБ') : _('КБ'))
					: _('Запись на накопитель не ведётся, износ флеш-памяти минимален. Чтобы переживать перезагрузки, укажите папку на USB/SD в настройках ниже.')));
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

		function seriesMax() {
			let m = 0;
			for (const v of S.temp) if (v != null && v > m) m = v;
			return { left: 100, right: m > 90 ? Math.ceil(m / 20) * 20 : 100 };
		}

		function netMaxOf(h) {
			let m = 0;
			for (const v of h.rx.concat(h.tx)) if (v != null && v > m) m = v;
			return niceCeil(Math.max(m, 12500));  /* at least 100 kbit/s */
		}

		function groupedProcs() {
			const full = S.full;
			if (!full) return [];
			const map = {};
			for (const p of full.procs) {
				const g = groupOf(p[1]);
				const e = map[g.label] || (map[g.label] = { label: g.label, cls: g.cls, n: 0, rss: 0, cpu: 0, names: {} });
				e.n++; e.rss += p[2]; e.cpu += S.procRate[p[0]] || 0; e.names[p[1]] = 1;
			}
			return Object.values(map).filter(e => e.rss > 0 || e.cpu > 0);
		}

		function pickIface(d) {
			const names = d.net.map(n => n[0]);
			if (S.iface && names.includes(S.iface)) return S.iface;
			if (wanDev && names.includes(wanDev)) return (S.iface = wanDev);
			const prefer = names.find(n => /^(wan|eth1|pppoe|usb|lte|wwan)/.test(n)) || names.find(n => /^eth/.test(n)) || names[0];
			return (S.iface = prefer);
		}

		function ifaceTitle(n) {
			const r = devRole[n];
			const kind = /^br-|^lan/.test(n) ? _('LAN-мост') : /^(wlan|phy)/.test(n) ? 'Wi-Fi' : null;
			return [ n, r ? r.toUpperCase() : kind ];
		}

		const SECBIN = '/usr/libexec/nightfall-sec';
		const isExternalIp = ip => !/^(10\.|127\.|0\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|(fe[89ab]|f[cd])[0-9a-f]*:|::1?$)/i.test(ip) && /^[0-9a-f:.]+$/i.test(ip);
		const secAct = (args, msg) => fs.exec(SECBIN, args).then(r => { let j = null; try { j = JSON.parse(r.stdout); } catch (e) { /* ignore */ } if (!j || !j.ok) window.alert(trSec((j && j.error) || '') || _('Не получилось.'));
			S.at.sec = 0; S.at.bans = 0; })
			.catch(() => window.alert(_('Не получилось выполнить команду на роутере.')));
		const banBtn = ip => isExternalIp(ip) ? E('button', { type: 'button', class: 'nfm-btn', title: _('Роутер перестанет принимать пакеты с этого адреса на 24 часа (до перезагрузки роутера)'),
			click: () => { if (window.confirm(_('Закрыть адрес %s для роутера на 24 часа?').format(ip))) secAct([ 'ban', ip, '24' ]); } }, _('Закрыть на 24 ч')) : '';
		const RISKY = { 21: _('FTP без шифрования'), 23: _('Telnet без шифрования'), 445: 'SMB', 139: 'SMB', 3389: _('удалённый рабочий стол'), 5900: 'VNC' };
		function renderSec() {
			const R = S.sec;
			if (R === undefined) return;
			if (!R || !R.ok) {
				secVerdict.className = 'nfm-hint'; secVerdict.textContent = R === false ? MISSING : _('Не удалось получить данные') + (S.secErr ? ' (' + S.secErr + ')' : '') + _('. Если там «Permission denied» или «Access denied», выйдите из LuCI и войдите снова (нужны новые права).');
				return;
			}
			const lg = R.logins || {}, fw = R.fw || {}, ports = R.ports || [], nd = R.newdev || [];
			const fails = (lg.failed_ssh || 0) + (lg.failed_luci || 0);
			const open = ports.filter(p => p[2] === 'all');
			const week = nd.filter(d => R.now - d[2] <= 604800);
			const reds = fw.redirects || [];
			T.sFail.textContent = String(fails); T.sNew.textContent = String(week.length);
			T.sOpen.textContent = String(open.length); T.sFw.textContent = String(reds.length);
			const wanClosed = fw.wan_input === 'REJECT' || fw.wan_input === 'DROP';
			const risky = open.filter(p => RISKY[p[1]]);
			let msg, cls = 'ok';
			if (risky.length) { msg = _('Внимание: открыт порт ') + risky.map(p => p[1] + ' (' + RISKY[p[1]] + ')').join(', ') + _('. Если он не нужен, выключите службу.'); cls = 'bad'; }
			else if (fails >= 20) { msg = _('В журнале много неудачных входов (') + fails + _('). Если SSH или LuCI доступны из интернета, закройте их или смените пароль.'); cls = 'warn'; }
			else if (!wanClosed && fw.wan_input) { msg = _('Входящие соединения из интернета на роутер разрешены (политика «') + fw.wan_input + _('»). Обычно здесь должно быть «REJECT».'); cls = 'warn'; }
			else if (reds.length) { msg = _('Из интернета проброшено портов: ') + reds.length + _('. Проверьте, что они нужны.'); cls = 'warn'; }
			else msg = _('Явных проблем не видно: входящие из интернета закрыты') + (fw.wan_input ? ' (' + fw.wan_input + ')' : '') + _(', проброшенных портов нет.');
			const chk = R.checks || [], badChk = chk.filter(c => c[0] === 'bad');
			if (badChk.length && cls === 'ok') { msg = _('Есть что исправить: ') + trSec(badChk[0][1]); cls = 'bad'; }
			secVerdict.className = 'nfm-hint sec-' + cls; secVerdict.textContent = msg;
			secChecks.replaceChildren(...(chk.length ? chk.map(c => E('div', { class: 'nfm-ev-i nt ' + ({ bad: 'crit', warn: 'warn', ok: 'info' })[c[0]] }, [ E('i'), E('span', {}, trSec(c[1])) ])) : [ E('div', { class: 'nfm-empty' }, _('Нет данных: обновите тему на роутере.')) ]));

			const ago = fmtSyslogDay;
			secLogins.replaceChildren(
				E('div', { class: 'nfm-s' }, _('Неудачных попыток в журнале: SSH ') + (lg.failed_ssh || 0) + ', LuCI ' + (lg.failed_luci || 0) + _('. Журнал роутера хранит только последние события с момента загрузки.')),
				(lg.top || []).length ? E('div', { style: 'margin:10px 0' }, [ E('div', { class: 'nfm-k' }, _('Чаще всего ломятся с адресов')), ...(lg.top || []).map(x => E('div', { class: 'nfm-host' }, [ E('span', {}, x[0]), E('span', { style: 'display:flex;gap:10px;align-items:center' }, [ E('b', {}, String(x[1])), banBtn(x[0]) ]) ])) ]) : '',
				E('div', { class: 'nfm-evlist', style: 'margin-top:8px' }, (lg.recent || []).length ? (lg.recent || []).map(x => E('div', { class: 'nfm-ev-i ' + (x[2] ? 'info' : 'warn') }, [ E('i'), E('time', {}, ago(x[0])),
					E('span', {}, (x[1] === 'ssh' ? 'SSH' : 'LuCI') + (x[2] ? _(': вход ') : _(': неудачная попытка ')) + x[3] + _(' с ') + x[4]) ])) : [ E('div', { class: 'nfm-empty' }, _('Попыток входа в журнале нет.')) ]));
			secPorts.replaceChildren(
				E('div', { class: 'nfm-note-s', style: 'margin-bottom:8px' }, _('Порты, которые слушает сам роутер. «Для сети» — доступен с других устройств; из интернета его закрывает межсетевой экран') + (fw.wan_input ? _(' (входящее на WAN: ') + fw.wan_input + ')' : '') + '.'),
				E('table', { class: 'nfm-table nfm-ports-table' }, [ E('thead', {}, E('tr', {}, [ E('th', {}, _('Порт')), E('th', {}, _('Программа')), E('th', {}, _('Кто может подключиться')) ])),
					E('tbody', {}, ports.map(p => E('tr', {}, [ E('td', { 'data-l': _('Порт') }, p[0].toUpperCase() + ' ' + p[1]), E('td', { 'data-l': _('Программа') }, p[3] === '-' ? E('i', {}, _('не определена')) : p[3]),
						E('td', { 'data-l': _('Доступ') }, [ p[2] === 'all' ? _('для сети') : _('только сам роутер'), RISKY[p[1]] ? E('span', { class: 'nfm-chip', style: 'margin-left:6px' }, RISKY[p[1]]) : '' ]) ]))) ]),
				reds.length ? E('div', { style: 'margin-top:12px' }, [ E('div', { class: 'nfm-k' }, _('Проброс портов из интернета')), ...reds.map(x => E('div', { class: 'nfm-host' }, [ E('span', {}, (x[0] || _('без имени')) + ': ' + (x[1] || 'tcp').toUpperCase() + ' ' + x[2] + ' → ' + x[3] + ':' + (x[4] || x[2])) ])) ]) : '');
			secDev.replaceChildren(...(nd.length ? nd.map(d => E('div', { class: 'nfm-host' }, [ E('span', {}, [ d[1] || _('без имени'), E('small', {}, d[0]) ]), E('b', {}, d[2] ? fmtTs(d[2]) : '') ])) : [ E('div', { class: 'nfm-empty' }, _('Сборщик ещё не видел новых устройств.')) ]));
			const BN = S.bans;
			secBans.replaceChildren(...(BN && BN.ok && (BN.bans || []).length ? [ E('div', { class: 'nfm-note-s', style: 'margin-bottom:8px' }, _('Эти адреса не могут обращаться к самому роутеру. Закрытие снимается само по сроку или после перезагрузки роутера.')),
				...BN.bans.map(b => E('div', { class: 'nfm-host' }, [ E('span', {}, b[0]), E('span', { style: 'display:flex;gap:10px;align-items:center' }, [ E('small', {}, b[1] ? _('осталось ') + b[1] : ''), E('button', { type: 'button', class: 'nfm-btn', click: () => secAct([ 'unban', b[0] ]) }, _('Открыть')) ]) ])) ]
				: [ E('div', { class: 'nfm-empty' }, BN === undefined ? _('Проверяю…') : _('Закрытых адресов нет. Закрыть адрес можно кнопкой рядом с нарушителем в «Попытках входа».')) ]));
			const U = S.secu;
			if (U && U.ok) {
				const th = U.theme || {};
				secUpd.replaceChildren(
					E('div', { class: 'nfm-host' }, [ E('span', {}, 'Nightfall'), E('b', {}, th.installed ? 'v' + th.installed : '–') ]),
					th.latest ? E('div', { class: 'nfm-s' }, th.new ? [ _('Вышла новая версия v') + th.latest + _('. Обновить: команда /update в Telegram-боте или установщик в терминале роутера (install-update.sh --list покажет версии).') ] : _('Установлена последняя версия.')) : E('div', { class: 'nfm-s' }, _('Не удалось проверить новую версию (нет связи с GitHub).')),
					E('div', { class: 'nfm-host' }, [ E('span', {}, 'OpenWrt'), E('b', {}, U.openwrt || '–') ]),
					E('div', { class: 'nfm-host' }, [ E('span', {}, _('Ядро')), E('b', {}, U.kernel || '–') ]),
					E('div', { class: 'nfm-note-s', style: 'margin-top:8px' }, _('Обновления пакетов и прошивки проверяйте в «Система → Программное обеспечение» и «Система → Резервное копирование / обновление».')));
			} else secUpd.replaceChildren(E('div', { class: 'nfm-empty' }, U === undefined ? _('Проверяю…') : _('Не удалось получить данные.')));
		}
		/* «Устройства»: карточка «Доступ в интернет» (блокировка, лимиты, расписание, группы) — та же, что на «Обзоре» */
		let blk = null, blkTried = false;
		function renderDevBlock() {
			if (blk || blkTried) return;
			blkTried = true;
			const holder = E('div', { class: 'nfm-grid' });
			devsTab.insertBefore(holder, devsTab.firstChild);
			L.require('nightfall-overview').then(m => {
				if (!m || typeof m.blockCard !== 'function') throw new Error(_('нет'));
				blk = m.blockCard(); holder.appendChild(blk.el); blk.start();
			}).catch(() => { holder.appendChild(card(_('Доступ в интернет'), E('div', { class: 'nfm-empty' }, _('Блокировка и расписание доступны на странице «Обзор» (Статус → Обзор), карточка «Доступ в интернет».')))); });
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

			/* cards */
			const cn = d.cpu.length - 1;
			const c = S.cpuNow;
			rCpu.set(c ? c.pct : 0, c ? nf0.format(c.pct) + '%' : '–');
			T.cpuCores.textContent = _('%s %s').format(cn, cn === 1 ? _('ядро') : (cn < 5 ? _('ядра') : _('ядер')));
			T.cpuLoad.textContent = _('нагрузка ') + d.load.map(v => nf2.format(v)).join(' · ');

			const fan = pickFan(d.fans);
			fanLegend.hidden = !fan;
			if (fan && fanLegend.lastChild)
				fanLegend.lastChild.nodeValue = ' ' + FAN_LABEL + ': ' + nf0.format(fan.percent) + '% (' + nf0.format(fan.pwm) + '/' + nf0.format(fan.max) + ')';

			const tp = S.temps;
			if (tp.main != null) {
				const cls = tp.main >= 85 ? 'hot' : tp.main >= 70 ? 'warn' : '';
				rTemp.set(tp.main, nf0.format(tp.main) + '°');
				rTemp.el.querySelector('.nfm-ring-fg').setAttribute('class', 'nfm-ring-fg c-temp ' + cls);
				T.tempMain.textContent = _('процессор ') + fmtTemp(tp.main);
				T.tempSub.textContent = tp.wifi.length ? 'Wi-Fi ' + tp.wifi.map(v => nf0.format(v) + '°').join(' / ') : _('датчики Wi-Fi не найдены');
			} else {
				rTemp.set(0, '–');
				T.tempMain.textContent = _('нет датчика');
				T.tempSub.textContent = _('система не сообщает температуру');
			}

			const m = d.mem, used = m.total - m.avail;
			rMem.set(100 * used / m.total, nf0.format(100 * used / m.total) + '%');
			T.memMain.textContent = _('%s из %s').format(fmtMB(used), fmtMB(m.total));
			T.memSub.textContent = _('кеш %s · /tmp %s').format(fmtMB(m.cached + m.buffers), d.tmp ? fmtMB(d.tmp[1]) : '–');

			if (d.flash) {
				rFlash.set(100 * d.flash[1] / d.flash[0], nf0.format(100 * d.flash[1] / d.flash[0]) + '%');
				T.flashMain.textContent = _('%s из %s').format(fmtMB(d.flash[1]), fmtMB(d.flash[0]));
				T.flashSub.textContent = _('Свободно: %s').format(fmtMB(d.flash[0] - d.flash[1]));
				T.flashTotal.textContent = fmtMB(d.flash[0]);
				T.flashFree.textContent = fmtMB(d.flash[0] - d.flash[1]);
			}

			/* charts */
			const dataMain = { cpu: S.cpu, mem: S.mem, temp: S.temp, fan: S.fan };
			mainChart.update(S.times, dataMain, seriesMax());

			/* cores */
			while (coreRefs.length < S.cores.length) {
				const i = coreRefs.length;
				const fill = E('div', { class: 'nfm-bar-fill c-cpu' }), val = E('b', {}, '–');
				coresBox.appendChild(E('div', { class: 'nfm-core' }, [
					E('div', { class: 'nfm-core-h' }, [ E('span', {}, _('Ядро %s').format(i + 1)), val ]), E('div', { class: 'nfm-bar' }, fill) ]));
				coreRefs.push({ fill, val });
			}
			S.cores.forEach((v, i) => {
				if (!v) return;
				coreRefs[i].fill.style.width = Math.max(0, Math.min(100, v.pct)) + '%';
				coreRefs[i].val.textContent = nf0.format(v.pct) + '%';
			});
			if (c) {
				tileRefs.apps.textContent = nf0.format(c.apps) + '%';
				tileRefs.sys.textContent = nf0.format(c.sys) + '%';
				tileRefs.irq.textContent = nf1.format(c.irq) + '%';
				tileRefs.io.textContent = nf1.format(c.io) + '%';
			}

			/* network */
			const ifn = pickIface(d);
			T.netIface.textContent = ifn || '–';
			const rt = (S.rates || {})[ifn] || { rx: 0, tx: 0 };
			const cur = d.net.find(n => n[0] === ifn);
			const h = S.net[ifn] || { rx: [], tx: [] };
			const hm = netMaxOf(h);
			netMini.update(S.times, h, { left: hm });
			sparkDown.update(S.times, h.rx, hm); sparkUp.update(S.times, h.tx, hm);
			const dr = fmtRate(rt.rx), ur = fmtRate(rt.tx);
			T.dlN.textContent = dr[0]; T.dlU.textContent = dr[1]; T.ulN.textContent = ur[0]; T.ulU.textContent = ur[1];
			T.ctMini.textContent = _('%s%s').format(nf0.format(d.ct[0]), d.ct[1] ? _(' из ') + nf0.format(d.ct[1]) : '');
			if (S.tab === 'overview') renderTop3();
			updVerdict();

			if (S.tab === 'net') {
				T.nDlN.textContent = dr[0]; T.nDlU.textContent = dr[1]; T.nUlN.textContent = ur[0]; T.nUlU.textContent = ur[1];
				T.nDlTot.textContent = cur ? fmtBytes(cur[1]) : '–'; T.nUlTot.textContent = cur ? fmtBytes(cur[5]) : '–';
				T.ctN.textContent = nf0.format(d.ct[0]); T.ctMax.textContent = d.ct[1] ? _('из ') + nf0.format(d.ct[1]) : '';
				T.ctBar.style.width = d.ct[1] ? Math.min(100, 100 * d.ct[0] / d.ct[1]) + '%' : '0';
				const pr = S.full ? S.full.ctp : null;
				T.ctProto.textContent = pr ? _('TCP %s · UDP %s · прочие %s').format(nf0.format(pr[0]), nf0.format(pr[1]), nf0.format(pr[2])) : _('подробности недоступны');

				if (netSel.options.length !== d.net.length)
					netSel.replaceChildren(...d.net.map(n => { const o = ifaceTitle(n[0]); return E('option', { value: n[0] }, o[1] ? `${o[0]} (${o[1]})` : o[0]); }));
				netSel.value = ifn;
				netBig.update(S.times, h, { left: hm });

				ifBody.replaceChildren(...d.net.map(n => {
					const r = (S.rates || {})[n[0]] || { rx: 0, tx: 0 }, o = ifaceTitle(n[0]);
					return E('tr', {}, [ E('td', {}, [ n[0], o[1] ? E('span', { class: 'nfm-chip' }, o[1]) : '' ]),
						E('td', { class: 'r' }, rateText(r.rx)), E('td', { class: 'r' }, rateText(r.tx)),
						E('td', { class: 'r' }, fmtBytes(n[1])), E('td', { class: 'r' }, fmtBytes(n[5])),
						E('td', { class: 'r' }, nf0.format(n[3] + n[4] + n[7] + n[8])) ]);
				}));

				if (S.full && S.full.cth) {
					const top = S.full.cth, mx = top.length ? top[0][1] : 1;
					hostsBox.replaceChildren(...(top.length ? top.map(([ ip, n ]) => E('div', { class: 'nfm-host' }, [
						E('span', {}, [ names[ip] || ip, names[ip] ? E('small', {}, ip) : '' ]), E('b', {}, nf0.format(n)),
						E('div', { class: 'nfm-bar' }, E('div', { class: 'nfm-bar-fill c-cpu', style: `width:${100 * n / mx}%` })) ]))
						: [ E('div', { class: 'nfm-empty' }, _('Активных соединений нет')) ]));
				} else {
					hostsBox.replaceChildren(E('div', { class: 'nfm-empty' }, S.full ? _('Таблица соединений недоступна (нужен nf_conntrack).') : _('Собираю данные…')));
				}
			}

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

			/* overheating banner */
			const hot = hotInfo();
			hotBox.toggleAttribute('hidden', !hot || tempAlertOn());
			if (hot) {
				hotBox.classList.toggle('danger', hot.crit);
				hotBox.classList.toggle('warning', !hot.crit);
				hotBox.firstChild.textContent = hot.crit ? _('Критический перегрев процессора') : _('Процессор перегрет');
				hotBox.lastChild.textContent = _('Температура %s держится выше %s °C уже более %s мин. Проверьте вентиляцию и не накрывайте роутер.').format(fmtTemp(hot.temp), HOT_WARN, Math.max(1, Math.round(hot.dur / 60)));
			}

			renderClients();

			/* memory by program */
			if (S.full) {
				const f = S.full, g = groupedProcs().sort((a, b) => b.rss - a.rss);
				const top = g.slice(0, 6), rest = g.slice(6);
				const restRss = rest.reduce((s, e) => s + e.rss, 0);
				const sumRss = g.reduce((s, e) => s + e.rss, 0);
				const kernel = Math.max(0, f.mem.total - f.mem.free - sumRss);
				const items = top.map(e => ({ label: e.label, cls: e.cls, kb: e.rss }));
				if (restRss > 0) items.push({ label: _('Остальные программы'), cls: 'gx', kb: restRss });
				items.push({ label: _('Ядро, буферы и /tmp'), cls: 'hatch', kb: kernel });
				items.push({ label: _('Свободно'), cls: 'free', kb: f.mem.free });
				memStack.replaceChildren(...items.map(i => E('div', { class: 'nfm-seg ' + i.cls, title: `${i.label}: ${fmtMB(i.kb)}`, style: `flex:${i.kb} 1 0` })));
				memLegend.replaceChildren(...items.map(i => E('span', { class: 'nfm-leg' }, [
					E('i', { class: 'nfm-dot ' + (i.cls === 'hatch' || i.cls === 'free' ? '' : i.cls), style: i.cls === 'hatch' ? 'background:repeating-linear-gradient(135deg,var(--nfm-border) 0 2px,transparent 2px 4px);border:1px solid var(--nfm-border)'
						: i.cls === 'free' ? 'background:var(--nfm-card2);border:1px solid var(--nfm-border)' : '' }),
					`${i.label} · ${fmtMB(i.kb)}` ])));
			}

			if (S.tab === 'procs' && S.full) {
				let g = groupedProcs();
				if (S.filter) g = g.filter(e => e.label.toLowerCase().includes(S.filter) || Object.keys(e.names).some(n => n.toLowerCase().includes(S.filter)));
				g.sort((a, b) => S.sort === 'cpu' ? (b.cpu - a.cpu || b.rss - a.rss) : (b.rss - a.rss));
				procBody.replaceChildren(...g.map(e => E('tr', {}, [
					E('td', {}, [ E('i', { class: 'nfm-dot ' + e.cls, style: 'margin-right:8px;vertical-align:middle' }), e.label,
						Object.keys(e.names).length > 1 || Object.keys(e.names)[0] !== e.label ? E('span', { class: 'nfm-chip' }, Object.keys(e.names).slice(0, 3).join(', ') + (Object.keys(e.names).length > 3 ? '…' : '')) : '' ]),
					E('td', { class: 'r' }, String(e.n)), E('td', { class: 'r' }, nf1.format(e.cpu) + '%'), E('td', { class: 'r' }, fmtMB(e.rss)) ])));
			}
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
