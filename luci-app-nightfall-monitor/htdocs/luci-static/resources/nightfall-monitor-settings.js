'use strict';
'require baseclass';

return baseclass.extend({
	build({ S, card, SVG, Format, fs, ui,
		board, callCfg, callHistory, fmtTs, groupedProcs }) {
		const { NF_LOC, nf0, nf1, nf2, fmtBytes, fmtMB,
			fmtUptime, rateText } = Format;

		const CFG_FIELDS = [
			[ 'TEMP_WARN', _('Предупреждение о перегреве'), '°C' ],
			[ 'TEMP_CRIT', _('Критическая температура'), '°C' ],
			[ 'MEM_MIN_PCT', _('Свободной памяти меньше'), '%' ],
			[ 'FLASH_MAX_PCT', _('Заполнение флеш-памяти'), '%' ],
			[ 'CPU_MAX_PCT', _('Загрузка процессора'), '%' ],
			[ 'CPU_MINUTES', _('Длительность высокой нагрузки'), _('мин') ],
			[ 'CT_MAX_PCT', _('Заполнение таблицы соединений'), '%' ],
			[ 'PING_TARGET', _('Основной адрес'), '', 'text' ],
			[ 'PING_TARGET2', _('Запасной адрес'), '', 'text' ],
			[ 'PERSIST_DIR', _('Папка для сохранения истории'), '', 'text', '/mnt/sda1/nightfall' ],
			[ 'PERSIST_HOURS', _('Интервал сохранения'), _('ч') ],
			[ 'HIST_DAYS', _('История с шагом 30 минут (7–90)'), _('сут') ],
			[ 'BACKUP_KEEP', _('Копии на USB/SD (1–20)'), _('шт') ],
			[ 'PERSIST_ANY', _('Разрешить запись во внутреннюю флеш-память'), '' ],
			[ 'JOURNAL', _('Журнал обрывов и перезагрузок'), '' ],
			[ 'WIFI_HIST', _('История сигнала Wi-Fi'), '' ],
			[ 'SPEED_URL', _('Файл для замера скорости'), '', 'text' ],
			[ 'SPEED_STREAMS', _('Количество потоков (1–8)'), '' ],
			[ 'NEWDEV', _('Сообщать о новых устройствах'), '' ],
			[ 'LITE', _('Режим Lite'), '' ],
			[ 'APPS', _('Учёт трафика по приложениям'), '' ],
			[ 'FAN_MODE', _('Источник данных вентилятора'), '', 'select', '', [ [ 'auto', _('Автоматический') ], [ 'manual', _('Ручной') ], [ 'off', _('Выключен') ] ] ],
			[ 'FAN_PWM_PATH', _('Путь к файлу PWM'), '', 'text', _('/sys/class/hwmon/hwmon2/pwm1') ],
			[ 'FAN_PWM_MAX', _('Максимальное значение PWM'), '', 'number', '255' ],
			[ 'FAN_RPM_PATH', _('Путь к RPM (необязательно)'), '', 'text', _('/sys/class/hwmon/hwmon2/fan1_input') ],
			[ 'TG', _('Отправлять уведомления в Telegram (0/1)'), '' ], [ 'TG_ALERTS', _('Слать предупреждения и перезагрузки (0/1)'), '' ],
			[ 'TG_RECOVERY_NOTICE', _('Восстановление связи с Telegram'), '' ],
			[ 'FAN_ALERTS', _('Предупреждать о перегреве при максимальном PWM (0/1)'), '' ],
			[ 'FAN_ALERT_PWM', _('Порог PWM для предупреждения'), '%' ], [ 'FAN_ALERT_HOLD', _('Время непрерывного максимального PWM'), _('сек') ],
			[ 'FAN_ALERT_RISE', _('Рост температуры за это время'), '°C' ], [ 'FAN_ALERT_COOLDOWN', _('Пауза между повторными предупреждениями'), _('сек') ], [ 'TG_BOT', _('Бот с кнопками: меню, блокировка, перезагрузка (0/1)'), '' ], [ 'TG_CLEAN', _('Бот убирает за собой: ответ всегда внизу, команды удаляются (0/1)'), '' ], [ 'TG_UPDATES', _('Сообщать в Telegram о новых версиях темы (0/1)'), '' ], [ 'TG_SEC', _('Сообщать в Telegram о всплеске неудачных входов (0/1)'), '' ], [ 'TG_WIDGETS', _('Живые виджеты в боте: «Статус» с кольцами, только личный чат (0/1)'), '' ], [ 'TG_REPORT', _('Ежедневный отчёт в Telegram, время'), '', 'text', _('например 21:00, пусто = выкл') ],
			[ 'TG_TOKEN', _('Токен бота (от @BotFather)'), '', 'password', _('не задан') ], [ 'TG_CHAT', 'Chat id', '', 'text', _('число, определяется кнопкой') ],
			[ 'TG_USERS', _('Кому управлять ботом в группе (id через запятую)'), '', 'text', _('нужно, только если chat id группы') ],
			[ 'TG_PROXY', _('Прокси для Telegram (если он закрыт)'), '', 'text', _('например socks5h://127.0.0.1:1080') ],
			[ 'TG_IFACE', _('Или интерфейс VPN для Telegram'), '', 'text', _('например wg0') ]
		];
		const cfgInputs = {};
		const cfgRows = {};
		const cfgMsg = E('span', { class: 'nfm-note-s', role: 'status' });
		const backupMsg = E('span', { class: 'nfm-note-s', role: 'status' });
		/* ---- Накопители: найти флешку / SD-карту и одним нажатием хранить на ней историю ---- */
		const dskBody = E('div', {}, E('div', { class: 'nfm-empty' }, _('Ищу накопители…')));
		const dskMsg = E('div', { class: 'nfm-note-s', style: 'margin-top:8px' });
		function loadDisks() { return callCfg([ 'disks' ]).then(r => { S.dsk = r || null; renderDisks(); }).catch(() => { S.dsk = null; renderDisks(); }); }
		function setPersist(dir, hours, msg) {
			dskMsg.textContent = _('Применяю…');
			callCfg(dir ? [ 'set', 'PERSIST_DIR=' + dir, 'PERSIST_HOURS=' + hours ] : [ 'set', 'PERSIST_DIR=' ]).then(r => {
				if (!(r && r.ok)) { dskMsg.textContent = _('Не сохранено: ') + (trCfgErr((r && r.error) || '') || _('нет ответа')); return; }
				dskMsg.textContent = msg; S.at.alerts = 0; S.at.hist = 0;
				callCfg([ 'get' ]).then(c => { S.cfg = c; if (c) fillCfg(c.values); renderDisks(); });
			});
		}
		function renderDisks() {
			const d = S.dsk, cur = ((S.cfg && S.cfg.values) || {}).PERSIST_DIR || '';
			if (d === undefined) return;
			if (!d || !Array.isArray(d.disks)) { dskBody.replaceChildren(E('div', { class: 'nfm-hint' }, _('Не удалось получить список накопителей: обновите тему на роутере до последней версии.'))); return; }
			if (!d.disks.length) {
				const parts = (d.parts || []).filter(x => /^\/dev\/(sd|nvme|vd|mmcblk)/.test(x.dev)), fsl = d.fs || [], msg = [];
				const need = { vfat: 'kmod-fs-vfat', exfat: 'kmod-fs-exfat', ntfs: 'kmod-fs-ntfs3', ext4: 'kmod-fs-ext4', f2fs: 'kmod-fs-f2fs', btrfs: 'kmod-fs-btrfs' };
				if (parts.length) {
					msg.push(_('Роутер видит раздел: ') + parts.map(x => x.dev + ' (' + fmtBytes(x.size_kb * 1024) + (x.type ? ', ' + x.type : '') + ')').join(', ') + _(', но он не смонтирован.'));
					const bad = parts.filter(x => x.type && need[x.type] && !fsl.includes(x.type) && !(x.type === 'ntfs' && fsl.includes('ntfs3')));
					if (bad.length) msg.push(_('Не хватает драйвера файловой системы: установите ') + [ ...new Set(bad.map(x => need[x.type])) ].join(', ') + _(' и перезагрузите роутер.'));
					msg.push(_('Затем откройте «Система → Точки монтирования», нажмите «Добавить», выберите этот раздел, точка монтирования /mnt/sda1, включите и нажмите «Сохранить и применить». Если там уже есть запись с пометкой «не существует», удалите её и добавьте заново.'));
				} else if (d.usb_storage === 0) {
					msg.push(_('Драйвер USB-накопителей не загружен. Установите kmod-usb-storage (для USB 3.0 ещё kmod-usb-storage-uas) и перезагрузите роутер.'));
				} else {
					msg.push(_('Роутер не видит флешку как диск. Проверьте, что она вставлена до конца, попробуйте другой порт или другую флешку (некоторым не хватает питания). Запись в «Точках монтирования» с пометкой «не существует» значит то же самое: раздел с таким UUID сейчас не найден. Подробности на роутере: dmesg | grep -i usb.'));
				}
				msg.push(_('Когда накопитель смонтируется, нажмите «Обновить»: он появится здесь.'));
				dskBody.replaceChildren(...msg.map(t => E('div', { class: 'nfm-hint', style: 'margin-bottom:6px' }, t)));
				return;
			}
			dskBody.replaceChildren(...d.disks.map(k => {
				const dir = k.mount.replace(/\/$/, '') + '/nightfall', used = cur === dir || cur.indexOf(k.mount.replace(/\/$/, '') + '/') === 0;
				return E('div', { class: 'nfm-dsk' }, [
					E('div', { class: 'nfm-dsk-i' }, [ E('b', {}, k.mount), E('span', { class: 'nfm-note-s' }, k.dev + ' · ' + k.fs + ' · ' + fmtBytes(k.size_kb * 1024) + _(', свободно ') + fmtBytes(k.free_kb * 1024)) ]),
					used ? E('button', { type: 'button', class: 'nfm-btn', click: () => setPersist('', 0, _('Сохранение истории на накопитель выключено, история снова только в памяти.')) }, _('✓ История здесь · отключить'))
						: E('button', { type: 'button', class: 'nfm-btn', click: () => setPersist(dir, 1, _('Готово: история сохраняется в ') + dir + _(' раз в час и переживёт перезагрузку роутера.')) }, _('Хранить историю здесь')) ]);
			}));
		}

		const cfgBoolKeys = new Set([ 'PERSIST_ANY', 'JOURNAL', 'WIFI_HIST', 'NEWDEV', 'LITE', 'APPS', 'TG', 'TG_ALERTS', 'TG_RECOVERY_NOTICE', 'FAN_ALERTS', 'TG_BOT', 'TG_CLEAN', 'TG_UPDATES', 'TG_SEC', 'TG_WIDGETS' ]);
		function cfgField(k) {
			const field = CFG_FIELDS.find(f => f[0] === k);
			if (!field) return null;
			const [ key, label, unit, type, placeholder, options ] = field;
			if (cfgBoolKeys.has(key)) {
				cfgInputs[key] = E('input', { class: 'nfm-toggle', type: 'checkbox', role: 'switch', 'aria-label': label });
				const hint = key === 'LITE' ? _('Опрос раз в 60 с. Учёт по приложениям и история Wi-Fi будут приостановлены.') :
					key === 'PERSIST_ANY' ? _('Запись ускоряет износ памяти. Следите за свободным местом.') : '';
				const text = label.replace(/\s*\(0\/1\)$/, '');
				const caption = hint ? E('span', {}, [ text, E('small', { class: 'nfm-note-s', id: 'nfm-hint-' + key }, hint) ]) : text;
				if (hint) cfgInputs[key].setAttribute('aria-describedby', 'nfm-hint-' + key);
				return cfgRows[key] = E('label', { class: 'nfm-cfg-i nfm-cfg-toggle' }, [ caption, E('span', { class: 'nfm-cfg-f' }, cfgInputs[key]) ]);
			}
			if (type === 'select') {
				cfgInputs[key] = E('select', { class: 'nfm-sel nfm-in', 'aria-label': label }, (options || []).map(([ value, text ]) => E('option', { value }, text)));
			} else {
				cfgInputs[key] = E('input', { class: 'nfm-in', type: type || 'number', placeholder: placeholder || '', 'aria-label': label });
			}
			return cfgRows[key] = E('label', { class: 'nfm-cfg-i' + (!type || type === 'number' ? ' nfm-cfg-number' : '') }, [ label,
				E('span', { class: 'nfm-cfg-f' }, [ cfgInputs[key], unit ? E('em', {}, unit) : '' ]) ]);
		}
		function cfgGroup(title, keys, extra, cls) {
			const icons = {
				[_('Температура и память')]: [ 'path', { d: 'M14 13.5V5a3 3 0 0 0-6 0v8.5a5 5 0 1 0 6 0ZM11 10v7m6-11h3m-3 4h2' } ],
				[_('Процессор и соединения')]: [ 'fragment', [
					[ 'rect', { x: 6, y: 6, width: 12, height: 12, rx: 2 } ],
					[ 'path', { d: 'M9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4' } ]
				] ],
				[_('Проверка интернета')]: [ 'fragment', [
					[ 'circle', { cx: 12, cy: 12, r: 9 } ],
					[ 'path', { d: 'M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18' } ]
				] ],
				[_('Замер скорости')]: [ 'fragment', [
					[ 'path', { d: 'M4 19a9 9 0 1 1 16 0' } ],
					[ 'path', { d: 'm12 13 4-5M7 19h10' } ],
					[ 'circle', { cx: 12, cy: 13, r: 1 } ]
				] ],
				[_('Хранение истории и резервные копии')]: [ 'fragment', [
					[ 'ellipse', { cx: 12, cy: 5, rx: 8, ry: 3 } ],
					[ 'path', { d: 'M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3' } ]
				] ],
				[_('Режим мониторинга')]: [ 'path', { d: 'M2 12h5l3-9 4 18 3-9h5' } ],
				[_('Вентилятор')]: [ 'fragment', [
					[ 'circle', { cx: 12, cy: 12, r: 2 } ],
					[ 'path', { d: 'M10 11C4 0 19 0 15 6l-2 4m0 4c6 11-9 11-5 5l2-5m1 0C0 20 0 5 6 9l4 2m4 0c11-6 11 9 5 5l-5-2' } ]
				] ]
			};
			function cfgIcon() {
				const spec = icons[title] || [ 'circle', { cx: 12, cy: 12, r: 8 } ];
				const svg = SVG('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' });
				if (spec[0] === 'fragment')
					spec[1].forEach(([ tag, attrs ]) => svg.appendChild(SVG(tag, attrs)));
				else
					svg.appendChild(SVG(spec[0], spec[1]));
				return svg;
			}
			const group = E('details', { class: 'nfm-cfg-g' + (cls ? ' ' + cls : '') }, [
				E('summary', { class: 'nfm-cfg-head' }, [
					E('span', { class: 'nfm-cfg-icon', 'aria-hidden': 'true' }, cfgIcon()),
					E('span', { class: 'nfm-cfg-heading' }, title),
					E('span', { class: 'nfm-cfg-chevron', 'aria-hidden': 'true' })
				]),
				E('div', { class: 'nfm-cfg-body' }, [
					E('div', { class: 'nfm-cfg' }, keys.map(cfgField).filter(Boolean)),
					extra || ''
				])
			]);
			group.open = keys.includes('LITE') || !window.matchMedia('(max-width:680px)').matches;
			return group;
		}
		const fanSettingsHint = E('div', { class: 'nfm-note-s' });
		function renderFanSettings() {
			const mode = cfgInputs.FAN_MODE.value || 'auto';
			const manual = mode === 'manual';
			for (const key of [ 'FAN_PWM_PATH', 'FAN_PWM_MAX', 'FAN_RPM_PATH' ])
				if (cfgRows[key]) cfgRows[key].style.display = manual ? '' : 'none';
			fanSettingsHint.textContent = mode === 'auto'
				? _('Nightfall найдёт каналы PWM и показания RPM, если их передаёт драйвер.')
				: mode === 'manual'
					? _('Укажите PWM-путь внутри /sys. Максимум берётся из соседнего файла *_max; если его нет — из поля ниже. RPM-путь необязателен. Все значения только читаются.')
					: _('Сбор данных вентилятора отключён. График и плитка не будут показывать значения вентилятора.');
		}
		const backup = E('div', { class: 'nfm-cfg-backup' }, [
			E('button', { type: 'button', class: 'nfm-act', click: () => {
				backupMsg.textContent = _('Создаю и проверяю резервную копию…');
				fs.exec('/usr/libexec/nightfall-backup', [ 'create' ]).then(r => {
					backupMsg.textContent = trBackupOut(((r.stdout || '') + (r.stderr || '')).trim()) || _('Нет ответа от архиватора.');
				}).catch(e => { backupMsg.textContent = _('Не удалось создать копию: ') + trBackupOut(String((e && e.message) || e)); });
			} }, _('Создать резервную копию')),
			backupMsg
		]);
		const cfgCard = card(_('Настройки мониторинга'), E('div', {}, [
			E('div', { class: 'nfm-cfg-layout' }, [
				E('div', { class: 'nfm-cfg-column' }, [
					cfgGroup(_('Режим мониторинга'), [ 'LITE', 'APPS', 'WIFI_HIST', 'JOURNAL', 'NEWDEV' ]),
					cfgGroup(_('Проверка интернета'), [ 'PING_TARGET', 'PING_TARGET2' ],
						E('div', { class: 'nfm-note-s' }, _('Чтобы отключить проверку, очистите основной адрес.')), 'nfm-cfg-ping'),
					cfgGroup(_('Замер скорости'), [ 'SPEED_URL', 'SPEED_STREAMS' ]),
					cfgGroup(_('Вентилятор'), [ 'FAN_MODE', 'FAN_PWM_PATH', 'FAN_PWM_MAX', 'FAN_RPM_PATH' ], fanSettingsHint)
				]),
				E('div', { class: 'nfm-cfg-column' }, [
					cfgGroup(_('Температура и память'), [ 'TEMP_WARN', 'TEMP_CRIT', 'MEM_MIN_PCT', 'FLASH_MAX_PCT' ]),
					cfgGroup(_('Процессор и соединения'), [ 'CPU_MAX_PCT', 'CPU_MINUTES', 'CT_MAX_PCT' ]),
					cfgGroup(_('Хранение истории и резервные копии'), [ 'PERSIST_DIR', 'PERSIST_HOURS', 'HIST_DAYS', 'BACKUP_KEEP', 'PERSIST_ANY' ], backup)
				])
			]),
			E('div', { class: 'nfm-cfg-actions' }, [
				E('button', { type: 'button', class: 'nfm-act', click: saveCfg }, _('✓ Сохранить и применить')),
				E('button', { type: 'button', class: 'nfm-act', click: () => (S.cfg ? Promise.resolve(S.cfg) : callCfg([ 'get' ]).then(c => (S.cfg = c))).then(c => fillCfg(c && c.defaults, true)) }, _('Значения по умолчанию')),
				E('button', { type: 'button', class: 'nfm-act', click: () => copyDiag() }, _('Скопировать диагностику')),
				cfgMsg
			]),
			E('details', { class: 'nfm-cfg-help' }, [
				E('summary', { class: 'nfm-disclosure-summary' }, [ E('span', { class: 'nfm-disclosure-chevron', 'aria-hidden': 'true' }), E('span', { class: 'nfm-disclosure-title' }, _('Справка по настройкам')) ]),
				E('div', {}, _('Настройки вступают в силу после сохранения. Сборщик перезапустится, история сохранится. Для хранения истории используйте USB или SD. Путь внутри /overlay требует разрешения на запись во внутреннюю память. Пути / и /rom запрещены. Резервные копии хранятся отдельно в nightfall-backups, без накопителя — временно в /tmp.'))
			])
		]), 'nfm-cfg-settings-card');
		// Telegram registers its own fields (including FAN_ALERT_*) after this panel is built.
		const settingsKeys = Object.keys(cfgInputs);
		cfgInputs.FAN_MODE.addEventListener('change', renderFanSettings);
		renderFanSettings();

		const flashBox = E('div');

		/* General monitor settings stay separate from the Telegram Control Center. */
		const settingsTab = E('div', { class: 'nfm-settings', hidden: true }, [
			E('div', { class: 'nfm-grid' }, [ cfgCard ])
		]);

		/* Backend /usr/libexec/nightfall-backup streams Russian progress/error
		   texts; rebuild the known shapes through catalog templates at display
		   time. Unknown texts pass through unchanged. */
		function trBackupOut(tx) {
			if (typeof tx !== 'string') return tx;
			return tx.split('\n').map(trBackup).join('\n');
		}

		function trCfgErr(tx) {
			if (typeof tx !== 'string') return tx;
			var m;
			var exact = {
				'PERSIST_DIR: для внутренней флеш-памяти включите «Разрешить сохранение на встроенный накопитель»': 1,
				'PERSIST_DIR: недопустимые символы': 1, 'PERSIST_DIR: нужен абсолютный путь': 1,
				'PERSIST_DIR: слишком длинный путь': 1, 'PERSIST_DIR: этот системный путь запрещён': 1,
				'SPEED_URL: недопустимые символы (разрешены буквы, цифры и . _ ~ : / ? = % + -)': 1,
				'SPEED_URL: нужен адрес http:// или https://': 1, 'SPEED_URL: слишком длинный адрес': 1,
				'TEMP_WARN должен быть меньше TEMP_CRIT': 1,
				'TG_CHAT: нужен числовой chat id': 1, 'TG_IFACE: нужно имя интерфейса, например wg0': 1,
				'TG_PROXY: нужен адрес вида socks5h://127.0.0.1:1080 или http://host:port': 1,
				'TG_REPORT: время вида 21:00 или пусто': 1,
				'TG_TOKEN: ожидался токен вида 123456:ABC… от @BotFather': 1,
				'TG_USERS: числовые id через запятую, например 123456789,987654321': 1,
				'картинка пустая или слишком большая': 1, 'настройки темы пустые или слишком большие': 1,
				'недопустимые символы': 1, 'некорректный JSON': 1, 'нет параметров': 1,
				'не удалось записать картинку': 1, 'не удалось записать конфигурацию': 1,
				'не удалось записать настройки темы': 1, 'не удалось записать фото': 1,
				'нужна картинка png, webp или jpeg': 1, 'нужно фото webp или jpeg': 1,
				'ожидался JSON-объект': 1, 'фото пустое или слишком большое': 1,
				'Бот пока ничего не получал. Откройте бота в Telegram, нажмите Start или напишите ему любое сообщение и повторите.': 1,
				'не найден nightfall-backup': 1, 'не удалось подготовить каталог состояния': 1,
				'не удалось сохранить ссылку на архив': 1, 'не указан chat id': 1, 'не указан токен бота': 1,
				'резервная копия создана, но архив не найден': 1,
				'неверный MAC-адрес': 1,
				'нет способа отправить пакет: установите пакет etherwake (opkg install etherwake или apk add etherwake)': 1,
				'не удалось записать список': 1, 'не удалось записать список групп': 1, 'не удалось записать список устройств': 1,
				'Выберите доступный VPN-выход': 1, 'Укажите VPN-выход для проверки': 1,
				'Выход Steer не готов: интерфейс, таблица или маршрут не прошли базовую проверку': 1,
				'Выход Steer сейчас не готов. Другой активный выход сохранён; отказ текущего выхода блокируется.': 1,
				'Для режима через прокси укажите адрес': 1, 'Для подключения через прокси укажите адрес прокси': 1,
				'Команда ip не найдена': 1, 'Команда su не найдена': 1, 'adduser не найден': 1,
				'Неизвестный режим маршрутизации Telegram': 1, 'Неизвестный тип VPN-выхода': 1,
				'Некорректное имя выхода Steer': 1, 'Некорректный UID пользователя Telegram': 1,
				'Недопустимый UID пользователя Telegram': 1,
				'Нет временного места': 1, 'Нет свободного приоритета policy routing': 1,
				'Нет свободной таблицы маршрутизации Telegram': 1,
				'Не удалось получить steer status; другой активный выход сохранён, отказ текущего выхода заблокирован': 1,
				'Не удалось получить блокировку маршрута': 1,
				'Не удалось установить egress guard для VPN-интерфейса': 1,
				'Не удалось установить метку и egress guard Steer для Telegram': 1,
				'Проверка маршрута Steer не прошла; Telegram заблокирован без обхода через WAN': 1,
				'Проверка маршрута VPN-интерфейса не прошла; Telegram заблокирован без обхода через WAN': 1,
				'Ядро не поддерживает uidrange policy routing': 1,
				'небезопасный каталог теста Telegram': 1, 'не удалось защитить каталог теста Telegram': 1,
				'не удалось создать каталог теста Telegram': 1,
				'недостаточно места в /tmp для временной копии резервного архива': 1,
				'не удалось подготовить временную копию для отправки': 1,
				'не удалось подготовить файл для VPN-маршрута Telegram': 1,
				'не удалось проверить свободное место для отправки резервной копии': 1,
				'проверка Telegram завершилась без результата': 1,
				'Не найдена команда chown для временных файлов Telegram': 1,
				'Не найдена команда su для изолированного VPN-маршрута': 1,
				'Не найден модуль маршрутизации Telegram': 1, 'Не создан системный пользователь Telegram': 1,
				'не найден curl (apk add curl)': 1
			};
			if (exact[tx]) return _(tx);
			if ((m = /^(\S+): допустимо от (\S+) до (\S+)$/.exec(tx))) return _('%s: допустимо от %s до %s').format(m[1], m[2], m[3]);
			if ((m = /^(\S+): нужно число$/.exec(tx))) return _('%s: нужно число').format(m[1]);
			if ((m = /^(\S+): допустимо 0 или 1$/.exec(tx))) return _('%s: допустимо 0 или 1').format(m[1]);
			if ((m = /^(\S+): недопустимые символы$/.exec(tx))) return _('%s: недопустимые символы').format(m[1]);
			if ((m = /^(\S+): слишком длинное значение$/.exec(tx))) return _('%s: слишком длинное значение').format(m[1]);
			if ((m = /^неизвестный параметр: (\S+)$/.exec(tx))) return _('неизвестный параметр: %s').format(m[1]);
			if ((m = /^VPN-интерфейс (\S+) сейчас не поднят$/.exec(tx))) return _('VPN-интерфейс %s сейчас не поднят').format(m[1]);
			if ((m = /^Интерфейс (\S+) не распознан как VPN-туннель или point-to-point$/.exec(tx))) return _('Интерфейс %s не распознан как VPN-туннель или point-to-point').format(m[1]);
			if ((m = /^Интерфейс (\S+) сейчас не активен$/.exec(tx))) return _('Интерфейс %s сейчас не активен').format(m[1]);
			if ((m = /^Не удалось создать IPv4-маршрут через (\S+)$/.exec(tx))) return _('Не удалось создать IPv4-маршрут через %s').format(m[1]);
			if ((m = /^Не удалось создать временный маршрут через (\S+)$/.exec(tx))) return _('Не удалось создать временный маршрут через %s').format(m[1]);
			if ((m = /^Проверка маршрута Steer не пройдена для (\S+); другой активный выход сохранён, отказ текущего выхода заблокирован$/.exec(tx))) return _('Проверка маршрута Steer не пройдена для %s; другой активный выход сохранён, отказ текущего выхода заблокирован').format(m[1]);
			if ((m = /^Не найден (\S+); обновите пакет Nightfall целиком$/.exec(tx))) return _('Не найден %s; обновите пакет Nightfall целиком').format(m[1]);
			if ((m = /^Не удалось передать временный файл Telegram пользователю (\S+)$/.exec(tx))) return _('Не удалось передать временный файл Telegram пользователю %s').format(m[1]);
			return tx ? _(tx) : tx;
		}

		function trBackup(tx) {
			if (typeof tx !== 'string') return tx;
			var exact = {
				'Архив проверен. Состав:': 1, 'Блок принят.': 1, 'Временная загрузка удалена.': 1,
				'Загрузка начата.': 1, 'Настройки Nightfall восстановлены.': 1,
				'TG_TOKEN и TG_PROXY не включены. Сетевые настройки OpenWrt не включены.': 1,
				'Сетевые настройки OpenWrt не менялись. TG_TOKEN сохранён из текущей конфигурации.': 1,
				'Перезапустите сборщик: /etc/init.d/nightfall-collector restart': 1,
				'Предварительный просмотр завершён. Для восстановления выполните:': 1,
				'Проверьте TG_PROXY и при необходимости задайте его заново.': 1,
				'архив изменился или прочитан не полностью': 1, 'архив не найден': 1,
				'архив не найден или недоступен для чтения': 1, 'архив повреждён или не является gzip-архивом': 1,
				'архив пустой': 1, 'архив пустой или превышает 5 МБ': 1,
				'архив содержит недопустимые пути или файлы': 1, 'в архиве нет настроек Nightfall': 1,
				'в архиве обнаружены ссылки или специальные файлы': 1, 'в архиве отсутствует манифест': 1,
				'в распакованной копии обнаружена символическая ссылка': 1,
				'внешний накопитель отключился до создания копии': 1,
				'восстановление отменено; исходные настройки возвращены': 1,
				'загрузка не найдена': 1, 'запрошен пустой блок за концом архива': 1,
				'идентификатор загрузки уже используется': 1, 'имя архива должно оканчиваться на .tar.gz': 1,
				'каталог резервных копий не может быть символической ссылкой': 1,
				'контрольные суммы не совпали; восстановление запрещено': 1,
				'КРИТИЧЕСКАЯ ОШИБКА: не удалось полностью вернуть исходные настройки. Проверьте /etc вручную': 1,
				'на роутере не найдены файлы настроек Nightfall': 1, 'небезопасный каталог резервных копий': 1,
				'неверные параметры загрузки': 1, 'неверный идентификатор загрузки': 1, 'неверный размер блока': 1,
				'недопустимое имя архива': 1, 'недопустимые символы блока': 1, 'неизвестный режим': 1,
				'не найден sha256sum': 1, 'не найден tar': 1,
				'не найдена base64. Установите пакет coreutils-base64 (apk add coreutils-base64) или используйте сборку BusyBox с applet base64': 1,
				'не удалось безопасно декодировать архив': 1, 'не удалось безопасно начать загрузку': 1,
				'не удалось выделить блок архива': 1, 'не удалось закодировать блок архива': 1,
				'не удалось записать блок': 1, 'не удалось определить размер архива': 1, 'не удалось открыть /etc': 1,
				'не удалось передать кодированный блок': 1, 'не удалось подготовить архив': 1,
				'не удалось подготовить временные файлы': 1, 'не удалось подготовить временный блок': 1,
				'не удалось подготовить защищённый файл секретов': 1, 'не удалось подготовить конфигурацию': 1,
				'не удалось подготовить транзакцию восстановления': 1, 'не удалось посчитать контрольные суммы': 1,
				'не удалось проверить архив': 1, 'не удалось проверить кодированный блок': 1,
				'не удалось проверить прочитанный блок': 1, 'не удалось проверить размер блока': 1,
				'не удалось прочитать архив': 1, 'не удалось распаковать архив': 1, 'не удалось собрать архив': 1,
				'не удалось создать временный каталог': 1, 'не удалось создать каталог назначения': 1,
				'не удалось создать каталог резервных копий': 1, 'не удалось сохранить TG_PROXY': 1,
				'не удалось сохранить TG_TOKEN': 1, 'не удалось сохранить архив': 1,
				'не удалось сохранить текущие секреты': 1, 'не удалось удалить секреты из копии': 1,
				'смещение за пределами архива': 1, 'созданный gzip-архив не прошёл проверку целостности': 1,
				'созданный tar-архив не прошёл проверку состава': 1, 'создан пустой архив': 1,
				'точка монтирования изменилась; резервная копия не создана': 1, 'укажите путь к архиву': 1
			};
			if (exact[tx]) return _(tx);
			var m;
			if ((m = /^Архив загружен: (.+)$/.exec(tx))) return _('Архив загружен: %s').format(m[1]);
			if ((m = /^архив не найден: (.+)$/.exec(tx))) return _('архив не найден: %s').format(m[1]);
			if ((m = /^Ошибка: (.+)$/.exec(tx))) return _('Ошибка: %s').format(m[1]);
			if ((m = /^Резервная копия создана: (.+)$/.exec(tx))) return _('Резервная копия создана: %s').format(m[1]);
			if ((m = /^Файлов: (\d+)$/.exec(tx))) return _('Файлов: %s').format(m[1]);
			if ((m = /^неполный base64-блок: (\d+) вместо (\d+) символов$/.exec(tx))) return _('неполный base64-блок: %s вместо %s символов').format(m[1], m[2]);
			if ((m = /^неполный блок архива: (\d+) из (\d+) байт$/.exec(tx))) return _('неполный блок архива: %s из %s байт').format(m[1], m[2]);
			if ((m = /^не удалось подготовить (.+)$/.exec(tx))) return _('не удалось подготовить %s').format(m[1]);
			if ((m = /^не удалось скопировать (.+)$/.exec(tx))) return _('не удалось скопировать %s').format(m[1]);
			if ((m = /^не удалось создать каталог (.+)$/.exec(tx))) return _('не удалось создать каталог %s').format(m[1]);
			if ((m = /^небезопасный тип текущего файла (\/etc\/\S+); восстановление остановлено$/.exec(tx))) return _('небезопасный тип текущего файла %s; восстановление остановлено').format(m[1]);
			if ((m = /^не удалось сохранить текущий файл (\/etc\/\S+)$/.exec(tx))) return _('не удалось сохранить текущий файл %s').format(m[1]);
			if ((m = /^Ошибка установки (\/etc\/\S+)\. Возвращаю исходные настройки…$/.exec(tx))) return _('Ошибка установки %s. Возвращаю исходные настройки…').format(m[1]);
			if ((m = /^Хранилище: USB\/SD \((\S+)\); оставляем последние (\d+) копий\.$/.exec(tx))) return _('Хранилище: USB/SD (%s); оставляем последние %s копий.').format(m[1], m[2]);
			if ((m = /^Хранилище: временное \((\S+)\); постоянный USB\/SD не обнаружен или PERSIST_DIR не настроен\.$/.exec(tx))) return _('Хранилище: временное (%s); постоянный USB/SD не обнаружен или PERSIST_DIR не настроен.').format(m[1]);
			return tx;
		}

		function fillCfg(v, settingsOnly = false) {
			if (!v) { cfgMsg.textContent = _('Настройки недоступны: нужна служба сборщика и обновлённый пакет.'); return; }
			cfgMsg.textContent = '';
			for (const k of settingsOnly ? settingsKeys : Object.keys(cfgInputs)) {
				if (cfgBoolKeys.has(k)) cfgInputs[k].checked = String(v[k] == null ? (k === 'TG_RECOVERY_NOTICE' ? '1' : '0') : v[k]) === '1';
				else cfgInputs[k].value = v[k] != null ? v[k] : '';
			}
			renderFanSettings();
		}

		function saveCfg() {
			const args = [ 'set' ].concat(settingsKeys.map(k => k + '=' + (cfgBoolKeys.has(k) ? (cfgInputs[k].checked ? '1' : '0') : cfgInputs[k].value.trim())));
			callCfg(args).then(r => {
				if (r && r.ok) {
					cfgMsg.textContent = _('Сохранено, сборщик перезапущен.');
					S.at.alerts = 0; S.at.hist = 0;
					callCfg([ 'get' ]).then(c => { S.cfg = c; if (c) fillCfg(c.values, true); cfgMsg.textContent = _('Сохранено, сборщик перезапущен.'); });
					window.setTimeout(() => { cfgMsg.textContent = ''; }, 5000);
				}
				else ui.addNotification(null, E('p', {}, _('Не сохранено: ') + (trCfgErr((r && r.error) || '') || _('нет ответа от nightfall-config'))), 'danger');
			});
		}

		function buildDiag(hd, cfg) {
			// A shareable report is an allowlist, not a settings dump with a few redactions.
			const out = [], d = S.last || {}, h = hd || {}, info = h.info || {};
			const ver = x => /^[0-9]+(?:[.-][0-9A-Za-z]+){1,5}$/.test(String(x || '')) ? String(x) : '–';
			const num = x => Number.isFinite(x) ? String(x) : '–';
			out.push(_('Nightfall monitor — диагностика, ') + new Date().toLocaleString(NF_LOC));
			out.push('OpenWrt ' + ver((board.release || {}).version) + ' · Linux ' + ver(board.kernel));
			if (d.up != null) out.push(_('Аптайм: %s · нагрузка %s').format(fmtUptime(+d.up || 0), (d.load || []).map(x => nf2.format(+x || 0)).join(' / ')));
			if (d.mem) out.push(_('Память: занято %s из %s, кеш %s, swap %s из %s').format(fmtMB(d.mem.total - d.mem.avail), fmtMB(d.mem.total), fmtMB(d.mem.cached + d.mem.buffers), fmtMB(d.mem.swap - d.mem.swapfree), fmtMB(d.mem.swap)));
			if (d.flash) out.push(_('Флеш: %s из %s · /tmp %s').format(fmtMB(d.flash[1]), fmtMB(d.flash[0]), d.tmp ? fmtMB(d.tmp[1]) : '–'));
			if (d.ct) out.push(_('Соединения: %s из %s').format(num(d.ct[0]), num(d.ct[1])));
			out.push(_('Wi-Fi клиентов: %s').format(S.wifi ? S.wifi.length : '–'));
			out.push('Collector: ' + (info.started ? 'on' : '–') + '; persistence: ' + (info.persist === '1' ? 'on' : 'off'));
			const last = (h.rows || []).slice(-1)[0];
			if (last) out.push(_('Последний замер: CPU %s%%, память %s%%, температура %s, задержка шлюз %s / интернет %s').format(num(last[1]), num(last[2]), last[3] < 0 ? '–' : num(last[3]) + '°C', last[6] < 0 ? '–' : num(last[6]), last[7] < 0 ? '–' : num(last[7])));
			const v = cfg && cfg.values || {};
			const allowed = [ 'TEMP_WARN','TEMP_CRIT','CPU_MAX_PCT','MEM_MIN_PCT','HIST_DAYS','PERSIST_HOURS','LITE','APPS','WIFI_HIST','JOURNAL','DNS_KEEP_HOURS' ];
			out.push(_('Настройки: ') + allowed.filter(k => /^\d{1,3}$/.test(v[k])).map(k => k + '=' + v[k]).join(' '));
			out.push(_('Активные предупреждения: ') + (h.active || []).length);
			// Free-form event, service, sensor, device and interface names may contain identifiers.
			return out.join('\n');
		}

		function copyDiag(save) {
			const nf=window.Nightfall;
			if(nf?.prefs?.().ovSafeDiag===true&&typeof nf.openSafeReport==='function'){
				const last=S.alerts?.last?.[0],fresh=Array.isArray(last)&&Number.isFinite(S.alerts.now)&&S.alerts.now>=last[0]&&S.alerts.now-last[0]<=90;
				const current=Number.isFinite(S.lastReceived)&&Date.now()/1000-S.lastReceived<=90, d=current?S.last:null, m=d?.mem;
				const data={firmware:board?.release?.version,cpu:current?S.cpuNow?.pct:null,mem:m&&m.total>0?100*(m.total-m.avail)/m.total:null,temp:current?S.temps?.main:null,ping:fresh&&last[7]>=0?last[7]:null,online:fresh?last[7]>=0&&!(S.alerts.active||[]).some(a=>a[0]==='wan'):null};
				if(!nf.openSafeReport(data,{download:!!save}))ui.addNotification(null,E('p',{},_('Не удалось открыть предпросмотр отчёта')),'danger');
				return;
			}
			Promise.all([ callHistory([ 'series', 'fine' ]), callCfg([ 'get' ]) ]).then(([ hd, cfg ]) => {
				const text = buildDiag(hd || {}, cfg);
				if (save) {
					const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
					const link = E('a', { href: url, download: 'nightfall-diagnostics.txt' });
					document.body.appendChild(link);
					link.click();
					link.remove();
					setTimeout(() => URL.revokeObjectURL(url), 30000);
					return;
				}
				const ta = E('textarea', { class: 'nfm-diag', readonly: '' }, [ text ]);
				const fallback = () => {
					ui.showModal(_('Диагностика'), [
						E('p', {}, _('Автоматически скопировать не удалось. Выделите текст и скопируйте вручную (Ctrl+C).')), ta,
						E('div', { class: 'button-row' }, [ E('button', { class: 'btn', click: ui.hideModal }, _('Закрыть')) ]) ]);
					ta.select();
				};
				const ok = () => ui.addNotification(null, E('p', {}, _('Диагностика скопирована в буфер обмена. IP- и MAC-адреса устройств в неё не входят.')), 'success');
				const legacy = () => {
					const t = E('textarea', { style: 'position:fixed;opacity:0' }, [ text ]);
					document.body.appendChild(t); t.select();
					let res = false;
					try { res = document.execCommand('copy'); } catch (e) {}
					t.remove();
					return res ? ok() : fallback();
				};
				if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(ok, legacy);
				else legacy();
			}).catch(err => ui.addNotification(null, E('p', {}, _('Не удалось выполнить: ') + (err.message || err)), 'danger'));
		}

		/* ---------- хранение истории и износ флеш-памяти ---------- */
		function renderFlash() {
			const i = (S.hist && S.hist.info) || (S.jrn && S.jrn.info) || (S.spd && S.spd.info) || null;
			if (!i) { flashBox.replaceChildren(E('div', { class: 'nfm-empty' }, _('Загружаю…'))); return; }
			const storagePath = ((S.cfg && S.cfg.values) || {}).PERSIST_DIR || '…';
			const hrs = +i.persist_hours || 6, kb = +i.persist_kb || 0;
			const rows = [
				[ _('Графики и события'), _('в памяти роутера (/tmp), на флеш-память не пишутся') ],
				[ _('Журнал обрывов и перезагрузок'), i.journal === '1' ? _('на флеш, одна короткая запись на событие, не больше 200 строк') : _('выключен') ],
				[ _('Сохранение между перезагрузками'), i.persist === '1' ? _('в %s раз в %s ч').format(storagePath, hrs) + (kb ? _(', до %s КБ за раз').format(nf0.format(kb)) : '') + _(', неизменённые файлы пропускаются') : _('выключено, история обнуляется при перезагрузке') ]
			];
			const est = i.persist === '1' && kb ? kb * 24 / hrs : 0;
			flashBox.replaceChildren(
				...(i.persist_error === '1' ? [ E('div', { class: 'nfm-hint', style: 'border-color:#e5484d' }, [
					E('b', { class: 'nfm-warn' }, _('Не удалось сохранить историю. ')),
					_('Проверьте, подключён ли накопитель, существует ли папка и есть ли права на запись. После исправления сборщик повторит сохранение автоматически.')
				]) ] : []),
				...(i.persist_blocked === '1' ? [ E('div', { class: 'nfm-hint', style: 'border-color:#e5484d' }, [ E('b', { class: 'nfm-warn' }, _('Запись заблокирована. ')),
					_('Папка %s находится на встроенной флеш-памяти роутера, её нельзя изнашивать. Укажите папку на USB или SD-карте. Если это eMMC, SSD или SD-карта, которую можно писать, поставьте «Разрешить сохранение на встроенный накопитель» в 1.').format(storagePath) ]) ] : []),
				E('div', { class: 'nfm-lst' }, rows.map(([ a, b ]) => E('div', {}, [ E('b', {}, a), E('div', { class: 'nfm-note-s' }, b) ]))),
				E('div', { class: 'nfm-note-s', style: 'margin-top:10px' }, est
					? _('Оценка записи на накопитель: около %s %s в сутки.').format(nf0.format(est / 1024 > 1 ? est / 1024 : est), est / 1024 > 1 ? _('МБ') : _('КБ'))
					: _('Запись на накопитель не ведётся, износ флеш-памяти минимален. Чтобы переживать перезагрузки, укажите папку на USB/SD в настройках ниже.')));
		}

		return { settingsTab, copyDiag, cfgBoolKeys, cfgInputs, cfgField, trCfgErr,
			fillCfg, renderDisks, flashBox, dskBody, loadDisks, dskMsg,
			renderFlash };
	}
});
