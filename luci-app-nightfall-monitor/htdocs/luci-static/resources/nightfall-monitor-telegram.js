'use strict';
'require baseclass';

function SVG(tag, attrs, children) {
	const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
	for (const k in attrs || {})
		el.setAttribute(k, attrs[k]);
	for (const c of [].concat(children || []))
		if (c != null) el.appendChild(c);
	return el;
}

function tgPageIcon(name) {
	const shapes = {
		send: [ [ 'path', { d: 'M22 2 11 13' } ], [ 'path', { d: 'm22 2-7 20-4-9-9-4 20-7Z' } ] ],
		bell: [ [ 'path', { d: 'M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4' } ] ],
		menu: [ [ 'path', { d: 'M4 6h16M4 12h16M4 18h10' } ] ],
		clean: [ [ 'path', { d: 'M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z' } ] ],
		widget: [ [ 'rect', { x: 3, y: 3, width: 8, height: 8, rx: 2 } ], [ 'rect', { x: 13, y: 3, width: 8, height: 8, rx: 2 } ], [ 'rect', { x: 3, y: 13, width: 8, height: 8, rx: 2 } ], [ 'rect', { x: 13, y: 13, width: 8, height: 8, rx: 2 } ] ],
		users: [ [ 'circle', { cx: 9, cy: 8, r: 3 } ], [ 'path', { d: 'M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 5.2a3 3 0 0 1 0 5.6M21 20c0-2.5-1.5-4.6-3.6-5.5' } ] ],
		bot: [ [ 'rect', { x: 3, y: 7, width: 18, height: 13, rx: 3 } ], [ 'path', { d: 'M12 3v4M8 13h.01M16 13h.01M9 17h6' } ] ],
		route: [ [ 'circle', { cx: 6, cy: 18, r: 2 } ], [ 'circle', { cx: 18, cy: 6, r: 2 } ], [ 'path', { d: 'M8 18h3a4 4 0 0 0 4-4V10a4 4 0 0 1 4-4' } ] ],
		proxy: [ [ 'path', { d: 'M4 7h15l-3-3M20 17H5l3 3' } ] ],
		shield: [ [ 'path', { d: 'M12 3 20 6v6c0 4.5-3.2 7.7-8 9-4.8-1.3-8-4.5-8-9V6z' } ], [ 'path', { d: 'm9 12 2 2 4-4' } ] ],
		settings: [ [ 'circle', { cx: 12, cy: 12, r: 3 } ], [ 'path', { d: 'm19.4 15 .1.1 1.1.9-1.5 2.6-1.4-.6a8 8 0 0 1-1.5.9l-.2 1.5h-3l-.2-1.5a8 8 0 0 1-1.5-.9l-1.4.6-1.5-2.6 1.1-.9a7 7 0 0 1 0-1.8l-1.1-.9 1.5-2.6 1.4.6a8 8 0 0 1 1.5-.9l.2-1.5h3l.2 1.5a8 8 0 0 1 1.5.9l1.4-.6 1.5 2.6-1.1.9a7 7 0 0 1 0 1.7z' } ] ]
	};
	const svg = SVG('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false' });
	(shapes[name] || shapes.send).forEach(([tag, attrs]) => svg.appendChild(SVG(tag, attrs)));
	return svg;
}

/* учёт вызовов Bot API за 24 часа: метод, источник (бот / уведомления / проверка из LuCI), число и ошибки; тексты и токен не хранятся */
const TG_SRC = { bot: [ _('бот'), 'var(--tg-cyan)' ], notify: [ _('уведомления'), 'var(--tg-blue)' ], health: [ _('проверки'), 'var(--nfm-dim)' ] };
function tgCallsView(calls) {
	const rows = {}, tot = { bot: 0, notify: 0, health: 0 };
	(calls || []).forEach(c => {
		const r = rows[c[1]] || (rows[c[1]] = { n: 0, f: 0, s: {} });
		r.n += c[2]; r.f += c[3]; r.s[c[0]] = (r.s[c[0]] || 0) + c[2]; tot[c[0]] = (tot[c[0]] || 0) + c[2];
	});
	const list = Object.keys(rows).map(k => [ k, rows[k] ]).sort((a, b) => b[1].n - a[1].n).slice(0, 7);
	if (!list.length) return E('div', { class: 'nfm-tg-chart-empty' }, _('Вызовов Telegram API за 24 часа пока нет.'));
	const max = list[0][1].n, all = Object.keys(tot).reduce((a, k) => a + tot[k], 0);
	return E('div', { class: 'nfm-tg-calls' }, [
		E('div', { class: 'nfm-tg-calls-head' }, [ E('b', {}, _('Вызовы API за 24 ч')), E('small', {}, _('всего ') + all + ' · ' + Object.keys(TG_SRC).filter(k => tot[k]).map(k => TG_SRC[k][0] + ' ' + tot[k]).join(' · ')) ]),
		...list.map(([ m, r ]) => E('div', { class: 'nfm-tg-call', title: Object.keys(r.s).map(k => (TG_SRC[k] ? TG_SRC[k][0] : k) + ': ' + r.s[k]).join(', ') }, [
			E('span', { class: 'nfm-tg-call-name' }, m),
			E('span', { class: 'nfm-tg-call-bar' }, Object.keys(r.s).map(k => E('i', { style: 'width:' + (r.s[k] / max * 100).toFixed(1) + '%;background:' + (TG_SRC[k] ? TG_SRC[k][1] : 'var(--nfm-dim)') }))),
			E('span', { class: 'nfm-tg-call-n' + (r.f ? ' is-bad' : '') }, r.n + (r.f ? ' · ' + _('ош. ') + r.f : ''))
		]))
	]);
}

/* ---- Telegram: графики доступности бота и задержки API (чистый SVG, без внешних библиотек) ---- */
function tgAgo(sec) {
	sec = Math.max(0, Math.round(sec));
	if (sec < 60) return sec + _(' с');
	if (sec < 3600) return Math.floor(sec / 60) + _(' мин');
	if (sec < 86400) return Math.floor(sec / 3600) + _(' ч ') + Math.floor(sec % 3600 / 60) + _(' мин');
	return Math.floor(sec / 86400) + _(' дн ') + Math.floor(sec % 86400 / 3600) + _(' ч');
}
function tgClock(ts) { const d = new Date(ts * 1000); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
function tgEventClock(ts) { const d = new Date(ts * 1000); return tgClock(ts) + ':' + String(d.getSeconds()).padStart(2, '0'); }
function tgApiStats(samples) {
	const ok = (samples || []).filter(s => s[1] === 1 && s[2] >= 0), ms = ok.map(s => s[2]), total = (samples || []).length;
	return {
		total, ok: ok.length, fail: total - ok.length,
		last: ms.length ? ms[ms.length - 1] : null,
		avg: ms.length ? Math.round(ms.reduce((a, b) => a + b, 0) / ms.length) : null,
		min: ms.length ? Math.min.apply(null, ms) : null, max: ms.length ? Math.max.apply(null, ms) : null,
		loss: total ? Math.round((total - ok.length) * 1000 / total) / 10 : null
	};
}
/* сводка за сутки считается на роутере по всем проверкам (в списке точек старые прорежены) */
function tgStatFor(log) {
	const ss = tgApiStats(log && log.api || []), st = log && log.stat;
	if (st && st.n > 0) {
		ss.total = st.n; ss.fail = st.fail; ss.loss = Math.round(st.fail * 1000 / st.n) / 10;
		if (st.avg >= 0) ss.avg = st.avg;
		if (st.max >= 0) ss.max = st.max;
	}
	return ss;
}
/* из чего складывается задержка: DNS, соединение, TLS-рукопожатие, ожидание ответа Telegram (среднее по проверкам за сутки) */
const TG_PARTS = [ [ 'DNS', 'var(--tg-blue)' ], [ _('Соединение'), 'var(--tg-cyan)' ], [ 'TLS', '#d9a64c' ], [ _('Ответ Telegram'), 'var(--tg-green)' ] ];
function tgHistoryParts(log) {
	const stat = log && log.stat && Array.isArray(log.stat.parts) ? log.stat.parts.map(Number) : null;
	if (stat && stat.length === 4 && stat.every(v => Number.isFinite(v) && v >= 0)) return stat;
	const rows = log && Array.isArray(log.api) ? log.api.filter(row =>
		Array.isArray(row) && Number(row[1]) === 1 && row.length >= 7 &&
		row.slice(3, 7).every(v => Number.isFinite(Number(v)) && Number(v) >= 0)) : [];
	if (!rows.length) return null;
	return [ 0, 1, 2, 3 ].map(i => Math.round(rows.reduce((sum, row) => sum + Number(row[i + 3]), 0) / rows.length));
}
function tgBreakdown(parts, last, currentOnly, rangeLabel) {
	const available = parts && parts.length === 4 ? parts.map(v => Number.isFinite(Number(v)) && Number(v) >= 0) : [ false, false, false, false ];
	const values = available.map((has, i) => has ? Number(parts[i]) : 0);
	const valid = available.some(Boolean), sum = values.reduce((a, b) => a + b, 0);
	if (!valid) return E('div', { class: 'nfm-tg-chart-empty' }, _('Пока нет данных по этапам задержки. Последняя успешная проверка не вернула полный тайминг curl.'));
	let big = values.findIndex((v, i) => available[i] && v === Math.max.apply(null, values.filter((x, j) => available[j])));
	const netShare = sum > 0 ? (values[0] + values[2]) / sum : 0;
	const lastOk = !currentOnly && last && last.length === 4 && last.every(v => Number.isFinite(Number(v)) && Number(v) >= 0);
	const shown = values.map((v, i) => E('span', {}, [ E('i', { style: 'background:' + TG_PARTS[i][1] }), TG_PARTS[i][0] + ' ', E('b', {}, available[i] ? v + _(' мс') : '—') ]));
	return E('div', { class: 'nfm-tg-parts' }, [
		E('div', { class: 'nfm-tg-detail-chart-title' }, [ E('b', {}, _('Разбивка задержки')), E('small', {}, (currentOnly ? _('последний запрос · ') : _('в среднем за ') + (rangeLabel || '24 ч') + ' · ') + (sum || 0) + _(' мс')) ]),
		E('div', { class: 'nfm-tg-parts-bar', role: 'img', 'aria-label': _('Разбор задержки по этапам') }, values.map((v, i) => available[i] ? E('i', { style: 'flex:' + Math.max(v, 0.5) + ';background:' + TG_PARTS[i][1], title: TG_PARTS[i][0] + ': ' + v + _(' мс') }) : null).filter(Boolean)),
		E('div', { class: 'nfm-tg-parts-list' }, shown),
		currentOnly ? E('div', { class: 'nfm-tg-note' }, available.every(Boolean) ? _('Показаны фактические этапы последнего запроса к Telegram API.') : _('Для части этапов curl не вернул отдельное время; доступные измерения показаны выше.')) :
			E('div', { class: 'nfm-tg-note' }, (available.every(Boolean) ? _('Дольше всего: ') + TG_PARTS[big][0].toLowerCase() + (sum ? ' (' + Math.round(values[big] * 100 / sum) + '%). ' : '. ') : _('Часть этапов не поддержана текущим способом соединения; показаны все доступные измерения. ')) +
				(netShare >= .5 ? _('Основное время уходит на DNS и TLS-рукопожатие, а не на сам ответ: это не обязательно медленный VPN. ') : '') +
				(lastOk ? _('Последняя проверка: DNS ') + last[0] + _(', соединение ') + last[1] + _(', TLS ') + last[2] + _(', ответ ') + last[3] + _(' мс.') : ''))
	]);
}
/* кольцо: доля успешных опросов бота */
function tgRing(pct) {
	const R = 34, C = 2 * Math.PI * R, has = pct != null;
	const col = !has ? 'var(--nfm-dim)' : pct >= 99 ? 'var(--tg-green)' : pct >= 90 ? '#d9a64c' : '#e05252';
	return SVG('svg', { viewBox: '0 0 88 88', class: 'nfm-tg-ring', role: 'img', 'aria-label': has ? pct + '%' : _('нет данных') }, [
		SVG('circle', { cx: 44, cy: 44, r: R, fill: 'none', stroke: 'currentColor', 'stroke-opacity': '.14', 'stroke-width': 9 }),
		has ? SVG('circle', { cx: 44, cy: 44, r: R, fill: 'none', stroke: col, 'stroke-width': 9, 'stroke-linecap': 'round', 'stroke-dasharray': (C * pct / 100).toFixed(1) + ' ' + C.toFixed(1), transform: 'rotate(-90 44 44)' }) : null,
		(() => { const t = SVG('text', { x: 44, y: 49, 'text-anchor': 'middle', 'font-size': has ? 17 : 13, 'font-weight': 800, fill: 'currentColor' }); t.textContent = has ? (pct >= 100 ? '100' : pct.toFixed(1)) + '%' : '—'; return t; })()
	]);
}
/* 48 столбиков по 30 минут за сутки: зелёный — все опросы удались, жёлтый/красный — были ошибки, серый — данных нет */
function tgBars(buckets, now) {
	const W = 7, H = 44, svg = SVG('svg', { viewBox: '0 0 ' + (48 * W) + ' ' + H, preserveAspectRatio: 'none', class: 'nfm-tg-bars', role: 'img', 'aria-label': _('Доступность бота по получасам за 24 часа') });
	for (let i = 0; i < 48; i++) {
		const b = buckets[i] || [ 0, 0 ], n = b[0] + b[1], fr = n ? b[1] / n : 0;
		const col = !n ? 'currentColor' : fr === 0 ? 'var(--tg-green)' : fr < .25 ? '#d9a64c' : '#e05252';
		const rect = SVG('rect', { x: i * W + 1, y: n ? 2 : H - 8, width: W - 2, height: n ? H - 4 : 6, rx: 2, fill: col, 'fill-opacity': n ? .92 : .13 });
		const tt = SVG('title'), t0 = now ? now - 86400 + i * 1800 : 0;
		tt.textContent = (t0 ? tgClock(t0) + '–' + tgClock(t0 + 1800) + ' · ' : '') + (n ? Math.round(b[0] * 1000 / n) / 10 + '% ' + _('успешных опросов') : _('нет данных'));
		rect.appendChild(tt); svg.appendChild(rect);
	}
	return svg;
}
/* линия задержки: сбои отмечены красными метками внизу */
function tgLine(samples, opts) {
	opts = opts || {};
	const W = 400, H = opts.h || 120, L = 54, B = 16, T = 10, R = 8, pts = samples || [];
	const okp = pts.filter(s => s[1] === 1 && s[2] >= 0);
	if (!pts.length) return E('div', { class: 'nfm-tg-chart-empty' }, _('Проверок Telegram API пока нет.'));
	const mx = okp.length ? Math.max.apply(null, okp.map(s => s[2])) : 0, need = mx * 1.1, top = [ 100, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000, 2500, 3000, 4000, 5000, 7500, 10000 ].find(v => v >= need) || Math.ceil(need / 1000) * 1000;
	const single = pts.length === 1, t0 = single ? pts[0][0] - 30 : pts[0][0], t1 = single ? pts[0][0] + 30 : pts[pts.length - 1][0], span = Math.max(1, t1 - t0);
	const X = ts => L + (ts - t0) / span * (W - L - R), Y = ms => T + (1 - ms / top) * (H - T - B);
	const svg = SVG('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'nfm-tg-line', style: 'overflow:visible', role: 'img', 'aria-label': _('График задержки Telegram API'),
		'data-range': opts.range || '', 'data-sample-count': pts.length, 'data-success-count': okp.length,
		'data-failure-count': pts.length - okp.length });
	for (let g = 0; g <= 2; g++) {
		const v = top * g / 2, y = Y(v);
		svg.appendChild(SVG('line', { x1: L, x2: W - R, y1: y, y2: y, stroke: 'currentColor', 'stroke-opacity': '.12' }));
		const t = SVG('text', { x: L - 5, y: y + 3, 'text-anchor': 'end', 'font-size': 9, fill: 'currentColor', 'fill-opacity': '.6' }); t.textContent = Math.round(v) + (g === 2 ? _(' мс') : ''); svg.appendChild(t);
	}
	if (okp.length) {
		const line = okp.map((s, i) => (i ? 'L' : 'M') + X(s[0]).toFixed(1) + ' ' + Y(s[2]).toFixed(1)).join(' ');
		if (okp.length > 1) svg.appendChild(SVG('path', { d: line + ' L' + X(okp[okp.length - 1][0]).toFixed(1) + ' ' + (H - B) + ' L' + X(okp[0][0]).toFixed(1) + ' ' + (H - B) + ' Z', fill: 'var(--tg-cyan)', 'fill-opacity': '.12' }));
		if (okp.length > 1) svg.appendChild(SVG('path', { d: line, fill: 'none', stroke: 'var(--tg-cyan)', 'stroke-width': 1.8, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
		if (okp.length === 1) svg.appendChild(SVG('circle', { cx: X(okp[0][0]), cy: Y(okp[0][2]), r: 4, fill: 'var(--tg-cyan)', stroke: 'var(--nfm-card)', 'stroke-width': 2 }));
	}
	pts.filter(s => s[1] !== 1).forEach(s => svg.appendChild(SVG('rect', { x: X(s[0]) - 2, y: H - B - 11, width: 4, height: 11, rx: 2, fill: '#e05252' })));
	[ [ t0, 'start' ], [ t1, 'end' ] ].forEach(([ ts, a ]) => { const t = SVG('text', { x: a === 'start' ? L : W - R, y: H - 3, 'text-anchor': a, 'font-size': 9, fill: 'currentColor', 'fill-opacity': '.6' }); t.textContent = single ? (a === 'start' ? _('сейчас') : _('последний замер')) : tgClock(ts); svg.appendChild(t); });
	return svg;
}

return baseclass.extend({
	SVG, tgPageIcon, tgCallsView,
	tgAgo, tgClock, tgEventClock,
	tgApiStats, tgStatFor, tgHistoryParts,
	tgBreakdown, tgRing, tgBars,
	tgLine
});
