/*!
 * Nightfall Snow — original interactive snowfall and snowdrift effect.
 * Copyright (c) Nightfall contributors.
 * Independent implementation; no third-party source code or assets copied.
 */
(function () {
	'use strict';
	var root = document.documentElement, canvas = null, ctx = null, raf = 0, active = false;
	var flakes = [], dust = [], terrain = [], cols = 0, w = 0, h = 0, dpr = 1, last = 0, spawn = 0;
	var cfg = { density: 55, wind: 30, pile: 65, interaction: true }, down = false, lastPoint = null;
	var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
	var rnd = function (a, b) { return a + Math.random() * (b - a); };
	function enabled() { return root.getAttribute('data-nf-bg') === 'snow'; }
	function moving() { return !reduced && root.getAttribute('data-nf-motion') !== 'off' && !document.hidden; }
	function read() {
		cfg.density = clamp(+(root.getAttribute('data-nf-snow-density') || 55), 0, 100);
		cfg.wind = clamp(+(root.getAttribute('data-nf-snow-wind') || 30), 0, 100);
		cfg.pile = clamp(+(root.getAttribute('data-nf-snow-pile') || 65), 10, 100);
		cfg.interaction = root.getAttribute('data-nf-snow-interaction') !== 'off';
	}
	function resize() {
		if (!canvas) return;
		var old = terrain, oldCols = cols;
		w = Math.max(1, innerWidth); h = Math.max(1, innerHeight); dpr = Math.min(devicePixelRatio || 1, 1.5);
		canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		cols = Math.ceil(w / 3) + 1; terrain = new Array(cols);
		for (var i = 0; i < cols; i++) terrain[i] = oldCols ? (old[clamp(Math.round(i * oldCols / cols), 0, oldCols - 1)] || 0) : Math.max(0, 3 + Math.sin(i * .08) * 2 + Math.sin(i * .021) * 2);
	}
	function init() {
		if (canvas || !document.body) return;
		canvas = document.createElement('canvas'); canvas.id = 'nf-snow-canvas'; canvas.setAttribute('aria-hidden', 'true');
		canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2501';
		document.body.appendChild(canvas); ctx = canvas.getContext('2d', { alpha: true }); resize();
		for (var i = 0; i < 18; i++) flakes.push({ x: rnd(0, w), y: rnd(0, h * .82), r: rnd(.8, 2), v: rnd(.5, 1.5), d: rnd(-.3, .3), p: rnd(0, 6.28), a: rnd(.35, .8) });
	}
	function ground(x) { return terrain[clamp(Math.floor(x / 3), 0, cols - 1)] || 0; }
	function add(x, amount) {
		var at = Math.floor(x / 3), radius = 2;
		for (var j = -radius; j <= radius; j++) {
			var k = at + j; if (k < 0 || k >= cols) continue;
			terrain[k] = Math.min(h * .22, (terrain[k] || 0) + amount * 2.8 * (1 - Math.abs(j) / 3));
		}
	}
	function flake() {
		if (flakes.length >= 190) return;
		var z = Math.random();
		flakes.push({ x: rnd(-8, w + 8), y: rnd(-h * .15, -2), r: .9 + z * 2.1, v: 1.0 + z * 2.0,
			d: rnd(-.3, .3), p: rnd(0, 6.28), a: .4 + z * .55 });
	}
	function puff(x, y, n) {
		for (var i = 0; i < n && dust.length < 70; i++) {
			var a = rnd(Math.PI, Math.PI * 2), s = rnd(.5, 2.4);
			dust.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - rnd(.2, 1.2), r: rnd(.7, 1.8), life: 26 });
		}
	}
	function clear(x, y, radius) {
		if (!cfg.interaction || y < h - Math.max(ground(x) + 54, 76)) return false;
		var at = Math.floor(x / 3), span = Math.ceil(radius / 3), hit = false;
		for (var i = Math.max(0, at - span); i <= Math.min(cols - 1, at + span); i++) {
			var dist = Math.abs(i * 3 - x);
			if (dist <= radius && terrain[i] > 0) { terrain[i] = Math.max(0, terrain[i] - (1 - dist / radius) * 2.8); hit = true; }
		}
		if (hit && Math.random() > .5) puff(x, y, 2);
		return hit;
	}
	function drawGround() {
		var max = Math.max(24, h * .16 * cfg.pile / 65), grad = ctx.createLinearGradient(0, h - max, 0, h);
		grad.addColorStop(0, 'rgba(249,252,255,.91)'); grad.addColorStop(.4, 'rgba(226,239,253,.96)'); grad.addColorStop(1, 'rgba(185,211,240,.98)');
		ctx.beginPath(); ctx.moveTo(0, h);
		for (var i = 0; i < cols; i++) ctx.lineTo(i * 3, h - Math.min(terrain[i] || 0, max));
		ctx.lineTo(w, h); ctx.closePath(); ctx.fillStyle = grad; ctx.fill();
		ctx.beginPath();
		for (var j = 0; j < cols; j++) { var x = j * 3, y = h - Math.min(terrain[j] || 0, max); if (!j) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
		ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2; ctx.stroke();
		ctx.strokeStyle = 'rgba(117,163,213,.22)'; ctx.lineWidth = 5; ctx.stroke();
	}
	function frame(now) {
		raf = 0; if (!active || !enabled() || document.hidden) return;
		var animate = moving(), dt = last ? Math.min(2, (now - last) / 16.67) : 1; last = now;
		ctx.clearRect(0, 0, w, h);
		if (animate) { spawn += dt * cfg.density * .024; while (spawn >= 1) { flake(); spawn--; } }
		for (var i = flakes.length - 1; i >= 0; i--) {
			var f = flakes[i];
			if (animate) { f.p += .018 * dt; f.x += (f.d + Math.sin(f.p) * .4 + cfg.wind * .024) * dt; f.y += f.v * dt; }
			if (f.y >= h - ground(f.x) - f.r && f.y < h) { add(f.x, f.r * .8); flakes.splice(i, 1); continue; }
			if (f.x < -16) f.x = w + 8; if (f.x > w + 16) f.x = -8;
			ctx.globalAlpha = f.a; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
		}
		ctx.globalAlpha = 1;
		for (var p = dust.length - 1; p >= 0; p--) {
			var q = dust[p]; if (animate) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += .07 * dt; q.life -= dt; }
			if (q.life <= 0) { dust.splice(p, 1); continue; }
			ctx.globalAlpha = Math.min(1, q.life / 26); ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
		}
		ctx.globalAlpha = 1; drawGround();
		if (animate) raf = requestAnimationFrame(frame);
	}
	function stop() {
		active = false; if (raf) cancelAnimationFrame(raf); raf = 0; last = 0;
		if (ctx) ctx.clearRect(0, 0, w, h);
	}
	function sync() {
		if (!enabled()) { stop(); return; }
		init(); read(); active = true; last = 0;
		if (raf) cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
	}
	function stopClearing() {
		down = false; lastPoint = null;
	}
	document.addEventListener('pointerdown', function (ev) {
		/* Touch devices clear on contact; mouse and pen use hover only. */
		if (!active || !cfg.interaction || ev.pointerType !== 'touch') return;
		var x = ev.clientX, y = ev.clientY;
		if (y < h - Math.max(ground(x) + 54, 76)) return;
		down = true; lastPoint = { x: x, y: y };
		clear(x, y, 42);
	}, { passive: true });
	document.addEventListener('pointermove', function (ev) {
		if (!active || !cfg.interaction) return;
		var x = ev.clientX, y = ev.clientY;
		if (ev.pointerType === 'mouse' || ev.pointerType === 'pen') {
			/* Hover gently brushes away the drift without cancelling clicks,
			 * text selection, scrolling, or other browser interactions. */
			clear(x, y, ev.pointerType === 'pen' ? 42 : 34);
			return;
		}
		if (ev.pointerType !== 'touch' || !down || !lastPoint) return;
		var dx = x - lastPoint.x, dy = y - lastPoint.y;
		var steps = Math.max(1, Math.ceil(Math.sqrt(dx * dx + dy * dy) / 8));
		for (var i = 1; i <= steps; i++) clear(lastPoint.x + dx * i / steps, lastPoint.y + dy * i / steps, 42);
		lastPoint = { x: x, y: y };
	}, { passive: true });
	['pointerup', 'pointercancel', 'blur'].forEach(function (name) { window.addEventListener(name, stopClearing); });
	document.addEventListener('visibilitychange', function () {
		if (document.hidden) { stopClearing(); if (raf) cancelAnimationFrame(raf); raf = 0; last = 0; }
		else if (active && moving()) raf = requestAnimationFrame(frame);
	});
	window.addEventListener('resize', function () { if (active) { resize(); if (!raf) raf = requestAnimationFrame(frame); } }, { passive: true });
	document.addEventListener('nf-prefs', sync);
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sync, { once: true }); else sync();
})();
