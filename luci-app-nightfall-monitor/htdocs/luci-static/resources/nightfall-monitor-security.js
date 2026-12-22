'use strict';
'require baseclass';

return baseclass.extend({
	build({ S, T, card, fs, SECBIN, MISSING,
		fmtSyslogDay, fmtTs }) {
		const secTiles = E('div', { class: 'nfm-tiles t4' }, [ [ 'sFail', _('неудачных входов') ], [ 'sNew', _('новых за неделю') ], [ 'sOpen', _('портов открыто для сети') ], [ 'sFw', _('пробросов из интернета') ] ]
			.map(([ k, l ]) => E('div', { class: 'nfm-tile' }, [ l, T[k] = E('b', {}, '–') ])));
		const secVerdict = E('div', { class: 'nfm-hint' }, _('Собираю данные…'));
		const secLogins = E('div'), secPorts = E('div'), secDev = E('div'), secUpd = E('div'), secBans = E('div'), secChecks = E('div');
		const secTab = E('div', { hidden: true }, [
			E('div', { class: 'nfm-grid' }, [ card(_('Сводка безопасности'), E('div', {}, [ secVerdict, secTiles ])) ]),
			E('div', { class: 'nfm-grid nfm-g21' }, [ card(_('Попытки входа (LuCI и SSH)'), secLogins), card(_('Обновления'), secUpd) ]),
			E('div', { class: 'nfm-grid nfm-g21' }, [ card(_('Открытые порты роутера'), secPorts), card(_('Новые устройства'), secDev) ]),
			E('div', { class: 'nfm-grid' }, [ card(_('Проверки настроек'), secChecks) ]),
			E('div', { class: 'nfm-grid' }, [ card(_('Закрытые адреса'), secBans) ])
		]);

		/* Security audit texts are generated backend-side in Russian with
		   «level|text» prefixes stripped before display; rebuild the known
		   shapes through catalog templates. Unknown texts pass through. */
		function trSec(tx) {
			if (typeof tx !== 'string') return tx;
			let m;
			const exact = {
				'Пароль root задан.': 1, 'Пароль root не задан: зайти в роутер может любой из вашей сети.': 1,
				'SSH: парольный вход root включён (PasswordAuth и RootPasswordAuth). Для защиты отключите парольную аутентификацию и используйте SSH-ключи.': 1,
				'SSH: парольная аутентификация для непривилегированных пользователей разрешена; для root запрещена.': 1,
				'LuCI доступен по http (пароль идёт открытым текстом внутри сети). Включите «Redirect all HTTP to HTTPS».': 1,
				'LuCI: http перенаправляется на https.': 1,
				'Можно закрывать только внешние адреса (не локальные, не адрес самого роутера).': 1,
				'На роутере нет nft: закрытие адресов недоступно.': 1,
				'Некорректный адрес.': 1, 'Не удалось закрыть адрес.': 1, 'Не удалось подготовить правила nft.': 1
			};
			if (exact[tx]) return _(tx);
			if ((m = /^SSH: парольный вход root выключен \((.*)\); вход по ключу остаётся доступен\.$/.exec(tx))) return _('SSH: парольный вход root выключен (%s); вход по ключу остаётся доступен.').format(m[1]);
			if ((m = /^Сеть «(.+)» без пароля: подключиться может любой\.$/.exec(tx))) return _('Сеть «%s» без пароля: подключиться может любой.').format(m[1]);
			if ((m = /^Сеть «(.+)» использует WEP: он взламывается за минуты, включите WPA2 или WPA3\.$/.exec(tx))) return _('Сеть «%s» использует WEP: он взламывается за минуты, включите WPA2 или WPA3.').format(m[1]);
			if ((m = /^Сеть «(.+)»: шифрование (.+)\.$/.exec(tx))) return _('Сеть «%s»: шифрование %s.').format(m[1], m[2]);
			if ((m = /^Сеть «(.+)» допускает устаревшее шифрование \((.+)\): оставьте WPA2 \(psk2\+ccmp\) или WPA3 \(sae\)\.$/.exec(tx))) return _('Сеть «%s» допускает устаревшее шифрование (%s): оставьте WPA2 (psk2+ccmp) или WPA3 (sae).').format(m[1], m[2]);
			if ((m = /^Много неудачных входов в роутер: (\d+) за последнее время \(SSH и LuCI\)\. Откройте «Монитор → Безопасность»: там можно закрыть адрес нарушителя\.$/.exec(tx))) return _('Много неудачных входов в роутер: %s за последнее время (SSH и LuCI). Откройте «Монитор → Безопасность»: там можно закрыть адрес нарушителя.').format(m[1]);
			return tx;
		}

		const isExternalIp = ip => !/^(10\.|127\.|0\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|(fe[89ab]|f[cd])[0-9a-f]*:|::1?$)/i.test(ip) && /^[0-9a-f:.]+$/i.test(ip);
		const secAct = (args, msg) => fs.exec(SECBIN, args).then(r => { let j = null; try { j = JSON.parse(r.stdout); } catch (e) { /* ignore */ } if (!j || !j.ok) window.alert(trSec((j && j.error) || '') || _('Не получилось.'));
			S.at.sec = 0; S.at.bans = 0; })
			.catch(() => window.alert(_('Не получилось выполнить команду на роутере.')));
		const banBtn = ip => isExternalIp(ip) ? E('button', { type: 'button', class: 'nfm-btn', title: _('Роутер перестанет принимать пакеты с этого адреса на 24 часа (до перезагрузки роутера)'),
			click: () => { if (window.confirm(_('Закрыть адрес %s для роутера на 24 часа?').format(ip))) secAct([ 'ban', ip, '24' ]); } }, _('Закрыть на 24 ч')) : '';
		const RISKY = { 21: _('FTP без шифрования'), 23: _('Telnet без шифрования'), 445: 'SMB', 139: 'SMB', 3389: _('удалённый рабочий стол'), 5900: 'VNC' };
		function renderSec() {
			const R = S.sec;
			if (R === undefined) return;
			if (!R || !R.ok) {
				secVerdict.className = 'nfm-hint'; secVerdict.textContent = R === false ? MISSING : _('Не удалось получить данные') + (S.secErr ? ' (' + S.secErr + ')' : '') + _('. Если там «Permission denied» или «Access denied», выйдите из LuCI и войдите снова (нужны новые права).');
				return;
			}
			const lg = R.logins || {}, fw = R.fw || {}, ports = R.ports || [], nd = R.newdev || [];
			const fails = (lg.failed_ssh || 0) + (lg.failed_luci || 0);
			const open = ports.filter(p => p[2] === 'all');
			const week = nd.filter(d => R.now - d[2] <= 604800);
			const reds = fw.redirects || [];
			T.sFail.textContent = String(fails); T.sNew.textContent = String(week.length);
			T.sOpen.textContent = String(open.length); T.sFw.textContent = String(reds.length);
			const wanClosed = fw.wan_input === 'REJECT' || fw.wan_input === 'DROP';
			const risky = open.filter(p => RISKY[p[1]]);
			let msg, cls = 'ok';
			if (risky.length) { msg = _('Внимание: открыт порт ') + risky.map(p => p[1] + ' (' + RISKY[p[1]] + ')').join(', ') + _('. Если он не нужен, выключите службу.'); cls = 'bad'; }
			else if (fails >= 20) { msg = _('В журнале много неудачных входов (') + fails + _('). Если SSH или LuCI доступны из интернета, закройте их или смените пароль.'); cls = 'warn'; }
			else if (!fw.wan_input) { msg = _('Не удалось определить политику входящих соединений WAN.'); cls = 'warn'; }
			else if (!wanClosed && fw.wan_input) { msg = _('Входящие соединения из интернета на роутер разрешены (политика «') + fw.wan_input + _('»). Обычно здесь должно быть «REJECT».'); cls = 'warn'; }
			else if (reds.length) { msg = _('Из интернета проброшено портов: ') + reds.length + _('. Проверьте, что они нужны.'); cls = 'warn'; }
			else msg = _('Явных проблем не видно: входящие из интернета закрыты') + (fw.wan_input ? ' (' + fw.wan_input + ')' : '') + _(', проброшенных портов нет.');
			const chk = R.checks || [], badChk = chk.filter(c => c[0] === 'bad');
			if (badChk.length && cls === 'ok') { msg = _('Есть что исправить: ') + trSec(badChk[0][1]); cls = 'bad'; }
			secVerdict.className = 'nfm-hint sec-' + cls; secVerdict.textContent = msg;
			secChecks.replaceChildren(...(chk.length ? chk.map(c => E('div', { class: 'nfm-ev-i nt ' + ({ bad: 'crit', warn: 'warn', ok: 'info' })[c[0]] }, [ E('i'), E('span', {}, trSec(c[1])) ])) : [ E('div', { class: 'nfm-empty' }, _('Нет данных: обновите тему на роутере.')) ]));

			const ago = fmtSyslogDay;
			secLogins.replaceChildren(
				E('div', { class: 'nfm-s' }, _('Неудачных попыток в журнале: SSH ') + (lg.failed_ssh || 0) + ', LuCI ' + (lg.failed_luci || 0) + _('. Журнал роутера хранит только последние события с момента загрузки.')),
				(lg.top || []).length ? E('div', { style: 'margin:10px 0' }, [ E('div', { class: 'nfm-k' }, _('Чаще всего ломятся с адресов')), ...(lg.top || []).map(x => E('div', { class: 'nfm-host' }, [ E('span', {}, x[0]), E('span', { style: 'display:flex;gap:10px;align-items:center' }, [ E('b', {}, String(x[1])), banBtn(x[0]) ]) ])) ]) : '',
				E('div', { class: 'nfm-evlist', style: 'margin-top:8px' }, (lg.recent || []).length ? (lg.recent || []).map(x => E('div', { class: 'nfm-ev-i ' + (x[2] ? 'info' : 'warn') }, [ E('i'), E('time', {}, ago(x[0])),
					E('span', {}, (x[1] === 'ssh' ? 'SSH' : 'LuCI') + (x[2] ? _(': вход ') : _(': неудачная попытка ')) + x[3] + _(' с ') + x[4]) ])) : [ E('div', { class: 'nfm-empty' }, _('Попыток входа в журнале нет.')) ]));
			secPorts.replaceChildren(
				E('div', { class: 'nfm-note-s', style: 'margin-bottom:8px' }, _('Порты, которые слушает сам роутер. «Для сети» — доступен с других устройств; из интернета его закрывает межсетевой экран') + (fw.wan_input ? _(' (входящее на WAN: ') + fw.wan_input + ')' : '') + '.'),
				E('table', { class: 'nfm-table nfm-ports-table' }, [ E('thead', {}, E('tr', {}, [ E('th', {}, _('Порт')), E('th', {}, _('Программа')), E('th', {}, _('Кто может подключиться')) ])),
					E('tbody', {}, ports.map(p => E('tr', {}, [ E('td', { 'data-l': _('Порт') }, p[0].toUpperCase() + ' ' + p[1]), E('td', { 'data-l': _('Программа') }, p[3] === '-' ? E('i', {}, _('не определена')) : p[3]),
						E('td', { 'data-l': _('Доступ') }, [ p[2] === 'all' ? _('для сети') : _('только сам роутер'), RISKY[p[1]] ? E('span', { class: 'nfm-chip', style: 'margin-left:6px' }, RISKY[p[1]]) : '' ]) ]))) ]),
				reds.length ? E('div', { style: 'margin-top:12px' }, [ E('div', { class: 'nfm-k' }, _('Проброс портов из интернета')), ...reds.map(x => E('div', { class: 'nfm-host' }, [ E('span', {}, (x[0] || _('без имени')) + ': ' + (x[1] || 'tcp').toUpperCase() + ' ' + x[2] + ' → ' + x[3] + ':' + (x[4] || x[2])) ])) ]) : '');
			secDev.replaceChildren(...(nd.length ? nd.map(d => E('div', { class: 'nfm-host' }, [ E('span', {}, [ d[1] || _('без имени'), E('small', {}, d[0]) ]), E('b', {}, d[2] ? fmtTs(d[2]) : '') ])) : [ E('div', { class: 'nfm-empty' }, _('Сборщик ещё не видел новых устройств.')) ]));
			const BN = S.bans;
			secBans.replaceChildren(...(BN && BN.ok && (BN.bans || []).length ? [ E('div', { class: 'nfm-note-s', style: 'margin-bottom:8px' }, _('Эти адреса не могут обращаться к самому роутеру. Закрытие снимается само по сроку или после перезагрузки роутера.')),
				...BN.bans.map(b => E('div', { class: 'nfm-host' }, [ E('span', {}, b[0]), E('span', { style: 'display:flex;gap:10px;align-items:center' }, [ E('small', {}, b[1] ? _('осталось ') + b[1] : ''), E('button', { type: 'button', class: 'nfm-btn', click: () => secAct([ 'unban', b[0] ]) }, _('Открыть')) ]) ])) ]
				: [ E('div', { class: 'nfm-empty' }, BN === undefined ? _('Проверяю…') : _('Закрытых адресов нет. Закрыть адрес можно кнопкой рядом с нарушителем в «Попытках входа».')) ]));
			const U = S.secu;
			if (U && U.ok) {
				const th = U.theme || {};
				secUpd.replaceChildren(
					E('div', { class: 'nfm-host' }, [ E('span', {}, 'Nightfall'), E('b', {}, th.installed ? 'v' + th.installed : '–') ]),
					th.latest ? E('div', { class: 'nfm-s' }, th.new ? [ _('Вышла новая версия v') + th.latest + _('. Обновить: команда /update в Telegram-боте или установщик в терминале роутера (install-update.sh --list покажет версии).') ] : _('Установлена последняя версия.')) : E('div', { class: 'nfm-s' }, _('Не удалось проверить новую версию (нет связи с GitHub).')),
					E('div', { class: 'nfm-host' }, [ E('span', {}, 'OpenWrt'), E('b', {}, U.openwrt || '–') ]),
					E('div', { class: 'nfm-host' }, [ E('span', {}, _('Ядро')), E('b', {}, U.kernel || '–') ]),
					E('div', { class: 'nfm-note-s', style: 'margin-top:8px' }, _('Обновления пакетов и прошивки проверяйте в «Система → Программное обеспечение» и «Система → Резервное копирование / обновление».')));
			} else secUpd.replaceChildren(E('div', { class: 'nfm-empty' }, U === undefined ? _('Проверяю…') : _('Не удалось получить данные.')));
		}

		return { secTab, renderSec };
	}
});
