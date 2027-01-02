/*!
 * Nightfall seasonal effects core.
 * Shared canvas lifecycle, DPI sizing, visibility and pointer handling.
 */
(function (window, document) {
	'use strict';
	var root = document.documentElement;
	var modules = window.NFSeasonModules = window.NFSeasonModules || {};
	var canvas, ctx, active = null, activeName = '', raf = 0, width = 1, height = 1, dpr = 1;
	var last = 0, pointer = { x: -1000, y: -1000, vx: 0, vy: 0, active: false, down: false, type: '' };
	var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
	var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
	var random = function (a, b) { return a + Math.random() * (b - a); };
	function seasonName() {
		if (root.getAttribute('data-nf-decor') === 'off') return '';
		var login = document.body && document.body.classList.contains('nf-blank');
		var value = login ? (root.getAttribute('data-nf-login-season') || 'off') : (root.getAttribute('data-nf-bg') || '');
		if (login && value === 'off') return '';
		return value === 'snow' ? 'winter' : value === 'leaves' ? 'autumn' : value;
	}
	function motionAllowed() { return !(reduced && reduced.matches) && root.getAttribute('data-nf-motion') !== 'off' && !document.hidden; }
	function settings() {
		return {
			density: clamp(+(root.getAttribute('data-nf-snow-density') || 55), 0, 100),
			wind: clamp(+(root.getAttribute('data-nf-snow-wind') || 30), 0, 100),
			pile: clamp(+(root.getAttribute('data-nf-snow-pile') || 150), 10, 200),
			interaction: root.getAttribute('data-nf-snow-interaction') !== 'off' && root.getAttribute('data-nf-world-interact') !== 'off'
		};
	}
	function mobileSnowExtension() {
		if (!window.matchMedia || !window.matchMedia('(max-width: 767px)').matches || seasonName() !== 'winter' || !document.body) return 0;
		var probe = document.createElement('div');
		probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding-bottom:env(safe-area-inset-bottom, 0px)';
		document.body.appendChild(probe);
		var safe = parseFloat(window.getComputedStyle(probe).paddingBottom) || 0;
		probe.parentNode.removeChild(probe);
		/* iOS Safari can report a zero safe-area inset when viewport-fit is not cover.
		   Keep the winter snow canvas extending below the visual viewport in that case. */
		return Math.max(safe, 120);
	}
	function resize() {
		if (!ctx) return;
		width = Math.max(1, window.innerWidth || 1);
		var extension = mobileSnowExtension();
		height = Math.max(1, window.innerHeight || 1) + extension;
		dpr = Math.min(window.devicePixelRatio || 1, 1.5);
		if (/^(winter|spring|summer|autumn)$/.test(seasonName())) {
			var low = width < 768 || root.getAttribute('data-nf-world-quality') === 'eco';
			dpr = Math.min(dpr, Math.sqrt((low ? 830000 : 3100000)/(width*height)));
		}
		canvas.width = Math.round(width * dpr);
		canvas.height = Math.round(height * dpr);
		canvas.style.width = width + 'px';
		canvas.style.height = height + 'px';
		canvas.style.bottom = extension ? (-extension) + 'px' : '0px';
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		if (active && active.resize) active.resize(width, height, dpr);
	}
	function makeCanvas() {
		if (canvas || !document.body) return;
		canvas = document.createElement('canvas');
		canvas.id = 'nf-snow-canvas';
		canvas.setAttribute('aria-hidden', 'true');
		canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:0';
		document.body.appendChild(canvas);
		ctx = canvas.getContext('2d', { alpha: true });
	}
	function stopFrame() {
		if (raf) window.cancelAnimationFrame(raf);
		raf = 0;
	}
	function destroySeason() {
		if (active && active.destroy) active.destroy();
		active = null;
		activeName = '';
		if (canvas) canvas.width = canvas.height = 0;
	}
	function frame(now) {
		raf = 0;
		if (!active || document.hidden) return;
		var force = !last, cfg = settings();
		var dt = clamp((last ? now - last : 16.67) / 16.67, 0.25, 2.5);
		last = now;
		var animate = motionAllowed();
		if (active.update) active.update(dt, now, animate, pointer, cfg);
		/* Pointer velocity is an impulse, not a permanent force while the cursor is still. */
		pointer.vx *= 0.72; pointer.vy *= 0.72;
		if (Math.abs(pointer.vx) < 0.05) pointer.vx = 0;
		if (Math.abs(pointer.vy) < 0.05) pointer.vy = 0;
		if (ctx && (!active.shouldDraw || active.shouldDraw(force || !animate))) {
			ctx.clearRect(0, 0, width, height);
			if (active.draw) active.draw(ctx, width, height, now, pointer, cfg);
		}
		if (animate) raf = window.requestAnimationFrame(frame);
	}
	function start() {
		var next = seasonName();
		if (!Object.prototype.hasOwnProperty.call(modules, next)) {
			stopFrame(); destroySeason();
			return;
		}
		makeCanvas();
		if (!ctx) return;
		if (next !== activeName) {
			stopFrame(); destroySeason();
			resize();
			activeName = next;
			var api = {
				width: width, height: height, dpr: dpr, root: root,
				random: random, clamp: clamp, settings: settings,
				pointer: pointer,
				redrawStatic: function () {
					if (!raf && !document.hidden && !motionAllowed()) {
						last = 0; raf = window.requestAnimationFrame(frame);
					}
				}
			};
			api.world = next === 'winter' && !!window.NFScenery && !document.body.classList.contains('nf-blank');
			active = modules[next](api);
			if (next === 'winter' && window.NFScenery) active = window.NFScenery.winter(api, active);
			if (active && active.resize) active.resize(width, height, dpr);
		}
		if (!active) return;
		stopFrame(); last = 0;
		/* Draw once even with reduced motion or the user's motion setting disabled. */
		raf = window.requestAnimationFrame(frame);
	}
	function pointerMove(ev) {
		var x = ev.clientX, y = ev.clientY;
		pointer.vx = clamp(x - pointer.x, -36, 36);
		pointer.vy = clamp(y - pointer.y, -36, 36);
		pointer.x = x; pointer.y = y;
		pointer.active = true; pointer.type = ev.pointerType || 'mouse';
	}
	document.addEventListener('pointermove', pointerMove, { passive: true });
	document.addEventListener('pointerdown', function (ev) {
		pointerMove(ev); pointer.down = true;
	}, { passive: true });
	['pointerup', 'pointercancel'].forEach(function (name) {
		window.addEventListener(name, function () {
			pointer.down = false; pointer.active = false; pointer.vx = 0; pointer.vy = 0;
		});
	});
	document.addEventListener('pointerleave', function (ev) {
		if (ev.pointerType === 'mouse') pointer.active = false;
	});
	window.addEventListener('blur', function () {
		pointer.active = false; pointer.down = false; pointer.vx = pointer.vy = 0;
	});
	document.addEventListener('visibilitychange', function () {
		if (document.hidden) { stopFrame(); last = 0; pointer.active = false; pointer.down = false; }
		else start();
	});
	window.addEventListener('resize', function () { if (active) resize(); start(); }, { passive: true });
	if (reduced && reduced.addEventListener) reduced.addEventListener('change', start);
	if (window.MutationObserver) {
		new MutationObserver(function () {
			if (active && !document.hidden && !motionAllowed()) start();
		}).observe(root, {attributes:true, attributeFilter:['data-darkmode']});
	}
	var quality = root.getAttribute('data-nf-world-quality'), density = root.getAttribute('data-nf-ui-season-density');
	document.addEventListener('nf-prefs', function () {
		var next = root.getAttribute('data-nf-world-quality');
		var d = root.getAttribute('data-nf-ui-season-density');
		if (active && (quality !== next || (density !== d && /^(spring|autumn)$/.test(activeName)))) resize();
		quality = next; density = d; start();
	});
	document.addEventListener('nf-season-ready', start);
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
	else start();
})(window, document);
