/*!
 * Nightfall Live Worlds — lightweight atmospheric Canvas scenes.
 * Uses the shared NFSeasonModules lifecycle; no private animation loop.
 */
(function (window) {
	'use strict';
	var modules = window.NFSeasonModules = window.NFSeasonModules || {};

	modules.mountains = function (api) {
		var w = api.width, h = api.height, phase = 0, pointer = { x: 0, y: 0 };
		var clamp = api.clamp;
		var clouds = [];
		for (var i = 0; i < 6; i++) clouds.push({
			x: api.random(-.12, 1.08), y: api.random(.13, .36),
			r: api.random(.07, .15), speed: api.random(.00010, .00022),
			alpha: api.random(.07, .13)
		});
		function resize(width, height) { w = width; h = height; }
		function ridgeY(n, layer) {
			var shift = phase * (layer === 0 ? .10 : layer === 1 ? -.075 : .045);
			/* Restore the original rounded mountain profile from the first version. */
			var peaks = Math.abs(Math.sin(n * (layer === 0 ? 8.2 : 6.4) + shift + layer * 1.7));
			var detail = Math.abs(Math.sin(n * 17.5 - shift * 1.8 + layer * 2.4));
			var base = layer === 0 ? .57 : layer === 1 ? .68 : .79;
			var amp = layer === 0 ? .17 : layer === 1 ? .135 : .105;
			return h * (base - peaks * amp - detail * amp * .22
				+ pointer.y * (layer + 1) * .024);
		}
		function cloudBankY(n, layer) {
			var drift = phase * (layer === 0 ? .16 : -.12) + layer * 1.4;
			return h * (.465 + layer * .065
				+ Math.sin(n * 5.4 + drift) * .027
				+ Math.sin(n * 10.8 - drift * .7) * .012
				+ Math.sin(n * 2.6 + drift * .45) * .018
				+ pointer.y * (layer + 1) * .012);
		}
		return {
			resize: resize,
			update: function (dt, now, animate, p) {
				if (animate) phase += dt * .0018;
				if (p.active && (p.type === 'mouse' || p.type === 'pen')) {
					pointer.x += (clamp(p.x / Math.max(1, w) - .5, -.5, .5) - pointer.x) * .075 * dt;
					pointer.y += (clamp(p.y / Math.max(1, h) - .5, -.5, .5) - pointer.y) * .075 * dt;
				} else {
					pointer.x *= Math.pow(.94, dt);
					pointer.y *= Math.pow(.94, dt);
				}
				if (animate) for (var i = 0; i < clouds.length; i++) {
					clouds[i].x += clouds[i].speed * dt;
					if (clouds[i].x > 1.2) clouds[i].x = -.2;
				}
			},
			draw: function (ctx) {
				ctx.save();
				ctx.globalCompositeOperation = 'screen';
				for (var i = 0; i < clouds.length; i++) {
					var c = clouds[i], cx = w * (c.x + pointer.x * .055), cy = h * (c.y + pointer.y * .026);
					var cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, w * c.r);
					cg.addColorStop(0, 'rgba(225,241,255,' + c.alpha + ')');
					cg.addColorStop(1, 'rgba(225,241,255,0)');
					ctx.fillStyle = cg;
					ctx.fillRect(cx - w * c.r, cy - h * .06, w * c.r * 2, h * .12);
				}
				ctx.globalCompositeOperation = 'source-over';
				/* Soft, mountain-shaped cloud banks sit behind the original ridges. */
				var cloudColors = [
					['rgba(188,214,238,.15)', 'rgba(125,161,199,.045)'],
					['rgba(174,205,232,.12)', 'rgba(113,151,192,.035)']
				];
				for (var cloudLayer = 0; cloudLayer < 2; cloudLayer++) {
					var cloudStep = Math.max(8, w / 100);
					var cloudGrad = ctx.createLinearGradient(0, h * .43, 0, h * .68);
					cloudGrad.addColorStop(0, cloudColors[cloudLayer][0]);
					cloudGrad.addColorStop(1, cloudColors[cloudLayer][1]);
					ctx.beginPath();
					for (var cx = -cloudStep; cx <= w + cloudStep; cx += cloudStep) {
						var cy = cloudBankY(cx / Math.max(1, w), cloudLayer)
							+ pointer.x * w * (cloudLayer + 1) * .003;
						if (cx <= 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
					}
					ctx.lineTo(w + cloudStep, h * .69);
					ctx.lineTo(-cloudStep, h * .69);
					ctx.closePath();
					ctx.fillStyle = cloudGrad;
					ctx.fill();
				}
				var palettes = [
					['rgba(111,151,190,.34)', 'rgba(52,86,127,.56)'],
					['rgba(126,166,199,.40)', 'rgba(61,101,145,.72)'],
					['rgba(154,188,211,.48)', 'rgba(75,112,151,.84)']
				];
				for (var layer = 0; layer < 3; layer++) {
					var step = Math.max(8, w / 100);
					var grad = ctx.createLinearGradient(0, h * (layer === 0 ? .42 : layer === 1 ? .55 : .67), 0, h);
					grad.addColorStop(0, palettes[layer][0]);
					grad.addColorStop(1, palettes[layer][1]);
					ctx.beginPath();
					for (var x = -step; x <= w + step; x += step) {
						var y = ridgeY(x / Math.max(1, w), layer) + pointer.x * w * (layer + 1) * .009;
						if (x <= 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
					}
					ctx.lineTo(w + step, h); ctx.lineTo(-step, h); ctx.closePath();
					ctx.fillStyle = grad; ctx.fill();
				}
				ctx.restore();
			}
		};
	};

	modules.waves = function (api) {
		var w = api.width, h = api.height, phase = 0, px = 0, mx = .5, my = .65, mouseActive = false;
		var clamp = api.clamp;
		function resize(width, height) { w = width; h = height; }
		function waveY(n, layer) {
			var drift = phase * (layer % 2 ? -.52 : .38) + layer * 1.9;
			var amp = h * (layer === 0 ? .055 : layer === 1 ? .075 : .095);
			var local = Math.exp(-Math.pow((n - mx) * 3.4, 2));
			return h * (.55 + layer * .115)
				+ Math.sin(n * 5.2 + drift) * amp
				+ Math.sin(n * 10.4 - drift * .55) * amp * .24
				+ px * h * (.026 + layer * .016)
				+ (mouseActive ? local * Math.sin(phase * 2.8 + layer * 1.4) * h * (.012 + layer * .006) : 0);
		}
		return {
			resize: resize,
			update: function (dt, now, animate, pointer) {
				if (animate) phase += dt * .0019;
				if (pointer.active && (pointer.type === 'mouse' || pointer.type === 'pen')) {
					mouseActive = true;
					px += (clamp(pointer.x / Math.max(1, w) - .5, -.5, .5) - px) * .009 * dt;
					mx += (clamp(pointer.x / Math.max(1, w), 0, 1) - mx) * .018 * dt;
					my += (clamp(pointer.y / Math.max(1, h), 0, 1) - my) * .018 * dt;
				} else {
					mouseActive = false;
					px *= Math.pow(.994, dt);
					mx += (.5 - mx) * .001 * dt;
					my += (.65 - my) * .001 * dt;
				}
			},
			draw: function (ctx) {
				ctx.save();
				// Fade the open-water wash in gradually so the sea has no hard
				// horizontal top edge against the page background.
				var water = ctx.createLinearGradient(0, h * .46, 0, h);
				water.addColorStop(0, 'rgba(35,111,151,0)');
				water.addColorStop(.12, 'rgba(35,111,151,.012)');
				water.addColorStop(.28, 'rgba(35,111,151,.055)');
				water.addColorStop(.48, 'rgba(27,100,145,.15)');
				water.addColorStop(.72, 'rgba(20,77,126,.28)');
				water.addColorStop(1, 'rgba(13,49,91,.42)');
				ctx.fillStyle = water;
				ctx.fillRect(0, h * .46, w, h * .54);
				var colors = [
					['rgba(93,190,215,.12)', 'rgba(31,111,157,.10)'],
					['rgba(62,157,194,.18)', 'rgba(25,92,145,.20)'],
					['rgba(42,123,169,.24)', 'rgba(16,65,116,.30)']
				];
				for (var layer = 0; layer < 3; layer++) {
					var step = Math.max(8, w / 100);
					var grad = ctx.createLinearGradient(0, h * (.48 + layer * .12), 0, h);
					grad.addColorStop(0, colors[layer][0]);
					grad.addColorStop(1, colors[layer][1]);
					ctx.beginPath();
					for (var x = -step; x <= w + step; x += step) {
						var y = waveY(x / Math.max(1, w), layer);
						if (x <= 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
					}
					ctx.lineTo(w + step, h); ctx.lineTo(-step, h); ctx.closePath();
					ctx.fillStyle = grad; ctx.fill();
				}
				ctx.globalCompositeOperation = 'screen';
				for (var i = 0; i < 3; i++) {
					var gx = w * (.22 + i * .29) + Math.sin(phase * .7 + i * 2) * w * .035 + px * w * .12 + (mouseActive ? (mx - .5) * w * .045 : 0);
					var gy = h * (.66 + i * .075);
					var radius = Math.max(w, h) * .19;
					var shine = ctx.createRadialGradient(gx, gy, 0, gx, gy, radius);
					shine.addColorStop(0, 'rgba(169,236,247,.11)');
					shine.addColorStop(1, 'rgba(169,236,247,0)');
					ctx.fillStyle = shine;
					ctx.fillRect(gx - radius, gy - radius, radius * 2, radius * 2);
				}
				ctx.restore();
			}
		}; 
	};

	modules.forest = function (api) {
		var w = api.width, h = api.height, phase = 0, px = 0, py = 0, mouseX = 0, mouseY = 0, mouseActive = false;
		var clamp = api.clamp, particles = [];
		function resize(width, height) {
			w = width; h = height;
			var count = clamp(Math.round(w * h / 26000), 24, 58);
			while (particles.length < count) particles.push({
				x: api.random(0, w), y: api.random(0, h),
				r: api.random(.7, 1.8), speed: api.random(.08, .28),
				drift: api.random(-.12, .12), phase: api.random(0, 6.28),
				alpha: api.random(.16, .42)
			});
			if (particles.length > count) particles.length = count;
		}
		resize(w, h);
		return {
			resize: resize,
			update: function (dt, now, animate, pointer) {
				if (!animate) return;
				phase += dt * .004;
				if (pointer.active && (pointer.type === 'mouse' || pointer.type === 'pen')) {
					mouseActive = true; mouseX = pointer.x; mouseY = pointer.y;
					px += (clamp(pointer.x / Math.max(1, w) - .5, -.5, .5) - px) * .009 * dt;
					py += (clamp(pointer.y / Math.max(1, h) - .5, -.5, .5) - py) * .009 * dt;
				} else { mouseActive = false; px *= Math.pow(.996, dt); py *= Math.pow(.996, dt); }
				for (var i = 0; i < particles.length; i++) {
					var p = particles[i];
					p.phase += dt * .012;
					var dx = p.x - mouseX, dy = p.y - mouseY;
					var influence = mouseActive ? Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / (Math.max(w, h) * .24)) : 0;
					p.x += (p.drift + px * .24 + (mouseActive ? dx * influence * .0018 : 0)) * dt;
					p.y += (-p.speed + (mouseActive ? dy * influence * .0015 : 0)) * dt;
					if (p.y < -8) { p.y = h + 8; p.x = api.random(0, w); }
					if (p.x < -8) p.x = w + 8;
					if (p.x > w + 8) p.x = -8;
				}
			},
			draw: function (ctx) {
				ctx.save();
				ctx.globalCompositeOperation = 'screen';
				for (var ray = 0; ray < 4; ray++) {
					var x = w * (.18 + ray * .22) + Math.sin(phase * .7 + ray * 1.6) * w * .035 + px * w * .13;
					var grad = ctx.createLinearGradient(x, 0, x + w * .17, h * .78);
					grad.addColorStop(0, 'rgba(191,239,174,0)');
					grad.addColorStop(.48, 'rgba(191,239,174,.055)');
					grad.addColorStop(1, 'rgba(191,239,174,0)');
					ctx.fillStyle = grad;
					ctx.beginPath();
					ctx.moveTo(x - w * .025, 0); ctx.lineTo(x + w * .018, 0);
					ctx.lineTo(x + w * .19, h * .78); ctx.lineTo(x + w * .10, h * .78);
					ctx.closePath(); ctx.fill();
				}
				for (var i = 0; i < particles.length; i++) {
					var p = particles[i], twinkle = .55 + .45 * Math.sin(p.phase);
					ctx.globalAlpha = p.alpha * twinkle;
					ctx.fillStyle = '#d9f6b8';
					ctx.shadowColor = '#b7ef8c';
					ctx.shadowBlur = 7;
					ctx.beginPath(); ctx.arc(p.x + px * 28, p.y + py * 22, p.r, 0, Math.PI * 2); ctx.fill();
				}
				ctx.globalAlpha = 1; ctx.shadowBlur = 0;
				ctx.restore();
			}
		};
	};

	modules.space = function (api) {
		var w = api.width, h = api.height, phase = 0, px = 0, py = 0;
		var clamp = api.clamp, dust = [];
		function resize(width, height) {
			w = width; h = height;
			var count = clamp(Math.round(w * h / 30000), 24, 64);
			while (dust.length < count) dust.push({
				x: api.random(0, w), y: api.random(0, h),
				r: api.random(.45, 1.25), phase: api.random(0, 6.28),
				speed: api.random(.004, .012), alpha: api.random(.12, .42)
			});
			if (dust.length > count) dust.length = count;
		}
		resize(w, h);
		return {
			resize: resize,
			update: function (dt, now, animate, pointer) {
				if (!animate) return;
				phase += dt * .0025;
				if (pointer.active && (pointer.type === 'mouse' || pointer.type === 'pen')) {
					px += (clamp(pointer.x / Math.max(1, w) - .5, -.5, .5) - px) * .014 * dt;
					py += (clamp(pointer.y / Math.max(1, h) - .5, -.5, .5) - py) * .014 * dt;
				} else { px *= Math.pow(.995, dt); py *= Math.pow(.995, dt); }
				for (var i = 0; i < dust.length; i++) dust[i].phase += dust[i].speed * dt;
			},
			draw: function (ctx) {
				ctx.save();
				ctx.globalCompositeOperation = 'screen';
				var centers = [
					[.28, .34, .34, 'rgba(119,91,224,.085)'],
					[.68, .58, .30, 'rgba(65,153,220,.075)'],
					[.52, .22, .22, 'rgba(194,104,202,.055)']
				];
				for (var i = 0; i < centers.length; i++) {
					var c = centers[i], x = w * (c[0] + px * .15 + Math.sin(phase + i * 2) * .012);
					var y = h * (c[1] + py * .11 + Math.cos(phase * .7 + i) * .012);
					var radius = Math.max(w, h) * c[2];
					var nebula = ctx.createRadialGradient(x, y, 0, x, y, radius);
					nebula.addColorStop(0, c[3]); nebula.addColorStop(1, 'rgba(100,100,180,0)');
					ctx.fillStyle = nebula; ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
				}
				for (var j = 0; j < dust.length; j++) {
					var p = dust[j], tw = .55 + .45 * Math.sin(p.phase);
					ctx.globalAlpha = p.alpha * tw;
					ctx.fillStyle = '#e8eaff';
					ctx.beginPath(); ctx.arc(p.x + px * 46, p.y + py * 34, p.r, 0, Math.PI * 2); ctx.fill();
				}
				ctx.restore();
			}
		};
	};
})(window);
