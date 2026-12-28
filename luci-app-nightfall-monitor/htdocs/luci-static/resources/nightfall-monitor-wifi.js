'use strict';
'require baseclass';

const BANDS = { '2g': _('2,4 ГГц'), '5g': _('5 ГГц'), '6g': _('6 ГГц'), '60g': _('60 ГГц') };

return baseclass.extend({
	build({ S, T, card, ui, network, Format,
		MISSING, SVG, hints, devName, devId, devIcon,
		monitorBuildWifiDisplayRows, callHistory, callWifi, callAssoc, callFreq, fmtTs, fmtDur,
		onTab }) {
		const { NF_LOC, nf0, nf1 } = Format;

		const wifiBody = E('tbody'), wifiList = E('ul', { class: 'nfm-wifi-list', role: 'list' });

		const wqBody = E('div', { class: 'nfm-wq' });

		const wbBox = E('div'), wrBox = E('div'), wjBox = E('div', { class: 'nfm-evlist' });
		/* ---- v1.23.0: диапазоны, рекомендации и журнал подключений Wi‑Fi ---- */

		/* Клиенты за ретранслятором: DHCP хранит их собственные MAC,
		 * а ip neigh может показывать MAC промежуточной Wi-Fi-станции.
		 * Не склеиваем такие устройства по proxy MAC — только добавляем отдельные строки,
		 * когда несколько DHCP-клиентов сходятся на одну реально ассоциированную станцию.
		 */
		function wifiDisplayRows() {
			const dv = S.devs || {};
			return monitorBuildWifiDisplayRows(S.wifi || [], hints, dv.neigh || [], dv.leases || [], S.wds);
		}
		// First entry and the normal poll share one bounded local read. Do not start
		// another full collector tick (or wait for the other panels) to list WDS.
		let wdsPending = null;
		function updateNativeWds() {
			if (wdsPending) return wdsPending;
			const now = Date.now();
			if (now - (S.at.nativeWds || 0) < 10000) return Promise.resolve();
			S.at.nativeWds = now;
			wdsPending = callHistory([ 'wifi-wds' ]).then(snapshot => {
				S.wds = snapshot && snapshot.ok === true ? snapshot : null;
				if (onTab('wifi')) renderClients();
			}).finally(() => { wdsPending = null; });
			return wdsPending;
		}
		function renderWifiExtra() {
			const cl = wifiDisplayRows(), R = S.wq;
			const bands = {};
			for (const c of cl) { if (c.proxy || (c.wds && !c.signal)) continue; const b = c.wdsBand || c.band || '?'; const e = bands[b] = bands[b] || { n: 0, sum: 0, rate: 0, rn: 0 }; e.n++; if (c.signal) { e.sum += c.signal; e.sn = (e.sn || 0) + 1; } if (c.rx && c.rx.rate) { e.rate += c.rx.rate; e.rn++; } }
			const bk = Object.keys(bands).sort();
			wbBox.replaceChildren(...(bk.length ? [ E('div', { class: 'nfm-two' }, bk.map(b => { const e = bands[b]; return E('div', { class: 'nfm-tile' }, [ E('div', { class: 'nfm-k' }, BANDS[b] || _('Диапазон не определён')), E('div', { class: 'nfm-v' }, e.n + ' ' + (e.n === 1 ? _('устройство') : _('устройств'))),
				E('div', { class: 'nfm-s' }, _('средний сигнал ') + (e.sn ? Math.round(e.sum / e.sn) : '–') + _(' дБм') + (e.rn ? _(' · линк ') + nf0.format(e.rate / e.rn / 1000) + _(' Мбит/с') : '')) ]); })) ] : [ E('div', { class: 'nfm-empty' }, S.wifi ? _('Подключённых Wi-Fi клиентов нет') : _('Данные о Wi-Fi недоступны')) ]));
			/* рекомендации */
			const tips = [];
			const by = {};
			const bridgeMacs = new Set(cl.filter(c => c.proxyStation).map(c => String(c.mac).toUpperCase()));
			for (const x of (R && R.rows) || []) { const m = String(x[1]).toLowerCase(), v = +x[2]; if (bridgeMacs.has(m.toUpperCase()) || !isFinite(v)) continue; (by[m] = by[m] || []).push(v); }
			const leaves = {};
			for (const e of (R && R.events) || []) if (e[2] === 'leave' && !bridgeMacs.has(String(e[1]).toUpperCase())) { const k = String(e[1]).toLowerCase(); leaves[k] = (leaves[k] || 0) + 1; }
			for (const m of Object.keys(by)) { const v = by[m], avg = v.reduce((a, b) => a + b, 0) / v.length; if (v.length >= 5 && avg <= -75) tips.push([ 'warn', devName(m) + _(': средний сигнал ') + Math.round(avg) + _(' дБм. Поднесите ближе к роутеру или добавьте точку доступа; если устройство на 2,4 ГГц, проверьте, нет ли помех на канале (карточка ниже).') ]); }
			for (const m of Object.keys(leaves)) if (leaves[m] >= 6) tips.push([ 'warn', devName(m) + ': ' + leaves[m] + _(' отключений за период. Часто виновато энергосбережение Wi‑Fi на устройстве; попробуйте отключить его или включить «Фиксированный MAC» вместо частного.') ]);
			const n24 = (bands['2g'] || {}).n || 0, n5 = (bands['5g'] || {}).n || 0;
			if (n5 && n24 > 2 * n5 + 1) tips.push([ 'info', _('На 2,4 ГГц ') + n24 + _(' устройств, на 5 ГГц ') + n5 + _('. Если часть устройств умеет 5 ГГц, переведите их туда: быстрее и меньше помех.') ]);
			if (!tips.length) tips.push([ 'info', R && (R.rows || []).length ? _('Жалоб нет: сигнал и стабильность у всех клиентов в норме.') : _('Данных пока мало: история сигнала копится с запуска сборщика (в режиме Lite не ведётся).') ]);
			wrBox.replaceChildren(...tips.map(t => E('div', { class: 'nfm-ev-i nt ' + (t[0] === 'warn' ? 'warn' : 'info') }, [ E('i'), E('span', {}, t[1]) ])));
			/* журнал подключений */
			const ev = ((R && R.events) || []).slice(-40).reverse();
			wjBox.replaceChildren(...(ev.length ? ev.map(e => E('div', { class: 'nfm-ev-i ' + (e[2] === 'join' ? 'info' : 'warn') }, [ E('i'), E('time', {}, fmtTs(e[0])), E('span', {}, devName(String(e[1]).toUpperCase()) + (e[2] === 'join' ? _(' подключился') : _(' отключился'))) ])) : [ E('div', { class: 'nfm-empty' }, R ? _('Подключений и отключений пока не было.') : _('Загружаю…')) ]));
		}
		function wqVerdict(c) {
			if (!c || typeof c !== 'object') return _('Нет ответа от роутера. Обновите тему на роутере до последней версии.');
			const devs = c.devs || [], n = devs.reduce((a, d) => a + (+d[1] || 0), 0), ok = devs.reduce((a, d) => a + (+d[2] || 0), 0);
			if (c.hist === '0') return _('Запись истории Wi-Fi выключена: поставьте WIFI_HIST=1 в настройках сборщика (вкладка «История», внизу) и сохраните.');
			if (!c.iwinfo) return _('Роутер не отдаёт данные радиомодулей (нет ubus iwinfo). Проверьте, что Wi-Fi включён, и установите пакет rpcd-mod-iwinfo.');
			if (!devs.length) return _('Радиомодули не найдены: ни один Wi-Fi интерфейс сейчас не включён. Включите Wi-Fi в «Сеть → Беспроводная сеть».');
			if (!n) return _('Wi-Fi работает (') + devs.map(d => d[0]).join(', ') + _('), но сейчас к нему никто не подключён. Подключите телефон, первые точки появятся примерно через минуту. Проводные устройства здесь не учитываются.');
			if (!ok) return _('Клиентов Wi-Fi: ') + n + _(', но уровень сигнала разобрать не удалось. Пришлите это сообщение разработчику: ') + (c.sample || _('пример недоступен'));
			if (c.collector === 0 && (c.age < 0 || c.age > 180)) return _('Клиенты Wi-Fi есть (') + n + _('), но сборщик не работает. Перезапустите его: /etc/init.d/nightfall-collector restart, либо перезагрузите роутер.');
			if (!c.lines) return _('Клиенты Wi-Fi есть (') + n + _('), сигнал читается (') + ok + _('), сборщик работает') + (c.collector ? '' : _(' (данные свежие)')) + _(', но записей в истории нет. Подождите 1–2 минуты и обновите страницу. Если не помогло: /etc/init.d/nightfall-collector restart.');
			return _('Записей в истории: ') + c.lines + _('. Обновите страницу.');
		}

		function renderWq() {
			const R = S.wq;
			if (R === undefined) { wqBody.replaceChildren(E('div', { class: 'nfm-empty' }, _('Загружаю…'))); return; }
			const bridgeMacs = new Set(wifiDisplayRows().filter(c => c.proxyStation).map(c => String(c.mac).toLowerCase()));
			const rows = (R && R.rows || []).filter(x => !bridgeMacs.has(String(x[1]).toLowerCase()));
			if (!rows.length) {
				const verdict = E('div', { class: 'nfm-note-s' });
				const btn = E('button', { type: 'button', class: 'nfm-btn', click: () => {
					btn.disabled = true; verdict.textContent = _('Проверяю…');
					callHistory([ 'wifi-check' ]).then(c => { btn.disabled = false; verdict.textContent = wqVerdict(c); }).catch(() => { btn.disabled = false; verdict.textContent = _('Не удалось выполнить проверку: обновите тему на роутере до последней версии.'); });
				} }, _('Почему пусто? Проверить'));
				wqBody.replaceChildren(E('div', { class: 'nfm-hint' }, _('Данных пока нет: история сигнала копится раз в минуту с запуска сборщика, только для клиентов Wi-Fi.') + ((R && R.info && R.info.wifi_hist === '0') ? _(' Запись истории Wi-Fi выключена в настройках (WIFI_HIST=0).') : '')),
					E('div', { class: 'nfm-row', style: 'display:flex;margin-top:8px;gap:10px;align-items:center;flex-wrap:wrap' }, [ btn, verdict ]));
				return;
			}
			const by = {};
			for (const x of rows) { const m = String(x[1]).toLowerCase(), v = +x[2]; if (!isFinite(v)) continue; const e = by[m] = by[m] || { v: [], last: 0, lastT: 0 }; e.v.push(v); if (x[0] >= e.lastT) { e.lastT = x[0]; e.last = v; } }
			const leaves = {}, from = rows[0][0];
			for (const e of R.events || []) if (e[2] === 'leave' && e[0] >= from) { const k = String(e[1]).toLowerCase(); leaves[k] = (leaves[k] || 0) + 1; }
			const ORD = { bad: 0, mid: 1, ok: 2 };
			const list = Object.keys(by).map(m => {
				const v = by[m].v, avg = v.reduce((a, b) => a + b, 0) / v.length, weak = 100 * v.filter(x => x <= -75).length / v.length, lv = leaves[m] || 0;
				/* оценка: сильный сигнал и без обрывов — хорошо; слабый сигнал или частые отключения — плохо */
				const q = (avg <= -75 || weak >= 40 || lv >= 6) ? 'bad' : (avg <= -65 || weak >= 15 || lv >= 3) ? 'mid' : 'ok';
				return { m, avg, weak, lv, last: by[m].last, q, live: R.now - by[m].lastT < 180 };
			}).sort((a, b) => ORD[a.q] - ORD[b.q] || a.avg - b.avg);
			const QL = { ok: _('хорошо'), mid: _('терпимо'), bad: _('плохо') };
			const nm = m => devName(m);
			wqBody.replaceChildren(
				E('table', { class: 'nfm-table' }, [
					E('thead', {}, E('tr', {}, [ E('th', {}, _('Устройство')), E('th', { class: 'r' }, _('Сейчас')), E('th', { class: 'r' }, _('В среднем')), E('th', { class: 'r' }, _('Слабый')), E('th', { class: 'r' }, _('Отключений')), E('th', {}, _('Оценка')) ])),
					E('tbody', {}, list.map(c => E('tr', { class: 'nfm-click', title: _('Показать сигнал в динамике'), click: () => wifiDialog(c.m, nm(c.m), {}) }, [
						E('td', {}, [ nm(c.m), c.live ? '' : E('span', { class: 'nfm-chip' }, _('не в сети')) ]),
						E('td', { class: 'r' }, c.live ? c.last + _(' дБм') : '–'), E('td', { class: 'r' }, nf0.format(c.avg) + _(' дБм')),
						E('td', { class: 'r' }, nf0.format(c.weak) + '%'), E('td', { class: 'r' }, String(c.lv)),
						E('td', {}, E('span', { class: 'nfm-wq-b ' + c.q }, QL[c.q])) ]))) ]),
				E('div', { class: 'nfm-note-s', style: 'margin-top:8px' }, _('Слабый — доля времени с сигналом −75 дБм и ниже. «Плохо»: средний сигнал слабый или частые отключения; обычно помогает поднести устройство ближе или сменить канал. Нажмите строку, чтобы увидеть график.')));
		}

		/* ---- Сигнал Wi‑Fi по часам: тепловая карта по клиентам ---- */
		const whBody = E('div', { class: 'nfm-wh' });
		const whTabs = E('div', { class: 'nfm-tabs' }, [ [ 'd', _('24 часа') ], [ 'w', _('7 дней') ] ].map(([ k, t ]) =>
			E('button', { class: 'nfm-tab' + (k === 'd' ? ' on' : ''), type: 'button', click: ev => { S.whR = k; for (const b of whTabs.children) b.classList.toggle('on', b === ev.currentTarget); renderWHeat(); } }, t)));
		const WHQ = [ [ -60, 'q0', _('отличный (−60 и выше)') ], [ -67, 'q1', _('хороший (−60…−67)') ], [ -75, 'q2', _('слабоват (−67…−75)') ], [ -200, 'q3', _('плохой (ниже −75)') ] ];
		const whQ = v => WHQ.find(q => v >= q[0]) || WHQ[3];
		function renderWHeat() {
			const R = S.whr;
			if (R === undefined) { whBody.replaceChildren(E('div', { class: 'nfm-empty' }, _('Загружаю…'))); return; }
			const bridgeMacs = new Set(wifiDisplayRows().filter(c => c.proxyStation).map(c => String(c.mac).toLowerCase()));
			const rows = (R && R.rows || []).filter(x => !bridgeMacs.has(String(x[1]).toLowerCase()));
			if (!rows.length) { whBody.replaceChildren(E('div', { class: 'nfm-hint' }, _('Данных пока нет: сборщик записывает средний сигнал каждого клиента раз в час (первые точки появятся через час после запуска) и хранит их на накопителе, если он подключён.') + (R === null ? _(' Обновите тему на роутере до последней версии.') : ''))); return; }
			const week = S.whR === 'w', step = week ? 21600 : 3600, n = week ? 28 : 24, end = R.now;
			const by = {};
			for (const [ ts, mac, v, c ] of rows) {
				const i = Math.floor((end - (ts - 1800)) / step);
				if (i < 0 || i >= n || !isFinite(+v)) continue;
				const e = by[mac] || (by[mac] = { m: mac, s: new Array(n).fill(0), c: new Array(n).fill(0), all: 0, k: 0 });
				const w = Math.max(1, +c || 1);
				e.s[n - 1 - i] += v * w; e.c[n - 1 - i] += w; e.all += v * w; e.k += w;
			}
			const list = Object.values(by).map(e => (e.avg = e.all / e.k, e)).sort((a, b) => a.avg - b.avg).slice(0, 14);
			if (!list.length) { whBody.replaceChildren(E('div', { class: 'nfm-hint' }, _('За этот период записей нет.'))); return; }
			const g = E('div', { class: 'nfm-wh-g', style: '--n:' + n });
			g.appendChild(E('span'));
			for (let c = 0; c < n; c++) {
				const t0 = new Date((end - (n - c) * step) * 1000);
				g.appendChild(E('span', { class: 'nfm-wh-h' }, week ? (t0.getHours() < 6 ? t0.toLocaleDateString(NF_LOC, { weekday: 'short' }) : '') : (t0.getHours() % 3 === 0 ? String(t0.getHours()) : '')));
			}
			for (const e of list) {
				const id = devId(e.m, (hints[e.m.toUpperCase()] || {}).name);
				g.appendChild(E('span', { class: 'nfm-wh-n', title: _('Показать сигнал в динамике · ') + e.m.toUpperCase() + (id && id.hint ? '\n' + id.hint : ''), click: () => wifiDialog(e.m, devName(e.m), {}) }, [ id ? devIcon(id) : '', devName(e.m) ]));
				for (let c = 0; c < n; c++) {
					const t0 = new Date((end - (n - c) * step) * 1000), when = t0.toLocaleString(NF_LOC, { weekday: 'short', hour: '2-digit', minute: '2-digit' }) + (week ? '–' + new Date((end - (n - c - 1) * step) * 1000).toLocaleTimeString(NF_LOC, { hour: '2-digit', minute: '2-digit' }) : '');
					if (!e.c[c]) { g.appendChild(E('span', { class: 'nfm-wh-c', title: when + _(' — не было в сети') })); continue; }
					const v = e.s[c] / e.c[c], q = whQ(v);
					g.appendChild(E('span', { class: 'nfm-wh-c ' + q[1], title: devName(e.m) + ', ' + when + ' — ' + nf0.format(v) + _(' дБм') }));
				}
			}
			whBody.replaceChildren(g,
				E('div', { class: 'nfm-wh-leg' }, WHQ.map(q => E('span', {}, [ E('i', { class: 'nfm-wh-c ' + q[1] }), q[2] ])).concat([ E('span', {}, [ E('i', { class: 'nfm-wh-c' }), _('нет в сети') ]) ])),
				E('div', { class: 'nfm-note-s', style: 'margin-top:8px' }, _('Строки — клиенты Wi‑Fi, сверху самые слабые. Столбец — ') + (week ? _('шесть часов') : _('час')) + _(', цвет — средний сигнал. Если устройство стабильно красное, поднесите его ближе или добавьте повторитель; красное только в определённые часы — помеха от соседей или бытовой техники. Нажмите имя, чтобы увидеть минутный график.')));
		}

		/* ---- Wi‑Fi: загруженность каналов ---- */
		const airBody = E('div', { class: 'nfm-air' });
		const airBtn = E('button', { type: 'button', class: 'nfm-btn', click: () => scanAir() }, _('Сканировать эфир'));
		function scanAir() {
			if (S.airBusy) return;
			S.airBusy = true; renderAir();
			callHistory([ 'airscan' ]).then(async r => {
				if (r && Array.isArray(r.radios)) await Promise.all(r.radios.map(async rd => {
					if (rd.scan && rd.scan !== 'ok') return;
					try { rd.allowed = await callFreq(rd.dev); } catch (_) { rd.allowed = []; }
				}));
				S.air = r || false; S.airT = Date.now();
			}).catch(() => { S.air = false; }).then(() => { S.airBusy = false; renderAir(); });
		}
		const NODFS5 = [ 36, 40, 44, 48, 149, 153, 157, 161, 165 ];
		function airModel(rd, aps) {
			const own = +rd.ch || 0, g = +rd.ghz || 0;
			const bandOf = mhz => mhz >= 2400 && mhz <= 2500 ? '2g' : mhz >= 4900 && mhz < 5925 ? '5g' : mhz >= 5925 && mhz <= 7125 ? '6g' : '?';
			const band = bandOf(g * 1000);
			// Regdomain, usable primary and channel width must be confirmed. A scan alone proves none of them.
			const width20 = /^(?:NOHT|(?:HT|VHT|HE|EHT)20)$/i.test(rd.ht || '');
			const supported = (Array.isArray(rd.allowed) ? rd.allowed : []).filter(f => {
				if (band === '?' || !f || bandOf(+f.mhz) !== band || f.restricted !== false || !Array.isArray(f.flags)) return false;
				if (f.flags.some(flag => /radar|no.?ir|disabled|no.?20|passive/i.test(String(flag)))) return false;
				const ch=+f.channel;
				return band==='2g' ? [1,6,11].includes(ch) : band==='5g' ? NODFS5.includes(ch) : ch>=1 && ch<=233 && (ch-1)%4===0;
			}).map(f => +f.channel);
			const nets = aps.filter(a => a[0] === rd.dev && a[2] !== rd.bssid && a[3] > 0).map(a => ({ ssid: a[1], bssid: a[2], ch: +a[3], sig: +a[4] }));
			const w = s => Math.min(1, Math.max(0.08, (s + 92) / 52));
			const chans = band === '2g' ? Array.from({ length: 13 }, (_, i) => i + 1) : Array.from(new Set(supported.concat(own || [], nets.map(x => x.ch)))).sort((a, b) => a - b);
			const col = chans.map(c => {
				let load = 0, k = 0;
				for (const x of nets) {
					const d = Math.abs(x.ch - c), f = band === '2g' ? (d < 5 ? (5 - d) / 5 : 0) : (d === 0 ? 1 : 0);
					if (f > 0) { load += w(x.sig) * f; if (d === 0) k++; }
				}
				return { ch: c, load, k };
			});
			const pool = width20 && (!rd.scan || rd.scan === 'ok') ? col.filter(x => supported.includes(x.ch)) : [];
			const best = pool.reduce((m, x) => !m || x.load < m.load - 0.05 || (Math.abs(x.load - m.load) <= 0.05 && x.ch === own) ? x : m, null);
			return { band, own, nets, col, best, cur: col.find(x => x.ch === own) || null, ht: rd.ht || '', auto: rd.cfg === 'auto' };
		}
		const airLv = l => l < 0.5 ? 0 : l < 1.5 ? 1 : l < 3 ? 2 : 3;
		function renderAir() {
			airBtn.disabled = !!S.airBusy;
			airBtn.textContent = S.airBusy ? _('Сканирую…') : S.air ? _('Сканировать заново') : _('Сканировать эфир');
			if (S.airBusy) { airBody.replaceChildren(E('div', { class: 'nfm-empty' }, _('Сканирую эфир… это занимает 5–15 секунд.'))); return; }
			if (S.air === undefined) { airBody.replaceChildren(E('div', { class: 'nfm-hint' }, _('Покажет, какие соседние сети мешают вашему Wi‑Fi и какой канал свободнее. Сканирование на несколько секунд отвлекает радиомодуль, поэтому запускается только по кнопке: лучше не во время видеозвонка.')), E('div', { style: 'margin-top:8px' }, airBtn)); return; }
			const R = S.air;
			const failed = _('Не удалось просканировать эфир. Повторите попытку.');
			const retry = E('div', { style: 'margin-top:8px' }, airBtn);
			if (!R || R.error || !Array.isArray(R.radios) || !Array.isArray(R.aps)) { airBody.replaceChildren(E('div', { class: 'nfm-hint' }, failed), retry); return; }
			if (!R.radios.length) { airBody.replaceChildren(E('div', { class: 'nfm-hint' }, _('Радиомодули не найдены: включите Wi‑Fi в «Сеть → Беспроводная сеть».')), retry); return; }
			let measured = false;
			const secs = R.radios.map(rd => {
				const m = airModel(rd, R.aps);
				const title = E('h4', {}, [ BANDS[m.band] || '', E('small', {}, [ rd.dev + (rd.ssid ? ' · ' + rd.ssid : '') + (m.own ? _(' · канал ') + m.own : '') + (m.ht ? ' · ' + m.ht : '') ]) ]);
				const partial = _('Получены неполные данные. Повторите сканирование.');
				if (rd.scan === 'failed' || !m.nets.length) {
					const note = rd.scan === 'failed' ? failed : rd.scan === 'partial' ? partial : _('Соседних сетей не найдено.');
					return E('div', { class: 'nfm-air-r' }, [ title, E('div', { class: 'nfm-hint' }, note) ]);
				}
				measured = true;
				const mx = Math.max(3, ...m.col.map(x => x.load));
				const bars = E('div', { class: 'nfm-air-bars' }, m.col.map(x => E('div', { class: 'nfm-air-b l' + airLv(x.load) + (x.ch === m.own ? ' own' : ''), title: _('Канал ') + x.ch + _(': сетей на нём ') + x.k + _(', нагрузка ') + nf1.format(x.load) + (x.ch === m.own ? _(' (ваш)') : '') }, E('i', { style: '--h:' + Math.max(3, Math.round(100 * Math.min(x.load, mx) / mx)) + '%' }))));
				const xs = E('div', { class: 'nfm-air-x' }, m.col.map(x => E('span', { class: (x.ch === m.own ? 'own' : '') + (m.best && x.ch === m.best.ch && x.ch !== m.own ? ' best' : '') }, String(x.ch))));
				let verdict;
				if (rd.scan === 'partial') verdict = partial;
				else if (!m.own) verdict = _('Канал роутера определить не удалось.');
				else if (!m.best) verdict = _('Не хватило данных для рекомендации.');
				else if (m.best.ch === m.own || !m.cur || m.cur.load - m.best.load < 0.4) verdict = [ _('Ваш канал '), E('b', {}, String(m.own)), m.cur && m.cur.load < 0.5 ? _(' свободен: менять ничего не нужно.') : _(' занят не сильнее других: менять канал нет смысла.') ];
				else verdict = [ _('Канал '), E('b', {}, String(m.own)), _(' загружен (сетей на нём: ') + m.cur.k + _(', нагрузка ') + nf1.format(m.cur.load) + _('). Свободнее канал '), E('b', {}, String(m.best.ch)), _(' (нагрузка ') + nf1.format(m.best.load) + _('). Сменить: «Сеть → Беспроводная сеть → Изменить → Канал».') + (m.auto ? _(' Сейчас стоит «auto»: роутер выбирает сам, но не всегда удачно.') : '') ];
				const top = m.nets.slice().sort((a, b) => b.sig - a.sig).slice(0, 8);
				return E('div', { class: 'nfm-air-r' }, [
					title,
					bars, xs, E('div', { class: 'nfm-air-v' }, verdict),
					E('table', { class: 'nfm-table' }, [ E('thead', {}, E('tr', {}, [ E('th', {}, _('Соседняя сеть')), E('th', { class: 'r' }, _('Канал')), E('th', { class: 'r' }, _('Сигнал')) ])),
						E('tbody', {}, top.map(x => E('tr', {}, [ E('td', {}, [ x.ssid || E('i', {}, _('скрытая сеть')) ]), E('td', { class: 'r' }, String(x.ch)), E('td', { class: 'r' }, x.sig + _(' дБм')) ]))) ]) ]);
			});
			if (measured) secs.push(E('div', { class: 'nfm-note-s' }, _('Нагрузка считается по числу соседних сетей и их силе; на 2,4 ГГц учитывается наложение соседних каналов, поэтому советуются только 1, 6 и 11. На 5 ГГц советуются каналы без радиолокационного режима (DFS). Измерено ') + new Date(S.airT).toLocaleTimeString(NF_LOC, { hour: '2-digit', minute: '2-digit' }) + '. ' + _('Каналы выше 6 ГГц и ширина канала 80/160 МГц в расчёте упрощены.')));
			airBody.replaceChildren(...secs, retry);
		}

		const wifiTab = E('div', { hidden: true, 'data-nfm-wifi': '' }, [
			E('div', { class: 'nfm-grid' }, [
				card([ _('Wi-Fi клиенты'), E('span', { class: 'nfm-spacer' }),
					E('span', { class: 'nfm-note-s nfm-wifi-wide' }, _('нажмите на строку — график сигнала · скорость — согласованная, не текущий трафик')),
					E('span', { class: 'nfm-note-s nfm-wifi-tap' }, _('Нажмите на устройство')) ], E('div', {}, [
					E('div', { class: 'nfm-wifi-wide' }, E('table', { class: 'nfm-table nfm-clients-table' }, [
						E('thead', {}, E('tr', {}, [ E('th', {}, _('Устройство')), E('th', {}, _('Сеть')), E('th', {}, _('Сигнал')),
							E('th', { class: 'r' }, _('↓ линк')), E('th', { class: 'r' }, _('↑ линк')), E('th', { class: 'r' }, _('В сети')) ])), wifiBody ])), wifiList ]))
			]),
			E('div', { class: 'nfm-grid' }, [ card(_('Диапазоны: 2,4 и 5 ГГц'), wbBox) ]),
			E('div', { class: 'nfm-grid' }, [ card(_('Рекомендации'), wrBox) ]),
			E('div', { class: 'nfm-grid' }, [ card(_('Качество Wi‑Fi по клиентам'), wqBody) ]),
			E('div', { class: 'nfm-grid' }, [ card(_('Подключения и отключения'), wjBox) ]),
			E('div', { class: 'nfm-grid' }, [ card([ _('Сигнал Wi‑Fi по часам'), E('span', { class: 'nfm-spacer' }), whTabs ], whBody) ]),
			E('div', { class: 'nfm-grid' }, [ card([ _('Wi‑Fi: загруженность каналов'), E('span', { class: 'nfm-spacer' }) ], airBody) ]),
		]);

		/* Primary path: LuCI's own network model (same data the Overview page uses).
		   Fallback: raw ubus calls. Errors are kept in wifiErr for the empty-state hint. */
		let wifiErr = '';
		const bandOf = (band, ch, ghz) => {
			if (band) return String(band).toLowerCase().replace('2.4g', '2g').replace('5ghz', '5g').replace('2ghz', '2g');
			const g = parseFloat(ghz); if (g) return g < 3 ? '2g' : g < 5.9 ? '5g' : '6g';
			const c = parseInt(ch, 10); if (c) return c <= 14 ? '2g' : '5g';
			return null;
		};
		// Isolate each radio, including synchronous errors from a disappearing interface.
		function collectRadios(radios, read) {
			return Promise.all(radios.map(r => Promise.resolve().then(() => read(r)).then(
				rows => ({ rows }), error => ({ error })
			))).then(results => {
				const ok = results.filter(r => Array.isArray(r.rows));
				if (!ok.length && results.length) throw (results.find(r => r.error) || {}).error || Error('iwinfo');
				return [].concat(...ok.map(r => r.rows));
			});
		}
		function fetchWifiModel() {
			return network.getWifiNetworks().then(nets => collectRadios(nets || [], n => {
				const ifname = n.getIfname && n.getIfname();
				if (!ifname) return null;
				const dev = n.getWifiDevice ? n.getWifiDevice() : null;
				const band = bandOf(dev && dev.get ? dev.get('band') : null, (n.getChannel && n.getChannel()) || (dev && dev.get ? dev.get('channel') : null), n.getFrequency && n.getFrequency());
				const ssid = (n.getActiveSSID && n.getActiveSSID()) || (n.getSSID && n.getSSID()) || ifname;
				return Promise.resolve(n.getAssocList()).then(list =>
					(list || []).map(c => Object.assign({}, c, { ssid: ssid, band: band, dev: ifname })));
			}));
		}

		function fetchWifiRaw() {
			return callWifi().then(st => {
				const ifs = [];
				for (const r in st)
					for (const i of (st[r].interfaces || []))
						if (i.ifname && (!i.config || !i.config.mode || i.config.mode === 'ap'))
							ifs.push({ ifname: i.ifname, ssid: (i.config || {}).ssid || i.ifname, band: bandOf((st[r].config || {}).band, (st[r].config || {}).channel, null) });
				return collectRadios(ifs, i => callAssoc(i.ifname).then(list =>
					(list || []).map(c => Object.assign({}, c, { ssid: i.ssid, band: i.band, dev: i.ifname }))));
			});
		}

		function fetchWifi() {
			wifiErr = '';
			return fetchWifiModel().catch(e1 => {
				wifiErr = 'network: ' + (e1 && e1.message || e1);
				return fetchWifiRaw();
			}).catch(e2 => {
				wifiErr += (wifiErr ? '; ' : '') + 'ubus: ' + (e2 && e2.message || e2);
				return null;
			});
		}

		/* ---------- Wi-Fi клиент: сигнал в динамике ---------- */
		// Only the association has RSSI and negotiated TX/RX rates. Inferred
		// endpoints never inherit these readings from their upstream station.
		const signalOf = c => c.signal != null && Number.isFinite(+c.signal) && +c.signal < 0 && !c.proxy ? +c.signal : null;
		const rateOf = x => x && Number.isFinite(+x.rate) && +x.rate > 0 ? nf0.format(x.rate / 1000) : '';
		const reachable = c => [ 'REACHABLE', 'DELAY', 'PROBE' ].includes(c.proxyState);
		function signalValue(signal) {
			const lvl = signal >= -55 ? 4 : signal >= -65 ? 3 : signal >= -75 ? 2 : 1;
			return [ E('span', { class: 'nfm-sig' + (lvl <= 2 ? ' weak' : ''), 'aria-hidden': 'true' }, [ 1, 2, 3, 4 ].map(n => E('i', { class: n <= lvl ? 'on' : '' }))), signal + _(' дБм') ];
		}
		function networkLabel(c) {
			const band = BANDS[c.band] || c.band || '', ssid = c.ssid || '';
			const bandKey = ssid.trim().toLowerCase().replace(/\s+/g, '').replace(',', '.').replace(/(?:ghz|ггц)$/, 'g').replace(/^2\.4g$/, '2g');
			return [ band, ssid && (!BANDS[c.band] || bandKey !== c.band) ? ssid : '' ].filter(Boolean).join(' · ');
		}
		function linkLabel(c) {
			const down = rateOf(c.tx), up = rateOf(c.rx);
			return down || up ? _('Линк %s Мбит/с').format([ down && '↓' + down, up && '↑' + up ].filter(Boolean).join(' / ')) : '';
		}

		// nightfall-history wifi keeps raw readings for one hour, then one average per
		// occupied 5-minute bucket. A real time gap is not a zero-valued reading.
		function wifiSignalPlot(rows, now, step, events) {
			const first = rows[0], last = rows[rows.length - 1], start = first[0];
			const end = Math.max(Number.isFinite(now) ? now : last[0], last[0]), cutoff = end - 3600;
			const values = rows.map(r => r[2]), min = Math.min(...values), max = Math.max(...values);
			const tick = [5, 10, 20, 40].find(n => 4 * n >= max - min + 4);
			// Four equal intervals; leave headroom on both sides, even for flat traces.
			const high = Math.min(0, Math.ceil((max + 2) / tick) * tick);
			const low = Math.min(high - 4 * tick, Math.floor((min - 2) / tick) * tick);
			const ticks = Array.from({ length: 1 + (high - low) / tick }, (_, i) => high - i * tick);
			const X = ts => end === start ? 50 : 2 + 96 * (ts - start) / (end - start);
			const Y = v => 4 + 92 * (high - v) / (high - low);
			const axis = E('div', { class: 'nfm-wd-axis', 'aria-hidden': 'true' }, ticks.map(v =>
				E('span', { style: 'top:' + Y(v) + '%' }, String(v))));
			const shapes = ticks.map(v => SVG('path', { class: 'nfm-wd-rule', d: 'M0 ' + Y(v) + 'H100' }));
			const cuts = events.filter(e => Array.isArray(e) && (e[2] === 'join' || e[2] === 'leave'))
				.map(e => +e[0]).filter(Number.isFinite).sort((a, b) => a - b);
			const rawGap = (Number.isFinite(step) && step > 0 ? 4 * step : 60) * 1.5;
			let line = '', dots = '', prev, nextCut = 0;
			for (const r of rows) {
				const [ts, , v, radio] = r, xy = X(ts).toFixed(3) + ' ' + Y(v).toFixed(3);
				while (prev && nextCut < cuts.length && cuts[nextCut] <= prev[0]) nextCut++;
				const sameRun = prev && prev[3] === radio && !(cuts[nextCut] <= ts);
				const coarse = ts < cutoff;
				// Join only adjacent occupied buckets or consecutive raw samples.
				// Don't infer continuity across a missing bucket, roam, or reconnect.
				const joined = sameRun && (coarse ? Math.floor(ts / 300) - Math.floor(prev[0] / 300) <= 1 :
					prev[0] >= cutoff && ts - prev[0] <= rawGap);
				line += (joined ? 'L' : 'M') + xy;
				dots += 'M' + xy + 'h0.001';
				prev = r;
			}
			shapes.push(SVG('path', { class: 'nfm-wd-trace', d: line }), SVG('path', { class: 'nfm-wd-points', d: dots }));
			const svg = SVG('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, shapes);
			const marker = E('i', { class: 'nfm-wd-marker', 'aria-hidden': 'true' });
			const canvas = E('div', { class: 'nfm-wd-canvas', tabindex: '0', role: 'slider',
				'aria-label': _('Сигнал') + ', ' + _('дБм'), 'aria-valuemin': '1', 'aria-valuemax': String(rows.length) }, [svg, marker]);
			const timeFmt = new Intl.DateTimeFormat(NF_LOC, { hour: '2-digit', minute: '2-digit' });
			const dateFmt = new Intl.DateTimeFormat(NF_LOC, { day: 'numeric', month: 'short' });
			const multiDay = new Date(start * 1000).toDateString() !== new Date(end * 1000).toDateString();
			const tm = ts => (multiDay ? dateFmt.format(ts * 1000) + ' ' : '') + timeFmt.format(ts * 1000);
			const read = E('div', { class: 'nfm-note-s nfm-wd-read' });
			let selected;
			function select(i) {
				selected = i;
				const [ts, , v] = rows[i], when = ts < cutoff ? _('Среднее за 5 минут') : i === rows.length - 1 ? _('Последний замер') : _('Сигнал');
				read.textContent = when + ': ' + tm(ts) + ' · ' + v + _(' дБм');
				marker.style.left = X(ts) + '%'; marker.style.top = Y(v) + '%';
				canvas.setAttribute('aria-valuenow', String(i + 1)); canvas.setAttribute('aria-valuetext', read.textContent);
			}
			canvas.addEventListener('click', ev => {
				const b = canvas.getBoundingClientRect(); if (!b.width) return;
				const ts = start + ((ev.clientX - b.left) / b.width * 100 - 2) / 96 * (end - start);
				select(rows.reduce((best, r, i) => Math.abs(r[0] - ts) < Math.abs(rows[best][0] - ts) ? i : best, 0));
			});
			canvas.addEventListener('keydown', ev => {
				const keys = { Home: 0, End: rows.length - 1, ArrowLeft: selected - 1, ArrowRight: selected + 1 };
				if (Object.prototype.hasOwnProperty.call(keys, ev.key)) { ev.preventDefault(); select(Math.max(0, Math.min(rows.length - 1, keys[ev.key]))); }
			});
			select(rows.length - 1);
			return E('div', { class: 'nfm-wd-chart' }, [
				E('div', { class: 'nfm-wd-legend' }, [ _('Сигнал') + ', ' + _('дБм'),
					end > start ? E('span', { class: 'nfm-note-s' }, _('Период') + ': ' + fmtDur(end - start)) : '' ]),
				E('div', { class: 'nfm-wd-plot' }, [axis, canvas]),
				E('div', { class: 'nfm-wd-times', 'aria-hidden': 'true' }, [ E('span', {}, tm(start)), E('span', {}, tm(end)) ]),
				read,
				E('div', { class: 'nfm-note-s' }, first[0] < cutoff ? _('Точки старше часа — средние за 5 минут. Пробелы — нет замеров.') : _('Пробелы — нет замеров.'))
			]);
		}

		function wifiDialog(mac, label, c, via) {
			const body = E('div', {}, E('div', { class: 'nfm-empty' }, _('Загружаю историю сигнала…')));
			const facts = [ mac && 'MAC: ' + mac.toUpperCase(), c.ip && 'IP: ' + (c.wdsIps || [c.ip]).join(', '), !c.proxy && networkLabel(c),
				!c.proxy && linkLabel(c), !c.proxy && c.connected_time != null && Number.isFinite(+c.connected_time) && +c.connected_time >= 0 ? _('В сети') + ': ' + fmtDur(+c.connected_time) : '',
				c.proxy && via, c.proxy && c.upstream && !c.upstream.startsWith('WDS:') && _('Сигнал ретранслятора') + ': ' + c.upstream ].filter(Boolean);
			ui.showModal(label, [ E('div', { class: 'nfm nfm-wd' }, [
				facts.length ? E('div', { class: 'nfm-note-s nfm-wifi-facts' }, facts.join(' · ')) : '', body
			]), E('div', { class: 'button-row' }, [ E('button', { class: 'btn', click: ui.hideModal }, _('Закрыть')) ]) ]);
			if (!(c.upstream || mac) || (c.upstream || mac).startsWith('WDS:')) { body.replaceChildren(E('div', { class: 'nfm-hint' }, _('Сигнал самого клиента здесь не измеряется.'))); return; }
			callHistory([ 'wifi', (c.upstream || mac).toLowerCase() ]).then(r => {
				if (!r) { body.replaceChildren(E('div', { class: 'nfm-hint' }, MISSING)); return; }
				const rows = (Array.isArray(r.rows) ? r.rows : []).filter(x => Array.isArray(x) &&
					Number.isFinite(x[0]) && x[0] > 0 && !(Number.isFinite(r.now) && x[0] > r.now) && Number.isFinite(x[2]) && x[2] < 0 && x[2] >= -127)
					.sort((a, b) => a[0] - b[0]);
				if (!rows.length) {
					body.replaceChildren(E('div', { class: 'nfm-hint' }, _('История сигнала копится раз в минуту с момента запуска сборщика (она хранится только в памяти). Загляните сюда через несколько минут.') +
						((r.info && r.info.wifi_hist === '0') ? _(' Сейчас запись истории Wi-Fi выключена в настройках (WIFI_HIST=0).') : '')));
					return;
				}
				const vals = rows.map(x => x[2]), avg = vals.reduce((a, b) => a + b, 0) / vals.length;
				const events = Array.isArray(r.events) ? r.events : [], evs = events.slice(-12).reverse();
				const weak = vals.filter(v => v <= -75).length / vals.length * 100;
				body.replaceChildren(
					wifiSignalPlot(rows, r.now, Number(r.info && r.info.step), events),
					E('div', { class: 'nfm-tiles t4' }, [ [ _('Последняя точка'), vals[vals.length - 1] + _(' дБм') ], [ _('в среднем'), nf0.format(avg) + _(' дБм') ], [ _('лучший'), Math.max(...vals) + _(' дБм') ], [ _('худший'), Math.min(...vals) + _(' дБм') ] ]
						.map(([ l, v ]) => E('div', { class: 'nfm-tile' }, [ l, E('b', {}, v) ]))),
					E('div', { class: 'nfm-note-s', style: 'margin:10px 0' }, weak >= 20
						? _('Слабый сигнал (−75 дБм и ниже) у %s%% точек графика.').format(nf0.format(weak))
						: _('Сигнал в основном уверенный.')),
					E('h4', { style: 'margin:10px 0 4px;font-size:12px;color:var(--nfm-dim)' }, _('Подключения и отключения')),
					E('div', { class: 'nfm-evlist', style: 'max-height:150px' }, evs.length ? evs.map(e => E('div', { class: 'nfm-ev-i ' + (e[2] === 'join' ? 'ok' : 'warn') }, [ E('i'), E('time', {}, fmtTs(e[0])), E('span', {}, e[2] === 'join' ? _('Подключилось') : _('Отключилось')) ]))
						: [ E('div', { class: 'nfm-empty' }, _('Переподключений не было с момента запуска сборщика.')) ]));
			});
		}

		function renderClients() {
			const clients = S.wifi || S.wds ? wifiDisplayRows() : [];
			T.wifiMini.textContent = (S.wifi || clients.length) ? nf0.format(clients.filter(r => !r.wdsKey || r.mac).length) : '–';
			if (!onTab('wifi')) return;

			const upstreamNames = new Map(clients.filter(c => c.proxyStation && (c.displayName || c.ip))
				.map(c => [ String(c.wdsKey || c.mac).toUpperCase(), c.displayName || c.ip ]));
			const wide = [], compact = [];
			const active = document.activeElement;
			const focusRoot = wifiBody.contains(active) ? wifiBody : wifiList.contains(active) ? wifiList : null;
			const focusMac = focusRoot && active.dataset.mac;
			const link = x => { const rate = rateOf(x); return rate ? rate + '\u00a0' + _('Мбит/с') : '–'; };
			const ranked = clients.sort((a, b) => (signalOf(b) ?? -Infinity) - (signalOf(a) ?? -Infinity));
			const wdsChildren = new Map();
			for (const c of ranked) if (c.wds && c.proxy) {
				if (!wdsChildren.has(c.upstream)) wdsChildren.set(c.upstream, []);
				wdsChildren.get(c.upstream).push(c);
			}
			for (const c of ranked.filter(r => !(r.wds && r.proxy)).flatMap(r => [r, ...(wdsChildren.get(r.wdsKey) || [])])) {
				const mac = (c.mac || '').toUpperCase(), h = hints[mac] || hints[mac.toLowerCase()] || {};
				const name = c.displayName || (!c.proxyStation && (h.name || (h.ipaddrs || [])[0] || c.ip)) || mac;
				const upstream = c.proxy && upstreamNames.get(String(c.upstream).toUpperCase());
				const via = c.proxy ? (upstream ? _('Через %s').format(upstream) : _('За ретранслятором')) : '';
				const key = c.wdsKey || mac;
				const signal = signalOf(c), open = () => wifiDialog(mac, name, c, via);
				wide.push(E('tr', { class: 'nfm-click', 'data-mac': key, title: _('Показать сигнал в динамике'), role: 'button', tabindex: '0', 'aria-haspopup': 'dialog',
					click: open, keydown: ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); open(); } } }, [
					E('td', {}, E('span', { class: 'nfm-client-value nfm-client-device' }, [ name, (c.displayName || (!c.proxyStation && h.name)) ? E('span', { class: 'nfm-chip' }, c.proxy ? c.ip + ' · ' + mac : mac) : '' ])),
					E('td', { 'data-l': _('Сеть') }, E('span', { class: 'nfm-client-value' }, [ c.wds && c.proxy ? '' : c.ssid, c.proxy ? E('span', { class: 'nfm-chip' }, c.wds ? _('За WDS-мостом') : _('за точкой доступа')) : c.proxyStation ? E('span', { class: 'nfm-chip' }, c.wds ? ['WDS', BANDS[c.wdsBand]].filter(Boolean).join(' · ') : _('точка доступа / мост')) : c.band ? E('span', { class: 'nfm-chip' }, BANDS[c.band] || c.band) : '' ])),
					E('td', { 'data-l': _('Сигнал') }, E('span', { class: 'nfm-client-value nfm-client-signal-value' }, signal == null ? '—' : signalValue(signal))),
					E('td', { class: 'r', 'data-l': _('↓ линк') }, E('span', { class: 'nfm-client-value' }, c.proxy ? '—' : link(c.tx))), E('td', { class: 'r', 'data-l': _('↑ линк') }, E('span', { class: 'nfm-client-value' }, c.proxy ? '—' : link(c.rx))),
					E('td', { class: 'r', 'data-l': _('В сети') }, E('span', { class: 'nfm-client-value' }, c.wds && c.proxy ? (reachable(c) ? _('Доступен') : _('Не подтверждён')) : c.proxy ? (reachable(c) ? _('через ретранслятор · доступен') : _('через ретранслятор · не подтверждён')) : c.connected_time != null ? fmtDur(c.connected_time) : '–')) ]));
				const net = c.proxy ? via : networkLabel(c), rates = c.proxy ? '' : linkLabel(c);
				compact.push(E('li', {}, E('button', { type: 'button', class: 'nfm-wifi-item', 'data-mac': key, 'aria-haspopup': 'dialog', click: open }, [
					E('span', { class: 'nfm-wifi-name' }, name),
					c.proxy ? E('span', { class: 'nfm-wifi-state' + (reachable(c) ? ' reachable' : '') }, reachable(c) ? _('Доступен') : _('Не подтверждён')) :
						signal != null ? E('span', { class: 'nfm-wifi-level' }, signalValue(signal)) : '',
					(net || rates) ? E('span', { class: 'nfm-wifi-meta' }, [ net ? E('span', { class: 'nfm-wifi-network' }, net) : '',
						net && rates ? E('span', { 'aria-hidden': 'true' }, '·') : '', rates ? E('span', {}, rates) : '' ]) : ''
				])));
			}
			const empty = S.wifi ? _('Подключённых Wi-Fi клиентов нет') : _('Данные о Wi-Fi недоступны') + (wifiErr ? ' (' + wifiErr + ')' : '');
			wifiBody.replaceChildren(...(wide.length ? wide : [ E('tr', {}, E('td', { colspan: 6, class: 'nfm-empty' }, empty)) ]));
			wifiList.replaceChildren(...(compact.length ? compact : [ E('li', { class: 'nfm-empty' }, empty) ]));
			if (focusMac) {
				const replacement = Array.from(focusRoot.querySelectorAll('[data-mac]')).find(b => b.dataset.mac === focusMac);
				if (replacement) replacement.focus({ preventScroll: true });
			}
		}

		return { wifiTab, fetchWifi, updateNativeWds, renderClients, wifiDisplayRows, renderWifiExtra, renderWq,
			renderWHeat, renderAir };
	}
});
