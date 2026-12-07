/*!
 * Nightfall Snow — original interactive snowfall and snowdrift effect.
 * Copyright (c) Nightfall contributors.
 * Independent implementation; no third-party source code or assets copied.
 */
(function () {
	'use strict';
	var root = document.documentElement, canvas = null, ctx = null, raf = 0, active = false;
	var flakes = [], dust = [], terrain = [], target = [], seasonal = [], seasonDust = [], cols = 0, w = 0, h = 0, dpr = 1, last = 0, spawn = 0, windTime = 0, season = '', pointer = { x: -1000, y: -1000, active: false, down: false, vx: 0, vy: 0 };
	var cfg = { density: 55, wind: 30, pile: 150, interaction: true }, down = false, lastPoint = null;
	var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
	var rnd = function (a, b) { return a + Math.random() * (b - a); };
	function enabled() { var bg = root.getAttribute('data-nf-bg') || ''; return bg === 'snow' || bg === 'leaves' || bg === 'spring' || bg === 'summer'; }
	function currentSeason() { var bg = root.getAttribute('data-nf-bg'); return bg === 'snow' ? 'winter' : bg === 'leaves' ? 'autumn' : bg === 'spring' ? 'spring' : bg === 'summer' ? 'summer' : ''; }
	function moving() { return !reduced && root.getAttribute('data-nf-motion') !== 'off' && !document.hidden; }
	function read() {
		cfg.density = clamp(+(root.getAttribute('data-nf-snow-density') || 55), 0, 100);
		cfg.wind = clamp(+(root.getAttribute('data-nf-snow-wind') || 30), 0, 100);
		cfg.pile = clamp(+(root.getAttribute('data-nf-snow-pile') || 150), 10, 200);
		cfg.interaction = root.getAttribute('data-nf-snow-interaction') !== 'off';
	}
	function resize() {
		if (!canvas) return;
		var old = terrain, oldCols = cols;
		w = Math.max(1, innerWidth); h = Math.max(1, innerHeight); dpr = Math.min(devicePixelRatio || 1, 1.5);
		canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		cols = Math.ceil(w / 8) + 1; terrain = new Array(cols); target = new Array(cols);
		for (var i = 0; i < cols; i++) terrain[i] = target[i] = oldCols ? (old[clamp(Math.round(i * oldCols / cols), 0, oldCols - 1)] || 0) : 0;
	}
	function init() {
		if (canvas || !document.body) return;
		canvas = document.createElement('canvas'); canvas.id = 'nf-snow-canvas'; canvas.setAttribute('aria-hidden', 'true');
		canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2501';
		document.body.appendChild(canvas); ctx = canvas.getContext('2d', { alpha: true }); resize();
		for (var i = 0; i < 90; i++) flake();
	}
	function ground(x) { return terrain[clamp(Math.floor(x / 8), 0, cols - 1)] || 0; }
	function add(x, amount) {
		/* Broad Gaussian footprint creates rounded drifts, not needle peaks. */
		var at = Math.floor(x / 8), radius = 18;
		for (var j = -radius; j <= radius; j++) {
			var k = at + j; if (k < 0 || k >= cols) continue;
			var weight = Math.exp(-(j * j) / 128);
			target[k] = Math.min(h * .24, (target[k] || 0) + amount * 1.1 * weight);
		}
	}
	function flake() {
		if (flakes.length >= 210) return;
		var z = Math.random(), depth = .28 + z * .72;
		flakes.push({ x: rnd(-8, w + 8), y: rnd(-h * .2, -2), r: .65 + z * 2.05, v: (22 + depth * 62 + rnd(0, 10)) / 60,
			depth: depth, drift: rnd(.012, .035), phase: rnd(0, 6.28), alpha: .28 + depth * .62, twinkle: Math.random() < .24 ? rnd(.8, 1.6) : 0, tw: rnd(0, 6.28) });
	}
	function seedFlakeAgain(f) {
		var depth = f.depth;
		f.x = rnd(-8, w + 8); f.y = rnd(-h * .18, -4);
		f.depth = depth; f.r = .65 + depth * 2.05; f.v = (22 + depth * 62 + rnd(0, 10)) / 60;
		f.drift = rnd(.012, .035); f.phase = rnd(0, 6.28); f.alpha = .28 + depth * .62;
		f.twinkle = Math.random() < .24 ? rnd(.8, 1.6) : 0; f.tw = rnd(0, 6.28);
	}
	function puff(x, y, n) {
		for (var i = 0; i < n && dust.length < 70; i++) {
			var a = rnd(Math.PI, Math.PI * 2), s = rnd(.5, 2.4);
			dust.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - rnd(.2, 1.2), r: rnd(.7, 1.8), life: 26 });
		}
	}
	function clear(x, y, radius) {
		if (!cfg.interaction || y < h - Math.max(ground(x) + 54, 76)) return false;
		var at = Math.floor(x / 8), span = Math.ceil(radius / 8), hit = false;
		for (var i = Math.max(0, at - span); i <= Math.min(cols - 1, at + span); i++) {
			var dist = Math.abs(i * 8 - x);
			if (dist <= radius && Math.max(terrain[i], target[i]) > .15) { target[i] = Math.max(0, target[i] - (1 - dist / radius) * 2.4); hit = true; }
		}
		if (hit && Math.random() > .5) puff(x, y, 2);
		return hit;
	}
	function relaxSnow(dt) {
		var next = target.slice(), blend = 1 - Math.pow(.78, dt), follow = 1 - Math.pow(.91, dt);
		for (var i = 2; i < cols - 2; i++) {
			var smooth = (target[i - 2] + 4 * target[i - 1] + 6 * target[i] + 4 * target[i + 1] + target[i + 2]) / 16;
			next[i] = target[i] + (smooth - target[i]) * blend;
		}
		for (var j = 0; j < cols; j++) {
			target[j] = next[j];
			terrain[j] += (target[j] - terrain[j]) * follow;
		}
	}
	function drawGround() {
		var max = Math.max(18, h * .24 * cfg.pile / 200), grad = ctx.createLinearGradient(0, h - max, 0, h);
		var pts = [], i, x, y, mid, px, py;
		grad.addColorStop(0, 'rgba(249,252,255,.98)');
		grad.addColorStop(.34, 'rgba(239,247,255,.99)');
		grad.addColorStop(.7, 'rgba(213,231,250,.98)');
		grad.addColorStop(1, 'rgba(179,207,239,.98)');
		for (i = 0; i < cols; i++) pts.push([i * 8, h - Math.min(terrain[i] || 0, max)]);
		ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(pts[0][0], pts[0][1]);
		for (i = 1; i < pts.length; i++) {
			mid = (pts[i - 1][0] + pts[i][0]) * .5;
			ctx.quadraticCurveTo(pts[i - 1][0], pts[i - 1][1], mid, (pts[i - 1][1] + pts[i][1]) * .5);
		}
		ctx.lineTo(w, h); ctx.closePath(); ctx.fillStyle = grad; ctx.fill();
		ctx.save();
		ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
		for (i = 1; i < pts.length; i++) {
			mid = (pts[i - 1][0] + pts[i][0]) * .5;
			ctx.quadraticCurveTo(pts[i - 1][0], pts[i - 1][1], mid, (pts[i - 1][1] + pts[i][1]) * .5);
		}
		ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
		ctx.strokeStyle = 'rgba(255,255,255,.96)'; ctx.lineWidth = 2.4;
		ctx.shadowColor = 'rgba(88,131,184,.35)'; ctx.shadowBlur = 7; ctx.shadowOffsetY = -1; ctx.stroke();
		ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
		ctx.strokeStyle = 'rgba(105,145,194,.18)'; ctx.lineWidth = 1; ctx.stroke();
		ctx.restore();
		/* A subtle inner highlight makes the drift read as soft powder rather than a flat strip. */
		ctx.save(); ctx.globalAlpha = .22; ctx.fillStyle = '#fff';
		for (i = 0; i < cols; i += 5) {
			x = i * 8; y = h - Math.min(terrain[i] || 0, max);
			ctx.beginPath(); ctx.ellipse(x, y + 8, 8 + (i % 3) * 3, 1.2, 0, 0, Math.PI * 2); ctx.fill();
		}
		ctx.restore();
	}

	function drawTree(x, base, scale, dark) {
		ctx.save(); ctx.translate(x, base); ctx.scale(scale, scale);
		ctx.fillStyle = dark ? '#142c45' : '#477c79';
		ctx.beginPath(); ctx.moveTo(0, -92); ctx.lineTo(-27, -47); ctx.lineTo(-14, -48); ctx.lineTo(-36, -15); ctx.lineTo(-20, -17); ctx.lineTo(-42, 0); ctx.lineTo(42, 0); ctx.lineTo(20, -17); ctx.lineTo(36, -15); ctx.lineTo(14, -48); ctx.lineTo(27, -47); ctx.closePath(); ctx.fill();
		ctx.strokeStyle = dark ? 'rgba(218,239,255,.9)' : 'rgba(255,255,255,.96)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
		ctx.beginPath(); ctx.moveTo(0, -88); ctx.lineTo(-8, -70); ctx.moveTo(-18, -43); ctx.lineTo(3, -49); ctx.moveTo(-25, -12); ctx.lineTo(8, -20); ctx.stroke();
		ctx.fillStyle = '#705a48'; ctx.fillRect(-3, -2, 6, 9);
		ctx.restore();
	}
	function drawSnowman(x, base, scale, dark) {
		ctx.save(); ctx.translate(x, base); ctx.scale(scale, scale);
		ctx.shadowColor = dark ? 'rgba(83,178,255,.38)' : 'rgba(81,129,176,.18)'; ctx.shadowBlur = dark ? 14 : 5;
		ctx.fillStyle = dark ? '#e4f2ff' : '#fff'; ctx.strokeStyle = dark ? 'rgba(116,174,224,.9)' : 'rgba(170,199,222,.9)'; ctx.lineWidth = 1.5;
		ctx.beginPath(); ctx.arc(0, -22, 22, 0, Math.PI*2); ctx.fill(); ctx.stroke();
		ctx.beginPath(); ctx.arc(0, -57, 15, 0, Math.PI*2); ctx.fill(); ctx.stroke();
		ctx.shadowBlur = 0;
		ctx.fillStyle = '#25384b'; ctx.beginPath(); ctx.arc(-5, -60, 1.7, 0, Math.PI*2); ctx.arc(5, -60, 1.7, 0, Math.PI*2); ctx.fill();
		ctx.fillStyle = '#ef9a43'; ctx.beginPath(); ctx.moveTo(0,-55); ctx.lineTo(12,-52); ctx.lineTo(0,-50); ctx.closePath(); ctx.fill();
		ctx.fillStyle = '#c94d58'; ctx.fillRect(-14,-47,28,5); ctx.fillRect(5,-49,6,13);
		ctx.fillStyle = '#354b62'; ctx.beginPath(); ctx.arc(0,-31,2,0,Math.PI*2); ctx.arc(0,-23,2,0,Math.PI*2); ctx.arc(0,-15,2,0,Math.PI*2); ctx.fill();
		ctx.fillStyle = dark ? '#172b43' : '#334b63'; ctx.fillRect(-11,-75,22,4); ctx.fillRect(-8,-89,16,15);
		ctx.restore();
	}
	function drawLamp(x, base, scale, dark) {
		ctx.save(); ctx.translate(x,base); ctx.scale(scale,scale);
		ctx.strokeStyle = dark ? '#9eb9d5' : '#71899e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(0,-66); ctx.lineTo(11,-72); ctx.lineTo(11,-62); ctx.stroke();
		ctx.fillStyle = dark ? 'rgba(255,211,126,.24)' : 'rgba(255,220,150,.2)'; ctx.beginPath(); ctx.arc(11,-58,22,0,Math.PI*2); ctx.fill();
		ctx.fillStyle = '#ffd88a'; ctx.fillRect(7,-64,8,12); ctx.restore();
	}
	function drawWinterScene(now) {
		var dark = root.getAttribute('data-darkmode') === 'true';
		var edge = Math.min(1, w / 900), leftBase = h - 9, rightBase = h - 9;
		if (dark) {
			var glow = ctx.createLinearGradient(0, 0, w * .5, h * .7);
			glow.addColorStop(0, 'rgba(24,83,137,.12)'); glow.addColorStop(.55, 'rgba(34,114,153,.07)'); glow.addColorStop(1, 'rgba(70,57,137,.02)');
			ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h * .65);
			/* Keep aurora in a narrow, low-contrast header band so it never washes out dashboard text. */
			ctx.save();
			ctx.beginPath(); ctx.rect(0, 0, w, Math.min(h * .075, 54)); ctx.clip();
			ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = .075;
			for (var a = 0; a < 2; a++) {
				ctx.beginPath();
				for (var x = -20; x <= w + 20; x += 24) {
					var y = h * (.018 + a * .022) + Math.sin(x * .003 + a * 1.7 + now * .00012) * 7 + Math.sin(x * .007 + a + now * .00008) * 3;
					if (x === -20) ctx.moveTo(x,y); else ctx.lineTo(x,y);
				}
				ctx.strokeStyle = ['#4be0bd','#54b8ef'][a]; ctx.lineWidth = 9; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 12; ctx.stroke();
			}
			ctx.restore();
			ctx.fillStyle = 'rgba(225,242,255,.72)';
			for (var st = 0; st < 26; st++) { var sx = (st * 137.5) % w, sy = (st * 47.3) % Math.max(1,h*.42); ctx.globalAlpha = .35 + (st % 4) * .12; ctx.beginPath(); ctx.arc(sx,sy,st%7===0?1.5:.8,0,Math.PI*2); ctx.fill(); }
			ctx.globalAlpha = 1;
		} else {
			var sun = ctx.createRadialGradient(w*.82,h*.12,2,w*.82,h*.12,Math.min(w,h)*.34);
			sun.addColorStop(0,'rgba(255,239,190,.24)'); sun.addColorStop(1,'rgba(255,255,255,0)');
			ctx.fillStyle = sun; ctx.fillRect(w*.48,0,w*.52,h*.58);
		}
	}
	function drawWinterDecorations() {
		var dark = root.getAttribute('data-darkmode') === 'true';
		var edge = Math.min(1, w / 900);
		function baseAt(x, inset) { return h - Math.min(ground(x), h * .24) + (inset || 3); }
		if (w > 520) {
			drawTree(w*.035, baseAt(w*.035, 5), .65*edge, dark);
			drawTree(w*.965, baseAt(w*.965, 5), .72*edge, dark);
			drawTree(w*.115, baseAt(w*.115, 5), .42*edge, dark);
			drawTree(w*.885, baseAt(w*.885, 5), .45*edge, dark);
			drawSnowman(w*.075, baseAt(w*.075, 5), .72*edge, dark);
			drawSnowman(w*.925, baseAt(w*.925, 5), .76*edge, dark);
			drawLamp(w*.16, baseAt(w*.16, 3), .72*edge, dark);
			drawLamp(w*.84, baseAt(w*.84, 3), .72*edge, dark);
		} else {
			drawSnowman(w*.12, baseAt(w*.12, 5), .62, dark);
			drawTree(w*.94, baseAt(w*.94, 5), .58, dark);
		}
	}

	function seedSeasonParticle(p, initial) {
		p.x = rnd(0, w); p.y = initial ? rnd(0, h) : rnd(-24, -4);
		p.vx = rnd(-.45, .45); p.vy = rnd(.35, 1.25); p.phase = rnd(0, 6.28);
		p.rot = rnd(0, 6.28); p.spin = rnd(-.045, .045); p.size = rnd(4, 10);
		p.alpha = rnd(.48, .92); p.color = Math.floor(rnd(0, 5));
		if (season === 'summer') {
			/* Use the same firefly particle model as the existing entrance animation. */
			p.ang = rnd(0, 6.28); p.sp = rnd(.15, .5);
			p.ph = rnd(0, 6.28); p.tw = rnd(.6, 2); p.r = rnd(3, 9);
		}
	}
	function initSeason() {
		seasonal = []; seasonDust = [];
		var count = season === 'autumn' ? 62 : season === 'spring' ? 48 :
			season === 'summer' ? Math.max(18, Math.min(44, Math.round(w * h / 40000))) : 0;
		for (var i = 0; i < count; i++) { var p = {}; seedSeasonParticle(p, true); seasonal.push(p); }
	}
	function drawLeaf(p) {
		var colors = ['#d9480f', '#f59f00', '#c92a2a', '#e67700', '#a8431a'];
		ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(p.size / 9, p.size / 9);
		ctx.globalAlpha = p.alpha; ctx.fillStyle = colors[p.color];
		ctx.beginPath(); ctx.moveTo(0, -10); ctx.bezierCurveTo(10, -7, 10, 6, 0, 11); ctx.bezierCurveTo(-10, 6, -10, -7, 0, -10); ctx.fill();
		ctx.strokeStyle = 'rgba(65,35,15,.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, 9); ctx.stroke(); ctx.restore();
	}
	function drawPetal(p) {
		ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(p.size / 8, p.size / 8);
		ctx.globalAlpha = p.alpha; ctx.fillStyle = ['#ffc1d5', '#ffd8e5', '#f6a9c5', '#fff0f4', '#f8b7cc'][p.color];
		ctx.beginPath(); ctx.moveTo(0, -9); ctx.bezierCurveTo(9, -8, 10, 4, 0, 10); ctx.bezierCurveTo(-10, 4, -9, -8, 0, -9); ctx.fill();
		ctx.restore();
	}
	function summerAccentRgb() {
		var hex = (getComputedStyle(root).getPropertyValue('--nf-accent') || '').trim().replace(/^#/, '');
		if (hex.length === 3) hex = hex.replace(/(.)/g, '$1$1');
		if (!/^[0-9a-f]{6}$/i.test(hex)) return '255,220,130';
		var rgb = [ parseInt(hex.substr(0, 2), 16), parseInt(hex.substr(2, 2), 16), parseInt(hex.substr(4, 2), 16) ];
		if (root.getAttribute('data-darkmode') === 'true')
			rgb = rgb.map(function (v) { return Math.round(v + (255 - v) * .35); });
		return rgb.join(',');
	}
	function drawSummerFireflies(now) {
		/* Reuse the established "Светлячки" animation from the entrance screen. */
		var rgb = summerAccentRgb(), i, p, dx, dy, dist, glow, alpha;
		for (i = 0; i < seasonal.length; i++) {
			p = seasonal[i];
			if (moving()) {
				p.ang += Math.sin(now * .0004 + p.ph) * .03;
				dx = pointer.active ? pointer.x - p.x : -10000;
				dy = pointer.active ? pointer.y - p.y : -10000;
				dist = Math.sqrt(dx * dx + dy * dy);
				if (dist < 220 && dist > 1) { p.x += dx / dist * .35; p.y += dy / dist * .35; }
				p.x += Math.cos(p.ang) * p.sp; p.y += Math.sin(p.ang) * p.sp;
				if (p.x < -20) p.x = w + 20; else if (p.x > w + 20) p.x = -20;
				if (p.y < -20) p.y = h + 20; else if (p.y > h + 20) p.y = -20;
			}
			alpha = .25 + .75 * Math.pow(Math.sin(now * .001 * p.tw + p.ph) * .5 + .5, 2);
			glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3.2);
			glow.addColorStop(0, 'rgba(' + rgb + ',' + (alpha * .55).toFixed(3) + ')');
			glow.addColorStop(.35, 'rgba(' + rgb + ',' + (alpha * .28).toFixed(3) + ')');
			glow.addColorStop(1, 'rgba(' + rgb + ',0)');
			ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3.2, 0, Math.PI * 2); ctx.fill();
		}
	}
	function seasonFrame(now) {
		var dt = clamp((last ? now - last : 16.67) / 16.67, .5, 2.5); last = now;
		ctx.clearRect(0, 0, w, h);
		var dark = root.getAttribute('data-darkmode') === 'true';
		/* Soft environmental light; deliberately subtle behind dashboard content. */
		if (season === 'autumn') {
			var sun = ctx.createRadialGradient(w*.82,h*.16,2,w*.82,h*.16,Math.min(w,h)*.45);
			sun.addColorStop(0, dark ? 'rgba(255,173,75,.16)' : 'rgba(255,195,105,.22)'); sun.addColorStop(1,'rgba(255,255,255,0)');
			ctx.fillStyle = sun; ctx.fillRect(w*.4,0,w*.6,h*.72);
		} else if (season === 'spring') {
			var bloom = ctx.createRadialGradient(w*.5,0,2,w*.5,0,Math.min(w,h)*.65);
			bloom.addColorStop(0, dark ? 'rgba(255,153,194,.12)' : 'rgba(255,176,205,.19)'); bloom.addColorStop(1,'rgba(255,255,255,0)');
			ctx.fillStyle = bloom; ctx.fillRect(0,0,w,h*.7);
		}
		for (var i = seasonal.length - 1; i >= 0; i--) {
			var p = seasonal[i];
			if (season === 'summer') continue;
			if (moving()) {
				p.phase += .025 * dt; p.rot += p.spin * dt;
				var breeze = Math.sin(now * .00035 + p.phase) * (season === 'autumn' ? 1.15 : .62);
				p.vx += breeze * .018 * dt; p.vx *= .994;
				p.vy += (season === 'autumn' ? .006 : .002) * dt;
				p.x += p.vx * dt; p.y += (p.vy + Math.sin(p.phase) * .28) * dt;
				/* A broad radial gust plus tangential swirl makes hover and touch interaction visible. */
				if (pointer.active) {
					var dx = p.x - pointer.x, dy = p.y - pointer.y;
					var dist = Math.sqrt(dx * dx + dy * dy), radius = pointer.down ? 205 : 165;
					if (dist < radius && dist > 1) {
						var force = (1 - dist / radius) * (pointer.down ? 4.8 : 3.2);
						var tangent = (pointer.down ? .95 : .62) * force;
						p.vx += dx / dist * force * dt - dy / dist * tangent * dt + pointer.vx * .035;
						p.vy += dy / dist * force * dt + dx / dist * tangent * dt + pointer.vy * .025;
						p.rot += (dx >= 0 ? 1 : -1) * force * .11;
					}
				}
			}
			if (season === 'autumn') drawLeaf(p);
			else drawPetal(p);
			if (season !== 'summer' && (p.y > h + 24 || p.x < -40 || p.x > w + 40)) {
				/* Fallen leaves/petals settle briefly near the bottom, then return to the breeze. */
				if (season === 'autumn' && p.y > h + 24 && Math.random() < .55) {
					p.y = h - rnd(3, 18); p.x = clamp(p.x, 0, w); p.vx = 0; p.vy = 0;
				} else seedSeasonParticle(p, false);
			}
		}
		if (season === 'summer') drawSummerFireflies(now);
		/* A thin, irregular carpet makes autumn accumulation visible without obscuring controls. */
		if (season === 'autumn') {
			ctx.save(); ctx.globalAlpha = .55;
			for (var k = 0; k < 34; k++) {
				var lx = (k * 71.7) % w, ly = h - 3 - (Math.sin(k * 2.3) + 1) * 5;
				ctx.save(); ctx.translate(lx, ly); ctx.rotate(k * 1.7); ctx.fillStyle = ['#b94b18','#e28b16','#a93b25'][k % 3];
				ctx.beginPath(); ctx.ellipse(0,0,5,2.4,0,0,Math.PI*2); ctx.fill(); ctx.restore();
			}
			ctx.restore();
		}
		if (moving()) raf = requestAnimationFrame(frame);
	}
	function frame(now) {
		raf = 0; if (!active || !enabled() || document.hidden) return;
		if (season !== 'winter') { seasonFrame(now); return; }
		var animate = moving(), elapsed = last ? now - last : 16.67;
		/* Keep ordinary delayed frames from being discarded; that caused visible snowfall hitches. */
		var dt = clamp(elapsed / 16.67, .5, 3); last = now;
		ctx.clearRect(0, 0, w, h);
		if (animate) { spawn += dt * cfg.density * .022; while (spawn >= 1) { flake(); spawn--; } windTime += dt; }
		for (var i = flakes.length - 1; i >= 0; i--) {
			var f = flakes[i];
			if (animate) { f.phase += dt * f.drift; f.tw += dt * 2.4; f.x += (Math.sin(f.phase) * .42 * f.depth + Math.sin(windTime * .008) * cfg.wind * .012) * dt; f.y += f.v * dt * (1 + cfg.wind * .002); }
			if (f.y >= h - ground(f.x) - f.r && f.y < h) { add(f.x, .3 + f.depth * .55); if (animate && f.depth > .72 && Math.random() > .86) puff(f.x, h - ground(f.x), 3); seedFlakeAgain(f); continue; }
			if (f.x < -16) f.x = w + 8; if (f.x > w + 16) f.x = -8;
			var pulse = f.twinkle ? .88 + .12 * Math.sin(f.tw * f.twinkle) : 1;
			ctx.globalAlpha = f.alpha * pulse;
			/* Lightweight particle rendering avoids hundreds of per-frame gradient allocations. */
			ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
			if (f.depth > .78) {
				ctx.globalAlpha = f.alpha * .16;
				ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 2.1, 0, Math.PI * 2); ctx.fill();
			}
		}
		relaxSnow(dt);
		ctx.globalAlpha = 1;
		for (var p = dust.length - 1; p >= 0; p--) {
			var q = dust[p]; if (animate) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += .07 * dt; q.life -= dt; }
			if (q.life <= 0) { dust.splice(p, 1); continue; }
			ctx.globalAlpha = Math.min(1, q.life / 26); ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
		}
		ctx.globalAlpha = 1; drawWinterScene(now); drawGround(); drawWinterDecorations();
		if (animate) raf = requestAnimationFrame(frame);
	}
	function stop() {
		active = false; if (raf) cancelAnimationFrame(raf); raf = 0; last = 0;
		if (ctx) ctx.clearRect(0, 0, w, h);
	}
	function sync() {
		if (!enabled()) { stop(); season = ''; return; }
		init(); read();
		var nextSeason = currentSeason();
		if (season !== nextSeason) { season = nextSeason; initSeason(); }
		active = true; last = 0;
		if (raf) cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
	}
	function stopClearing() {
		down = false; lastPoint = null;
	}
	document.addEventListener('pointerdown', function (ev) {
		if (active && season !== 'winter') { pointer.x = ev.clientX; pointer.y = ev.clientY; pointer.active = true; pointer.down = true; pointer.vx = 0; pointer.vy = 0; return; }
		/* Touch devices clear on contact; mouse and pen use hover only. */
		if (!active || !cfg.interaction || ev.pointerType !== 'touch') return;
		var x = ev.clientX, y = ev.clientY;
		if (y < h - Math.max(ground(x) + 54, 76)) return;
		down = true; lastPoint = { x: x, y: y };
		clear(x, y, 42);
	}, { passive: true });
	document.addEventListener('pointermove', function (ev) {
		if (active && season !== 'winter') {
			var sx = ev.clientX, sy = ev.clientY, dxs = sx - pointer.x, dys = sy - pointer.y;
			pointer.vx = clamp(dxs, -36, 36); pointer.vy = clamp(dys, -36, 36);
			pointer.x = sx; pointer.y = sy; pointer.active = true;
			if (ev.pointerType === 'touch') pointer.down = true;
			return;
		}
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
	['pointerup', 'pointercancel', 'blur'].forEach(function (name) { window.addEventListener(name, function () { stopClearing(); pointer.down = false; pointer.active = false; pointer.vx = 0; pointer.vy = 0; }); });
	document.addEventListener('pointerleave', function (ev) { if (ev.pointerType === 'mouse') pointer.active = false; });
	document.addEventListener('visibilitychange', function () {
		if (document.hidden) { stopClearing(); pointer.active = false; pointer.down = false; if (raf) cancelAnimationFrame(raf); raf = 0; last = 0; }
		else if (active && moving()) raf = requestAnimationFrame(frame);
	});
	window.addEventListener('resize', function () { if (active) { resize(); if (!raf) raf = requestAnimationFrame(frame); } }, { passive: true });
	document.addEventListener('nf-prefs', sync);
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sync, { once: true }); else sync();
})();
