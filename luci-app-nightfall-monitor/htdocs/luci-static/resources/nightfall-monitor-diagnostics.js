'use strict';
'require baseclass';

const SPEEDBIN = '/usr/libexec/nightfall-speed';

return baseclass.extend({
	build({ S, T, card, fs, ui, chart,
		Format, MISSING, callCfg, cfgInputs, trCfgErr, fmtTs,
		xLabels }) {
		const { nf0, nf1, niceCeil, fmtBytes } = Format;

		/* ---- диагностика: ping / маршрут / DNS прямо из браузера ---- */
		const DIAG = '/usr/libexec/nightfall-diag';
		const diagOut = E('pre', { class: 'nfm-diag-out' }, _('Выберите узел и нажмите кнопку.'));
		const diagHost = E('input', { type: 'text', class: 'nfm-diag-in', value: '1.1.1.1', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', 'aria-label': _('Адрес узла') });
		let diagBusy = false;
		const DNAME = { ping: _('Пинг'), trace: _('Маршрут'), route: _('Потери по маршруту'), dns: 'DNS', check: _('Проверка всего'), bloat: _('Задержка под нагрузкой') };
		const diagHistBox = E('div', { class: 'nfm-evlist nfm-diag-history' });
		function diagLoad() {
			try {
				const rows = JSON.parse(window.localStorage.getItem('nfm_diag') || '[]');
				if (!Array.isArray(rows)) return [];
				return rows.filter(x => x && Number.isSafeInteger(x.t) && x.t >= 0 && x.t <= 8640000000000
					&& typeof x.cmd === 'string' && Object.prototype.hasOwnProperty.call(DNAME, x.cmd)
					&& typeof x.host === 'string' && x.host.length <= 253
					&& typeof x.out === 'string' && x.out.length <= 2000).slice(0, 15);
			} catch (e) { return []; }
		}
		function diagSave(cmd, host, out) {
			if (/Выйдите из LuCI|Некорректный/.test(out)) return;
			try { const l = diagLoad(); l.unshift({ t: Math.floor(Date.now() / 1000), cmd, host, out: String(out).slice(0, 2000) }); window.localStorage.setItem('nfm_diag', JSON.stringify(l.slice(0, 15))); } catch (e) { /* без истории */ }
			renderDiagHist();
		}
		function renderDiagHist() {
			const l = diagLoad();
			if (!l.length) {
				diagHistBox.replaceChildren(E('div', { class: 'nfm-empty' }, _('Здесь появятся результаты ваших проверок (хранятся в этом браузере).')));
				return;
			}
			diagHistBox.replaceChildren(...l.map(x => {
				const lines = x.out.split('\n');
				const summary = lines.find(z => /[✅❌⚠]|Вывод/.test(z)) || lines[0];
				const level = /❌|сильный/.test(x.out) ? 'crit' : /⚠|заметно/.test(x.out) ? 'warn' : 'info';
				return E('div', { class: 'nfm-ev-i ' + level, style: 'cursor:pointer', title: _('Показать результат'),
					click: () => { diagOut.textContent = trDiagOut(x.out); } }, [
					E('i'), E('time', {}, fmtTs(x.t)),
					E('span', {}, [ DNAME[x.cmd] + (x.host ? ' · ' + x.host : '') + ' — ' + trDiag(summary.slice(0, 90)) ])
				]);
			}));
		}
		async function runDiagAsync(cmd, host) {
			let taskId = '';
			try {
				const started = await fs.exec(DIAG, [ 'start', cmd, host ]);
				taskId = String(started.stdout || '').trim();
				if (!/^nfdiag\.[A-Za-z0-9]+$/.test(taskId))
					throw new Error(started.stderr || _('Не удалось запустить фоновую проверку'));
				const startedAt = Date.now();
				while (Date.now() - startedAt < 90000) {
					await new Promise(resolve => window.setTimeout(resolve, 1000));
					const state = await fs.exec(DIAG, [ 'status', taskId ]);
					const status = String(state.stdout || '').trim();
					if (status === 'done') {
						const result = await fs.exec(DIAG, [ 'result', taskId ]);
						const output = trDiagOut(((result.stdout || '') + (result.stderr || '')).trim()) || _('Нет ответа.');
						diagOut.textContent = output;
						diagSave(cmd, host, output);
						return;
					}
					if (status !== 'running')
						throw new Error(_('Фоновая проверка прервалась или задача исчезла'));
				}
				throw new Error(_('Проверка выполняется дольше ожидаемого. Повторите запрос позже.'));
			}
			finally {
				if (taskId)
					fs.exec(DIAG, [ 'cleanup', taskId ]).catch(() => {});
			}
		}
		function runDiag(cmd) {
			const h = (cmd === 'check' || cmd === 'bloat') ? cmd : diagHost.value.trim();
			if (!/^[A-Za-z0-9._:-]{1,253}$/.test(h) || h[0] === '-') { diagOut.textContent = _('Введите адрес или имя узла: буквы, цифры, точка, дефис.'); return; }
			if (diagBusy) return;
			diagBusy = true; diagBox.classList.add('busy');
			diagOut.textContent = ({ ping: _('Пинг ') + h + '…', trace: _('Маршрут до ') + h + _(' — проверка выполняется в фоне…'), route: _('Измеряю потери по маршруту до ') + h + _(' — проверка выполняется в фоне…'), bloat: _('Измеряю задержку без нагрузки и под нагрузкой (около 20 секунд)…'), dns: _('Запрос DNS ') + h + '…', check: _('Проверяю шлюз, интернет и DNS (до 20 секунд)…') })[cmd];
			const task = cmd === 'trace' || cmd === 'route' ? runDiagAsync(cmd, h) : fs.exec(DIAG, (cmd === 'check' || cmd === 'bloat') ? [ cmd ] : [ cmd, h ]).then(r => {
				const output = trDiagOut(((r.stdout || '') + (r.stderr || '')).trim()) || _('Нет ответа.');
				diagOut.textContent = output; diagSave(cmd, (cmd === 'check' || cmd === 'bloat') ? '' : h, output);
			});
			task.catch(e => { const m = String((e && e.message) || e || ''); diagOut.textContent = _('Не удалось выполнить') + (m ? ' (' + m.slice(0, 120) + ')' : '') + '. ' + (/denied|permission|access/i.test(m) ? _('Выйдите из LuCI и войдите снова (нужны новые права).') : _('Проверьте подключение и повторите запрос.')); })
				.then(() => { diagBusy = false; diagBox.classList.remove('busy'); });
		}
		const diagBox = E('div', { class: 'nfm-diag-panel' }, [
			E('div', { class: 'nfm-diag-row' }, [ diagHost,
				E('button', { type: 'button', class: 'nfm-tab on', click: () => runDiag('ping') }, _('Пинг')),
				E('button', { type: 'button', class: 'nfm-tab', click: () => runDiag('trace') }, _('Маршрут')),
				E('button', { type: 'button', class: 'nfm-tab', title: _('Потери и задержка на каждом узле маршрута'), click: () => runDiag('route') }, _('Потери по маршруту')),
				E('button', { type: 'button', class: 'nfm-tab', click: () => runDiag('dns') }, 'DNS') ]),
			E('div', { class: 'nfm-diag-row' }, [ E('button', { type: 'button', class: 'nfm-btn', click: () => runDiag('check') }, _('Проверить всё: шлюз, интернет, DNS')), E('span', { class: 'nfm-note-s' }, _('пинг до шлюза и 1.1.1.1, разрешение имён через DNS роутера')) ]),
			E('div', { class: 'nfm-diag-row' }, [ E('button', { type: 'button', class: 'nfm-btn', click: () => runDiag('bloat') }, _('Тест задержки под нагрузкой')), E('span', { class: 'nfm-note-s' }, _('bufferbloat: на время теста канал загружается скачиванием (нужен curl)')) ]),
			E('div', { class: 'nfm-diag-chips' }, [ '1.1.1.1', '8.8.8.8', '77.88.8.8', 'ya.ru', 'google.com' ].map(h =>
				E('button', { type: 'button', class: 'nfm-tab', click: () => { diagHost.value = h; } }, h))),
			diagOut ]);
		const diagBody = diagBox;
		renderDiagHist();
		diagHost.addEventListener('keydown', ev => { if (ev.key === 'Enter') runDiag('ping'); });

		const spdTiles = E('div', { class: 'nfm-tiles t4', style: 'margin-bottom:10px' }, [ [ 'sLast', _('последний замер') ], [ 'sAvg', _('среднее за 7 дней') ], [ 'sMax', _('максимум') ], [ 'sMin', _('минимум') ] ]
			.map(([ k, l ]) => E('div', { class: 'nfm-tile' }, [ l, T[k] = E('b', {}, '–') ])));
		const spdChart = chart({ height: 180, series: [ { key: 'mbps', cls: 'c-down', fill: .16, label: _('Скорость'), fmt: v => nf1.format(v) + _(' Мбит/с') } ],			fmtLeft: v => nf0.format(v) + _(' Мбит/с'), fmtRight: () => '' });
		const spdList = E('div', { class: 'nfm-lst', style: 'margin-top:12px' });
		const spdNote = E('div', { class: 'nfm-note-s', style: 'margin-top:8px' });
		let savingSpeed = false, startingSpeed = false;
		const spdSel = E('select', { class: 'nfm-sel', title: _('Автоматический замер'), change: ev => saveSpeed('SPEED_HOURS', ev.target.value) },
			[ [ '0', _('Автозамер выключен') ], [ '1', _('Каждый час') ], [ '3', _('Каждые 3 часа') ], [ '6', _('Каждые 6 часов') ], [ '12', _('Каждые 12 часов') ], [ '24', _('Раз в сутки') ] ].map(([ v, l ]) => E('option', { value: v }, l)));
		const SPEED_PRESETS = [
			[ 'https://speed.cloudflare.com/__down?bytes=25000000', _('Cloudflare (25 МБ на поток)') ],
			[ 'https://mirror.yandex.ru/ubuntu/ls-lR.gz', _('Яндекс.Зеркало (Россия)') ],
			[ 'https://speed.hetzner.de/100MB.bin', _('Hetzner (Германия, 100 МБ на поток)') ],
			[ 'https://proof.ovh.net/files/100Mb.dat', _('OVH (Франция, 100 МБ на поток)') ] ];
		const spdSrc = E('select', { class: 'nfm-sel', title: _('Откуда качать тестовый файл'), change: ev => saveSpeed('SPEED_URL', ev.target.value) },
			SPEED_PRESETS.map(([ v, l ]) => E('option', { value: v }, l)).concat([ E('option', { value: '' }, _('Свой адрес (в настройках)')) ]));
		const spdBtn = E('button', { type: 'button', class: 'nfm-btn', click: startSpeed }, _('Измерить сейчас'));
		speedControls();

		const diagTab = E('div', { hidden: true }, [
			E('div', { class: 'nfm-grid' }, [ card(_('Диагностика сети'), diagBody) ]),
			E('div', { class: 'nfm-grid' }, [ card(_('История проверок'), diagHistBox) ]),
			E('div', { class: 'nfm-grid' }, [ card([ _('Скорость интернета (замеры роутера)'), E('span', { class: 'nfm-spacer' }), spdSrc, spdSel, spdBtn ], E('div', {}, [ spdTiles, spdChart.el, spdList, spdNote ])) ]),
		]);

		/* ---------- замер скорости ---------- */
		function speedControls(force) {
			const values = (S.cfg && S.cfg.values) || {};
			const running = startingSpeed || !!S.spdRun || !!(S.spd && S.spd.running);
			spdBtn.disabled = spdSrc.disabled = running || savingSpeed || values.SPEED_URL == null;
			spdSel.disabled = running || savingSpeed || values.SPEED_HOURS == null;
			spdBtn.textContent = running ? _('Идёт замер…') : _('Измерить сейчас');
			if (savingSpeed) return;
			if (values.SPEED_URL == null) spdSrc.selectedIndex = -1;
			else if (force || document.activeElement !== spdSrc)
				spdSrc.value = SPEED_PRESETS.some(p => p[0] === values.SPEED_URL) ? values.SPEED_URL : '';
			const hours = values.SPEED_HOURS ?? (S.spd && S.spd.info && S.spd.info.speed_hours);
			if (force || document.activeElement !== spdSel) spdSel.value = hours ?? '';
		}

		async function saveSpeed(key, value) {
			if (key === 'SPEED_URL' ? spdSrc.disabled : spdSel.disabled) return;
			if (!value) {
				ui.addNotification(null, E('p', {}, _('Свой адрес впишите в поле «Файл для замера скорости» в настройках ниже.')), 'info');
				speedControls(true);
				return;
			}
			savingSpeed = true;
			speedControls();
			try {
				const r = await callCfg([ 'set', key + '=' + value ]);
				if (!(r && r.ok)) {
					ui.addNotification(null, E('p', {}, _('Не сохранено: ') + (trCfgErr((r && r.error) || '') || _('нет ответа'))), 'danger');
					return;
				}
				if (S.cfg && S.cfg.values) S.cfg.values[key] = value;
				if (cfgInputs[key]) cfgInputs[key].value = value;
				S.at.spd = 0;
			} finally {
				savingSpeed = false;
				speedControls(true);
			}
		}

		async function startSpeed() {
			if (spdBtn.disabled) return;
			startingSpeed = true;
			speedControls();
			try {
				const res = await fs.exec(SPEEDBIN, [ 'start' ]);
				let result;
				try { result = JSON.parse(res.stdout); } catch (e) {}
				if (res.code || !result || result.ok !== true || result.running !== true)
					throw new Error(res.stderr || (result && result.error) || _('нет ответа'));
				S.spdRun = true; S.spdT = Date.now(); S.at.spd = 0;
			} catch (err) {
				ui.addNotification(null, E('p', {}, _('Не удалось запустить замер: ') + (err.message || err)), 'danger');
			} finally {
				startingSpeed = false;
				speedControls();
			}
		}

		function renderSpeed() {
			const sp = S.spd;
			speedControls();
			if (!sp) {
				T.sLast.textContent = T.sAvg.textContent = T.sMax.textContent = T.sMin.textContent = '–';
				spdList.replaceChildren(E('div', { class: 'nfm-empty' }, sp === false ? MISSING : _('Загружаю…')));
				return;
			}
			const WEEK = 604800, all = (sp.rows || []).filter(r => r[5] === 'ok' && sp.now - r[0] <= WEEK);
			const ok = all.map(r => +r[1]);
			const last = (sp.rows || []).slice(-8).reverse();
			T.sLast.textContent = last.length && last[0][5] === 'ok' ? nf1.format(+last[0][1]) + _(' Мбит/с') : '–';
			T.sAvg.textContent = ok.length ? nf1.format(ok.reduce((a, b) => a + b, 0) / ok.length) + _(' Мбит/с') : '–';
			T.sMax.textContent = ok.length ? nf1.format(Math.max(...ok)) + _(' Мбит/с') : '–';
			T.sMin.textContent = ok.length ? nf1.format(Math.min(...ok)) + _(' Мбит/с') : '–';
			const mx = ok.length ? Math.max(...ok) : 10;
			spdChart.update(all.map(r => r[0]), { mbps: ok }, { left: niceCeil(Math.max(mx, 10)) }, { win: WEEK, end: sp.now, labels: xLabels(sp.now, WEEK) });
			spdList.replaceChildren(...(last.length ? last.map(r => E('div', { class: 'nfm-li' }, [
				E('span', { class: 'nm' }, [ fmtTs(r[0]), r[5] !== 'ok' ? E('small', {}, _('не удалось скачать файл')) : (+r[4] > 300 ? E('small', {}, _('в это время шёл другой трафик')) : '') ]),
				E('span', { class: 'v' }, r[5] === 'ok' ? nf1.format(+r[1]) + _(' Мбит/с') : '–'), E('span', { class: 'v' }, r[5] === 'ok' ? fmtBytes(+r[2]) : '') ]))
				: [ E('div', { class: 'nfm-empty' }, _('Замеров ещё не было. Нажмите «Измерить сейчас».')) ]));
			spdNote.textContent = _('Роутер скачивает тестовый файл в несколько потоков (каждый поток качает весь файл; по умолчанию 4, число меняется параметром SPEED_STREAMS в /etc/nightfall-monitor.conf) и считает скорость сам, без браузера. Это скорость загрузки до выбранного сервера; адрес меняется в настройках ниже. Если в это время идёт другой трафик, результат занижен.');
		}

	/* Backend nightfall-diag / nightfall-config stream Russian status and
	   validation texts; rebuild through catalog templates at display time. */
	function trDiag(line) {
		if (typeof line !== 'string') return line;
		var m;
		var exact = {
			'Не найден ping': 1, 'Не найден nslookup': 1, 'Некорректный адрес узла': 1, 'Слишком длинный адрес': 1,
			'Нужен curl для создания нагрузки: apk add curl': 1,
			'Не установлен traceroute. Установите: apk add traceroute (или opkg install traceroute)': 1,
			'❌ Нет ответа от 1.1.1.1: проверьте подключение к интернету': 1,
			'❌ Маршрут по умолчанию не найден (нет подключения к провайдеру)': 1,
			'⚠️ Не удалось определить маршрут до 1.1.1.1': 1,
			'❌ Не удалось определить маршрут до 1.1.1.1': 1,
			'Под нагрузкой: ответов нет (канал забит полностью)': 1,
			'Вывод: сильный bufferbloat. Включите SQM (luci-app-sqm, cake).': 1,
			'Вывод: сильный bufferbloat. Включите SQM (luci-app-sqm, cake) и задайте скорость около 90% от тарифа.': 1,
			'Вывод: отлично, очередь не раздувается.': 1,
			'Вывод: заметно. Видеозвонки и игры при загруженном канале могут подтормаживать. Поможет SQM (luci-app-sqm, cake).': 1,
			'Потери на промежуточном узле, которые не продолжаются дальше, обычно безвредны: узел просто не отвечает на служебные пакеты.': 1
		};
		if (exact[line]) return _(line);
		if ((m = /^✅ DNS: (\S+) разрешается за (\d+) мс$/.exec(line))) return _('✅ DNS: %s разрешается за %s мс').format(m[1], m[2]);
		if ((m = /^✅ DNS: (\S+) разрешается$/.exec(line))) return _('✅ DNS: %s разрешается').format(m[1]);
		if ((m = /^❌ DNS: (\S+) не разрешается$/.exec(line))) return _('❌ DNS: %s не разрешается').format(m[1]);
		if ((m = /^✅ Интернет: (\S+) — (.+)$/.exec(line))) return _('✅ Интернет: %s — %s').format(m[1], m[2]);
		if ((m = /^❌ Интернет: (\S+) не отвечает$/.exec(line))) return _('❌ Интернет: %s не отвечает').format(m[1]);
		if ((m = /^✅ Шлюз (\S+) доступен на канальном уровне \(ARP\)$/.exec(line))) return _('✅ Шлюз %s доступен на канальном уровне (ARP)').format(m[1]);
		if ((m = /^⚠️ Шлюз (\S+) не отвечает на ICMP$/.exec(line))) return _('⚠️ Шлюз %s не отвечает на ICMP').format(m[1]);
		if ((m = /^⚠️ Шлюз (\S+) не отвечает на ICMP; интернет доступен$/.exec(line))) return _('⚠️ Шлюз %s не отвечает на ICMP; интернет доступен').format(m[1]);
		if ((m = /^⚠️ Шлюз (\S+) не отвечает на ICMP; доступность не подтверждена$/.exec(line))) return _('⚠️ Шлюз %s не отвечает на ICMP; доступность не подтверждена').format(m[1]);
		if ((m = /^❌ Шлюз (\S+): не удалось разрешить MAC-адрес \(ARP\)$/.exec(line))) return _('❌ Шлюз %s: не удалось разрешить MAC-адрес (ARP)').format(m[1]);
		if ((m = /^⚠️ Шлюз IPv4 не указан в маршруте до 1\.1\.1\.1 \(интерфейс (\S+)\)$/.exec(line))) return _('⚠️ Шлюз IPv4 не указан в маршруте до 1.1.1.1 (интерфейс %s)').format(m[1]);
		if ((m = /^❌ Шлюз (\S+) не отвечает$/.exec(line))) return _('❌ Шлюз %s не отвечает').format(m[1]);
		if ((m = /^✅ Шлюз (\S+): (.+)$/.exec(line))) return _('✅ Шлюз %s: %s').format(m[1], m[2]);
		if ((m = /^Время ответа: (\d+) мс$/.exec(line))) return _('Время ответа: %s мс').format(m[1]);
		if ((m = /^Задержка до 1\.1\.1\.1 без нагрузки: (.+)$/.exec(line))) return _('Задержка до 1.1.1.1 без нагрузки: %s').format(m[1]);
		if ((m = /^Задержка под нагрузкой \(скачивание в 3 потока\): (.+)$/.exec(line))) return _('Задержка под нагрузкой (скачивание в 3 потока): %s').format(m[1]);
		if (/^Узел\s+Адрес\s+Потери\s+Среднее/.exec(line)) return _('Узел  Адрес  Потери  Среднее');
		return line;
	}

	function trDiagOut(tx) {
		if (typeof tx !== 'string') return tx;
		return tx.split('\n').map(trDiag).join('\n');
	}

		return { diagTab, runDiag, renderSpeed };
	}
});
