'use strict';
'require baseclass';

const NF_LOC = (document.documentElement.lang || 'en').replace(/_/g, '-');
const nf1 = new Intl.NumberFormat(NF_LOC, { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const nf0 = new Intl.NumberFormat(NF_LOC, { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat(NF_LOC, { maximumFractionDigits: 2, minimumFractionDigits: 2 });

const PORTS = { 443: 'HTTPS', 80: 'HTTP', 53: 'DNS', 853: 'DNS-over-TLS', 22: 'SSH', 123: _('Время (NTP)'), 5228: 'Google Play / push', 5223: 'Apple push',
	3478: _('Звонки (STUN)'), 3479: _('Звонки (STUN)'), 1194: 'OpenVPN', 51820: 'WireGuard', 25: _('Почта (SMTP)'), 465: _('Почта (SMTP)'), 587: _('Почта (SMTP)'), 993: _('Почта (IMAP)'),
	143: _('Почта (IMAP)'), 110: _('Почта (POP3)'), 995: _('Почта (POP3)'), 8080: _('HTTP (альт.)'), 8443: _('HTTPS (альт.)'), 1935: _('Стриминг (RTMP)'), 554: _('Видео (RTSP)'),
	5353: 'mDNS', 1900: 'UPnP', 6881: _('Торренты'), 3389: 'RDP', 445: 'SMB', 21: 'FTP', 5222: 'XMPP', 8000: _('HTTP (альт.)'), 8883: 'MQTT', 1883: 'MQTT' };
function portLabel(proto, port) {
	if (port === '-' || port === '') return proto.toUpperCase();
	if (proto === 'udp' && port === '443') return 'QUIC / HTTP3 · UDP 443';
	return (PORTS[port] ? PORTS[port] + ' · ' : '') + proto.toUpperCase() + ' ' + port;
}

function fmtMB(kb) {
	kb = Number(kb);
	if (!Number.isFinite(kb) || kb < 0) return '—';
	const mb = kb / 1024;
	if (mb >= 1024) return nf2.format(mb / 1024) + _(' ГБ');
	return (mb >= 100 ? nf0 : nf1).format(mb) + _(' МБ');
}

function fmtBytes(b) {
	b = Number(b);
	if (!Number.isFinite(b) || b < 0) return '—';
	const u = [ _('Б'), _('КБ'), _('МБ'), _('ГБ'), _('ТБ') ];
	let i = 0;
	while (b >= 1024 && i < u.length - 1) { b /= 1024; i++; }
	return (i < 2 ? nf0 : nf2).format(b) + ' ' + u[i];
}

function fmtRate(bps) {
	bps = Number(bps);
	if (!Number.isFinite(bps) || bps < 0) return [ '—', '' ];
	const bits = bps * 8;
	if (bits >= 1e9) return [ nf2.format(bits / 1e9), _('Гбит/с') ];
	if (bits >= 1e6) return [ (bits >= 1e8 ? nf0 : nf1).format(bits / 1e6), _('Мбит/с') ];
	if (bits >= 1e3) return [ nf0.format(bits / 1e3), _('Кбит/с') ];
	return [ nf0.format(bits), _('бит/с') ];
}

function rateText(bps) {
	const r = fmtRate(bps);
	return r[1] ? r[0] + ' ' + r[1] : r[0];
}

function fmtUptime(s) {
	s = Number(s);
	if (!Number.isFinite(s) || s < 0) return '—';
	const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
	return (d ? d + _(' д ') : '') + h + _(' ч ') + m + _(' мин');
}

function fmtTemp(v) {
	v = Number(v);
	return Number.isFinite(v) ? nf1.format(v) + ' °C' : '—';
}

function fmtSyslogDay(s) {
	return String(s).replace(/^([A-Z][a-z]{2}) (\d+) /, (m, a, d) => {
		const i = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 }[a];
		if (i == null) return m;
		const t = new Date(); t.setDate(1); t.setMonth(i); t.setDate(+d);
		return t.toLocaleDateString(NF_LOC, { day: 'numeric', month: 'short' }) + ', ';
	});
}

function niceCeil(v) {
	if (v <= 0) return 1;
	const p = Math.pow(10, Math.floor(Math.log10(v)));
	for (const m of [ 1, 2, 2.5, 5, 10 ])
		if (v <= m * p) return m * p;
	return 10 * p;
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

return baseclass.extend({
	nfmApplyTheme,
	NF_LOC, nf0, nf1,
	nf2, portLabel, fmtMB,
	fmtBytes, fmtRate, rateText,
	fmtUptime, fmtTemp, fmtSyslogDay,
	niceCeil
});
