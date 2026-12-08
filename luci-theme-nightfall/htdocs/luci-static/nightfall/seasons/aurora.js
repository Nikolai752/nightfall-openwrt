/*!
 * Nightfall Aurora Live — lightweight canvas ribbons over the existing CSS aurora.
 * Uses the shared NFSeasonModules lifecycle; no second animation loop.
 */
(function (window) {
	'use strict';
	var register = window.NFSeasonModules = window.NFSeasonModules || {};
	register.aurora = function (api) {
		var w = api.width, h = api.height, phase = 0, pointerX = 0, pointerY = 0;
		var clamp = api.clamp;
		function resize(width, height) { w = width; h = height; }
		function update(dt, now, animate, pointer) {
			if (animate) phase += dt * 0.006;
			if (pointer.active && (pointer.type === 'mouse' || pointer.type === 'pen')) {
				pointerX += (clamp(pointer.x / Math.max(1, w) - .5, -.5, .5) - pointerX) * .035 * dt;
				pointerY += (clamp(pointer.y / Math.max(1, h) - .5, -.5, .5) - pointerY) * .025 * dt;
			} else {
				pointerX *= Math.pow(.985, dt);
				pointerY *= Math.pow(.985, dt);
			}
		}
		function ribbon(ctx, index, now) {
			var base = h * (.22 + index * .105), amp = h * (.055 + index * .012);
			var drift = phase * (index % 2 ? -.72 : .56) + index * 1.7;
			var grad = ctx.createLinearGradient(0, base - amp * 2, w, base + amp * 2);
			var colors = [
				['rgba(71, 245, 196, 0)', 'rgba(63, 235, 190, .19)', 'rgba(93, 134, 255, .10)', 'rgba(71, 245, 196, 0)'],
				['rgba(89, 190, 255, 0)', 'rgba(77, 161, 255, .16)', 'rgba(191, 110, 255, .12)', 'rgba(89, 190, 255, 0)'],
				['rgba(87, 255, 210, 0)', 'rgba(87, 255, 210, .12)', 'rgba(95, 133, 255, .10)', 'rgba(87, 255, 210, 0)']
			][index % 3];
			grad.addColorStop(0, colors[0]); grad.addColorStop(.28, colors[1]);
			grad.addColorStop(.72, colors[2]); grad.addColorStop(1, colors[3]);
			ctx.beginPath();
			ctx.moveTo(0, base);
			for (var x = 0; x <= w + 24; x += Math.max(24, w / 18)) {
				var nx = x / Math.max(1, w);
				var y = base + Math.sin(nx * 6.1 + drift) * amp +
					Math.sin(nx * 11.4 - drift * .7) * amp * .28 +
					pointerY * h * .035 + pointerX * h * .045;
				ctx.lineTo(x, y);
			}
			/* Extend the translucent ribbon beyond the viewport so its fill never ends in a hard horizontal seam. */
			ctx.lineTo(w, h + amp * 2.5); ctx.lineTo(0, h + amp * 2.5); ctx.closePath();
			ctx.fillStyle = grad; ctx.fill();
			ctx.save(); ctx.globalCompositeOperation = 'screen';
			ctx.strokeStyle = colors[1]; ctx.globalAlpha = .32; ctx.lineWidth = 1.4;
			ctx.shadowColor = colors[2]; ctx.shadowBlur = 18; ctx.stroke(); ctx.restore();
		}
		return {
			resize: resize,
			update: update,
			draw: function (ctx, width, height, now) {
				ctx.save();
				ctx.globalCompositeOperation = 'screen';
				for (var i = 0; i < 3; i++) ribbon(ctx, i, now);
				var glow = ctx.createRadialGradient(w * (.5 + pointerX * .24), h * (.28 + pointerY * .18), 0,
					w * (.5 + pointerX * .24), h * (.28 + pointerY * .18), Math.min(w, h) * .42);
				glow.addColorStop(0, 'rgba(95, 255, 207, .055)');
				glow.addColorStop(1, 'rgba(95, 255, 207, 0)');
				ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
				ctx.restore();
			}
		};
	};
})(window);
