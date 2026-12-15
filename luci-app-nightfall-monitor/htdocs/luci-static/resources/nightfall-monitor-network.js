'use strict';
'require baseclass';

return baseclass.extend({
	build({ S, T, t, card, chart, legendDot,
		Format, Traffic, ifdump, hints, names, MISSING,
		fmtTs, refresh }) {
		const { nf0, fmtBytes, rateText, portLabel, niceCeil, fmtRate } = Format;

		const { monitorBuildIpMacMap, normalizeMonitorIp, trafficBytes } = Traffic;

		/* device -> logical interface, default-route device */
		const devRole = {};
		let wanDev = null, lanDev = 'br-lan';
		for (const i of ifdump) {
			const dev = i.l3_device || i.device;
			if (!dev || i.interface === 'loopback') continue;
			devRole[dev] = i.interface;
			if (i.interface === 'lan') lanDev = dev;
			if (!wanDev && i.up && (i.route || []).some(r => r.target === '0.0.0.0' || r.target === '::'))
				wanDev = dev;
		}

		/* network tab */
		const netSel = E('select', { class: 'nfm-sel', change: ev => { S.iface = ev.target.value; refresh(); } });
		const netBig = chart({ height: 260, series: [ { key: 'rx', cls: 'c-down', label: _('Загрузка'), fmt: rateText }, { key: 'tx', cls: 'c-up', fill: .18, label: _('Отдача'), fmt: rateText } ],
			fmtLeft: v => rateText(v), fmtRight: () => '' });
		const ifBody = E('tbody');
		const hostsBox = E('div');

		const dnsBox = E('div', { class: 'nfm-two' }), ipBox = E('div');
		function renderExtIp() {
			const R = S.extip;
			if (!R || !R.rows) { ipBox.replaceChildren(E('div', { class: 'nfm-empty' }, R === null ? _('Нет данных: обновите тему на роутере.') : _('Загружаю…'))); return; }
			const rows = R.rows.slice().reverse();
			if (!rows.length) { ipBox.replaceChildren(E('div', { class: 'nfm-empty' }, _('Адрес WAN появится после ближайшего шага сборщика (раз в 5 минут).'))); return; }
			const cur = rows[0], nat = !!cur[2];
			ipBox.replaceChildren(
				E('div', { class: 'nfm-hint sec-' + (nat ? 'warn' : 'ok') }, nat ? _('Адрес на WAN ') + cur[1] + _(' из диапазона провайдерского NAT (CGNAT или двойной NAT): входящие соединения из интернета и проброс портов, скорее всего, не заработают. Выход: запросить у провайдера «белый» IP.') : _('Адрес на WAN ') + cur[1] + _(' не похож на NAT провайдера: проброс портов и входящие соединения возможны.')),
				E('div', { class: 'nfm-k', style: 'margin:10px 0 6px' }, _('Смены адреса (') + rows.length + ')'),
				E('div', { class: 'nfm-evlist' }, rows.slice(0, 10).map(x => E('div', { class: 'nfm-ev-i' }, [ E('i'), E('time', {}, fmtTs(x[0])), E('span', {}, x[1] + (x[2] ? _(' · за NAT') : '')) ]))));
		}
		const chanSel = E('select', { class: 'nfm-sel', change: ev => { S.chanDev = ev.target.value; renderChannel(); } });
		const chanBox = E('div', { class: 'nfm-two' });
		const chanNote = E('div', { class: 'nfm-note-s', style: 'margin:-4px 0 10px' }, _('Скорость за последние секунды по данным conntrack: по службам (портам) и по адресам в интернете.'));

		const net = E('div', { hidden: true }, [
			E('div', { class: 'nfm-grid nfm-g3' }, [
				card(_('Загрузка'), E('div', {}, [ E('div', { class: 'nfm-rate' }, [ T.nDlN = E('b', {}, '–'), T.nDlU = E('span') ]),
					E('div', { class: 'nfm-s' }, [ _('всего принято '), t('nDlTot') ]) ])),
				card(_('Отдача'), E('div', {}, [ E('div', { class: 'nfm-rate' }, [ T.nUlN = E('b', {}, '–'), T.nUlU = E('span') ]),
					E('div', { class: 'nfm-s' }, [ _('всего отправлено '), t('nUlTot') ]) ])),
				card(_('Соединения'), E('div', {}, [ E('div', { class: 'nfm-rate' }, [ T.ctN = E('b', {}, '–'), T.ctMax = E('span') ]),
					E('div', { class: 'nfm-bar', style: 'margin:8px 0 6px' }, [ T.ctBar = E('div', { class: 'nfm-bar-fill c-cpu' }) ]),
					E('div', { class: 'nfm-s' }, [ t('ctProto') ]) ]))
			]),
			E('div', { class: 'nfm-grid' }, [
				card([ _('Что грузит канал сейчас'), E('span', { class: 'nfm-spacer' }), chanSel ], E('div', {}, [ chanNote, chanBox ]))
			]),
			E('div', { class: 'nfm-grid' }, [ card(_('DNS-запросы'), dnsBox) ]),
			E('div', { class: 'nfm-grid' }, [ card(_('Адрес WAN и CGNAT'), ipBox) ]),
			E('div', { class: 'nfm-grid' }, [
				card([ _('Скорость по интерфейсу'), E('span', { class: 'nfm-spacer' }), netSel,
					E('span', { class: 'nfm-legend' }, [ legendDot('c-down', _('Загрузка')), legendDot('c-up', _('Отдача')) ]) ], netBig.el)
			]),
			E('div', { class: 'nfm-grid nfm-g21' }, [
				card(_('Интерфейсы'), E('table', { class: 'nfm-table' }, [
					E('thead', {}, E('tr', {}, [ E('th', {}, _('Интерфейс')), E('th', { class: 'r' }, _('↓ сейчас')), E('th', { class: 'r' }, _('↑ сейчас')),
						E('th', { class: 'r' }, _('↓ всего')), E('th', { class: 'r' }, _('↑ всего')), E('th', { class: 'r' }, _('Ошибки')) ])), ifBody ])),
				card(_('Кто держит соединения'), hostsBox)
			]),
		]);

		/* ---------- что грузит канал ---------- */
		function ipLabel(ip) {
			const map = monitorBuildIpMacMap(hints, S.devs && S.devs.neigh, S.wifi, S.devs && S.devs.leases);
			const mac = map[normalizeMonitorIp(ip)], h = mac ? hints[mac] || hints[mac.toLowerCase()] || {} : {};
			return names[ip] || h.name || ip;
		}

		function renderDns() {
			const d = S.dns;
			if (!d) { dnsBox.replaceChildren(E('div', { class: 'nfm-empty' }, d === false ? MISSING : _('Собираю данные…'))); return; }
			if (!d.enabled) { dnsBox.replaceChildren(E('div', { class: 'nfm-empty' }, _('Журнал DNS-запросов выключен. Включить: uci set dhcp.@dnsmasq[0].logqueries=1; uci commit dhcp; /etc/init.d/dnsmasq restart'))); return; }
			const list = (title, rows, nm) => E('div', {}, [ E('div', { class: 'nfm-k', style: 'margin-bottom:6px' }, title) ].concat(rows.length ? rows.slice(0, 8).map(x => E('div', { class: 'nfm-host' }, [ E('span', {}, nm ? nm(x[0]) : x[0]), E('b', {}, String(x[1])) ])) : [ E('div', { class: 'nfm-empty' }, _('Пока пусто')) ]));
			const who = ip => names[ip] || ip;
			dnsBox.replaceChildren(
				E('div', { class: 'nfm-note-s', style: 'grid-column:1/-1' }, _('Запросов в журнале: ') + d.total + _(', не нашлось имён: ') + d.nx + (d.types && d.types.length ? ' · ' + d.types.slice(0, 4).map(x => x[0] + ' ' + x[1]).join(', ') : '')),
				list(_('Куда чаще обращаются'), d.sites || []), list(_('Кто спрашивает'), d.clients || [], who), list(_('Не нашлось (NXDOMAIN)'), d.nxd || []));
		}

		function renderChannel() {
			const c = S.chan;
			if (!c) { chanBox.replaceChildren(E('div', { class: 'nfm-empty' }, c === false ? MISSING : _('Собираю данные…'))); return; }
			const fresh = c.now - c.ts <= 60;
			const srcs = Array.from(new Set((c.svc || []).map(r => r[0])));
			const want = S.chanDev || '';
			chanSel.replaceChildren(E('option', { value: '' }, _('Все устройства')), ...srcs.map(ip => E('option', { value: ip }, ipLabel(ip))));
			chanSel.value = srcs.includes(want) ? want : '';
			if (!srcs.includes(want)) S.chanDev = '';
			if (!fresh) { chanBox.replaceChildren(E('div', { class: 'nfm-empty' }, _('Нет свежих данных. Нужен включённый учёт байтов в conntrack (см. подсказку выше) и работающий сборщик.'))); return; }

			const sel = S.chanDev || '';
			const svc = {}, dst = {};
			for (const [ ip, proto, port, d, u ] of c.svc || []) {
				if (sel && ip !== sel) continue;
				const k = portLabel(proto, port), e = svc[k] || (svc[k] = { k, d: 0, u: 0 });
				e.d += trafficBytes(d); e.u += trafficBytes(u);
			}
			for (const [ ip, host, d, u ] of c.dst || []) {
				if (sel && ip !== sel) continue;
				const e = dst[host] || (dst[host] = { k: host, d: 0, u: 0 });
				e.d += trafficBytes(d); e.u += trafficBytes(u);
			}
			const list = (obj, what) => {
				const rows = Object.values(obj).filter(r => r.d + r.u > 0).sort((a, b) => (b.d + b.u) - (a.d + a.u)).slice(0, 8);
				const mx = rows.length ? rows[0].d + rows[0].u : 1;
				return E('div', {}, [ E('h4', {}, what), E('div', { class: 'nfm-lst' }, rows.length ? rows.map(r => E('div', { class: 'nfm-li' }, [
					E('span', { class: 'nm' }, r.k), E('span', { class: 'v' }, '↓ ' + rateText(r.d)), E('span', { class: 'v' }, '↑ ' + rateText(r.u)),
					E('div', { class: 'nfm-bar nfm-bar-sm bar' }, E('div', { class: 'nfm-bar-fill c-down', style: `width:${100 * (r.d + r.u) / mx}%` })) ]))
					: [ E('div', { class: 'nfm-empty' }, _('Сейчас нет заметного трафика')) ]) ]);
			};
			chanBox.replaceChildren(list(svc, _('По службам и портам')), list(dst, _('По адресам в интернете')));
		}

		function netMaxOf(h) {
			let m = 0;
			for (const v of h.rx.concat(h.tx)) if (v != null && v > m) m = v;
			return niceCeil(Math.max(m, 12500));  /* at least 100 kbit/s */
		}

		function pickIface(d) {
			const names = d.net.map(n => n[0]);
			if (S.iface && names.includes(S.iface)) return S.iface;
			if (wanDev && names.includes(wanDev)) return (S.iface = wanDev);
			const prefer = names.find(n => /^(wan|eth1|pppoe|usb|lte|wwan)/.test(n)) || names.find(n => /^eth/.test(n)) || names[0];
			return (S.iface = prefer);
		}

		function ifaceTitle(n) {
			const r = devRole[n];
			const kind = /^br-|^lan/.test(n) ? _('LAN-мост') : /^(wlan|phy)/.test(n) ? 'Wi-Fi' : null;
			return [ n, r ? r.toUpperCase() : kind ];
		}

		function networkSample(d) {
			/* network */
			const ifn = pickIface(d);
			const rt = (S.rates || {})[ifn] || { rx: 0, tx: 0 };
			const cur = d.net.find(n => n[0] === ifn);
			const h = S.net[ifn] || { rx: [], tx: [] };
			const hm = netMaxOf(h);
			const dr = fmtRate(rt.rx), ur = fmtRate(rt.tx);
			return { ifn, cur, h, hm, dr, ur };
		}

		function renderNetwork(d, { ifn, cur, h, hm, dr, ur }) {
			T.nDlN.textContent = dr[0]; T.nDlU.textContent = dr[1]; T.nUlN.textContent = ur[0]; T.nUlU.textContent = ur[1];
			T.nDlTot.textContent = cur ? fmtBytes(cur[1]) : '–'; T.nUlTot.textContent = cur ? fmtBytes(cur[5]) : '–';
			T.ctN.textContent = nf0.format(d.ct[0]); T.ctMax.textContent = d.ct[1] ? _('из ') + nf0.format(d.ct[1]) : '';
			T.ctBar.style.width = d.ct[1] ? Math.min(100, 100 * d.ct[0] / d.ct[1]) + '%' : '0';
			const pr = S.full ? S.full.ctp : null;
			T.ctProto.textContent = pr ? _('TCP %s · UDP %s · прочие %s').format(nf0.format(pr[0]), nf0.format(pr[1]), nf0.format(pr[2])) : _('подробности недоступны');

			if (netSel.options.length !== d.net.length)
				netSel.replaceChildren(...d.net.map(n => { const o = ifaceTitle(n[0]); return E('option', { value: n[0] }, o[1] ? `${o[0]} (${o[1]})` : o[0]); }));
			netSel.value = ifn;
			netBig.update(S.times, h, { left: hm });

			ifBody.replaceChildren(...d.net.map(n => {
				const r = (S.rates || {})[n[0]] || { rx: 0, tx: 0 }, o = ifaceTitle(n[0]);
				return E('tr', {}, [ E('td', {}, [ n[0], o[1] ? E('span', { class: 'nfm-chip' }, o[1]) : '' ]),
					E('td', { class: 'r' }, rateText(r.rx)), E('td', { class: 'r' }, rateText(r.tx)),
					E('td', { class: 'r' }, fmtBytes(n[1])), E('td', { class: 'r' }, fmtBytes(n[5])),
					E('td', { class: 'r' }, nf0.format(n[3] + n[4] + n[7] + n[8])) ]);
			}));

			if (S.full && S.full.cth) {
				const top = S.full.cth, mx = top.length ? top[0][1] : 1;
				hostsBox.replaceChildren(...(top.length ? top.map(([ ip, n ]) => E('div', { class: 'nfm-host' }, [
					E('span', {}, [ names[ip] || ip, names[ip] ? E('small', {}, ip) : '' ]), E('b', {}, nf0.format(n)),
					E('div', { class: 'nfm-bar' }, E('div', { class: 'nfm-bar-fill c-cpu', style: `width:${100 * n / mx}%` })) ]))
					: [ E('div', { class: 'nfm-empty' }, _('Активных соединений нет')) ]));
			} else {
				hostsBox.replaceChildren(E('div', { class: 'nfm-empty' }, S.full ? _('Таблица соединений недоступна (нужен nf_conntrack).') : _('Собираю данные…')));
			}
		}

		return { net, lanDev, networkSample, renderNetwork, renderChannel, renderDns,
			renderExtIp };
	}
});
