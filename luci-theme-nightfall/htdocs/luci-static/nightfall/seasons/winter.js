/*!
 * Nightfall winter — snowfall, terrain accumulation and snow clearing.
 */
(function (window) {
	'use strict';
	var register = window.NFSeasonModules = window.NFSeasonModules || {};
	register.winter = function (api) {
		var flakes = [], dust = [], terrain = [], target = [], cols = 0, w = api.width, h = api.height, spawn = 0, windTime = 0;
		var rnd = api.random, clamp = api.clamp;
		function resize(width, height) {
			var old = terrain, oldCols = cols; w = width; h = height;
			cols = Math.ceil(w / 8) + 1; terrain = new Array(cols); target = new Array(cols);
			for (var i = 0; i < cols; i++) terrain[i] = target[i] = oldCols ? (old[clamp(Math.round(i * oldCols / cols), 0, oldCols - 1)] || 0) : 0;
		}
		function seed(f, initial) {
			var depth = .28 + Math.random() * .72;
			f.x = rnd(-8, w + 8); f.y = initial ? rnd(-h * .2, -2) : rnd(-h * .18, -4);
			f.depth = depth; f.r = .65 + depth * 2.05; f.v = (22 + depth * 62 + rnd(0, 10)) / 60;
			f.drift = rnd(.012, .035); f.phase = rnd(0, 6.28); f.alpha = .28 + depth * .62;
			f.twinkle = Math.random() < .24 ? rnd(.8, 1.6) : 0; f.tw = rnd(0, 6.28);
		}
		function ground(x) { return terrain[clamp(Math.floor(x / 8), 0, cols - 1)] || 0; }
		function add(x, amount) {
			var at = Math.floor(x / 8);
			for (var j = -18; j <= 18; j++) { var k = at + j; if (k < 0 || k >= cols) continue; target[k] = Math.min(h * .24, (target[k] || 0) + amount * 1.1 * Math.exp(-(j * j) / 128)); }
		}
		function clear(x, y, radius) {
			if (!api.settings().interaction || y < h - Math.max(ground(x) + 54, 76)) return;
			var at = Math.floor(x / 8), span = Math.ceil(radius / 8);
			for (var i = Math.max(0, at - span); i <= Math.min(cols - 1, at + span); i++) { var dist = Math.abs(i * 8 - x); if (dist <= radius) target[i] = Math.max(0, target[i] - (1 - dist / radius) * 2.4); }
		}
		function relax(dt) {
			var next = target.slice(), blend = 1 - Math.pow(.78, dt), follow = 1 - Math.pow(.91, dt);
			for (var i = 2; i < cols - 2; i++) { var smooth = (target[i-2] + 4*target[i-1] + 6*target[i] + 4*target[i+1] + target[i+2]) / 16; next[i] = target[i] + (smooth - target[i]) * blend; }
			for (var j = 0; j < cols; j++) { target[j] = next[j]; terrain[j] += (target[j] - terrain[j]) * follow; }
		}
		function drawGround(ctx, pile) {
			var max = Math.max(18, h * .24 * pile / 200), grad = ctx.createLinearGradient(0, h-max, 0, h);
			grad.addColorStop(0,'rgba(249,252,255,.98)');grad.addColorStop(.34,'rgba(239,247,255,.99)');grad.addColorStop(.7,'rgba(213,231,250,.98)');grad.addColorStop(1,'rgba(179,207,239,.98)');
			ctx.beginPath();ctx.moveTo(0,h);for(var i=0;i<cols;i++)ctx.lineTo(i*8,h-Math.min(terrain[i]||0,max));ctx.lineTo(w,h);ctx.closePath();ctx.fillStyle=grad;ctx.fill();
			ctx.beginPath();for(var j=0;j<cols;j++){var x=j*8,y=h-Math.min(terrain[j]||0,max);if(!j)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.strokeStyle='rgba(255,255,255,.95)';ctx.lineWidth=2.2;ctx.shadowColor='rgba(88,131,184,.3)';ctx.shadowBlur=6;ctx.stroke();ctx.shadowBlur=0;
		}
		function tree(ctx,x,base,s,dark){ctx.save();ctx.translate(x,base);ctx.scale(s,s);ctx.fillStyle=dark?'#142c45':'#477c79';ctx.beginPath();ctx.moveTo(0,-92);ctx.lineTo(-27,-47);ctx.lineTo(-14,-48);ctx.lineTo(-36,-15);ctx.lineTo(-20,-17);ctx.lineTo(-42,0);ctx.lineTo(42,0);ctx.lineTo(20,-17);ctx.lineTo(36,-15);ctx.lineTo(14,-48);ctx.lineTo(27,-47);ctx.closePath();ctx.fill();ctx.strokeStyle='rgba(255,255,255,.9)';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(0,-88);ctx.lineTo(-8,-70);ctx.moveTo(-18,-43);ctx.lineTo(3,-49);ctx.stroke();ctx.restore();}
		function snowman(ctx,x,base,s){ctx.save();ctx.translate(x,base);ctx.scale(s,s);ctx.fillStyle='#fff';ctx.strokeStyle='rgba(150,185,215,.8)';ctx.beginPath();ctx.arc(0,-22,22,0,Math.PI*2);ctx.arc(0,-57,15,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#25384b';ctx.beginPath();ctx.arc(-5,-60,1.7,0,7);ctx.arc(5,-60,1.7,0,7);ctx.fill();ctx.fillStyle='#ef9a43';ctx.beginPath();ctx.moveTo(0,-55);ctx.lineTo(12,-52);ctx.lineTo(0,-50);ctx.fill();ctx.fillStyle='#c94d58';ctx.fillRect(-14,-47,28,5);ctx.fillRect(5,-49,6,13);ctx.fillStyle='#354b62';ctx.fillRect(-11,-75,22,4);ctx.fillRect(-8,-89,16,15);ctx.restore();}
		for(var i=0;i<90;i++){var f={};seed(f,true);flakes.push(f);} resize(w,h);
		return {
			resize:resize,
			update:function(dt,now,animate,pointer,cfg){
				if(!animate)return;
				spawn+=dt*cfg.density*.022;while(spawn>=1&&flakes.length<210){var f={};seed(f,false);flakes.push(f);spawn--;}windTime+=dt;
				for(var i=flakes.length-1;i>=0;i--){var p=flakes[i];p.phase+=dt*p.drift;p.tw+=dt*2.4;p.x+=(Math.sin(p.phase)*.42*p.depth+Math.sin(windTime*.008)*cfg.wind*.012)*dt;p.y+=p.v*dt*(1+cfg.wind*.002);if(p.y>=h-ground(p.x)-p.r&&p.y<h){add(p.x,.3+p.depth*.55);seed(p,false);}if(p.x < -16)p.x=w+8;if(p.x>w+16)p.x=-8;}
				for(var d=dust.length-1;d>=0;d--){dust[d].x+=dust[d].vx*dt;dust[d].y+=dust[d].vy*dt;dust[d].life-=dt;if(dust[d].life<=0)dust.splice(d,1);}relax(dt);
				if(pointer.active&&cfg.interaction&&(pointer.type==='mouse'||pointer.type==='pen'))clear(pointer.x,pointer.y,34);
				if(pointer.active&&pointer.down&&cfg.interaction&&pointer.type==='touch')clear(pointer.x,pointer.y,42);
			},
			draw:function(ctx,width,height,now,pointer,cfg){
				var dark=api.root.getAttribute('data-darkmode')==='true';
				if(dark){var glow=ctx.createLinearGradient(0,0,w*.5,h*.7);glow.addColorStop(0,'rgba(24,83,137,.12)');glow.addColorStop(1,'rgba(70,57,137,.02)');ctx.fillStyle=glow;ctx.fillRect(0,0,w,h*.65);}
				for(var i=0;i<flakes.length;i++){var f=flakes[i],pulse=f.twinkle ? .88+.12*Math.sin(f.tw*f.twinkle) : 1;ctx.globalAlpha=f.alpha*pulse;ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(f.x,f.y,f.r,0,Math.PI*2);ctx.fill();if(f.depth>.78){ctx.globalAlpha=f.alpha*.16;ctx.beginPath();ctx.arc(f.x,f.y,f.r*2.1,0,Math.PI*2);ctx.fill();}}
				ctx.globalAlpha=1;drawGround(ctx,cfg.pile);
				if(w>520){tree(ctx,w*.035,h-Math.min(ground(w*.035),h*.24)+5,.65,dark);tree(ctx,w*.965,h-Math.min(ground(w*.965),h*.24)+5,.72,dark);snowman(ctx,w*.075,h-Math.min(ground(w*.075),h*.24)+5,.72);}else snowman(ctx,w*.12,h-Math.min(ground(w*.12),h*.24)+5,.62);
			}
		};
	};
})(window);
