'use strict';
'require baseclass';

const NOTIFYBIN = '/usr/libexec/nightfall-notify';

return baseclass.extend({
	build({ S, card, fs, Styles, Telegram, CFG,
		cfgBoolKeys, cfgInputs, cfgField, callCfg, trCfgErr, fillCfg,
		renderDisks }) {
		const {
			tgPageIcon, tgEventClock, tgAgo, tgApiStats, tgLine, tgBreakdown,
			tgCallsView, tgRing, tgBars, tgClock, tgStatFor, tgHistoryParts
		} = Telegram;

		/* Telegram: сначала сохраняем введённое, потом просим роутер определить chat id или отправить проверочное сообщение */
		const tgMsg = E('div', { class: 'nfm-note-s', style: 'margin-top:6px' });
		const TG_CFG_KEYS = [ 'TG', 'TG_ALERTS', 'FAN_ALERTS', 'FAN_ALERT_PWM', 'FAN_ALERT_HOLD', 'FAN_ALERT_RISE', 'FAN_ALERT_COOLDOWN', 'TG_BOT', 'TG_CLEAN', 'TG_UPDATES', 'TG_SEC', 'TG_WIDGETS', 'TG_REPORT', 'TG_TOKEN', 'TG_CHAT', 'TG_USERS', 'TG_PROXY', 'TG_IFACE', 'TG_ROUTE_MODE', 'TG_ROUTE_OUTPUT' ];
		const saveTelegramConfig = () => {
			const args = [ 'set' ].concat(TG_CFG_KEYS.map(k => k + '=' + (cfgBoolKeys.has(k) ? (cfgInputs[k].checked ? '1' : '0') : cfgInputs[k].value.trim())));
			return callCfg(args).then(r => {
				if (!(r && r.ok)) {
					tgMsg.textContent = _('Не сохранено: ') + ((r && r.error) ? trCfgErr(r.error) : _('нет ответа'));
					return null;
				}
				return r;
			});
		};
		const notifyExec = args => Promise.resolve().then(() => fs.exec(NOTIFYBIN, args)).then(res => {
			try { return JSON.parse(res.stdout || '{}'); }
			catch (e) { return { ok: false, error: _('Некорректный ответ nightfall-notify') }; }
		}).catch(err => ({ ok: false, error: _('Ошибка RPC запуска nightfall-notify: ') + ((err && err.message) || String(err)) }));
		const tgRequestWithTimeout = (promise, onTimeout) => new Promise(resolve => {
			let settled = false;
			const timer = window.setTimeout(() => {
				if (settled) return;
				settled = true;
				resolve(onTimeout());
			}, 20000);
			Promise.resolve(promise).then(value => {
				if (settled) return;
				settled = true;
				window.clearTimeout(timer);
				resolve(value);
			}, err => {
				if (settled) return;
				settled = true;
				window.clearTimeout(timer);
				resolve({ ok: false, error: (err && err.message) || String(err) });
			});
		});
		const notifyExecHistory = args => Promise.resolve().then(() => fs.exec(NOTIFYBIN, args)).then(res => {
			const stdout = res && typeof res.stdout === 'string' ? res.stdout : '';
			const stderr = res && typeof res.stderr === 'string' ? res.stderr : '';
			const diag = { code: res && res.code, stdoutLength: stdout.length, stderr: stderr.slice(0, 240), parsed: false, keys: [] };
			try {
				const data = JSON.parse(stdout || '{}');
				diag.parsed = true;
				diag.keys = data && typeof data === 'object' ? Object.keys(data).slice(0, 12) : [];
				diag.responseOk = !!(data && data.ok);
				diag.hasProbe = !!(data && data.probe);
				diag.hasBot = !!(data && data.bot);
				diag.hasStat = !!(data && data.stat);
				diag.apiIsArray = !!(data && Array.isArray(data.api));
				diag.apiSamples = data && Array.isArray(data.api) ? data.api.length : 0;
				diag.range = args && args[1] || '24h';
				if (data && data.ok && data.bot && data.stat && Array.isArray(data.api)) {
					diag.validHistory = true;
					diag.botBuckets = data.bot.buckets && data.bot.buckets.length || 0;
					diag.scheduleEnabled = !!(data.probe && data.probe.enabled);
					diag.scheduleInterval = data.probe && data.probe.interval;
					diag.scheduleNext = data.probe && data.probe.next;
				}
				/* Carry diagnostics with the response; only the active consumer may publish them. */
				if (data && typeof data === 'object') data._rpcDiag = diag;
				return data;
			}
			catch (e) {
				diag.parseError = (e && e.message) || String(e);
				return { ok: false, error: _('Некорректный JSON health-log: ') + diag.parseError, _rpcDiag: diag };
			}
		}).catch(err => {
			const rpcDiag = { rpcError: (err && err.message) || String(err), parsed: false };
			return { ok: false, error: _('Ошибка RPC health-log: ') + ((err && err.message) || String(err)), _rpcDiag: rpcDiag };
		});
		const runTelegramTest = () => notifyExec([ 'test-start' ]).then(started => {
			if (!started || !started.ok) return started;
			const wait = ms => new Promise(resolve => window.setTimeout(resolve, ms));
			const pollResult = attempt => notifyExec([ 'test-status' ]).then(result => {
				if (!result || result.state !== 'running') return result;
				if (attempt >= 40)
					return { ok: false, error: _('Проверка всё ещё выполняется. Повторите проверку позже; фоновый запрос продолжает работу.') };
				return wait(1000).then(() => pollResult(attempt + 1));
			});
			return wait(500).then(() => pollResult(0));
		});
		let tgTestBusy = false, tgTestRouteUnavailable = false;
		const tgTestButton = E('button', { type: 'button', class: 'nfm-act nfm-tg-test-button', click: () => tgRun('test').then(r => {
			if (r) tgMsg.textContent = r.ok ? _('Сообщение отправлено, проверьте Telegram.') : _('Не отправлено: ') + r.error;
		}) }, _('Отправить проверку'));
		const tgRun = cmd => {
			if (cmd === 'test') {
				if (tgTestBusy) return Promise.resolve(null);
				tgTestBusy = true;
				tgTestButton.disabled = true;
				tgTestButton.textContent = _('Проверяю маршрут…');
				tgMsg.textContent = _('Сначала сверяю фактический маршрут Telegram…');
				return fs.exec('/usr/libexec/nightfall-telegram-route', [ 'status' ]).then(res => {
					let status = null;
					try { status = JSON.parse(res.stdout || '{}'); } catch (e) {}
					tgTestRouteUnavailable = !(status && status.ok);
					if (status && status.ok) S.tgRouteRuntime = status;
					renderTelegram();
					const reason = telegramTestBlockReason(status, true);
					if (reason) return { ok: false, error: reason, blocked: true };
					const mode = cfgInputs.TG_ROUTE_MODE.value || (S.cfg && S.cfg.values && S.cfg.values.TG_ROUTE_MODE) || 'system';
					if (mode === 'vpn') {
						const selected = selectedTgOutput();
						cfgInputs.TG_ROUTE_MODE.value = 'vpn';
						cfgInputs.TG_ROUTE_OUTPUT.value = selected.id;
					}
					return saveTelegramConfig().then(saved => saved ? runTelegramTest() : null);
				}).catch(err => ({ ok: false, error: _('Не удалось проверить активный маршрут: ') + ((err && err.message) || String(err)) })).then(result => {
					tgTestBusy = false;
					tgTestButton.textContent = _('Отправить проверку');
					if (tgApiState && result) {
						tgApiState.textContent = (result.ok ? _('Telegram API ответил успешно.') : (result.blocked ? _('Тест не отправлен: ') : _('Проверка не пройдена: ')) + (result.error ? trCfgErr(result.error) : _('нет ответа'))) + ' · ' + new Date().toLocaleTimeString();
						tgApiState.classList.toggle('is-good', !!result.ok);
						tgApiState.classList.toggle('is-bad', !result.ok);
					}
					syncTelegramTestButton();
					return result;
				});
			}
			tgMsg.textContent = _('Сохраняю настройки Telegram…');
			return saveTelegramConfig().then(saved => saved ? notifyExec([ cmd ]) : null);
		};
		const tgTools = E('div', { class: 'nfm-tg-connection-tools' }, [
			E('details', { class: 'nfm-tg-help' }, [
				E('summary', {}, _('Как подключить бота')),
				E('div', {}, _('Создайте бота через @BotFather, вставьте токен, откройте чат с ботом и нажмите Start. Затем определите Chat ID и отправьте проверку. Команды: /status, /clients, /traffic, /apps, /speed, /help.'))
			]),
			E('div', { class: 'nfm-actions nfm-tg-connect-actions', style: 'margin:8px 0 0' }, [
				tgTestButton,
				E('button', { class: 'nfm-act', click: () => tgRun('chatid').then(r => { if (!r) return; if (r.ok) { cfgInputs.TG_CHAT.value = r.chat; callCfg([ 'set', 'TG_CHAT=' + r.chat ]); tgMsg.textContent = _('Chat id найден: ') + r.chat; } else tgMsg.textContent = r.error; }) }, _('Определить chat id')),
				E('button', { class: 'nfm-act', click: () => tgRun('backup').then(r => { if (r) tgMsg.textContent = r.ok ? _('Резервная копия отправлена в Telegram файлом (без токена бота).') : _('Не отправлено: ') + r.error; }) }, _('Резервная копия в Telegram')) ]),
			tgMsg ]);

		/* ---- Telegram control centre: settings moved here from History. ---- */
		cfgInputs.TG_IFACE = E('input', { type: 'hidden', value: '' });
		cfgInputs.TG_ROUTE_MODE = E('input', { type: 'hidden', value: '' });
		cfgInputs.TG_ROUTE_OUTPUT = E('input', { type: 'hidden', value: '' });

		const tgModeRadios = {};
		/* Keep output-card DOM stable between monitor polls so focus and pointer selection remain reliable. */
		let tgOutputSignature = null;
		const tgSteerValue = E('b', {}, _('Определение…'));
		const tgOutputCount = E('b', {}, '–');
		const tgOutputListCount = E('span', { class: 'nfm-tg-output-count' }, '–');
		const tgRouteState = E('div', { class: 'nfm-tg-state' }, _('Загрузка данных маршрутизации…'));
		const tgApiState = E('div', { class: 'nfm-tg-state' }, _('Проверка ещё не выполнялась'));
		const tgRouteStatus = E('div', { class: 'nfm-tg-state' }, _('Маршрут ещё не применён.'));
		const tgHeroRouteValue = E('b', {}, _('Загружаю состояние…'));
		const tgHeroRouteMeta = E('small', {}, _('Проверяю маршрут ядра'));
		const tgHeroRoute = E('div', { class: 'nfm-tg-hero-route is-pending', role: 'status', 'aria-live': 'polite' }, [
			E('span', { class: 'nfm-tg-hero-route-mark', 'aria-hidden': 'true' }, '↗'),
			E('span', { class: 'nfm-tg-hero-route-copy' }, [ E('small', {}, _('СЕЙЧАС ДЛЯ TELEGRAM')), tgHeroRouteValue, tgHeroRouteMeta ])
		]);
		const tgSettingsMsg = E('div', { class: 'nfm-tg-state' }, '');
		/* ---- Доступность бота и качество связи с Telegram API ---- */
		let tgHealthBusy = false, tgDetailKey = '', tgHealthLogAt = 0, tgHealthError = '', tgHealthRequest = 0, tgConfigRequest = null, tgConfigGeneration = 0, tgConfigAttemptAt = 0, tgHealthActivePromise = null, tgHealthActiveRange = '', tgHealthActiveForce = false, tgHealthPending = false, tgHealthPendingForce = false, tgHealthPendingRange = '';
		S.tgHealthSamples = S.tgHealthSamples || [];
		const tgHeroBotValue = E('b', {}, _('Проверяю…'));
		const tgHeroBotMeta = E('small', {}, _('Читаю пульс бота'));
		const tgHeroBot = E('div', { class: 'nfm-tg-hero-route nfm-tg-hero-bot is-pending', role: 'status', 'aria-live': 'polite' }, [
			E('span', { class: 'nfm-tg-hero-route-mark', 'aria-hidden': 'true' }, '…'),
			E('span', { class: 'nfm-tg-hero-route-copy' }, [ E('small', {}, _('БОТ')), tgHeroBotValue, tgHeroBotMeta ])
		]);
		const tgHealthBotBody = E('div', { class: 'nfm-tg-health-bot' }, E('div', { class: 'nfm-tg-chart-empty' }, _('Ожидаю первую проверку бота…')));
		const tgHealthApiBody = E('div', { class: 'nfm-tg-health-api' }, E('div', { class: 'nfm-tg-chart-empty' }, _('Ожидаю первую проверку Telegram API…')));
		const tgRangeOptions = [ [ '1h', _('1 час') ], [ '24h', _('24 часа') ], [ '7d', _('7 дней') ] ];
		S.tgRange = S.tgRange || '24h';
		const tgHealthRange = E('div', { class: 'nfm-tg-range', role: 'group', 'aria-label': _('Период графика') }, tgRangeOptions.map(([ value, label ]) => E('button', {
			type: 'button', class: 'nfm-act' + (S.tgRange === value ? ' is-active' : ''),
			click: () => { S.tgRange = value; renderTgHealth(); loadTgHealth(false, true, value); }
		}, label)));
		const tgHealthSchedule = E('div', { class: 'nfm-tg-note nfm-tg-schedule', role: 'status', 'aria-live': 'polite' }, _('Нет данных о расписании фоновых проверок.'));
		const tgHealthNowButton = E('button', { type: 'button', class: 'nfm-act', click: () => loadTgHealth(true) }, _('Проверить сейчас'));
		const tgHealthGrid = E('div', { class: 'nfm-tg-health-grid' }, [
			card(_('Доступность бота'), tgHealthBotBody),
			card([ _('Связь с Telegram API'), tgHealthRange ], E('div', {}, [ tgHealthApiBody, E('div', { class: 'nfm-tg-health-actions' }, [ tgHealthNowButton ]), tgHealthSchedule ]))
		]);
		const tgHealthHistoryBody = E('div', { class: 'nfm-tg-health-history-body' }, E('div', { class: 'nfm-tg-chart-empty' }, _('Ожидаю историю доступности бота…')));
		const tgDetail = E('div', { class: 'nfm-tg-detail' });
		const tgOutputList = E('div', { class: 'nfm-tg-output-list', role: 'group', 'aria-label': _('Выход VPN для Telegram') });
		const tgOutputSelection = E('div', { class: 'nfm-tg-output-selection' }, _('Выберите VPN-выход для проверки.'));
		let tgPendingOutput = null, tgProbeBusy = false, tgApplyBusy = false, tgMatrixBusy = false, tgMatrixStartedAt = 0;
		const tgProbeButton = E('button', { type: 'button', class: 'nfm-act', click: () => probeTgOutput() }, _('Проверить выбранный выход'));
		const tgMatrixButton = E('button', { type: 'button', class: 'nfm-act', click: () => runTgMatrix() }, _('Проверить все выходы'));
		const tgMatrixStatus = E('div', { class: 'nfm-tg-state', role: 'status', 'aria-live': 'polite' }, _('Для каждого выхода проверяются маршрут и реальный ответ Telegram API.'));
		tgOutputList.addEventListener('click', ev => {
			const button = ev.target && ev.target.closest ? ev.target.closest('button[data-output]') : null;
			if (!button || !tgOutputList.contains(button) || tgProbeBusy || tgApplyBusy || tgMatrixBusy) return;
			const item = allTgOutputs().find(output => output.id === button.getAttribute('data-output'));
			if (!item) return;
			tgPendingOutput = item.id;
			item.probeError = '';
			renderTelegram();
		});
		function allTgOutputs() {
			const info = S.tgInfo || {};
			const steer = info.outputs || [];
			const devices = new Set(steer.map(item => item.device).filter(Boolean));
			const outputs = steer.concat((info.interfaces || []).filter(item => !devices.has(item.device)));
			const runtime = S.tgRouteRuntime || {};
			/* Never show an empty selector while the kernel confirms a live route. */
			if (runtime.active && runtime.output && !outputs.some(item => item.id === runtime.output)) {
				outputs.unshift({ id: runtime.output, label: runtime.output.replace(/^(steer:|iface:)/, '') + ' · ' + _('текущий маршрут'), device: runtime.device || '', table: runtime.table || 0, mark: runtime.mark || '', ready: true, verified: true, activeOnly: true });
			}
			return outputs;
		}
		function telegramTestBlockReason(status, requireFresh) {
			const values = S.cfg && S.cfg.values || {};
			const mode = cfgInputs.TG_ROUTE_MODE.value || values.TG_ROUTE_MODE || (values.TG_PROXY ? 'proxy' : values.TG_IFACE ? 'vpn' : 'system');
			if (mode === 'vpn') {
				/* A test-send decision must never fall back to cached runtime status. */
				if (requireFresh && (!status || !status.ok)) return _('Тест заблокирован: не удалось получить свежее подтверждение маршрута ядром. Сообщение не отправлено.');
				const currentStatus = status && status.ok ? status : S.tgRouteRuntime || {};
				const selected = selectedTgOutput();
				if (!selected.id || !selected.item) return _('Тест заблокирован: нет выбранного и обнаруженного VPN-выхода. Обновите список и выберите маршрут.');
				if (selected.item.ready === false) return _('Тест заблокирован: выбранный VPN-выход недоступен.');
				if (!currentStatus.active || currentStatus.output !== selected.id) return _('Тест не отправлен: сначала выберите, проверьте и примените VPN-выход. Сейчас активный маршрут не совпадает с выбранным.');
			}
			if (mode === 'proxy' && !(cfgInputs.TG_PROXY.value || values.TG_PROXY || '').trim()) return _('Тест заблокирован: сначала укажите адрес прокси.');
			return '';
		}
		function syncTelegramTestButton() {
			const reason = telegramTestBlockReason();
			tgTestButton.disabled = tgTestBusy || tgTestRouteUnavailable || !!reason;
			tgTestButton.title = reason || _('Отправить проверочное сообщение по текущему активному способу подключения');
		}
		function selectedTgOutput() {
			const runtime = S.tgRouteRuntime || {};
			const values = S.cfg && S.cfg.values || {};
			const info = S.tgInfo || {};
			const saved = cfgInputs.TG_ROUTE_OUTPUT.value || values.TG_ROUTE_OUTPUT || info.selected_output || (values.TG_IFACE ? 'iface:' + values.TG_IFACE : '');
			const active = runtime.active && runtime.output ? runtime.output : '';
			const id = tgPendingOutput || active || saved;
			return { id, item: allTgOutputs().find(item => item.id === id), active };
		}
		function probeTgOutput() {
			const selected = selectedTgOutput(), item = selected.item;
			if (!item || tgProbeBusy || tgApplyBusy || tgMatrixBusy) return Promise.resolve(null);
			tgProbeBusy = true;
			tgOutputSelection.textContent = _('Проверяю маршрут через ') + (item.label || item.id) + '…';
			tgProbeButton.disabled = true;
			return fs.exec('/usr/libexec/nightfall-telegram-route', [ 'probe', item.id ]).then(res => {
				let result = null;
				try { result = JSON.parse(res.stdout || '{}'); } catch (e) {}
				item.verified = !!(result && result.ok && result.verified);
				item.probeError = item.verified ? '' : (trCfgErr((result && result.error) || '') || _('Ядро не подтвердило этот маршрут.'));
				if (item.verified) {
					item.probe = result;
					tgOutputSelection.textContent = _('Проверка успешна: ') + item.device + (item.table ? ' · table ' + item.table : '') + _(' · можно применять');
				} else {
					tgOutputSelection.textContent = _('Проверка не пройдена: ') + item.probeError;
				}
				return result;
			}).catch(err => {
				item.verified = false;
				item.probeError = (err && err.message) || String(err);
				tgOutputSelection.textContent = _('Ошибка проверки: ') + item.probeError;
				return null;
			}).then(result => {
				tgProbeBusy = false;
				renderTelegram();
				return result;
			});
		}
		const tgProxyField = cfgField('TG_PROXY');
		const tgProxyPane = E('div', { class: 'nfm-tg-mode-pane' }, [
			E('div', { class: 'nfm-note-s' }, _('Прокси используется только запросами Nightfall к Telegram API. Для DNS через прокси используйте socks5h://.')),
			tgProxyField
		]);
		const tgVpnPane = E('div', { class: 'nfm-tg-mode-pane nfm-tg-vpn-pane' }, [
			E('div', { class: 'nfm-tg-output-heading' }, [ E('b', {}, _('VPN-выход для Telegram')), tgOutputListCount ]),
			E('div', { class: 'nfm-tg-vpn-split' }, [ tgOutputList, tgDetail ]),
			tgOutputSelection,
			E('div', { class: 'nfm-tg-note nfm-tg-output-help' }, _('Проверка всех выходов по очереди временно направляет запрос Telegram API через каждого кандидата и затем восстанавливает исходный маршрут. Сообщения в чат не отправляются; обычные Telegram-запросы на время проверки блокируются.')),
			tgMatrixStatus
		]);
		const tgModeDescription = E('div', { class: 'nfm-note-s', style: 'margin-top:10px' });
		const tgApplyRouteButton = E('button', { type: 'button', class: 'nfm-act nfm-act-primary', click: () => applyTelegramRoute() }, _('Применить выбранный выход'));
		function setTgMode(mode) {
			cfgInputs.TG_ROUTE_MODE.value = mode;
			renderTelegram();
		}
		function tgModeChoice(mode, title, description) {
			const radio = E('input', { type: 'radio', name: 'nfm-tg-route-mode', value: mode, change: () => setTgMode(mode) });
			tgModeRadios[mode] = radio;
			const icon = mode === 'system' ? 'route' : mode === 'proxy' ? 'proxy' : 'shield';
			return E('label', { class: 'nfm-tg-mode-choice', 'data-mode': mode }, [
				radio,
				E('span', { class: 'nfm-tg-mode-icon', 'aria-hidden': 'true' }, tgPageIcon(icon)),
				E('span', { class: 'nfm-tg-mode-copy' }, [
					E('b', {}, title),
					E('small', {}, description)
				])
			]);
		}
		const tgRouteCard = card(_('Маршрут Telegram'), E('div', {}, [
			E('div', { class: 'nfm-tg-mode-list' }, [
				tgModeChoice('system', _('Система'), _('Стандартный маршрут OpenWrt')),
				tgModeChoice('proxy', _('Прокси'), _('SOCKS5 / SOCKS5H / HTTP(S)')),
				tgModeChoice('vpn', _('VPN'), _('Отдельный маршрут только для Telegram'))
			]),
			tgProxyPane, tgVpnPane,
			E('div', { class: 'nfm-note-s nfm-tg-mode-description' }, tgModeDescription),
			E('div', { class: 'nfm-tg-route-actions' }, [
				E('button', { type: 'button', class: 'nfm-act', click: () => loadTelegram(true) }, _('Обновить выходы')),
				tgProbeButton,
				tgMatrixButton,
				tgApplyRouteButton
			]),
			E('div', { class: 'nfm-tg-route-state' }, tgRouteState)
		]));

		const tgMasterField = cfgField('TG');
		const tgHero = E('div', { class: 'nfm-tg-hero' }, [
			E('div', { class: 'nfm-tg-brand' }, [
				E('div', { class: 'nfm-tg-logo', 'aria-hidden': 'true' }, tgPageIcon('send')),
				E('div', {}, [
					E('h2', {}, _('Telegram-бот')),
					E('div', { class: 'nfm-sub' }, _('Управление роутером и получение уведомлений через Telegram'))
				])
			]),
			tgHeroRoute,
			tgHeroBot,
			E('div', { class: 'nfm-tg-master' }, [
				E('span', {}, _('Бот и уведомления')),
				tgMasterField
			])
		]);
		const tgConnectionCard = card(_('Данные подключения'), E('div', { class: 'nfm-tg-connection-body' }, [ cfgField('TG_TOKEN'), cfgField('TG_CHAT'), tgTools, tgApiState ]));
		const tgIntegrationStatus = E('span', { class: 'nfm-tg-integration-status is-pending' }, _('Проверяется'));
		const tgIntegrationRingCount = E('b', {}, '—');
		const tgIntegrationRingLabel = E('small', {}, _('НАЙДЕНО'));
		const tgIntegrationRing = E('div', { class: 'nfm-tg-integration-ring', role: 'img', 'aria-label': _('Количество найденных VPN-выходов') },
			E('div', { class: 'nfm-tg-integration-ring-center' }, [ tgIntegrationRingCount, tgIntegrationRingLabel ]));
		const tgIntegrationReadyValue = E('b', {}, '—');
		const tgIntegrationConfirmedValue = E('b', {}, '—');
		const tgIntegrationMeters = E('div', { class: 'nfm-tg-integration-visual' }, [
			E('div', { class: 'nfm-tg-integration-ring-wrap' }, tgIntegrationRing),
			E('div', { class: 'nfm-tg-integration-stats' }, [
				E('div', { class: 'nfm-tg-integration-stat is-ready' }, [
					E('i', { 'aria-hidden': 'true' }),
					E('div', {}, [ E('b', {}, _('Доступны для проверки')), E('small', {}, _('Интерфейсы и группы найдены в системе')) ]),
					tgIntegrationReadyValue
				]),
				E('div', { class: 'nfm-tg-integration-stat is-api' }, [
					E('i', { 'aria-hidden': 'true' }),
					E('div', {}, [ E('b', {}, _('Подтверждены по Telegram API')), E('small', {}, _('Успешный ответ через выбранные выходы')) ]),
					tgIntegrationConfirmedValue
				])
			])
		]);
		const tgApiCalls = E('div', { class: 'nfm-tg-api-calls' }, E('div', { class: 'nfm-tg-chart-empty' }, _('Загрузка статистики API…')));
		const tgRouteFlowValues = [ E('b', {}, _('Telegram bot')), E('b', {}, _('Маршрут OpenWrt')), E('b', {}, _('Telegram API')) ];
		const tgRouteFlowMeta = [ E('small', {}, _('Источник трафика')), E('small', {}, _('Текущий режим')), E('small', {}, _('Назначение')) ];
		const tgRouteFlow = E('div', { class: 'nfm-tg-route-flow' }, [
			E('div', { class: 'nfm-tg-route-flow-step' }, [ tgRouteFlowMeta[0], tgRouteFlowValues[0] ]),
			E('span', { class: 'nfm-tg-route-flow-arrow', 'aria-hidden': 'true' }, '→'),
			E('div', { class: 'nfm-tg-route-flow-step' }, [ tgRouteFlowMeta[1], tgRouteFlowValues[1] ]),
			E('span', { class: 'nfm-tg-route-flow-arrow', 'aria-hidden': 'true' }, '→'),
			E('div', { class: 'nfm-tg-route-flow-step' }, [ tgRouteFlowMeta[2], tgRouteFlowValues[2] ])
		]);
		const tgIntegrationCard = card(_('Обнаруженная интеграция'), E('div', { class: 'nfm-tg-integration-body' }, [
			E('div', { class: 'nfm-tg-integration-manager' }, [
				E('div', {}, [ E('small', {}, _('VPN-МЕНЕДЖЕР')), tgSteerValue ]), tgIntegrationStatus
			]),
			tgIntegrationMeters,
			E('div', { class: 'nfm-tg-note' }, _('Обнаружение проверяет конфигурацию и policy routing; доступность Telegram подтверждается отдельным API-запросом.'))
		]));
		const tgApiCard = card(_('Адреса Telegram'), E('div', { class: 'nfm-tg-api-address' }, [
			E('div', { class: 'nfm-tg-info-row' }, [ E('span', {}, _('Основной endpoint')), E('b', {}, 'api.telegram.org') ]),
			E('div', { class: 'nfm-tg-info-row' }, [ E('span', {}, _('Транспорт')), E('b', {}, 'HTTPS · 443') ]),
			tgApiCalls
		]));
		const tgRouteStatusCard = card(_('Статус маршрута'), E('div', { class: 'nfm-tg-route-status-body' }, [
			tgRouteStatus,
			tgRouteFlow,
			E('div', { class: 'nfm-tg-note' }, _('Ядро проверяет отдельные правила для процесса Telegram; остальной трафик роутера остаётся без изменений.'))
		]));
		/* Local-only Telegram prerequisites: read-only check or explicit repair. */
		const tgProvisionSummary = E('div', { class: 'nfm-tg-state' }, _('Нажмите «Проверить», чтобы посмотреть наличие локальных компонентов.'));
		const tgProvisionRows = E('div', { class: 'nfm-tg-provision-rows' });
		const tgProvisionDetails = E('details', { class: 'nfm-tg-disclosure' }, [
			E('summary', {}, _('Подробности проверки')),
			tgProvisionRows
		]);
		const tgProvisionNames = {
			curl: 'curl', su: 'su', chown: 'chown',
			user: _('Пользователь nightfall-tg'), uid: 'UID'
		};
		const tgProvisionText = value => ({
			found: _('Найдено'), missing: _('Отсутствует'), invalid: _('Некорректно'),
			not_required: _('Не требуется'), unknown: _('Не определён')
		})[value] || value || _('Нет данных');
		const tgProvisionParse = output => {
			const data = {};
			(output || '').split(/\r?\n/).forEach(line => {
				const p = line.indexOf('|');
				if (p > 0) data[line.slice(0, p)] = line.slice(p + 1).trim();
			});
			return data;
		};
		const renderTgProvision = (before, after, repairError) => {
			tgProvisionRows.replaceChildren();
			const keys = [ 'curl', 'su', 'chown', 'user', 'uid' ];
			keys.forEach(key => {
				const oldValue = before && before[key] ? before[key] : after[key];
				const newValue = after[key] || 'unknown';
				const fixed = oldValue === 'missing' && newValue === 'found';
				const bad = newValue === 'missing' || newValue === 'invalid' || newValue === 'unknown';
				const oldText = tgProvisionText(oldValue);
				const newText = tgProvisionText(newValue);
				const value = before ? (fixed ? _('Исправлено: ') : _('Было: ')) + oldText + ' → ' + newText :
					(key === 'uid' && newValue !== 'unknown' ? newValue : newText);
				const stateClass = bad ? 'is-unavailable' : fixed ? 'is-active' : newValue === 'found' ? 'is-verified' : '';
				tgProvisionRows.appendChild(E('div', { class: 'nfm-tg-info-row' }, [
					E('span', {}, tgProvisionNames[key]),
					E('b', { class: 'nfm-tg-output-state' + (stateClass ? ' ' + stateClass : '') }, value)
				]));
			});
			const enabled = after.enabled === '1';
			const mode = after.mode || 'unknown';
			const allGood = (mode === 'system' || mode === 'proxy' || mode === 'vpn') && after.curl === 'found' && (mode !== 'vpn' ||
				(after.su === 'found' && after.chown === 'found' && after.user === 'found'));
			tgProvisionSummary.className = 'nfm-tg-state' + (repairError || !allGood && enabled ? ' is-bad' : allGood && enabled ? ' is-good' : '');
			tgProvisionSummary.textContent = repairError ? _('Ошибка подготовки: ') + repairError :
				!enabled ? _('Telegram-уведомления отключены. Изменения не выполнялись.') :
				allGood ? _('Локальные системные компоненты готовы. Режим: ') + mode :
				_('Обнаружены отсутствующие или некорректные компоненты. Режим: ') + mode;
		};
		const runTgProvision = repair => {
			tgProvisionSummary.className = 'nfm-tg-state';
			tgProvisionSummary.textContent = repair ? _('Проверка и подготовка компонентов…') : _('Проверка компонентов…');
			const run = args => fs.exec('/usr/libexec/nightfall-tg-provision', args);
			const read = () => run([ 'report' ]).then(r => {
				if (r.code !== 0) throw new Error(r.stderr || _('Не удалось получить отчёт'));
				return tgProvisionParse(r.stdout);
			});
			if (!repair) {
				read().then(data => renderTgProvision(null, data, '')).catch(err => {
					tgProvisionSummary.className = 'nfm-tg-state is-bad';
					tgProvisionSummary.textContent = _('Ошибка проверки: ') + ((err && err.message) || String(err));
				});
				return;
			}
			read().then(before => run([ 'ensure' ]).then(result =>
				read().then(after => renderTgProvision(before, after, result.code === 0 ? '' : (result.stderr || _('Не удалось исправить все компоненты')))
			))).catch(err => {
				tgProvisionSummary.className = 'nfm-tg-state is-bad';
				tgProvisionSummary.textContent = _('Ошибка подготовки: ') + ((err && err.message) || String(err));
			});
		};
		const tgProvisionCard = card(_('Системные компоненты Telegram'), E('div', {}, [
			E('div', { class: 'nfm-tg-note' }, _('Проверка читает только локальное состояние. «Исправить» может обновить индекс и установить недостающие пакеты через apk/opkg. Telegram API, VPN, Steer и маршруты не проверяются и не меняются.')),
			tgProvisionSummary,
			E('div', { class: 'nfm-tg-save-row' }, [
				E('button', { type: 'button', class: 'nfm-act', click: () => runTgProvision(false) }, _('Проверить')),
				E('button', { type: 'button', class: 'nfm-act nfm-act-primary', click: () => runTgProvision(true) }, _('Исправить компоненты'))
			]),
			tgProvisionDetails
		]));
		/* Управление ботом: компактная раскладка макета, исходные переключатели сохранены. */
		const tgOpt = (key, icon, title, desc) => {
			cfgField(key);
			return E('label', { class: 'nfm-cfg-i nfm-cfg-toggle nfm-tg-opt' }, [
				E('span', { class: 'nfm-tg-opt-copy' }, [ E('b', {}, title), E('small', {}, desc) ]),
				E('span', { class: 'nfm-cfg-f' }, cfgInputs[key]) ]);
		};
		const TG_COMMANDS = [ [ '/menu', _('меню с кнопками') ], [ '/status', _('состояние роутера') ], [ '/clients', _('кто в сети') ], [ '/traffic', _('трафик устройств') ], [ '/apps', _('трафик по приложениям') ], [ '/block', _('блокировка устройств') ], [ '/guest', _('гостевой Wi-Fi') ], [ '/report', _('отчёт за сутки') ], [ '/reboot', _('перезагрузка') ], [ '/clear', _('очистить чат') ] ];
		const tgBotCard = card(_('Управление ботом'), E('div', { class: 'nfm-tg-opts nfm-tg-opts-compact' }, [
			tgOpt('TG_BOT', 'menu', _('Бот с кнопками'), _('Меню команд и действий')),
			tgOpt('TG_CLEAN', 'clean', _('Чистый чат'), _('Удаление старых ответов бота')),
			tgOpt('TG_WIDGETS', 'widget', _('Живые виджеты'), _('Интерактивный статус в личном чате')),
			E('div', { class: 'nfm-tg-cmds-title' }, _('Команды')),
			E('div', { class: 'nfm-tg-cmds nfm-tg-cmds-compact' }, TG_COMMANDS.map(c => E('span', { class: 'nfm-tg-cmd', title: c[1] }, E('code', {}, c[0]))))
		]), 'nfm-tg-manage-card');
		/* Динамическое состояние доступа: отображение остаётся связано с Chat ID и списком пользователей. */
		const tgUsersField = cfgField('TG_USERS');
		cfgInputs.TG_USERS.placeholder = _('ID участников группы — только если требуется доступ в группе');
		cfgInputs.TG_USERS.setAttribute('aria-label', _('Telegram ID пользователей, которым разрешено управлять ботом'));
		const tgAccessModeTitle = E('b', {}, _('Определяю режим доступа…'));
		const tgAccessModeHint = E('small', {}, _('Читаю Chat ID'));
		const tgAccessPersonalValue = E('b', {}, '—');
		const tgAccessGroupValue = E('b', {}, '—');
		const tgAccessPersonalCard = E('div', { class: 'nfm-tg-access-status is-neutral' }, [
			E('small', {}, _('ЛИЧНЫЙ ЧАТ')), tgAccessPersonalValue
		]);
		const tgAccessGroupCard = E('div', { class: 'nfm-tg-access-status is-neutral' }, [
			E('small', {}, _('ГРУППОВОЙ ДОСТУП')), tgAccessGroupValue
		]);
		const tgAccessState = E('div', { class: 'nfm-tg-access-hint' });
		let tgAccessKey = null;
		/* Колонки без пустот: карточка «Обнаруженная интеграция» живёт под левой колонкой, если там есть место, иначе уходит в нижний ряд */
		let tgBalanceQueued = false;
		function tgScheduleBalance() {
			if (tgBalanceQueued) return;
			tgBalanceQueued = true;
			window.requestAnimationFrame(() => { tgBalanceQueued = false; tgBalance(); });
		}
		function tgBalance() {
			if (tgTab.hidden || !tgMainGrid.offsetParent) return;
			const side = tgRouteCard.offsetLeft > tgLeftColumn.offsetLeft + 40, inLeft = tgIntegrationCard.parentNode === tgLeftColumn, gap = 14;
			const last = tgLeftColumn.lastElementChild; last.style.flex = '0 0 auto';
			const leftH = Array.from(tgLeftColumn.children).reduce((a, k) => a + k.offsetHeight, 0) + gap * (tgLeftColumn.children.length - 1);
			const rightH = tgRouteCard.offsetHeight, ih = tgIntegrationCard.offsetHeight;
			last.style.flex = '';
			const want = !side ? false : inLeft ? leftH <= rightH + 70 : leftH + gap + ih * 1.1 <= rightH + 30;
			if (want === inLeft) return;
			if (want) tgLeftColumn.appendChild(tgIntegrationCard); else tgStatusGrid.insertBefore(tgIntegrationCard, tgStatusGrid.firstChild);
		}
		window.addEventListener('resize', tgScheduleBalance);
		function renderTgAccess() {
			const chat = (cfgInputs.TG_CHAT.value || '').trim(), group = /^-/.test(chat);
			const raw = (cfgInputs.TG_USERS.value || '').trim(), ids = raw ? raw.split(',').map(x => x.trim()).filter(Boolean) : [];
			const bad = ids.filter(x => !/^\d+$/.test(x)) , spaced = /\s/.test(raw), valid = ids.length > 0 && !bad.length && !spaced;
			const key = JSON.stringify([ chat, raw ]);
			if (key === tgAccessKey) return;
			tgAccessKey = key;
			tgAccessModeTitle.textContent = chat ? _('Режим доступа: ') + (group ? _('групповой чат') : _('личный чат')) : _('Режим доступа: Chat ID не задан');
			tgAccessModeHint.textContent = !chat ? _('Укажите Chat ID, чтобы определить, кто может управлять ботом.') : group ? _('Доступ в группе ограничивается списком Telegram ID.') : _('Бот отвечает владельцу; группа не настроена.');
			tgAccessPersonalValue.textContent = !chat ? _('Не определён') : group ? _('Не используется') : _('Владелец авторизован');
			tgAccessGroupValue.textContent = !chat ? _('ID не заданы') : group ? (valid ? _('Разрешено ID: ') + ids.length : _('ID не заданы')) : _('ID не требуются');
			tgAccessPersonalCard.className = 'nfm-tg-access-status ' + (!chat ? 'is-neutral' : !group ? 'is-good' : 'is-neutral');
			tgAccessGroupCard.className = 'nfm-tg-access-status ' + (group ? valid ? 'is-good' : 'is-warn' : 'is-neutral');
			let cls = '', text;
			if (!chat) text = _('Для личного чата оставьте список пустым; для группы укажите Telegram ID через запятую.');
			else if (!group) { cls = 'is-good'; text = _('Для личного чата список пользователей не требуется.'); }
			else if (!ids.length) { cls = 'is-warn'; text = _('Для доступа к управлению в группе добавьте числовые ID пользователей через запятую.'); }
			else if (bad.length || spaced) { cls = 'is-bad'; text = _('Проверьте список: нужны только числовые ID через запятую без пробелов.'); }
			else { cls = 'is-good'; text = _('Управление ботом разрешено указанным пользователям.'); }
			tgAccessState.className = 'nfm-tg-access-hint' + (cls ? ' ' + cls : '');
			tgAccessState.textContent = text;
		}
		['input', 'change'].forEach(ev => { cfgInputs.TG_USERS.addEventListener(ev, renderTgAccess); cfgInputs.TG_CHAT.addEventListener(ev, renderTgAccess); });
		const tgAccessCard = card(_('Доступ и расширенные настройки'), E('div', { class: 'nfm-tg-access nfm-tg-access-compact' }, [
			E('div', { class: 'nfm-tg-access-mode' }, [ tgAccessModeTitle, tgAccessModeHint ]),
			E('div', { class: 'nfm-tg-access-status-grid' }, [ tgAccessPersonalCard, tgAccessGroupCard ]),
			tgAccessState,
			E('div', { class: 'nfm-tg-access-input' }, [ E('div', { class: 'nfm-tg-access-input-label' }, _('ID участников группы — только если требуется доступ в группе')), tgUsersField ])
		]), 'nfm-tg-manage-card');

		/* Уведомления: та же карточка и те же строки, что у «Управление ботом» */
		const tgNotifyCard = card(_('Уведомления'), E('div', { class: 'nfm-tg-opts' }, [
			tgOpt('TG_ALERTS', 'bell', _('Предупреждения и перезагрузки'), _('Сообщения о проблемах роутера и о его перезагрузке.')),
			tgOpt('TG_UPDATES', 'send', _('Новые версии темы'), _('Сообщать в Telegram, когда вышла новая версия Nightfall.')),
			tgOpt('TG_SEC', 'shield', _('Неудачные входы'), _('Сообщать о всплеске неудачных попыток входа в роутер.')),
			tgOpt('FAN_ALERTS', 'fan', _('Перегрев вентилятора'), _('Предупреждать, если PWM долго на максимуме, а температура продолжает расти.')),
			E('div', { class: 'nfm-cfg' }, [ cfgField('FAN_ALERT_PWM'), cfgField('FAN_ALERT_HOLD'), cfgField('FAN_ALERT_RISE'), cfgField('FAN_ALERT_COOLDOWN'), cfgField('TG_REPORT') ])
		]), 'nfm-tg-notify-card');
		const tgLeftColumn = E('div', { class: 'nfm-tg-left-column' }, [ tgConnectionCard, tgNotifyCard, tgRouteStatusCard ]);
		const tgMainGrid = E('div', { class: 'nfm-tg-main-grid' }, [ tgLeftColumn, tgRouteCard ]);
		const tgStatusGrid = E('div', { class: 'nfm-tg-status-grid' }, [ tgIntegrationCard, tgApiCard, tgProvisionCard ]);
		const tgOptionsGrid = E('div', { class: 'nfm-tg-options-grid nfm-tg-manage-grid' }, [ tgBotCard, tgAccessCard ]);
		const tgSaveCard = card(_('Сохранение настроек'), E('div', { class: 'nfm-tg-save-row' }, [
			E('div', {}, [ E('b', {}, _('Настройки бота')), E('div', { class: 'nfm-note-s' }, _('Сохраняет токен, Chat ID и параметры уведомлений. Маршрут VPN применяется отдельно.')) ]),
			E('button', { type: 'button', class: 'nfm-act nfm-act-primary', click: () => saveTelegramConfig().then(r => {
				tgSettingsMsg.textContent = r ? _('Настройки Telegram сохранены.') : _('Не удалось сохранить настройки Telegram.');
			}) }, _('Сохранить настройки')),
			tgSettingsMsg
		]));
		const tgFooterStack = E('div', { class: 'nfm-tg-footer-stack' }, [ tgOptionsGrid, tgSaveCard ]);
		const tgTab = E('div', { hidden: true, class: 'nfm-tg-page' }, [
			E('style', {}, [ Styles.telegram ]),
			tgHero,
			tgHealthGrid,
			tgMainGrid,
			tgStatusGrid,
			tgFooterStack
		]);

		function setTgHeroRoute(state, title, detail, icon) {
			tgHeroRoute.className = 'nfm-tg-hero-route is-' + state;
			tgHeroRouteValue.textContent = title;
			tgHeroRouteMeta.textContent = detail;
			tgHeroRoute.querySelector('.nfm-tg-hero-route-mark').textContent = icon;
		}

		function renderTelegramRuntime(mode) {
			const status = S.tgRouteRuntime;
			if (!status || !status.ok) {
				setTgHeroRoute('pending', _('Проверка маршрута'), status && status.error ? _('Не удалось прочитать статус ядра') : _('Ожидаю подтверждение от OpenWrt'), '…');
				tgRouteStatus.textContent = status && status.error
					? _('Не удалось получить состояние маршрута: ') + trCfgErr(status.error)
					: _('Проверяю, установлен ли отдельный маршрут Telegram…');
				tgRouteStatus.classList.remove('is-good', 'is-bad');
				return;
			}
			if (status.blocked) {
				setTgHeroRoute('blocked', _('Защитная блокировка'), _('Telegram не отправляется напрямую'), '⛨');
				tgRouteStatus.textContent = _('Защитная блокировка активна: Telegram не уйдёт напрямую. Выход: ') + (status.output || cfgInputs.TG_ROUTE_OUTPUT.value || 'VPN');
				tgRouteStatus.classList.add('is-bad');
				tgRouteStatus.classList.remove('is-good');
				return;
			}
			if (status.active) {
				const routeName = String(status.device || status.output || '').replace(/^(steer:|iface:)/, '');
				const routeDetails = [ status.source === 'steer' ? 'Steer' : _('VPN'), status.table ? _('таблица ') + status.table : '' ].filter(Boolean).join(' · ');
				setTgHeroRoute('active', routeName || _('VPN-выход активен'), routeDetails || _('Изолированный маршрут Telegram подтверждён'), '✓');
				tgRouteStatus.textContent = _('Маршрут ядра активен: ') +
					(status.source === 'steer' ? 'Steer' : _('VPN-интерфейс')) +
					' · ' + (status.device || status.output || '') +
					(status.table ? ' · table ' + status.table : '');
				tgRouteStatus.classList.add('is-good');
				tgRouteStatus.classList.remove('is-bad');
				return;
			}
			if (mode === 'system') setTgHeroRoute('system', _('Системный маршрут'), _('Telegram использует маршрут OpenWrt'), '↗');
			else if (mode === 'proxy') setTgHeroRoute('pending', _('Прокси выбран'), _('Проверьте соединение с Telegram API'), '⇄');
			else setTgHeroRoute('pending', _('VPN не применён'), _('Проверенный выход ещё не активирован'), '↗');
			tgRouteStatus.textContent = mode === 'system'
				? _('Отдельные правила не установлены. Telegram использует системный маршрут OpenWrt.')
				: mode === 'proxy'
					? _('Прокси выбран. Проверка доступности Telegram появится после тестового запроса.')
					: _('VPN выбран, но изолированный маршрут ещё не применён. Нажмите «Сохранить и применить маршрут».');
			tgRouteStatus.classList.remove('is-good', 'is-bad');
		}

		function renderTelegram() {
			/* Do not paint a fake default route while the saved UCI configuration is still loading. */
			if (S.cfg === undefined || S.cfg === null) {
				setTgHeroRoute('pending', _('Загружаю состояние…'), _('Проверяю маршрут ядра'), '…');
				for (const key of Object.keys(tgModeRadios)) tgModeRadios[key].checked = false;
				tgProxyPane.hidden = true;
				tgVpnPane.hidden = true;
				tgModeDescription.textContent = _('Загружаю сохранённые настройки Telegram…');
				tgRouteState.textContent = _('Читаю сохранённый режим маршрутизации.');
				tgRouteStatus.textContent = _('Ожидаю загрузку конфигурации…');
				tgApplyRouteButton.disabled = true;
				tgTestButton.disabled = true;
				return;
			}
			const values = S.cfg && S.cfg.values || {};
			const mode = cfgInputs.TG_ROUTE_MODE.value || values.TG_ROUTE_MODE || (values.TG_PROXY ? 'proxy' : values.TG_IFACE ? 'vpn' : 'system');
			// Migrate legacy TG_IFACE/TG_PROXY values into the new route fields
			// before any save action can overwrite the old configuration.
			if (!cfgInputs.TG_ROUTE_MODE.value) cfgInputs.TG_ROUTE_MODE.value = mode;
			if (!cfgInputs.TG_ROUTE_OUTPUT.value)
				cfgInputs.TG_ROUTE_OUTPUT.value = values.TG_ROUTE_OUTPUT || (values.TG_IFACE ? 'iface:' + values.TG_IFACE : '');
			if (!cfgInputs.TG_IFACE.value && values.TG_IFACE) cfgInputs.TG_IFACE.value = values.TG_IFACE;
			for (const key of Object.keys(tgModeRadios))
				tgModeRadios[key].checked = key === mode;
			tgProxyPane.hidden = mode !== 'proxy';
			tgVpnPane.hidden = mode !== 'vpn';
			tgModeDescription.textContent = mode === 'system'
				? _('Используется системный маршрут OpenWrt.')
				: mode === 'proxy'
					? _('Telegram API будет доступен только через указанный прокси.')
					: _('VPN-режим использует отдельный UID и policy routing. При отсутствии рабочего выхода отправка блокируется.');

			const info = S.tgInfo && S.tgInfo.ok ? S.tgInfo : {};
			if (!S.tgInfo || !S.tgInfo.ok) {
				tgSteerValue.textContent = S.tgInfo && S.tgInfo.error ? _('Ошибка обнаружения') : _('Не проверено');
				tgRouteState.textContent = S.tgInfo && S.tgInfo.error ? _('Не удалось обнаружить выходы: ') + S.tgInfo.error : _('Обнаружение VPN-выходов ещё не завершено.');
			} else {
				tgSteerValue.textContent = info.steer && info.steer.found
					? _('Steer ') + (info.steer.version || _('обнаружен'))
					: _('Универсальный Linux policy routing');
			}
			const outputs = allTgOutputs();
			const readyCount = outputs.filter(item => item.ready !== false).length;
			tgOutputCount.textContent = _('%d обнаружено · %d доступны для проверки').format(outputs.length, readyCount);
			const runtime = S.tgRouteRuntime || {};
			const activeOutput = runtime.active && runtime.output ? runtime.output : '';
			const apiResults = S.tgMatrix && S.tgMatrix.state === 'done' && Array.isArray(S.tgMatrix.results) ? S.tgMatrix.results : null;
			const apiConfirmed = apiResults ? apiResults.filter(row => row.health && row.health.api === true).length : null;
			tgIntegrationRingCount.textContent = String(outputs.length);
			tgIntegrationRingLabel.textContent = _('НАЙДЕНО');
			tgIntegrationRing.classList.toggle('has-outputs', outputs.length > 0);
			tgIntegrationRing.setAttribute('aria-label', _('Найдено VPN-выходов: ') + outputs.length);
			tgIntegrationReadyValue.textContent = outputs.length ? readyCount + ' / ' + outputs.length : '0';
			tgIntegrationConfirmedValue.textContent = outputs.length ? (apiConfirmed == null ? '0 / ' + outputs.length : apiConfirmed + ' / ' + outputs.length) : '0';
			const integrationReady = !!(S.tgInfo && S.tgInfo.ok && outputs.length);
			tgIntegrationStatus.className = 'nfm-tg-integration-status ' + (integrationReady ? 'is-good' : S.tgInfo && S.tgInfo.error ? 'is-bad' : 'is-pending');
			tgIntegrationStatus.textContent = integrationReady ? _('ОБНАРУЖЕН') : S.tgInfo && S.tgInfo.error ? _('ОШИБКА') : _('ПРОВЕРЯЕТСЯ');
			const savedOutput = cfgInputs.TG_ROUTE_OUTPUT.value || values.TG_ROUTE_OUTPUT || info.selected_output || (values.TG_IFACE ? 'iface:' + values.TG_IFACE : '');
			const current = tgPendingOutput || activeOutput || savedOutput;
			const selectedItem = outputs.find(item => item.id === current);
			const selectedVerified = !!(selectedItem && (selectedItem.verified || (activeOutput && activeOutput === current)));
			const flowRoute = mode === 'vpn'
				? (selectedItem ? (selectedItem.label || selectedItem.id) + (activeOutput === current ? '' : selectedVerified ? _(' · проверен, не применён') : _(' · ожидает проверки')) : _('Выход не выбран'))
				: mode === 'proxy' ? _('Настроенный прокси') : _('Маршрут OpenWrt');
			tgRouteFlowValues[0].textContent = mode === 'vpn' ? 'nightfall-tg' : _('Бот Telegram');
			tgRouteFlowMeta[0].textContent = mode === 'vpn' ? _('Изолированный UID') : _('Источник трафика');
			tgRouteFlowValues[1].textContent = mode === 'vpn' ? _('Policy routing') : mode === 'proxy' ? _('Прокси') : _('Системный маршрут');
			tgRouteFlowMeta[1].textContent = mode === 'vpn' && runtime.active ? _('Подтверждено ядром') : _('Режим Telegram');
			tgRouteFlowValues[2].textContent = mode === 'vpn' ? flowRoute : _('Telegram API');
			tgRouteFlowMeta[2].textContent = mode === 'vpn' ? _('Выход Telegram') : mode === 'proxy' ? _('Через прокси') : _('Через OpenWrt');
			/* Keep the route confirmed by the kernel visible first; discovered alternatives remain explicitly unverified. */
			const displayOutputs = outputs.slice().sort((a, b) => Number(b.id === activeOutput) - Number(a.id === activeOutput) || Number(b.id === current) - Number(a.id === current));
			tgOutputListCount.textContent = activeOutput ? _('Активен · %d выходов').format(outputs.length) : _('%d найдено').format(outputs.length);
			const outputSignature = JSON.stringify(displayOutputs.map(item => [ item.id, item.label || '', item.ready !== false, !!item.verified, item.device || '', item.table || '', item.mark || '' ]));
			/* Build the compact choice cards only when discovery changes; clicks update state in place. */
			if (outputSignature !== tgOutputSignature) {
				const choices = displayOutputs.map(item => E('button', {
					type: 'button', class: 'nfm-tg-output-choice', 'data-output': item.id,
					'aria-pressed': 'false', 'aria-disabled': 'false'
				}, [
					E('span', { class: 'nfm-tg-output-radio', 'aria-hidden': 'true' }),
					E('span', { class: 'nfm-tg-output-copy' }, [
						E('span', { class: 'nfm-tg-output-name' }, item.label || item.id),
						E('small', { class: 'nfm-tg-output-detail' }, [ item.device || '', item.table ? 'table ' + item.table : '', item.mark || '' ].filter(Boolean).join(' · ') || _('Интерфейс обнаружен'))
					]),
					E('span', { class: 'nfm-tg-output-state' }, '')
				]));
				tgOutputList.replaceChildren(...(choices.length ? choices : [ E('div', { class: 'nfm-note-s' }, _('Отдельные VPN-интерфейсы не обнаружены. Для TProxy/REDIRECT-менеджера нужен адаптер, который публикует его список выходов.')) ]));
				tgOutputSignature = outputSignature;
			}
			Array.from(tgOutputList.querySelectorAll('button[data-output]')).forEach(button => {
				/* Discovery state is informational. Every discovered route remains selectable for a probe. */
				button.disabled = false;
				button.removeAttribute('disabled');
				button.setAttribute('aria-disabled', 'false');
				const id = button.getAttribute('data-output');
				const item = outputs.find(output => output.id === id);
				const selected = id === current;
				const active = id === activeOutput;
				const verified = !!(item && item.verified) || active;
				button.classList.toggle('selected', selected);
				button.classList.toggle('is-active', active);
				button.setAttribute('aria-pressed', selected ? 'true' : 'false');
				const state = button.querySelector('.nfm-tg-output-state');
				const matrixResult = S.tgMatrix && (S.tgMatrix.results || []).find(row => row.id === id);
				const apiReachable = matrixResult && matrixResult.health && matrixResult.health.api === true;
				const routeVerified = matrixResult && matrixResult.probe && matrixResult.probe.verified === true;
				if (state) {
					state.className = 'nfm-tg-output-state' + (matrixResult ? (apiReachable ? ' is-verified' : ' is-unavailable') : (active ? ' is-active' : verified ? ' is-verified' : item && item.ready !== false ? ' is-found' : ' is-unavailable'));
					state.textContent = matrixResult ? (apiReachable ? _('TELEGRAM ДОСТУПЕН') : routeVerified ? _('МАРШРУТ ЕСТЬ · API НЕТ') : _('МАРШРУТ НЕ ПРОЙДЕН')) : active ? _('АКТИВЕН') : verified ? _('МАРШРУТ ПРОВЕРЕН') : item && item.ready !== false ? (selected ? _('ВЫБРАН · ПРОВЕРИТЬ') : _('ПРОВЕРИТЬ')) : _('НЕДОСТУПЕН');
				}
			});
			tgProbeButton.disabled = !selectedItem || tgProbeBusy || tgApplyBusy || tgMatrixBusy || (selectedItem.activeOnly && activeOutput === current);
			tgMatrixButton.disabled = tgMatrixBusy || tgProbeBusy || tgApplyBusy || !outputs.length;
			tgMatrixButton.textContent = tgMatrixBusy ? _('Проверка ') + ((S.tgMatrix && S.tgMatrix.done) || 0) + '/' + ((S.tgMatrix && S.tgMatrix.total) || '…') : S.tgMatrix && S.tgMatrix.state === 'done' ? _('Проверить все выходы ещё раз') : _('Проверить все выходы');
			tgProbeButton.textContent = tgProbeBusy ? _('Проверяю…') : selectedItem && selectedItem.activeOnly && activeOutput === current ? _('Маршрут уже активен') : selectedVerified ? _('Проверить ещё раз') : _('Проверить выбранный выход');
			if (mode === 'vpn') {
				if (!selectedItem) tgOutputSelection.textContent = current ? _('Сохранённый выход не найден в списке обнаружения.') : _('Выберите выход в списке.');
				else if (activeOutput === current) tgOutputSelection.textContent = _('Сейчас реально активен: ') + (selectedItem.device || current) + (selectedItem.table ? ' · table ' + selectedItem.table : '');
				else if (selectedItem.verified) tgOutputSelection.textContent = _('Проверка пройдена: ') + (selectedItem.device || current) + (selectedItem.table ? ' · table ' + selectedItem.table : '') + _(' · готов к применению');
				else if (selectedItem.probeError) tgOutputSelection.textContent = _('Последняя проверка не пройдена: ') + selectedItem.probeError;
				else tgOutputSelection.textContent = selectedItem.ready === false ? _('Интерфейс или таблица сейчас недоступны.') : _('Выход только обнаружен. Сначала выполните проверку маршрута.');
			} else tgOutputSelection.textContent = _('Выбор VPN применяется только в режиме «Через VPN».');
			if (tgApplyRouteButton) tgApplyRouteButton.disabled = tgApplyBusy || tgMatrixBusy || (mode === 'vpn' && (!selectedItem || selectedItem.ready === false || !selectedVerified));
			if (mode === 'vpn') {
				const selected = outputs.find(item => item.id === current);
				tgRouteState.textContent = selected
					? (selected.ready === false ? _('Сохранённый выход сейчас не готов. Выберите доступный выход.') : _('Выбранный выход: ') + (selected.label || selected.id))
					: current ? _('Сохранённый VPN-выход не обнаружен. Выберите другой выход или восстановите подключение.') : _('Выберите VPN-выход. Автоматически первый выход не выбирается.');
			} else if (mode === 'proxy') {
				tgRouteState.textContent = cfgInputs.TG_PROXY.value ? _('Прокси указан. После сохранения можно проверить Telegram API.') : _('Укажите адрес прокси для этого режима.');
			} else {
				tgRouteState.textContent = _('Telegram использует стандартную маршрутизацию OpenWrt.');
			}
			renderTelegramRuntime(mode);
			renderTgDetail(mode === 'vpn' ? selectedItem : null, activeOutput, current);
			renderTgHeroBot();
			renderTgAccess();
			tgScheduleBalance();
			syncTelegramTestButton();
		}

		function tgTile(label, value, cls) { return E('div', { class: 'nfm-tg-tile' + (cls ? ' ' + cls : '') }, [ E('small', {}, label), E('b', {}, value) ]); }

		function tgAvailabilityDuration(seconds) {
			seconds = Math.max(0, Math.floor(Number(seconds) || 0));
			if (seconds < 1) return _('<1 с');
			if (seconds < 60) return _('%d с').format(seconds);
			const minutes = Math.floor(seconds / 60), rest = seconds % 60;
			if (minutes < 60) return rest ? _('%d мин %d с').format(minutes, rest) : _('%d мин').format(minutes);
			const hours = Math.floor(minutes / 60), mins = minutes % 60;
			return mins ? _('%d ч %d мин').format(hours, mins) : _('%d ч').format(hours);
		}

		function tgAvailabilityHistory(events, failures) {
			const rows = Array.isArray(events) ? events : [];
			const body = rows.length ? rows.map(item => {
				const recovered = item.kind === 'recovered';
				const start = Number(item.start) || Number(item.ts) || 0;
				const end = Number(item.ts) || start;
				return E('div', { class: 'nfm-tg-event-row ' + (recovered ? 'is-recovered' : 'is-outage') }, [
					E('time', {}, recovered ? tgEventClock(start) + ' – ' + tgEventClock(end) : tgEventClock(start)),
					E('span', { class: 'nfm-tg-event-status' }, recovered ? _('Сбой → восстановлено') : _('Сбой продолжается')),
					E('b', {}, tgAvailabilityDuration(item.duration)),
					E('small', {}, recovered ? _('Связь восстановлена, опросы Telegram продолжаются') : _('Нет успешных ответов от Telegram; интервал ещё открыт'))
				]);
			}) : [ E('div', { class: 'nfm-tg-chart-empty' }, failures ? _('Сбои за период были, но интервалы недоступности нельзя восстановить по сохранённым данным.') : _('За последние 24 часа сбоев не зафиксировано.')) ];
			return E('section', { class: 'nfm-tg-history' }, [
				E('div', { class: 'nfm-tg-history-head' }, [
					E('b', {}, _('История доступности')),
					E('small', {}, _('Последние события · 24 часа'))
				]),
				E('div', { class: 'nfm-tg-event-list' }, body),
				E('div', { class: 'nfm-tg-history-foot' }, _('Время и длительность рассчитаны по фактическим отметкам bot.health.'))
			]);
		}
		function tgHealthState() {
			const log = S.tgHealthLog, values = S.cfg && S.cfg.values || {};
			if (!(S.cfg && S.cfg.values)) return { s: 'pending', t: _('Проверяю…'), m: _('Загружаю настройки') };
			const on = cfgInputs.TG && cfgInputs.TG.checked, botOn = on && (cfgInputs.TG_BOT ? cfgInputs.TG_BOT.checked : values.TG_BOT !== '0');
			if (!on) return { s: 'off', t: _('Выключен'), m: _('Уведомления отключены') };
			if (!botOn) return { s: 'off', t: _('Бот отключён'), m: _('Уведомления работают, команды нет') };
			if (!log || !log.bot) return { s: 'pending', t: _('Проверяю…'), m: _('Читаю пульс бота') };
			const last = log.bot.last || [ 0, 0 ];
			if (!last[0]) return { s: 'pending', t: _('Нет данных'), m: _('Бот ещё не опрашивал Telegram') };
			const started = Number(log.bot.start) || 0;
			if (started && last[0] < started) return { s: 'pending', t: _('Запускается'), m: _('Ожидаю первый опрос Telegram после запуска') };
			const age = log.now - last[0];
			const apiNow = S.tgHealthNow || {}, apiFresh = apiNow.api === true && apiNow.ts && (log.now - Number(apiNow.ts)) <= 90;
			if (age > 200) return apiFresh ?
				{ s: 'degraded', t: _('Telegram API доступен'), m: _('Бот не получает команды уже ') + tgAgo(age) } :
				{ s: 'bad', t: _('Не отвечает'), m: _('Нет опросов уже ') + tgAgo(age) };
			if (last[1] === 1) return { s: 'ok', t: _('Онлайн'), m: _('Последний опрос ') + tgAgo(age) + _(' назад') };
			return apiFresh ?
				{ s: 'degraded', t: _('API доступен'), m: _('Последний опрос команд завершился ошибкой') } :
				{ s: 'bad', t: _('Ошибка связи'), m: _('Последний опрос не удался') };
		}
		function renderTgHeroBot() {
			const st = tgHealthState();
			const cls = { ok: 'is-active', bad: 'is-blocked', degraded: 'is-degraded', off: 'is-system', pending: 'is-pending' }[st.s];
			tgHeroBot.className = 'nfm-tg-hero-route ' + cls;
			tgHeroBot.querySelector('.nfm-tg-hero-route-mark').textContent = { ok: '✓', bad: '!', degraded: '!', off: '–', pending: '…' }[st.s];
			tgHeroBotValue.textContent = st.t; tgHeroBotMeta.textContent = st.m;
		}
		function renderTgHealth() {
			const log = S.tgHealthLog, live = S.tgHealthNow;
			tgRangeOptions.forEach(([ value ], i) => { tgHealthRange.children[i].classList.toggle('is-active', (S.tgRange || '24h') === value); });
			if (live && live.ts) {
				const rows = S.tgHealthSamples || (S.tgHealthSamples = []), ts = Number(live.ts), last = rows[rows.length - 1];
				if (!last || Number(last[0]) !== ts) {
					rows.push([ ts, live.api === true ? 1 : 0, live.ms != null ? Number(live.ms) : -1 ]);
					if (rows.length > 25000) rows.splice(0, rows.length - 25000);
				}
			}
			renderTgHeroBot();
			if (!log || !log.bot) {
				const enabled = cfgInputs.TG && cfgInputs.TG.checked;
				const now = S.tgHealthNow;
				tgHealthBotBody.replaceChildren(E('div', { class: 'nfm-tg-chart-empty' }, enabled ? _('Ожидаю первый ответ бота…') : _('Бот и уведомления отключены.')));
				if (now) {
					const reachable = now.api === true, latency = now.ms != null && Number(now.ms) >= 0 ? Number(now.ms) : null;
					const span = (S.tgRange || '24h') === '1h' ? 3600 : (S.tgRange || '24h') === '7d' ? 604800 : 86400;
					const points = (S.tgHealthSamples || []).filter(row => Number(row[0]) > Math.floor(Date.now() / 1000) - span), stats = tgApiStats(points);
					tgHealthApiBody.replaceChildren(...[
						E('div', { class: 'nfm-tg-tiles nfm-tg-tiles-4' }, [
							tgTile(_('Сейчас'), reachable ? (latency != null ? latency + _(' мс') : _('Ответ есть')) : _('Нет ответа'), reachable ? 'is-ok' : 'is-bad'),
							tgTile(_('Средняя'), stats.avg == null ? '—' : stats.avg + _(' мс')),
							tgTile(_('Макс.'), stats.max == null ? '—' : stats.max + _(' мс')),
							tgTile(_('Потери'), stats.loss == null ? '—' : stats.loss + '%', stats.loss > 0 ? 'is-bad' : '')
						]),
						tgLine(points, { range: S.tgRange || '24h' }),
						tgBreakdown(now && now.parts, null, true, S.tgRange || '24h'),
						tgHealthError ? E('div', { class: 'nfm-tg-state is-bad' }, _('Не удалось получить историю API: ') + trCfgErr(tgHealthError)) : null,
						!reachable ? E('div', { class: 'nfm-tg-state is-bad' }, _('Telegram API недоступен: ') + (now.error ? trCfgErr(now.error) : _('нет ответа'))) : null
					].filter(Boolean));
				} else {
					const message = tgHealthError ? trCfgErr(tgHealthError) : (enabled ? _('Ожидаю данные первой проверки Telegram API…') : _('Включите Telegram-уведомления, чтобы начать проверку бота и API.'));
					tgHealthApiBody.replaceChildren(E('div', { class: 'nfm-tg-chart-empty' + (tgHealthError ? ' is-bad' : '') }, message));
				}
				const d = S.tgHealthRpcDiag || {};
				const diagText = d.validHistory
					? _('RPC: история получена, записей API: ') + d.apiSamples + ', buckets: ' + d.botBuckets + ', интервал: ' + (d.scheduleInterval || '—') + _(' сек.')
					: d.phase === 'history-running'
						? _('RPC: загружаю историю Telegram API… период ') + (d.range || '24h') + ', запрос ' + d.requestId
						: d.phase === 'history-timeout'
							? _('RPC: тайм-аут загрузки истории за 20 секунд. Период ') + (d.range || '24h') + ', запрос ' + d.requestId
							: d.phase === 'history-rejected'
								? _('RPC: ответ истории получен, но не прошёл проверку структуры. ') + 'code=' + (d.code == null ? '—' : d.code) + ', stdout=' + (d.stdoutLength == null ? '—' : d.stdoutLength) + ', JSON=' + (d.parsed ? 'OK' : 'ошибка') + ', keys=' + ((d.keys || []).join(',') || '—') + (d.parseError ? ', parse=' + d.parseError : '') + (d.rpcError ? ', rpc=' + d.rpcError : '') + (d.stderr ? ', stderr=' + d.stderr : '')
								: d.phase === 'config-running'
						? _('Диагностика RPC: загружаю конфигурацию Telegram… запрос ') + d.requestId
						: d.phase === 'config-error'
							? _('Ошибка загрузки конфигурации Telegram: ') + trCfgErr(d.error || tgHealthError || _('нет подробностей')) + (d.timedOut ? _(' (тайм-аут)') : '') + (d.code == null ? '' : ', code=' + d.code) + (d.stdoutLength == null ? '' : ', stdout=' + d.stdoutLength) + (d.parseError ? ', parse=' + d.parseError : '')
							: d.phase === 'config-response'
								? _('Конфигурация получена, проверяю структуру ответа…')
								: d.phase === 'config-ok'
									? _('Конфигурация загружена, запускаю историю Telegram API…')
									: d.rpcError
										? _('Диагностика RPC: ') + d.rpcError
										: _('Диагностика RPC: code=') + (d.code == null ? '—' : d.code) + ', stdout=' + (d.stdoutLength == null ? '—' : d.stdoutLength) + ', JSON=' + (d.parsed ? 'OK' : 'ошибка') + ', ok=' + (d.responseOk == null ? '—' : d.responseOk) + ', bot=' + (d.hasBot == null ? '—' : d.hasBot) + ', stat=' + (d.hasStat == null ? '—' : d.hasStat) + ', api[]=' + (d.apiIsArray == null ? '—' : d.apiIsArray) + ', samples=' + (d.apiSamples == null ? '—' : d.apiSamples) + ', stale=' + (d.stale == null ? '—' : d.stale) + ', request=' + (d.requestId == null ? '—' : d.requestId + '/' + d.currentRequestId) + ', keys=' + ((d.keys || []).join(',') || '—') + (d.parseError ? ', parse=' + d.parseError : '');
				tgHealthSchedule.textContent = tgHealthError
					? _('Расписание фоновых проверок пока недоступно: ') + trCfgErr(tgHealthError) + ' · ' + diagText
					: _('История и расписание фоновых проверок ещё не загружены.') + ' · ' + diagText;
				tgHealthNowButton.disabled = tgHealthBusy || !(cfgInputs.TG && cfgInputs.TG.checked);
				tgHealthNowButton.textContent = tgHealthBusy ? _('Проверяю…') : _('Проверить сейчас');
				return;
			}
			tgApiCalls.replaceChildren(tgCallsView(log.calls));
			/* бот */
			const bk = log.bot.buckets || [];
			let ok = 0, fail = 0; bk.forEach(b => { ok += b[0]; fail += b[1]; });
			const pct = ok + fail ? Math.round(ok * 1000 / (ok + fail)) / 10 : null;
			const err = log.bot.err || {};
			tgHealthBotBody.replaceChildren(
				E('div', { class: 'nfm-tg-health-top' }, [
					E('div', { class: 'nfm-tg-ring-wrap' }, tgRing(pct)),
					E('div', { class: 'nfm-tg-tiles' }, [
						tgTile(_('Опросы за 24 ч'), ok + fail),
						tgTile(_('Ошибки за 24 ч'), fail, fail ? 'is-bad' : 'is-ok'),
						tgTile(_('Бот запущен'), log.bot.start ? tgAgo(log.now - log.bot.start) + _(' назад') : '—')
					])
				]),
				tgBars(bk, log.now),
				E('div', { class: 'nfm-tg-axis' }, [ E('span', {}, _('24 ч назад')), E('span', {}, _('12 ч')), E('span', {}, _('сейчас')) ]),
				E('div', { class: 'nfm-tg-legend' }, [ E('i', { class: 'g' }), _('без ошибок'), E('i', { class: 'y' }), _('есть сбои'), E('i', { class: 'r' }), _('много сбоев'), E('i', { class: 'n' }), _('нет данных') ]),
				err.ts && err.text ? E('div', { class: 'nfm-tg-note' }, _('Последняя ошибка в ') + tgClock(err.ts) + ': ' + err.text) : E('div', { class: 'nfm-tg-note' }, _('Ошибок связи с момента запуска бота не было.')),
				tgHealthHistoryBody);
			tgHealthHistoryBody.replaceChildren(tgAvailabilityHistory(log.bot.events, fail));
			/* API */
			const samples = log.api || [], now = S.tgHealthNow, out = log.outage || [ 0, 0 ], probeOn = !(S.cfg && S.cfg.values && S.cfg.values.TG_PROBE === '0');
			const span = (S.tgRange || '24h') === '1h' ? 3600 : (S.tgRange || '24h') === '7d' ? 604800 : 86400;
			const chartStart = Number(log.now || Math.floor(Date.now() / 1000)) - span;
			const chartSamples = samples.filter(item => Number(item[0]) > chartStart);
			(S.tgHealthSamples || []).forEach(row => { if (Number(row[0]) > chartStart && !chartSamples.some(item => Number(item[0]) === Number(row[0]))) chartSamples.push(row); });
			chartSamples.sort((a, b) => Number(a[0]) - Number(b[0]));
			let ss = tgStatFor(log);
			if (!ss.total && chartSamples.length) ss = tgApiStats(chartSamples);
			const apiOk = now ? now.api : (ss.total ? samples[samples.length - 1][1] === 1 : null);
			tgHealthApiBody.replaceChildren(...[
				E('div', { class: 'nfm-tg-tiles nfm-tg-tiles-4' }, [
					tgTile(_('Сейчас'), apiOk == null ? '—' : apiOk ? (now && now.ms != null ? now.ms + _(' мс') : ss.last != null ? ss.last + _(' мс') : _('ответ есть')) : _('нет ответа'), apiOk === false ? 'is-bad' : apiOk ? 'is-ok' : ''),
					tgTile(_('Средняя'), ss.avg == null ? '—' : ss.avg + _(' мс')),
					tgTile(_('Макс.'), ss.max == null ? '—' : ss.max + _(' мс')),
					tgTile(_('Потери'), ss.loss == null ? '—' : ss.loss + '%', ss.loss > 0 ? 'is-bad' : '')
				]),
				tgLine(chartSamples, { range: S.tgRange || '24h' }),
				tgBreakdown(tgHistoryParts(log) || (now && now.parts), (now && Array.isArray(now.parts) ? now.parts : (samples.length && Number(samples[samples.length - 1][1]) === 1 ? samples[samples.length - 1].slice(3, 7).map(Number) : null)), !tgHistoryParts(log) && !!(now && now.parts), S.tgRange || '24h'),
				out[0] ? E('div', { class: 'nfm-tg-state is-bad' }, out[1] ? _('Связь с Telegram API пропадала с ') + tgClock(out[0]) + _(': сообщение о простое ещё не доставлено, повторю при следующей удачной проверке.') : _('Связь с Telegram API потеряна с ') + tgClock(out[0]) + _(' (') + tgAgo(log.now - out[0]) + _('). После восстановления придёт сообщение о простое.')) : null,
				now && now.api === false ? E('div', { class: 'nfm-tg-state is-bad' }, _('Telegram API недоступен: ') + (now.error ? trCfgErr(now.error) : _('нет ответа'))) : null,
				tgHealthError ? E('div', { class: 'nfm-tg-state is-bad' }, _('Не удалось полностью обновить мониторинг Telegram API: ') + trCfgErr(tgHealthError)) : null,
				E('div', { class: 'nfm-tg-note' }, (now && now.bot ? '@' + now.bot + ' · ' : '') + _('Проверка — лёгкий запрос getMe через текущий маршрут Telegram; сообщения не отправляются, маршрут не меняется. ') + (probeOn ? _('Фоновая проверка идёт раз в 5 минут (при сбое — раз в минуту); во вкладке выполняется дополнительное обновление примерно раз в 5 минут.') : _('Фоновая проверка отключена (TG_PROBE=0): новые точки будут только при открытой вкладке.')))].filter(Boolean));
			const probe = log.probe || {}, apiLast = Number(log.api_last || 0);
			const lastText = apiLast ? _('Последняя проверка API: ') + tgAgo(log.now - apiLast) + _(' назад') : _('Проверки API ещё не было');
			const nextText = !probe.enabled ? _('Фоновый опрос отключён') : probe.next ? _('Следующий фоновый опрос примерно через ') + tgAgo(probe.next - log.now) : _('Фоновый опрос запустится после запуска службы');
			tgHealthSchedule.textContent = (tgHealthError ? _('История или расписание не обновлены: ') + trCfgErr(tgHealthError) + ' · ' : '') + lastText + ' · ' + nextText;
			tgHealthSchedule.classList.toggle('is-bad', !probe.enabled || !!tgHealthError);
			tgHealthNowButton.disabled = tgHealthBusy || !(cfgInputs.TG && cfgInputs.TG.checked);
			tgHealthNowButton.textContent = tgHealthBusy ? _('Проверяю…') : _('Проверить сейчас');
			tgDetailKey = '';
		}
		function ensureTgConfig(force) {
			if (S.cfg && S.cfg.values) return Promise.resolve(S.cfg);
			if (tgConfigRequest) return tgConfigRequest;
			const startedAt = Date.now();
			if (!force && startedAt - tgConfigAttemptAt < 30000) return Promise.resolve(null);
			tgConfigAttemptAt = startedAt;
			const requestId = ++tgConfigGeneration, range = S.tgRange || '24h';
			S.tgHealthRpcDiag = { phase: 'config-running', configReady: false, requestId, range };
			tgHealthError = '';
			renderTgHealth();
			let timer;
			const configRequest = fs.exec(CFG, [ 'get' ]).then(res => {
				const stdout = res && typeof res.stdout === 'string' ? res.stdout : '';
				const stderr = res && typeof res.stderr === 'string' ? res.stderr : '';
				const diag = { phase: 'config-response', configReady: false, requestId, code: res && res.code, stdoutLength: stdout.length, stderr: stderr.slice(0, 240), parsed: false, keys: [], range };
				let config;
				try {
					config = JSON.parse(stdout || '{}');
					diag.parsed = true;
					diag.keys = config && typeof config === 'object' ? Object.keys(config).slice(0, 12) : [];
					diag.hasValues = !!(config && config.values && typeof config.values === 'object');
				} catch (err) {
					diag.parseError = (err && err.message) || String(err);
					if (requestId === tgConfigGeneration) S.tgHealthRpcDiag = diag;
					throw new Error(_('Не удалось разобрать ответ nightfall-config: ') + diag.parseError);
				}
				if (requestId === tgConfigGeneration) S.tgHealthRpcDiag = diag;
				if (!(config && config.values)) throw new Error(stderr.trim() || _('Служба настроек не вернула конфигурацию.'));
				return config;
			});
			const timeout = new Promise((resolve, reject) => {
				timer = window.setTimeout(() => reject(new Error(_('nightfall-config get не ответил за 15 секунд.'))), 15000);
			});
			let request;
			request = Promise.race([ configRequest, timeout ]).then(config => {
				S.cfg = config;
				fillCfg(config.values);
				renderTelegram();
				renderDisks();
				S.tgHealthRpcDiag = Object.assign({}, S.tgHealthRpcDiag || {}, { phase: 'config-ok', configReady: true, requestId, range });
				return config;
			}).catch(err => {
				const message = (err && err.message) || _('Не удалось загрузить настройки Telegram.');
				if (requestId === tgConfigGeneration) {
					S.cfg = null;
					tgHealthError = message;
					S.tgHealthRpcDiag = Object.assign({}, S.tgHealthRpcDiag || {}, { phase: 'config-error', configReady: false, requestId, error: message, timedOut: /15 секунд/.test(message), range });
					renderTgHealth();
				}
				return null;
			}).finally(() => {
				window.clearTimeout(timer);
				if (tgConfigRequest === request) tgConfigRequest = null;
			});
			tgConfigRequest = request;
			return request;
		}
		function loadTgHealth(force, periodOnly, rangeOverride) {
			if (tgHealthBusy) {
				/*
				 * A busy flag without an active promise is an orphaned lock: the previous
				 * invocation failed synchronously before it could publish its request.
				 * Do not leave the panel forever at "configuration loaded" in that state.
				 */
				if (!tgHealthActivePromise) {
					tgHealthBusy = false;
					tgHealthActiveRange = '';
					tgHealthActiveForce = false;
					tgHealthPending = false;
					tgHealthPendingForce = false;
					tgHealthPendingRange = '';
					S.tgHealthRpcDiag = Object.assign({}, S.tgHealthRpcDiag || {}, {
						phase: 'history-orphan-recovered',
						orphanedBusy: true,
						recoveredAt: Math.floor(Date.now() / 1000)
					});
				} else {
					/* Coalesce duplicate refreshes, but queue a genuinely different range or a forced probe. */
					const requested = rangeOverride || S.tgRange || '24h';
					/*
					 * A user period selection is an explicit request, even when it matches
					 * the in-flight range. Keep the latest click as the single queued rerun.
					 * This also prevents a same-range click from masking a later selection.
					 */
					if (periodOnly || force) {
						tgHealthPending = true;
						tgHealthPendingRange = requested;
						tgHealthPendingForce = tgHealthPendingForce || !!force;
						S.tgHealthRpcDiag = Object.assign({}, S.tgHealthRpcDiag || {}, {
							busy: true, queued: true, activeRange: tgHealthActiveRange,
							pendingRange: requested, pendingForce: tgHealthPendingForce
						});
					}
					return tgHealthActivePromise;
				}
			}
			if (!force && document.hidden) return Promise.resolve();
			if (!(S.cfg && S.cfg.values))
				return ensureTgConfig(force).then(config => config ? loadTgHealth(true, periodOnly, rangeOverride) : undefined);
			const now = Date.now(), doProbe = !periodOnly && (force || now - (S.tgHealthAt || 0) >= 300000), doLog = force || periodOnly || now - (S.tgHealthLogAt || 0) >= 60000;
			if (!doProbe && !doLog) return Promise.resolve();
			if (doProbe) S.tgHealthAt = now;
			if (doLog) S.tgHealthLogAt = now;
			tgHealthBusy = true;
			const requestId = ++tgHealthRequest, requestedRange = rangeOverride || S.tgRange || '24h', on = cfgInputs.TG && cfgInputs.TG.checked;
			tgHealthActiveRange = requestedRange;
			tgHealthActiveForce = !!force;
			if (force) { tgHealthError = ''; renderTgHealth(); }
			if (doLog) {
				S.tgHealthRpcDiag = Object.assign({}, S.tgHealthRpcDiag || {}, {
					phase: 'history-running', requestId, range: requestedRange,
					startedAt: Math.floor(now / 1000), configReady: true,
					busy: true, queued: false, activeRange: requestedRange, pendingRange: ''
				});
				renderTgHealth();
			}
			const probeRequest = on && doProbe
				? tgRequestWithTimeout(notifyExec(force ? [ 'health', 'force' ] : [ 'health' ]),
					() => ({ ok: false, error: _('Проверка Telegram API не ответила за 20 секунд.'), timedOut: true }))
				: Promise.resolve(null);
			const historyRequest = doLog
				? tgRequestWithTimeout(notifyExecHistory([ 'health-log', requestedRange ]),
					() => ({ ok: false, error: _('Запрос истории Telegram API не ответил за 20 секунд.'), _rpcDiag: {
						phase: 'history-timeout', timedOut: true, range: requestedRange, requestId
					} }))
				: Promise.resolve(null);
			const requests = [];
			if (on && doProbe) {
				requests.push(probeRequest.then(r => {
					if (requestId !== tgHealthRequest || !r) return;
					S.tgHealthNow = r.ok ? r : { api: false, error: r.error, ts: Math.floor(Date.now() / 1000) };
					/* Probe failures are rendered from tgHealthNow; do not overwrite history/RPC errors. */
					renderTgHealth();
				}));
			}
			if (doLog) {
				requests.push(historyRequest.then(log => {
					if (requestId !== tgHealthRequest) return;
					const rpcDiag = log && log._rpcDiag;
					if (rpcDiag) delete log._rpcDiag;
					const validHistory = !!(log && log.ok && log.bot && log.stat && Array.isArray(log.api));
					const shape = {
						phase: validHistory ? 'history-accepted' : (rpcDiag && rpcDiag.phase) || 'history-rejected',
						accepted: validHistory,
						timedOut: !!(rpcDiag && rpcDiag.timedOut),
						stdoutLength: rpcDiag && rpcDiag.stdoutLength,
						stderr: rpcDiag && rpcDiag.stderr,
						code: rpcDiag && rpcDiag.code,
						parsed: rpcDiag && rpcDiag.parsed,
						keys: rpcDiag && rpcDiag.keys,
						parseError: rpcDiag && rpcDiag.parseError,
						rpcError: rpcDiag && rpcDiag.rpcError,
						responseOk: !!(log && log.ok),
						hasProbe: !!(log && log.probe),
						hasBot: !!(log && log.bot),
						hasStat: !!(log && log.stat),
						apiIsArray: !!(log && Array.isArray(log.api)),
						apiSamples: log && Array.isArray(log.api) ? log.api.length : 0,
						stale: false,
						requestId: requestId,
						currentRequestId: tgHealthRequest,
						range: requestedRange
					};
					S.tgHealthRpcDiag = Object.assign({}, S.tgHealthRpcDiag || {}, shape);
					if (validHistory) {
						S.tgHealthLog = log;
						S.tgHealthLogAt = Date.now();
						S.tgHealthRpcDiag = Object.assign({}, S.tgHealthRpcDiag || {}, {
							validHistory: true,
							apiSamples: log.api.length,
							botBuckets: log.bot.buckets && log.bot.buckets.length || 0,
							scheduleEnabled: !!(log.probe && log.probe.enabled),
							scheduleInterval: log.probe && log.probe.interval,
							scheduleNext: log.probe && log.probe.next
						});
						tgHealthError = '';
					}
					else {
						tgHealthError = (log && log.error) || (log && log.ok
							? _('Служба вернула неполную историю Telegram API (нет bot/stat/api).')
							: _('Не удалось получить ответ health-log через LuCI RPC.'));
					}
					renderTgHealth();
				}));
			}
			const request = Promise.all(requests).catch(err => {
				if (requestId === tgHealthRequest) tgHealthError = _('Ошибка проверки Telegram API: ') + ((err && err.message) || String(err));
			}).finally(() => {
				tgHealthBusy = false;
				tgHealthNowButton.disabled = !(cfgInputs.TG && cfgInputs.TG.checked);
				tgHealthNowButton.textContent = _('Проверить сейчас');
				renderTgHealth(); renderTelegram();
				tgHealthActivePromise = null;
				tgHealthActiveRange = '';
				tgHealthActiveForce = false;
				S.tgHealthRpcDiag = Object.assign({}, S.tgHealthRpcDiag || {}, {
					busy: false, queued: !!tgHealthPending, activeRange: '',
					pendingRange: tgHealthPendingRange || ''
				});
				if (tgHealthPending) {
					const rerunForce = tgHealthPendingForce;
					const rerunRange = tgHealthPendingRange || S.tgRange || '24h';
					tgHealthPending = false;
					tgHealthPendingForce = false;
					tgHealthPendingRange = '';
					/*
					 * Start the queued range synchronously after releasing the previous
					 * request. Deferring this to another microtask left a window in which
					 * a refresh/tab lifecycle could start a competing request and consume
					 * the pending selection before its history RPC was issued.
					 */
					try {
						loadTgHealth(rerunForce, !rerunForce, rerunRange);
					} catch (err) {
						tgHealthError = _('Не удалось запустить отложенную загрузку истории: ') + ((err && err.message) || String(err));
						S.tgHealthRpcDiag = Object.assign({}, S.tgHealthRpcDiag || {}, {
							phase: 'history-queued-start-error',
							range: rerunRange,
							error: (err && err.message) || String(err)
						});
						renderTgHealth();
					}
				}
			});
			tgHealthActivePromise = request;
			return request;
		}
		function renderTgDetail(item, activeOutput, current) {
			const log = S.tgHealthLog, n = log && log.api ? log.api.length : 0;
			const key = JSON.stringify([ item && item.id, item && item.ready, item && item.verified, activeOutput, current, n, n ? log.api[n - 1][0] : 0, tgProbeBusy ]);
			if (key === tgDetailKey) return;
			tgDetailKey = key;
			if (!item) { tgDetail.replaceChildren(E('div', { class: 'nfm-tg-chart-empty' }, _('Выберите VPN-выход слева, чтобы увидеть подробности.'))); return; }
			const isActive = item.id === activeOutput, verified = isActive || !!item.verified;
			const name = String(item.device || item.label || item.id).replace(/^(steer:|iface:)/, '');
			const state = isActive ? [ 'is-active', _('Активный выход') ] : verified ? [ 'is-verified', _('Проверен, готов к применению') ] : item.ready === false ? [ 'is-unavailable', _('Недоступен') ] : [ 'is-found', _('Обнаружен, нужна проверка') ];
			const row = (k, v) => E('div', { class: 'nfm-tg-info-row' }, [ E('span', {}, k), E('b', {}, v) ]);
			const kids = [
				E('div', { class: 'nfm-tg-detail-head' }, [ E('b', {}, item.label || name), E('span', { class: 'nfm-tg-detail-state ' + state[0] }, state[1]) ]),
				row(_('Интерфейс'), item.device || '—'),
				row(_('Тип'), item.id.indexOf('steer:') === 0 ? 'Steer' : _('VPN-интерфейс')),
				row(_('Таблица маршрутизации'), item.table ? String(item.table) : '—')
			];
			if (item.mark) kids.push(row(_('Метка (fwmark)'), item.mark));
			if (isActive) {
				const ss = tgStatFor(log);
				kids.push(E('div', { class: 'nfm-tg-detail-chart' }, [
					E('div', { class: 'nfm-tg-detail-chart-title' }, [ E('b', {}, _('Пинг и стабильность сети')), E('small', {}, _('запросы к api.telegram.org через этот выход')) ]),
					E('div', { class: 'nfm-tg-tiles nfm-tg-tiles-2' }, [ tgTile(_('Средняя задержка'), ss.avg == null ? '—' : ss.avg + _(' мс')), tgTile(_('Потери пакетов'), ss.loss == null ? '—' : ss.loss + '%', ss.loss > 0 ? 'is-bad' : '') ]),
					tgLine(log && log.api || [], { h: 110 })
				]));
			} else kids.push(E('div', { class: 'nfm-tg-note' }, _('График задержки строится только по активному выходу: проверка через неприменённый выход не отправляет трафик Telegram. Проверьте и примените выход, чтобы начать наблюдение.')));
			tgDetail.replaceChildren(...kids);
		}

		function loadTelegram(force) {
			if (!force && S.tgInfo && Date.now() - (S.tgInfoAt || 0) < 30000) {
				renderTelegram();
				return Promise.resolve();
			}
			const helper = '/usr/libexec/nightfall-telegram-route';
			return Promise.all([
				fs.exec(helper, [ 'inspect' ]).then(res => {
					try { return JSON.parse(res.stdout || '{}'); }
					catch (e) { return { ok: false, error: _('Некорректный ответ службы маршрутизации') }; }
				}).catch(err => ({ ok: false, error: (err && err.message) || String(err) })),
				fs.exec(helper, [ 'status' ]).then(res => {
					try { return JSON.parse(res.stdout || '{}'); }
					catch (e) { return { ok: false, error: _('Некорректный ответ статуса маршрута') }; }
				}).catch(err => ({ ok: false, error: (err && err.message) || String(err) })),
				fs.exec(helper, [ 'matrix-status' ]).then(res => {
					try { return JSON.parse(res.stdout || '{}'); }
					catch (e) { return { ok: false, state: 'error', results: [] }; }
				}).catch(err => ({ ok: false, state: 'error', results: [] }))
			]).then(([info, status, matrix]) => {
				S.tgInfo = info;
				S.tgRouteRuntime = status;
				S.tgMatrix = matrix;
				tgTestRouteUnavailable = !(status && status.ok);
				S.tgInfoAt = Date.now();
				renderTelegram();
				if (matrix && matrix.state === 'running') {
					runTgMatrix();
				} else if (matrix && matrix.state === 'done') {
					const passed = (matrix.results || []).filter(row => row.health && row.health.api === true).length;
					tgMatrixStatus.textContent = _('Последняя проверка: Telegram API доступен через ') + passed + '/' + matrix.total + _(' выходов. Исходный маршрут восстановлен.');
				} else if (matrix && matrix.state === 'failed') {
					tgMatrixStatus.textContent = matrix.error || _('Последняя проверка завершилась с ошибкой.');
				}
			});
		}

		function runTgMatrix() {
			if (tgMatrixBusy || tgProbeBusy || tgApplyBusy) return Promise.resolve(null);
			tgMatrixBusy = true;
			tgMatrixStartedAt = Date.now();
			tgMatrixStatus.textContent = _('Запускаю проверку всех обнаруженных VPN-выходов…');
			renderTelegram();
			function pollMatrix() {
				return fs.exec('/usr/libexec/nightfall-telegram-route', [ 'matrix-status' ]).then(res => {
					let status = null;
					try { status = JSON.parse(res.stdout || '{}'); } catch (e) {}
					if (!status || !status.ok) throw new Error((status && status.error) || _('Не удалось прочитать состояние проверки'));
					S.tgMatrix = status;
					if (status.state === 'running') {
						tgMatrixStatus.textContent = _('Проверяю выходы: ') + status.done + '/' + status.total + _(' · запросы Telegram идут по очереди');
						renderTelegram();
						if (Date.now() - tgMatrixStartedAt > 300000) {
							tgMatrixBusy = false;
							tgMatrixStatus.textContent = _('Проверка продолжается на роутере. Обновите вкладку позже, чтобы увидеть итог.');
							renderTelegram();
							return status;
						}
						return new Promise(resolve => setTimeout(resolve, 1200)).then(pollMatrix);
					}
					tgMatrixBusy = false;
					const passed = (status.results || []).filter(row => row.health && row.health.api === true).length;
					tgMatrixStatus.textContent = status.state === 'done'
						? _('Telegram API доступен через ') + passed + '/' + status.total + _(' выходов. Исходный маршрут восстановлен.')
						: (status.error || _('Проверка завершилась с ошибкой.'));
					renderTelegram();
					return status;
				});
			}
			return fs.exec('/usr/libexec/nightfall-telegram-route', [ 'matrix-start' ]).then(res => {
				let start = null;
				try { start = JSON.parse(res.stdout || '{}'); } catch (e) {}
				if (!start || !start.ok) throw new Error((start && start.error) || _('Не удалось запустить проверку'));
				return pollMatrix();
			}).catch(err => {
				tgMatrixBusy = false;
				tgMatrixStatus.textContent = _('Проверка не запущена: ') + ((err && err.message) || String(err));
				renderTelegram();
				return null;
			});
		}

		function applyTelegramRoute() {
			const selected = selectedTgOutput(), mode = cfgInputs.TG_ROUTE_MODE.value || 'system';
			if (mode === 'vpn' && (!selected.item || selected.item.ready === false)) {
				tgRouteState.textContent = _('Сначала выберите обнаруженный VPN-выход.');
				return Promise.resolve(null);
			}
			if (mode === 'vpn' && !selected.item.verified && selected.id !== selected.active) {
				tgRouteState.textContent = _('Сначала отдельно проверьте выбранный выход.');
				return Promise.resolve(null);
			}
			if (tgApplyBusy || tgMatrixBusy) return Promise.resolve(null);
			tgApplyBusy = true;
			const values = S.cfg && S.cfg.values || {};
			const previousMode = values.TG_ROUTE_MODE || (selected.active ? 'vpn' : (cfgInputs.TG_ROUTE_MODE.value || 'system'));
			const previousOutput = selected.active || values.TG_ROUTE_OUTPUT || (values.TG_IFACE ? 'iface:' + values.TG_IFACE : '');
			const candidate = selected.id;
			if (mode === 'vpn') {
				cfgInputs.TG_ROUTE_MODE.value = 'vpn';
				cfgInputs.TG_ROUTE_OUTPUT.value = candidate;
			}
			tgRouteState.textContent = _('Сохраняю настройки и применяю проверенный маршрут…');
			const restoreSavedRoute = () => {
				cfgInputs.TG_ROUTE_MODE.value = previousMode;
				cfgInputs.TG_ROUTE_OUTPUT.value = previousOutput;
				return saveTelegramConfig();
			};
			return saveTelegramConfig().then(saved => {
				if (!saved) return null;
				return fs.exec('/usr/libexec/nightfall-telegram-route', [ 'apply' ]).then(res => {
					let result = null;
					try { result = JSON.parse(res.stdout || '{}'); } catch (e) {}
					if (result && result.ok) {
						if (S.cfg && S.cfg.values) {
							S.cfg.values.TG_ROUTE_MODE = cfgInputs.TG_ROUTE_MODE.value;
							S.cfg.values.TG_ROUTE_OUTPUT = cfgInputs.TG_ROUTE_OUTPUT.value;
						}
						tgPendingOutput = null;
						tgRouteState.textContent = result.mode === 'vpn'
							? _('Маршрут подтверждён: ') + (result.output || candidate) + ' · ' + (result.device || '') + (result.table ? ' · table ' + result.table : '')
							: result.mode === 'proxy' ? _('Прокси сохранён и готов к проверке.') : _('Используется системный маршрут OpenWrt.');
						tgRouteStatus.textContent = tgRouteState.textContent;
						return loadTelegram(true).then(() => result);
					}
					return restoreSavedRoute().then(() => {
						tgRouteState.textContent = result && result.error ? trCfgErr(result.error) + ' · ' + _('Предыдущие настройки сохранены.') : _('Не удалось применить маршрут Telegram. Предыдущие настройки восстановлены.');
						tgRouteStatus.textContent = tgRouteState.textContent;
						return loadTelegram(true).then(() => null);
					});
				}).catch(err => restoreSavedRoute().then(() => {
					tgRouteState.textContent = _('Не удалось запустить маршрутизацию: ') + (err.message || err) + ' · ' + _('Настройки предыдущего маршрута восстановлены.');
					tgRouteStatus.textContent = tgRouteState.textContent;
					return loadTelegram(true).then(() => null);
				}));
			}).then(result => {
				tgApplyBusy = false;
				renderTelegram();
				return result;
			});
		}

		return { tgTab, renderTelegram, ensureTgConfig, loadTgHealth, loadTelegram };
	}
});
