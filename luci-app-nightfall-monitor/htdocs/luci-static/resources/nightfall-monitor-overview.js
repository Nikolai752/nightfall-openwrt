'use strict';
'require baseclass';

const HOT_WARN = 80, HOT_CRIT = 90, HOT_SECONDS = 60;

return baseclass.extend({
	build({ S, T, t, card, legendDot, Charts,
		SVG, Format, Traffic, fs, ui, hints,
		names, routerIps, lanDev, callReboot, copyDiag, groupedProcs,
		pickFan, refresh, fmtTs }) {
		const { ring, chart, sparkline } = Charts;

		const { NF_LOC, nf0, nf1, nf2, fmtMB, fmtBytes,
			fmtTemp, rateText } = Format;

		const { sumMonitorDeviceDailyTraffic, monitorBuildIpMacMap, normalizeMonitorIp } = Traffic;

		const FAN_LABEL = /^en/i.test(NF_LOC) ? 'Fan' : _('Кулер');

		const rCpu = ring('c-cpu'), rTemp = ring('c-temp'), rMem = ring('c-mem'), rNet = ring('c-down');

		const metric = (r, k, ...lines) => E('section', { class: 'nfm-card nfm-metric' }, [
			r.el, E('div', { class: 'nfm-metric-info' }, [ E('div', { class: 'nfm-k' }, k) ].concat(lines)) ]);

		const hotBox = E('div', { class: 'alert-message warning', hidden: '', style: 'margin-bottom:12px' }, [ E('h4', {}, _('Процессор перегрет')), E('p') ]);
		const alertsBox = E('div', { class: 'nfm-alerts', hidden: '' });

		const act = (cls, path, label, fn) => {
			const icon = SVG('svg', { viewBox: '0 0 24 24' });
			icon.innerHTML = path;
			return E('button', { class: 'nfm-act ' + cls, click: fn }, [ icon, label ]);
		};

		const actBtns = [
			act('', '<path d="M5 13a10 10 0 0 1 14 0M8.5 16.5a5 5 0 0 1 7 0"/><circle cx="12" cy="20" r=".8"/>', _('Перезапустить Wi-Fi'), () => confirmRun(
				_('Перезапустить Wi-Fi?'), _('Беспроводные клиенты ненадолго отключатся.'), () => fs.exec('/sbin/wifi', [ 'reload' ]), _('Wi-Fi перезапускается…'))),
			act('', '<path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3"/><path d="M18 3v4h-4M6 21v-4h4"/>', _('Перезапустить сеть'), () => confirmRun(
				_('Перезапустить сеть?'), _('Все соединения, включая эту страницу, на время прервутся.'), () => fs.exec('/etc/init.d/network', [ 'restart' ]), _('Сеть перезапускается…'))),
			act('', '<path d="M12 3v8"/><path d="M6.5 6.5a8 8 0 1 0 11 0"/>', _('Разбудить устройство'), () => wakeDialog()),
			act('', '<path d="M9 4h6v3H9z"/><path d="M7 5.5H5.5v14h13v-14H17"/><path d="M9 12h6M9 15.5h4"/>', _('Скопировать диагностику'), () => copyDiag()),
			act('danger', '<path d="M12 3v9"/><path d="M7 7a7.5 7.5 0 1 0 10 0"/>', _('Перезагрузить роутер'), () => confirmRun(
				_('Перезагрузить роутер?'), _('Роутер будет недоступен около минуты.'), () => callReboot(), _('Роутер перезагружается… страница обновится сама.'), true))
		];
		const actions = E('div', { class: 'nfm-actions', style: 'margin-top:12px' }, [ actBtns[0], actBtns[1],
			E('details', { class: 'nfm-more' }, [ E('summary', { class: 'nfm-act', title: _('Ещё: разбудить устройство, скопировать диагностику, перезагрузить роутер') }, '⋯'),
				E('div', { class: 'nfm-more-list' }, actBtns.slice(2)) ]) ]);
		document.addEventListener('click', ev => { const d = actions.querySelector('details'); if (d && d.open && !d.contains(ev.target)) d.open = false; });

		/* ---- строка-вывод «Обзора»: одно слово вместо россыпи предупреждений ---- */
		const vdTitle = E('b', {}, _('Загружаю…')), vdSub = E('small', {}), vdMore = E('button', { type: 'button', class: 'nfm-linkish', hidden: '' }, _('Подробности ▾'));
		const verdictBox = E('div', { class: 'nfm-verdict' }, [ E('i', { class: 'nfm-vd' }), E('div', { class: 'nfm-vd-t' }, [ vdTitle, vdSub ]), vdMore ]);
		const detailsWrap = E('div', { hidden: '' }, [ alertsBox, hotBox ]);
		vdMore.addEventListener('click', () => { const on = detailsWrap.hasAttribute('hidden'); detailsWrap.toggleAttribute('hidden', !on); vdMore.textContent = on ? _('Скрыть ▴') : _('Подробности ▾'); });
		function updVerdict() {
			const hot = !hotBox.hasAttribute('hidden'), al = alertsBox.hasAttribute('hidden') ? [] : Array.from(alertsBox.children);
			const crit = hot || al.some(x => x.classList.contains('crit'));
			const n = al.length + (hot ? 1 : 0);
			verdictBox.className = 'nfm-verdict ' + (crit ? 'bad' : n ? 'warn' : 'ok');
			vdTitle.textContent = crit ? _('Требует внимания') : n ? _('Есть замечания') : _('Всё в порядке');
			const tm = S.temps && S.temps.main != null ? _('температура ') + nf0.format(S.temps.main) + ' °C' : '', net = (T.wanMini && T.wanMini.textContent) || '';
			vdSub.textContent = n ? (hot ? _('Процессор перегрет') : (al[0].querySelector('b') || {}).textContent || '') + (n > 1 ? _(' · и ещё ') + (n - 1) : '') : [ tm, net && net !== '–' ? _('интернет: ') + net : '' ].filter(Boolean).join(' · ');
			vdMore.toggleAttribute('hidden', !n);
			if (!n) { detailsWrap.setAttribute('hidden', ''); vdMore.textContent = _('Подробности ▾'); }
		}

		const cardsRow = E('div', { class: 'nfm-grid nfm-g4' }, [
			metric(rCpu, _('Процессор'), E('div', { class: 'nfm-v' }, [ t('cpuCores') ]), E('div', { class: 'nfm-s' }, [ t('cpuLoad') ])),
			metric(rTemp, _('Температура'), E('div', { class: 'nfm-v' }, [ t('tempMain') ]), E('div', { class: 'nfm-s' }, [ t('tempSub') ])),
			metric(rMem, _('Память'), E('div', { class: 'nfm-v' }, [ t('memMain') ]), E('div', { class: 'nfm-s' }, [ t('memSub') ])),
			metric(rNet, _('Интернет'), E('div', { class: 'nfm-v' }, [ t('netMain') ]), E('div', { class: 'nfm-s' }, [ t('netSub') ]))
		]);

		const fanLegend = legendDot('c-fan', FAN_LABEL + ', %');
		fanLegend.hidden = true;
		const mainChart = chart({
			right: true,
			series: [ { key: 'cpu', cls: 'c-cpu', label: _('Процессор'), fmt: v => nf0.format(v) + '%' }, { key: 'mem', cls: 'c-mem', label: _('Память'), fmt: v => nf0.format(v) + '%' },
				{ key: 'fan', cls: 'c-fan', label: FAN_LABEL + ', %', fmt: v => nf0.format(v) + '%', hideWhenEmpty: true, gaps: true },
				{ key: 'temp', cls: 'c-temp', axis: 'right', fill: .12, label: _('Температура'), fmt: v => nf1.format(v) + ' °C' } ],
			fmtLeft: v => nf0.format(v) + '%', fmtRight: v => nf0.format(v) + '°'
		});

		const sparkDown = sparkline('c-down'), sparkUp = sparkline('c-up');
		const netMini = chart({
			height: 196,
			series: [ { key: 'rx', cls: 'c-down', label: _('Загрузка'), fmt: rateText }, { key: 'tx', cls: 'c-up', fill: .18, label: _('Отдача'), fmt: rateText } ],
			fmtLeft: v => rateText(v), fmtRight: () => ''
		});

		const top3Box = E('div');
		const netLine = E('div', { class: 'nfm-netline' }, [
			E('div', {}, [ E('small', {}, _('Загрузка')), E('b', {}, [ T.dlN = E('span', {}, '–'), ' ', T.dlU = E('span', { class: 'nfm-u' }, '') ]) ]),
			E('div', {}, [ E('small', {}, _('Отдача')), E('b', {}, [ T.ulN = E('span', {}, '–'), ' ', T.ulU = E('span', { class: 'nfm-u' }, '') ]) ]),
			E('div', {}, [ E('small', {}, _('Соединений')), E('b', {}, [ t('ctMini') ]) ]),
			E('div', {}, [ E('small', {}, _('Wi-Fi клиентов')), E('b', {}, [ t('wifiMini') ]) ]),
			E('div', {}, [ E('small', {}, _('Интернет')), E('b', {}, [ t('wanMini') ]) ]),
			E('button', { type: 'button', class: 'nfm-btn nfm-netgo', click: () => { S.tab = 'net'; refresh(); } }, _('Подробнее во вкладке «Сеть» →')) ]);
		T.netIface = E('span');

		/* Self-monitoring uses the existing full statistics sample and theme charts. */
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
			E('summary', { style: 'cursor:pointer' }, selfText('Мониторинг Nightfall', 'Nightfall monitoring')),
			E('div', { class: 'nfm-grid nfm-g4', style: 'margin-top:12px' }, [
				metric(selfCPU, _('Процессор'), E('div', { class: 'nfm-v' }, selfCpuValue), E('div', { class: 'nfm-s' }, selfText('Доля всех ядер', 'Share of all cores'))),
				metric(selfRAM, _('Память'), E('div', { class: 'nfm-v' }, selfRamValue), E('div', { class: 'nfm-s' }, 'RSS')),
				E('section', { class: 'nfm-card' }, [ E('div', { class: 'nfm-k' }, selfText('Процессы Nightfall', 'Nightfall processes')), E('div', { class: 'nfm-v' }, selfCount) ]),
				E('section', { class: 'nfm-card' }, [ E('div', { class: 'nfm-k' }, selfText('Хранилище истории', 'History storage')), selfStorage ])
			]),
			E('div', { class: 'nfm-grid nfm-g21' }, [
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

		function renderSelf(d) {
			const m = S.selfMonitor, x = m && m.current;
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
				const end = now, keep = m.times.map((t, i) => t >= end - 300 ? i : -1).filter(i => i >= 0);
				const times = keep.map(i => m.times[i]), cpu = keep.map(i => m.cpu[i]), mem = keep.map(i => m.mem[i]);
				const maxCpu = Math.min(100, Math.max(1, Math.ceil(Math.max(0, ...cpu.filter(Number.isFinite)))));
				const maxMem = Math.max(5, Math.ceil(Math.max(0, ...mem.filter(Number.isFinite)) / 5) * 5);
				selfChart.update(times, { cpu, mem }, { left: maxCpu, right: maxMem }, { end });
			}
		}

		const overview = E('div', {}, [
			verdictBox, detailsWrap, cardsRow,
			E('div', { class: 'nfm-grid nfm-g21' }, [
				card([ _('Последние 5 минут'), E('span', { class: 'nfm-spacer' }),
					E('span', { class: 'nfm-legend' }, [ legendDot('c-cpu', _('Процессор')), legendDot('c-mem', _('Память')), fanLegend, legendDot('c-temp', _('Температура, °C')) ]) ], mainChart.el),
				card(_('Сейчас больше всех'), top3Box)
			]),
			selfCard,
			card(_('Сеть сейчас'), netLine),
			actions
		]);

		/* ---------- quick actions ---------- */
		function runChecked(fn) {
			return Promise.resolve().then(fn).then(res => {
				if (res && typeof res.code === 'number' && res.code !== 0)
					throw new Error((res.stderr || '').trim() || _('код возврата %s').format(res.code));
				return res;
			});
		}

		function confirmRun(title, text, fn, busy, reboot) {
			ui.showModal(title, [
				E('p', {}, text),
				E('div', { class: 'button-row' }, [
					E('button', { class: 'btn', click: ui.hideModal }, _('Отмена')),
					E('button', { class: 'btn cbi-button-negative important', click: () => {
						ui.showModal(null, [ E('p', { class: 'spinning' }, busy) ]);
						runChecked(fn).then(() => {
							if (reboot) window.setTimeout(() => window.location.reload(), 60000);
							else window.setTimeout(ui.hideModal, 2500);
						}).catch(err => {
							ui.hideModal();
							ui.addNotification(null, E('p', {}, _('Не удалось выполнить: ') + (err.message || err)), 'danger');
						});
					} }, _('Выполнить'))
				])
			]);
		}

		function wakeDialog() {
			const hosts = [];
			for (const mac in hints)
				hosts.push({ mac: mac.toUpperCase(), name: hints[mac].name || (hints[mac].ipaddrs || [])[0] || mac });
			hosts.sort((a, b) => a.name.localeCompare(b.name));

			const sel = E('select', { class: 'nfm-sel', style: 'width:100%' }, [ E('option', { value: '' }, _('— выберите устройство —')) ]
				.concat(hosts.map(h => E('option', { value: h.mac }, `${h.name} (${h.mac})`))));
			const man = E('input', { type: 'text', placeholder: _('или введите MAC-адрес: AA:BB:CC:DD:EE:FF'), style: 'width:100%;margin-top:8px' });

			ui.showModal(_('Разбудить устройство'), [
				E('p', {}, _('Магический пакет будет отправлен в сеть %s. Устройство должно поддерживать Wake-on-LAN.').format(lanDev)),
				sel, man,
				E('div', { class: 'button-row' }, [
					E('button', { class: 'btn', click: ui.hideModal }, _('Отмена')),
					E('button', { class: 'btn cbi-button-positive important', click: () => {
						const mac = (man.value.trim() || sel.value).toUpperCase();
						if (!/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(mac)) {
							ui.addNotification(null, E('p', {}, _('Укажите корректный MAC-адрес.')), 'warning');
							return;
						}
						ui.hideModal();
						runChecked(() => fs.exec('/usr/bin/etherwake', [ '-b', '-i', lanDev, mac ])).then(() => {
							ui.addNotification(null, E('p', {}, _('Пакет пробуждения отправлен: %s').format(mac)), 'success');
						}).catch(err => {
							ui.addNotification(null, E('p', {}, _('Не удалось отправить пакет: ') + (err.message || err) + _('. Нужен пакет etherwake (apk add etherwake).')), 'danger');
						});
					} }, _('Разбудить'))
				])
			]);		}

		function hotInfo() {
			let n = 0, t0 = null, peak = 0;
			for (let i = S.temp.length - 1; i >= 0; i--) {
				const v = S.temp[i];
				if (v == null || v < HOT_WARN) break;
				n++; peak = Math.max(peak, v); t0 = S.times[i];
			}
			if (!n) return null;
			const dur = S.times[S.times.length - 1] - t0;
			return dur >= HOT_SECONDS ? { temp: S.temp[S.temp.length - 1], dur, crit: peak >= HOT_CRIT } : null;
		}

		function tempAlertOn() {
			return !!(S.alerts && (S.alerts.active || []).some(a => a[0] === 'temp' || a[0] === 'tempc'));
		}

		function renderAlerts() {
			const a = S.alerts && S.alerts.active || [];
			let dismissed = {};
			try { dismissed = JSON.parse(window.localStorage.getItem('nfm_alerts_dismissed') || '{}') || {}; } catch (e) {}
			const visible = a.filter(x => {
				const key = String(x && x[0] || 'unknown') + ':' + String(x && x[1] || 0);
				return !dismissed[key];
			});
			alertsBox.toggleAttribute('hidden', !visible.length);
			alertsBox.replaceChildren(...visible.map(x => {
				const key = String(x && x[0] || 'unknown') + ':' + String(x && x[1] || 0);
				const title = String(x && x[3] != null && x[3] !== '' ? x[3] : _('Предупреждение без описания'));
				return E('div', { class: 'nfm-alert' + (x[2] === 'crit' ? ' crit' : '') }, [
					E('div', { class: 'nfm-alert-copy' }, [ E('b', {}, title), E('small', {}, _('с ') + (x && x[1] ? fmtTs(x[1]) : _('время неизвестно'))) ]),
					E('button', { type: 'button', class: 'nfm-alert-dismiss', title: _('Скрыть после просмотра'), click: () => {
						dismissed[key] = Date.now();
						try { window.localStorage.setItem('nfm_alerts_dismissed', JSON.stringify(dismissed)); } catch (e) {}
						renderAlerts();
					} }, _('Понятно'))
				]);
			}));

			const last = S.alerts && S.alerts.last && S.alerts.last[0];
			if (!S.alerts) T.wanMini.textContent = S.alerts === false ? _('история не собирается') : '–';
			else if (!last || S.alerts.now - last[0] > 90) T.wanMini.textContent = _('нет данных');
			else T.wanMini.textContent = (last[7] >= 0 ? nf0.format(last[7]) + _(' мс') : _('нет ответа')) + (last[6] >= 0 ? _(' · шлюз ') + nf0.format(last[6]) + _(' мс') : '');
			if (last && S.alerts && S.alerts.now - last[0] <= 90) {
				rNet.set(last[7] >= 0 ? Math.min(100, last[7]) : 100, last[7] >= 0 ? nf0.format(last[7]) : '×');
				T.netMain.textContent = last[7] >= 0 ? _('есть') : _('нет ответа');
				T.netSub.textContent = last[6] >= 0 ? _('шлюз ') + nf0.format(last[6]) + _(' мс') : _('пинг до 1.1.1.1');
			} else { rNet.set(0, '–'); T.netMain.textContent = S.alerts === false ? _('не собирается') : _('нет данных'); T.netSub.textContent = _('нужен сборщик'); }
			updVerdict();
		}

		function renderTop3() {
			const list = (title, rows) => E('div', {}, [ E('div', { class: 'nfm-k', style: 'margin:0 0 4px' }, title) ].concat(rows.length ? rows.map(x => E('div', { class: 'nfm-host' }, [ E('span', {}, x[0]), E('b', {}, x[1]) ])) : [ E('div', { class: 'nfm-empty' }, _('Пока пусто')) ]));
			const progs = S.full ? groupedProcs().sort((a, b) => b.rss - a.rss).slice(0, 3).map(e => [ e.label, fmtMB(e.rss) ]) : [];
			const dv = S.devs && S.devs.day ? sumMonitorDeviceDailyTraffic(S.devs.day, hints, S.devs.neigh, S.wifi, routerIps, S.devs.leases).slice(0, 3) : [];
			const identityMap = monitorBuildIpMacMap(hints, S.devs && S.devs.neigh, S.wifi, S.devs && S.devs.leases);
			const nm = ip => {
				const mac = identityMap[normalizeMonitorIp(ip)];
				const h = mac ? hints[mac] || hints[mac.toLowerCase()] || {} : {};
				return names[ip] || h.name || ip;
			};
			top3Box.replaceChildren(list(_('Программы по памяти'), progs), E('div', { style: 'height:12px' }), list(_('Устройства по трафику сегодня'), dv.map(x => [ x.mac ? (names[x.ip] || (hints[x.mac] || hints[x.mac.toLowerCase()] || {}).name || x.ip) : nm(x.ip), fmtBytes(x.total) ])));
		}

		function seriesMax() {
			let m = 0;
			for (const v of S.temp) if (v != null && v > m) m = v;
			return { left: 100, right: m > 90 ? Math.ceil(m / 20) * 20 : 100 };
		}

		function renderMetrics(d) {
			/* cards */
			const cn = d.cpu.length - 1;
			const c = S.cpuNow;
			rCpu.set(c ? c.pct : 0, c ? nf0.format(c.pct) + '%' : '–');
			T.cpuCores.textContent = _('%s %s').format(cn, cn === 1 ? _('ядро') : (cn < 5 ? _('ядра') : _('ядер')));
			T.cpuLoad.textContent = _('нагрузка ') + d.load.map(v => nf2.format(v)).join(' · ');

			const fan = pickFan(d.fans);
			fanLegend.hidden = !fan;
			if (fan && fanLegend.lastChild)
				fanLegend.lastChild.nodeValue = ' ' + FAN_LABEL + ': ' + nf0.format(fan.percent) + '% (' + nf0.format(fan.pwm) + '/' + nf0.format(fan.max) + ')';

			const tp = S.temps;
			if (tp.main != null) {
				const cls = tp.main >= 85 ? 'hot' : tp.main >= 70 ? 'warn' : '';
				rTemp.set(tp.main, nf0.format(tp.main) + '°');
				rTemp.el.querySelector('.nfm-ring-fg').setAttribute('class', 'nfm-ring-fg c-temp ' + cls);
				T.tempMain.textContent = _('процессор ') + fmtTemp(tp.main);
				T.tempSub.textContent = tp.wifi.length ? 'Wi-Fi ' + tp.wifi.map(v => nf0.format(v) + '°').join(' / ') : _('датчики Wi-Fi не найдены');
			} else {
				rTemp.set(0, '–');
				T.tempMain.textContent = _('нет датчика');
				T.tempSub.textContent = _('система не сообщает температуру');
			}

			const m = d.mem, used = m.total - m.avail;
			rMem.set(100 * used / m.total, nf0.format(100 * used / m.total) + '%');
			T.memMain.textContent = _('%s из %s').format(fmtMB(used), fmtMB(m.total));
			T.memSub.textContent = _('кеш %s · /tmp %s').format(fmtMB(m.cached + m.buffers), d.tmp ? fmtMB(d.tmp[1]) : '–');

			/* charts */
			const dataMain = { cpu: S.cpu, mem: S.mem, temp: S.temp, fan: S.fan };
			mainChart.update(S.times, dataMain, seriesMax());
			if (S.tab === 'overview') renderSelf(d);
		}

		function renderNetworkSummary({ ifn, h, hm, dr, ur }) {
			const d = S.last;
			T.netIface.textContent = ifn || '–';
			netMini.update(S.times, h, { left: hm });
			sparkDown.update(S.times, h.rx, hm); sparkUp.update(S.times, h.tx, hm);
			T.dlN.textContent = dr[0]; T.dlU.textContent = dr[1]; T.ulN.textContent = ur[0]; T.ulU.textContent = ur[1];
			T.ctMini.textContent = _('%s%s').format(nf0.format(d.ct[0]), d.ct[1] ? _(' из ') + nf0.format(d.ct[1]) : '');
			if (S.tab === 'overview') renderTop3();
			updVerdict();
		}

		function renderHot() {
			/* overheating banner */
			const hot = hotInfo();
			hotBox.toggleAttribute('hidden', !hot || tempAlertOn());
			if (hot) {
				hotBox.classList.toggle('danger', hot.crit);
				hotBox.classList.toggle('warning', !hot.crit);
				hotBox.firstChild.textContent = hot.crit ? _('Критический перегрев процессора') : _('Процессор перегрет');
				hotBox.lastChild.textContent = _('Температура %s держится выше %s °C уже более %s мин. Проверьте вентиляцию и не накрывайте роутер.').format(fmtTemp(hot.temp), HOT_WARN, Math.max(1, Math.round(hot.dur / 60)));
			}
		}

		return { overview, renderMetrics, renderNetworkSummary, renderAlerts, renderHot };
	}
});
