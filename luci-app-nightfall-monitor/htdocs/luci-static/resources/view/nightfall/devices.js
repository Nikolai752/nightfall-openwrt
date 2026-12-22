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

const callIwDevs = rpc.declare({ object: 'iwinfo', method: 'devices', expect: { devices: [] } });
const callAssoc = rpc.declare({ object: 'iwinfo', method: 'assoclist', params: [ 'device' ], expect: { results: [] } });

const ICONS = [
	[ 'phone', '📱', _('Телефон') ], [ 'laptop', '💻', _('Ноутбук') ], [ 'pc', '🖥️', _('Компьютер') ], [ 'tablet', '📲', _('Планшет') ],
	[ 'tv', '📺', _('Телевизор') ], [ 'console', '🎮', _('Приставка') ], [ 'speaker', '🔊', _('Колонка') ], [ 'camera', '📷', _('Камера') ],
	[ 'printer', '🖨️', _('Принтер') ], [ 'iot', '💡', _('Умный дом') ], [ 'watch', '⌚', _('Часы') ], [ 'router', '📡', _('Роутер/точка') ], [ 'other', '◇', _('Другое') ]
];
const ICON = {}; ICONS.forEach(i => { ICON[i[0]] = i[1]; });
const GUESS = [
	[ /iphone|android|galaxy|pixel|redmi|xiaomi|poco|honor|huawei|oppo|realme|phone|телефон|手机|电话/i, 'phone' ], [ /ipad|tablet|планшет|平板/i, 'tablet' ],
	[ /macbook|laptop|notebook|thinkpad|ноутбук|笔记本/i, 'laptop' ], [ /desktop|\bpc\b|imac|компьют|电脑/i, 'pc' ], [ /tv|телев|bravia|webos|roku|chromecast|appletv|电视/i, 'tv' ],
	[ /playstation|ps[345]|xbox|nintendo|switch|steam/i, 'console' ], [ /echo|alice|алиса|speaker|sonos|колонк|音箱|音响/i, 'speaker' ], [ /cam|камер|ipc|reolink|hikvision|摄像头|相机/i, 'camera' ],
	[ /printer|принтер|epson|canon|brother|hp.?laser|打印机/i, 'printer' ], [ /watch|часы|band|手表/i, 'watch' ], [ /esp|tasmota|shelly|plug|lamp|bulb|sensor|tuya|zigbee|hue/i, 'iot' ],
	[ /ap|wifi|repeater|extender|mesh|router/i, 'router' ]
];

/* значки устройств: один набор линий, рисуется цветом текста темы */
const SHAPES = {
	phone: [ [ 'rect', { x: 7, y: 2, width: 10, height: 20, rx: 2.5 } ], [ 'path', { d: 'M11 18.5h2' } ] ],
	tablet: [ [ 'rect', { x: 4, y: 3, width: 16, height: 18, rx: 2 } ], [ 'path', { d: 'M11 18h2' } ] ],
	laptop: [ [ 'rect', { x: 5, y: 5, width: 14, height: 10, rx: 1.5 } ], [ 'path', { d: 'M2 19h20' } ] ],
	pc: [ [ 'rect', { x: 3, y: 4, width: 18, height: 12, rx: 2 } ], [ 'path', { d: 'M9 20h6M12 16v4' } ] ],
	tv: [ [ 'rect', { x: 3, y: 6, width: 18, height: 12, rx: 2 } ], [ 'path', { d: 'M9 3l3 3 3-3' } ] ],
	console: [ [ 'rect', { x: 2, y: 8, width: 20, height: 9, rx: 4.5 } ], [ 'path', { d: 'M7 12.5h3M8.5 11v3' } ], [ 'circle', { cx: 15.5, cy: 12, r: .6 } ], [ 'circle', { cx: 17.5, cy: 13.5, r: .6 } ] ],
	speaker: [ [ 'rect', { x: 6, y: 2, width: 12, height: 20, rx: 3 } ], [ 'circle', { cx: 12, cy: 15, r: 3.5 } ], [ 'circle', { cx: 12, cy: 7, r: 1 } ] ],
	camera: [ [ 'path', { d: 'M2 8h4l2-3h8l2 3h4v11H2z' } ], [ 'circle', { cx: 12, cy: 13, r: 3.5 } ] ],
	printer: [ [ 'path', { d: 'M7 9V3h10v6' } ], [ 'rect', { x: 3, y: 9, width: 18, height: 8, rx: 2 } ], [ 'rect', { x: 7, y: 14, width: 10, height: 7 } ] ],
	iot: [ [ 'path', { d: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.1 1 1.9v.2h5v-.2c0-.8.4-1.4 1-1.9A6 6 0 0 0 12 3z' } ] ],
	watch: [ [ 'rect', { x: 7, y: 6, width: 10, height: 12, rx: 3 } ], [ 'path', { d: 'M9 6l.7-3h4.6l.7 3M9 18l.7 3h4.6l.7-3M12 10v2.5l1.5 1' } ] ],
	router: [ [ 'rect', { x: 3, y: 13, width: 18, height: 7, rx: 2 } ], [ 'path', { d: 'M7 16.5h.01M11 16.5h.01M12 13V9M8.5 7a5 5 0 0 1 7 0M6 4.5a8.5 8.5 0 0 1 12 0' } ] ],
	other: [ [ 'rect', { x: 4, y: 5, width: 16, height: 14, rx: 3 } ], [ 'path', { d: 'M8 15h.01m4 0h.01m4 0h.01' } ] ],
	group: [ [ 'circle', { cx: 9, cy: 8, r: 3 } ], [ 'path', { d: 'M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6' } ], [ 'circle', { cx: 17, cy: 9, r: 2.4 } ], [ 'path', { d: 'M16 14.2c2.8.2 5 2.4 5 5.3' } ] ]
};
/* значок как вложенный SVG: size в пикселях, x и y только внутри карты */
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
.nf-dv-icon { display:inline-grid; width:36px; height:36px; place-items:center; flex:none; border-radius:10px; color:var(--dv-accent); background:var(--dv-highlight); }
.nf-dv-item > .nf-dv-icon { grid-area:icon; }
.nf-dv-identity { grid-area:identity; min-width:0; line-height:1.3; }
.nf-dv-identity b, .nf-dv-map-node b { display:block; min-width:0; color:var(--dv-text); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.nf-dv-meta { display:flex; min-width:0; flex-wrap:wrap; gap:2px 6px; margin-top:3px; color:var(--dv-dim); font-size:12px; }
.nf-dv-meta > span { min-width:0; overflow-wrap:anywhere; }
.nf-dv-state { display:inline-flex; align-items:center; gap:4px; white-space:nowrap; }
.nf-dv-state::before { content:""; flex:none; width:6px; height:6px; border-radius:50%; background:var(--dv-dim); }
.nf-dv-state.online::before { background:var(--dv-live); }
.nf-dv-state.limited::before { background:var(--dv-stop); }
.nf-dv-chevron { grid-area:chevron; width:7px; height:7px; border-block-start:1.5px solid currentColor; border-inline-end:1.5px solid currentColor; transform:rotate(45deg); color:var(--dv-dim); }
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
.nf-dv-panel { display:flex; flex-direction:column; max-height:min(770px,calc(100vh - 100px)); max-height:min(770px,calc(100dvh - 100px)); }
.nf-dv-h { display:flex; align-items:center; gap:8px; padding:10px 12px; min-width:0; }
.nf-dv-h > div { flex:1; min-width:0; display:flex; flex-direction:column; gap:2px; overflow-wrap:anywhere; }
.nf-dv-h strong { display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; overflow:hidden; }
.nf-dv-x { flex:none; width:44px; height:44px; padding:0; border-color:var(--dv-line); font-size:20px; }
.nf-dv-detail-scroll { min-height:0; padding:0 12px 12px; overflow:auto; overscroll-behavior:contain; }
.nf-dv-panel .nf-dv-traffic { gap:8px; }
.nf-dv-panel .nf-dv-pair { padding:8px; border-radius:9px; background:var(--dv-ctrl); font-size:14px; }
.nf-dv-kv { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:6px 10px; margin:10px 0; }
.nf-dv-kv > div { display:flex; flex-direction:column; min-width:0; }
.nf-dv-kv b { font-size:13px; overflow-wrap:anywhere; }
.nf-dv-kv .mono { font-family:ui-monospace,Consolas,monospace; }
.nf-dv-dialog { box-sizing:border-box; inset:auto 0 0; margin:auto auto 0; width:min(100%,560px); max-width:none; max-height:min(87vh,720px); max-height:min(87dvh,720px);
  padding:0 0 env(safe-area-inset-bottom); border:1px solid var(--dv-line); border-radius:16px 16px 0 0;
  background:color-mix(in srgb,var(--dv-card) 48%,var(--dv-fallback)); color:var(--dv-text); overflow:hidden; overscroll-behavior:contain; }
.nf-dv-dialog .nf-dv-panel { max-height:inherit; border:0; background:transparent; }
.nf-dv-dialog::backdrop { background:rgba(0,0,0,.49); }
html:has(.nf-dv) { scrollbar-gutter:stable; }
html:has(.nf-dv-dialog[open]) { overflow:hidden; }
.nf-dv-disclosure { margin-top:8px; border:1px solid var(--dv-line); border-radius:9px; }
.nf-dv-disclosure > summary, .nf-dv-catalog > summary { box-sizing:border-box; cursor:pointer; font-weight:650; padding:10px 12px; min-height:43px; overflow-wrap:anywhere; }
.nf-dv-disclosure[open] > summary, .nf-dv-catalog[open] > summary { border-bottom:1px solid var(--dv-line); }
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
  .nf-dv-item { grid-template-columns:32px minmax(0,1fr) 10px; grid-template-areas:"icon identity chevron" "icon traffic chevron"; gap:4px 8px; }
  .nf-dv-item > .nf-dv-icon { width:32px; height:32px; align-self:start; }
  .nf-dv-item .nf-dv-traffic { grid-template-columns:minmax(0,1.3fr) minmax(0,1fr); }
}
/* Keep RX/TX on separate lines on phones so live rates cannot resize the list. */
@container device-roster (400px < width <= 530px) {
  .nf-dv-item .nf-dv-pair { flex-flow:row wrap; gap:2px 5px; }
  .nf-dv-item .nf-dv-pair small { flex:0 0 100%; }
}
.nf-dv-narrow .nf-dv-grid { grid-template-columns:minmax(0,1fr); }
.nf-dv-narrow .nf-dv-side { position:static; }
.nf-dv-narrow .nf-dv-mode, .nf-dv-narrow .nf-dv-chip { min-height:40px; }
`;

return view.extend({
	load() { return Promise.resolve(); },

	render() {
		const S = { devs: [], groups: [], groupsOk: false, rate: {}, day: {}, sig: {}, wifi: {}, history: false,
			sel: null, filter: null, query: '', mode: 'list', note: '', noteMac: null, busy: false, ok: null };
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
		const grpBox = E('div', { class: 'nf-dv-groups' });
		const chips = E('div', { class: 'nf-dv-chips', role: 'group', 'aria-label': _('Группы') });
		const noteEl = E('div', { class: 'nf-dv-note nf-dv-toast', role: 'status' });
		const problem = E('p', { class: 'nf-dv-problem', hidden: '' }, [ _('Нет ответа от роутера. Выйдите и войдите в LuCI снова: права доступа обновляются при входе.') ]);
		const search = E('input', { class: 'nf-dv-search', type: 'search', placeholder: _('Имя, IP или MAC'), 'aria-label': _('Поиск устройств') });
		const toggle = (mode, label) => E('button', { type: 'button', class: 'nf-dv-mode', 'aria-controls': 'nf-dv-' + mode,
			click: () => { if (S.mode !== mode) { S.mode = mode; draw(); } } }, [ label ]);
		const listMode = toggle('list', _('Список')), mapMode = toggle('map', _('Карта'));
		const listItems = new Map(), mapItems = new Map();
		let panel = null, returnFocus = null, mapKey = '', refreshNo = 0;
		const isDialog = () => narrow && typeof dialog.showModal === 'function';

		const run = args => fs.exec(BLOCK, args).then(parse);
		function act(args, ok) {
			if (S.busy) return;
			S.busy = true;
			const owner = args[1] === S.sel ? S.sel : null;
			run(args).then(r => {
				S.busy = false;
				S.noteMac = owner;
				S.note = r && r.ok ? ok : ((r && r.error) || _('Нет ответа от роутера. Выйдите и войдите в LuCI снова (права обновляются при входе).'));
				refresh();
			}).catch(() => { S.busy = false; S.noteMac = owner; S.note = _('Не получилось выполнить команду.'); refresh(); });
		}

		function setText(el, value) { if (el.textContent !== value) el.textContent = value; }
		function setIcon(el, kind, size) {
			if (el.dataset.kind === kind) return;
			el.dataset.kind = kind;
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
			if (d.enforcement === 'ipv4' || d.enforcement === 'pending') return status(d);
			return d.active ? ({
				manual: _('Отключено вручную'), gmanual: _('Отключено группой'), quota: _('Лимит исчерпан'), sched: _('Отключено по расписанию')
			}[d.reason] || status(d)) : status(d);
		}
		const fold = text => String(text || '').toLowerCase();
		function shown() {
			return S.devs.filter(d => (S.filter === null || (d.group || '') === S.filter) &&
				(!S.query || [ d.name, d.ip, d.mac, d.group ].some(v => fold(v).includes(S.query))))
				.sort((a, b) => Number(!!b.online) - Number(!!a.online) || show(a).localeCompare(show(b), NF_LOC) || a.mac.localeCompare(b.mac));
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
			const rates = traffic();
			const node = E('button', { type: 'button', class: 'nf-dv-item', 'data-mac': mac, click: e => pick(mac, e.currentTarget) }, [
				icon, E('span', { class: 'nf-dv-identity' }, [ name, E('span', { class: 'nf-dv-meta' }, [ state, ip, link, group ]) ]),
				rates.node, E('span', { class: 'nf-dv-chevron', 'aria-hidden': 'true' }) ]);
			return {
				node, update(d) {
					triggerState(node, d);
					setIcon(icon, iconOf(d), 21);
					setText(name, show(d)); name.title = show(d);
					setText(state, status(d)); state.classList.toggle('online', !!d.online); state.classList.toggle('limited', !!d.active);
					setText(ip, d.ip || ''); ip.hidden = !d.ip;
					const conn = connection(d);
					setText(link, conn || (d.online ? _('Не определено') : '')); link.hidden = !conn && !d.online;
					setText(group, d.group || ''); group.hidden = !d.group;
					rates.update(d);
				}
			};
		}
		function mapItem(mac) {
			const icon = E('span', { class: 'nf-dv-icon' }), name = E('b'), live = E('small');
			const node = E('button', { type: 'button', class: 'nf-dv-map-node', 'data-mac': mac, click: e => pick(mac, e.currentTarget) }, [ icon, name, live ]);
			return {
				node, update(d) {
					triggerState(node, d);
					setIcon(icon, iconOf(d), 21); setText(name, show(d)); name.title = show(d);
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
		function disclosure(label, children) {
			return E('details', { class: 'nf-dv-disclosure' }, [ E('summary', {}, [ label ]), E('div', { class: 'nf-dv-disclosure-body' }, children) ]);
		}
		function syncInput(field, value) {
			const prev = field.dataset.base;
			if (prev === undefined || field.value === prev) field.value = value;
			field.dataset.base = value;
		}
		function detail(d) {
			const mac = d.mac, rates = traffic();
			let current = d, groupKey = '';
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
					notice, warning, rates.node,
					E('div', { class: 'nf-dv-kv' }, [ E('div', {}, [ E('small', {}, [ _('Подключение') ]), link ]),
						E('div', {}, [ E('small', {}, [ 'IP' ]), ip ]),
						E('div', {}, [ E('small', {}, [ 'MAC' ]), E('b', { class: 'mono' }, [ mac ]) ]) ]),
					bar,
					disclosure(_('Имя и группа'), [ E('div', { class: 'nf-dv-row' }, [ name, icon, grp, meta ]) ]),
					disclosure(_('Доступ и расписание'), [
						E('div', { class: 'nf-dv-row' }, [ access ]), schedule.node,
						E('div', { class: 'nf-dv-row' }, [ E('span', {}, [ _('Лимит в сутки') ]), q, E('span', {}, [ _('МБ') ]), saveLimit ]) ])
				])
			]);
			return {
				mac, node, close,
				update(next) {
					current = next;
					setIcon(iconMark, iconOf(next), 23);
					setText(nameLabel, show(next)); nameLabel.title = show(next);
					setText(state, specificStatus(next)); setText(ip, next.ip || '—');
					const conn = connection(next), sig = S.sig[mac.toLowerCase()];
					setText(link, conn === 'Wi-Fi' && sig ? conn + ' · ' + sig + _(' дБм') : (conn || (next.online ? _('Не определено') : '—')));
					setText(notice, isDialog() && S.noteMac === mac ? S.note : '');
					rates.update(next);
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
					access.disabled = groupOnly || (!!next.shared && !restore);
					setText(access, restore ? (next.manual ? _('Вернуть интернет') : _('Вернуть на сегодня')) :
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
				if (!dialog.open && dialog.isConnected) dialog.showModal();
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
		dialog.addEventListener('click', e => {
			if (e.target !== dialog) return;
			const r = dialog.getBoundingClientRect();
			if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeDevice();
		});
		mapBox.append(E('p', { class: 'nf-dv-map-note' }, [ _('На схеме устройства сгруппированы по данным роутера, без указания физических соединений.') ]),
			mapHub, mapLanes, mapUnknown, mapEmpty);
		roster.append(E('div', { class: 'nf-dv-toolbar' }, [ search, E('div', { class: 'nf-dv-modes', role: 'group', 'aria-label': _('Вид списка устройств') }, [ listMode, mapMode ]) ]),
			chips, problem, listBox, mapBox);
		root.append(E('style', {}, DVCSS), E('h2', { class: 'nf-dv-top' }, [ _('Устройства') ]), noteEl,
			E('div', { class: 'nf-dv-grid' }, [ roster, side ]), dialog,
			E('details', { class: 'nf-dv-catalog' }, [ E('summary', {}, [ _('Группы') ]), grpBox ]));
		draw();
		refresh();
		poll.add(() => { if (document.hidden) return; S.note = S.busy ? S.note : ''; return refresh(); }, EVERY);
		requestAnimationFrame(() => {
			nfmApplyTheme(root);
			new MutationObserver(() => nfmApplyTheme(root)).observe(document.documentElement, { attributes: true, attributeFilter: [ 'data-darkmode', 'data-theme', 'class', 'style' ] });
			window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => nfmApplyTheme(root));
		});
		if (typeof L !== 'undefined' && typeof L.hasViewPermission === 'function' && L.hasViewPermission() === false) root.prepend(E('p', { class: 'alert-message notice' }, [ _('Только просмотр. Для изменений войдите с правами записи.') ]));
		return root;
	},

	handleSave: null, handleSaveApply: null, handleReset: null
});
