'use strict';
'require baseclass';

const STATS = '/usr/libexec/nightfall-stats';
const HIST = '/usr/libexec/nightfall-history';
const WINDOW = 300;          /* seconds shown in charts */
const FULL_EVERY = 5;        /* full (process) sample every N ticks */
const ALERTS_EVERY = 8;      /* collector alerts / last ping every N ticks */
const DEVICES_EVERY = 4;     /* per-device traffic every N ticks (network tab) */
const HIST_EVERY = 8;        /* history charts every N ticks (history tab) */
const STORE_KEY = 'nightfall-monitor-v1';

return baseclass.extend({
	build({ fs, ui, CFG, INTERVAL, RANGES, SECBIN,
		MISSING, callInitList, callServiceList }) {
		const S = {
			times: [], cpu: [], mem: [], temp: [], fan: [], cores: [], net: Object.create(null),
			prev: null, last: null, full: null, wifi: undefined, prevProcs: null, procRate: {},
			paused: false, rlAuto: true, rlLimit: 300, rlExpanded: {}, tick: 0, iface: null, tab: 'overview', sort: 'mem', filter: '',
			selfMonitor: { previous: null, current: null, times: [], cpu: [], mem: [] },
			at: {}, alerts: undefined, devs: undefined, devDay: 'day', hist: undefined, range: 'h', appTraffic: undefined, appPeriod: 'day', appDevice: ''
		};

		try {
			const saved = JSON.parse(window.sessionStorage.getItem(STORE_KEY) || 'null');
			if (saved && Array.isArray(saved.times)) {
				const cut = Date.now() / 1000 - WINDOW;
				const keep = saved.times.map((t, i) => t >= cut ? i : -1).filter(i => i >= 0);
				S.times = keep.map(i => saved.times[i]);
				for (const k of [ 'cpu', 'mem', 'temp', 'fan' ]) S[k] = keep.map(i => saved[k] && saved[k][i] != null ? saved[k][i] : null);
				for (const n in saved.net) {
					const row = saved.net[n];
					if (!row || !Array.isArray(row.rx) || !Array.isArray(row.tx)) continue;
					const rx = keep.map(i => row.rx[i] ?? null), tx = keep.map(i => row.tx[i] ?? null);
					if (rx.some(Number.isFinite) || tx.some(Number.isFinite)) S.net[n] = { rx, tx };
				}
			}
		} catch (e) {}

		function callCfg(args) {
			return fs.exec(CFG, args).then(res => {
				try { return JSON.parse(res.stdout); } catch (e) { return false; }
			}).catch(() => false);
		}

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

		/* CPU is a share of all logical cores, not of one core. PID + start
		   time prevents a restarted/reused PID from producing a false spike. */
		function ingestSelf(d, now) {
			const m = S.selfMonitor;
			if (!Array.isArray(d.self)) {
				if (Array.isArray(d.procs)) { m.current = null; m.previous = null; }
				return;
			}
			const total = d.cpu[0].reduce((a, b) => a + b, 0);
			const prev = m.previous;
			const dt = prev && d.up > prev.up && d.up - prev.up <= FULL_EVERY * INTERVAL * 3 ? total - prev.total : 0;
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
				/* Keep missing samples at their actual timestamps, including reconnects. */
				const active = new Set(d.net.map(row => row[0]));
				for (const name of active) {
					if (!S.net[name]) {
						const size = S.times.length - 1;
						S.net[name] = { rx: Array(size).fill(null), tx: Array(size).fill(null) };
					}
				}
				for (const name in S.net) {
					const rate = rates[name], row = S.net[name];
					row.rx.push(rate ? rate.rx : null);
					row.tx.push(rate ? rate.tx : null);
				}
				while (S.times.length && S.times[0] < now - WINDOW) {
					S.times.shift(); S.cpu.shift(); S.mem.shift(); S.temp.shift(); S.fan.shift();
					for (const n in S.net) { S.net[n].rx.shift(); S.net[n].tx.shift(); }
				}
				for (const name in S.net) {
					const row = S.net[name];
					if (!active.has(name) && !row.rx.some(Number.isFinite) && !row.tx.some(Number.isFinite))
						delete S.net[name];
				}
				try {
					window.sessionStorage.setItem(STORE_KEY, JSON.stringify({ times: S.times, cpu: S.cpu, mem: S.mem, temp: S.temp, fan: S.fan, net: S.net }));
				} catch (e) {}
			}

			ingestSelf(d, now);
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

		/* ---------- history collector (nightfall-history) ---------- */
		function callHistory(args) {
			/* Large application history can exceed ubus stdout limits. */
			if (args && args[0] === 'apps')
				return fs.exec_direct(HIST, args, 'json').catch(() => false);
			return fs.exec(HIST, args).then(res => {
				try { return JSON.parse(res.stdout); } catch (e) { return false; }
			}).catch(() => false);
		}

		function createTick({ onTab, refreshIdentityNames, invalidateAppTraffic, setMode, ensureTgConfig, loadTgHealth,
			loadDisks, fetchWifi, pill, refresh }) {
			function due(key, sec) {
				const n = Date.now();
				if (n - (S.at[key] || 0) < sec * 1000 - 300) return false;
				S.at[key] = n;
				return true;
			}

			function fetchExtras() {
				const jobs = [];
				if (due('alerts', ALERTS_EVERY * INTERVAL)) jobs.push(callHistory([ 'alerts' ]).then(r => { S.alerts = r; }));
				if (onTab('net', 'devs', 'overview', 'wifi', 'apps') && due('devs', DEVICES_EVERY * INTERVAL)) jobs.push(callHistory([ 'devices' ]).then(r => { S.devs = r; refreshIdentityNames(); if (S.tab === 'apps') invalidateAppTraffic(); }));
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

			return tick;
		}

		return { S, callCfg, callHistory, pickFan, createTick };
	}
});
