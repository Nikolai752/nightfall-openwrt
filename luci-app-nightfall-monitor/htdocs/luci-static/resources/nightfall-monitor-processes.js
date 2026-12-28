'use strict';
'require baseclass';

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

return baseclass.extend({
	build({ S, T, t, card, SVG, Format,
		refresh, tick }) {
		const { nf0, nf1, fmtMB } = Format;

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

		const coresBox = E('div');
		const coreRefs = [];
		const tileRefs = {};
		const tiles = E('div', { class: 'nfm-tiles' }, [ [ 'apps', _('программы') ], [ 'sys', _('система') ], [ 'irq', _('прерывания') ], [ 'io', _('ожидание диска') ] ]
			.map(([ k, l ]) => E('div', { class: 'nfm-tile' }, [ l, tileRefs[k] = E('b', {}, '–') ])));

		const memStack = E('div', { class: 'nfm-stack' });
		const memLegend = E('div', { class: 'nfm-legend nfm-legend-lg' });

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

		function renderResources(d) {
			if (d.flash) {
				rFlash.set(100 * d.flash[1] / d.flash[0], nf0.format(100 * d.flash[1] / d.flash[0]) + '%');
				T.flashMain.textContent = _('%s из %s').format(fmtMB(d.flash[1]), fmtMB(d.flash[0]));
				T.flashSub.textContent = _('Свободно: %s').format(fmtMB(d.flash[0] - d.flash[1]));
				T.flashTotal.textContent = fmtMB(d.flash[0]);
				T.flashFree.textContent = fmtMB(d.flash[0] - d.flash[1]);
			}

			const c = S.cpuNow;
			while (coreRefs.length > S.cores.length) {
				coreRefs.pop();
				coresBox.removeChild(coresBox.lastChild);
			}
			while (coreRefs.length < S.cores.length) {
				const i = coreRefs.length;
				const fill = E('div', { class: 'nfm-bar-fill c-cpu' }), val = E('b', {}, '–');
				coresBox.appendChild(E('div', { class: 'nfm-core' }, [
					E('div', { class: 'nfm-core-h' }, [ E('span', {}, _('Ядро %s').format(i + 1)), val ]), E('div', { class: 'nfm-bar' }, fill) ]));
				coreRefs.push({ fill, val });
			}
			S.cores.forEach((v, i) => {
				if (!v) {
					coreRefs[i].fill.style.width = '0%';
					coreRefs[i].val.textContent = '–';
					return;
				}
				coreRefs[i].fill.style.width = Math.max(0, Math.min(100, v.pct)) + '%';
				coreRefs[i].val.textContent = nf0.format(v.pct) + '%';
			});
			if (c) {
				tileRefs.apps.textContent = nf0.format(c.apps) + '%';
				tileRefs.sys.textContent = nf0.format(c.sys) + '%';
				tileRefs.irq.textContent = nf1.format(c.irq) + '%';
				tileRefs.io.textContent = nf1.format(c.io) + '%';
			}
		}

		function renderProcesses() {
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

		return { procs, groupedProcs, renderProcMem, renderResources, renderProcesses };
	}
});
