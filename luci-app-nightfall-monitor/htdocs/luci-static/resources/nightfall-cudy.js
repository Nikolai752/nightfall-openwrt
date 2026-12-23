'use strict';
'require baseclass';

/* Manual, tab-local snapshot of the visible Cudy client table. This module has
 * no clipboard, network, router, account or persistent-storage access. */
const KEY = 'nightfall.cudy.clients.v1';
const MAX_INPUT = 128 * 1024, MAX_ROWS = 128, MAX_FIELDS = 40, MAX_CELL = 512;
const MAX_NAME = 80, MAX_SECONDS = 366 * 86400;
const STALE = 5 * 60000, EXPIRES = 60 * 60000;
const IPV4 = '(?:[0-9]{1,3}\\.){3}[0-9]{1,3}';
const MAC = '(?:[0-9a-f]{2}:){5}[0-9a-f]{2}|(?:[0-9a-f]{2}-){5}[0-9a-f]{2}';
const MAC_CELL = new RegExp('^(?:(' + IPV4 + ')\\s+)?(' + MAC + ')$', 'i');
const IP_SUFFIX = new RegExp('^(?:(.*?)\\s+)?(' + IPV4 + ')$');
const WIFI_SUFFIX = /^(.*?)wi[\s\-‐‑–]?fi\s*(2[.,]4|5|6)\s*(?:ггц|ghz)$/i;
const BAND_ONLY = /^(2[.,]4|5|6)\s*(?:ггц|ghz)$/i;
const SIGNAL = /^([+\-−]?\d{1,3})\s*(?:дбм|dbm)$/i;
const TIME = /^(?:(\d{1,4})\s*(?:день|дня|дней|дн\.?|days?|d|天)\s*)?(\d{1,2}):([0-5]\d):([0-5]\d)$/i;
const SPEED = /^\d{1,10}(?:[.,]\d{1,6})?\s*(?:[кмг]?бит\s*\/\s*с|[kmg]?b(?:it)?\s*(?:p|\/\s*)s|[千兆吉]?比特\s*\/\s*秒)$/i;
// Some firmware layouts show both uplink/downlink counters inside one cell.
const SPEED_LABEL = '(?:up|down|upload|download|↑|↓|上传|下载|отдача|загрузка)';
const SPEED_VALUE = SPEED.source.slice(1, -1);
const SPEED_GROUP = '(?:' + SPEED_LABEL + '\\s*[:：]?\\s*)?' + SPEED_VALUE;
const SPEEDS = new RegExp('^' + SPEED_GROUP + '(?:\\s+' + SPEED_GROUP + ')*$', 'i');
const WIRED = /^(?:ethernet|wired|lan|кабель|проводн(?:ой|ая|ое)|有线|以太网)$/i;
const WIRED_SUFFIX = /^(.*?)(?:有线|以太网)$/;
const EMPTY = /^(?:[-–—]+|\*|n\/a)$/i;
const INDEX = /^\d{1,4}$/;

function invalid() { throw new Error('Invalid Cudy client table'); }
function normalized(s) {
	return s.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, ' ')
		.replace(/\s+/gu, ' ').trim();
}
function nameValue(s) {
	const n = normalized(normalized(s).replace(/[<>&"'\x60]/g, ''));
	if (n.length > MAX_NAME) invalid();
	return n;
}
function macValue(s) {
	if (typeof s !== 'string' || !new RegExp('^(?:' + MAC + ')$', 'i').test(s)) return '';
	const m = s.replace(/-/g, ':').toUpperCase();
	return ((parseInt(m.slice(0, 2), 16) & 1) || m === '00:00:00:00:00:00') ? '' : m;
}
function ipValue(s) {
	if (!new RegExp('^' + IPV4 + '$').test(s)) return '';
	const parts = s.split('.');
	if (parts.some(p => Number(p) > 255 || String(Number(p)) !== p)) return '';
	// IPv4 source address only, never unspecified, multicast or broadcast.
	if (+parts[0] === 0 || +parts[0] >= 224) return '';
	return s;
}
function bandValue(s) { return s === '5' ? '5g' : s === '6' ? '6g' : '2g'; }
function single(set, empty) {
	if (set.size > 1) invalid();
	return set.size ? set.values().next().value : empty;
}
function canonicalRows(rows, allowEmpty = false) {
	if (!Array.isArray(rows) || (!rows.length && !allowEmpty) || rows.length > MAX_ROWS) invalid();
	const result = new Map(), ips = new Map();
	for (const r of rows) {
		if (!r || typeof r !== 'object' || Array.isArray(r) ||
			typeof r.mac !== 'string' || !r.mac || macValue(r.mac) !== r.mac ||
			typeof r.name !== 'string' || r.name.length > MAX_NAME || nameValue(r.name) !== r.name ||
			typeof r.ip !== 'string' || (r.ip !== '' && ipValue(r.ip) !== r.ip) ||
			!['2g', '5g', '6g', ''].includes(r.band) ||
			(r.rssi !== null && (!Number.isInteger(r.rssi) || r.rssi < -127 || r.rssi > -1)) ||
			(r.seconds !== null && (!Number.isInteger(r.seconds) || r.seconds < 0 || r.seconds > MAX_SECONDS))) invalid();
		const clean = { mac:r.mac, ip:r.ip, name:r.name, band:r.band, rssi:r.band ? r.rssi : null, seconds:r.seconds };
		// Exact duplicate row is harmless. Conflicting identity or metadata are
		// ambiguous and must not be resolved by arbitrary first/last-match rules.
		if (result.has(clean.mac) && JSON.stringify(result.get(clean.mac)) !== JSON.stringify(clean)) invalid();
		if (clean.ip && ips.has(clean.ip) && ips.get(clean.ip) !== clean.mac) invalid();
		if (clean.ip) ips.set(clean.ip, clean.mac);
		result.set(clean.mac, clean);
	}
	return Array.from(result.values());
}
function repeatedField(field) {
	// Text-only copy can flatten the two *identical* responsive presentations
	// to one cell. Collapse only a known structured half, never an arbitrary name.
	const words = field.split(' ');
	if (words.length % 2 !== 0 || words.length < 2) return field;
	const middle = words.length / 2, a = words.slice(0,middle).join(' '), b = words.slice(middle).join(' ');
	if (a !== b) return field;
	return INDEX.test(a) || MAC_CELL.test(a) || SIGNAL.test(a) || TIME.test(a) || SPEEDS.test(a) ||
		IP_SUFFIX.test(a) || WIFI_SUFFIX.test(a) || BAND_ONLY.test(a) || WIRED.test(a) ? a : field;
}
function parseRow(fields) {
	if (fields.length > MAX_FIELDS || fields.some(s => s.length > MAX_CELL)) invalid();
	const values = fields.map(normalized).filter(Boolean).map(repeatedField);
	const macs = new Set(), ips = new Set(), names = new Set(), bands = new Set(), signals = new Set(), times = new Set();
	let wired = false, i = 0, index = '';
	const name = s => { if (s && !EMPTY.test(s)) names.add(nameValue(s)); };
	for (const field of values) {
		let m;
		// The stock table repeats the ordinal in mobile/desktop cells.
		if (i < 2 && INDEX.test(field)) {
			if (index && field !== index) invalid();
			index = field; i++; continue;
		}
		i = MAX_FIELDS;
		if (EMPTY.test(field) || SPEEDS.test(field)) continue;
		if ((m = MAC_CELL.exec(field))) {
			const mac = macValue(m[2]);
			if (!mac) invalid();
			macs.add(mac);
			if (m[1]) { if (!ipValue(m[1])) invalid(); ips.add(m[1]); }
			continue;
		}
		if ((m = WIFI_SUFFIX.exec(field))) { bands.add(bandValue(m[2])); name(m[1]); continue; }
		if ((m = BAND_ONLY.exec(field))) { bands.add(bandValue(m[1])); continue; }
		if (WIRED.test(field)) { wired = true; continue; }
		if ((m = WIRED_SUFFIX.exec(field))) { wired = true; name(m[1]); continue; }
		if ((m = IP_SUFFIX.exec(field))) {
			if (!ipValue(m[2])) invalid();
			ips.add(m[2]); name(m[1]); continue;
		}
		if ((m = SIGNAL.exec(field))) {
			const signal = Number(m[1].replace('−', '-'));
			if (!Number.isInteger(signal) || signal < -127 || signal > -1) invalid();
			signals.add(signal); continue;
		}
		if ((m = TIME.exec(field))) {
			const days = +(m[1] || 0), h = +m[2];
			if (h > 23 && m[1] != null) invalid();
			const sec = days * 86400 + h * 3600 + +m[3] * 60 + +m[4];
			if (sec > MAX_SECONDS) invalid();
			times.add(sec); continue;
		}
		// Reject malformed combined identities, rather than silently treating them as a name.
		if (new RegExp(MAC,'i').test(field) || new RegExp(IPV4).test(field)) invalid();
		// Unexpected fragments cannot be concatenated with another record.
		// A name is accepted only when all of the duplicated variants agree.
		name(field);
	}
	const mac = single(macs, ''), ip = single(ips, ''), band = single(bands, '');
	const rssi = single(signals, null), seconds = single(times, null);
	if (!mac || (wired && band) || values.length < 3 || (!band && !wired && rssi === null && seconds === null)) invalid();
	return { mac, ip, name:single(names, ''), band, rssi:band ? rssi : null, seconds };
}
function isHeader(fields) {
	const s = fields.join(' ');
	return /(?:^|\W)mac(?:\W|$)/i.test(s) && /(?:^|\W)ip(?:v4)?(?:\W|$)/i.test(s)
		&& !new RegExp(MAC, 'i').test(s);
}
function actionHeader(value) {
	const label = normalized(value);
	return /^(?:действие|действия|actions?|operations?|操作)$/i.test(label) ||
		/^(действие|действия|actions?|operations?|操作) \1$/i.test(label);
}
function actionFields(fields) {
	return new Set(fields.flatMap((f,i)=>actionHeader(f) ? [i] : []));
}
function actionText(value) {
	if (value.length > MAX_CELL || new RegExp(MAC,'i').test(value) || new RegExp(IPV4).test(value)) invalid();
}
function parseRows(rows) {
	if (rows.length > MAX_ROWS + 1) invalid();
	const clean = []; let actions = new Set(), width = 0, stock = false;
	for (const fields of rows) {
		if (!Array.isArray(fields)) {clean.push(fields);continue;}
		if (fields.length > MAX_FIELDS || fields.some(s => s.length > MAX_CELL)) invalid();
		if (!fields.some(s => s.trim())) continue;
		if (isHeader(fields)) { actions = actionFields(fields); width = fields.length; stock = stock || stockHeader(fields); continue; }
		if (actions.size && fields.length !== width) invalid();
		if (stock) {actionText(fields[3]);actionText(fields[8]);clean.push(typedStock(fields.map(f=>[f])));continue;}
		clean.push(parseRow(fields.filter((f,i)=>{ if (!actions.has(i)) return true; actionText(f); return false; })));
	}
	return canonicalRows(clean);
}

const TEXT_TAGS = new Set(['DIV','SPAN','P','BR','B','STRONG','I','EM','SMALL','BIG','S','U','A','FONT','LABEL','CODE','WBR','IMG','SVG']);
function cellFields(cell) {
	let parts = []; const fields = [];
	const flush = () => { const v = parts.join(''); if (v.trim()) fields.push(v); parts = []; };
	function walk(node, depth) {
		if (depth > 24) invalid();
		if (node.nodeType === 3) { parts.push(node.nodeValue); return; }
		if (node.nodeType === 8) return;
		if (node.nodeType !== 1 || !TEXT_TAGS.has(node.tagName.toUpperCase())) invalid();
		const tag = node.tagName.toUpperCase();
		// Icons and images do not contain client data; ignore entire subtree.
		if (tag === 'IMG' || tag === 'SVG') return;
		// A single table cell may contain both Bootstrap responsive versions.
		// They are independent copies of the displayed field, not joined text.
		const responsive = /(?:^|\s)(?:hidden-xs|visible-xs(?:-block|-inline|-inline-block)?)(?:\s|$)/.test(node.getAttribute('class') || '');
		if (responsive) flush();
		if (tag === 'BR' || tag === 'DIV' || tag === 'P') parts.push(' ');
		for (const child of node.childNodes) walk(child, depth + 1);
		if (tag === 'DIV' || tag === 'P') parts.push(' ');
		if (responsive) flush();
	}
	for (const child of cell.childNodes) walk(child, 0);
	flush(); return fields;
}
// The observed stock 2.5.33 table has nine columns, including an icon
// column and an action column. A normal browser selection may exclude the
// header. Only this positively recognized shape permits skipping those two
// auxiliary cells; identity in them is still rejected.
function stockHeader(fields) {
	return fields.length === 9 && /(?:host\s*name|device\s*name|имя\s+хоста|имя\s+устройства|主机名|设备名)/i.test(fields[1]) &&
		/(?:host\s*name|device\s*name|имя\s+хоста|имя\s+устройства|主机名|设备名)/i.test(fields[2]) &&
		!normalized(fields[3]) && isHeader([fields[4]]) && /(?:speed|rate|скорость|速率|速度)/i.test(fields[5]) &&
		/(?:signal|сигнал|信号)/i.test(fields[6]) && /(?:duration|time|online\s*time|uptime|продолжительность|время\s+подключения|连接时长|在线时长|在线时间)/i.test(fields[7]) && actionHeader(fields[8]);
}
function typedStock(fields) {
	const f = fields.map(cell=>cell.map(normalized).filter(Boolean).map(repeatedField));
	const all=(i,test)=>f[i].length>0 && f[i].every(test);
	if (!all(0, v=>INDEX.test(v))) invalid();
	single(new Set(f[0]),'');
	const names=new Set(), bands=new Set(), ips=new Set(), macs=new Set();
	let wired=false;
	const addName=v=>{if(v && !EMPTY.test(v)) names.add(nameValue(v));};
	const prefix=/^(.*?)(2[.,]4|5|6)\s*(?:g|ghz|ггц)\s*wi[\s\-‐‑–]?fi$/i;
	for(const v of f[1]) {
		let m;
		if ((m=WIFI_SUFFIX.exec(v)) || (m=prefix.exec(v))) { bands.add(bandValue(m[2]));addName(m[1]); }
		else if ((m=BAND_ONLY.exec(v))) bands.add(bandValue(m[1]));
		else if (WIRED.test(v)) wired=true;
		else if ((m=WIRED_SUFFIX.exec(v))) {wired=true;addName(m[1]);}
		else { /* Unknown presentation label is not a hostname, band or wired evidence. */ }
	}
	if (wired && bands.size) invalid();
	// Column 4 is authoritative; require structured pairs, never interpret a label as MAC.
	for (const v of f[4]) {
		if(EMPTY.test(v)) continue;
		for(const token of v.split(' ')) {
			const ip=ipValue(token), mac=macValue(token);
			if(ip) ips.add(ip);
			else if(mac) macs.add(mac);
			else invalid();
		}
	}
	const mac=single(macs,''), ip=single(ips,''); if(!mac) invalid();
	// Column 2 may repeat name/IP twice in the same mobile block.
	// Every explicit IPv4 is evidence; labels never establish identity.
	const shadow = new Set();
	for(const v of f[2]) {
		if(EMPTY.test(v)) continue;
		let end=0, count=0;
		const re=new RegExp('(?:^|\\s)('+IPV4+')(?=\\s|$)','g');
		for(const m of v.matchAll(re)) {
			const addr=ipValue(m[1]); if(!addr || ip && addr!==ip) invalid();shadow.add(addr);
			if(ip) addName(v.slice(end,m.index).trim()); end=m.index+m[0].length;count++;
		}
		if(!count) { /* Uncorroborated display column cannot supply a hostname. */ }
		else if(v.slice(end).trim()) invalid();
	}
	single(shadow,'');

	if(!all(5,v=>SPEEDS.test(v)||EMPTY.test(v)) ||
		!all(6,v=>SIGNAL.test(v)||EMPTY.test(v)) || !all(7,v=>TIME.test(v)||EMPTY.test(v))) invalid();
	const band=single(bands,'');
	const rawSignals=f[6].filter(v=>!EMPTY.test(v)).map(v=>Number(SIGNAL.exec(v)[1].replace('−','-')));
	if(rawSignals.some(v=>!Number.isInteger(v)||v < -127||v > -1)) invalid();
	if(!band&&!wired&&!rawSignals.length&&!f[7].some(v=>!EMPTY.test(v))) invalid();
	const seed=[mac,ip,band ? (band==='2g'?'2.4 GHz':band==='5g'?'5 GHz':'6 GHz') : 'Ethernet'];
	const presentationMetric=(col,key)=>{
		const values=new Set(f[col].filter(v=>!EMPTY.test(v)).map(v=>parseRow([...seed,v])[key]));
		return values.size===1 ? values.values().next().value : null;
	};
	const metric={mac,ip,band,rssi:band?presentationMetric(6,'rssi'):null,seconds:presentationMetric(7,'seconds')};
	// Different display labels are not conflicting network identities.
	return {...metric,name:names.size===1 && (ip || !shadow.size) ? names.values().next().value : ''};
}
function stockRow(cells, known) {
	if(cells.length!==9) {if(known && cells.length) invalid();return null;}
	const indices=[0,1,2,4,5,6,7];
	const fields=Array.from({length:9},()=>[]);
	for(const i of indices) fields[i]=cellFields(cells[i]);
	// Without header, only positively recognized 9-column stock shape claims authority.
	const candidate=known || fields[0].some(v=>INDEX.test(repeatedField(normalized(v)))) &&
		(fields[1].some(v=>/wi[\s\-‐‑–]?fi|ethernet/i.test(v)) || (fields[4].some(v=>new RegExp(MAC,'i').test(v)) && fields[5].some(v=>SPEEDS.test(normalized(v))) && fields[6].some(v=>SIGNAL.test(normalized(v))) && fields[7].some(v=>TIME.test(normalized(v))))) &&
		(fields[4].some(v=>new RegExp(MAC,'i').test(v)) || (!new RegExp(MAC,'i').test(cells[3].textContent) &&
		 fields[5].some(v=>SPEEDS.test(normalized(v))) && fields[6].some(v=>SIGNAL.test(normalized(v))) &&
		 fields[7].some(v=>TIME.test(normalized(v)))));
	if(!candidate)return null;
	cellFields(cells[3]); actionText(cells[3].textContent);actionText(cells[8].textContent);
	return typedStock(fields);
}
function htmlRows(html) {
	// HTMLTemplateElement.content belongs to a separate inert document. It is
	// never imported, attached, rendered or queried for resource URLs.
	const template = document.createElement('template');
	template.innerHTML = html;
	const root = template.content, tables = root.querySelectorAll('table');
	if (tables.length !== 1) invalid();
	const table = tables[0];
	if (root.querySelector('script,style,link,iframe,object,embed,form,input,textarea,template')) invalid();
	// Browser clipboard wrappers are allowed, but not full-page text, forms,
	// styles/scripts or sibling content. Metadata is never read.
	function wrapper(node, depth) {
		if (depth > 16) invalid();
		if (node === table || node.nodeType === 8) return;
		if (node.nodeType === 3 && !node.nodeValue.trim()) return;
		if (node.nodeType !== 1 || !['HTML','BODY','HEAD','META','DIV','SPAN'].includes(node.tagName)) invalid();
		for (const n of node.childNodes) wrapper(n, depth + 1);
	}
	for (const n of root.childNodes) wrapper(n, 0);
	const rows = []; let actions = new Set(), known = false;
	for (const row of table.rows) {
		if (row.cells.length > MAX_FIELDS) invalid();
		// Only explicit labelled action columns may be omitted. Never treat a button
		// in a data cell as table content. HTML still has the same inert boundary.
		const cells = Array.from(row.cells);
		const heads = cells.map(c => normalized(c.textContent));
		if (cells.length && (cells.every(c => c.tagName === 'TH') || isHeader(heads))) {
			actions = actionFields(heads); known = known || stockHeader(heads);
			continue;
		}
		const stock = stockRow(cells, known);
		if (stock) rows.push(stock);
		else {
			if (cells.some((c,i) => !actions.has(i) && c.querySelector('button'))) invalid();
			rows.push(cells.flatMap((c,i) => {
				if (!actions.has(i)) return cellFields(c);
				// A mislabeled address column must not hide an identity conflict.
				actionText(c.textContent);
				return [];
			}));
		}
		if (rows.length > MAX_ROWS + 1) invalid();
	}
	return rows;
}
function textRows(text) {
	text = text.replace(/\r\n?/g, '\n').trim();
	if (!text) invalid();
	if (text.includes('\t')) {
		// Tab-separated spreadsheet/browser selections, including quoted cells
		// containing embedded line breaks. Fail closed on broken quote syntax.
		const rows = [], fields = []; let cell = '', quoted = false, closed = false;
		for (let i = 0; i <= text.length; i++) {
			const c = i < text.length ? text[i] : '\n';
			if (quoted) {
				if (c === '"') {
					if (text[i+1] === '"') { cell += '"'; i++; }
					else { quoted = false; closed = true; }
				} else cell += c;
				continue;
			}
			if (c === '\t' || c === '\n') {
				fields.push(cell); cell = ''; closed = false;
				if (c === '\n') { rows.push(fields.slice()); fields.length = 0; }
			} else if (closed) invalid();
			else if (c === '"' && !cell) quoted = true;
			else cell += c;
		}
		if (quoted) invalid();
		return rows;
	}
	// The stock UI's plain-text copied selection can be an ordinal-led series
	// of cells separated by blank lines, with embedded single newlines.
	const cells = text.split(/\n(?:[ \t]*\n)+/).map(s => repeatedField(normalized(s))).filter(Boolean);
	if (cells.length < 2 || cells.length > MAX_ROWS * MAX_FIELDS) invalid();
	const rows = []; let row = [], index = '';
	const first = cells.findIndex(c => INDEX.test(c));
	if (first < 0) invalid();
	if (first > 0) {
		const header = cells.slice(0, first);
		if (header.length > MAX_FIELDS || header.some(s => s.length > MAX_CELL) || !isHeader(header)) invalid();
		rows.push(header);
	}
	for (const cell of cells.slice(first)) {
		if (INDEX.test(cell)) {
			if (row.length && !(row.length === 1 && cell === index)) { rows.push(row); row = []; }
			if (!row.length) index = cell;
		} else if (!row.length) invalid();
		row.push(cell);
	}
	if (row.length) rows.push(row);
	return rows;
}
function clear() { sessionStorage.removeItem(KEY); }

return baseclass.extend({
	clean: function(rows) { return canonicalRows(rows, true); },
	parseClipboard: function(html, text) {
		if ((html != null && typeof html !== 'string') || (text != null && typeof text !== 'string') ||
			(html || '').length > MAX_INPUT || (text || '').length > MAX_INPUT) invalid();
		// When HTML exists, never silently downgrade an invalid HTML payload to
		// text: the two representations may disagree about record boundaries.
		return parseRows(html && html.trim() ? htmlRows(html) : textRows(text || ''));
	},
	save: function(rows) {
		const snap = { rows:canonicalRows(rows), at:Date.now() };
		sessionStorage.setItem(KEY, JSON.stringify(snap));
		return { rows:snap.rows, at:snap.at, stale:false };
	},
	load: function() {
		try {
			const raw = sessionStorage.getItem(KEY);
			if (raw === null) return null;
			if (raw.length > MAX_INPUT) invalid();
			const s = JSON.parse(raw), now = Date.now();
			if (!s || !Number.isSafeInteger(s.at) || s.at <= 0 || s.at > now || now - s.at >= EXPIRES) invalid();
			return { rows:canonicalRows(s.rows), at:s.at, stale:now - s.at >= STALE };
		} catch (e) {
			try { clear(); } catch (_) { /* storage unavailable */ }
			return null;
		}
	},
	clear: clear
});
