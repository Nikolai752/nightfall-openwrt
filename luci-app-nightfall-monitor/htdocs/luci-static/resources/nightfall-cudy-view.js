'use strict';
'require baseclass';
'require rpc';
'require nightfall-cudy as Snapshot';
'require nightfall-cudy-ipv6 as Evidence';

// Optional, display-only. The browser never opens the Cudy interface; the router owns the HTTPS session.
// Use textContent even for a host name containing markup. Never send the clipboard to rpcd.
const readAuto = rpc.declare({ object: 'nightfall.cudy', method: 'status' });
const configureAuto = rpc.declare({ object: 'nightfall.cudy', method: 'configure', params: ['address', 'password', 'cert_sha256', 'mode', 'accept_http', 'auth_key_sha256'] });
const disableAuto = rpc.declare({ object: 'nightfall.cudy', method: 'disable' });
const canCall = rpc.declare({ object: 'session', method: 'access', params: ['scope', 'object', 'function'], expect: { access: false } });
const words = {
	autoTitle: ['Автоматическое получение данных', 'Automatic collection', '自动获取'],
	autoDisabled: ['Автоматический сбор выключен', 'Automatic collection is disabled', '自动收集已禁用'],
	autoWaiting: ['Ожидание данных репитера', 'Waiting for extender data', '正在等待中继器数据'],
	autoError: ['Не удалось получить подтверждённые данные RE3000.', 'Could not obtain confirmed RE3000 data.', '无法获取已确认的 RE3000 数据。'],
	autoAuthError: ['Вход отклонён репитером.', 'The extender rejected the login.', '中继器拒绝登录。'],
	autoNetworkError: ['Нет связи с RE3000 по выбранному протоколу.', 'No connection to RE3000 using the selected protocol.', '无法通过所选协议连接 RE3000。'],
	autoCertError: ['Не прошла проверка сертификата или ключа входа. Не отключайте проверку.', 'Certificate or login key validation failed. Do not disable validation.', '证书或登录密钥验证失败，请勿禁用验证。'],
	autoUnsupported: ['Эта версия интерфейса RE3000 пока не распознана. Используйте ручной импорт.', 'This version of the RE3000 interface is not recognized. Use manual import.', '暂不识别此版本的 RE3000 界面，请手动导入。'],
	autoParse: ['Не удалось прочитать или распознать таблицу клиентов. Это не сообщение о неверном пароле; доступен ручной импорт.', 'Could not read or recognize the client table. This is not an incorrect-password message; manual import is available.', '无法读取或识别客户端表格。这不是密码错误提示，仍可手动导入。'],
	parseHttpLimit: ['Ответ превысил допустимый размер.', 'Response exceeded the size limit.', '响应超过大小限制。'],
	parseTableSize: ['Таблица превысила допустимый размер.', 'Table exceeded the size limit.', '表格超过大小限制。'],
	parseTableShape: ['Неизвестная структура таблицы.', 'Unrecognized table structure.', '无法识别表格结构。'],
	parseRow: ['Неизвестный формат записи клиента.', 'Unrecognized client row format.', '无法识别客户端记录格式。'],
	parseConflict: ['Противоречивые сведения об IP/MAC.', 'Conflicting IP/MAC information.', 'IP/MAC 信息冲突。'],
	parseEmpty: ['Пустой ответ репитера.', 'Empty extender response.', '中继器响应为空。'],
	autoDeps: ['Для автоматического опроса требуются дополнительные пакеты на основном роутере. См. инструкцию Nightfall.', 'Automatic collection requires optional packages on the main router. See the Nightfall instructions.', '自动收集需要主路由器安装可选软件包，请参阅 Nightfall 说明。'],
	autoMissing: ['Сервис автоматического сбора недоступен. Ручной импорт остаётся доступен.', 'Automatic collection service is unavailable. Manual import remains available.', '自动收集服务不可用，仍可手动导入。'],
	autoStale: ['Автоматические данные устарели', 'Automatic data is stale', '自动数据已过期'],
	autoFresh: ['Получено автоматически', 'Collected automatically', '自动获取时间'],
	autoFrom: ['Авто · RE3000', 'Auto · RE3000', '自动 · RE3000'],
	autoFallback: ['Нет свежих автоматических данных; используется ручной снимок', 'No fresh automatic data; using the manual snapshot', '无新鲜自动数据，使用手动快照'],
	autoActive: ['При свежих автоматических данных ручной снимок не применяется.', 'While automatic data is fresh, the manual snapshot is not used.', '自动数据有效时不使用手动快照。'],
	autoHttps: ['Откройте Nightfall по HTTPS, чтобы вводить пароль. Иначе настройте на основном роутере по SSH командой /usr/libexec/nightfall-cudy-setup.', 'Open Nightfall over HTTPS to enter a password. Otherwise run /usr/libexec/nightfall-cudy-setup over SSH on the main router.', '请通过 HTTPS 打开 Nightfall 输入密码，或使用 SSH 在主路由器上运行 /usr/libexec/nightfall-cudy-setup。'],
	autoHelp: ['По умолчанию подключение к RE3000 по HTTPS с проверкой сертификата. При самоподписанном сертификате укажите известный доверенный отпечаток SHA-256. Пароль сохраняется локально на основном роутере и не возвращается в браузер.', 'By default the RE3000 connection uses HTTPS with certificate validation. For a self-signed certificate, supply a known trusted SHA-256 fingerprint. The password stays on the main router and is not returned to the browser.', '默认使用校验证书的 HTTPS 连接。若使用自签名证书，请输入已知可信 SHA-256 指纹。密码保存在主路由器上，不会返回浏览器。'],
	autoReadonly: ['Настройка доступна только с правами записи.', 'Configuration requires write permission.', '需要写入权限才能配置。'],
	autoAddress: ['Локальный IPv4 репитера', 'Extender LAN IPv4', '中继器局域网 IPv4'],
	autoPassword: ['Пароль репитера', 'Extender password', '中继器密码'],
	autoPin: ['Доверенный SHA-256 сертификата (необязательно)', 'Trusted certificate SHA-256 (optional)', '可信证书 SHA-256（可选）'],
	autoMode: ['Способ подключения к RE3000', 'Connection to RE3000', '连接到 RE3000 的方式'],
	autoHttp: ['HTTP в LAN (только с проверенным ключом)', 'HTTP on LAN (verified key required)', '局域网 HTTP（需验证密钥）'],
	autoHttpRisk: ['HTTP не шифрует ответы и cookie административного сеанса: другие участники локальной сети могут читать или подменять их. Только для доверенной сети; пароль передаётся только в зашифрованном протоколе с закреплённым ключом входа. Никогда не используйте ключ, полученный в недоверенной сети.', 'HTTP does not encrypt replies or the administrative session cookie: other LAN participants can read or alter them. Only use a trusted network; the password uses an encrypted login protocol with a pinned login key. Never trust a key obtained on an untrusted network.', 'HTTP 不加密响应和管理员会话 Cookie，局域网其他设备可读取或篡改。仅在可信网络使用；密码使用固定登录公钥的加密协议。不要信任不可信网络获取的密钥。'],
	autoHttpAccept: ['Понимаю риск HTTP и явно разрешаю этот режим', 'I understand the HTTP risk and explicitly allow this mode', '我理解 HTTP 风险并明确允许此模式'],
	autoKey: ['Доверенный SHA-256 ключа входа (SPKI)', 'Trusted login key SHA-256 (SPKI)', '可信登录密钥 SHA-256（SPKI）'],
	autoKeyHelp: ['На основном роутере по SSH в доверенной проводной сети можно посмотреть отпечаток ключа: /usr/libexec/nightfall-cudy-key ADDRESS. Замените ADDRESS на IP репитера. Пароль для просмотра не требуется. Сравните с независимо проверенным ключом.', 'On the main router, over SSH in a trusted wired network, inspect the login key fingerprint: /usr/libexec/nightfall-cudy-key ADDRESS. Replace ADDRESS with the extender IP. No password is required. Compare with an independently verified key.', '在可信有线网络上通过 SSH 在主路由器查看登录公钥指纹：/usr/libexec/nightfall-cudy-key ADDRESS。将 ADDRESS 替换为中继器 IP，无需密码。请与独立验证的密钥比较。'],
	autoEnable: ['Сохранить и включить', 'Save and enable', '保存并启用'],
	autoOff: ['Отключить и забыть пароль', 'Disable and forget password', '禁用并忘记密码'],
	autoBad: ['Проверьте локальный IPv4, пароль, SHA-256 (64 шестнадцатеричные цифры) и разрешение HTTP при его выборе.', 'Check private IPv4, password, SHA-256 (64 hexadecimal digits), and HTTP consent if selected.', '请检查私有 IPv4、密码、SHA-256（64 位十六进制数字）以及 HTTP 同意选项。'],
	autoFailed: ['Изменение не выполнено. Проверьте разрешения и сервис.', 'Change failed. Check permissions and service.', '更改失败，请检查权限与服务。'],
	title: ['Снимок Cudy RE3000', 'Cudy RE3000 snapshot', 'Cudy RE3000 快照'],
	help: ['На Cudy откройте «Устройства → Подробнее», выделите только таблицу и скопируйте. Вставьте её сюда. Не копируйте страницу целиком, пароль или данные из инструментов разработчика.', 'On Cudy, open Devices → More Details, select only the table and copy it. Paste it here. Do not copy the whole page, a password, or developer tools data.', '在 Cudy 中打开“设备 → 更多详情”，仅选中并复制表格，然后粘贴到此处。请勿复制整个网页、密码或开发者工具数据。'],
	privacy: ['Ручной снимок для этой вкладки. Данные не отправляются на репитер. Через 5 минут снимок устареет, через час будет удалён при следующем просмотре.', 'Manual snapshot for this tab. Nothing is sent to the extender. It is stale after 5 minutes and discarded on next access after an hour.', '手动快照仅用于当前标签页。不会向扩展器发送数据。5 分钟后过期，1 小时后再次查看时删除。'],
	paste: ['Вставьте выделенную таблицу клиентов', 'Paste the selected client table', '粘贴选中的客户端表格'],
	save: ['Применить снимок', 'Use snapshot', '应用快照'], clear: ['Удалить снимок', 'Clear snapshot', '清除快照'],
	ready: ['К импорту', 'Ready to import', '待导入'], bad: ['Таблица не распознана. Выделите только строки клиентов в панели Cudy.', 'Could not read the table. Select only the client rows in Cudy.', '无法识别表格。请仅选中 Cudy 面板内的客户端行。'],
	storage: ['Хранилище вкладки недоступно. Снимок не сохранён.', 'Tab storage is unavailable. The snapshot was not saved.', '标签页存储不可用，快照未保存。'],
	fresh: ['Импортировано', 'Imported', '导入时间'], stale: ['Снимок устарел. В списке используются только данные роутера.', 'Snapshot expired. The list uses only the router’s data.', '快照已过期。列表仅使用路由器数据。'],
	empty: ['Снимка нет', 'No snapshot', '无快照'], inSnapshot: ['Клиентов в снимке', 'Clients in snapshot', '快照中的客户端'],
	snapshotOnly: ['Только в снимке Cudy', 'Only in the Cudy snapshot', '仅见于 Cudy 快照'],
	cudyName: ['Имя в Cudy', 'Cudy name', 'Cudy 中的名称'],
	clientLink: ['Устройство → RE3000', 'Device → RE3000', '设备 → RE3000'], asOf: ['По снимку', 'Snapshot', '快照'],
	ipv6: ['IPv6 по данным LAN роутера', 'IPv6 confirmed on the router LAN', '路由器 LAN 确认的 IPv6'],
	unknown: ['Не подтверждён', 'Not confirmed', '未确认'], age: ['Было подключено', 'Connected at capture for', '截至快照已连接'],
	dbm: ['дБм', 'dBm', 'dBm'], hour: ['ч', 'h', '小时'], min: ['мин', 'min', '分钟'], sec: ['с', 's', '秒'],
	conflict: ['Строки с противоречивыми адресами не объединены', 'Rows with conflicting addresses were not joined', '未合并地址有冲突的行']
};
function text(key) {
	const lang = String(document.documentElement.lang || 'ru').toLowerCase();
	return words[key][/^zh/.test(lang) ? 2 : /^ru/.test(lang) ? 0 : 1];
}
function el(tag, value) {
	const n = document.createElement(tag);
	if (value != null) n.textContent = String(value);
	return n;
}
function macKey(v) { return String(v || '').toUpperCase(); }
function time(at) { return new Date(at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }); }
function duration(s) {
	if (s == null) return '';
	if (s < 60) return s + ' ' + text('sec');
	const m = Math.floor(s / 60);
	return (m >= 60 ? Math.floor(m / 60) + ' ' + text('hour') + ' ' : '') + (m % 60) + ' ' + text('min');
}
function radio(row) {
	return [ { '2g': '2.4 GHz', '5g': '5 GHz', '6g': '6 GHz' }[row.band],
		row.rssi != null ? row.rssi + ' ' + text('dbm') : '' ].filter(Boolean).join(' · ');
}
function button(label, fn) {
	const b = el('button', text(label)); b.type = 'button'; b.className = 'btn cbi-button'; b.addEventListener('click', fn); return b;
}
function mount(host, readEvidence, changed) {
	let snapshot = Snapshot.load(), automatic = null, pending = null, base = [], leases = [], byMac = new Map(), extras = [], conflicts = 0;
	let relations = [], radios = [], radioSignature = '', last = null, lastEvidence = 0, pendingRead = null, serial = 0;
	const confirmedCache = new Map(), dialogs = new Map();
	let timer = 0, deadline = 0;
	const root = el('details'), summary = el('summary', text('title')), wrap = el('div'), status = el('p'),
		instructions = el('p', text('help')), privacy = el('p', text('privacy')), feedback = el('span'),
		paste = el('textarea'), controls = el('div'), supplement = el('div');
	root.className = 'nf-cudy-snapshot'; root.style.cssText = 'margin:.6rem 0;overflow-wrap:anywhere;min-width:0';
	summary.style.cssText = 'cursor:pointer;font-weight:600'; wrap.style.marginTop = '.4rem';
	paste.rows = 2; paste.placeholder = text('paste'); paste.setAttribute('aria-label', text('paste'));
	paste.autocomplete = 'off'; paste.spellcheck = false; paste.style.cssText = 'display:block;width:100%;max-width:100%;box-sizing:border-box';
	feedback.setAttribute('role','status'); status.setAttribute('aria-live','polite');
	controls.style.cssText = 'display:flex;align-items:center;gap:.5rem;flex-wrap:wrap;margin-top:.4rem';
	function snap() {
		const now = Date.now();
		if (snapshot && (now < snapshot.at || now - snapshot.at >= 3600000)) snapshot = Snapshot.load();
		if (automatic && now >= automatic.at && now - automatic.at < 300000)
			return { rows: automatic.rows, at: automatic.at, stale: false, auto: true };
		if (!snapshot) return null;
		return { rows: snapshot.rows, at: snapshot.at, stale: Date.now() - snapshot.at >= 300000 };
	}
	// Expire open details even if editing/focus pauses native polling. Any status read is still throttled.
	function expireAt(s) {
		let next = s ? s.at + (s.stale ? 3600000 : 300000) : 0;
		if (snapshot && next) next = Math.min(next, snapshot.at + 3600000);
		if (next && !s.stale && lastEvidence && lastEvidence + 60000 > Date.now()) next = Math.min(next, lastEvidence + 60000);
		if (next === deadline) return;
		clearTimeout(timer); deadline = next;
		if (next) timer = setTimeout(() => {
			deadline = 0; if (host.isConnected) { sync(base, leases); changed(); }
		}, Math.max(1, next - Date.now() + 1));
	}
	function accept(html, plain) {
		pending = null; apply.disabled = true; paste.value = '';
		try {
			const rows = Snapshot.parseClipboard(html, plain);
			feedback.textContent = text('ready') + ': ' + rows.length;
			pending = rows; apply.disabled = false;
		} catch (_) { feedback.textContent = text('bad'); }
	}
	paste.addEventListener('paste', e => {
		const d = e.clipboardData; if (!d) return;
		e.preventDefault(); accept(d.getData('text/html'), d.getData('text/plain'));
	});
	paste.addEventListener('input', () => { if (paste.value) accept('', paste.value); });
	const apply = button('save', () => {
		if (!pending) return;
		try { Snapshot.save(pending); snapshot = Snapshot.load(); if (!snapshot) throw Error(); }
		catch (_) { feedback.textContent = text('storage'); return; }
		pending = null; apply.disabled = true; feedback.textContent = ''; resetEvidence(); sync(base); changed(); refreshEvidence();
	});
	apply.disabled = true;
	const remove = button('clear', () => {
		try { Snapshot.clear(); } catch (_) { feedback.textContent = text('storage'); return; }
		pending = snapshot = null; paste.value = ''; apply.disabled = true; feedback.textContent = '';
		resetEvidence(); sync(base); changed();
	});
	function resetEvidence() { ++serial; lastEvidence = 0; pendingRead = null; relations = []; last = null; confirmedCache.clear(); }
	function refreshEvidence() {
		const s = snap();
		if (!s || s.stale || !s.rows.length || document.hidden || !readEvidence) return Promise.resolve();
		if (pendingRead) return pendingRead;
		if (lastEvidence && Date.now() >= lastEvidence && Date.now() - lastEvidence < 60000) return Promise.resolve();
		const id = serial; lastEvidence = Date.now(); relations = []; confirmedCache.clear();
		pendingRead = Promise.resolve().then(readEvidence).then(v => {
			if (serial !== id || !snap() || snap().stale) return;
			relations = v && v.ok === true && Array.isArray(v.rows) && Array.isArray(v.ipv4) ?
				v.rows.concat(v.ipv4) : [];
		}).catch(() => { if (serial === id) relations = []; }).finally(() => {
			if (serial === id) { pendingRead = null; confirmedCache.clear(); sync(base, leases); }
		});
		return pendingRead;
	}
	function confirmed(row) {
		const age = Date.now() - lastEvidence;
		if (!lastEvidence || age < 0 || age >= 60000) return [];
		if (!confirmedCache.has(row.mac)) confirmedCache.set(row.mac, Evidence.ipv6For(row.mac, relations, radios));
		return confirmedCache.get(row.mac);
	}
	// The HTML in the source explicitly labels this as an access band, never infer an upstream radio.
	function lines(row) {
		const s = snap(), facts = el('div'); if (!s || s.stale) return facts;
		facts.className = 'nf-cudy-facts';
		const add = (k,v) => { if (v !== '' && v != null) facts.appendChild(el('div', k + ': ' + v)); };
		add(s.auto ? text('autoFresh') : text('asOf'), 'Cudy RE3000 · ' + time(s.at)); add(text('clientLink'), radio(row));
		add(text('cudyName'), row.name); add('MAC', row.mac); add('IPv4 (Cudy)', row.ip);
		const ipline = el('div'); facts.appendChild(ipline);
		const paint = () => { const live = snap(); ipline.textContent = text('ipv6') + ': ' +
			((live && !live.stale ? confirmed(row) : []).join(', ') || text('unknown')); };
		paint();
		// Deferred only when a person views this detail; never query the extender.
		facts.addEventListener('nf-cudy-ipv6', paint);
		add(text('age'), duration(row.seconds)); return facts;
	}
	function detail(mac) {
		const row = byMac.get(macKey(mac)), s = snap();
		if (!row || !s || s.stale) return null;
		const facts = lines(row); dialogs.set(facts, row);
		refreshEvidence().then(() => { if (facts.isConnected) facts.dispatchEvent(new Event('nf-cudy-ipv6')); });
		return facts;
	}
	function sync(rows, currentLeases = leases) {
		checkAutomatic(); paintAutomatic();
		base = Array.isArray(rows) ? rows : []; leases = Array.isArray(currentLeases) ? currentLeases : [];
		const s = snap(), direct = new Set(), ipOwner = new Map(), byLocal = new Map(), shared = new Set();
		const owner = (ip, mac) => { if (ip && mac) ipOwner.set(ip, !ipOwner.has(ip) || ipOwner.get(ip) === mac ? mac : null); };
		// An active lease for a different endpoint rules out enrichment, even when it is on another link.
		if (s && !s.stale) for (const lease of leases) if (Array.isArray(lease)) owner(lease[0], macKey(lease[1]));
		if (s && !s.stale) for (const r of base) {
			const m = macKey(r.mac); if (!m) continue;
			if (r.proxyStation || (r.proxy && r.upstream)) shared.add(macKey(r.proxy ? r.upstream : r.mac));
			if (r.managementMac) shared.add(macKey(r.managementMac));
			if (!r.proxy) direct.add(m);
			else byLocal.set(m, byLocal.has(m) ? null : r);
			owner(r.ip, m);
		}
		radios = Array.from(shared).sort();
		const key = radios.join(',');
		if (radioSignature !== key) { radioSignature = key; confirmedCache.clear(); }
		byMac = new Map(); extras = []; conflicts = 0;
		if (s && !s.stale) for (const r of s.rows) {
			const m = macKey(r.mac); if (direct.has(m) || shared.has(m)) continue;
			const local = byLocal.get(m);
			if ((byLocal.has(m) && !local) || (r.ip && ipOwner.has(r.ip) && ipOwner.get(r.ip) !== m) ||
				(local && local.ip && !String(local.ip).includes(':') && r.ip && local.ip !== r.ip)) { conflicts++; continue; }
			if (local) byMac.set(m,r); else extras.push(r);
		}
		expireAt(s);
		for (const [facts, row] of dialogs) {
			if (!facts.isConnected) { dialogs.delete(facts); continue; }
			if (!s || s.stale || byMac.get(row.mac) !== row) {
				facts.textContent = s && s.stale ? text('stale') : ''; dialogs.delete(facts);
			} else facts.dispatchEvent(new Event('nf-cudy-ipv6'));
		}
		const statusText = !s ? text('empty') : (s.stale ? text('stale') + ' ' : '') +
			(s.auto ? text('autoFresh') : text('fresh')) + ' ' + time(s.at) + '. ' + text('inSnapshot') + ': ' + s.rows.length +
			(conflicts ? '. ' + text('conflict') + ': ' + conflicts : '');
		if (status.textContent !== statusText) status.textContent = statusText;
		const summaryText = text('title') + (s ? ' · ' + (s.auto ? text('autoFrom') + ' · ' : '') + time(s.at) + (s.stale ? ' · ' + text('stale').split('.')[0] : '') : '');
		if (summary.textContent !== summaryText) summary.textContent = summaryText;
		remove.hidden = !snapshot;
		const sig = JSON.stringify(s ? [s.at, s.auto, s.stale, radios, extras.map(r => [r.mac,r.name,r.ip,r.band,r.rssi,r.seconds,...confirmed(r)])] : []);
		if (last === sig) return; last = sig;
		const open = new Set(Array.from(supplement.querySelectorAll('details[open]'), d => d.dataset.mac));
		supplement.replaceChildren();
		if (!extras.length) return;
		supplement.appendChild(el('strong',text('snapshotOnly')));
		for (const r of extras) {
			const d = el('details'), label = el('summary', [r.name || r.mac, r.ip, radio(r)].filter(Boolean).join(' · '));
			d.className = 'nf-cudy-only'; d.dataset.mac = r.mac; d.open = open.has(r.mac); d.style.cssText = 'padding:.35rem 0;overflow-wrap:anywhere';
			let restored = d.open;
			d.append(label, lines(r)); d.addEventListener('toggle', () => {
				if (restored) { restored = false; return; }
				if (d.open) refreshEvidence();
			}); supplement.appendChild(d);
		}
	}
	function badge(mac, nativeName) {
		const row = byMac.get(macKey(mac)), s = snap();
		if (!row || !s || s.stale) return '';
		const unnamed = !nativeName || nativeName === row.ip || macKey(nativeName) === row.mac;
		return [s.auto ? text('autoFrom') : text('asOf') + ' RE3000', unnamed ? row.name : '', radio(row)].filter(Boolean).join(' · ');
	}
	const auto = el('div'), autoLabel = el('strong', text('autoTitle')), autoStatus = el('p'),
		autoNote = el('p', text('autoHelp')), autoHint = el('p'), autoFeedback = el('p');
	auto.className = 'nf-cudy-auto'; auto.style.cssText = 'border-bottom:1px solid var(--border-color, currentColor);padding-bottom:.5rem;margin-bottom:.6rem';
	autoStatus.setAttribute('role','status'); autoFeedback.setAttribute('role','status');
	auto.append(autoLabel, autoStatus, autoNote, autoHint);
	let checkedAt = null, autoReading = false, autoAction = false, autoGeneration = 0, permissions = null;
	let service = null, statusKey = 'autoMissing', reason = '', parseDetail = '', permissionTask = false;
	const secure = () => window.isSecureContext === true && location.protocol === 'https:';
	const editor = el('div'); editor.hidden = true;
	const makeInput = (type, key) => {
		const label = el('label', text(key)); label.style.cssText = 'display:block;margin:.35rem 0';
		const input = el('input'); input.type = type; input.autocomplete = type === 'password' ? 'new-password' : 'off';
		input.spellcheck = false; input.setAttribute('aria-label', text(key)); input.style.cssText = 'display:block;width:100%;max-width:100%;box-sizing:border-box';
		label.appendChild(input); return [label,input];
	};
	const [addressLabel,address] = makeInput('text','autoAddress'), [passwordLabel,password] = makeInput('password','autoPassword'),
		[pinLabel,pin] = makeInput('text','autoPin');
	const [keyLabel,key] = makeInput('text','autoKey');
	const modeLabel = el('label',text('autoMode')), mode = el('select');
	mode.setAttribute('aria-label',text('autoMode'));
	for (const [v,t] of [['https','HTTPS'],['http-lan',text('autoHttp')]]) { const option = el('option',t); option.value = v; mode.appendChild(option); }
	modeLabel.appendChild(mode);
	const risk = el('div'), acceptLabel = el('label'), acceptHttp = el('input');
	acceptHttp.type = 'checkbox'; acceptHttp.autocomplete = 'off'; acceptLabel.append(acceptHttp, document.createTextNode(' ' + text('autoHttpAccept')));
	risk.append(el('p',text('autoHttpRisk')), el('p',text('autoKeyHelp')), keyLabel, acceptLabel);
	function modeChanged() {
		const http = mode.value === 'http-lan';
		risk.hidden = !http; pinLabel.hidden = http; acceptHttp.checked = false; key.value = ''; pin.value = ''; password.value = '';
	}
	let modeInitialized=false, editorDirty=false;
	mode.addEventListener('change',()=> {editorDirty=true;modeChanged();}); modeChanged();
	for(const input of [address,password,pin,key,acceptHttp])
		input.addEventListener('input',()=>{editorDirty=true;});
	address.maxLength = 15; password.maxLength = 256; pin.maxLength = key.maxLength = 64;
	const privateHost = value => {
		const p = value.split('.'); if (p.length !== 4 || p.some(x => !/^\d{1,3}$/.test(x) || +x > 255 || String(+x) !== x)) return false;
		const [a,b] = p.map(Number); return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
	};
	function paintAutomatic() {
		const fresh = automatic && Date.now() >= automatic.at && Date.now() - automatic.at < 300000;
		autoStatus.textContent = text(fresh ? 'autoFresh' : statusKey === 'autoFresh' ? 'autoStale' : statusKey) +
			(service?.enabled && service.mode ? ' · ' + (service.mode === 'http-lan' ? text('autoHttp') : 'HTTPS') : '') +
			(fresh ? ' · ' + time(automatic.at) : '') +
			(reason && !fresh ? ' · ' + text(reason) : '') +
			(parseDetail && !fresh ? ' · ' + text(parseDetail) : '') +
			(!fresh && service?.enabled && snapshot && Date.now()-snapshot.at < 300000 ? '. ' + text('autoFallback') : '');
		autoHint.textContent = !secure() ? text('autoHttps') :
			permissions && !permissions.write ? text('autoReadonly') : '';
		editor.hidden = !(secure() && service && permissions?.write);
		enable.disabled = autoAction;
		off.hidden = !service?.enabled || permissions?.disable !== true || !secure(); off.disabled = autoAction;
		if (editor.hidden) { password.value = ''; acceptHttp.checked = false; }
	}
	function selectAuto(value) {
		const old = automatic;
		automatic = null; service = null; statusKey = 'autoMissing'; reason = ''; parseDetail = '';
		if (value && typeof value === 'object' && typeof value.enabled === 'boolean' &&
		    ['disabled','waiting','ok','stale','error'].includes(value.state)) {
			const remoteMode = ['https','http-lan'].includes(value.mode) ? value.mode : null;
			service = { enabled: value.enabled, mode: remoteMode };
			if (secure() && value.enabled && remoteMode && value.state !== 'error' && !modeInitialized) {
				modeInitialized=true;
				if (!editorDirty && !password.value && !pin.value && !key.value && !acceptHttp.checked) {
					mode.value=remoteMode; modeChanged();
				}
			}
			statusKey = value.state !== 'error' && !value.enabled ? 'autoDisabled' : ({waiting:'autoWaiting',ok:'autoStale',stale:'autoStale',error:'autoError',disabled:'autoDisabled'})[value.state];
			if (value.state === 'error') {
				reason = new Map([
					['auth','autoAuthError'],['network','autoNetworkError'],['timeout','autoNetworkError'],
					['tls','autoCertError'],['pin','autoCertError'],['unsupported','autoUnsupported'],
					['parse','autoParse'],['unavailable','autoDeps']
				]).get(value.error) || '';
				if (value.error === 'parse') parseDetail = new Map([
					['http_limit','parseHttpLimit'],['table_size','parseTableSize'],['table_shape','parseTableShape'],
					['row_format','parseRow'],['identity_conflict','parseConflict'],['empty_response','parseEmpty']
				]).get(value.detail) || '';
			}
			if (value.enabled && value.state === 'ok' && Number.isSafeInteger(value.observed)) {
				const at = value.observed * 1000, age = Date.now() - at;
				if (Number.isSafeInteger(at) && age >= 0 && age < 300000) {
					try {
						const rows = Snapshot.clean(value.rows);
						automatic = old && old.at === at && JSON.stringify(old.rows) === JSON.stringify(rows) ? old : {rows, at};
						statusKey = 'autoFresh';
					} catch (_) { statusKey = 'autoError'; }
				}
			}
			if (secure() && service.enabled && !editorDirty && !address.value && typeof value.address === 'string' && privateHost(value.address)) address.value = value.address;
		}
		if (old !== automatic) { resetEvidence(); sync(base, leases); changed(); if (automatic) refreshEvidence(); }
		paintAutomatic();
	}
	function visible() { return !document.hidden && host.isConnected && root.getClientRects().length > 0; }
	function checkAutomatic() {
		if (!visible() || autoReading || autoAction) return;
		const now = Date.now();
		if (checkedAt !== null && now >= checkedAt && now - checkedAt < 60000) return;
		checkedAt = now; autoReading = true; const id = autoGeneration;
		Promise.resolve().then(readAuto).catch(() => null).then(v => {
			if (id === autoGeneration && host.isConnected) selectAuto(v);
		}).finally(() => { autoReading = false; });
	}
	function checkPermission() {
		if (!secure() || !root.open || permissionTask || permissions) return;
		permissionTask = true;
		Promise.all(['configure','disable'].map(method => Promise.resolve().then(() => canCall('ubus','nightfall.cudy',method)).catch(()=>false)))
			.then(([w,d]) => { permissions = {write: w === true, disable: d === true}; paintAutomatic(); })
			.finally(() => { permissionTask = false; });
	}
	function action(fn, selectedMode = 'https') {
		autoAction = true; ++autoGeneration; autoFeedback.textContent = ''; paintAutomatic();
		Promise.resolve().then(fn).then(v => {
			if (v?.ok !== true) throw new Error();
			// Old rows must disappear immediately; the next scheduled status read obtains fresh data.
			selectAuto({enabled: fn === disableAuto ? false : true, state: fn === disableAuto ? 'disabled' : 'waiting', mode: selectedMode});
		}).catch(() => { autoFeedback.textContent = text('autoFailed'); })
			.finally(() => { autoAction = false; paintAutomatic(); });
	}
	const enable = button('autoEnable', () => {
		if (!secure() || permissions?.write !== true || autoAction) { password.value = ''; return; }
		const a = address.value.trim(), m = mode.value, http = m === 'http-lan', p = http ? '' : pin.value.trim(), k = http ? key.value.trim() : '',
			consent = http && acceptHttp.checked; let secret = password.value;
		password.value = '';
		if (!privateHost(a) || !secret || secret.length > 256 || (p && !/^[a-f0-9]{64}$/i.test(p)) || (http && (!consent || !/^[a-f0-9]{64}$/i.test(k)))) {
			secret = ''; autoFeedback.textContent = text('autoBad'); return;
		}
		action(() => {
			try { return configureAuto(a, secret, p, m, consent, k); } finally { secret = ''; }
		}, m);
	});
	const off = button('autoOff', () => { if (secure() && permissions?.disable === true && !autoAction) action(disableAuto); });
	editor.append(modeLabel,addressLabel,passwordLabel,pinLabel,risk,enable,off,autoFeedback); auto.appendChild(editor);
	const interval = setInterval(() => {
		if (!host.isConnected) { clearInterval(interval); password.value = ''; return; }
		checkAutomatic(); paintAutomatic();
	}, 60000);
	window.addEventListener('pagehide', () => { password.value = ''; });
	controls.append(apply, remove, feedback); wrap.append(auto, status, supplement, instructions, paste, controls, privacy);
	root.append(summary,wrap); host.appendChild(root);
	root.addEventListener('toggle', () => {
		if (root.open) { sync(base); refreshEvidence(); checkAutomatic(); checkPermission(); }
		else password.value = '';
	});
	paintAutomatic(); sync([]); checkAutomatic(); return { sync, badge, detail };
}
return baseclass.extend({ mount });
