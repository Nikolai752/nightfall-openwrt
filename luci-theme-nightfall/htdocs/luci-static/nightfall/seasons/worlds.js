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
		/* Cloud banks are the only cloud layer; avoid rectangular radial haze. */
		function resize(width, height) { w = width; h = height; }
		function ridgeY(n, layer) {
			var shift = phase * (layer === 0 ? .10 : layer === 1 ? -.075 : .045);
			var peaks = Math.abs(Math.sin(n * (layer === 0 ? 8.2 : 6.4) + shift + layer * 1.7));
			var detail = Math.abs(Math.sin(n * 17.5 - shift * 1.8 + layer * 2.4));
			var base = layer === 0 ? .47 : layer === 1 ? .57 : .67;
			var amp = layer === 0 ? .18 : layer === 1 ? .16 : .145;
			return h * (base - peaks * amp - detail * amp * .22
				+ pointer.y * (layer + 1) * .024);
		}
		function drawDistantMountains(ctx) {
			var palettes = [
				['rgba(111,151,190,.25)', 'rgba(42,72,111,.42)'],
				['rgba(126,166,199,.31)', 'rgba(48,83,126,.54)'],
				['rgba(154,188,211,.38)', 'rgba(75,112,151,.66)']
			];
			for (var layer = 0; layer < 3; layer++) {
				var step = Math.max(8, w / 100);
				var grad = ctx.createLinearGradient(0, h * (layer === 0 ? .42 : layer === 1 ? .55 : .67), 0, h);
				grad.addColorStop(0, palettes[layer][0]);
				grad.addColorStop(1, palettes[layer][1]);
				ctx.beginPath();
				for (var x = -step; x <= w + step; x += step) {
					var y = ridgeY(x / Math.max(1, w), layer)
						+ pointer.x * w * (layer + 1) * .009;
					if (x <= 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
				}
				ctx.lineTo(w + step, h);
				ctx.lineTo(-step, h);
				ctx.closePath();
				ctx.fillStyle = grad;
				ctx.fill();
			}
		}
		/* Original foreground mountain silhouette from backgrounds/scenes.css (1600x300 SVG).
		   The original silhouette is the sole mountain range in this scene. */
		var originalFrontPoints = "0,300 0,220 10,225 20,228 30,228 40,227 50,224 60,219 70,213 80,208 90,208 100,208 110,213 120,223 130,231 140,237 150,241 160,243 170,244 180,243 190,240 200,235 210,237 220,238 230,238 240,235 250,231 260,224 270,216 280,205 290,193 300,179 310,164 320,148 330,137 340,137 350,139 360,141 370,142 380,141 390,139 400,135 410,134 420,141 430,146 440,150 450,156 460,166 470,175 480,182 490,188 500,191 510,193 520,193 530,192 540,189 550,184 560,179 570,184 580,198 590,211 600,222 610,233 620,241 630,248 640,252 650,254 660,255 670,253 680,249 690,244 700,243 710,243 720,242 730,239 740,234 750,227 760,218 770,208 780,196 790,183 800,180 810,177 820,177 830,181 840,184 850,185 860,185 870,183 880,179 890,173 900,165 910,156 920,144 930,132 940,119 950,127 960,134 970,140 980,144 990,147 1000,149 1010,149 1020,150 1030,159 1040,168 1050,176 1060,183 1070,195 1080,208 1090,220 1100,230 1110,238 1120,244 1130,248 1140,249 1150,249 1160,246 1170,242 1180,236 1190,232 1200,232 1210,231 1220,228 1230,224 1240,218 1250,214 1260,217 1270,219 1280,219 1290,217 1300,215 1310,213 1320,216 1330,218 1340,218 1350,217 1360,214 1370,208 1380,201 1390,191 1400,180 1410,166 1420,152 1430,137 1440,127 1450,119 1460,109 1470,99 1480,103 1490,116 1500,129 1510,140 1520,150 1530,159 1540,166 1550,172 1560,181 1570,193 1580,204 1590,213 1600,220 1600,300";
		var originalFront = originalFrontPoints.split(" ").map(function (point) {
			var pair = point.split(",");
			return [Number(pair[0]) / 1600, Number(pair[1]) / 300];
		});
		function drawOriginalFront(ctx) {
			var ridgeHeight = h * .50, ridgeBase = h * .50;
			var offset = pointer.x * w * .014 + Math.sin(phase * .22) * w * .002;
			var grad = ctx.createLinearGradient(0, ridgeBase, 0, h);
			grad.addColorStop(0, 'rgba(151,187,218,.54)');
			grad.addColorStop(.42, 'rgba(91,133,174,.68)');
			grad.addColorStop(1, 'rgba(34,66,108,.86)');
			ctx.beginPath();
			for (var i = 0; i < originalFront.length; i++) {
				var px = originalFront[i][0] * w + offset;
				var py = ridgeBase + originalFront[i][1] * ridgeHeight;
				if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
			}
			ctx.closePath();
			ctx.fillStyle = grad;
			ctx.fill();
		}
		function drawCloudMass(ctx, x, y, width, height, alpha, variant) {
			/* Rounded cloud silhouette: closed puffy outline, not a mountain ridge or a rectangle. */
			var sway = Math.sin(phase * .18 + variant * 1.7) * width * .018;
			x += sway;
			ctx.beginPath();
			ctx.moveTo(x, y + height * .72);
			ctx.bezierCurveTo(x - width * .035, y + height * .52, x + width * .015, y + height * .36, x + width * .12, y + height * .38);
			ctx.bezierCurveTo(x + width * .13, y + height * .10, x + width * .30, y + height * .02, x + width * .39, y + height * .27);
			ctx.bezierCurveTo(x + width * .48, y - height * .08, x + width * .68, y + height * .02, x + width * .70, y + height * .31);
			ctx.bezierCurveTo(x + width * .87, y + height * .20, x + width * .98, y + height * .39, x + width * .93, y + height * .56);
			ctx.bezierCurveTo(x + width * 1.02, y + height * .73, x + width * .91, y + height * .84, x + width * .77, y + height * .80);
			ctx.lineTo(x + width * .16, y + height * .84);
			ctx.quadraticCurveTo(x + width * .02, y + height * .88, x, y + height * .72);
			ctx.closePath();
			var cloud = ctx.createLinearGradient(0, y, 0, y + height);
			cloud.addColorStop(0, 'rgba(225,239,250,' + alpha + ')');
			cloud.addColorStop(.52, 'rgba(166,197,222,' + (alpha * .72) + ')');
			cloud.addColorStop(1, 'rgba(121,158,192,0)');
			ctx.fillStyle = cloud;
			ctx.fill();
		}
		function drawMobileMountains(ctx) {
			/* Independent portrait composition: quiet open sky with low layered hills. */
			var layers = [
				{ base: .80, amp: .060, freq: 5.2, speed: .055, color: ['rgba(91,126,161,.28)', 'rgba(42,70,105,.48)'] },
				{ base: .855, amp: .052, freq: 6.4, speed: -.042, color: ['rgba(112,151,185,.38)', 'rgba(48,79,116,.66)'] },
				{ base: .91, amp: .040, freq: 7.1, speed: .028, color: ['rgba(143,178,207,.48)', 'rgba(53,86,126,.82)'] }
			];
			for (var layer = 0; layer < layers.length; layer++) {
				var item = layers[layer];
				var step = Math.max(5, w / 90);
				var gradient = ctx.createLinearGradient(0, h * item.base, 0, h);
				gradient.addColorStop(0, item.color[0]);
				gradient.addColorStop(1, item.color[1]);
				ctx.beginPath();
				for (var x = -step; x <= w + step; x += step) {
					var n = x / Math.max(1, w);
					var drift = phase * item.speed + layer * 1.3;
					var peaks = Math.abs(Math.sin(n * item.freq + drift));
					var detail = Math.sin(n * item.freq * 2.1 - drift * .7) * .012;
					var y = h * (item.base - peaks * item.amp + detail);
					if (x <= 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
				}
				ctx.lineTo(w + step, h);
				ctx.lineTo(-step, h);
				ctx.closePath();
				ctx.fillStyle = gradient;
				ctx.fill();
			}
		}
		function drawClouds(ctx) {
			/* Clouds occupy the distant sky behind the original foreground mountains. */
			var drift = (phase * w * .004) % (w * .34);
			var masses = [
				{ x: -.10, y: .40, width: .34, height: .24, a: .25, v: 0 },
				{ x: .20, y: .35, width: .39, height: .25, a: .23, v: 1 },
				{ x: .53, y: .41, width: .35, height: .23, a: .26, v: 2 },
				{ x: .78, y: .35, width: .38, height: .26, a: .24, v: 3 }
			];
			for (var i = 0; i < masses.length; i++) {
				var cloud = masses[i];
				var x = cloud.x * w + (i % 2 ? -drift : drift * .65) + pointer.x * w * .006;
				drawCloudMass(ctx, x, h * cloud.y + pointer.y * h * .008,
					w * cloud.width, h * cloud.height, cloud.a, cloud.v);
			}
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

			},
			draw: function (ctx) {
				ctx.save();
				ctx.globalCompositeOperation = 'source-over';
				drawClouds(ctx);
				/* Portrait: keep the existing low CSS mountain landscape only.
				   Do not paint an extra Canvas ridge in the middle of the phone screen. */
				if (w >= h * .85) {
					drawClouds(ctx);
					drawDistantMountains(ctx);
					drawOriginalFront(ctx);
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
