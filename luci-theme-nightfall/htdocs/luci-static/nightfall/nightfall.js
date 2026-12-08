/*
 * Nightfall theme: personalisation (mode, accent colour, motion).
 * Loaded from <head> so that the preferences are applied before first paint.
 * Preferences live in localStorage of the current browser, like Windows
 * "Personalization" lives in the current user profile.
 */
(function () {
	'use strict';
	/* перевод строк темы: window._ появляется после cbi.js, поэтому ищем её при каждом вызове */
	function tr(s) { var t = window._; return t ? t(s) : s; }

	var KEY = 'nightfall-prefs-v1';
	var root = document.documentElement;
	var DEFAULTS = { navOpenMode: 'click', fontFam: '', icStyle: 'line', ovThrCpu: '60,85', ovThrTemp: '70,85', ovThrMem: '70,88', ovOrder: 'net,wan,cpu,temp,mem,ct,up,cli,loss,sig,day,stor', ovHide: 'ct,up,cli,loss,sig,day,stor', ovTv: 2, ovLay: 'std', swipe: true, mode: 'auto', accent: '', motion: true, liteAuto: true, loginCells: [ 'net', 'up', 'fw' ], loginLogo: false, ovWide: false, ovCols: '0', bg: 'mica', bgScale: 100,
		density: 'normal', font: 'md', radius: 'md', glass: 'on', loginClock: true, loginInfo: true, loginBg: 'mica', loginSeason: 'off', snowDensity: 55, snowWind: 30, snowPile: 150, snowInteraction: true, ovLive: true, ovBadges: true,
		style: '', preset: 'win11', navMini: false, schedule: false, nightFrom: '20:00', dayFrom: '07:00', netBar: true, constLogin: true, constApp: false, constKind: 'net',
		updCheck: true, ovSize: 'md', glassTone: 'auto', glassBlur: 28, glassAlpha: 100, hints: true, chart: 'area', chartSmooth: true, chartPal: 'accent', chartW: '2', chartGrid: true, chartThr: false, chartShine: true, ovRing: true, wxLat: '', wxLon: '', cusOn: false, cusBg: '', cusCard: '', cusText: '', cusRadius: 0, cusFont: '', cusShadow: '', loginPhoto: false, ovTop: true, ovApps: true, ovBlock: true, ovWifi: true, ovEvents: true, ovHealth: true, ovQuick: true };

	var PRESETS = [
		[ 'win11', 'Windows 11', { style: '', accent: '', bg: 'mica', density: 'normal', font: 'md', radius: 'md', glass: 'on', motion: true } ],
		[ 'glass', 'Liquid Glass', { style: 'glass', accent: '#0a84ff', bg: 'mica', density: 'normal', font: 'md', radius: 'round', glass: 'on', motion: true } ],
		[ 'macos', 'macOS', { style: 'mac', accent: '#007aff', bg: 'flat', density: 'normal', font: 'md', radius: 'md', glass: 'on', motion: true, cusOn: false } ],
		[ 'night', 'Ночь', { style: '', mode: 'dark', accent: '#4f6bed', bg: 'stars', density: 'normal', font: 'md', radius: 'md', glass: 'on', motion: true } ],
		[ 'aurora', 'Аврора', { style: 'glass', mode: 'dark', accent: '#038387', bg: 'aurora', density: 'normal', font: 'md', radius: 'round', glass: 'on', motion: true } ],
		[ 'graphite', 'Графит', { style: '', mode: 'dark', accent: '#69797e', bg: 'flat', density: 'compact', font: 'md', radius: 'sharp', glass: 'on', motion: true } ],
		[ 'sakura', 'Сакура', { style: 'glass', mode: 'light', accent: '#e3008c', bg: 'waves', density: 'normal', font: 'md', radius: 'round', glass: 'on', motion: true } ],
		[ 'nord', 'Nord', { style: '', mode: 'dark', accent: '#88c0d0', bg: 'flat', density: 'normal', font: 'md', radius: 'md', glass: 'on', motion: true, cusOn: true, cusBg: '#2e3440', cusCard: '#3b4252', cusText: '#eceff4' } ],
		[ 'dracula', 'Dracula', { style: '', mode: 'dark', accent: '#bd93f9', bg: 'flat', density: 'normal', font: 'md', radius: 'md', glass: 'on', motion: true, cusOn: true, cusBg: '#282a36', cusCard: '#343746', cusText: '#f8f8f2' } ],
		[ 'tokyo', 'Tokyo Night', { style: '', mode: 'dark', accent: '#7aa2f7', bg: 'flat', density: 'normal', font: 'md', radius: 'md', glass: 'on', motion: true, cusOn: true, cusBg: '#1a1b26', cusCard: '#24283b', cusText: '#c0caf5' } ],
		[ 'gruvbox', 'Gruvbox', { style: '', mode: 'dark', accent: '#d79921', bg: 'flat', density: 'normal', font: 'md', radius: 'md', glass: 'on', motion: true, cusOn: true, cusBg: '#282828', cusCard: '#3c3836', cusText: '#ebdbb2' } ],
		[ 'mocha', 'Catppuccin', { style: '', mode: 'dark', accent: '#cba6f7', bg: 'flat', density: 'normal', font: 'md', radius: 'md', glass: 'on', motion: true, cusOn: true, cusBg: '#1e1e2e', cusCard: '#313244', cusText: '#cdd6f4' } ],
		[ 'rosepine', 'Rosé Pine', { style: '', mode: 'dark', accent: '#ebbcba', bg: 'flat', density: 'normal', font: 'md', radius: 'md', glass: 'on', motion: true, cusOn: true, cusBg: '#191724', cusCard: '#1f1d2e', cusText: '#e0def4' } ],
		[ 'oled', 'OLED', { style: '', mode: 'dark', accent: '#0a84ff', bg: 'flat', density: 'normal', font: 'md', radius: 'md', glass: 'on', motion: true, cusOn: true, cusBg: '#000000', cusCard: '#0c0c0e', cusText: '#f2f2f2' } ],
		[ 'terminal', 'Terminal', { style: '', mode: 'dark', accent: '#33ff66', bg: 'flat', density: 'normal', font: 'md', radius: 'md', glass: 'on', motion: true, cusOn: true, cusBg: '#050a06', cusCard: '#0b140d', cusText: '#b8f5c4', cusFont: 'mono', cusRadius: 2 } ],
		[ 'paper', 'Бумага', { style: '', mode: 'light', accent: '#b45309', bg: 'flat', density: 'normal', font: 'md', radius: 'md', glass: 'on', motion: true, cusOn: true, cusBg: '#f4efe6', cusCard: '#fbf7ef', cusText: '#2b2620', cusFont: 'serif' } ],
		[ 'newyear', 'Новый год', { style: '', mode: 'dark', accent: '#e5484d', bg: 'garland', density: 'normal', font: 'md', radius: 'md', glass: 'on', motion: true, cusOn: true, cusBg: '#0b1a14', cusCard: '#12261d', cusText: '#f3efe6' } ],
		[ 'autumn', 'Осень', { style: '', mode: 'light', accent: '#c2410c', bg: 'leaves', density: 'normal', font: 'md', radius: 'md', glass: 'on', motion: true, cusOn: true, cusBg: '#f6ece0', cusCard: '#fff8ef', cusText: '#3a2a1c' } ],
		[ 'solard', 'Solarized Dark', { style: '', mode: 'dark', accent: '#268bd2', bg: 'flat', density: 'normal', font: 'md', radius: 'md', glass: 'on', motion: true, cusOn: true, cusBg: '#002b36', cusCard: '#073642', cusText: '#93a1a1' } ],
		[ 'solarl', 'Solarized Light', { style: '', mode: 'light', accent: '#268bd2', bg: 'flat', density: 'normal', font: 'md', radius: 'md', glass: 'on', motion: true, cusOn: true, cusBg: '#fdf6e3', cusCard: '#eee8d5', cusText: '#586e75' } ],
		[ 'latte', 'Catppuccin Latte', { style: '', mode: 'light', accent: '#8839ef', bg: 'flat', density: 'normal', font: 'md', radius: 'md', glass: 'on', motion: true, cusOn: true, cusBg: '#eff1f5', cusCard: '#e6e9ef', cusText: '#4c4f69' } ],
		[ 'mountains', 'Горы', { style: '', mode: 'dark', accent: '#7c9cff', bg: 'mountains', loginBg: 'mountains', density: 'normal', font: 'md', radius: 'md', glass: 'on', motion: true } ],
		[ 'city', 'Ночной город', { style: '', mode: 'dark', accent: '#c084fc', bg: 'city', loginBg: 'city', density: 'normal', font: 'md', radius: 'md', glass: 'on', motion: true } ],
		[ 'space', 'Космос', { style: '', mode: 'dark', accent: '#8b5cf6', bg: 'space', loginBg: 'space', density: 'normal', font: 'md', radius: 'md', glass: 'on', motion: true } ],
		[ 'lava', 'Лава', { style: '', mode: 'dark', accent: '#ff6b35', bg: 'lava', loginBg: 'lava', density: 'normal', font: 'md', radius: 'md', glass: 'on', motion: true } ],
		[ 'synthwave', 'Синтвейв', { style: '', mode: 'dark', accent: '#ff3d9a', bg: 'cyber', loginBg: 'cyber', density: 'normal', font: 'md', radius: 'md', glass: 'on', motion: true } ],
		[ 'rainy', 'Дождливый вечер', { style: '', mode: 'dark', accent: '#7fb2ff', bg: 'rainglass', loginBg: 'rainglass', density: 'normal', font: 'md', radius: 'md', glass: 'on', motion: true } ],
		[ 'nightforest', 'Ночной лес', { style: '', mode: 'dark', accent: '#9be15d', bg: 'forest', loginBg: 'forest', density: 'normal', font: 'md', radius: 'md', glass: 'on', motion: true } ],
		[ 'fogpeaks', 'Туманные горы', { style: '', mode: 'dark', accent: '#c58bd6', bg: 'fogmount', loginBg: 'fogmount', density: 'normal', font: 'md', radius: 'md', glass: 'on', motion: true } ],
		[ 'deepsea', 'Подводный мир', { style: '', mode: 'dark', accent: '#4fd1e8', bg: 'underwater', loginBg: 'underwater', density: 'normal', font: 'md', radius: 'md', glass: 'on', motion: true } ],
	];
	var BGS = [ [ 'snow', '❄️ Зима' ], [ 'leaves', '🍂 Осень' ], [ 'spring', '🌸 Весна' ], [ 'summer', '☀️ Лето' ], [ 'mica', 'Mica' ], [ 'flat', 'Плоский' ], [ 'dots', 'Точки' ], [ 'grid', 'Сетка' ], [ 'stars', 'Звёзды' ], [ 'aurora', 'Аврора' ], [ 'waves', 'Волны' ], [ 'mesh', 'Перелив' ], [ 'drift', 'Частицы' ], [ 'neon', 'Неон' ], [ 'sunset', 'Закат' ], [ 'ocean', 'Океан' ], [ 'rain', 'Дождь' ], [ 'tod', 'День/ночь' ], [ 'weather', 'Погода' ], [ 'garland', 'Гирлянда' ], [ 'mountains', 'Горы' ], [ 'city', 'Город' ], [ 'space', 'Космос' ], [ 'lava', 'Лава' ], [ 'cyber', 'Синтвейв' ], [ 'rainglass', 'Ливень' ], [ 'forest', 'Лес' ], [ 'fogmount', 'Туман' ], [ 'underwater', 'Глубина' ], [ 'live', 'Живой' ] ];
	var BG_CATEGORIES = [
		[ 'seasons', 'Сезоны', [ 'snow', 'leaves', 'spring', 'summer' ] ],
		[ 'nature', 'Природа', [ 'ocean', 'mountains', 'forest', 'underwater', 'lava' ] ],
		[ 'weather', 'Погода и атмосфера', [ 'weather', 'rain', 'rainglass', 'fogmount', 'tod' ] ],
		[ 'light', 'Свет и эффекты', [ 'aurora', 'waves', 'mesh', 'drift', 'neon', 'sunset', 'garland' ] ],
		[ 'patterns', 'Узоры и материалы', [ 'mica', 'flat', 'dots', 'grid', 'stars' ] ],
		[ 'worlds', 'Миры и фантастика', [ 'city', 'space', 'cyber', 'live' ] ]
	];
	var BG_LIBRARY_KEY = 'nightfall-bg-library-v1';
	var bgLibrary = (function () {
		try {
			var d = JSON.parse(window.localStorage.getItem(BG_LIBRARY_KEY) || 'null') || {};
			return { favorites: Array.isArray(d.favorites) ? d.favorites.filter(function (k) { return BGS.some(function (b) { return b[0] === k; }); }).slice(0, 30) : [],
				recent: Array.isArray(d.recent) ? d.recent.filter(function (k, i, a) { return BGS.some(function (b) { return b[0] === k; }) && a.indexOf(k) === i; }).slice(0, 8) : [],
				category: d.category === '' ? '' : (BG_CATEGORIES.some(function (c) { return c[0] === d.category; }) ? d.category : 'seasons') };
		} catch (e) { return { favorites: [], recent: [], category: 'seasons' }; }
	})();
	function saveBgLibrary() {
		try { window.localStorage.setItem(BG_LIBRARY_KEY, JSON.stringify(bgLibrary)); } catch (e) { /* private mode or storage quota */ }
	}
	function rememberBg(key) {
		bgLibrary.recent = [ key ].concat(bgLibrary.recent.filter(function (k) { return k !== key; })).slice(0, 8);
		saveBgLibrary();
	}


	var ACCENTS = [
		[ '', 'Синий (по умолчанию)', '#0067c0' ],
		[ '#4f6bed', 'Индиго' ], [ '#8764b8', 'Фиолетовый' ], [ '#b146c2', 'Орхидея' ],
		[ '#e3008c', 'Розовый' ], [ '#d13438', 'Красный' ], [ '#ca5010', 'Оранжевый' ],
		[ '#c19c00', 'Золотой' ], [ '#498205', 'Олива' ], [ '#107c10', 'Зелёный' ],
		[ '#038387', 'Бирюзовый' ], [ '#69797e', 'Графит' ]
	];

	/* плитки «Потери пакетов», «Сигнал Wi‑Fi», «Трафик за сутки», «Хранилище» (v1.15): у тех, кто уже настраивал плитки, они скрыты, пока их не включат */
	function tilesV2(p) {
		if (p && typeof p === 'object' && p.ovTv !== 2) {
			if (typeof p.ovHide === 'string') {
				var h = p.ovHide.split(',').filter(Boolean);
				[ 'loss', 'sig', 'day', 'stor' ].forEach(function (k) { if (h.indexOf(k) < 0) h.push(k); });
				p.ovHide = h.join(',');
				if (!p.ovLay && p.ovHide === 'ct,up,cli,loss,sig,day,stor') p.ovLay = 'std';
			}
			p.ovTv = 2;
		}
		return p;
	}
	function normalizeLegacyAnimation(p) {
		if (p && p.constKind === 'fire') p.constKind = 'net';
		return p;
	}

	function load() {
		try {
			var p = normalizeLegacyAnimation(tilesV2(JSON.parse(window.localStorage.getItem(KEY) || 'null')));
			if (p && typeof p === 'object' && p.snowPile != null && !p.snowPileScaleV2) {
				/* Convert the old 10–100 snow-depth scale to the expanded 10–200 scale. */
				p.snowPile = Math.max(10, Math.min(200, Math.round((+p.snowPile || 65) * 1.5)));
				p.snowPileScaleV2 = true;
			}
			return Object.assign({}, DEFAULTS, p && typeof p === 'object' ? p : {});
		} catch (e) {
			return Object.assign({}, DEFAULTS);
		}
	}

	function save() {
		try { window.localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) { /* private mode */ }
		if (!fromRouter) { setLocalT(Date.now()); push(); }
	}

	/* ---------- копия настроек на роутере ----------
	 * Настройки лежат в localStorage, а он у каждого браузера (и у ярлыка на экране «Домой») свой и может очищаться.
	 * Поэтому после входа копия пишется на роутер (/etc/nightfall-prefs.json, раздаётся как prefs.json),
	 * а при открытии страницы, в том числе экрана входа, подтягивается более новая версия. */
	var TKEY = 'nightfall-prefs-t';
	var fromRouter = false, pushTimer = 0, dirty = false;
	var BASE = (function () { var s = document.currentScript; return s && s.src ? s.src.replace(/[^\/]*$/, '') : '/luci-static/nightfall/'; })();
	function localT() { try { return +window.localStorage.getItem(TKEY) || 0; } catch (e) { return 0; } }
	function setLocalT(t) { try { window.localStorage.setItem(TKEY, String(t)); } catch (e) { /* ignore */ } }
	function sid() { var l = window.L; return l && l.env && l.env.sessionid ? l.env : null; }
	var syncMsg = '';
	function syncNote(t) { syncMsg = t; var n = document.querySelector('.nf-sync-note'); if (n) n.textContent = t; }
	function hhmm() { var d = new Date(); return (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes(); }
	function pushNow(manual) {
		clearTimeout(pushTimer); pushTimer = 0;
		var env = sid();
		if (!env || !window.fetch) { if (manual === true) syncNote(tr('Копия на роутер пишется только после входа в LuCI.')); return Promise.resolve(); }
		if (!dirty && manual !== true) return Promise.resolve();
		dirty = false;
		var data = JSON.stringify({ t: localT() || Date.now(), p: prefs });
		return window.fetch(env.ubuspath || '/ubus/', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'call', params: [ env.sessionid, 'file', 'exec',
				{ command: '/usr/libexec/nightfall-config', params: [ 'prefs-set', data ] } ] }) })
			.then(function (r) { return r.json(); })
			.then(function (j) {
				var res = j && j.result, ok = false, why = '';
				if (res && res[0] === 0) { try { ok = !!JSON.parse((res[1] && res[1].stdout) || '{}').ok; if (!ok) why = (JSON.parse(res[1].stdout).error) || ''; } catch (e) { ok = false; } }
				else if (res && res[0] === 6) why = tr('нет прав: выйдите и войдите в LuCI заново');
				else if (j && j.error) why = j.error.message || tr('ошибка rpc');
				else why = tr('роутер не ответил (установлен ли пакет монитора nightfall?)');
				if (ok) syncNote(tr('Настройки сохранены на роутере в ') + hhmm() + tr(': в других браузерах они подтянутся сами.'));
				else { dirty = true; syncNote(tr('Не удалось сохранить на роутере') + (why ? ': ' + why : '') + '.'); }
			}).catch(function () { dirty = true; syncNote(tr('Не удалось сохранить на роутере: нет связи.')); });
	}
	function push() {
		dirty = true;
		clearTimeout(pushTimer);
		pushTimer = setTimeout(pushNow, 3000);      /* ползунки не должны писать на флеш на каждый шаг, но другой браузер должен увидеть изменения быстро */
	}
	function pull(force) {
		if (!window.fetch) return Promise.resolve();
		return window.fetch(BASE + 'prefs.json?' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
			var lt = localT(), hasLocal = false;
			try { hasLocal = !!window.localStorage.getItem(KEY); } catch (e) { /* ignore */ }
			if (d && typeof d.t === 'number' && d.p && typeof d.p === 'object') {
				if (d.t > lt || force === true) {
					fromRouter = true;
					prefs = Object.assign({}, DEFAULTS, normalizeLegacyAnimation(tilesV2(d.p)));
					try { window.localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) { /* ignore */ }
					setLocalT(d.t); fromRouter = false;
					applyAll(); refreshPanel();
					return;
				}
				if (d.t === lt) return;
			}
			if (hasLocal && sid()) { if (!lt) setLocalT(Date.now()); dirty = true; pushNow(); }   /* на роутере нет или старее: сохраняем текущие */
		}).catch(function () { /* нет копии на роутере — работаем с локальной */ });
	}
	var lastPull = 0;
	document.addEventListener('visibilitychange', function () {
		if (document.visibilityState === 'hidden') pushNow();
		else if (Date.now() - lastPull > 20000) { lastPull = Date.now(); pull(); }      /* вернулись во вкладку: подтягиваем свежие настройки с роутера */
	});
	window.addEventListener('pagehide', function () { pushNow(); });
	window.addEventListener('load', function () { window.setTimeout(function () { pull(); window.setTimeout(fetchLogo, 700); window.setTimeout(fetchPhoto, 900); }, 200); window.setTimeout(loadVer, 600); });

	var prefs = load();
	var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : { matches: false };
	var mqMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

	/* ---------- colour helpers ---------- */
	function hexToRgb(h) {
		h = String(h || '').replace('#', '');
		if (h.length === 3) h = h.replace(/(.)/g, '$1$1');
		if (!/^[0-9a-f]{6}$/i.test(h)) return null;
		return [ parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16) ];
	}

	function rgbToHex(c) {
		return '#' + c.map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }).join('');
	}

	function rgbToHsl(c) {
		var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255;
		var max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, h = 0, s = 0;
		if (max !== min) {
			var d = max - min;
			s = l > .5 ? d / (2 - max - min) : d / (max + min);
			h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
			h *= 60;
		}
		return [ h, s * 100, l * 100 ];
	}

	function hslToRgb(c) {
		var h = c[0] / 360, s = c[1] / 100, l = c[2] / 100;
		function f(p, q, t) {
			if (t < 0) t += 1; if (t > 1) t -= 1;
			if (t < 1 / 6) return p + (q - p) * 6 * t;
			if (t < 1 / 2) return q;
			if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
			return p;
		}
		if (s === 0) return [ l * 255, l * 255, l * 255 ];
		var q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
		return [ f(p, q, h + 1 / 3) * 255, f(p, q, h) * 255, f(p, q, h - 1 / 3) * 255 ];
	}

	function lum(c) {
		var a = c.map(function (v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
		return .2126 * a[0] + .7152 * a[1] + .0722 * a[2];
	}

	function contrast(a, b) {
		var la = lum(a), lb = lum(b);
		return (Math.max(la, lb) + .05) / (Math.min(la, lb) + .05);
	}

	function hsl(h, s, l) { return rgbToHex(hslToRgb([ h, s, Math.max(0, Math.min(100, l)) ])); }

	/* ---------- apply ---------- */
	var VARS = [ '--nf-accent', '--nf-accent-hover', '--nf-accent-press', '--nf-on-accent',
		'--primary-color-high', '--primary-color-medium', '--primary-color-low', '--on-primary-color' ];

	function mins(v, def) {
		var m = /^(\d{1,2}):(\d{2})$/.exec(String(v || ''));
		return m ? (+m[1]) * 60 + (+m[2]) : def;
	}

	function scheduleDark() {
		var d = new Date(), t = d.getHours() * 60 + d.getMinutes();
		var night = mins(prefs.nightFrom, 1200), day = mins(prefs.dayFrom, 420);

		if (night === day) return false;
		return night > day ? (t >= night || t < day) : (t >= night && t < day);
	}

	function isDark() {
		if (root.hasAttribute('data-nf-fixed'))
			return root.getAttribute('data-darkmode') === 'true';

		if (prefs.schedule) return scheduleDark();

		return prefs.mode === 'dark' || (prefs.mode !== 'light' && !!mq.matches);
	}

	function applyAccent() {
		var st = root.style, rgb = hexToRgb(prefs.accent);

		if (!rgb) {
			VARS.forEach(function (n) { st.removeProperty(n); });
			root.removeAttribute('data-nf-accent');
			return;
		}

		var c = rgbToHsl(rgb), dark = isDark(), l = c[2], n = 0;

		if (dark) {
			l = Math.max(l, 62);
		} else {
			while (n++ < 24 && contrast(hslToRgb([ c[0], c[1], l ]), [ 255, 255, 255 ]) < 3.6 && contrast(hslToRgb([ c[0], c[1], l ]), [ 0, 0, 0 ]) < 4.5)
				l -= 2;
		}

		var base = hslToRgb([ c[0], c[1], l ]);
		var on = contrast(base, [ 255, 255, 255 ]) >= 3.6 && !dark ? '#ffffff' : (contrast(base, [ 0, 0, 0 ]) >= 4.5 ? '#000000' : '#ffffff');
		var accent = rgbToHex(base), hover = hsl(c[0], c[1], l + (dark ? 5 : 7)), press = hsl(c[0], c[1], l + (dark ? -8 : 13));

		st.setProperty('--nf-accent', accent);
		st.setProperty('--nf-accent-hover', hover);
		st.setProperty('--nf-accent-press', press);
		st.setProperty('--nf-on-accent', on);
		st.setProperty('--primary-color-high', accent);
		st.setProperty('--primary-color-medium', hsl(c[0], c[1], l - 6));
		st.setProperty('--primary-color-low', hsl(c[0], c[1], l - 12));
		st.setProperty('--on-primary-color', on);
		root.setAttribute('data-nf-accent', '1');
	}

	function applyMode() {
		if (!root.hasAttribute('data-nf-fixed'))
			root.setAttribute('data-darkmode', String(isDark()));

		applyAccent();
	}

	/* ---- своя картинка на экране входа: копия в localStorage (быстро) и на роутере (logo.json, для других браузеров) ---- */
	var LOGOKEY = 'nightfall-logo-v1';
	function applyLogo() {
		var d = null;
		try { d = window.localStorage.getItem(LOGOKEY); } catch (e) { /* ignore */ }
		if (prefs.loginLogo && d && /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(d)) {
			root.style.setProperty('--nf-logo', 'url("' + d + '")');
			root.setAttribute('data-nf-logo', 'custom');
		}
		else {
			root.style.removeProperty('--nf-logo');
			root.setAttribute('data-nf-logo', 'default');
		}
	}
	function fetchLogo() {
		if (!prefs.loginLogo || !window.fetch) return;
		try { if (window.localStorage.getItem(LOGOKEY)) return; } catch (e) { return; }
		window.fetch(BASE + 'logo.json?' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
			if (d && typeof d.d === 'string') { try { window.localStorage.setItem(LOGOKEY, d.d); } catch (e) { /* ignore */ } applyLogo(); }
		}).catch(function () { /* нет картинки на роутере */ });
	}
	function routerExec(args) {
		var env = sid();
		if (!env || !window.fetch) return Promise.reject(new Error(tr('нет сессии')));
		return window.fetch(env.ubuspath || '/ubus/', { method: 'POST', headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'call', params: [ env.sessionid, 'file', 'exec', { command: '/usr/libexec/nightfall-config', params: args } ] }) })
			.then(function (r) { return r.json(); }).then(function (j) {
				var o = j && j.result && j.result[1] ? j.result[1] : {};
				var out = {}; try { out = JSON.parse(o.stdout || '{}'); } catch (e) { /* ignore */ }
				if (!out.ok) throw new Error(out.error || tr('роутер не принял картинку (после обновления выйдите и войдите в LuCI снова)'));
			});
	}
	function readLogo(file, done) {
		var img = new Image(), url = window.URL.createObjectURL(file);
		img.onload = function () {
			var side = 256, out = '';
			for (var i = 0; i < 5; i++) {
				var sc = Math.min(1, side / Math.max(img.width, img.height) );
				var cv = document.createElement('canvas');
				cv.width = Math.max(1, Math.round(img.width * sc)); cv.height = Math.max(1, Math.round(img.height * sc));
				cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
				out = cv.toDataURL('image/webp', .9);
				if (out.indexOf('data:image/webp') !== 0) out = cv.toDataURL('image/png');
				if (out.length <= 60000) break;
				side = Math.round(side * .7);
			}
			window.URL.revokeObjectURL(url);
			done(out.length <= 80000 ? out : null);
		};
		img.onerror = function () { window.URL.revokeObjectURL(url); done(null); };
		img.src = url;
	}


	/* ---------- карточки со сводкой на экране входа ----------
	 * Рисуются здесь, а не в login.js: этот файл подключается с номером сборки и обновляется сразу,
	 * а модули LuCI браузер может держать в кэше после обновления темы. */
	var LTXT = {
		ru: { net: 'Интернет', up: 'Работает', fw: 'Прошивка', speed: 'Скорость', test: 'Замер скорости', mbit: 'Мбит/с', temp: 'Температура', cpu: 'Процессор', mem: 'Память', cl: 'Устройств',
			online: 'есть', offline: 'нет связи', nodata: 'нет данных', ms: 'мс', d: 'д', h: 'ч', m: 'мин', dec: ',' },
		en: { net: 'Internet', up: 'Uptime', fw: 'Firmware', speed: 'Speed', test: 'Speed test', mbit: 'Mbit/s', temp: 'Temperature', cpu: 'CPU', mem: 'Memory', cl: 'Devices',
			online: 'online', offline: 'offline', nodata: 'no data', ms: 'ms', d: 'd', h: 'h', m: 'min', dec: '.' },
		zh: { net: '互联网', up: '运行时间', fw: '固件', speed: '测速', test: '速度测试', mbit: 'Mbps', temp: '温度', cpu: '处理器', mem: '内存', cl: '设备',
			online: '在线', offline: '无连接', nodata: '无数据', ms: '毫秒', d: '天', h: '小时', m: '分', dec: '.' }
	};
	function loginCell(key, d, T) {
		var num = function (k) { var v = d[k]; return v === '' || v === undefined || isNaN(parseFloat(v)) ? null : parseFloat(v); };
		var fmt = function (n) { return (Math.round(n * 10) / 10).toString().replace('.', T.dec); };
		var mbit = function (bps) { return fmt(parseFloat(bps) * 8 / 1e6); };
		var box = function (cls, label, val, kids, title) {
			var b = h('b', {}, kids || []); if (!kids) b.textContent = val;
			var a = { 'class': 'nf-st' + (cls ? ' ' + cls : '') }; if (title) a.title = title;
			return h('div', a, [ h('span', { text: label }), b ]);
		};
		var v;
		switch (key) {
		case 'net':
			return box('nf-st-' + (d.net || 'none'), T.net, '', [ h('i', { 'class': 'nf-dot' }), document.createTextNode(d.net === 'up' ? (d.ms !== '' ? d.ms + ' ' + T.ms : T.online) : d.net === 'down' ? T.offline : T.nodata) ]);
		case 'speed':
			v = num('rx');
			return box('nf-st-speed', T.speed, v === null ? T.nodata : '↓' + mbit(v) + ' ↑' + mbit(num('tx') || 0), null, T.mbit);
		case 'test':
			v = num('spd');
			return box('', T.test, v === null ? T.nodata : Math.round(v) + ' ' + T.mbit);
		case 'up':
			v = parseInt(d.up, 10);
			if (isNaN(v)) return null;
			var dd = Math.floor(v / 86400), hh = Math.floor(v % 86400 / 3600), mm = Math.floor(v % 3600 / 60);
			return box('', T.up, dd > 0 ? dd + T.d + ' ' + hh + T.h : hh > 0 ? hh + T.h + ' ' + mm + T.m : mm + ' ' + T.m);
		case 'fw':
			return d.rel ? box('', T.fw, d.rel) : null;
		case 'temp':
			v = num('temp');
			return box('', T.temp, v === null || v < 0 ? T.nodata : Math.round(v) + ' °C');
		case 'cpu':
			v = num('cpu');
			return box('', T.cpu, v === null || v < 0 ? T.nodata : Math.round(v) + ' %');
		case 'mem':
			v = num('mem');
			return box('', T.mem, v === null || v < 0 ? T.nodata : Math.round(v) + ' %');
		case 'clients':
			v = num('cl');
			return box('', T.cl, v === null ? T.nodata : String(v));
		}
		return null;
	}
	function renderLoginStats() {
		var info = document.getElementById('view'), plate = document.querySelector('.modal.login .nf-plate');
		if (!info || !plate || info.dataset.local !== '1') return;
		var keys = Array.isArray(prefs.loginCells) ? prefs.loginCells.slice(0, 3) : [ 'net', 'up', 'fw' ];
		var lg = document.documentElement.lang || ''; var T = /^zh/i.test(lg) ? LTXT.zh : /^ru|^uk|^be/i.test(lg) ? LTXT.ru : LTXT.en;
		var cells = keys.map(function (k) { return loginCell(k, info.dataset, T); }).filter(Boolean);
		var sig = keys.join(',') + '|' + Object.keys(info.dataset).map(function (k) { return info.dataset[k]; }).join(',');
		var old = plate.parentNode.querySelector('.nf-stats');
		if (old && old.getAttribute('data-sig') === sig) return;
		if (old) old.remove();
		if (!cells.length) return;
		var box = h('div', { 'class': 'nf-stats', 'data-n': String(cells.length), 'data-sig': sig }, cells);
		plate.parentNode.insertBefore(box, plate.nextSibling);
	}
	document.addEventListener('DOMContentLoaded', function () {
		if (!document.body || !document.body.classList.contains('nf-blank')) return;
		renderLoginStats();
		new MutationObserver(renderLoginStats).observe(document.body, { childList: true, subtree: true });
		document.addEventListener('nf-prefs', renderLoginStats);
	});

	/* слабое устройство: мало памяти или ядер; тогда анимации выключаются сами (можно отключить это в «Персонализации») */
	function weakDevice() {
		try { return (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2); } catch (e) { return false; }
	}

	/* часть суток для фона входа: утро 5–10, день 10–17, вечер 17–21, ночь 21–5 */
	function todPart() {
		var hr = new Date().getHours();
		return hr >= 5 && hr < 10 ? 'dawn' : hr >= 10 && hr < 17 ? 'day' : hr >= 17 && hr < 21 ? 'dusk' : 'night';
	}

	function applyMotion() {
		var off = !prefs.motion || mqMotion.matches || (prefs.liteAuto !== false && weakDevice());

		if (off) root.setAttribute('data-nf-motion', 'off');
		else root.removeAttribute('data-nf-motion');
	}

	/* ---- mobile: bottom tab bar + bottom sheet built from the main menu ---- */
	var TAB_ICONS = {
		status: '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
		system: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
		services: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
		network: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
		vpn: '<path d="M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6z"/>',
		logout: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M10 8l-4 4 4 4M6 12h10"/>',
		docker: '<path d="M3 12h18v2a6 6 0 0 1-6 6H8a5 5 0 0 1-5-5z"/><path d="M6 12V9h3v3M10 12V9h3v3M14 12V9h3v3M10 9V6h3v3"/>',
		modem: '<rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 17h.01M11 17h.01M8 9a6 6 0 0 1 8 0M10.5 6a2.8 2.8 0 0 1 3 0"/>',
		more: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>'
	};
	function tabIcon(k) {
		var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
		s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor');
		s.setAttribute('stroke-width', '1.8'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
		s.innerHTML = TAB_ICONS[k] || '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 12h6"/>';
		return s;
	}
	function initTabbar() {
		var menu = document.getElementById('topmenu');
		if (!menu || document.getElementById('nf-tabbar')) return;
		var bar = h('nav', { id: 'nf-tabbar', 'aria-label': tr('Разделы') });
		var sheet = h('div', { id: 'nf-sheet', 'aria-hidden': 'true' });
		var panel = h('div', { 'class': 'nf-sheet-p', role: 'dialog' });
		sheet.appendChild(panel);
		document.body.appendChild(bar); document.body.appendChild(sheet);

		function close() { sheet.classList.remove('open'); sheet.setAttribute('aria-hidden', 'true'); Array.prototype.forEach.call(bar.children, function (b) { b.classList.remove('sel'); }); }
		function links(li) { return Array.prototype.slice.call(li.querySelectorAll('ul a[href]')).filter(function (a) { return a.getAttribute('href') !== '#'; }); }
		function fill(items, headers) {
			panel.textContent = '';
			items.forEach(function (li) {
				var here = location.pathname + location.search;
				var own = li.firstElementChild, ls = links(li);
				/* пункт без подменю (например «Выйти») — просто ссылка */
				if (!ls.length && own && own.getAttribute('href') && own.getAttribute('href') !== '#') {
					var one = h('a', { href: own.getAttribute('href'), 'class': 'nf-sheet-single', text: own.textContent });
					if (li.classList.contains('active')) one.className += ' cur';
					panel.appendChild(one);
					return;
				}
				if (headers) panel.appendChild(h('div', { 'class': 'nf-sheet-h', text: own.textContent }));
				ls.forEach(function (a) {
					var l = h('a', { href: a.getAttribute('href'), text: a.textContent });
					if (a.parentNode.classList.contains('active') || a.classList.contains('active') || (a.pathname + a.search) === here) l.className = 'cur';
					panel.appendChild(l);
				});
			});
		}
		function open(btn, items, headers) {
			if (sheet.classList.contains('open') && btn.classList.contains('sel')) return close();
			close(); fill(items, headers); btn.classList.add('sel');
			sheet.classList.add('open'); sheet.setAttribute('aria-hidden', 'false');
		}
		sheet.addEventListener('click', function (ev) { if (ev.target === sheet || ev.target.tagName === 'A') close(); });
		bar.addEventListener('click', function () { buzz(8); }, true);
		/* свайп вниз закрывает шторку (когда она прокручена к началу) */
		(function () {
			var y0 = null, dy = 0;
			panel.addEventListener('touchstart', function (ev) { y0 = panel.scrollTop <= 0 ? ev.touches[0].clientY : null; dy = 0; panel.style.transition = 'none'; }, { passive: true });
			panel.addEventListener('touchmove', function (ev) {
				if (y0 === null) return;
				dy = ev.touches[0].clientY - y0;
				if (dy > 0) panel.style.transform = 'translateY(' + dy + 'px)';
			}, { passive: true });
			panel.addEventListener('touchend', function () {
				panel.style.transition = ''; panel.style.transform = '';
				if (y0 !== null && dy > 90) { buzz(10); close(); }
				y0 = null; dy = 0;
			});
		})();
		document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') close(); });

		function build() {
			var lis = Array.prototype.filter.call(menu.children, function (li) { return li.tagName === 'LI' && !li.classList.contains('nf-nores') && li.firstElementChild; });
			if (!lis.length) return false;
			bar.textContent = '';
			var shown = lis.length > 5 ? lis.slice(0, 4) : lis, rest = lis.length > 5 ? lis.slice(4) : [];
			shown.forEach(function (li) {
				var b = h('button', { type: 'button' }, [ tabIcon(li.getAttribute('data-name')), h('span', { text: li.firstElementChild.textContent }) ]);
				if (li.classList.contains('active')) b.setAttribute('aria-current', 'page');
				b.addEventListener('click', function () {
					var ls = links(li);
					if (ls.length) open(b, [ li ], false); else if (li.firstElementChild.getAttribute('href') !== '#') location.href = li.firstElementChild.getAttribute('href');
				});
				bar.appendChild(b);
			});
			if (rest.length) {
				var m = h('button', { type: 'button' }, [ tabIcon('more'), h('span', { text: tr('Ещё') }) ]);
				if (rest.some(function (li) { return li.classList.contains('active'); })) m.setAttribute('aria-current', 'page');
				m.addEventListener('click', function () { open(m, rest, true); });
				bar.appendChild(m);
			}
			document.body.classList.add('nf-has-tabbar');
			return true;
		}
		if (!build()) {
			var mo = new MutationObserver(function () { if (build()) mo.disconnect(); });
			mo.observe(menu, { childList: true });
		}
	}

	/* ярлык «Перезапустить Wi-Fi»: открывается обзор, кнопка подсвечивается, действие подтверждается как обычно */
	function initHashAction() {
		if (location.hash !== '#nf-wifi') return;
		var tries = 0, t = setInterval(function () {
			var btns = Array.prototype.slice.call(document.querySelectorAll('.nf-qa'));
			var b = btns.filter(function (x) { return /wi-?fi/i.test(x.textContent); })[0];
			if (b) { clearInterval(t); b.scrollIntoView({ block: 'center', behavior: 'smooth' }); b.classList.add('nf-pulse'); setTimeout(function () { b.classList.remove('nf-pulse'); }, 4500); }
			else if (++tries > 40) clearInterval(t);
		}, 250);
	}

	/* ---- мобильные жесты и быстрая работа ---- */
	function buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }
	var mqPhone = window.matchMedia('(max-width: 899px)');

	/* свайп влево/вправо — соседняя вкладка раздела (телефон) */
	function initSwipe() {
		var x0 = null, y0 = 0, t0 = 0;
		function blocked(t) {
			for (var n = t; n && n !== document.body; n = n.parentNode) {
				if (n.nodeType !== 1) continue;
				if (/^(INPUT|SELECT|TEXTAREA|CANVAS|SVG|svg)$/.test(n.tagName) || n.isContentEditable) return true;
				if (n.matches && n.matches('.nf-pop, #nf-sheet, .modal, .cbi-dropdown, .nf-live-grid, #nf-tabbar')) return true;
				if (n.scrollWidth > n.clientWidth + 4 && /(auto|scroll)/.test(getComputedStyle(n).overflowX)) return true;
			}
			return false;
		}
		document.addEventListener('touchstart', function (ev) {
			x0 = null;
			if (prefs.swipe === false || !mqPhone.matches || ev.touches.length !== 1 || document.body.classList.contains('modal-overlay-active') || blocked(ev.target)) return;
			x0 = ev.touches[0].clientX; y0 = ev.touches[0].clientY; t0 = Date.now();
		}, { passive: true });
		document.addEventListener('touchend', function (ev) {
			if (x0 === null) return;
			var t = ev.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null;
			if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 2 || Date.now() - t0 > 600) return;
			var uls = document.querySelectorAll('#tabmenu ul.tabs'); if (!uls.length) return;
			var items = [].slice.call(uls[uls.length - 1].children), i = -1;
			for (var k = 0; k < items.length; k++) if (/\bactive\b/.test(items[k].className)) i = k;
			var to = items[i + (dx < 0 ? 1 : -1)], a = to && to.querySelector('a');
			if (a && i >= 0) { buzz(8); location.href = a.href; }
		});
	}

	/* потянуть вниз — обновить страницу (только у верхнего края и без открытых окон) */
	function initPull() {
		var ind = h('div', { id: 'nf-ptr', 'aria-hidden': 'true' }, [ h('span') ]);
		document.body.appendChild(ind);
		var y0 = null, pull = 0, busy = false, LIM = 84;
		function blocked(t) { return !!(t.closest && t.closest('.nf-pop, #nf-sheet, .modal, input, select, textarea, .cbi-dropdown, .nf-tabscroll, .nf-live-grid, table')); }
		document.addEventListener('touchstart', function (ev) {
			y0 = null;
			if (!mqPhone.matches || busy || window.scrollY > 0 || document.body.classList.contains('modal-overlay-active') || blocked(ev.target)) return;
			y0 = ev.touches[0].clientY; pull = 0;
		}, { passive: true });
		document.addEventListener('touchmove', function (ev) {
			if (y0 === null) return;
			var d = ev.touches[0].clientY - y0;
			if (d <= 0 || window.scrollY > 0) { pull = 0; ind.style.setProperty('--pull', 0); ind.classList.remove('on'); return; }
			pull = Math.min(d * .5, LIM + 20);
			ind.classList.add('on'); ind.classList.toggle('ready', pull >= LIM);
			ind.style.setProperty('--pull', pull + 'px');
		}, { passive: true });
		document.addEventListener('touchend', function () {
			if (y0 === null) return;
			var go = pull >= LIM; y0 = null;
			if (go) { busy = true; buzz(12); ind.classList.add('spin'); setTimeout(function () { location.reload(); }, 150); }
			else { ind.classList.remove('on', 'ready'); ind.style.setProperty('--pull', 0); }
		});
	}

	/* таблицы мониторинга: подписи столбцов в каждой ячейке, чтобы строки стали карточками */
	function labelTables() {
		Array.prototype.forEach.call(document.querySelectorAll('.nfm-table'), function (t) {
			var heads = Array.prototype.map.call(t.querySelectorAll('thead th'), function (th) { return th.textContent.replace(/\s*[↓↑]\s*$/, '').trim(); });
			Array.prototype.forEach.call(t.querySelectorAll('tbody tr'), function (tr) {
				Array.prototype.forEach.call(tr.children, function (td, i) { if (heads[i] && td.getAttribute('data-l') !== heads[i]) td.setAttribute('data-l', heads[i]); });
			});
		});
	}
	function initMobile() {
		initPull(); initSwipe();
		var raf = 0;
		new MutationObserver(function () { if (!raf) raf = requestAnimationFrame(function () { raf = 0; labelTables(); }); })
			.observe(document.body, { childList: true, subtree: true });
		labelTables();
		/* лёгкая вибрация на быстрых действиях обзора */
		document.addEventListener('click', function (ev) { if (ev.target.closest && ev.target.closest('.nf-qa')) buzz(10); }, true);
	}

	/* ---- подсказки по терминам ---- */
	var installEvt = null;
	window.addEventListener('beforeinstallprompt', function (ev) { ev.preventDefault(); installEvt = ev; if (refs.install) refs.install.hidden = false; });

	var GLOSS = [
		[ 'MTU', 'MTU', tr('Максимальный размер одного пакета в байтах. Обычно 1500, для PPPoE 1492. Слишком большое значение ломает часть сайтов.') ],
		[ 'DHCP', 'DHCP', tr('Служба, которая автоматически выдаёт устройствам IP-адрес, шлюз и DNS при подключении к сети.') ],
		[ 'DNS', 'DNS', tr('Переводит имена сайтов в IP-адреса. Если DNS не отвечает, сайты не открываются, хотя интернет есть.') ],
		[ 'NAT', 'NAT', tr('Трансляция адресов: все устройства дома выходят в интернет под одним внешним адресом роутера.') ],
		[ 'SSID', 'SSID', tr('Имя Wi‑Fi сети, которое видно в списке сетей на телефоне и ноутбуке.') ],
		[ 'WPA3', 'WPA3', tr('Новый стандарт защиты Wi‑Fi. Надёжнее WPA2, но старые устройства могут его не поддерживать.') ],
		[ 'WPA2', 'WPA2', tr('Распространённый стандарт защиты Wi‑Fi паролем. Подходит почти всем устройствам.') ],
		[ 'VLAN', 'VLAN', tr('Логическое разделение сети на изолированные сегменты на одних и тех же кабелях и портах.') ],
		[ 'MAC', tr('MAC-адрес'), tr('Уникальный адрес сетевой карты устройства. По нему роутер отличает одно устройство от другого.') ],
		[ 'IPv6', 'IPv6', tr('Новая версия адресов в интернете с гораздо большим пространством, чем IPv4.') ],
		[ 'TTL', 'TTL', tr('Сколько «прыжков» через роутеры может пройти пакет, прежде чем будет отброшен.') ],
		[ 'QoS', 'QoS', tr('Приоритизация трафика: например, звонки и игры получают канал раньше загрузок.') ],
		[ 'SQM', 'SQM', tr('Умное управление очередями, снижает задержку под нагрузкой (bufferbloat).') ],
		[ 'WAN', 'WAN', tr('Внешняя сеть: подключение роутера к провайдеру и интернету.') ],
		[ 'LAN', 'LAN', tr('Локальная сеть дома: устройства, подключённые к роутеру кабелем или по Wi‑Fi.') ],
		[ 'PPPoE', 'PPPoE', tr('Способ подключения к провайдеру по логину и паролю. Часто встречается у DSL и некоторых оптоволоконных провайдеров.') ],
		[ 'DMZ', 'DMZ', tr('Устройство, для которого открыты все входящие соединения. Используйте с осторожностью.') ],
		[ 'DFS', 'DFS', tr('Каналы 5 ГГц, которые нужно освобождать при обнаружении радара. Могут быть чище, но иногда переключаются сами.') ],
		[ 'ARP', 'ARP', tr('Сопоставляет IP-адреса и MAC-адреса устройств в локальной сети.') ],
		[ 'NTP', 'NTP', tr('Синхронизация времени через интернет. Нужна для журналов и сертификатов.') ],
		[ 'SSH', 'SSH', tr('Защищённый удалённый доступ к командной строке роутера.') ],
		[ tr('шлюз'), tr('Шлюз'), tr('Адрес устройства, через которое трафик уходит за пределы вашей сети, обычно роутер провайдера.') ],
		[ tr('маска'), tr('Маска подсети'), tr('Определяет, какая часть IP-адреса относится к сети, а какая к устройству. Чаще всего 255.255.255.0.') ],
		[ tr('мост'), tr('Мост'), tr('Объединяет несколько портов или сетей в одну, как будто они подключены к одному коммутатору.') ],
		[ 'Bridge', tr('Мост (bridge)'), tr('Объединяет несколько портов или сетей в одну, как будто они подключены к одному коммутатору.') ],
		[ 'Beamforming', 'Beamforming', tr('Роутер направляет сигнал Wi‑Fi в сторону устройства, улучшая скорость и дальность.') ],
		[ 'Mesh', 'Mesh', tr('Несколько точек доступа образуют одну Wi‑Fi сеть с бесшовным переходом между ними.') ],
		[ 'DDNS', 'DDNS', tr('Постоянное имя для роутера, даже если провайдер меняет внешний IP-адрес.') ],
		[ 'Firewall', tr('Файрвол'), tr('Межсетевой экран: решает, какой трафик пропускать, а какой блокировать.') ],
		[ tr('Межсетевой экран'), tr('Межсетевой экран'), tr('Решает, какой трафик пропускать, а какой блокировать.') ]
	].map(function (g) {
		var w = g[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
		return { re: new RegExp('(^|[^\\p{L}\\d])' + w + '(?![\\p{L}\\d])', 'iu'), t: g[1], d: g[2] };
	});
	var tip = null, tipOwner = null;

	function showTip(el) {
		if (!el.getAttribute('data-t') || document.body.classList.contains('nf-blank')) return;
		if (!tip) { tip = document.createElement('div'); tip.id = 'nf-tip'; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip); }
		tip.textContent = '';
		tip.appendChild(h('b', { text: el.getAttribute('data-t') }));
		tip.appendChild(document.createTextNode(el.getAttribute('data-d')));
		var r = el.getBoundingClientRect();
		tip.style.left = '0px'; tip.style.top = '0px';
		var w = tip.offsetWidth, hh = tip.offsetHeight;
		var x = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
		var y = r.bottom + 8 + hh > window.innerHeight ? r.top - hh - 8 : r.bottom + 8;
		tip.style.left = x + 'px'; tip.style.top = Math.max(8, y) + 'px';
		tip.classList.add('on'); tipOwner = el;
	}
	function hideTip() { if (tip) tip.classList.remove('on'); tipOwner = null; }

	function addHints() {
		if (prefs.hints === false) return;
		var list = document.querySelectorAll('#maincontent .cbi-value-title:not([data-nfh]), #maincontent .table .th:not([data-nfh])');
		Array.prototype.forEach.call(list, function (el) {
			el.setAttribute('data-nfh', '1');
			var txt = el.textContent || '';
			if (txt.length > 90) return;
			for (var i = 0; i < GLOSS.length; i++) {
				if (GLOSS[i].re.test(txt)) {
					el.appendChild(h('i', { 'class': 'nf-hint', tabindex: '0', role: 'note', 'data-t': GLOSS[i].t, 'data-d': GLOSS[i].d, 'aria-label': GLOSS[i].t + ': ' + GLOSS[i].d, text: '?' }));
					break;
				}
			}
		});
	}
	/* Вызываем сразу из MutationObserver (до отрисовки кадра): LuCI пересоздаёт таблицы при каждом опросе,
	   и значок «?», добавленный позже по таймеру, каждый раз сдвигал заголовки и дёргал страницу. */
	function scheduleHints() { addHints(); }
	document.addEventListener('DOMContentLoaded', function () {
		scheduleHints();
		new MutationObserver(scheduleHints).observe(document.body, { childList: true, subtree: true });
		document.addEventListener('mouseover', function (ev) { var t = ev.target.closest && ev.target.closest('.nf-hint'); if (t) showTip(t); });
		document.addEventListener('mouseout', function (ev) { var t = ev.target.closest && ev.target.closest('.nf-hint'); if (t) hideTip(); });
		document.addEventListener('focusin', function (ev) { var t = ev.target.closest && ev.target.closest('.nf-hint'); if (t) showTip(t); });
		document.addEventListener('focusout', hideTip);
		document.addEventListener('click', function (ev) {
			var t = ev.target.closest && ev.target.closest('.nf-hint');
			if (t) { ev.preventDefault(); ev.stopPropagation(); if (tipOwner === t) hideTip(); else showTip(t); } else hideTip();
		}, true);
		window.addEventListener('scroll', hideTip, true);
	});

	/* ---- icons in card titles (Overview, Monitor): one set, drawn per style in CSS ---- */
	var TITLE_ICONS = [
		[ /интернет|互联网/i, 'globe' ], [ /порт|端口/i, 'port' ], [ /беспровод|wi.?fi|радио|эфир|无线/i, 'wifi' ], [ /состояние роутера|здоров|路由器|健康/i, 'pulse' ],
		[ /^сеть|сетев|интерфейс|адрес|шлюз|^网络|网卡|接口|地址|网关/i, 'net' ], [ /процессор|нагрузка|системн|^система|^cpu|处理器|负载|系统/i, 'cpu' ], [ /памят|озу|ram|内存/i, 'mem' ],
		[ /хранил|диск|накопит|flash|флеш|存储|磁盘|硬盘|闪存/i, 'disk' ], [ /dhcp|аренд|клиент|устройств|租约|客户端|设备/i, 'users' ], [ /событ|журнал|лог|事件|日志/i, 'bell' ],
		[ /быстр|действ|快速|操作|动作/i, 'bolt' ], [ /топ|трафик|скорост|график|статистик|流量|速率|图表|统计/i, 'chart' ], [ /соединен|conntrack|连接/i, 'link' ],
		[ /маршрут|路由/i, 'route' ], [ /брандмауэр|firewall|защит|зон|防火墙|防护/i, 'shield' ], [ /температур|охлажд|温度|散热/i, 'temp' ], [ /процесс|进程/i, 'cpu' ]
	];
	function iconFor(text) {
		for (var i = 0; i < TITLE_ICONS.length; i++) if (TITLE_ICONS[i][0].test(text)) return TITLE_ICONS[i][1];
		return 'grid';
	}
	function addIcons() {
		Array.prototype.forEach.call(document.querySelectorAll('#maincontent .nf-ttl:not([data-ic]), #maincontent .nfm-card-title:not([data-ic])'), function (t) {
			var grip = t.querySelector(':scope > .nf-grip');
			var text = (t.textContent || '').replace(/[⋮\s]+/g, ' ').trim();
			if (!text) return;
			t.setAttribute('data-ic', '1');
			var ic = h('span', { 'class': 'nf-ic', 'data-ic': iconFor(text), 'aria-hidden': 'true' });
			if (grip) t.insertBefore(ic, grip.nextSibling); else t.insertBefore(ic, t.firstChild);
		});
	}
	/* то же для иконок в заголовках карточек: без задержки, чтобы заголовок не подпрыгивал после опроса */
	function scheduleIcons() { addIcons(); }

	/* ---- the active menu item is a pill that glides to the item under the cursor and back ---- */
	function initPill() {
		var menu = document.getElementById('topmenu');
		if (!menu || menu.querySelector('.nf-pill') || !window.requestAnimationFrame) return;
		var pill = h('span', { 'class': 'nf-pill', 'aria-hidden': 'true' });
		menu.insertBefore(pill, menu.firstChild);
		document.body.classList.add('nf-pill-on');
		var hover = null, raf = 0;
		function current() { return menu.querySelector('li.open .dropdown-menu li.active > a') || menu.querySelector(':scope > li.active > a'); }
		function place() {
			raf = 0;
			var a = hover || current();
			if (!a || !a.offsetWidth) { pill.style.opacity = '0'; return; }
			var m = menu.getBoundingClientRect(), r = a.getBoundingClientRect();
			pill.style.opacity = '1';
			pill.classList.toggle('hov', !!hover && a !== current());
			pill.style.transform = 'translate(' + Math.round(r.left - m.left) + 'px,' + Math.round(r.top - m.top) + 'px)';
			pill.style.width = Math.round(r.width) + 'px'; pill.style.height = Math.round(r.height) + 'px';
		}
		function sched() { if (!raf) raf = window.requestAnimationFrame(place); }
		menu.addEventListener('mouseover', function (ev) { var a = ev.target.closest && ev.target.closest('a'); if (a && menu.contains(a)) { hover = a; sched(); } });
		menu.addEventListener('mouseleave', function () { hover = null; sched(); });
		menu.addEventListener('transitionend', sched);
		new MutationObserver(sched).observe(menu, { subtree: true, attributes: true, attributeFilter: [ 'class' ], childList: true });
		if (window.ResizeObserver) new ResizeObserver(sched).observe(menu);
		window.addEventListener('resize', sched);
		window.setTimeout(sched, 350);
		sched();
	}


	function applyBg() {
		var ok = BGS.some(function (b) { return b[0] === prefs.bg; });
		root.setAttribute('data-nf-bg', ok ? prefs.bg : 'mica');
		root.style.setProperty('--nf-bgs', String(Math.max(40, Math.min(250, +prefs.bgScale || 100)) / 100));
		root.setAttribute('data-nf-snow-density', String(Math.max(0, Math.min(100, prefs.snowDensity == null ? 55 : +prefs.snowDensity))));
		root.setAttribute('data-nf-snow-wind', String(Math.max(0, Math.min(100, +prefs.snowWind || 0))));
		root.setAttribute('data-nf-snow-pile', String(Math.max(10, Math.min(200, +prefs.snowPile || 150))));
		root.setAttribute('data-nf-snow-interaction', prefs.snowInteraction === false ? 'off' : 'on');
	}

	/* ---------- constellation background (animated dots that connect and gather near the cursor) ---------- */
	var cst = null;

	function accentRgb() {
		var a = hexToRgb(getComputedStyle(root).getPropertyValue('--nf-accent').trim()) || [ 0, 103, 192 ];
		return isDark() ? a.map(function (v) { return Math.round(v + (255 - v) * .35); }) : a;
	}

	function stopConst() {
		if (!cst) return;
		window.cancelAnimationFrame(cst.raf);
		window.removeEventListener('resize', cst.size);
		window.removeEventListener('pointermove', cst.move);
		window.removeEventListener('pointerleave', cst.leave);
		if (cst.cv.parentNode) cst.cv.parentNode.removeChild(cst.cv);
		cst = null;
	}

	var CONST_KINDS = [ 'off', 'net', 'bubbles', 'meteors', 'rain', 'sparks', 'matrix', 'petals', 'ripples', 'orbits', 'confetti' ];

	function startConst(mode, kind) {
		var cv = document.createElement('canvas'), ctx = cv.getContext && cv.getContext('2d');
		if (!ctx) return;
		cv.id = 'nf-const';
		cv.setAttribute('aria-hidden', 'true');
		document.body.insertBefore(cv, document.body.firstChild);

		var W = 0, H = 0, pts = [], streaks = [], mouse = { x: -1e4, y: -1e4 }, col = accentRgb(), colAt = 0, nextStreak = 0;
		var LINK = 120, PULL = 190, login = mode === 'login', rnd = Math.random;
		var S = cst = { cv: cv, mode: mode, kind: kind, raf: 0 };

		function mk(first) {
			var x = rnd() * W, y = rnd() * H;
			if (kind === 'bubbles') return { x: x, y: first ? y : H + 40, r: 5 + rnd() * (login ? 30 : 22), vy: .25 + rnd() * .7, ph: rnd() * 6.28, wob: .25 + rnd() * .6 };
			if (kind === 'snow') { var r = .8 + rnd() * 2.4; return { x: x, y: first ? y : -10, r: r, vy: .3 + r * .28, ph: rnd() * 6.28, sw: .3 + rnd() * .6 }; }
			if (kind === 'meteors') return { x: x, y: y, r: .6 + rnd() * 1.4, ph: rnd() * 6.28, tw: .5 + rnd() * 1.6 };
			if (kind === 'rain') return { x: x, y: first ? y : -30, len: 10 + rnd() * 18, vy: 9 + rnd() * 8, a: .25 + rnd() * .45 };
			if (kind === 'sparks') return { x: x, y: first ? y : H + 10, r: .8 + rnd() * 1.8, vy: .5 + rnd() * 1.3, ph: rnd() * 6.28, sw: .4 + rnd() * .9 };
			if (kind === 'matrix') return { x: pts.length * 16 + 8, y: first ? rnd() * H : -rnd() * H * .5, sp: 1.6 + rnd() * 2.6, len: 8 + Math.round(rnd() * 12), g: [], t: 0 };
			if (kind === 'petals') return { x: x, y: first ? y : -14, r: 4 + rnd() * 5, vy: .5 + rnd() * .8, ph: rnd() * 6.28, sw: .5 + rnd(), rot: rnd() * 6.28, vr: (rnd() - .5) * .05 };
			if (kind === 'orbits') return { rad: 60 + rnd() * Math.min(W, H) * .5, a: rnd() * 6.28, sp: (.0004 + rnd() * .0012) * (rnd() < .5 ? -1 : 1), r: .9 + rnd() * 1.7, k: .45 + rnd() * .4, tilt: rnd() * 3.14 };
			if (kind === 'confetti') return { x: x, y: first ? y : -12, w: 4 + rnd() * 5, h: 2 + rnd() * 3, vy: .8 + rnd() * 1.4, ph: rnd() * 6.28, sw: .5 + rnd(), rot: rnd() * 6.28, vr: (rnd() - .5) * .12, hue: Math.round(rnd() * 360) };
			return { x: x, y: y, vx: (rnd() - .5) * .3, vy: (rnd() - .5) * .3, r: .9 + rnd() * 1.5 };
		}

		S.size = function () {
			var dpr = Math.min(window.devicePixelRatio || 1, 2);
			W = window.innerWidth; H = window.innerHeight;
			cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			var area = W * H, n;
			if (kind === 'bubbles') n = Math.max(12, Math.min(34, Math.round(area / 55000)));
			else if (kind === 'snow') n = Math.max(50, Math.min(170, Math.round(area / 12000)));
			else if (kind === 'meteors') n = Math.max(40, Math.min(130, Math.round(area / 16000)));
			else if (kind === 'rain') n = Math.max(60, Math.min(200, Math.round(area / 9000)));
			else if (kind === 'sparks') n = Math.max(40, Math.min(120, Math.round(area / 18000)));
			else if (kind === 'matrix') n = Math.ceil(W / 16);
			else if (kind === 'petals') n = Math.max(16, Math.min(46, Math.round(area / 45000)));
			else if (kind === 'orbits') n = Math.max(50, Math.min(130, Math.round(area / 14000)));
			else if (kind === 'confetti') n = Math.max(30, Math.min(90, Math.round(area / 22000)));
			else if (kind === 'ripples') n = 0;
			else n = Math.max(28, Math.min(login ? 110 : 55, Math.round(area / 15000)));
			while (pts.length < n) pts.push(mk(true));
			pts.length = n;
		};
		S.move = function (ev) { mouse.x = ev.clientX; mouse.y = ev.clientY; };
		S.leave = function () { mouse.x = mouse.y = -1e4; };

		function frameNet() {
			var i, j, a, b, dx, dy, d, k;
			for (i = 0; i < pts.length; i++) {
				a = pts[i];
				dx = mouse.x - a.x; dy = mouse.y - a.y; d = Math.sqrt(dx * dx + dy * dy);
				if (d < PULL && d > 1) { k = (1 - d / PULL) * .035; a.vx += dx / d * k; a.vy += dy / d * k; }
				a.vx *= .995; a.vy *= .995;
				var sp = Math.sqrt(a.vx * a.vx + a.vy * a.vy);
				if (sp > 1.4) { a.vx *= 1.4 / sp; a.vy *= 1.4 / sp; }
				if (sp < .08) { a.vx += (rnd() - .5) * .02; a.vy += (rnd() - .5) * .02; }
				a.x += a.vx; a.y += a.vy;
				if (a.x < -10) a.x = W + 10; else if (a.x > W + 10) a.x = -10;
				if (a.y < -10) a.y = H + 10; else if (a.y > H + 10) a.y = -10;
			}
			var rgb = col.join(','), la = login ? .5 : .22;
			ctx.lineWidth = 1;
			for (i = 0; i < pts.length; i++) {
				a = pts[i];
				for (j = i + 1; j < pts.length; j++) {
					b = pts[j]; dx = a.x - b.x; dy = a.y - b.y;
					if (dx > LINK || dx < -LINK || dy > LINK || dy < -LINK) continue;
					d = Math.sqrt(dx * dx + dy * dy);
					if (d >= LINK) continue;
					ctx.strokeStyle = 'rgba(' + rgb + ',' + ((1 - d / LINK) * la).toFixed(3) + ')';
					ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
				}
			}
			ctx.fillStyle = 'rgba(' + rgb + ',' + (login ? .85 : .5) + ')';
			for (i = 0; i < pts.length; i++) { a = pts[i]; ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, 6.2832); ctx.fill(); }
		}

		/* bubbles: translucent rings rise with a gentle sway; the cursor pushes them away */
		function frameBubbles(t) {
			var rgb = col.join(','), i, a, dx, dy, d;
			for (i = 0; i < pts.length; i++) {
				a = pts[i];
				a.y -= a.vy; a.x += Math.sin(t * .0008 * a.wob + a.ph) * .4;
				dx = a.x - mouse.x; dy = a.y - mouse.y; d = Math.sqrt(dx * dx + dy * dy);
				if (d < a.r + 70 && d > 1) { a.x += dx / d * 1.6; a.y += dy / d * 1.2; }
				if (a.y < -a.r - 10) { pts[i] = mk(false); pts[i].x = rnd() * W; continue; }
				ctx.fillStyle = 'rgba(' + rgb + ',' + (login ? .07 : .045) + ')';
				ctx.strokeStyle = 'rgba(' + rgb + ',' + (login ? .5 : .28) + ')';
				ctx.lineWidth = 1.2;
				ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, 6.2832); ctx.fill(); ctx.stroke();
				ctx.strokeStyle = 'rgba(255,255,255,' + (login ? .55 : .3) + ')';
				ctx.beginPath(); ctx.arc(a.x, a.y, a.r * .7, 3.6, 4.5); ctx.stroke();
			}
		}

		/* snow: soft flakes, bigger ones fall faster */
		function frameSnow(t) {
			var rgb = isDark() ? '255,255,255' : col.join(','), i, a, dx;
			for (i = 0; i < pts.length; i++) {
				a = pts[i];
				a.y += a.vy; a.x += Math.sin(t * .0006 * a.sw + a.ph) * .45;
				dx = a.x - mouse.x; if (Math.abs(dx) < 60 && Math.abs(a.y - mouse.y) < 60) a.x += dx > 0 ? .6 : -.6;
				if (a.y > H + 10) { pts[i] = mk(false); pts[i].y = -10; continue; }
				if (a.x < -10) a.x = W + 10; else if (a.x > W + 10) a.x = -10;
				ctx.fillStyle = 'rgba(' + rgb + ',' + ((login ? .85 : .55) * Math.min(1, .35 + a.r / 2.6)).toFixed(3) + ')';
				ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, 6.2832); ctx.fill();
			}
		}

		/* twinkling stars with an occasional shooting star */
		function frameMeteors(t) {
			var rgb = isDark() ? '255,255,255' : col.join(','), i, a, s;
			for (i = 0; i < pts.length; i++) {
				a = pts[i];
				ctx.fillStyle = 'rgba(' + rgb + ',' + ((.15 + .65 * (Math.sin(t * .001 * a.tw + a.ph) * .5 + .5)) * (login ? 1 : .7)).toFixed(3) + ')';
				ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, 6.2832); ctx.fill();
			}
			if (t > nextStreak) {
				nextStreak = t + 1800 + rnd() * 3500;
				var ang = .6 + rnd() * .35, v = 9 + rnd() * 6;
				streaks.push({ x: rnd() * W * 1.1, y: -20, vx: -Math.cos(ang) * v, vy: Math.sin(ang) * v, life: 1 });
			}
			for (i = streaks.length - 1; i >= 0; i--) {
				s = streaks[i]; s.x += s.vx; s.y += s.vy; s.life -= .012;
				if (s.life <= 0 || s.y > H + 40) { streaks.splice(i, 1); continue; }
				var g = ctx.createLinearGradient(s.x, s.y, s.x - s.vx * 9, s.y - s.vy * 9);
				g.addColorStop(0, 'rgba(' + rgb + ',' + (s.life * (login ? .95 : .6)).toFixed(3) + ')');
				g.addColorStop(1, 'rgba(' + rgb + ',0)');
				ctx.strokeStyle = g; ctx.lineWidth = 1.6;
				ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 9, s.y - s.vy * 9); ctx.stroke();
			}
		}

		/* rain: thin slanted streaks; the cursor leaves a small splash ring */
		function frameRain() {
			var rgb = isDark() ? '200,220,255' : col.join(','), i, a;
			ctx.lineWidth = 1; ctx.lineCap = 'round';
			for (i = 0; i < pts.length; i++) {
				a = pts[i]; a.y += a.vy; a.x -= a.vy * .12;
				if (a.y > H + 30) { pts[i] = mk(false); pts[i].x = rnd() * (W + 120); continue; }
				ctx.strokeStyle = 'rgba(' + rgb + ',' + (a.a * (login ? .8 : .45)).toFixed(3) + ')';
				ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.x + a.len * .12, a.y - a.len); ctx.stroke();
			}
		}

		/* sparks: warm embers rise, sway and fade out towards the top */
		function frameSparks(t) {
			var i, a, f, al, g;
			for (i = 0; i < pts.length; i++) {
				a = pts[i]; a.y -= a.vy; a.x += Math.sin(t * .0009 * a.sw + a.ph) * .5;
				if (a.y < -10) { pts[i] = mk(false); continue; }
				f = a.y / H; al = Math.max(0, Math.min(1, f * 1.3)) * (login ? .95 : .6);
				g = ctx.createRadialGradient(a.x, a.y, 0, a.x, a.y, a.r * 4);
				g.addColorStop(0, 'rgba(255,' + Math.round(150 + 90 * f) + ',70,' + al.toFixed(3) + ')');
				g.addColorStop(.4, 'rgba(255,' + Math.round(90 + 60 * f) + ',40,' + (al * .35).toFixed(3) + ')');
				g.addColorStop(1, 'rgba(255,80,30,0)');
				ctx.fillStyle = g; ctx.beginPath(); ctx.arc(a.x, a.y, a.r * 4, 0, 6.2832); ctx.fill();
			}
		}

		/* matrix: columns of falling glyphs with a bright head and a fading tail */
		var GLY = '01アイウエオカキクケコサシスセソ<>/=+*#$';
		function frameMatrix(t) {
			var rgb = col.join(','), i, j, a, y, al;
			ctx.font = '14px monospace'; ctx.textAlign = 'center';
			for (i = 0; i < pts.length; i++) {
				a = pts[i]; a.y += a.sp;
				if (t - a.t > 140 || !a.g.length) { a.t = t; a.g.unshift(GLY.charAt(Math.floor(rnd() * GLY.length))); if (a.g.length > a.len) a.g.pop(); }
				if (a.y - a.len * 16 > H) { pts[i] = mk(false); pts[i].x = i * 16 + 8; pts[i].y = 0; continue; }
				for (j = 0; j < a.g.length; j++) {
					y = a.y - j * 16; if (y < -16 || y > H + 16) continue;
					al = (1 - j / a.len) * (login ? .9 : .5);
					ctx.fillStyle = j === 0 ? 'rgba(235,255,240,' + al.toFixed(3) + ')' : 'rgba(' + rgb + ',' + al.toFixed(3) + ')';
					ctx.fillText(a.g[j], a.x, y);
				}
			}
		}

		/* petals: soft leaves tumble down while turning */
		function framePetals(t) {
			var rgb = col.join(','), i, a;
			for (i = 0; i < pts.length; i++) {
				a = pts[i]; a.y += a.vy; a.x += Math.sin(t * .0007 * a.sw + a.ph) * .7 + .15; a.rot += a.vr;
				if (a.y > H + 14 || a.x > W + 20) { pts[i] = mk(false); continue; }
				ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.rot);
				ctx.fillStyle = 'rgba(' + rgb + ',' + (login ? .55 : .32) + ')';
				ctx.beginPath(); ctx.ellipse(0, 0, a.r, a.r * .55, 0, 0, 6.2832); ctx.fill();
				ctx.strokeStyle = 'rgba(' + rgb + ',' + (login ? .7 : .4) + ')'; ctx.lineWidth = .8;
				ctx.beginPath(); ctx.moveTo(-a.r, 0); ctx.lineTo(a.r, 0); ctx.stroke();
				ctx.restore();
			}
		}

		/* ripples: rings spread out on their own and under the cursor */
		var rings = [], nextRing = 0, lastMx = -1;
		function frameRipples(t) {
			var rgb = col.join(','), i, r, k;
			if (t > nextRing) { nextRing = t + 900 + rnd() * 1500; rings.push({ x: rnd() * W, y: rnd() * H, r: 0, max: 90 + rnd() * 120 }); }
			if (mouse.x > -1e3 && Math.abs(mouse.x - lastMx) > 140) { lastMx = mouse.x; rings.push({ x: mouse.x, y: mouse.y, r: 0, max: 110 }); }
			if (rings.length > 24) rings.shift();
			ctx.lineWidth = 1.4;
			for (i = rings.length - 1; i >= 0; i--) {
				r = rings[i]; r.r += 1.1; k = 1 - r.r / r.max;
				if (k <= 0) { rings.splice(i, 1); continue; }
				ctx.strokeStyle = 'rgba(' + rgb + ',' + (k * (login ? .6 : .32)).toFixed(3) + ')';
				ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 6.2832); ctx.stroke();
				if (r.r > 18) { ctx.strokeStyle = 'rgba(' + rgb + ',' + (k * (login ? .35 : .18)).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(r.x, r.y, r.r - 16, 0, 6.2832); ctx.stroke(); }
			}
		}

		/* orbits: dots circle a centre that slowly follows the cursor */
		var ocx = 0, ocy = 0;
		function frameOrbits(t) {
			var rgb = col.join(','), i, a, tx = mouse.x > -1e3 ? mouse.x : W / 2, ty = mouse.y > -1e3 ? mouse.y : H / 2, x, y, c, s;
			if (!ocx) { ocx = tx; ocy = ty; }
			ocx += (tx - ocx) * .04; ocy += (ty - ocy) * .04;
			for (i = 0; i < pts.length; i++) {
				a = pts[i]; a.a += a.sp * 16;
				c = Math.cos(a.tilt); s = Math.sin(a.tilt);
				x = Math.cos(a.a) * a.rad; y = Math.sin(a.a) * a.rad * a.k;
				ctx.fillStyle = 'rgba(' + rgb + ',' + (login ? .8 : .45) + ')';
				ctx.beginPath(); ctx.arc(ocx + x * c - y * s, ocy + x * s + y * c, a.r, 0, 6.2832); ctx.fill();
			}
			ctx.strokeStyle = 'rgba(' + rgb + ',' + (login ? .12 : .07) + ')'; ctx.lineWidth = 1;
			for (i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(ocx, ocy, 90 + i * 90, (90 + i * 90) * .62, i * .8, 0, 6.2832); ctx.stroke(); }
		}

		/* confetti: small coloured flakes spin down, hues spread around the accent */
		function frameConfetti(t) {
			var i, a;
			for (i = 0; i < pts.length; i++) {
				a = pts[i]; a.y += a.vy; a.x += Math.sin(t * .0008 * a.sw + a.ph) * .6; a.rot += a.vr;
				if (a.y > H + 12) { pts[i] = mk(false); continue; }
				ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.rot);
				ctx.fillStyle = 'hsla(' + a.hue + ',80%,' + (isDark() ? 65 : 52) + '%,' + (login ? .8 : .5) + ')';
				ctx.fillRect(-a.w / 2, -a.h / 2, a.w, a.h * Math.abs(Math.cos(t * .003 * a.sw + a.ph)) + .6);
				ctx.restore();
			}
		}

		var DRAW = { net: frameNet, bubbles: frameBubbles, snow: frameSnow, meteors: frameMeteors, rain: frameRain, sparks: frameSparks, matrix: frameMatrix, petals: framePetals, ripples: frameRipples, orbits: frameOrbits, confetti: frameConfetti }[kind] || frameNet;

		function frame(t) {
			S.raf = window.requestAnimationFrame(frame);
			if (document.hidden) return;
			if (t - colAt > 1500) { col = accentRgb(); colAt = t; }
			ctx.clearRect(0, 0, W, H);
			DRAW(t);
		}

		S.size();
		window.addEventListener('resize', S.size);
		window.addEventListener('pointermove', S.move, { passive: true });
		window.addEventListener('pointerleave', S.leave);
		S.raf = window.requestAnimationFrame(frame);
	}

	function syncConst() {
		if (!document.body) return;

		var want = null;
		var kind = pick(prefs.constKind, CONST_KINDS, 'net');
		if (kind !== 'off' && !root.hasAttribute('data-nf-motion')) {
			if (document.body.classList.contains('nf-blank') && prefs.constLogin !== false) want = 'login';
			else if (document.body.classList.contains('nf-app') && prefs.constApp) want = 'app';
		}

		if (cst && (cst.mode !== want || cst.kind !== kind)) stopConst();
		if (want && !cst) startConst(want, kind);
	}

	document.addEventListener('DOMContentLoaded', syncConst);

	/* Entrance animations are for the first paint only. LuCI re-creates whole blocks on every
	   poll (status pages every 5 s), and replaying the fade/rise each time made the panel twitch. */
	document.addEventListener('DOMContentLoaded', function () {
		window.setTimeout(function () { root.setAttribute('data-nf-settled', '1'); }, 2500);
	});

	var FONT = { sm: .92, md: 1, lg: 1.1 };
	function pick(v, list, def) { return list.indexOf(v) >= 0 ? v : def; }


	/* ---- фон «Время суток» и «Погода» ---- */
	var TILE_NAMES = { net: 'Интернет', wan: 'Трафик WAN', cpu: 'Процессор', temp: 'Температура', mem: 'Память', ct: 'Соединения', up: 'Аптайм', cli: 'Wi‑Fi клиенты', loss: 'Потери пакетов', sig: 'Сигнал Wi‑Fi', day: 'Трафик за сутки', stor: 'Хранилище' };
	/* раскладки «Сейчас» одной кнопкой: какие плитки видны, в каком порядке и сколько столбцов у карточек */
	var LAYOUTS = [
		[ 'std', 'Стандарт', { ovOrder: DEFAULTS.ovOrder, ovHide: DEFAULTS.ovHide, ovCols: '0', ovSize: 'md' } ],
		[ 'home', 'Дом', { ovOrder: 'net,wan,day,cli,up,temp,cpu,mem,ct,loss,sig,stor', ovHide: 'cpu,mem,ct,loss,sig,stor', ovCols: '0', ovSize: 'md' } ],
		[ 'min', 'Минимал', { ovOrder: 'net,wan,cpu,temp,mem,ct,up,cli,loss,sig,day,stor', ovHide: 'temp,mem,ct,up,cli,loss,sig,day,stor', ovCols: '2', ovSize: 'sm' } ],
		[ 'admin', 'Админ', { ovOrder: 'net,wan,cpu,temp,mem,ct,up,cli,loss,sig,day,stor', ovHide: '', ovCols: '3', ovSize: 'md' } ]
	];
	var WX_CITIES = [ [ 'Белгород', '50.60', '36.59' ], [ 'Строитель (Яковлевский р-н)', '50.79', '36.49' ], [ 'Москва', '55.75', '37.62' ], [ 'Санкт-Петербург', '59.94', '30.31' ], [ 'Новосибирск', '55.03', '82.92' ], [ 'Екатеринбург', '56.84', '60.61' ], [ 'Казань', '55.79', '49.12' ],
		[ 'Нижний Новгород', '56.33', '44.0' ], [ 'Челябинск', '55.16', '61.4' ], [ 'Самара', '53.2', '50.15' ], [ 'Омск', '54.99', '73.37' ], [ 'Ростов-на-Дону', '47.24', '39.71' ], [ 'Уфа', '54.74', '55.97' ],
		[ 'Красноярск', '56.01', '92.85' ], [ 'Воронеж', '51.67', '39.18' ], [ 'Пермь', '58.01', '56.23' ], [ 'Волгоград', '48.71', '44.51' ], [ 'Краснодар', '45.04', '38.98' ], [ 'Саратов', '51.53', '46.03' ],
		[ 'Тюмень', '57.15', '65.53' ], [ 'Ижевск', '56.85', '53.2' ], [ 'Барнаул', '53.35', '83.77' ], [ 'Иркутск', '52.29', '104.3' ], [ 'Хабаровск', '48.48', '135.08' ], [ 'Владивосток', '43.12', '131.89' ],
		[ 'Ярославль', '57.63', '39.87' ], [ 'Калининград', '54.71', '20.51' ], [ 'Мурманск', '68.97', '33.07' ], [ 'Сочи', '43.6', '39.73' ], [ 'Минск', '53.9', '27.57' ], [ 'Алматы', '43.24', '76.89' ], [ 'Киев', '50.45', '30.52' ] ];
	var wxCode = '', wxTimer = 0, wxAt = 0;
	function todPhase() { var hr = new Date().getHours(); return hr >= 5 && hr < 8 ? 'dawn' : hr >= 8 && hr < 17 ? 'day' : hr >= 17 && hr < 21 ? 'dusk' : 'night'; }
	function wxKind(code, day) {
		if (code === 0 || code === 1) return day ? 'sun' : 'clear';
		if (code === 2 || code === 3) return 'cloud';
		if (code === 45 || code === 48) return 'fog';
		if (code >= 95) return 'storm';
		if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
		if (code >= 51) return 'rain';
		return 'cloud';
	}
	/* коды WWO (wttr.in) → наши виды погоды */
	function wwoKind(c, day) {
		if (c === 113) return day ? 'sun' : 'clear';
		if (c === 116 || c === 119 || c === 122) return 'cloud';
		if (c === 143 || c === 248 || c === 260) return 'fog';
		if (c === 200 || (c >= 386 && c <= 395)) return 'storm';
		if ([ 179, 182, 185, 227, 230, 323, 326, 329, 332, 335, 338, 350, 368, 371, 374, 377 ].indexOf(c) >= 0) return 'snow';
		if (c >= 176) return 'rain';
		return 'cloud';
	}
	function wxDone(kind, la, lo) {
		wxCode = kind; wxAt = Date.now();
		try { window.sessionStorage.setItem('nightfall-wx', JSON.stringify({ k: wxCode, t: wxAt, la: la, lo: lo })); } catch (e) { /* ignore */ }
		skyUpdate(); return true;
	}
	function getJson(url) { return window.fetch(url, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); }); }
	function wxFetch() {
		var la = parseFloat(prefs.wxLat), lo = parseFloat(prefs.wxLon);
		if (!window.fetch || !isFinite(la) || !isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180) return Promise.resolve(false);
		/* сначала Open-Meteo, если он недоступен (в России часто закрыт), то wttr.in */
		return getJson('https://api.open-meteo.com/v1/forecast?latitude=' + la.toFixed(2) + '&longitude=' + lo.toFixed(2) + '&current=weather_code,is_day')
			.then(function (j) { var c = j && j.current; if (!c) throw new Error('no'); return wxDone(wxKind(+c.weather_code, +c.is_day === 1), la, lo); })
			.catch(function () {
				return getJson('https://wttr.in/' + la.toFixed(2) + ',' + lo.toFixed(2) + '?format=j1')
					.then(function (j) { var c = j && j.current_condition && j.current_condition[0]; if (!c) throw new Error('no'); return wxDone(wwoKind(+c.weatherCode, todPhase() !== 'night'), la, lo); });
			}).catch(function () { return false; });
	}
	function skyUpdate() {
		root.setAttribute('data-nf-tod', todPhase());
		if (prefs.bg === 'weather') {
			if (!wxCode) { try { var c = JSON.parse(window.sessionStorage.getItem('nightfall-wx') || 'null'); if (c && Date.now() - c.t < 1800000) { wxCode = c.k; wxAt = c.t; } } catch (e) { /* ignore */ } }
			root.setAttribute('data-nf-wx', wxCode || (todPhase() === 'night' ? 'clear' : 'sun'));
			if (!wxCode || Date.now() - wxAt > 1800000) wxFetch();
		}
		else root.removeAttribute('data-nf-wx');
		if (!wxTimer && (prefs.bg === 'weather' || prefs.bg === 'tod')) wxTimer = setInterval(function () { skyUpdate(); }, 300000);
	}
	function applyLook() {
		var d = pick(prefs.density, [ 'normal', 'compact' ], 'normal'), f = pick(prefs.font, [ 'sm', 'md', 'lg' ], 'md');
		var r = pick(prefs.radius, [ 'sharp', 'md', 'round' ], 'md'), g = pick(prefs.glass, [ 'on', 'off' ], 'on');
		var on = function (v) { return v === false ? 'off' : 'on'; };

		root.setAttribute('data-nf-density', d);
		root.setAttribute('data-nf-radius', r);
		root.setAttribute('data-nf-glass', g);
		root.setAttribute('data-nf-login-clock', on(prefs.loginClock));
		root.setAttribute('data-nf-login-info', on(prefs.loginInfo));
		root.setAttribute('data-nf-login-bg', pick(prefs.loginBg, [ 'mica', 'flat', 'aurora', 'waves', 'tod', 'rain', 'sunset', 'mountains', 'city', 'space', 'lava', 'cyber', 'rainglass', 'forest', 'fogmount', 'underwater', 'photo' ], 'mica'));
		root.setAttribute('data-nf-login-season', pick(prefs.loginSeason, [ 'off', 'winter', 'spring', 'summer', 'autumn' ], 'off'));
		root.setAttribute('data-nf-tod', todPart());
		root.setAttribute('data-nf-ov-wide', prefs.ovWide ? 'on' : 'off');
		root.setAttribute('data-nf-ov-cols', pick(String(prefs.ovCols), [ '0', '1', '2', '3' ], '0'));
		applyLogo();
		root.setAttribute('data-nf-ov-live', on(prefs.ovLive));
		root.setAttribute('data-nf-ov-badges', on(prefs.ovBadges));
		root.setAttribute('data-nf-ov-size', pick(prefs.ovSize, [ 'sm', 'md', 'lg' ], 'md'));
		[ 'Top', 'Apps', 'Block', 'Wifi', 'Events', 'Health', 'Quick' ].forEach(function (k) { root.setAttribute('data-nf-ov-' + k.toLowerCase(), on(prefs['ov' + k])); });
		root.setAttribute('data-nf-hints', on(prefs.hints));
		root.setAttribute('data-nf-gtone', pick(prefs.glassTone, [ 'auto', 'light', 'dark' ], 'auto'));
		root.style.setProperty('--nf-gblur', Math.max(0, Math.min(60, +prefs.glassBlur || 0)) + 'px');
		root.style.setProperty('--nf-gk', String(Math.max(30, Math.min(170, +prefs.glassAlpha || 100)) / 100));
		root.setAttribute('data-nf-style', pick(prefs.style, [ '', 'glass', 'mac' ], ''));
		root.setAttribute('data-nf-chart', pick(prefs.chart, [ 'area', 'line', 'bars', 'step' ], 'area'));
		root.setAttribute('data-nf-lw', pick(String(prefs.chartW), [ '1', '2', '3' ], '2'));
		root.setAttribute('data-nf-grid', prefs.chartGrid === false ? 'off' : 'on');
		root.setAttribute('data-nf-thr', prefs.chartThr ? 'on' : 'off');
		root.setAttribute('data-nf-shine', prefs.chartShine === false ? 'off' : 'on');
		[ 'Cpu', 'Temp', 'Mem' ].forEach(function (k) { root.setAttribute('data-nf-thr-' + k.toLowerCase(), String(prefs['ovThr' + k] || DEFAULTS['ovThr' + k])); });
		var ord = String(prefs.ovOrder || DEFAULTS.ovOrder).split(',').filter(function (k) { return TILE_NAMES[k]; });
		Object.keys(TILE_NAMES).forEach(function (k) { if (ord.indexOf(k) < 0) ord.push(k); });
		ord.forEach(function (k, i) { root.style.setProperty('--nf-ord-' + k, String(i)); });
		root.setAttribute('data-nf-hide', ' ' + String(prefs.ovHide == null ? DEFAULTS.ovHide : prefs.ovHide).split(',').filter(function (k) { return TILE_NAMES[k]; }).join(' ') + ' ');
		root.setAttribute('data-nf-lay', prefs.ovLay || '');
		root.setAttribute('data-nf-ring', prefs.ovRing === false ? 'off' : 'on');
		skyUpdate();
		root.setAttribute('data-nf-chart-smooth', prefs.chartSmooth === false ? 'off' : 'on');
		root.setAttribute('data-nf-gpal', pick(prefs.chartPal, [ 'accent', 'vivid', 'mono', 'warm', 'cool', 'sunset', 'neon', 'pastel', 'nord', 'dracula' ], 'accent'));
		root.setAttribute('data-nf-nav', prefs.navMini ? 'mini' : 'full');
		root.setAttribute('data-nf-netbar', on(prefs.netBar));
		root.setAttribute('data-nf-const', prefs.constApp ? 'app' : 'login');
		root.style.setProperty('--nf-fsz', String(FONT[f]));
	}


	/* ---- редактор своей темы: цвета, скругление, шрифт и тени поверх выбранной основы ---- */
	var CUS_VARS = [ '--nf-bg', '--nf-bg-glow', '--nf-bg-glow2', '--nf-card', '--nf-card-alt', '--nf-flyout', '--nf-header-bg', '--nf-text', '--nf-text-dim', '--nf-stroke', '--nf-stroke-strong',
		'--nf-hover', '--nf-ctrl', '--nf-ctrl-hover', '--nf-ctrl-active', '--nf-input-bg', '--nf-input-line', '--nf-info-bg', '--background-color-high', '--background-color-medium', '--background-color-low',
		'--text-color-highest', '--text-color-high', '--text-color-medium', '--text-color-low', '--nf-radius', '--nf-radius-sm', '--nf-radius-in', '--font-sans', '--nf-shadow-card' ];
	var CUS_FONTS = { system: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
		rounded: 'ui-rounded, "SF Pro Rounded", "Nunito", "Varela Round", system-ui, -apple-system, "Segoe UI", sans-serif',
		serif: '"Iowan Old Style", "Palatino Linotype", Georgia, "Times New Roman", serif',
		humanist: '"Gill Sans", "Gill Sans MT", "Trebuchet MS", "Segoe UI", Candara, sans-serif',
		mono: 'var(--font-mono)' };
	var CUS_SHADOWS = { none: 'none', soft: '0 2px 10px rgba(0, 0, 0, .08)', deep: '0 10px 30px rgba(0, 0, 0, .22), 0 2px 6px rgba(0, 0, 0, .12)' };
	function hex6(v) { return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : ''; }
	/* шрифт и вид значков — отдельные настройки, работают с любой темой */
	function applyFont() {
		var f = prefs.fontFam;
		if (f && CUS_FONTS[f]) root.style.setProperty('--font-sans', CUS_FONTS[f]);
		else if (!(prefs.cusOn && CUS_FONTS[prefs.cusFont]) && !CUS_FONTS[prefs.cusFont]) root.style.removeProperty('--font-sans');
		root.setAttribute('data-nf-ic', pick(prefs.icStyle, [ 'line', 'duo', 'big' ], 'line'));
	}
	function applyCustom() {
		var st = root.style;
		CUS_VARS.forEach(function (n) { st.removeProperty(n); });
		root.removeAttribute('data-nf-cus');
		if (!prefs.cusOn) return;
		var bg = hex6(prefs.cusBg), card = hex6(prefs.cusCard), tx = hex6(prefs.cusText), mix = function (a, pc, b) { return 'color-mix(in srgb, ' + a + ' ' + pc + '%, ' + b + ')'; };
		if (bg) {
			st.setProperty('--nf-bg', bg); st.setProperty('--nf-bg-glow', mix('var(--nf-accent)', 14, bg)); st.setProperty('--nf-bg-glow2', mix('var(--nf-accent)', 7, bg));
			st.setProperty('--nf-header-bg', mix(bg, 78, 'transparent')); st.setProperty('--background-color-medium', bg);
			if (!card) card = mix('var(--nf-text)', 4, bg);
		}
		if (card) {
			st.setProperty('--nf-card', card); st.setProperty('--nf-flyout', card); st.setProperty('--background-color-high', card);
			st.setProperty('--nf-card-alt', mix('var(--nf-text)', 4, card)); st.setProperty('--nf-info-bg', mix('var(--nf-text)', 4, card));
			st.setProperty('--nf-ctrl', mix('var(--nf-text)', 5, card)); st.setProperty('--nf-ctrl-hover', mix('var(--nf-text)', 9, card)); st.setProperty('--nf-ctrl-active', mix('var(--nf-text)', 3, card));
			st.setProperty('--nf-input-bg', mix('var(--nf-text)', 5, card)); st.setProperty('--background-color-low', mix('var(--nf-text)', 4, card));
		}
		if (tx) {
			var base = card || bg || 'transparent';
			st.setProperty('--nf-text', tx); st.setProperty('--nf-text-dim', mix(tx, 66, base)); st.setProperty('--nf-stroke', mix(tx, 12, 'transparent'));
			st.setProperty('--nf-stroke-strong', mix(tx, 24, 'transparent')); st.setProperty('--nf-hover', mix(tx, 7, 'transparent')); st.setProperty('--nf-input-line', mix(tx, 50, 'transparent'));
			st.setProperty('--text-color-highest', tx); st.setProperty('--text-color-high', tx); st.setProperty('--text-color-medium', mix(tx, 66, base)); st.setProperty('--text-color-low', mix(tx, 40, base));
		}
		var r = Math.max(0, Math.min(28, +prefs.cusRadius || 0));
		if (r) { st.setProperty('--nf-radius', r + 'px'); st.setProperty('--nf-radius-sm', Math.max(2, Math.round(r / 2)) + 'px'); st.setProperty('--nf-radius-in', Math.round(r * .65) + 'px'); root.setAttribute('data-nf-radius', 'md'); }
		if (CUS_FONTS[prefs.cusFont]) st.setProperty('--font-sans', CUS_FONTS[prefs.cusFont]);
		if (CUS_SHADOWS[prefs.cusShadow]) st.setProperty('--nf-shadow-card', CUS_SHADOWS[prefs.cusShadow]);
		root.setAttribute('data-nf-cus', '1');
	}

	/* ---- своё фото на экране входа: тот же приём, что у логотипа (копия в браузере и на роутере, bg.json) ---- */
	var PHOTOKEY = 'nightfall-photo-v1';
	function applyPhoto() {
		var d = null;
		try { d = window.localStorage.getItem(PHOTOKEY); } catch (e) { /* ignore */ }
		if (prefs.loginBg === 'photo' && d && /^data:image\/(webp|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(d)) root.style.setProperty('--nf-photo', 'url("' + d + '")');
		else root.style.removeProperty('--nf-photo');
	}
	function fetchPhoto() {
		if (prefs.loginBg !== 'photo' || !window.fetch) return;
		try { if (window.localStorage.getItem(PHOTOKEY)) return; } catch (e) { return; }
		window.fetch(BASE + 'bg.json?' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
			if (d && typeof d.d === 'string') { try { window.localStorage.setItem(PHOTOKEY, d.d); } catch (e) { /* ignore */ } applyPhoto(); }
		}).catch(function () { /* нет фото на роутере */ });
	}
	function readPhoto(file, done) {
		var img = new Image(), url = window.URL.createObjectURL(file);
		img.onload = function () {
			var side = 1280, q = .7, out = '';
			for (var i = 0; i < 7; i++) {
				var sc = Math.min(1, side / Math.max(img.width, img.height));
				var cv = document.createElement('canvas');
				cv.width = Math.max(1, Math.round(img.width * sc)); cv.height = Math.max(1, Math.round(img.height * sc));
				cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
				out = cv.toDataURL('image/webp', q);
				if (out.indexOf('data:image/webp') !== 0) out = cv.toDataURL('image/jpeg', q);
				if (out.length <= 100000) break;
				side = Math.round(side * .8); q = Math.max(.4, q - .06);
			}
			window.URL.revokeObjectURL(url);
			done(out.length <= 110000 ? out : null);
		};
		img.onerror = function () { window.URL.revokeObjectURL(url); done(null); };
		img.src = url;
	}

	function applyAll() { root.setAttribute('data-nf-nav-open', prefs.navOpenMode === 'hover' ? 'hover' : 'click'); applyMode(); applyMotion(); applyBg(); applyLook(); applyCustom(); applyFont(); applyPhoto(); syncConst(); try { document.dispatchEvent(new CustomEvent('nf-prefs')); } catch (e) { /* старый браузер */ } }

	var txTimer;
	function themeFade() {
		var h = document.documentElement;
		if (h.getAttribute('data-nf-motion') === 'off') return;
		h.classList.add('nf-tx'); clearTimeout(txTimer);
		txTimer = setTimeout(function () { h.classList.remove('nf-tx'); }, 600);
	}

	function set(key, value) {
		if (key !== 'wxLat' && key !== 'wxLon') themeFade();
		if (key === 'bg') rememberBg(value);
		prefs[key] = value;
		if (key === 'radius') prefs.cusRadius = 0;
		if (key === 'ovOrder' || key === 'ovHide') prefs.ovLay = '';
		if (key !== 'preset' && key !== 'schedule' && key !== 'nightFrom' && key !== 'dayFrom' && key !== 'mode' && key !== 'navMini' && key !== 'navOpenMode' && key !== 'netBar' && key !== 'swipe' && key !== 'fontFam' && key !== 'icStyle' && key.indexOf('login') !== 0 && key.indexOf('const') !== 0 && key.indexOf('ov') !== 0) prefs.preset = '';
		save();
		applyAll();
		refreshPanel();
	}

	function applyLayout(name) {
		var l = LAYOUTS.filter(function (x) { return x[0] === name; })[0];
		if (!l) return;
		themeFade();
		Object.assign(prefs, l[2], { ovLay: name });
		save(); applyAll(); refreshPanel();
	}

	if (mq.addEventListener) mq.addEventListener('change', applyMode);
	if (mqMotion.addEventListener) mqMotion.addEventListener('change', applyMotion);

	/* changes made in another tab */
	window.addEventListener('storage', function (ev) {
		if (ev.key === KEY) { prefs = load(); applyAll(); refreshPanel(); }
	});

	applyAll();
	window.setInterval(function () { if (prefs.schedule) applyMode(); }, 30000);

	/* ---------- personalisation panel ---------- */
	var pop = null, btn = null;

	function h(tag, attrs, kids) {
		var el = document.createElement(tag);
		Object.keys(attrs || {}).forEach(function (k) {
			if (k === 'text') el.textContent = attrs[k];
			else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), attrs[k]);
			else el.setAttribute(k, attrs[k]);
		});
		(kids || []).forEach(function (c) { if (c) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
		return el;
	}

	var refs = {};

	function buildPanel() {
		refs.mode = {};
		refs.sw = [];

		var seg = h('div', { 'class': 'nf-seg', role: 'group', 'aria-label': tr('Режим') }, [
			[ 'auto', tr('Авто') ], [ 'light', tr('Светлая') ], [ 'dark', tr('Тёмная') ]
		].map(function (m) {
			return refs.mode[m[0]] = h('button', { type: 'button', text: m[1], onclick: function () { set('mode', m[0]); } });
		}));

		var grid = h('div', { 'class': 'nf-swatches' }, ACCENTS.map(function (a) {
			var b = h('button', { type: 'button', 'class': 'nf-sw', title: tr(a[1]), 'aria-label': tr(a[1]), style: '--c:' + (a[2] || a[0]),
				onclick: function () { set('accent', a[0]); } });
			refs.sw.push([ a[0], b ]);
			return b;
		}));

		refs.color = h('input', { type: 'color', 'class': 'nf-color', 'aria-label': tr('Свой цвет'),
			oninput: function (ev) { set('accent', ev.target.value); } });

		refs.bg = {};
		refs.bgCatalog = h('div', { 'class': 'nf-bg-catalog' });
		refs.bgSearch = h('input', { type: 'search', 'class': 'nf-bg-search', placeholder: tr('Поиск фона…'), 'aria-label': tr('Поиск фона'), oninput: function () { renderBgCatalog(); } });
		function bgCard(key) {
			var item = BGS.filter(function (b) { return b[0] === key; })[0];
			if (!item) return null;
			var card = h('div', { 'class': 'nf-bg-item' });
			var original = null;
			var choose = refs.bg[key] = h('button', { type: 'button', 'class': 'nf-bg-card', 'data-bg': key, text: tr(item[1]), 'aria-label': tr(item[1]),
				onclick: function (ev) { ev.stopPropagation(); original = null; rememberBg(key); set('bg', key); },
				onmouseenter: function () { if (original === null) original = root.getAttribute('data-nf-bg') || 'mica'; root.setAttribute('data-nf-bg', key); document.dispatchEvent(new CustomEvent('nf-prefs')); },
				onmouseleave: function () { if (original !== null) { root.setAttribute('data-nf-bg', original); original = null; document.dispatchEvent(new CustomEvent('nf-prefs')); } },
				onfocus: function () { if (original === null) original = root.getAttribute('data-nf-bg') || 'mica'; root.setAttribute('data-nf-bg', key); document.dispatchEvent(new CustomEvent('nf-prefs')); },
				onblur: function () { if (original !== null) { root.setAttribute('data-nf-bg', original); original = null; document.dispatchEvent(new CustomEvent('nf-prefs')); } }
			});
			var star = h('button', { type: 'button', 'class': 'nf-bg-star', text: bgLibrary.favorites.indexOf(key) >= 0 ? '★' : '☆',
				'aria-label': bgLibrary.favorites.indexOf(key) >= 0 ? tr('Убрать из избранного') : tr('В избранное'),
				'aria-pressed': String(bgLibrary.favorites.indexOf(key) >= 0), onclick: function (ev) {
					ev.stopPropagation();
					var i = bgLibrary.favorites.indexOf(key);
					if (i >= 0) bgLibrary.favorites.splice(i, 1); else bgLibrary.favorites.unshift(key);
					saveBgLibrary(); renderBgCatalog();
				}
			});
			card.appendChild(choose); card.appendChild(star); return card;
		}
		function bgGroup(title, keys, open, id) {
			var section = h('section', { 'class': 'nf-bg-group' });
			var collapsible = !!id;
			var headAttrs = { type: 'button', 'class': 'nf-bg-group-head' + (collapsible ? ' is-collapsible' : ' is-static'),
				'aria-label': collapsible ? title + ', ' + keys.length + ', ' + (open ? tr('Свернуть') : tr('Развернуть')) : title + ', ' + keys.length,
				onclick: function (ev) {
					ev.stopPropagation();
					if (!collapsible) return;
					bgLibrary.category = bgLibrary.category === id ? '' : id;
					saveBgLibrary(); renderBgCatalog();
				}
			};
			if (collapsible) headAttrs['aria-expanded'] = String(open);
			var head = h('button', headAttrs, [
				h('span', { 'class': 'nf-bg-group-title', text: title }),
				h('span', { 'class': 'nf-bg-group-meta' }, [
					h('span', { 'class': 'nf-bg-group-count', text: String(keys.length) }),
					collapsible ? h('span', { 'class': 'nf-bg-group-chevron', 'aria-hidden': 'true' }) : null
				])
			]);
			section.appendChild(head);
			if (open) section.appendChild(h('div', { 'class': 'nf-bg-grid' }, keys.map(bgCard).filter(Boolean)));
			return section;
		}
		function renderBgCatalog() {
			if (!refs.bgCatalog) return;
			refs.bgCatalog.textContent = '';
			var query = (refs.bgSearch.value || '').trim().toLocaleLowerCase();
			if (query) {
				var matches = BGS.filter(function (b) { return tr(b[1]).toLocaleLowerCase().indexOf(query) >= 0; });
				refs.bgCatalog.appendChild(h('div', { 'class': 'nf-bg-caption', text: tr('Результаты поиска') + ' · ' + matches.length }));
				refs.bgCatalog.appendChild(h('div', { 'class': 'nf-bg-grid' }, matches.map(function (b) { return bgCard(b[0]); })));
				return;
			}
			if (bgLibrary.favorites.length) refs.bgCatalog.appendChild(bgGroup(tr('Избранное'), bgLibrary.favorites, true, ''));
			if (bgLibrary.recent.length) refs.bgCatalog.appendChild(bgGroup(tr('Недавно использованные'), bgLibrary.recent, true, ''));
			BG_CATEGORIES.forEach(function (c) {
				refs.bgCatalog.appendChild(bgGroup(tr(c[1]), c[2], bgLibrary.category === c[0], c[0]));
			});
		}
		refs.renderBgCatalog = renderBgCatalog;
		renderBgCatalog();
		refs.scale = h('input', { type: 'range', min: '40', max: '250', step: '10', 'aria-label': tr('Масштаб узора'),
			oninput: function (ev) { set('bgScale', +ev.target.value); } });
		refs.snowDensity = h('input', { type: 'range', min: '0', max: '100', step: '5', 'aria-label': tr('Интенсивность снегопада'), oninput: function (ev) { set('snowDensity', +ev.target.value); } });
		refs.snowWind = h('input', { type: 'range', min: '0', max: '100', step: '5', 'aria-label': tr('Сила ветра'), oninput: function (ev) { set('snowWind', +ev.target.value); } });
		refs.snowPile = h('input', { type: 'range', min: '10', max: '200', step: '5', 'aria-label': tr('Высота сугроба'), oninput: function (ev) { set('snowPile', +ev.target.value); } });
		refs.snowInteraction = h('input', { type: 'checkbox', onchange: function (ev) { set('snowInteraction', ev.target.checked); } });
		refs.snowSec = h('div', { 'class': 'nf-pop-sec nf-snow-settings', hidden: true }, [
			h('div', { 'class': 'nf-pop-l', text: tr('Интерактивный снег') }),
			h('div', { 'class': 'nf-pop-note', text: tr('Снег накапливается в сугроб. Проведите мышью или пальцем, чтобы расчистить дорожку.') }),
			rng(tr('Интенсивность снегопада'), refs.snowDensity, '%'),
			rng(tr('Сила ветра'), refs.snowWind, '%'),
			rng(tr('Высота сугроба'), refs.snowPile, '%'),
			h('label', { 'class': 'nf-pop-row' }, [ h('span', { text: tr('Разрешить расчистку мышью и касанием') }), h('span', { 'class': 'cbi-checkbox' }, [ refs.snowInteraction ]) ])
		]);

		function seg2(key, label, items, grid) {
			var m = refs[key] = {};
			var el = h('div', { 'class': 'nf-seg' + (grid ? ' nf-seg-grid' : ''), role: 'group', 'aria-label': label }, items.map(function (i) {
				return m[i[0]] = h('button', { type: 'button', text: tr(i[1]), onclick: function () { set(key, i[0]); } });
			}));
			return [ h('div', { 'class': 'nf-pop-l', text: label }), el ];
		}
		function sw(key, label) {
			var c = refs[key] = h('input', { type: 'checkbox', onchange: function (ev) { set(key, ev.target.checked); } });
			return h('label', { 'class': 'nf-pop-row' }, [ h('span', { text: label }), h('span', { 'class': 'cbi-checkbox' }, [ c ]) ]);
		}
		refs.preset = {};
		var presets = h('div', { 'class': 'nf-seg nf-presets', role: 'group', 'aria-label': tr('Стиль') }, PRESETS.map(function (pr) {
			return refs.preset[pr[0]] = h('button', { type: 'button', text: tr(pr[1]), onclick: function () {
				Object.assign(prefs, { cusOn: false, cusBg: '', cusCard: '', cusText: '', cusFont: '', cusRadius: 0 }, pr[2], { preset: pr[0] }); save(); applyAll(); refreshPanel();
			} });
		}));
		refs.schedule = h('input', { type: 'checkbox', onchange: function (ev) { set('schedule', ev.target.checked); } });
		var tin = function (key) {
			return refs[key] = h('input', { type: 'time', 'class': 'nf-time', 'aria-label': key === 'nightFrom' ? tr('Тёмная с') : tr('Светлая с'),
				oninput: function (ev) { if (/^\d\d:\d\d$/.test(ev.target.value)) set(key, ev.target.value); } });
		};
		var sched = h('div', { 'class': 'nf-pop-sec' }, [
			h('label', { 'class': 'nf-pop-row' }, [ h('span', { text: tr('Тёмная по расписанию') }), h('span', { 'class': 'cbi-checkbox' }, [ refs.schedule ]) ]),
			h('div', { 'class': 'nf-pop-times', 'data-sched': '' }, [ h('span', { text: tr('Тёмная с') }), tin('nightFrom'), h('span', { text: tr('светлая с') }), tin('dayFrom') ])
		]);
		function rng(label, input, unit) {
			input.setAttribute('data-unit', unit);
			return h('label', { 'class': 'nf-rng' }, [ h('span', { 'class': 'nf-rng-t' }, [ h('span', { text: label }), h('output', { 'class': 'nf-rng-v' }) ]), input ]);
		}
		refs.gblur = h('input', { type: 'range', min: '0', max: '48', step: '2', 'aria-label': tr('Размытие стекла'), oninput: function (ev) { set('glassBlur', +ev.target.value); } });
		refs.galpha = h('input', { type: 'range', min: '40', max: '160', step: '10', 'aria-label': tr('Плотность стекла'), oninput: function (ev) { set('glassAlpha', +ev.target.value); } });
		refs.install = h('button', { type: 'button', 'class': 'nf-pop-reset', hidden: '', text: tr('Установить как приложение'), onclick: function () {
			if (!installEvt) return; installEvt.prompt(); installEvt = null; refs.install.hidden = true;
		} });
		var look = [].concat(
			seg2('density', tr('Плотность'), [ [ 'normal', tr('Обычная') ], [ 'compact', tr('Компактная') ] ]),
			seg2('font', tr('Размер текста'), [ [ 'sm', tr('Мельче') ], [ 'md', tr('Обычный') ], [ 'lg', tr('Крупнее') ] ]),
			seg2('fontFam', tr('Шрифт'), [ [ '', tr('Как у темы') ], [ 'system', tr('Системный') ], [ 'rounded', tr('Округлый') ], [ 'humanist', tr('Гуманист') ], [ 'serif', tr('С засечками') ], [ 'mono', tr('Моно') ] ], true),
			seg2('icStyle', tr('Значки'), [ [ 'line', tr('Линейные') ], [ 'duo', tr('Градиент') ], [ 'big', tr('Крупные') ] ]),
			seg2('radius', tr('Скругление углов'), [ [ 'sharp', tr('Острые') ], [ 'md', tr('Средние') ], [ 'round', tr('Круглые') ] ]),
			seg2('glass', tr('Стекло и размытие'), [ [ 'on', tr('Включено') ], [ 'off', tr('Выключено') ] ]),
			seg2('chart', tr('Графики'), [ [ 'area', tr('Заливка') ], [ 'line', tr('Линия') ], [ 'bars', tr('Столбики') ], [ 'step', tr('Ступени') ] ], true),
			seg2('chartPal', tr('Цвета графиков'), [ [ 'accent', tr('Акцент') ], [ 'vivid', tr('Яркие') ], [ 'mono', tr('Моно') ], [ 'warm', tr('Тёплые') ], [ 'cool', tr('Холодные') ], [ 'sunset', tr('Закат') ], [ 'neon', tr('Неон') ], [ 'pastel', tr('Пастель') ], [ 'nord', tr('Nord') ], [ 'dracula', tr('Dracula') ] ], true),
			[ sw('chartSmooth', tr('Сглаживать линии графиков')), sw('chartGrid', tr('Сетка на графиках')), sw('ovRing', tr('Кольца на плитках Обзора')), sw('chartThr', tr('Цвет линии по нагрузке (зелёный, жёлтый, красный)')), sw('chartShine', tr('Бегущий блик по линии')) ],
			seg2('chartW', tr('Толщина линии'), [ [ '1', tr('Тонкая') ], [ '2', tr('Обычная') ], [ '3', tr('Толстая') ] ]),
			seg2('glassTone', tr('Тон стекла'), [ [ 'auto', tr('Авто') ], [ 'light', tr('Светлое') ], [ 'dark', tr('Тёмное') ] ]),
			[ rng(tr('Размытие'), refs.gblur, 'px'), rng(tr('Плотность стекла'), refs.galpha, '%') ]
		);
		/* что показывать в карточках на входе и своя картинка вместо логотипа */
		var CELL_OPTS = [ [ 'net', tr('Интернет (пинг)') ], [ 'speed', tr('Скорость сейчас') ], [ 'test', tr('Последний замер') ], [ 'up', tr('Время работы') ], [ 'fw', tr('Прошивка') ], [ 'temp', tr('Температура') ], [ 'cpu', tr('Процессор') ], [ 'mem', tr('Память') ], [ 'clients', tr('Устройств в сети') ], [ 'none', tr('— пусто —') ] ];
		function loginExtras() {
			var arr = [ h('div', { 'class': 'nf-pop-l', text: tr('Карточки на входе') }) ];
			refs.cells = [];
			[ 0, 1, 2 ].forEach(function (i) {
				var sel = h('select', { 'class': 'nf-sel', 'aria-label': tr('Карточка ') + (i + 1), onchange: function (ev) {
					var c = (Array.isArray(prefs.loginCells) ? prefs.loginCells : [ 'net', 'up', 'fw' ]).slice(); while (c.length < 3) c.push('none');
					c[i] = ev.target.value; set('loginCells', c);
				} }, CELL_OPTS.map(function (o) { return h('option', { value: o[0], text: o[1] }); }));
				refs.cells.push(sel);
				arr.push(h('label', { 'class': 'nf-pop-row' }, [ h('span', { text: tr('Карточка ') + (i + 1) }), sel ]));
			});
			refs.logoNote = h('div', { 'class': 'nf-pop-note', text: '' });
			var file = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/svg+xml,image/gif', hidden: true, onchange: function (ev) {
				var f = ev.target.files && ev.target.files[0]; ev.target.value = '';
				if (!f) return;
				refs.logoNote.textContent = tr('Обрабатываю картинку…');
				readLogo(f, function (d) {
					if (!d) { refs.logoNote.textContent = tr('Не получилось прочитать картинку. Попробуйте PNG или JPG поменьше.'); return; }
					try { window.localStorage.setItem(LOGOKEY, d); } catch (e) { /* private mode */ }
					routerExec([ 'logo-set', d ]).then(function () { refs.logoNote.textContent = tr('Картинка сохранена и на роутере: она видна на входе в любом браузере.'); })
						.catch(function (e) { refs.logoNote.textContent = tr('Картинка работает в этом браузере. На роутер не сохранена: ') + e.message; });
					set('loginLogo', true);
				});
			} });
			arr.push(h('div', { 'class': 'nf-pop-l', text: tr('Своя картинка на входе') }));
			arr.push(h('div', { 'class': 'nf-logo-row' }, [
				h('button', { type: 'button', 'class': 'cbi-button', text: tr('Выбрать картинку'), onclick: function () { file.click(); } }),
				h('button', { type: 'button', 'class': 'cbi-button', text: tr('Убрать'), onclick: function () {
					try { window.localStorage.removeItem(LOGOKEY); } catch (e) { /* ignore */ }
					routerExec([ 'logo-set', 'off' ]).catch(function () { /* нечего удалять */ });
					refs.logoNote.textContent = '';
					set('loginLogo', false);
				} }), file ]));
			arr.push(refs.logoNote);
			/* своё фото на фон входа (выбор «Своё фото» выше) */
			refs.photoNote = h('div', { 'class': 'nf-pop-note', text: '' });
			var pfile = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: true, onchange: function (ev) {
				var f = ev.target.files && ev.target.files[0]; ev.target.value = '';
				if (!f) return;
				refs.photoNote.textContent = tr('Обрабатываю фото…');
				readPhoto(f, function (d) {
					if (!d) { refs.photoNote.textContent = tr('Не получилось уменьшить фото. Попробуйте другое.'); return; }
					try { window.localStorage.setItem(PHOTOKEY, d); } catch (e) { /* private mode */ }
					routerExec([ 'bg-set', d ]).then(function () { refs.photoNote.textContent = tr('Фото сохранено и на роутере: оно видно на входе в любом браузере.'); })
						.catch(function (e) { refs.photoNote.textContent = tr('Фото работает в этом браузере. На роутер не сохранено: ') + e.message; });
					set('loginBg', 'photo');
				});
			} });
			arr.push(h('div', { 'class': 'nf-pop-l', text: tr('Своё фото на фоне входа') }));
			arr.push(h('div', { 'class': 'nf-logo-row' }, [
				h('button', { type: 'button', 'class': 'cbi-button', text: tr('Выбрать фото'), onclick: function () { pfile.click(); } }),
				h('button', { type: 'button', 'class': 'cbi-button', text: tr('Убрать'), onclick: function () {
					try { window.localStorage.removeItem(PHOTOKEY); } catch (e) { /* ignore */ }
					routerExec([ 'bg-set', 'off' ]).catch(function () { /* нечего удалять */ });
					refs.photoNote.textContent = '';
					if (prefs.loginBg === 'photo') set('loginBg', 'mica'); else applyPhoto();
				} }), pfile ]));
			arr.push(refs.photoNote);
			return arr;
		}
		var more = h('div', { 'class': 'nf-pop-sec' }, [
			h('div', { 'class': 'nf-pop-l', text: tr('Экран входа') }),
			sw('loginClock', tr('Часы и дата')), sw('loginInfo', tr('Сводка о роутере')), sw('constLogin', tr('Анимированный фон'))
		].concat(seg2('constKind', tr('Вид анимации'), [ [ 'off', tr('Выключено') ], [ 'net', tr('Созвездия') ], [ 'bubbles', tr('Пузыри') ], [ 'meteors', tr('Звёзды') ], [ 'rain', tr('Дождь') ], [ 'sparks', tr('Искры') ], [ 'matrix', tr('Код') ], [ 'petals', tr('Лепестки') ], [ 'ripples', tr('Круги') ], [ 'orbits', tr('Орбиты') ], [ 'confetti', tr('Конфетти') ] ], true)).concat(seg2('loginBg', tr('Фон входа'), [ [ 'mica', tr('Как у темы') ], [ 'flat', tr('Однотонный') ], [ 'aurora', tr('Аврора') ], [ 'waves', tr('Волны') ], [ 'tod', tr('По времени') ], [ 'rain', tr('Дождь') ], [ 'sunset', tr('Закат') ], [ 'mountains', tr('Горы') ], [ 'city', tr('Город') ], [ 'space', tr('Космос') ], [ 'lava', tr('Лава') ], [ 'cyber', tr('Синтвейв') ], [ 'rainglass', tr('Ливень') ], [ 'forest', tr('Лес') ], [ 'fogmount', tr('Туман') ], [ 'underwater', tr('Глубина') ], [ 'photo', tr('Своё фото') ] ], true)).concat(seg2('loginSeason', tr('Сезонный эффект входа'), [ [ 'off', tr('Выключено') ], [ 'winter', '❄️ ' + tr('Зима') ], [ 'spring', '🌸 ' + tr('Весна') ], [ 'summer', '☀️ ' + tr('Лето') ], [ 'autumn', '🍂 ' + tr('Осень') ] ], true)).concat(loginExtras()));
		function desk(nodes) { nodes = [].concat(nodes); nodes.forEach(function (n) { if (n && n.classList) n.classList.add('nf-desk'); }); return nodes; }   /* пункты только для компьютера: на телефоне скрыты */
		var ov = h('div', { 'class': 'nf-pop-sec' }, [
			h('div', { 'class': 'nf-pop-l', text: tr('Что показывать на «Обзоре»') }),
			sw('ovLive', tr('Полоса «Сейчас»')), sw('ovBadges', tr('Цветные метки')),
			sw('ovTop', tr('Топ клиентов')), sw('ovApps', tr('Трафик по приложениям')), sw('ovBlock', tr('Доступ в интернет')), sw('ovWifi', tr('Wi‑Fi сейчас')), sw('ovHealth', tr('Состояние роутера')), sw('ovEvents', tr('Лента событий')), sw('ovQuick', tr('Быстрые действия'))
		]);
		/* пороги цвета плиток и порядок плиток */
		var thrBox = h('div', { 'class': 'nf-pop-sec' }), ordBox = h('div', { 'class': 'nf-pop-sec' });
		function thrRow(key, label, lo, hi) {
			var v = String(prefs[key] || DEFAULTS[key]).split(','), a, b;
			function save() {
				var m = parseFloat(a.value), r = parseFloat(b.value);
				if (!isFinite(m) || !isFinite(r)) return;
				m = Math.max(1, Math.min(m, r - 1)); r = Math.max(m + 1, Math.min(r, 150));
				set(key, m + ',' + r);
			}
			a = h('input', { type: 'number', inputmode: 'decimal', min: lo, max: hi, value: v[0], 'aria-label': label + tr(': внимание'), onchange: save });
			b = h('input', { type: 'number', inputmode: 'decimal', min: lo, max: hi, value: v[1], 'aria-label': label + tr(': перегрузка'), onchange: save });
			return h('div', { 'class': 'nf-thr-row' }, [ h('span', { text: label }), h('label', {}, [ h('i', { 'class': 'nf-thr-d mid' }), a ]), h('label', {}, [ h('i', { 'class': 'nf-thr-d bad' }), b ]) ]);
		}
		function renderOv() {
			thrBox.replaceChildren.apply(thrBox, [ h('div', { 'class': 'nf-pop-l', text: tr('Пороги цвета плиток') }),
				thrRow('ovThrCpu', tr('Процессор, %'), 5, 100), thrRow('ovThrTemp', tr('Температура, °C'), 20, 120), thrRow('ovThrMem', tr('Память, %'), 5, 100),
				h('div', { 'class': 'nf-pop-note', text: tr('Жёлтый — «внимание», красный — «перегрузка». Работает, когда включены цветные метки.') }),
				h('div', { 'class': 'nf-pop-io' }, [ h('button', { type: 'button', text: tr('Сбросить пороги'), onclick: function (ev) { ev.stopPropagation(); set('ovThrCpu', DEFAULTS.ovThrCpu); set('ovThrTemp', DEFAULTS.ovThrTemp); set('ovThrMem', DEFAULTS.ovThrMem); renderOv(); } }) ]) ]);
			var ord = String(prefs.ovOrder || DEFAULTS.ovOrder).split(',').filter(function (k) { return TILE_NAMES[k]; });
			Object.keys(TILE_NAMES).forEach(function (k) { if (ord.indexOf(k) < 0) ord.push(k); });
			function arrow(t, lbl, off, fn) { var o = { type: 'button', text: t, 'aria-label': lbl, onclick: function (ev) { ev.stopPropagation(); fn(); } }; if (off) o.disabled = 'disabled'; return h('button', o); }
			function move(i, d) { var j = i + d; if (j < 0 || j >= ord.length) return; var t = ord[i]; ord[i] = ord[j]; ord[j] = t; set('ovOrder', ord.join(',')); renderOv(); }
			var hid = String(prefs.ovHide == null ? DEFAULTS.ovHide : prefs.ovHide).split(',').filter(function (k) { return TILE_NAMES[k]; });
			function toggle(k, on) { var l = hid.filter(function (x) { return x !== k; }); if (!on) l.push(k); set('ovHide', l.join(',')); renderOv(); }
			var lay = h('div', { 'class': 'nf-seg nf-presets', role: 'group', 'aria-label': tr('Раскладка «Сейчас»') }, LAYOUTS.map(function (l) {
				return h('button', { type: 'button', text: tr(l[1]), 'aria-pressed': String(prefs.ovLay === l[0]), onclick: function (ev) { ev.stopPropagation(); applyLayout(l[0]); } });
			}));
			ordBox.replaceChildren.apply(ordBox, [ h('div', { 'class': 'nf-pop-l', text: tr('Раскладка «Сейчас» одной кнопкой') }), lay,
				h('div', { 'class': 'nf-pop-note', text: tr('Меняет, какие плитки видны, их порядок, число столбцов и размер карточек. Дальше всё можно подправить вручную.') }),
				h('div', { 'class': 'nf-pop-l', text: tr('Плитки «Сейчас»: показ и порядок') }) ].concat(ord.map(function (k, i) {
				var on = hid.indexOf(k) < 0;
				return h('div', { 'class': 'nf-ord-row' }, [ h('label', { 'class': 'nf-ord-vis' }, [ h('input', { type: 'checkbox', checked: on ? 'checked' : null, 'aria-label': tr('Показывать «%s»').format(tr(TILE_NAMES[k])), onchange: function (ev) { toggle(k, ev.target.checked); } }),
						h('span', { text: tr(TILE_NAMES[k]) }) ]),
					arrow('▲', tr('Выше'), i === 0, function () { move(i, -1); }), arrow('▼', tr('Ниже'), i === ord.length - 1, function () { move(i, 1); }) ]);
			})).concat([ h('div', { 'class': 'nf-pop-io' }, [ h('button', { type: 'button', text: tr('По умолчанию'), onclick: function (ev) { ev.stopPropagation(); set('ovOrder', DEFAULTS.ovOrder); set('ovHide', DEFAULTS.ovHide); renderOv(); } }) ]) ]));
		}
		refs.renderOv = renderOv; renderOv();
		var ovLay = h('div', { 'class': 'nf-pop-sec nf-desk' }, [ h('div', { 'class': 'nf-pop-l', text: tr('Раскладка карточек') }), sw('ovWide', tr('Один столбец (карточки на всю ширину)')) ]
			.concat(seg2('ovCols', tr('Столбцов (без пустых мест)'), [ [ '0', tr('Авто') ], [ '1', '1' ], [ '2', '2' ], [ '3', '3' ] ], true))
			.concat(seg2('ovSize', tr('Размер карточек'), [ [ 'sm', tr('Компактные') ], [ 'md', tr('Обычные') ], [ 'lg', tr('Крупные') ] ], true)));
		var ui = h('div', { 'class': 'nf-pop-sec' }, [ h('div', { 'class': 'nf-pop-l', text: tr('Интерфейс') }) ].concat(desk(sw('navMini', tr('Свёрнутое меню (значки)'))), seg2('navOpenMode', tr('Раскрытие меню'), [ [ 'click', tr('По клику') ], [ 'hover', tr('По наведению') ] ], true), [ sw('constApp', tr('Анимация на фоне страниц')), sw('netBar', tr('Полоса состояния интернета')), sw('swipe', tr('Свайп между вкладками страницы')) ], desk(sw('hints', tr('Подсказки по терминам'))), [ refs.install,
			h('div', { 'class': 'nf-pop-note', text: tr('Приложение: в Chrome и Edge установка работает по HTTPS, на iPhone — «Поделиться → На экран Домой».') })
		]));

		
		refs.motion = h('input', { type: 'checkbox', onchange: function (ev) { set('motion', ev.target.checked); } });
		refs.liteAuto = h('input', { type: 'checkbox', onchange: function (ev) { set('liteAuto', ev.target.checked); } });

		var TABS = [ [ 'theme', tr('Тема') ], [ 'look', tr('Вид') ], [ 'login', tr('Вход') ], [ 'ov', tr('Обзор') ], [ 'more', tr('Ещё') ] ];
		var tabbar = h('div', { 'class': 'nf-tabs', role: 'tablist' }, TABS.map(function (t) {
			return h('button', { type: 'button', role: 'tab', 'data-t': t[0], text: t[1], onclick: function () { showTab(t[0]); } });
		}));
		function pane(id, kids) { return h('div', { 'class': 'nf-pane', 'data-pane': id, role: 'tabpanel' }, kids); }
		refs.syncNote = h('div', { 'class': 'nf-pop-ionote nf-sync-note', role: 'status', text: syncMsg });
		var tabNow = 'theme';
		try { tabNow = window.sessionStorage.getItem('nightfall-tab') || 'theme'; } catch (e) { /* ignore */ }
		function showTab(id) {
			if (!TABS.some(function (t) { return t[0] === id; })) id = 'theme';
			pop.setAttribute('data-tab', id);
			Array.prototype.forEach.call(tabbar.children, function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-t') === id)); });
			try { window.sessionStorage.setItem('nightfall-tab', id); } catch (e) { /* ignore */ }
		}

		pop = h('div', { 'class': 'nf-pop', role: 'dialog', 'aria-label': tr('Персонализация') }, [
			h('div', { 'class': 'nf-pop-h' }, [ h('span', { text: tr('Персонализация') }), h('button', { type: 'button', 'class': 'nf-pop-x', 'aria-label': tr('Закрыть'), title: tr('Закрыть'), text: '×', onclick: function () { toggle(false); } }) ]),
			tabbar,
			pane('theme', [
				h('div', { 'class': 'nf-pop-l', text: tr('Стиль') }), presets,
				h('button', { type: 'button', 'class': 'nf-ed-open', text: tr('🎨 Редактор своей темы'), onclick: function () { openEditor(); } }),
				h('div', { 'class': 'nf-pop-l', text: tr('Режим') }), seg, sched,
				h('div', { 'class': 'nf-pop-l', text: tr('Цвет акцента') }), grid,
				h('label', { 'class': 'nf-pop-c' }, [ h('span', { text: tr('Свой цвет') }), refs.color ])
			]),
			pane('look', [
				h('div', { 'class': 'nf-pop-l', text: tr('Фон') }), refs.bgSearch, refs.bgCatalog,
				rng(tr('Масштаб узора'), refs.scale, '%'), refs.snowSec,
				refs.wxSec = h('div', { 'class': 'nf-pop-sec', hidden: true }, [
					h('div', { 'class': 'nf-pop-l', text: tr('Погода для фона') }),
					h('div', { 'class': 'nf-pop-note', text: tr('Фон меняется по погоде у вас: солнце, облака, дождь, снег, туман, гроза. Выберите город или введите координаты. Данные берутся в вашем браузере из бесплатных сервисов Open-Meteo и wttr.in, регистрация не нужна, роутер ничего не отправляет. Если оба закрыты у вашего провайдера, нужен VPN на устройстве.') }),
					refs.wxCity = h('select', { 'class': 'nf-sel', 'aria-label': tr('Город'), onchange: function (ev) {
						var c = WX_CITIES[+ev.target.value]; if (!c) return;
						set('wxLat', c[1]); set('wxLon', c[2]); wxCode = ''; refreshPanel();
						refs.wxNote.textContent = tr('Запрашиваю погоду…'); wxFetch().then(function (ok) { refs.wxNote.textContent = ok ? tr('Сейчас: ') + wxCode : tr('Не получилось: сервис погоды недоступен (в России может быть нужен VPN).'); });
					} }, [ h('option', { value: '-1', text: tr('Выберите город…') }) ].concat(WX_CITIES.map(function (c, i) { return h('option', { value: String(i), text: tr(c[0]) }); }))),
					h('div', { 'class': 'nf-wx-ll' }, [
						h('label', {}, [ h('span', { text: tr('Широта') }), refs.wxLat = h('input', { type: 'text', inputmode: 'decimal', placeholder: '55.75', 'aria-label': tr('Широта'), onchange: function (ev) { set('wxLat', ev.target.value.replace(',', '.').trim()); wxCode = ''; skyUpdate(); } }) ]),
						h('label', {}, [ h('span', { text: tr('Долгота') }), refs.wxLon = h('input', { type: 'text', inputmode: 'decimal', placeholder: '37.62', 'aria-label': tr('Долгота'), onchange: function (ev) { set('wxLon', ev.target.value.replace(',', '.').trim()); wxCode = ''; skyUpdate(); } }) ])
					]),
					h('div', { 'class': 'nf-pop-io' }, [
						h('button', { type: 'button', text: tr('Моё место'), onclick: function () {
							if (!navigator.geolocation) { refs.wxNote.textContent = tr('Браузер не умеет определять место. Выберите город.'); return; }
							refs.wxNote.textContent = tr('Определяю…');
							navigator.geolocation.getCurrentPosition(function (pos) {
								set('wxLat', pos.coords.latitude.toFixed(2)); set('wxLon', pos.coords.longitude.toFixed(2)); wxCode = ''; refreshPanel();
								wxFetch().then(function (ok) { refs.wxNote.textContent = ok ? tr('Готово: ') + wxCode : tr('Не удалось получить погоду.'); });
							}, function () { refs.wxNote.textContent = tr('Нет доступа к месту (нужен HTTPS и разрешение). Выберите город.'); }, { timeout: 8000 });
						} }),
						h('button', { type: 'button', text: tr('Проверить'), onclick: function () { wxCode = ''; refs.wxNote.textContent = tr('Запрашиваю…'); wxFetch().then(function (ok) { refs.wxNote.textContent = ok ? tr('Сейчас: ') + wxCode : tr('Не получилось: сервис погоды недоступен (в России может быть нужен VPN).'); }); } })
					]),
					refs.wxNote = h('div', { 'class': 'nf-pop-ionote', role: 'status' })
				]),
				h('div', { 'class': 'nf-pop-sec' }, look),
				h('label', { 'class': 'nf-pop-row' }, [ h('span', { text: tr('Анимации') }), h('span', { 'class': 'cbi-checkbox' }, [ refs.motion ]) ]),
				h('label', { 'class': 'nf-pop-row' }, [ h('span', { text: tr('Выключать анимации на слабых телефонах') }), h('span', { 'class': 'cbi-checkbox' }, [ refs.liteAuto ]) ])
			]),
			pane('login', [ more ]),
			pane('ov', [ ov, ovLay, ordBox, thrBox ]),
			pane('more', [
				ui,
				h('div', { 'class': 'nf-pop-sec' }, [
					h('div', { 'class': 'nf-pop-l', text: tr('Копия настроек') }),
					h('div', { 'class': 'nf-pop-note', text: tr('Настройки автоматически сохраняются на роутере и подтягиваются в других браузерах после входа в LuCI.') }),
					h('div', { 'class': 'nf-pop-io' }, [
						h('button', { type: 'button', text: tr('На роутер'), onclick: function () { syncNote(tr('Отправляю…')); pushNow(true); } }),
						h('button', { type: 'button', text: tr('С роутера'), onclick: function () { syncNote(tr('Загружаю…')); pull(true).then(function () { syncNote(tr('Настройки взяты с роутера.')); }); } })
					]),
					refs.syncNote,
					h('div', { 'class': 'nf-pop-io' }, [
						h('button', { type: 'button', text: tr('В файл'), onclick: exportPrefs }),
						h('button', { type: 'button', text: tr('Из файла'), onclick: function () { refs.file.click(); } }),
						refs.file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: function (ev) { importPrefs(ev.target.files && ev.target.files[0]); ev.target.value = ''; } })
					]),
					refs.ioNote = h('div', { 'class': 'nf-pop-ionote', role: 'status' })
				]),
				h('div', { 'class': 'nf-pop-sec nf-backup-sec' }, [
					h('div', { 'class': 'nf-pop-l', text: tr('Резервная копия настроек роутера') }),
					h('div', { 'class': 'nf-pop-note', text: tr('Создаёт архив настроек Nightfall на роутере и сразу скачивает его на устройство. Для восстановления выберите ранее сохранённый архив. Секреты Telegram и сетевые настройки OpenWrt в архив не входят.') }),
					h('div', { 'class': 'nf-pop-io' }, [
						h('button', { type: 'button', text: tr('Создать и скачать'), onclick: createAndDownloadBackup }),
						h('button', { type: 'button', text: tr('Выбрать архив'), onclick: function () { refs.backupFile.click(); } }),
						refs.backupFile = h('input', { type: 'file', accept: '.tar.gz,application/gzip,application/x-gzip', hidden: true, onchange: function (ev) { uploadAndPreviewBackup(ev.target.files && ev.target.files[0]); ev.target.value = ''; } })
					]),
					h('div', { 'class': 'nf-pop-io' }, [ refs.backupApply = h('button', { type: 'button', text: tr('Восстановить настройки'), hidden: true, onclick: applyUploadedBackup }) ]),
					refs.backupNote = h('div', { 'class': 'nf-pop-ionote', role: 'status', 'aria-live': 'polite' })
				]),
				h('div', { 'class': 'nf-pop-sec nf-pop-about' }, [
					h('div', { 'class': 'nf-pop-l', text: tr('О теме') }),
					refs.ver = h('div', { 'class': 'nf-ver' }),
					h('label', { 'class': 'nf-pop-row' }, [ h('span', { text: tr('Проверять обновления раз в неделю') }), h('span', { 'class': 'cbi-checkbox' }, [ refs.upd = h('input', { type: 'checkbox', onchange: function (ev) { set('updCheck', ev.target.checked); } }) ]) ]),
					h('div', { 'class': 'nf-pop-io' }, [
						h('button', { type: 'button', text: tr('Что нового'), onclick: showWhatsNew }),
						h('button', { type: 'button', text: tr('Проверить'), onclick: function () { checkUpdate(true); } }),
						h('a', { 'class': 'nf-pop-btn', href: 'https://github.com/' + REPO + '/releases', target: '_blank', rel: 'noopener', text: tr('Страница релизов') })
					]),
					refs.updNote = h('div', { 'class': 'nf-pop-ionote', role: 'status' })
				]),
				h('button', { type: 'button', 'class': 'nf-pop-reset', text: tr('Сбросить всё'), onclick: function () {
					prefs = Object.assign({}, DEFAULTS); save(); applyAll(); refreshPanel();
				} })
			])
		]);
		showTab(tabNow);

		pop.addEventListener('input', function (ev) { if (ev.target.type === 'range') paintRange(ev.target); });
		document.body.appendChild(pop);
		var IC = { [tr('Стиль')]: 'style', [tr('Режим')]: 'mode', [tr('Цвет акцента')]: 'color', [tr('Фон')]: 'bg', [tr('Погода для фона')]: 'wx', [tr('Копия настроек')]: 'sync', [tr('О теме')]: 'info',
			[tr('Экран входа')]: 'login', [tr('Что показывать на «Обзоре»')]: 'ov', [tr('Раскладка карточек')]: 'ov', [tr('Порядок плиток «Сейчас»')]: 'ov', [tr('Пороги цвета плиток')]: 'ov', [tr('Интерфейс')]: 'ui', [tr('Карточки на входе')]: 'login', [tr('Поделиться темой')]: 'sync' };
		[].forEach.call(pop.querySelectorAll('.nf-pop-l'), function (l) { var k = IC[l.textContent.trim()]; if (k) l.setAttribute('data-ic', k); });
		refreshPanel();
	}


	/* ---------- редактор своей темы ----------
	 * Окно с цветами, скруглением, шрифтом и тенями. Страница вокруг и есть предпросмотр: всё применяется сразу.
	 * Тему можно отправить другому текстом-кодом (одна строка) и применить у него. */
	var ed = null, edRefs = {};
	var CODE_KEYS = [ 'mode', 'accent', 'style', 'bg', 'bgScale', 'snowDensity', 'snowWind', 'snowPile', 'snowInteraction', 'radius', 'density', 'font', 'glass', 'glassTone', 'glassBlur', 'glassAlpha', 'chart', 'chartSmooth', 'chartPal', 'chartW', 'chartGrid', 'chartThr', 'chartShine', 'cusOn', 'cusBg', 'cusCard', 'cusText', 'cusRadius', 'cusFont', 'cusShadow' ];
	function themeCode() {
		var o = {}; CODE_KEYS.forEach(function (k) { o[k] = prefs[k]; });
		var js = JSON.stringify(o), b;
		try { b = window.btoa(unescape(encodeURIComponent(js))); } catch (e) { b = ''; }
		return 'NF1:' + b;
	}
	function applyCode(txt) {
		var m = /^\s*NF1:([A-Za-z0-9+\/=]+)\s*$/.exec(String(txt || ''));
		if (!m) return tr('Это не код темы Nightfall (он начинается с NF1:).');
		var src = null;
		try { src = JSON.parse(decodeURIComponent(escape(window.atob(m[1])))); } catch (e) { return tr('Код повреждён.'); }
		var clean = src && typeof src === 'object' ? cleanPrefs(src) : null;
		if (!clean) return tr('В коде нет настроек темы.');
		var out = {}; CODE_KEYS.forEach(function (k) { if (Object.prototype.hasOwnProperty.call(clean, k)) out[k] = clean[k]; });
		normalizeLegacyAnimation(out);
		Object.assign(prefs, out, { preset: '' }); save(); applyAll(); refreshPanel(); refreshEditor();
		return '';
	}
	function refreshEditor() {
		if (!ed) return;
		edRefs.on.checked = !!prefs.cusOn;
		ed.toggleAttribute('data-off', !prefs.cusOn);
		[ [ 'cusBg', '#f3f3f3', '#202020' ], [ 'cusCard', '#fcfcfc', '#2b2b2b' ], [ 'cusText', '#1a1a1a', '#ffffff' ] ].forEach(function (c) {
			edRefs[c[0]].value = hex6(prefs[c[0]]) || (isDark() ? c[2] : c[1]);
			edRefs[c[0] + 'x'].hidden = !hex6(prefs[c[0]]);
		});
		edRefs.base.light.setAttribute('aria-pressed', String(!isDark())); edRefs.base.dark.setAttribute('aria-pressed', String(isDark()));
		edRefs.radius.value = String(+prefs.cusRadius || 0); paintRange(edRefs.radius);
		[ [ 'cusFont', '' ], [ 'cusShadow', '' ] ].forEach(function (k) { Object.keys(edRefs[k[0]]).forEach(function (v) { edRefs[k[0]][v].setAttribute('aria-pressed', String((prefs[k[0]] || '') === (v === '_' ? '' : v))); }); });
		edRefs.color.value = hexToRgb(prefs.accent) ? prefs.accent : '#0067c0';
	}
	function openEditor() {
		if (!ed) buildEditor();
		if (pop) toggle(false);
		ed.classList.add('open'); refreshEditor();
		var x = ed.querySelector('.nf-pop-x'); if (x) x.focus();
	}
	function buildEditor() {
		function color(key, label) {
			var inp = edRefs[key] = h('input', { type: 'color', 'class': 'nf-color', 'aria-label': label, oninput: function (ev) { prefs.cusOn = true; set(key, ev.target.value); refreshEditor(); } });
			var x = edRefs[key + 'x'] = h('button', { type: 'button', 'class': 'nf-ed-x', title: tr('Вернуть как в теме'), 'aria-label': tr('Сбросить: ') + label, text: '↺', onclick: function () { set(key, ''); refreshEditor(); } });
			return h('div', { 'class': 'nf-ed-c' }, [ h('span', { text: label }), inp, x ]);
		}
		function seg(key, label, items) {
			var m = edRefs[key] = {};
			var el = h('div', { 'class': 'nf-seg nf-seg-wrap', role: 'group', 'aria-label': label }, items.map(function (i) {
				return m[i[0]] = h('button', { type: 'button', text: i[1], onclick: function () { prefs.cusOn = true; set(key, i[0] === '_' ? '' : i[0]); refreshEditor(); } });
			}));
			return [ h('div', { 'class': 'nf-pop-l', text: label }), el ];
		}
		edRefs.on = h('input', { type: 'checkbox', onchange: function (ev) { set('cusOn', ev.target.checked); refreshEditor(); } });
		edRefs.base = {
			light: h('button', { type: 'button', text: tr('Светлая основа'), onclick: function () { prefs.schedule = false; set('mode', 'light'); refreshEditor(); } }),
			dark: h('button', { type: 'button', text: tr('Тёмная основа'), onclick: function () { prefs.schedule = false; set('mode', 'dark'); refreshEditor(); } })
		};
		edRefs.color = h('input', { type: 'color', 'class': 'nf-color', 'aria-label': tr('Цвет акцента'), oninput: function (ev) { set('accent', ev.target.value); refreshEditor(); } });
		edRefs.radius = h('input', { type: 'range', min: '0', max: '28', step: '1', 'aria-label': tr('Скругление, пикселей'), oninput: function (ev) { prefs.cusOn = true; set('cusRadius', +ev.target.value); } });
		edRefs.radius.setAttribute('data-unit', 'px');
		edRefs.code = h('textarea', { 'class': 'nf-ed-code', rows: '3', spellcheck: 'false', 'aria-label': tr('Код темы'), placeholder: tr('Вставьте сюда код чужой темы (начинается с NF1:)') });
		edRefs.note = h('div', { 'class': 'nf-pop-ionote', role: 'status' });
		var note = function (t, bad) { edRefs.note.textContent = t; edRefs.note.classList.toggle('bad', !!bad); };
		var rngRow = h('label', { 'class': 'nf-rng' }, [ h('span', { 'class': 'nf-rng-t' }, [ h('span', { text: tr('Скругление углов') }), h('output', { 'class': 'nf-rng-v' }) ]), edRefs.radius ]);
		ed = h('div', { 'class': 'nf-pop nf-ed', role: 'dialog', 'aria-label': tr('Редактор темы') }, [
			h('div', { 'class': 'nf-pop-h' }, [ h('span', { text: tr('Редактор темы') }), h('button', { type: 'button', 'class': 'nf-pop-x', 'aria-label': tr('Закрыть'), title: tr('Закрыть'), text: '×', onclick: function () { ed.classList.remove('open'); } }) ]),
			h('div', { 'class': 'nf-pop-note', text: tr('Изменения видны сразу на этой странице. Выберите основу и подстройте цвета, форму и шрифт.') }),
			h('label', { 'class': 'nf-pop-row' }, [ h('span', { text: tr('Использовать свою тему') }), h('span', { 'class': 'cbi-checkbox' }, [ edRefs.on ]) ]),
			h('div', { 'class': 'nf-seg', role: 'group', 'aria-label': tr('Основа') }, [ edRefs.base.light, edRefs.base.dark ]),
			h('div', { 'class': 'nf-ed-body' }, [
				color('cusBg', tr('Фон страницы')), color('cusCard', tr('Карточки')), color('cusText', tr('Текст')),
				h('div', { 'class': 'nf-ed-c' }, [ h('span', { text: tr('Акцент') }), edRefs.color ]),
				rngRow
			].concat(seg('cusFont', tr('Шрифт'), [ [ '_', tr('Как в теме') ], [ 'system', tr('Системный') ], [ 'rounded', tr('Округлый') ], [ 'humanist', tr('Мягкий') ], [ 'serif', tr('Засечки') ], [ 'mono', tr('Моно') ] ]),
				seg('cusShadow', tr('Тени карточек'), [ [ '_', tr('Как в теме') ], [ 'none', tr('Без теней') ], [ 'soft', tr('Мягкие') ], [ 'deep', tr('Глубокие') ] ]),
				[ h('div', { 'class': 'nf-ed-prev' }, [ h('b', { text: tr('Так выглядит карточка') }), h('span', { text: tr('Текст, ссылки и кнопки в выбранных цветах.') }), h('button', { type: 'button', 'class': 'cbi-button cbi-button-action', text: tr('Кнопка') }) ]) ])),
			h('div', { 'class': 'nf-pop-l', text: tr('Поделиться темой') }),
			edRefs.code,
			h('div', { 'class': 'nf-pop-io' }, [
				h('button', { type: 'button', text: tr('Показать код моей темы'), onclick: function () { edRefs.code.value = themeCode(); edRefs.code.select(); note(tr('Скопируйте код и отправьте: на другом роутере вставьте его сюда и нажмите «Применить код».')); } }),
				h('button', { type: 'button', text: tr('Копировать'), onclick: function () {
					if (!edRefs.code.value) edRefs.code.value = themeCode(); edRefs.code.select();
					var ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* ignore */ }
					if (!ok && navigator.clipboard) { navigator.clipboard.writeText(edRefs.code.value).then(function () { note(tr('Код скопирован.')); }, function () { note(tr('Выделите код и скопируйте вручную.'), true); }); return; }
					note(ok ? tr('Код скопирован.') : tr('Выделите код и скопируйте вручную.'), !ok);
				} }),
				h('button', { type: 'button', text: tr('Применить код'), onclick: function () { var e = applyCode(edRefs.code.value); note(e || tr('Тема применена.'), !!e); } })
			]),
			edRefs.note,
			h('button', { type: 'button', 'class': 'nf-pop-reset', text: tr('Сбросить свою тему'), onclick: function () {
				[ 'cusBg', 'cusCard', 'cusText', 'cusFont', 'cusShadow' ].forEach(function (k) { prefs[k] = ''; }); prefs.cusRadius = 0; prefs.cusOn = false; save(); applyAll(); refreshPanel(); refreshEditor();
			} })
		]);
		ed.addEventListener('input', function (ev) { if (ev.target.type === 'range') paintRange(ev.target); });
		document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && ed.classList.contains('open')) ed.classList.remove('open'); });
		document.body.appendChild(ed);
	}

	/* ---------- резервная копия настроек Nightfall на роутере ---------- */
	var backupRestorePath = '', backupBusy = false;
	/* Backend /usr/libexec/nightfall-backup streams Russian progress/error
	   texts; rebuild the known shapes through catalog templates at display
	   time. Unknown texts pass through unchanged. */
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
		if (exact[tx]) return tr(tx);
		var m;
		if ((m = /^Архив загружен: (.+)$/.exec(tx))) return tr('Архив загружен: %s').format(m[1]);
		if ((m = /^архив не найден: (.+)$/.exec(tx))) return tr('архив не найден: %s').format(m[1]);
		if ((m = /^Ошибка: (.+)$/.exec(tx))) return tr('Ошибка: %s').format(m[1]);
		if ((m = /^Резервная копия создана: (.+)$/.exec(tx))) return tr('Резервная копия создана: %s').format(m[1]);
		if ((m = /^Файлов: (\d+)$/.exec(tx))) return tr('Файлов: %s').format(m[1]);
		if ((m = /^неполный base64-блок: (\d+) вместо (\d+) символов$/.exec(tx))) return tr('неполный base64-блок: %s вместо %s символов').format(m[1], m[2]);
		if ((m = /^неполный блок архива: (\d+) из (\d+) байт$/.exec(tx))) return tr('неполный блок архива: %s из %s байт').format(m[1], m[2]);
		if ((m = /^не удалось подготовить (.+)$/.exec(tx))) return tr('не удалось подготовить %s').format(m[1]);
		if ((m = /^не удалось скопировать (.+)$/.exec(tx))) return tr('не удалось скопировать %s').format(m[1]);
		if ((m = /^не удалось создать каталог (.+)$/.exec(tx))) return tr('не удалось создать каталог %s').format(m[1]);
		if ((m = /^небезопасный тип текущего файла (\/etc\/\S+); восстановление остановлено$/.exec(tx))) return tr('небезопасный тип текущего файла %s; восстановление остановлено').format(m[1]);
		if ((m = /^не удалось сохранить текущий файл (\/etc\/\S+)$/.exec(tx))) return tr('не удалось сохранить текущий файл %s').format(m[1]);
		if ((m = /^Ошибка установки (\/etc\/\S+)\. Возвращаю исходные настройки…$/.exec(tx))) return tr('Ошибка установки %s. Возвращаю исходные настройки…').format(m[1]);
		if ((m = /^Хранилище: USB\/SD \((\S+)\); оставляем последние (\d+) копий\.$/.exec(tx))) return tr('Хранилище: USB/SD (%s); оставляем последние %s копий.').format(m[1], m[2]);
		if ((m = /^Хранилище: временное \((\S+)\); постоянный USB\/SD не обнаружен или PERSIST_DIR не настроен\.$/.exec(tx))) return tr('Хранилище: временное (%s); постоянный USB/SD не обнаружен или PERSIST_DIR не настроен.').format(m[1]);
		return tx;
	}

	function trBackupOut(tx) {
		if (typeof tx !== 'string') return tx;
		return tx.split('\n').map(trBackup).join('\n');
	}

	function backupNote(text, bad) {
		if (!refs.backupNote) return;
		refs.backupNote.textContent = trBackupOut(text);
		refs.backupNote.classList.toggle('bad', !!bad);
	}
	function backupExec(args) {
		var env = sid();
		if (!env || !window.fetch) return Promise.reject(new Error(tr('Сначала войдите в LuCI.')));
		return window.fetch(env.ubuspath || '/ubus/', { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'call', params: [ env.sessionid, 'file', 'exec', { command: '/usr/libexec/nightfall-backup', params: args } ] })
		}).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (j) {
			var res = j && j.result;
			if (!res || res[0] !== 0) throw new Error(res && res[0] === 6 ? tr('Нет прав на резервное копирование. Выйдите и войдите в LuCI заново.') : (j && j.error && j.error.message) || tr('Ошибка вызова роутера.'));
			var data = res[1] || {};
			if (data.code !== undefined && +data.code !== 0) throw new Error(String(data.stderr || data.stdout || tr('Команда завершилась с ошибкой.')).trim());
			return String(data.stdout || '').replace(/\s+$/, '');
		});
	}
	function backupBusyState(on) {
		backupBusy = !!on;
		if (!pop) return;
		Array.prototype.forEach.call(pop.querySelectorAll('.nf-backup-sec button'), function (b) { b.disabled = backupBusy; });
	}
	function decodeBackupChunk(b64) {
		var raw = window.atob(b64), bytes = new Uint8Array(raw.length);
		for (var i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
		return bytes;
	}
	function saveBackupBlob(parts, name) {
		var blob = new Blob(parts, { type: 'application/gzip' }), url = URL.createObjectURL(blob), a = h('a', { href: url, download: name });
		a.addEventListener('click', function (ev) { ev.stopPropagation(); });
		document.body.appendChild(a); a.click();
		window.setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
	}
	function createAndDownloadBackup() {
		if (backupBusy) return;
		backupBusyState(true); backupNote(tr('Создаю резервную копию…'));
		backupExec([ 'create' ]).then(function (out) {
			var m = out.match(/Резервная копия создана:\s*(\/[^\s]+\.tar\.gz)/);
			if (!m) throw new Error(out || tr('Роутер не сообщил путь к архиву.'));
			var name = m[1].split('/').pop(), parts = [], offset = 0, chunkSize = 24576;
			return backupExec([ 'download-info', name ]).then(function (info) {
				var sm = info.match(/(?:^|\s)size=(\d+)(?:\s|$)/), hm = info.match(/(?:^|\s)sha256=([a-f0-9]{64})(?:\s|$)/i);
				if (!sm || !hm) throw new Error(tr('Роутер не сообщил размер и контрольную сумму архива.'));
				var expectedSize = Number(sm[1]), expectedHash = hm[1].toLowerCase();
				if (!isFinite(expectedSize) || expectedSize < 1 || expectedSize > 5 * 1024 * 1024) throw new Error(tr('Недопустимый размер архива: ') + expectedSize + tr(' байт.'));
				backupNote(tr('Архив создан (') + expectedSize + tr(' байт). Скачиваю на устройство…'));
				function next() {
					if (offset >= expectedSize) return Promise.resolve();
					return backupExec([ 'download', name, String(offset), String(chunkSize) ]).then(function (b64) {
						if (!b64) throw new Error(tr('Роутер вернул пустой блок на смещении ') + offset + tr(' из ') + expectedSize + tr(' байт.'));
						var bytes = decodeBackupChunk(b64), expectedChunk = Math.min(chunkSize, expectedSize - offset);
						if (bytes.length !== expectedChunk) throw new Error(tr('Получен неполный блок: ') + bytes.length + tr(' из ') + expectedChunk + tr(' байт.'));
						parts.push(bytes); offset += bytes.length;
						backupNote(tr('Скачано ') + Math.round(offset / expectedSize * 100) + '%…');
						return next();
					});
				}
				return next().then(function () {
					var blob = new Blob(parts, { type: 'application/gzip' });
					if (blob.size !== expectedSize) throw new Error(tr('Размер скачанного файла не совпадает: ') + blob.size + tr(' из ') + expectedSize + tr(' байт.'));
					if (!parts.length || parts[0].length < 2 || parts[0][0] !== 31 || parts[0][1] !== 139) throw new Error(tr('Полученный файл не имеет заголовка gzip.'));
					/* SHA-256 сверяем там, где браузер разрешает Web Crypto (обычно HTTPS/localhost). */
					var verifyHash = Promise.resolve(false);
					if (window.crypto && window.crypto.subtle && blob.arrayBuffer) {
						verifyHash = blob.arrayBuffer().then(function (buffer) {
							return window.crypto.subtle.digest('SHA-256', buffer);
						}).then(function (digest) {
							var actualHash = Array.prototype.map.call(new Uint8Array(digest), function (v) { return ('0' + v.toString(16)).slice(-2); }).join('');
							if (actualHash !== expectedHash) throw new Error(tr('SHA-256 скачанного файла не совпадает с роутером.'));
							return true;
						});
					}
					return verifyHash.then(function (hashChecked) {
						/* В браузерах с DecompressionStream дополнительно проверяем gzip CRC и длину потока. */
						if (window.DecompressionStream && blob.stream && window.Response) {
							return new window.Response(blob.stream().pipeThrough(new window.DecompressionStream('gzip'))).arrayBuffer().then(function () {
								saveBackupBlob(parts, name);
								backupNote(tr('Резервная копия скачана и проверена: ') + name + ' (' + expectedSize + tr(' байт). ') + (hashChecked ? tr('SHA-256 подтверждён.') : tr('SHA-256 роутера: ') + expectedHash));
							}).catch(function () { throw new Error(tr('Проверка gzip не пройдена: архив повреждён или скачан не полностью.')); });
						}
						saveBackupBlob(parts, name);
						backupNote(tr('Резервная копия скачана: ') + name + ' (' + expectedSize + tr(' байт). ') + (hashChecked ? tr('SHA-256 подтверждён.') : tr('SHA-256 роутера: ') + expectedHash));
					});
				});
			});
		}).catch(function (e) { backupNote(tr('Не удалось создать или скачать архив: ') + e.message, true); }).then(function () { backupBusyState(false); }, function (e) { backupNote(tr('Ошибка: ') + e.message, true); backupBusyState(false); });
	}
	function readFileChunk(file, start, end) {
		return new Promise(function (resolve, reject) {
			var rd = new FileReader();
			rd.onload = function () { var s = String(rd.result || ''), i = s.indexOf(','); resolve(i >= 0 ? s.slice(i + 1) : ''); };
			rd.onerror = function () { reject(new Error(tr('Не удалось прочитать выбранный файл.'))); };
			rd.readAsDataURL(file.slice(start, end));
		});
	}
	function uploadAndPreviewBackup(file) {
		if (!file || backupBusy) return;
		if (!/\.tar\.gz$/i.test(file.name) || file.size < 1 || file.size > 5 * 1024 * 1024) { backupNote(tr('Выберите архив .tar.gz размером до 5 МБ.'), true); return; }
		var id = (Date.now().toString(16) + Math.floor(Math.random() * 0xffffffff).toString(16)).slice(-8).toLowerCase();
		backupRestorePath = ''; refs.backupApply.hidden = true;
		backupBusyState(true); backupNote(tr('Подготавливаю загрузку архива…'));
		var chunkSize = 24576, offset = 0;
		backupExec([ 'upload-start', id ]).then(function sendNext() {
			if (offset >= file.size) return backupExec([ 'upload-finish', id ]);
			var start = offset, end = Math.min(file.size, start + chunkSize);
			return readFileChunk(file, start, end).then(function (b64) {
				return backupExec([ 'upload-chunk', id, b64 ]).then(function () { offset = end; backupNote(tr('Загружено ') + Math.round(offset / file.size * 100) + '%…'); return sendNext(); });
			});
		}).then(function (out) {
			var m = out.match(/Архив загружен:\s*(\/[^\s]+\.tar\.gz)/);
			if (!m) throw new Error(out || tr('Не удалось проверить загруженный архив.'));
			backupRestorePath = m[1]; refs.backupApply.hidden = false;
			backupNote(out + tr('\nАрхив проверен. Нажмите «Восстановить настройки», когда будете готовы.'));
		}).catch(function (e) {
			backupExec([ 'upload-abort', id ]).catch(function () {});
			backupNote(tr('Загрузка или проверка не удалась: ') + e.message, true);
		}).then(function () { backupBusyState(false); });
	}
	function applyUploadedBackup() {
		if (!backupRestorePath || backupBusy) return;
		if (!window.confirm(tr('Восстановить настройки Nightfall из выбранного архива? Текущие настройки Nightfall будут заменены. Сетевые настройки OpenWrt не меняются; текущий TG_TOKEN сохраняется.'))) return;
		backupBusyState(true); backupNote(tr('Восстанавливаю настройки…'));
		backupExec([ 'restore', backupRestorePath, 'apply' ]).then(function (out) {
			backupNote(out + tr('\nПерезагрузите страницу LuCI, чтобы применить настройки персонализации.'));
			backupRestorePath = ''; refs.backupApply.hidden = true;
		}).catch(function (e) { backupNote(tr('Восстановление не выполнено: ') + e.message, true); }).then(function () { backupBusyState(false); });
	}

	/* ---------- экспорт и импорт настроек вида одним файлом ---------- */
	function ioNote(text, bad) {
		if (!refs.ioNote) return;
		refs.ioNote.textContent = text; refs.ioNote.classList.toggle('bad', !!bad);
		window.clearTimeout(ioNote.t); ioNote.t = window.setTimeout(function () { refs.ioNote.textContent = ''; }, 6000);
	}
	function exportPrefs() {
		var out = {};
		Object.keys(DEFAULTS).forEach(function (k) { out[k] = prefs[k]; });
		var blob = new Blob([ JSON.stringify({ app: 'nightfall', v: 1, prefs: out }, null, 2) ], { type: 'application/json' });
		var a = h('a', { href: URL.createObjectURL(blob), download: 'nightfall-settings.json' });
		a.addEventListener('click', function (ev) { ev.stopPropagation(); });   /* иначе панель решит, что кликнули снаружи, и закроется */
		document.body.appendChild(a); a.click();
		window.setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
		ioNote(tr('Файл nightfall-settings.json сохранён.'));
	}
	/* из файла берём только известные ключи с тем же типом значения, цвета и время проверяем по шаблону */
	function cleanPrefs(src) {
		var out = {}, n = 0;
		Object.keys(DEFAULTS).forEach(function (k) {
			if (!Object.prototype.hasOwnProperty.call(src, k)) return;
			var v = src[k], d = DEFAULTS[k];
			if (typeof v !== typeof d) return;
			if (typeof v === 'string') {
				if (v.length > 32) return;
				if ((k === 'accent' || k === 'cusBg' || k === 'cusCard' || k === 'cusText') && v !== '' && !/^#[0-9a-fA-F]{6}$/.test(v)) return;
				if ((k === 'nightFrom' || k === 'dayFrom') && !/^\d\d:\d\d$/.test(v)) return;
				if (k !== 'accent' && k !== 'cusBg' && k !== 'cusCard' && k !== 'cusText' && k !== 'nightFrom' && k !== 'dayFrom' && !/^[A-Za-z0-9_-]*$/.test(v)) return;
			}
			if (typeof v === 'number' && (!isFinite(v) || v < 0 || v > 1000 || (k === 'cusRadius' && v > 28))) return;
			out[k] = v; n++;
		});
		return n ? out : null;
	}
	function importPrefs(file) {
		if (!file) return;
		if (file.size > 65536) { ioNote(tr('Файл слишком большой для файла настроек.'), true); return; }
		var rd = new FileReader();
		rd.onload = function () {
			var d = null;
			try { d = JSON.parse(String(rd.result)); } catch (e) { /* ниже сообщим */ }
			var src = d && typeof d === 'object' ? (d.prefs || d.p || d) : null;
			var clean = src && typeof src === 'object' ? cleanPrefs(src) : null;
			if (!clean) { ioNote(tr('Это не файл настроек Nightfall.'), true); return; }
			prefs = Object.assign({}, DEFAULTS, clean); save(); applyAll(); refreshPanel();
			ioNote(tr('Настройки загружены.'));
		};
		rd.onerror = function () { ioNote(tr('Не удалось прочитать файл.'), true); };
		rd.readAsText(file);
	}

	/* ---------- версия темы и проверка обновлений ----------
	 * Версия лежит в version.json рядом с темой (её пишет сборка релиза). Раз в неделю браузер (не роутер) спрашивает у GitHub,
	 * какой релиз последний, и сравнивает номера. Ставить ничего не будет: только подсказка. Отключается в панели. */
	var REPO = 'Nikolai752/nightfall-openwrt', UKEY = 'nightfall-upd-v', verInfo = null;
	function versionParts(s) {
		var m = /^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/i.exec(String(s || '').trim());
		if (!m) return null;
		return { core: [ +m[1] || 0, +m[2] || 0, +m[3] || 0 ], pre: m[4] ? m[4].split('.') : null };
	}
	function isNewer(a, b) {   /* b новее a? Стабильный релиз новее prerelease той же версии. */
		var x = versionParts(a), y = versionParts(b);
		if (!x || !y) return false;
		for (var i = 0; i < 3; i++) if (x.core[i] !== y.core[i]) return y.core[i] > x.core[i];
		if (!x.pre && y.pre) return false;
		if (x.pre && !y.pre) return true;
		if (!x.pre && !y.pre) return false;
		for (var j = 0; j < Math.max(x.pre.length, y.pre.length); j++) {
			if (j >= x.pre.length) return true;
			if (j >= y.pre.length) return false;
			var xi = x.pre[j], yi = y.pre[j], xn = /^\d+$/.test(xi), yn = /^\d+$/.test(yi);
			if (xn && yn) { if (+xi !== +yi) return +yi > +xi; }
			else if (xn !== yn) return xn;
			else if (xi !== yi) return yi > xi;
		}
		return false;
	}
	function updCache() { try { return JSON.parse(window.localStorage.getItem(UKEY) || 'null'); } catch (e) { return null; } }
	function updAvail() { var c = updCache(); return verInfo && c && c.tag && isNewer(verInfo.version, c.tag) ? c.tag : ''; }
	function paintVer() {
		var tag = updAvail();
		if (refs.ver) refs.ver.textContent = verInfo ? 'Nightfall v' + verInfo.version + (verInfo.build ? tr(' · сборка ') + verInfo.build : '') : tr('Версия не определена (файл version.json не найден)');
		if (refs.updNote && tag) { refs.updNote.textContent = tr('Доступна %s. ').format(fullTag(tag)); refs.updNote.classList.remove('bad'); refs.updNote.appendChild(h('a', { href: '#', text: tr('Обновить'), onclick: function (ev) { ev.preventDefault(); offerUpdate(true); } })); }
		document.querySelectorAll('.nf-pers-main').forEach(function (b) { b.classList.toggle('nf-has-upd', !!tag); });
	}
	function loadVer() {
		if (!window.fetch) return;
		window.fetch(BASE + 'version.json?' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
			verInfo = d && typeof d.version === 'string' ? d : null; paintVer(); checkWhatsNew(); loginCheck();
		}).catch(function () { /* без версии просто не показываем */ });
	}
	/* Номер последнего релиза берём сначала из latest.json в репозитории (raw.githubusercontent.com, лимитов нет;
	 * файл обновляет сборка релиза), а если не вышло — из API GitHub (у него лимит 60 запросов в час на адрес). */
	function getLatestTag() {
		function ok(t) { return typeof t === 'string' && /^v?\d+(\.\d+){0,2}$/.test(t) ? t : ''; }
		return window.fetch('https://raw.githubusercontent.com/' + REPO + '/main/latest.json?' + Math.floor(Date.now() / 300000), { cache: 'no-store' })
			.then(function (r) { if (!r.ok) throw new Error('raw'); return r.json(); })
			.then(function (d) { var t = ok(d && d.version); if (!t) throw new Error('raw-tag'); return t; })
			.catch(function () {
				return window.fetch('https://api.github.com/repos/' + REPO + '/releases/latest', { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' })
					.then(function (r) { if (!r.ok) throw new Error('api'); return r.json(); })
					.then(function (d) { var t = ok(d && d.tag_name); if (!t) throw new Error('api-tag'); return t; });
			});
	}
	function checkUpdate(manual, announce) {
		if (!window.fetch) return;
		if (manual && refs.updNote) { refs.updNote.textContent = tr('Проверяю…'); refs.updNote.classList.remove('bad'); }
		getLatestTag().then(function (tag) {
			try { window.localStorage.setItem(UKEY, JSON.stringify({ tag: tag, t: Date.now() })); } catch (e) { /* ignore */ }
			paintVer(); if (announce) offerUpdate(false);
			if (manual && refs.updNote && !updAvail()) { refs.updNote.textContent = tr('Установлена последняя версия (%s).').format(/^v/i.test(tag) ? tag : 'v' + tag); refs.updNote.classList.remove('bad'); }
		}).catch(function () {
			if (announce) offerUpdate(false);
			if (manual && refs.updNote) { refs.updNote.textContent = tr('Не удалось проверить: GitHub не ответил или исчерпан лимит запросов. Попробуйте позже.'); refs.updNote.classList.add('bad'); }
		});
	}

	/* Backend /usr/libexec/nightfall-update streams Russian progress/error
	   texts; rebuild the known shapes through catalog templates at display
	   time. Unknown texts pass through unchanged. Rollback composites embed
	   the original error message, which is translated recursively. */
	function trUpd(tx) {
		if (typeof tx !== 'string') return tx;
		var exact = {
			'Запуск': 1, 'Скачиваю архив': 1, 'Скачиваю контрольную сумму': 1,
			'Проверяю контрольную сумму': 1, 'Проверяю подпись': 1,
			'Сохраняю копию текущих файлов': 1, 'Устанавливаю': 1,
			'Архив повреждён.': 1, 'В архиве недопустимые пути.': 1,
			'В архиве нет файла версии.': 1, 'В архиве нет файлов темы Nightfall.': 1,
			'В архиве обнаружены недопустимые ссылки или специальные файлы.': 1,
			'В архиве отсутствует корректный файл версии.': 1,
			'Контрольная сумма не совпала, архив не установлен.': 1,
			'Не найден curl. Установите его командой: apk add curl': 1,
			'Не найден usign, подпись релиза проверить нечем.': 1,
			'Не удалось проверить типы записей архива.': 1,
			'Не удалось скачать архив. Проверьте подключение к интернету.': 1,
			'Не удалось создать рабочую папку.': 1,
			'Не удалось сохранить копию текущих файлов.': 1,
			'Ошибка распаковки.': 1,
			'Подпись релиза не подходит, архив не установлен.': 1,
			'После установки версия не совпала с версией архива; прежние файлы возвращены.': 1,
			'После установки не найдена версия темы.': 1,
			'У релиза нет подписи, обновление остановлено.': 1,
			'У релиза нет файла контрольной суммы, обновление остановлено.': 1
		};
		if (exact[tx]) return tr(tx);
		var m;
		if ((m = /^Установлено: (.+) -> (.+)$/.exec(tx))) return tr('Установлено: %s -> %s').format(m[1], m[2]);
		if ((m = /^(.+?) Изменения отменены, прежние файлы восстановлены\.$/.exec(tx))) return trUpd(m[1]) + ' ' + tr('Изменения отменены, прежние файлы восстановлены.');
		if ((m = /^(.+?) КРИТИЧЕСКАЯ ОШИБКА: автоматический откат НЕ выполнен полностью\. Требуется ручное восстановление из резервной копии\.$/.exec(tx))) return trUpd(m[1]) + ' ' + tr('КРИТИЧЕСКАЯ ОШИБКА: автоматический откат НЕ выполнен полностью. Требуется ручное восстановление из резервной копии.');
		return tx;
	}

	/* ---------- обновление из интерфейса ----------
	 * Окно «Доступна новая версия» -> роутер сам скачивает релиз и ставит его (/usr/libexec/nightfall-update,
	 * проверка sha256, откат при ошибке) -> окно «Установлено» и выход из сессии (права обновляются при входе) ->
	 * после входа окно «Что нового» из CHANGELOG.md. Для скачивания на роутере нужен curl (apk add curl). */
	var SKIPKEY = 'nightfall-upd-skip', SEENKEY = 'nightfall-seen-ver', ACKKEY = 'nightfall-whatsnew-ack-v1', updModal = null, updBusy = false;
	function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
	function lsSet(k, v) { try { if (v === null) window.localStorage.removeItem(k); else window.localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
	function fullTag(t) { return /^v/i.test(t) ? t : 'v' + t; }
	function updExec(arg) {
		var env = sid();
		if (!env || !window.fetch) return Promise.reject(new Error('nosession'));
		return window.fetch(env.ubuspath || '/ubus/', { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'call', params: [ env.sessionid, 'file', 'exec', { command: '/usr/libexec/nightfall-update', params: [ arg ] } ] }) })
			.then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); })
			.then(function (d) {
				var res = d && d.result;
				if (!res || res[0] !== 0 || !res[1]) throw new Error('denied');
				try { return JSON.parse(res[1].stdout || ''); } catch (e) { throw new Error('parse'); }
			});
	}
	document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && updModal && !updBusy && updModal.querySelector('.nf-upd-card')) closeUpd(); });
	function closeUpd() { if (updModal) { updModal.remove(); updModal = null; } document.documentElement.classList.remove('nf-upd-open'); }
	function openUpd(title, kids, wide) {
		closeUpd();
		var box = h('div', { 'class': 'nf-upd-box' + (wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, (kids[0] && kids[0].classList && kids[0].classList.contains('nf-upd-hero') ? [] : [ h('h4', { text: title }) ]).concat(kids));
		updModal = h('div', { 'class': 'nf-upd-modal' }, [ box ]);
		document.body.appendChild(updModal);
		document.documentElement.classList.add('nf-upd-open');
		return box;
	}
	/* CHANGELOG.md: разделы «## v1.0.9 ...», внутри пункты «- ...» и подзаголовки «### ...» */
	/* CHANGELOG.md is multilingual: every release has a Russian block, then blocks introduced
	 * by "### English" / "### 中文" markers (optionally under their own "## v…" heading).
	 * Keep only the block matching the LuCI interface language so the dialog stays short. */
	function nfUiLang() {
		var l = (document.documentElement.lang || '').toLowerCase();
		if (l.indexOf('zh') === 0) return 'zh';
		if (l.indexOf('ru') === 0) return 'ru';
		return 'en';
	}
	function filterChangelogLang(md) {
		var want = nfUiLang();
		var pref = want === 'zh' ? [ 'zh', 'en', 'ru' ] : want === 'ru' ? [ 'ru', 'en', 'zh' ] : [ 'en', 'ru', 'zh' ];
		var versions = [], curV = null, curLang = 'ru', curBlock = null;
		function newBlock() {
			curBlock = { lang: curLang, lines: [] };
			if (curV) curV.blocks.push(curBlock);
		}
		String(md || '').split(/\r?\n/).forEach(function (ln) {
			var m = /^##\s+v?(\d+(?:\.\d+){0,2})\b/.exec(ln);
			if (m) {
				if (!curV || curV.v !== m[1]) {
					curV = { v: m[1], blocks: [] };
					versions.push(curV);
					curLang = 'ru';
				}
				newBlock();
				curBlock.lines.push(ln);
				return;
			}
			var h = /^###\s*(.+?)\s*$/.exec(ln);
			if (h && curV) {
				if (/中文|汉语|chinese/i.test(h[1])) curLang = 'zh';
				else if (/english/i.test(h[1])) curLang = 'en';
				newBlock();
				return;
			}
			if (curBlock) curBlock.lines.push(ln);
		});
		var out = [];
		versions.forEach(function (v) {
			var byLang = {};
			var heads = {};
			v.blocks.forEach(function (b) {
				if (!byLang[b.lang]) byLang[b.lang] = [];
				for (var i = 0; i < b.lines.length; i++) {
					byLang[b.lang].push(b.lines[i]);
					if (!heads[b.lang] && /^##\s/.test(b.lines[i])) heads[b.lang] = b.lines[i];
				}
			});
			var pick = null, pickHead = null;
			for (var p = 0; p < pref.length && !pick; p++) if (byLang[pref[p]] && byLang[pref[p]].length) pick = byLang[pref[p]], pickHead = heads[pref[p]];
			if (!pick) for (var k in byLang) if (!pick && byLang[k].length) pick = byLang[k], pickHead = heads[k];
			if (!pickHead) for (var q = 0; q < pref.length && !pickHead; q++) pickHead = heads[pref[q]];
			if (!pickHead) for (var h2 in heads) if (!pickHead && heads[h2]) pickHead = heads[h2];
			if (pick) {
				if (!pick.some(function (l) { return /^##\s/.test(l); }) && pickHead) out.push(pickHead);
				out = out.concat(pick);
			}
		});
		return out.join('\n');
	}
	function parseChangelog(md) {
		var out = [], cur = null;
		String(md || '').split(/\r?\n/).forEach(function (ln) {
			var m = /^##\s+v?(\d+(?:\.\d+){0,2})\b\s*(.*)$/.exec(ln);
			if (m) { cur = { v: m[1], t: m[2].replace(/^[\-–—·:\s]+/, ''), lines: [] }; out.push(cur); }
			else if (cur && ln.trim()) cur.lines.push(ln.trim());
		});
		return out;
	}
	/* **жирный** и `код` из CHANGELOG.md */
	function inlineMd(el, text) {
		String(text).split(/(\*\*[^*]+\*\*|`[^`]+`)/).forEach(function (part) {
			if (!part) return;
			if (/^\*\*[^*]+\*\*$/.test(part)) el.appendChild(h('b', { text: part.slice(2, -2) }));
			else if (/^`[^`]+`$/.test(part)) el.appendChild(h('code', { text: part.slice(1, -1) }));
			else el.appendChild(document.createTextNode(part));
		});
		return el;
	}
	/* тип пункта по первым словам: новое / исправлено / важно / улучшено */
	function lineKind(t) {
		var m = /^\[(Новое|Улучшено|Исправлено|Важно)\]\s*/i.exec(t), x;
		if (m) return { 'новое': [ 'new', tr('Новое') ], 'улучшено': [ 'imp', tr('Улучшено') ], 'исправлено': [ 'fix', tr('Исправлено') ], 'важно': [ 'warn', tr('Важно') ] }[m[1].toLowerCase()];
		x = t.replace(/^\*\*/, '');
		if (/^(Нужно|Важно|После обновления|Обновите)/i.test(x)) return [ 'warn', tr('Важно') ];
		if (/^(Исправ|Починил|Устранен)|больше не |не (дёргаются|обрывается|растягиваются|показывается)|пропал[аио]? |убран[аоы]? |без обрыва/i.test(x)) return [ 'fix', tr('Исправлено') ];
		if (/^(Нов|Добавл|Появил|Теперь|Число|Выбор|Можно|Окно|Редактор|Проверка)/i.test(x) || /^\*\*/.test(t)) return [ 'new', tr('Новое') ];
		return [ 'imp', tr('Улучшено') ];
	}
	function renderChanges(sections) {
		var wrap = h('div', { 'class': 'nf-upd-log' });
		sections.forEach(function (s) {
			var head = h('div', { 'class': 'nf-cl-head' }, [ h('span', { 'class': 'nf-cl-v', text: 'v' + s.v }) ]);
			if (s.t) head.appendChild(h('span', { 'class': 'nf-cl-t', text: s.t }));
			var sec = h('section', { 'class': 'nf-cl' }, [ head ]);
			s.lines.forEach(function (ln) {
				if (/^[-*]\s+/.test(ln)) {
					var txt = ln.replace(/^[-*]\s+/, ''), k = lineKind(txt); txt = txt.replace(/^\[(Новое|Улучшено|Исправлено|Важно)\]\s*/i, '');
					sec.appendChild(h('div', { 'class': 'nf-cl-row' }, [ h('span', { 'class': 'nf-cl-b ' + k[0], text: k[1] }), inlineMd(h('span', { 'class': 'nf-cl-x' }), txt) ]));
				} else sec.appendChild(h(/^###/.test(ln) ? 'h6' : 'p', { text: ln.replace(/^#+\s*/, '') }));
			});
			wrap.appendChild(sec);
		});
		return wrap;
	}
	/* карточка с «шапкой»: значок, заголовок, переход версий; по центру на компьютере, снизу на телефоне */
	function openCard(title, sub, from, to, body, btns, extra) {
		var chips = h('div', { 'class': 'nf-upd-vers' });
		if (from) chips.appendChild(h('span', { 'class': 'nf-upd-chip old', text: fullTag(from) }));
		if (from && to) chips.appendChild(h('span', { 'class': 'nf-upd-arrow', text: '→' }));
		if (to) chips.appendChild(h('span', { 'class': 'nf-upd-chip new', text: fullTag(to) }));
		var hero = h('div', { 'class': 'nf-upd-hero' }, [
			h('img', { 'class': 'nf-upd-logo', src: BASE + 'logo.svg', alt: '', width: 48, height: 48 }),
			h('div', { 'class': 'nf-upd-ht' }, [ h('h4', { text: title }), h('p', { text: sub || '' }), chips ])
		]);
		var box = openUpd(title, [ hero ].concat(body, [ h('div', { 'class': 'nf-upd-btns' }, btns) ]), true);
		box.classList.add('nf-upd-card');
		if (extra) box.parentNode.classList.add(extra);
		var first = box.querySelector('.nf-upd-go'); if (first) try { first.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
		return box;
	}
	function loadChangelog(url) {
		return window.fetch(url, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('nolog'); return r.text(); }).then(filterChangelogLang).then(parseChangelog);
	}
	function showWhatsNew() {
		if (!verInfo || !window.fetch) return;
		loadChangelog(BASE + 'CHANGELOG.md?' + Date.now()).then(function (all) {
			var list = all.filter(function (s) { return !isNewer(verInfo.version, s.v); }).slice(0, 4);
			if (!list.length) {
				openCard(tr('Что нового'), tr('История изменений'), null, verInfo.version, [
					h('p', { 'class': 'nf-upd-note', text: tr('Для установленной версии пока нет опубликованного раздела в CHANGELOG.md.') })
				], [ h('button', { type: 'button', 'class': 'nf-upd-go', text: tr('Закрыть'), onclick: closeUpd }) ]);
				return;
			}
			openCard(tr('Что нового'), tr('Панель обновлена'), list[list.length - 1].v, verInfo.version, [ renderChanges(list) ], [
				h('button', { type: 'button', 'class': 'nf-upd-go', text: tr('Понятно'), onclick: function () {
					lsSet(ACKKEY, verInfo.version); lsSet(SEENKEY, verInfo.version); closeUpd();
				} })
			]);
		}).catch(function () {
			openCard(tr('Что нового'), tr('Не удалось загрузить журнал'), null, verInfo.version, [
				h('p', { 'class': 'nf-upd-note', text: tr('CHANGELOG.md временно недоступен. Попробуйте ещё раз позже.') })
			], [ h('button', { type: 'button', 'class': 'nf-upd-go', text: tr('Закрыть'), onclick: closeUpd }) ]);
		});
	}
	/* После обновления показываем CHANGELOG. Версия считается просмотренной
	 * только после нажатия «Понятно», а не до сетевой загрузки файла.
	 * Это позволяет повторить попытку, если CHANGELOG временно недоступен.
	 */
	function checkWhatsNew() {
		if (!verInfo || document.body.classList.contains('nf-blank') || !window.fetch) return;
		var seen = lsGet(SEENKEY), ack = lsGet(ACKKEY), cur = verInfo.version;
		var legacy = !ack && !!seen;
		/* Первый запуск новой установки — без окна. Для существующих установок
		 * мигрируем старый маркер: прежний код мог отметить версию просмотренной
		 * ещё до загрузки CHANGELOG и навсегда потерять уведомление.
		 */
		if (!ack && !seen) { lsSet(SEENKEY, cur); lsSet(ACKKEY, cur); return; }
		if (ack && (ack === cur || !isNewer(ack, cur))) return;
		loadChangelog(BASE + 'CHANGELOG.md?' + Date.now()).then(function (all) {
			var list = legacy
				? all.filter(function (s) { return !isNewer(cur, s.v); }).slice(0, 4)
				: all.filter(function (s) { return isNewer(ack, s.v) && !isNewer(cur, s.v); }).slice(0, 4);
			if (!list.length) {
				/* Не подтверждаем просмотр: возможно, CHANGELOG ещё не опубликован вместе с релизом. */
				return;
			}
			openCard(tr('Что нового'), tr('Панель обновлена'), legacy ? list[list.length - 1].v : ack, cur, [ renderChanges(list) ], [
				h('button', { type: 'button', 'class': 'nf-upd-go', text: tr('Понятно'), onclick: function () {
					lsSet(ACKKEY, cur); lsSet(SEENKEY, cur); closeUpd();
				} })
			]);
		}).catch(function () { /* не отмечаем просмотренным: повторим после следующего входа */ });
	}
	function restartSession() {
		var env = window.L && window.L.env;
		lsSet(SKIPKEY, null);
		window.location.href = ((env && env.scriptname) || '/cgi-bin/luci') + '/admin/logout';
	}
	function runUpdate(tag) {
		if (updBusy) return;
		updBusy = true;
		var bar = h('i'), msg = h('p', { 'class': 'nf-upd-msg', text: tr('Запуск…') });
		openUpd(tr('Обновление Nightfall'), [ h('div', { 'class': 'nf-upd-bar' }, [ bar ]), msg, h('p', { 'class': 'nf-upd-note', text: tr('Не закрывайте страницу и не выключайте роутер.') }) ]);
		var errs = 0, t0 = Date.now(), lastPct = 0;
		function finish(ok, text, canRestart) {
			updBusy = false;
			var btns = [];
			if (canRestart) { lsSet(SEENKEY, verInfo ? verInfo.version : null); btns.push(h('button', { type: 'button', 'class': 'nf-upd-go', text: tr('Перезапустить сессию'), onclick: restartSession })); }
			else btns.push(h('button', { type: 'button', 'class': 'nf-upd-go', text: tr('Закрыть'), onclick: closeUpd }));
			openUpd(ok ? tr('Всё установилось') : tr('Обновление не выполнено'), [ h('p', { 'class': 'nf-upd-msg' + (ok ? '' : ' bad'), text: text }), h('div', { 'class': 'nf-upd-btns' }, btns) ]);
			if (canRestart) window.setTimeout(function () { if (updModal) restartSession(); }, 4000);
		}
		function poll() {
			updExec('status').then(function (s) {
				errs = 0;
				if (s.state === 'done') return finish(true, trUpd(s.msg || tr('Установлено.')) + tr(' Сейчас сессия перезапустится, войдите снова, чтобы применились все изменения.'), true);
				if (s.state === 'error' || s.state === 'rolledback') return finish(false, trUpd(s.msg) || tr('Неизвестная ошибка.'), false);
				if (s.state === 'idle' && Date.now() - t0 > 15000) return finish(false, tr('Обновление не запустилось.'), false);
				lastPct = Math.max(lastPct, +s.pct || 0);
				bar.style.width = lastPct + '%'; msg.textContent = trUpd(s.msg) || '…';
				window.setTimeout(poll, 1500);
			}).catch(function () {
				/* во время перезагрузки rpcd ответа может не быть: если установка уже шла, считаем её завершённой */
				errs++;
				if (errs >= 4 && lastPct >= 65) return finish(true, tr('Обновление, судя по всему, установлено (роутер перезапустил службу). Войдите снова.'), true);
				if (errs >= 8) return finish(false, tr('Нет ответа от роутера. Обновите страницу и проверьте версию.'), false);
				window.setTimeout(poll, 2000);
			});
		}
		lsSet(SEENKEY, verInfo ? verInfo.version : null);
		updExec('start').then(function () { window.setTimeout(poll, 1200); }).catch(function (e) {
			finish(false, e && e.message === 'denied' ? tr('Нет прав на запуск обновления. Выйдите и войдите снова, затем повторите; если не помогло, обновите вручную (install-update.sh).') : tr('Не удалось запустить обновление.'), false);
		});
	}
	var SNZKEY = 'nightfall-upd-snooze', LOGKEY = 'nightfall-upd-login';
	function offerUpdate(force) {
		var tag = updAvail();
		if (!tag || updBusy || document.body.classList.contains('nf-blank') || !sid()) return;
		if (!force && (updModal || lsGet(SNZKEY) === sid().sessionid)) return;      /* «Отложить» действует до следующего входа */
		var log = h('div', { 'class': 'nf-upd-more' }), loaded = false, moreBtn;
		function toggleMore() {
			var open = log.classList.toggle('open');
			moreBtn.textContent = open ? tr('Скрыть') : tr('Что изменится');
			box.classList.toggle('expanded', open);
			if (open && !loaded) {
				loaded = true;
				log.appendChild(h('p', { 'class': 'nf-upd-note', text: tr('Загружаю список изменений…') }));
				loadChangelog('https://raw.githubusercontent.com/' + REPO + '/main/CHANGELOG.md?' + Math.floor(Date.now() / 300000)).then(function (all) {
					var list = all.filter(function (x) { return verInfo && isNewer(verInfo.version, x.v) && !isNewer(tag, x.v); }).slice(0, 4);
					log.textContent = '';
					log.appendChild(list.length ? renderChanges(list) : h('p', { 'class': 'nf-upd-note', text: tr('Список изменений для этой версии не найден.') }));
				}).catch(function () { log.textContent = ''; log.appendChild(h('p', { 'class': 'nf-upd-note', text: tr('Не удалось загрузить список изменений (GitHub не ответил).') })); });
			}
		}
		moreBtn = h('button', { type: 'button', text: tr('Что изменится'), onclick: toggleMore });
		var box = openCard(tr('Доступно обновление'), 'Nightfall ' + fullTag(tag), verInfo && verInfo.version, tag, [
			h('p', { 'class': 'nf-upd-msg', text: tr('Роутер сам скачает и установит обновление, проверит подпись и откатит при ошибке. После установки нужно войти в LuCI заново.') }),
			log
		], [
			moreBtn,
			h('button', { type: 'button', text: tr('Отложить'), onclick: function () { lsSet(SNZKEY, sid() ? sid().sessionid : '1'); closeUpd(); } }),
			h('button', { type: 'button', 'class': 'nf-upd-go', text: tr('Обновить'), onclick: function () { runUpdate(tag); } })
		], 'sheet');
	}
	/* проверка при каждом входе в LuCI и ещё раз через минуту после входа */
	function loginCheck() {
		var env = sid();
		if (!env || document.body.classList.contains('nf-blank') || prefs.updCheck === false) return;
		var st = null;
		try { st = JSON.parse(lsGet(LOGKEY) || 'null'); } catch (e) { st = null; }
		if (!st || st.sid !== env.sessionid) st = { sid: env.sessionid, t: Date.now(), a: 0, b: 0 };
		function save() { lsSet(LOGKEY, JSON.stringify(st)); }
		save();
		if (!st.a) { st.a = 1; save(); checkUpdate(false, true); }
		if (!st.b) {
			window.setTimeout(function () {
				var cur = null; try { cur = JSON.parse(lsGet(LOGKEY) || 'null'); } catch (e) { cur = null; }
				if (!cur || cur.sid !== env.sessionid || cur.b) return;
				cur.b = 1; lsSet(LOGKEY, JSON.stringify(cur));
				checkUpdate(false, true);
			}, Math.max(500, 60000 - (Date.now() - st.t)));
		}
	}

	function paintRange(el) {
		var lo = +el.min || 0, hi = +el.max || 100, p = hi > lo ? (el.value - lo) / (hi - lo) * 100 : 0;
		el.style.setProperty('--p', p + '%');
		var out = el.parentNode && el.parentNode.querySelector('.nf-rng-v');
		if (out) out.textContent = el.value + (el.getAttribute('data-unit') === 'px' ? ' px' : '%');
	}

	function refreshPanel() {
		refreshQuick();
		if (!pop) return;
		if (refs.renderOv) refs.renderOv();

		Object.keys(refs.mode).forEach(function (k) {
			refs.mode[k].setAttribute('aria-pressed', String(prefs.mode === k));
		});

		refs.sw.forEach(function (p) { p[1].setAttribute('aria-pressed', String(prefs.accent === p[0])); });
		Object.keys(refs.bg).forEach(function (k) { refs.bg[k].setAttribute('aria-pressed', String(prefs.bg === k)); });
		if (refs.bgCatalog && refs.renderBgCatalog) {
			refs.renderBgCatalog();
			Array.prototype.forEach.call(refs.bgCatalog.querySelectorAll('.nf-bg-card'), function (b) { b.setAttribute('aria-pressed', String(prefs.bg === b.getAttribute('data-bg'))); });
		}
		refs.scale.value = String(prefs.bgScale);
		refs.scale.disabled = prefs.bg === 'mica' || prefs.bg === 'flat' || prefs.bg === 'aurora' || prefs.bg === 'waves' || prefs.bg === 'mesh' || prefs.bg === 'sunset' || prefs.bg === 'ocean' || prefs.bg === 'tod' || prefs.bg === 'weather';
		if (refs.wxSec) refs.wxSec.hidden = prefs.bg !== 'weather';
		if (refs.snowSec) refs.snowSec.hidden = prefs.bg !== 'snow';
		refs.snowDensity.value = String(prefs.snowDensity == null ? 55 : prefs.snowDensity);
		refs.snowWind.value = String(prefs.snowWind == null ? 30 : prefs.snowWind);
		refs.snowPile.value = String(prefs.snowPile == null ? 150 : prefs.snowPile);
		refs.snowInteraction.checked = prefs.snowInteraction !== false;
		if (refs.wxLat) { refs.wxLat.value = prefs.wxLat || ''; refs.wxLon.value = prefs.wxLon || ''; }
		refs.color.value = hexToRgb(prefs.accent) ? prefs.accent : '#0067c0';
		[ [ 'density', 'normal' ], [ 'font', 'md' ], [ 'fontFam', '' ], [ 'icStyle', 'line' ], [ 'radius', 'md' ], [ 'glass', 'on' ], [ 'chart', 'area' ], [ 'chartPal', 'accent' ], [ 'chartW', '2' ], [ 'loginBg', 'mica' ], [ 'loginSeason', 'off' ], [ 'constKind', 'net' ], [ 'glassTone', 'auto' ], [ 'ovSize', 'md' ] ].forEach(function (k) {
			Object.keys(refs[k[0]]).forEach(function (v) { refs[k[0]][v].setAttribute('aria-pressed', String((prefs[k[0]] || k[1]) === v)); });
		});
		Object.keys(refs.navOpenMode).forEach(function (k) { refs.navOpenMode[k].setAttribute('aria-pressed', String((prefs.navOpenMode || 'click') === k)); });
		Object.keys(refs.preset).forEach(function (k) { refs.preset[k].setAttribute('aria-pressed', String(prefs.preset === k)); });
		refs.schedule.checked = !!prefs.schedule;
		if (refs.upd) refs.upd.checked = prefs.updCheck !== false;
		paintVer();
		refs.nightFrom.value = prefs.nightFrom || '20:00';
		refs.dayFrom.value = prefs.dayFrom || '07:00';
		pop.querySelector('.nf-pop-times').toggleAttribute('data-on', !!prefs.schedule);
		[ 'chartSmooth', 'loginClock', 'loginInfo', 'ovLive', 'ovBadges', 'navMini', 'netBar', 'constLogin', 'constApp', 'hints', 'ovTop', 'ovApps', 'ovBlock', 'ovWifi', 'ovEvents', 'ovHealth', 'ovQuick' ].forEach(function (k) { refs[k].checked = k === 'constApp' ? !!prefs[k] : prefs[k] !== false; });
		refs.motion.checked = !!prefs.motion;
		refs.liteAuto.checked = prefs.liteAuto !== false;
		refs.ovWide.checked = !!prefs.ovWide;
		var cc = Array.isArray(prefs.loginCells) ? prefs.loginCells : [ 'net', 'up', 'fw' ];
		refs.cells.forEach(function (sel, i) { sel.value = cc[i] || 'none'; });
		refs.gblur.value = String(prefs.glassBlur == null ? 28 : prefs.glassBlur);
		refs.galpha.value = String(prefs.glassAlpha || 100);
		refs.gblur.disabled = refs.galpha.disabled = prefs.style !== 'glass';
		refs.motion.disabled = !!mqMotion.matches;
		Array.prototype.forEach.call(pop.querySelectorAll('input[type="range"]'), paintRange);
		pop.querySelector('.nf-seg[aria-label="' + tr('Режим') + '"]').toggleAttribute('data-fixed', root.hasAttribute('data-nf-fixed') || !!prefs.schedule);
	}

	function toggle(open) {
		if (!pop) buildPanel();

		var show = open == null ? !pop.classList.contains('open') : open;
		pop.classList.toggle('open', show);
		if (btn) btn.setAttribute('aria-expanded', String(show));
	}

	var MODE_NEXT = { auto: 'light', light: 'dark', dark: 'auto' };
	var MODE_NAME = { auto: 'Авто', light: 'Светлая', dark: 'Тёмная' };
	var qbtn = null;

	function refreshQuick() {
		if (!qbtn) return;
		qbtn.setAttribute('data-mode', prefs.mode);
		var nm = prefs.schedule ? tr('По расписанию') : tr(MODE_NAME[prefs.mode]);
		qbtn.setAttribute('title', tr('Тема: ') + nm + tr(' (нажмите, чтобы сменить)'));
		qbtn.firstChild.textContent = tr('Тема: ') + nm;
		qbtn.disabled = root.hasAttribute('data-nf-fixed');
	}

	document.addEventListener('DOMContentLoaded', function () {
		btn = document.querySelector('.nf-pers');
		if (!btn) return;

		/* quick Auto / Light / Dark switch */
		qbtn = h('button', { type: 'button', 'class': 'nf-pers nf-qmode', onclick: function () { if (prefs.schedule) set('schedule', false); else set('mode', MODE_NEXT[prefs.mode] || 'auto'); } }, [ h('span') ]);
		btn.parentNode.insertBefore(qbtn, btn);
		btn.classList.remove('nf-pers'); btn.classList.add('nf-pers-main', 'nf-pers');
		btn = document.querySelector('.nf-pers-main');
		refreshQuick();

		initTabbar();
		initMobile();
		initHashAction();
		initPill();
		scheduleIcons();
		new MutationObserver(scheduleIcons).observe(document.body, { childList: true, subtree: true });

		/* collapse the menu to icons */
		var nb = h('button', { type: 'button', 'class': 'nf-navbtn', title: tr('Свернуть / развернуть меню'), onclick: function () { set('navMini', !prefs.navMini); } }, [ h('span', { text: tr('Свернуть меню') }) ]);
		qbtn.parentNode.insertBefore(nb, qbtn);

		/* Ctrl/Cmd+K or "/" focuses the menu search */
		document.addEventListener('keydown', function (ev) {
			var t = ev.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
			var hit = ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') || (ev.key === '/' && !typing && !ev.ctrlKey && !ev.metaKey && !ev.altKey);
			var f = document.getElementById('nf-find');
			if (!hit || !f) return;
			ev.preventDefault();
			document.body.classList.add('nf-nav-open');
			f.focus(); f.select();
		});

		btn.addEventListener('click', function (ev) { ev.stopPropagation(); toggle(); });
		document.addEventListener('click', function (ev) {
			if (!pop || !pop.classList.contains('open')) return;
			/* Catalog clicks can rebuild their own DOM during bubbling; the original target may be detached. */
			var path = ev.composedPath ? ev.composedPath() : [];
			if (path.indexOf(pop) < 0 && !pop.contains(ev.target)) toggle(false);
		});
		document.addEventListener('keydown', function (ev) {
			if (ev.key === 'Escape' && pop && pop.classList.contains('open')) { toggle(false); btn.focus(); }
		});
	});


	/* волна на кнопках */
	document.addEventListener('pointerdown', function (ev) {
		if (root.getAttribute('data-nf-motion') === 'off') return;
		var b = ev.target.closest && ev.target.closest('.cbi-button, .btn, .nf-pop-io button, .nf-ed-open');
		if (!b || b.disabled) return;
		var r = b.getBoundingClientRect();
		b.style.setProperty('--rx', (ev.clientX - r.left) + 'px'); b.style.setProperty('--ry', (ev.clientY - r.top) + 'px');
		b.classList.remove('nf-rp'); void b.offsetWidth; b.classList.add('nf-rp');
		setTimeout(function () { b.classList.remove('nf-rp'); }, 650);
	}, true);

	window.Nightfall = { prefs: function () { return Object.assign({}, prefs); }, set: set, layout: applyLayout, layouts: LAYOUTS.map(function (l) { return [ l[0], l[1] ]; }), accents: ACCENTS };
})();

/* v1.10.4: скользящая «пилюля» под активным пунктом меню и вкладкой Монитора, заливка дорожки ползунков */
(function () {
	'use strict';
	var hoverOk = window.matchMedia && window.matchMedia('(hover: hover)').matches;

	function pill(box, itemSel, activeSel, follow) {
		if (box.__nfPill) return;
		var p = document.createElement('span');
		p.className = 'nf-pill'; p.setAttribute('aria-hidden', 'true');
		box.insertBefore(p, box.firstChild);
		box.__nfPill = p;
		var shown = false, queued = false;
		function place(el) {
			if (!el || !box.offsetParent || !el.offsetParent) { p.removeAttribute('data-on'); box.removeAttribute('data-pill'); shown = false; return; }
			var cr = box.getBoundingClientRect(), er = el.getBoundingClientRect();
			if (!er.width) return;
			box.setAttribute('data-pill', '1');
			p.style.width = er.width + 'px'; p.style.height = er.height + 'px';
			p.style.transform = 'translate(' + (er.left - cr.left - box.clientLeft + box.scrollLeft) + 'px,' + (er.top - cr.top - box.clientTop + box.scrollTop) + 'px)';
			if (!shown) { p.style.transition = 'none'; void p.offsetWidth; p.style.transition = ''; shown = true; }
			p.setAttribute('data-on', '1');
		}
		function home() { place(box.querySelector(activeSel)); }
		function later() { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; home(); }); }
		if (follow && hoverOk) {
			box.addEventListener('mouseover', function (ev) { var a = ev.target.closest && ev.target.closest('a'); if (a && a.parentNode && a.parentNode.parentNode === box) place(a); });
			box.addEventListener('mouseleave', home);
		}
		new MutationObserver(function (m) { if (m.some(function (x) { return x.target !== p; })) later(); }).observe(box, { attributes: true, attributeFilter: ['class', 'hidden', 'style'], childList: true, subtree: true });
		window.addEventListener('resize', later);
		box.addEventListener('click', function () { setTimeout(home, 260); });
		box.addEventListener('scroll', later, { passive: true });
		home(); setTimeout(home, 300);
	}

	function range(r) {
		var set = function () { var mn = +r.min || 0, mx = r.max === '' ? 100 : +r.max, v = +r.value; r.style.setProperty('--p', (mx > mn ? (v - mn) / (mx - mn) * 100 : 0) + '%'); };
		set(); r.__nfRange = 1;
	}

	var q = false;
	function scan() {
		q = false;
		document.querySelectorAll('.nfm-tabs:not(.nfm-diag-chips)').forEach(function (b) { pill(b, '.nfm-tab', '.nfm-tab.on', false); });
		var nav = document.querySelector('header ul.nav:not(.dropdown-menu)');
		if (nav) pill(nav, 'a', '.dropdown-menu li.active > a, :scope > li.active:not(:has(.dropdown-menu li.active)) > a', false);
		document.querySelectorAll('input[type="range"]').forEach(function (r) { if (!r.__nfRange) range(r); });
	}
	function sched() { if (!q) { q = true; requestAnimationFrame(scan); } }
	document.addEventListener('input', function (ev) { var r = ev.target; if (r && r.type === 'range') range(r); }, true);
	function start() { scan(); new MutationObserver(sched).observe(document.body, { childList: true, subtree: true }); }
	if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
