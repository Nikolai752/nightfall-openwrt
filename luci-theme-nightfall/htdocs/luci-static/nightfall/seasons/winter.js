/*!
 * Nightfall winter — falling snow, drifts, snowballs and snowmen.
 * Press on snow to scoop a ball, roll it to grow, drop or throw it, stack balls into a snowman.
 */
(function (window, document) {
	'use strict';
	var register = window.NFSeasonModules = window.NFSeasonModules || {};
	register.winter = function (api) {
		var loginPage = document.body.classList.contains('nf-blank');
		var canvas = document.getElementById('nf-snow-canvas');
		var loginStyle = canvas && document.body.classList.contains('nf-blank') && canvas.style;
		var oldZ = loginStyle && loginStyle.zIndex, priority = loginStyle && loginStyle.getPropertyPriority('z-index');
		if (loginStyle) loginStyle.setProperty('z-index', '10060', 'important');
		var CELL = 6, MAX_R = 36, MAX_BALLS = 24, TAU = Math.PI * 2;
		// LuCI uses a header with a ul on desktop and a separate sheet on phones.
		function navigation(ev) {
			return ev.target && ev.target.closest && ev.target.closest('body > header, #topmenu, #modemenu, #tabmenu, #nf-tabbar, #nf-sheet, nav, [role="navigation"], [role="menu"]');
		}
		var INTERACTIVE = '.nfw-dlg,a,button,input,select,textarea,label,summary,[role=button],[contenteditable=true]';
		var w = api.width, flakes = [], dust = [], balls = [], held = null, mx = 0, my = 0, ox = 0, oy = 0;
		var layer = document.getElementById('nf-snow-canvas');
		var lock = document.createElement('style');
		lock.textContent = 'html.nf-rolling,html.nf-rolling *{-webkit-user-select:none!important;user-select:none!important;-webkit-user-drag:none!important;-webkit-touch-callout:none!important;cursor:grabbing!important}';
		lock.textContent += "html[data-darkmode=\"true\"][data-nf-bg=\"snow\"] body:not(.nf-blank),html[data-darkmode=\"true\"][data-nf-login-season=\"winter\"] body.nf-blank{background:var(--wb6-sky,radial-gradient(ellipse at 10% 110%,#13506a,transparent 58%),radial-gradient(ellipse at 94% -20%,#2a3768,transparent 58%),#081124)!important;background-attachment:fixed!important;isolation:isolate}";
		lock.textContent += ".nf-snow-settings .nfw-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0 4px;margin-top:8px;border-top:1px solid var(--nf-stroke,#8394aa40)}\n.nfw-row .nfw-label{display:grid;gap:4px;font-size:13px;font-weight:500;line-height:1.35}\n.nfw-row .nfw-current{font-size:12px;font-weight:500;color:var(--nf-text-dim,#9cbbd6)}\n.nfw-row button.nfw-open{background:#5ba6ef1c;border:1px solid #65aff760;border-radius:20px;box-shadow:none;padding:7px 15px;font:550 13px system-ui;color:var(--nf-accent,#b7e8ff);cursor:pointer;height:auto}\n.nfw-row dialog.nfw-dlg{position:fixed;inset:0;margin:auto;box-sizing:border-box;width:min(940px,96vw);max-width:96vw;height:fit-content;max-height:92vh;max-height:92dvh;background:linear-gradient(145deg,#132943,#091327);color:#f4f9ff;border:1px solid #527293;border-radius:21px;padding:0 20px 20px;overflow:auto;overscroll-behavior:contain;box-shadow:0 25px 100px #0007;font:14px/1.4 system-ui;text-align:left;white-space:normal;color-scheme:dark;scroll-padding-top:68px}\ndialog.nfw-dlg:not([open]){display:none!important}\ndialog.nfw-dlg::backdrop{background:#020a19cf}\n.nfw-dlg .nfw-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;position:sticky;top:0;padding:14px 0 8px;z-index:2;background:#11263f}\n.nfw-dlg .nfw-title{font:650 21px system-ui;letter-spacing:-.4px;color:#fff}\n.nfw-dlg .nfw-info{color:#bfd1e4;font:13px/1.5 system-ui;margin:0 0 14px}\n.nfw-dlg .nfw-list{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px}\n.nfw-row .nfw-dlg button{box-sizing:border-box;position:relative;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:3px;white-space:normal;text-align:center;min-width:0;height:auto;min-height:0;margin:0;padding:4px 3px 10px;color:#f5fbff;background:#18314d99;box-shadow:none;border:1px solid #385877;border-radius:14px;cursor:pointer;text-transform:none;font:500 13px/1.3 system-ui}\n.nfw-row .nfw-dlg button strong{color:inherit;font:600 13px/1.3 system-ui}\n.nfw-row .nfw-dlg button span{font:12px/1.35 system-ui;color:#b1ccdf}\n.nfw-row .nfw-dlg button.nfw-group2 span{color:#cdb5ff}\n.nfw-row .nfw-dlg button.nfw-group3 span{color:#ffdb88}\n.nfw-row .nfw-dlg button.nfw-close{width:34px;height:34px;padding:0;border-radius:50%;font:24px/1 system-ui}\n.nfw-row .nfw-dlg button.nfw-random{width:100%;margin-bottom:12px;align-items:flex-start;text-align:left;padding:11px 40px 11px 15px}\n.nfw-row .nfw-dlg button:hover{border-color:#99d9ff;background:#244565}\n.nfw-row .nfw-dlg button[aria-pressed=true]{border-color:#85f3df;background:#175053;box-shadow:inset 0 0 0 1px #85f3df}\n.nfw-row .nfw-dlg button[aria-pressed=true]:after{content:'✓';position:absolute;top:7px;right:7px;background:#9af7e7;color:#08353c;font:800 13px/20px system-ui;width:20px;height:20px;border-radius:50%}\n.nfw-row button:focus-visible{outline:2px solid #c5faff;outline-offset:2px}\n.nfw-dlg canvas.nfw-pic{display:block;width:min(100%,108px);height:auto;position:static;pointer-events:none}\n@media(max-width:780px){.nfw-dlg .nfw-list{grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}.nfw-row dialog.nfw-dlg{padding:0 10px 12px}.nfw-row .nfw-dlg button strong{font-size:12px}.nfw-row .nfw-dlg button span{font-size:11px}.nfw-dlg .nfw-title{font-size:18px}}\n@media(max-width:350px){.nfw-dlg .nfw-list{grid-template-columns:repeat(2,minmax(0,1fr))}}\n";
        lock.textContent += ".nfw-row .nfw-dlg button[aria-pressed=true]:after{content:none}\n.nfw-row .nfw-dlg .nfw-item[aria-pressed=true]:after{content:'✓';right:auto;left:5px}\n.nfw-row .nfw-dlg button:disabled{opacity:.55;cursor:default}\n.nfw-row .nfw-dlg .v5nav,.nfw-dlg .v5strip,.nfw-dlg .v5actions,.nfw-dlg .v5roster{display:flex;flex-wrap:wrap;gap:7px}\n.nfw-row .nfw-dlg .v5nav{position:sticky;top:56px;padding:4px 0 15px;z-index:2;background:#11263f;margin-bottom:10px}\n.nfw-row .nfw-dlg .v5nav button,.nfw-row .nfw-dlg .v5strip button,.nfw-row .nfw-dlg .v5actions button,.nfw-row .nfw-dlg .v5clear{padding:9px 14px;border-radius:22px;line-height:1.26}\n.nfw-dlg .v5cell{position:relative}\n.nfw-row .nfw-dlg .nfw-item{width:100%;height:100%}\n.nfw-row .nfw-dlg button.v5heart{position:absolute;top:3px;right:3px;width:32px;height:32px;border:0;box-shadow:none;background:#0a1d31aa;border-radius:50%;font:21px/1 system-ui;padding:0}\n.nfw-row .nfw-dlg .v5heart[aria-pressed=true]{color:#ff879d;background:#421d34;box-shadow:none}\n.nfw-dlg .v5modes,.nfw-dlg .v5weather,.nfw-dlg .v5awards,.nfw-dlg .v5build{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-bottom:14px}\n.nfw-row .nfw-dlg .v5modes button,.nfw-row .nfw-dlg button.v5switch,.nfw-dlg .v5award{padding:14px;align-items:flex-start;text-align:left;overflow-wrap:anywhere}\n.nfw-row .nfw-dlg button.v5switch{padding-right:60px}\n.nfw-row .nfw-dlg .v5switch:before{content:'';position:absolute;right:12px;top:calc(50% - 10px);width:36px;height:20px;border-radius:99px;background:radial-gradient(circle at 10px 10px,#fff 6px,transparent 7px),#50657e}\n.nfw-row .nfw-dlg .v5switch[aria-pressed=true]:before{background:radial-gradient(circle at 26px 10px,#102e31 6px,transparent 7px),#86eedc}\n.nfw-dlg .v5note,.nfw-dlg .v5hint{color:#aac2da;font:12px/1.5 system-ui;margin-top:12px}\n.nfw-dlg .v5heading{font:600 14px system-ui;margin:16px 0 9px;color:#daedff}\n.nfw-dlg .v5build{grid-template-columns:34% 1fr;gap:24px;padding-top:10px}\n.nfw-dlg .v5hero{background:radial-gradient(ellipse at 30% 20%,#274f69,transparent 75%),#112641;border-radius:18px;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:16px;padding:15px}\n.nfw-dlg .v5caption{font:600 19px system-ui}\n.nfw-dlg canvas.v5pic{display:block;width:100%;max-width:225px;height:auto;position:static}\n.nfw-row .nfw-dlg select.v5picker{background:#1b3654;color:white;font:600 15px system-ui;border:1px solid #577591;border-radius:10px;padding:10px 12px;width:100%;height:auto;appearance:auto}\n.nfw-row .nfw-dlg .v5strip .v5swatch{background:var(--sw);padding:0;width:31px;height:31px;border:2px solid #ffffff25}\n.nfw-row .nfw-dlg .v5strip .v5swatch[aria-pressed=true]{border-color:#fff;box-shadow:0 0 0 2px #81d8ed}\n.nfw-dlg .v5actions{margin-top:24px}\n.nfw-row .nfw-dlg .v5actions .v5save{background:#92eddd;color:#092731}\n.nfw-dlg .v5award{display:grid;grid-template-columns:1fr auto;align-items:center;gap:6px 12px;background:#1a3352;border:1px solid #355577;border-radius:15px}\n.nfw-dlg .v5award strong,.nfw-dlg .v5award span{grid-column:span 2;color:inherit}\n.nfw-dlg .v5award span,.nfw-dlg .v5roster span,.nfw-dlg .v5award small{font:13px system-ui;color:#b1ccdf}\n.nfw-dlg .v5award progress{width:100%;height:9px;accent-color:#69e8cb}\n.nfw-dlg .v5roster span{padding:5px 10px;border:1px solid #335875;border-radius:18px}\n.nfw-dlg .v5roster .done,.nfw-dlg .v5award.done{color:#9df6dc;border-color:#339882}\n@media(max-width:680px){\n.nfw-row .nfw-dlg .v5nav{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding-bottom:7px}\n.nfw-row .nfw-dlg .v5nav button,.nfw-row .nfw-dlg .v5strip button,.nfw-row .nfw-dlg .v5actions button{font-size:12px;padding:7px 9px}\n.nfw-dlg .v5modes,.nfw-dlg .v5weather,.nfw-dlg .v5awards,.nfw-dlg .v5build{grid-template-columns:1fr;gap:6px}\n.nfw-dlg .v5hero{display:grid;grid-template-columns:35% 1fr;gap:6px;padding:8px;position:sticky;top:130px;z-index:1}\n.nfw-dlg .v5pic{grid-row:span 2;max-height:120px;object-fit:contain}\n.nfw-dlg .v5caption{font-size:15px;text-align:center}\n.nfw-row .nfw-dlg .v5modes button{padding:9px 12px}\n.nfw-row .nfw-dlg .v5heart{font-size:18px}\n.nfw-row .nfw-dlg .nfw-item{padding-top:17px}\n}\n@media(max-height:600px){.nfw-row .nfw-dlg .v5nav,.nfw-dlg .v5hero{position:static}}\n";
		lock.textContent+=".wb6-edit{position:fixed;z-index:200000;bottom:145px;left:50%;transform:translateX(-50%);background:#102943;color:#e3f7ff;border:1px solid #9ef1e3;padding:11px 16px;box-shadow:0 10px 24px #0005;border-radius:20px;display:flex;align-items:center;font:14px system-ui;gap:12px;width:max-content;max-width:95vw}\n.wb6-edit button{border:1px solid #44718e;border-radius:22px;padding:8px 14px;background:#1f3b51;color:white;cursor:pointer}\n.wb6-edit button:last-child{background:#acecdd;color:#103245}\n.wb6form,.wb6events{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:15px 0}\n.wb6field{display:grid;gap:4px;align-items:center;color:#d9ebff;font:500 14px system-ui}\n.wb6field input{accent-color:#83efda;width:96%}\n.wb6event{display:grid;grid-template-columns:1fr 70px;gap:6px}\n.nfw-row .nfw-dlg .wb6event button{padding:14px 5px}\n.nfw-row .nfw-dlg .v5nav button{padding:8px 12px}\n.nfw-row .nfw-dlg .v5nav{top:55px}\n.nfw-row .nfw-dlg button.nfw-item{padding-top:12px}\n@media(max-width:780px){.nfw-row .nfw-dlg .v5nav{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;padding-bottom:7px}.nfw-row .nfw-dlg .v5nav button{font-size:12px;padding:8px 2px}.wb6form,.wb6events{grid-template-columns:1fr}.wb6-edit{font-size:12px;gap:5px;padding:10px}.wb6-edit button{padding:9px}.nfw-row .nfw-dlg .v5hero{top:133px}}\n@media(max-height:570px){.nfw-row .nfw-dlg .v5nav,.nfw-row .nfw-dlg .v5hero{position:static}}\n";document.head.appendChild(lock);
		lock.textContent+=".nfw-row .nfw-dlg .v5nav{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px}.nfw-row .nfw-dlg .v5nav button{min-width:0;padding:9px 1px;font-size:12px}.nfw-dlg .stage7{width:100%;display:block;touch-action:none;border-radius:15px;background:#102037;margin:10px auto}.nfw-dlg .pic7{display:block;width:112px;margin:6px auto;animation:float7 4s ease-in-out infinite}.nfw-dlg .rare7{border:2px solid #ffc763;border-radius:22px;box-shadow:0 0 20px #ffc76330}.nfw-dlg .v5hint{line-height:1.55}.nfw-dlg .v5actions{flex-wrap:wrap}.nfw-dlg .wb6field input{max-width:100%}.nfw-dlg .wb6field input[type=color]{height:32px;width:94px}.nfw-dlg .v5area>.wb6field{margin-bottom:14px}.nfw-dlg .v5actions button{white-space:normal}@keyframes float7{50%{transform:translateY(-5px)}}@media(max-width:780px){.nfw-row .nfw-dlg .v5nav{grid-template-columns:repeat(3,minmax(0,1fr));position:static}.nfw-row .nfw-dlg .v5nav button{font-size:11px;padding:7px 0}}@media(prefers-reduced-motion:reduce){.nfw-dlg .pic7{animation:none}}\n";lock.textContent+=".nfw-row .nfw-dlg .w8map{display:grid;grid-template-columns:repeat(auto-fit,minmax(132px,1fr));gap:10px}.nfw-row .nfw-dlg .w8map button{padding:7px;min-width:0;font-size:12px}.nfw-row .nfw-dlg .w8map canvas{margin:0 auto 6px;touch-action:pan-y}.nfw-row .nfw-dlg .v5nav{position:static}.nfw-row .nfw-dlg canvas.poster8:fullscreen,.nfw-row .nfw-dlg .wide8{width:100vw;height:100vh;object-fit:contain;background:#071528;margin:0;border-radius:0;position:fixed;inset:0;z-index:90}.nfw-row .nfw-dlg .v5actions{margin:12px 0}.nfw-row .nfw-dlg .v5strip{flex-wrap:wrap}.nfw-row .nfw-dlg .wb6field{min-width:0}.nfw-row .nfw-dlg select{max-width:100%}\n";
lock.textContent+=".nfw-row .nfw-dlg.wb9[open]{display:grid;grid-template-columns:192px minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto;overflow:hidden;width:min(1080px,96vw);height:min(830px,92vh);padding:0;background:#0d2035;color:#e3f3ff;border:1px solid #37526a;border-radius:22px}\n.nfw-row .wb9 .nfw-bar{grid-column:1/-1;position:static;background:#102842;padding:13px 20px;margin:0;border-bottom:1px solid #29435e}\n.nfw-row .wb9 .sidebar9{display:flex;flex-direction:column;background:#0a1a2c;min-height:0;padding:12px 9px;border-right:1px solid #243b54}\n.nfw-row .wb9 .sidebar9 .v5nav{display:flex;flex-flow:column nowrap;gap:3px;overflow:auto;position:static;flex:1;background:none;margin:8px 0;padding:0;scrollbar-width:thin}\n.nfw-row .wb9 .sidebar9 .v5nav button{flex:none;padding:9px 11px;background:transparent;color:#bad1e6;border:none;border-radius:9px;text-align:left;width:100%;font-size:13px}\n.nfw-row .wb9 .sidebar9 .v5nav button:hover{background:#193850}.nfw-row .wb9 .sidebar9 .v5nav button[aria-pressed=true]{color:#a1f7e6;background:#174752;box-shadow:inset 3px 0 #83ebce}\n.nfw-row .wb9 .pin9:before{content:'★  ';color:#ffe49e}.nfw-row .wb9 .sidebar9 button[hidden]{display:none}\n\n.nfw-row .wb9 .sidebar9{min-width:0}\n.nfw-row .wb9 .sidebar9 button{box-sizing:border-box;overflow-wrap:anywhere}\n.nfw-row .wb9 .sidebar9 .v5nav button[hidden]{display:none!important}\n.nfw-row .wb9 .empty9{padding:10px 4px;color:#bad1e6;font-size:13px;grid-column:1/-1}\n.nfw-row .nfw-dlg.wb9 .sidebar9 input.search9[type=search]:focus{outline:2px solid #82ead9;outline-offset:1px}\n.nfw-row .nfw-dlg.wb9 .sidebar9 input.search9[type=search]{box-sizing:border-box!important;flex:0 0 36px;width:100%!important;max-width:100%!important;min-width:0!important;height:36px!important;min-height:0!important;margin:0!important;padding:0 10px!important;line-height:normal!important;border:1px solid #274663;background:#102942;color:white;border-radius:10px}.nfw-row .wb9 .fav9{font-size:12px;padding:8px;color:#ffdfab}\n.nfw-row .wb9 .v5area{overflow:auto;min-width:0;min-height:0;padding:18px 22px 40px;scrollbar-width:thin;scrollbar-color:#42647f transparent}\n.nfw-row .wb9 .v5note{grid-column:1/-1;margin:0;padding:9px 18px;font-size:12px;background:#102842}\n.nfw-row .wb9 .w8map .nfw-pic{display:block;width:94px;margin:auto}.nfw-row .wb9 .v5heading{margin-top:14px}.nfw-row .wb9 .stage7{max-height:58vh;object-fit:contain}\n.nfw-row .wb9 .poster8:fullscreen{max-height:none}.nfw-row .wb9 .poster8.wide8{max-height:none}\n@media(max-width:720px){.nfw-row .nfw-dlg.wb9[open]{grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto minmax(0,1fr) auto;width:97vw;height:95dvh}.nfw-row .wb9 .sidebar9{padding:7px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}.nfw-row .wb9 .sidebar9 .v5nav{grid-column:1/-1;grid-row:2;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));max-height:110px;margin:0}.nfw-row .wb9 .sidebar9 .v5nav button{font-size:11px;text-align:center;padding:8px 0}.nfw-row .wb9 .v5area{padding:10px 12px 28px}.nfw-row .wb9 .v5note{font-size:10px}.nfw-row .wb9 .nfw-bar{padding:7px 12px}}\n.nfw-login,.nfw-login>.nfw-row{display:contents}\n.nfw-login>.nfw-row>.nfw-label{display:none}\nbody.nf-blank .nfw-login .nfw-open{position:fixed;right:calc(16px + env(safe-area-inset-right,0px));bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:10090;display:grid;place-items:center;box-sizing:border-box;width:44px;height:44px;min-width:0;padding:0;margin:0;color:#e0f6ff;background:#102e48e8;border:1px solid #90ceff75;border-radius:50%;box-shadow:0 4px 18px #04132740;cursor:pointer;pointer-events:auto}\n.nfw-login .nfw-open svg{width:23px;height:23px}\nbody.nf-blank .nfw-login .nfw-open:hover,body.nf-blank .nfw-login .nfw-open:focus-visible{color:#92ffe6;background:#194160;outline:2px solid #82ead9;outline-offset:2px}\n";
		// Keep the full-width scene behind the navigation and above page content.
		lock.textContent += 'html[data-nf-bg="snow"] body.nf-app > #nf-snow-canvas{z-index:799!important;pointer-events:none!important}@media(min-width:900px){html[data-nf-bg="snow"][data-nf-nav="mini"] body.nf-app > header #topmenu > li > a{filter:drop-shadow(0 1px 2px #081628aa)}html[data-nf-bg="snow"][data-nf-nav="mini"] body.nf-app > header #topmenu > li > a:is(:hover,:focus-visible){background:var(--nf-card)!important}}';
		function clearSelection() {
			if (!held) return;
			var sel = window.getSelection();
			if (sel && !sel.isCollapsed) sel.removeAllRanges();
		}
		// На узких плитках нажатие часто попадает в промежуток между сугробами.
		function guardTile(ev) {
			if (navigation(ev)) return;
			if (held) { preventSelection(ev); return; }
			if (ev.button || ev.altKey || ev.shiftKey || !playable() || api.root.hasAttribute('data-nf-edit')) return;
			var el = ev.target;
			if (el.closest && el.closest('#maincontent .nf-tile') && !el.closest(INTERACTIVE + ',[role=link],[draggable=true],[contenteditable]'))
				ev.preventDefault();
		}
		function preventSelection(ev) {
			if (!held || navigation(ev)) return;
			if (ev.cancelable) ev.preventDefault();
			ev.stopImmediatePropagation();
		}
		function unlock() {
			api.root.classList.remove('nf-rolling');
			if (layer && owner != null && layer.hasPointerCapture && layer.hasPointerCapture(owner)) {
				try { layer.releasePointerCapture(owner); } catch (ignore) {}
			}
		}
		var owner = null, previous = false, releaseX, releaseY, movedAt = 0;
		var slides = [], cards = [], surfaces = [], cache = new WeakMap(), ledgeAge = 999, cursorSet = false, swallowClick = 0, lastPile = -1;
		var floor = { cur: [], cap: [], x: 0, y: 0, w: 0, on: true };
		var lastScroll = -1;
		var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
		var rnd = api.random, clamp = api.clamp;

		function viewH() { return window.innerHeight || api.height; }
		function still() {
			return api.root.getAttribute('data-nf-motion') === 'off' ||
				(reduced && reduced.matches);
		}
		function playable() { return api.settings().interaction && !still(); }

		/* Форма сугроба: внизу выше по краям, на карточке — два бугра и почти пусто посередине. */
		function shape(s, pile) {
			var page = !document.body.classList.contains('nf-blank'), n = Math.ceil(s.w / CELL) + 1, k = pile / 150, small = w <= 767 ? .5 : 1, cap = new Array(n), i, u, v;
			for (i = 0; i < n; i++) {
				u = Math.min(1, i * CELL / Math.max(1, s.w));
				if (s === floor) {
					v = 26 + 54 * Math.pow(Math.abs(2 * u - 1), 1.6) + 7 * Math.sin(u * 17) + 4 * Math.sin(u * 41 + 2);
				} else {
					v = 5 + 30 * Math.exp(-Math.pow((u - .11) / .1, 2)) + 40 * Math.exp(-Math.pow((u - .86) / .11, 2)) + 2 * Math.sin(u * 37);
					v *= Math.min(1, Math.sqrt(Math.min(u, 1 - u) * 22));
				}
				if (page) {
					/* на рабочих страницах сугробы ниже, а слева над карточкой виден её заголовок */
					v *= s === floor ? .46 : .55;
					if (s !== floor) {
						var peak = s.tile ? 6 : 14;
						v = (3.4 + 1.15 * Math.sin(s.phase + 17 * u) + .55 * Math.cos(34 * u + s.phase) + peak * Math.exp(-Math.pow((u - s.peak) / .16, 2)) +
							peak * .5 * Math.exp(-Math.pow((u - (1 - s.peak)) / .12, 2))) *
							Math.min(1, Math.sqrt(Math.min(u, 1 - u) * 22));
					}
				}
				if (!page) v *= s === floor ? clamp(viewH() / 670, 1, 1.55) : clamp(s.w / 320, 1, 2);
				cap[i] = Math.max(0, v * k * small);
			}
			return cap;
		}
		function rebuild(s, pile) {
			var old = s.cur, caps = s.cap, n;
			s.cap = shape(s, pile); n = s.cap.length;
			s.cur = s.cap.map(function (c, i) {
				var j = Math.round(i * (old.length - 1) / (n - 1));
				return caps[j] ? c * clamp(old[j] / caps[j], 0, 1) : c;
			});
		}
		function height(s, x) {
			var f = clamp((x - s.x) / CELL, 0, s.cur.length - 1), i = Math.floor(f), j = Math.min(i + 1, s.cur.length - 1);
			return (s.cur[i] || 0) * (1 - (f - i)) + (s.cur[j] || 0) * (f - i);
		}
		function inside(s, x) { return s.on && x >= s.x && x <= s.x + s.w; }
		function top(s, x) { return s.y - height(s, x); }

		/* У каждой карточки своя поверхность. При прокрутке сохраняем следы по элементу. */
		function findCards(login) {
			var list;
			if (login) {
				var modal = document.querySelector('.modal.login, .modal.nf-login, #modal_overlay .modal');
				if (modal) return [modal];
				return Array.prototype.slice.call(document.querySelectorAll('#view > *')).filter(function (el) {
					var r = el.getBoundingClientRect();
					return r.width >= 240 && r.height >= 40 && r.top > 40;
				}).slice(0, 1);
			}
			list = document.querySelectorAll('#maincontent .cbi-section, #maincontent [data-nf-card], #maincontent .nf-tile, #maincontent .nfm-card');
			if (!list.length) list = document.querySelectorAll('#maincontent .cbi-map');
			return Array.prototype.filter.call(list, function (el) {
				return !el.parentElement.closest('.cbi-section, [data-nf-card], .nfm-card') ||
					el.matches('.nf-tile, [data-nf-card]');
			});
		}
		function layout(dt) {
			var pile = api.settings().pile, login = document.body.classList.contains('nf-blank');
			var vh = viewH(), scroll = window.scrollY;
			if (floor.w !== w || pile !== lastPile) { floor.w = w; rebuild(floor, pile); }
			floor.y = vh;
			ledgeAge += dt;
			if (ledgeAge < 15 && lastScroll === scroll && lastPile === pile && !login && !balls.length && dt > 0 && !still()) return;
			if (ledgeAge >= 15 || lastPile !== pile || still()) {
				cards = findCards(login); ledgeAge = 0;
			}
			lastScroll = scroll; lastPile = pile;
			surfaces.forEach(function (s) { if (s !== floor) s.on = false; });
			surfaces.length = 0;
			var header = document.querySelector('body > header'), hr = header && header.getBoundingClientRect();
			var minTop = hr && hr.height < 160 ? Math.max(12, hr.bottom) : 12;
			cards.forEach(function (el, index) {
				if (!el.isConnected) return;
				var r = el.getBoundingClientRect();
				if (r.width < 105 || r.height < 36 || r.top < minTop || r.top >= vh - 8 || r.right <= 0 || r.left >= w) return;
				var s = cache.get(el);
				if (!s) {
					s = { cur: [], cap: [], tile: el.matches('.nf-tile'), peak: index % 2 ? .18 + (index * 3 % 16) / 100 : .68 + (index * 7 % 17) / 100, phase: index * 2.37 };
					cache.set(el, s);
				}
				s.on = true; s.x = r.left + 4; s.y = r.top + (login ? 2 : 0);
				if (s.w !== r.width - 8 || s.pile !== pile) {
					s.w = r.width - 8; s.pile = pile; rebuild(s, pile);
				}
				surfaces.push(s);
			});
			surfaces.push(floor);obstacles=surfaces.slice(0,-1).slice(0,w<768?5:12);
		}
		function collect(x, y, radius) {
			var area = 0;
			for (var i = 0; i < surfaces.length; i++) {
				var s = surfaces[i];
				if (x + radius >= s.x && x - radius <= s.x + s.w && y - radius <= s.y)
					area += dig(s, x, y, radius);
			}
			return area;
		}

		function burst(x, y, n, power) {
			for (var i = 0; i < n && dust.length < (lite ? 35 : 90); i++)
				dust.push({ x: x + rnd(-6, 6), y: y + rnd(-4, 4), vx: rnd(-power, power), vy: rnd(-power, power * .3), r: rnd(1, 3), life: rnd(18, 34) });
		}
		/* Выкопать снег под кругом; возвращает убранную площадь. */
		function dig(s, x, y, r) {
			var taken = 0, i, dx, floorY, h;
			if (!s.on) return 0;
			for (i = Math.max(0, Math.floor((x - r - s.x) / CELL)); i < s.cur.length && s.x + i * CELL <= x + r; i++) {
				dx = s.x + i * CELL - x;
				if (Math.abs(dx) > r) continue;
				floorY = y + Math.sqrt(r * r - dx * dx);
				if (floorY <= s.y - s.cur[i] || y - r > s.y) continue;
				h = Math.max(0, s.y - floorY);
				if (h < s.cur[i]) { taken += (s.cur[i] - h) * CELL; s.cur[i] = h; }
			}
			return taken;
		}
		function release(b) {
			if(b.rock){var root=b.rock;balls.forEach(function(q){if(q.rock===root)q.rock=null;});}
			b.on = null; b.surf = null;
			balls.forEach(function (o) { if (o.on === b) release(o); });
		}
		function remove(b) { release(b); balls.splice(balls.indexOf(b), 1); if (held === b) held = null; }
		function make(x, y) {
			if (balls.length >= MAX_BALLS) remove(balls.find(function(o){return !o.rock;}) || balls[0]);
			var b = { x: x, y: y, r: 7, vx: 0, vy: 0, on: null, surf: null, dx: 0, rx: 0, seed: rnd(0, TAU) };
			balls.push(b); return b;
		}
		function grow(b, area) { b.r = Math.min(MAX_R, Math.sqrt(b.r * b.r + area * .28 / Math.PI)); }

		function ballAt(x, y) {
			for (var i = balls.length - 1; i >= 0; i--)
				if (!balls[i].rock && !balls[i].dying && Math.hypot(balls[i].x - x, balls[i].y - y) <= balls[i].r + 6) return balls[i];
			return null;
		}
		function snowAt(x, y, pad) {
			return surfaces.some(function (s) { return inside(s, x) && y >= top(s, x) - pad && y <= s.y + (s === floor ? 3 : 8); });
		}
		function hit(ev, x, y) {
			if (ev.altKey || ev.shiftKey || !playable() || api.root.hasAttribute('data-nf-edit') || x < floor.x) return false;
			var el = ev.target;
			if (el.closest && el.closest(INTERACTIVE + ',.nf-pop,.nf-modal,.dropdown-menu,.cbi-dropdown,body > header nav, [draggable=true], [role=link], .nf-live-acts')) return false;
			if (el.closest && el.closest('.modal') && !(document.body.classList.contains('nf-blank') && el.closest('.modal') === cards[0])) return false;
			return !!ballAt(x, y) || snowAt(x, y, ev.pointerType === 'touch' ? 14 : 9);
		}
		function setCursor(value) {
			if (value) { api.root.style.cursor = value; cursorSet = true; }
			else if (cursorSet) { api.root.style.cursor = ''; cursorSet = false; }
		}
		function down(ev) {
			swallowClick = 0;
			if (navigation(ev)) { leave(); return; }
            lastTouch=age;
			if(actDown(ev))return; if(editing||pressed||held||ev.isPrimary===false)return;
			if (ev.button || !hit(ev, ev.clientX, ev.clientY)) return;
			ev.preventDefault(); ev.stopImmediatePropagation();
			api.root.classList.add('nf-rolling');
			owner = ev.pointerId; previous = false; movedAt = Date.now();
			mx = ev.clientX; my = ev.clientY;
			if (layer && layer.setPointerCapture) {
				try { layer.setPointerCapture(owner); } catch (ignore) {}
			}
			held = ballAt(mx, my);
			if (held) { ox = held.x - mx; oy = held.y - my; release(held); }
			else { held = make(mx, my);held.dig8={x:mx,y:my,t:age}; ox = oy = 0; grow(held, collect(mx, my, 12)); }
			balls.splice(balls.indexOf(held), 1); balls.push(held);
			held.vx = held.vy = 0;
			clearSelection(); setCursor('grabbing');
		}
		function move(ev) {
            lastTouch=age;
			if(pressed&&ev.pointerId===pressed.id){if(editing)prefs.layout[pressed.h.id]=clamp((ev.clientX+pressed.h.x-pressed.x)/w,.02,.98);if(ev.cancelable)ev.preventDefault();return;}
			if (ev.isPrimary === false || (held && owner !== ev.pointerId)) return;
			var px = mx, py = my;
			mx = ev.clientX; my = ev.clientY;
			if (held) { movedAt = Date.now(); if (ev.cancelable) ev.preventDefault(); return; }
			if (navigation(ev) || (ev.target.closest && ev.target.closest('.nf-pop,.nfw-dlg,.nf-snow-settings'))) { leave(); return; }
            if (!editing&&previous && ev.pointerType !== 'touch' && !ev.buttons && playable() && mx >= floor.x) sweep(px, py, mx, my);
			previous = ev.pointerType !== 'touch';
			var over = ev.pointerType !== 'touch' && hit(ev, mx, my);
			setCursor(over?'grab':(playable()&&regionAt(mx,my)?'pointer':''));
		}
		/* Движение без нажатия только расчищает: чем длиннее проход, тем глубже след. */
		// Snow heights are measured in CSS pixels. Transfer area between adjacent cells.
var spills=[], iceDrops=[], nextSlide=450, ledgeIndex=0, obstacles=[];
function bank(s,x,amount){
	var center=Math.round((x-s.x)/CELL);
	for(var j=-2;j<=2;j++){
		var i=center+j;
		if(i<=0||i>=s.cur.length-1)continue;
		var max=s.cap[i]+(s===floor?14:s.tile?3:6);
		s.cur[i]+=Math.max(0,Math.min(max-s.cur[i],amount*(3-Math.abs(j))/9));
	}
}
function spillFrom(s){
	var side=Math.sin(age*.031+s.phase)<0?-1:1, sum=0;
	var n=s.cur.length-1, span=Math.min(12,Math.ceil(n*.24));
	for(var j=1;j<=span;j++){
		var i=side<0?j:n-j, loose=Math.max(0,s.cur[i]-1)*.52;
		s.cur[i]-=loose;sum+=loose;
	}
	if(sum<2)return;
	var edge=s.x+(side<0?0:s.w);
	for(j=0;j<7;j++){
		spills.push({x:edge-side*j*1.6,y:s.y-3,dx:side*(.52+j*.12),dy:-.65-j*.065,
			volume:sum/7,origin:s,life:165});
	}
}
function winterTick(dt,cfg){
	if(age>=nextSlide&&cfg.density&&prefs.physics7){
		nextSlide=age+540+Math.random()*520;
		var ledges=surfaces.filter(function(s){return s!==floor&&s.on&&s.y<floor.y-45;});
		if(ledges.length&&spills.length<16)spillFrom(ledges[ledgeIndex++%ledges.length]);
	}
	for(var i=spills.length-1;i>=0;i--){
		var p=spills[i],old=p.y;
		p.x+=(p.dx+wind*.18)*dt;
		p.dy=Math.min(7,p.dy+.115*dt);p.y+=p.dy*dt;p.life-=dt;
		var target=null,y=Infinity;
		for(var j=0;j<surfaces.length;j++){
			var s=surfaces[j];
			if(s===p.origin||!inside(s,p.x))continue;
			var h=top(s,p.x);
			if(old<=h&&p.y>=h&&h<y){target=s;y=h;}
		}
		if(target){bank(target,p.x,p.volume);burst(p.x,y,2,1.3);}
		if(target||p.life<=0||p.y>floor.y||p.x<0||p.x>w)spills.splice(i,1);
	}
	for(i=iceDrops.length-1;i>=0;i--){
		var d=iceDrops[i],t=age-d.start;
		if(d.y+.09*t*t>=top(floor,d.x)||t>60){
			burst(d.x,top(floor,d.x),4,1.5);iceDrops.splice(i,1);
		}
	}
	if(camera){
		if(!prefs.village||editing||document.querySelector('.nfw-dlg[open]'))camera=null;
		else if(age-camera.start>=44){var room=camera.room;camera=null;prefs.room=room;jump8(20);}
	}
}
function fallout(c){
	spills.forEach(function(p){
		ell(c,p.x,p.y,Math.min(4,1+Math.sqrt(p.volume)),2.3,'#e6f4ff');
		dot(c,p.x-p.dx,p.y-2,1.4,'white');
	});
	iceDrops.forEach(function(d){
		var t=age-d.start;
		c.save();c.translate(d.x,d.y+.09*t*t);c.rotate(t*.09);
		shapeFill(c,[[-1.5,0],[1.5,0],[0,d.h]],'#bfeaff');c.restore();
	});
}
// Reuse a narrow list of active ledges instead of querying the DOM for every particle.
function deflect(f,dt){
	if(f.plane===2||!prefs.physics7)return;
	for(var j=0;j<obstacles.length;j++){
		var s=obstacles[j],dy=s.y-f.y;
		if(dy<0||dy>44||f.x<s.x-9||f.x>s.x+s.w+9)continue;
		var depth=dy-height(s,f.x);
		if(depth<0||depth>32)continue;
		var side=f.x<s.x+s.w*.5?-1:1;
		var flow=(1-depth/32)*(1-f.d*.6);
		f.x+=side*(.88+Math.abs(wind)*.42)*flow*dt;
		f.y-=f.v*.54*flow*dt;
		break;
	}
}

function sweep(x0, y0, x1, y1) {
			var dist = Math.hypot(x1 - x0, y1 - y0), steps = Math.ceil(dist / CELL), R = 20;
			if (!dist || dist > 250) return;
			surfaces.forEach(function (s) {
				var k, i, x, y, t, touched = false;
				if (!s.on) return;
				for (k = 1; k <= steps; k++) {
					x = x0 + (x1 - x0) * k / steps; y = y0 + (y1 - y0) * k / steps;
					if (!inside(s, x) || y > s.y + 6 || y < top(s, x) - 8) continue;
var displaced=0;
					for (i = Math.max(0, Math.floor((x - R - s.x) / CELL)); i < s.cur.length && s.x + i * CELL <= x + R; i++) {
						t = 1 - Math.abs(s.x + i * CELL - x) / R;
						if (t > 0 && s.cur[i] > 2) { var cut=Math.min(s.cur[i]-2,t*dist/steps*.35);s.cur[i]-=cut;displaced+=cut; touched = true; }
					}
 if(displaced&&prefs.physics7){bank(s,x-R-5,displaced*.43);bank(s,x+R+5,displaced*.43);}
				}
				if(touched&&s===floor){find8(x1);trail.push({x:x1,at:age});if(trail.length>90)trail.shift();}
                if (touched && Math.random() < .2) burst(x1, y1, 1, 1.2);
			});
		}
		/* Крутые стенки осыпаются, чтобы ямки оставались округлыми. */
		function slump(s, dt) {
			var i, d, move, soft = Math.min(.2, .05 * dt), prev = s.cur[0];
			for (i = 1; i < s.cur.length - 1; i++) {
				d = s.cur[i];
				s.cur[i] += ((prev + s.cur[i + 1]) / 2 - d) * soft * (d > s.cap[i] + 1 ? .055 : 1);
				prev = d;
			}
			for (i = 1; i < s.cur.length; i++) {
				d = s.cur[i] - s.cur[i - 1];
				if (Math.abs(d) <= 7) continue;
				move = (d - (d > 0 ? 7 : -7)) * Math.min(.5, .12 * dt);
				s.cur[i] -= move; s.cur[i - 1] += move;
			}
		}
		function up(ev) {actUp(ev);
			if (!held || (ev && ev.pointerId != null && ev.pointerId !== owner)) return;
			if (ev && ev.type === 'pointerup') {
				releaseX = mx = ev.clientX; releaseY = my = ev.clientY;
				// Последнее движение может прийти между двумя кадрами.
				tap7(ev,held);var vx = held.vx, vy = held.vy;
				carry(held, 1);
				held.vx = clamp(vx, -22, 22); held.vy = clamp(vy, -22, 22);
				if (ev.pointerType === 'touch' || Date.now() - movedAt > 70 || Math.hypot(vx, vy) > 30) held.vx = held.vy = 0;
				// При точном наведении на вершину отпускаем вертикально.
				balls.some(function (o) {
					if (o === held || o.rock || (!o.on && !o.surf) || balls.some(function (t) { return t.on === o; })) return false;
					var gap = o.y - held.y;
					if (Math.abs(o.x - held.x) > Math.max(14, o.r) || gap < 0 || gap > o.r + held.r + 85) return false;
					held.x = o.x; held.y = Math.min(held.y, o.y - o.r);
					held.vx = held.vy = 0; return true;
				});
				swallowClick = Date.now() + 400;
			} else held.vx = held.vy = 0;
			clearSelection(); held = null; unlock(); owner = null; previous = false;
			setCursor('');
		}
		function click(ev) {
			if (navigation(ev)) return;
			if (ev.detail && Date.now() < swallowClick && Math.hypot(ev.clientX - releaseX, ev.clientY - releaseY) < 10) {
				ev.preventDefault(); ev.stopPropagation(); swallowClick = 0;
			}
		}
		function leave() { previous = false; if (!held) setCursor(''); }
		function hide() { if (document.hidden) { up(); leave(); } }
		function touch(ev) {
			if (!navigation(ev) && (held||pressed) && ev.cancelable && ev.touches.length === 1) ev.preventDefault();
		}
		var listeners = [[document,'click',goodbye,true],
			[document, 'pointerleave', leave, false], [document, 'visibilitychange', hide, false],
			[document, 'lostpointercapture', up, true],
			[window, 'selectstart', preventSelection, true], [window, 'dragstart', preventSelection, true],
			[document, 'selectionchange', clearSelection, true], [window, 'mousedown', guardTile, true], [window, 'contextmenu', preventSelection, true],
			[window, 'pointerdown', down, true], [window, 'pointermove', move, true], [window, 'pointerup', up, true],
			[window, 'pointercancel', up, true], [window, 'blur', up, false], [window, 'click', click, true],
			[document, 'touchstart', touch, { capture: true, passive: false }], [document, 'touchmove', touch, { capture: true, passive: false }]
		];
		listeners.forEach(function (l) { l[0].addEventListener(l[1], l[2], l[3]); });

		function carry(b, dt) {
			var nx = clamp(mx + ox, floor.x + b.r, w - b.r), ny = clamp(my + oy, b.r, floor.y), dist = Math.hypot(nx - b.x, ny - b.y), steps = Math.max(1, Math.ceil(dist / 8)), i, taken = 0, x, y;
			for (i = 1; i <= steps; i++) {
				x = b.x + (nx - b.x) * i / steps; y = b.y + (ny - b.y) * i / steps;
				if (dist > .5) taken += collect(x, y, b.r);
			}
			if (taken) { grow(b, taken); if (Math.random() < .25) burst(nx, ny + b.r, 2, 1.4); }
			b.vx = b.vx * .5 + (nx - b.x) / dt * .5; b.vy = b.vy * .5 + (ny - b.y) / dt * .5;
			b.x = nx; b.y = ny;
		}
		function rest(b, s) {b.restAt=age; b.surf = s; b.rx = b.x - s.x; b.vx = b.vy = 0; }
		function fall(b, dt) {
			var steps = Math.max(1, Math.ceil(Math.hypot(b.vx, b.vy) * dt / 6)), step = dt / steps, i, j, o, s, prev, dx, dy, d, min, speed, slope;
			for (i = 0; i < steps; i++) {
				prev = b.y; b.vy += .55 * step; b.x += b.vx * step; b.y += b.vy * step;
				if (b.x < floor.x + b.r) { b.x = floor.x + b.r; b.vx = Math.abs(b.vx) * .4; }
				if (b.x > w - b.r) { b.x = w - b.r; b.vx = -Math.abs(b.vx) * .4; }
				speed = Math.hypot(b.vx, b.vy);
				for (j = 0; j < balls.length; j++) {
					o = balls[j];
					if (o === b || o === held || o.rock || o.dying || (!o.on && !o.surf)) continue;
					dx = b.x - o.x; dy = b.y - o.y; d = Math.hypot(dx, dy); min = (b.r + o.r) * .8;
					if (d >= min) continue;
					if(prefs.physics7&&Math.abs(dx)>o.r*.95&&Math.abs(b.vx)>4&&!o.on&&!o.above){if(speed<14)grow(o,b.r*b.r*8);else burst(b.x,b.y,18,4);remove(b);return;} if (dy < 0 && Math.abs(dx) < Math.max(12, o.r * .8) && !balls.some(function (t) { return t.on === o; })) {
						if (!o.on) { o.look = nextLook(); record(o.look); }
						b.on = o; b.dx = dx * .25; b.vx = b.vy = 0;
						/* больше трёх комков снеговик не держит */
						if (o.on && o.on.on) rock(b);
						return;
					}
					d = d || 1; b.x = o.x + dx / d * min; b.y = o.y + dy / d * min;
					b.vx = dx / d * 1.6; b.vy *= .3;
				}
				for (j = 0; j < surfaces.length; j++) {
					s = surfaces[j];
					if (!inside(s, b.x)) continue;
					d = top(s, b.x) - b.r * .7;
					/* на карточку садимся только сверху, нижний сугроб ловит всегда */
					if (b.y < d || (s !== floor && prev > d + 8)) continue;
					if(prefs.physics7&&speed>11){dig(s,b.x,d+b.r*.6,b.r*.6);burst(b.x,d,Math.min(18,Math.round(speed*.57)),Math.min(5,speed*.18));} if (speed > 24 && Math.abs(b.vx) > 8) { burst(b.x, d, 18, 4); remove(b); return; }
					b.y = d;
					slope = (height(s, b.x - 8) - height(s, b.x + 8)) / 16;
					if(prefs.physics7&&Math.abs(slope)>.67&&Math.abs(b.vx)>.45)b.vx+=slope*.38;if (Math.abs(b.vx) > 1.5) { b.vx *= Math.pow(.92, step); b.vy = 0; grow(b, dig(s, b.x, b.y, b.r * .9)); b.vx += slope * .2; }
					else { rest(b, s); return; }
				}
			}
			if (b.y > floor.y + 80) remove(b);
		}
		/* Вся стопка оседает и превращается в холм там, где стояла. */
		function collapse(last) {
            record(null);
			var stack = [], b = last, area = 0, base, s;
			while (b) { stack.push(b); base = b; b = b.on; }
			s = base.surf || floor;
			var rx = base.x - s.x;
			var kind9=prefs.fall9||1+Math.floor(Math.random()*7);crashes.push({at:age,s:s,x:rx,k:kind9,hero:base.look?base.look.kind:4});if(crashes.length>8)crashes.shift();peek(s,rx,48);
			stack.forEach(function (o, i) {
				area += Math.PI * o.r * o.r;
				o.dying = 1; o.startRadius = o.r;
				o.vx = (i % 2 ? 1 : -1) * rnd(.55, 1.4);
				o.vy = -rnd(.2, 1.5);
if(kind9===2){o.vx*=3;o.vy*=3;burst(o.x,o.y,12,4);}if(kind9===3){o.vx*=.1;o.vy=2;}if(kind9===4){o.vx=2.1;o.vy=-i*.45;}if(kind9===6)burst(o.x,o.y,14,2); o.ground = s; o.on = null; o.surf = null;
				burst(o.x, o.y, 5, 1.8);
			});
			var size = Math.sqrt(area / Math.PI);
			var limit = document.body.classList.contains('nf-blank') ? 80 : (s === floor ? 48 : s.tile ? 13 : 20);
			slides.push({ s:s, rx:rx, width:clamp(size * 1.75, 58, 112),
				peak:Math.min(limit, size * .96), age:0, flip:rnd(0,1) < .5 ? 1 : -1 });
		}
		function crumble(b, dt) {
			b.dying -= dt / 24; b.vy += .46 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
			b.r = b.startRadius * Math.sqrt(Math.max(.001, b.dying));
			var y = top(b.ground,b.x);
			if (b.dying <= 0 || !b.ground.on || b.y >= y - b.r * .5) {
				if (b.ground.on) burst(b.x, y - 2, 8, 2.8);
				remove(b);
			}
		}
		// Три волны снега оседают с задержкой, сохраняя рельеф для следующего комка.
		function heap(dt) {
			function ease(t) { t = clamp(t / 17, 0, 1); return t * t * (3 - 2 * t); }
			function mound(x) { return Math.exp(-x*x); }
			for (var i = slides.length - 1; i >= 0; i--) {
				var m = slides[i], s = m.s, a = m.age;
				m.age += dt;
				if (!s.on) { slides.splice(i,1); continue; }
				var main = ease(m.age) - ease(a), side = ease(m.age-5) - ease(a-5), tip = ease(m.age-9) - ease(a-9);
				for (var j = 0; j < s.cur.length; j++) {
					var x = (j * CELL - m.rx) / m.width * m.flip;
					if (Math.abs(x) > 1.3) continue;
					var shape = main * mound((x+.04)/.36) +
						.55 * side * mound((x-.55)/.23) + .39 * tip * mound((x+.66)/.21);
					var edge = s === floor ? 1 : clamp(Math.min(j, s.cur.length-1-j) / 3, 0, 1);
					var cap = s.cap[j] + m.peak * 1.13;
					s.cur[j] += Math.min(Math.max(0, cap - s.cur[j]), shape * m.peak * edge);
				}
				if (a < 12 && m.age >= 12) {
					[-1,1].forEach(function (d) {
						var px = s.x + m.rx + d*m.width*.4;
						if (inside(s,px)) burst(px,top(s,px),9,2.1);
					});
				}
				if (m.age >= 26) slides.splice(i, 1);
			}
		}
		function settle(b) {
			if (b.on) {
				/* комки в стопке плавно принимают красивые пропорции и встают по центру */
				var base = b.on.on || b.on, want = base.r * (b.on.on ? .72 : .82);
				b.r += (want - b.r) * .12; b.dx *= .9;
				b.x = b.on.x + b.dx; b.y = b.on.y - (b.on.r + b.r) * .74;
			}
			else if (b.surf) {
				if (!b.surf.on) { release(b); return; }
				b.rx = clamp(b.rx, b.r, Math.max(b.r, b.surf.w - b.r));
				if (b.r < 17 && balls.some(function (o) { return o.on === b; })) b.r += (17 - b.r) * .12;
				b.x = b.surf.x + b.rx; b.y = top(b.surf, b.x) - b.r * .7+(prefs.physics7&&b.surf===floor?Math.min(b.r*.21,Math.max(0,height(floor,b.x)-14)*.25):0);
			}
		}

		/* Свободный комок чуть неровный, в снеговике — гладкий. */
		function path(ctx, b) {
			var rough = b.tidy ? .008 : .032, n = 56, i, a, k;
			ctx.beginPath();
			for (i = 0; i < n; i++) {
				a = i / n * TAU; k = b.r * (1 + rough * (Math.sin(b.seed + a * 3) + .6 * Math.sin(b.seed * 2 + a * 5)));
				if (i) ctx.lineTo(b.x + Math.cos(a) * k, b.y + Math.sin(a) * k);
				else ctx.moveTo(b.x + k, b.y);
			}
			ctx.closePath();
		}
		/* Холодная полутень по краю и отражённый свет снизу. */
		function blob(ctx, b, fill, upper) {
			var r = b.r, x = b.x, y = b.y;
			var g = ctx.createRadialGradient(x - r * .34, y - r * .48, 0, x, y, r);
			g.addColorStop(0, '#ffffff'); g.addColorStop(.58, '#edf6ff');
			g.addColorStop(.91, '#b8cce4'); g.addColorStop(1, '#d0e3f5');
			path(ctx, b); ctx.fillStyle = g;
			ctx.shadowColor = 'rgba(11,35,67,.32)'; ctx.shadowBlur = b === held ? 14 : 5;
			ctx.shadowOffsetY = b === held ? 6 : 2; ctx.fill(); ctx.shadowBlur = ctx.shadowOffsetY = 0;
			ctx.save(); ctx.clip();
			if (upper) {
				ctx.fillStyle = 'rgba(69,100,148,.22)'; ctx.beginPath();
				ctx.ellipse(upper.x, upper.y + upper.r * .88, upper.r * .85, upper.r * .29, 0, 0, TAU); ctx.fill();
			}
			ctx.restore();
		}
		// Выбор один раз на нижний комок. В пределах серии герои не повторяются.
		var deck = [], lastKind = -1;
		var colors = [
			['#ad284c','#ed4660','#ffafb6'], ['#155296','#258bed','#96eaff'],
			['#076156','#0ea88b','#8effd7'], ['#6333a7','#a163ed','#edc7ff'],
			['#a33f14','#ee791f','#ffe296']
		];
				// Winter Blue 4.1. Настройка хранится отдельно от схемы настроек LuCI.
		var prefKey = 'nightfall.winter.character.v1';
		var names = 'Помпон|Джентльмен|Меломан|Художник|Зайчонок|Белый медведь|Котёнок|Панда|Лисёнок|Пингвин|Совёнок|Щенок|Тюлень|Оленёнок|Робот|Космонавт|Ледяной дракон|Снежный король|Ёжик|Енот|Белочка|Хаски|Песец|Снегирь|Мамонтёнок|Дикобраз|Выдра|Бобр|Барсук|Хомячок|Альпака|Пони|Овечка|Летучая мышка|Ледяной кит|Зимний волшебник|Снежная фея|Снежный дух|Ледяной единорог|Северный дракон|Капибара|Бурундук|Морская выдра|Волчонок|Лосёнок|Красная панда|Лама|Горный козлик|Пингвинёнок|Синичка|Лебедь|Мышонок|Енотовидная собака|Сибирский кот|Самоед|Хранитель леса|Дух сияния|Ледяной голем|Облачный дракон|Звёздный оленёнок|Косуля|Кабанчик|Росомаха|Пищуха|Летяга|Филин|Дятел|Ворон|Горностай|Рысь|Морж|Нарвал|Белуха|Императорский пингвин|Овцебык|Огненный лис|Лунный зайчик|Кристальный кот|Облачная овечка|Лесной гном|Морозный феникс|Космический кит|Великан-малыш|Часовщик|Иллюзионист'.split('|');
		var categories = ['Снеговики','Звери','Особые','Секретные'];
						var events=['Зимний поезд','Сани с оленями','Звездопад','НЛО','Ледяной дракон','Салют','Стадо оленей','Снежная битва','Парад пингвинов','Парад снежных зверей','Воздушный шар','Олень с волшебными следами','Метеорит в сугроб','Ледяной кит','Снежный великан','Полёт волшебника','Фестиваль фонариков','Ледяная радуга','Парад снеговиков','Побег подарков из поезда','Вихрь превращения','Забег белок','Хоровод у ёлки','Полярное затмение','Миграция оленей','Прилёт снежных сов','Карнавал животных','Парад воздушных шаров','Появление замка','Ночной караван','Облачный дракон','Волшебная звезда','Нашествие пингвинов','Пробуждение великана','Гонка упряжек','Зимняя ярмарка','Парад солдатиков','Световое шоу','Поезд-призрак','Золотой олень','Ледяные скульптуры','Катание с горки','Путешествие мамонтов','Ночь живых снеговиков','Ледяные фонари','Парад воздушных кораблей','Королевская карета','Снежный гейзер','Морозный феникс','Шествие гномов','Гонки упряжек','Парящий остров','Ночь светлячков','Перелётные птицы','Свадьба снеговиков','Конкурс скульптур','Лесной пикник','Большая ёлка','Цирковой поезд','Космический кит','Дверь в снегу','Погоня за комком','Пробуждение питомцев','Иллюзионист','Встреча ледокола','Звёздный снег','Танец оленей','Первая снежинка','Ночь желаний'];
		var prizes=['Шапка с ушками','Полярный шарф','Золотая ёлочка','Гирлянда на крышах','Кристалл','Салют','Ледяной дракон','Снежный король','Малиновый бархат','Золотые звёзды'];
		var initialLayout={home0:.077,home1:.21,home2:.765,home3:.91,home4:.57,tower:.315,mill:.692,pond:.466,bridge:.625,tree0:.023,tree1:.146,tree2:.364,tree3:.845,tree4:.969,lamp0:.121,lamp1:.265,lamp2:.572,lamp3:.816,lamp4:.955};
		var villageDefaults={size:95,count:4,people:4,style:0,day:0,lamp:0,economy:0,layout:{},inventory:[],unlit:[],disabled:[],surprise:true,tower:true,mill:true,pond:true,bridge:true,decor:true,walk:true,train:true,secrets:true,react:true,weather:false,ice:true,frost:false,whirl:true,flakes:true,ground:true,breath:true,roofs:true,smoke:true,prints:true};
		function loadVillage(p,data){
			Object.keys(villageDefaults).forEach(function(key){
				if(typeof villageDefaults[key]==='number'&&Number.isInteger(data[key]))p[key]=clamp(data[key],({size:55,count:1,people:0})[key]||0,({size:130,count:5,people:12,style:3,day:5,lamp:3,economy:2})[key]);
			});
			['inventory','disabled','unlit'].forEach(function(key){if(Array.isArray(data[key]))p[key]=data[key].filter(function(i,j,a){return Number.isInteger(i)&&i>=0&&i<(key==='inventory'?prizes.length:key==='disabled'?events.length:5)&&a.indexOf(i)===j;});});
			Object.keys(initialLayout).forEach(function(id){if(data.layout&&Number.isFinite(data.layout[id]))p.layout[id]=clamp(data.layout[id],.01,.99);});
		}
		var hits=[],pressed=null,editing=false,editBar,previousLayout,shaking={},fallen={},personalLamp={},party=null,clockNow=new Date(),lastCheck=-999,tone=0,forecast='',net={},reward=null,trail=[],passing=[],happy={},trip=0,nextTrain=3800,nextEvent=4650,flagUntil=0,flash=0,starsAt=-1000,stableStart=0,parcel=0,petals=[],routeX=-200,routeY=-200,routeAt=-999,routerTrain=0;
		function msg(text){reward={text:text,at:age};}
		function showEvent(i){if(!prefs.seen.includes(i)){prefs.seen.push(i);persist();}
			party={i:i,t:0,paused:false,stop:false,until:0};
			if(i===0){party.variant=prefs.train9;nextTrain=age+6500;party.type=prefs.engine||((Math.random()<.04)?4:1+Math.floor(Math.random()*3));party.cargo=party.type===3;}
			if(i===2)starsAt=age;
		}
		var lid=null;function gift(){
			var pool=prizes.map(function(_,i){return i;}).filter(function(i){return prefs.inventory.indexOf(i)<0;});
			var k=pool.length?pool[Math.floor(rnd(0,pool.length))]:Math.floor(rnd(0,prizes.length));
			if(pool.length)prefs.inventory.push(k);
			parcel=age+640;persist();msg('Подарок · '+prizes[k]);
			if(k===5)showEvent(5);if(k===4)flash=age+230;
			if(k===6||k===7)passing.push({step:steps7,kind:k+10,x:.48,at:age});
			starsAt=age;
		}
		function place(id){if(transform7&&transform7.src===id)return transform7.x;return (prefs.layout[id]==null?initialLayout[id]:prefs.layout[id])*w;}
		function rearrange(){
			var sets=[['home0','home1','home2','home3','home4','tower','mill'],['tree0','tree1','tree2','tree3','tree4'],['lamp0','lamp1','lamp2','lamp3','lamp4']];
			sets.forEach(function(ids){var slots=ids.map(function(id){return initialLayout[id];});ids.forEach(function(id){prefs.layout[id]=slots.splice(Math.floor(Math.random()*slots.length),1)[0];});});
		}
		function editScene(){
			if(editing)return;
			editing=true;previousLayout=Object.assign({},prefs.layout);
			editBar=node('div','wb6-edit');editBar.appendChild(node('span','','Перетащите объекты вдоль сугроба'));
			['Отмена','Готово'].forEach(function(n,i){var b=node('button','',n);b.onclick=function(){finishEdit(!!i);};editBar.appendChild(b);});
			document.body.appendChild(editBar);
		}
		function finishEdit(ok){
			if(!editing)return;
			editing=false;pressed=null;editBar.remove();if(ok)persist();else prefs.layout=previousLayout;
		}
		function region(id,x,y,rx,ry,fn,type){if(transform7){var t=transform7,dx=(x-t.x)*t.s*t.m,dy=(y-t.y)*t.s;x=t.x+dx*Math.cos(t.a)-dy*Math.sin(t.a);y=t.y+t.offset+dx*Math.sin(t.a)+dy*Math.cos(t.a);rx*=t.s;ry*=t.s;}
			hits.push({id:id,x:x,y:y,rx:rx,ry:ry,fn:fn,type:type});
		}
		function regionAt(x,y){if(camera)return null;
if(!editing){var present=hits.find(function(h){return h.id==='gift'&&Math.abs(x-h.x)<h.rx&&Math.abs(y-h.y)<h.ry&&y<top(floor,x)-2;});if(present&&!hits.some(function(h){return h.id==='train'&&Math.abs(x-h.x)<h.rx&&Math.abs(y-h.y)<h.ry;}))return present;}
			for(var i=hits.length-1;i>=0;i--){
				var h=hits[i];
				if(!editing&&h.type!=='door'&&h.id!=='train'&&h.id!=='pond'&&y>=Math.min(top(floor,x),floor.y-9))continue;
				if(editing&&!Object.prototype.hasOwnProperty.call(initialLayout,h.id))continue;
				var dx=Math.abs(x-h.x)/h.rx,dy=Math.abs(y-h.y)/h.ry;
				if(dx<=1&&dy<=1&&(h.type!=='round'||dx*dx+dy*dy<=1)&&(h.type!=='roof'||dx<(y-h.y+h.ry)/(2*h.ry)+.12))return h;
			}
			return null;
		}
		function actDown(ev){
			var el=ev.target;
			if(ev.button||ev.isPrimary===false||held||pressed||ev.altKey||ev.shiftKey||!prefs.village&&!party&&!prefs.gifts)return false;
			if(!editing&&(!playable()||api.root.hasAttribute('data-nf-edit')))return false;
			if(el.closest&&el.closest(INTERACTIVE+',.nf-pop,.wb6-edit,.modal,.dropdown-menu,.cbi-dropdown,.nf-modal,body > header nav,[role=link],[draggable=true]'))return false;
			if(!editing&&ballAt(ev.clientX,ev.clientY)&&!(party&&party.i===0&&regionAt(ev.clientX,ev.clientY)&&regionAt(ev.clientX,ev.clientY).id==="train"))return false;
			var h=regionAt(ev.clientX,ev.clientY);if(!h)return false;
			pressed={h:h,id:ev.pointerId,x:ev.clientX,y:ev.clientY};previous=false;
			ev.preventDefault();ev.stopImmediatePropagation();
			try{layer.setPointerCapture(ev.pointerId);}catch(ignore){}
			return true;
		}
		function actUp(ev){
			if(!pressed||ev&&ev.pointerId!=null&&ev.pointerId!==pressed.id)return;
			var a=pressed;pressed=null;
			if(ev&&ev.type==='pointerup'){
				releaseX=ev.clientX;releaseY=ev.clientY;swallowClick=Date.now()+380;
				if(!editing&&Math.hypot(releaseX-a.x,releaseY-a.y)<14&&a.h.fn)a.h.fn();
			}
		}
		function avalanche(i,x,y){if(actors)actors.forEach(function(a){if(a&&Math.abs(a.x-x)<34)a.buried=age+95;});
			fallen[i]=age;burst(x,y,18,3);
			for(var j=-1;j<2;j+=2)slides.push({s:floor,rx:x+j*30,width:28,peak:10,age:0,flip:j});
		}
		function leaveHome(x,k,back){
			passing.push({step:steps7,kind:k==null?Math.floor(rnd(0,85)):k,x:x/w,at:age,back:back});if(passing.length>9)passing.shift();
		}
		function routerState(){
			var get=function(s){return document.querySelector(s);};
			var el=get('.nf-tile[data-tile="net"] .nf-badge'),num=function(n){if(!n)return null;var m=n.textContent.replace(',','.').match(/[0-9]+(?:\.[0-9]+)?/);return m?Number(m[0]):null;};
			var on=el?(el.classList.contains('ok')?1:el.classList.contains('bad')?0:null):null;
			var count=num(get('.nf-access-overview .nf-blk-tabs button:nth-child(2) .nf-blk-tab-count')||get('.nf-tile[data-tile="cli"] .nf-tile-v'));
			var cpu=num(get('.nf-tile[data-tile="cpu"] .nf-tile-v')),wan=get('.nf-tile[data-tile="wan"] .nf-tile-v'),speed=num(wan);
			if(!wan||speed==null)speed=0;else if(/гбит|gb/i.test(wan.textContent))speed*=1000;else if(!/мбит|mb/i.test(wan.textContent))speed=0;
			network8(get,num,count,on);scan9();
react7(get,num,count,on);if(prefs.react){
				if(prefs.clients7&&count!=null&&net.count!=null&&count!==net.count)leaveHome(place('home0'),null,count<net.count);
				if(prefs.link7&&on===1&&net.on===0){flash=age+220;starsAt=age;}
				if(on!==1||net.on!==1)stableStart=age;
				if(prefs.cpu7&&cpu>=85&&!(net.cpu>=85))leaveHome(place('home1'),14);
				if(prefs.village&&prefs.traffic7&&speed>=20&&!(net.speed>=20)&&age>routerTrain&&!party&&prefs.train){showEvent(0);party.type=3;party.cargo=true;routerTrain=age+2400;}
			}
			net={count:count,on:on,cpu:cpu,speed:speed};
			forecast=api.root.getAttribute('data-nf-wx')||'';
			if((prefs.weather||prefs.weatherMode===2)&&!forecast)try{var c=JSON.parse(sessionStorage.getItem('nightfall-wx'));if(c&&Date.now()-c.t<1800000)forecast=c.k;}catch(ignore){}
		}
		function goodbye(ev){if(prefs.react&&ev.target.closest&&ev.target.closest('#reboot,[data-action="reboot"],.cbi-button-reboot'))flagUntil=age+300;}
		function tickVillage(dt){pendingStep+=dt*prefs.pace/100;steps7+=dt*prefs.pace/100;walk7+=dt*.70*prefs.pace/100*Math.min(1,1100/Math.max(1,w));increment7=dt*prefs.pace/100;
			if(age-lastCheck>=75){lastCheck=age;clockNow=new Date();routerState();}
			if(party){
				if(!party.paused)party.t+=dt*(party.i===0 ? .8:[1,4,6,7,8,9,11,13,14,15,18,21,22,24,25,26,29,30,32,34,36,39,41,42,43,45,46,48,49,50,53,59,61,64].includes(party.i)?(.12+prefs.pace*.004)*Math.min(1,930/w):1);
				if(party.i===0&&party.t>=274&&!party.stop){
					party.stop=true;party.paused=true;party.until=age+105;
					if(prefs.walk)leaveHome(w*.47,4);
				}
				if(party.until&&age>party.until){party.paused=false;party.until=0;}
				if(party.t>(party.i===0?600:430)){if(!party.i&&party.dest9!=null){prefs.district=party.dest9;task9(6);persist();msg(districts[prefs.district]);}party=null;nextEvent=Math.max(nextEvent,age+2100);}
			}
			if(!party&&!editing&&prefs.village&&prefs.train&&age>nextTrain)showEvent(0);
			if(!party&&!editing&&prefs.village&&prefs.secrets&&age>nextEvent){
				var choices=events.map(function(_,i){return i;}).filter(function(i){return i>0&&prefs.disabled.indexOf(i)<0;});
				if(choices.length)showEvent(choices[Math.floor(Math.random()*choices.length)]);
				nextEvent=age+rnd(5300,9400);
			}
			var flying=balls.find(function(o){return !o.dying&&!o.on&&!o.surf&&o!==held;});if(flying){routeX=flying.x;routeAt=age;}if(held){routeX=held.x;routeY=held.y;routeAt=age;}
			if(prefs.village&&prefs.roofs)balls.slice().forEach(function(b){
				if(b===held||b.surf||b.on||b.dying||b.vy<=0)return;
				var roof=hits.find(function(h){return h.type==='roof'&&Math.abs(h.x-b.x)<h.rx&&Math.abs(h.y-b.y)<h.ry+b.r;});
				if(roof){avalanche(+roof.id.slice(4),roof.x,roof.y);remove(b);}
			});
		}

var mounts=[],watching,stored=true,saveKey='nightfall.winter.blue.v10';
		var defaults={mode:-1,favs:[],styles:{},found:[],made:0,falls:0,dragon:false,aurora:true,hue:0,stars:true,storm:true,lights:false,gifts:true,village:true};
		// Simulation runs on every refresh. A cached frame must not discard walking time.
var pendingStep=0, camera=null, detailDrop=0, drawCost=0, drawCount=0;
var sampleTime=0, framesSeen=0, stressed=0, smooth=0;
function adaptDetail(dt){
	if(!prefs.auto8)detailDrop=0;
	sampleTime+=dt;
	framesSeen++;
	if(sampleTime<60)return;
	var level=quality8(), budget=1000/[20,30,60][level];
	var cost=drawCost/Math.max(1,drawCount), interval=sampleTime*1000/(60*framesSeen);
	var mobile=w<768;
	var heavy=cost>budget*(mobile ? .62 : .78)||interval>Math.max(24,budget*1.22);
	stressed=heavy?stressed+1:0;
	smooth=!heavy&&cost<budget*.27&&interval<21?smooth+1:0;
	if(prefs.auto8&&stressed>=2&&level>0){detailDrop++;stressed=0;}
	if(smooth>=8&&detailDrop){detailDrop--;smooth=0;}
	detailDrop=Math.min(detailDrop,prefs.quality);
	sampleTime=framesSeen=drawCost=drawCount=0;
}

var walk7=0,steps7=0,increment7=0,actors=[],transform7=null,taxi=-1e5,lastHour=-1,hot=false,medal=false,call7=-1e4,buddy=null,trees=[],tapped=null,stationOpen,fireAt=-1e5,sceneClock=-1,story=-1,guest7=0,routeMark=[],visits=[];
var districts=['Старый город','Площадь мастеров','Ледяное озеро','Горная станция','Хвойный лес','Северный порт','Зимняя ярмарка','Волшебный лес','Королевская долина','Полярная станция','Восточная деревушка','Альпийский курорт','Средневековый город','Ледяные пещеры','Долина гейзеров','Лунная долина','Город изобретателей','Небесные острова'],buildings=['Пекарня','Почта','Игрушечная','Обсерватория','Ледяной замок','Канатная дорога','Фонтан','Горка','Костёр','Пожарная часть'];
var presets=['Winter Blue','Northern Lights','Christmas Village','Midnight','Alpine','Frozen','Cozy Winter','Minimal'],traits=['Любопытный','Робкий','Соня','Проказник','Мастер','Дружелюбный','Мечтатель'];
var d7={pace:20,district:0,theme:0,engine:0,paint:'#cc4155',pet:-1,nick:'',follow:true,sky7:true,parallax:false,physics7:true,clients7:true,cpu7:true,temp7:true,link7:true,traffic7:true,time7:true,stories:true,scores:[],objects:[],path:[],route:[],slots:[],seen:[]};
function validColor(a){return typeof a==='string'&&/^#[a-f0-9]{6}$/i.test(a)?a:null;}
function cleanMap(a){
 var out={objects:[],layout:{},path:[],route:[],rail:[],road:[],props:[],owners:[],townName:""};if(!a)return out;
 Object.keys(initialLayout).forEach(function(k){if(a.layout&&isFinite7(a.layout[k]))out.layout[k]=clamp(a.layout[k],.01,.99);});
 if(Array.isArray(a.objects))a.objects.slice(0,45).forEach(function(o){
 if(!o||!Object.hasOwnProperty.call(initialLayout,o.src)||typeof o.src!=='string')return;
 out.objects.push({src:o.src,x:limit7(o.x,.01,.99,initialLayout[o.src]),y:limit7(o.y,-90,10,0),s:limit7(o.s,.4,1.8,1),a:limit7(o.a,-60,60,0),m:o.m===-1?-1:1,hide:!!o.hide,copy:!!o.copy,colors:[0,1,2].map(function(i){return validColor(o.colors&&o.colors[i]);})});
 });
 ['path','route','rail','road'].forEach(function(k){if(Array.isArray(a[k]))out[k]=a[k].slice(0,180).filter(function(p){return Array.isArray(p)&&p.every(isFinite7)&&p.length===2;}).map(function(p){return [clamp(p[0],0,1),clamp(p[1],-100,10)];});});
 map8(out,a);
return out;
}
function isFinite7(x){return Number.isFinite(x);}
function limit7(x,a,b,v){return isFinite7(x)?clamp(x,a,b):v;}
function load7(p,data){
 Object.assign(p,cleanMap(data));
 if(Array.isArray(data.slots))p.slots=data.slots.slice(0,10).map(function(x){return x?cleanMap(x):null;});
 if(Array.isArray(data.scores))p.scores=data.scores.slice(0,30).map(function(x){return Math.floor(limit7(x,0,999999,0));});
 if(Array.isArray(data.seen))p.seen=events.map(function(n,i){return i;}).filter(function(i){return data.seen.includes(i);});
 [['pace',100],['district',17],['theme',7],['engine',4],['pet',84]].forEach(function(a){var k=a[0];p[k]=Math.round(limit7(data[k],k==='pet'?-1:0,a[1],p[k]));});
 p.paint=validColor(data.paint)||p.paint;if(typeof data.nick==='string')p.nick=data.nick.slice(0,18);
}
function getMap(){return cleanMap(prefs);}
function applyMap(map){Object.assign(prefs,cleanMap(map));actors=[];persist();}
function approach(a,b,s){return a+clamp(b-a,-s,s);}
function oldPopulation(){return !prefs.people?0:prefs.react&&prefs.clients7&&net.count!=null?clamp(prefs.people+(net.count>=10?1:net.count<3?-2:0),1,8):prefs.people;}
function walkTo7(c,i,x,k,r,turn){
 var a=actors[i]||(actors[i]={x:x,y:top(floor,x)}),trait=k%7,u=(steps7+i*127)%320/320,dy=0;
 if(prefs.route.length>1&&i===0){var q=(1-Math.cos(walk7*.003))*.5*(prefs.route.length-1),j=Math.min(Math.floor(q),prefs.route.length-2),p=prefs.route[j],b=prefs.route[j+1];x=w*(p[0]+(b[0]-p[0])*(q-j));dy=p[1]+(b[1]-p[1])*(q-j);}
 else if(prefs.stories){
 if(gaze.active&&Math.abs(gaze.x-a.x)<110&&gaze.y>floor.y-150){
 if(!trait)x=gaze.x;if(trait===1)x=a.x+(a.x>gaze.x?42:-42);
 if(trait===5)happy['walk'+i]=age+10;
 }
 if((trait===2||trait===6)&&u<.3){x=a.x;if(trait===6)star(c,x+8,a.y-r*3.4,3);else text7(c,'z',x+8,a.y-r*3,11);}
 if(trait===3&&u<.4)dot(c,a.x+(turn?-1:1)*150*u,a.y-15-30*Math.sin(u*7.85),3,snowWhite);
 if(trait===4)line(c,[[a.x+5,a.y-12],[a.x+14+Math.sin(steps7*.08)*3,a.y]],'#da964d',3);
 }
 if(k===34||k===33)dy-=45+24*Math.sin(steps7*.012);if(k===26)dy+=3*Math.sin(steps7*.035);
 if(k===28){dy+=r*2*Math.max(0,Math.sin(steps7*.015));ell(c,a.x,top(floor,a.x),r*1.35,4,'#5983a8');}if(k===27)for(var j=0;j<3;j++)rect6(c,a.x-25,top(floor,a.x)-j*4,24,3,'#835739');
 if(party&&party.i===0&&Math.abs(a.x-w*.61)<34&&Math.abs(x-w*.61)<Math.abs(a.x-w*.61))x=a.x;if(!pace9(k))a.vel=0;var old=a.x;var speed9=pace9(k);var target=clamp(x,10,w-10), lane=0, limit=1.45*speed9;
	// Stable priority keeps two walkers from choosing the same side.
	for(var j=0;j<i;j++){
		var other=actors[j];
		if(!other)continue;
		var gap=Math.abs(other.x-old), clearance=clamp((r*4.8-gap)/(r*3),0,1);
		if(clearance>0){
			lane=Math.max(lane,clearance);
			if(other.vel*(target-old)<0)limit=Math.min(limit,speed9*(1.45-.48*clearance));
		}
	}
	a.lane=approach(a.lane||0,lane,increment7*.09);
	dy-=r*1.35*a.lane;
	var remaining=increment7;
	while(remaining>0){
		var step=Math.min(.2,remaining);
		a.vel=approach(a.vel||0,clamp((target-a.x)*speed9,-limit,limit),step*.18);
		a.x=clamp(a.x+a.vel*step,10,w-10);
		remaining-=step;
	}
	a.offset=approach(a.offset||0,dy,increment7*2.5);
	a.y=top(floor,a.x)+a.offset;

if(Math.abs(old-a.x)>.01)a.turn=a.x<old;a.move=old!==a.x;
 if(k===38||k===39)for(var j=1;j<=6;j++)dot(c,a.x+(a.turn?1:-1)*j*4,a.y-2-Math.sin(j+age*.04)*2,1.7,['#fd889b','#ffc671','#ffee88','#72ffde','#66baff','#d6aeff'][j-1]);
 return a;
}
function react7(get,num,count,on){
 if(!prefs.react)return;
 hot=prefs.temp7&&num(get('.nf-tile[data-tile="temp"] .nf-tile-v'))>=70;
 var el=get('.nf-tile[data-tile="up"] .nf-tile-v'),tx=get('.nf-tile[data-tile="wan"] .nf-tile-s');
 medal=!!(prefs.time7&&el&&/[1-9]\d*\s*(д|d|天)/i.test(el.textContent));
 if(prefs.clients7&&net.count!=null&&count>net.count)taxi=steps7;
 if(prefs.traffic7&&!prefs.traffic8&&tx&&/мбит|mb|гбит|gb/i.test(tx.textContent)&&num(tx)*(/гбит|gb/i.test(tx.textContent)?1000:1)>=20&&age>routerTrain&&!party&&prefs.train&&prefs.village){showEvent(0);party.type=2;party.cargo=false;routerTrain=age+2400;}
 if(prefs.time7&&lastHour===23&&!clockNow.getHours()){flash=age+370;msg('Полночь · звон на площади');}
 lastHour=clockNow.getHours();
}
function text7(c,str,x,y,s){c.save();c.fillStyle='#f8fcff';c.font='600 '+s+'px system-ui';c.textAlign='center';c.shadowBlur=4;c.shadowColor='#122841';c.fillText(str,x,y);c.restore();}


var d8={quality:1,auto8:true,weatherMode:0,climate:0,skyPower:65,fogPower:50,glint:60,traffic8:true,events8:true,calendar:true,bday:'',wallet:0,loot:[],owned:[],extras:[-1,-1],petHouse:false,props:[],rail:[],road:[],owners:[],townName:'Северная бухта',quiet8:true,life:true,forest8:true};
var coats=['#c58a60','#bd693b','#87644e','#8d9fbd','#a76b50','#db633e','#f3d9ac','#c3ae99','#354862','#3a6891','#fffafa','#aba8ba','#726b65','#b8c2ca','#fffaff','#a8e0b0','#96ffea','#77d3ff','#edfaff','#f8cb88'];
var weatherNames='Ясная ночь|Мороз|Метель|Снегопад|Ветер|Туман|Оттепель|Ледяной дождь|Полярная ночь|Зимнее солнце'.split('|'),vehicleNames='Паровоз|Электричка|Трамвай|Праздничный автобус|Почтовый фургон|Снегоуборщик|Трактор|Снегоход|Упряжка|Дирижабль|Вертолёт|Воздушный шар'.split('|'),propNames='Забор|Скамейка|Фонарь|Пруд|Мост|Ель|Сосна|Голубая ель|Ледяная арка|Сундук'.split('|'),goods='Золотая снежинка|Кристалл|Монета|Варежка|Морковь|Шапочка|Ёлочный шар|Старинный ключ|Сундук|Окаменелость'.split('|'),venues='Кафе|Лавка|Гостиница|Ёлочный двор|Прокат|Питомник|Почта|Обсерватория|Купальня|Замок|Лесопилка|Цирк'.split('|');
var wx=0,snowFactor=1,petMode=0,petX=0,petY=0,petSince=0,petFed=0,petSpot=0,car=null,lastCar=1000,lastTreasure=-400,occasion='',lastDate='',surprise8=0,activity=null,busy8=false,lag8=false,up8=false,gate8=-1,open8,facets=[],prevFrame=0,buf8=null,prevQuality=0,slow8=0,frame8=0,frameWX=-1,clock8=0;
function map8(out,a){
 if(Array.isArray(a.props))out.props=a.props.filter(function(p){return Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)&&Number.isInteger(p[0])&&p[0]>=0&&p[0]<10;}).slice(0,50).map(function(p){return [p[0],clamp(p[1],0,1),clamp(p[2],-100,10)];});
 if(Array.isArray(a.owners))out.owners=a.owners.slice(0,5).map(function(x){return Number.isInteger(x)&&x>=0&&x<85?x:-1;});
 out.townName=typeof a.townName==='string'?a.townName.slice(0,25):'Северная бухта';
}
function load8(p,a){
 ['quality','weatherMode','climate','skyPower','fogPower','glint','wallet'].forEach(function(k,i){p[k]=Math.round(limit7(a[k],0,[2,2,9,100,100,100,999999][i],p[k]));});
 if(Array.isArray(a.loot))p.loot=a.loot.slice(0,10).map(function(v){return Math.floor(limit7(v,0,99999,0));});
 if(Array.isArray(a.owned))p.owned=propNames.map(function(n,i){return i;}).filter(function(i){return a.owned.includes(i);});
 if(Array.isArray(a.extras))p.extras=[0,1].map(function(i){return Number.isInteger(a.extras[i])?limit7(a.extras[i],-1,84,-1):-1;});
 if(typeof a.bday==='string'&&/^\d\d-\d\d$/.test(a.bday))p.bday=a.bday;
 if(!('quality' in a))p.pace=Math.min(p.pace,24);
}
function quality8(){return prefs.auto8?Math.max(0,prefs.quality-detailDrop):prefs.quality;}
function population7(){if(!prefs.people||weights[2]>.85)return 0;var n=oldPopulation();if(prefs.people>8)n=prefs.people;if(prefs.quiet8&&(clockNow.getHours()<6||clockNow.getHours()>=23))n=Math.ceil(n/3);return Math.min(n,[3,6,12][quality8()]);}
function network8(get,num,count,on){
 if(!prefs.react)return;
 var tx=get('.nf-tile[data-tile="wan"] .nf-tile-s');
 var high=tx&&num(tx)*(/гбит|gb/i.test(tx.textContent)?1000:/мбит|mb/i.test(tx.textContent)?1:0)>=20;
 if(prefs.village&&prefs.traffic7&&prefs.traffic8&&high&&!up8)ride8(9,true);
 up8=high;busy8=prefs.clients7&&count>=12;lag8=prefs.link7&&num(get('.nf-tile[data-tile="net"] .nf-tile-v'))>120;
 if(prefs.link7&&on===1&&net.on===0)surprise8=age+300;
}
function find8(x,force){
 if(!prefs.events8||!force&&(age-lastTreasure<480||Math.random()>.055))return;
 task9(1);lastTreasure=age;var i=Math.floor(Math.random()*10);
 prefs.loot[i]=(prefs.loot[i]||0)+1;prefs.wallet+=i===8?5:i===2?3:1;
 burst(x,top(floor,x),16,2);msg('Находка · '+goods[i]+'   ✦ '+prefs.wallet);persist();
}
function holiday8(){
 var d=clockNow,key=String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
 return prefs.bday===key?'С днём рождения!':({'12-01':'Открытие зимы','12-25':'Рождественские огни','12-31':'До Нового года','01-01':'С Новым годом!','01-07':'Рождество','01-14':'Старый Новый год','02-14':'День влюблённых'})[key]||(d.getMonth()===1&&new Date(d.getFullYear(),2,0).getDate()===d.getDate()?'Проводы зимы':'');
}
function tick8(dt){tick9(dt);if(held&&held.dig8&&Math.hypot(held.x-held.dig8.x,held.y-held.dig8.y)>19)held.dig8=null;
 clock8+=dt;
 if(held&&held.dig8&&age-held.dig8.t>43){if(Math.hypot(held.x-held.dig8.x,held.y-held.dig8.y)<14&&held.y>floor.y-75)find8(held.x,true);held.dig8=null;}
 if(petMode&&petMode!==4&&age-petSince>720)petMode=0;
 if(prefs.calendar&&prefs.village){occasion=holiday8();var key=clockNow.toDateString()+occasion;if(occasion&&lastDate!==key){lastDate=key;msg(occasion);if(!party&&prefs.secrets)showEvent(occasion==='С Новым годом!'?5:occasion==='С днём рождения!'?26:37);}}else occasion='';
 if(prefs.village&&prefs.traffic8&&!party&&age>lastCar&&!car&&prefs.pace)ride8(2+Math.floor(Math.random()*10));
 if(car&&steps7-car.start>car.duration)car=null;
}
var weights=new Array(10).fill(0), lastSky=-1;
function blendWeather(dt,animate){
	var blend=frameWX<0||!animate?1:1-Math.exp(-dt/65);
	snowFactor=0;
	var rate=[.74,1,1.9,1.6,.9,.42,.35,.55,.49,.35];
	for(var i=0;i<weights.length;i++){
		weights[i]+=((i===wx?1:0)-weights[i])*blend;
		if(weights[i]<.0001)weights[i]=0;
		snowFactor+=weights[i]*rate[i];
	}
	if(animate){
		storm=Math.max(storm,weights[2]+.4*weights[4]);
		wind+=weights[2]*3+weights[4]*2.4;
	}
	if(frameWX!==wx||age-lastSky>=5&&weights[wx]<.99999){
		lastSky=age;frameWX=wx;skyFrame=-100;daylight();
	}
}
function fadeSky(rgb){
	var base=[8,17,36,22,48,80],sun=[69,138,194,179,228,250],night=[5,9,25,25,38,81];
	var light=weights[9],dark=weights[8];
	if(!prefs.day||!tone||prefs.weatherMode===0&&wx===9)rgb=base;
	if(!light&&!dark&&(!prefs.day||!tone)){api.root.style.removeProperty('--wb6-sky');return;}
	var next=rgb.map(function(n,j){return Math.round(n*(1-light-dark)+sun[j]*light+night[j]*dark);});
	var css='linear-gradient(rgb('+next.slice(0,3)+'),rgb('+next.slice(3)+'))';
	if(api.root.style.getPropertyValue('--wb6-sky')!==css)api.root.style.setProperty('--wb6-sky',css);
}

function weather8(animate,dt){
 wx=prefs.weatherMode===1?Math.floor(clock8/9000+clockNow.getDate())%10:prefs.weatherMode===2?({snow:3,clear:0,sun:9,fog:5,rain:7,storm:2,wind:4})[forecast]||0:prefs.climate;
 blendWeather(dt,animate);
}
function ride8(k,air){if(!k){showEvent(0);return;}car={k:k,start:steps7,duration:Math.max(460,w*.52),air:!!air};lastCar=age+4800;}
function rail8(x){var a=prefs.rail;if(a.length<2)return floor.y-7;var i=a.findIndex(function(p){return p[0]*w>=x;});if(!i||i<0)return floor.y-7;var p=a[i-1],q=a[i];return floor.y+p[1]+(q[1]-p[1])*(x/w-p[0])/Math.max(.0001,q[0]-p[0]);}
function jump8(tab){
 var m=mounts.find(function(m){return m.row.isConnected;});
 if(!m){var host=document.createElement('div');host.style.display='contents';document.body.appendChild(host);m=addGallery(host);m.temp=true;m.row.style.display='contents';Array.from(m.row.children).forEach(function(n){if(n.tagName!=='DIALOG')n.style.display='none';});mounts.push(m);}
 m.go8(tab);
}


var d9={fall9:0,magic:0,family:0,kin:false,forest:true,layer9:true,skyMode:0,train9:0,switch9:0,railway:false,network9:false,level9:1,free9:true,room:0,fire9:true,wall9:'#88575c',chair9:0,wood:[6,6,6,6,6,6],garden:[],homes:[],commands:[],quests:[],date9:'',favTabs:[],born9:0,love9:0,food9:0,toy9:0,spot9:0,last9:0,speed9:[100,100,100],style9:0,roomItems:[],daily9:true};
var stamp9={},petOrder9=null,crashes=[],brush=[],arrival=0,work9=null,journey=null,fish9=null,homeClock=-1,metrics={n:0,t:0,fps:0},devices=[],links={},oldOnline={},trainColors=['#964336','#447ba0','#225d61','#217663','#a74471','#fb9939','#74cbe8','#d6544b'],line9=['Ретро','Двухэтажный','Полярный','С ёлками','С игрушками','Снегоочиститель','Ледяной','Детский'],familyNames=['Медведи','Лисы','Пингвины','Зайцы','Кошки','Самоеды','Утки','Волки'],familyKinds=[5,8,73,4,53,54,50,43],roomNames=['Дом','Пекарня','Кафе','Почта','Мастерская','Обсерватория','Гостиница','Замок','Вокзал','Библиотека'],mats=['Дерево','Лёд','Кристаллы','Снежинки','Монеты','Пыль'],tasks9=['Слепить героя','Откопать находку','Сохранить открытку','Покормить птиц','Посадить дерево','Построить дом','Посетить другой район','Отправить поезд','Погладить спутника','Заглянуть в дом'],tools9=['Обычный','Ветер','Магнит','Морозная кисть','Звёздная пыль','Фонарик','Вихрь','Снежная кисть','Лапки','Тепло','Кристаллы'],disasters=['Случайно','Классика','Взрыв','Плюх','Домино','Побег','Кристаллы','Сюрприз'],skyNames=['Спокойное небо','Солнечное затмение','Красная Луна','Голубая Луна','Двойное гало','Метеоры','Столбы света','Серебристые облака','Ледяная радуга','Дальняя гроза','Звездопад','Туман','Алмазная пыль','Вихрь','Рассвет','Звёздное озеро'];
coats.push('#c68f5b','#896859','#785751','#d7a47c','#b28265','#8a7560','#3d5c74','#465475','#fffaff','#d18b4e','#a17865','#6da3ce','#deefff','#41536a','#806450','#fc6933','#e5dcff','#7ed8ed','#edeaff','#fff1d2','#81d6fa','#7261bc','#dfecfa','#fde6c8','#ae97eb');
function load9(p,a){
 Object.keys(d9).forEach(function(k){if(typeof d9[k]==='number')p[k]=Math.floor(limit7(a[k],0,({fall9:7,magic:10,family:7,skyMode:15,train9:7,switch9:2,level9:2,room:9,chair9:2,food9:3,toy9:3,spot9:4,style9:2})[k]??Number.MAX_SAFE_INTEGER,d9[k]));});
 p.wall9=validColor(a.wall9)||d9.wall9;p.date9=typeof a.date9==='string'?a.date9.slice(0,30):'';
 function arr(k,n,max){if(Array.isArray(a[k]))p[k]=a[k].slice(0,n).filter(Number.isInteger).map(function(x){return clamp(x,0,max);});}
 arr('favTabs',26,25);arr('quests',10,9);arr('commands',8,7);arr('wood',6,99999);arr('speed9',3,150);
 ['wood','speed9'].forEach(function(k){if(p[k].length!==d9[k].length)p[k]=d9[k].slice();});
 if(Array.isArray(a.roomItems))p.roomItems=a.roomItems.slice(0,10).map(function(v){return Array.isArray(v)?[limit7(v[0],.25,.9,.37),limit7(v[1],.25,.9,.68),0]:null;});['homes','garden'].forEach(function(k){if(Array.isArray(a[k]))p[k]=a[k].filter(function(r){return Array.isArray(r)&&r.length===3&&r.every(Number.isFinite);}).slice(0,40).map(function(r){return [clamp(r[0],0,1),clamp(r[1],0,1),Math.floor(clamp(r[2],0,Date.now()))];});});
 if(!a.speed9)p.pace=Math.min(p.pace,20);
}
function init9(){
 var now=Date.now();if(!prefs.born9)prefs.born9=now;if(prefs.last9&&now-prefs.last9>3600000)arrival=490;
 prefs.last9=now;day9();try{localStorage.setItem(saveKey,JSON.stringify(prefs));if(!loginPage){
	var savedLinks=localStorage.getItem(saveKey+'.devices');
	if(savedLinks===null){
		savedLinks=localStorage.getItem('nightfall.winter.blue.v9.devices');
		if(savedLinks)localStorage.setItem(saveKey+'.devices',savedLinks);
	}
	links=JSON.parse(savedLinks||'{}')||{};
}}catch(ignore){}
}
function day9(){var d=new Date().toDateString();if(prefs.date9!==d){prefs.date9=d;prefs.quests=[];}}
function task9(k){day9();if(!prefs.daily9||prefs.quests.includes(k))return;prefs.quests.push(k);prefs.wood[k%6]+=3;prefs.wallet+=2;persist();msg(tasks9[k]+' · +2 ✦');}
function pace9(k){return prefs.speed9[k<4?0:k>=75||[16,17,35,36,37,38,39].includes(k)?2:1]/100;}
function scan9(){
 if(loginPage||!prefs.network9){devices=[];return;}devices=[];
 document.querySelectorAll('.nf-access-summary[data-nf-access-key^="row:"]').forEach(function(el){
 var name=el.querySelector('.nf-dv-t'),key=el.dataset.nfAccessKey,online=!!el.querySelector('.nf-access-state.ok');if(!name||!key)return;
 var n=name.textContent.trim(),auto=/phone|android|redmi|galaxy/i.test(n)?8:/pad|tablet/i.test(n)?7:/tv|телев/i.test(n)?5:/desktop|laptop|pc|book/i.test(n)?14:/cam/i.test(n)?10:/ps5|xbox/i.test(n)?9:/lamp|light/i.test(n)?56:37;
 var d=links[key]||[auto,'',devices.length%4,1,0,0];if(!Array.isArray(d)||!Number.isInteger(d[0])||!names[d[0]]||![2,3,4,5].every(function(i){return Number.isInteger(d[i])&&d[i]>=0&&d[i]<(i<4?5:3);}))return;
 devices.push({key:key,title:n,online:online,d:d});if(oldOnline[key]!=null&&oldOnline[key]!==online){leaveHome(place('home'+d[2]),d[0],!online);if(online&&d[5]===1)burst(place('home'+d[2]),floor.y-50,16,2);if(online&&d[5]===2)starsAt=age;}oldOnline[key]=online;
 });}
function countFrame9(){var n=performance.now();metrics.n++;if(n-metrics.t>=1000){metrics.fps=Math.round(1000*metrics.n/(n-metrics.t));metrics.n=0;metrics.t=n;}}
function tick9(dt){
 if(work9&&age-work9.t>=680)complete9();
 if(journey&&age-journey.t>180){prefs.district=journey.d;journey=null;task9(6);persist();msg(districts[prefs.district]);}
 if(prefs.magic&&gaze.active&&!held&&(!brush.length||Math.hypot(brush.at(-1).x-gaze.x,brush.at(-1).y-gaze.y)>5)){
 var x=gaze.x,y=gaze.y;brush.push({x:x,y:y,t:age});if(brush.length>110)brush.shift();
 if(prefs.magic===9&&y>top(floor,x)-16)dig(floor,x,y,17);
 if(prefs.magic===7&&y>top(floor,x)-22){var j=Math.round(x/CELL);if(floor.cur[j]!=null)floor.cur[j]=Math.min(64,floor.cur[j]+4);}
 }
 if(prefs.life&&prefs.village&&prefs.walk&&clockNow.getHours()!==homeClock){var h=clockNow.getHours();if(homeClock!==-1)for(var j=0;j<3;j++)leaveHome(place('home'+j),[29,11,5,55][j],h>=20);homeClock=h;}
}
function complete9(){if(!work9)return;prefs.homes.push([work9.x,.5,Date.now()]);work9=null;task9(5);persist();}
function switch9(x){var t=clamp((x/w-.26)/.6,0,1);return prefs.railway?-[0,32,63][prefs.switch9]*Math.pow(Math.sin(t*Math.PI),2):0;}


function readPrefs(input){
			var p=JSON.parse(JSON.stringify(Object.assign({},defaults,villageDefaults,d7,d8,d9)));
			try{
				var data=input||JSON.parse(localStorage.getItem(saveKey)||localStorage.getItem('nightfall.winter.blue.v9')||localStorage.getItem('nightfall.winter.blue.v8')||localStorage.getItem('nightfall.winter.blue.v7')||localStorage.getItem('nightfall.winter.blue.v6')||localStorage.getItem('nightfall.winter.blue.v5')||'null');
				if(!data){var old=localStorage.getItem(prefKey);if(old!==null&&Number.isInteger(+old)&&+old>=0&&+old<85)p.mode=+old;return p;}
				Object.keys(p).forEach(function(k){if(typeof p[k]==='boolean'&&typeof data[k]==='boolean')p[k]=data[k];});
				['made','falls','hue'].forEach(function(k){if(Number.isSafeInteger(data[k])&&data[k]>=0)p[k]=data[k];});
				p.hue=p.hue%4;loadVillage(p,data);load7(p,data);
load8(p,data);
load9(p,data);
				['found','favs'].forEach(function(k){if(Array.isArray(data[k]))p[k]=data[k].filter(function(i,j,a){return Number.isInteger(i)&&i>=0&&i<85&&a.indexOf(i)===j;});});
				if(Number.isInteger(data.mode)&&data.mode>=-2&&data.mode<85&&(data.mode!==-2||p.favs.length))p.mode=data.mode;
				names.forEach(function(n,k){var a=data.styles&&data.styles[k];if(Array.isArray(a)&&a.length===4&&a.every(function(v,i){return Number.isInteger(v)&&v>=0&&v<[20,6,6,4][i];}))p.styles[k]=a;});
			}catch(e){stored=false;}
			return p;
		}
		var prefs=readPrefs();init9();
		function syncKind(ev){
			if(ev.key!==saveKey&&ev.key!==null)return;
			prefs=readPrefs();skyFrame=-100;
			mounts.forEach(function(m){m.refresh(true);});
		}
		function persist(){lastCheck=-999;
			try{localStorage.setItem(saveKey,JSON.stringify(prefs));stored=true;}catch(e){stored=false;}
			mounts.forEach(function(m){m.refresh(false);});
		}
		function costume(k,a){
			var style=a||prefs.styles[k];
			if(!colors[5]){colors.push(['#7f1744','#cb1a69','#f9a4cd']);['#84cafd','#ff73ab','#4959b9','#a8ac55','#cd8052','#59498c','#23745b','#506580','#ffdb93','#127cad','#a4d755','#932538','#c698fa','#ffb27b'].forEach(function(col){colors.push([col,col,'#fff9ec']);});}
			if(style&&style[0]===5)return {kind:k,color:['#036687','#44dce0','#eaffe9'],cap:colors[style[1]],gear:style[2],mood:style[3]};
			return {kind:k,color:colors[style?style[0]:Math.floor(rnd(0,colors.length))],cap:style?colors[style[1]]:null,gear:style?style[2]:0,mood:style?style[3]:0};
		}
		function earned(){
			return [['Первый снег','Слепить первую фигурку',prefs.made,1],['Зимний скульптор','Слепить 25 фигурок',prefs.made,25],
				['Зоопарк','Собрать всех зверей',prefs.found.filter(function(i){return i>=4&&(i<14||i>=18&&i<=34||i>=40&&i<55||i>=60&&i<75);}).length,57],
				['Снежная лавина','Обрушить 10 фигурок',prefs.falls,10],['Повелитель льда','Получить дракона в общем случайном режиме',+prefs.dragon,1],
				['Коллекционер','Собрать всех героев',prefs.found.length,85]];
		}
		function record(look){if(look)task9(0);
			if(look){
				prefs.made++;
				if(prefs.found.indexOf(look.kind)<0)prefs.found.push(look.kind);
				if(look.kind===16&&prefs.mode===-1)prefs.dragon=true;
			}else prefs.falls++;
			persist();
		}
		function modeName(){return prefs.mode===-1?'Случайный выбор':prefs.mode===-2?'Из избранных':names[prefs.mode];}
		function node(tag,cls,label){
			var e=document.createElement(tag);e.className=cls;if(label)e.textContent=label;
			if(tag==='button')e.type='button';return e;
		}
		function addGallery(sec){
function villageUI(){snowUI();
profiles8();
			function check(el,key,name,help){
				var b=button(el,'v5switch','',function(){prefs[key]=!prefs[key];mark(b,prefs[key]);if(!prefs[key]&&key==='train'&&party&&party.i===0)party=null;persist();});
				add(b,'strong','',name);if(help)add(b,'span','',help);mark(b,prefs[key]);
			}
			function select(el,key,title,options){
				var box=add(el,'label','wb6field',title),s=add(box,'select','v5picker');
				options.forEach(function(n,i){var o=add(s,'option','',n);o.value=i;});s.value=prefs[key];s.onchange=function(){prefs[key]=+s.value;skyFrame=-100;persist();};
			}
			function range(el,key,title,min,max){
				var lab=add(el,'label','wb6field'),out=add(lab,'span','',title+' · '+prefs[key]),r=add(lab,'input','');r.type='range';r.min=min;r.max=max;r.value=prefs[key];
				r.oninput=function(){prefs[key]=+r.value;out.textContent=title+' · '+r.value;};r.onchange=persist;
			}
			range(area,'pace','Скорость прогулок, % от v6',0,100);var actions=add(area,'div','v5actions');
			button(actions,'v5save','Расставить вручную',function(){prefs.village=true;persist();finish();editScene();});
			button(actions,'','Случайная деревушка',function(){rearrange();prefs.village=true;persist();finish();});
			button(actions,'','Сбросить позиции',function(){prefs.layout={};prefs.objects=[];prefs.path=[];prefs.route=[];prefs.road=[];prefs.rail=[];persist();finish();});
			var grid=add(area,'div','wb6form');
			range(grid,'size','Масштаб, %',55,130);range(grid,'count','Домики',1,5);range(grid,'people','Жители',0,12);
			select(grid,'style','Стиль домов',['Разные','Северный','Пряничный','Альпийский']);
			select(grid,'day','Время суток',['Постоянная ночь','По часам устройства','Рассвет','День','Закат','Вечер']);
			select(grid,'lamp','Освещение',['Тёплое','Ледяное','Розовое','Мятное']);
			select(grid,'economy','Энергосбережение',['Автоматически','Включено','Полная детализация']);
			var cards=add(area,'div','v5weather');
			[['village','Деревушка'],['tower','Часы'],['mill','Мельница'],['pond','Пруд и каток'],['bridge','Ручей и мост'],['decor','Ёлки и украшения'],['walk','Прогулки'],['train','Поезд'],['secrets','Редкие события'],['react','Реакции на роутер','По доступным данным страницы'],['weather','Погода Nightfall','По кэшу за последние 30 минут'],['surprise','Открывать подарки'],['ice','Сосульки'],['frost','Иней'],['ground','Позёмка'],['whirl','Вихри у курсора'],['breath','Морозный пар'],['flakes','Снежинки на переднем плане'],['roofs','Снег на крышах'],['smoke','Дым из труб'],['prints','Следы']].forEach(function(x){check(cards,x[0],x[1],x[2]);});
		}
		function eventUI(){
			add(area,'div','v5heading','Показать событие');
			add(area,'div','v5hint','Нажмите на название, чтобы запустить сцену. Переключатель справа разрешает её случайное появление.');
			var grid=add(area,'div','wb6events');
			events.forEach(function(name,i){
				var cell=add(grid,'div','wb6event');
				button(cell,'','▷  '+name,function(){finish();showEvent(i);});
				var b=button(cell,'','',function(){
					var j=prefs.disabled.indexOf(i);if(!i)prefs.train=!prefs.train;
					else if(j<0)prefs.disabled.push(i);else prefs.disabled.splice(j,1);
					persist();paint();
				});
				function paint(){var on=i?prefs.disabled.indexOf(i)<0:prefs.train;mark(b,on);b.textContent=on?'Вкл':'Выкл';b.setAttribute('aria-label','Автозапуск · '+name);}
				paint();
			});
			add(area,'div','v5hint','Нажмите на поезд, чтобы остановить его или продолжить движение.');
		}

			function add(el,tag,cls,label){var child=node(tag,cls,label);el.appendChild(child);return child;}
			function button(el,cls,label,fn){var b=add(el,'button',cls,label);b.onclick=fn;return b;}
			function mark(el,on){el.setAttribute('aria-pressed',String(!!on));}
			function clean(el){while(el.firstChild)el.removeChild(el.firstChild);}
			var row=add(sec,'div','nfw-row'),label=add(row,'div','nfw-label');
			add(label,'span','','Winter Blue v10');
			var current=add(label,'strong','nfw-current'),open=button(row,'nfw-open','Настроить',function(){
				editor=prefs.mode<0?0:prefs.mode;tab=0;render();dlg.showModal();tabs[0].focus();dlg.scrollTop=0;
			});
			open.setAttribute('aria-haspopup','dialog');
			var dlg=add(row,'dialog','nfw-dlg'),bar=add(dlg,'div','nfw-bar');
			dlg.setAttribute('aria-label','Настройки Winter Blue');
			add(bar,'div','nfw-title','Winter Blue   /   10');
			function finish(){if(dlg.open)dlg.close();if(open.isConnected)open.focus({preventScroll:true});}
			button(bar,'nfw-close','×',finish).setAttribute('aria-label','Закрыть');
			var nav=add(dlg,'div','v5nav'),tab=0,editor=0,tabs=['Галерея','Конструктор','Коллекция','Атмосфера','Деревушка','События','Стили','Спутник','Игры','Станция','Мастерская','Роутер','Карта','Погода','Находки','Праздники','Открытка','Обои','Семьи','Строительство','Интерьеры','Жители сети','Приключения','Курсор','Природа','Диагностика'].map(function(name,i){
				return button(nav,'',name,function(){tab=i;render();dlg.scrollTop=0;});
			});
			var area=add(dlg,'div','v5area'),note=add(dlg,'div','v5note');
			note.setAttribute('aria-live','polite');
menu9();
			function refresh(redraw){
				current.textContent=modeName();
				note.textContent=stored?'Выбор и прогресс сохраняются в этом браузере.':'Хранилище недоступно. Изменения действуют до перезагрузки.';
				if(redraw&&dlg.open)render();
			}
			function choose(k){
				prefs.mode=k;persist();finish();
				// V5_CHOICE
			}
			function gallery(){
				var modes=add(area,'div','v5modes');
				var any=button(modes,'','Случайный выбор',function(){choose(-1);});
				add(any,'span','','60% снеговики · 30% звери · 8% особые · 2% секретные');
				var fav=button(modes,'','Из избранных',function(){choose(-2);});
				add(fav,'span','',prefs.favs.length?'В подборке '+prefs.favs.length+' из 85':'Нажмите ♡ у любимых героев');
				fav.disabled=!prefs.favs.length;mark(any,prefs.mode===-1);mark(fav,prefs.mode===-2);
				var list=add(area,'div','nfw-list');
				names.forEach(function(name,k){
					var group=k<4?0:k<14||k>=18&&k<=34||k>=40&&k<55||k>=60&&k<75?1:k<16||k>=35&&k<=37||k>=75&&k<80?2:3;
					var cell=add(list,'div','v5cell');
					var b=button(cell,'nfw-item nfw-group'+group,'',function(){choose(k);});
					mark(b,prefs.mode===k);var canvas=add(b,'canvas','nfw-pic');avatar(canvas,k);
					add(b,'strong','',name);add(b,'span','',categories[group]);
					var liked=prefs.favs.indexOf(k)>=0;
					var heart=button(cell,'v5heart',liked?'♥':'♡',function(){
						if(liked)prefs.favs.splice(prefs.favs.indexOf(k),1);else prefs.favs.push(k);
						if(!prefs.favs.length&&prefs.mode===-2)prefs.mode=-1;
						persist();var y=dlg.scrollTop;render();dlg.scrollTop=y;area.querySelectorAll('.v5heart')[k].focus({preventScroll:true});
					});
					heart.setAttribute('aria-label',(liked?'Убрать из избранных. ':'В избранное. ')+name);mark(heart,liked);
				});
			}
			function builder(){
				var wrap=add(area,'div','v5build'),left=add(wrap,'div','v5hero'),panel=add(wrap,'div','v5panel');
				var pic=add(left,'canvas','v5pic'),caption=add(left,'div','v5caption',names[editor]);
				var a=(prefs.styles[editor]||[editor%5,editor%5,0,0]).slice();
				function paint(){avatar(pic,editor,a);}
				paint();
				var picker=add(panel,'select','v5picker');picker.setAttribute('aria-label','Персонаж');
				names.forEach(function(n,i){var opt=add(picker,'option','',n);opt.value=i;});picker.value=editor;
				picker.onchange=function(){editor=+picker.value;render();};
				var rows=[];
				['Шарф','Шапка и аксессуары','Головной убор и очки','Выражение лица'].forEach(function(name,i){
					add(panel,'div','v5heading',name);
					var strip=add(panel,'div','v5strip');
					var opts=i<2?['Клюква','Лазурь','Мята','Сирень','Мандарин']:i===2?['Свой стиль','Шапка','Цилиндр','Корона','Очки']:['Обычное','Улыбка','Удивление','Подмигивание'];
					if(i<2)opts.push(i===0?'Полярный шарф':'Малиновый бархат');
					if(i===2)opts.push('Ушки');if(i===0)opts=opts.concat(['Лёд','Пион','Индиго','Олива','Карамель','Черника','Пихта','Графит','Ваниль','Море','Лайм','Гранат','Ирис','Абрикос']);
					var buttons=opts.map(function(n,j){
						var b=button(strip,i<2?'v5swatch':'',i<2?'':n,function(){a[i]=j;update();});
						if(i<2){b.style.setProperty('--sw',(i===0&&j===5?'#44dce0':colors[j][1]));b.title=n;b.setAttribute('aria-label',name+' · '+n);}
						return b;
					});rows.push(buttons);
				});
				function update(){rows.forEach(function(r,i){r.forEach(function(b,j){mark(b,a[i]===j);});});paint();}
				var actions=add(panel,'div','v5actions');
				button(actions,'','Случайный образ',function(){a=[20,6,6,4].map(function(n){return Math.floor(Math.random()*n);});update();});
				button(actions,'v5save','Сохранить и выбрать',function(){prefs.styles[editor]=a.slice();choose(editor);});
				button(left,'v5clear','Вернуть исходный вид',function(){delete prefs.styles[editor];persist();render();});
				add(panel,'div','v5hint','Шарф появляется на третьем комке. Изменения применятся к новым фигуркам.');update();
			}
			function collection(){album7();
				add(area,'div','v5heading','Собрано '+prefs.found.length+' из 85  ·  Слеплено '+prefs.made+'  ·  Обрушено '+prefs.falls);
				var grid=add(area,'div','v5awards');
				earned().forEach(function(a){var card=add(grid,'div','v5award'+(a[2]>=a[3]?' done':''));
					add(card,'strong','',(a[2]>=a[3]?'✓  ':'')+a[0]);add(card,'span','',a[1]);
					var meter=add(card,'progress','');meter.max=a[3];meter.value=Math.min(a[2],a[3]);meter.setAttribute('aria-label',a[0]);
					add(card,'small','',meter.value+' / '+a[3]);});
				add(area,'div','v5heading','Подарки · '+prefs.inventory.length+' из '+prizes.length);
				var loot=add(area,'div','v5roster');prizes.forEach(function(n,k){add(loot,'span',prefs.inventory.indexOf(k)>=0?'done':'',n);});
				add(area,'div','v5heading','Персонажи');
				var roster=add(area,'div','v5roster');
				names.forEach(function(n,i){var got=prefs.found.indexOf(i)>=0;add(roster,'span',got?'done':'',(got?'✓ ':'○ ')+n);});
			}
			function atmosphere(){snowUI();
				add(area,'div','v5heading','Эффекты меняются сразу');
				var grid=add(area,'div','v5weather');
				[['village','Зимняя деревушка','Домики, дым, фонари и прогулки по снегу'],['aurora','Северное сияние','На тёмном фоне'],['stars','Падающие звёзды','Короткие вспышки в небе'],['storm','Автоматическая метель','Порывы ветра и густой снег'],['lights','Гирлянда','Огоньки по верхнему краю'],['gifts','Подарки','Время от времени появляются в снегу']].forEach(function(item){
					var btn=button(grid,'v5switch','',function(){prefs[item[0]]=!prefs[item[0]];mark(btn,prefs[item[0]]);skyFrame=-100;persist();});
					add(btn,'strong','',item[1]);add(btn,'span','',item[2]);mark(btn,prefs[item[0]]);
				});
				add(area,'div','v5heading','Цвет сияния');
				var strip=add(area,'div','v5strip');
				['Полярный','Сиреневый','Лазурный','Розовый'].forEach(function(n,i){
					var b=button(strip,'',n,function(){prefs.hue=i;prefs.aurora=true;skyFrame=-100;persist();render();});mark(b,prefs.hue===i);
				});
			}
			stationOpen=function(){if(!open.isConnected)return;tab=9;render();if(!dlg.open)dlg.showModal();dlg.scrollTop=0;};
function title7(t){return add(area,'div','v5heading',t);}
function hint7(t){return add(area,'div','v5hint',t);}
function actions7(){return add(area,'div','v5actions');}
function pick7(parent,title,list,index,fn){
 var field=add(parent,'label','wb6field',title),s=add(field,'select','v5picker');
 list.forEach(function(n,i){add(s,'option','',n).value=i;});s.value=index;s.onchange=function(){fn(+s.value);};return s;
}
function field7(parent,title,type,value,fn){
 var field=add(parent,'label','wb6field',title),s=add(field,'input',type==='text'?'v5picker':'');s.type=type;s.value=value;s.oninput=function(){fn(s.value);};return s;
}
function toggles7(rows){var g=add(area,'div','v5weather');rows.forEach(function(row){var k=row[0],b=button(g,'v5switch','',function(){prefs[k]=!prefs[k];mark(b,prefs[k]);persist();});add(b,'strong','',row[1]);if(row[2])add(b,'span','',row[2]);mark(b,prefs[k]);});}
function styles7(){
 title7('Палитра и настроение');
 var grid=add(area,'div','v5weather');
 presets.forEach(function(n,i){
 var b=button(grid,'v5switch','',function(){
 var a=[[0,0,0,0,0],[1,1,1,0,2],[0,2,0,5,1],[3,1,1,0,0],[0,3,0,2,3],[1,1,1,3,2],[2,2,0,4,1],[3,0,1,0,0]][i];
 Object.assign(prefs,{theme:i,hue:a[0],style:a[1],lamp:a[2],day:a[3],district:a[4],lights:i===2||i===6,aurora:[0,1,3,5].includes(i),stars:i!==7,sky7:i!==7,storm:i===0||i===1,village:i!==7,flakes:i!==7,gifts:i!==7,walk:i!==7,train:i!==7,secrets:i!==7});
 skyFrame=-100;persist();render();});
 b.style.backgroundImage='linear-gradient(110deg,'+['#153e70','#135265','#773348','#161938','#495177','#387ca2','#8a5142','#313d51'][i]+',transparent)';
 add(b,'strong','',n);add(b,'span','',districts[[0,2,1,0,3,2,1,0][i]]);mark(b,prefs.theme===i);});
 title7('Районы');pick7(area,'Сменить вид',districts,prefs.district,function(i){prefs.village=true;prefs.district=i;persist();finish();});
 toggles7([['sky7','Луна, облака и созвездия'],['parallax','Параллакс гор'],['physics7','Снежные постройки'],['stories','Сценки и характеры']]);
 hint7('Дважды нажмите на сугроб, чтобы вырастить ель. Положите три комка рядом для крепости, поднимите средний для иглу или сделайте его в полтора раза крупнее для зверька.');
}
function portrait7(i){
 var canvas=add(area,'canvas','pic7'+([16,17,38,39,55,56,57,58,59,80,81,82,83,84].includes(i)?' rare7':''));avatar(canvas,i);return canvas;
}
function petUI(){pet9();
 title7('Постоянный житель');
 var i=prefs.pet;if(i>=0)portrait7(i);
 pick7(area,'Спутник',['Без спутника'].concat(names),i+1,function(k){prefs.pet=k-1;petMode=0;buddy=null;persist();render();});
 field7(area,'Имя','text',prefs.nick,function(v){prefs.nick=v.slice(0,18);persist();}).maxLength=18;
 toggles7([['follow','Следовать за указателем']]);
 if(i>=0){var a=actions7();button(a,'v5save','Позвать',function(){prefs.village=true;petMode=0;call7=age;persist();finish();});button(a,'','Изменить наряд',function(){editor=i;tab=1;render();});}
 petsUI();hint7('Спутник встречает вас, гуляет с фонарём и приносит подарки. Во время метели он ищет укрытие.');
}
function album7(){
 var i=editor;
 pick7(area,'Альбом жителей',names,i,function(k){editor=k;render();});portrait7(i);
 hint7(names[i]+' · '+traits[i%7]+' · '+['Ищет свой потерянный помпон','Собирает цилиндры','Слушает звон льда','Рисует морозные узоры','Прячет морковь под мостом','Учит кота рыбачить','Греется у печки','Привозит бамбук','Ищет следы зайца','Разучивает пируэт','Считает звёзды','Приносит снежки','Ныряет под лёд','Возит почту','Расчищает пути','Ищет спутники','Охраняет ледник','Правит замком','Зимует в хвое','Стирает шарфы','Запасает шишки','Возит упряжку','Следует за луной','Поёт на ветках','Путешествует по льду','Ловит снег иголками','Делится уловом','Строит плотину','Роет норки','Копит конфеты','Вяжет шарфы','Катает малышей','Носит снежную шапку','Дремлет на чердаке','Плывёт среди звёзд','Выращивает кристаллы','Подсвечивает тропинки','Живёт в вихре','Оставляет радугу','Зажигает сияние','Любит мандариновые ванны','Зарывает орешки','Дремлет на воде','Поёт Луне','Стряхивает иней','Спит клубком','Пробует хвою','Покоряет крыши','Скользит на животе','Ищет снежную шапку','Плывёт за звёздами','Выходит из норки','Купается в снегу','Греется у трубы','Обожает сугробы','Выращивает лес','Танцует в сиянии','Собирается из льдин','Спит в облаках','Рассыпает звёзды','Выходит на опушку','Ищет жёлуди','Тащит ветки','Сушит травы','Планирует над лесом','Сторожит полночь','Ищет дупло','Собирает блестящие вещи','Ныряет в снег','Ловит снежинки','Греется на льдине','Раздвигает лёд','Пускает фонтан','Греет малыша','Стряхивает иней','Оставляет искры','Ловит лунный свет','Переливается на морозе','Парит среди облаков','Ищет клад','Возрождается из кристаллов','Плывёт за кометой','Любит сугробы','Заводит часы','Прячет зверька в шляпе'][i]+'.');
 var a=actions7();button(a,'v5save','Сделать спутником',function(){prefs.pet=i;buddy=null;tab=7;persist();render();});
 hint7('Увидено событий '+prefs.seen.length+' из '+events.length+' · Личных рекордов '+prefs.scores.filter(Boolean).length+' из 30');
 transfer7(false);
}
function transfer7(map){
 var a=actions7(),file=add(area,'input','');file.type='file';file.accept='.json';file.hidden=true;file.style.display='none';
 button(a,'','Экспорт JSON',function(){
 var url=URL.createObjectURL(new Blob([JSON.stringify({winterBlue:10,kind:map?'map':'profile',data:map?getMap():prefs})],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download=map?'village.json':'winter-blue-v10.json';link.click();setTimeout(function(){URL.revokeObjectURL(url);},3000);});
 button(a,'','Импорт JSON',function(){file.click();});
 file.onchange=async function(){var f=file.files[0];if(!f)return;try{
 if(f.size>400000)throw Error();var obj=JSON.parse(await f.text());
 if(![7,8,9,10].includes(obj.winterBlue)||obj.kind!==(map?'map':'profile')||!obj.data||!Array.isArray(obj.data.objects)||(!map&&!Number.isInteger(obj.data.mode)))throw Error();
 if(!window.confirm(map?'Заменить текущую расстановку?':'Заменить настройки и коллекцию в этом браузере?'))return;
 if(map)applyMap(obj.data);else{prefs=readPrefs(obj.data);buddy=null;skyFrame=-100;persist();}render();
 }catch(e){note.textContent='Не удалось открыть файл. Выберите подходящий JSON Winter Blue v10.';}};
}
function station7(){railUI();hint7('После рейса «Отправить состав» откроется выбранный район. Нажмите номер у стрелки, чтобы сменить маршрут.');
transportUI();
 title7('Станция Nightfall');
 var list=['Случайный','Пассажирский','Почтовый','Грузовой','Золотой экспресс'];
 hint7(party&&party.i===0?'На линии · '+list[party.type]:prefs.train&&prefs.village?'До отправления около '+Math.ceil(Math.max(0,nextTrain-age)/60)+' с активной сцены. Интервал около 108 с.':'Автоматические рейсы выключены.');
 pick7(area,'Состав',list,prefs.engine,function(i){prefs.engine=i;persist();});
 field7(area,'Цвет локомотива','color',prefs.paint,function(v){prefs.paint=v;persist();});
 button(actions7(),'v5save','Вызвать поезд',function(){prefs.village=true;persist();showEvent(0);finish();});
 hint7('Нажмите на вагон для паузы и ещё раз для продолжения. Золотой экспресс сохраняет свой цвет.');
}
function routerUI(){
 title7('Реакции деревушки');
 hint7('Используются доступные показатели открытой страницы. Дополнительных запросов к роутеру нет.');
 toggles7([['react','Включить реакции'],['clients7','Устройства','Такси и число гуляющих'],['cpu7','Процессор от 85%','Робот с лопатой'],['temp7','От 70 °C','Снеговик с веером'],['link7','Интернет','Сигнал на башне'],['traffic7','Трафик от 20 Мбит/с','Загрузка — грузовой поезд, отдача — почта'],['time7','Время','Звезда за сутки работы и полночь']]);
}

function games7(){pick7(area,'Сложность',['Легко','Обычно','Сложно'],prefs.level9,function(i){prefs.level9=i;persist();render();});
 var games=['Снежный тир','Рыбалка','Гонки на санках','Каток','Потерянный подарок','Башня','Вернуть морковь','Чьи следы?'];
 var hints=['Попадайте в движущуюся мишень.','Нажмите на поплавок, когда он нырнёт и окрасится зелёным.','Меняйте дорожку нажатием. Обходите ёлки.','Ведите пингвина пальцем или мышью к звёздам.','Следите за подарком. После перемешивания нажмите на нужный сугроб.','Нажимайте, чтобы сбрасывать комки точно на вершину.','Перетащите морковь на лицо снеговика.','Выберите, кто оставил след.'];
 var pick=pick7(area,'Мини-игра',games.concat(games8,moreGames),gameIndex,function(i){gameIndex=i;render();});
 var k=gameIndex;if(k>=18){play9(k-18);return;}if(k>=8){arcade8(k-8);return;}hint7(hints[k]);var out=title7('Рекорд · '+(prefs.scores[k]||0));
 var cv=add(area,'canvas','stage7');cv.width=620;cv.height=315;var c=cv.getContext('2d'),start=button(actions7(),'v5save','Играть · 30 с',begin);
 var elapsed=0,score=0,active=false,last,frame=0,x=310,y=140,lane=1,bx=310,by=240,goal=0,round=0,hit=false,drag=false,prev=0,px=310,py=150,stack=[],guess=0,permutation=[0,1,2],swap=0,level=0,status='';
 function random(){goal=Math.floor(Math.random()*3);guess=Math.floor(Math.random()*3);x=rnd(80,540);y=rnd(55,210);round=elapsed;hit=false;permutation=[0,1,2];swap=Math.random()<.5?1:2;bx=74;by=238;drag=false;}
 function begin(){cancelAnimationFrame(frame);active=true;score=elapsed=prev=0;level=0;stack=[];lane=1;status='';random();last=performance.now();start.textContent='Сначала';loop(last);}
 function loop(now){
 if(!cv.isConnected||!dlg.open)return;
 var dt=Math.min(.07,(now-last)/1000)*[.8,1,1.25][prefs.level9];last=now;
 if(!document.hidden)elapsed+=dt;
 if(elapsed>=30){active=false;prefs.scores[k]=Math.max(score,prefs.scores[k]||0);persist();out.textContent='Итог · '+score+'   Рекорд · '+prefs.scores[k];start.textContent='Ещё раз';return;}
 out.textContent='Осталось '+Math.ceil(30-elapsed)+' с   ·   Счёт '+score+'   ·   Рекорд '+(prefs.scores[k]||0);
 paint(dt);frame=requestAnimationFrame(loop);
 }
 function win(ok){score=Math.max(0,score+(ok?1:-1));status=ok?'+1':'−1';random();}
 function paint(dt){
 var t=elapsed-round,i,j,a,b;var grad=c.createLinearGradient(0,0,0,315);grad.addColorStop(0,'#112743');grad.addColorStop(1,'#286592');rect6(c,0,0,620,315,grad);
 for(i=0;i<50;i++)dot(c,i*139%620,(i*67+elapsed*18)%315,1.2,'#ccedff');
 if(!k){x=310+230*Math.sin(elapsed*1.52);y=145+92*Math.cos(elapsed*2.7);[38,26,13].forEach(function(r,i){dot(c,x,y,r,i===1?'white':'#ee5964');});}
 if(k===1){a=t%2.6;hit=a>1.82&&a<2.51;ell(c,310,175,134,41,'#89dafa');ell(c,310,175,123,31,'#123b62');y=146+(hit?36:4*Math.sin(t*7));line(c,[[80,0],[310,y]],'#d5edff',2);dot(c,310,y,20,hit?'#55ecac':'#f65954');}
 if(k===2){
 for(i=0;i<3;i++){a=110+i*200;rect6(c,a-92,0,184,315,'#bde5ff29');if(i===goal)pine(c,a,-10+t*190,58);}
 a=110+lane*200;mini(c,4,a,264,18,false,false);rect6(c,a-34,265,68,6,'#ed6367');
 if(t>1.48)win(lane!==goal);}
 if(k===3){px=approach(px,bx,dt*375);py=approach(py,by,dt*375);star(c,x,y,23);mini(c,9,px,py+20,16,false,true);if(active&&Math.hypot(x-px,y-py)<31){score++;x=rnd(45,570);y=rnd(40,267);}}
 if(k===4){for(i=0;i<3;i++){a=110+200*(i+((i+swap)%3-i)*clamp((t-.95)/1.2,0,1));b=205-90*Math.sin(Math.PI*clamp((t-.95)/1.2,0,1))*(i-1);ell(c,a,b,76,45,snowWhite);if(t<.95&&i===goal){rect6(c,a-22,b-32,44,40,'#ff4964');rect6(c,a-4,b-32,8,40,'#ffc946');}}text7(c,t<2.15?'Следите за подарком':'Где подарок?',310,44,21);}
 if(k===5){x=310+208*Math.sin(elapsed*(1.9+level*.045));dot(c,x,28,18,snowWhite);dot(c,310,293,21,'#b7d8ed');stack.forEach(function(a,i){dot(c,a,260-i*32,18,snowWhite);});}
 if(k===6){x=275+goal*120;y=115;dot(c,x,224,80,snowWhite);dot(c,x,y,57,snowWhite);[-1,1].forEach(function(d){dot(c,x+18*d,y-13,6,timber);});shapeFill(c,[[bx-23,by-13],[bx+43,by],[bx-23,by+13]],'#f99737');}
 if(k===7){for(i=0;i<3;i++){a=110+i*200;text7(c,['Заяц','Снегирь','Медведь'][i],a,261,23);}
 for(i=0;i<2;i++){a=250+i*120;b=100+i*29;
 if(guess===0){ell(c,a-14,b-23,10,26,snowWhite);ell(c,a+14,b-23,10,26,snowWhite);dot(c,a,b+22,10,snowWhite);}
 if(guess===1)for(j=-1;j<2;j++)line(c,[[a,b+22],[a,b],[a+25*j,b-34]],snowWhite,6);
 if(guess===2){ell(c,a,b,26,20,snowWhite);for(j=-2;j<3;j++)dot(c,a+14*j,b-32+j*j*2,6,snowWhite);}}}
 if(t<.5)text7(c,status,42,38,23);
 }
 function pos(e){var r=cv.getBoundingClientRect();return [(e.clientX-r.left)*620/r.width,(e.clientY-r.top)*315/r.height];}
 cv.onpointerdown=function(e){if(!active)return;var p=pos(e),d=Math.hypot(x-p[0],y-p[1]),i=clamp(Math.floor(p[0]/207),0,2);cv.setPointerCapture(e.pointerId);
 if(k===0)win(d<=44);if(k===1)win(hit&&Math.hypot(p[0]-310,p[1]-y)<56);if(k===2)lane=i;if(k===3){bx=p[0];by=p[1];}
 if(k===4&&elapsed-round>=2.15)win(i===(goal+swap)%3);
 if(k===5){if(Math.abs(x-(stack.at(-1)||310))<32){stack.push(x);level++;score=Math.max(score,level);if(stack.length===8)stack=[];}else{stack=[];level=0;}}
 if(k===6&&Math.hypot(p[0]-bx,p[1]-by)<53)drag=true;if(k===7&&p[1]>200)win(i===guess);
 };
 cv.onpointermove=function(e){if(!active||(!drag&&k!==3))return;var p=pos(e);bx=p[0];by=p[1];};
 cv.onpointerup=function(e){if(active&&drag){var p=pos(e);win(Math.hypot(x-p[0],y-p[1])<55);}};
 cv.onpointercancel=function(){drag=false;};random();paint(0);
}
var gameIndex=0;

var undo7=[],redo7=[],selected7=0,tool7=0;
function editor7(){
buildUI();
 var ids=Object.keys(initialLayout).filter(function(k){return k!=='pond';}),items=ids.map(function(k){return prefs.objects.find(function(o){return o.src===k&&!o.copy;})||{src:k,x:initialLayout[k],s:1,a:0,m:1,y:0,colors:[]};}).concat(prefs.objects.filter(function(o){return o.copy;}));
 function name(o){return (o.hide?'× ':'')+o.src.replace('home','Дом ').replace('tree','Ель ').replace('lamp','Фонарь ').replace('bridge','Мост').replace('tower','Часы').replace('mill','Мельница')+(o.copy?' +':'');}
 selected7=clamp(selected7,0,items.length-1);var obj=items[selected7];
 function remember(){undo7.push(getMap());if(undo7.length>32)undo7.shift();redo7=[];}
 function store(){if(!prefs.objects.includes(obj))prefs.objects.push(obj);if(!obj.copy)prefs.layout[obj.src]=obj.x;prefs.village=true;prefs.district=0;persist();}
 function change(fn){remember();obj.x=loc(obj);fn();store();render();}
 function loc(o){return o.copy?o.x:prefs.layout[o.src]||initialLayout[o.src];}
 var g=add(area,'div','wb6form');
 pick7(g,'Объект',items.map(name),selected7,function(i){selected7=i;render();});
 pick7(g,'Инструмент',['Перемещение','Нарисовать дорожку','Маршрут первого жителя','Рельсы слева направо','Маршрут транспорта','Установить предмет'],tool7,function(i){tool7=i;render();});
 var cv=add(area,'canvas','stage7');cv.width=950;cv.height=220;var c=cv.getContext('2d'),drag=false;
 function paint(){
 rect6(c,0,0,950,220,'#10233c');rect6(c,0,195,950,26,'#d7efff');
 ['path','route','rail','road'].forEach(function(k){if(prefs[k].length>1)line(c,prefs[k].map(function(a){return [a[0]*950,a[1]+195];}),k==='path'?'#86b3d5':'#63ffde',5);});
 prefs.props.forEach(function(p){prop8(c,p[0],p[1]*950,195+p[2],.85);});items.forEach(function(o,i){
 var x=loc(o)*950,y=195+o.y;if(o.hide)return;
 c.save();c.translate(x,y);c.rotate(o.a*Math.PI/180);c.scale(o.s*o.m,o.s);
 if(i===selected7){c.strokeStyle='#64e8ff';c.lineWidth=2;c.strokeRect(-33,-74,66,79);}
 if(o.src.startsWith('tree'))pine(c,0,0,60);
 else if(o.src.startsWith('lamp')){rect6(c,-2,-37,4,37,'#8599bb');dot(c,0,-38,5,'#ffcb71');}
 else if(o.src==='bridge')rect6(c,-29,-12,58,8,'#b48461');
 else{rect6(c,-24,-39,48,39,o.colors[0]||'#b76752');shapeFill(c,[[-29,-39],[5,-67],[29,-39]],o.colors[1]||'#9f4656');rect6(c,-8,-28,14,13,o.colors[2]||'#ffd898');}
 c.restore();});
 }
 cv.onpointerdown=function(e){drag=true;remember();cv.setPointerCapture(e.pointerId);if(tool7===5){drag=false;if(prefs.props.length<50){var box=cv.getBoundingClientRect();prefs.props.push([propKind,(e.clientX-box.left)/box.width,clamp((e.clientY-box.top)/box.height*220-195,-100,10)]);persist();paint();}return;}if(tool7)prefs[['','path','route','rail','road'][tool7]]=[];cv.onpointermove(e);};
 cv.onpointermove=function(e){if(!drag)return;var b=cv.getBoundingClientRect(),x=clamp((e.clientX-b.left)/b.width,.01,.99),y=(e.clientY-b.top)/b.height*220-195;
 if(!tool7){obj.x=x;obj.y=clamp(Math.round(y+24),-90,10);if(!obj.copy)prefs.layout[obj.src]=x;}else{var a=prefs[['','path','route','rail','road'][tool7]];if(a.length<180)a.push([x,clamp(y,-100,10)]);}paint();};
 cv.onpointerup=cv.onpointercancel=function(){if(drag){drag=false;if(!tool7)store();else{prefs.rail.sort(function(a,b){return a[0]-b[0];});persist();}paint();}};
 paint();hint7('Схема Старого города. Выберите объект и перетащите его на схеме. Маршрут отмечен мятной линией.');
 g=add(area,'div','wb6form');
 [['s','Размер',40,180,100],['a','Поворот',-60,60,1]].forEach(function(v){var z=field7(g,v[1],'range',obj[v[0]]*v[4],function(){});z.min=v[2];z.max=v[3];z.value=obj[v[0]]*v[4];z.onchange=function(){change(function(){obj[v[0]]=+z.value/v[4];});};});
 if(obj.src.startsWith('home'))['Стены','Крыша','Окна'].forEach(function(n,i){var z=field7(g,n,'color',obj.colors[i]||['#b76752','#9f4656','#ffd898'][i],function(){});z.onchange=function(){change(function(){obj.colors[i]=z.value;});};});
 var a=actions7();
 function btn(n,f){return button(a,'',n,f);}
 btn('Отразить',function(){change(function(){obj.m*=-1;});});
 btn(obj.hide?'Вернуть':'Убрать',function(){change(function(){obj.hide=!obj.hide;});});
 btn('Копия',function(){remember();prefs.objects.push(Object.assign({},obj,{colors:obj.colors.slice(),copy:true,x:clamp(loc(obj)+.06,.02,.98)}));selected7=items.length;prefs.district=0;persist();render();}).disabled=items.length>=40;
 btn('Стереть линии',function(){remember();prefs.path=[];prefs.route=[];prefs.road=[];prefs.rail=[];persist();render();});
 btn('↶ Отмена',function(){redo7.push(getMap());applyMap(undo7.pop());render();}).disabled=!undo7.length;
 btn('↷ Повтор',function(){undo7.push(getMap());applyMap(redo7.pop());render();}).disabled=!redo7.length;
 title7('Сохранённые расстановки');a=actions7();
 [0,1,2,3,4,5,6,7,8,9].forEach(function(i){btn('Записать '+(i+1),function(){prefs.slots[i]=getMap();persist();render();});btn('Открыть '+(i+1),function(){remember();applyMap(prefs.slots[i]);render();}).disabled=!prefs.slots[i];});
 transfer7(true);
}


var propKind=0;
function slider8(title,k){var label=add(area,'label','wb6field'),out=add(label,'span','',title+' · '+prefs[k]),r=add(label,'input','');r.type='range';r.min=0;r.max=100;r.value=prefs[k];r.oninput=function(){prefs[k]=+r.value;out.textContent=title+' · '+r.value;};r.onchange=persist;}
function profiles8(){
 pick7(area,'Профиль отрисовки',['Экономный · 20 кадров/с','Стандартный · 30 кадров/с','Максимальный · 60 кадров/с'],prefs.quality,function(i){detailDrop=stressed=smooth=0;prefs.quality=i;prefs.economy=i===0?1:2;persist();});
 toggles7([['auto8','Снижать детализацию при замедлении'],['quiet8','Тихие ночи'],['life','Бытовые сценки'],['forest8','Снег на ветках']]);
}
function petsUI(){
 title7('Друзья и забота');
 prefs.extras.forEach(function(k,i){pick7(area,'Друг '+(i+1),['Нет'].concat(names),k+1,function(v){prefs.extras[i]=v-1;persist();});});
 hint7('Сначала выберите основного спутника ниже. Число видимых друзей зависит от профиля отрисовки.');
 var a=actions7();['Погладить','Покормить','Бросить снежок','Спать','В поезд','Гулять','Игрушка'].forEach(function(n,i){button(a,'',n,function(){prefs.village=true;petMode=i+1;petSince=age;if(i===0)task9(8);prefs.love9+=i===1||i===6?2:1;if(i===1)petFed=age;if(i===4)showEvent(0);if(i===3)prefs.petHouse=true;persist();finish();}).disabled=prefs.pet<0;});
 toggles7([['petHouse','Ледяной домик']]);
}
function transportUI(){
 title7('Вызвать транспорт');var a=actions7();vehicleNames.forEach(function(n,i){button(a,'',n,function(){prefs.village=true;ride8(i);persist();finish();});});
 toggles7([['traffic8','Случайные поездки']]);
}
function buildUI(){
 field7(area,'Название деревушки','text',prefs.townName,function(n){prefs.townName=n.slice(0,25);persist();}).maxLength=25;
 pick7(area,'Предмет для установки',propNames,propKind,function(k){propKind=k;tool7=5;render();});
 var a=actions7();button(a,'','Убрать последний предмет',function(){undo7.push(getMap());prefs.props.pop();persist();render();});
 button(a,'','Назначить жителей',function(){tab=12;render();});
 hint7('Выберите предмет и нажмите на схему. Для рельсов и дороги смените инструмент. Рельсы рисуйте слева направо.');
}
function mapUI(){
 title7(prefs.townName||'Карта деревушки');
 var grid=add(area,'div','w8map'),sx=0;
 districts.forEach(function(n,i){var b=button(grid,'', '',function(){prefs.village=true;journey={d:i,t:age};persist();finish();msg(n);});mark(b,prefs.district===i);
 var cv=add(b,'canvas','stage7');cv.width=248;cv.height=102;var c=cv.getContext('2d');back8(c,248,102,i,0,0);
 if(i>=10)land9(c,i,124,94,.85);else if(i>=4)venue8(c,sets8[i-4][0],119,97,.75,false);else if(i>0)prop8(c,[5,2,8,4][i],122,95,1);else cottage8(c,119,96,.86,0,0);
 add(b,'strong','',n);});
 grid.addEventListener('touchstart',function(e){sx=e.touches[0].clientX;},{passive:true});
 grid.addEventListener('touchend',function(e){var dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>70){prefs.district=(prefs.district+(dx<0?1:17))%18;prefs.village=true;persist();render();}},{passive:true});
 title7('Жители Старого города');var g=add(area,'div','wb6form');for(let i=0;i<5;i++)pick7(g,'Дом '+(i+1),['Случайный'].concat(names),(prefs.owners[i]==null?-1:prefs.owners[i])+1,function(v){prefs.owners[i]=v-1;persist();});
}
function climateUI(){
 title7('Погода над деревушкой');
 pick7(area,'Источник',['Вручную','Смена каждые 150 секунд','Погода Nightfall'],prefs.weatherMode,function(i){prefs.weatherMode=i;prefs.weather=i===2;persist();render();});
 hint7('Сейчас · '+weatherNames[wx]+(prefs.weatherMode===2&&!forecast?' · Нет данных, выбрана ясная ночь':''));
 var a=actions7();weatherNames.forEach(function(n,i){mark(button(a,'',n,function(){prefs.weatherMode=0;prefs.weather=false;prefs.climate=i;prefs.day=i===9?3:0;prefs.frost=i===1;prefs.ice=i!==6;persist();finish();}),wx===i);});
 slider8('Свет неба','skyPower');slider8('Туман','fogPower');slider8('Блеск кристаллов','glint');
}
function lootUI(){
 title7('Кошелёк · '+prefs.wallet+' ✦');toggles7([['events8','Находки под снегом']]);
 hint7('Расчищайте снег или удерживайте кнопку на нижнем сугробе около секунды. Купленные украшения появляются в деревушке.');
 var list=add(area,'div','v5roster');goods.forEach(function(n,i){add(list,'span',prefs.loot[i]?'done':'',n+' · '+(prefs.loot[i]||0));});
 title7('Лавка');var a=actions7();
 propNames.forEach(function(n,i){var price=1+i%4;button(a,'',n+' · '+price+' ✦',function(){prefs.wallet-=price;prefs.props.push([i,.08+Math.random()*.84,-13]);if(!prefs.owned.includes(i))prefs.owned.push(i);prefs.village=true;persist();render();}).disabled=prefs.wallet<price||prefs.props.length>=50;});
}
function festUI(){
 title7('Календарь');toggles7([['calendar','Праздники по часам устройства']]);
 var el=field7(area,'День рождения · ДД.ММ','text',prefs.bday.split('-').reverse().join('.'),function(v){if(!v||/^([012]\d|3[01])\.(0[1-9]|1[012])$/.test(v)){prefs.bday=v.split('.').reverse().join('-');lastDate='';persist();}});el.maxLength=5;
 hint7('Дата хранится в профиле браузера. Год вводить не нужно. Нажмите на праздник для просмотра связанной сцены.');
 var a=actions7();['1 декабря · Открытие зимы','25 декабря · Огни','31 декабря · Обратный отсчёт','1 января · Салют','7 января · Рождество','14 января · Ярмарка','14 февраля · День влюблённых','Конец февраля · Проводы зимы'].forEach(function(n,i){button(a,'',n,function(){showEvent([0,37,2,5,16,35,22,43][i]);finish();});});
}

function cardUI(){studio8(false);}
function wallUI(){studio8(true);}
function studio8(full){
 var cv=add(area,'canvas','stage7 poster8'),c=cv.getContext('2d'),title=prefs.townName,paused=!full,fire=false,weather=wx,figs=[[45,330,786],[54,415,809],[59,1130,799]],sel=0,drag=-1,time=0,last=0;
 cv.width=1600;cv.height=900;var zoom9=1,panX=0,panY=0,blur9=0,border9='',font9='system-ui',rec9=null;
 if(prefs.pet>=0)figs[0][0]=prefs.pet;
 var photoBar=actions7();
 function size9(W){cv.width=W;cv.height=W*9/16;paint();}
 button(photoBar,'','PNG 4K',function(){size9(3840);var a=document.createElement('a');a.download='North-4K.png';cv.toBlob(function(blob){if(!blob)return;a.href=URL.createObjectURL(blob);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);},6000);},'image/png');size9(1600);task9(2);});
 if(cv.captureStream&&window.MediaRecorder&&MediaRecorder.isTypeSupported('video/webm')){
 var recordBtn=button(photoBar,'','WebM · 6 секунд',function(){
 if(rec9)return;var chunks=[],stream=cv.captureStream(24),rec=new MediaRecorder(stream,{mimeType:'video/webm'}),stopAt=performance.now()+6000;rec9=rec;recordBtn.disabled=true;recordBtn.textContent='Идёт запись';var was=paused;paused=false;
 rec.ondataavailable=function(e){if(e.data.size)chunks.push(e.data);};
 rec.onstop=function(){stream.getTracks().forEach(function(tr){tr.stop();});rec9=null;recordBtn.disabled=false;recordBtn.textContent='WebM · 6 секунд';paused=was;if(!cv.isConnected||!dlg.open)return;var a=document.createElement('a');a.href=URL.createObjectURL(new Blob(chunks,{type:'video/webm'}));a.download='Living-North.webm';a.click();setTimeout(function(){URL.revokeObjectURL(a.href);},4000);};rec.start();setTimeout(function(){if(rec.state!=='inactive')rec.stop();},6000);
 });}
 var grid9=add(area,'div','wb6form');
 function slide(n,min,max,v,fn){var r=field7(grid9,n,'range',v,function(x){fn(+x);paint();});r.min=min;r.max=max;r.value=v;}
 slide('Зум',100,235,100,function(v){zoom9=v/100;});slide('По горизонтали',-530,530,0,function(v){panX=v;});slide('По вертикали',-300,300,0,function(v){panY=v;});slide('Размытие фона',0,10,0,function(v){blur9=v;});
 pick7(grid9,'Рамка',['Нет','Золото','Снег','Мята'],0,function(i){border9=['','#ffd785','#fff','#79edda'][i];paint();});
 pick7(grid9,'Шрифт',['Современный','Классический','Рукописный'],0,function(i){font9=['system-ui','Georgia','cursive'][i];paint();});
 pick7(grid9,'Поза',['Стоит','Кланяется','Наклоняется'],0,function(i){if(figs[sel])figs[sel][3]=[0,.25,-.25][i];paint();});
 pick7(grid9,'Эмоция',['Обычная','Любовь','Удивление','Сон'],0,function(i){if(figs[sel])figs[sel][4]=['','♥','!','z Z'][i];paint();});
 if(full){pick7(grid9,'Путешествие',districts,prefs.district,function(i){prefs.district=i;persist();paint();});button(photoBar,'','Панорама',function(){cv.style.aspectRatio=cv.style.aspectRatio?'':'3 / 1';cv.style.objectFit=cv.style.aspectRatio?'cover':'';cv.style.objectPosition='bottom';});}

 var a=actions7();
 var pause=button(a,'',paused?'Оживить':'Пауза',function(){paused=!paused;pause.textContent=paused?'Оживить':'Пауза';});
 button(a,'','Салют',function(){fire=!fire;paint();});
 button(a,'v5save','Сохранить PNG',function(){paint();var link=document.createElement('a');task9(2);link.download='winter-blue-postcard.png';link.href=cv.toDataURL('image/png');link.click();});
 button(a,'','Во весь экран',async function(){try{await cv.requestFullscreen();}catch(e){cv.classList.toggle('wide8');}});
 cv.ondblclick=function(){if(document.fullscreenElement===cv)document.exitFullscreen();cv.classList.remove('wide8');};
 hint7('Перетащите героя по сцене. Двойной щелчок возвращает обычный размер. В PNG попадёт только нарисованная сцена.');
 if(!full)field7(area,'Надпись','text',title,function(v){title=v.slice(0,52);paint();}).maxLength=52;
 var g=add(area,'div','wb6form');
 pick7(g,'Погода',weatherNames,weather,function(i){weather=i;paint();});
 var pick=pick7(g,'Герой',names,figs[0][0],function(i){if(figs.length)figs[sel][0]=i;paint();});
 button(a,'','Добавить',function(){if(figs.length<20){sel=figs.length;figs.push([+pick.value,800,724]);paint();}});
 button(a,'','Убрать',function(){figs.splice(sel,1);sel=0;if(figs.length)pick.value=figs[0][0];paint();});
 function pos(e){var r=cv.getBoundingClientRect();return [((e.clientX-r.left)*1600/r.width-800)/zoom9+800-panX,((e.clientY-r.top)*900/r.height-450)/zoom9+450-panY];}
 cv.onpointerdown=function(e){var p=pos(e);drag=figs.findIndex(function(f){return Math.hypot(f[1]-p[0],f[2]-55-p[1])<75;});if(drag>=0){sel=drag;pick.value=figs[sel][0];cv.setPointerCapture(e.pointerId);}};
 cv.onpointermove=function(e){if(drag<0)return;var p=pos(e);figs[drag][1]=clamp(p[0],60,1540);figs[drag][2]=clamp(p[1]+55,170,865);paint();};
 cv.onpointerup=cv.onpointercancel=function(){drag=-1;};
 function paint(){
 c.save();c.setTransform(cv.width/1600,0,0,cv.width/1600,0,0);rect6(c,0,0,1600,900,'#081931');c.translate(800,450);c.scale(zoom9,zoom9);c.translate(-800+panX,-450+panY);c.filter=blur9?'blur('+blur9+'px)':'none';
back8(c,1600,900,prefs.district,time,weather);
 var i,x,y;
 if(fire)for(i=0;i<5;i++){x=190+i*302;y=220+Math.sin(i*9)*104;var u=(.34+i*.31+time*.34)%1;for(var j=0;j<30;j++){var ang=j*TAU/30;line(c,[[x+Math.cos(ang)*u*126,y+Math.sin(ang)*u*126],[x+Math.cos(ang)*u*154,y+Math.sin(ang)*u*154]],['#ffc494','#8dffe1','#ffa5c8'][i%3],3);}}
 for(i=0;i<9;i++){x=i*202;y=664+Math.sin(i*3)*30;prop8(c,5+i%3,x,y,2.4+i%2);}
 for(i=0;i<5;i++){x=130+332*i;y=686+Math.sin(i*7)*24;if(prefs.district>=10)land9(c,prefs.district,x,y,2);else if(prefs.district>=4&&i<4)venue8(c,sets8[prefs.district-4][i%4],x,y,2.18,false);else cottage8(c,x,y,2+i%3*.22,i,time);}
 ell(c,810,978,1460,296,'#e4f6ff');ell(c,772,776,257,64,'#8dc4df');ell(c,765,770,250,57,'#a6d9ee');for(i=0;i<13;i++)ell(c,735+Math.sin(i*80+time)*91,734+i*6,28,2,'#eeffff94');
 [50,585,1030,1520].forEach(function(x){prop8(c,2,x,733,2.4);});
 c.filter='none';figs.forEach(function(f,i){x=f[1]+(full?42*Math.sin(time*.22+i):0);ell(c,x,f[2],49,8,'#44689a44');c.save();c.translate(x,f[2]);c.rotate(f[3]||0);c.translate(-x,-f[2]);mini(c,f[0],x,f[2],37,false,full||!!f[3]);if(f[4])text7(c,f[4],x,f[2]-146,29);c.restore();});
 if(weather===6)ell(c,1100,810,84,11,'#76bfd9');if(weather===1)for(i=0;i<36;i++)star(c,i*46,863+Math.sin(i*7)*22,4);if(weather===5)rect6(c,0,410,1600,420,'#dfeeff38');
 for(i=0;i<(weather===2?690:weather===3?480:214);i++){x=(i*521.23+time*(weather===4||weather===2?166:16)+Math.sin(i+time*.5)*16)%1620;y=(i*347.84+time*(21+i%49))%910;if(weather===7)line(c,[[x,y],[x-3,y+14]],'#cceeff88',2);else dot(c,x,y,.8+i%4,'#ffffffaa');}
 c.save();c.fillStyle='#fff';c.font='600 '+(full?106:Math.min(68,2350/Math.max(1,title.length)))+'px '+font9;c.textAlign='center';c.fillText(full?new Date().toLocaleTimeString().slice(0,5):title,800,222);c.restore();
 if(full)text7(c,title,800,279,32);c.restore();c.save();c.scale(cv.width/1600,cv.height/900);if(border9){c.strokeStyle=border9;c.lineWidth=18;c.strokeRect(12,12,1576,876);}c.restore();
 }
 function loop(now){if(!dlg.open||!cv.isConnected)return;if(!paused&&!document.hidden&&now-last>1000/[20,30,60][quality8()]-1){time+=Math.min(.08,(now-last)/1000);paint();last=now;}requestAnimationFrame(loop);}
 paint();requestAnimationFrame(loop);
}
function back8(c,W,H,d,t,weather){
 var g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,weather===9?'#387eb5':weather===8?'#070e23':'#071831');g.addColorStop(.65,['#285684','#553d83','#16647b','#305c8c'][d%4]);g.addColorStop(1,'#93b7d5');rect6(c,0,0,W,H,g);
 var x,y,i,j;
 for(i=0;i<140;i++){x=W*(i*.618%1);y=H*(i*.327%1)*.52;dot(c,x,y,.37+W/1400*(i%3)*.65,'#d9faffae');}
 if(weather!==9)for(i=0;i<37;i++){var path=[];for(j=0;j<=60;j++)path.push([W*j/60,H*(.22+.1*Math.sin(j/11+t*.1)+.06*Math.cos(j/5+t*.07)+i*.003)]);line(c,path,i<20?'#45ffc611':'#68cbff10',H*.008);}
 glow(c,W*.785,H*.23,H*.19,'185,235,255',.5);dot(c,W*.785,H*.23,H*.049,weather===9?'#ffe9b2':'#effaff');
 for(j=0;j<3;j++)for(i=0;i<7;i++){x=W*(i*.19-.05+j*.03);y=H*(.4+j*.117+.08*Math.sin(i*5+j+d));shapeFill(c,[[x-W*.22,H],[x,y],[x+W*.28,H]],['#406994','#284f78','#153556'][j]);shapeFill(c,[[x-W*.053,y+.12*H],[x,y],[x+W*.06,y+.105*H],[x+.013*W,y+.067*H],[x-.017*W,y+.098*H]],['#95b8da','#648cb6','#436991'][j]);}
 ell(c,W*.48,H*1.1,W*1.2,H*.41,'#bcd8ec');
}
function cottage8(c,x,y,s,i,t){
 local6(c,x,y,s,function(){
 var color=['#a35749','#466781','#985064','#257579','#845b56'][i%5];
 rect6(c,-51,-56,102,57,color);rect6(c,22,-89,12,39,'#583b4d');
 for(var j=0;j<6;j++){var f=(t*.15+j/6)%1;dot(c,27+f*15,-93-f*50,4+10*f,'rgba(229,246,255,'+.32*(1-f)+')');}
 for(j=0;j<8;j++)rect6(c,-51,-j*7,102,1,'#15274340');
 shapeFill(c,[[-61,-54],[-6,-101],[60,-54]],'#293956');line(c,[[-61,-54],[-6,-101],[60,-54]],'#ecfbff',9);
 dot(c,-6,-73,8,'#ffc980');glow(c,-6,-73,22,'255,168,72',.57);rect6(c,-10,-35,20,36,'#413545');dot(c,5,-12,1.8,'#f8cb7c');
 [-1,1].forEach(function(d){var a=d*30;rect6(c,a-12,-41,24,27,'#372e41');rect6(c,a-10,-39,20,23,'#ffd991');glow(c,a,-27,31,'255,159,61',.49);rect6(c,a-1,-40,2,25,timber);rect6(c,a-11,-29,22,2,timber);rect6(c,a-14,-16,28,4,snowWhite);});
 for(j=0;j<13;j++)dot(c,-48+j*8,-51+Math.sin(j*.52)*2,1.45,['#ffd372','#ff7075','#80ffe6'][j%3]);
 });
}

var games8='Снежный боулинг|Ледяной лабиринт|Спасение зверят|Кёрлинг|Лови снежинки|Почтальон|Снежный архитектор|Прыжки по льдинам|Лисья охота|Укрась ёлку'.split('|');
function arcade8(k){
 var hints=['Бросьте комок снизу вверх в кегли.','Проведите пингвина по светлой тропинке слева направо.','Сотрите снег с трёх укрытий и найдите зверька.','Потяните камень от старта к центру круга и отпустите.','Водите корзиной под падающими снежинками.','Перенесите письмо к дому с такой же цифрой.','Повторите слева направо высоты образца. Нажатие на столбик добавляет комок.','Нажимайте на следующую светящуюся льдину.','Нажмите на появившегося лисёнка.','Перетаскивайте шары на подсвеченные места.'];
 hint7(hints[k]);var score=0,out=title7('Рекорд · '+(prefs.scores[k+8]||0)),cv=add(area,'canvas','stage7'),c=cv.getContext('2d');cv.width=620;cv.height=315;
 var time=0,active=false,last,frame=0,x,y,goal=0,t0=0,dx=0,dy=0,drag=false,shot=false,ax,ay,tiles=[],pin=[],step=0,pattern=[],made=[],hint='',stick=0;
 var play=button(actions7(),'v5save','Играть · 30 с',function(){cancelAnimationFrame(frame);active=true;time=score=0;reset();last=performance.now();play.textContent='Сначала';loop(last);});
 function reset(){goal=Math.floor(Math.random()*3);t0=time;drag=shot=false;x=k===3?72:310;y=k===3?157:263;step=0;tiles=[];pin=[];made=[0,0,0,0];pattern=made.map(function(){return Math.floor(Math.random()*3)+1;});
 for(var i=0;i<7;i++)tiles.push([52+i*86,80+Math.floor(Math.random()*3)*70]);
 for(i=0;i<3;i++)for(var j=0;j<=i;j++)pin.push([310+(j-i/2)*58,112-i*36]);
 if(k===2)made=[0,0,0];if(k===4){ax=rnd(30,590);ay=10;}if(k===9){x=81;y=239;}}
 function hit(n){score=Math.max(0,score+n);hint=n>0?'+'+n:String(n);stick=time+.54;reset();}
 function loop(now){if(!dlg.open||!cv.isConnected)return;var dt=document.hidden?0:Math.min(.06,(now-last)/1000)*[.8,1,1.25][prefs.level9];last=now;time+=dt;
 if(time>=30){active=false;prefs.scores[k+8]=Math.max(score,prefs.scores[k+8]||0);persist();out.textContent='Итог · '+score+'   Рекорд · '+prefs.scores[k+8];play.textContent='Ещё раз';return;}
 out.textContent='Осталось '+Math.ceil(30-time)+' с   ·   Счёт '+score+'   ·   Рекорд '+(prefs.scores[k+8]||0);
 paint(dt);frame=requestAnimationFrame(loop);}
 function paint(dt){
 var i,j,a,b,u=time-t0;
 back8(c,620,315,0,time,0);
 if(k===0||k===3){
 if(!k)pin.forEach(function(p){rect6(c,p[0]-7,p[1]-21,14,32,snowWhite);rect6(c,p[0]-7,p[1]-9,14,6,'#eb4d69');});
 else [68,46,22].forEach(function(r,i){dot(c,483,157,r,['#4acedf','white','#e04758'][i]);});
 if(shot){x+=dt*dx;y+=dt*dy;if(!k){pin=pin.filter(function(p){if(Math.hypot(p[0]-x,p[1]-y)<35){score++;return false;}return true;});if(y<0||x<0||x>620)reset();}else{dx*=Math.pow(.06,dt);dy*=Math.pow(.06,dt);if(Math.hypot(dx,dy)<20||x>630||y<0||y>315){var dist=Math.hypot(x-483,y-157);hit(dist<24?3:dist<70?1:0);}}}
 if(drag)line(c,[[x,y],[ax,ay]],'#ffd772',4);dot(c,x,y,19,k?'#f46565':snowWhite);
 }
 if(k===1||k===7){if(k===1)line(c,tiles,'#9bdefb',21);tiles.forEach(function(p,i){ell(c,p[0],p[1],34,20,i===step+1?'#ffcd79':snowWhite);});mini(c,9,tiles[step][0],tiles[step][1],13,false,false);}
 if(k===2)made.forEach(function(m,i){if(m>12&&i===goal)mini(c,45,110+i*200,211,25,false,false);ell(c,110+i*200,201,88,Math.max(3,76-m*3),snowWhite);});
 if(k===4){ay+=dt*160;star(c,ax,ay,20);rect6(c,x-56,257,112,37,'#a56549');rect6(c,x-60,251,120,9,'#fac166');if(ay>250){if(Math.abs(x-ax)<60)score++;ay=0;ax=rnd(32,588);}}
 if(k===5){for(i=0;i<3;i++){cottage8(c,110+i*200,142,1,i,0);text7(c,i+1,110+i*200,40,23);}rect6(c,x-34,y-23,68,46,'#ffb04e');text7(c,goal+1,x,y+7,26);}
 if(k===6){[pattern,made].forEach(function(arr,j){arr.forEach(function(n,i){var a=55+310*j+i*67;rect6(c,a-25,250,50,5,'#449bbb');for(var l=0;l<n;l++)dot(c,a,227-l*49,24,j?'#d4ebff':'#ffce87');});});text7(c,'Образец',146,52,22);text7(c,'Ваша постройка',462,52,22);}
 if(k===8){if(u>1.3)reset();for(i=0;i<3;i++){a=110+i*200;ell(c,a,208,75,29,'#14223e');if(i===goal)mini(c,8,a,211,27,false,false);}}
 if(k===9){pine(c,350,291,264);ax=350+(goal-1)*52;ay=goal===1?116:210;glow(c,ax,ay,48,'255,199,66',1);star(c,ax,ay,17);dot(c,x,y,27,['#fc6682','#80e6da','#ffc75e'][goal]);}
 if(stick>time)text7(c,hint,36,33,22);
 }
 function pos(e){var r=cv.getBoundingClientRect();return [(e.clientX-r.left)*620/r.width,(e.clientY-r.top)*315/r.height];}
 function move(e){if(!active)return;var p=pos(e),a=p[0],b=p[1];if(k===4)x=a;if(!drag)return;
 if(!k||k===3){ax=a;ay=b;}if(k===5||k===9){x=a;y=b;}
 if(k===1||k===7){var q=tiles[step+1];if(q&&Math.hypot(q[0]-a,q[1]-b)<41&&++step===6)hit(1);}
 if(k===2&&b>107&&b<265){var j=clamp(Math.floor(a/206),0,2);made[j]++;if(made[goal]>24)hit(1);}}
 cv.onpointerdown=function(e){if(!active||shot)return;cv.setPointerCapture(e.pointerId);var p=pos(e);drag=true;move(e);
 if(k===6&&p[0]>=331){var j=clamp(Math.round((p[0]-365)/67),0,3);made[j]=(made[j]+1)%4;if(made.join()==pattern.join())hit(1);}
 if(k===8)hit(Math.hypot(p[0]-110-goal*200,p[1]-176)<69?1:-1);};
 cv.onpointermove=move;cv.onpointercancel=function(){drag=false;};
 cv.onpointerup=function(e){if(!active||!drag)return;move(e);drag=false;if(!k||k===3){dx=(ax-x)*(k?3:2);dy=k?(ay-y)*3:Math.min(-280,(ay-y)*2);shot=true;}if(k===5)hit(Math.hypot(x-110-goal*200,y-94)<87?1:-1);if(k===9)hit(Math.hypot(x-ax,y-ay)<46?1:0);};
 reset();paint(0);
}


function menu9(){
 dlg.classList.add('wb9');var aside=node('div','sidebar9');dlg.insertBefore(aside,nav);aside.appendChild(nav);
 var search=node('input','search9');search.type='search';search.placeholder='Поиск раздела';aside.prepend(search);
 var star=button(aside,'fav9','☆  Закрепить раздел',function(){var j=prefs.favTabs.indexOf(tab);if(j<0)prefs.favTabs.push(tab);else prefs.favTabs.splice(j,1);persist();filter();});

 search.autocomplete='off';
 search.setAttribute('aria-label',search.placeholder);
 var empty=node('div','empty9','Раздел не найден');
 empty.setAttribute('role','status');
 nav.appendChild(empty);
 var aliases={'Галерея':'герои персонажи снеговики','Деревушка':'снег движение елка комок','Игры':'мини игры','Погода':'снегопад метель','Диагностика':'снег fps'};
 function normalize(s){return s.trim().toLowerCase().replace(/ё/g,'е');}
 function filter(){
  var query=normalize(search.value), matches=0;
  tabs.forEach(function(t,i){
   t.hidden=(loginPage&&(i===11||i===21))||!normalize(t.textContent+' '+(aliases[t.textContent]||'')).includes(query);
   if(!t.hidden)matches++;
   t.style.order=prefs.favTabs.includes(i)?-1:0;
   t.classList.toggle('pin9',prefs.favTabs.includes(i));
  });
  empty.hidden=matches>0;
  star.textContent=prefs.favTabs.includes(tab)?'★  Открепить':'☆  Закрепить раздел';
 }
 search.oninput=function(){filter();nav.scrollTop=0;};
 search.onkeydown=function(e){
  if(e.isComposing)return;
  if(e.key==='Escape'&&search.value){
   e.stopPropagation();e.preventDefault();search.value='';search.oninput();
  }else if(e.key==='Enter'){
   e.stopPropagation();e.preventDefault();
   var first=nav.querySelector('button.pin9:not([hidden])')||nav.querySelector('button:not([hidden])');
   if(first){first.click();first.focus();}
  }
 };
 nav.addEventListener('click',filter);
 open.addEventListener('click',function(){search.value='';search.oninput();});
 filter();
}
function choose9(key,title,list,fn){return pick7(area,title,list,prefs[key],function(i){prefs[key]=i;persist();if(fn)fn(i);});}
function snowUI(){
 title7('Снег и движение');var density=api.settings().density;hint7(still()?'Анимация приостановлена. Проверьте анимации Nightfall и сокращение движения в системе.':!density?'Плотность равна нулю. Поднимите ползунок снега в настройках Nightfall.':'В кадре '+flakes.length+' снежинок · плотность '+density+'%');
 choose9('fall9','Четвёртый комок',disasters);
 button(actions7(),'','Тихая зимняя сказка',function(){Object.assign(prefs,{pace:18,people:3,skyMode:0,magic:0,quiet8:true,weatherMode:0,climate:0,lights:false,kin:false,storm:false,traffic8:false,secrets:false});party=null;persist();render();});
}
function familyUI(){
 title7('Семейная прогулка');toggles7([['kin','Родители и малыши','Две одинаковые фигурки рядом получают маленького спутника.']]);
 var g=add(area,'div','w8map');familyNames.forEach(function(n,i){var b=button(g,'','',function(){prefs.family=i;prefs.kin=prefs.village=prefs.walk=true;persist();finish();});mark(b,prefs.family===i);avatar(add(b,'canvas','nfw-pic'),familyKinds[i]);add(b,'strong','',n);});
}
function build9(){
 title7('Стройка и сад');hint7('Выберите место вдоль нижнего сугроба. Ёлка вырастет за час, даже если закрыть страницу.');
 var x=50;var r=field7(area,'Позиция по ширине, %','range',x,function(v){x=+v;});r.min=5;r.max=95;
 var a=actions7();button(a,'v5save','Построить дом',function(){if(!spend9(0))return;work9={x:x/100,t:age,k:prefs.pet>=0?prefs.pet:4};prefs.village=true;persist();finish();}).disabled=!!work9||prefs.homes.length>=20;
 button(a,'','Завершить сразу',function(){complete9();render();}).disabled=!work9;
 button(a,'','Посадить ель',function(){prefs.garden.push([x/100,.5,Date.now()]);prefs.village=true;task9(4);persist();finish();}).disabled=prefs.garden.length>=30;
 button(a,'','Убрать последнюю ель',function(){prefs.garden.pop();persist();render();}).disabled=!prefs.garden.length;
 button(a,'','Убрать последний дом',function(){prefs.homes.pop();persist();render();}).disabled=!prefs.homes.length;
 hint7('Построено домов · '+prefs.homes.length+'    Посажено елей · '+prefs.garden.length);economy9();
}
function spend9(i){if(prefs.free9)return true;if(prefs.wood[i]<2){note.textContent='Не хватает ресурса · '+mats[i];return false;}prefs.wood[i]-=2;return true;}
function economy9(){
 title7('Мастерская предметов');toggles7([['free9','Свободный режим','Строительство и изготовление без затрат']]);
 var a=actions7();mats.forEach(function(n,i){button(a,'',n+' · '+prefs.wood[i]+' → '+mats[(i+1)%6],function(){if(prefs.wood[i]>=2){prefs.wood[i]-=2;prefs.wood[(i+1)%6]++;persist();render();}});});
 hint7('Обмен — две единицы за одну. Изготовление стоит две единицы указанного ресурса.');
 a=actions7();[1,8,2,7,9,4].forEach(function(k,i){button(a,'',propNames[k]+' · '+mats[i],function(){if(prefs.props.length<50&&spend9(i)){prefs.props.push([k,.1+.8*Math.random(),-14]);persist();render();}});});
}
function rooms9(){
 title7('В гостях');choose9('room','Интерьер',roomNames,render);var k=prefs.room,cv=add(area,'canvas','stage7');cv.width=720;cv.height=332;var c=cv.getContext('2d'),grab=-1;
 hint7('Перетащите кресло и стол. Нажмите на камин, чтобы погасить или зажечь огонь.');
 field7(area,'Цвет стен','color',prefs.wall9,function(v){prefs.wall9=v;persist();});
 var a=actions7();button(a,'', ['К камину','За хлебом','Выпить какао','Отправить письмо','Создать украшение','К телескопу','Позвать гостя','Позвать короля','К поездам','Открыть альбом'][k],function(){
 if([4,5,8,9].includes(k)){tab=({4:19,5:24,8:9,9:2})[k];render();return;}
 if(!k)prefs.fire9=!prefs.fire9;else if(k===3){prefs.wallet++;msg('Письмо отправлено');}else leaveHome(w*.48,[0,29,53,11,14,35,45,17][k]);persist();finish();});
 if(!prefs.roomItems[k])prefs.roomItems[k]=[.37,.68,0];var positions=prefs.roomItems[k];
 function xy(e){var r=cv.getBoundingClientRect();return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height];}
 cv.onpointerdown=function(e){var p=xy(e);if(p[0]<.24&&p[1]>.41){prefs.fire9=!prefs.fire9;persist();return;}grab=Math.abs(positions[0]-p[0])<Math.abs(positions[1]-p[0])?0:1;cv.setPointerCapture(e.pointerId);};
 cv.onpointermove=function(e){if(grab>=0)positions[grab]=clamp(xy(e)[0],.25,.9);};cv.onpointerup=cv.onpointercancel=function(){grab=-1;persist();};
 var last=0;
 function paint(n){if(!dlg.open||!cv.isConnected)return;requestAnimationFrame(paint);if(n-last<60)return;last=n;
 rect6(c,0,0,720,332,prefs.wall9);for(var i=0;i<14;i++)rect6(c,i*54,0,2,269,'#21162431');rect6(c,0,260,720,72,'#704537');
 rect6(c,245,30,216,147,'#ffc980');rect6(c,251,36,204,135,'#152c56');for(i=0;i<33;i++)dot(c,256+i*41%192,42+(i*31+n*.023)%123,1.8,snowWhite);rect6(c,350,34,6,140,timber);rect6(c,248,99,212,5,timber);
 rect6(c,30,116,132,153,'#49343c');rect6(c,20,110,152,12,'#be8156');rect6(c,51,157,90,110,'#1c1b2b');if(prefs.fire9){glow(c,92,217,144,'255,168,57',.65);for(i=0;i<5;i++)ell(c,68+i*13,236,10,23+13*Math.sin(n*.007+i),i%2?'#ffcb64':'#ff7935');}
 rect6(c,522,62,171,187,'#553941');for(i=0;i<4;i++){rect6(c,521,97+42*i,175,6,'#ac7445');for(var j=0;j<7;j++){var X=536+j*23,Y=89+i*42;if(k===9)rect6(c,X-6,Y-19,12,27,['#6591a1','#b45665','#c49343'][j%3]);else if(k===1||k===2)ell(c,X,Y,10,7,k===1?'#ffb96a':'#eedacf');else if(k===3)rect6(c,X-9,Y-7,18,14,'#f4dbc4');else star(c,X,Y,6);}}
 var x=positions[0]*720,y=positions[1]*720;rect6(c,x-40,193,80,87,'#486479');rect6(c,x-48,233,96,23,'#7798a4');rect6(c,y-59,228,118,12,'#d58a48');rect6(c,y-7,240,14,55,'#8e532e');mini(c,[53,29,45,11,14,35,30,17,83,10][k],x,245,22,false,false);if(k===5)line(c,[[y,227],[y-65,161]],'#dceafa',17);else prop8(c,k===7?8:k===4?7:9,y,227,1.1);text7(c,roomNames[k],100,53,18);}
 requestAnimationFrame(paint);task9(9);
}
function devices9(){
 title7('Жители вашей сети');toggles7([['network9','Привязка устройств','Только строки списка «Доступ в интернет»']]);scan9();
 hint7('После включения нажмите «Обновить список». Привязки хранятся отдельно в этом браузере и не попадают в открытки или JSON. Фильтры списка могут скрыть часть устройств.');
 button(actions7(),'','Обновить список',render);
 if(!prefs.network9)return;if(!devices.length)hint7('Строки устройств не найдены. Откройте страницу статуса Nightfall.');
 devices.forEach(function(v){title7(v.title+' · '+(v.online?'В сети':'Не в сети'));var g=add(area,'div','wb6form'),d=v.d.slice();function set(i,x){d[i]=x;links[v.key]=d;try{localStorage.setItem(saveKey+'.devices',JSON.stringify(links));}catch(e){note.textContent='Нет доступа к хранилищу';}}
 pick7(g,'Персонаж',names,d[0],function(x){set(0,x);});field7(g,'Имя','text',d[1],function(x){set(1,x.slice(0,16));}).maxLength=16;
 [['Дом',['1','2','3','4','5']],['Шарф',['Красный','Синий','Зелёный','Лиловый','Оранжевый']],['Место',['Слева','У дома','Справа']],['Встреча',['Прогулка','Снег','Звёзды']]].forEach(function(a,i){pick7(g,a[0],a[1],d[i+2],function(x){set(i+2,x);});});
 });
 button(actions7(),'','Забыть привязки',function(){links={};localStorage.setItem(saveKey+'.devices','{}');render();});
}
function questUI(){day9();title7('Приключения на сегодня');toggles7([['daily9','Ежедневные задания']]);hint7('За выполнение — 2 звезды и 3 единицы ресурса.');var g=add(area,'div','v5weather');tasks9.forEach(function(n,i){var done=prefs.quests.includes(i);var b=button(g,'v5switch','',function(){var dest=[-1,-1,16,24,19,19,12,9,7,20][i];if(dest<0)finish();else{tab=dest;render();}});mark(b,done);add(b,'strong','',(done?'✓ ':'○ ')+n);add(b,'span','',mats[i%6]);});economy9();}
function cursorUI(){title7('След за курсором');hint7('Выберите эффект и проведите мышью по свободной части экрана. Тепло и снежная кисть меняют нижний сугроб.');var a=actions7();tools9.forEach(function(n,i){mark(button(a,'',n,function(){prefs.magic=i;brush=[];persist();finish();}),prefs.magic===i);});}
function natureUI(){title7('Северное небо');choose9('skyMode','Явление',skyNames,finish);toggles7([['layer9','Дальние горы'],['parallax','Отклик на движение мыши'],['forest','Живой лес']]);button(actions7(),'','Покормить птиц',function(){prefs.village=prefs.forest=true;prefs.district=4;task9(3);leaveHome(w*.36,49);persist();finish();});}
function statsUI(){title7('Диагностика');snowUI();var lab=hint7('');var id=setInterval(function(){if(!lab.isConnected||!dlg.open){clearInterval(id);return;}lab.textContent='Кадров/с · '+metrics.fps+'    Отрисовка · '+(metrics.ms||0).toFixed(1)+' мс    Жители · '+population7()+'    Снежинки · '+flakes.length;},650);
 ['Снеговики','Животные','Особые'].forEach(function(n,i){var r=field7(area,n+' · темп, %','range',prefs.speed9[i],function(v){prefs.speed9[i]=+v;persist();});r.max=150;r.value=prefs.speed9[i];});
 button(actions7(),'','Вернуть стандартные эффекты',function(){Object.assign(prefs,{pace:20,magic:0,skyMode:0,fall9:0,speed9:[100,100,100],quality:1,auto8:true,climate:0,weatherMode:0,flakes:true,walk:true,village:true,people:4,kin:false,railway:false});persist();render();});}
function railUI(){title7('Северная железная дорога');toggles7([['railway','Разветвление путей','Нажмите на номер стрелки в деревушке']]);choose9('train9','Оформление состава',line9);choose9('switch9','Маршрут',['Депо','Горная станция','Северный порт']);button(actions7(),'','Отправить состав',function(){prefs.railway=prefs.village=true;task9(7);persist();showEvent(0);party.dest9=[0,3,5][prefs.switch9];finish();});}
function pet9(){if(prefs.pet<0)return;title7('Дневник спутника');hint7('Вместе '+(1+Math.floor((Date.now()-prefs.born9)/86400000))+' дн. · Дружба '+prefs.love9+' · '+traits[prefs.pet%7]);choose9('food9','Любимая еда',['Морковь','Орехи','Рыба','Яблоки']);choose9('toy9','Игрушка',['Мяч','Кубик','Сани','Звезда']);choose9('spot9','Любимое место',['Дом','Пруд','Башня','Мельница','Ёлка']);var a=actions7();['Найти клад','К дому','На крышу','Лепить вместе','В гости','Снимок'].forEach(function(n,i){button(a,'',n,function(){if(!prefs.commands.includes(i))prefs.commands.push(i);prefs.love9++;prefs.village=true;persist();if(i===5){tab=16;render();return;}if(i===0)find8(petX||w*.5,true);petMode=0;petOrder9={i:i,t:age};finish();});});hint7('Изучено команд · '+prefs.commands.length);}

var moreGames=['Ледяная мозаика','Ледокол','Машинист','Зимний курьер','Спасатель','Хоккей','Лыжный слалом','Снежная катапульта','Созвездия','Лесной фотограф','Скульптор','Огни деревушки'];
function play9(k){
 var hints=['Нажмите на столбец, чтобы уложить ледяную фигуру. Заполняйте ряды без пробелов.','Расколите льдины перед кораблём, нажимая на них.','Переведите стрелку на путь, номер которого указан над поездом.','Перетащите посылку к дому с тем же знаком.','Найдите спрятавшихся зверей. Тёплое сияние укажет на след.','Отправьте шайбу движением снизу вверх мимо вратаря.','Ведите лыжника между флажками мышью или пальцем.','Оттяните снежок влево и вниз, отпустите и попадите в круг.','Соедините звёзды в порядке номеров.','Нажмите на нужного зверя, когда он выйдет из леса.','Сотрите снег вокруг голубого силуэта, сохранив саму фигурку.','Запомните огни и нажмите на домики в том же порядке.'];
 hint7(hints[k]);var lv=prefs.level9,speed=[.8,1,1.35][lv],index=k+18,out=title7('Рекорд · '+(prefs.scores[index]||0)),cv=add(area,'canvas','stage7'),c=cv.getContext('2d');cv.width=720;cv.height=370;
 var run=false,time=0,last=0,frame=0,score=0,turn=0,points=[],goal=0,x=0,y=0,vx=0,vy=0,shot=false,drag=false,step=0,seq=[],grid=[],shape=[],pick=0,fx=0,msg='',sx,sy,py=0;
 var start=button(actions7(),'v5save','Играть · 30 с',function(){cancelAnimationFrame(frame);time=score=0;run=true;last=performance.now();grid=[];reset();loop(last);start.textContent='Сначала';});
 function rand(n){return Math.floor(Math.random()*n);}
 function reset(){
 turn=time;step=0;drag=shot=false;goal=rand(3);pick=1;x=k===7?105:k===1?52:360;y=k===1?232:301;points=[];seq=[];vx=vy=0;py=0;
 if(k===0){if(!grid.length)grid=Array.from({length:7},()=>Array(10).fill(0));shape=[[[0,0],[1,0]],[[0,0],[0,1],[1,0]],[[0,0],[0,1]],[[0,0],[1,0],[2,0]],[[0,0],[1,0],[1,1]]][rand(3+lv)];}
 if(k===1)for(var j=0;j<5+lv;j++)points.push([150+j*76,230+Math.sin(j)*13,true]);
 if(k===4)goal=rand(8);
 if(k===7)goal=470+rand(185);
 if(k===8)for(var j=0;j<5+lv;j++){var a=j*TAU/(5+lv)+rand(10)*.024;points.push([360+251*Math.cos(a),186+132*Math.sin(a)]);}
 if(k===9){goal=rand(5);for(var j=0;j<5;j++)points.push([90+134*j,236,60+j]);}
 if(k===10){for(var i=0;i<15;i++)for(var j=0;j<13;j++){var a=192+i*24,b=41+j*24;points.push([a,b,Math.hypot(a-360,b-238)<92||Math.hypot(a-360,b-102)<56,true]);}}
 if(k===11)for(j=0;j<3+lv;j++)seq.push(rand(4));
 }
 function result(n){score=Math.max(0,score+n);msg=n>0?'+'+n:'Мимо';fx=time+.65;reset();}
 function loop(now){if(!cv.isConnected||!dlg.open)return;var dt=document.hidden?0:Math.min(.08,(now-last)/1000);last=now;time+=dt;
 if(time>=30){run=false;prefs.scores[index]=Math.max(score,prefs.scores[index]||0);persist();out.textContent='Итог · '+score+'   Рекорд · '+prefs.scores[index];start.textContent='Ещё раз';return;}
 out.textContent='Осталось '+Math.ceil(30-time)+' с   ·   Счёт '+score+'   ·   Рекорд '+(prefs.scores[index]||0);
 paint(dt*speed);frame=requestAnimationFrame(loop);}
 function tile(a,b,h){rect6(c,a,b,40,40,h);rect6(c,a+3,b+3,34,4,'#ffffff70');}
 function paint(dt){
 var i,j,t=(time-turn)*speed,a,b;back8(c,720,370,0,time,0);
 if(!k){grid.forEach(function(row,i){row.forEach(function(g,j){tile(139+j*44,42+i*44,g?'#5ad7da':'#112b48');});});shape.forEach(function(p){tile(14+p[0]*41,126-p[1]*41,'#ffd06a');});}
 if(k===1){x+=dt*71;ell(c,360,245,359,54,'#459ac5');shapeFill(c,[[x-42,208],[x+38,208],[x+15,244],[x-24,244]],'#df4848');rect6(c,x-24,181,31,26,snowWhite);points.forEach(function(p){if(p[2])ell(c,p[0],p[1],31,24,snowWhite);});if(points.some(function(p){return p[2]&&x+28>=p[0];}))result(-1);else if(x>665)result(4);}
 if(k===2){x+=dt*145;for(i=0;i<3;i++){a=81+i*108;line(c,[[0,189],[292,189],[498,a],[672,a]],i===pick?'#ffd105':'#61799c',6);text7(c,i+1,665,a-11,23);}var Y=189+(pick-1)*108*clamp((x-292)/206,0,1);rect6(c,x-50,Y-44,82,40,'#ff6166');text7(c,goal+1,x-10,Y-14,24);if(x>524)result(pick===goal?1:-1);}
 if(k===3){for(i=0;i<3;i++){a=124+235*i;cottage8(c,a,160,1.27,i,time);text7(c,['♥','◆','★'][i],a,116,29);}rect6(c,x-39,y-29,78,58,'#be535e');text7(c,['♥','◆','★'][goal],x,y+9,30);}
 if(k===4){for(i=0;i<8;i++){a=92+(i%4)*178;b=132+Math.floor(i/4)*153;ell(c,a,b,73,54,snowWhite);if(i===goal)glow(c,a,b,48,'255,157,48',.42+.32*Math.sin(time*(4+lv)));}if(t>3)result(-1);}
 if(k===5){rect6(c,211,27,298,89,'#fffbfa');rect6(c,220,36,280,82,'#417591');a=360+Math.sin(t*3)*102;mini(c,9,a,120,25,false,false);if(shot){x+=vx*dt;y+=vy*dt;if(y<=99)result(x>218&&x<502&&Math.abs(x-a)>40?1:-1);}dot(c,x,y,17,'#243348');}
 if(k===6){py+=dt*149;a=144+goal*216;[-1,1].forEach(function(d){rect6(c,a+d*75,py-66,4,70,timber);rect6(c,a+d*75,py-66,34,24,'#fc5c62');});mini(c,4,x,310,21,false,true);if(py>303){var ok=Math.abs(x-a)<75,prev=x;result(ok?1:-1);x=prev;}}
 if(k===7){if(shot){x+=vx*dt;y+=vy*dt;vy+=530*dt;if(Math.hypot(x-goal,y-220)<45)result(2);else if(y>352||x>730)result(-1);}else if(drag)line(c,[[x,y],[sx,sy]],'#ffc570',6);dot(c,goal,220,46,'#dd5761');dot(c,goal,220,27,snowWhite);dot(c,x,y,15,'#edffff');}
 if(k===8){if(step>1)line(c,points.slice(0,step),'#92ffe1',4);points.forEach(function(p,i){star(c,p[0],p[1],i<step?12:24);text7(c,i+1,p[0]+22,p[1],19);});}
 if(k===9){text7(c,'Найдите · '+names[60+goal],360,46,21);points.forEach(function(p,i){p[1]=212+37*Math.sin(t*2+i);pine(c,p[0],315,141);mini(c,p[2],p[0],p[1],24,false,false);});if(t>4)result(-1);}
 if(k===10){points.forEach(function(p){if(p[3])rect6(c,p[0]-11,p[1]-11,22,22,p[2]?'#6de8fc':snowWhite);});}
 if(k===11){for(i=0;i<4;i++){a=95+i*176;cottage8(c,a,261,1.3,i,time);if(seq[Math.floor(t/.85)]===i&&t%.85<.6)glow(c,a,211,110,'255,187,44',1);}text7(c,t<seq.length*.85?'Запоминайте':'Повторите · '+step+' / '+seq.length,360,65,21);}
 if(time<fx)text7(c,msg,64,35,20);
 }
 function pos(e){var r=cv.getBoundingClientRect();return [(e.clientX-r.left)*720/r.width,(e.clientY-r.top)*370/r.height];}
 function move(e){var p=pos(e);if(!run)return;if(k===6)x=p[0];if(!drag)return;if(k===3){x=p[0];y=p[1];}
 if(k===7){sx=p[0];sy=p[1];}if(k===10){points.forEach(function(q){if(Math.hypot(q[0]-p[0],q[1]-p[1])<31&&q[3]&&!q[2])q[3]=false;});if(!points.some(function(q){return !q[2]&&q[3];}))result(4);}}
 cv.onpointerdown=function(e){if(!run||shot)return;var p=pos(e);sx=p[0];sy=p[1];drag=true;cv.setPointerCapture(e.pointerId);move(e);
 if(!k){var j=clamp(Math.floor((sx-139)/44),0,9-Math.max(...shape.map(q=>q[0]))),i=0;function fits(i){return shape.every(q=>i-q[1]<7&&(i-q[1]<0||!grid[i-q[1]][j+q[0]]));}while(fits(i+1))i++;if(!fits(i)||shape.some(q=>i-q[1]<0)){grid=[];result(-2);return;}shape.forEach(q=>grid[i-q[1]][j+q[0]]=1);grid=grid.filter(r=>!r.every(Boolean));while(grid.length<7){grid.unshift(Array(10).fill(0));score+=4;}score++;reset();}
 if(k===1)points.forEach(function(q){if(q[2]&&Math.hypot(sx-q[0],sy-q[1])<43){q[2]=false;score++;}});
 if(k===2)pick=clamp(Math.floor(sy/123),0,2);
 if(k===4)result(Math.hypot(sx-92-goal%4*178,sy-132-Math.floor(goal/4)*153)<70?1:-1);
 if(k===8){var q=points[step];if(Math.hypot(sx-q[0],sy-q[1])<44&&++step===points.length)result(3);}
 if(k===9)result(Math.hypot(sx-points[goal][0],sy-points[goal][1]+34)<60?1:-1);
 if(k===11&&(time-turn)*speed>=seq.length*.85){if(Math.floor(sx/180)!==seq[step])result(-1);else if(++step===seq.length)result(3);}};
 cv.onpointerup=function(e){if(!drag||!run)return;drag=false;var p=pos(e);if(k===3)result(Math.hypot(p[0]-124-goal*235,p[1]-106)<92?1:-1);
 if(k===5){vx=(p[0]-sx)*2.1;vy=-Math.max(260,(sy-p[1])*2.4);shot=true;}if(k===7){vx=clamp((105-p[0])*6,210,630);vy=-clamp((p[1]-301)*6,160,410);shot=true;}};
 cv.onpointercancel=function(){drag=false;};reset();paint(0);
}


function render(){if(loginPage&&(tab===11||tab===21))tab=0;area.scrollTop=0;tabs.forEach(function(t,i){mark(t,i===tab);});clean(area);[gallery,builder,collection,atmosphere,villageUI,eventUI,styles7,petUI,games7,station7,editor7,routerUI,mapUI,climateUI,lootUI,festUI,cardUI,wallUI,familyUI,build9,rooms9,devices9,questUI,cursorUI,natureUI,statsUI][tab]();}
			dlg.addEventListener('keydown',function(ev){if(ev.key==='Escape'){ev.stopPropagation();ev.preventDefault();finish();}});
			dlg.onclick=function(ev){if(ev.target===dlg){var r=dlg.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)finish();}};
			refresh();return {sec:sec,row:row,station:stationOpen,go8:function(i){if(i===8)gameIndex=2;tab=i;render();if(!dlg.open)dlg.showModal();dlg.scrollTop=0;},refresh:refresh,remove:function(){if(dlg.open)dlg.close();row.remove();}};
		}

		function mountGalleries() {
			mounts=mounts.filter(function(m){
				if(m.sec.isConnected&&m.row.parentNode===m.sec)return true;
				m.remove();return false;
			});
			document.querySelectorAll('.nf-snow-settings').forEach(function(sec){
				if(!mounts.some(function(m){return m.sec===sec;}))mounts.push(addGallery(sec));
			});
		}
		function startGallery(){

			if(loginPage){
				var host=node('div','nfw-login');
				document.body.appendChild(host);
				var menu=addGallery(host);
				menu.temp=true;
				mounts.push(menu);
				var gear=menu.row.querySelector('.nfw-open');
				gear.title='Настройки зимы';
				gear.setAttribute('aria-label',gear.title);
				gear.textContent='';
				var svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
				svg.setAttribute('viewBox','0 0 24 24');
				svg.setAttribute('aria-hidden','true');
				var path=document.createElementNS(svg.namespaceURI,'path');
				path.setAttribute('fill','none');
				path.setAttribute('stroke','currentColor');
				path.setAttribute('stroke-width','1.75');
				path.setAttribute('stroke-linejoin','round');
				path.setAttribute('d','M10 2h4l.6 2.6 2 .9 2.3-1.3 2.8 3-1.4 2.2.7 2 2 .6v3l-2.6.6-1 1.8.9 2.2-3 2.1-2-1.5-2 .5-.8 2.3H9l-.6-2.6-2-.9-2.3 1-2.3-3 1.5-2-.7-2L1 13v-3l2.4-.7 1-1.9-1-2.2 3-2.3 2 1.4 1.1-.3Z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Z');
				svg.appendChild(path);
				gear.appendChild(svg);
			}
			mountGalleries();
			watching=new MutationObserver(function(records) {
				for(var i=0;i<records.length;i++){
					var r=records[i];
					if(mounts.some(function(m){return !m.row.isConnected;})){mountGalleries();return;}
					for(var j=0;j<r.addedNodes.length;j++){
						var el=r.addedNodes[j];
						if(el.nodeType===1&&(!mounts.length||el.matches(".nf-snow-settings,.nf-pop"))&&(el.matches('.nf-snow-settings')||el.querySelector('.nf-snow-settings'))){mountGalleries();return;}
					}
				}
			});
			watching.observe(document.body,{subtree:true,childList:true});
			window.addEventListener('storage',syncKind);
		}
		function endGallery(){
			watching.disconnect();window.removeEventListener('storage',syncKind);
			mounts.forEach(function(m){m.remove();if(m.temp)m.sec.remove();});mounts=[];
		}

function avatar(canvas,k,a){canvas.width=236;canvas.height=272;
			var ctx=canvas.getContext('2d');ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,118,136);
			var b={x:59,y:109,r:24,seed:1.1,tidy:true,look:costume(k,a||prefs.styles[k]||[k%5,k%5,0,0])};
			var m={x:59,y:76,r:20,on:b,seed:1,tidy:true},h={x:59,y:48,r:17,on:m,seed:2,tidy:true};
			blob(ctx,b,'white',m);blob(ctx,m,'white',h);blob(ctx,h,'white',null);
			var keep=gaze,time=age;age=20;gaze={active:false};portrait(ctx,h);gaze=keep;age=time;
		};

 function nextLook() {
            if(prefs.mode>=0)return costume(prefs.mode);
			if(prefs.mode===-2&&prefs.favs.length)return costume(prefs.favs[Math.floor(rnd(0,prefs.favs.length))]);
			var chance=Math.random(), group=chance<.60?0:chance<.90?1:chance<.98?2:3;
			if(!deck[group]||!deck[group].length)deck[group]=[[0,1,2,3],[4,5,6,7,8,9,10,11,12,13,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74],[14,15,35,36,37,75,76,77,78,79],[16,17,38,39,55,56,57,58,59,80,81,82,83,84]][group];
			var pool=deck[group],i=Math.floor(rnd(0,pool.length));
			if(pool[i]===lastKind&&pool.length>1)i=(i+1)%pool.length;
			lastKind=pool.splice(i,1)[0];
			return costume(lastKind);
		}
		function knit(ctx, head, c) {
			var r = head.r;
			ctx.save(); ctx.translate(head.x, head.y); ctx.rotate(-.16); ctx.scale(r, r);
			ctx.fillStyle = c[0]; ctx.beginPath(); ctx.arc(0, -.54, .82, Math.PI, TAU); ctx.fill();
			ctx.fillStyle = c[1]; ctx.beginPath(); ctx.ellipse(0, -.57, .99, .22, 0, 0, TAU); ctx.fill();
			ctx.fillStyle = '#fff6e9'; ctx.beginPath(); ctx.arc(.12, -1.39, .24, 0, TAU); ctx.fill();
			for (var i = -3; i <= 3; i++) line(ctx, [[i * .23,-.64],[i * .23,-.49]], c[2], .055);
			ctx.restore();
		}
		function buttons(ctx, body) {
			ctx.fillStyle = '#344762';
			[.04,.42].forEach(function (dy) {
				ctx.beginPath(); ctx.arc(body.x, body.y + dy * body.r, Math.max(1.3, body.r * .09), 0, TAU); ctx.fill();
			});
		}
		function line(ctx, pts, color, width) {
			ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
			pts.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
			ctx.stroke();
		}
		function arms(ctx, body) {
			var r = body.r;
			[-1, 1].forEach(function (d) {
				var x = body.x + d * r * .8, y = body.y - r * .05, ex = body.x + d * r * 1.55, ey = body.y - r * .5, wd = Math.max(1.6, r * .085);
				line(ctx, [[x, y], [body.x + d * r * 1.18, body.y - r * .22], [ex, ey]], '#6d5446', wd);
				line(ctx, [[body.x + d * r * 1.3, body.y - r * .32], [body.x + d * r * 1.55, body.y - r * .22]], '#6d5446', wd * .75);
				line(ctx, [[body.x + d * r * 1.38, body.y - r * .38], [body.x + d * r * 1.34, body.y - r * .64]], '#6d5446', wd * .75);
			});
		}
		function face(ctx, head) {
			var r = head.r, x = head.x, y = head.y;
			ctx.fillStyle = 'rgba(232,128,110,.28)';
			[-.52, .52].forEach(function (e) { ctx.beginPath(); ctx.ellipse(x + e * r, y + r * .1, r * .15, r * .1, 0, 0, TAU); ctx.fill(); });
			/* морковка: крупный конус, кончик выступает за край головы */
			function carrot() {
				ctx.beginPath();
				ctx.moveTo(x - r * .08, y - r * .12);
				ctx.quadraticCurveTo(x + r * .5, y - r * .04, x + r * 1.22, y + r * .22);
				ctx.quadraticCurveTo(x + r * .5, y + r * .3, x - r * .08, y + r * .26);
				ctx.quadraticCurveTo(x - r * .24, y + r * .07, x - r * .08, y - r * .12);
			}
			carrot(); ctx.fillStyle = '#f07a2a'; ctx.fill();
			ctx.strokeStyle = '#c95a16'; ctx.lineWidth = Math.max(.8, r * .05); ctx.stroke();
			[.28, .58].forEach(function (t) { line(ctx, [[x + r * t, y + r * .01 + r * t * .08], [x + r * (t + .03), y + r * .13 + r * t * .08]], '#c95a16', Math.max(.7, r * .045)); });
		}
		function scarf(ctx, head, c) {
			var r = head.r, x = head.x, y = head.y + r * .72;
			var flow=Math.tanh(wind*1.6+.47),wave=Math.sin(age*.12+head.seed)*.19;
			ctx.save();ctx.translate(x,y);ctx.scale(r,r);
			var tx=.38+flow*1.23,ty=1.19-Math.abs(flow)*.55+wave;
			ctx.beginPath();ctx.moveTo(.12,.12);ctx.quadraticCurveTo(.29+flow*.52,.8-wave,tx-.17,ty);
			ctx.lineTo(tx+.17,ty-.08);ctx.quadraticCurveTo(.64+flow*.59,.52-wave,.62,.04);ctx.closePath();
			ctx.fillStyle=c[0];ctx.fill();
			for(var j=-1;j<2;j++)line(ctx,[[tx+j*.12,ty-.06],[tx+j*.12+flow*.14,ty+.11]],c[2],.055);
			ctx.restore();
			ctx.fillStyle = c[1]; ctx.beginPath();
			ctx.moveTo(x - r * .82, y - r * .14);
			ctx.quadraticCurveTo(x, y + r * .2, x + r * .82, y - r * .14);
			ctx.quadraticCurveTo(x + r * .98, y + r * .06, x + r * .8, y + r * .2);
			ctx.quadraticCurveTo(x, y + r * .56, x - r * .8, y + r * .2);
			ctx.quadraticCurveTo(x - r * .98, y + r * .06, x - r * .82, y - r * .14);
			ctx.fill();
		}
		function portrait(ctx, head) {
			var body=head.on, base=body.on||body, look=base.look||(base.look=nextLook());
			var k=look.kind,c=look.color,ink='#182942',white='#f6fbff',metal='#8aa6c9',gold='#ffc147';
			var dx=(gaze.x||0)-head.x,dy=(gaze.y||0)-head.y,dist=Math.hypot(dx,dy),near=gaze.active&&dist<105;
			var phase=age+base.seed*77, asleep=age-lastTouch>1650&&!base.peek&&!base.walking&&!base.rock,
			blink=asleep||base.nap||(phase%237)<7, scared=!!base.rock||look.mood===2;
			var gear=look.gear||0,hat=look.cap||c;
			if(look.mood===1)near=true;
			if(k===8&&!base.peek){
				ctx.save();ctx.translate(body.x+body.r*.65,body.y+.1*body.r);
				ctx.rotate(-.28+.3*Math.sin(phase*.076));ctx.scale(body.r,body.r);
				oval(.59,0,.68,.26,'#ed8037',-.45);oval(1.05,-.23,.22,.168,white,-.45);ctx.restore();
			}
			var pupil=gaze.active ? .085/Math.max(58,dist):0, human=k<4||k===17;
			function oval(x,y,a,b,color,angle) {
				ctx.beginPath();ctx.ellipse(x,y,a,b,angle||0,0,TAU);ctx.fillStyle=color;ctx.fill();
			}
			function poly(points,color) {
				ctx.beginPath();points.forEach(function(p,i){if(i)ctx.lineTo(p[0],p[1]);else ctx.moveTo(p[0],p[1]);});
				ctx.closePath();ctx.fillStyle=color;ctx.fill();
			}
			function eye(x,y,d) {
				if((blink||(look.mood===3&&d<0))&&!scared){line(ctx,[[x-.1,y],[x,y-.025],[x+.1,y]],ink,.061);return;}
				var a=scared ? .2:near ? .16:.133;
				oval(x,y,a,a*1.14,white);
				x+=dx*pupil*.76;y+=dy*pupil*.76;
				oval(x,y,.097,.117,k===14?'#30ddfc':ink);
				oval(x-.026,y-.044,.033,.039,white);
			}
			if(human){arms(ctx,body);buttons(ctx,body);face(ctx,head);if(k===0&&!gear)knit(ctx,head,hat);}
			else if(!base.peek){
				ctx.save();ctx.translate(body.x,body.y);ctx.scale(body.r,body.r);
				[-1,1].forEach(function(d){
					var wing=k===9||k===10||k===12||k===16;
					oval(.85*d,.01,wing ? .25:.17,wing ? .56:.26,k===9?ink:k===16?'#67cbd0':'#d7e9f8',d*(.43+.16*Math.sin(phase*.075)));
				});ctx.restore();
			}
			ctx.save();ctx.translate(head.x,head.y);ctx.scale(head.r,head.r);
			ctx.rotate(k===10 ? .32*Math.sin(phase*.035):asleep ? .16:(near ? .065*Math.sin(phase*.053):.022*Math.sin(phase*.032)));
			if((k===1&&!gear)||gear===2){
				ctx.save();ctx.rotate(.13);ctx.fillStyle='#324864';ctx.fillRect(-.59,-1.46,1.18,.92);
				ctx.fillStyle=hat[1];ctx.fillRect(-.59,-.91,1.18,.24);oval(0,-.61,1.06,.13,ink);ctx.restore();
			}
			if(k===2&&!gear){ctx.beginPath();ctx.arc(0,-.05,.94,Math.PI,TAU);ctx.lineWidth=.16;ctx.strokeStyle=hat[0];ctx.stroke();}
			if(k===3&&!gear){oval(.08,-.89,.95,.4,hat[0],-.15);oval(-.26,-.64,.76,.14,hat[1]);oval(.2,-1.26,.12,.1,hat[2]);}
			if((k===17&&!gear)||gear===3){
				poly([[-.77,-.54],[-.92,-1.37],[-.38,-.97],[0,-1.64],[.38,-.97],[.92,-1.37],[.77,-.54]],gold);
				line(ctx,[[-.7,-.64],[.7,-.64]],'#fff4b1',.11);oval(0,-.94,.13,.16,hat[1]);star(ctx,0,-1.6,.24+.09*Math.sin(phase*.1));
			}
			if(k>=18)oval(0,0,.98,.98,['#cca17c','#9daab9','#ee873d','#69788a','#f6fbff','#f5634a','#b97858','#c99c87','#bb8468','#b77543','#e9eff4','#ffcb8b','#fff1d1','#edbb9a','#f7f4df','#aca0de','#9bddff','#ecf6ff','#fff3fd','#aff8ff','#f2e8ff','#63dccc'][k-18]||coats[k-40]);
			if(k===8||k===13)oval(0,-.18,.96,.8,k===8?'#ef873c':'#bd7951');
			if(k===9){oval(0,-.09,1,.95,ink);oval(0,.29,.8,.58,white);}
			if(k===10)oval(0,-.08,.98,.89,'#a27c6f');
			if(k===12)oval(0,0,.98,.96,'#cbdfeb');
			if(k===16)oval(0,0,.99,.96,'#67cbd0');
			if(k===14||k===15){
				oval(0,-.05,.89,k===15 ? .77:.59,ink);oval(-.28,-.45,.38,.085,'#5485a9',-.28);
				if(k===14){line(ctx,[[0,-.9],[.16,-1.4]],metal,.09);oval(.16,-1.4,.15,.15,'#ff5773');}
				else{ctx.beginPath();ctx.arc(0,0,1.03,0,TAU);ctx.lineWidth=.1;ctx.strokeStyle='#c2eaff';ctx.stroke();}
			}
			[-1,1].forEach(function(d){
				if((k===2&&!gear)||k===14||k===15){oval(d*.94,-.06,.23,.39,hat[0]);oval(d*.99,-.12,.17,.28,hat[1]);}
				if(k===4){var a=d*(.22+.16*Math.sin(phase*.071+d*.65));oval(.47*d,-1.15,.26,.84,white,a);oval(.47*d,-1.25,.12,.56,'#ffaeb7',a);}
				if(k===5||k===7){oval(.73*d,-.73,.35,.35,k===7?ink:'#d7e8f7');oval(.73*d,-.73,.18,.18,k===7?'#405575':metal);}
				if(k===6||k===8||k===10||k===16){
					poly([[.21*d,-.74],[.91*d,-1.28],[.94*d,-.26]],k===6?'#d7e9f9':k===8?'#ef873c':k===10?'#916955':'#369fae');
					poly([[.47*d,-.73],[.81*d,-1.04],[.82*d,-.48]],k===16?gold:'#f7b19c');
				}
				if(k===7)oval(.4*d,-.1,.29,.34,ink,d*.5);
				if(k===8||k===9)oval(.39*d,.1,.47,.49,white);
				if(k===10){oval(.4*d,-.1,.44,.47,'#ffe7bc');oval(.4*d,-.1,.29,.31,gold);}
				if(k===11){oval(.87*d,-.44,.32,.61,'#926046',-.44*d);if(d===1)oval(.37,-.13,.34,.4,'#dbab73');}
				if(k===13){
					line(ctx,[[d*.45,-.66],[d*.64,-1.27],[d*.58,-1.6]],'#e4b585',.12);
					line(ctx,[[d*.63,-1.24],[d*.93,-1.38],[d*1.02,-1.58]],'#e4b585',.1);
					oval(d*.88,-.65,.19,.4,'#cf9866',d*.92);
				}
				if(k===16)poly([[d*.14,-.83],[d*.27,-1.33],[d*.48,-.83]],'#ffe59d');
				if(k===6||k===12)for(var j=0;j<3;j++)line(ctx,[[.45*d,.13+j*.1],[1.14*d,.02+j*.22]],ink,.044);
				if(k>=18)features(k,d,oval,poly,ink,white);eye(d*(human ? .32:.39),human?-.24:-.11,d);
				if(!human&&k!==14&&k!==15)oval(.59*d,.17,.14,.07,'#ffacb3');
			});
			if(k===9||k===10||k===23)poly([[-.19,.08],[.19,.08],[0,.36]],'#ff942c');
			else if(!human&&k!==14&&k!==15){
				oval(0,.28,.39,.255,white);
				if(k===13||k===16)oval(0,.19,.185,.15,k===13?'#ed354a':'#3aa8ab');
				else oval(0,.15,.138,.101,k===6||k===4?'#de7e88':ink);
			}
			if(k===24)line(ctx,[[0,.1],[0,.58],[.18,.76],[.33,.68]],'#965139',.25);
			var yy=human ? .41:.34,lip=k===14||k===15?'#7ceaff':ink;
			if(gear===4){
				ctx.strokeStyle=hat[0];ctx.lineWidth=.082;
				[-1,1].forEach(function(d){ctx.beginPath();ctx.arc(d*.37,human?-.24:-.11,.256,0,TAU);ctx.stroke();});
				line(ctx,[[-.12,human?-.24:-.11],[.12,human?-.24:-.11]],hat[0],.07);
			}
			if(asleep){
				ctx.fillStyle='#ceeaff';ctx.font='bold .46px system-ui';
				ctx.fillText('z',.93,-1.1-.1*Math.sin(phase*.04));ctx.fillText('Z',1.22,-1.48-.12*Math.sin(phase*.04));
			}else if(k===16&&phase%212<82){
				for(var puff=0;puff<4;puff++){
					var u=(phase%212-puff*8)/60;
					if(u>0&&u<1)oval(.2+u*1.4,.3-u*u*.9,.09+u*.32,.08+u*.19,'rgba(221,251,255,'+.52*(1-u)+')');
				}
			}
			if(k===14&&!asleep&&phase%190<75){line(ctx,[[-.18,.24],[-.1,.36],[.16,.19]],lip,.078);}
			else if(scared)oval(0,yy,.092,.114,lip);
			else line(ctx,[[-.17,yy],[0,yy+(near ? .13:.055)],[.17,yy]],lip,.048);
			ctx.restore();
			if(gear===1||gear===5)knit(ctx,head,hat);
			if(gear===5)for(var d=-1;d<=1;d+=2)dot(ctx,head.x+d*head.r*.66,head.y-head.r*1.12,head.r*.25,hat[1]);
            if(body.on)scarf(ctx,head,c);
		}
				var lastTouch=0,storm=0,tracks=[],lastStep=0;
		function dot(ctx,x,y,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();}
		function glow(ctx,x,y,r,rgb,alpha){

			var g=ctx.createRadialGradient(x,y,0,x,y,r);
			g.addColorStop(0,'rgba('+rgb+','+alpha+')');g.addColorStop(1,'rgba('+rgb+',0)');
			ctx.save();ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);ctx.restore();
		}
		function shapeFill(ctx,points,color){
			ctx.beginPath();points.forEach(function(p,i){if(i)ctx.lineTo(p[0],p[1]);else ctx.moveTo(p[0],p[1]);});
			ctx.closePath();ctx.fillStyle=color;ctx.fill();
		}
		function pine(ctx,x,y,h){
			ctx.save();ctx.translate(x,y);ctx.scale(h/60,h/60);
			ctx.fillStyle='#594040';ctx.fillRect(-2,-24,4,28);
			for(var j=0;j<3;j++){
				var a=-32-j*14,r=22-j*4;
				shapeFill(ctx,[[0,a],[-r,a+27],[0,a+23],[r,a+27]],'#174459');
				shapeFill(ctx,[[0,a],[-r,a+22],[-7,a+19],[0,a+23],[r,a+22]],'#abcfdf');
				shapeFill(ctx,[[0,a-2],[-r,a+19],[-5,a+16],[0,a+19],[r*.75,a+16]],'#f1faff');
			}ctx.restore();
		}
				var lamps=['#ffcf78','#9cdfff','#ff9fc5','#8bffdd'],snowWhite='#f5fbff',timber='#332b40';
		function rect6(c,x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h);}
		function ell(c,x,y,a,b,col,rot){c.beginPath();c.ellipse(x,y,a,b,rot||0,0,TAU);c.fillStyle=col;c.fill();}
		function local6(c,x,y,s,fn){c.save();c.translate(x,y);c.scale(s,s);fn();c.restore();}
		// Cache only opaque, stationary geometry. Window lights, snow and smoke remain live.
var sceneStamps=new Map(), thaw=new Map(), runners=[];
function stamp(c,key,left,upper,width,height,paint){
	var image=sceneStamps.get(key);
	if(!image){
		if(sceneStamps.size>=24)sceneStamps.delete(sceneStamps.keys().next().value);
		image=document.createElement('canvas');
		image.width=width*2;image.height=height*2;
		var layer=image.getContext('2d');
		layer.scale(2,2);layer.translate(-left,-upper);paint(layer);
		sceneStamps.set(key,image);
	}
	c.drawImage(image,left,upper,width,height);
}
function icicles(c,i,y){
	if(!prefs.ice)return;
	for(var j=0;j<4;j++){
		var x=[-39,-35,34,39][j],cycle=740+i*89+j*61;
		var phase=(age+120+i*154+j*204)%cycle/cycle;
		var key=i+':'+j,prev=thaw.get(key);
		if(prev>phase&&prev>.9&&!still()&&iceDrops.length<14){
			var m=c.getTransform(),scale=canvasScale;
			iceDrops.push({x:(m.a*x+m.c*y+m.e)/scale,y:(m.b*x+m.d*y+m.f)/scale,
				start:age,h:Math.max(3,Math.hypot(m.a,m.b)*12/scale)});
		}
		thaw.set(key,phase);
		var h=(j%2?9:14)*Math.sqrt(phase);
		shapeFill(c,[[x-1.6,y],[x+1.6,y],[x+.25,y+h]],'#aadffa');
		line(c,[[x-.65,y],[x,y+h*.74]],'#f5fcff',.72);
		if(phase>.82)dot(c,x,y+h,1,'#e5faff');
	}
}
var canvasScale=1;
function enterHouse(i,x,y){
	var room=[0,1,2,4,9][i];
	leaveHome(x,prefs.owners[i]>=0?prefs.owners[i]:null);
	zoomRoom(room,x,y);
}
function zoomRoom(room,x,y){
 if(still()){prefs.room=room;jump8(20);return;}
	camera={x:x,y:y,start:age,room:room};
}
function focusVillage(c){
	c.save();
	if(camera){
		var t=clamp((age-camera.start)/44,0,1);
		t=t*t*(3-2*t);
		var zoom=1+t*(w<768?1.32:.92);
		c.translate(camera.x+(w*.5-camera.x)*t*.67,camera.y);
		c.scale(zoom,zoom);c.translate(-camera.x,-camera.y);
	}
}
function reflectPond(c){
	if(!prefs.pond||!quality8()||camera)return;
	var s=sceneSize(),x=place('pond'),y=top(floor,x)+1,r=Math.min(118*s,w*.09);
	if(r<4||y<8)return;
	// Mirror only pixels drawn on the seasonal canvas. Never sample page content.
	var scale=c.getTransform().a,sourceH=Math.min(y-3,85*s);
	c.save();c.beginPath();c.ellipse(x,y+1,r*.97,8*s,0,0,Math.PI*2);c.clip();
	c.translate(x,y+7*s);c.scale(1,-1);c.globalAlpha=.38;
	c.drawImage(c.canvas,(x-r)*scale,(y-sourceH-3)*scale,2*r*scale,sourceH*scale,
		-r+Math.sin(age*.028)*1.2,0,2*r,13*s);
	c.restore();
}
function markRunner(x,kind){
	if(!prefs.prints||x<0||x>w)return;
	var last=runners[runners.length-1];
	if(last&&Math.abs(last.x-x)<3&&last.kind===kind)return;
	runners.push({x:x,kind:kind,t:age});
	if(runners.length>120)runners.shift();
}
function prints(c){
	if(!prefs.prints){runners.length=0;return;}
	c.save();
	runners=runners.filter(function(a){return age-a.t<220;});
	runners.forEach(function(a,i){
		var b=runners[i-1];
		if(!b||a.kind!==b.kind||Math.abs(a.x-b.x)>26)return;
		c.globalAlpha=clamp(1-(age-a.t)/220,0,1);
		for(var j=-1;j<2;j+=2){
			var offset=5+j*(a.kind===1?1.6:3.2);
			line(c,[[b.x,top(floor,b.x)+offset],[a.x,top(floor,a.x)+offset]],'#638eb885',a.kind===1 ? .9:1.55);
		}
	});
	tracks.forEach(function(p){
		var x=p.x,y=top(floor,x)+3+p.side*2;
		c.globalAlpha=clamp(1-(age-p.t)/145,0,1);
		if(p.kind>=4&&p.kind<=13){
			ell(c,x,y,1.9,1.35,'#527da58a');
			for(var j=-1;j<=1;j++)dot(c,x+j*1.55,y-1.8+Math.abs(j)*.5,.7,'#527da58a');
		}else ell(c,x,y,2.4,1.12,'#638eb870',p.side ? .28:-.28);
	});
	c.restore();
}

function house(c,i,s){
			var id='home'+i,x=place(id),y=top(floor,x)+4,variant=(prefs.style?prefs.style-1:i)%5;
			var hues=['#a95743','#447491','#7b4a57','#556e61','#735187'],color=ink7(0)||hues[variant];
			var on=flash>age||prefs.unlit.indexOf(i)<0&&!(prefs.quiet8&&prefs.life&&clockNow.getHours()<5&&i%2),lamp=on?(ink7(2)||lamps[prefs.lamp]):'#263046';
			var high=[43,55,36,47,39][variant],ridge=high+[28,22,32,28,21][variant],peak=[-9,0,0,-12,8][variant];
			var snow=prefs.roofs?clamp((age-(fallen[i]==null?-750:fallen[i]))/900,0,1):0;
			if(prefs.roofs&&age-(fallen[i]==null?0:fallen[i])>1450+i*293)avalanche(i,x,y-high*s);
			local6(c,x,y,s,function(){
				function pane(a,b,width,height){
					rect6(c,a-2,b-2,width+4,height+4,timber);rect6(c,a,b,width,height,lamp);
					if(on){
						glow(c,a+width/2,b+height/2,width*1.6,'255,182,89',.4+.12*Math.sin(age*.044+i));
						if(Math.sin(age*.014+i)>.58){var z=a+width*(.5+.22*Math.sin(age*.048));dot(c,z,b+height*.56,2.4,'#653d40');ell(c,z,b+height*.86,3,3,'#653d40');}
					}
					if(prefs.life&&width>10){var curtain=width*(.18+.14*Math.sin(age*.009+i));rect6(c,a,b,curtain,height,'#87364b99');rect6(c,a+width-curtain,b,curtain,height,'#87364b99');}
rect6(c,a+width*.5-.7,b,1.4,height,timber);rect6(c,a,b+height*.48,width,1.4,timber);rect6(c,a-2,b+height,width+4,2,snowWhite);
				}
				stamp(c,'wall:'+color+':'+high,-36,-high-1,72,high+7,function(g){
	rect6(g,-35,-high,70,high+5,color);rect6(g,18,-high,17,high+5,'#0003');
	for(var l=-high+4;l<0;l+=6)rect6(g,-35,l,70,1,'#1c1b363d');
});
var roof=[[-41,-high],[peak,-ridge],[42,-high]];
				if(variant===1)roof=[[-42,-high],[-22,-ridge],[22,-ridge],[42,-high]];
				if(variant===4)roof=[[-42,-high],[-24,-ridge+6],[0,-ridge-9],[24,-ridge+6],[42,-high]];
				rect6(c,19,-ridge-2,9,26,'#774350');rect6(c,17,-ridge-3,13,4,snowWhite);
				if(prefs.smoke)for(var j=0;j<6;j++){var t=(age/181+j/6+i*.31)%1;dot(c,23+t*(wind*16+6)+Math.sin(t*7+age*.021)*t*6,-ridge-7-t*35,2+t*6,'rgba(226,241,255,'+.32*(1-t)+')');}
				var roofColor=ink7(1)||(variant===1?'#6c84a8':color);
stamp(c,'roof:'+variant+':'+roofColor,-48,-106,96,79,function(g){
	shapeFill(g,roof,roofColor);line(g,roof,timber,7);
});
				line(c,roof.map(function(q){return[q[0],q[1]-3];}),snowWhite,2+snow*6);
				if(variant!==1){dot(c,peak*.6,-high-9,6,timber);dot(c,peak*.6,-high-9,4,lamp);}
				if(variant===1){pane(-18,-high-12,11,10);pane(6,-high-12,11,10);}
				if(variant===3){line(c,[[-34,-high],[34,-high],[34,0]],timber,3);line(c,[[-34,0],[-34,-high]],timber,3);}
				if(variant===4)line(c,[[-31,-high+6],[30,-high+6]],'#eec578',3);
				pane(-27,-30,13,15);pane(14,-30,13,15);
				rect6(c,-8,-27,16,31,timber);rect6(c,-6,-25,12,30,'#99532e');pane(-4,-22,8,8);dot(c,4,-7,1.4,lamp);
				if(high>=46){pane(-23,-high+3,10,9);pane(13,-high+3,10,9);}
				if(occasion||prefs.lights||prefs.inventory.indexOf(3)>=0)for(j=0;j<10;j++)dot(c,-32+j*7,-high+2+4*Math.sin(j*.35),1.6,['#ffd974','#7af8d3','#ff7e8a'][j%3]);
				icicles(c,i,-high);
if(prefs.inventory.indexOf(9)>=0||prefs.react&&prefs.link7&&net.on===1&&age-stableStart>10800)star(c,0,-ridge-9,7);
			});
			region(id,x,y-high*s/2,35*s,high*s/2,function(){
				var n=prefs.unlit.indexOf(i);if(n<0)prefs.unlit.push(i);else prefs.unlit.splice(n,1);persist();
			});
			region(id,x,y-(ridge+high)*s/2,42*s,(ridge-high+6)*s/2,function(){avalanche(i,x,y-high*s);},'roof');
			region(id,x,y-Math.max(13*s,9),Math.max(9*s,w<768?8:6),Math.max(14*s,7),function(){enterHouse(i,x,y);},'door');
		}
		function landmark(c,id,s){
			var x=place(id),y=top(floor,x)+3,mill=id==='mill';
			local6(c,x,y,s,function(){
				shapeFill(c,[[-22,0],[-15,-76],[15,-76],[22,0]],mill?'#9e6260':'#527295');
				shapeFill(c,[[5,-75],[15,-76],[22,0],[7,0]],'#10193455');
				shapeFill(c,[[-23,-73],[0,-108],[23,-73]],mill?'#b05142':'#34415c');
				line(c,[[-22,-74],[0,-108],[22,-74]],snowWhite,5);rect6(c,-23,-76,46,3,'#bccde0');
				rect6(c,-6,-19,12,20,'#452e39');rect6(c,-3,-16,6,6,lamps[prefs.lamp]);
				for(var i=-1;i<2;i+=2)rect6(c,i*10-2,-34,5,9,lamps[prefs.lamp]);
				if(mill){
					c.translate(0,-60);c.rotate(age*.009+wind*.18);
					for(i=0;i<4;i++){c.rotate(Math.PI/2);rect6(c,-1,-43,3,43,timber);rect6(c,1,-42,10,28,'#f9dfbb');for(var j=0;j<4;j++)rect6(c,1,-40+j*7,10,1,'#b28764');}
					dot(c,0,0,4,timber);
				}else{
					dot(c,0,-57,16,timber);dot(c,0,-57,14,'#ffecb6');
					for(i=0;i<12;i++)dot(c,Math.sin(i*TAU/12)*12,-57+Math.cos(i*TAU/12)*12,1,timber);
					var m=clockNow.getMinutes(),h=clockNow.getHours();
					[m/60,(h+m/60)/12].forEach(function(v,i){var r=i?7:10;line(c,[[0,-57],[Math.sin(v*TAU)*r,-57-Math.cos(v*TAU)*r]],timber,i?2.5:1.6);});
					star(c,0,-111,6);
				}
			});
			region(id,x,y-48*s,20*s,48*s,function(){if(!mill)msg(clockNow.toLocaleTimeString().slice(0,5));else burst(x,y-75*s,12,2);});
		}
		function accessory7(c,k,t){
if(k>=60)extra9(c,k,t);else if(k>=40)extra8(c,k,t);
 if(k===26||k===27){ell(c,0,-.8,1,.34,k===26?'#57bade':'#986237');if(k===26)dot(c,.6,-.84,.08,timber);else dot(c,.72,-.8,.22,'#ffdeae');}
 if(k===30)line(c,[[.8,-1.65],[-1,-1.65],[-2.2,-1.3+.36*Math.sin(t)]],'#e45867',.28);
 if(k===31)line(c,[[-.6,-1],[-1.4,0],[-3,0],[-3,-.4]],'#cd7943',.18);
 if(k===35){line(c,[[1.3,0],[1.3,-2.5]],'#a56e3a',.14);star(c,1.3,-2.5,.57);}
 if(k===36||k===33||k===39)[1,-1].forEach(function(d){ell(c,1.23*d,-1.32,.42,.99,k===33?'#63588f':k===39?'#54cfbf':'#f9b9e8',d*(.66+.38*Math.sin(t)));});
 if(k===36||k===37||k===39)for(var j=0;j<7;j++)star(c,1.35*Math.cos(t+j),-j*.4,.14);if(k===39)for(var j=0;j<4;j++)line(c,[[-1,-1.3],[-2,-1+Math.sin(t*.25+j)*.5],[-3,-1+j*.21],[-4,-1.3]],['#64ffd699','#48f8ff99','#8c9aff88','#ff98ff77'][j],.15);
}
function sky7(c){
 if(!prefs.sky7)return;
 var h=viewH(),t=age*.002,x=w*.83,y=Math.min(74,floor.y*.084),phase=((Date.now()/86400000-10962.76)/29.53059%1+1)%1;
 c.save();
 if(wx!==9&&(!prefs.day||prefs.day===5||prefs.day===1&&(clockNow.getHours()<6||clockNow.getHours()>=19))){
 c.beginPath();c.arc(x,y,17,0,TAU);c.clip();dot(c,x,y,17,'#203853');
 for(var j=-16;j<=16;j++){var a=Math.sqrt(289-j*j),b=Math.cos(phase*TAU)*a;rect6(c,x+(phase<.5?b:-a),y+j,a-b,1.1,'#e1f3ff');}
 }
 c.restore();
 if(prefs.stars){
 var pts=[[0,0],[32,9],[54,-1],[78,7],[87,30],[120,29],[126,4]].map(function(p){return [w*.12+p[0],h*.11+p[1]];});
 if(gaze.active&&Math.abs(gaze.x-w*.12-60)<90&&Math.abs(gaze.y-h*.11)<65)line(c,pts,'#afdfff88',1);
 pts.forEach(function(p){star(c,p[0],p[1],1.9);});
 x=(t*90)%(w+80);line(c,[[x-25,96+x*.035],[x,95+x*.035]],'#afdfff55',1);star(c,x,95+x*.035,3);
 }
 if(lite)return;
 for(var j=0;j<4;j++){x=(age*.08+j*.29*w)%(w+280)-140;ell(c,x,69+j*20,108,11,'#abcffa0d');ell(c,x+28,61+j*20,45,14,'#daebff0d');ell(c,x,floor.y-24,112,11,'#152c5217');}
 if(prefs.aurora)for(j=0;j<5;j++){var path=[];for(var i=0;i<=36;i++)path.push([i*w/36,50+j*7+Math.sin(i*.22+t+j*.1)*30+Math.cos(i*.38-t)*10]);line(c,path,j<3?'#7affd71a':'#77baff18',6);}
 if(prefs.parallax){var off=gaze.active?gaze.x/w*18:0;for(j=0;j<9;j++)shapeFill(c,[[j*w/8-135+off,h],[j*w/8+off,h-102-35*Math.sin(j*3.6)],[j*w/8+138+off,h]],'#6aaae522');}
}
function water7(c,x,y,r){if(!quality8())return;if(quality8()>1)for(var j=0;j<12;j++)ell(c,x+Math.sin(j*.6+age*.02)*r*.44,y-5+j,r*.23,1,j%2?'#64eccc66':'#917fff77');for(var j=0;j<9;j++)ell(c,x+Math.sin(age*.028+j)*3,y+j-4,r*.22*(1+j%3)*.52,.72,party&&party.i===5?'#ff8b79':'#f5fcffaf');for(j=-1;j<2;j+=2)ell(c,x+j*r*.65,y,3,6,lamps[prefs.lamp]);}
function tap7(e,b){
 if(!prefs.physics7||!tapped||age-tapped.t>23||Math.hypot(e.clientX-tapped.x,e.clientY-tapped.y)>14||b.r>16){tapped={x:e.clientX,y:e.clientY,t:age};return;}
 if(e.clientY>=top(floor,e.clientX)-10){trees.push({x:e.clientX/w,t:age});if(trees.length>12)trees.shift();tapped=null;b.planted=true;}
}
function snow7(c){
 if(!prefs.physics7)return;
 trees.forEach(function(a){var x=a.x*w;pine(c,x,top(floor,x)+3,clamp(age-a.t,1,65));});
 if(held&&held.r>16&&held.y>top(floor,held.x)-held.r-10)routeMark.push([held.x,age]);
 routeMark=routeMark.filter(function(a){return age-a[1]<185;}).slice(-90);routeMark.forEach(function(a){ell(c,a[0],top(floor,a[0])+4,5,2,'#6391bc33');});
 balls.forEach(function(b){if(b.on&&!b.above&&!b.dying){b.snowAt=b.snowAt||age;ell(c,b.x,b.y-b.r*.89,b.r*.65,b.r*.21*clamp((age-b.snowAt)/900,.01,1),snowWhite);}});
 var row=balls.filter(function(b){return b.surf===floor&&!b.on&&!b.above&&!b.dying;}).sort(function(a,b){return a.x-b.x;});
 if(build8(c,row))return;
for(var i=2;i<row.length;i++){var a=row[i-2],b=row[i-1],d=row[i],r=b.r,y=b.y;
 if(b.x-a.x>r+a.r+22||d.x-b.x>r+d.r+22)continue;
 if(r>1.3*Math.max(a.r,d.r)){[-1,1].forEach(function(j){dot(c,b.x+j*r*.67,y-r*.88,r*.38,snowWhite);dot(c,b.x+j*r*.34,y-r*.15,r*.1,timber);});dot(c,b.x,y+r*.14,r*.13,'#ea8c89');}
 else if(y<(a.y+d.y)/2-4){ell(c,b.x,y,r*1.6,r*1.2,snowWhite);ell(c,b.x,y+.34*r,r*.53,r*.72,'#375273');}
 else{for(var l=a.x-a.r;l<d.x+d.r;l+=10)rect6(c,l,y-r-6,7,r+6,snowWhite);rect6(c,a.x-a.r,y-r,d.x+d.r-a.x+a.r,r*1.6,snowWhite);}
 i+=2;}
 if(prefs.ice&&[2,3,4].includes(prefs.day))surfaces.forEach(function(s){if(s!==floor)dot(c,s.x+21,s.y+8+age%70*.43,1.6,'#bee9ff');});
 if(!lite&&prefs.decor&&prefs.village)for(i=0;i<5;i++){var x=place('lamp'+i);star(c,x+10*Math.sin(age*.025+i),top(floor,x)-33+Math.cos(age*.028+i)*11,1.8);}
}
function event7(c,p){
 var t=p.t/430,x=(w+200)*t-100,y=floor.y-12,r=clamp(13*sceneSize(),8,16),k=p.i,i,a,b,z;
 c.save();c.globalAlpha=clamp(Math.min(t,1-t)*9,0,1);
 if(k===9||k===18||k===21)for(i=0;i<5;i++){a=x-i*43;if(a<0||a>w)continue;mini(c,k===9?25+i:k===18?i%4:20,a,top(floor,a),r,false,true);}
 if(k===10){y=viewH()*.28+Math.sin(t*7)*24;ell(c,x,y,35,43,'#cb4261');ell(c,x,y,19,43,'#ffa85c');ell(c,x,y,7,43,'#ffdc90');line(c,[[x-18,y+33],[x-10,y+69],[x+10,y+69],[x+18,y+33]],'#c49864',2);mini(c,29,x,y+72,8,false,false);rect6(c,x-15,y+64,30,17,'#94522d');}
 if(k===11||k===13||k===14||k===15){y=k===11?top(floor,x):k===14?y:viewH()*.32+Math.sin(t*8)*38;mini(c,k===11?13:k===13?34:k===14?0:35,x,y,r*(k===13||k===14?3:1.55),false,true);for(i=0;i<12;i++)star(c,x-i*9,y+Math.sin(t*36+i)*5,3-i*.19);}
 if(k===12){a=w*.64;b=top(floor,a);if(t<.6){x=a+(t-.6)*w*.67;y=b*t/.6;line(c,[[x-54,y-85],[x,y]],'#ffd598',4);glow(c,x,y,36,'255,177,76',1);star(c,x,y,11);}else if(!p.hit){p.hit=true;burst(a,b,42,6);dig(floor,a,b,32);}}
 if(k===16)for(i=0;i<17;i++){x=w*((i*.618)%1);y=floor.y*(1-t*(.65+i%5*.1));glow(c,x,y,30,'255,158,66',.76);ell(c,x,y,7,11,'#ffc056');rect6(c,x-4,y+9,8,4,timber);}
 if(k===17)for(i=0;i<6;i++){c.beginPath();c.arc(w*.5,floor.y,w*.35+i*6,Math.PI,TAU);c.strokeStyle=['#a692f8','#7ebcfd','#84faff','#7bffc4','#ffcb8c','#ff9eaf'][i]+'66';c.lineWidth=5;c.stroke();}
 if(k===19){train(c,{t:t*600,cargo:true,type:3});for(i=0;i<7;i++){a=x-i*45;b=y-40*Math.abs(Math.sin(t*23+i));rect6(c,a,b-15,19,16,'#e64a61');rect6(c,a+8,b-15,4,16,'#ffce65');}}
 if(k===20){if(t<.58)for(i=0;i<55;i++){a=age*.095+i;dot(c,w/2+Math.cos(a)*i*(.9-t),y-i*2.2,2,snowWhite);}else mini(c,37,w*.5,y,18,false,false);}
 if(k===22){x=place('tree2');for(i=0;i<6;i++){a=i*TAU/6+t*TAU;mini(c,[4,8,9,30,32,29][i],x+Math.cos(a)*63,top(floor,x)+Math.sin(a)*10,r,Math.sin(a)>0,true);}}
 if(k===23){x=w*.83;y=Math.min(74,floor.y*.084);glow(c,x,y,75,'117,224,255',.8);dot(c,x,y,21,'#c7ffff');dot(c,x+90*(t-.5),y,20,'#14223e');}
 c.restore();
}
function ink7(i){return transform7&&transform7.colors&&transform7.colors[i];}
function face9(k,d,o,p,ink,white){
 var col=coats[k-40],gold='#ffd77b',a=age*.02;
 if([60,61,62,63,64,68,70,74,78,82].includes(k)){o(.69*d,-.73,.31,.28,col);o(.69*d,-.74,.17,.13,'#ffb4a3');}
 if([63,68,69,75,77,64,62].includes(k))o(.38*d,.04,.41,.38,k===62?ink:'#fff5e0');
 if([65,69,75,77].includes(k)){p([[.18*d,-.7],[.84*d,-1.34+.08*Math.sin(a)],[.93*d,-.26]],col);o(.66*d,-.8,.09,.19,'#ffb5a5',.29*d);}
 if(k===69){o(.78*d,-1.29,.047,.22,ink,.2*d);for(var j=0;j<3;j++)o(.68*d,.12+j*.12,.06,.04,ink);}
 if(k===60||k===74)p([[.22*d,-.71],[.39*d,-1.49],[.61*d,-1.16],[1.08*d,-1.4],[.65*d,-.75]],k===60?'#784842':'#f1e2bb');
 if(k===61||k===70){o(.16*d,.28,.31,.26,'#d59d87');o(.26*d,.55,.09,k===70 ? .41:.16,white,.21*d);}
 if([65,66,67,73,80].includes(k)){o(.4*d,-.08,.41,.44,k===65?'#ffcd79':white);p([[0,.13],[.23*d,.24],[0,.49]],'#ffac47');if(k===66||k===80)p([[0,-.8],[d*.55,-1.4],[.6*d,-.69]],k===66?'#f64854':'#91f7ff');}
 if(k===71)p([[-.12,-.76],[.23,-1.83],[.12,-.72]],'#ffdf85');
 if(k===72||k===81){o(.94*d,.21,.53,.17,col,-d*.59);o(.11*d,-1,.056,.32,'#86ddff',d*.51);}
 if(k===76){o(.45*d,-1.12,.21,.86,col,d*.22);o(.45*d,-1.18,.087,.52,'#d1aef6',d*.22);}
 if(k===77||k===80)p([[d*.5,-.81],[d*1.12,-1.3],[d*.9,-.35]],'#cfedff');
 if(k===78||k===82)for(var j=0;j<4;j++)o(d*.22*j,-.97+.052*j,.26,.27,white);
 if(k===79||k===84){p([[-1,-.55],[.33,-1.78],[1,-.55]],k===79?'#cb4742':'#44307c');o(0,-.58,1.1,.12,gold);o(.33,-1.7,.14,.14,white);}
 if(k===83){o(.4*d,-.12,.31,.32,'#b67332');o(.4*d,-.12,.26,.27,'#ebffff');o(.16,-.95,.49,.21,'#784a39');}
}
function extra9(c,k,t){
 if([64,65,66,67,73,80,81].includes(k))[-1,1].forEach(function(d){ell(c,1.18*d,-1.09,.34,.92,coats[k-40],d*(1+.5*Math.sin(t)));});
 if(k===62)line(c,[[-1,-.5],[1,-1.5],[1.6,-1.45]],'#985832',.14);
 if(k===63)line(c,[[0,-2],[1,-1.7],[1.4,-2]],'#bdd564',.09);
 if(k===75||k===69||k===77)ell(c,-1.1,-.83,.41,.9,coats[k-40],-.7+.3*Math.sin(t));
 if(k===79||k===84){line(c,[[1.32,-.1],[.99,-2.62]],'#8f6045',.14);star(c,1,-2.63,.37);}
 if(k===83||k===67){dot(c,.58,-.8,.42,'#e4ad43');star(c,.58,-.8,.3);}
 if(k>=75)for(var j=0;j<4;j++)star(c,1.45*Math.sin(t+j),-j*.92,.17);
}
function pose9(c,k,x,y,r){
 var v=Math.sin(steps7*.026+k),u=Math.max(0,v);
 if([64,65,66,67,78,80,81].includes(k))return -55-v*34;
 if(k===68||k===61)return 1.8*r*u;
 if(k>=70&&k<=72){ell(c,x,y,2*r,4,'#7ec4ef');if(k===72)for(var j=-2;j<=2;j++)dot(c,x+j*4,y-r*4-12*u+j*j,2,'#83deff');}
 if(k===75||k===77)for(j=0;j<5;j++)dot(c,x-j*5,y-v*j,2,k===75?'#ff983a':'#85f6ff');
 if(k===76||k===69)return -u*18;
 return 0;
}
function land9(c,d,x,y,z){if([10,11,12,15,17].includes(d)){if(!stamp9[d]){var cv=document.createElement('canvas');cv.width=320;cv.height=370;drawLand9(cv.getContext('2d'),d,160,346,3);stamp9[d]=cv;}c.drawImage(stamp9[d],x-160*z/3,y-346*z/3,320*z/3,370*z/3);}else drawLand9(c,d,x,y,z);}
function drawLand9(c,d,x,y,z){
 local6(c,x,y,z,function(){
 var n=d-10,base=['#cf4d43','#a05c39','#899dba','#75cdf4','#687c90','#b18fe8','#bf7943','#65b3dc'][n],t=age*.022;
 if(n===4){ell(c,0,-6,44,10,'#86d2eb');for(var i=0;i<18;i++){var f=(t*.35+i/18)%1;dot(c,Math.sin(i*12)*18*f,-6-78*f,2+6*f,'rgba(217,246,255,'+.8*(1-f)+')');}return;}
 if(n===3){for(var j=-3;j<=3;j++){var X=j*11,H=42+36*Math.cos(j*2+t*.18);shapeFill(c,[[X-12,0],[X-8,-H],[X,-H-14],[X+8,-H],[X+12,0]],j%2?base:'#b4f8ff');line(c,[[X,-H-11],[X,0]],'#ffffff99',2);}return;}
 if(n===7){y-=34;c.translate(0,-34+Math.sin(t)*5);ell(c,0,0,53,12,snowWhite);shapeFill(c,[[-39,4],[12,32],[44,4]],'#729ccc');}
 if(n===5){glow(c,0,-31,68,'191,137,255',.5);dot(c,0,-28,36,base);dot(c,11,-39,31,'#334471');star(c,11,-39,17);return;}
 rect6(c,-32,-48,64,48,base);
 for(j=-1;j<2;j++){rect6(c,20*j-6,-36,12,16,'#ffdc8a');glow(c,j*20,-28,17,'255,168,60',.54);}
 rect6(c,-7,-19,14,19,'#593d48');
 for(j=0;j<(n===0?3:1);j++){var l=44-j*8,b=-45-j*18;shapeFill(c,[[-l,b],[0,b-32],[l,b]],'#283c57');line(c,[[-l,b],[0,b-32],[l,b]],snowWhite,5);}
 if(n===0)for(j=-1;j<2;j+=2)ell(c,j*39,-36,6,9,'#fe6c43');
 if(n===2)for(j=-1;j<2;j+=2){rect6(c,33*j-9,-71,18,71,'#a5b1c9');for(var i=-1;i<2;i++)rect6(c,33*j+i*8-3,-79,6,9,snowWhite);}
 if(n===6){c.translate(21,-47);c.rotate(t);dot(c,0,0,18,'#d69c51');for(j=0;j<10;j++){c.rotate(TAU/10);rect6(c,-3,-23,6,8,'#fad798');}dot(c,0,0,9,'#534157');}
 });
}
function district9(c,d,s){
 [0,1,2,3].forEach(function(i){var x=place('home'+i),y=top(floor,x);land9(c,d,x,y,s*(.83+i%2*.23));region('d9'+i,x,y-37*s,30*s,37*s,function(){zoomRoom((d+i)%10,x,y);});});
 if(d===11){var x=w*.51+Math.sin(steps7*.008)*w*.12;mini(c,48,x,top(floor,x)-22,10,false,true);}
}
function sky9(c){
 var h=floor.y,t=age*.012,k=prefs.skyMode,x=w*.83,y=Math.min(74,h*.084),i;
 c.save();
 if(prefs.layer9&&!lite){var a=gaze.active&&prefs.parallax?(gaze.x/w-.5)*24:0;
 for(var j=0;j<2;j++)for(i=0;i<10;i++){var z=w*(i*.12-.04)+a*(j+1),b=h-105+Math.sin(i*4+j)*26+32*j;shapeFill(c,[[z-176,h],[z,b],[z+171,h]],j?'#497caa23':'#739bd021');shapeFill(c,[[z-41,b+26],[z,b],[z+44,b+27],[z+8,b+17]],'#cceeff22');}
 if(prefs.aurora&&gaze.active&&gaze.y<120)glow(c,gaze.x,gaze.y,107,'100,255,204',.13);}
 if(k>0&&k<=3)dot(c,x,y,18,['','#08162b','#bd444a','#64baff'][k]);
 if(k===4||k===8)for(i=0;i<(k===4?2:6);i++){c.beginPath();c.arc(x,y,39+i*(k===4?15:3),0,TAU);c.strokeStyle='hsla('+(178+i*30)+',80%,77%,.45)';c.lineWidth=2;c.stroke();}
 if(k===5||k===10)for(i=0;i<19;i++){var u=(age/160+i*.61)%1,b=h*.39*u,l=w*((i*.73)%1)-u*118;line(c,[[l,b],[l+23,b-31]],'#bfe8ff77',1.5);star(c,l,b,3);}
 if(k===6||k===7||k===14)for(i=0;i<12;i++)ell(c,w*i/11,52+Math.sin(t+i)*23,k===6?4:112,k===6?91:15,k===14?'#feb7b62b':'#cfefff26');
 if(k===9&&age%430<49)line(c,[[80,28],[136,74],[113,70],[172,144]],'#bdcfff94',2);
 if(k===11)for(i=0;i<8;i++)ell(c,w*i/7,h-70+20*Math.sin(t+i),225,43,'#c9dded2c');
 if(k===12||k===13||k===15)for(i=0;i<53;i++)star(c,k===13?w*.48+Math.sin(t*5+i)*i:w*(i*.619%1),h-(k===15?14:1.9*i)+Math.sin(t+i)*6,2+Math.cos(t+i));
 c.restore();
}
function coach9(c,k,i){
 if(k===2&&i){rect6(c,-40,-67,80,16,trainColors[1]);for(var j=-1;j<2;j++)rect6(c,j*25-8,-64,16,10,'#ffce87');}
 if(k===4&&i)pine(c,0,-50,33);if(k===5&&i)prop8(c,9,0,-51,.78);
 if(k===6&&!i)shapeFill(c,[[40,-26],[65,-5],[39,-5]],'#dcefff');
 if(k===7||k===3)for(j=-2;j<3;j++)star(c,16*j,-16,3);
 if(k===8)for(j=-2;j<3;j++)dot(c,16*j,-17,4,['#ffc46a','#75ebd1','#ff8784'][Math.abs(j)]);
}
function fx9(c){
 crashes=crashes.filter(function(o){return o.s.on&&age-o.at<390;});crashes.forEach(function(o){
 var x=o.s.x+o.x,y=top(o.s,x),t=age-o.at,u=Math.min(1,t/80);
 c.save();c.globalAlpha=Math.min(1,(390-t)/75);
 if(o.k===2||o.k===6)for(var i=0;i<24;i++)star(c,x+Math.cos(i*3)*u*85,y-95*Math.sin(Math.PI*u)*(.4+.6*(i%4)/3),4*(1-u));
 if(o.k===3)ell(c,x,y,47*u,10,snowWhite);
 if(o.k===4)for(i=0;i<3;i++)dot(c,x+i*21*u,y-9-28*(1-u),14-i*2,snowWhite);
 if(o.k===5||o.k===7)mini(c,o.k===5?o.hero:60+Math.floor(o.at)%15,x+u*44,y-Math.sin(u*Math.PI)*63,10,false,true);
 if(t>34){ell(c,x-13,y-4,12,8,'#df4a67',-.25);dot(c,x-16,y-12,4,snowWhite);shapeFill(c,[[x+7,y],[x+24,y-12],[x+13,y+1]],'#ff9932');}
 c.restore();});
 var k=prefs.magic;if(!k||!gaze.active)return;
 if(k===5)glow(c,gaze.x,gaze.y,74,'255,216,139',.37);
 brush=brush.filter(function(p){return age-p.t<215;});
 brush.forEach(function(p,i){c.save();c.globalAlpha=.78*(1-(age-p.t)/215);
 if(k===3||k===10)crystal9(c,p.x,p.y,k===10?10:4);
 if(k===4)star(c,p.x,p.y,2+Math.sin(i));
 if(k===7)dot(c,p.x,p.y,5,snowWhite);
 if(k===8&&i%4===0){dot(c,p.x,p.y,4,'#a6cee8');for(var j=-1;j<2;j++)dot(c,p.x+j*4,p.y-6,1.7,'#adceeb');}
 c.restore();});
}
function crystal9(c,x,y,r){for(var j=0;j<6;j++)line(c,[[x,y],[x+r*Math.cos(j*TAU/6),y+r*Math.sin(j*TAU/6)]],'#b2eeff',1.3);}

function port9(c,x,y,s){
 var t=steps7*.01;ell(c,x,y,140*s,13*s,'#438fb3');
 for(var i=0;i<9;i++)ell(c,x+(i*31-124+Math.sin(t+i)*4)*s,y+4*Math.sin(t+i),11*s,2,'#d7f4ff');
 var u=Math.sin(t*.38)*76*s;local6(c,x+u,y,Math.max(.5,s),function(){
 shapeFill(c,[[-37,-15],[42,-15],[27,1],[-29,1]],'#e86b51');rect6(c,-18,-36,31,21,snowWhite);rect6(c,-14,-32,23,11,'#385577');rect6(c,-3,-47,8,11,timber);});
 line(c,[[x-99*s,y],[x-99*s,y-70*s],[x-54*s,y-56*s],[x-54*s,y-29*s+Math.sin(t)*8]],'#dbab62',3);
 mini(c,70,x+104*s,y,8,false,false);
 if(fish9&&age-fish9.t<100){var f=age-fish9.t;c.beginPath();c.ellipse(fish9.x,y,f*.45+1,f*.11+1,0,0,TAU);c.strokeStyle='#e7fcff';c.stroke();ell(c,fish9.x-f*.68,y,7,3,timber);}
 region('pond',x,y,128*s,14*s,function(){fish9={x:mx,t:age};burst(x,y,6,2);});
}
function cabin9(c,x,y,z,f){
 local6(c,x,y,z,function(){
 rect6(c,-31,-6,62,7,'#7c6664');
 for(var j=0;j<Math.min(7,Math.floor(f*10));j++)rect6(c,-29,-12-j*6,58,5,'#ac6150');
 if(f>.7){shapeFill(c,[[-34,-48],[0,-78],[34,-48]],'#365780');line(c,[[-34,-48],[0,-78],[34,-48]],snowWhite,6);rect6(c,-7,-29,14,29,timber);}
 if(f>.86)for(j=-1;j<2;j+=2){rect6(c,j*18-6,-37,12,16,'#ffcb71');glow(c,j*18,-29,18,'255,171,66',.55);}
 });
}
function view9(c){
 var s=sceneSize(),y=floor.y,x,i,t=steps7*.01;
 if(prefs.district===5)port9(c,w*.45,floor.y-11,s);
 if(prefs.railway){
 for(i=0;i<3;i++){var path=[];for(var j=0;j<=40;j++){var X=w*(.26+.60*j/40);path.push([X,rail8(X)-32*i*Math.pow(Math.sin(j*Math.PI/40),2)]);}line(c,path,i===prefs.switch9?'#ffd180':'#7698b6',2);}
 x=w*.26;y=rail8(x)-24;rect6(c,x-2,y,4,26,timber);dot(c,x,y,9,'#285173');text7(c,String(prefs.switch9+1),x,y+4,11);
 if(w>780){for(var n=0;n<3;n++){var pos9=w*(.21+n*.27),yy=rail8(pos9)+switch9(pos9);rect6(c,pos9-1,yy-52,2,52,timber);rect6(c,pos9-30,yy-54,60,14,'#234765');text7(c,['Депо','Перевал','Порт'][n],pos9,yy-43,10);}rect6(c,w*.16,top(floor,w*.16)-55,10,52,'#824d44');ell(c,w*.16+4,top(floor,w*.16)-55,16,10,'#699bb8');}region('turnout',x,y,12,12,function(){prefs.switch9=(prefs.switch9+1)%3;if(party&&!party.i)party.dest9=[0,3,5][prefs.switch9];persist();msg('Путь '+(prefs.switch9+1));});
 }
 if(prefs.forest&&[4,7,10,11].includes(prefs.district)){
 for(i=0;i<4;i++){x=w*(.15+.22*i);y=top(floor,x);rect6(c,x-2,y-54,5,55,'#cfe8f3');for(j=0;j<6;j++)rect6(c,x-2,y-9*j,3,2,'#4e5e79');ell(c,x,y-54,16,11,'#f3fcff');dot(c,x,y-32,3,timber);}
 x=w*.36;y=top(floor,x)-34;rect6(c,x-13,y,26,4,'#bc7a4c');mini(c,66,x,y,6,false,false);region('feeder',x,y,18,14,function(){task9(3);burst(x,y,8,2);});
 mini(c,64,w*(.48+.11*Math.sin(t*.49)),floor.y-45,7,false,true);
 if(prefs.district===7)for(i=0;i<9;i++){x=w*(i+.5)/9;glow(c,x,top(floor,x)-8,17,'126,255,194',.55);}
 }
 prefs.garden.forEach(function(a){var x=a[0]*w;pine(c,x,top(floor,x),s*(12+58*clamp((Date.now()-a[2])/3600000,0,1)));});
 prefs.homes.forEach(function(a){var x=a[0]*w,y=top(floor,x);cabin9(c,x,y,s,1);region('cabin',x,y-28*s,29*s,30*s,function(){zoomRoom(0,x,y);});});
 if(work9){x=w*work9.x;y=top(floor,x);var f=(age-work9.t)/680;cabin9(c,x,y,s,f);
 if(f<.3)vehicle7(c,x-85+f*240,y,'#b76843');else mini(c,f<.86?27:work9.k,x+34,y,10,false,true);}
 if(journey){var u=(age-journey.t)/180;rect6(c,0,0,w,floor.y,'rgba(9,24,51,'+.35*Math.sin(u*Math.PI)+')');text7(c,districts[journey.d],w/2,floor.y-146,17);vehicle7(c,w*u,floor.y-18,'#3893a5');}
 if(prefs.kin&&prefs.walk){x=w*(.37+.17*Math.sin(t*.22));var k=familyKinds[prefs.family];for(i=0;i<3;i++){var b=x-i*23+4*Math.sin(t+i);var yy=top(floor,b)-(i?Math.max(0,Math.sin(t*2+i))*7:0);if(prefs.family===6){var rr=i?5:9;ell(c,b,yy-rr,rr*1.6,rr,'#ffde72');dot(c,b+rr,yy-rr*2.15,rr*.87,'#ffed91');dot(c,b+rr*1.25,yy-rr*2.28,rr*.15,timber);ell(c,b+rr*1.87,yy-rr*1.94,rr*.55,rr*.23,'#f08336');}else mini(c,k,b,yy,i?6:11,Math.cos(t*.22)<0,true);}}
 if(prefs.kin){var a=balls.filter(function(b){return b.surf&&b.above&&b.look;});a.forEach(function(o,i){var h=a[i+1];if(h&&o.look.kind===h.look.kind&&Math.abs(h.x-o.x)<190){var x=(o.x+h.x)/2;mini(c,o.look.kind,x,top(floor,x),7,false,false);}});}
 if(prefs.network9)devices.filter(function(d){return d.online;}).slice(0,12).forEach(function(v,i){
 var d=v.d,x=clamp(place('home'+d[2])+Math.sin(t*.22+i)*42+(d[4]-1)*12,20,w-20),y=top(floor,x);
 mini(c,d[0],x,y,8,false,true);rect6(c,x-7,y-14,15,3,colors[d[3]][1]);if(d[1]&&gaze.active&&Math.abs(x-gaze.x)<25)text7(c,d[1],x,y-37,10);
 });
 if(arrival>age&&prefs.pet>=0)text7(c,'С возвращением!',w/2,floor.y-122,14);
 if(prefs.life&&prefs.walk&&prefs.people&&w>700&&wx!==2){
 var hour=clockNow.getHours();if(hour>=6&&hour<22){var k=hour<9?29:hour<12?11:hour<15?5:hour<18?55:30;x=w*(.75+.055*Math.sin(t*.15));if(k===5)x=place('pond')+55;mini(c,k,x,top(floor,x),9,false,k!==5);if(k===11)rect6(c,x+4,top(floor,x)-11,11,7,'#ffdd8f');}}
}
function event9(c,p){
 var k=p.i-44,t=p.t/430,x=(w+245)*t-45,y=floor.y-10,i,b,a,s=clamp(sceneSize(),.55,1);
 c.save();c.globalAlpha=clamp(Math.min(t,1-t)*10,0,1);
 if([0,8,21,23,24].includes(k)){
 for(i=0;i<(k===23?1:42);i++){a=w*((i*.618+.5)%1);b=k===8?y-41+Math.sin(i+age*.04)*34:k===0?y*(1-t*(.44+i%5*.1)):t*y;
 glow(c,a,b,18,k===8?'173,255,125':'255,198,100',.63);if(!k)rect6(c,a-5,b-9,11,17,'#98eaff');else if(k===23)crystal9(c,a,b,24);else star(c,a,b,k===8?2:5);}
 }else if(k===1||k===7){for(i=0;i<(k===7?1:4);i++){a=x-i*130;b=150+Math.sin(t*9+i)*26;if(k===7)land9(c,17,w*.5,b+113,2);else{ell(c,a,b,52,19,'#9ccce4');rect6(c,a-16,b+15,29,12,'#bb7247');}}}
 else if(k===3){for(i=0;i<68;i++){var v=(age*.018+i/68)%1;dot(c,w*.5+Math.sin(i*28)*v*100,y-224*v,3+v*4,snowWhite);}}
 else if(k===13)pine(c,w*.5,y,Math.min(220,450*t));
 else if(k===14){train(c,{t:t*600,type:1,variant:8});mini(c,84,x,y-60,13,false,false);}
 else if(k===20)port9(c,w*.46,y,s);
 else if(k===16){rect6(c,w*.5-25,y-77,50,78,timber);glow(c,w*.5,y-37,73,'95,255,220',.7);rect6(c,w*.5-22,y-73,44*t,72,'#93ffda');mini(c,79,w*.5,y,13,false,false);}
 else if(k===17){dot(c,x,y-17,20,snowWhite);mini(c,4,x-58,y,12,false,true);}
 else if(k===4||k===15){mini(c,k===4?80:81,x,135+Math.sin(t*9)*30,33,false,true);for(i=0;i<21;i++)star(c,x-i*7,135+Math.sin(t*9+i*.1)*30,3);}
 else if(k===19){mini(c,84,w/2,y,23,false,false);mini(c,t<.5?4:45,w/2+65,y-55*Math.sin(t*Math.PI),12,false,false);star(c,w/2+50,y-63,13);}
 else if(k===2){vehicle7(c,x,y,'#dd9c47');mini(c,17,x,y-23,14,false,false);mini(c,31,x+44,y,14,false,true);}
 else for(i=0;i<5;i++){a=[10,11,12,18,22].includes(k)?w*.5+(i-2)*43:x-41*i;if(a<0||a>w)continue;
 b=k===9?91+Math.abs(i-2)*25:top(floor,a);
 var hero=({5:79,6:54,9:66,10:i%2,11:57,12:60+i,18:6+i,22:59})[k];
 if(k===10){if(i>1)continue;a=w*.5+(i-.5)*38;text7(c,'♥',w/2,y-74,23);}
 if(k===12)rect6(c,a-20,b-3,40,5,'#ce5068');
 if(k===6){skier(c,hero,a,12);continue;}
 mini(c,hero,a,b-(k===22?Math.abs(Math.sin(age*.055+i))*16:k===18?(1-t)*-20:0),k===11?11+i:12,false,true);}
 c.restore();
}


function town7(c){
 var s=sceneSize(),d=prefs.district;
if(d>=10&&!editing)district9(c,d,s);else if(d>=4&&!editing)quarter8(c,d,s);
 if(prefs.path.length>1){var path=prefs.path.map(function(p){return [p[0]*w,floor.y+p[1]];});line(c,path,'#55769977',9);line(c,path,'#c7e1fb',5);}
 function draw(o){
 if(o.hide)return;
 var src=o.src,i=+src.slice(-1),x=o.copy?o.x*w:place(src),y=top(floor,x),a=(o.a||0)*Math.PI/180,z=o.s||1,m=o.m||1;
 if(!editing&&d&&src.startsWith('home')&&!o.copy)return;
 transform7={src:src,x:x,y:y,s:z,a:a,m:m,offset:o.y||0,colors:o.colors};
 c.save();c.translate(x,y+(o.y||0));c.rotate(a);c.scale(m*z,z);c.translate(-x,-y);
 if(src.startsWith('home'))house(c,i,s*[1,.83,.94,1.03,.82][i]);
 else if(src==='tower'||src==='mill')landmark(c,src,s*(src==='mill' ? .82:1));
 else if(src==='bridge')village(c);
 else if(src.startsWith('tree'))decoration(c,i,s);
 else if(src.startsWith('lamp'))lamp7(c,i,s);
 c.restore();transform7=null;
 }
 Object.keys(initialLayout).forEach(function(k){
 if(k==='pond'||(k.startsWith('home')?+k.slice(-1)>=prefs.count:/^(tree|lamp)/.test(k)?!prefs.decor:!prefs[k]))return;
 draw(prefs.objects.find(function(o){return o.src===k&&!o.copy;})||{src:k});
 });
 prefs.objects.filter(function(o){return o.copy;}).forEach(draw);
 if(d>0&&d<4&&!editing)[[],[0,1,2,9],[3,4,6,8],[5,7,8,9]][d].forEach(function(k,i){building7(c,k,place('home'+i),Math.max(s,.44));});
 if(prefs.decor&&!d){local6(c,w*.175,top(floor,w*.175),s,function(){rect6(c,-7,-19,3,19,timber);rect6(c,-14,-25,15,10,'#c74442');rect6(c,-12,-23,10,2,snowWhite);});var bx=w*.865,by=top(floor,bx);local6(c,bx,by,s,function(){rect6(c,-12,-16,24,7,'#ad693e');rect6(c,-14,-8,28,4,'#96543c');rect6(c,-10,-6,3,8,timber);rect6(c,7,-6,3,8,timber);rect6(c,-12,-18,24,2,snowWhite);});}if(prefs.train&&w>630){
 var x=w*.46,y=top(floor,x)-77*s;
 rect6(c,x-1,y,2,80*s,'#7d604e');rect6(c,x-29,y-10,58,18,'#17486a');rect6(c,x-29,y-12,58,3,snowWhite);text7(c,'Станция',x,y+3,10);
 region('station',x,y,30,12,function(){var m=mounts.find(function(m){return m.row.isConnected;});if(!m){var host=document.createElement('div');host.style.display='contents';document.body.appendChild(host);m=addGallery(host);m.temp=true;m.row.style.display='contents';Array.from(m.row.children).forEach(function(n){if(n.tagName!=='DIALOG')n.style.display='none';});mounts.push(m);}m.station();});
 }
 if(!editing&&w>=540)[-1,1].forEach(function(dir){
 var x=dir<0?17:w-17,y=floor.y-88;
 dot(c,x,y,12,'#102d48c9');line(c,[[x-2*dir,y-5],[x+3*dir,y],[x-2*dir,y+5]],'#bfeaff',2);
 region('district',x,y,14,14,function(){prefs.district=(d+dir+18)%18;task9(6);persist();msg(districts[prefs.district]);},'round');
 });
}
function building7(c,k,x,s){
 var y=top(floor,x)+3,t=steps7/600%1,b=age*.037;
 local6(c,x,y,s,function(){
 function box(a,b,w,h,col){rect6(c,a,b,w,h,col);}
 var lamp=k===0&&clockNow.getHours()<6?'#47618a':'#ffd691';
 if(k<4||k===9){
 var wall=['#ad674d','#3c6b97','#a64966','#5364a2'][k]||'#b13c46';
 box(-39,-48,78,48,wall);box(-41,-49,82,5,snowWhite);
 if(k===3){dot(c,0,-49,29,'#80a1c8');c.save();c.translate(0,-62);c.rotate(-.8+.4*Math.sin(b*.22));box(0,-5,44,10,'#45567a');box(40,-8,6,16,'#a2edff');c.restore();}
 else{shapeFill(c,[[-45,-50],[-20,-72],[20,-72],[45,-50]],'#5a3951');line(c,[[-45,-50],[-20,-72],[20,-72],[45,-50]],snowWhite,6);}
 box(-31,-31,39,26,lamp);box(15,-32,15,32,timber);
 if(k===0)for(var j=0;j<3;j++){ell(c,-24+j*12,-13,5,8,'#c06d2f',.55);line(c,[[-27+j*12,-16],[-22+j*12,-14]],'#ffe0a2',2);}
 if(k===1){box(-26,-25,28,16,'white');line(c,[[-26,-24],[-12,-14],[2,-24]],wall,2);}
 if(k===2)for(j=0;j<5;j++)dot(c,-12+9*Math.sin(b+j*1.257),-18+9*Math.cos(b+j*1.257),4,['#4281cb','#f25165','#3ca98a'][j%3]);
 if(k===9){box(-31,-33,45,33,timber);vehicle7(c,-12+50*Math.pow(Math.sin(b*.22),4),-2,'#ee4648',true);}
 if(w>650)text7(c,buildings[k],0,-36,10);
 }else if(k===4){
 glow(c,0,-39,65,'86,225,255',.5);
 for(var j=-1;j<2;j++){var h=j?54:80;box(j*29-15,-h,30,h,j?'#68bbdc':'#83d8f4');shapeFill(c,[[j*29-19,-h],[j*29,-h-29],[j*29+19,-h]],'#d4fbff');box(j*29-4,-h+8,8,14,'#f9ffff');}
 }else if(k===5){
 line(c,[[-62,-69],[62,-98]],'#a2bfdb',2);
 [-1,1].forEach(function(d){box(d*59-2,d<0?-69:-98,4,d<0?69:98,'#8da0ba');});
 var dx=54*Math.sin(t*TAU),dy=-84-dx*.23;box(dx-1,dy,2,10,timber);box(dx-14,dy+9,28,21,'#e5575f');box(dx-11,dy+12,22,10,lamp);
 }else if(k===6){
 ell(c,0,-7,44,10,'#93cefa');for(j=0;j<9;j++){var f=(b*.27+j/9)%1;star(c,(j-4)*10*f,-7-148*f*(1-f),4);}
 }else if(k===7){
 shapeFill(c,[[-58,0],[-58,-54],[52,0]],'#9ac4ea');line(c,[[-58,-54],[52,0]],snowWhite,6);mini(c,9,-50+100*t,-52+47*t,8,false,false);
 }else{
 glow(c,0,-15,56,'255,146,52',.57);for(j=-1;j<=1;j++)ell(c,8*j,-12,7,16+6*Math.sin(b*3+j),'#ff923f',.27*j);ell(c,0,-9,8,14,'#fff093');box(-22,-5,44,6,timber);
 }
 });
 if(prefs.walk&&((k===0&&clockNow.getHours()>=6&&clockNow.getHours()<12)||k===1||k===8)){
 mini(c,k===1?11:30,x+(k===8?32:52-30*Math.sin(t*Math.PI))*s,y,9*s,true,true);
 if(k===8&&storm>.16)mini(c,32,x-30*s,y,10*s,false,false);
 }
 region('building'+k,x,y-28*s,38*s,32*s,function(){msg(buildings[k]);leaveHome(x,[29,11,14,35,39,33,37,9,30,21][k]);if(k===6)burst(x,y-24,25,5);if(k===3)showEvent(2);});
}
function vehicle7(c,x,y,col,truck){
 local6(c,x,y,1,function(){rect6(c,-21,-15,42,12,col);rect6(c,-11,-23,22,10,col);rect6(c,-8,-21,16,7,'#c6f3ff');if(truck){line(c,[[-23,-15],[12,-28]],'#ffffff',3);dot(c,9,-25,3,age%30<15?'#54baff':'#ffce99');}[-12,12].forEach(function(x){dot(c,x,-4,5,timber);dot(c,x,-4,2,'#bdd6eb');});});
}
function crossing7(c,p){
 var s=clamp(w/920,.5,1),y=floor.y-7,x=w*.61,u=p.t/600;
 rect6(c,x,y-60,4,60,timber);dot(c,x+2,y-54,7,p.stop?'#5eff9d':'#fa5d63');line(c,[[x,y-30],[x-38,y-30-25*Math.abs(u-.5)]],'#f56563',4);
 ell(c,w,y,43*s,72*s,'#506487');ell(c,w,y,34*s,62*s,'#1c344f');
 if(prefs.walk&&p.t<380){var a=clamp((p.t-248)/26,0,1);mini(c,29,w*.46-36+a*36,y-14*a,8,!p.stop,false);if(p.stop)mini(c,11,w*.46+12+44*(p.t-274)/106,y,9,false,true);}
}
function life7(c){
 var s=sceneSize(),r=clamp(11*s,7,12),x,y;
 if(prefs.react){
 if(prefs.clients7&&steps7-taxi<1000){x=w*(steps7-taxi)/1000;vehicle7(c,x,top(floor,x),'#ffb934');}
 if(prefs.temp7&&hot){x=w*.69;y=top(floor,x);mini(c,0,x,y,r*(.83+.14*Math.sin(age*.018)),false,false);ell(c,x+14,y-19,7,10,'#93e7fb',Math.sin(age*.12));}
 if(prefs.link7&&net.on!=null&&prefs.tower){x=place('tower');y=top(floor,x)-96*s;dot(c,x,y,4,net.on?'#43e99f':'#fc5964');if(flash>age)star(c,x,y,9);}
 if(medal&&prefs.time7)star(c,place('home0'),top(floor,place('home0'))-80*s,8);
 }
 if(prefs.stories&&prefs.walk&&population7()&&w>640){
 var part=Math.floor(steps7/490+3)%6,t=steps7/490%1;x=w*.58;y=top(floor,x);
 if(t<.78){
 c.save();c.globalAlpha=Math.min(1,t*13,(.78-t)*13);
 if(part===0){x+=100*t;mini(c,8,x-35,y,r,false,true);mini(c,4,x,y,r*.84,false,true);}
 if(part===1&&prefs.pond){x=place('pond');mini(c,9,x+42*Math.sin(walk7*.013+2),top(floor,x),r,true,true);}
 if(part===2){mini(c,11,x-42+50*Math.sin(4*t),y,r,false,true);dot(c,x+12-47*Math.max(0,2*t-.7),y-6,6,snowWhite);}
 if(part===3){mini(c,5,x-23,y,r,false,false);mini(c,6,x+23,y,r,true,false);ell(c,x-18+t*48,y-12,8,4,'#47bbdc');}
 if(part===4){mini(c,1,x-28,y,r,false,false);mini(c,3,x+28,y,r,true,false);mini(c,0,x,y,Math.max(.5,r*t),true,false);}
 if(part===5){mini(c,14,x-22,y,r,false,true);c.translate(x,y);c.rotate(Math.max(0,1.4-t*3));mini(c,4,10,0,r,true,false);}
 c.restore();}
 }
 if(prefs.pet>=0&&!petMode){
 var a=buddy||(buddy={x:w*.31,y:floor.y-12,born:age}),quiet=age-lastTouch>1200,roof=surfaces.find(function(o){return o!==floor&&o.y>70&&o.y<floor.y-90;}),hide=storm>.45,call=age-call7<520;
 x=hide?place('home0'):call?w*.5:quiet&&roof?roof.x+roof.w*.7:prefs.follow&&gaze.active?gaze.x+25:w*(.5+.24*Math.sin(walk7*.002));
 if(quiet&&!hide&&!call&&!roof)x=place(['home0','pond','tower','mill','tree2'][prefs.spot9]);if(petOrder9&&age-petOrder9.t<740)x=place(['tree0','home0','home1','tree2','home2'][petOrder9.i]);a.x=approach(a.x,clamp(x,16,w-16),increment7*2);
 y=quiet&&roof&&!hide&&!call&&Math.abs(a.x-x)<40?top(roof,a.x)+Math.max(0,Math.sin(age*.018))*r:top(floor,a.x);
 if(petOrder9&&age-petOrder9.t<740){if(petOrder9.i===2)y-=71*s;if(petOrder9.i===3)mini(c,0,a.x+23,y,7,false,false);}
a.y=approach(a.y,y,increment7*3);
 if(age-a.born<140||call&&age-call7<75)happy.buddy=age+10;if(party&&party.i===0&&party.t>165&&party.t<420&&Math.abs(a.x-((w+450)*party.t/600-146))<44){a.train=true;}if(a.train&&party&&party.i===0&&party.t<445){a.x=clamp((w+450)*party.t/600-146,15,w-15);a.y=floor.y-57;}else a.train=false;
 mini(c,prefs.pet,a.x,a.y,r*1.12,x<a.x,!quiet,'buddy');
 glow(c,a.x-14,a.y-13,17,'255,174,70',.68);dot(c,a.x-14,a.y-13,3,'#ffde8a');
 if(quiet||call||age-a.born<220)text7(c,quiet?'z Z':prefs.nick||names[prefs.pet],a.x,a.y-4*r,12);
 petX=a.x;petY=a.y;if(age-a.born>2800&&prefs.gifts){a.born=age;gift();}
 }
}


function village(c){
			var s=sceneSize();
			if(prefs.bridge){
				var x=place('bridge'),y=top(floor,x)-2;
				local6(c,x,y,s,function(){
					ell(c,0,0,47,8,'#75bde6');for(var j=-4;j<=4;j++){var a=j*9,b=-10+Math.abs(j)*2;rect6(c,a-4,b,9,6,'#a06441');rect6(c,a-4,b,9,2,snowWhite);if(j%2===0)rect6(c,a-1,b-12,3,15,'#875540');}
					line(c,[[-36,-14],[0,-22],[36,-14]],'#e4c49c',2);
				});region('bridge',x,y-8*s,38*s,12*s,function(){leaveHome(x,9);});
			}
			}
function sceneSize(){return Math.min(w/1150,1,viewH()/620)*prefs.size/100;}
		function decoration(c,i,s){
			var id='tree'+i,x=place(id),y=top(floor,x)+4,scale=s*(i===2?1.26:.88);
			if(shaking[id]>age)x+=4*Math.sin(age*.84);
			local6(c,x,y,scale,function(){
	stamp(c,'pine',-27,-70,54,76,function(g){pine(g,0,0,63);});
});
			if(i===2){
				star(c,x,y-66*scale,6*scale);
				for(var j=0;j<12;j++)dot(c,x+Math.sin(j*2.7)*(6+j)*scale,y-(52-j*3.6)*scale,1.8*scale,prefs.inventory.indexOf(2)>=0?'#ffe477':['#fa636b','#ffc871','#86fcdd'][j%3]);
			}
			region(id,x,y-28*scale,16*scale,27*scale,function(){shaking[id]=age+35;burst(x,y-38*scale,16,3);});
			}function lamp7(c,i,s){var lid='lamp'+i,lx=place(lid),ly=top(floor,lx),color=personalLamp[lid]==null?prefs.lamp:personalLamp[lid];
			var power=prefs.react&&prefs.link7&&net.on===0 ? .37+.32*Math.sin(age*.1):.73;
			local6(c,lx,ly,s,function(){
				rect6(c,-1.7,-36,3.4,39,'#54657b');glow(c,0,-37,25,['255,172,78','117,207,255','255,127,178','118,255,209'][color],power);
				rect6(c,-3,-42,6,10,lamps[color]);rect6(c,-5,-43,10,2,snowWhite);
			});
			region(lid,lx,ly-34*s,7*s,10*s,function(){personalLamp[lid]=(color+1)%4;});
		}
		function daylight(){
			var t=clockNow.getHours()+clockNow.getMinutes()/60;
			var keys=[[0,0],[5.5,0],[6.5,1],[8.5,1],[9.5,2],[15.5,2],[16.5,3],[18.5,3],[19.5,4],[22.5,4],[23.5,0],[24,0]];
			var palette=[[8,17,36,22,48,80],[55,96,152,239,151,154],[50,132,195,169,221,248],[91,61,153,242,130,86],[23,40,97,77,69,143]];
			var i=1;while(keys[i][0]<t)i++;
			var a=keys[i-1],b=keys[i],u=(t-a[0])/(b[0]-a[0]);
			var from=prefs.day===1?a[1]:Math.max(0,prefs.day-1),to=prefs.day===1?b[1]:from;
			var rgb=palette[from].map(function(v,j){return Math.round(v+(palette[to][j]-v)*u);});
			tone=(from?1:0)*(1-u)+(to?1:0)*u;
			fadeSky(rgb);
}
function face8(k,d,o,p,ink,white){
 var col=coats[k-40],gold='#ffd379',pink='#ffafb4';
 if([40,41,42,44,45,51,52,54,59].includes(k)){o(.73*d,-.73,k===51 ? .44:.26,k===51 ? .43:.27,col);o(.73*d,-.74,k===51 ? .31:.14,k===51 ? .28:.15,pink);}
 if([43,45,46,47,53,54,55,58].includes(k)){p([[.17*d,-.67],[.8*d,-1.34],[.94*d,-.36]],col);o(.69*d,-.84,.113,.23,k===55?'#4fa693':pink,d*.25);}
 if([41,43,45,52,53].includes(k))o(.44*d,-.09,.38,.32,k===52?'#273452':'#fff3d8',d*.34);
 if([40,42,46,54].includes(k))o(.25*d,.22,.46,.39,k===40?'#956346':'#fff6dc');
 if(k===40){o(0,-1.04,.36,.32,'#ff912a');o(.17,-1.35,.17,.08,'#67b172',-.36);}
 if([41,53].includes(k))o(.21*d,-.69,.06,.24,'#78483f',d*.27);
 if(k===44||k===59){p([[.33*d,-.71],[.5*d,-1.63],[.66*d,-1.19],[1.1*d,-1.47],[.77*d,-.87]],k===59?gold:'#805644');if(k===59)o(0,-.7,.14,.14,'#fff3a7');}
 if(k===47)o(.43*d,-1.01,.16,.53,'#79645f',d*.27);
 if(k===48||k===49||k===50){o(.35*d,-.02,.47,.59,white);p([[0,.29],[d*.25,.12],[0,-.01]],'#ffa138');}
 if(k===55){o(d*.38,-.88,.5,.28,'#288166',d*.46);o(d*.31,-.85,.1,.1,'#e8445b');}
 if(k===56||k===58)for(var j=0;j<4;j++)o(d*(.42+.2*j),-.77+.19*j,.24,.55,k===56?'#5cdbc8':'#cdf0ff',d*(.45+j*.24));
 if(k===57)p([[0,-.85],[.46*d,-1.4],[.88*d,-.7],[.66*d,-.23]],'#cffaff');
}
function extra8(c,k,t){
 if(k===41||k===45||k===52||k===54)for(var i=0;i<5;i++)dot(c,-.9-i*.17,-.6-i*.2+Math.sin(t)*.12,.36,i%2?'#ffdebc':coats[k-40]);
 if(k===49||k===50||k===56||k===58)[-1,1].forEach(function(d){ell(c,d*1.23,-1.3,.38,.98,coats[k-40],d*(1+.45*Math.sin(t)));});
 if(k===46)line(c,[[.13,-1.94],[.92,-1.8],[1.42,-2.16+.2*Math.cos(t)]],'#258855',.13);
 if(k===41)ell(c,.58,-.87+.51*Math.sin(t),.27,.41,'#a86634');
 if(k===55){line(c,[[1.27,0],[1.27,-2.6]],'#874d32',.16);pine(c,1.27,-2.11,1.46);}
 if(k>=56)for(var j=0;j<6;j++)star(c,Math.sin(j+t)*1.42,-j*.54,.2);
}
function pose8(c,k,x,y,r){
 var v=Math.sin(steps7*.033+k),u=Math.max(0,v);
 if(k===55){var q=steps7%240/240;pine(c,x-24,y,12+q*26);}if(k===57)for(var j=0;j<4;j++)rect6(c,x-12+j*6,y-6-Math.abs(Math.sin(steps7*.026+j))*26,5,5,'#bdfaff');
if(k===40||k===42||k===50){ell(c,x,y,2*r,.47*r,'#77cdee');if(k===40)for(var j=0;j<3;j++)dot(c,x+j*6,y-23-u*14-j*4,4,'#e4faff77');}
 if(k===43&&v>.25)text7(c,'А-у-у',x,y-r*4,10);
 if(k===44||k===54||k===59)for(var i=0;i<5;i++)star(c,x-i*5,y-i*r*.53+v*5,1.9);
 if(k===47||k===53)return -60*u;
 if(k===49||k===56||k===58)return -55-26*v;
 if(k===51)return u*r*1.8;
 if(k===52||k===54)return -u*13;
 return 0;
}
function prop8(c,k,x,y,s){
 local6(c,x,y,s,function(){
 if(k===0){for(var i=-3;i<=3;i++)rect6(c,i*8,-23,6,24,'#b67351');rect6(c,-27,-14,57,4,'#704339');rect6(c,-27,-24,57,3,snowWhite);}
 if(k===1){rect6(c,-18,-17,36,13,'#b26642');rect6(c,-18,-20,36,4,snowWhite);[-1,1].forEach(function(d){rect6(c,14*d,-6,3,7,timber);});}
 if(k===2){rect6(c,-2,-45,4,45,'#607798');glow(c,0,-45,27,'255,171,66',.8);rect6(c,-5,-51,10,13,'#ffdd9b');}
 if(k===3){ell(c,0,0,49,10,'#7db8dd');ell(c,0,-1,42,7,'#aadcf4');}
 if(k===4)for(i=-6;i<=6;i++){rect6(c,i*7,-14+Math.abs(i)*2,7,9,'#a56443');rect6(c,i*7,-16+Math.abs(i)*2,7,3,snowWhite);}
 if(k>=5&&k<=7){c.save();c.scale(k===6 ? .75:1,1);pine(c,0,0,k===6?92:71);if(k===7)for(i=0;i<12;i++)dot(c,Math.sin(i*2.7)*(6+i),-57+i*4,2,'#44e9ff');c.restore();}
 if(k===8){c.strokeStyle='#8fdfff';c.lineWidth=8;c.beginPath();c.arc(0,0,32,Math.PI,TAU);c.stroke();star(c,0,-34,6);}
 if(k===9){rect6(c,-15,-19,30,19,'#9b5b39');rect6(c,-16,-15,32,4,'#faca64');rect6(c,-3,-12,6,7,'#ffe789');}
 });
}
function venue8(c,i,x,y,s,live){
 var col=['#9c5361','#407d91','#8c637d','#407865','#905548','#6c6798'][i%6],lit=lamps[prefs.lamp],hover=live&&gaze.active&&Math.abs(gaze.x-x)<39*s&&Math.abs(gaze.y-y+34*s)<37*s;
 local6(c,x,y,s,function(){
 if(hover)glow(c,0,-31,68,'255,191,87',.42);
 if(i===8){ell(c,0,-4,45,13,'#80cadd');for(var j=0;j<4;j++)dot(c,-18+j*10,-19-(age*.32+j*13)%43,7,'#edffff44');mini(c,40,0,-6,10,false,false);return;}

 rect6(c,-36,-49,72,49,col);rect6(c,-35,-5,70,6,'#543f4d');
 shapeFill(c,[[-43,-44],[-11,-77],[10,-77],[43,-44]],i===11?'#e75262':'#293e66');
 line(c,[[-43,-44],[-11,-77],[10,-77],[43,-44]],snowWhite,6);
 for(var j=-1;j<2;j++){rect6(c,j*22-8,-32,16,j?21:32,'#253452');rect6(c,j*22-6,-30,12,16,lit);glow(c,j*22,-21,14,'255,183,74',.37);rect6(c,j*22-1,-31,2,18,'#8e5c4d');}
 if(i===11||i===1||i===0)for(j=0;j<10;j++)rect6(c,-39+j*8,-44,8,8,j%2?'#ef5b62':'#fff2e4');
 if(i===9){for(j=-1;j<=1;j+=2){rect6(c,j*35-9,-74,18,74,'#78b3dc');shapeFill(c,[[j*35-13,-74],[j*35,-102],[j*35+13,-74]],'#d2f3ff');}if(activity&&activity.i===9)rect6(c,-9,-23,18,23,'#ffbd77');}
 if(i===7){dot(c,0,-71,18,'#99a9d8');line(c,[[0,-78],[29,-94+Math.sin(age*.012)*7]],'#526793',8);}
 if(i===3)pine(c,-24,1,55);
 if(i===10)for(j=0;j<4;j++)dot(c,-33+9*j,-6,6,'#eab16d');
 if(i===6)rect6(c,22,-19,14,16,'#e64348');
 if(s>.66)text7(c,venues[i],0,-49,9);
 });
 if(!live)return;
 if(hover)text7(c,venues[i],x,y-s*106,12);
 region('venue'+i,x,y-34*s,37*s,38*s,function(){
 activity={i:i,x:x/w,t:age};msg(venues[i]);if(i===1||i===3)jump8(14);else if(i===4)jump8(8);else if(i===5)jump8(7);else if(i===7)jump8(5);else if(i===6){msg('Письмо с Севера · вас ждёт подарок');prefs.wallet+=3;persist();}else if(i===11)showEvent(26);else leaveHome(x,[29,11,null,55,9,54,11,35,40,17,27,48][i]);
 });
}
var sets8=[[10,5,8,3],[6,2,0,1],[11,1,3,0],[7,8,5,10],[9,0,2,6],[4,7,2,8]];
function quarter8(c,d,s){
 var set=sets8[d-4];
 if(d===4||d===7)for(var i=0;i<13;i++){var x=(i+.25)*w/13;prop8(c,d===7?7:5+i%2,x,top(floor,x),s*(1+.41*Math.sin(i*5)));if(d===7)glow(c,x,floor.y-64,28,'87,255,194',.28);}
 if(d===5){x=w*.565;var y=top(floor,x);rect6(c,x-10,y-89,20,90,'#da6662');rect6(c,x-11,y-64,22,22,snowWhite);glow(c,x,y-92,45,'255,217,129',.68);dot(c,x,y-91,7,'#ffde7a');shapeFill(c,[[x,y-93],[x+121*Math.sin(age*.012),y-121],[x+121*Math.sin(age*.012),y-90]],'#ffeeb12e');}
 if(d===9){x=w*.58;ell(c,x,top(floor,x),43,36,'#aaceec');rect6(c,x-9,top(floor,x)-22,18,22,'#385879');}
 set.forEach(function(k,i){var x=place('home'+i);venue8(c,k,x,top(floor,x)+2,Math.max(.43,s),true);});
}
function atmos8(c){
 var q=quality8(),h=viewH(),t=age*.002,i,x,y;
 c.save();c.globalAlpha=prefs.skyPower/100;
 if(prefs.sky7&&q){
 for(i=0;i<115;i++){x=((i*.618)%1)*w;y=31+Math.sin(x/w*4+t*.04)*32+(i*19%89);dot(c,x,y,.3+i%5*.19,'#d7f0ff66');}
 for(i=0;i<6;i++){x=w*(.1+i*.155);var g=c.createLinearGradient(0,0,0,166);g.addColorStop(0,'#87dfff11');g.addColorStop(1,'#73ffe600');rect6(c,x,0,3+i%4*2,167,g);}
 x=w*.83;y=Math.min(74,floor.y*.084);c.strokeStyle='#d6ecff50';c.lineWidth=1;c.beginPath();c.arc(x,y,34,0,TAU);c.stroke();
 if(prefs.village)for(i=0;i<14;i++){x=w*(.02+i*.074);y=top(floor,x)-17-i%4*4;rect6(c,x-9,y,18,22,'#24365c');shapeFill(c,[[x-13,y],[x,y-10],[x+13,y]],'#9bb5d6');dot(c,x-3,y+6,2,'#ffd397');dot(c,x+3,y+6,2,'#ffd397');}
 }

	c.save();
	if(weights[9]){c.globalAlpha=weights[9];glow(c,w*.83,Math.min(74,floor.y*.084),155,'255,187,78',.75);}
	if(weights[8]){c.globalAlpha=weights[8];rect6(c,0,0,w,h,'#10194c44');}
	if(weights[5]+weights[2]){
		c.globalAlpha=(weights[5]+weights[2])*prefs.fogPower/100;
		for(i=0;i<12;i++)ell(c,(age*.23+i*167)%(w+350)-175,h-52-i%4*18,202,26,'#d7f2ff2e');
	}
	if(weights[7]){
		c.globalAlpha=weights[7];
		for(i=0;i<85;i++){x=w*(i*.731%1);y=(age*6+i*157)%h;line(c,[[x,y],[x-3,y+12]],'#bfeaff99',1);}
	}
	if(weights[6]){
		c.globalAlpha=weights[6];
		for(i=0;i<6;i++){x=(i+.5)*w/6;ell(c,x,top(floor,x)-1,37,5,'#8ebada');}
	}
	c.restore();

if(gaze.active&&prefs.whirl&&q)for(i=0;i<5;i++){var a=t*3+i*1.257;star(c,gaze.x+Math.sin(a)*17,gaze.y+Math.cos(a)*15,1.5);}
 c.restore();
}


function travel8(c){
 if(!car)return;var u=clamp((steps7-car.start)/car.duration,0,1),k=car.k,x=u*(w+150)-75,y=top(floor,x),a=prefs.road;
 if(a.length>1&&k<9){var z=u*(a.length-1),i=Math.min(a.length-2,Math.floor(z)),p=a[i],q=a[i+1];x=w*(p[0]+(q[0]-p[0])*(z-i));y=floor.y+p[1]+(q[1]-p[1])*(z-i);}
 if(k>=9)y=viewH()*.18+Math.sin(u*11)*17;
 local6(c,x,y,Math.max(.7,sceneSize()),function(){
 if(car.air){shapeFill(c,[[-45,-13],[45,-4],[0,6],[-19,27],[-9,2]],'#d2efff');rect6(c,-10,-14,22,14,'#de465b');line(c,[[-10,-14],[1,-6],[12,-14]],snowWhite,2);return;}
 if(k<=3){for(var j=0;j<(k===1?3:1);j++){var l=-45-j*94;rect6(c,l,-42,91,36,['','#7ebadd','#df4656','#2c977b'][k]);rect6(c,l,-44,90,5,snowWhite);for(var n=0;n<5;n++)rect6(c,l+5+n*17,-34,13,16,'#ffde8a');[-1,1].forEach(function(d){dot(c,l+44+d*28,-6,6,timber);});}if(k===2)line(c,[[-10,-44],[0,-58],[18,-44]],'#8bb0cc',3);}
 else if(k<8){vehicle7(c,0,0,k===5?'#ff8b38':k===6?'#5ea975':'#bf4554',false);
 if(k===4){rect6(c,-21,-28,20,16,'#fff');line(c,[[-21,-28],[-11,-20],[-1,-28]],'#b24a55',2);}
 if(k===5){line(c,[[18,-6],[31,-3],[31,-18]],'#9ac3e0',6);if(x>0&&x<w&&increment7)dig(floor,x+28,y,10);for(n=0;n<18;n++)dot(c,32+n*2,-4-32*Math.sin((age*.08+n*.22)%Math.PI),2,snowWhite);}
 if(k===6){rect6(c,-66,-22,40,17,'#976648');dot(c,-40,-6,7,timber);dot(c,-12,-8,10,timber);}
 if(k===7){markRunner(x,2);line(c,[[-24,0],[24,0],[32,-8]],'#abcce1',3);mini(c,9,0,-15,8,false,false);}
 }else if(k===8){markRunner(x,2);line(c,[[-45,-3],[44,-7]],'#d9ad71',2);[4,28,52].forEach(function(dx){mini(c,54,dx,0,8,false,true);});mini(c,0,-24,-4,11,false,false);rect6(c,-46,-6,40,6,'#eb6262');}
 else if(k===9){ell(c,0,-27,62,24,'#95cde3');rect6(c,-14,-7,31,12,'#9b6141');line(c,[[-58,-27],[58,-27]],'#fafbff',3);}
 else if(k===10){line(c,[[-52,-24],[0,-13]],'#f26651',9);ell(c,0,-18,28,17,'#ee563b');ell(c,10,-21,14,9,'#a8defa');line(c,[[-45*Math.cos(age*.4),-39],[45*Math.cos(age*.4),-39]],snowWhite,4);rect6(c,-2,-39,4,8,timber);}
 else{ell(c,0,-63,32,41,'#cd526a');ell(c,0,-63,15,41,'#ffc767');line(c,[[-15,-28],[-9,0],[9,0],[15,-28]],'#e4b168',2);rect6(c,-11,-10,22,12,'#bc8056');}
 });
}
function life8(c){
 var s=sceneSize(),x,y,i,q=quality8(),r=clamp(s*10,6,12),t=steps7%500/500;
 prefs.props.forEach(function(p){prop8(c,p[0],w*p[1],floor.y+p[2],s);});
 if(prefs.rail.length>1)line(c,prefs.rail.map(function(p){return [p[0]*w,floor.y+p[1]];}),'#849ab6',3);
 if(!prefs.district&&prefs.life&&prefs.decor&&prefs.forest8)for(i=0;i<5;i++){
 x=place('tree'+i);y=top(floor,x);var v=(age+i*390)%1100/1100;
 if(prefs.objects.some(function(o){return o.src==='tree'+i&&o.hide;}))continue;
 for(var j=-1;j<2;j+=2)ell(c,x+j*10*s,y-(22-v*4)*s,10*s,3*s*v,snowWhite,j*v*.35);
 if(v>.94&&q)for(var m=0;m<8;m++)dot(c,x+wind*m*2,y-31+m*3,1.3,snowWhite);}
 if(prefs.life&&prefs.walk&&population7()&&w>630){
 var act=Math.floor(steps7/500)%8;
 x=w*.72+65*t;y=top(floor,x);
 if(t<.86){c.save();c.globalAlpha=Math.min(1,t*13,(.86-t)*13);
 if(act===0||act===3){mini(c,act?14:29,x,y,r,false,true);if(!act)ell(c,x+5,y-10,7,4,'#e1a557');else if(increment7)dig(floor,x+13,y,6);}
 if(act===1||act===4){mini(c,45,x-13,y,r,false,false);mini(c,54,x+13,y,r,true,false);text7(c,act===1?'♡':'···',x,y-38,16);}
 if(act===2){mini(c,48,x,y,r,false,true);mini(c,0,x+18,y,r*t,false,false);}
 if(act===5){mini(c,52,x,y,r,false,true);mini(c,11,x+26,y,r,true,false);}
 if(act===6||act===7){x=place('home0')+60*t;mini(c,act===6?55:53,x,top(floor,x),r,act===7,true);}
 c.restore();}
 }
 if(activity&&age-activity.t<580){x=w*activity.x;y=top(floor,x);for(i=0;i<3;i++){mini(c,activity.i===10?27:activity.i===8?40:[45,48,54][i],x+(i-1)*23,y,8,false,true);if(!activity.i)rect6(c,x+(i-1)*23,y-13,7,6,'#ec5765');}}
 if(prefs.react&&busy8&&prefs.clients7&&w>760)venue8(c,1,w*.6,top(floor,w*.6),.65,false);
 if(prefs.react&&lag8&&prefs.link7){x=w*.32+30*Math.sin(walk7*.002);mini(c,11,x,top(floor,x),8,false,true);rect6(c,x-4,top(floor,x)-13,11,8,'#ffda79');}
 if(surprise8>age)glow(c,w*(1-(surprise8-age)/300),floor.y-42,85,'255,226,137',.64);
 if(occasion){if(occasion==='С днём рождения!'||occasion==='С Новым годом!')for(var j=0;j<4;j++)prop8(c,9,w*(.25+j*.16),floor.y-11,.66);if(occasion==='День влюблённых')for(j=0;j<7;j++)text7(c,'♥',w*(.2+.1*j),floor.y-66-12*Math.sin(age*.03+j),14);var txt=occasion;if(txt==='До Нового года')txt+=' · '+[23-clockNow.getHours(),59-clockNow.getMinutes(),59-clockNow.getSeconds()].map(function(x){return String(x).padStart(2,'0');}).join(':');text7(c,txt,w/2,floor.y-133,15);}
 if(prefs.petHouse)prop8(c,8,w*.29,top(floor,w*.29),1);
 if(prefs.pet>=0){
 if(petMode){var u=(age-petSince)/720;petX=petMode===4?w*.29:petMode===3?w*.4+110*Math.sin(u*Math.PI):petMode===5?w*.5:petMode===6?w*.42+120*u:w*.42;petY=top(floor,petX);if(petMode===5&&party&&party.i===0){petX=(w+450)*party.t/600-146;petY=floor.y-55;}
 mini(c,prefs.pet,petX,petY,r,petMode===4,petMode===3||petMode===6,'buddy');
 text7(c,['','♥','Вкусно!','Лови!','z Z','В путь','На прогулке','★'][petMode],petX,petY-r*4,13);
 if(petMode===3)dot(c,petX+13,petY-6-40*Math.abs(Math.sin(u*TAU)),5,snowWhite);if(petMode===2)ell(c,petX+13,petY-5,8,4,['#ea8631','#ab7041','#58cfe9','#e7464a'][prefs.food9]);if(petMode===7){if(!prefs.toy9)dot(c,petX+17,petY-9,8,'#f97560');else if(prefs.toy9===3)star(c,petX+19,petY-12,9);else prop8(c,prefs.toy9===2?4:9,petX+18,petY,.56);}}
 prefs.extras.slice(0,q).forEach(function(k,i){if(k>=0){var px=clamp(petX+(i?1:-1)*30,12,w-12);mini(c,k,px,top(floor,px),r,true,petMode!==4);if(t<.18)text7(c,'♡',px,top(floor,px)-35,13);}});
 if(age-petFed>5000&&!petMode)text7(c,'Хочу есть',petX,petY-42,11);
 }
 travel8(c);
 if(wx===1&&q)for(i=0;i<16;i++)star(c,i*w/16,floor.y-22-9*Math.cos(age*.01+i),prefs.glint*.04);
}
// Follow the live height field, including tracks dug since the previous frame.
function skier(c,hero,x,r){
	if(x<r||x>w-r)return;
	var length=Math.min(18,r*1.65),points=[];
	for(var i=-3;i<=3;i++){
		var sx=x+length*i/3;
		points.push([sx,top(floor,sx)-1]);
	}
	var tip=points[6];
	points.push([tip[0]+3,tip[1]-3]);
	line(c,points,'#feb855',2);
	var y=points[3][1],slope=(points[5][1]-points[1][1])/(length*4/3);
	c.save();
	c.translate(x,y);
	c.rotate(clamp(Math.atan(slope)*.55,-.34,.34)+Math.sin(age*.055+x*.02)*.035);
	c.translate(-x,-y);
	mini(c,hero,x,y,r,false,false);
	c.restore();
}

function event8(c,p){
 var k=p.i-24,t=p.t/430,x=(w+330)*t-60,y=floor.y-9,r=clamp(sceneSize()*13,7,15),i,a,b;
 c.save();c.globalAlpha=clamp(Math.min(t,1-t)*9,0,1);
 if([0,1,2,5,8,10,12,17,18,19].includes(k)){
 for(i=0;i<7;i++){a=x-i*42;if(a<0||a>w)continue;b=top(floor,a);
 var hero=({0:44,1:10,2:40+i,5:46,8:48,10:54,12:14,17:9,18:24,19:i%4})[k];
 if(k===1)b=120+Math.sin(t*11+i)*28;
 if(k===10||k===17){skier(c,hero,a,r);continue;}
 mini(c,hero,a,b-(k===19?Math.abs(Math.sin(age*.05+i))*23:0),r,false,true);
 if(k===12)rect6(c,a-9,b-40,18,10,'#ee5862');if(k===2)star(c,a,b-43,6);}
 }else if(k===3){for(i=0;i<5;i++){a=w*(.12+i*.19);b=(1-t)*floor.y+Math.sin(t*13+i)*37;ell(c,a,b,24,31,['#f95667','#76dbcf','#ffad52'][i%3]);ell(c,a,b,11,31,'#ffedd3');rect6(c,a-8,b+32,16,12,timber);}}
 else if(k===4||k===11||k===16){for(i=0;i<3;i++){a=w*(.35+.15*i);b=top(floor,a);if(k===16)prop8(c,8,a,b,1.5);else venue8(c,k===4?9:[11,0,1][i],a,b,Math.min(1.3,t*6),false);}}
 else if(k===6||k===15){mini(c,k===6?58:59,x,k===6?viewH()*.27:y,r*1.6,false,true);for(i=0;i<14;i++){a=x-i*9;b=(k===6?viewH()*.27:y)-11*Math.sin(t*30+i);glow(c,a,b,9,'255,189,78',.6);star(c,a,b,3);}}
 else if(k===7){a=w*.51;b=Math.min(1,t*1.6)*y;glow(c,a,b,65,'255,199,97',.9);star(c,a,b,22);if(t>.63&&!p.hit){p.hit=true;burst(a,b,42,6);}}
 else if(k===9)mini(c,57,w*.5,y,Math.min(52,1+t*130),false,true);
 else if(k===13)for(i=0;i<9;i++){a=w*(.1+.1*i);shapeFill(c,[[a,y],[a+Math.sin(t*11+i)*160,62],[a+Math.sin(t*11+i)*160+90,71]],i%2?'#7dfce438':'#bd8aff36');}
 else if(k===14){c.globalAlpha*=.47;train(c,{t:t*600,type:1});}
 c.restore();
}
function build8(c,row){
 for(var i=0;i<row.length;i++){
 var j=i;while(j+1<row.length&&row[j+1].x-row[j].x<row[j].r+row[j+1].r+27)j++;
 if(j-i>=4){var a=row.slice(i,j+1),mid=a[Math.floor(a.length/2)],x=mid.x,y=mid.y,r=mid.r;
 if(a.length===5&&a.every(function(b){return b===mid||b.r<r*.8;})){ell(c,x,y,r*1.22,r,'#bcdde9');dot(c,x+r,y,8,snowWhite);dot(c,x+r+3,y-2,1.6,timber);}
 else if(a.length===6&&mid.y<Math.min(a[0].y,a[5].y)-3){ell(c,x,y,3*r,2*r,'#d7f0ff');ell(c,x,y+r,r,1.3*r,'#3f6b87');}
 else if(a.length>=7){a.forEach(function(b){dot(c,b.x,b.y,b.r*.5,'#b9dbe9');});[-1,1].forEach(function(d){dot(c,a[0].x+3*d,a[0].y-4,1.7,timber);});}
 else{a.forEach(function(b){rect6(c,b.x-b.r,b.y-b.r,2*b.r,1.8*b.r,snowWhite);rect6(c,b.x-b.r,b.y-b.r-7,b.r,8,snowWhite);});}
 return true;}i=j;
 }return false;
}


function features(k,d,oval,poly,ink,white){
if(k>=60){face9(k,d,oval,poly,ink,white);return;}if(k>=40){face8(k,d,oval,poly,ink,white);return;}if(k>=25){
 var tint=['#664663','#95593e','#b56a32','#505974','#e79749','#f1ceb1','#c38161','#fafcff','#695395','#599fe8','#5769ca','#fea6cb','#86e3ed','#c1a8ff','#32cabb'][k-25];
 if(k===25)for(var j=0;j<7;j++){var a=j*.29;poly([[d*Math.sin(a-.21)*.8,-Math.cos(a-.21)*.8],[d*Math.sin(a)*1.46,-Math.cos(a)*1.46],[d*Math.sin(a+.21)*.8,-Math.cos(a+.21)*.8]],tint);oval(d*Math.sin(a)*1.42,-Math.cos(a)*1.42,.09,.08,white);}
 if(k<=29||k===32){oval(d*.76,-.72,.26,.26,tint);oval(d*.76,-.72,.14,.14,'#ffc0b1');oval(d*.65,.22,k===29 ? .43:.27,k===29 ? .41:.26,k===29?'#ffcd81':tint);}
 if(k===26)for(var j=0;j<3;j++)oval(.77*d,.08+j*.105,.31,.022,ink,d*j*.08);
 if(k===27)oval(.092*d,.5,.083,.15,white);
 if(k===28)oval(d*.42,-.22,.19,.68,ink,-d*.33);
 if([30,31,33,38,39].includes(k)){poly([[d*.3,-.67],[d*.8,-1.47],[d*.95,-.37]],tint);oval(d*.7,-.85,.077,.22,'#ffa9ae',d*.3);}
 if([30,31,32,38].includes(k))for(var j=0;j<4;j++)oval(d*j*.215,-.92+j*.043,.23,k===32 ? .32:.21,j%2&&k===38?'#ffadd2':tint);
 if(k===33)poly([[d*.7,-.27],[d*1.52,-.96],[d*1.38,-.24],[d*1.12,-.36],[d*1.04,.03]],tint);
 if(k===34){oval(d*.89,.21,.53,.19,tint,-d*.4);oval(d*.17,-1.06,.08,.28,'#83deff',d*.7);oval(d*.42,-1.33,.095,.1,tint);}
 if(k===35){poly([[-1,-.63],[.41,-1.83],[1,-.63]],tint);oval(0,-.64,1.14,.12,'#ffcb71');oval(.32,-1.24,.11,.11,white);oval(.26*d,.53,.29,.45,white);}
 if(k===36||k===37){for(var j=0;j<3;j++)oval(d*(.54+.22*j),-.66,.17,.56,tint,d*(.32+j*.52));oval(0,-.73,.14,.21,'#fff09a');}
 if(k===38)poly([[-.17,-.87],[0,-1.79],[.17,-.87]],'#ffca62');
 if(k===39){poly([[d*.21,-.74],[d*.43,-1.53],[d*.55,-.71]],'#ffe6ac');for(var j=0;j<3;j++)poly([[d*.84,-.58+j*.31],[d*1.31,-.77+j*.39],[d*.9,-.24+j*.31]],tint);}
}


			if(k===18){
				for(var i=0;i<5;i++){var a=.33*i;poly([[d*Math.sin(a-.21)*.84,-Math.cos(a-.21)*.84],[d*Math.sin(a)*1.25,-Math.cos(a)*1.25],[d*Math.sin(a+.21)*.84,-Math.cos(a+.21)*.84]],'#784738');}
				oval(.75*d,-.59,.19,.19,'#b66f51');
			}
			if(k===19||k===20||k===7){if(k!==7)oval(.73*d,-.79,.27,.25,k===20?'#ad5623':ink);}
			if(k===19)oval(.45*d,-.12,.52,.245,'#364354',-.28*d);
			if(k===20){oval(.57*d,-.81,.18,.39,'#d26021',d*.15);oval(.66*d,.07,.29,.26,'#fff0c4');}
			if(k===21||k===22){
				poly([[d*.23,-.76],[d*.79,-1.34],[d*.92,-.27]],k===21?'#52657c':'#d7eaff');
				poly([[d*.47,-.74],[d*.74,-1.06],[d*.78,-.56]],'#efacac');
				oval(.4*d,.06,.43,.48,white);
			}
			if(k===23){oval(.46*d,-.31,.45,.47,ink);poly([[0,.05],[0,.28],[.28*d,.16]],'#efb16b');}
			if(k===24){
				oval(.9*d,-.18,.36,.48,'#99523b');
				oval(.9*d,-.18,.23,.33,'#f3a286');
				poly([[d*.29,.22],[d*.46,.48],[d*.73,.15],[d*.46,.73],[d*.19,.39]],white);
			}
		}
		function mini(c,k,x,y,r,turn,move,id){
if(k>=60&&move)y+=pose9(c,k,x,y,r);else if(k>=40&&move)y+=pose8(c,k,x,y,r);
			var phase=steps7*.092*pace9(k)+k,q=(steps7+k*98)%420,tap=happy[id]>age,hop=tap?Math.abs(Math.sin(age*.17))*r:0;
			if(move&&k===4)hop+=Math.abs(Math.sin(phase*.61))*r*1.1;
			if(move&&k===8&&q>313)hop-=Math.sin((q-313)/107*Math.PI)*r*1.9;
			if(move&&k===6&&q<64)hop+=Math.sin(Math.PI*q/64)*r*.9;
			if(k===10&&move)y-=Math.sin(Math.PI*q/420)*r*3;
			if(move&&k===9&&q>95&&q<318){
				var slideX=clamp(x+Math.sin((q-95)*Math.PI/223)*r*2,r,w-r);
				if(id&&id.indexOf('walk')===0)y+=top(floor,slideX)-top(floor,x);
				x=slideX;
			}
			x=clamp(x,r,(c.canvas.classList.contains("stage7")?c.canvas.width:w)-r);
			if(id&&quality8()&&y>floor.y-60)ell(c,x+(wx===9?-r:0),y,r*(wx===9?1.9:1),r*.21,'#2d547540');if(id)region(id,x,y-r*1.45-hop,1.3*r,1.7*r,function(){if(id==='buddy'){task9(8);prefs.love9++;petMode=1;petSince=age;}happy[id]=age+65;burst(x,y-2*r,5,1.3);},'round');
			c.save();c.translate(x,y);
			if(k===56&&move)c.globalAlpha*=.62+.37*Math.sin(steps7*.022);if(k===8&&move){c.beginPath();c.rect(-5*r,-9*r,10*r,9*r+1);c.clip();}
			if(k===33&&move&&Math.sin(steps7*.012)>.75){line(c,[[-14,-3*r],[14,-3*r]],'#9e684c',2);c.translate(0,-3*r);c.rotate(Math.PI);}c.scale(turn?-r:r,r);
if(move){var wave9=Math.sin(phase);c.translate(0,-.12*Math.abs(wave9));c.rotate(.049*wave9);}c.translate(0,-hop/r);
			var glide=move&&(k===9||k===48||k===42)?clamp(Math.min((q-95)/30,(318-q)/30),0,1):0;
			if(k===8&&q>313&&move)c.rotate(Math.sin((q-313)/107*Math.PI)*1.4);
			if(move&&(k===45||k===52))c.rotate(Math.max(0,Math.sin(steps7*.019))*.95);if(k===13)c.rotate(.18*Math.max(0,Math.sin(phase*.28)));
			if(k===11||k===21||k===19||k===20){
				var wag=.42*Math.sin(phase*1.8);
				ell(c,-.96,-1.03,.31,.89,k===19?'#465776':k===20?'#cd672e':snowWhite,-.58+wag);
				if(k===19)line(c,[[-1.42,-1.19],[-.92,-1.45]],'#d2dfea',.18);
			}
			for(var j=-1;j<2;j+=2)ell(c,.47*j+(move ? .2*Math.cos(phase):0),-.1+(move ? .09*j*Math.sin(phase):0),.34,.19,k===9?'#ffaf41':'#bfdaec');
			c.translate(0,-.96);c.rotate(glide*1.24);c.translate(0,.96);
			ell(c,0,-.94,.92,1,k===23?'#de4855':k===9?timber:'#d7e9f8');
			if(k!==23)ell(c,.07,-.82,.73,.77,snowWhite);
			if(k===16||k===10||k===23){for(j=-1;j<=1;j+=2)ell(c,j*1.05,-1.08,.24,.68,k===16?'#60daca':'#576b86',j*(.95+.58*Math.sin(phase)));}
			if(k===5&&!move){line(c,[[.5,-1],[1.55,-2.16],[1.86,.34]],'#dca454',.1);dot(c,1.86,.23,.13,'#ec4f54');}
			if(k===14){var v=.48*Math.sin(phase*(prefs.react&&prefs.cpu7&&net.cpu>=85?2:1));line(c,[[.4,-1.44],[1.25+v,-.2]],'#ce9755',.15);rect6(c,1+v,-.49,.62,.48,'#779bb9');}
			if(k===20)ell(c,0,-.81+.7*Math.max(0,Math.sin(phase*.4)),.31,.4,'#814927',.4);
			if(k===6&&q<64)star(c,.72,-3.3,.32);
			if(k===16){ell(c,.9,.09,1,.13,'#88d8ff');}
			if(tap||flagUntil>age||k===0||k===1||k===6){line(c,[[.56,-1.2],[1.26,-1.56],[1.37+.27*Math.sin(phase*2),-2.1]],'#e5b983',.135);}
			accessory7(c,k,phase);c.scale(1/r,1/r);
			var body={x:0,y:-r,r:r,seed:1.75,nap:id==="buddy"&&age-lastTouch>1200,walking:true,look:costume(k,prefs.styles[k]||[k%5,k%5,0,tap?1:0])};
			if(id==="buddy"){c.save();c.translate(0,-r*1.58);rect6(c,-r*.87,0,r*1.74,r*.32,body.look.color[1]);rect6(c,r*.3,0,r*.31,r,body.look.color[0]);c.restore();}var h={x:0,y:-r*2.15,r:r*.85,seed:1.71,tidy:true,on:body};
			ell(c,0,h.y,h.r,h.r,'#e4f2ff');portrait(c,h);
			if(prefs.breath&&!lite&&q%120<60){var u=q%120/60;dot(c,(.5+u)*r,(-1.94-u*.66)*r,r*(.09+.32*u),'rgba(222,247,255,'+.57*(1-u)+')');}
			c.restore();
		}
		function residents(c){
			var s=sceneSize(),r=clamp(12*s,6,14),i;
			if(prefs.pond){
				var x=place('pond'),y=top(floor,x)+1,rx=Math.min(118*s,w*.09);
				ell(c,x,y,rx,12*s,'#7fadc9');ell(c,x,y-1,rx*.97,9*s,'#abe1f7');
				for(i=-1;i<=1;i++)ell(c,x+rx*i*.47,y-3+i*3,rx*.22,.8,'#e6fbff');
				region('pond',x,y,rx,10*s,null,'round');
				water7(c,x,y,rx);if(prefs.walk&&population7()){var a=walk7*.013;mini(c,9,x+rx*.68*Math.sin(a),y+Math.cos(a)*4,r*.92,Math.cos(a)<0,true,'skater');
					if(w>720){ell(c,x-rx*.65,y,8,2,'#325673');mini(c,5,x-rx*.65-r*1.46,y,r*.79,false,false,'bear');}
				}
			}
			if(!prefs.walk||weights[2]>.85){prints(c);return;}
			var roster=[75,4,11,0,69,19,6,20,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,81,82,83,84,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,30,24,14,22,35,7,9,21,3,12,23,1,18,5,2,15,17,13,16,10,25,27,28,29,31,32,33,34,36,37,38,39];
			var stamps=age-lastStep>16;
			if(stamps)lastStep=age;
			for(i=0;i<population7();i++){
				var z=walk7*(.78+.05*(i%5))/810+i*.207,cycle=Math.floor(z),u=z-cycle,turn=cycle%2,k=roster[(cycle+i*4)%roster.length];
				x=w*(.04+.92*(turn?1-u:u));
				if(i===0&&trail.length&&age-trail[trail.length-1].at<220){
					var j=Math.min(trail.length-1,Math.floor(Math.max(0,age-trail[trail.length-1].at)*trail.length/180));
					x=clamp(trail[j].x,12,w-12);turn=j>0&&trail[j-1].x>x;
				}
				if(age-routeAt<135&&k===11)x=clamp(routeX-25,10,w-10);
				if(held&&held.r>28&&Math.abs(held.x-x)<74){turn=x<held.x;x+=turn?-55:55;}
				var pos=walkTo7(c,i,x,k,r,turn);x=pos.x;turn=pos.turn;y=pos.y;if(pos.buried>age){y+=r*2*clamp((pos.buried-age)/90,0,1);x+=Math.sin(age*.44)*3;}
				if(k===1||k===19||k===69){
	if(pos.move)markRunner(x,1);
	for(var ski=-1;ski<=1;ski+=2)line(c,[[x-r,y+ski*1.35],[x+r,y+ski*1.35],[x+r+2,y-2+ski*1.35]],'#647d92',1.25);
}else if(prefs.prints&&stamps&&pos.move)tracks.push({x:x,t:age,kind:k,side:Math.floor(age/16)%2});
				mini(c,k,x,y,r*(.77+.08*(i%3)),turn,pos.move,'walk'+i);
			}
			tracks=tracks.filter(function(p){return age-p.t<145;});
			prints(c);
if(population7()&&w>700){
				x=place('home0');var flight=.5-.5*Math.cos(walk7*.007);
				x+=(place('home1')-x)*flight;
				mini(c,10,x,top(floor,x)-s*(75+Math.sin(flight*Math.PI)*41),r*.84,Math.sin(walk7*.007)<0,false,'owl');
			}
			passing=passing.filter(function(p){return steps7-p.step<480;});
			passing.forEach(function(p,j){
				var t=(steps7-p.step)/480,x=p.x*w+(p.x>.5?-1:1)*Math.min(w*.17,210)*(p.back?1-t:t);
				c.save();c.globalAlpha=clamp(Math.min(t*12,(1-t)*10),0,1);mini(c,p.kind,x,top(floor,x),r,!!p.back,true,'guest'+j);c.restore();
			});
		}
		function train(c,p){
			local6(c,w*.46,top(floor,w*.46),sceneSize(),function(){rect6(c,-2,-85,4,85,'#634337');rect6(c,-28,-85,56,17,'#185276');rect6(c,-29,-87,58,3,snowWhite);c.fillStyle=snowWhite;c.font='bold 10px system-ui';c.textAlign='center';c.fillText('Nightfall',0,-73);});
			if(!prefs.rail.length)line(c,[[0,floor.y-6],[w,floor.y-6]],'#879db8',1.8);
			var s=clamp(w/920,.5,1),x=(w+(p.cargo?650:450)*s)*p.t/600-55*s;
			for(var i=0;i<(p.cargo?6:4);i++){
				var ax=x-i*91*s,y=rail8(ax)+switch9(ax);
				if(ax<-60||ax>w+60)continue;
				local6(c,ax,y,s,function(){
					var red=i?['','#326581','#ab4349','#316b60','#437fb3','#913c57'][i]:'#c63446';if(p.variant)red=trainColors[p.variant-1];if(p.type===4)red='#e8a12c';else if(!i&&!p.variant)red=prefs.paint;
					rect6(c,-51,-11,94,5,timber);rect6(c,-41,-29,81,19,red);rect6(c,-41,-15,81,3,'#eeb453');
					if(!i){
						rect6(c,-38,-53,33,37,red);rect6(c,-43,-56,42,6,snowWhite);rect6(c,-32,-47,21,16,'#ffcb71');
						rect6(c,-3,-35,41,20,'#195364');rect6(c,20,-49,10,18,timber);rect6(c,17,-52,16,5,'#bd4344');
						for(var j=0;j<5;j++){var q=(age/97+j/5)%1;dot(c,24-q*36,-58-q*28,3+q*7,'rgba(224,241,255,'+.5*(1-q)+')');}
						dot(c,-20,-39,6,snowWhite);rect6(c,-27,-46,15,4,timber);dot(c,-17,-39,1.3,timber);glow(c,41,-24,36,'255,197,88',.8);dot(c,41,-24,5,'#ffe498');
					}else{
						rect6(c,-40,-49,80,31,red);rect6(c,-42,-52,84,5,snowWhite);
						for(j=-1;j<=1;j++){
							rect6(c,j*24-9,-43,18,16,'#ffcf80');
							if(p.type===2){rect6(c,j*24-8,-41,16,11,'white');line(c,[[j*24-8,-41],[j*24,-34],[j*24+8,-41]],red,1.3);}else if(p.cargo||i===3){rect6(c,j*24-7,-38,14,11,'#cc3c55');rect6(c,j*24-1,-40,3,13,'#ffdd77');}
							else{dot(c,j*24,-34,6,snowWhite);dot(c,j*24-2,-35,1,timber);dot(c,j*24+2,-35,1,timber);rect6(c,j*24-4,-32,8,2,'#e9514c');}
						}
					}
					if(p.variant)coach9(c,p.variant,i);
for(j=-1;j<=1;j++){var a=p.t*.23;dot(c,j*27,-8,9,timber);dot(c,j*27,-8,6,'#a8c9da');line(c,[[j*27,-8],[j*27+5*Math.sin(a),-8+5*Math.cos(a)]],red,2.4);}
				});
				region('train',ax,y-25*s,42*s,25*s,function(){p.paused=!p.paused;p.until=0;});
			}
		}

		function performance6(c){
			var p=party,s=sceneSize(),r=clamp(s*14,7,15),i,x,y,t,u;

			if(p&&p.i>=44)event9(c,p);else if(p&&p.i>=24)event8(c,p);else if(p&&p.i>=9)event7(c,p);if(p&&p.i===2)starsAt=age-1;
			if(age-starsAt<145)for(i=0;i<12;i++){
				u=((age+i*61)%112)/112;x=w*((i*.273)%1)-u*128;y=viewH()*(.04+((i*.231)%1)*.32)+u*65;
				c.save();c.globalAlpha=Math.sin(u*Math.PI);line(c,[[x,y],[x+38,y-20]],'#bbe0ff88',1.25);star(c,x,y,4);c.restore();
			}
			if(p){
				t=p.t/430;x=(w+260)*t-130;y=viewH()*.18+Math.sin(t*TAU*2)*23;
				if(p.i===1){
					for(i=0;i<3;i++){line(c,[[x+45*i,y],[x+45*i+46,y-4]],'#ffc271',1.6);mini(c,13,x+45*i+45,y-4,r*.82,false,true);}
					mini(c,0,x-12,y,r*1.1,false,false);
					shapeFill(c,[[x-52,y-20],[x+20,y-12],[x+9,y+7],[x-39,y+7]],'#d42e48');
					line(c,[[x-42,y+10],[x+17,y+10],[x+26,y+1]],'#f2c56f',3);
				}
				if(p.i===3){
					x=w*.5+Math.pow(2*t-1,5)*w*.73;y=viewH()*.36;
					u=clamp(Math.min((t-.18)*5,(.83-t)*5),0,1);
					var bottom=top(floor,w*.5);
					if(u>0){
						var g=c.createLinearGradient(0,y,0,bottom);g.addColorStop(0,'#89fbe891');g.addColorStop(1,'#91fad727');
						shapeFill(c,[[x-14,y],[x+14,y],[x+59,bottom],[x-59,bottom]],g);
					}
					mini(c,t<.5?0:15,w*.5,bottom-(bottom-y-6)*u,r*1.3,false,false);
					ell(c,x,y-9,24,21,'#94ecfb');ell(c,x,y,49,12,'#5864ad');ell(c,x,y-5,49,9,'#b8c6ff');
					for(i=-3;i<=3;i++)dot(c,x+i*11,y+2,2.4,i%2?'#a1ffe9':'#ffe66e');
				}
				if(p.i===4){mini(c,16,x,y,r*1.8,false,true);for(i=0;i<8;i++)star(c,x-i*12,y+Math.sin(t*35+i)*6,3-i*.32);}
				if(p.i===5)for(i=0;i<5;i++){
					u=((p.t+39*i)%130)/130;x=w*(.12+i*.19);y=viewH()*(.14+i%3*.1);
					c.save();c.globalAlpha=1-u;
					for(var j=0;j<20;j++){var theta=j*TAU/20,z=85*Math.sqrt(u);line(c,[[x+Math.cos(theta)*z*.85,y+Math.sin(theta)*z*.85+u*u*43],[x+Math.cos(theta)*z,y+Math.sin(theta)*z+u*u*43]],['#ffc063','#77fae8','#f490c8'][i%3],2);}
					c.restore();
				}
				if(p.i===6||p.i===8)for(i=0;i<6;i++){
					x=t*(w+430)-24-i*69;if(x<0||x>w)continue;
					if(p.i===8)mini(c,9,x,top(floor,x),r,false,false);
					else mini(c,13,x,top(floor,x)-Math.abs(Math.sin(age*.12+i))*5,r,false,true);
				}
				if(p.i===7){
					var a=w*.35,b=w*.65;u=(p.t%106)/106;if(p.t%212>106)u=1-u;
					mini(c,0,a,top(floor,a),r*1.38,false,false);mini(c,3,b,top(floor,b),r*1.38,true,false);
					dot(c,a+(b-a)*u,floor.y-54-100*u*(1-u)*4,6,snowWhite);
					if(p.t%106<2)burst(u>.5?b:a,floor.y-54,9,2);
				}
			}
			if(lid&&age-lid.t<48){
				var z=(age-lid.t)/48;
				local6(c,lid.x+30*z,lid.y-20-45*Math.sin(z*Math.PI),1-z*.6,function(){c.globalAlpha=1-z*z;c.rotate(z*3);rect6(c,-14,-4,28,8,'#ff7381');rect6(c,-3,-5,6,9,'#ffde8d');});
				for(i=0;i<6;i++)star(c,lid.x+Math.cos(i*TAU/6)*40*z,lid.y-16-Math.abs(Math.sin(i*TAU/6))*60*z,4*(1-z));
			}
			if(reward&&age-reward.at<190){
				var txt=reward.text;c.save();c.font='600 14px system-ui';var wd=c.measureText(txt).width+36;
				c.globalAlpha=clamp((190-age+reward.at)/30,0,1);
				rect6(c,w/2-wd/2,floor.y-163,wd,36,'#10283eed');
				c.fillStyle='#ffecac';c.textAlign='center';c.fillText(txt,w/2,floor.y-140);c.restore();
			}
		}
		function nature(c){
			var i,x,y,s;
			if(prefs.ground)for(i=0;i<(lite?7:22);i++){
				x=(i*172+age*(1.7+Math.abs(wind)))%(w+50)-30;y=top(floor,x)-2-(i%6)*1.5;
				line(c,[[x,y],[x+8+i%22,y-.4]],'#daeaff44',1);
			}
			if(prefs.frost||wx===1){
				for(i=0;i<2;i++){
					var g=c.createLinearGradient(i*w,0,i?w-27:27,0);g.addColorStop(0,'#a2d4ff55');g.addColorStop(1,'#a6d9ff00');
					rect6(c,i?w-27:0,0,27,floor.y,g);
					for(var j=0;j<14;j++){x=i?w-2:2;y=(j*.713%1)*floor.y;line(c,[[x,y],[x+(i?-1:1)*(6+j%8),y-13]],'#e4faff55',1.1);}
				}
			}
			if(prefs.ice||wx===1)surfaces.forEach(function(a){if(a===floor)return;
				for(var j=7;j<a.cur.length-2;j+=20){if(a.cur[j]<5)continue;x=a.x+j*CELL;y=a.y;shapeFill(c,[[x-2,y],[x+2,y],[x,y+Math.min(8,a.cur[j]*.64)]],'#d6ecffbb');}
			});
			if(editing)hits.forEach(function(h){if(initialLayout[h.id]!=null){c.save();c.strokeStyle='#7cf7e1';c.setLineDash([3,3]);c.strokeRect(h.x-h.rx,h.y-h.ry,h.rx*2,h.ry*2);c.restore();}});
		}
		function skyDetails(c){
			if(!prefs.day&&!prefs.sky7)return;
			var day=wx===9||wx!==8&&(prefs.day===1?clockNow.getHours()>=6&&clockNow.getHours()<19:prefs.day>=2&&prefs.day<=4);
			var x=w*.83,y=Math.min(74,floor.y*.084);
			glow(c,x,y,53,day?'255,213,118':'165,221,255',.5);
			dot(c,x,y,17,day?'#ffde98':'#e4f3ff');
			if(!day){dot(c,x-4,y+4,4,'#c9dded');dot(c,x+6,y-7,3,'#c9dded');}
			else for(var i=0;i<4;i++){var a=(age*.09+w*.28*i)%(w+100)-50;ell(c,a,48+12*i,43,6,'#ffe7ed40');ell(c,a+8,43+12*i,19,8,'#ffe7ed40');}
		}

function ornaments(ctx){
			ctx.save();
			if(prefs.lights){
				for(var x=-20;x<w+150;x+=150){
					ctx.strokeStyle='#4b7693';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(x,0);ctx.quadraticCurveTo(x+75,30,x+150,0);ctx.stroke();
					for(var j=0;j<6;j++){
						var f=(j+.5)/6,px=x+150*f,py=60*f*(1-f)+3;
						var col=['255,130,137','255,206,113','121,239,210','145,186,255'][Math.floor((px+20)/25)%4];
						glow(ctx,px,py,12,col,.43+.21*Math.sin(age*.04+j));dot(ctx,px,py,2.55,'rgb('+col+')');
					}
				}
			}
			if(prefs.gifts&&age>=parcel){
				var phase=(age+200)%740/740;
				if(phase<.64){
					var gx=w*(.237+.3*(Math.floor((age+200)/740)%2)),gy=top(floor,gx),z=Math.min(1,phase*18,(.64-phase)*18)*(w<600 ? .72:1);
					if(prefs.surprise)region('gift',gx,gy-z*12,z*15,z*15,function(){gift();lid={x:gx,y:gy,t:age};burst(gx,gy-10,25,4);});
					ctx.save();ctx.translate(gx,gy);ctx.scale(z,z);ctx.fillStyle='#e65365';ctx.fillRect(-12,-20,24,24);
					ctx.fillStyle='#ff7880';ctx.fillRect(-14,-22,28,6);ctx.fillStyle='#ffe29e';ctx.fillRect(-2,-22,4,26);
					line(ctx,[[0,-22],[-7,-28],[-9,-24],[0,-22],[7,-28],[9,-24],[0,-22]],'#ffe29e',2.2);ctx.restore();
				}
			}
			ctx.restore();
		}

		var age=0,wind=0,gaze={active:false},lite=false,slow=0,nextPeek=230,visitor=null;
		var sky=document.createElement('canvas'), skyCtx=sky.getContext('2d'),skyFrame=-100;
		sky.setAttribute('aria-hidden','true');
		sky.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none';
		document.body.insertBefore(sky,document.body.firstChild);
		function aurora(dark){
			if(!dark||!prefs.aurora||tone>.9&&(prefs.day===3||prefs.day===1&&clockNow.getHours()>=9&&clockNow.getHours()<16)){sky.hidden=true;skyFrame=-100;return;}
			sky.hidden=false;
			if(age-skyFrame<(lite?12:5))return;
			skyFrame=age;
			var width=lite?100:220,h=lite?64:124;
			if(sky.width!==width){sky.width=width;sky.height=h;}
			var a=skyCtx,t=age*.003;
			a.clearRect(0,0,width,h);
			for(var j=0;j<2;j++){
				var g=a.createLinearGradient(0,-h*.35,0,h*.14),rgb=[['46,232,193','129,110,255'],['182,108,255','112,128,255'],['45,166,255','90,230,242'],['255,131,185','193,117,248']][prefs.hue][j];
				[0,.43,.69,.76,1].forEach(function(stop,i){
					g.addColorStop(stop,'rgba('+rgb+','+[0,.09,.19,.16,0][i]+')');
				});
				for(var i=0;i<width;i++){
					var u=i/width, y=h*(.17+.115*j+.085*Math.sin(u*7+t+j*2)+.052*Math.cos(u*11-t*.62)+.025*Math.sin(u*17+t));
					a.save();a.translate(i,y);a.globalAlpha=.6+.16*Math.cos(u*32+t)+.1*Math.sin(i*.65+t);
					a.fillStyle=g;a.fillRect(0,-h*.36,1,h*.52);a.restore();
				}
			}
		}
		function star(ctx,x,y,r){
			ctx.save();ctx.translate(x,y);ctx.fillStyle='#fff';ctx.beginPath();
			for(var i=0;i<8;i++){var a=i*Math.PI/4,d=i%2?r*.22:r;ctx.lineTo(Math.cos(a)*d,Math.sin(a)*d);}
			ctx.closePath();ctx.fill();ctx.restore();
		}
		function crystal(ctx,f){
			ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.p*.58);ctx.strokeStyle=ctx.fillStyle;
			ctx.lineWidth=lite ? .85:1;ctx.beginPath();
			for(var j=0;j<6;j++){
				ctx.rotate(Math.PI/3);ctx.moveTo(0,0);ctx.lineTo(0,f.r);
				ctx.moveTo(-.28*f.r,.8*f.r);ctx.lineTo(0,.54*f.r);ctx.lineTo(.28*f.r,.8*f.r);
			}
			ctx.stroke();ctx.restore();
		}
		function glitter(ctx,s){
			var step=lite?19:11;
			for(var i=3;i<s.cur.length-1;i+=step){
				var u=Math.sin(age*.043+i*23+s.x*.047);
				if(u<.74||s.cur[i]<3)continue;
				ctx.globalAlpha=(u-.74)*3.65;
				star(ctx,s.x+i*CELL,s.y-s.cur[i]-1,1+ctx.globalAlpha*3.1);
			}
			ctx.globalAlpha=1;
		}
		function peek(s,rx,delay){
			visitor={surface:s,x:rx,at:age+delay,kind:4+Math.floor(rnd(0,10)),seed:rnd(0,TAU)};
			nextPeek=age+delay+rnd(550,950);
		}
		function showPeek(ctx){
			if(!visitor)return;
			var p=visitor,s=p.surface,x=s.x+p.x,t=age-p.at;
			if(t>188||!s.on||x>w){visitor=null;return;}
			if(t<0||height(s,x)<5)return;
			var amount=Math.min(1,t/33,(188-t)/32);
			amount=amount*amount*(3-2*amount);
			var r=clamp(height(s,x)*.58,9,lite?13:18);
			var base={peek:true,seed:p.seed,look:{kind:p.kind,color:colors[1]}};
			var head={x:x+2*Math.sin(t*.06),y:top(s,x)+r*(2.2-2.55*amount),r:r,seed:p.seed,on:base,tidy:true};
			ctx.save();ctx.beginPath();ctx.rect(s.x,0,s.w,s.y);ctx.clip();blob(ctx,head,whiteIce,null);portrait(ctx,head);ctx.restore();
		}
		var whiteIce='#edf7ff';
		function rock(topBall){
			var b=topBall;
			while(b){b.rock=topBall;b=b.on;}
			topBall.timer=0;
		}
		function wobble(b,dt){
			if(b!==b.rock)return;
			b.timer+=dt;
			var list=[],o=b;
			while(o){list.unshift(o);o=o.on;}
			if(list.length!==4||!list[0].surf||!list[0].surf.on){
				balls.forEach(function(q){if(q.rock===b)q.rock=null;});return;
			}
			if(b.timer>=31){list.forEach(function(q){q.rock=null;});collapse(b);return;}
			settle(list[0]);
			var swing=Math.sin(b.timer*.41)*(.045+.006*b.timer);
			for(var j=1;j<4;j++){
				o=list[j];var a=swing*j*.47, gap=(o.r+o.on.r)*.75;
				o.x=o.on.x+gap*Math.sin(a);o.y=o.on.y-gap*Math.cos(a);
			}
		}
		function drift(ctx, s, fill, dark) {
			var i, x, y, n = s.cur.length, depth = 1;
			for (i = 0; i < n; i++) depth = Math.max(depth, s.cur[i]);
			var g = ctx.createLinearGradient(0, s.y - depth, 0, s.y + 2);
			g.addColorStop(0, '#ffffff'); g.addColorStop(.55, '#edf6ff');
			g.addColorStop(1, dark ? '#c1d5ed' : '#ccdeef');
			ctx.save(); ctx.beginPath(); ctx.moveTo(s.x, s.y - s.cur[0]);
			for (i = 1; i < n; i++) {
				x = Math.min(s.w, i * CELL); y = s.y - s.cur[i];
				var prev = (i - 1) * CELL;
				ctx.quadraticCurveTo(s.x + prev, s.y - s.cur[i - 1], s.x + (prev + x) / 2, s.y - (s.cur[i - 1] + s.cur[i]) / 2);
			}
			ctx.lineTo(s.x + s.w, s.y - s.cur[n - 1]);
			ctx.strokeStyle = dark ? 'rgba(255,255,255,.95)' : 'rgba(125,162,200,.65)';
			ctx.lineWidth = 1.5; ctx.stroke();
			var bottom = s === floor ? s.y + api.height : s.y + 1;
			ctx.lineTo(s.x + s.w, bottom); ctx.lineTo(s.x, bottom); ctx.closePath();
			ctx.fillStyle = g; ctx.fill(); ctx.clip();
			// Полупрозрачная кромка повторяет все следы мыши.
			ctx.beginPath(); ctx.moveTo(s.x, bottom);
			for (i = 0; i < n; i++) {
				x = Math.min(s.w, i * CELL);
				ctx.lineTo(s.x + x, s.y - s.cur[i] * (.45 + .15 * Math.sin(x * .029 + 1)));
			}
			ctx.lineTo(s.x + s.w, bottom); ctx.fillStyle = 'rgba(255,255,255,.33)'; ctx.fill();
			// Светлые передние гребни рисуем только на свежей кучке.
			for (i = 2; i < n-2; i++) {
				var excess = s.cur[i] - s.cap[i];
				if (excess < 7 || s.cur[i] < s.cur[i-1] || s.cur[i] <= s.cur[i+1]) continue;
				x = s.x + i*CELL; y = s.y - s.cur[i];
				var span = Math.min(42, excess * .94);
				var ice = ctx.createLinearGradient(0,y,0,s.y);
				ice.addColorStop(0,'#ffffff'); ice.addColorStop(.42,'rgba(255,255,255,.92)'); ice.addColorStop(1,'rgba(195,219,248,0)');
				ctx.fillStyle = ice; ctx.beginPath(); ctx.moveTo(x-span, s.y);
				ctx.bezierCurveTo(x-span*.52, y+excess*.25, x+span*.43, y+excess*.11, x+span*1.35, s.y);
				ctx.fill();
			}
			ctx.fillStyle = '#fff';
			for (i = 2; i < n - 2; i += 5) {
				if (s.cur[i] < 6) continue;
				ctx.globalAlpha = .45 + .35 * Math.sin(i * 7);
				ctx.beginPath(); ctx.arc(s.x + i * CELL, s.y - s.cur[i] * (.55 + .3 * Math.cos(i * 1.7)), .85, 0, TAU); ctx.fill();
			}
			ctx.restore();
		}

		function flake(f, initial, index) {
			f.x = rnd(0, w); f.y = initial ? rnd(0, viewH()) : rnd(-20, -2);
			if(initial){f.plane=index%10<5?0:index%10<9?1:2;f.ice=f.plane===2 && index%(lite?40:20)===9;}
			f.d=[.16,.52,.95][f.plane]; f.r=f.ice?rnd(4.5,7.5):rnd(.45,.92)+f.d*1.22;
			f.v=rnd(.16,.3)+f.d*.78; f.p = rnd(0, TAU); f.vx = f.vy = 0;
			return f;
		}

		startGallery();
		return {
			resize: function (width) { w = width; ledgeAge = 999; skyFrame=-100; },
			update: function (dt, now, animate, pointer, cfg) {
				var i, j, s, f, b, dx, dy, d, pull;
				if(animate){adaptDetail(dt);frame8+=dt;}else{prevFrame=0;frame8=0;pendingStep=0;camera=null;}
if(animate)age+=dt;
				if(age-lastCheck>=75||!animate)daylight();
				if(animate){tickVillage(dt);tick8(dt);}else increment7=0;
				storm=prefs.storm&&animate?Math.pow(.5+.5*Math.cos((age-770)*TAU/1740),10):0;
				slow=clamp(slow+(dt>1.55?1:-.35),0,100);
				var cheap=quality8()===0||prefs.economy===1||prefs.economy===0&&(w<=767||slow>45||(navigator.hardwareConcurrency||8)<=4);
				if(cheap!==lite){lite=cheap;flakes.length=0;skyFrame=-100;}
				gaze=cfg.interaction&&animate?pointer:{active:false};
				wind=storm*2.7+(cfg.wind-30)*.009+cfg.wind*.037*Math.pow(.5+.5*Math.sin(age*.014),3)*Math.sin(age*.008+1);
				weather8(animate,dt);
layout(dt);if(animate)winterTick(dt,cfg);
				if(animate&&age>nextPeek&&!visitor&&!held){
					var px=w*(Math.random()<.5 ? .1:.9);
					if(!balls.some(function(q){return Math.abs(q.x-px)<65;}))peek(floor,px,0);
					else nextPeek=age+120;
				}
				var attract = animate && pointer.active && cfg.interaction && !still();
				var want = Math.round(cfg.density * (prefs.weather&&forecast?(forecast==='snow'?1.5:forecast==='sun'||forecast==='clear' ? .42:.8):1) * (1+.56*storm) * clamp(w / 550, .9, 3.5) * (lite ? .63:1));
				want=Math.min([80,180,350][quality8()],Math.round(want*snowFactor*1.35));
while (flakes.length < want) flakes.push(flake({}, true,flakes.length));
				flakes.length = want;
				if (animate) {
					for (i = 0; i < flakes.length; i++) {
						f = flakes[i]; f.p += .012 * dt; f.y += f.v * dt*(1+storm*.68);
						f.x += (Math.sin(f.p) * .22 + wind*(.36+f.d)) * dt;
						/* рядом с курсором снежинка летит за ним, дальше плавно тормозит */
						if (attract) {
							/* у каждой своё место вокруг курсора, поэтому они не слипаются в точку */
							dx = pointer.x + Math.cos(f.p * .7 + i * 2.4) * (18 + i * 13 % 62) - f.x;
							dy = pointer.y + Math.sin(f.p * .7 + i * 2.4) * (18 + i * 13 % 62) - f.y;
							d = Math.hypot(dx, dy);
							if (d < 220 && d > 4) {
								pull = (1 - d / 220) * (.25 + f.d * .25) * dt;
								if(prefs.magic===1)pull*=-2.3;if(prefs.magic===2)pull*=2.6;if(prefs.magic===6){f.vx-=dy/d*pull*2;f.vy+=dx/d*pull*2;}if(prefs.whirl){f.vx-=dy/d*pull*.68;f.vy+=dx/d*pull*.68;} f.vx += dx / d * pull; f.vy += dy / d * pull;
							}
						}
						f.vx *= Math.pow(.93, dt); f.vy *= Math.pow(.93, dt);
						f.x += f.vx * dt; f.y += f.vy * dt;
						deflect(f,dt);if (f.y > viewH()) flake(f, false);
						if (f.x < -4) f.x = w + 4; else if (f.x > w + 4) f.x = -4;
					}
					/* сугробы медленно наметает обратно */
					surfaces.forEach(function (s) {
						for (var i = 0; i < s.cur.length; i++) if (s.cur[i] < s.cap[i]) s.cur[i] = Math.min(s.cap[i], s.cur[i] + .012 * dt * (.3 + cfg.density / 80));
					});
					for (i = dust.length - 1; i >= 0; i--) {
						b = dust[i]; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += .14 * dt; b.life -= dt;
						if (b.life <= 0) dust.splice(i, 1);
					}
				}
				if(animate&&prefs.physics7&&Math.abs(wind)>.6){var dir=wind>0?1:-1;for(var ix=1;ix<floor.cur.length-1;ix++){var delta=Math.min(floor.cur[ix]*.01,dt*.025*Math.abs(wind),Math.max(0,floor.cap[ix+dir]-floor.cur[ix+dir]));floor.cur[ix]-=delta;floor.cur[ix+dir]+=delta;}} if (animate) { heap(dt); surfaces.forEach(function (s) { slump(s, dt); }); }
				if (!animate || !cfg.interaction) { up(); leave(); }
				/* снизу вверх по стопке: сначала опоры, потом то, что на них лежит */
				var order = balls.slice().sort(function (a, b) { return b.y - a.y; });
				for (j = 0; j < order.length; j++) {
					b = order[j];
					if (balls.indexOf(b) < 0) continue;
					if(b.planted){remove(b);continue;} if (b.rock) {if(animate)wobble(b,dt);}
					else if (b.dying) crumble(b, dt);
					else if (b === held) carry(b, dt);
					else if (b.on || b.surf) settle(b);
					else if (animate) fall(b, dt);
				}
			},
			draw: function (ctx) {
				var cacheCtx=null,budget=60/[20,30,60][quality8()];
if(!still()&&budget>1&&!held&&!pressed&&!editing&&w*viewH()<5500000){
 if(!buf8)buf8=document.createElement('canvas');
 if(buf8.width!==w||buf8.height!==viewH()){buf8.width=w;buf8.height=viewH();frame8=budget;}
 if(frame8+.06<budget&&prevFrame){ctx.drawImage(buf8,0,0,w,viewH());return;}
 prevFrame=1;frame8=Math.max(0,frame8-budget)%budget;cacheCtx=ctx;ctx=buf8.getContext('2d');ctx.clearRect(0,0,w,viewH());
}else prevFrame=0;

increment7=still()?0:pendingStep;pendingStep=0;
var begin9=performance.now();countFrame9();hits=[];var dark = api.root.getAttribute('data-darkmode') === 'true';
				aurora(dark);
				var fill = dark ? '#e6e7e9' : '#ffffff', i, f;
				ctx.save();
				skyDetails(ctx);sky7(ctx);atmos8(ctx);sky9(ctx);ctx.fillStyle = dark ? '#edf7ff' : '#83a4cb';
				for (i = 0; i < flakes.length; i++) {
					f = flakes[i]; ctx.globalAlpha = .42 + f.d * .55;
					if(prefs.flakes&&!lite&&i%29===5){glow(ctx,f.x,f.y,6,'225,244,255',.74);}
					ctx.fillStyle=dark?'#eff9ff':'#719bc8';if (f.ice){ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.p*.5);ctx.translate(-f.x,-f.y);crystal(ctx,f);ctx.restore();} else { ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, TAU); ctx.fill(); }
				}
				ctx.globalAlpha = 1;
				if(prefs.stars&&dark&&age>0){
					var ti=(age+238)%480/69;
					if(ti<1){
						var sx=(.8-.5*ti)*w,sy=(.02+.26*ti)*viewH(),x2=sx+.115*w,y2=sy-.06*viewH();
						var trail=ctx.createLinearGradient(sx,sy,x2,y2);
						trail.addColorStop(0,'#defaff');trail.addColorStop(1,'rgba(116,204,255,0)');
						ctx.globalAlpha=Math.sin(ti*Math.PI);line(ctx,[[sx,sy],[x2,y2]],trail,1.8);star(ctx,sx,sy,4);ctx.globalAlpha=1;
					}
				}
				canvasScale=ctx.getTransform().a;if(prefs.village){focusVillage(ctx);town7(ctx);ctx.restore();}
				ornaments(ctx);showPeek(ctx);
				if (floor.cur.length) drift(ctx, floor, fill, dark);
				surfaces.forEach(function (s) { if (s !== floor) drift(ctx, s, fill, dark); glitter(ctx,s); });
				if(prefs.village){focusVillage(ctx);residents(ctx);life7(ctx);life8(ctx);view9(ctx);reflectPond(ctx);ctx.restore();}
				nature(ctx);performance6(ctx);
				balls.forEach(function (b) { b.above = null; b.tidy = !!b.on; });
				balls.forEach(function (b) { if (b.on) { b.on.above = b; b.on.tidy = true; } });
				/* руки растут из среднего комка (или из нижнего, если комков два) и лежат позади головы */
				var sorted = balls.slice().sort(function (a, b) { return b.y - a.y; });
				sorted.forEach(function (b) {
					blob(ctx, b, fill, b.above);
				});
				sorted.forEach(function (b) {
					if (b.dying || !b.on || (b.above && b.above!==b.rock) || b.rock===b) return;
					portrait(ctx, b);
				});
				ctx.fillStyle = fill;
				snow7(ctx);fx9(ctx);fallout(ctx);if(party&&party.i===0){train(ctx,party);crossing7(ctx,party);}
                dust.forEach(function (d) { ctx.globalAlpha = Math.min(1, d.life / 14); ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, TAU); ctx.fill(); });
				ctx.restore();if(cacheCtx)cacheCtx.drawImage(buf8,0,0,w,viewH());metrics.ms=performance.now()-begin9;drawCost+=metrics.ms;drawCount++;
			},
			destroy: function () {
				if (loginStyle) loginStyle.setProperty('z-index', oldZ, priority);
				listeners.forEach(function (l) { l[0].removeEventListener(l[1], l[2], l[3]); });
				sceneStamps.clear();thaw.clear();finishEdit(false);api.root.style.removeProperty("--wb6-sky");endGallery(); unlock(); sky.remove(); lock.remove(); setCursor(''); balls.length = 0; slides.length = 0; held = null;
			}
		};
	};
})(window, document);
