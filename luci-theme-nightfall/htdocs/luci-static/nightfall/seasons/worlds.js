/*!
 * Nightfall Live Worlds — lightweight atmospheric Canvas scenes.
 * Uses the shared NFSeasonModules lifecycle; no private animation loop.
 */
(function (window) {
	'use strict';
	var modules = window.NFSeasonModules = window.NFSeasonModules || {};

	function pointerOffset(state, dt, pointer, width, height, clamp, strength) {
		if (pointer.active && (pointer.type === 'mouse' || pointer.type === 'pen')) {
			state.x += (clamp(pointer.x / Math.max(1, width) - .5, -.5, .5) - state.x) * strength * dt;
			state.y += (clamp(pointer.y / Math.max(1, height) - .5, -.5, .5) - state.y) * strength * dt;
		} else {
			state.x *= Math.pow(.992, dt);
			state.y *= Math.pow(.992, dt);
		}
	}

	modules.mountains = function (api) {
		var w = api.width, h = api.height, phase = 0, pointer = { x: 0, y: 0 };
		var clamp = api.clamp;
		var ridges = [
			{ y: .48, amp: .075, speed: .10, alpha: .10, color: '#b8d8ef' },
			{ y: .59, amp: .060, speed: -.075, alpha: .14, color: '#d3e9f8' },
			{ y: .70, amp: .045, speed: .055, alpha: .11, color: '#91b9d8' }
		];
		var clouds = [];
		for (var i = 0; i < 7; i++) clouds.push({
			x: api.random(-.1, 1.1), y: api.random(.16, .43),
			r: api.random(.045, .105), speed: api.random(.000025, .00007),
			alpha: api.random(.035, .075)
		});
		function resize(width, height) { w = width; h = height; }
		return {
			resize: resize,
			update: function (dt, now, animate, p) {
				if (animate) phase += dt * .003;
				pointerOffset(pointer, dt, p, w, h, clamp, .012);
				if (animate) for (var i = 0; i < clouds.length; i++) {
					clouds[i].x += clouds[i].speed * dt;
					if (clouds[i].x > 1.18) clouds[i].x = -.18;
				}
			},
			draw: function (ctx) {
				ctx.save();
				ctx.globalCompositeOperation = 'screen';
				for (var i = 0; i < clouds.length; i++) {
					var c = clouds[i], x = w * (c.x + pointer.x * .025), y = h * (c.y + pointer.y * .012);
					var g = ctx.createRadialGradient(x, y, 0, x, y, w * c.r);
					g.addColorStop(0, 'rgba(220,239,255,' + c.alpha + ')');
					g.addColorStop(1, 'rgba(220,239,255,0)');
					ctx.fillStyle = g;
					ctx.fillRect(x - w * c.r, y - h * .045, w * c.r * 2, h * .09);
				}
				for (var r = 0; r < ridges.length; r++) {
					var ridge = ridges[r], base = h * ridge.y, amp = h * ridge.amp;
					ctx.beginPath();
					for (var x = 0; x <= w + 16; x += Math.max(20, w / 30)) {
						var n = x / Math.max(1, w);
						var y = base - Math.abs(Math.sin(n * 8.5 + phase * ridge.speed * 8 + r * 1.8)) * amp
							- Math.abs(Math.sin(n * 17 + r)) * amp * .24
							+ pointer.y * h * .012 * (r + 1);
						if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
					}
					ctx.strokeStyle = ridge.color;
					ctx.globalAlpha = ridge.alpha;
					ctx.lineWidth = 1.2 + r * .5;
					ctx.stroke();
				}
				ctx.restore();
			}
		};
	};

	modules.waves = function (api) {
		var w = api.width, h = api.height, phase = 0, px = 0;
		var clamp = api.clamp;
		function resize(width, height) { w = width; h = height; }
		return {
			resize: resize,
			update: function (dt, now, animate, pointer) {
				if (animate) phase += dt * .012;
				if (pointer.active && (pointer.type === 'mouse' || pointer.type === 'pen')) {
					px += (clamp(pointer.x / Math.max(1, w) - .5, -.5, .5) - px) * .018 * dt;
				} else px *= Math.pow(.99, dt);
			},
			draw: function (ctx) {
				ctx.save();
				ctx.globalCompositeOperation = 'screen';
				for (var layer = 0; layer < 9; layer++) {
					var base = h * (.43 + layer * .052);
					var amp = h * (.006 + layer * .0014);
					var drift = phase * (layer % 2 ? -.7 : .55) + layer * 1.35;
					ctx.beginPath();
					for (var x = 0; x <= w + 12; x += Math.max(14, w / 42)) {
						var n = x / Math.max(1, w);
						var y = base + Math.sin(n * 9 + drift) * amp
							+ Math.sin(n * 19 - drift * .65) * amp * .28
							+ px * h * (.006 + layer * .001);
						if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
					}
					ctx.globalAlpha = .075 + layer * .012;
					ctx.strokeStyle = layer % 3 === 0 ? '#e5fbff' : '#9de9f7';
					ctx.lineWidth = .8 + (layer % 3) * .45;
					ctx.stroke();
				}
				var glowX = w * (.5 + px * .18);
				var glow = ctx.createRadialGradient(glowX, h * .55, 0, glowX, h * .55, Math.max(w, h) * .48);
				glow.addColorStop(0, 'rgba(151,235,255,.075)');
				glow.addColorStop(1, 'rgba(151,235,255,0)');
				ctx.globalAlpha = 1;
				ctx.fillStyle = glow;
				ctx.fillRect(0, 0, w, h);
				ctx.restore();
			}
		};
	};

	modules.forest = function (api) {
		var w = api.width, h = api.height, phase = 0, px = 0, py = 0;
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
					px += (clamp(pointer.x / Math.max(1, w) - .5, -.5, .5) - px) * .012 * dt;
					py += (clamp(pointer.y / Math.max(1, h) - .5, -.5, .5) - py) * .012 * dt;
				} else { px *= Math.pow(.994, dt); py *= Math.pow(.994, dt); }
				for (var i = 0; i < particles.length; i++) {
					var p = particles[i];
					p.phase += dt * .012;
					p.x += (p.drift + px * .18) * dt;
					p.y -= p.speed * dt;
					if (p.y < -8) { p.y = h + 8; p.x = api.random(0, w); }
					if (p.x < -8) p.x = w + 8;
					if (p.x > w + 8) p.x = -8;
				}
			},
			draw: function (ctx) {
				ctx.save();
				ctx.globalCompositeOperation = 'screen';
				for (var ray = 0; ray < 4; ray++) {
					var x = w * (.18 + ray * .22) + Math.sin(phase * .7 + ray * 1.6) * w * .035 + px * w * .025;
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
					ctx.beginPath(); ctx.arc(p.x + px * 12, p.y + py * 9, p.r, 0, Math.PI * 2); ctx.fill();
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
					px += (clamp(pointer.x / Math.max(1, w) - .5, -.5, .5) - px) * .01 * dt;
					py += (clamp(pointer.y / Math.max(1, h) - .5, -.5, .5) - py) * .01 * dt;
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
					var c = centers[i], x = w * (c[0] + px * .035 + Math.sin(phase + i * 2) * .012);
					var y = h * (c[1] + py * .025 + Math.cos(phase * .7 + i) * .012);
					var radius = Math.max(w, h) * c[2];
					var nebula = ctx.createRadialGradient(x, y, 0, x, y, radius);
					nebula.addColorStop(0, c[3]); nebula.addColorStop(1, 'rgba(100,100,180,0)');
					ctx.fillStyle = nebula; ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
				}
				for (var j = 0; j < dust.length; j++) {
					var p = dust[j], tw = .55 + .45 * Math.sin(p.phase);
					ctx.globalAlpha = p.alpha * tw;
					ctx.fillStyle = '#e8eaff';
					ctx.beginPath(); ctx.arc(p.x + px * 18, p.y + py * 12, p.r, 0, Math.PI * 2); ctx.fill();
				}
				ctx.restore();
			}
		};
	};
})(window);
