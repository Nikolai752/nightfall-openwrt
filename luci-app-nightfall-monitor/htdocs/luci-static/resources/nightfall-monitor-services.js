'use strict';
'require baseclass';

const SVC_INFO = { dnsmasq: _('DNS и DHCP'), dropbear: _('SSH-доступ'), uhttpd: _('Веб-сервер LuCI'), rpcd: _('API панели'), firewall: _('Файрвол'), network: _('Сетевые интерфейсы'),
	odhcpd: _('DHCPv6 и RA'), sysntpd: _('Синхронизация времени'), ttyd: _('Веб-терминал'), 'https-dns-proxy': _('DNS поверх HTTPS'), 'nightfall-collector': _('Сборщик истории монитора'),
	log: _('Системный журнал'), cron: _('Планировщик задач'), ubus: _('Шина ubus'), irqbalance: _('Распределение прерываний'), wpad: 'Wi-Fi (hostapd/wpa_supplicant)', hostapd: _('Wi-Fi точка доступа') };
const SVC_PROTECTED = [ 'network', 'uhttpd', 'rpcd', 'dropbear', 'firewall', 'dnsmasq', 'odhcpd', 'log', 'ubus', 'boot', 'system', 'done', 'sysfixtime', 'wpad' ];

return baseclass.extend({
	build({ S, card, ui, fs, callInitAction, tick }) {
		const svcFilter = E('input', { class: 'nfm-in', type: 'search', placeholder: _('Найти службу…'), input: () => renderServices() });
		const svcBox = E('div');
		const svcMore = E('div');
		// Keep the native disclosure node across polls and filter changes.
		const scriptsTitle = E('span', { class: 'nfm-disclosure-title' });
		const scriptsRows = E('div', { style: 'margin-top:8px' });
		const scriptsDetails = E('details', { class: 'nfm-card nfm-svc-scripts' }, [
			E('summary', { class: 'nfm-disclosure-summary' }, [
				E('span', { class: 'nfm-disclosure-chevron', 'aria-hidden': 'true' }), scriptsTitle
			]), scriptsRows
		]);
		const svcs = E('div', { hidden: true }, [
			E('div', { class: 'nfm-grid' }, [ card([ _('Состояние служб'), E('span', { class: 'nfm-spacer' }), svcFilter ], E('div', {}, [ svcBox,
				E('div', { class: 'nfm-note-s', style: 'margin-top:10px' }, _('Красным отмечены службы, которые включены в автозапуск, но сейчас не работают. Ключевые службы (сеть, веб-сервер, SSH, файрвол) нельзя остановить отсюда, чтобы не потерять доступ.')) ])) ]),
			E('div', { class: 'nfm-grid' }, [ svcMore ])
		]);

		/* ---------- состояние служб ---------- */
		function svcLog(name) {
			const body = E('div', { class: 'nfm-evlist', style: 'max-height:55vh;overflow:auto;min-width:min(520px,80vw)' }, E('div', { class: 'nfm-empty' }, _('Читаю журнал…')));
			ui.showModal(_('Журнал: ') + name, [ body, E('div', { class: 'button-row' }, [ E('button', { class: 'btn', click: ui.hideModal }, _('Закрыть')) ]) ]);
			fs.exec('/usr/libexec/nightfall-log', [ 'read', '1500' ]).then(r => {
				let j = null; try { j = JSON.parse(r.stdout); } catch (e) { /* ignore */ }
				const rows = j && j.rows ? j.rows.filter(x => x[2] === name || (x[2] || '').indexOf(name) === 0).slice(-80).reverse() : [];
				body.replaceChildren(...(rows.length ? rows.map(x => E('div', { class: 'nfm-ev-i ' + (/err|crit|alert|emerg/.test(x[1]) ? 'crit' : /warn/.test(x[1]) ? 'warn' : 'info') }, [ E('i'), E('time', {}, x[0]), E('span', {}, x[3]) ])) : [ E('div', { class: 'nfm-empty' }, _('В журнале роутера записей этой службы нет.')) ]));
			}).catch(() => body.replaceChildren(E('div', { class: 'nfm-empty' }, _('Не удалось прочитать журнал.'))));
		}

		function svcAction(name, action, label, danger) {
			const run = () => {
				ui.showModal(null, [ E('p', { class: 'spinning' }, label + '…') ]);
				callInitAction(name, action).then(() => window.setTimeout(() => { ui.hideModal(); S.at.svc = 0; tick(); }, 1500))
					.catch(err => { ui.hideModal(); ui.addNotification(null, E('p', {}, _('Не удалось (%s: %s): ').format(name, action) + (err.message || err)), 'danger'); });
			};
			if (!danger) return run();
			ui.showModal(`${label}?`, [ E('p', {}, _('Служба «%s» важна для работы роутера. Соединение с панелью может прерваться на несколько секунд.').format(name)),
				E('div', { class: 'button-row' }, [ E('button', { class: 'btn', click: ui.hideModal }, _('Отмена')), E('button', { class: 'btn cbi-button-negative important', click: () => { ui.hideModal(); run(); } }, _('Выполнить')) ]) ]);
		}

		function renderServices() {
			const sv = S.svc;
			if (!sv || !sv.init) { svcBox.replaceChildren(E('div', { class: 'nfm-empty' }, sv ? _('Список служб недоступен: нет прав или не поддерживается этой версией LuCI.') : _('Загружаю…'))); svcMore.replaceChildren(); return; }
			const q = (svcFilter.value || '').trim().toLowerCase();
			const run = sv.run || {};			const all = Object.keys(sv.init).map(n => {
				const inst = run[n] && run[n].instances ? Object.values(run[n].instances) : null;
				const known = !!run[n];
				const up = !!(inst && inst.some(i => i.running));
				return { n, en: !!sv.init[n].enabled, known, up, idx: sv.init[n].index };
			}).filter(x => !q || x.n.toLowerCase().includes(q) || (SVC_INFO[x.n] || '').toLowerCase().includes(q));
			const bad = x => x.en && x.known && !x.up;
			const proc = all.filter(x => x.known).sort((a, b) => (bad(b) - bad(a)) || (b.up - a.up) || a.n.localeCompare(b.n));
			const other = all.filter(x => !x.known).sort((a, b) => (b.en - a.en) || a.n.localeCompare(b.n));

			const row = x => {
				const prot = SVC_PROTECTED.includes(x.n);
				const st = x.known ? (x.up ? 'run' : (bad(x) ? 'bad' : 'off')) : 'off';
				const state = x.known ? (x.up ? _('работает') : (x.en ? _('не работает, хотя включена') : _('остановлена'))) : (x.en ? _('включена при загрузке') : _('выключена'));
				return E('div', { class: 'nfm-svc ' + st }, [ E('i', { class: 'st' }),
					E('div', {}, [ E('div', { class: 'nm' }, x.n), E('div', { class: 'ds' }, [ SVC_INFO[x.n] ? SVC_INFO[x.n] + ' · ' : '', state, x.known && x.en ? _(' · автозапуск включён') : (x.known ? _(' · автозапуск выключен') : '') ]) ]),
					E('div', { class: 'ac' }, [
						E('button', { class: 'nfm-mini', title: _('Последние записи журнала роутера по этой службе'), click: () => svcLog(x.n) }, _('Журнал')),
						E('button', { class: 'nfm-mini', click: () => svcAction(x.n, 'restart', _('Перезапустить ') + x.n, prot) }, _('Перезапустить')),
						x.up ? E('button', { class: 'nfm-mini', disabled: prot, title: prot ? _('Ключевая служба: остановка отсюда отключена') : '', click: () => svcAction(x.n, 'stop', _('Остановить ') + x.n) }, _('Остановить'))
							: E('button', { class: 'nfm-mini', click: () => svcAction(x.n, 'start', _('Запустить ') + x.n) }, _('Запустить')),
						E('button', { class: 'nfm-mini', disabled: prot && x.en, title: prot && x.en ? _('Ключевая служба: автозапуск менять нельзя') : '', click: () => svcAction(x.n, x.en ? 'disable' : 'enable', (x.en ? _('Отключить автозапуск ') : _('Включить автозапуск ')) + x.n) }, x.en ? _('Автозапуск: вкл') : _('Автозапуск: выкл')) ]) ]);
			};
			svcBox.replaceChildren(...(proc.length ? proc.map(row) : [ E('div', { class: 'nfm-empty' }, q ? _('Ничего не найдено') : _('Работающих служб не найдено')) ]));
			if (other.length) {
				scriptsTitle.textContent = _('Скрипты без отдельного процесса (%s)').format(other.length);
				scriptsRows.replaceChildren(...other.map(row));
				if (scriptsDetails.parentNode !== svcMore) svcMore.replaceChildren(scriptsDetails);
			} else {
				svcMore.replaceChildren();
			}
		}

		return { svcs, renderServices };
	}
});
