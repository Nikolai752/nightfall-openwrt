/*!
 * Nightfall Rain Live — restrained rain streaks, droplets and soft glass traces.
 */
(function (window) {
	'use strict';
	var modules = window.NFSeasonModules = window.NFSeasonModules || {};
	modules.rain = function (api) {
		var w = api.width, h = api.height, rnd = api.random, clamp = api.clamp;
		var drops = [], beads = [], phase = 0, px = 0, py = 0, beadClock = 0;
		function seed(p, initial) {
			p.x = rnd(-20, w + 20); p.y = initial ? rnd(0, h) : rnd(-50, -8);
			p.len = rnd(18, 46); p.speed = rnd(8, 16); p.drift = rnd(-2.2, .5);
			p.alpha = rnd(.34, .68); p.width = rnd(.85, 1.55);
		}
		function resize(width, height) {
			w = width; h = height;
			var count = clamp(Math.round(w * h / 8500), 90, 210);
			while (drops.length < count) { var p = {}; seed(p, true); drops.push(p); }
			if (drops.length > count) drops.length = count;
		}
		for (var i = 0; i < 110; i++) { var p = {}; seed(p, true); drops.push(p); }
		return {
			resize: resize,
			update: function (dt, now, animate, pointer) {
				if (!animate) return;
				phase += dt * .018;
				beadClock += dt;
				if (pointer.active && (pointer.type === 'mouse' || pointer.type === 'pen')) {
					px += (clamp(pointer.x / Math.max(1, w) - .5, -.5, .5) - px) * .018 * dt;
					py += (clamp(pointer.y / Math.max(1, h) - .5, -.5, .5) - py) * .018 * dt;
				} else { px *= Math.pow(.992, dt); py *= Math.pow(.992, dt); }
				for (var j = 0; j < drops.length; j++) {
					var d = drops[j]; d.x += (d.drift + px * 1.8) * dt; d.y += d.speed * dt;
					if (d.y > h + 35 || d.x < -35 || d.x > w + 35) seed(d, false);
				}
				while (beadClock >= 9 && beads.length < 30) { beadClock -= 9; beads.push({ x: rnd(0,w), y: rnd(0,h), r: rnd(2.2,5.5), life: rnd(95,175), max: 175 }); }
				for (var b = beads.length - 1; b >= 0; b--) { beads[b].life -= dt; if (beads[b].life <= 0) beads.splice(b,1); }
			},
			draw: function (ctx) {
				ctx.save();
				ctx.globalCompositeOperation = 'screen';
				ctx.lineCap = 'round';
				for (var i = 0; i < drops.length; i++) {
					var d = drops[i]; ctx.globalAlpha = d.alpha;
					ctx.strokeStyle = '#d9efff'; ctx.lineWidth = d.width;
					ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - d.drift * 1.8, d.y + d.len); ctx.stroke();
				}
				for (var b = 0; b < beads.length; b++) {
					var q = beads[b], a = Math.min(1, q.life / 30) * .42;
					ctx.globalAlpha = a; ctx.fillStyle = '#e8f7ff'; ctx.shadowColor = '#b7e5ff'; ctx.shadowBlur = 11;
					ctx.beginPath(); ctx.ellipse(q.x, q.y, q.r * .7, q.r * 1.25, -.25, 0, Math.PI * 2); ctx.fill();
				}
				ctx.globalAlpha = 1; ctx.shadowBlur = 0;
				var sheen = ctx.createLinearGradient(0, h * (.2 + py * .05), w, h);
				sheen.addColorStop(0, 'rgba(190,225,255,0)'); sheen.addColorStop(.52, 'rgba(190,225,255,.11)'); sheen.addColorStop(1, 'rgba(190,225,255,0)');
				ctx.fillStyle = sheen; ctx.fillRect(0, 0, w, h);
				ctx.restore();
			}
		};
	};
})(window);
