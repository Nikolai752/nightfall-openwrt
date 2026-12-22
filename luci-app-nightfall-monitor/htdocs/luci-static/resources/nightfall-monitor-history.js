'use strict';
'require baseclass';

const HEAT = {
	cpu: [ _('Процессор'), r => r[1], v => Math.round(v) + '%' ],
	mem: [ _('Память'), r => r[2], v => Math.round(v) + '%' ],
	ping: [ _('Пинг'), r => r[7], v => Math.round(v) + _(' мс') ],
	net: [ _('Трафик'), r => (r[4] >= 0 && r[5] >= 0) ? r[4] + r[5] : null, v => (v * 8 / 1e6).toFixed(1) + _(' Мбит/с') ]
};

return baseclass.extend({
	build({ S, T, card, ui, chart, Format,
		Traffic, RANGES, MISSING, refresh, tick, hints,
		routerIps, names, devId, devIcon, callHistory, legendDot,
		flashBox, dskBody, loadDisks, dskMsg, xLabels, usualCurve,
		fmtTs, trEv }) {
		const { nf0, nf1, NF_LOC, rateText, fmtBytes, niceCeil } = Format;
		const {
			trafficBytes, sumMonitorAppDeviceTraffic, monitorDeviceDisplayName,
			normalizeMonitorIp, monitorBuildIpMacMap, sumMonitorDeviceDailyTraffic
		} = Traffic;

		/* history tab */
		const rangeBtns = {};
		const rangeTabs = E('div', { class: 'nfm-tabs nfm-history-range-tabs' }, Object.keys(RANGES).map(k =>
			rangeBtns[k] = E('button', { class: 'nfm-tab', click: () => { S.range = k; S.hist = undefined; S.at.hist = 0; refresh(); tick(); } }, RANGES[k][2])));
		const histNote = E('div', { class: 'nfm-hint', hidden: '' });
		const histMain = chart({ right: true, height: 240,
			series: [ { key: 'cpuB', cls: 'c-base', fill: 0, label: _('Процессор обычно'), fmt: v => nf0.format(v) + '%' }, { key: 'cpu', cls: 'c-cpu', label: _('Процессор'), fmt: v => nf0.format(v) + '%' }, { key: 'mem', cls: 'c-mem', label: _('Память'), fmt: v => nf0.format(v) + '%' },
				{ key: 'temp', cls: 'c-temp', axis: 'right', fill: .12, label: _('Температура'), fmt: v => nf1.format(v) + ' °C' } ],
			fmtLeft: v => nf0.format(v) + '%', fmtRight: v => nf0.format(v) + '°' });
		const histPing = chart({ height: 200,
			series: [ { key: 'netB', cls: 'c-base', fill: 0, label: _('Интернет обычно'), fmt: v => nf1.format(v) + _(' мс') }, { key: 'gw', cls: 'c-up', fill: 0, gaps: true, label: _('Шлюз'), fmt: v => nf1.format(v) + _(' мс') }, { key: 'net', cls: 'c-down', fill: 0, gaps: true, label: _('Интернет'), fmt: v => nf1.format(v) + _(' мс') } ],
			fmtLeft: v => nf0.format(v) + _(' мс'), fmtRight: () => '' });
		const histNet = chart({ height: 200, series: [ { key: 'rxB', cls: 'c-base', fill: 0, label: _('Загрузка обычно'), fmt: rateText }, { key: 'rx', cls: 'c-down', label: _('Загрузка'), fmt: rateText }, { key: 'tx', cls: 'c-up', fill: .18, label: _('Отдача'), fmt: rateText } ],
			fmtLeft: v => rateText(v), fmtRight: () => '' });
		const evBox = E('div', { class: 'nfm-evlist' });
		const histInfo = E('div', { class: 'nfm-s', style: 'margin-top:10px' });
		const pingTiles = E('div', { class: 'nfm-tiles t4' }, [ [ 'pAvg', _('средняя задержка') ], [ 'pMax', _('максимум') ], [ 'pLoss', _('потери ответов') ], [ 'pCut', _('обрывов связи') ] ]
			.map(([ k, l ]) => E('div', { class: 'nfm-tile' }, [ l, T[k] = E('b', {}, '–') ])));

		const dayBody = E('div', { class: 'nfm-day' }, E('div', { class: 'nfm-empty' }, _('Загружаю…')));

		const heatBody = E('div', { class: 'nfm-heat' });
		const heatTabs = E('div', { class: 'nfm-tabs' }, Object.keys(HEAT).map(k =>
			E('button', { class: 'nfm-tab' + (k === 'cpu' ? ' on' : ''), type: 'button', 'data-k': k, click: ev => { S.heat = k; for (const b of heatTabs.children) b.classList.toggle('on', b === ev.currentTarget); renderHeat(); } }, HEAT[k][0])));
		function renderHeat() {
			const D = S.day, key = S.heat || 'cpu', H = HEAT[key];
			if (!D || !D.h || !D.h.info || !D.h.info.started) { heatBody.replaceChildren(E('div', { class: 'nfm-empty' }, D ? _('Нет данных') : _('Загружаю…'))); return; }
			const sum = [], cnt = [];
			for (let i = 0; i < 168; i++) { sum[i] = 0; cnt[i] = 0; }
			const now = new Date();
			/* подробные данные хранятся 7 суток; всё, что старше, берём из длинной истории (шаг 30 минут), если она уже накопилась */
			const fine = D.h.rows || [], t0 = fine.length ? fine[0][0] : Infinity;
			const old = ((S.lg && S.lg.rows) || []).filter(r => r[0] < t0);
			const all = old.concat(fine), span = all.length ? Math.max(1, Math.round((D.h.now - all[0][0]) / 86400)) : 0;
			for (const r of all) {
				const v = H[1](r); if (v == null || v < 0) continue;
				const d = new Date(r[0] * 1000), i = ((d.getDay() + 6) % 7) * 24 + d.getHours();
				sum[i] += v; cnt[i]++;
			}
			const avg = sum.map((x, i) => cnt[i] ? x / cnt[i] : null);
			const mx = Math.max(0, ...avg.filter(v => v != null)) || 1;
			const days = [ _('Пн'), _('Вт'), _('Ср'), _('Чт'), _('Пт'), _('Сб'), _('Вс') ];
			const grid = E('div', { class: 'nfm-heat-grid' });
			grid.appendChild(E('span'));
			for (let h = 0; h < 24; h++) grid.appendChild(E('span', { class: 'nfm-heat-h' }, h % 3 === 0 ? String(h) : ''));
			for (let d = 0; d < 7; d++) {
				grid.appendChild(E('span', { class: 'nfm-heat-d' + (d === (now.getDay() + 6) % 7 ? ' today' : '') }, days[d]));
				for (let h = 0; h < 24; h++) {
					const v = avg[d * 24 + h];
					grid.appendChild(E('span', { class: 'nfm-heat-c', style: v == null ? '' : `--hv:${Math.round(100 * v / mx)}%`, title: days[d] + ', ' + h + ':00 — ' + (v == null ? _('нет данных') : H[2](v)) }));
				}
			}
			heatBody.replaceChildren(grid, E('div', { class: 'nfm-note-s', style: 'margin-top:8px' }, _('Среднее по часам за ') + (span > 7 ? _('последние ') + span + _(' дн.') : _('последние 7 дней')) + _('. Тёмнее — меньше, ярче — больше (максимум ') + H[2](mx) + ').' + (avg.some(v => v == null) ? _(' Пустые клетки — время, за которое истории ещё нет: подробные данные хранятся 7 суток, а длинная история (до ') + ((D.h.info && D.h.info.hist_days) || 30) + _(' суток) копится с момента обновления до v1.14.0 и со временем заполнит карту.') : '')));
		}
		/* ---- Сводка недели: пиковые часы, самое «тяжёлое» устройство, средний пинг ---- */
		const wkBody = E('div', { class: 'nfm-wk' });
		function renderWeek() {
			const D = S.day;
			if (!D || !D.h || !D.h.info || !D.h.info.started) { wkBody.replaceChildren(E('div', { class: 'nfm-empty' }, D ? _('Нет данных') : _('Загружаю…'))); return; }
			const hs = new Array(24).fill(0), hc = new Array(24).fill(0), byDay = {};
			let ps = 0, pc = 0;
			for (const r of D.h.rows || []) {
				const d = new Date(r[0] * 1000), h = d.getHours();
				if (r[4] >= 0 && r[5] >= 0) { hs[h] += trafficBytes(r[4]) + trafficBytes(r[5]); hc[h]++; }
				if (r[7] >= 0) { const ping = trafficBytes(r[7]); ps += ping; pc++; const k = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(), t = byDay[k] || (byDay[k] = [ 0, 0 ]); t[0] += ping; t[1]++; }
			}
			const av = hs.map((x, i) => hc[i] ? x / hc[i] : 0);
			let bi = -1, bv = 0;
			for (let i = 0; i < 24; i++) { const v = av[i] + av[(i + 1) % 24] + av[(i + 2) % 24]; if (v > bv) { bv = v; bi = i; } }
			const hh = h => String(h % 24).padStart(2, '0') + ':00';
			const peak = bi < 0 ? [ '—', _('нет данных о трафике') ] : [ hh(bi) + '–' + hh(bi + 3), _('в среднем ') + (bv / 3 * 8 / 1e6).toFixed(1) + _(' Мбит/с') ];
			/* тяжёлое устройство */
			let heavy = [ '—', _('учёт по приложениям не включён или данных ещё нет') ];
			const A = S.wkA;
			if (A && ((A.hist || []).length || (A.day || []).length)) {
				const t = String(A.today || ''), base = /^\d{8}$/.test(t) ? new Date(+t.slice(0, 4), +t.slice(4, 6) - 1, +t.slice(6, 8)) : new Date();
				base.setDate(base.getDate() - 6);
				const from = base.getFullYear() * 10000 + (base.getMonth() + 1) * 100 + base.getDate();
				const top = sumMonitorAppDeviceTraffic(A, from, hints, S.devs && S.devs.neigh, S.wifi, routerIps, S.devs && S.devs.leases).filter(row => row.key !== 'router');
				if (top.length) {
					const name = row => monitorDeviceDisplayName(row.ip, row.mac, hints, S.devs && S.devs.leases, names[row.ip]);
					heavy = [ name(top[0]), fmtBytes(top[0].total) + _(' за неделю') + (top[1] ? _(' · дальше ') + fmtBytes(top[1].total) : '') ];
				}
			}
			/* пинг */
			let ping = [ '—', _('нет данных о задержке') ];
			if (pc) {
				const dk = Object.keys(byDay).sort(), worst = dk.reduce((w, k) => (!w || byDay[k][0] / byDay[k][1] > byDay[w][0] / byDay[w][1]) ? k : w, null);
				ping = [ Math.round(ps / pc) + _(' мс'), worst && dk.length > 1 ? _('хуже всего ') + worst.slice(6, 8) + '.' + worst.slice(4, 6) + ' · ' + Math.round(byDay[worst][0] / byDay[worst][1]) + _(' мс') : _('до интернета') ];
			}
			const tile = (ic, t, v, sub) => E('div', { class: 'nfm-wk-t' }, [ E('span', { class: 'nfm-wk-l' }, t), E('b', {}, v), E('span', { class: 'nfm-note-s' }, sub) ]);
			wkBody.replaceChildren(tile('', _('Пик трафика'), peak[0], peak[1]), tile('', _('Самое «тяжёлое» устройство'), heavy[0], heavy[1]), tile('', _('Средний пинг'), ping[0], ping[1]));
		}
		/* ---- Трафик по месяцам: календарь суточных итогов (счётчики WAN, а если они занижены, то сумма по устройствам) ---- */
		const monBody = E('div', { class: 'nfm-mon' });
		const lim = () => { try { return Math.max(0, parseFloat(localStorage.getItem('nfm-limit-gb')) || 0); } catch (e) { return 0; } };
		function renderMon() {
			const T = S.tr; if (!T) { monBody.replaceChildren(E('div', { class: 'nfm-empty' }, _('Загружаю…'))); return; }
			const now = new Date(); if (!S.mon) S.mon = { y: now.getFullYear(), m: now.getMonth() };
			const { y, m } = S.mon, dim = new Date(y, m + 1, 0).getDate(), first = (new Date(y, m, 1).getDay() + 6) % 7;
			const pre = String(y) + String(m + 1).padStart(2, '0'), by = {};
			let rx = 0, tx = 0, mx = 1, days = 0, viaDev = 0;
			for (const r of T.rows || []) if (r[0].indexOf(pre) === 0) { const d = +r[0].slice(6, 8), down = trafficBytes(r[1]), up = trafficBytes(r[2]); by[d] = [ r[0], down, up, r[3] ]; rx += down; tx += up; mx = Math.max(mx, down + up); days++; if (r[3] === 1) viaDev++; }
			const cur = y === now.getFullYear() && m === now.getMonth(), elapsed = cur ? now.getDate() : dim, total = rx + tx;
			const avg = days ? total / Math.max(1, Math.min(days, elapsed)) : 0, fc = cur ? total + avg * (dim - elapsed) : total;
			const step = k => { const d = new Date(y, m + k, 1); S.mon = { y: d.getFullYear(), m: d.getMonth() }; renderMon(); };
			const title = new Date(y, m, 1).toLocaleDateString(NF_LOC, { month: 'long', year: 'numeric' }).replace(/\s*г\.?$/, '');
			const L = lim() * 1073741824;
			const limIn = E('input', { type: 'number', min: '0', step: '10', value: lim() || '', placeholder: _('ГБ'), class: 'nfm-mon-lim', 'aria-label': _('Лимит в месяц, ГБ'),
				change: ev => { try { localStorage.setItem('nfm-limit-gb', String(Math.max(0, +ev.target.value || 0))); } catch (e) {} renderMon(); } });
			const grid = E('div', { class: 'nfm-mon-grid' });
			[ _('Пн'), _('Вт'), _('Ср'), _('Чт'), _('Пт'), _('Сб'), _('Вс') ].forEach(d => grid.appendChild(E('span', { class: 'nfm-mon-w' }, d)));
			for (let i = 0; i < first; i++) grid.appendChild(E('span'));
			for (let d = 1; d <= dim; d++) {
				const r = by[d], v = r ? trafficBytes(r[1]) + trafficBytes(r[2]) : 0;
				grid.appendChild(E('span', Object.assign({ class: 'nfm-mon-d' + (cur && d === now.getDate() ? ' today' : '') + (r ? ' has' : ''), style: r ? `--hv:${Math.max(8, Math.round(100 * v / mx))}%` : '',
					title: r ? _('%s: ↓ %s, ↑ %s%s. Нажмите, чтобы увидеть, кто сколько скачал').format(d, fmtBytes(r[1]), fmtBytes(r[2]), r[3] === 1 ? _(' (по данным устройств)') : '') : _('%s: нет данных').format(d) },
					r ? { role: 'button', tabindex: '0', click: () => dayReport(r[0]), keydown: ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); dayReport(r[0]); } } } : {}), [ E('b', {}, String(d)), E('i', {}, r ? fmtBytes(v) : '') ]));
			}
			const kids = [
				E('div', { class: 'nfm-mon-h' }, [
					E('button', { type: 'button', class: 'nfm-tab', 'aria-label': _('Предыдущий месяц'), click: () => step(-1) }, '‹'),
					E('b', { class: 'nfm-mon-t' }, title),
					E('button', { type: 'button', class: 'nfm-tab', 'aria-label': _('Следующий месяц'), click: () => step(1) }, '›'),
					E('span', { class: 'nfm-spacer' }), E('label', { class: 'nfm-note-s' }, [ _('Лимит, ГБ '), limIn ]) ]),
				E('div', { class: 'nfm-mon-sum' }, [
					E('div', {}, [ E('span', {}, _('Всего')), E('b', {}, fmtBytes(total)) ]),
					E('div', {}, [ E('span', {}, _('↓ принято')), E('b', {}, fmtBytes(rx)) ]),
					E('div', {}, [ E('span', {}, _('↑ отправлено')), E('b', {}, fmtBytes(tx)) ]),
					E('div', {}, [ E('span', {}, _('В день')), E('b', {}, days ? fmtBytes(avg) : '—') ]),
					cur ? E('div', {}, [ E('span', {}, _('Прогноз на месяц')), E('b', {}, days ? '≈ ' + fmtBytes(fc) : '—') ]) : '' ]) ];
			if (L > 0) {
				const pc = Math.min(100, 100 * total / L), pf = 100 * fc / L;
				kids.push(E('div', { class: 'nfm-mon-bar', 'data-lvl': pc >= 100 ? 'bad' : pc >= 80 ? 'mid' : 'ok' }, [ E('i', { style: `width:${pc}%` }) ]),
					E('div', { class: 'nfm-note-s' }, _('Использовано %s%% лимита').format(Math.round(pc)) + (cur && days ? _('; по прогнозу к концу месяца ≈ %s%%').format(Math.round(pf)) + (pf > 100 ? _(' — лимит будет превышен') : '') : '')));
			}
			kids.push(grid);
			if (viaDev) kids.push(E('div', { class: 'nfm-note-s', style: 'margin-top:8px' }, _('За ') + viaDev + ' ' + (viaDev === 1 ? _('день') : viaDev < 5 ? _('дня') : _('дней')) + _(' счётчики порта WAN показывали заметно меньше, чем прошло через устройства (аппаратное ускорение пакетов скрывает трафик от порта), поэтому итог взят по данным устройств, без трафика самого роутера. Они совпадают с отчётом по дню (нажмите на день).')));
			if (!T.persist) kids.push(E('div', { class: 'nfm-note-s', style: 'margin-top:8px' }, _('Итоги хранятся в памяти и обнулятся при перезагрузке роутера. Чтобы копить месяцы, укажите папку на флешке в настройках сборщика (PERSIST_DIR).')));
			monBody.replaceChildren(...kids);
		}
		/* ---- отчёт за день: кто сколько скачал и отдал (по нажатию на день в календаре) ---- */
		function dayReport(ymd) {
			const dt = new Date(+ymd.slice(0, 4), +ymd.slice(4, 6) - 1, +ymd.slice(6, 8));
			const title = _('Трафик за ') + dt.toLocaleDateString(NF_LOC, { day: 'numeric', month: 'long', year: 'numeric' });
			const body = E('div', { class: 'nfm nfm-dr' }, E('div', { class: 'nfm-empty' }, _('Собираю отчёт…')));
			ui.showModal(title, [ body, E('div', { class: 'button-row' }, [ E('button', { class: 'btn', click: ui.hideModal }, _('Закрыть')) ]) ]);
			const J = a => callHistory(a).catch(() => null);
			Promise.all([ J([ 'devdaily' ]), J([ 'devices' ]), J([ 'devhr' ]) ]).then(([ dd, dv, hr ]) => {
				const norm = normalizeMonitorIp, ipMac = monitorBuildIpMacMap(hints, dv && dv.neigh, S.wifi, dv && dv.leases);
				routerIps.learn(dv && dv.info);
				const ymdOf = d => d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
				const nowD = new Date(), today = ymdOf(nowD), yest = ymdOf(new Date(nowD.getTime() - 86400000));
				let src = [], how = '';
				const arch = ((dd && dd.rows) || []).filter(r => r[0] === ymd);
				if (arch.length) { src = arch.map(r => [ r[1], r[2], r[3], r[4] !== '-' ? r[4].toUpperCase() : '' ]); how = _('Итоги за сутки, сохранённые сборщиком.'); }
				else if (ymd === today && dv && dv.day && dv.day.length) { src = dv.day.map(r => [ r[0], r[1], r[2], '' ]); how = _('Сегодняшний день ещё не закончен: цифры растут.'); }
				else if (ymd === yest && dv && dv.yday && dv.yday.length) { src = dv.yday.map(r => [ r[0], r[1], r[2], '' ]); how = _('Итоги за сутки по данным сборщика.'); }
				else {
					const by = {};
					for (const r of (hr && hr.rows) || []) if (ymdOf(new Date(r[0] * 1000)) === ymd) { const e = by[r[1]] || (by[r[1]] = [ r[1], 0, 0, '' ]); e[1] += trafficBytes(r[2]); e[2] += trafficBytes(r[3]); }
					src = Object.values(by);
					if (src.length) how = _('Собрано из почасовых итогов: точность до часа.');
				}
				const acc = {};
				for (const [ ip, rx, tx, mac0 ] of src) {
					const rowMac = String(mac0 || '').toUpperCase(), mac = rowMac === '?' ? '' : rowMac && rowMac !== '-' ? rowMac : ipMac[norm(ip)] || '', k = rowMac === '?' ? 'unknown:' + norm(ip) : routerIps.has(ip) ? 'router' : mac || (String(ip).indexOf(':') >= 0 ? 'v6' : ip);
					const e = acc[k] || (acc[k] = { k, mac, ip, rx: 0, tx: 0 });
					e.rx += trafficBytes(rx); e.tx += trafficBytes(tx);
				}
				const list = Object.values(acc).sort((a, b) => (b.rx + b.tx) - (a.rx + a.tx));
				const wan = ((S.tr && S.tr.rows) || []).find(r => r[0] === ymd);
				const sumRx = list.reduce((a, e) => a + e.rx, 0), sumTx = list.reduce((a, e) => a + e.tx, 0), mx = Math.max(1, ...list.map(e => e.rx + e.tx));
				const kids = [];
				if (wan) kids.push(E('div', { class: 'nfm-mon-sum' }, [
					E('div', {}, [ E('span', {}, wan[3] === 1 ? _('Всего (по устройствам)') : _('Всего через WAN')), E('b', {}, fmtBytes(trafficBytes(wan[1]) + trafficBytes(wan[2]))) ]),
					E('div', {}, [ E('span', {}, _('↓ принято')), E('b', {}, fmtBytes(trafficBytes(wan[1]))) ]),
					E('div', {}, [ E('span', {}, _('↑ отправлено')), E('b', {}, fmtBytes(trafficBytes(wan[2]))) ]) ]));
				if (!list.length) kids.push(E('div', { class: 'nfm-hint' }, _('По устройствам за этот день данных нет. Подробные итоги по устройствам копятся с версии 1.15 (в архив уходят сутки, закончившиеся после обновления), а почасовых данных хватает примерно на две недели. Чтобы они переживали перезагрузку, подключите накопитель (История → «Накопители»).')));
				else {
					kids.push(E('table', { class: 'nfm-table nfm-device-traffic-table' }, [
						E('thead', {}, E('tr', {}, [ E('th', {}, _('Устройство')), E('th', { class: 'r' }, _('↓ скачано')), E('th', { class: 'r' }, _('↑ отдано')), E('th', { class: 'r' }, _('Всего')) ])),
						E('tbody', {}, list.slice(0, 40).map(e => {
							const h = e.mac ? (hints[e.mac] || {}) : {}, id = e.mac ? devId(e.mac, h.name) : null;
							const label = e.k === 'router' ? _('Сам роутер (VPN, DNS, обновления)') : e.k === 'v6' ? _('Другие адреса IPv6') : (h.name || (id && id.known ? [ id.label || _('Устройство'), id.vendor && id.vendor !== id.label ? id.vendor : '' ].filter(Boolean).join(' ') : '') || e.ip);
							return E('tr', {}, [
								E('td', {}, [ id ? devIcon(id) : '', label, e.k !== 'router' && e.k !== 'v6' && label !== e.ip ? E('span', { class: 'nfm-chip' }, e.ip) : '',
									E('div', { class: 'nfm-mon-bar', 'data-lvl': 'ok', style: 'margin-top:4px;height:4px' }, E('i', { style: 'width:' + Math.max(2, Math.round(100 * (e.rx + e.tx) / mx)) + '%' })) ]),
								E('td', { class: 'r' }, fmtBytes(e.rx)), E('td', { class: 'r' }, fmtBytes(e.tx)), E('td', { class: 'r' }, E('b', {}, fmtBytes(e.rx + e.tx))) ]);
						})) ]));
					if (list.length > 40) kids.push(E('div', { class: 'nfm-note-s' }, _('Показаны 40 самых активных из ') + list.length + '.'));
					if (list.some(e => e.k === 'router')) kids.push(E('div', { class: 'nfm-note-s', style: 'margin-top:8px' }, _('Строка «Сам роутер» (адрес вашего роутера у провайдера) — это трафик самого роутера: прокси или VPN на нём, обновления, DNS. Трафик устройств через такой прокси считается дважды: у устройства и у роутера. Поэтому в «Всего» и в календаре строка не входит.')));
					if (wan && (trafficBytes(wan[1]) + trafficBytes(wan[2])) > (sumRx + sumTx) * 1.15) kids.push(E('div', { class: 'nfm-note-s', style: 'margin-top:8px' }, _('Сумма по устройствам (') + fmtBytes(sumRx + sumTx) + _(') меньше счётчика WAN: часть трафика не приписывается устройствам (аппаратное ускорение пакетов, служебный трафик, устройства вне первой сотни записей).')));
				}
				if (how) kids.push(E('div', { class: 'nfm-note-s', style: 'margin-top:8px' }, how));
				body.replaceChildren(...kids);
			});
		}
		/* ---- Сравнение периодов: недели и месяцы по суточным итогам WAN ---- */
		const cmpBody = E('div', { class: 'nfm-cmp' });
		const CMP = { w: _('Неделя к прошлой'), m: _('Месяц к прошлому') };
		const cmpTabs = E('div', { class: 'nfm-tabs' }, Object.keys(CMP).map(k =>
			E('button', { class: 'nfm-tab' + (k === 'w' ? ' on' : ''), type: 'button', click: ev => { S.cmp = k; for (const b of cmpTabs.children) b.classList.toggle('on', b === ev.currentTarget); renderCmp(); } }, CMP[k])));
		function renderCmp() {
			const T = S.tr; if (!T) { cmpBody.replaceChildren(E('div', { class: 'nfm-empty' }, _('Загружаю…'))); return; }
			const mode = S.cmp || 'w', by = {};
			for (const r of T.rows || []) by[r[0]] = r;
			const key = d => String(d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate());
			const shift = (d, k) => { const x = new Date(d); x.setDate(x.getDate() + k); return x; };
			const ddmm = d => String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0');
			const now = new Date(); now.setHours(12, 0, 0, 0);
			let cur = [], prev = [], hc, hp;
			if (mode === 'w') {
				for (let i = 6; i >= 0; i--) { cur.push(shift(now, -i)); prev.push(shift(now, -i - 7)); }
				hc = [ _('Последние 7 дней'), ddmm(cur[0]) + '–' + ddmm(cur[6]) ]; hp = [ _('Предыдущие 7 дней'), ddmm(prev[0]) + '–' + ddmm(prev[6]) ];
			} else {
				const y = now.getFullYear(), m = now.getMonth(), n = now.getDate(), pm = new Date(y, m - 1, 1, 12), pdim = new Date(y, m, 0).getDate();
				for (let d = 1; d <= n; d++) cur.push(new Date(y, m, d, 12));
				for (let d = 1; d <= Math.min(n, pdim); d++) prev.push(new Date(pm.getFullYear(), pm.getMonth(), d, 12));
				const mn = d => d.toLocaleDateString(NF_LOC, { month: 'long' }), cap = x => x.charAt(0).toUpperCase() + x.slice(1);
				hc = [ cap(mn(cur[0])), '1–' + n + _(' число') ]; hp = [ cap(mn(pm)), '1–' + Math.min(n, pdim) + _(' число') ];
			}
			const agg = list => {
				let rx = 0, tx = 0, n = 0, mx = null;
				for (const d of list) { const r = by[key(d)]; if (!r) continue; n++; rx += r[1]; tx += r[2]; if (!mx || r[1] + r[2] > mx[1]) mx = [ d, r[1] + r[2] ]; }
				return { rx, tx, n, tot: rx + tx, avg: n ? (rx + tx) / n : 0, mx };
			};
			const a = agg(cur), b = agg(prev);
			const chg = (x, y) => {
				if (!b.n || !y) return [ '—', 'eq' ];
				const p = (x - y) / y * 100;
				if (Math.abs(p) < 1) return [ '≈ 0%', 'eq' ];
				return [ (p > 0 ? '↑ +' : '↓ −') + Math.round(Math.abs(p)) + '%', p > 0 ? 'up' : 'dn' ];
			};
			const rows = [ [ _('Всего'), a.tot, b.tot ], [ _('Принято'), a.rx, b.rx ], [ _('Отправлено'), a.tx, b.tx ], [ _('В среднем за день'), a.avg, b.avg ] ];
			const cells = [ E('div', { class: 'h' }, ''), E('div', { class: 'h n' }, [ hc[0], E('small', {}, hc[1]) ]), E('div', { class: 'h n' }, [ hp[0], E('small', {}, hp[1]) ]), E('div', { class: 'h n' }, _('Разница')) ];
			for (const [ t, x, y ] of rows) {
				const c = chg(x, y);
				cells.push(E('div', {}, t), E('div', { class: 'n' }, a.n ? fmtBytes(x) : '—'), E('div', { class: 'n' }, b.n ? fmtBytes(y) : '—'), E('div', { class: 'n ' + c[1] }, c[0]));
			}
			/* качество связи по длинной истории (шаг 30 минут): пинг, потери, пики скорости, нагрузка */
			const L = S.lg && S.lg.rows || [];
			if (L.length) {
				const ck = new Set(cur.map(key)), pk = new Set(prev.map(key));
				const q = set => {
					const o = { n: 0, ping: [], loss: [], cpu: [], temp: [], pk: 0 };
					for (const r of L) {
						if (!set.has(key(new Date(r[0] * 1000)))) continue;
						o.n++;
						if (r[7] >= 0) o.ping.push(r[7]); if (r[8] >= 0) o.loss.push(r[8]); if (r[1] >= 0) o.cpu.push(r[1]); if (r[3] >= 0) o.temp.push(r[3]);
						if (r[10] > o.pk) o.pk = r[10];
					}
					return o;
				};
				const avg = l => l.length ? l.reduce((x, y) => x + y, 0) / l.length : null;
				const qa = q(ck), qb = q(pk);
				const line = (t, x, y, f) => {
					const c = x != null && y != null && y > 0 ? chg(x, y) : [ '—', 'eq' ];
					cells.push(E('div', {}, t), E('div', { class: 'n' }, x != null ? f(x) : '—'), E('div', { class: 'n' }, y != null ? f(y) : '—'), E('div', { class: 'n ' + c[1] }, c[0]));
				};
				cells.push(E('div', { class: 'sec' }, _('Качество связи')), E('div', { class: 'sec' }), E('div', { class: 'sec' }), E('div', { class: 'sec' }));
				line(_('Пинг в среднем'), avg(qa.ping), avg(qb.ping), v => nf0.format(v) + _(' мс'));
				line(_('Потери пакетов'), avg(qa.loss), avg(qb.loss), v => nf1.format(v) + '%');
				line(_('Пик загрузки'), qa.pk || null, qb.pk || null, v => rateText(v));
				line(_('Процессор в среднем'), avg(qa.cpu), avg(qb.cpu), v => nf0.format(v) + '%');
				line(_('Температура в среднем'), avg(qa.temp), avg(qb.temp), v => nf1.format(v) + ' °C');
			}
			const hv = o => o.mx ? ddmm(o.mx[0]) + ' · ' + fmtBytes(o.mx[1]) : '—';
			cells.splice(cells.findIndex(c => c.classList && c.classList.contains('sec')) < 0 ? cells.length : cells.findIndex(c => c.classList && c.classList.contains('sec')), 0, E('div', {}, _('Самый тяжёлый день')), E('div', { class: 'n' }, hv(a)), E('div', { class: 'n' }, hv(b)), E('div', { class: 'n eq' }, ''));
			const note = !a.n ? _('За этот период суточных итогов ещё нет.') : !b.n ? _('За прошлый период данных нет: сборщик ведёт суточные итоги с момента установки, сравнение появится позже.')
				: (a.n < cur.length || b.n < prev.length) ? _('Дней с данными: ') + a.n + _(' из ') + cur.length + _(' и ') + b.n + _(' из ') + prev.length + _('. Итоги считаются только по ним.') : _('Трафик через WAN: принято и отправлено провайдеру. ↑ больше, чем раньше, ↓ меньше.');
			cmpBody.replaceChildren(E('div', { class: 'nfm-cmp-t' }, cells), E('div', { class: 'nfm-note-s', style: 'margin-top:8px' }, note));
		}

		/* ---- Экспорт данных в CSV (разделитель «;», кодировка UTF-8 с BOM: открывается в Excel) ---- */
		const expNote = E('span', { class: 'nfm-note-s' });
		function csvText(rows) {
			return '﻿' + rows.map(r => r.map(v => { v = v == null ? '' : String(v); return /[;"\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';')).join('\r\n') + '\r\n';
		}
		function saveCsv(name, rows) {
			const url = URL.createObjectURL(new Blob([ csvText(rows) ], { type: 'text/csv;charset=utf-8' }));
			const a = E('a', { href: url, download: name, style: 'display:none' });
			document.body.appendChild(a); a.click();
			setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
		}
		const isoD = s => /^\d{8}$/.test(String(s)) ? String(s).slice(0, 4) + '-' + String(s).slice(4, 6) + '-' + String(s).slice(6, 8) : String(s);
		const isoT = ts => { const d = new Date(ts * 1000), z = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()) + ':' + z(d.getSeconds()); };
		const nonneg = v => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : ''; };
		const stamp = () => isoD(new Date().getFullYear() * 10000 + (new Date().getMonth() + 1) * 100 + new Date().getDate());
		const EXPORTS = [
			[ _('Трафик по дням'), () => {
				const r = S.tr && S.tr.rows; if (!r || !r.length) return null;
				return [ 'nightfall-traffic-' + stamp() + '.csv', [ [ _('Дата'), _('Принято, байт'), _('Отправлено, байт'), _('Всего, байт') ] ].concat(r.map(x => { const d = trafficBytes(x[1]), u = trafficBytes(x[2]); return [ isoD(x[0]), d, u, d + u ]; })) ];
			} ],
			[ _('Приложения'), () => {
				const A = S.wkA; if (!A || !((A.hist || []).length || (A.day || []).length)) return null;
				const nm = {}, map = monitorBuildIpMacMap(hints, S.devs && S.devs.neigh, S.wifi, S.devs && S.devs.leases);
				for (const ip in map) { const h = hints[map[ip]] || hints[map[ip].toLowerCase()] || {}; if (h.name) nm[ip] = h.name; }
				const t = /^\d{8}$/.test(String(A.today || '')) ? isoD(A.today) : stamp();
				const out = [ [ _('Дата'), _('Устройство (IP)'), _('Имя'), _('Приложение'), _('Принято, байт'), _('Отправлено, байт'), _('Маршрут') ] ];
				for (const [ dt, ip, app, route, d, u ] of A.hist || []) out.push([ isoD(dt), ip, nm[ip] || '', app, trafficBytes(d), trafficBytes(u), route ]);
				for (const [ ip, app, route, d, u ] of A.day || []) out.push([ t, ip, nm[ip] || '', app, trafficBytes(d), trafficBytes(u), route ]);
				return [ 'nightfall-apps-' + stamp() + '.csv', out ];
			} ],
			[ _('Графики (выбранный период)'), () => {
				const r = S.hist && S.hist.rows; if (!r || !r.length) return null;
				return [ 'nightfall-metrics-' + stamp() + '.csv', [ [ _('Время'), _('Процессор, %'), _('Память, %'), _('Температура, °C'), _('Загрузка, байт/с'), _('Отдача, байт/с'), _('Пинг до шлюза, мс'), _('Пинг до интернета, мс') ] ]
					.concat(r.map(x => [ isoT(x[0]), nonneg(x[1]), nonneg(x[2]), nonneg(x[3]), nonneg(x[4]), nonneg(x[5]), nonneg(x[6]), nonneg(x[7]) ])) ];
			} ],
			[ _('Журнал обрывов и перезагрузок'), () => {
				const r = S.jrn && S.jrn.rows; if (!r || !r.length) return null;
				return [ 'nightfall-journal-' + stamp() + '.csv', [ [ _('Время'), _('Событие'), _('Длительность, с') ] ].concat(r.slice().sort((a, b) => a[0] - b[0]).map(x => [ isoT(x[0]), x[1] === 'outage' ? _('обрыв интернета') : x[1] === 'boot' ? _('перезагрузка') : x[1], x[2] == null ? '' : x[2] ])) ];
			} ]
		];
		const expBtns = EXPORTS.map(([ label, make ]) => E('button', { type: 'button', class: 'nfm-btn', click: () => {
			let r = null; try { r = make(); } catch (e) { r = null; }
			if (!r) { expNote.textContent = '«' + label + _('»: данных пока нет.'); return; }
			saveCsv(r[0], r[1]); expNote.textContent = _('Сохранён файл ') + r[0] + _(' (записей: ') + (r[1].length - 1) + ').';
		} }, '⬇ ' + label));

		const hist = E('div', { class: 'nfm-history', hidden: true }, [
			histNote,
			E('div', { class: 'nfm-grid' }, [ card([ _('Сводка за день'), E('span', { class: 'nfm-spacer' }), E('span', { class: 'nfm-note-s' }, _('с 00:00 по данным сборщика')) ], dayBody) ]),
			E('div', { class: 'nfm-grid' }, [ card([ _('Сводка недели'), E('span', { class: 'nfm-spacer' }), E('span', { class: 'nfm-note-s' }, _('последние 7 дней')) ], wkBody) ]),
			E('div', { class: 'nfm-grid' }, [ card(_('Трафик по месяцам'), monBody) ]),
			E('div', { class: 'nfm-grid' }, [ card([ _('Сравнение периодов'), E('span', { class: 'nfm-spacer' }), cmpTabs ], cmpBody) ]),
			E('div', { class: 'nfm-grid' }, [ card([ _('Тепловая карта по часам'), E('span', { class: 'nfm-spacer' }), heatTabs ], heatBody) ]),
			E('div', { class: 'nfm-grid' }, [
				card([ _('Процессор, память, температура'), E('span', { class: 'nfm-spacer' }),
					E('span', { class: 'nfm-legend' }, [ legendDot('c-cpu', _('Процессор')), legendDot('c-mem', _('Память')), legendDot('c-temp', _('Температура, °C')), legendDot('c-base', _('как обычно')) ]), rangeTabs ], histMain.el)
			]),
			E('div', { class: 'nfm-grid nfm-g21' }, [
				card([ _('Интернет: задержка'), E('span', { class: 'nfm-spacer' }),
					E('span', { class: 'nfm-legend' }, [ legendDot('c-up', _('до шлюза')), legendDot('c-down', _('до интернета')) ]) ], histPing.el),
				card(_('Качество связи'), E('div', {}, [ pingTiles, E('div', { class: 'nfm-note-s', style: 'margin-top:10px' }, _('Пропуски на графике — моменты, когда ответа не было.')) ]))
			]),
			E('div', { class: 'nfm-grid' }, [
				card([ _('Скорость интернета (WAN)'), E('span', { class: 'nfm-spacer' }),
					E('span', { class: 'nfm-legend' }, [ legendDot('c-down', _('Загрузка')), legendDot('c-up', _('Отдача')) ]) ], histNet.el)
			]),
			E('div', { class: 'nfm-grid' }, [
				card(_('Хранение истории и износ флеш-памяти'), flashBox)
			]),
			E('div', { class: 'nfm-grid' }, [ card([ _('Экспорт данных в CSV'), E('span', { class: 'nfm-spacer' }), E('span', { class: 'nfm-note-s' }, _('открывается в Excel и Google Таблицах')) ], E('div', {}, [ E('div', { class: 'nfm-exp' }, expBtns), E('div', { style: 'margin-top:8px' }, expNote) ])) ]),
			E('div', { class: 'nfm-grid' }, [ card([ _('Накопители'), E('span', { class: 'nfm-spacer' }), E('button', { type: 'button', class: 'nfm-btn', click: () => { dskBody.replaceChildren(E('div', { class: 'nfm-empty' }, _('Ищу накопители…'))); loadDisks(); } }, _('Обновить')) ], E('div', {}, [ dskBody, dskMsg, E('div', { class: 'nfm-note-s', style: 'margin-top:8px' }, _('История (графики, трафик по дням и приложениям, журнал) сохраняется на накопитель раз в час и не пропадает при перезагрузке. Флешка не изнашивает память роутера.')) ])) ]),
			]);

		function renderDay() {
			const D = S.day;
			if (!D || !D.h || !D.h.info || !D.h.info.started) {
				dayBody.replaceChildren(E('div', { class: 'nfm-empty' }, D ? _('Сборщик истории не запущен — сводки нет.') : _('Загружаю…')));
				return;
			}
			const hwFlow = !!(D.h && D.h.info && D.h.info.flow_hw === '1');
			const mid = new Date().setHours(0, 0, 0, 0) / 1000;
			const rows = (D.h.rows || []).filter(r => r[0] >= mid);
			const col = i => rows.map(r => Number(r[i])).filter(v => Number.isFinite(v) && v >= 0);
			const max = a => a.length ? Math.max(...a) : null, avg = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;
			const sum = (list, k) => (list || []).reduce((s, x) => s + trafficBytes(x[k]), 0);
			let dd = sum(D.d && D.d.day, 1), du = sum(D.d && D.d.day, 2), yd = sum(D.d && D.d.yday, 1) + sum(D.d && D.d.yday, 2);
			/* итоги дня берём из «Трафика по месяцам»: там уже выбран лучший источник (порт WAN или сумма по устройствам) */
			let ryDev = false;
			{
				const ymd = k => { const x = new Date(); x.setDate(x.getDate() - k); return String(x.getFullYear() * 10000 + (x.getMonth() + 1) * 100 + x.getDate()); };
				const rt = ((S.tr && S.tr.rows) || []).find(r => r[0] === ymd(0)), ry = ((S.tr && S.tr.rows) || []).find(r => r[0] === ymd(1));
				if (rt) { dd = rt[1]; du = rt[2]; }
				if (ry) { yd = ry[1] + ry[2]; ryDev = ry[3] === 1; }
			}
			/* свой трафик роутера (прокси, VPN, обновления) считаем отдельно, чтобы он не выдавал себя за устройство */
			routerIps.learn(D.d && D.d.info);
			let selfB = 0, cliD = 0, cliU = 0;
			for (const [ ip, d, u ] of (D.d && D.d.day) || []) { if (routerIps.has(ip)) selfB += trafficBytes(d) + trafficBytes(u); else { cliD += trafficBytes(d); cliU += trafficBytes(u); } }
			let srcNote = _('Скачано и отдано: по счётчикам порта WAN.'), swDev = false;
			const rtd = ((S.tr && S.tr.rows) || []).find(r => r[0] === (new Date().getFullYear() * 10000 + (new Date().getMonth() + 1) * 100 + new Date().getDate()) + '');
			if (rtd && rtd[3] === 1) {
				swDev = true;
				srcNote = _('Счётчики порта WAN показывают заметно меньше, чем прошло через устройства, поэтому все итоги по трафику (здесь, в календаре и в сравнении периодов) берутся по данным устройств.') + (hwFlow ? _(' Причина: на роутере включено аппаратное ускорение пакетов (Сеть → Межсетевой экран), оно скрывает часть трафика от счётчиков порта.') : _(' Вероятная причина: аппаратное ускорение пакетов (Сеть → Межсетевой экран) скрывает трафик от счётчиков порта.'));
			}
			if (!rtd && cliD + cliU > 1.25 * (dd + du) && cliD + cliU - (dd + du) > 100e6) {
				dd = cliD; du = cliU; swDev = true;
				srcNote = _('Счётчики порта WAN показывают заметно меньше, чем прошло через устройства, поэтому «Скачано» и «Отдано» взяты по данным устройств.') + (hwFlow ? _(' Причина: на роутере включено аппаратное ускорение пакетов (Сеть → Межсетевой экран), оно скрывает часть трафика от счётчиков порта.') : _(' Вероятная причина: аппаратное ускорение пакетов (Сеть → Межсетевой экран) скрывает трафик от счётчиков порта.'));
			}

			let drops = 0, down = 0;
			for (const e of D.h.events || []) {
				if (e[0] < mid) continue;
				const tx = String(e[2] || '');
				if (/Нет доступа в интернет/.test(tx) && !/Снова/.test(tx)) drops++;
				const m = /Снова в норме: Нет доступа в интернет.*длилось (?:(\d+) ч )?(?:(\d+) мин )?(?:(\d+) с)?/.exec(tx);
				if (m) down += (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0);
			}
			const dur = s => s >= 3600 ? Math.floor(s / 3600) + _(' ч ') + Math.floor(s % 3600 / 60) + _(' мин') : s >= 60 ? Math.floor(s / 60) + _(' мин') : s + _(' с');
			const pk = (a, f) => a == null ? '–' : f(a);
			const tile = (k, v, s) => E('div', { class: 'nfm-tile' }, [ k, E('b', {}, v), s ? E('span', { class: 'nfm-note-s' }, s) : '' ]);

			const topAll = sumMonitorDeviceDailyTraffic(D.d && D.d.day, hints, D.d && D.d.neigh, S.wifi, routerIps, D.d && D.d.leases);
			const list = topAll.slice(0, 3);
			const mx = list.length ? list[0].total : 1;

			dayBody.replaceChildren(
				E('div', { class: 'nfm-tiles d4' }, [
					tile(_('Скачано'), fmtBytes(dd), _('отдано ') + fmtBytes(du)),
					tile(_('Вчера всего'), yd ? fmtBytes(yd) : '–', yd ? (ryDev ? _('по данным устройств') : swDev ? _('по счётчикам порта WAN') : _('сегодня ') + nf0.format(100 * (dd + du) / yd) + _('% от вчера')) : ''),
					tile(_('Обрывов интернета'), String(drops), drops ? _('без связи ') + dur(down) : _('всё стабильно')),
					tile(_('Средний пинг'), pk(avg(col(7)), v => nf0.format(v) + _(' мс')), pk(max(col(7)), v => _('пик ') + nf0.format(v) + _(' мс'))),
					tile(_('Пик процессора'), pk(max(col(1)), v => nf0.format(v) + '%'), pk(avg(col(1)), v => _('в среднем ') + nf0.format(v) + '%')),
					tile(_('Пик температуры'), pk(max(col(3)), v => nf1.format(v) + ' °C'), pk(avg(col(3)), v => _('в среднем ') + nf1.format(v) + ' °C')),
					tile(_('Пик памяти'), pk(max(col(2)), v => nf0.format(v) + '%'), pk(avg(col(2)), v => _('в среднем ') + nf0.format(v) + '%'))
				]),
				list.length ? E('div', { class: 'nfm-day-top' }, [ E('div', { class: 'nfm-k' }, _('Больше всего трафика сегодня') + (topAll.length > list.length ? _(' · показаны ') + list.length + _(' из ') + topAll.length + _(' устройств') : '')) ].concat(list.map(row => {
					const label = monitorDeviceDisplayName(row.ip, row.mac, hints, D.d && D.d.leases, names[row.ip]);
					return E('div', { class: 'nfm-host' }, [ E('span', {}, [ label, label !== row.ip ? E('small', {}, row.ip) : '' ]), E('b', {}, fmtBytes(row.total)),
						E('div', { class: 'nfm-bar' }, E('div', { class: 'nfm-bar-fill c-down', style: `width:${100 * row.total / mx}%` })) ]);
				}))) : '',
				E('div', { class: 'nfm-note-s', style: 'margin-top:8px' }, srcNote + (selfB > 0 ? _(' Собственный трафик роутера: ') + fmtBytes(selfB) + _(' (обновления, DNS, замер скорости, прокси или VPN на роутере). В список устройств он не входит.') : '')));
		}

		function renderHist() {
			for (const k in rangeBtns) rangeBtns[k].classList.toggle('on', S.range === k);
			const h = S.hist, R = RANGES[S.range], win = R[1];
			const alive = !!(h && h.info && h.info.started);
			histNote.toggleAttribute('hidden', alive);
			if (!alive) histNote.textContent = h === false ? MISSING : _('Сборщик истории не запущен или ещё ничего не записал. Проверьте на роутере: /etc/init.d/nightfall-collector status; ls /tmp/nightfall');
			if (!h) { evBox.replaceChildren(E('div', { class: 'nfm-empty' }, h === false ? '' : _('Загружаю…'))); return; }

			const end = h.now;
			const rows = (h.rows || []).filter(r => end - r[0] <= win);
			const col = i => rows.map(r => { const v = Number(r[i]); return Number.isFinite(v) && v >= 0 ? v : null; });
			const times = rows.map(r => r[0]);
			const view = { win, end, labels: xLabels(end, win) };
			const vmax = a => a.reduce((m, v) => v != null && v > m ? v : m, 0);

			const temp = col(3), tm = vmax(temp);
			const usual = i => win > 604800 ? times.map(() => null) : usualCurve(S.day && S.day.h && S.day.h.rows, times, i);
			histMain.update(times, { cpuB: usual(1), cpu: col(1), mem: col(2), temp }, { left: 100, right: tm > 90 ? Math.ceil(tm / 20) * 20 : 100 }, view);

			const gw = col(6), net = col(7);
			histPing.update(times, { netB: usual(7), gw, net }, { left: niceCeil(Math.max(vmax(net), vmax(gw), 20)) }, view);
			const rx = col(4), tx = col(5);
			histNet.update(times, { rxB: usual(4), rx, tx }, { left: niceCeil(Math.max(vmax(rx), vmax(tx), 12500)) }, view);

			const ok = net.filter(v => v != null);
			T.pAvg.textContent = ok.length ? nf0.format(ok.reduce((a, b) => a + b, 0) / ok.length) + _(' мс') : '–';
			T.pMax.textContent = ok.length ? nf0.format(vmax(ok)) + _(' мс') : '–';
			const lossRows = rows.filter(r => r[8] >= 0);
			T.pLoss.textContent = lossRows.length ? nf1.format(lossRows.reduce((a, r) => a + r[8], 0) / lossRows.length) + '%' : '–';
			const evs = (h.events || []).filter(e => end - e[0] <= win);
			T.pCut.textContent = String(evs.filter(e => e[1] === 'crit' && /^Нет /.test(e[2])).length);

			const list = (h.events || []).slice().reverse().slice(0, 40);
			evBox.replaceChildren(...(list.length ? list.map(e => E('div', { class: 'nfm-ev-i ' + e[1] }, [ E('i'), E('time', {}, fmtTs(e[0])), E('span', {}, trEv(e[2])) ]))
				: [ E('div', { class: 'nfm-empty' }, _('Событий пока нет — это хорошо.')) ]));

			const i = h.info || {};
			histInfo.textContent = rows.length < 3 ? _('Данных пока мало: сборщик накапливает точки, график заполнится через несколько минут. ') : '';
			histInfo.textContent += _('Запись каждые %s с, недельная история — по 5 минут, длинная (30 и 90 дней) — по 30 минут').format(i.step || 15) + (+i.long_n > 0 ? _(' (накоплено %s сут из %s)').format(nf1.format(+i.long_n / 48), i.hist_days || 30) : '') + '. ' +
				(i.persist === '1' ? _('История сохраняется между перезагрузками. ') : _('История хранится в памяти и обнуляется при перезагрузке роутера. ')) +
				(i.limits ? _('Пороги: ') + i.limits + '. ' : '') + _('Настройки: /etc/nightfall-monitor.conf.');
		}

		return { hist, renderHist, renderDay, renderHeat, renderWeek, renderMon,
			renderCmp };
	}
});
