'use strict';
'require baseclass';

return baseclass.extend({
	build({ S, T, card, fs, Format, MISSING,
		fmtDur, fmtTs, trEv, trBlkReason }) {
		const { NF_LOC, nf2 } = Format;

		const jrnTiles = E('div', { class: 'nfm-tiles t4', style: 'margin-bottom:10px' }, [ [ 'jCnt', _('обрывов за 7 дней') ], [ 'jSum', _('без связи суммарно') ], [ 'jAv', _('доступность') ], [ 'jBoot', _('последняя загрузка') ] ]
			.map(([ k, l ]) => E('div', { class: 'nfm-tile' }, [ l, T[k] = E('b', {}, '–') ])));
		const jrnBox = E('div');

		/* ---- единый журнал: события, обрывы и перезагрузки, блокировки; поиск и фильтр ---- */
		const LOGK = [ [ 'all', _('Все') ], [ 'ev', _('События') ], [ 'jr', _('Обрывы и перезагрузки') ], [ 'bl', _('Блокировки') ], [ 'pin', _('Закреплённые') ] ];
		const logQ = E('input', { class: 'nfm-search', type: 'search', placeholder: _('Поиск по журналу…'), 'aria-label': _('Поиск по журналу'), input: () => renderLogTools() });
		const logChips = E('div', { class: 'nfm-tabs nfm-log-event-tabs', style: 'margin-bottom:10px' }, LOGK.map(([ k, l ]) => E('button', { type: 'button', class: 'nfm-tab' + (k === 'all' ? ' on' : ''), 'data-k': k,
			click: () => { S.logK = k; renderLogTools(); } }, l)));
		const logBox = E('div', { class: 'nfm-evlist' });
		const LOGP = [ [ 0, _('За всё время') ], [ 86400, _('За 24 часа') ], [ 604800, _('За 7 дней') ], [ 2592000, _('За 30 дней') ] ];
		const logPer = E('select', { class: 'nfm-sel', 'aria-label': _('Период'), change: ev => { S.logP = +ev.target.value; renderLogTools(); } }, LOGP.map(([ v, l ]) => E('option', { value: String(v) }, l)));
		let logShown = [];
		const pinLoad = () => { try { return JSON.parse(window.localStorage.getItem('nfm_pins') || '[]'); } catch (e) { return []; } };
		const pinToggle = id => { try { const l = pinLoad(), i = l.indexOf(id); if (i >= 0) l.splice(i, 1); else l.unshift(id); window.localStorage.setItem('nfm_pins', JSON.stringify(l.slice(0, 100))); } catch (e) { /* без закрепления */ } renderLogTools(); };
		const logCsv = E('button', { type: 'button', class: 'nfm-btn', title: _('Скачать показанные записи в файл CSV'), click: () => {
			const q = v => '"' + String(v).replace(/"/g, '""') + '"';
			const txt = '\ufeff' + _('время;тип;событие') + '\n' + logShown.map(x => [ new Date(x.t * 1000).toLocaleString(NF_LOC), ({ ev: _('событие'), jr: _('обрыв/перезагрузка'), bl: _('блокировка') })[x.k] || x.k, trEv(x.txt) ].map(q).join(';')).join('\n');
			const a = E('a', { href: URL.createObjectURL(new Blob([ txt ], { type: 'text/csv;charset=utf-8' })), download: _('nightfall-журнал.csv') }); document.body.appendChild(a); a.click(); a.remove();
		} }, _('Скачать CSV'));
		/* ---- журнал самого роутера (logread): поиск, уровень, служба ---- */
		const rlQ = E('input', { class: 'nfm-search', type: 'search', placeholder: _('Поиск по журналу роутера…'), 'aria-label': _('Поиск по журналу роутера'), input: () => { S.rlLimit = 300; renderRouterLog(); } });
		const rlSvc = E('select', { class: 'nfm-sel', 'aria-label': _('Служба'), change: () => { S.rlLimit = 300; renderRouterLog(); } }, E('option', { value: '' }, _('Все службы')));
		const RLV = [ [ 'all', _('Все') ], [ 'warn', _('Предупреждения и ошибки') ], [ 'err', _('Только ошибки') ], [ 'info', _('Информация') ], [ 'debug', _('Отладка') ] ];
		const rlChipRefs = {};
		const rlChips = E('div', { class: 'nfm-tabs nfm-log-tabs' }, RLV.map(([ k, l ]) => {
			const count = E('span', { class: 'nfm-log-tab-count' }, '0');
			const button = E('button', { type: 'button', class: 'nfm-tab' + (k === 'all' ? ' on' : ''), 'data-k': k, click: () => { S.rlK = k; S.rlLimit = 300; renderRouterLog(); } }, [ l, count ]);
			rlChipRefs[k] = { button, count };
			return button;
		}));
		let rlVisible = [];
		const rlDiag = E('div', { class: 'nfm-log-diagnostics' });
		const rlStatus = E('span', { class: 'nfm-log-status', role: 'status' }, _('Загрузка журнала…'));
		const rlReset = E('button', { type: 'button', class: 'nfm-btn', hidden: '', click: () => { S.rlDiag = ''; renderRouterLog(); } }, _('Сбросить диагностику'));
		const rlAutoBtn = E('button', { type: 'button', class: 'nfm-btn', title: _('Автоматически получать новые записи каждые 20 секунд'), click: () => {
				S.rlAuto = S.rlAuto === false;
				setRouterLogAutoLabel();
				if (S.rlAuto) refreshRouterLog();
			} }, _('Автообновление: вкл'));
		const rlRefreshBtn = E('button', { type: 'button', class: 'nfm-btn', title: _('Получить журнал сейчас'), click: () => refreshRouterLog() }, _('Обновить'));
		const rlCopyBtn = E('button', { type: 'button', class: 'nfm-btn', title: _('Скопировать отфильтрованные записи'), click: () => copyRouterLog() }, _('Копировать'));
		const rlExportBtn = E('button', { type: 'button', class: 'nfm-btn primary', title: _('Скачать отфильтрованные записи в CSV'), click: () => exportRouterLog() }, _('Экспорт CSV'));
		const rlGroupBtn = E('button', { type: 'button', class: 'nfm-btn', title: _('Объединять одинаковые сообщения'), click: () => { S.rlGrouped = S.rlGrouped === false; renderRouterLog(); } }, _('Повторы: сгруппированы'));
		const rlTools = E('span', { class: 'nfm-log-tools' }, [ rlAutoBtn, rlRefreshBtn, rlCopyBtn, rlExportBtn ]);
		const rlFilters = E('div', { class: 'nfm-log-filters' }, [ rlQ, rlSvc, rlGroupBtn, rlReset ]);
		const rlColumns = E('div', { class: 'nfm-log-columns', 'aria-hidden': 'true' },
			[ _('Время'), _('Уровень'), _('Служба'), _('Событие'), _('Повторы') ].map(title => E('span', {}, title)));
		const rlBox = E('div', { class: 'nfm-evlist nfm-rlog' });
		const rlMore = E('div', { class: 'nfm-log-more', hidden: '' }, E('button', { type: 'button', class: 'nfm-btn', click: () => { S.rlLimit = (S.rlLimit || 300) + 300; renderRouterLog(); } }, _('Показать ещё')));
		const MONRU = { Jan: _('янв.'), Feb: _('февр.'), Mar: _('мар.'), Apr: _('апр.'), May: _('мая'), Jun: _('июн.'), Jul: _('июл.'), Aug: _('авг.'), Sep: _('сент.'), Oct: _('окт.'), Nov: _('нояб.'), Dec: _('дек.') };

		const logTab = E('div', { hidden: true }, [
			E('div', { class: 'nfm-grid' }, [ card([ _('Журнал событий'), E('span', { class: 'nfm-spacer' }), logPer, logCsv, logQ ], E('div', {}, [ logChips, logBox ])) ]),
			E('div', { class: 'nfm-grid' }, [ card(_('Журнал перезагрузок и обрывов связи'), E('div', {}, [ jrnTiles, jrnBox ])) ]),
			E('div', { class: 'nfm-grid' }, [ card([ _('Журнал роутера'), E('span', { class: 'nfm-spacer' }), rlTools ],
				E('div', { class: 'nfm-router-log' }, [
					rlChips, rlFilters, rlDiag,
					E('div', { class: 'nfm-log-workspace' }, [ rlBox ]),
					rlMore, E('div', { class: 'nfm-log-summary' }, [ rlStatus ])
				])) ])
		]);

		/* ---------- журнал перезагрузок и обрывов ---------- */
		function renderJournal() {
			const j = S.jrn;
			if (!j) { jrnBox.replaceChildren(E('div', { class: 'nfm-empty' }, j === false ? MISSING : _('Загружаю…'))); return; }
			const WEEK = 604800, rows = (j.rows || []).slice().sort((a, b) => b[0] - a[0]);
			const out = rows.filter(r => r[1] === 'outage' && j.now - r[0] <= WEEK);
			const sum = out.reduce((a, r) => a + r[2], 0);
			const boot = rows.find(r => r[1] === 'boot');
			T.jCnt.textContent = String(out.length);
			T.jSum.textContent = sum ? fmtDur(sum) : '0';
			T.jAv.textContent = nf2.format(Math.max(0, 100 - sum * 100 / WEEK)) + '%';
			T.jBoot.textContent = boot ? fmtTs(boot[0]) : (j.up ? fmtTs(j.now - j.up) : '–');
			const disabled = j.info && j.info.journal === '0';
			const list = rows.slice(0, 30);
			jrnBox.replaceChildren(...(list.length ? list.map(r => E('div', { class: 'nfm-jr ' + r[1] }, [
				E('span', { class: 'ic' }, r[1] === 'outage' ? '⚠' : '⟳'), E('time', {}, fmtTs(r[0])),
				E('span', {}, r[1] === 'outage' ? _('Обрыв связи: ') + trEv(r[3]) : trEv(r[3])), E('b', {}, r[1] === 'outage' ? fmtDur(r[2]) : '') ]))
				: [ E('div', { class: 'nfm-empty' }, disabled ? _('Журнал выключен (JOURNAL=0 в настройках).') : _('Записей пока нет: журнал пополняется при обрывах связи (от двух неудачных проверок подряд) и перезагрузках роутера.')) ]));
		}

		function renderLogTools() {
			const k = S.logK || 'all', q = logQ.value.trim().toLowerCase();
			for (const b of logChips.children) b.classList.toggle('on', b.getAttribute('data-k') === k);
			const items = [];
			const h = S.hist;
			if (h && h.events) for (const e of h.events) items.push({ t: e[0], k: 'ev', cls: e[1], txt: e[2] });
			const j = S.jrn;
			if (j && j.rows) for (const r of j.rows) items.push(r[1] === 'outage' ? { t: r[0], k: 'jr', cls: 'crit', txt: _('Обрыв связи: ') + trEv(r[3]) + (r[2] ? ' (' + fmtDur(r[2]) + ')' : '') } : { t: r[0], k: 'jr', cls: 'info', txt: _('Перезагрузка: ') + trEv(r[3]) });
			const bl = S.blog;
			if (bl && bl.log) for (const r of bl.log) items.push({ t: r[0], k: 'bl', cls: r[3] === 'on' ? 'warn' : 'info', txt: (r[2] || r[1]) + (r[3] === 'on' ? _(': доступ закрыт') : _(': доступ открыт')) + (r[4] ? ' · ' + trBlkReason(r[4]) : '') });
			if (!h && !j && !bl) { logBox.replaceChildren(E('div', { class: 'nfm-empty' }, _('Загружаю…'))); return; }
			const seen = new Set();
			const since = S.logP ? Date.now() / 1000 - S.logP : 0;
			const pins = pinLoad(), pid = x => x.t + '|' + x.txt;
			const list = items.filter(x => (k === 'all' || x.k === k || (k === 'pin' && pins.includes(pid(x)))) && (k === 'pin' || x.t >= since || pins.includes(pid(x))) && (!q || x.txt.toLowerCase().includes(q) || trEv(x.txt).toLowerCase().includes(q)))
				.sort((a, b) => (pins.includes(pid(b)) - pins.includes(pid(a))) || b.t - a.t).filter(x => { const id = x.t + '|' + x.txt; if (seen.has(id)) return false; seen.add(id); return true; })				.slice(0, 2000);
			logShown = list;
			logBox.replaceChildren(...(list.length ? list.slice(0, 200).map(x => E('div', { class: 'nfm-ev-i ' + x.cls }, [ E('i'), E('time', {}, fmtTs(x.t)), E('span', {}, [ trEv(x.txt), E('button', { type: 'button', class: 'nfm-pin' + (pins.includes(pid(x)) ? ' on' : ''), title: pins.includes(pid(x)) ? _('Открепить') : _('Закрепить: запись останется сверху'), click: () => pinToggle(pid(x)) }, pins.includes(pid(x)) ? '★' : '☆') ]) ]))
				: [ E('div', { class: 'nfm-empty' }, q || k !== 'all' ? _('Ничего не найдено. Измените фильтр или запрос.') : _('Записей пока нет.')) ]));
		}

		const routerLogLevel = x => {
			/* BusyBox crond logs a normal job dispatch at cron.err; it does not mean the job failed. */
			if (String(x[2] || '').toLowerCase() === 'crond' && /^USER\s+\S+\s+pid\s+\d+\s+cmd\s+/.test(String(x[3] || ''))) return 'notice';
			const priority = String(x[1] || '').trim().toLowerCase().split('.').pop();
			const source = String(x[2] || '') + ' ' + String(x[3] || '');
			const tagged = (source.match(/(?:^|[^a-z0-9_-])(?:[a-z0-9_.-]+)?\[(emerg|panic|alert|crit(?:ical)?|err(?:or)?|warn(?:ing)?|notice|info|debug)\]/i) || [])[1];
			const value = String(tagged || priority || '').toLowerCase();
			if (/^(emerg|panic|alert|crit|critical|err|error)$/.test(value)) return 'err';
			if (/^(warn|warning)$/.test(value)) return 'warn';
			if (value === 'notice') return 'notice';
			if (value === 'debug') return 'debug';
			if (value === 'info') return 'info';
			return 'info';
		};
		const routerLogMeta = {
			err: { cls: 'crit', tag: 'ERR', title: _('Ошибка') },
			warn: { cls: 'warn', tag: 'WARN', title: _('Предупреждение') },
			notice: { cls: 'notice', tag: 'NOTICE', title: _('Уведомление') },
			info: { cls: 'info', tag: 'INFO', title: _('Информация') },
			debug: { cls: 'debug', tag: 'DEBUG', title: _('Отладка') }
		};
		const routerLogDiagMeta = {
			wan: { title: _('WAN / интернет'), hint: _('События потери или восстановления WAN-соединения'), cls: 'crit' },
			dns: { title: 'DNS', hint: _('Ошибки DNS-службы или её конфигурации'), cls: 'warn' },
			wifi: { title: 'Wi-Fi', hint: _('Частые отключения или ошибки аутентификации клиентов'), cls: 'warn' },
			vpn: { title: _('VPN и прокси'), hint: _('Ошибки подключения, маршрута или handshake'), cls: 'warn' },
			service: { title: _('Службы роутера'), hint: _('Перезапуски, аварийные завершения или нехватка памяти'), cls: 'crit' },
			security: { title: _('Безопасность'), hint: _('Повторяющиеся неудачные попытки входа'), cls: 'warn' }
		};
		function routerLogDiagnosis(x) {
			const svc = String(x[2] || '').toLowerCase(), msg = String(x[3] || '').toLowerCase();
			const level = routerLogLevel(x);
			if (/^(netifd|udhcpc|pppd|odhcp6c)$/.test(svc) &&
				/(wan|interface|carrier|link|lease|lcp)/.test(msg) &&
				/(now down|link is down|lost carrier|no lease|lease lost|lcp terminated|failed to bring up|network unreachable|no route to host|ifdown)/.test(msg))
				return 'wan';
			if (/dnsmasq|smartdns|unbound|https-dns|stubby/.test(svc) &&
				/(no servers found|failed to create listening socket|failed to bind|cannot assign requested address|no address range available|cannot read .*resolv)/.test(msg))
				return 'dns';
			if (/^(sing-box|xray|v2ray|openvpn|wg|wireguard|tailscale|zerotier|nikki|podkop|mihomo|clash)$/.test(svc) &&
				(level === 'err' || level === 'warn') &&
				/(handshake.*timed out|timeout|connection refused|failed|error|unreachable|no route)/.test(msg))
				return 'vpn';
			if (/^(procd|kernel)$/.test(svc) &&
				/(respawn|crash|segfault|out of memory|oom-kill|killed process|process .* exited)/.test(msg))
				return 'service';
			if (/^(hostapd|wpad|wpa_supplicant)$/.test(svc) &&
				(level === 'err' || level === 'warn') &&
				/(deauth|disassoc|disconnected|authentication failed|handshake failed)/.test(msg))
				return 'wifi';
			if (/^(dropbear|luci|uhttpd)$/.test(svc) &&
				/(bad password|failed login|login attempt for nonexistent|authentication failed)/.test(msg))
				return 'security';
			return '';
		}
		function routerLogFingerprint(x) {
			const svc = String(x[2] || 'unknown').toLowerCase();
			const level = routerLogLevel(x);
			const msg = String(x[3] || '').toLowerCase().replace(/\b(pid|port|id)[=: ]+\d+\b/g, '$1=#')
				.replace(/\s+/g, ' ').trim();
			return svc + '|' + level + '|' + msg;
		}
		function groupRouterLogRows(rows) {
			if (S.rlGrouped === false) return rows.slice().reverse().map((x, i) => ({ rows: [ x ], lastIndex: rows.length - i, key: routerLogFingerprint(x) + '|' + String(x[0] || '') + '|' + String(x[3] || '') }));
			const map = new Map();
			rows.forEach((x, i) => {
				const key = routerLogFingerprint(x);
				if (!map.has(key)) map.set(key, { key, rows: [], lastIndex: i });
				const group = map.get(key);
				group.rows.push(x); group.lastIndex = i;
			});
			return Array.from(map.values()).sort((a, b) => b.lastIndex - a.lastIndex);
		}
		function setRouterLogAutoLabel() {
			rlAutoBtn.setAttribute('aria-pressed', String(S.rlAuto !== false));
			rlAutoBtn.textContent = S.rlAuto === false ? _('Автообновление: выкл') : _('Автообновление: вкл');
			rlAutoBtn.classList.toggle('on', S.rlAuto !== false);
		}
		function routerLogRowText(x) {
			return [ x[0], x[1], x[2], x[3] ].map(v => String(v == null ? '' : v)).join(' ');
		}
		function copyRouterLogRows(rows) {
			const value = rows.map(routerLogRowText).join('\n');
			if (!value) { rlStatus.textContent = _('Нет записей для копирования'); return; }
			const done = () => { rlStatus.textContent = _('Скопировано: ') + rows.length + _(' записей'); };
			const fallback = () => {
				const active = document.activeElement;
				const area = document.createElement('textarea');
				area.value = value; area.setAttribute('readonly', ''); area.style.position = 'fixed'; area.style.opacity = '0';
				document.body.appendChild(area); area.select();
				let ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
				const returnFocus = document.activeElement === area;
				area.remove();
				if (returnFocus && active && active.isConnected) active.focus({ preventScroll: true });
				if (ok) done(); else rlStatus.textContent = _('Не удалось скопировать — используйте экспорт CSV');
			};
			if (window.navigator && window.navigator.clipboard && window.navigator.clipboard.writeText)
				window.navigator.clipboard.writeText(value).then(done).catch(fallback);
			else fallback();
		}
		function copyRouterLog() { copyRouterLogRows(rlVisible); }
		function exportRouterLog() {
			const quote = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
			const csv = '\ufeff' + _('время;приоритет;служба;сообщение') + '\n' + rlVisible.map(x => [ x[0], x[1], x[2], x[3] ].map(quote).join(';')).join('\n');
			const url = URL.createObjectURL(new Blob([ csv ], { type: 'text/csv;charset=utf-8' }));
			const a = E('a', { href: url, download: 'nightfall-router-log.csv' });
			document.body.appendChild(a); a.click(); a.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 30000);
			rlStatus.textContent = _('Экспортировано: ') + rlVisible.length + _(' записей');
		}
		function refreshRouterLog() {
			rlStatus.textContent = _('Обновляю журнал…');
			S.at.rlog = Date.now();
			fs.exec('/usr/libexec/nightfall-log', [ 'read', '800' ]).then(r => {
				const data = JSON.parse(r.stdout);
				if (!data || !data.ok || !Array.isArray(data.rows)) throw new Error(_('Некорректный ответ'));
				S.rlog = data; S.rlogUpdated = Date.now();
			}).catch(() => { S.rlog = null; })
				.then(() => renderRouterLog());
		}
		function renderRouterLog() {
			const R = S.rlog;
			for (const key of Object.keys(rlChipRefs)) {
				const active = key === (S.rlK || 'all');
				rlChipRefs[key].button.classList.toggle('on', active);
				rlChipRefs[key].button.setAttribute('aria-pressed', String(active));
			}
			rlReset.hidden = !S.rlDiag;
			rlGroupBtn.setAttribute('aria-pressed', String(S.rlGrouped !== false));
			setRouterLogAutoLabel();
			rlGroupBtn.textContent = S.rlGrouped === false ? _('Повторы: отдельно') : _('Повторы: сгруппированы');
			rlGroupBtn.classList.toggle('on', S.rlGrouped !== false);
			if (R === undefined) { rlBox.replaceChildren(E('div', { class: 'nfm-empty' }, _('Загружаю журнал роутера…'))); return; }
			if (!R || !R.ok || !Array.isArray(R.rows)) {
				rlVisible = []; rlDiag.replaceChildren();
				for (const key of Object.keys(rlChipRefs)) rlChipRefs[key].count.textContent = '–';
				rlBox.replaceChildren(E('div', { class: 'nfm-empty' }, _('Не удалось получить журнал. Выйдите из LuCI и войдите снова после обновления.')));
				rlStatus.textContent = _('Нет данных'); rlMore.hidden = true; return;
			}
			// Routine BusyBox su success notices are expected for the isolated Telegram UID.
			// Keep them in the system log, but omit this exact noise from the monitor view.
			const rows = R.rows.filter(x => Array.isArray(x) && x.length >= 4 &&
				!(String(x[2] || '') === 'su' && /^Successful su for nightfall-tg by root$/.test(String(x[3] || '').trim())));
			const levels = rows.map(x => routerLogLevel(x));
			const counts = { all: rows.length, err: 0, warn: 0, info: 0, debug: 0 };
			rows.forEach((x, i) => { const l = levels[i]; if (l === 'err') counts.err++; else if (l === 'warn') counts.warn++; else if (l === 'debug') counts.debug++; else counts.info++; });
			const tabCounts = { all: counts.all, warn: counts.err + counts.warn, err: counts.err, info: counts.info, debug: counts.debug };
			for (const key of Object.keys(rlChipRefs)) rlChipRefs[key].count.textContent = String(tabCounts[key] || 0);
			const svcs = Array.from(new Set(rows.map(x => String(x[2] || _('неизвестно'))))).sort((a, b) => a.localeCompare(b, 'ru'));
			const currentServices = Array.from(rlSvc.options).slice(1).map(o => o.value);
			if (currentServices.join('\u0000') !== svcs.join('\u0000')) {
				const cur = rlSvc.value;
				rlSvc.replaceChildren(E('option', { value: '' }, _('Все службы')), ...svcs.map(v => E('option', { value: v }, [ v ])));
				rlSvc.value = svcs.includes(cur) ? cur : '';
			}
			const diagnostics = {};
			rows.forEach(x => {
				const cat = routerLogDiagnosis(x);
				if (cat) {
					if (!diagnostics[cat]) diagnostics[cat] = [];
					diagnostics[cat].push(x);
				}
			});
			/* Wi-Fi disconnects and failed logins are noisy individually; only surface repeated bursts. */
			if (diagnostics.wifi && diagnostics.wifi.length < 5) delete diagnostics.wifi;
			if (diagnostics.security && diagnostics.security.length < 3) delete diagnostics.security;
			const diagKeys = Object.keys(diagnostics);
			const active = document.activeElement;
			const diagKey = rlDiag.contains(active) && active.getAttribute('data-log-diag');
			let restoreFocus = null;
			rlDiag.replaceChildren(...(diagKeys.length ? [
				E('div', { class: 'nfm-log-diagnostics-head' }, [
					E('b', {}, _('Возможные проблемы')),
					E('span', {}, _('Подсказки по шаблонам журнала, не окончательный диагноз'))
				]),
				E('div', { class: 'nfm-log-diagnostic-list' }, diagKeys.map(cat => {
					const meta = routerLogDiagMeta[cat], items = diagnostics[cat];
					const button = E('button', { type: 'button', 'data-log-diag': cat, class: 'nfm-log-diagnostic ' + meta.cls + (S.rlDiag === cat ? ' on' : ''), 'aria-pressed': String(S.rlDiag === cat), click: () => { S.rlDiag = S.rlDiag === cat ? '' : cat; S.rlLimit = 300; renderRouterLog(); } }, [
						E('span', { class: 'nfm-log-diagnostic-title' }, meta.title),
						E('b', {}, String(items.length)),
						E('small', {}, meta.hint)
					]);
					if (diagKey === cat) restoreFocus = button;
					return button;
				}))
			] : [ E('div', { class: 'nfm-log-diagnostics-empty' }, _('По текущим записям явных повторяющихся проблем не обнаружено.')) ]));
			const q = rlQ.value.trim().toLowerCase(), key = S.rlK || 'all', service = rlSvc.value;
			const filtered = rows.filter((x, i) => {
				const l = levels[i], searchable = (String(x[1]) + ' ' + String(x[2]) + ' ' + String(x[3])).toLowerCase();
				const typeMatch = key === 'all' || (key === 'err' && l === 'err') ||
					(key === 'warn' && (l === 'err' || l === 'warn')) ||
					(key === 'info' && (l === 'notice' || l === 'info')) || (key === 'debug' && l === 'debug');
				const diagMatch = !S.rlDiag || routerLogDiagnosis(x) === S.rlDiag;
				return typeMatch && diagMatch && (!service || String(x[2] || _('неизвестно')) === service) && (!q || searchable.includes(q));
			});
			rlVisible = filtered.slice().reverse();
			const groups = groupRouterLogRows(filtered);
			const limit = Math.max(1, S.rlLimit || 300), visible = groups.slice(0, limit);
			rlChipRefs.warn.button.title = _('Предупреждения: ') + counts.warn + ' · ' + _('Ошибки: ') + counts.err;
			const logScrollTop = rlBox.scrollTop;
			// A poll rebuilds the list; keep keyboard focus on the same entry/control, never steal it from a filter.
			const focusedItem = active && rlBox.contains(active) && active.closest('.nfm-rlog-item');
			const focusKey = focusedItem && focusedItem.getAttribute('data-log-key');
			const focusControl = focusedItem ? Array.from(focusedItem.querySelectorAll('summary, button')).indexOf(active) : -1;
			const selected = rlBox.querySelector('.nfm-rlog-item[open]');
			let selectedKey = selected && selected.getAttribute('data-log-key');
			const detailScroll = selected ? selected.querySelector('.nfm-log-detail').scrollTop : 0;
			// nightfall-log supplies "Mon D HH:MM:SS". Keep the date across midnight.
			const day = rows.length && String(rows[0][0]).slice(0, -8);
			const singleDay = day && rows.every(x => String(x[0]).slice(0, -8) === day);
			const items = visible.map(group => {
				const x = group.rows[group.rows.length - 1], l = routerLogLevel(x);
				const meta = routerLogMeta[l] || routerLogMeta.info, serviceName = String(x[2] || _('неизвестно'));
				const time = String(x[0] || '').replace(/^([A-Z][a-z]{2}) (\d+) /, (m, a, d) => d + ' ' + (MONRU[a] || a) + ', ');
				const repeats = group.rows.length;
				const occurrences = repeats > 1 ? E('div', { class: 'nfm-log-occurrences' }, group.rows.slice().reverse().map(row =>
					E('div', {}, [ E('time', {}, [ String(row[0] || '') ]), E('span', {}, [ String(row[1] || '') ]), E('span', {}, [ String(row[3] || '') ]) ])
				)) : '';
				const groupKey = group.key || routerLogFingerprint(x);
				const close = () => { item.open = false; item.firstChild.focus(); };
				const item = E('details', { class: 'nfm-rlog-item', 'data-log-key': groupKey, name: 'nfm-router-entry' }, [
					E('summary', { class: 'nfm-ev-i ' + meta.cls, title: _('Раскрыть подробности записи') }, [
						E('time', { title: time }, [ singleDay ? time.slice(-8) : time ]),
						E('span', { class: 'nfm-log-level ' + meta.cls, title: meta.title }, meta.tag),
						E('b', { class: 'nfm-log-service', title: serviceName }, [ serviceName ]),
						E('span', { class: 'nfm-log-text' }, [ String(x[3] || '') ]),
						repeats > 1 ? E('span', { class: 'nfm-log-repeat' }, '× ' + repeats) : ''
					]),
					E('div', { class: 'nfm-log-detail' }, [
						E('div', { class: 'nfm-log-detail-head' }, [
							E('strong', {}, _('Детали события')),
							E('button', { type: 'button', class: 'nfm-btn nfm-log-close', 'aria-label': _('Закрыть'), click: close }, '×')
						]),
						E('div', { class: 'nfm-log-detail-meta' }, [
							E('span', {}, [ _('Служба: '), E('b', {}, [ serviceName ]) ]),
							E('span', {}, [ _('Приоритет syslog: '), E('b', {}, [ String(x[1] || _('не указан')) ]) ]),
							E('span', {}, [ _('Класс: '), E('b', {}, meta.title) ]),
							E('span', {}, [ _('Повторов в буфере: '), E('b', {}, String(repeats)) ]),
							E('span', {}, [ _('Первое событие: '), E('b', {}, [ String(group.rows[0][0] || _('не указано')) ]) ]),
							E('span', {}, [ _('Последнее событие: '), E('b', {}, [ String(x[0] || _('не указано')) ]) ])
						]),
						E('div', {}, [
							E('pre', { class: 'nfm-log-full' }, [ String(x[3] || '') ])
						]),
						E('button', { type: 'button', class: 'nfm-btn', click: () => copyRouterLogRows(group.rows) }, repeats > 1 ? _('Копировать группу') : _('Копировать запись')),
						occurrences
					])
				]);
				if (selectedKey === groupKey) { item.open = true; selectedKey = null; }
				if (!restoreFocus && focusKey === groupKey && focusControl >= 0 && (focusControl === 0 || item.open))
					restoreFocus = item.querySelectorAll('summary, button')[focusControl];
				item.addEventListener('toggle', () => {
					if (!item.open || !item.isConnected) return;
					// Older browsers ignore the exclusive details name.
					for (const other of rlBox.querySelectorAll('.nfm-rlog-item[open]'))
						if (other !== item) other.open = false;
				});
				item.addEventListener('keydown', ev => { if (ev.key === 'Escape' && item.open) close(); });
				return item;
			});
			rlBox.classList.toggle('one-day', !!singleDay);
			rlBox.replaceChildren(...(items.length ? [ rlColumns, ...items ] : [ E('div', { class: 'nfm-empty' }, _('Ничего не найдено по выбранным условиям.')) ]));
			if (restoreFocus) restoreFocus.focus({ preventScroll: true });
			rlBox.scrollTop = logScrollTop;
			const detail = rlBox.querySelector('.nfm-rlog-item[open] .nfm-log-detail');
			if (detail) detail.scrollTop = detailScroll;
			rlMore.hidden = groups.length <= visible.length;
			rlMore.firstChild.textContent = _('Показать ещё (') + Math.min(300, groups.length - visible.length) + _(' из ') + groups.length + ')';
			const updated = S.rlogUpdated ? new Date(S.rlogUpdated).toLocaleTimeString(NF_LOC, { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : _('ещё не обновлялся');
			rlStatus.textContent = _('Показано ') + visible.length + _(' групп из ') + groups.length + _(' · записей ') + filtered.length + _(' · обновлено ') + updated;
		}

		return { logTab, renderJournal, renderLogTools, renderRouterLog };
	}
});
