/*!
 * Nightfall Underwater Live — slow caustic rays and suspended particles.
 */
(function (window) {
	'use strict';
	var modules = window.NFSeasonModules = window.NFSeasonModules || {};
	modules.underwater = function (api) {
		var w = api.width, h = api.height, rnd = api.random, clamp = api.clamp;
		var particles = [], phase = 0, px = 0;
		function resize(width, height) {
			w = width; h = height;
			var count = clamp(Math.round(w * h / 18000), 48, 105);
			while (particles.length < count) particles.push({ x:rnd(0,w), y:rnd(0,h), r:rnd(1.1,3.2), speed:rnd(.12,.48), drift:rnd(-.18,.18), phase:rnd(0,6.28), alpha:rnd(.3,.68) });
			if (particles.length > count) particles.length = count;
		}
		resize(w,h);
		return {
			resize: resize,
			update: function(dt, now, animate, pointer) {
				if (!animate) return;
				phase += dt * .0055;
				if (pointer.active && (pointer.type === 'mouse' || pointer.type === 'pen')) px += (clamp(pointer.x / Math.max(1,w) - .5,-.5,.5) - px) * .012 * dt;
				else px *= Math.pow(.995,dt);
				for (var i=0;i<particles.length;i++) { var p=particles[i]; p.phase += dt*.008; p.x += (p.drift + px*.35)*dt; p.y -= p.speed*dt; if(p.y < -8){p.y=h+8;p.x=rnd(0,w);} if(p.x < -8)p.x=w+8; if(p.x>w+8)p.x=-8; }
			},
			draw: function(ctx, width, height, now) {
				ctx.save(); ctx.globalCompositeOperation='screen';
				for(var r=0;r<6;r++) {
					var x=w*(.12+r*.19)+Math.sin(phase*.7+r*1.8)*w*.055+px*w*.025;
					var grad=ctx.createLinearGradient(x,0,x+w*.18,h*.86);
					grad.addColorStop(0,'rgba(167,235,255,0)'); grad.addColorStop(.35,'rgba(167,235,255,.095)'); grad.addColorStop(1,'rgba(167,235,255,0)');
					ctx.fillStyle=grad; ctx.beginPath(); ctx.moveTo(x-w*.055,0); ctx.lineTo(x+w*.045,0); ctx.lineTo(x+w*.22,h*.86); ctx.lineTo(x+w*.10,h*.86); ctx.closePath(); ctx.fill();
				}
				for(var i=0;i<particles.length;i++){var p=particles[i],tw=.65+.35*Math.sin(p.phase);ctx.globalAlpha=p.alpha*tw;ctx.fillStyle='#b9f4ff';ctx.shadowColor='#69dfff';ctx.shadowBlur=12;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();}
				ctx.globalAlpha=1;ctx.shadowBlur=0;ctx.restore();
			}
		};
	};
})(window);
