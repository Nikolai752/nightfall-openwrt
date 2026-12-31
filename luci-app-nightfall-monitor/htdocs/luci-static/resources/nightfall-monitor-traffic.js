'use strict';
'require baseclass';

function normalizeMonitorIp(ip) {
	const value = String(ip || '').toLowerCase().split('%')[0];
	if (value.indexOf(':') < 0) return value;
	const halves = value.split('::');
	if (halves.length > 2) return value;
	const a = halves[0] ? halves[0].split(':') : [];
	const b = halves.length > 1 && halves[1] ? halves[1].split(':') : [];
	if (halves.length === 1 && a.length !== 8) return value;
	const mid = halves.length > 1 ? new Array(Math.max(0, 8 - a.length - b.length)).fill('0') : [];
	return a.concat(mid, b).map(g => g.padStart(4, '0')).join(':');
}

function monitorCustomDeviceName(mac) {
	try {
		const key = String(mac || '').toUpperCase();
		if (!key || typeof window === 'undefined' || !window.localStorage) return '';
		const names = JSON.parse(window.localStorage.getItem('nightfall-names-v1') || '{}');
		return names && typeof names[key] === 'string' ? names[key].trim() : '';
	} catch (e) { return ''; }
}

function monitorDhcpNameConflicts(name, mac, leases) {
	const key = String(name || '').trim().toLowerCase().replace(/\.lan$/i, ''), owner = String(mac || '').toUpperCase();
	if (!key) return false;
	return (leases || []).some(row => String(row && row[2] || '').trim().toLowerCase().replace(/\.lan$/i, '') === key
		&& String(row && row[1] || '').toUpperCase() !== owner);
}

function trafficBytes(value) {
	const n = Number(value);
	return Number.isFinite(n) && n > 0 ? n : 0;
}

// Категории трафика: только классификация уже распознанных имён, без догадок по IP.
const APP_TRAFFIC_CATEGORIES = {
	'Ассистент': 'Удалённый доступ', 'AnyDesk': 'Удалённый доступ', 'RustDesk': 'Удалённый доступ',
	'TeamViewer': 'Удалённый доступ', 'Splashtop': 'Удалённый доступ', 'Chrome Remote Desktop': 'Удалённый доступ',
	'YouTube': 'Видео и развлечения', 'Netflix': 'Видео и развлечения', 'Twitch': 'Видео и развлечения',
	'Spotify': 'Видео и развлечения', 'Кинопоиск': 'Видео и развлечения', 'Яндекс Музыка': 'Видео и развлечения', 'Яндекс · стриминг': 'Видео и развлечения', 'RuTube': 'Видео и развлечения', 'VK Видео': 'Видео и развлечения',
	'IVI': 'Видео и развлечения', 'Okko': 'Видео и развлечения', 'KION': 'Видео и развлечения',
	'PREMIER': 'Видео и развлечения', 'Start': 'Видео и развлечения', 'Wink': 'Видео и развлечения', 'Смотрим': 'Видео и развлечения', 'TVIP · Телевидение': 'Видео и развлечения', 'TVIP': 'Видео и развлечения',
	'Zoom': 'Мессенджеры и звонки', 'Telegram': 'Мессенджеры и звонки', 'WhatsApp': 'Мессенджеры и звонки',
	'Discord': 'Мессенджеры и звонки', 'MAX': 'Мессенджеры и звонки', 'Skype': 'Мессенджеры и звонки',
	'ВКонтакте': 'Социальные сети', 'Одноклассники': 'Социальные сети', 'Дзен': 'Социальные сети', 'Reddit': 'Социальные сети',
	'Pinterest': 'Социальные сети', 'LinkedIn': 'Социальные сети', 'Пикабу': 'Социальные сети',
	'Instagram': 'Социальные сети', 'Facebook': 'Социальные сети', 'TikTok': 'Социальные сети', 'X (Twitter)': 'Социальные сети',
	'Plati.Market': 'Магазины и маркетплейсы', 'DigiSeller': 'Магазины и маркетплейсы', 'Wildberries': 'Магазины и маркетплейсы', 'Wibes': 'Магазины и маркетплейсы', 'Ozon': 'Магазины и маркетплейсы', 'RuStore': 'Магазины приложений', 'Google Play': 'Магазины приложений',
	'Avito': 'Магазины и маркетплейсы', 'AliExpress': 'Магазины и маркетплейсы', 'Авто.ру': 'Магазины и маркетплейсы',
	'Т-Банк': 'Банки и платежи', 'Сбербанк': 'Банки и платежи', 'Сбер': 'Банки и платежи', 'Альфа-Банк': 'Банки и платежи', 'ВТБ': 'Банки и платежи', 'Госуслуги': 'Государственные сервисы',
	'Steam': 'Игры', 'Xbox': 'Игры', 'PlayStation': 'Игры', 'Riot Games': 'Игры', 'EA': 'Игры',
	'Roblox': 'Игры', 'Battle.net': 'Игры', 'Lesta': 'Игры', 'Playrix': 'Игры', 'Epic Games': 'Игры',
	'Rockstar Games': 'Игры', 'Outfit7': 'Игры', 'VK Play': 'Игры',
	'OpenAI': 'Поиск и сервисы', '2ГИС': 'Поиск и сервисы',
	'OneDrive': 'Облака и хранилища', 'Google Drive': 'Облака и хранилища', 'Google Photos': 'Облака и хранилища',
	'Dropbox': 'Облака и хранилища', 'Apple iCloud': 'Облака и хранилища',
	'Google Meet': 'Мессенджеры и звонки', 'Mail.ru': 'Почта и коммуникации',
	'Хабр': 'Разработка', 'Figma': 'Разработка', 'Canva': 'Другие приложения', 'Notion': 'Другие приложения',
	'Яндекс': 'Поиск и сервисы', 'Google': 'Поиск и сервисы', 'Microsoft': 'Системные службы',
	'Apple': 'Системные службы', 'Amazon': 'Облака и хранилища', 'GitHub': 'Разработка', 'NVIDIA': 'Системные службы',
	'Kaspersky': 'Безопасность', 'Cloudflare': 'Сеть и инфраструктура'
};
const APP_TRAFFIC_INFRA = /^(?:okcdn\.ru|cdn77\.org|akamai\.net|akamaiedge\.net|edgesuite\.net|akadns\.net|fastly\.net|fastly-edge\.com|gcdn\.co|b-cdn\.net|ecdnx\.com|cdn-vk\.ru)$/i;
const APP_TRAFFIC_ADS = /(?:doubleclick\.net|googlesyndication\.com|googletagservices\.com|2mdn\.net|app-measurement\.com|crashlytics\.com|app-analytics-services\.com|mediation\.goog|vk-analytics\.ru|uxfeedback\.ru)/i;
const APP_TRAFFIC_DNS = /^(?:dns\.google|resolver\.arpa|quad9\.net)$/i;
const APP_TRAFFIC_CERT = /^(?:lencr\.org|pki\.goog|digicert\.com)$/i;

function appTrafficCategory(name) {
	const m = /^Прочее(?: · (.+))?$/.exec(name || '');
	if (m) {
		const domain = m[1] || '';
		if (!domain || domain === 'Нет DNS-имени' || domain === 'Общий IP (CDN)' || domain === 'Несколько доменов') return 'Не определено';
		if (APP_TRAFFIC_ADS.test(domain)) return 'Реклама и аналитика';
		if (APP_TRAFFIC_DNS.test(domain)) return 'DNS и инфраструктура';
		if (APP_TRAFFIC_CERT.test(domain)) return 'Безопасность и сертификаты';
		if (/^(?:steamcommunity\.com|steamserver\.net|steamconnecttest\.com|gamepass\.com|xboxservices\.com|nvidiagrid\.net|giants-software\.com|farming-simulator\.com|geforce\.com)$/i.test(domain)) return 'Игры';
		if (/^(?:hicloud\.com|dbankcloud\.(?:ru|cn)|dbankcdn\.ru|icloud-content\.com)$/i.test(domain)) return 'Облака и хранилища';
		if (/^(?:windows\.com|windows\.net|live\.net|msn\.com|android\.com|miui\.com|xiaomi\.(?:com|net)|transsion-os\.com|transsion-message\.com|mediatek\.com|blackberry\.com)$/i.test(domain)) return 'Системные службы';
		if (/^(?:palmplaystore\.com|palm\.tech)$/i.test(domain)) return 'Магазины приложений';
		if (/^(?:sberbank\.ru|t-bank-app\.ru|tbank-app\.ru)$/i.test(domain)) return 'Банки и платежи';
		if (/^gosuslugi\.ru$/i.test(domain)) return 'Государственные сервисы';
		if (/^(?:magnit\.ru|5ka\.ru|x5\.ru|x5media\.ru)$/i.test(domain)) return 'Продукты и магазины';
		if (/^(?:snapchat\.com|sc-cdn\.net)$/i.test(domain)) return 'Социальные сети';
		if (/^tamtam\.chat$/i.test(domain)) return 'Мессенджеры и звонки';
		if (/^findmykids\.org$/i.test(domain)) return 'Семья и геолокация';
		if (/^revenuecat\.com$/i.test(domain)) return 'Платежи в приложениях';
		if (/^(?:apptracer\.ru|trace-flow\.ru|uxfeedback\.ru)$/i.test(domain)) return 'Реклама и аналитика';
		if (/^rtcdn\.ru$/i.test(domain)) return 'Видео и развлечения';
		if (APP_TRAFFIC_INFRA.test(domain)) return 'CDN и инфраструктура';
		if (domain === 'aaplimg.com' || /(?:^|\.)apple\.com$/i.test(domain)) return 'Системные службы';
		if (/^(?:windows\.com|windows\.net|live\.net|msn\.com)$/i.test(domain)) return 'Системные службы';
		return 'Не определено';
	}
	return (Object.prototype.hasOwnProperty.call(APP_TRAFFIC_CATEGORIES, name) && APP_TRAFFIC_CATEGORIES[name]) || 'Другие приложения';
}

function appTrafficDisplayName(name) {
	const m = /^Прочее(?: · (.+))?$/.exec(name || '');
	if (!m) return name ? _(name) : _('Неизвестное приложение');
	const domain = m[1] || '';
	return ({ 'Нет DNS-имени': _('IP без DNS-имени'), 'Общий IP (CDN)': _('Общий IP / CDN'), 'Несколько доменов': _('Несколько доменов') })[domain] || domain || _('IP без DNS-имени');
}

function sumMonitorAppTraffic(data, days, ip) {
	const apps = Object.create(null), categories = Object.create(null), routes = { VPN: 0, Direct: 0, Unknown: 0 }, devices = {};
	const selectedIps = new Set();
	if (ip && typeof ip.forEach === 'function') ip.forEach(x => selectedIps.add(normalizeMonitorIp(x)));
	else if (ip) selectedIps.add(normalizeMonitorIp(ip));
	const bytes = value => {
		const n = Number(value);
		return Number.isFinite(n) && n > 0 ? n : 0;
	};
	const add = (addr, name, route, down, up) => {
		route = [ 'VPN', 'Direct', 'Unknown' ].includes(route) ? route : 'Unknown';
		const d = bytes(down), u = bytes(up), total = d + u;
		if (selectedIps.size && !selectedIps.has(normalizeMonitorIp(addr))) return;
		const a = apps[name] || (apps[name] = { name, category: appTrafficCategory(name), down: 0, up: 0, total: 0, routes: {} });
		a.down += d; a.up += u; a.total += total; a.routes[route] = (a.routes[route] || 0) + total;
		const c = categories[a.category] || (categories[a.category] = { name: a.category, total: 0, apps: Object.create(null) });
		c.total += total; c.apps[name] = a;
		routes[route] += total;
		devices[addr] = (devices[addr] || 0) + total;
	};
	for (const r of data.day || []) add(r[0], r[1], r.length >= 5 ? r[2] : 'Unknown', r.length >= 5 ? r[3] : r[2], r.length >= 5 ? r[4] : r[3]);
	if (days > 1) {
		const today = String(data.today || '');
		const base = /^\d{8}$/.test(today) ? new Date(+today.slice(0, 4), +today.slice(4, 6) - 1, +today.slice(6, 8)) : new Date();
		base.setDate(base.getDate() - (days - 1));
		const from = base.getFullYear() * 10000 + (base.getMonth() + 1) * 100 + base.getDate();
		for (const r of data.hist || []) if (+r[0] >= from) add(r[1], r[2], r.length >= 6 ? r[3] : 'Unknown', r.length >= 6 ? r[4] : r[3], r.length >= 6 ? r[5] : r[4]);
	}
	return { apps: Object.values(apps).sort((a, b) => b.total - a.total), categories: Object.values(categories).sort((a, b) => b.total - a.total), routes, devices,
		total: routes.VPN + routes.Direct + routes.Unknown };
}


function sumMonitorDestinationTraffic(data, days, deviceIps) {
	const selected = new Set();
	if (deviceIps && typeof deviceIps.forEach === 'function') deviceIps.forEach(ip => selected.add(normalizeMonitorIp(ip)));
	else if (deviceIps) selected.add(normalizeMonitorIp(deviceIps));
	const rows = {};
	const add = (client, dst, route, down, up) => {
		if (selected.size && !selected.has(normalizeMonitorIp(client))) return;
		const ip = String(dst || '').toLowerCase();
		if (!ip) return;
		route = [ 'VPN', 'Direct', 'Unknown' ].includes(route) ? route : 'Unknown';
		const key = ip + '\u001f' + route;
		const row = rows[key] || (rows[key] = { ip, route, down: 0, up: 0, total: 0 });
		const d = Number(down), u = Number(up);
		row.down += Number.isFinite(d) && d > 0 ? d : 0;
		row.up += Number.isFinite(u) && u > 0 ? u : 0;
		row.total = row.down + row.up;
	};
	for (const r of data.ipday || []) add(r[0], r[1], r[2], r[3], r[4]);
	if (days > 1) {
		const today = String(data.today || '');
		const base = /^\d{8}$/.test(today) ? new Date(+today.slice(0, 4), +today.slice(4, 6) - 1, +today.slice(6, 8)) : new Date();
		base.setDate(base.getDate() - (days - 1));
		const from = base.getFullYear() * 10000 + (base.getMonth() + 1) * 100 + base.getDate();
		for (const r of data.iphist || []) if (+r[0] >= from) add(r[1], r[2], r[3], r[4], r[5]);
	}
	return Object.values(rows).sort((a, b) => b.total - a.total);
}

function sumMonitorDeviceApps(data, deviceIps, history, mac) {
	// IP-only app aggregates cannot be split between multiple owners.
	// Keep the legacy two-argument API for non-personal, IP-only summaries.
	const owners = new Map(), personal = !!mac && Array.isArray(history);
	const key = (day, ip) => day + '|' + normalizeMonitorIp(ip);
	if (personal) for (const row of history) {
		const k = key(row[0], row[1]), owner = String(row[4] || '?').toUpperCase();
		owners.set(k, owners.has(k) && owners.get(k) !== owner ? '?' : owner);
	}
	const ips = new Set();
	if (deviceIps && typeof deviceIps.forEach === 'function')
		deviceIps.forEach(ip => ips.add(normalizeMonitorIp(ip)));
	else if (Array.isArray(deviceIps))
		deviceIps.forEach(ip => ips.add(normalizeMonitorIp(ip)));
	const apps = {};
	const bytes = value => {
		const n = Number(value);
		return Number.isFinite(n) && n > 0 ? n : 0;
	};
	const add = (name, down, up) => {
		const total = bytes(down) + bytes(up);
		if (name && total > 0) apps[name] = (apps[name] || 0) + total;
	};
	/* apps.day: [ip, app, route, down, up] */
	for (const row of data && data.day || []) {
		if (!ips.has(normalizeMonitorIp(row[0]))) continue;
		if (row.length >= 5) add(row[1], row[3], row[4]);
		else add(row[1], row[2], row[3]);
	}
	/* apps.hist: [date, ip, app, route, down, up] */
	for (const row of data && data.hist || []) {
		if (personal ? owners.get(key(row[0], row[1])) !== String(mac).toUpperCase()
			: !ips.has(normalizeMonitorIp(row[1]))) continue;
		if (row.length >= 6) add(row[2], row[4], row[5]);
		else add(row[2], row[3], row[4]);
	}
	return Object.entries(apps).sort((a, b) => b[1] - a[1]);
}

function monitorBuildDhcpIdentity(leases) {
	const candidates = {}, names = {};
	for (const row of leases || []) {
		if (!Array.isArray(row) || row.length < 2) continue;
		const ip = normalizeMonitorIp(row[0]);
		const mac = String(row[1] || '').toUpperCase();
		if (!ip || !/^(?:[0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(mac)) continue;
		(candidates[ip] || (candidates[ip] = new Set())).add(mac);
		const name = String(row[2] || '').trim();
		if (name && name !== '*') (names[ip] || (names[ip] = new Set())).add(name);
	}
	const ipMac = {}, ipName = {}, ambiguous = {};
	for (const ip in candidates) {
		if (candidates[ip].size !== 1) { ambiguous[ip] = true; continue; }
		ipMac[ip] = Array.from(candidates[ip])[0];
		if (names[ip] && names[ip].size === 1) ipName[ip] = Array.from(names[ip])[0];
	}
	return { ipMac, ipName, ambiguous };
}

function monitorDeviceRowKey(ip, mac, isRouter) {
	const address = normalizeMonitorIp(ip);
	if (isRouter) return 'router';
	if (mac) return String(mac).toUpperCase();
	/* Do not collapse unrelated IPv6 clients into one synthetic device row. */
	return address.indexOf(':') >= 0 ? 'v6:' + address : address;
}

function monitorDeviceDisplayName(ip, mac, hints, leases, fallbackName) {
	const address = normalizeMonitorIp(ip), dhcp = monitorBuildDhcpIdentity(leases);
	const custom = monitorCustomDeviceName(mac);
	if (custom) return custom;
	if (dhcp.ipName[address]) return dhcp.ipName[address];
	/* Do not reuse a possibly stale host-hint name when this lease has no hostname. */
	if (dhcp.ipMac[address]) return ip;
	const key = String(mac || '').toUpperCase(), hint = key && (hints[key] || hints[key.toLowerCase()]);
	const fallback = hint && hint.name || fallbackName;
	return fallback && !monitorDhcpNameConflicts(fallback, key, leases) ? fallback : ip;
}

function monitorSharedNeighbourMacs(neighbours) {
	const ips = {};
	for (const row of neighbours || []) {
		const ip = normalizeMonitorIp(row && row[0]);
		const mac = String(row && row[1] || '').toUpperCase();
		if (!ip || !/^(?:[0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(mac) || ip.indexOf(':') >= 0) continue;
		(ips[mac] || (ips[mac] = new Set())).add(ip);
	}
	return new Set(Object.keys(ips).filter(mac => ips[mac].size > 1));
}

function monitorBuildIpMacMap(hints, neighbours, wifi, leases) {
	const dhcp = monitorBuildDhcpIdentity(leases), proxyMacs = monitorSharedNeighbourMacs(neighbours);
	const hintCandidates = {}, ipMac = {};
	/* Runtime DHCP leases are the authoritative IP -> endpoint MAC source.
	 * LuCI host hints can inherit a bridge/proxy neighbour MAC for many hosts. */
	for (const ip in dhcp.ipMac) ipMac[ip] = dhcp.ipMac[ip];

	for (const mac0 of Object.keys(hints || {})) {
		const mac = String(mac0).toUpperCase(), hint = hints[mac0] || {};
		if (!/^(?:[0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(mac) || proxyMacs.has(mac)) continue;
		for (const addr of (hint.ipaddrs || []).concat(hint.ip6addrs || [])) {
			const ip = normalizeMonitorIp(addr);
			if (!ip || dhcp.ipMac[ip] || dhcp.ambiguous[ip]) continue;
			(hintCandidates[ip] || (hintCandidates[ip] = new Set())).add(mac);
		}
	}
	/* Host hints are a fallback only when DHCP has no entry and the IP is not ambiguous. */
	for (const ip in hintCandidates)
		if (hintCandidates[ip].size === 1 && !dhcp.ambiguous[ip]) ipMac[ip] = Array.from(hintCandidates[ip])[0];

	for (const row of neighbours || []) {
		const ip = normalizeMonitorIp(row && row[0]), mac = String(row && row[1] || '').toUpperCase();
		if (!ip || !/^(?:[0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(mac) || ipMac[ip] || dhcp.ambiguous[ip]) continue;
		if (hintCandidates[ip] && hintCandidates[ip].size > 1) continue;
		/* A MAC repeated by multiple IPv4 neighbours is a shared next hop,
		 * not proof that those IP addresses belong to one endpoint. */
		if (proxyMacs.has(mac)) continue;
		ipMac[ip] = mac;
	}
	return ipMac;
}

function monitorIsInfrastructureName(name) {
	const value = String(name || '').trim().replace(/\.lan$/i, '');
	return /(?:^|[^a-z0-9])(?:router|gateway|repeater|extender|range[- _]?extender|mesh|bridge|access[- _]?point|wireless[- _]?ap|wifi[- _]?ap|ap)(?:$|[^a-z0-9])/i.test(value)
		|| /^re\d{3,5}$/i.test(value);
}

// The local AP sees the far side of a transparent WDS bridge as ordinary LAN
// neighbours. Group only bridge-port + FDB + LAN-neighbour evidence supplied by
// the read-only helper. Never feed these display rows back into accounting.
function monitorAddWdsRows(direct, inferred, snapshot, dhcp, endpointName) {
	const original = direct.concat(inferred);
	if (!snapshot || snapshot.ok !== true || !Array.isArray(snapshot.ports) || !Array.isArray(snapshot.members) ||
	    snapshot.ports.length > 32 || snapshot.members.length > 8192) return original;
	const macOf = m => /^(?:[\da-f]{2}:){5}[\da-f]{2}$/i.test(m || '') ? m.toUpperCase() : '';
	const ports = new Map(), peers = new Set(), active = new Set(direct.map(r => macOf(r.mac)));
	for (const p of snapshot.ports) {
		if (!Array.isArray(p) || p.length !== 4 || !/^[\w.:-]{1,15}$/.test(p[0]) ||
		    !/^\d+$/.test(String(p[0]).slice(String(p[1]).length + 4)) || !p[0].startsWith(p[1] + '.sta') || ports.has(p[0])) return original;
		// If nl80211 doesn't expose the peer MAC, a row explicitly from this
		// AP/VLAN is still a valid peer observation. Never guess from a name/OUI.
		const vifs = new Set(direct.filter(r => r.dev === p[0]).map(r => macOf(r.mac)).filter(Boolean));
		const reported = macOf(p[2]), peer = reported || (vifs.size === 1 ? [...vifs][0] : '');
		if ((reported && vifs.size && (!vifs.has(reported) || vifs.size !== 1)) || (peer && peers.has(peer))) return original;
		if (peer) peers.add(peer);
		const freq = Number(p[3]), band = freq >= 5925 ? '6g' : freq >= 4900 ? '5g' : freq >= 2400 && freq < 2500 ? '2g' : '';
		ports.set(p[0], { port: p[0], parent: p[1], peer, band, key: peer || 'WDS:' + p[0].toUpperCase(), clients: [] });
	}
	if (!ports.size) return original;
	const owners = new Map(), conflicts = new Set(), addresses = new Map(), badIp = new Set();
	for (const item of snapshot.members) {
		if (!Array.isArray(item)) continue;
		const [port, raw, ip, state] = item, mac = macOf(raw);
		if (!ports.has(port) || !mac || !ip || typeof ip !== 'string' || !/^[0-9a-f:.]+$/i.test(ip) ||
		    !/^(?:REACHABLE|DELAY|PROBE|STALE)$/.test(state) || peers.has(mac)) continue;
		const k = normalizeMonitorIp(ip);
		if (addresses.has(k) && addresses.get(k) !== mac) badIp.add(k);
		addresses.set(k, mac);
		if (dhcp.ambiguous[k] || (dhcp.ipMac[k] && dhcp.ipMac[k] !== mac)) { badIp.add(k); continue; }
		if (active.has(mac)) continue; // a fresh direct Wi-Fi association wins over learned FDB state after roaming
		if (!owners.has(mac)) owners.set(mac, { port, ips: new Map() });
		const o = owners.get(mac);
		if (o.port !== port) conflicts.add(mac);
		o.ips.set(k, { ip, state });
	}
	const nativeMacs = new Set();
	for (const [mac, owner] of owners) {
		if (conflicts.has(mac)) continue;
		const ips = [...owner.ips].filter(([k]) => !badIp.has(k)).map(([,v]) => v)
			.sort((a,b) => Number(a.ip.includes(':')) - Number(b.ip.includes(':')) ||
				Number(a.state === 'STALE') - Number(b.state === 'STALE') || a.ip.localeCompare(b.ip));
		if (!ips.length) continue;
		const p = ports.get(owner.port), primary = ips[0];
		nativeMacs.add(mac);
		p.clients.push({ mac, ip: primary.ip, wdsIps: ips.map(v => v.ip), wds: true, displayName: endpointName(mac) || primary.ip,
			ssid: _('За WDS-мостом'), band: 'proxy', proxy: true, upstream: p.key,
			proxyState: (ips.find(v => v.state !== 'STALE') || primary).state, signal:null, rx:null, tx:null, connected_time:null });
	}
	const roots = direct.filter(r => !peers.has(macOf(r.mac))), children = inferred.filter(r =>
		!nativeMacs.has(macOf(r.mac)) && !peers.has(macOf(r.mac)) && !peers.has(macOf(r.upstream)));
	for (const p of ports.values()) {
		const candidates = p.peer ? direct.filter(r => macOf(r.mac) === p.peer) : [];
		const actual = candidates.find(r => r.dev === p.port) || candidates.find(r => r.dev === p.parent);
		// Never use a candidate observed on another radio for signal, rate or band.
		const b = !p.band ? '' : p.band === '2g' ? _('2,4 ГГц') : p.band === '5g' ? _('5 ГГц') : _('6 ГГц');
		const root = Object.assign({}, actual || {}, { mac:p.peer, wdsKey:p.key, wdsPort:p.port, wds:true, proxyStation:true,
			dev:p.port, displayName:(p.peer && monitorCustomDeviceName(p.peer)) || 'WDS · ' + p.port,
			band:b || (actual && actual.band) || '', wdsBand:p.band });
		roots.push(root);
		p.clients.sort((a,b) => a.ip.localeCompare(b.ip, undefined, { numeric:true }));
		children.push(...p.clients);
	}
	return roots.concat(children);
}

function monitorBuildWifiDisplayRows(wifi, hints, neighbours, leases, wds) {
	const direct = (wifi || []).map(row => Object.assign({}, row));
	const directMacs = new Set(direct.map(row => String(row.mac || '').toUpperCase()).filter(Boolean));
	const identities = monitorBuildIpMacMap(hints, neighbours, direct, leases);
	const dhcp = monitorBuildDhcpIdentity(leases);
	const dhcpNameByMac = {};
	for (const ip of Object.keys(dhcp.ipMac))
		if (dhcp.ipName[ip]) dhcpNameByMac[dhcp.ipMac[ip]] = dhcp.ipName[ip];
	const neighbourByIp = new Map();
	for (const row of neighbours || []) {
		const ip = normalizeMonitorIp(row && row[0]), mac = String(row && row[1] || '').toUpperCase();
		if (/^(FAILED|INCOMPLETE)$/i.test(row && row[2])) continue;
		if (ip && mac) neighbourByIp.set(ip, { mac, state: String(row[2] || '').toUpperCase() });
	}
	const byUpstream = {}, management = {}, infrastructureNames = {}, bridgeMacs = new Set();
	const hintName = mac => {
		const h = hints[mac] || hints[String(mac || '').toLowerCase()] || {};
		const name = String(h.name || '').trim();
		return monitorCustomDeviceName(mac) || (monitorDhcpNameConflicts(name, mac, leases) ? '' : name);
	};
	const endpointName = mac => dhcpNameByMac[mac] || hintName(mac);
	for (const ip of Object.keys(identities)) {
		const upstream = neighbourByIp.get(ip), endpoint = identities[ip];
		if (!upstream || !directMacs.has(upstream.mac) || upstream.mac === endpoint || directMacs.has(endpoint)) continue;
		bridgeMacs.add(upstream.mac);
		const name = dhcp.ipName[ip] || endpointName(endpoint);
		if (monitorIsInfrastructureName(name)) {
			management[upstream.mac] = { ip, managementMac: endpoint };
			infrastructureNames[upstream.mac] = name.replace(/\.lan$/i, '');
			continue;
		}
		const rows = byUpstream[upstream.mac] || (byUpstream[upstream.mac] = {});
		if (rows[endpoint] && rows[endpoint].ip.indexOf(':') < 0) continue;
		rows[endpoint] = { mac: endpoint, ip, upstream: upstream.mac, state: upstream.state };
	}
	const enriched = direct.map(row => {
		const mac = String(row.mac || '').toUpperCase(), bridge = bridgeMacs.has(mac);
		return Object.assign({}, row, management[mac], {
			proxyStation: bridge,
			displayName: infrastructureNames[mac] || (bridge ? '' : endpointName(mac))
		});
	});
	const inferred = [];
	for (const upstream of Object.keys(byUpstream)) {
		for (const row of Object.values(byUpstream[upstream])) inferred.push({
			mac: row.mac, ip: row.ip, displayName: monitorCustomDeviceName(row.mac) || dhcp.ipName[row.ip] || row.ip, ssid: _('За ретранслятором'), band: 'proxy', proxy: true,
			upstream: row.upstream, proxyState: row.state, signal: null, rx: null, tx: null,
			connected_time: null
		});
	}
	return monitorAddWdsRows(enriched, inferred, wds, dhcp, endpointName);
}

function sumMonitorAppDeviceTraffic(data, fromDate, hints, neighbours, wifi, routerIps, leases) {
	/* Backward compatibility: older callers passed routerIps as argument four. */
	if (neighbours && typeof neighbours.has === 'function' && !Array.isArray(neighbours)) {
		routerIps = neighbours; neighbours = []; wifi = []; leases = [];
	}
	const ipMac = monitorBuildIpMacMap(hints, neighbours, wifi, leases), totals = {};
	const add = (ip, down, up) => {
		const norm = normalizeMonitorIp(ip);
		const mac = ipMac[norm] || '';
		const key = routerIps && routerIps.has && routerIps.has(ip) ? 'router' : mac || 'ip:' + norm;
		const row = totals[key] || (totals[key] = { key, mac, ip, total: 0 });
		row.total += trafficBytes(down) + trafficBytes(up);
	};
	for (const row of data && data.day || []) add(row[0], row.length >= 5 ? row[3] : row[2], row.length >= 5 ? row[4] : row[3]);
	for (const row of data && data.hist || []) {
		if (Number(row[0]) < Number(fromDate)) continue;
		add(row[1], row.length >= 6 ? row[4] : row[3], row.length >= 6 ? row[5] : row[4]);
	}
	return Object.values(totals).filter(row => row.total > 0).sort((a, b) => b.total - a.total);
}

function sumMonitorDeviceDailyTraffic(rows, hints, neighbours, wifi, routerIps, leases) {
	const ipMac = monitorBuildIpMacMap(hints, neighbours, wifi, leases), totals = {};
	for (const [ip, down, up] of rows || []) {
		if (routerIps && routerIps.has && routerIps.has(ip)) continue;
		const norm = normalizeMonitorIp(ip), mac = ipMac[norm] || '', key = mac || 'ip:' + norm;
		const row = totals[key] || (totals[key] = { mac, ip, total: 0 });
		row.total += trafficBytes(down) + trafficBytes(up);
		if (row.ip.indexOf(':') >= 0 && String(ip).indexOf(':') < 0) row.ip = ip;
	}
	return Object.values(totals).filter(row => row.total > 0).sort((a, b) => b.total - a.total);
}

function monitorDeviceOwnsHistoricalRow(deviceMac, deviceIps, rowIp, rowMac) {
	const mac = String(deviceMac || '').toUpperCase();
	const historicalMac = String(rowMac || '').toUpperCase();
	/* Наличие MAC в архиве запрещает fallback по IP: адрес мог перейти другому клиенту. */
	if (historicalMac === '?') return !mac && !!deviceIps && deviceIps.has(normalizeMonitorIp(rowIp));
	if (historicalMac && historicalMac !== '-') return !!mac && historicalMac === mac;
	return !!rowIp && !!deviceIps && deviceIps.has(normalizeMonitorIp(rowIp));
}

return baseclass.extend({
	normalizeMonitorIp, monitorCustomDeviceName, monitorDhcpNameConflicts,
	trafficBytes, appTrafficCategory, appTrafficDisplayName,
	sumMonitorAppTraffic, sumMonitorDestinationTraffic, sumMonitorDeviceApps,
	monitorBuildDhcpIdentity, monitorDeviceRowKey, monitorDeviceDisplayName,
	monitorSharedNeighbourMacs, monitorBuildIpMacMap, monitorIsInfrastructureName,
	monitorBuildWifiDisplayRows, sumMonitorAppDeviceTraffic, sumMonitorDeviceDailyTraffic,
	monitorDeviceOwnsHistoricalRow
});
