/*!
 * Nightfall FogMount Live — layered volumetric-style fog for the fogmount background.
 * Draws a small number of smooth ribbons to stay light on router/mobile clients.
 */
(function (window) {
	'use strict';
	var register = window.NFSeasonModules = window.NFSeasonModules || {};
	register.fogmount = function (api) {
		var w = api.width, h = api.height, phase = 0, px = 0, py = 0;
		var clamp = api.clamp;
		var layers = [
			{ y: .49, a: .105, speed: .34, alpha: .19, color: [205, 225, 238] },
			{ y: .58, a: .085, speed: -.25, alpha: .22, color: [178, 205, 224] },
			{ y: .68, a: .12, speed: .19, alpha: .17, color: [221, 232, 238] },
			{ y: .78, a: .075, speed: -.14, alpha: .14, color: [160, 190, 211] }
		];
		function resize(width, height) { w = width; h = height; }
		function update(dt, now, animate, pointer) {
			if (animate) phase += dt * .0032;
			if (pointer.active && (pointer.type === 'mouse' || pointer.type === 'pen')) {
				px += (clamp(pointer.x / Math.max(1, w) - .5, -.5, .5) - px) * .025 * dt;
				py += (clamp(pointer.y / Math.max(1, h) - .5, -.5, .5) - py) * .02 * dt;
			} else { px *= Math.pow(.99, dt); py *= Math.pow(.99, dt); }
		}
		function drawLayer(ctx, layer, index) {
			var y = h * layer.y + py * h * (.025 + index * .006);
			var amp = h * layer.a;
			var drift = phase * layer.speed + index * 2.1;
			var c = layer.color;
			var grad = ctx.createLinearGradient(0, y - amp * 1.5, 0, y + amp * 1.8);
			grad.addColorStop(0, 'rgba(' + c.join(',') + ',0)');
			grad.addColorStop(.42, 'rgba(' + c.join(',') + ',' + layer.alpha + ')');
			grad.addColorStop(1, 'rgba(' + c.join(',') + ',0)');
			ctx.beginPath();
			ctx.moveTo(0, y);
			for (var x = 0; x <= w + 20; x += Math.max(28, w / 16)) {
				var n = x / Math.max(1, w);
				var yy = y + Math.sin(n * 7.4 + drift) * amp +
					Math.sin(n * 13.2 - drift * .8) * amp * .25 + px * h * .035;
				ctx.lineTo(x, yy);
			}
			ctx.lineTo(w, y + amp * 2.4); ctx.lineTo(0, y + amp * 2.4); ctx.closePath();
			ctx.fillStyle = grad; ctx.fill();
		}
		return {
			resize: resize,
			update: update,
			draw: function (ctx) {
				ctx.save();
				ctx.globalCompositeOperation = 'screen';
				for (var i = 0; i < layers.length; i++) drawLayer(ctx, layers[i], i);
				var haze = ctx.createRadialGradient(w * (.52 + px * .2), h * (.62 + py * .12), 0,
					w * (.52 + px * .2), h * (.62 + py * .12), Math.max(w, h) * .58);
				haze.addColorStop(0, 'rgba(205, 225, 238, .075)');
				haze.addColorStop(1, 'rgba(205, 225, 238, 0)');
				ctx.fillStyle = haze; ctx.fillRect(0, 0, w, h);
				ctx.restore();
			}
		};
	};
})(window);
