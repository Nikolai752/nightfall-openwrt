'use strict';
'require baseclass';
'require nightfall-cudy as Snapshot';
'require nightfall-cudy-ipv6 as Evidence';

// Optional, display-only. The receiver never opens the Cudy interface or requests credentials.
// Use textContent even for a host name containing markup. Never send the clipboard to rpcd.
const words = {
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
	let snapshot = Snapshot.load(), pending = null, base = [], leases = [], byMac = new Map(), extras = [], conflicts = 0;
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
		if (!snapshot) return null;
		const age = Date.now() - snapshot.at;
		if (age < 0 || age >= 3600000) { snapshot = Snapshot.load(); if (!snapshot) return null; }
		return { rows: snapshot.rows, at: snapshot.at, stale: Date.now() - snapshot.at >= 300000 };
	}
	// Expire open details even if editing/focus pauses native polling. This timer never reads the network.
	function expireAt(s) {
		let next = s ? s.at + (s.stale ? 3600000 : 300000) : 0;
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
		add(text('asOf'), 'Cudy RE3000 · ' + time(s.at)); add(text('clientLink'), radio(row));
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
			text('fresh') + ' ' + time(s.at) + '. ' + text('inSnapshot') + ': ' + s.rows.length +
			(conflicts ? '. ' + text('conflict') + ': ' + conflicts : '');
		if (status.textContent !== statusText) status.textContent = statusText;
		const summaryText = text('title') + (s ? ' · ' + time(s.at) + (s.stale ? ' · ' + text('stale').split('.')[0] : '') : '');
		if (summary.textContent !== summaryText) summary.textContent = summaryText;
		remove.hidden = !s;
		const sig = JSON.stringify(s ? [s.at, s.stale, radios, extras.map(r => [r.mac,...confirmed(r)])] : []);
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
		return [text('asOf') + ' RE3000', unnamed ? row.name : '', radio(row)].filter(Boolean).join(' · ');
	}
	controls.append(apply, remove, feedback); wrap.append(status, supplement, instructions, paste, controls, privacy);
	root.append(summary,wrap); host.appendChild(root);
	root.addEventListener('toggle', () => { if (root.open) { sync(base); refreshEvidence(); } });
	sync([]); return { sync, badge, detail };
}
return baseclass.extend({ mount });
