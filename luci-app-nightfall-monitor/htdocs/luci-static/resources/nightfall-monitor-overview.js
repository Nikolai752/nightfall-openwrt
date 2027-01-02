'use strict';
'require baseclass';

const HOT_WARN = 80, HOT_CRIT = 90, HOT_SECONDS = 60;

return baseclass.extend({
	build({ S, T, t, card, legendDot, Charts,
		SVG, Format, Traffic, fs, ui, hints,
		names, routerIps, lanDev, callReboot, copyDiag, updateNow, checkInternet, groupedProcs,
		pickFan, refresh, fmtTs, selfPanel }) {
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

		const act = (key, cls, path, label, fn) => {
			const icon = SVG('svg', { viewBox: '0 0 24 24' });
			icon.innerHTML = path;
			return E('button', { type: 'button', class: 'nfm-act ' + cls, 'data-nfm-action':key, click: () => { if (panel.open) panel.close(); fn(); } }, [ icon, label ]);
		};

		const commands = {
			wifi: () => act('wifi', '', '<path d="M5 13a10 10 0 0 1 14 0M8.5 16.5a5 5 0 0 1 7 0"/><circle cx="12" cy="20" r=".8"/>', _('Перезапустить Wi-Fi'), () => confirmRun(
				_('Перезапустить Wi-Fi?'), _('Беспроводные клиенты ненадолго отключатся.'), () => fs.exec('/sbin/wifi', [ 'reload' ]), _('Wi-Fi перезапускается…'))),
			net: () => act('net', '', '<path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3"/><path d="M18 3v4h-4M6 21v-4h4"/>', _('Перезапустить сеть'), () => confirmRun(
				_('Перезапустить сеть?'), _('Все соединения, включая эту страницу, на время прервутся.'), () => fs.exec('/etc/init.d/network', [ 'restart' ]), _('Сеть перезапускается…'))),
			wake: () => act('wake', '', '<path d="M12 3v8"/><path d="M6.5 6.5a8 8 0 1 0 11 0"/>', _('Разбудить устройство'), () => wakeDialog()),
			copy: () => act('copy', '', '<path d="M9 4h6v3H9z"/><path d="M7 5.5H5.5v14h13v-14H17"/><path d="M9 12h6M9 15.5h4"/>', _('Скопировать диагностику'), () => copyDiag()),
			reboot: () => act('reboot', 'danger', '<path d="M12 3v9"/><path d="M7 7a7.5 7.5 0 1 0 10 0"/>', _('Перезагрузить роутер'), () => confirmRun(
				_('Перезагрузить роутер?'), _('Роутер будет недоступен около минуты.'), () => callReboot(), _('Роутер перезагружается… страница обновится сама.'), true)),
			update: () => act('update', '', '<path d="M4 12a8 8 0 1 1 2 5M4 5v7h7"/>', _('Обновить данные'), updateNow),
			check: () => act('check', '', '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3q-8 9 0 18M12 3q8 9 0 18"/>', _('Проверить интернет'), checkInternet),
			save: () => act('save', '', '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>', _('Скачать отчёт'), () => copyDiag(true))
		};
		const title = _('Быстрые действия');
		const groups=[['update','check','wake'],['copy','save'],['wifi','net','reboot']], actionNodes={};groups.flat().forEach(k=>{actionNodes[k]=commands[k]();});
		const separators=[E('hr'),E('hr')];
		const panel = E('dialog', { class: 'nfm-quick', 'aria-label': title }, [
			E('div', { class: 'nfm-quick-head' }, [ E('strong', {}, title),
				E('button', { type: 'button', class: 'nfm-btn nfm-quick-close', 'aria-label': _('Закрыть'), click: () => panel.close() }, '×') ]),
			actionNodes.update, actionNodes.check, actionNodes.wake,
			separators[0], actionNodes.copy, actionNodes.save,
			separators[1], actionNodes.wifi, actionNodes.net, actionNodes.reboot
		]);
		let quickSig='false|'+groups.flat().join(',')+'|';function syncActions(){const p=window.Nightfall?.prefs?.()||{},on=p.ovMonitorCustomize===true,order=on?String(p.ovMonitorOrder||'').split(','):groups.flat(),hidden=on?String(p.ovMonitorHidden||'').split(','):[],out=[];groups.forEach(g=>{const keys=order.filter(k=>g.includes(k)&&!hidden.includes(k));if(keys.length){if(out.length)out.push(separators[out.includes(separators[0])?1:0]);out.push(...keys.map(k=>actionNodes[k]));}});const sig=String(on)+'|'+order.join(',')+'|'+hidden.join(',');if(sig===quickSig)return;quickSig=sig;if(!out.length)out.push(E('p',{class:'nf-monitor-quick-empty'},_('Действия скрыты в персонализации.')));while(panel.children.length>1)panel.lastElementChild.remove();out.forEach(x=>panel.append(x));}
		const bolt = SVG('svg', { viewBox: '0 0 24 24', width: 16, height: 16, 'aria-hidden': 'true' });
		bolt.innerHTML = '<path fill="currentColor" d="M14 1 3 14h7l-1 9L21 9h-8z"/>';
		const trigger = E('button', { type: 'button', class: 'nfm-btn nfm-quick-trigger', 'aria-haspopup': 'dialog',
			click: () => {syncActions();panel.showModal();} }, [ bolt, _('Действия') ]);
		function shortcuts(tab, ...keys) {
			tab.prepend(E('div', { class: 'nfm-shortcuts' }, keys.map(k => commands[k]())));
		}

		/* ---- строка-вывод «Обзора»: одно слово вместо россыпи предупреждений ---- */
		const vdTitle = E('b', {}, _('Загружаю…')), vdSub = E('small', {}), vdMore = E('button', { type: 'button', class: 'nfm-linkish nfm-verdict-toggle', hidden: '', 'aria-expanded':'false' }, _('Подробности ▾').replace(/\s*▾\s*$/,''));
		const verdictBox = E('div', { class: 'nfm-verdict' }, [ E('i', { class: 'nfm-vd' }), E('div', { class: 'nfm-vd-t' }, [ vdTitle, vdSub ]), vdMore ]);
		const detailsWrap = E('div', { hidden: '' }, [ alertsBox, hotBox ]);
		vdMore.addEventListener('click', () => { const on = detailsWrap.hasAttribute('hidden'); detailsWrap.toggleAttribute('hidden', !on); vdMore.setAttribute('aria-expanded',String(on)); vdMore.textContent = on ? _('Скрыть ▴').replace(/\s*▴\s*$/,'') : _('Подробности ▾').replace(/\s*▾\s*$/,''); });
		function updVerdict() {
			const hot = !hotBox.hasAttribute('hidden');
			const al = ((S.alerts && S.alerts.active) || []).filter(x => x && (!hot || (x[0] !== 'temp' && x[0] !== 'tempc')));
			const crit = hot || al.some(x => x[2] === 'crit');
			const n = al.length + (hot ? 1 : 0);
			verdictBox.className = 'nfm-verdict ' + (crit ? 'bad' : n ? 'warn' : 'ok');
			vdTitle.textContent = crit ? _('Требует внимания') : n ? _('Есть замечания') : _('Всё в порядке');
			const tm = S.temps && S.temps.main != null ? _('температура ') + nf0.format(S.temps.main) + ' °C' : '', net = (T.wanMini && T.wanMini.textContent) || '';
			vdSub.textContent = n ? (hot ? _('Процессор перегрет') : String(al[0][3] || _('Предупреждение без описания'))) + (n > 1 ? _(' · и ещё ') + (n - 1) : '') : [ tm, net && net !== '–' ? _('интернет: ') + net : '' ].filter(Boolean).join(' · ');
			const hasDetails = hot || !alertsBox.hasAttribute('hidden');
			vdMore.toggleAttribute('hidden', !hasDetails);
			if (!hasDetails) { detailsWrap.setAttribute('hidden', ''); vdMore.setAttribute('aria-expanded','false'); vdMore.textContent = _('Подробности ▾').replace(/\s*▾\s*$/,''); }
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

		const overview = E('div', {}, [
			verdictBox, detailsWrap, cardsRow,
			E('div', { class: 'nfm-grid nfm-g21' }, [
				card([ _('Последние 5 минут'), E('span', { class: 'nfm-spacer' }),
					E('span', { class: 'nfm-legend' }, [ legendDot('c-cpu', _('Процессор')), legendDot('c-mem', _('Память')), fanLegend, legendDot('c-temp', _('Температура, °C')) ]) ], mainChart.el),
				card(_('Сейчас больше всех'), top3Box)
			]),
			selfPanel.el,
			card(_('Сеть сейчас'), netLine)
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

			const sel = E('select', { class: 'nfm-sel', id:'nfm-wake-device', 'aria-label':_('Устройство'), style: 'width:100%' }, [ E('option', { value: '' }, _('— выберите устройство —')) ]
				.concat(hosts.map(h => E('option', { value: h.mac }, `${h.name} (${h.mac})`))));
			const man = E('input', { type: 'text', id:'nfm-wake-mac', 'aria-label':_('MAC-адрес'), placeholder: document.documentElement.dataset.nfMaterial === 'on' ? 'AA:BB:CC:DD:EE:FF' : _('или введите MAC-адрес: AA:BB:CC:DD:EE:FF'), style: 'width:100%;margin-top:8px' });

			ui.showModal(_('Разбудить устройство'), [
				E('p', {}, _('Магический пакет будет отправлен в сеть %s. Устройство должно поддерживать Wake-on-LAN.').format(lanDev)),
				E('label',{class:'nf-md-wake-label',for:'nfm-wake-device'},_('Устройство')), sel, E('label',{class:'nf-md-wake-label',for:'nfm-wake-mac'},_('MAC-адрес')), man,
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
					E('div', { class: 'nfm-alert-copy' }, [ E('b', {}, [ title ]), E('small', {}, _('с ') + (x && x[1] ? fmtTs(x[1]) : _('время неизвестно'))) ]),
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
			if (S.tab === 'overview') selfPanel.render(d);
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

		return { trigger, panel, shortcuts, overview, renderMetrics, renderNetworkSummary, renderAlerts, renderHot };
	}
});
