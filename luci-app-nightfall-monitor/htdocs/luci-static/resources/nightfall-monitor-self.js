'use strict';
'require baseclass';

/* Nightfall's own resource telemetry. No RPC, polling or writes to the router. */
const WINDOW = 300;

return baseclass.extend({
	createSampler({ maxGap }) {
		const m = { previous: null, current: null, times: [], cpu: [], mem: [] };
		/* CPU is a share of all logical cores, not of one core. PID + start
		   time prevents a restarted/reused PID from producing a false spike. */
		function ingest(d, now) {
			if (!Array.isArray(d.self)) {
				if (Array.isArray(d.procs)) { m.current = null; m.previous = null; }
				return;
			}
			const total = d.cpu[0].reduce((a, b) => a + b, 0);
			const prev = m.previous;
			const dt = prev && d.up > prev.up && d.up - prev.up <= maxGap ? total - prev.total : 0;
			const groups = Object.fromEntries([ 'collector', 'observer', 'bot', 'notify' ].map(k => [ k, { count: 0, rss: 0, ticks: 0, matched: 0, cpu: null } ]));
			const rows = new Map();
			for (const p of d.self) {
				if (!Array.isArray(p) || p.length < 5 || !Object.hasOwn(groups, p[1]) || ![ p[0], p[2], p[3], p[4] ].every(v => Number.isFinite(v) && v >= 0)) continue;
				const key = p[0] + ':' + p[4];
				if (rows.has(key)) continue;
				rows.set(key, p);
				const g = groups[p[1]];
				g.count++; g.rss += p[2];
				const old = dt > 0 && prev.rows.get(key);
				if (old && old[1] === p[1] && p[3] >= old[3]) {
					g.ticks += p[3] - old[3]; g.matched++;
				}
			}
			const all = Object.values(groups);
			for (const g of all) if (dt > 0 && (!g.count || g.matched)) g.cpu = Math.min(100, 100 * g.ticks / dt);
			const count = all.reduce((a, g) => a + g.count, 0);
			const rss = all.reduce((a, g) => a + g.rss, 0);
			const matched = all.reduce((a, g) => a + g.matched, 0);
			const cpu = dt > 0 && (!count || matched) ? Math.min(100, 100 * all.reduce((a, g) => a + g.ticks, 0) / dt) : null;
			m.current = { count, rss, cpu, groups, meta: d.selfMeta || {}, tmp: d.tmp, sampled: now };
			if (prev && dt <= 0) { m.times.push(now - .001); m.cpu.push(null); m.mem.push(null); }
			m.times.push(now); m.cpu.push(cpu); m.mem.push(rss / 1024);
			while (m.times.length && m.times[0] < now - WINDOW) { m.times.shift(); m.cpu.shift(); m.mem.shift(); }
			m.previous = { up: d.up, total, rows };
		}

		return { state: m, ingest };
	},

	build({ state, card, legendDot, Charts, Format, fmtTs }) {
		const { ring, chart } = Charts;
		const { NF_LOC, nf0, nf1, fmtMB } = Format;
		const selfText = (ru, en) => /^en/i.test(NF_LOC) ? en : _(ru);
		const metric = (r, k, ...lines) => E('section', { class: 'nfm-card nfm-metric' }, [
			r.el, E('div', { class: 'nfm-metric-info' }, [ E('div', { class: 'nfm-k' }, k) ].concat(lines)) ]);
		const stat = (label, value, sub) => E('section', { class: 'nfm-card nfm-self-stat' }, [
			E('div', { class: 'nfm-k' }, label), E('div', { class: 'nfm-v' }, value), sub
		]);
		const selfCPU = ring('c-cpu'), selfRAM = ring('c-mem');
		const selfRamValue = E('b', {}, '–'), selfCount = E('b', {}, '–'), selfActive = E('div', { class: 'nfm-s' }, '–');
		const selfHealth = E('span', { class: 'nfm-self-state muted' }, '–');
		const selfStatus = E('time', {}, '–');
		const selfAccountTime = E('time', {}, '–'), selfSaveTime = E('time', {}, '–');
		const selfRows = E('tbody'), selfStorage = E('div', { class: 'nfm-self-storage-body' });
		const selfArchive = E('b', {}, '–'), selfStorageState = E('div', { class: 'nfm-self-state muted' }, '–');
		const selfDns = E('b', {}, '–'), selfStep = E('b', {}, '–'), selfTiming = E('b', {}, '–');
		const selfTimingResult = E('span', { class: 'nfm-self-state muted' }, '–');
		const samplingNote = selfText('RSS приблизителен: общая память может учитываться несколько раз. CPU короткоживущих процессов может не попасть в замер.', 'RSS is approximate: shared memory may be counted more than once. Short-lived processes may be missed by CPU sampling.');
		const toggleLabel = (closed, opened) => E('span', { class: 'nfm-self-toggle' }, [
			E('span', { class: 'nfm-self-label-closed' }, closed), E('span', { class: 'nfm-self-label-open' }, opened),
			E('i', { class: 'nfm-self-chevron', 'aria-hidden': 'true' })
		]);
		const glyph = (path) => Charts.SVG('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, [
			Charts.SVG('path', { d: path, fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })
		]);
		const selfChart = chart({ right: true, height: 156, series: [
			{ key: 'cpu', cls: 'c-cpu', label: _('Процессор'), fmt: v => nf1.format(v) + '%', gaps: true },
			{ key: 'mem', cls: 'c-mem', axis: 'right', label: _('Память'), fmt: v => nf1.format(v) + ' MiB', gaps: true }
		], fmtLeft: v => nf1.format(v) + '%', fmtRight: v => nf1.format(v) + ' MiB' });
		const timeTile = (label, value, path, color) => E('div', { class: 'nfm-self-time-tile ' + color }, [
			E('span', { class: 'nfm-self-time-icon' }, glyph(path)),
			E('div', { class: 'nfm-self-time-copy' }, [ E('small', {}, label), value ])
		]);
		const setTime = (node, ts) => {
			if (Number.isFinite(ts) && ts > 0) {
				const date = new Date(ts * 1000);
				if (Number.isFinite(date.getTime())) {
					node.textContent = fmtTs(ts);
					node.setAttribute('datetime', date.toISOString());
					return;
				}
			}
			node.textContent = '–';
			node.removeAttribute('datetime');
		};
		const storageTimes = E('div', { class: 'nfm-self-storage-meta' }, [
			timeTile(selfText('Последний этап учёта', 'Last accounting phase'), selfAccountTime, 'M9 3h6M12 3v3M19 6l2 2M21 14a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 9v5l3 2', 'c-down'),
			timeTile(selfText('Последнее сохранение', 'Last save'), selfSaveTime, 'M5 3h12l4 4v14H3V3zM7 3v7h10V3M7 21v-7h10v7', 'c-flash')
		]);
		const diagnosticTile = (label, val, path, color, result) => E('div', { class: 'nfm-self-diag-tile ' + color }, [
			E('span', { class: 'nfm-self-diag-icon' }, glyph(path)),
			E('div', { class: 'nfm-self-diag-copy' }, [
				E('small', {}, label),
				E('div', { class: 'nfm-self-diag-value' }, result ? [ val, result ] : [ val ])
			])
		]);
		const sampleTile = diagnosticTile(selfText('Последний замер', 'Last sample'), selfStatus, 'M3 12h4l3-7 4 14 3-7h4', 'c-temp');
		sampleTile.classList.add('nfm-self-sample');
		const steerPanel = E('div', { class: 'nfm-self-steer', hidden: '' });
		function renderSteer(s, delay) {
			steerPanel.hidden = !s;
			if (!s) { steerPanel.replaceChildren(); return; }
			const stale = s.age < 0 || s.age + delay > (s.state === 'failed' ? 330 : 60);
			const badge = E('span');
			if (stale) setState(badge, 'muted', selfText('Нет свежих данных', 'No recent data'));
			else if (s.state === 'failed') setState(badge, 'warn', selfText('Ошибка импорта', 'Import failed'));
			else if (s.state === 'empty') setState(badge, 'muted', selfText('Карта пуста', 'Empty map'));
			else setState(badge, 'ok', selfText('Карта загружена', 'Map loaded'));
			const item = (label, value) => E('div', {}, [ E('small', {}, label), E('b', {}, value) ]);
			const count = v => Number.isFinite(v) ? nf0.format(v) : '–';
			const checked = E('time');
			setTime(checked, s.checked);
			steerPanel.replaceChildren(
				E('div', { class: 'nfm-steer-head' }, [
					E('b', {}, 'Steer DNS Map'), badge,
					E('span', { class: 'nfm-s' }, [ selfText('Последний опрос', 'Last check') + ' ', checked ])
				]),
				E('div', { class: 'nfm-self-diagnostics' }, [
					item(selfText('Записей DNS', 'DNS records'), count(s.entries)),
					item(selfText('Уникальных IP', 'Unique IPs'), count(s.uniqueIps)),
					item(selfText('Время импорта', 'Import time') + ' · ' + selfText('страниц', 'pages') + ' ' + count(s.pages), count(s.ms) + ' ' + selfText('мс', 'ms')),
					item(selfText('Пик памяти скрипта', 'Script peak RSS'), s.peakKiB > 0 ? fmtMB(s.peakKiB) : '–')
				]));
		}
		const selfDetails = E('details', { class: 'nfm-self-details', open: '' }, [
			E('summary', { class: 'nfm-self-summary' }, [
				E('span', { class: 'nfm-self-heading' }, [
					glyph('M3 12h4l3-7 4 14 3-7h4'), selfText('Ресурсы Nightfall', 'Nightfall resources')
				]), selfHealth, toggleLabel(selfText('Развернуть', 'Expand'), selfText('Свернуть', 'Collapse'))
			]),
			E('div', { class: 'nfm-grid nfm-g4 nfm-self-grid' }, [
				metric(selfCPU, _('Процессор'), E('div', { class: 'nfm-v' }, selfText('Нагрузка Nightfall', 'Nightfall load')), E('div', { class: 'nfm-s' }, selfText('Доля всех ядер', 'Share of all cores'))),
				metric(selfRAM, _('Память'), E('div', { class: 'nfm-v' }, selfRamValue), E('div', { class: 'nfm-s', title: samplingNote }, 'RSS')),
				stat(selfText('Процессы Nightfall', 'Nightfall processes'), selfCount, selfActive),
				stat(selfText('Хранилище истории', 'History storage'), selfArchive, selfStorageState)
			]),
			E('div', { class: 'nfm-grid nfm-self-content' }, [
				card([ selfText('Собственная нагрузка', 'Nightfall resource usage'), E('span', { class: 'nfm-spacer' }), E('span', { class: 'nfm-legend' }, [ legendDot('c-cpu', _('Процессор')), legendDot('c-mem', _('Память')) ]) ], selfChart.el, 'nfm-self-chart-card'),
				card(selfText('Компоненты Nightfall', 'Nightfall components'), E('table', { class: 'nfm-table nfm-self-table' }, [
					E('thead', {}, E('tr', {}, [ E('th', {}, selfText('Компонент', 'Component')), E('th', { class: 'r' }, 'CPU'), E('th', { class: 'r', title: samplingNote }, 'RSS') ])), selfRows ]))
			]),
			E('div', { class: 'nfm-card nfm-self-footer' }, [
				E('div', { class: 'nfm-self-diagnostics' }, [
					diagnosticTile(selfText('Записей DNS Observer', 'DNS Observer records'), selfDns, 'M4 5h16v5H4zM4 14h16v5H4zM7 7.5h.01M7 16.5h.01M11 7.5h6M11 16.5h6', 'c-down'),
					diagnosticTile(selfText('Интервал Collector', 'Collector interval'), selfStep, 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2', 'c-mem'),
					diagnosticTile(selfText('Последний этап учёта', 'Last accounting phase'), selfTiming, 'M9 3h6M12 3v3M19 6l2 2M21 14a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 9v5l3 2', 'c-flash', selfTimingResult),
					sampleTile
				]),
				steerPanel,
				E('div', { class: 'nfm-self-footer-meta' }, [ selfStorage, storageTimes ])
			])
		]);
		try { selfDetails.open = window.localStorage.getItem('nfm_self_open') !== '0'; } catch (e) {}
		selfDetails.addEventListener('toggle', () => { try { window.localStorage.setItem('nfm_self_open', selfDetails.open ? '1' : '0'); } catch (e) {} });
		const selfCard = E('section', { class: 'nfm-self-monitor' }, selfDetails);
		const components = [ [ 'collector', 'Collector' ], [ 'observer', 'DNS Observer' ], [ 'bot', 'Telegram Bot' ], [ 'notify', 'Telegram Notify' ] ];
		const setState = (node, kind, text) => { node.className = 'nfm-self-state ' + kind; node.textContent = text; };

		function render(d) {
			const m = state, x = m.current;
			const now = Date.now() / 1000;
			const fresh = x && now >= x.sampled && now - x.sampled <= 60;
			renderSteer(fresh && x.meta.steer, fresh ? now - x.sampled : 0);
			const num = v => v == null ? '–' : nf1.format(v) + '%';
			selfRamValue.textContent = fresh ? fmtMB(x.rss) : '–';
			selfCount.textContent = fresh ? String(x.count) : '–';
			selfCPU.set(fresh ? x.cpu : 0, fresh ? num(x.cpu) : '–');
			const memPct = fresh && d.mem.total > 0 ? 100 * x.rss / d.mem.total : null;
			selfRAM.set(memPct || 0, num(memPct));
			setTime(selfStatus, fresh ? x.sampled : null);
			sampleTile.classList.toggle('is-stale', !fresh);
			if (!fresh) selfStatus.textContent = selfText('Нет свежих данных', 'No recent data');
			if (!fresh) {
				selfRows.replaceChildren(); selfStorage.replaceChildren();
				setTime(selfAccountTime, null); setTime(selfSaveTime, null);
				selfActive.textContent = selfArchive.textContent = selfDns.textContent = selfStep.textContent = selfTiming.textContent = '–';
				selfTiming.removeAttribute('title');
				selfTimingResult.removeAttribute('title');
				setState(selfTimingResult, 'muted', '–');
				setState(selfHealth, 'muted', selfText('Нет данных', 'No data'));
				setState(selfStorageState, 'muted', '–');
			} else {
				const meta = x.meta;
				const status = (k, g) => {
					if (g.count) return ['ok', selfText('Работает', 'Running') + ' · ' + g.count];
					if (k === 'notify') return ['muted', selfText('Ожидание', 'Idle')];
					if (k === 'observer' && meta.observer === 2) return ['warn', selfText('Недоступен', 'Unavailable')];
					if ((k === 'observer' && meta.observer === 0) || (k === 'bot' && meta.bot === 0)) return ['muted', selfText('Выключен', 'Disabled')];
					if ((k === 'observer' && meta.observer == null) || (k === 'bot' && meta.bot == null)) return ['muted', selfText('Нет данных', 'No data')];
					return ['bad', selfText('Не запущен', 'Not running')];
				};
				const active = components.filter(([k]) => x.groups[k].count > 0).length;
				selfActive.textContent = selfText('Активные компоненты: ', 'Active components: ') + active;
				const states = components.map(([k]) => status(k, x.groups[k])[0]);
				const unknown = (meta.observer == null && !x.groups.observer.count) || (meta.bot == null && !x.groups.bot.count);
				if (states.includes('bad') || states.includes('warn'))
					setState(selfHealth, 'warn', selfText('Есть замечания', 'Needs attention'));
				else if (unknown)
					setState(selfHealth, 'muted', selfText('Нет данных', 'No data'));
				else
					setState(selfHealth, 'ok', selfText('Компоненты в норме', 'Components OK'));
				selfRows.replaceChildren(...components.map(([ k, name ]) => {
					const g = x.groups[k], [kind, label] = status(k, g);
					return E('tr', {}, [ E('td', {}, E('div', { class: 'nfm-self-component' }, [ E('b', {}, name), E('span', { class: 'nfm-self-state ' + kind }, label) ])),
						E('td', { class: 'r' }, num(g.cpu)), E('td', { class: 'r' }, fmtMB(g.rss)) ]);
				}));
				const tm = meta.timing;
				selfDns.textContent = meta.dnsRecords == null ? '–' : nf0.format(meta.dnsRecords);
				const seconds = selfText('с', 's');
				selfStep.textContent = meta.step > 0 ? nf0.format(meta.step) + ' ' + seconds : '–';
				const hasTiming = Array.isArray(tm) && tm[0] > 0;
				selfTiming.textContent = hasTiming ? nf0.format(tm[1]) + ' ' + seconds : '–';
				if (hasTiming) {
					selfTiming.title = fmtTs(tm[0]);
					selfTimingResult.title = 'rc=' + tm[2];
					setState(selfTimingResult, tm[2] === 0 ? 'ok' : 'bad', tm[2] === 0 ? selfText('Успешно', 'Success') : 'rc=' + tm[2]);
				} else {
					selfTiming.removeAttribute('title');
					selfTimingResult.removeAttribute('title');
					setState(selfTimingResult, 'muted', '–');
				}
				const disk = (name, pair) => {
					const valid = Array.isArray(pair) && Number.isFinite(pair[0]) && Number.isFinite(pair[1]) && pair[0] > 0 && pair[1] >= 0;
					const pct = valid ? Math.max(0, Math.min(100, 100 * pair[1] / pair[0])) : 0;
					return E('div', { class: 'nfm-self-disk' }, [
						E('div', { class: 'nfm-self-disk-head' }, [ E('b', {}, name), E('span', { class: 'nfm-s' }, valid ? num(pct) : '–') ]),
						E('div', { class: 'nfm-self-disk-value' }, valid ? fmtMB(pair[1]) + ' / ' + fmtMB(pair[0]) : '–'),
						E('div', { class: 'nfm-bar', 'aria-hidden': 'true' }, E('div', { class: 'nfm-bar-fill c-flash', style: 'width:' + pct + '%;background:var(--c)' }))
					]);
				};
				const storageState = meta.persistState === 1 ? ['ok', selfText('Постоянная история активна', 'Persistent history active')] :
					meta.persistState === 0 ? ['muted', selfText('Только временная история', 'Temporary history only')] :
					meta.persistState === 2 ? ['warn', selfText('Постоянная история недоступна', 'Persistent history unavailable')] : ['muted', selfText('Нет данных', 'No data')];
				selfArchive.textContent = meta.persistState === 1 && meta.persistKb != null ? fmtMB(meta.persistKb) : '–';
				setState(selfStorageState, storageState[0], storageState[1]);
				selfStorage.replaceChildren(
					E('div', { class: 'nfm-self-disk-grid' }, [ disk('/tmp', x.tmp), disk(selfText('Настроенный накопитель', 'Configured filesystem'), meta.persist) ]));
				setTime(selfAccountTime, hasTiming ? tm[0] : null);
				setTime(selfSaveTime, meta.persistState === 1 ? meta.persistLast : null);
			}
			if (selfDetails.open) {
				const end = now, keep = m.times.map((t, i) => t >= end - WINDOW ? i : -1).filter(i => i >= 0);
				const times = keep.map(i => m.times[i]), cpu = keep.map(i => m.cpu[i]), mem = keep.map(i => m.mem[i]);
				const maxCpu = Math.min(100, Math.max(1, Math.ceil(Math.max(0, ...cpu.filter(Number.isFinite)))));
				const maxMem = Math.max(5, Math.ceil(Math.max(0, ...mem.filter(Number.isFinite)) / 5) * 5);
				selfChart.update(times, { cpu, mem }, { left: maxCpu, right: maxMem }, { end });
			}
		}

		return { el: selfCard, render };
	}
});
