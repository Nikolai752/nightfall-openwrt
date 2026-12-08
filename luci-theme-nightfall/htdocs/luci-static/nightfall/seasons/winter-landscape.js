/*!
 * Nightfall winter landscape — decorative mountains and distant fir forest.
 * Main theme only. Login page intentionally keeps snowfall and accumulation only.
 */
(function (window, document) {
	'use strict';
	var root = document.documentElement, canvas = null, ctx = null, raf = 0;
	var w = 1, h = 1, dpr = 1;
	function enabled() {
		var mobile = window.matchMedia && window.matchMedia('(max-width: 767px)').matches;
		return !!(!mobile && document.body && !document.body.classList.contains('nf-blank') &&
			root.getAttribute('data-nf-bg') === 'snow');
	}
	function motionAllowed() {
		return root.getAttribute('data-nf-motion') !== 'off' &&
			!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) &&
			!document.hidden;
	}
	function resize() {
		if (!canvas || !ctx) return;
		w = Math.max(1, window.innerWidth || 1);
		h = Math.max(1, window.innerHeight || 1);
		dpr = Math.min(window.devicePixelRatio || 1, 1.5);
		canvas.width = Math.round(w * dpr);
		canvas.height = Math.round(h * dpr);
		canvas.style.width = w + 'px';
		canvas.style.height = h + 'px';
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	}
	function ensureCanvas() {
		if (canvas || !document.body) return;
		canvas = document.createElement('canvas');
		canvas.id = 'nf-winter-landscape';
		canvas.setAttribute('aria-hidden', 'true');
		canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:0';
		document.body.appendChild(canvas);
		ctx = canvas.getContext('2d', { alpha: true });
		resize();
	}
	function stop() {
		if (raf) window.cancelAnimationFrame(raf);
		raf = 0;
	}
	function removeCanvas() {
		stop();
		if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
		canvas = ctx = null;
	}
	function frame(now) {
		raf = 0;
		if (!enabled() || !ctx) { removeCanvas(); return; }
		ctx.clearRect(0, 0, w, h);
		drawWinterLandscape(ctx, now || 0, root.getAttribute('data-darkmode') === 'true');
		if (motionAllowed()) raf = window.requestAnimationFrame(frame);
	}
	function start() {
		if (!enabled()) { removeCanvas(); return; }
		ensureCanvas();
		if (!ctx) return;
		if (!raf) frame(0);
	}
function drawWinterLandscape(ctx, now, dark) {
			/* A translucent full-screen colour wash blends the winter scene into the theme. */
			var sky = ctx.createLinearGradient(0, 0, 0, h);
			sky.addColorStop(0, dark ? 'rgba(11,28,49,.46)' : 'rgba(196,220,239,.28)');
			sky.addColorStop(.42, dark ? 'rgba(26,57,84,.34)' : 'rgba(215,232,245,.22)');
			sky.addColorStop(.78, dark ? 'rgba(45,82,111,.26)' : 'rgba(226,239,249,.18)');
			sky.addColorStop(1, 'rgba(206,229,247,.16)');
			ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
			/* Broad, soft aurora curtains: blurred colour bands rather than hard ribbons. */
			if (dark) {
				ctx.save(); ctx.globalCompositeOperation = 'screen';
				for (var a = 0; a < 3; a++) {
					var band = ctx.createLinearGradient(0, h * (.06 + a * .055), 0, h * (.30 + a * .055));
					band.addColorStop(0, 'rgba(70,210,190,0)');
					band.addColorStop(.42, a === 1 ? 'rgba(70,178,205,.105)' : 'rgba(77,178,166,.075)');
					band.addColorStop(1, 'rgba(86,154,206,0)');
					ctx.fillStyle = band;
					ctx.beginPath();
					for (var xx = -20; xx <= w + 20; xx += 18) {
						var yy = h * (.13 + a * .055) + Math.sin(xx * .00165 + a * 1.9 + now * .000045) * h * .032 + Math.sin(xx * .0035 + a) * h * .012;
						if (xx === -20) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
					}
					ctx.lineTo(w + 20, h * (.31 + a * .055)); ctx.lineTo(-20, h * (.31 + a * .055)); ctx.closePath(); ctx.fill();
				}
				ctx.restore();
			}
			/* Atmospheric horizon glow smooths the join between peaks and forest. */
			var mist = ctx.createLinearGradient(0, h * .43, 0, h * .82);
			mist.addColorStop(0, 'rgba(173,211,239,0)');
			mist.addColorStop(.58, dark ? 'rgba(156,197,225,.12)' : 'rgba(255,255,255,.30)');
			mist.addColorStop(1, 'rgba(206,230,246,0)');
			ctx.fillStyle = mist; ctx.fillRect(0, h * .43, w, h * .39);

			/* Natural mountain silhouettes built from separate asymmetric peaks. */
			function ridge(base, peaks, fill, snow, far) {
				var step = Math.max(3, w / 340), points = [], x;
				for (x = -step; x <= w + step; x += step) {
					var lift = 0;
					for (var p = 0; p < peaks.length; p++) {
						var raw = x / w - peaks[p][0];
						var width = peaks[p][2] * (raw < 0 ? 1.18 : .82);
						var dx = raw / width;
						var shoulder = Math.exp(-dx * dx * (peaks[p][3] || 1.45));
						lift += peaks[p][1] * shoulder;
					}
					var rolling = Math.sin(x / w * Math.PI * 2 + (far ? .4 : 1.6)) * h * (far ? .009 : .007)
						+ Math.sin(x * .006 + (far ? 1.2 : 2.7)) * h * .0025;
					points.push([x, base - lift * h + rolling]);
				}
				ctx.beginPath(); ctx.moveTo(points[0][0], h * .90); ctx.lineTo(points[0][0], points[0][1]);
				for (var i = 1; i < points.length; i++) {
					var mx = (points[i - 1][0] + points[i][0]) * .5;
					var my = (points[i - 1][1] + points[i][1]) * .5;
					ctx.quadraticCurveTo(points[i - 1][0], points[i - 1][1], mx, my);
				}
				ctx.lineTo(w + step, h * .90); ctx.closePath();
				var grad = ctx.createLinearGradient(0, base - h * .24, 0, h * .90);
				grad.addColorStop(0, fill[0]); grad.addColorStop(1, fill[1]); ctx.fillStyle = grad; ctx.fill();
				ctx.save(); ctx.globalAlpha = dark ? .68 : .58; ctx.fillStyle = snow;
				for (var q = 0; q < peaks.length; q++) {
					var px = peaks[q][0] * w, py = base - peaks[q][1] * h;
					var width = peaks[q][2] * w * .34, cap = h * (far ? .019 : .024);
					/* Rounded snow caps follow the mountain shoulders instead of forming sharp triangles. */
					ctx.beginPath();
					ctx.moveTo(px - width, py + cap * 1.9);
					ctx.quadraticCurveTo(px - width * .56, py + cap * .72, px - width * .12, py + cap * .44);
					ctx.quadraticCurveTo(px, py + cap * .05, px + width * .12, py + cap * .46);
					ctx.quadraticCurveTo(px + width * .62, py + cap * .82, px + width, py + cap * 1.9);
					ctx.quadraticCurveTo(px + width * .48, py + cap * 1.38, px, py + cap * 1.58);
					ctx.quadraticCurveTo(px - width * .48, py + cap * 1.35, px - width, py + cap * 1.9);
					ctx.closePath(); ctx.fill();
				}
				ctx.restore();
			}
			ridge(h * .65, [[.05,.14,.085],[.19,.20,.095],[.36,.13,.075],[.55,.17,.10],[.73,.14,.09],[.91,.19,.105]], dark ? ['rgba(75,111,148,.54)','rgba(34,68,101,.62)'] : ['rgba(157,188,212,.52)','rgba(105,145,176,.48)'], 'rgba(235,246,255,.88)', true);
			ridge(h * .73, [[-.01,.10,.08],[.14,.13,.085],[.31,.095,.07],[.49,.12,.085],[.68,.105,.08],[.84,.14,.09],[1.02,.10,.08]], dark ? ['rgba(48,85,119,.72)','rgba(25,57,86,.78)'] : ['rgba(116,155,185,.62)','rgba(72,116,151,.62)'], 'rgba(225,241,253,.78)', false);

			/* Soft depth fog between mountain ridges and the distant tree line. */
			var depthFog = ctx.createLinearGradient(0, h * .62, 0, h * .86);
			depthFog.addColorStop(0, 'rgba(183,216,239,0)');
			depthFog.addColorStop(.55, dark ? 'rgba(140,184,215,.15)' : 'rgba(255,255,255,.26)');
			depthFog.addColorStop(1, 'rgba(177,211,236,0)');
			ctx.fillStyle = depthFog; ctx.fillRect(0, h * .62, w, h * .24);

			/* Two irregular evergreen belts, with varied height and spacing. */
			function fir(x, base, size, colour, snowAlpha) {
				ctx.save(); ctx.translate(x, base); ctx.fillStyle = colour;
				ctx.beginPath(); ctx.moveTo(0, -size);
				ctx.lineTo(-size*.16,-size*.68); ctx.lineTo(-size*.08,-size*.70);
				ctx.lineTo(-size*.31,-size*.39); ctx.lineTo(-size*.16,-size*.42);
				ctx.lineTo(-size*.45,-size*.12); ctx.lineTo(-size*.25,-size*.16);
				ctx.lineTo(-size*.52,0); ctx.lineTo(size*.52,0);
				ctx.lineTo(size*.25,-size*.16); ctx.lineTo(size*.45,-size*.12);
				ctx.lineTo(size*.16,-size*.42); ctx.lineTo(size*.31,-size*.39);
				ctx.lineTo(size*.08,-size*.70); ctx.lineTo(size*.16,-size*.68);
				ctx.closePath(); ctx.fill();
				/* Snow rests as small soft patches on branches; no long white streaks. */
				ctx.globalAlpha = snowAlpha; ctx.fillStyle = 'rgba(232,245,255,.95)';
				ctx.beginPath(); ctx.moveTo(-size*.15,-size*.65); ctx.lineTo(0,-size*.72); ctx.lineTo(size*.12,-size*.64); ctx.lineTo(size*.02,-size*.67); ctx.closePath(); ctx.fill();
				ctx.beginPath(); ctx.moveTo(-size*.29,-size*.37); ctx.lineTo(-size*.10,-size*.45); ctx.lineTo(size*.08,-size*.36); ctx.lineTo(-size*.04,-size*.39); ctx.closePath(); ctx.fill();
				ctx.restore();
			}
			function forest(base, step, minSize, maxSize, alpha, colour, snowAlpha, seed) {
				ctx.save(); ctx.globalAlpha = alpha;
				var x = -step;
				while (x < w + step) {
					var wave = .5 + .5 * Math.sin(x * .037 + seed);
					var cluster = .5 + .5 * Math.sin(x * .011 + seed * 2.3);
					var size = minSize + (maxSize - minSize) * (.25 + .75 * wave);
					var y = base + Math.sin(x * .014 + seed) * h * .008;
					if (cluster > .12) fir(x, y, size, colour, snowAlpha);
					x += step * (.62 + .72 * (.5 + .5 * Math.sin(x * .023 + seed * 3)));
				}
				ctx.restore();
			}
			forest(h * .765, 25, h * .035, h * .085, dark ? .34 : .22, dark ? 'rgba(21,54,78,.9)' : 'rgba(58,100,132,.72)', .42, 2.4);
			forest(h * .835, 34, h * .065, h * .145, dark ? .60 : .39, dark ? 'rgba(13,42,66,.96)' : 'rgba(39,78,111,.86)', .66, 5.7);

			/* Rolling foreground drifts with a continuous colour blend and soft crest. */
			function snowbank(y, phase, top, bottom) {
				var bank = ctx.createLinearGradient(0, y - h * .035, 0, h);
				bank.addColorStop(0, top); bank.addColorStop(.42, bottom); bank.addColorStop(1, dark ? 'rgba(142,181,214,.34)' : 'rgba(220,237,249,.72)');
				ctx.beginPath(); ctx.moveTo(0, h);
				for (var x = 0; x <= w + 18; x += 18) {
					var yy = y + Math.sin(x * .0024 + phase) * h * .022 + Math.sin(x * .0052 + phase * 1.8) * h * .008;
					ctx.lineTo(x, yy);
				}
				ctx.lineTo(w, h); ctx.closePath(); ctx.fillStyle = bank; ctx.fill();
				ctx.save(); ctx.beginPath();
				for (var lx = 0; lx <= w + 18; lx += 18) {
					var ly = y + Math.sin(lx * .0024 + phase) * h * .022 + Math.sin(lx * .0052 + phase * 1.8) * h * .008;
					if (lx === 0) ctx.moveTo(lx, ly); else ctx.lineTo(lx, ly);
				}
				ctx.strokeStyle = 'rgba(226,242,255,.22)'; ctx.lineWidth = 2; ctx.shadowColor = 'rgba(207,230,249,.3)'; ctx.shadowBlur = 12; ctx.stroke(); ctx.restore();
			}
			snowbank(h * .875, .4, dark ? 'rgba(191,220,243,.22)' : 'rgba(255,255,255,.36)', dark ? 'rgba(119,163,198,.34)' : 'rgba(255,255,255,.55)');
		}
	document.addEventListener('nf-prefs', start);
	document.addEventListener('DOMContentLoaded', start, { once: true });
	window.addEventListener('resize', function () { resize(); start(); }, { passive: true });
	document.addEventListener('visibilitychange', function () {
		if (document.hidden) stop(); else start();
	});
	if (document.readyState !== 'loading') start();
})(window, document);
