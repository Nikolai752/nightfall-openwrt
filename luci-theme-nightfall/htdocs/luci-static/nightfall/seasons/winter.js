/*!
 * Nightfall winter — snowfall, terrain accumulation and snow clearing.
 */
(function (window) {
	'use strict';
	var register = window.NFSeasonModules = window.NFSeasonModules || {};
	register.winter = function (api) {
		var flakes = [], dust = [], terrain = [], target = [], cols = 0, w = api.width, h = api.height, spawn = 0, windTime = 0, touchLastX = -1, touchLastY = -1;
		var rnd = api.random, clamp = api.clamp;
		function resize(width, height) {
			var old = terrain, oldCols = cols; w = width; h = height;
			cols = Math.ceil(w / 8) + 1; terrain = new Array(cols); target = new Array(cols);
			for (var i = 0; i < cols; i++) terrain[i] = target[i] = oldCols ? (old[clamp(Math.round(i * oldCols / cols), 0, oldCols - 1)] || 0) : 0;
		}
		function seed(f, initial) {
			var depth = f.depth || (.28 + Math.random() * .72);
			f.x = rnd(-8, w + 8); f.y = initial ? rnd(-h * .2, -2) : rnd(-h * .18, -4);
			f.depth = depth; f.r = .65 + depth * 2.05; f.v = (22 + depth * 62 + rnd(0, 10)) / 60;
			f.drift = rnd(.012, .035); f.phase = rnd(0, 6.28); f.alpha = .28 + depth * .62;
			f.twinkle = Math.random() < .24 ? rnd(.8, 1.6) : 0; f.tw = rnd(0, 6.28);
		}
		function puff(x, y, n) {
			for (var i = 0; i < n && dust.length < 70; i++) {
				var a = rnd(Math.PI, Math.PI * 2), speed = rnd(.5, 2.4);
				dust.push({ x: x, y: y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - rnd(.2, 1.2), r: rnd(.7, 1.8), life: 26 });
			}
		}
		function ground(x) { return terrain[clamp(Math.floor(x / 8), 0, cols - 1)] || 0; }
		function add(x, amount) {
			var at = Math.floor(x / 8);
			for (var j = -18; j <= 18; j++) { var k = at + j; if (k < 0 || k >= cols) continue; target[k] = Math.min(h * .24, (target[k] || 0) + amount * 1.1 * Math.exp(-(j * j) / 128)); }
		}
		function clear(x, y, radius) {
			if (!api.settings().interaction || y < h - Math.max(ground(x) + 54, 76)) return false;
			var at = Math.floor(x / 8), span = Math.ceil(radius / 8), hit = false;
			for (var i = Math.max(0, at - span); i <= Math.min(cols - 1, at + span); i++) {
				var dist = Math.abs(i * 8 - x);
				if (dist <= radius && Math.max(terrain[i] || 0, target[i] || 0) > .15) {
					target[i] = Math.max(0, target[i] - (1 - dist / radius) * 2.4); hit = true;
				}
			}
			if (hit && Math.random() > .5) puff(x, y, 2);
			return hit;
		}
		function relax(dt) {
			var next = target.slice(), blend = 1 - Math.pow(.78, dt), follow = 1 - Math.pow(.91, dt);
			for (var i = 2; i < cols - 2; i++) { var smooth = (target[i-2] + 4*target[i-1] + 6*target[i] + 4*target[i+1] + target[i+2]) / 16; next[i] = target[i] + (smooth - target[i]) * blend; }
			for (var j = 0; j < cols; j++) { target[j] = next[j]; terrain[j] += (target[j] - terrain[j]) * follow; }
		}
		function drawWinterLandscape(ctx, now, dark) {
			/* Atmospheric sky: transparent overlays preserve the selected theme background. */
			var haze = ctx.createRadialGradient(w * .5, h * .62, 0, w * .5, h * .62, Math.max(w, h) * .72);
			haze.addColorStop(0, dark ? 'rgba(107,163,208,.16)' : 'rgba(255,255,255,.28)');
			haze.addColorStop(1, 'rgba(255,255,255,0)');
			ctx.fillStyle = haze; ctx.fillRect(0, h * .22, w, h * .7);
			if (dark) {
				ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = .075;
				for (var a = 0; a < 2; a++) {
					ctx.beginPath();
					for (var xx = -20; xx <= w + 20; xx += 22) {
						var yy = h * (.105 + a * .105) + Math.sin(xx * .0018 + a * 1.8 + now * .000055) * h * .026 + Math.sin(xx * .004 + a + now * .00004) * h * .012;
						if (xx === -20) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
					}
					ctx.strokeStyle = a ? '#6aaee7' : '#55d9bd'; ctx.lineWidth = Math.max(34, h * .055); ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 34; ctx.stroke();
				}
				ctx.restore();
			}
			/* Distant mountain chain: distinct angular peaks with pale snow caps. */
			function ridge(base, scale, phase, fill, snow, step) {
				var pts = [], x, y;
				for (x = -step; x <= w + step; x += step) {
					var broad = Math.max(0, Math.sin(x * .00165 + phase));
					var sharp = Math.pow(Math.max(0, Math.sin(x * .0039 + phase * 1.73)), 1.7);
					var notch = Math.sin(x * .0068 + phase * 2.4) * .045;
					y = base - broad * h * scale - sharp * h * scale * .30 + notch * h;
					pts.push([x, y]);
				}
				ctx.beginPath(); ctx.moveTo(pts[0][0], h * .88); ctx.lineTo(pts[0][0], pts[0][1]);
				for (var p = 1; p < pts.length; p++) ctx.lineTo(pts[p][0], pts[p][1]);
				ctx.lineTo(w + step, h * .88); ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
				ctx.save(); ctx.globalAlpha = dark ? .78 : .72; ctx.fillStyle = snow;
				for (var q = 1; q < pts.length - 1; q++) {
					var peak = pts[q][1], left = pts[q-1][1], right = pts[q+1][1];
					if (peak < left - h * .003 && peak < right - h * .003) {
						var cap = h * (.025 + (q % 3) * .006);
						ctx.beginPath(); ctx.moveTo(pts[q][0] - step * 1.2, peak + cap * 1.45);
						ctx.lineTo(pts[q][0], peak - 1); ctx.lineTo(pts[q][0] + step * 1.15, peak + cap * 1.5);
						ctx.lineTo(pts[q][0] + step * .35, peak + cap * .95);
						ctx.lineTo(pts[q][0], peak + cap * 1.2);
						ctx.lineTo(pts[q][0] - step * .35, peak + cap * .9); ctx.closePath(); ctx.fill();
					}
				}
				ctx.restore();
			}
			/* Two mountain depths leave the central work area readable. */
			ridge(h * .66, .22, .45, dark ? 'rgba(53,91,130,.43)' : 'rgba(112,151,184,.30)', 'rgba(218,237,255,.82)', 34);
			ridge(h * .72, .145, 2.15, dark ? 'rgba(31,68,104,.58)' : 'rgba(83,126,161,.34)', 'rgba(232,245,255,.78)', 27);
			/* Layered evergreen forest: irregular spacing, varied heights and softened distance. */
			function fir(x, base, size, color, snow, detail) {
				ctx.save(); ctx.translate(x, base); ctx.fillStyle = color;
				ctx.beginPath(); ctx.moveTo(0, -size);
				ctx.lineTo(-size*.17, -size*.69); ctx.lineTo(-size*.08, -size*.70);
				ctx.lineTo(-size*.29, -size*.43); ctx.lineTo(-size*.16, -size*.45);
				ctx.lineTo(-size*.42, -size*.16); ctx.lineTo(-size*.25, -size*.18);
				ctx.lineTo(-size*.5, 0); ctx.lineTo(size*.5, 0);
				ctx.lineTo(size*.25, -size*.18); ctx.lineTo(size*.42, -size*.16);
				ctx.lineTo(size*.16, -size*.45); ctx.lineTo(size*.29, -size*.43);
				ctx.lineTo(size*.08, -size*.70); ctx.lineTo(size*.17, -size*.69);
				ctx.closePath(); ctx.fill();
				if (detail) {
					ctx.strokeStyle = snow; ctx.lineWidth = Math.max(.7, size*.018); ctx.lineCap = 'round';
					ctx.beginPath();
					ctx.moveTo(-size*.16,-size*.66);ctx.lineTo(size*.01,-size*.72);
					ctx.moveTo(-size*.27,-size*.40);ctx.lineTo(size*.04,-size*.47);
					ctx.moveTo(-size*.39,-size*.13);ctx.lineTo(size*.07,-size*.21);
					ctx.stroke();
				}
				ctx.restore();
			}
			function forest(base, step, minSize, maxSize, alpha, color, snow, detail) {
				ctx.save(); ctx.globalAlpha = alpha;
				var count = Math.ceil(w / step) + 2;
				for (var i = 0; i < count; i++) {
					var jitter = Math.sin(i*12.9898 + step)*step*.34;
					var x = i*step + jitter - step;
					var n = .5 + .5*Math.sin(i*7.13 + step*.17);
					var size = minSize + (maxSize-minSize)*n;
					var y = base + Math.sin(i*3.71)*h*.009;
					fir(x,y,size,color,snow,detail);
				}
				ctx.restore();
			}
			forest(h*.755, 19, h*.045, h*.095, dark?.48:.28, dark?'#183d5d':'#557e9b', 'rgba(221,241,255,.55)', false);
			forest(h*.825, 31, h*.075, h*.145, dark?.68:.43, dark?'#102f4c':'#345f7d', 'rgba(224,241,255,.78)', true);
			/* Soft rolling snowbanks form the foreground behind LuCI panels. */
			function snowbank(y, amp, fill, line) {
				ctx.beginPath(); ctx.moveTo(0,h); ctx.lineTo(0,y);
				for(var x=0;x<=w+18;x+=18){
					var yy=y+Math.sin(x*.0025+amp)*h*.025+Math.sin(x*.006+amp*1.7)*h*.009;
					ctx.lineTo(x,yy);
				}
				ctx.lineTo(w,h);ctx.closePath();ctx.fillStyle=fill;ctx.fill();
				ctx.beginPath();
				for(var lx=0;lx<=w+18;lx+=18){
					var ly=y+Math.sin(lx*.0025+amp)*h*.025+Math.sin(lx*.006+amp*1.7)*h*.009;
					if(lx===0)ctx.moveTo(lx,ly);else ctx.lineTo(lx,ly);
				}
				ctx.strokeStyle=line;ctx.lineWidth=1.6;ctx.stroke();
			}
			snowbank(h*.875, .4, dark?'rgba(130,174,211,.13)':'rgba(255,255,255,.22)', 'rgba(226,243,255,.18)');
		}
		function drawGround(ctx, pile) {
			var max=Math.max(18,h*.24*pile/200),grad=ctx.createLinearGradient(0,h-max,0,h),pts=[],i,x,y,mid;
			grad.addColorStop(0,'rgba(249,252,255,.98)');grad.addColorStop(.34,'rgba(239,247,255,.99)');grad.addColorStop(.7,'rgba(213,231,250,.98)');grad.addColorStop(1,'rgba(179,207,239,.98)');
			for(i=0;i<cols;i++)pts.push([i*8,h-Math.min(terrain[i]||0,max)]);
			ctx.beginPath();ctx.moveTo(0,h);ctx.lineTo(pts[0][0],pts[0][1]);
			for(i=1;i<pts.length;i++){mid=(pts[i-1][0]+pts[i][0])*.5;ctx.quadraticCurveTo(pts[i-1][0],pts[i-1][1],mid,(pts[i-1][1]+pts[i][1])*.5);}
			ctx.lineTo(w,h);ctx.closePath();ctx.fillStyle=grad;ctx.fill();
			ctx.save();ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);
			for(i=1;i<pts.length;i++){mid=(pts[i-1][0]+pts[i][0])*.5;ctx.quadraticCurveTo(pts[i-1][0],pts[i-1][1],mid,(pts[i-1][1]+pts[i][1])*.5);}
			ctx.lineTo(pts[pts.length-1][0],pts[pts.length-1][1]);ctx.strokeStyle='rgba(255,255,255,.96)';ctx.lineWidth=2.4;ctx.shadowColor='rgba(88,131,184,.35)';ctx.shadowBlur=7;ctx.shadowOffsetY=-1;ctx.stroke();
			ctx.shadowColor='transparent';ctx.shadowBlur=0;ctx.shadowOffsetY=0;ctx.strokeStyle='rgba(105,145,194,.18)';ctx.lineWidth=1;ctx.stroke();ctx.restore();
			ctx.save();ctx.globalAlpha=.22;ctx.fillStyle='#fff';
			for(i=0;i<cols;i+=5){x=i*8;y=h-Math.min(terrain[i]||0,max);ctx.beginPath();ctx.ellipse(x,y+8,8+(i%3)*3,1.2,0,0,Math.PI*2);ctx.fill();}
			ctx.restore();
		}
		function tree(ctx,x,base,s,dark){ctx.save();ctx.translate(x,base);ctx.scale(s,s);ctx.fillStyle=dark?'#142c45':'#477c79';ctx.beginPath();ctx.moveTo(0,-92);ctx.lineTo(-27,-47);ctx.lineTo(-14,-48);ctx.lineTo(-36,-15);ctx.lineTo(-20,-17);ctx.lineTo(-42,0);ctx.lineTo(42,0);ctx.lineTo(20,-17);ctx.lineTo(36,-15);ctx.lineTo(14,-48);ctx.lineTo(27,-47);ctx.closePath();ctx.fill();ctx.strokeStyle=dark?'rgba(218,239,255,.9)':'rgba(255,255,255,.96)';ctx.lineWidth=5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(0,-88);ctx.lineTo(-8,-70);ctx.moveTo(-18,-43);ctx.lineTo(3,-49);ctx.moveTo(-25,-12);ctx.lineTo(8,-20);ctx.stroke();ctx.fillStyle='#705a48';ctx.fillRect(-3,-2,6,9);ctx.restore();}
		function lamp(ctx,x,base,s,dark){ctx.save();ctx.translate(x,base);ctx.scale(s,s);ctx.strokeStyle=dark?'#9eb9d5':'#71899e';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-66);ctx.lineTo(11,-72);ctx.lineTo(11,-62);ctx.stroke();ctx.fillStyle='rgba(255,211,126,.22)';ctx.beginPath();ctx.arc(11,-58,22,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ffd88a';ctx.fillRect(7,-64,8,12);ctx.restore();}
		function snowman(ctx,x,base,s){ctx.save();ctx.translate(x,base);ctx.scale(s,s);ctx.fillStyle='#fff';ctx.strokeStyle='rgba(150,185,215,.8)';ctx.beginPath();ctx.arc(0,-22,22,0,Math.PI*2);ctx.arc(0,-57,15,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#25384b';ctx.beginPath();ctx.arc(-5,-60,1.7,0,Math.PI*2);ctx.arc(5,-60,1.7,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ef9a43';ctx.beginPath();ctx.moveTo(0,-55);ctx.lineTo(12,-52);ctx.lineTo(0,-50);ctx.fill();ctx.fillStyle='#c94d58';ctx.fillRect(-14,-47,28,5);ctx.fillRect(5,-49,6,13);ctx.fillStyle='#25384b';ctx.beginPath();ctx.arc(0,-31,2,0,Math.PI*2);ctx.arc(0,-23,2,0,Math.PI*2);ctx.arc(0,-15,2,0,Math.PI*2);ctx.fill();ctx.fillStyle='#354b62';ctx.fillRect(-11,-75,22,4);ctx.fillRect(-8,-89,16,15);ctx.restore();}
		for(var i=0;i<90;i++){var f={};seed(f,true);flakes.push(f);} resize(w,h);
		return {
			resize:resize,
			update:function(dt,now,animate,pointer,cfg){
				if(pointer.active&&cfg.interaction&&(pointer.type==='mouse'||pointer.type==='pen'))clear(pointer.x,pointer.y,pointer.type==='pen'?42:34);
				if(pointer.type==='touch'&&pointer.down&&cfg.interaction){
					if(touchLastX<0){clear(pointer.x,pointer.y,42);}
					else {var dx=pointer.x-touchLastX,dy=pointer.y-touchLastY,steps=Math.max(1,Math.ceil(Math.sqrt(dx*dx+dy*dy)/8));for(var s=1;s<=steps;s++)clear(touchLastX+dx*s/steps,touchLastY+dy*s/steps,42);}
					touchLastX=pointer.x;touchLastY=pointer.y;
				}else if(pointer.type==='touch'&&!pointer.down){touchLastX=touchLastY=-1;}
				if(!animate)return;
				spawn+=dt*cfg.density*.022;while(spawn>=1&&flakes.length<210){var f={};seed(f,false);flakes.push(f);spawn--;}windTime+=dt;
				for(var i=flakes.length-1;i>=0;i--){var p=flakes[i];p.phase+=dt*p.drift;p.tw+=dt*2.4;p.x+=(Math.sin(p.phase)*.42*p.depth+Math.sin(windTime*.008)*cfg.wind*.012)*dt;p.y+=p.v*dt*(1+cfg.wind*.002);if(p.y>=h-ground(p.x)-p.r&&p.y<h){add(p.x,.3+p.depth*.55);if(p.depth>.72&&Math.random()>.86)puff(p.x,h-ground(p.x),3);seed(p,false);}if(p.x < -16)p.x=w+8;if(p.x>w+16)p.x=-8;}
				for(var d=dust.length-1;d>=0;d--){dust[d].x+=dust[d].vx*dt;dust[d].y+=dust[d].vy*dt;dust[d].vy+=.07*dt;dust[d].life-=dt;if(dust[d].life<=0)dust.splice(d,1);}relax(dt);
			},
			draw:function(ctx,width,height,now,pointer,cfg){
				var dark=api.root.getAttribute('data-darkmode')==='true';
				drawWinterLandscape(ctx, now, dark);
				if(dark){var glow=ctx.createLinearGradient(0,0,w*.5,h*.7);glow.addColorStop(0,'rgba(24,83,137,.12)');glow.addColorStop(1,'rgba(70,57,137,.02)');ctx.fillStyle=glow;ctx.fillRect(0,0,w,h*.65);ctx.save();ctx.beginPath();ctx.rect(0,0,w,Math.min(h*.075,54));ctx.clip();ctx.globalCompositeOperation='screen';ctx.globalAlpha=.075;for(var a=0;a<2;a++){ctx.beginPath();for(var xx=-20;xx<=w+20;xx+=24){var yy=h*(.018+a*.022)+Math.sin(xx*.003+a*1.7+now*.00012)*7+Math.sin(xx*.007+a+now*.00008)*3;if(xx===-20)ctx.moveTo(xx,yy);else ctx.lineTo(xx,yy);}ctx.strokeStyle=['#4be0bd','#54b8ef'][a];ctx.lineWidth=9;ctx.shadowColor=ctx.strokeStyle;ctx.shadowBlur=12;ctx.stroke();}ctx.restore();ctx.fillStyle='rgba(225,242,255,.72)';for(var st=0;st<26;st++){var sx=(st*137.5)%w,sy=(st*47.3)%Math.max(1,h*.42);ctx.globalAlpha=.35+(st%4)*.12;ctx.beginPath();ctx.arc(sx,sy,st%7===0?1.5:.8,0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;}else{var sun=ctx.createRadialGradient(w*.82,h*.12,2,w*.82,h*.12,Math.min(w,h)*.34);sun.addColorStop(0,'rgba(255,239,190,.24)');sun.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=sun;ctx.fillRect(w*.48,0,w*.52,h*.58);}
				for(var i=0;i<flakes.length;i++){var f=flakes[i],pulse=f.twinkle ? .88+.12*Math.sin(f.tw*f.twinkle) : 1;ctx.globalAlpha=f.alpha*pulse;ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(f.x,f.y,f.r,0,Math.PI*2);ctx.fill();if(f.depth>.78){ctx.globalAlpha=f.alpha*.16;ctx.beginPath();ctx.arc(f.x,f.y,f.r*2.1,0,Math.PI*2);ctx.fill();}}
				ctx.globalAlpha=1;
				for(var d=0;d<dust.length;d++){var q=dust[d];ctx.globalAlpha=Math.min(1,q.life/26);ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(q.x,q.y,q.r,0,Math.PI*2);ctx.fill();}
				ctx.globalAlpha=1;drawGround(ctx,cfg.pile);
				if(w>520){tree(ctx,w*.035,h-Math.min(ground(w*.035),h*.24)+5,.65,dark);tree(ctx,w*.965,h-Math.min(ground(w*.965),h*.24)+5,.72,dark);tree(ctx,w*.115,h-Math.min(ground(w*.115),h*.24)+5,.42,dark);tree(ctx,w*.885,h-Math.min(ground(w*.885),h*.24)+5,.45,dark);snowman(ctx,w*.075,h-Math.min(ground(w*.075),h*.24)+5,.72);snowman(ctx,w*.925,h-Math.min(ground(w*.925),h*.24)+5,.76);lamp(ctx,w*.16,h-Math.min(ground(w*.16),h*.24)+3,.72,dark);lamp(ctx,w*.84,h-Math.min(ground(w*.84),h*.24)+3,.72,dark);}else snowman(ctx,w*.12,h-Math.min(ground(w*.12),h*.24)+5,.62);
			}
		};
	};
})(window);
