'use strict';
'require baseclass';

return baseclass.extend({
	build({ S, T, card, Traffic, Format, DevId,
		names, routerNameIps, routerIps, hints, refresh, wifiDisplayRows,
		fmtTs, MISSING, fs, ui, callHistory }) {
		const { monitorBuildDhcpIdentity, monitorBuildIpMacMap, monitorCustomDeviceName, normalizeMonitorIp, monitorDeviceRowKey, trafficBytes,
			monitorDeviceDisplayName, monitorDeviceOwnsHistoricalRow, sumMonitorDeviceApps, appTrafficDisplayName } = Traffic;

		const { fmtBytes, rateText } = Format;

		function refreshIdentityNames() {
			for (const ip of Object.keys(names)) if (!routerNameIps.has(ip)) delete names[ip];
			const dv = S.devs || {};
			/* Older monitor backends do not expose DHCP leases. Do not rebuild
			 * IP labels from host hints alone: they may carry proxy-neighbour aliases. */
			if (!Array.isArray(dv.leases)) return;
			const dhcp = monitorBuildDhcpIdentity(dv.leases);
			const ipMac = monitorBuildIpMacMap(hints, dv.neigh || [], S.wifi, dv.leases);
			const dhcpNameOwners = {};
			for (const ip of Object.keys(dhcp.ipMac)) if (dhcp.ipName[ip]) {
				const key = dhcp.ipName[ip].toLowerCase().replace(/\.lan$/i, ''), mac = dhcp.ipMac[ip];
				(dhcpNameOwners[key] || (dhcpNameOwners[key] = new Set())).add(mac);
			}
			for (const ip of Object.keys(ipMac)) {
				const mac = ipMac[ip], h = hints[mac] || hints[String(mac).toLowerCase()] || {};
				const name = dhcp.ipName[ip] || h.name || '';
				const owners = dhcpNameOwners[String(name).trim().toLowerCase().replace(/\.lan$/i, '')];
				if (name && (!owners || !Array.from(owners).some(owner => owner !== mac))) names[ip] = String(name).trim();
			}
		}

		const devBody = E('tbody');
		const devNote = E('div', { class: 'nfm-hint', hidden: '' });
		const devSel = E('select', { class: 'nfm-sel', change: ev => { S.devDay = ev.target.value; refresh(); } },
			[ E('option', { value: 'day' }, _('Сегодня')), E('option', { value: 'yday' }, _('Вчера')) ]);

		const homeBox = E('div', { class: 'nfm-evlist' }), susBox = E('div', { class: 'nfm-evlist' });
		/* ---- «Кто дома» (по Wi‑Fi) и необычная активность (по трафику за дни) ---- */
		function renderDevExtra() {
			const R = S.wq, cl = wifiDisplayRows(), up = m => String(m).toUpperCase();
			const here = {}, via = {};
			for (const c of cl) if (c.mac && !c.proxyStation && (!c.proxy || [ 'REACHABLE', 'DELAY', 'PROBE' ].includes(c.proxyState))) {
				here[up(c.mac)] = true;
				if (c.proxy) via[up(c.mac)] = true;
			}
			const st = {};
			for (const e of (R && R.events) || []) { const m = up(e[1]), o = st[m] = st[m] || { join: 0, leave: 0 }; if (e[2] === 'join') o.join = Math.max(o.join, e[0]); else o.leave = Math.max(o.leave, e[0]); }
			for (const m in here) st[m] = st[m] || { join: 0, leave: 0 };
			const rows = Object.keys(st).map(m => ({ m, home: !!here[m], t: here[m] ? st[m].join : st[m].leave })).sort((a, b) => (b.home - a.home) || (b.t - a.t));
			homeBox.replaceChildren(...(rows.length ? rows.map(x => E('div', { class: 'nfm-ev-i ' + (x.home ? 'ok' : 'info') }, [ E('i'), E('time', {}, x.home ? _('дома') : _('не в сети')),
				E('span', {}, devName(x.m) + (via[x.m] ? _(' · через ретранслятор') : '') + (x.t ? (x.home ? _(' · подключился ') : _(' · ушёл ')) + fmtTs(x.t) : '')) ])) : [ E('div', { class: 'nfm-empty' }, R || S.wifi ? _('Пока нет данных о подключениях по Wi‑Fi.') : _('Загружаю…')) ]));
			/* необычная активность: сегодня заметно больше обычного или устройство отдаёт много больше, чем получает */
			const base = {};
			for (const x of (S.dd && S.dd.rows) || []) { const k = x[4] && x[4] !== '-' ? up(x[4]) : x[1]; const b = base[k] = base[k] || {}; b[x[0]] = (b[x[0]] || 0) + (+x[2]) + (+x[3]); }
			const out = [];
			for (const r of S.devRows || []) {
				if (r.k === 'router' || r.k.indexOf('v6:') === 0) continue;
				const today = r.dd + r.du, nm = (r.mac && devName(r.mac)) || names[r.ip] || r.ip;
				const b = base[r.mac] || base[r.ip], days = b ? Object.values(b) : [];
				const avg = days.length >= 3 ? days.reduce((a, c) => a + c, 0) / days.length : 0;
				if (avg > 0 && today > 3 * avg && today > 300e6) out.push([ 'warn', nm + _(': сегодня ') + fmtBytes(today) + _(', обычно около ') + fmtBytes(avg) + _(' в день.') ]);
				else if (r.du > 5 * r.dd && r.du > 200e6) out.push([ 'warn', nm + _(': отдано ') + fmtBytes(r.du) + _(', получено только ') + fmtBytes(r.dd) + _('. Это может быть облачная копия камеры или телефона, но стоит убедиться.') ]);
			}
			susBox.replaceChildren(...(out.length ? out.map(o => E('div', { class: 'nfm-ev-i nt warn' }, [ E('i'), E('span', {}, o[1]) ])) : [ E('div', { class: 'nfm-empty' }, S.devRows ? _('Ничего необычного: трафик устройств в пределах их обычного.') : _('Загружаю…')) ]));
		}
		/* ---- устройство по MAC: имя из DHCP, иначе вид и производитель по MAC ---- */
		const devId = (mac, host) => { try { return mac ? DevId.identify(mac, host || '') : null; } catch (e) { return null; } };
		const devIcon = id => { const i = E('i', { class: 'nfm-dv-i' + (id && id.priv ? ' priv' : '') }); i.innerHTML = DevId.icon(id.kind); return i; };
		const devName = mac => {
			const m = String(mac).toUpperCase(), h = hints[m] || hints[String(mac).toLowerCase()] || {}, id = devId(m, h.name);
			return monitorCustomDeviceName(m) || h.name || (id && id.known ? [ id.label || _('Устройство'), id.vendor && id.vendor !== id.label ? id.vendor : '' ].filter(Boolean).join(' ') : '') || (h.ipaddrs || [])[0] || m;
		};

		const devsTab = E('div', { hidden: true }, [
			E('div', { class: 'nfm-grid nfm-g21' }, [ card([ _('Кто дома'), E('span', { class: 'nfm-note-s' }, _('по подключениям к Wi‑Fi')) ], homeBox), card(_('Необычная активность'), susBox) ]),
			E('div', { class: 'nfm-grid' }, [
				card([ _('Трафик по устройствам'), E('span', { class: 'nfm-spacer' }), T.devTotal = E('span', { class: 'nfm-note-s' }), devSel ], E('div', {}, [
					devNote,
					E('table', { class: 'nfm-table' }, [
						E('thead', {}, E('tr', {}, [ E('th', {}, _('Устройство')), E('th', { class: 'r' }, _('↓ сейчас')), E('th', { class: 'r' }, _('↑ сейчас')),
							E('th', { class: 'r' }, _('↓ за день')), E('th', { class: 'r' }, _('↑ за день')) ])), devBody ]) ]))
			]),
		]);

		function renderDevices() {
			const dv = S.devs;
			devNote.toggleAttribute('hidden', true);
			if (!dv) {
				devBody.replaceChildren(E('tr', {}, E('td', { colspan: 5, class: 'nfm-empty' }, dv === false ? MISSING : _('Собираю данные…'))));
				T.devTotal.textContent = '';
				return;
			}
			const notes = [];
			if (dv.info && dv.info.acct === '0') notes.push(_('Учёт байтов в conntrack выключен, цифр не будет. Включите: sysctl -w net.netfilter.nf_conntrack_acct=1 (и добавьте net.netfilter.nf_conntrack_acct=1 в /etc/sysctl.conf).'));
			if (dv.info && dv.info.offload === '1') notes.push(_('Включён flow offloading: ускоренные соединения не попадают в conntrack-учёт, поэтому цифры по устройствам могут быть занижены. Это ограничение способа подсчёта, настройки файрвола менять не нужно.'));
			if (dv.info && dv.info.flow_hw === '1') notes.push(_('Включён аппаратный flow offloading: часть пакетов обрабатывается аппаратно и может обходить программные счётчики. Поэтому трафик WAN, устройств и приложений может заметно различаться; Nightfall не меняет эту настройку автоматически.'));
			if (notes.length) { devNote.textContent = notes.join(' '); devNote.removeAttribute('hidden'); }

			/* conntrack prints IPv6 in full form, DHCP/NDP hints in short form: compare in one form */
			const norm = normalizeMonitorIp;
			/* Keep exact DHCP identity and avoid merging clients behind proxy-ARP/repeaters. */
			const ipMac = monitorBuildIpMacMap(hints, dv.neigh || [], S.wifi, dv.leases || []);
			routerIps.learn(dv.info);

			const rows = {};
			const row = ip => {
				const mac = ipMac[norm(ip)], k = monitorDeviceRowKey(ip, mac, routerIps.has(ip));
				return rows[k] || (rows[k] = { k, mac, ip, rd: 0, ru: 0, dd: 0, du: 0 });
			};
			const fresh = dv.ts > 0 && dv.now >= dv.ts && dv.now - dv.ts <= Math.max(60, 3 * (+((dv.info || {}).step) || 15));
			if (fresh) for (const [ ip, d, u ] of dv.rate) { const r = row(ip); r.rd += trafficBytes(d); r.ru += trafficBytes(u); }
			for (const [ ip, d, u ] of dv[S.devDay] || []) { const r = row(ip); r.dd += trafficBytes(d); r.du += trafficBytes(u); if (!r.ip || r.ip.indexOf(':') >= 0) r.ip = ip; }

			// Detail cards always show today's bytes; the list may be displaying yesterday.
			for (const [ ip, down, up ] of (dv.day || [])) {
				const k = monitorDeviceRowKey(ip, ipMac[norm(ip)], routerIps.has(ip)), target = rows[k];
				if (target) target.today = (target.today || 0) + trafficBytes(down) + trafficBytes(up);
			}
			const all = Object.values(rows).filter(r => r.rd + r.ru + r.dd + r.du > 0)
				.sort((a, b) => (b.dd + b.du) - (a.dd + a.du) || (b.rd + b.ru) - (a.rd + a.ru));
			S.devRows = all;
			const list = all.slice(0, 25);
			const mx = list.length ? Math.max(1, list[0].dd + list[0].du) : 1;
			let td = 0, tu = 0;
			for (const r of Object.values(rows)) { td += r.dd; tu += r.du; }
			T.devTotal.textContent = list.length ? _('всего ↓ %s · ↑ %s').format(fmtBytes(td), fmtBytes(tu)) + (all.length > list.length ? _(' · показаны %s самых активных из %s').format(list.length, all.length) : '') : '';

			const activeWifiMacs = new Set((S.wifi || []).map(c => String(c.mac || '').toUpperCase()).filter(Boolean));
			devBody.replaceChildren(...(list.length ? list.map(r => {
				const h = r.mac ? hints[r.mac] || hints[String(r.mac).toLowerCase()] || {} : {};
				const isUnmappedV6 = r.k.indexOf('v6:') === 0;
				const id = r.mac && r.k !== 'router' && !isUnmappedV6 ? devId(r.mac, h.name) : null;
				/* Для активной станции не используем имя, найденное только по IP:
				 * оно может принадлежать старой аренде другого MAC. */
				const ipName = r.mac && activeWifiMacs.has(String(r.mac).toUpperCase()) ? '' : names[r.ip];
				const displayName = monitorDeviceDisplayName(r.ip, r.mac, hints, dv.leases, ipName);
				const label = isUnmappedV6 ? _('IPv6-адрес: ') + r.ip : r.k === 'router' ? _('Сам роутер (VPN, DNS, обновления)') : displayName !== r.ip ? displayName : id && id.known ? (id.label || _('Устройство')) : r.ip;
				const sub = isUnmappedV6 || r.k === 'router' ? '' : ((h.ipaddrs || [])[0] || r.ip);
				return E('tr', { class: 'nfm-rowlink', tabindex: isUnmappedV6 || r.k === 'router' ? null : '0', title: isUnmappedV6 || r.k === 'router' ? null : _('Нажмите: карточка устройства'),
					click: () => { if (!isUnmappedV6 && r.k !== 'router') openDevCard(r); }, keydown: ev => { if (ev.key === 'Enter' && !isUnmappedV6 && r.k !== 'router') openDevCard(r); } }, [
					E('td', { title: id ? (id.hint ? id.hint + '\n' : '') + r.mac : '' }, [ id ? devIcon(id) : '', label, sub && sub !== label ? E('span', { class: 'nfm-chip' }, sub) : '',
						id && id.vendor ? E('span', { class: 'nfm-chip' }, id.vendor) : '', id && id.priv ? E('span', { class: 'nfm-chip priv' }, _('частный MAC')) : '',
						E('div', { class: 'nfm-bar nfm-bar-sm' }, E('div', { class: 'nfm-bar-fill c-down', style: `width:${100 * (r.dd + r.du) / mx}%` })) ]),
					E('td', { class: 'r' }, rateText(r.rd)), E('td', { class: 'r' }, rateText(r.ru)),
					E('td', { class: 'r' }, fmtBytes(r.dd)), E('td', { class: 'r' }, fmtBytes(r.du)) ]);
			}) : [ E('tr', {}, E('td', { colspan: 5, class: 'nfm-empty' }, _('Пока нет данных: учёт начинается после запуска сборщика, цифры накапливаются в течение дня.'))) ]));
		}

		/* ---- карточка устройства (по нажатию в «Устройствах»): трафик, приложения, сигнал, время появления, действия ---- */
		function wakeDevice(mac) {
			return fs.exec('/usr/libexec/nightfall-wol', [ 'send', mac ]).then(res => {
				const result = JSON.parse(res.stdout || '{}');
				if (res.code || result.ok !== true) {
					window.alert((typeof result.error === 'string' && result.error && _(result.error)) || _('Не получилось.'));
					return;
				}
				window.alert(_('Пакет отправлен.'));
			}).catch(() => window.alert(_('Не получилось.')));
		}

		function openDevCard(r) {
			const mac = String(r.mac || '').toUpperCase(), ip = r.ip || '';
			const h = mac ? hints[mac] || hints[mac.toLowerCase()] || {} : {};
			/* В истории приложений ключом служит IP, поэтому собираем все известные
			 * IPv4/IPv6-адреса устройства, а не только адрес текущей conntrack-строки. */
			const deviceIps = new Set([ ip ].concat(h.ipaddrs || [], h.ip6addrs || []).filter(Boolean).map(normalizeMonitorIp));
			const id = mac ? devId(mac, h.name) : null;
			const label = (mac && devName(mac)) || names[ip] || ip || _('Устройство');
			const body = E('div', { class: 'nfm nfm-dc' }, E('div', { class: 'nfm-empty' }, _('Собираю данные…')));
			// LuCI maps Escape to the first .btn in the modal button row.
			const acts = [ E('button', { class: 'btn', click: ui.hideModal }, _('Закрыть')) ];
			if (mac) {
				acts.push(E('button', { class: 'btn cbi-button-negative', click: () => { if (window.confirm(_('Заблокировать доступ в интернет для «') + label + '»?')) fs.exec('/usr/libexec/nightfall-block', [ 'block', mac ]).then(res => {
					const result = JSON.parse(res.stdout || '{}');
					if (res.code || !result.ok) { window.alert((typeof result.error === 'string' && result.error && _(result.error)) || _('Не получилось.')); return; }
					ui.hideModal(); window.alert(_('Доступ закрыт. Снять блокировку можно на этой же вкладке в «Доступ в интернет».')); }).catch(() => window.alert(_('Не получилось.'))); } }, _('Заблокировать')));
				acts.push(E('button', { class: 'btn', title: _('Отправить «магический пакет», если устройство поддерживает Wake-on-LAN'), click: () => wakeDevice(mac) }, _('Разбудить')));
			}
			ui.showModal(label, [ body, E('div', { class: 'button-row' }, acts) ]);
			const J = a => callHistory(a).catch(() => null);
			Promise.all([ J([ 'devdaily' ]), J([ 'apps', 'summary' ]), mac ? J([ 'wifi', mac ]) : Promise.resolve(null), J([ 'known' ]) ]).then(([ dd, ap, wf, kn ]) => {
				const currentIps = new Set(deviceIps);
				/* В devdaily хранится MAC на момент записи. Добавляем прежние IP,
				 * чтобы сопоставить старые строки устройств. Для приложений проверяем владельца за конкретный день. */
				if (mac) for (const row of (dd && dd.rows) || [])
					if (String(row[4] || '').toUpperCase() === mac && row[1]) deviceIps.add(normalizeMonitorIp(row[1]));
				const ymdOf = d => d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
				const mine = (rowIp, rowMac) => monitorDeviceOwnsHistoricalRow(mac, deviceIps, rowIp, rowMac);
				const asBytes = value => { const n = Number(value); return Number.isFinite(n) && n > 0 ? n : 0; };
				const days = {};
				for (const x of (dd && dd.rows) || []) if (mine(x[1], x[4])) days[x[0]] = (days[x[0]] || 0) + asBytes(x[2]) + asBytes(x[3]);
				const nowD = new Date(), today = ymdOf(nowD);
				days[today] = r.today || 0;
				const keys = []; for (let i = 13; i >= 0; i--) keys.push(ymdOf(new Date(nowD.getTime() - i * 86400000)));
				const vals = keys.map(k => days[k] || 0), mx = Math.max(1, ...vals);
				const total30 = Object.keys(days).filter(k => k >= ymdOf(new Date(nowD.getTime() - 29 * 86400000))).reduce((a, k) => a + days[k], 0);
				const yest = days[ymdOf(new Date(nowD.getTime() - 86400000))];
				const topApps = sumMonitorDeviceApps(ap, currentIps, (dd && dd.rows) || [], mac).slice(0, 6);
				const sig = ((wf && wf.rows) || []).filter(x => !mac || String(x[1]).toUpperCase() === mac).map(x => +x[2]).filter(v => v < 0);
				const evs = ((wf && wf.events) || []).filter(x => String(x[1]).toUpperCase() === mac).slice(-6).reverse();
				const first = ((kn && kn.rows) || []).find(x => x[0] === mac);
				const kids = [
					E('div', { class: 'nfm-note-s' }, [ ip, mac ? ' · ' + mac : '', id && id.vendor ? ' · ' + id.vendor : '', id && id.priv ? _(' · частный MAC') : '' ].join('')),
					E('div', { class: 'nfm-mon-sum' }, [
						E('div', {}, [ E('span', {}, _('Сегодня')), E('b', {}, fmtBytes(days[today])) ]),
						E('div', {}, [ E('span', {}, _('Вчера')), E('b', {}, yest != null ? fmtBytes(yest) : '–') ]),
						E('div', {}, [ E('span', {}, _('За 30 дней')), E('b', {}, fmtBytes(total30)) ]) ]),
					E('div', { class: 'nfm-k', style: 'margin:12px 0 6px' }, _('Трафик за 14 дней')),
					E('div', { class: 'nfm-dc-bars' }, vals.map((v, i) => E('i', { style: 'height:' + Math.max(2, Math.round(60 * v / mx)) + 'px', title: keys[i].slice(6) + '.' + keys[i].slice(4, 6) + ': ' + fmtBytes(v) }))) ];
				if (topApps.length) kids.push(E('div', { class: 'nfm-k', style: 'margin:12px 0 6px' }, _('Что качает (приложения)')), ...topApps.map(a => E('div', { class: 'nfm-host' }, [ E('span', {}, appTrafficDisplayName(a[0])), E('b', {}, fmtBytes(a[1])) ])));
				if (sig.length) {
					const last = sig[sig.length - 1], avg = Math.round(sig.reduce((s, v) => s + v, 0) / sig.length);
					kids.push(E('div', { class: 'nfm-k', style: 'margin:12px 0 6px' }, 'Wi‑Fi'), E('div', { class: 'nfm-host' }, [ E('span', {}, _('Сигнал сейчас')), E('b', {}, last + _(' дБм')) ]), E('div', { class: 'nfm-host' }, [ E('span', {}, _('Средний за период')), E('b', {}, avg + _(' дБм')) ]));
				}
				if (evs.length) kids.push(E('div', { class: 'nfm-k', style: 'margin:12px 0 6px' }, _('Подключения и отключения')), ...evs.map(x => E('div', { class: 'nfm-host' }, [ E('span', {}, x[2] === 'join' ? _('подключился') : _('отключился')), E('small', {}, fmtTs(x[0])) ])));
				if (first && first[2]) kids.push(E('div', { class: 'nfm-note-s', style: 'margin-top:12px' }, _('Впервые замечено: ') + fmtTs(first[2])));
				body.replaceChildren(...kids);
			});
		}

		/* «Устройства»: карточка «Доступ в интернет» (блокировка, лимиты, расписание, группы) — та же, что на «Обзоре» */
		let blk = null, blkTried = false;
		function renderDevBlock() {
			if (blk || blkTried) return;
			blkTried = true;
			const holder = E('div', { class: 'nfm-grid' });
			devsTab.insertBefore(holder, devsTab.firstChild);
			L.require('nightfall-overview').then(m => {
				if (!m || typeof m.blockCard !== 'function') throw new Error(_('нет'));
				blk = m.blockCard(); holder.appendChild(blk.el); blk.start();
			}).catch(() => { holder.appendChild(card(_('Доступ в интернет'), E('div', { class: 'nfm-empty' }, _('Блокировка и расписание доступны на странице «Обзор» (Статус → Обзор), карточка «Доступ в интернет».')))); });
		}

		return { devsTab, devId, devIcon, devName, refreshIdentityNames, renderDevices,
			renderDevExtra, renderDevBlock };
	}
});
