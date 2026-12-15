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
		const metric = (r, k, ...lines) => E('section', { class: 'nfm-card nfm-metric' }, [
			r.el, E('div', { class: 'nfm-metric-info' }, [ E('div', { class: 'nfm-k' }, k) ].concat(lines)) ]);
		/* Presentation uses the existing theme cards and charts. */
		const selfText = (ru, en) => /^en/i.test(NF_LOC) ? en : _(ru);
		const selfCPU = ring('c-cpu'), selfRAM = ring('c-mem');
		const selfCpuValue = E('b', {}, '–'), selfRamValue = E('b', {}, '–'), selfCount = E('b', {}, '–');
		const selfStatus = E('div', { class: 'nfm-note-s', role: 'status' });
		const selfRows = E('tbody'), selfActivity = E('div'), selfStorage = E('div');
		const selfChart = chart({ right: true, height: 156, series: [
			{ key: 'cpu', cls: 'c-cpu', label: _('Процессор'), fmt: v => nf1.format(v) + '%', gaps: true },
			{ key: 'mem', cls: 'c-mem', label: _('Память'), fmt: v => nf1.format(v) + ' MiB', gaps: true }
		], fmtLeft: v => nf1.format(v) + '%', fmtRight: v => nf1.format(v) + ' MiB' });
		const selfDetails = E('details', { class: 'nfm-self-details', open: '' }, [
			E('summary', { class: 'nfm-self-summary' }, selfText('Мониторинг Nightfall', 'Nightfall monitoring')),
			E('div', { class: 'nfm-grid nfm-self-grid' }, [
				metric(selfCPU, _('Процессор'), E('div', { class: 'nfm-v' }, selfCpuValue), E('div', { class: 'nfm-s' }, selfText('Доля всех ядер', 'Share of all cores'))),
				metric(selfRAM, _('Память'), E('div', { class: 'nfm-v' }, selfRamValue), E('div', { class: 'nfm-s' }, 'RSS')),
				E('section', { class: 'nfm-card' }, [ E('div', { class: 'nfm-k' }, selfText('Процессы Nightfall', 'Nightfall processes')), E('div', { class: 'nfm-v' }, selfCount) ]),
				E('section', { class: 'nfm-card' }, [ E('div', { class: 'nfm-k' }, selfText('Хранилище истории', 'History storage')), selfStorage ])
			]),
			E('div', { class: 'nfm-grid nfm-self-content' }, [
				card([ _('Последние 5 минут'), E('span', { class: 'nfm-spacer' }), E('span', { class: 'nfm-legend' }, [ legendDot('c-cpu', _('Процессор')), legendDot('c-mem', _('Память')) ]) ], selfChart.el),
				card(selfText('Компоненты Nightfall', 'Nightfall components'), E('div', {}, [
					E('table', { class: 'nfm-table' }, [
						E('thead', {}, E('tr', {}, [ E('th', {}, selfText('Компонент', 'Component')), E('th', { class: 'r' }, 'CPU'), E('th', { class: 'r' }, 'RSS') ])), selfRows ]),
					selfActivity
				]))
			]),
			selfStatus,
			E('div', { class: 'nfm-note-s' }, selfText('RSS приблизителен: общая память может учитываться несколько раз. CPU короткоживущих процессов может не попасть в замер.', 'RSS is approximate: shared memory may be counted more than once. Short-lived processes may be missed by CPU sampling.'))
		]);
		try { selfDetails.open = window.localStorage.getItem('nfm_self_open') !== '0'; } catch (e) {}
		selfDetails.addEventListener('toggle', () => { try { window.localStorage.setItem('nfm_self_open', selfDetails.open ? '1' : '0'); } catch (e) {} });
		const selfCard = E('section', { class: 'nfm-card nfm-self-monitor' }, selfDetails);

		function render(d) {
			const m = state, x = m.current;
			const now = Date.now() / 1000;
			const fresh = x && now >= x.sampled && now - x.sampled <= 60;
			const num = v => v == null ? '–' : nf1.format(v) + '%';
			selfCpuValue.textContent = fresh ? num(x.cpu) : '–';
			selfRamValue.textContent = fresh ? fmtMB(x.rss) : '–';
			selfCount.textContent = fresh ? String(x.count) : '–';
			selfCPU.set(fresh ? x.cpu : 0, fresh ? num(x.cpu) : '–');
			const memPct = fresh && d.mem.total > 0 ? 100 * x.rss / d.mem.total : null;
			selfRAM.set(memPct || 0, num(memPct));
			selfStatus.textContent = !fresh ? selfText('Нет свежих данных мониторинга Nightfall', 'No recent Nightfall monitoring data') : selfText('Последний замер: ', 'Last sample: ') + fmtTs(x.sampled);
			if (!fresh) { selfRows.replaceChildren(); selfActivity.replaceChildren(); selfStorage.replaceChildren(); }
			else {
				const meta = x.meta;
				const status = (k, g) => {
					if (g.count) return selfText('Работает', 'Running') + ' · ' + g.count;
					if (k === 'notify') return selfText('Ожидание', 'Idle');
					if (k === 'observer' && meta.observer === 2) return selfText('Недоступен', 'Unavailable');
					if ((k === 'observer' && meta.observer === 0) || (k === 'bot' && meta.bot === 0)) return selfText('Выключен', 'Disabled');
					return selfText('Не запущен', 'Not running');
				};
				selfRows.replaceChildren(...[ [ 'collector', 'Collector' ], [ 'observer', 'DNS Observer' ], [ 'bot', 'Telegram Bot' ], [ 'notify', 'Telegram Notify' ] ].map(([ k, name ]) => {
					const g = x.groups[k];
					return E('tr', {}, [ E('td', {}, [ E('b', {}, name), E('div', { class: 'nfm-s' }, status(k, g)) ]),
						E('td', { class: 'r' }, num(g.cpu)), E('td', { class: 'r' }, fmtMB(g.rss)) ]);
				}));
				const tm = meta.timing;
				const timing = Array.isArray(tm) && tm[0] > 0 ? fmtTs(tm[0]) + ' · ' + nf0.format(tm[1]) + ' s · rc=' + tm[2] : '–';
				selfActivity.replaceChildren(
					E('div', { class: 'nfm-host' }, [ E('span', {}, selfText('Последний этап учёта', 'Last accounting phase')), E('b', {}, timing) ]),
					E('div', { class: 'nfm-host' }, [ E('span', {}, selfText('Записей DNS Observer', 'DNS Observer records')), E('b', {}, meta.dnsRecords == null ? '–' : nf0.format(meta.dnsRecords)) ]),
					E('div', { class: 'nfm-note-s' }, selfText('Интервал Collector: ', 'Collector interval: ') + (meta.step > 0 ? nf0.format(meta.step) + ' s' : '–')));
				const disk = (name, pair) => E('div', { class: 'nfm-s' }, name + ': ' + (Array.isArray(pair) ? fmtMB(pair[1]) + ' / ' + fmtMB(pair[0]) : '–'));
				const storageStatus = meta.persistState === 1 ? selfText('Постоянная история активна', 'Persistent history active') :
					meta.persistState === 0 ? selfText('Только временная история', 'Temporary history only') : selfText('Постоянная история недоступна', 'Persistent history unavailable');
				selfStorage.replaceChildren(disk('/tmp', x.tmp), disk(selfText('Настроенный накопитель', 'Configured filesystem'), meta.persist),
					E('div', { class: 'nfm-s' }, storageStatus),
					E('div', { class: 'nfm-s' }, meta.persistState === 1 && meta.persistKb != null ? selfText('Архив истории: ', 'History archive: ') + fmtMB(meta.persistKb) : ''),
					E('div', { class: 'nfm-s' }, meta.persistState === 1 && meta.persistLast > 0 ? selfText('Последнее сохранение: ', 'Last save: ') + fmtTs(meta.persistLast) : ''));
			}
			if (m && selfDetails.open) {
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
