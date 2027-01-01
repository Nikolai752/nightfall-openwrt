'use strict';
'require baseclass';

return baseclass.extend({
	build({ S, card, Traffic, Format, hints, names,
		callHistory, routerIps }) {
		const { monitorBuildIpMacMap, normalizeMonitorIp, sumMonitorAppTraffic, trafficBytes, appTrafficDisplayName, sumMonitorDestinationTraffic } = Traffic;

		const { NF_LOC, nf1, fmtBytes } = Format;

		const appTrafficBody = E('div', { class: 'nfm-app-traffic' }, E('div', { class: 'nfm-empty' }, _('Собираю статистику приложений…')));
		const appPeriod = E('select', { class: 'nfm-sel', 'aria-label': _('Период статистики приложений'), change: ev => { S.appPeriod = ev.target.value; renderAppTraffic(); } }, [
			E('option', { value: 'day' }, _('Сегодня')), E('option', { value: '7' }, _('7 дней')), E('option', { value: '30' }, _('30 дней'))
		]);
		const appDevice = E('select', { class: 'nfm-sel', 'aria-label': _('Устройство для статистики приложений'), change: ev => { S.appDevice = ev.target.value; renderAppTraffic(); } }, E('option', { value: '' }, _('Все устройства')));
		// Keep toolbar/controls connected during archive and live refreshes:
		// the native select (or its open Nightfall listbox) must retain focus.
		const appToolbar = E('div', { class: 'nfm-app-toolbar' }, [ appPeriod, appDevice ]);
		let appRenderedData = null, appRenderedPeriod = null, appRenderedDevice = null;

		// The archive changes at rollover. Share it across device selections and
		// live updates, and ignore late responses after a period/day change.
		let archive;
		function destinationData(d, days) {
			if (days === 1 || Array.isArray(d.iphist)) return d;
			const day = String(d.today || '');
			if (!/^\d{8}$/.test(day)) return false;
			const date = new Date(Date.UTC(+day.slice(0, 4), +day.slice(4, 6) - 1, +day.slice(6) - days + 1));
			const since = date.toISOString().slice(0, 10).replace(/-/g, '');
			if (!archive || archive.day !== day || archive.since > since || performance.now() >= archive.until) {
				const request = archive = { day, since, until: Infinity };
				callHistory([ 'apps', 'archive', since ]).then(result => {
					if (archive !== request) return;
					request.rows = result && result.today === day && Array.isArray(result.iphist) ? result.iphist : false;
					request.until = performance.now() + (request.rows ? 300000 : 30000);
					invalidateAppTraffic();
					if (S.tab === 'apps') renderAppTraffic();
				});
			}
			return archive.rows ? { ...d, iphist: archive.rows } : archive.rows;
		}

		function invalidateAppTraffic() {
			appRenderedData = null;
		}

		function renderAppTraffic() {
			const d = S.appTraffic;
			if (d === undefined) { appTrafficBody.replaceChildren(E('div', { class: 'nfm-empty' }, _('Загружаю статистику приложений…'))); return; }
			if (!d || typeof d.enabled === 'undefined') { appTrafficBody.replaceChildren(E('div', { class: 'nfm-empty' }, _('Не удалось получить статистику. Проверьте, что сборщик Nightfall запущен.'))); return; }
			if (d.lite) { appTrafficBody.replaceChildren(E('div', { class: 'nfm-empty' }, [ E('b', {}, _('Учёт приложений недоступен в режиме Lite')), E('span', {}, _('Для экономии ресурсов режим Lite отключает DNS-журнал и разбор трафика по приложениям. Переключите монитор в режим «Мощный», если роутер справляется с нагрузкой.')) ])); return; }
			if (!d.enabled) { appTrafficBody.replaceChildren(E('div', { class: 'nfm-empty' }, [ E('b', {}, _('Учёт трафика по приложениям выключен')), E('span', {}, _('Включите его в настройках монитора: История → Настройки → «Учёт трафика по приложениям». После включения потребуется время, чтобы накопить DNS-сопоставления.')) ])); return; }
			if (d === appRenderedData && S.appPeriod === appRenderedPeriod && S.appDevice === appRenderedDevice) return;
			const periodDays = S.appPeriod === '30' ? 30 : S.appPeriod === '7' ? 7 : 1;
			const ips = Array.from(new Set([ ...(d.day || []).map(r => r[0]), ...(d.hist || []).map(r => r[1]) ])).filter(Boolean).sort();
			/* Группировка адресов использует тот же resolver, что трафик устройств,
			 * дневной отчёт и карточки. Неоднозначные DHCP/ARP записи не склеиваются. */
			const ipMac = monitorBuildIpMacMap(hints, S.devs && S.devs.neigh, S.wifi, S.devs && S.devs.leases);
			const deviceGroups = {};
			for (const addr of ips) {
				const macValue = ipMac[normalizeMonitorIp(addr)] || '';
				const hint = macValue ? hints[macValue] || hints[macValue.toLowerCase()] || {} : {};
				const knownIps = new Set((hint.ipaddrs || []).concat(hint.ip6addrs || []).map(normalizeMonitorIp));
				/* Для одиночного IP сохраняем старый value select: это совместимо
				 * с сохранённым выбором и существующими сценариями LuCI. */
				const key = macValue && knownIps.size > 1 ? 'mac:' + macValue : addr;
				const group = deviceGroups[key] || (deviceGroups[key] = { key, mac: macValue, ips: new Set(), label: '' });
				group.ips.add(normalizeMonitorIp(addr));
				group.label = hint.name || names[addr] || group.label || addr;
			}
			const options = Object.values(deviceGroups).sort((a, b) => a.label.localeCompare(b.label, NF_LOC));
			if (!options.some(group => group.key === S.appDevice)) {
				const legacy = options.find(group => group.ips.has(normalizeMonitorIp(S.appDevice || '')));
				S.appDevice = legacy ? legacy.key : '';
			}
			const deviceOptions = [['', _('Все устройства')], ...options.map(group =>
				[group.key, group.label + (group.ips.size > 1 ? ' · ' + group.ips.size + _(' адреса') : ' · ' + Array.from(group.ips)[0])]
			)];
			if (appDevice.options.length !== deviceOptions.length || deviceOptions.some(([value, label], i) => appDevice.options[i].value !== value || appDevice.options[i].textContent !== label))
				appDevice.replaceChildren(...deviceOptions.map(([value, label]) => E('option', { value }, label)));
			appDevice.value = S.appDevice;
			appPeriod.value = S.appPeriod;
			appRenderedData = d; appRenderedPeriod = S.appPeriod; appRenderedDevice = S.appDevice;
			const selectedGroup = options.find(group => group.key === S.appDevice);
			const result = sumMonitorAppTraffic(d, periodDays, selectedGroup ? selectedGroup.ips : '');
			const total = result.total, fmtShare = n => total ? nf1.format(n / total * 100) + '%' : '0%';
			const summary = E('div', { class: 'nfm-tiles t4 nfm-app-summary' }, [
				[ _('Всего трафика'), total, 'c-cpu' ], [ 'VPN', result.routes.VPN, 'c-mem' ], [ _('Напрямую'), result.routes.Direct, 'c-temp' ], [ _('Неизвестный маршрут'), result.routes.Unknown, 'gx' ]
			].map(x => E('div', { class: 'nfm-tile' }, [ x[0], E('b', {}, fmtBytes(x[1])), E('small', { class: 'nfm-note-s' }, fmtShare(x[1])) ])));
			let coverageNote = null;
			if (periodDays === 1 && !selectedGroup && S.devs && Array.isArray(S.devs.day)) {
				routerIps.learn(S.devs.info);
				const deviceTotal = S.devs.day.reduce((sum, row) => routerIps.has(row[0]) ? sum : sum + trafficBytes(row[1]) + trafficBytes(row[2]), 0);
				const gap = deviceTotal - total;
				if (Math.abs(gap) > Math.max(100e6, deviceTotal * 0.05)) {
					const message = gap > 0
						? _('По устройствам: %s; в разбивке по приложениям: %s — на %s меньше. Если учёт приложений включили в течение дня, предшествующий трафик не попадает в эту разбивку.').format(fmtBytes(deviceTotal), fmtBytes(total), fmtBytes(gap))
						: _('В разбивке по приложениям на %s больше, чем по устройствам (%s). Проверьте, что сравниваются одни и те же сутки и периоды сбора.').format(fmtBytes(-gap), fmtBytes(deviceTotal));
					coverageNote = E('div', { class: 'nfm-note-s', style: 'margin-top:8px' }, message);
				}
			}
			const openCategories = new Set(Array.from(appTrafficBody.querySelectorAll('.nfm-app-category[open]')).map(el => el.getAttribute('data-category')));
			const appPalette = [ 'var(--c-cpu)', 'var(--c-mem)', 'var(--c-temp)', 'var(--c-down)', 'var(--c-up)', 'var(--c-flash)', 'var(--gx)' ];
			const catRows = result.categories.map((c, i) => {
				const apps = Object.values(c.apps).sort((a, b) => b.total - a.total);
				const color = appPalette[i % appPalette.length];
				const share = total ? c.total / total * 100 : 0;
				const details = E('details', { class: 'nfm-app-category', 'data-category': c.name, style: '--nfm-app-color:' + color }, [
					E('summary', {}, [
						E('span', { class: 'nfm-app-category-icon', 'aria-hidden': 'true' }),
						E('span', { class: 'nfm-app-category-name' }, _(c.name)),
						E('span', { class: 'nfm-app-category-bar', 'aria-hidden': 'true' }, E('i', { style: 'width:' + share.toFixed(2) + '%' })),
						E('b', {}, fmtBytes(c.total)), E('small', {}, fmtShare(c.total))
					]),
					E('div', { class: 'nfm-app-category-items' }, apps.map(a => E('div', { class: 'nfm-app-item' }, [
						E('span', { class: 'nfm-app-item-name' }, appTrafficDisplayName(a.name)),
						E('span', { class: 'nfm-app-item-route' }, [ 'VPN', 'Direct', 'Unknown' ].filter(k => a.routes[k] > 0).map(k => E('small', { class: 'nfm-chip', title: (k === 'VPN' ? 'VPN' : k === 'Direct' ? _('Напрямую') : _('Неизвестный маршрут')) + ': ' + fmtBytes(a.routes[k]) }, (k === 'VPN' ? 'VPN' : k === 'Direct' ? _('Напрямую') : _('Неизв.')) + ' ' + fmtBytes(a.routes[k])))),
						E('b', {}, fmtBytes(a.total))
					])))
				]);
				details.open = openCategories.has(c.name);
				return details;
			});
			let donutOffset = 0;
			const donutStops = result.categories.map((c, i) => {
				const from = donutOffset;
				donutOffset += total ? c.total / total * 100 : 0;
				return appPalette[i % appPalette.length] + ' ' + from.toFixed(2) + '% ' + donutOffset.toFixed(2) + '%';
			});
			const donut = E('div', { class: 'nfm-app-donut', style: 'background:' + (total ? 'conic-gradient(' + donutStops.join(',') + ')' : 'var(--nfm-card2)') },
				E('div', { class: 'nfm-app-donut-center' }, [ E('b', {}, fmtBytes(total)), E('small', {}, _('Всего')) ]));
			const legendRows = result.categories.map((c, i) => E('div', { class: 'nfm-app-legend-row' }, [
				E('i', { class: 'nfm-app-legend-dot', style: '--nfm-app-color:' + appPalette[i % appPalette.length] }),
				E('span', {}, _(c.name)), E('b', {}, fmtShare(c.total)), E('small', { class: 'nfm-app-legend-size' }, fmtBytes(c.total))
			]));
			const primaryLegend = E('div', { class: 'nfm-app-legend' }, legendRows.slice(0, 6));
			const remaining = legendRows.slice(6);
			const remainingTotal = result.categories.slice(6).reduce((sum, c) => sum + c.total, 0);
			if (remaining.length) primaryLegend.appendChild(E('details', { class: 'nfm-app-legend-more' }, [
				E('summary', {}, [ E('span', {}, _('Прочие (') + remaining.length + _(' категорий)')), E('span', {}, fmtBytes(remainingTotal)) ]),
				E('div', { class: 'nfm-app-legend' }, remaining)
			]));
			const donutBox = E('div', { class: 'nfm-app-distribution' }, [ donut, primaryLegend ]);
			const top = result.apps.slice(0, 30);
			const unknown = result.apps.filter(a => a.category === 'Не определено').slice(0, 12);
			const unknownBox = E('div', { class: 'nfm-app-unknown-list' }, unknown.length ? unknown.map(a => E('div', { class: 'nfm-host' }, [
				E('span', {}, appTrafficDisplayName(a.name)),
				E('b', {}, fmtBytes(a.total)),
				E('small', {}, [ 'VPN', 'Direct', 'Unknown' ].filter(k => a.routes[k] > 0).map(k => (k === 'VPN' ? 'VPN' : k === 'Direct' ? _('Напрямую') : _('Неизв.')) + ': ' + fmtBytes(a.routes[k])).join(' · '))
			])) : [ E('div', { class: 'nfm-empty' }, _('Нераспознанных записей пока нет.')) ]);
			const destinations = destinationData(d, periodDays);
			const destinationRows = destinations ? sumMonitorDestinationTraffic(destinations, periodDays, selectedGroup ? selectedGroup.ips : '').slice(0, 15) : [];
			const destinationMessage = destinations === undefined ? _('Загружаю статистику приложений…') :
				destinations === false ? _('Не удалось обновить историю') : _('Детализация по IP пока не накоплена.');
			const destinationsBox = E('div', { class: 'nfm-app-unknown-list' }, destinationRows.length ? destinationRows.map(r => E('div', { class: 'nfm-host' }, [ E('span', {}, r.ip), E('b', {}, fmtBytes(r.total)), E('small', {}, (r.route === 'VPN' ? 'VPN' : r.route === 'Direct' ? _('Напрямую') : _('Неизв.')) + ' · ↓ ' + fmtBytes(r.down) + ' · ↑ ' + fmtBytes(r.up)) ])) : [ E('div', { class: 'nfm-empty' }, destinationMessage) ]);
			const appsBox = E('div', { class: 'nfm-app-top-list' }, top.length ? top.map(a => E('div', { class: 'nfm-host' }, [
				E('span', {}, [ appTrafficDisplayName(a.name), E('small', {}, _(a.category)) ]),
				E('b', {}, fmtBytes(a.total)),
				E('div', { class: 'nfm-bar' }, E('div', { class: 'nfm-bar-fill ' + (a.category === 'Не определено' ? 'gx' : 'c-cpu'), style: 'width:' + (a.total / Math.max(1, top[0].total) * 100).toFixed(1) + '%' }))
			])) : [ E('div', { class: 'nfm-empty' }, _('За выбранный период трафик ещё не накоплен.')) ]);
			// Keep the direct DOM hierarchy/layout unchanged while replacing only
			// the rendered data siblings, never moving a live settings control.
			if (appToolbar.parentNode !== appTrafficBody) appTrafficBody.replaceChildren(appToolbar);
			while (appToolbar.nextSibling) appToolbar.nextSibling.remove();
			appTrafficBody.append(
				summary,
				...(coverageNote ? [ coverageNote ] : []),
				E('div', { class: 'nfm-grid' }, [
					card(_('Распределение по категориям'), donutBox)
				]),
				E('div', { class: 'nfm-grid' }, [
					card(_('Трафик по категориям'), E('div', { class: 'nfm-app-categories' }, catRows.length ? catRows : [ E('div', { class: 'nfm-empty' }, _('Нет данных по категориям.')) ]))
				]),
				E('div', { class: 'nfm-grid nfm-g21' }, [
					card(_('Топ приложений и доменов'), appsBox),
					card([ _('Не распознано'), E('span', { class: 'nfm-note-s' }, unknown.length ? _('Первые 12 записей · без ложной атрибуции') : _('Проверка неизвестного трафика')) ], unknownBox)
				]),
				E('div', { class: 'nfm-grid' }, [ card([ _('Топ IP назначений'), E('span', { class: 'nfm-note-s' }, _('По устройству и выбранному периоду · без автоматического назначения приложения')) ], destinationsBox) ]),
				E('div', { class: 'nfm-note-s' }, _('Категории строятся по распознанным именам сервисов. Общие CDN, IP без DNS-имени и неоднозначные домены не приписываются приложениям. VPN / Direct / неизвестный маршрут учитываются независимо от категории.'))
			);
		}
		const appsTab = E('div', { hidden: true }, [
			E('div', { class: 'nfm-grid' }, [ card([ _('Трафик приложений'), E('span', { class: 'nfm-spacer' }), E('span', { class: 'nfm-note-s' }, _('Обновление данных раз в 30 секунд')) ], appTrafficBody) ])
		]);

		return { appsTab, renderAppTraffic, invalidateAppTraffic };
	}
});
