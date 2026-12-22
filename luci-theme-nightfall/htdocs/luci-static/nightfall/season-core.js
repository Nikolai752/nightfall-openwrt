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
	var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
	var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
	var random = function (a, b) { return a + Math.random() * (b - a); };
	function seasonName() {
		var login = document.body && document.body.classList.contains('nf-blank');
		var value = login ? (root.getAttribute('data-nf-login-season') || 'off') : (root.getAttribute('data-nf-bg') || '');
		if (login && value === 'off') return '';
		return value === 'snow' ? 'winter' : value === 'leaves' ? 'autumn' : value;
	}
	function motionAllowed() { return !reduced && root.getAttribute('data-nf-motion') !== 'off' && !document.hidden; }
	function settings() {
		return {
			density: clamp(+(root.getAttribute('data-nf-snow-density') || 55), 0, 100),
			wind: clamp(+(root.getAttribute('data-nf-snow-wind') || 30), 0, 100),
			pile: clamp(+(root.getAttribute('data-nf-snow-pile') || 150), 10, 200),
			interaction: root.getAttribute('data-nf-snow-interaction') !== 'off'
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
		if (!canvas) return;
		width = Math.max(1, window.innerWidth || 1);
		var extension = mobileSnowExtension();
		height = Math.max(1, window.innerHeight || 1) + extension;
		dpr = Math.min(window.devicePixelRatio || 1, 1.5);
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
		if (ctx) resize();
	}
	function stopFrame() {
		if (raf) window.cancelAnimationFrame(raf);
		raf = 0;
	}
	function destroySeason() {
		if (active && active.destroy) active.destroy();
		active = null;
		activeName = '';
		if (ctx) ctx.clearRect(0, 0, width, height);
	}
	function frame(now) {
		raf = 0;
		if (!active || document.hidden) return;
		var dt = clamp((last ? now - last : 16.67) / 16.67, 0.25, 2.5);
		last = now;
		var animate = motionAllowed();
		if (active.update) active.update(dt, now, animate, pointer, settings());
		/* Pointer velocity is an impulse, not a permanent force while the cursor is still. */
		pointer.vx *= 0.72; pointer.vy *= 0.72;
		if (Math.abs(pointer.vx) < 0.05) pointer.vx = 0;
		if (Math.abs(pointer.vy) < 0.05) pointer.vy = 0;
		if (ctx) {
			ctx.clearRect(0, 0, width, height);
			if (active.draw) active.draw(ctx, width, height, now, pointer, settings());
		}
		if (animate) raf = window.requestAnimationFrame(frame);
	}
	function start() {
		var next = seasonName();
		if (!modules[next]) {
			stopFrame(); destroySeason();
			return;
		}
		makeCanvas();
		if (!ctx) return;
		if (next !== activeName) {
			stopFrame(); destroySeason();
			activeName = next;
			active = modules[next]({
				width: width, height: height, dpr: dpr, root: root,
				random: random, clamp: clamp, settings: settings,
				pointer: pointer
			});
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
	window.addEventListener('resize', function () { resize(); start(); }, { passive: true });
	document.addEventListener('nf-prefs', start);
	document.addEventListener('nf-season-ready', start);
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
	else start();
})(window, document);
