'use strict';
'require view';
'require rpc';
'require fs';
'require poll';
'require nightfall-monitor-format as Format';

/*
 * Nightfall: «Статус → Устройства». Список, схема по подтверждённым подключениям,
 * карточка устройства (своё имя, значок, группа, блокировка, расписание, лимит) и группы устройств
 * (правила на всю группу сразу: отключить, расписание, суточный лимит каждому).
 * Данные: nightfall-block list/groups, nightfall-history devices, iwinfo (уровень сигнала Wi-Fi).
 */

const BLOCK = '/usr/libexec/nightfall-block';
const HIST = '/usr/libexec/nightfall-history';
const EVERY = 3;   /* секунд между обновлениями */
const LIVE_SECONDS = 180;
// The server ring contains only aggregate LAN-client Internet rates, unlike
// the older browser-only sum over displayed IPv4 rows. Keep legacy fallback
// only while an older backend is still serving the page.
function clientSpeed(raw, now) {
	if (!raw) return null;
	const invalid = {state:'unavailable', points:[]};
	if (!['ok','partial','gap','stale','disabled','unavailable'].includes(raw.state) ||
		!Array.isArray(raw.rows) || raw.rows.length>64) return invalid;
	let prev=0;
	const points=[];
	for(const row of raw.rows) {
		if (!Array.isArray(row) || row.length!==5 || !row.every(Number.isFinite) || row[0]<=prev ||
			row[0]>now || now-row[0]>LIVE_SECONDS || row[1]<1 || row[1]>LIVE_SECONDS ||
			row[2]<0 || row[3]<0 || ![0,1].includes(row[4])) return invalid;
		prev=row[0];
		points.push({ts:row[0],step:row[1],total:[row[2],row[3]],partial:row[4]===1});
	}
	return {state:raw.state,points};
}
const PIE = [ 'var(--dv-accent)', '#8b6fd6', '#1fa58a', '#e8952f', '#8a919e' ];   /* четыре крупнейших и остальные */

const callIwDevs = rpc.declare({ object: 'iwinfo', method: 'devices', expect: { devices: [] } });
const callAssoc = rpc.declare({ object: 'iwinfo', method: 'assoclist', params: [ 'device' ], expect: { results: [] } });

const ICONS = [
	[ 'phone', '📱', _('Телефон') ], [ 'laptop', '💻', _('Ноутбук') ], [ 'pc', '🖥️', _('Компьютер') ], [ 'tablet', '📲', _('Планшет') ],
	[ 'tv', '📺', _('Телевизор') ], [ 'console', '🎮', _('Приставка') ], [ 'speaker', '🔊', _('Колонка') ], [ 'camera', '📷', _('Камера') ],
	[ 'printer', '🖨️', _('Принтер') ], [ 'iot', '💡', _('Умный дом') ], [ 'watch', '⌚', _('Часы') ], [ 'router', '📡', _('Роутер/точка') ], [ 'other', '◇', _('Другое') ]
];
const ICON = {}; ICONS.forEach(i => { ICON[i[0]] = i[1]; });
const GUESS = [
	[ /apple.?wa(tch|h)/i, 'watch' ], [ /station|станция/i, 'speaker' ], [ /^re\d{3,4}/i, 'router' ], [ /^mi.?\d|^mi.?(note|max|mix)/i, 'phone' ],
	[ /iphone|android|galaxy|pixel|redmi|xiaomi|poco|honor|huawei|oppo|realme|phone|телефон|手机|电话/i, 'phone' ], [ /ipad|tablet|планшет|平板/i, 'tablet' ],
	[ /macbook|laptop|notebook|thinkpad|ноутбук|笔记本/i, 'laptop' ], [ /desktop|\bpc\b|imac|компьют|电脑/i, 'pc' ], [ /tv|телев|bravia|webos|roku|chromecast|appletv|电视/i, 'tv' ],
	[ /playstation|ps[345]|xbox|nintendo|switch|steam/i, 'console' ], [ /echo|alice|алиса|speaker|sonos|колонк|音箱|音响/i, 'speaker' ], [ /cam|камер|ipc|reolink|hikvision|摄像头|相机/i, 'camera' ],
	[ /printer|принтер|epson|canon|brother|hp.?laser|打印机/i, 'printer' ], [ /watch|часы|band|手表/i, 'watch' ], [ /esp|tasmota|shelly|plug|lamp|bulb|sensor|tuya|zigbee|hue/i, 'iot' ],
	[ /ap|wifi|repeater|extender|mesh|router/i, 'router' ]
];

/* значки устройств: один набор линий, рисуется цветом текста темы */
const SHAPES = {
	phone: [ [ 'rect', { x: 6, y: 2, width: 12, height: 20, rx: 3 } ], [ 'path', { d: 'M10 5h4M11 18.5h2' } ] ],
	tablet: [ [ 'rect', { x: 4, y: 2, width: 16, height: 20, rx: 3 } ], [ 'path', { d: 'M11 18.5h2' } ] ],
	laptop: [ [ 'rect', { x: 4, y: 4, width: 16, height: 11, rx: 2 } ], [ 'path', { d: 'M2 18h20l-1 2H3zM10 18h4' } ] ],
	pc: [ [ 'rect', { x: 2, y: 3, width: 20, height: 13, rx: 2.5 } ], [ 'path', { d: 'M2 12.5h20M9 21h6M10 16l-1 5M14 16l1 5' } ] ],
	tv: [ [ 'rect', { x: 2, y: 4, width: 20, height: 13, rx: 2 } ], [ 'path', { d: 'M7 21h10M12 17v4M10 8.5l5 2.5-5 2.5z' } ] ],
	console: [ [ 'path', { d: 'M7 7h10a5 5 0 0 1 5 5l-.6 4.6a2.4 2.4 0 0 1-4.3 1.1L15.5 15h-7l-1.6 2.7a2.4 2.4 0 0 1-4.3-1.1L2 12a5 5 0 0 1 5-5zM7 10v3M5.5 11.5h3M15.5 10.5h.01M18 12.5h.01' } ] ],
	speaker: [ [ 'rect', { x: 5, y: 2, width: 14, height: 20, rx: 4 } ], [ 'circle', { cx: 12, cy: 14, r: 4 } ], [ 'circle', { cx: 12, cy: 14, r: 1 } ], [ 'path', { d: 'M10 6h4' } ] ],
	camera: [ [ 'path', { d: 'M4 7h3l2-3h6l2 3h3a1.5 1.5 0 0 1 1.5 1.5v10A1.5 1.5 0 0 1 20 20H4a1.5 1.5 0 0 1-1.5-1.5v-10A1.5 1.5 0 0 1 4 7z' } ], [ 'circle', { cx: 12, cy: 13, r: 4 } ], [ 'path', { d: 'M18 10.5h.01' } ] ],
	printer: [ [ 'path', { d: 'M7 8V3h10v5M7 17H4.5A1.5 1.5 0 0 1 3 15.5v-6A1.5 1.5 0 0 1 4.5 8h15A1.5 1.5 0 0 1 21 9.5v6a1.5 1.5 0 0 1-1.5 1.5H17M7 14h10v7H7zM17.5 11h.01' } ] ],
	iot: [ [ 'path', { d: 'M9 17h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3zM12 16v-5M10 9l2 2 2-2' } ] ],
	watch: [ [ 'rect', { x: 6, y: 6, width: 12, height: 12, rx: 4 } ], [ 'path', { d: 'M9 6l.7-4h4.6l.7 4M9 18l.7 4h4.6l.7-4M12 9.5V12l2 1.5' } ] ],
	router: [ [ 'rect', { x: 2, y: 13, width: 20, height: 8, rx: 2.5 } ], [ 'path', { d: 'M6 17h.01M10 17h.01M14 17h4M17 13V9M13.5 7.5a5 5 0 0 1 7 0M11 5a8.5 8.5 0 0 1 12 0' } ] ],
	other: [ [ 'circle', { cx: 12, cy: 12, r: 9 } ], [ 'path', { d: 'M3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z' } ] ],
	edit: [ [ 'path', { d: 'M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16zM13.5 6.5l4 4' } ] ],
	clock: [ [ 'circle', { cx: 12, cy: 12, r: 9 } ], [ 'path', { d: 'M12 7v5l3.5 2' } ] ],
	group: [ [ 'circle', { cx: 9, cy: 8, r: 3 } ], [ 'path', { d: 'M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6' } ], [ 'circle', { cx: 17, cy: 9, r: 2.4 } ], [ 'path', { d: 'M16 14.2c2.8.2 5 2.4 5 5.3' } ] ]
};
/* значок как вложенный SVG: size в пикселях, x и y только внутри карты */
const TINT = { phone: '#0a84ff', tablet: '#5e5ce6', laptop: '#8b5cf6', pc: '#0891b2', tv: '#e8590c', console: '#c2255c', speaker: '#9c36b5',
	camera: '#d9480f', printer: '#5c7080', iot: '#d99a00', watch: '#e03e52', router: '#12956b', other: '#6b7a90' };
function glyph(name, size, x, y) {
	const a = { viewBox: '0 0 24 24', width: size, height: size, class: 'nf-ic', 'aria-hidden': 'true' };
	if (x != null) { a.x = x; a.y = y; }
	return svgEl('svg', a, (SHAPES[name] || SHAPES.other).map(sh => svgEl(sh[0], sh[1])));
}

const NF_LOC = (document.documentElement.lang || 'en').replace(/_/g, '-');
const nf1 = new Intl.NumberFormat(NF_LOC, { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const nf0 = new Intl.NumberFormat(NF_LOC, { maximumFractionDigits: 0 });

function bytes(b) {
	if (b >= 1073741824) return nf1.format(b / 1073741824) + _(' ГБ');
	if (b >= 1048576) return nf1.format(b / 1048576) + _(' МБ');
	if (b >= 1024) return nf0.format(b / 1024) + _(' КБ');
	return nf0.format(b) + _(' Б');
}
function mbit(bps) { const m = bps * 8 / 1e6; return (m >= 10 ? nf0.format(m) : nf1.format(m)) + _(' Мбит/с'); }
const iconOf = d => (SHAPES[d.icon] ? d.icon : (GUESS.find(g => g[0].test(d.name || '')) || [ 0, 'other' ])[1]);
const show = d => d.name || d.ip || d.mac;
const parse = r => { try { return JSON.parse(r.stdout); } catch (e) { return null; } };

const opt = (value, text, on) => { const o = E('option', { value: value }, [ text ]); o.selected = !!on; return o; };

function svgEl(name, attrs, kids) {
	const e = document.createElementNS('http://www.w3.org/2000/svg', name);
	Object.keys(attrs || {}).forEach(k => e.setAttribute(k, attrs[k]));
	(kids || []).forEach(k => e.appendChild(typeof k === 'string' ? document.createTextNode(k) : k));
	return e;
}


/* кольцо из долей (0..1): каждая следующая начинается там, где кончилась предыдущая */
function donut() {
	const C = 2 * Math.PI * 30;
	const arc = () => svgEl('circle', { cx: 37, cy: 37, r: 30, fill: 'none', 'stroke-width': 8, transform: 'rotate(-90 37 37)' });
	const track = arc(); track.style.stroke = 'var(--dv-line)';
	const node = svgEl('svg', { viewBox: '0 0 74 74', 'aria-hidden': 'true' }, [ track ]);
	const arcs = [];
	return { node, set(parts) {
		let from = 0;
		for (let i = 0; i < Math.max(parts.length, arcs.length); i++) {
			if (!arcs[i]) { arcs[i] = arc(); node.appendChild(arcs[i]); }
			const [ share, color ] = parts[i] || [ 0, 'transparent' ];
			arcs[i].style.stroke = share > 0 ? color : 'transparent';
			arcs[i].setAttribute('stroke-dasharray', (share * C) + ' ' + C);
			arcs[i].setAttribute('stroke-dashoffset', String(-from * C));
			from += share;
		}
	} };
}
/* Use collector time, not poll count. Missing or stale measurements leave gaps. */
function spark() {
	const node = svgEl('svg', { viewBox: '0 0 300 70', preserveAspectRatio: 'none', class: 'nf-dv-spark', 'aria-hidden': 'true' });
	const paths = [ 'var(--dv-accent)', '#8b6fd6' ].map(color => {
		const area = svgEl('path'), line = svgEl('path', { fill: 'none', 'stroke-width': 2, 'vector-effect': 'non-scaling-stroke' });
		area.style.fill = color; area.style.opacity = '.14'; line.style.stroke = color;
		node.append(area, line);
		return [ area, line ];
	});
	return { node, set(samples, now, mac, strict=false) {
		const segments = [];
		let segment, prev = 0, max = 12500;
		for (const point of samples) {
			const pair = mac ? point.by.get(mac) : point.total;
			if (!pair) { segment = null; continue; }
			if (!segment || point.ts - prev > (strict ? point.step + 1 : 2 * point.step)) {
				segment = [];
				segments.push(segment);
			}
			max = Math.max(max, pair[0], pair[1]);
			segment.push({ x: (300 - (now - point.ts) * 300 / LIVE_SECONDS).toFixed(1), pair });
			prev = point.ts;
		}
		paths.forEach(([ area, line ], n) => {
			let path = '', fill = '';
			for (const part of segments) {
				const d = 'M' + part.map(p => p.x + ' ' + (68 - p.pair[n] / max * 62).toFixed(1)).join('L');
				path += d + (part.length === 1 ? 'h-1' : '');
				if (part.length > 1) fill += d + 'L' + part[part.length-1].x + ' 70L' + part[0].x + ' 70Z';
			}
			line.setAttribute('d', path);
			area.setAttribute('d', fill);
		});
	} };
}

/* Self-contained styling: the nf-dv-* rules live here (not in the theme) so the
   page renders under any host theme. Colors chain through nightfall/luci
   variables first and fall back to --nfm-fb-* values, which the dark/light
   detection in Format adapts to the host theme. */
const { nfmApplyTheme } = Format;

const DVCSS = `
.nf-dv {
  --dv-fallback:#fff; --dv-soft:#f5f5f5; --dv-muted:#595e66; --dv-border:rgba(127,127,127,.23);
  --dv-card:var(--nf-card,var(--background-color-medium,var(--dv-fallback)));
  --dv-ctrl:var(--nf-ctrl,var(--dv-soft));
  --dv-text:var(--nf-text,var(--text-color-highest,inherit));
  --dv-dim:var(--nf-text-dim,var(--text-color-medium,var(--dv-muted)));
  --dv-line:var(--nf-stroke,var(--dv-border));
  --dv-accent:var(--nf-accent,var(--primary-color-high,#0067c0));
  --dv-highlight:color-mix(in srgb,var(--dv-accent) 13%,transparent);
  --dv-live:var(--nf-good,#23864e); --dv-stop:var(--nf-danger,#b82f3c);
  color:var(--dv-text);
}
.nf-dv.nfm-dark { --dv-fallback:#25262c; --dv-soft:#1d1e24; --dv-muted:#aab1bd; --dv-border:rgba(255,255,255,.17);
  --dv-live:var(--nf-good,#6ec494); --dv-stop:var(--nf-danger,#fa818b); }
.nf-dv [hidden], .nf-dv-dialog:not([open]) { display:none !important; }
.nf-dv :focus-visible { outline:2px solid var(--dv-accent); outline-offset:-2px; }
.nf-dv-top { margin:0 0 12px; }
.nf-dv-stats { display:grid; grid-template-columns:minmax(0,1.25fr) minmax(0,1.5fr) minmax(0,1.7fr); gap:14px; margin:0 0 14px; }
.nf-dv-stat { box-sizing:border-box; min-width:0; display:flex; align-items:center; gap:16px; padding:14px 16px; border:1px solid var(--dv-line); border-radius:14px; background:var(--dv-card); }
.nf-dv-stat small { display:block; color:var(--dv-dim); font-size:12px; }
.nf-dv-stat strong { display:block; font-size:20px; line-height:1.3; overflow-wrap:anywhere; }
.nf-dv-ring { position:relative; flex:none; width:92px; height:92px; }
.nf-dv-ring svg { width:100%; height:100%; }
.nf-dv-ring circle { transition:stroke-dasharray .5s, stroke-dashoffset .5s; }
.nf-dv-ring span { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font-weight:700; font-size:17px; text-align:center; }
.nf-dv-live { flex-direction:column; align-items:stretch; gap:6px; }
.nf-dv-live > div { display:flex; flex-wrap:wrap; justify-content:space-between; gap:2px 12px; font-variant-numeric:tabular-nums; }
.nf-dv-live b:first-child { color:var(--dv-accent); } .nf-dv-live b:last-child { color:#8b6fd6; }
.nf-dv-spark { display:block; width:100%; height:64px; }
.nf-dv-live .nf-dv-spark { height:110px; flex:none; border-bottom:1px solid var(--dv-line);
  background:linear-gradient(to right,var(--dv-line) 1px,transparent 1px) left top/33.333% 100%,
    linear-gradient(to bottom,var(--dv-line) 1px,transparent 1px) left top/100% 33.333%; }
.nf-dv-live .nf-dv-live-time { display:flex; justify-content:space-between; gap:0; color:var(--dv-dim); font-size:11px; }
.nf-dv-live-time span:nth-child(2), .nf-dv-live-time span:nth-child(3) { text-align:center; }
.nf-dv-live-time span:last-child { text-align:end; }
.nf-dv-live .nf-dv-live-scope:empty { display:none; }
.nf-dv-live .nf-dv-live-status { min-height:16px; color:var(--dv-dim); overflow-wrap:anywhere; }
.nf-dv-legend { flex:1; min-width:0; display:flex; flex-direction:column; }
.nf-dv .nf-dv-legend button { display:flex; align-items:center; gap:8px; min-width:0; width:100%; min-height:22px; padding:0 4px; border:0; border-radius:6px; background:transparent; color:var(--dv-text); font:inherit; font-size:12px; cursor:pointer; }
.nf-dv-legend i { flex:none; width:8px; height:8px; border-radius:50%; }
.nf-dv-legend span { flex:1; min-width:0; text-align:start; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.nf-dv-legend b { flex:none; }
.nf-dv .nf-dv-ringed { position:relative; isolation:isolate; width:40px; height:40px; border-radius:50%; background:conic-gradient(var(--tint,var(--dv-accent)) calc(var(--p, 0) * 1%), var(--dv-line) 0); }
.nf-dv-ringed::after { content:""; position:absolute; inset:3px; z-index:-1; border-radius:50%; background:color-mix(in srgb,var(--tint,var(--dv-accent)) 13%,var(--dv-fallback)); }
.nf-dv-devlive { margin:8px 0; padding:8px; border-radius:9px; background:var(--dv-ctrl); }
.nf-dv-sort { min-height:40px; max-width:100%; }
.nf-dv-new { padding:0 7px; border-radius:9px; background:var(--dv-accent); color:#fff; font-size:11px; font-weight:650; }
.nf-dv-map-node.new { box-shadow:inset 0 0 0 2px var(--dv-accent); }
.nf-dv-signal { display:inline-flex; align-items:flex-end; gap:2px; height:12px; }
.nf-dv-signal i { width:3px; border-radius:1px; background:var(--dv-line); }
.nf-dv-signal i:nth-child(1) { height:3px; } .nf-dv-signal i:nth-child(2) { height:6px; } .nf-dv-signal i:nth-child(3) { height:9px; } .nf-dv-signal i:nth-child(4) { height:12px; }
.nf-dv-signal i.on { background:var(--dv-live); }
.nf-dv-week { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); gap:4px; margin-top:6px; text-align:center; }
.nf-dv-week span { display:flex; flex-direction:column; justify-content:flex-end; align-items:center; gap:3px; min-width:0; }
.nf-dv-week b { font-size:10px; font-weight:500; overflow-wrap:anywhere; }
.nf-dv-week i { width:100%; max-width:26px; border-radius:5px 5px 0 0; background:var(--dv-accent); }
.nf-dv-devlive small { display:block; color:var(--dv-dim); font-size:12px; }
.nf-dv-grid { display:grid; grid-template-columns:minmax(0,1fr) clamp(260px,33%,390px); align-items:start; gap:14px; }
.nf-dv-roster, .nf-dv-panel, .nf-dv-grp, .nf-dv-catalog { box-sizing:border-box; min-width:0; border:1px solid var(--dv-line); border-radius:14px; background:var(--dv-card); }
.nf-dv-roster { container:device-roster / inline-size; }
.nf-dv-toolbar { display:flex; flex-wrap:wrap; align-items:center; gap:8px; padding:10px 12px 8px; }
.nf-dv-search { flex:1 1 190px; width:100%; min-width:0; min-height:40px; }
.nf-dv-modes { display:inline-flex; flex:none; gap:2px; padding:2px; border:1px solid var(--dv-line); border-radius:10px; background:var(--dv-ctrl); }
.nf-dv-chips { display:flex; flex-wrap:wrap; gap:6px; padding:0 12px 10px; }
.nf-dv-mode, .nf-dv-chip, .nf-dv-x {
  box-sizing:border-box; min-height:34px; padding:0 12px; border:1px solid transparent; border-radius:8px;
  background:transparent; color:var(--dv-text); font:inherit; font-size:13px; white-space:normal; overflow-wrap:anywhere; cursor:pointer;
}
.nf-dv-chip { min-width:0; max-width:100%; border-color:var(--dv-line); border-radius:18px; }
.nf-dv-mode[aria-pressed="true"], .nf-dv-chip[aria-pressed="true"] { border-color:var(--dv-line); background:var(--dv-highlight); color:var(--dv-text); font-weight:650; }
.nf-dv-note:empty { display:none; }
.nf-dv-note { padding:8px 12px; margin:0 0 10px; border-radius:10px; background:var(--dv-highlight); overflow-wrap:anywhere; }
.nf-dv-toast { position:fixed; z-index:999; inset:auto max(12px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) auto;
  max-width:min(calc(100vw - 24px),420px); margin:0; border:1px solid var(--dv-line); box-shadow:var(--nf-shadow-flyout,0 6px 18px rgba(0,0,0,.2));
  background:color-mix(in srgb,var(--dv-card) 48%,var(--dv-fallback)); pointer-events:none; }
.nf-dv-problem { margin:0 12px 10px; padding:8px; border:1px solid var(--dv-line); border-radius:8px; color:var(--dv-dim); }
.nf-dv-list { padding:0 7px 7px; }
.nf-dv-item {
  display:grid; grid-template-columns:36px minmax(0,1.3fr) minmax(0,1fr) 12px; grid-template-areas:"icon identity traffic chevron";
  min-width:0; width:100%; gap:8px; min-height:64px; padding:8px; align-items:center; box-sizing:border-box; border:1px solid transparent;
  border-top-color:var(--dv-line); border-radius:0; background:transparent; color:var(--dv-text); text-align:start; cursor:pointer; font:inherit;
}
.nf-dv-item.sel, .nf-dv-map-node.sel { border-color:var(--dv-accent); border-radius:9px; background:var(--dv-highlight); }
@media (hover:hover) {
  .nf-dv-item:hover, .nf-dv-map-node:hover, .nf-dv-x:hover, .nf-dv-mode:hover, .nf-dv-chip:hover { background:var(--nf-hover,var(--dv-highlight)); }
}
.nf-dv .nf-ic { fill:none !important; stroke:currentColor !important; stroke-width:1.7; stroke-linecap:round; stroke-linejoin:round; flex:none; }
.nf-dv .nf-ic * { fill:none; stroke:currentColor; }
.nf-dv-icon { display:inline-grid; width:36px; height:36px; place-items:center; flex:none; border-radius:10px; color:var(--tint,var(--dv-accent)); background:color-mix(in srgb,var(--tint,var(--dv-accent)) 15%,transparent); }
.nf-dv-item > .nf-dv-icon { grid-area:icon; }
.nf-dv-identity { grid-area:identity; min-width:0; line-height:1.3; }
.nf-dv-identity b, .nf-dv-map-node b { display:block; min-width:0; color:var(--dv-text); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.nf-dv-meta { display:flex; min-width:0; flex-wrap:wrap; gap:2px 6px; margin-top:3px; color:var(--dv-dim); font-size:12px; }
.nf-dv-meta > span { min-width:0; overflow-wrap:anywhere; }
.nf-dv-state { display:inline-flex; align-items:center; gap:4px; white-space:nowrap; }
.nf-dv-state::before { content:""; flex:none; width:6px; height:6px; border-radius:50%; background:var(--dv-dim); }
.nf-dv-state.online::before { background:var(--dv-live); }
.nf-dv-state.limited::before { background:var(--dv-stop); }
.nf-dv-chevron { grid-area:chevron; width:12px; height:12px; color:var(--dv-dim); transform:rotate(-90deg); }
.nf-dv-traffic { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:6px; min-width:0; }
.nf-dv-item .nf-dv-traffic { grid-area:traffic; }
.nf-dv-pair { display:flex; flex-direction:column; gap:2px; min-width:0; font-size:12px; line-height:1.3; font-variant-numeric:tabular-nums; }
.nf-dv-pair small, .nf-dv-h small, .nf-dv-kv small, .nf-dv-empty, .nf-dv-map-note { color:var(--dv-dim); font-size:12px; }
.nf-dv-pair span { font-weight:550; overflow-wrap:anywhere; }
.nf-dv-sr { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap; }
.nf-dv-empty { padding:18px 12px; margin:0; text-align:center; }
.nf-dv-map { padding:6px 12px 12px; min-width:0; }
.nf-dv-map-note { margin:0 0 10px; }
.nf-dv-hub { display:flex; align-items:center; width:fit-content; gap:8px; padding:5px 12px 5px 5px; margin:0 auto 12px; border:1px solid var(--dv-line); border-radius:12px; }
.nf-dv-lanes { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr)); gap:8px; }
.nf-dv-lane { padding:8px; border:1px solid var(--dv-line); border-radius:10px; min-width:0; }
.nf-dv-lane.unknown { margin-top:8px; border-style:dashed; }
.nf-dv-lane h3 { margin:0 0 6px; overflow-wrap:anywhere; font-size:13px; }
.nf-dv-nodes { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(95px,100%),1fr)); gap:4px; }
.nf-dv-map-node { min-width:0; width:100%; padding:6px; border:1px solid transparent; border-radius:9px; background:var(--dv-ctrl); color:var(--dv-text); text-align:center; cursor:pointer; }
.nf-dv-map-node b { margin-top:3px; }
.nf-dv-map-node small { display:block; margin-top:2px; color:var(--dv-dim); font-size:12px; overflow-wrap:anywhere; }
.nf-dv-side { min-width:0; position:sticky; top:40px; }
.nf-dv-panel { container:device-detail / inline-size; display:flex; flex-direction:column; max-height:min(770px,calc(100vh - 100px)); max-height:min(770px,calc(100dvh - 100px)); }
.nf-dv-h { display:flex; align-items:center; gap:8px; padding:10px 12px; min-width:0; }
.nf-dv-h > div { flex:1; min-width:0; display:flex; flex-direction:column; gap:2px; overflow-wrap:anywhere; }
.nf-dv-h strong { display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; overflow:hidden; }
.nf-dv-x { flex:none; width:44px; height:44px; padding:0; border-color:var(--dv-line); font-size:20px; }
.nf-dv-detail-scroll { min-height:0; padding:12px 16px 16px; overflow:auto; overscroll-behavior:contain; }
.nf-dv-panel > .nf-dv-h { border-bottom:1px solid var(--dv-line); padding:12px 16px; }
.nf-dv-panel > .nf-dv-h strong { font-size:17px; line-height:1.35; }
.nf-dv-panel .nf-dv-traffic { gap:8px; margin:0 0 10px; }
.nf-dv-panel .nf-dv-pair, .nf-dv-kv > div, .nf-dv-panel .nf-dv-devlive {
  box-sizing:border-box; min-width:0; padding:10px; border:1px solid var(--dv-line); border-radius:11px; background:var(--dv-ctrl);
}
.nf-dv-panel .nf-dv-pair { font-size:14px; gap:4px; }
.nf-dv-kv { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; margin:0 0 10px; }
.nf-dv-kv > div { display:flex; flex-direction:column; align-items:flex-start; gap:3px; }
.nf-dv-detail-charts { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; margin:0 0 10px; }
.nf-dv-panel .nf-dv-devlive { display:flex; flex-direction:column; justify-content:space-between; gap:8px; margin:0; min-height:146px; }
.nf-dv-panel .nf-dv-devlive .nf-dv-spark { height:96px; }
.nf-dv-panel .nf-dv-devlive .nf-dv-week { margin:0; min-height:96px; }
.nf-dv-panel .nf-dv-devlive .nf-dv-week b { overflow-wrap:anywhere; }
@container device-detail (max-width:540px) {
  .nf-dv-kv { grid-template-columns:repeat(2,minmax(0,1fr)); }
  .nf-dv-kv > div:last-child { grid-column:1 / -1; }
  .nf-dv-detail-charts { grid-template-columns:minmax(0,1fr); }
  .nf-dv-detail-scroll { padding:10px 12px 12px; }
  .nf-dv-panel > .nf-dv-h { padding:10px 12px; }
}
@container device-detail (max-width:310px) {
  .nf-dv-kv { grid-template-columns:minmax(0,1fr); }
}
.nf-dv-kv b { font-size:13px; overflow-wrap:anywhere; }
.nf-dv-kv .mono { font-family:ui-monospace,Consolas,monospace; }
.nf-dv-dialog { box-sizing:border-box; inset:0; margin:auto; width:min(calc(100% - 24px),720px); max-width:none; max-height:min(87vh,720px); max-height:min(87dvh,720px);
  padding:0 0 env(safe-area-inset-bottom); border:1px solid var(--dv-line); border-top:3px solid var(--dv-accent); border-radius:16px;
  box-shadow:0 18px 50px rgba(0,0,0,.28);
  background:color-mix(in srgb,var(--dv-card) 48%,var(--dv-fallback)); color:var(--dv-text); overflow:hidden; overscroll-behavior:contain; }
.nf-dv-dialog .nf-dv-panel { max-height:inherit; border:0; background:transparent; }
.nf-dv-dialog::backdrop { background:rgba(0,0,0,.49); }
html:has(.nf-dv) { scrollbar-gutter:stable; }
/* Classic scrollbars affect the theme's media queries around 900px. */
html:has(.nf-dv-dialog[open]:not(.nf-dv-gutter)) { overflow:hidden; }
html:has(.nf-dv-dialog[open]) { overscroll-behavior:none; }
.nf-dv-access { margin:0 0 4px; }
.nf-dv-access .cbi-button { flex:1; min-height:44px; }
.nf-dv-disclosure { margin-top:8px; border:1px solid var(--dv-line); border-radius:9px; }
.nf-dv-disclosure > summary, .nf-dv-catalog > summary { box-sizing:border-box; cursor:pointer; font-weight:650; padding:10px 12px; min-height:43px; overflow-wrap:anywhere; }
.nf-dv-disclosure[open] > summary, .nf-dv-catalog[open] > summary { border-bottom:1px solid var(--dv-line); }
.nf-dv-disclosure > summary, .nf-dv-catalog > summary { display:flex; align-items:center; gap:10px; list-style:none; }
.nf-dv-disclosure > summary::-webkit-details-marker, .nf-dv-catalog > summary::-webkit-details-marker { display:none; }
.nf-dv-disclosure > summary::after, .nf-dv-catalog > summary::after { content:""; flex:none; margin-inline-start:auto; width:var(--nf-disclosure-size,14px);height:var(--nf-disclosure-size,14px);color:var(--dv-accent); transition:transform .16s ease; }
.nf-dv .nf-dv-chevron,.nf-dv-disclosure > summary::after,.nf-dv-catalog > summary::after {background:currentColor; -webkit-mask:var(--nf-disclosure-icon,url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")) center/contain no-repeat; mask:var(--nf-disclosure-icon,url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")) center/contain no-repeat; }
@media (prefers-reduced-motion:reduce) {.nf-dv-disclosure > summary::after,.nf-dv-catalog > summary::after {transition:none!important;}}
html[data-nf-motion=off] :is(.nf-dv-disclosure,.nf-dv-catalog) > summary::after{transition:none!important;}
@media (forced-colors:active){.nf-dv .nf-dv-chevron,.nf-dv-disclosure > summary::after,.nf-dv-catalog > summary::after{forced-color-adjust:none;background:CanvasText;color:CanvasText;}}
.nf-dv-disclosure[open] > summary::after, .nf-dv-catalog[open] > summary::after { transform:rotate(180deg); }
.nf-dv-disclosure > summary .nf-ic, .nf-dv-catalog > summary .nf-ic { color:var(--dv-accent); }
.nf-dv-disclosure-body { padding:0 8px 8px; }
.nf-dv-row { display:flex; flex-wrap:wrap; align-items:center; gap:6px 8px; margin:8px 0 0; }
.nf-dv-row input[type="text"] { flex:1 1 120px; min-width:0; }
.nf-dv-row input[type="number"] { width:104px; }
.nf-dv-row select, .nf-dv button { max-width:100%; }
.nf-dv-row .cbi-button, .nf-dv-grp .cbi-button { white-space:normal; overflow-wrap:anywhere; }
.nf-dv-bar { position:relative; min-height:22px; border-radius:11px; background:var(--dv-ctrl); overflow:hidden; }
.nf-dv-bar i { position:absolute; inset:0 auto 0 0; background:color-mix(in srgb,var(--dv-accent) 32%,transparent); }
.nf-dv-bar span { position:relative; display:block; line-height:22px; text-align:center; font-size:12px; }
.nf-dv-catalog { margin-top:14px; }
.nf-dv-groups { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr)); gap:8px; padding:0 8px 8px; }
.nf-dv-groups > .nf-dv-add, .nf-dv-groups > .nf-dv-empty { grid-column:1 / -1; }
.nf-dv-grp { padding:0 8px 8px; }
.nf-dv-grp .nf-dv-h { padding:10px 0; flex-wrap:wrap; }
.nf-dv-grp.on { border-color:var(--dv-accent); }
.nf-dv-sched { margin:8px 0 0; padding:8px 0 0; border-top:1px solid var(--dv-line); }
.nf-dv-win > span { flex:1 1 auto; }
.nf-dv-days label { display:inline-flex; align-items:center; gap:4px; padding:2px 6px; border-radius:6px; cursor:pointer; }
.nf-dv-row.nf-dv-days input[type="checkbox"] { margin:0; flex:none; width:14px; min-width:14px; height:14px; }
@container device-roster (max-width:530px) {
  .nf-dv-item { grid-template-columns:32px minmax(0,1fr) 12px; grid-template-areas:"icon identity chevron" "icon traffic chevron"; gap:4px 8px; }
  .nf-dv-item > .nf-dv-icon { width:32px; height:32px; align-self:start; }
  .nf-dv-item .nf-dv-traffic { grid-template-columns:minmax(0,1.3fr) minmax(0,1fr); }
}
/* Keep RX/TX on separate lines on phones so live rates cannot resize the list. */
@container device-roster (400px < width <= 530px) {
  .nf-dv-item .nf-dv-pair { flex-flow:row wrap; gap:2px 5px; }
  .nf-dv-item .nf-dv-pair small { flex:0 0 100%; }
}
.nf-dv-narrow .nf-dv-stats { grid-template-columns:minmax(0,1fr); }
.nf-dv-narrow .nf-dv-grid { grid-template-columns:minmax(0,1fr); }
.nf-dv-narrow .nf-dv-side { position:static; }
.nf-dv-narrow .nf-dv-dialog { inset:auto 0 0; margin:auto auto 0; width:min(100%,720px); border-radius:16px 16px 0 0; }
.nf-dv-modal .nf-dv-grid { grid-template-columns:minmax(0,1fr); }
.nf-dv-narrow .nf-dv-mode, .nf-dv-narrow .nf-dv-chip { min-height:40px; }
`;

return view.extend({
	load() { return Promise.resolve(); },

	render() {
		const S = { devs: [], groups: [], groupsOk: false, rate: {}, day: {}, sig: {}, wifi: {}, history: false,
			live: [], clientSpeed:null, share: {}, sort: 'name', fresh: {}, week: [], now: 0, tick: 0, sel: null, filter: null, query: '', mode: 'list', note: '', noteMac: null, busy: false, ok: null };
		const root = E('div', { class: 'nf-dv' });
		const roster = E('section', { class: 'nf-dv-roster', 'aria-label': _('Устройства') });
		const listBox = E('div', { class: 'nf-dv-list', id: 'nf-dv-list' });
		const mapBox = E('div', { class: 'nf-dv-map', id: 'nf-dv-map' });
		const mapLanes = E('div', { class: 'nf-dv-lanes' });
		const mapUnknown = E('div', { class: 'nf-dv-lane unknown' });
		const mapEmpty = E('p', { class: 'nf-dv-empty' }, [ _('Сейчас в этой группе нет устройств в сети.') ]);
		const mapHub = E('div', { class: 'nf-dv-hub' }, [ E('span', { class: 'nf-dv-icon' }, glyph('router', 23)), E('b', {}, [ _('Роутер') ]) ]);
		const side = E('aside', { class: 'nf-dv-side', id: 'nf-dv-side' });
		const blank = E('p', { class: 'nf-dv-panel nf-dv-empty' }, [ _('Выберите устройство, чтобы посмотреть подключение и трафик.') ]);
		const dialog = E('dialog', { class: 'nf-dv-dialog', id: 'nf-dv-dialog', 'aria-labelledby': 'nf-dv-device-name' });
		// In WebKit the media query's width changes when locking the background scrollbar.
		// innerWidth stays constant; using it for both DOM and CSS avoids oscillating at the breakpoint.
		let narrow = window.innerWidth < 900;
		root.classList.toggle('nf-dv-narrow', narrow);
		root.classList.toggle('nf-dv-modal', typeof dialog.showModal === 'function');
		const grpBox = E('div', { class: 'nf-dv-groups' });
		const chips = E('div', { class: 'nf-dv-chips', role: 'group', 'aria-label': _('Группы') });
		const noteEl = E('div', { class: 'nf-dv-note nf-dv-toast', role: 'status' });
		const problem = E('p', { class: 'nf-dv-problem', hidden: '' }, [ _('Нет ответа от роутера. Выйдите и войдите в LuCI снова: права доступа обновляются при входе.') ]);
		const search = E('input', { class: 'nf-dv-search', type: 'search', placeholder: _('Имя, IP или MAC'), 'aria-label': _('Поиск устройств') });
		const toggle = (mode, label) => E('button', { type: 'button', class: 'nf-dv-mode', 'aria-controls': 'nf-dv-' + mode,
			click: () => { if (S.mode !== mode) { S.mode = mode; draw(); } } }, [ label ]);
		const sort = E('select', { class: 'nf-dv-sort', 'aria-label': _('Сортировка') },
			[ [ 'name', _('По имени') ], [ 'speed', _('По скорости') ], [ 'traffic', _('По трафику') ] ].map(x => opt(x[0], x[1], x[0] === 'name')));
		sort.addEventListener('change', () => { S.sort = sort.value; draw(); });
		const listMode = toggle('list', _('Список')), mapMode = toggle('map', _('Карта'));
		const listItems = new Map(), mapItems = new Map();
		let panel = null, returnFocus = null, mapKey = '', refreshNo = 0;
		/* ---- сводка с графиками ---- */
		const onlineRing = donut(), dayRing = donut(), totalChart = spark();
		const onlineNum = E('span'), onlineText = E('strong'), onlineSub = E('small');
		const nowRx = E('b'), nowTx = E('b'), dayNum = E('span'), legend = E('div', { class: 'nf-dv-legend' });
		const liveStatus = E('small', { class: 'nf-dv-live-status' });
		const liveScope = E('small', { class: 'nf-dv-live-scope' });
		const stats = E('div', { class: 'nf-dv-stats' }, [
			E('div', { class: 'nf-dv-stat' }, [ E('div', { class: 'nf-dv-ring' }, [ onlineRing.node, onlineNum ]),
				E('div', {}, [ E('small', {}, [ _('В сети') ]), onlineText, onlineSub ]) ]),
			E('div', { class: 'nf-dv-stat nf-dv-live' }, [ E('small', {}, [ _('Скорость, последние 3 минуты') ]),
				liveScope, E('div', {}, [ nowRx, nowTx ]), totalChart.node,
				E('div', { class:'nf-dv-live-time' }, [ _('−3 мин'), _('−2 мин'), _('−1 мин'), _('Сейчас') ].map(t => E('span',{},[t]))), liveStatus ]),
			E('div', { class: 'nf-dv-stat' }, [ E('div', { class: 'nf-dv-ring', title: _('Трафик за сегодня') }, [ dayRing.node, dayNum ]), legend ]) ]);
		let legendKey = '', todayKey = '', lastPoll = 0;
		function sample(h, step) {
			const clock = Date.now() / 1000;
			const now = h && +h.now || S.now + (lastPoll ? Math.max(0, clock - lastPoll) : 0);
			lastPoll = clock;
			S.now = now;
			S.live = S.live.filter(p => p.ts <= now && now - p.ts <= LIVE_SECONDS);
			if (!S.history || !S.ok) return;
			const ts = +h.ts, last = S.live[S.live.length - 1];
			if (last && last.ts >= ts) return;
			const total = [ 0, 0 ], by = new Map(), owners = new Map();
			for (const d of S.devs) if (d.online && d.ip)
				owners.set(d.ip, owners.has(d.ip) ? null : d.mac.toLowerCase());
			for (const [ ip, mac ] of owners) {
				const pair = S.rate[ip] || [ 0, 0 ];
				total[0] += pair[0]; total[1] += pair[1];
				if (mac) by.set(mac, pair);
			}
			S.live.push({ ts, step, total, by });

		}
		function drawStats() {
			const online = S.devs.filter(d => d.online).length;
			onlineRing.set([ [ S.devs.length ? online / S.devs.length : 0, 'var(--dv-live)' ] ]);
			setText(onlineNum, String(online));
			setText(onlineText, online + _(' из ') + S.devs.length);
			const stopped = S.devs.filter(d => d.active).length;
			const fresh = S.devs.filter(isNew).length;
			setText(onlineSub, [ fresh && _('новых: ') + fresh, stopped ? _('отключено: ') + stopped : _('отключённых нет') ].filter(Boolean).join(' · '));
			const server = S.clientSpeed;
			const points = server ? server.points : S.live;
			const current = server ? ['ok','partial'].includes(server.state) : S.history && S.ok;
			const last = current && points[points.length - 1];
			setText(liveScope, server ? _('Учтённые LAN-клиенты (IPv4 и IPv6)') : '');
			setText(nowRx, '↓ ' + (last ? mbit(last.total[0]) : '—'));
			setText(nowTx, '↑ ' + (last ? mbit(last.total[1]) : '—'));
			totalChart.set(points, S.now, null, !!server);
			const span = points.length > 1 ? points[points.length-1].ts - points[0].ts : 0;
			const gaps = points.some((p,i) => i>0 && p.ts - points[i-1].ts > (server ? p.step+1 : 2*p.step));
			setText(liveStatus, !last ? _('Нет данных') :
				server && (server.state==='partial'||points.some(p=>p.partial)) ? _('Ускорение может скрывать часть трафика') :
				gaps ? _('Есть пропуски замеров') :
				(span < LIVE_SECONDS - 2*last.step ? _('История накапливается') : ''));

			/* один IP считаем один раз, даже если он остался за старой записью */
			const seen = new Set(), used = [];
			for (const d of [ ...S.devs ].sort((a, b) => Number(!!b.online) - Number(!!a.online))) {
				const day = S.day[d.ip];
				if (!d.ip || !day || seen.has(d.ip)) continue;
				seen.add(d.ip);
				const volume = (day[0] || 0) + (day[1] || 0);
				if (volume > 0) used.push([ d, volume ]);
			}
			used.sort((a, b) => b[1] - a[1]);
			const sum = used.reduce((n, u) => n + u[1], 0), max = used.length ? used[0][1] : 0;
			S.share = {};
			used.forEach(([ d, n ]) => { S.share[d.mac] = max ? Math.round(100 * n / max) : 0; });
			const parts = used.slice(0, 4).map(([ d, n ]) => ({ mac: d.mac, name: show(d), value: n }));
			const rest = used.slice(4).reduce((n, u) => n + u[1], 0);
			if (rest) parts.push({ mac: '', name: _('Остальные'), value: rest });
			dayRing.set(parts.map((p, i) => [ sum ? p.value / sum : 0, PIE[p.mac ? i : 4] ]));
			setText(dayNum, sum ? bytes(sum) : '—');
			const key = JSON.stringify(parts.map(p => [ p.mac, p.name, Math.round(100 * p.value / sum) ]));
			if (key === legendKey || legend.contains(document.activeElement)) return;
			legendKey = key;
			legend.replaceChildren(...(parts.length ? parts.map((p, i) => {
				const dot = E('i'); dot.style.background = PIE[p.mac ? i : 4];
				const attrs = { type: 'button' };
				if (p.mac) attrs.click = e => pick(p.mac, e.currentTarget);
				else attrs.disabled = '';
				return E('button', attrs, [ dot, E('span', {}, [ p.name ]), E('b', {}, [ Math.round(100 * p.value / sum) + '%' ]) ]);
			}) : [ E('small', {}, [ _('За сегодня трафика ещё нет') ]) ]));
		}
		function ringIcon(el, d) {
			el.classList.add('nf-dv-ringed');
			el.style.setProperty('--p', String(S.share[d.mac] || 0));
		}
		const isDialog = () => typeof dialog.showModal === 'function';

		const run = args => fs.exec(BLOCK, args).then(parse);
		const readOnly = typeof L !== 'undefined' && typeof L.hasViewPermission === 'function' && L.hasViewPermission() === false;
		function act(args, ok) {
			if (S.busy || readOnly) return;
			S.busy = true;
			const owner = args[1] === S.sel ? S.sel : null;
			run(args).then(r => {
				S.busy = false;
				S.noteMac = owner;
				S.note = r && r.ok ? ok : ((r && typeof r.error === 'string' && r.error && _(r.error)) || _('Нет ответа от роутера. Выйдите и войдите в LuCI снова (права обновляются при входе).'));
				refresh();
			}).catch(() => { S.busy = false; S.noteMac = owner; S.note = _('Не получилось выполнить команду.'); refresh(); });
		}

		function setText(el, value) { if (el.textContent !== value) el.textContent = value; }
		function setIcon(el, kind, size) {
			if (el.dataset.kind === kind) return;
			el.dataset.kind = kind;
			el.style.setProperty('--tint', TINT[kind] || TINT.other);
			el.replaceChildren(glyph(kind, size));
		}
		function connection(d) {
			if (d.shared) return _('Ретранслятор');
			if (d.upstream) return _('За ретранслятором');
			const mac = d.mac.toLowerCase(), port = d.connection || '';
			if (d.wifi || S.wifi[mac]) return 'Wi-Fi';
			// A bridge port is the observed path, not proof the client itself uses a cable.
			return /^LAN[0-9]*(?: · (?:eth|en)[\w.-]*)?$/.test(port) ? port : '';
		}
		function status(d) {
			if (d.enforcement === 'pending') return _('Не подтверждено');
			if (d.enforcement === 'ipv4') return _('Заблокирован IPv4');
			return d.active ? _('Отключено') : (d.online ? _('В сети') : _('Не в сети'));
		}
		function specificStatus(d) {
			if (d.enforcement === 'pending') return status(d);
			if (d.enforcement === 'ipv4' && d.reason !== 'pause') return status(d);
			return d.active ? ({
				pause: (d.enforcement === 'ipv4' ? status(d) + ' · ' : '') + _('Пауза, осталось минут: ') + Math.max(1, Math.ceil((d.pauseLeft || 0) / 60)),
				manual: _('Отключено вручную'), gmanual: _('Отключено группой'), quota: _('Лимит исчерпан'), sched: _('Отключено по расписанию')
			}[d.reason] || status(d)) : status(d);
		}
		const fold = text => String(text || '').toLowerCase();
		const speed = d => d.online && S.rate[d.ip] ? (S.rate[d.ip][0] || 0) + (S.rate[d.ip][1] || 0) : 0;
		const today = d => S.day[d.ip] ? (S.day[d.ip][0] || 0) + (S.day[d.ip][1] || 0) : 0;
		const isNew = d => !!S.fresh[d.mac.toLowerCase()];
		/* уровень Wi-Fi: четыре полоски по дБм */
		function signal() {
			const node = E('span', { class: 'nf-dv-signal', role: 'img', hidden: '' }, [ E('i'), E('i'), E('i'), E('i') ]);
			return { node, update(d) {
				const s = d.online ? S.sig[d.mac.toLowerCase()] : 0;
				node.hidden = !s;
				if (!s) return;
				const level = s >= -55 ? 4 : s >= -65 ? 3 : s >= -75 ? 2 : 1;
				Array.from(node.children).forEach((bar, i) => bar.classList.toggle('on', i < level));
				node.title = _('Сигнал Wi-Fi: ') + s + _(' дБм');
				node.setAttribute('aria-label', node.title);
			} };
		}
		/* трафик устройства за 7 дней: прошлые сутки из истории (по MAC), сегодня — из счётчиков */
		function week() {
			const node = E('div', { class: 'nf-dv-week' });
			return { node, update(d) {
				if (!todayKey) { node.replaceChildren(); return; }
				const base = Date.UTC(+todayKey.slice(0,4), +todayKey.slice(4,6)-1, +todayKey.slice(6));
				const days = [ 6, 5, 4, 3, 2, 1, 0 ].map(ago => {
					const date = new Date(base - ago * 86400000);
					const key = date.getUTCFullYear() * 10000 + (date.getUTCMonth() + 1) * 100 + date.getUTCDate();
					const sum = ago ? S.week.reduce((n, r) => n + (+r[0] === key && String(r[4]).toLowerCase() === d.mac.toLowerCase() ? r[2] + r[3] : 0), 0) : today(d);
					return { sum, label: date.toLocaleDateString(NF_LOC, { weekday: 'short', timeZone: 'UTC' }) };
				});
				const max = Math.max(1, ...days.map(x => x.sum));
				node.replaceChildren(...days.map(x => {
					const bar = E('i'); bar.style.height = Math.max(2, Math.round(56 * x.sum / max)) + 'px';
					return E('span', { title: x.label + ': ' + bytes(x.sum) }, [ E('b', {}, [ x.sum ? bytes(x.sum) : '—' ]), bar, E('small', {}, [ x.label ]) ]);
				}));
			} };
		}
		function shown() {
			return S.devs.filter(d => (S.filter === null || (d.group || '') === S.filter) &&
				(!S.query || [ d.name, d.ip, d.mac, d.group ].some(v => fold(v).includes(S.query))))
				.sort((a, b) => (S.sort === 'traffic' ? today(b) - today(a) : Number(!!b.online) - Number(!!a.online) || (S.sort === 'speed' ? speed(b) - speed(a) : 0))
					|| show(a).localeCompare(show(b), NF_LOC) || a.mac.localeCompare(b.mac));
		}
		function traffic() {
			const values = [];
			const pair = label => E('span', { class: 'nf-dv-pair' }, [ E('small', {}, [ label ]),
				...[[ '↓ ', _('Приём') ], [ '↑ ', _('Отправка') ]].map(([ arrow, dir ]) => {
					const value = E('span', { class: 'nf-dv-value' });
					values.push(value);
					return E('span', {}, [ E('span', { class: 'nf-dv-sr' }, [ dir + ': ' ]), E('span', { 'aria-hidden': 'true' }, [ arrow ]), value ]);
				}) ]);
			const node = E('span', { class: 'nf-dv-traffic' }, [ pair(_('Сейчас')), pair(_('Сегодня')) ]);
			return {
				node, update(d) {
					const r = S.history && d.online ? (S.rate[d.ip] || [ 0, 0 ]) : null, day = S.day[d.ip];
					[ r ? mbit(r[0] || 0) : '—', r ? mbit(r[1] || 0) : '—', day ? bytes(day[0] || 0) : '—', day ? bytes(day[1] || 0) : '—' ]
						.forEach((v, i) => setText(values[i], v));
				}
			};
		}

		function pick(mac, target) {
			if (S.sel === mac) { closeDevice(); return; }
			S.sel = mac;
			returnFocus = target;
			draw();
			if (panel) panel.close.focus({ preventScroll: true });
		}
		function closeDevice(restore = true) {
			const opener = returnFocus;
			S.sel = null;
			returnFocus = null;
			draw();
			if (restore) (opener && opener.isConnected && !opener.closest('[hidden]') ? opener : search).focus({ preventScroll: true });
		}
		function triggerState(node, d) {
			node.classList.toggle('sel', S.sel === d.mac);
			node.setAttribute('aria-expanded', String(S.sel === d.mac));
			node.setAttribute('aria-controls', isDialog() ? dialog.id : side.id);
			if (isDialog()) node.setAttribute('aria-haspopup', 'dialog');
			else node.removeAttribute('aria-haspopup');
		}

		/* Keep the actual button nodes across polls, and only move them if the ordering changed. */
		function reconcile(parent, nodes) {
			const active = document.activeElement;
			const keep = new Set(nodes);
			for (const n of Array.from(parent.children)) if (!keep.has(n)) n.remove();
			let pos = parent.firstElementChild;
			for (const n of nodes) {
				if (n === pos) pos = pos.nextElementSibling;
				else parent.insertBefore(n, pos);
			}
			if (active && parent.contains(active) && document.activeElement !== active)
				active.focus({ preventScroll: true });
		}

		function listItem(mac) {
			const icon = E('span', { class: 'nf-dv-icon' });
			const name = E('b'), state = E('span', { class: 'nf-dv-state' }), ip = E('span'), link = E('span'), group = E('span');
			const rates = traffic(), wave = signal(), badge = E('span', { class: 'nf-dv-new', hidden: '' }, [ _('Новое') ]);
			const node = E('button', { type: 'button', class: 'nf-dv-item', 'data-mac': mac, click: e => pick(mac, e.currentTarget) }, [
				icon, E('span', { class: 'nf-dv-identity' }, [ name, E('span', { class: 'nf-dv-meta' }, [ state, badge, ip, link, wave.node, group ]) ]),
				rates.node, E('span', { class: 'nf-dv-chevron', 'aria-hidden': 'true' }) ]);
			return {
				node, update(d) {
					triggerState(node, d);
					setIcon(icon, iconOf(d), 21); ringIcon(icon, d);
					setText(name, show(d)); name.title = show(d);
					setText(state, status(d)); state.classList.toggle('online', !!d.online); state.classList.toggle('limited', !!d.active);
					setText(ip, d.ip || ''); ip.hidden = !d.ip;
					const conn = connection(d);
					setText(link, conn || (d.online ? _('Не определено') : '')); link.hidden = !conn && !d.online;
					setText(group, d.group || ''); group.hidden = !d.group;
					rates.update(d); wave.update(d); badge.hidden = !isNew(d);
				}
			};
		}
		function mapItem(mac) {
			const icon = E('span', { class: 'nf-dv-icon' }), name = E('b'), live = E('small');
			const node = E('button', { type: 'button', class: 'nf-dv-map-node', 'data-mac': mac, click: e => pick(mac, e.currentTarget) }, [ icon, name, live ]);
			return {
				node, update(d) {
					triggerState(node, d); node.classList.toggle('new', isNew(d));
					setIcon(icon, iconOf(d), 21); ringIcon(icon, d); setText(name, show(d)); name.title = show(d);
					const r = S.rate[d.ip] || [ 0, 0 ];
					setText(live, d.active || d.enforcement === 'pending' ? status(d) : (S.history && d.online ? mbit((r[0] || 0) + (r[1] || 0)) : '—'));
				}
			};
		}
		function rosterItem(cache, d, create) {
			let item = cache.get(d.mac);
			if (!item) { item = create(d.mac); cache.set(d.mac, item); }
			item.update(d);
			return item.node;
		}
		function drawMap(devs) {
			const known = new Map(), unknown = [];
			for (const d of devs) {
				if (!d.online && !d.active && d.enforcement !== 'pending') continue;
				const link = connection(d);
				const node = rosterItem(mapItems, d, mapItem);
				if (!link) { unknown.push(node); continue; }
				if (!known.has(link)) known.set(link, []);
				known.get(link).push(node);
			}
			const lanes = [...known.entries()].sort(([a], [b]) => a.localeCompare(b, NF_LOC, { numeric: true }));
			const key = JSON.stringify([ lanes.map(([ link, nodes ]) => [ link, nodes.map(n => n.dataset.mac) ]), unknown.map(n => n.dataset.mac) ]);
			if (key !== mapKey) {
				const active = mapBox.contains(document.activeElement) ? document.activeElement : null;
				const lane = (label, nodes) => [ E('h3', {}, [ label ]), E('div', { class: 'nf-dv-nodes' }, nodes) ];
				mapLanes.replaceChildren(...lanes.map(([link, nodes]) => E('section', { class: 'nf-dv-lane' }, lane(link, nodes))));
				mapUnknown.replaceChildren(...(unknown.length ? lane(_('Не определено'), unknown) : []));
				if (active) (mapBox.contains(active) ? active : search).focus({ preventScroll: true });
				mapKey = key;
			}
			mapLanes.hidden = !known.size;
			mapHub.hidden = !known.size && !unknown.length;
			mapUnknown.hidden = !unknown.length;
			mapEmpty.hidden = !!(known.size || unknown.length) || S.ok !== true;
		}

		/* ---- карточка выбранного устройства ---- */
		/* ---- расписание: несколько окон, у каждого свои дни недели ---- */
		const DAYN = [ _('Пн'), _('Вт'), _('Ср'), _('Чт'), _('Пт'), _('Сб'), _('Вс') ];
		function daysText(dy) {
			if (!dy) return _('каждый день');
			if (dy === '12345') return _('будни');
			if (dy === '67') return _('выходные');
			return dy.split('').map(x => DAYN[+x - 1]).join(', ');
		}
		function winsOf(o) {   // окна объекта: первое лежит в from/to/days, остальные в rules «с-до@дни;…»
			const w = [];
			if (o.from && o.to) w.push({ from: o.from, to: o.to, days: o.days || '' });
			(o.rules || '').split(';').forEach(r => { const m = /^(\d\d:\d\d)-(\d\d:\d\d)(?:@([1-7]*))?$/.exec(r); if (m) w.push({ from: m[1], to: m[2], days: m[3] || '' }); });
			return w;
		}
		function schedBox(o, cmd) {   // cmd: [ 'sadd', mac ] или [ 'gsadd', группа ]
			const grp = cmd[0] === 'gsadd', pre = grp ? 'gs' : 's';
			const f = E('input', { type: 'time', value: '23:00', 'aria-label': _('Отключать с') });
			const t = E('input', { type: 'time', value: '07:00', 'aria-label': _('Включать в') });
			const chk = DAYN.map((n, i) => E('input', { type: 'checkbox', value: String(i + 1), checked: true, 'aria-label': n }));
			const setDays = set => chk.forEach(c => { c.checked = set.indexOf(c.value) >= 0; });
			const picked = () => { const v = chk.filter(c => c.checked).map(c => c.value).join(''); return v === '1234567' ? '' : v; };
			const preset = (txt, set) => E('button', { type: 'button', class: 'cbi-button', click: () => setDays(set) }, [ txt ]);
			const label = E('small'), windows = E('div');
			let last = null;
			const addButton = E('button', { type: 'button', class: 'cbi-button cbi-button-action', click: () => {
				if (!chk.some(c => c.checked)) { window.alert(_('Отметьте хотя бы один день недели.')); return; }
				act([ cmd[0], cmd[1], f.value, t.value, picked() ], _('Окно добавлено.'));
			} }, [ _('Добавить окно') ]);
			function update(obj) {
				const wins = winsOf(obj), key = JSON.stringify(wins);
				if (last === key) return;
				last = key;
				const focused = windows.contains(document.activeElement);
				setText(label, wins.length ? _('Отключать интернет по расписанию') : _('Расписание не задано'));
				const rows = wins.map((w, i) => E('div', { class: 'nf-dv-row nf-dv-win' }, [
					E('span', {}, [ w.from + '–' + w.to + ' · ' + daysText(w.days) ]),
					E('button', { type: 'button', class: 'cbi-button', click: () => act([ pre + 'del', cmd[1], String(i + 1) ], _('Окно убрано.')) }, [ _('Убрать') ]) ]));
				if (wins.length > 1) rows.push(E('div', { class: 'nf-dv-row' }, [
					E('button', { type: 'button', class: 'cbi-button', click: () => act([ grp ? 'gsched' : 'sched', cmd[1], 'off' ], _('Расписание убрано.')) }, [ _('Убрать всё расписание') ]) ]));
				windows.replaceChildren(...rows);
				if (focused) addButton.focus({ preventScroll: true });
			}
			const node = E('div', { class: 'nf-dv-sched' }, [ label, windows,
				E('div', { class: 'nf-dv-row' }, [ E('span', {}, [ _('Отключать с') ]), f, E('span', {}, [ _('до') ]), t ]),
				E('div', { class: 'nf-dv-row nf-dv-days' }, chk.map((c, i) => E('label', {}, [ c, DAYN[i] ]))),
				E('div', { class: 'nf-dv-row' }, [ preset(_('Каждый день'), '1234567'), preset(_('Будни'), '12345'), preset(_('Выходные'), '67'), addButton ]) ]);
			update(o);
			return { node, update };
		}
		function disclosure(label, children, kind) {
			return E('details', { class: 'nf-dv-disclosure' }, [ E('summary', {}, [ glyph(kind, 18), E('span', {}, [ label ]) ]), E('div', { class: 'nf-dv-disclosure-body' }, children) ]);
		}
		function syncInput(field, value) {
			const prev = field.dataset.base;
			if (prev === undefined || field.value === prev) field.value = value;
			field.dataset.base = value;
		}
		function detail(d) {
			const mac = d.mac, rates = traffic();
			let current = d, groupKey = '';
			const chart = spark(), days = week(), wave = signal();
			const pause = E('button', { type: 'button', class: 'cbi-button cbi-button-neutral', click: () => act([ 'pause', mac, '60' ], _('Пауза на 1 час сохранена.')) }, [ _('Отключить на 1 час') ]);
			const iconMark = E('span', { class: 'nf-dv-icon' });
			const nameLabel = E('strong', { id: 'nf-dv-device-name' }), state = E('small');
			const link = E('b'), ip = E('b', { class: 'mono' });
			const notice = E('div', { class: 'nf-dv-note', role: 'status' });
			const close = E('button', { type: 'button', class: 'nf-dv-x', 'aria-label': _('Закрыть'), click: () => closeDevice() }, [ '×' ]);
			const name = E('input', { type: 'text', maxlength: '40', placeholder: _('Имя устройства'), 'aria-label': _('Имя устройства') });
			const icon = E('select', { 'aria-label': _('Значок') }, [ opt('', _('Авто'), false), ...ICONS.map(i => opt(i[0], i[1] + ' ' + i[2], false)) ]);
			const grp = E('select', { 'aria-label': _('Группа') });
			const meta = E('button', { type: 'button', class: 'cbi-button cbi-button-action', click: () => act(
				[ 'meta', mac, name.value.trim(), icon.value, grp.value ], _('Сохранено.')) }, [ _('Сохранить') ]);
			const warning = E('div', { class: 'nf-dv-note' });
			const canRestore = o => o.manual || o.active || o.enforcement === 'pending';
			const access = E('button', { type: 'button', click: () => {
				if (canRestore(current)) act([ 'unblock', mac ], _('Правило изменено.'));
				else act([ 'block', mac, current.name || '' ], _('Правило сохранено.'));
			} });
			const q = E('input', { type: 'number', min: '1', max: '1000000', placeholder: _('МБ в сутки'), 'aria-label': _('Лимит в сутки, МБ') });
			const saveLimit = E('button', { type: 'button', class: 'cbi-button cbi-button-action', click: () => act(
				[ 'quota', mac, q.value || 'off', current.name || '' ], q.value ? _('Лимит сохранён.') : _('Лимит убран.')) }, [ _('Сохранить') ]);
			const barFill = E('i'), barText = E('span');
			const bar = E('div', { class: 'nf-dv-bar', title: _('Лимит') }, [ barFill, barText ]);
			const schedule = schedBox(d, [ 'sadd', mac ]);
			const node = E('div', { class: 'nf-dv-panel' }, [
				E('div', { class: 'nf-dv-h' }, [ iconMark, E('div', {}, [ nameLabel, state ]), close ]),
				E('div', { class: 'nf-dv-detail-scroll' }, [
					notice, warning,
					E('div', { class: 'nf-dv-kv' }, [ E('div', {}, [ E('small', {}, [ _('Подключение') ]), link, wave.node ]),
						E('div', {}, [ E('small', {}, [ 'IP' ]), ip ]),
						E('div', {}, [ E('small', {}, [ 'MAC' ]), E('b', { class: 'mono' }, [ mac ]) ]) ]),
					rates.node,
					E('div', { class: 'nf-dv-detail-charts' }, [
						E('div', { class: 'nf-dv-devlive' }, [ E('small', {}, [ _('Скорость, последние 3 минуты') ]), chart.node ]),
						E('div', { class: 'nf-dv-devlive' }, [ E('small', {}, [ _('Трафик за 7 дней') ]), days.node ])
					]),
					bar,
					E('div', { class: 'nf-dv-row nf-dv-access' }, [ access, pause ]),
					disclosure(_('Имя и группа'), [ E('div', { class: 'nf-dv-row' }, [ name, icon, grp, meta ]) ], 'edit'),
					disclosure(_('Доступ и расписание'), [
						schedule.node,
						E('div', { class: 'nf-dv-row' }, [ E('span', {}, [ _('Лимит в сутки') ]), q, E('span', {}, [ _('МБ') ]), saveLimit ]) ], 'clock')
				])
			]);
			return {
				mac, node, close,
				update(next) {
					current = next;
					setIcon(iconMark, iconOf(next), 23);
					setText(nameLabel, show(next)); nameLabel.title = show(next);
					setText(state, specificStatus(next) + (isNew(next) ? ' · ' + _('новое устройство') : '')); days.update(next); wave.update(next);
					pause.hidden = readOnly || canRestore(next) || !!next.shared;
					setText(ip, next.ip || '—');
					const conn = connection(next), sig = S.sig[mac.toLowerCase()];
					setText(link, conn === 'Wi-Fi' && sig ? conn + ' · ' + sig + _(' дБм') : (conn || (next.online ? _('Не определено') : '—')));
					setText(notice, isDialog() && S.noteMac === mac ? S.note : '');
					rates.update(next);
					chart.set(S.live, S.now, next.mac.toLowerCase());
					bar.hidden = !next.quota;
					if (next.quota) {
						const used = Number(next.used) || 0;
						barFill.style.width = Math.min(100, Math.round(100 * used / (next.quota * 1048576))) + '%';
						setText(barText, bytes(used) + _(' из ') + next.quota + _(' МБ'));
					}
					const restore = canRestore(next);
					access.className = 'cbi-button cbi-button-' + (restore ? 'positive' : 'negative');
					const groupOnly = next.reason === 'gmanual';
					setText(warning, [
						next.shared && _('Общий MAC ретранслятора. Выберите отдельное устройство.'),
						next.upstream && _('За ретранслятором с подменой MAC ограничивается только IPv4. IPv6 не блокируется.'),
						next.enforcement === 'pending' && _('Правило сохранено. Проверьте аренду DHCP, подключение и правила nftables.'),
						groupOnly && _('Верните доступ всей группе.')
					].filter(Boolean).join(' '));
					access.disabled = readOnly || groupOnly || (!!next.shared && !restore);
					setText(access, restore ? (next.manual || next.reason === 'pause' ? _('Вернуть интернет') : _('Вернуть на сегодня')) :
						next.upstream ? _('Отключить IPv4') : _('Отключить интернет'));
					syncInput(name, next.name || '');
					syncInput(icon, ICON[next.icon] ? next.icon : '');
					syncInput(q, String((next.ownQuota ?? next.quota) || ''));
					// meta writes all fields together. Never turn a missing group list
					// into a request to remove the device from its current group.
					const groupNames = S.groups.map(g => g.name);
					meta.disabled = grp.disabled = !S.groupsOk || !!(next.group && !groupNames.includes(next.group));
					if (next.group && !groupNames.includes(next.group)) groupNames.push(next.group);
					const newKey = JSON.stringify(groupNames);
					if (groupKey !== newKey) {
						const draft = grp.value !== (grp.dataset.base || '') ? grp.value : null;
						grp.replaceChildren(opt('', _('Без группы'), true), ...groupNames.map(n => opt(n, n, false)));
						const desired = groupNames.includes(next.group) ? next.group : '';
						grp.dataset.base = desired;
						grp.value = draft !== null && (draft === '' || groupNames.includes(draft)) ? draft : desired;
						groupKey = newKey;
					} else syncInput(grp, groupNames.includes(next.group) ? next.group : '');
					schedule.update(next);
				}
			};
		}

		/* ---- группы ---- */
		function groupRow(g) {
			const members = S.devs.filter(d => d.group === g.name);
			const q = E('input', { type: 'number', min: '1', max: '1000000', value: g.quota || '', placeholder: _('МБ'), 'aria-label': _('Лимит каждому в сутки, МБ') });
			const rules = [ g.manual ? _('отключена') : '', winsOf(g).length ? winsOf(g).map(w => w.from + '–' + w.to + ' ' + daysText(w.days)).join('; ') : '', g.quota ? _('лимит ') + g.quota + _(' МБ') : '' ].filter(Boolean).join(' · ') || _('без правил');
			return E('div', { class: 'nf-dv-grp' + (S.filter === g.name ? ' on' : '') }, [
				E('div', { class: 'nf-dv-h' }, [ E('span', { class: 'ic' }, glyph('group', 26)), E('div', {}, [ E('b', {}, [ g.name ]), E('small', {}, [ members.length + _(' устр. · ') + rules ]) ]),
					E('button', { type: 'button', class: 'cbi-button', click: () => { S.filter = S.filter === g.name ? null : g.name; draw(); } }, S.filter === g.name ? _('Все устройства') : _('Показать')) ]),
				E('div', { class: 'nf-dv-row' }, [ g.manual
					? E('button', { type: 'button', class: 'cbi-button cbi-button-positive', click: () => act([ 'gunblock', g.name ], _('Правило изменено.')) }, _('Вернуть интернет группе'))
					: E('button', { type: 'button', class: 'cbi-button cbi-button-negative', click: () => act([ 'gblock', g.name ], _('Правило сохранено.') + ' ' + _('За ретранслятором с подменой MAC ограничивается только IPv4. IPv6 не блокируется.')) }, _('Отключить всю группу')) ]),
					schedBox(g, [ 'gsadd', g.name ]).node,
				E('div', { class: 'nf-dv-row' }, [ E('span', {}, _('Лимит каждому')), q, E('span', {}, _('МБ/сутки')),
					E('button', { type: 'button', class: 'cbi-button cbi-button-action', click: () => act([ 'gquota', g.name, q.value || 'off' ], q.value ? _('Лимит группы сохранён.') : _('Лимит убран.')) }, _('Сохранить')) ]),
				E('div', { class: 'nf-dv-row' }, [ E('button', { type: 'button', class: 'cbi-button cbi-button-remove', click: () => { if (window.confirm(_('Удалить группу «') + g.name + _('»? Устройства останутся без группы.'))) { if (S.filter === g.name) S.filter = null; act([ 'gdel', g.name ], _('Группа удалена.')); } } }, _('Удалить группу')) ]) ]);
		}
		function groupsPane() {
			const nm = E('input', { type: 'text', maxlength: '30', placeholder: _('Новая группа: Дети, Гости, Умный дом…'), 'aria-label': _('Название группы') });
			const add = () => { const v = nm.value.trim(); if (v) act([ 'gadd', v ], _('Группа «') + v + _('» создана. Добавьте в неё устройства в их карточках.')); };
			nm.addEventListener('keydown', e => { if (e.key === 'Enter') add(); });
			return [ E('div', { class: 'nf-dv-row nf-dv-add' }, [ nm, E('button', { type: 'button', class: 'cbi-button cbi-button-action', click: add }, _('Создать группу')) ]) ]
				.concat(S.groups.length ? S.groups.map(groupRow) : [ E('div', { class: 'nf-dv-empty' }, _('Групп пока нет. Создайте группу, например «Дети»: расписание и лимит будут действовать на все её устройства сразу.')) ]);
		}

		function drawPanel(sel) {
			if (!sel) {
				if (dialog.open) dialog.close();
				dialog.replaceChildren();
				if (blank.parentElement !== side) side.replaceChildren(blank);
				side.hidden = isDialog();
				panel = null;
				return;
			}
			if (!panel || panel.mac !== sel.mac) panel = detail(sel);
			const active = panel.node.contains(document.activeElement) ? document.activeElement : null;
			panel.update(sel);
			if (isDialog()) {
				if (panel.node.parentElement !== dialog) dialog.replaceChildren(panel.node);
				side.hidden = true;
				if (!dialog.open && dialog.isConnected) {
					dialog.classList.toggle('nf-dv-gutter', window.innerWidth > document.documentElement.clientWidth);
					dialog.showModal();
				}
			} else {
				if (dialog.open) dialog.close();
				side.hidden = false;
				if (panel.node.parentElement !== side) side.replaceChildren(panel.node);
			}
			if (active && active.isConnected && document.activeElement !== active)
				active.focus({ preventScroll: true });
		}

		function draw() {
			const groupNames = S.groups.map(g => g.name), filterKey = JSON.stringify(groupNames);
			if (chips.dataset.key !== filterKey) {
				chips.replaceChildren(...[[ null, _('Все') ], ...groupNames.map(n => [ n, n ]), [ '', _('Без группы') ]].map(([value, name]) =>
					E('button', { type: 'button', class: 'nf-dv-chip', click: () => { if (S.filter !== value) { S.filter = value; draw(); } } }, [ name ])));
				chips.dataset.key = filterKey;
			}
			[ null, ...groupNames, '' ].forEach((value, i) => chips.children[i].setAttribute('aria-pressed', String(S.filter === value)));

			drawStats();
			const all = shown(), sel = S.devs.find(d => d.mac === S.sel);
			const lostFocus = !sel && panel && panel.node.contains(document.activeElement);
			if (!sel) { S.sel = null; returnFocus = null; }
			setText(noteEl, sel && isDialog() && S.noteMac === sel.mac ? '' : S.note);
			problem.hidden = S.ok === null || (S.ok && S.groupsOk);
			const isList = S.mode === 'list';
			listMode.setAttribute('aria-pressed', String(isList));
			mapMode.setAttribute('aria-pressed', String(!isList));
			listBox.hidden = !isList;
			mapBox.hidden = isList;
			if (isList) {
				const active = listBox.contains(document.activeElement) ? document.activeElement : null;
				const rows = all.map(d => rosterItem(listItems, d, listItem));
				if (!rows.length) rows.push(E('p', { class: 'nf-dv-empty' }, [ S.ok === null ? _('Загрузка…')
					: S.ok === false ? _('Устройств нет.') : (S.query ? _('Ничего не найдено') : _('Устройств нет.')) ]));
				reconcile(listBox, rows);
				if (active && !listBox.contains(active)) search.focus({ preventScroll: true });
			} else drawMap(all);
			drawPanel(sel);
			if (lostFocus) search.focus({ preventScroll: true });
			const key = JSON.stringify([ S.groups, S.filter, S.devs.filter(d => d.group).map(d => [ d.mac, d.group ]).sort() ]);
			const a0 = document.activeElement;
			if (grpBox.dataset.k !== key && !(a0 && grpBox.contains(a0) && a0.matches('input,select'))) {
				grpBox.replaceChildren(...groupsPane());
				grpBox.dataset.k = key;
			}
		}

		function refresh() {
			const request = ++refreshNo;
			/* история меняется редко: раз в минуту */
			if (S.tick++ % 20 === 0) Promise.all([ 'known', 'devdaily' ].map(cmd => fs.exec(HIST, [ cmd ]).then(parse).catch(() => null))).then(([ known, daily ]) => {
				if (known && known.rows) {
					/* самая ранняя запись — это всё, что уже было в сети при первом запуске: новым не считается */
					const first = Math.min(...known.rows.map(r => r[2]));
					S.fresh = {};
					known.rows.forEach(r => { if (r[2] > first && known.now - r[2] < 86400) S.fresh[String(r[0]).toLowerCase()] = true; });
				}
				if (daily && daily.rows) S.week = daily.rows;
				draw();
			});
			return Promise.all([
				run([ 'list' ]).catch(() => null), run([ 'groups' ]).catch(() => null),
				fs.exec(HIST, [ 'devices' ]).then(parse).catch(() => null),
				callIwDevs().then(ds => Promise.all((ds || []).map(dv => callAssoc(dv).catch(() => [])))).catch(() => [])
			]).then(([ l, g, h, wifi ]) => {
				if (request !== refreshNo) return;
				S.ok = !!(l && l.ok && Array.isArray(l.devices));
				if (S.ok) {
					S.devs = l.devices;
					const live = new Set(S.devs.map(d => d.mac));
					for (const cache of [ listItems, mapItems ]) for (const mac of cache.keys()) if (!live.has(mac)) cache.delete(mac);
				}
				S.groupsOk = !!(g && g.ok && Array.isArray(g.groups));
				if (S.groupsOk) {
					S.groups = g.groups;
					if (S.filter && !S.groups.some(group => group.name === S.filter)) S.filter = null;
				}
				const step = Number(h && h.info && h.info.step) || 15;
				S.history = !!(h && h.ts > 0 && h.now >= h.ts && h.now - h.ts <= Math.max(60, 3 * step));
				S.rate = {}; S.day = {};
				if (h) {
					(S.history ? h.rate || [] : []).forEach(r => { S.rate[r[0]] = [ r[1], r[2] ]; });
					(h.day || []).forEach(r => { S.day[r[0]] = [ r[1], r[2] ]; });
				}
				if (h && /^[0-9]{8}$/.test(h.today)) todayKey = String(h.today);
				sample(h, step);
				if (h && h.clientSpeed) S.clientSpeed = clientSpeed(h.clientSpeed, S.now);
				else if (S.clientSpeed) S.clientSpeed = {state:'unavailable',points:S.clientSpeed.points.filter(p=>p.ts<=S.now&&S.now-p.ts<=LIVE_SECONDS)};
				S.wifi = {}; S.sig = {};
				wifi.forEach(assoc => (assoc || []).forEach(c => {
					if (!c.mac) return;
					const mac = String(c.mac).toLowerCase();
					S.wifi[mac] = true;
					if (c.signal) S.sig[mac] = c.signal;
				}));
				draw();
			});
		}

		search.addEventListener('input', () => { S.query = fold(search.value.trim()); draw(); });
		window.addEventListener('resize', () => {
			const next = window.innerWidth < 900;
			if (next === narrow) return;
			narrow = next;
			root.classList.toggle('nf-dv-narrow', narrow);
			draw();
		});
		dialog.addEventListener('cancel', e => { e.preventDefault(); closeDevice(); });
		// Inert backdrop events target the dialog. Only its scroll pane may scroll.
		for (const type of [ 'wheel', 'touchmove' ]) dialog.addEventListener(type, e => {
			if (e.touches && e.touches.length > 1 || e.ctrlKey) return;
			const body = e.target.closest('.nf-dv-detail-scroll');
			if (!body || body.scrollHeight <= body.clientHeight) e.preventDefault();
		}, { passive: false });
		dialog.addEventListener('click', e => {
			if (e.target !== dialog) return;
			const r = dialog.getBoundingClientRect();
			if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeDevice();
		});
		mapBox.append(E('p', { class: 'nf-dv-map-note' }, [ _('На схеме устройства сгруппированы по данным роутера, без указания физических соединений.') ]),
			mapHub, mapLanes, mapUnknown, mapEmpty);
		roster.append(E('div', { class: 'nf-dv-toolbar' }, [ search, sort, E('div', { class: 'nf-dv-modes', role: 'group', 'aria-label': _('Вид списка устройств') }, [ listMode, mapMode ]) ]),
			chips, problem, listBox, mapBox);
		root.append(E('style', {}, DVCSS), E('h2', { class: 'nf-dv-top' }, [ _('Устройства') ]), noteEl, stats,
			E('div', { class: 'nf-dv-grid' }, [ roster, side ]), dialog,
			E('details', { class: 'nf-dv-catalog' }, [ E('summary', {}, [ glyph('group', 18), E('span', {}, [ _('Группы') ]) ]), grpBox ]));
		draw();
		refresh();
		poll.add(() => { if (document.hidden) return; S.note = S.busy ? S.note : ''; return refresh(); }, EVERY);
		requestAnimationFrame(() => {
			nfmApplyTheme(root);
			new MutationObserver(() => nfmApplyTheme(root)).observe(document.documentElement, { attributes: true, attributeFilter: [ 'data-darkmode', 'data-theme', 'class', 'style' ] });
			window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => nfmApplyTheme(root));
		});
		if (readOnly) root.prepend(E('p', { class: 'alert-message notice' }, [ _('Только просмотр. Для изменений войдите с правами записи.') ]));
		return root;
	},

	handleSave: null, handleSaveApply: null, handleReset: null
});
