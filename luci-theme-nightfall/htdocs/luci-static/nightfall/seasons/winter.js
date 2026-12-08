/*!
 * Nightfall winter — snowfall, terrain accumulation and snow clearing.
 */
(function (window) {
	'use strict';
	var register = window.NFSeasonModules = window.NFSeasonModules || {};
	register.winter = function (api) {
		var flakes = [], dust = [], terrain = [], target = [], cols = 0, w = api.width, h = api.height, spawn = 0, windTime = 0, touchLastX = -1, touchLastY = -1, foregroundCanvas = null, foregroundCtx = null, foregroundDpr = 1;
		var rnd = api.random, clamp = api.clamp;
		function resize(width, height) {
			var old = terrain, oldCols = cols; w = width; h = height;
			cols = Math.ceil(w / 8) + 1; terrain = new Array(cols); target = new Array(cols); resizeForeground();
			for (var i = 0; i < cols; i++) terrain[i] = target[i] = oldCols ? (old[clamp(Math.round(i * oldCols / cols), 0, oldCols - 1)] || 0) : 0;
		}
		function ensureForeground() {
			if (foregroundCanvas || !window.document || !document.body) return;
			foregroundCanvas = document.createElement('canvas');
			foregroundCanvas.id = 'nf-winter-snow-foreground';
			foregroundCanvas.setAttribute('aria-hidden', 'true');
			foregroundCanvas.style.cssText = 'position:fixed;left:0;right:0;bottom:0;width:100%;height:100%;pointer-events:none;z-index:2600';
			document.body.appendChild(foregroundCanvas);
			foregroundCtx = foregroundCanvas.getContext('2d', { alpha: true });
			resizeForeground();
		}
		function resizeForeground() {
			if (!foregroundCanvas || !foregroundCtx) return;
			foregroundDpr = Math.min(window.devicePixelRatio || 1, 1.5);
			foregroundCanvas.width = Math.round(w * foregroundDpr);
			foregroundCanvas.height = Math.round(h * foregroundDpr);
			foregroundCanvas.style.width = w + 'px';
			foregroundCanvas.style.height = h + 'px';
			foregroundCtx.setTransform(foregroundDpr, 0, 0, foregroundDpr, 0, 0);
		}
		function drawForegroundSnow(dark, pile) {
			ensureForeground();
			if (!foregroundCtx) return;
			var ctx = foregroundCtx, band = Math.min(112, Math.max(76, h * .12));
			ctx.clearRect(0, 0, w, h);
			ctx.save();
			ctx.beginPath(); ctx.rect(0, h - band, w, band); ctx.clip();
			var grad = ctx.createLinearGradient(0, h - band, 0, h);
			grad.addColorStop(0, 'rgba(249,253,255,.98)');
			grad.addColorStop(.28, 'rgba(237,247,255,.99)');
			grad.addColorStop(.72, 'rgba(211,231,250,.99)');
			grad.addColorStop(1, 'rgba(177,207,239,.99)');
			var base = Math.max(18, h * .022), max = Math.min(band - 5, h * .24 * pile / 200);
			ctx.beginPath(); ctx.moveTo(0, h);
			for (var i = 0; i < cols; i++) {
				var accumulated = Math.min(max, terrain[i] || 0);
				var wave = Math.sin(i * .19) * 2.2 + Math.sin(i * .071 + 1.3) * 3.2;
				var y = h - Math.max(base, base + accumulated * .72 + wave);
				ctx.lineTo(i * 8, y);
			}
			ctx.lineTo(w, h); ctx.closePath(); ctx.fillStyle = grad; ctx.fill();
			ctx.beginPath();
			for (var j = 0; j < cols; j++) {
				var acc = Math.min(max, terrain[j] || 0);
				var edge = h - Math.max(base, base + acc * .72 + Math.sin(j * .19) * 2.2 + Math.sin(j * .071 + 1.3) * 3.2);
				if (j === 0) ctx.moveTo(0, edge); else ctx.lineTo(j * 8, edge);
			}
			ctx.strokeStyle = 'rgba(255,255,255,.98)'; ctx.lineWidth = 2.4;
			ctx.shadowColor = 'rgba(110,153,196,.34)'; ctx.shadowBlur = 9; ctx.stroke();
			ctx.shadowBlur = 0; ctx.restore();
			/* Fine ice glints make the foreground snow read as a continuous soft drift. */
			ctx.save(); ctx.globalAlpha = dark ? .42 : .3; ctx.fillStyle = '#fff';
			for (var k = 0; k < Math.floor(w / 38); k++) {
				var sx = (k * 73.7 + 19) % w, sy = h - 8 - (k % 4) * 5;
				ctx.beginPath(); ctx.arc(sx, sy, k % 5 === 0 ? 1.3 : .7, 0, Math.PI * 2); ctx.fill();
			}
			ctx.restore();
		}
		function removeForeground() {
			if (foregroundCanvas && foregroundCanvas.parentNode) foregroundCanvas.parentNode.removeChild(foregroundCanvas);
			foregroundCanvas = foregroundCtx = null;
		}
		function seed(f, initial) {
			var depth = f.depth || (.22 + Math.random() * .78);
			f.x = rnd(-8, w + 8); f.y = initial ? rnd(-h * .2, -2) : rnd(-h * .18, -4);
			f.depth = depth; f.r = .48 + depth * 1.32; f.v = (34 + depth * 92 + rnd(0, 14)) / 60;
			f.drift = rnd(.012, .035); f.phase = rnd(0, 6.28); f.alpha = .28 + depth * .58;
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
		for(var i=0;i<150;i++){var f={};seed(f,true);flakes.push(f);} resize(w,h);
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
				spawn+=dt*cfg.density*.038;while(spawn>=1&&flakes.length<330){var f={};seed(f,false);flakes.push(f);spawn--;}windTime+=dt;
				for(var i=flakes.length-1;i>=0;i--){var p=flakes[i];p.phase+=dt*p.drift;p.tw+=dt*2.4;p.x+=(Math.sin(p.phase)*.58*p.depth+Math.sin(windTime*.008)*cfg.wind*.018)*dt;p.y+=p.v*dt*(1+cfg.wind*.002);if(p.y>=h-ground(p.x)-p.r&&p.y<h){add(p.x,.3+p.depth*.55);if(p.depth>.72&&Math.random()>.86)puff(p.x,h-ground(p.x),3);seed(p,false);}if(p.x < -16)p.x=w+8;if(p.x>w+16)p.x=-8;}
				for(var d=dust.length-1;d>=0;d--){dust[d].x+=dust[d].vx*dt;dust[d].y+=dust[d].vy*dt;dust[d].vy+=.07*dt;dust[d].life-=dt;if(dust[d].life<=0)dust.splice(d,1);}relax(dt);
			},
			draw:function(ctx,width,height,now,pointer,cfg){
				var dark=api.root.getAttribute('data-darkmode')==='true';
				drawWinterLandscape(ctx, now, dark);
				if(dark){var glow=ctx.createLinearGradient(0,0,w*.5,h*.7);glow.addColorStop(0,'rgba(24,83,137,.12)');glow.addColorStop(1,'rgba(70,57,137,.02)');ctx.fillStyle=glow;ctx.fillRect(0,0,w,h*.65);ctx.save();ctx.beginPath();ctx.rect(0,0,w,Math.min(h*.075,54));ctx.clip();ctx.globalCompositeOperation='screen';ctx.globalAlpha=.075;for(var a=0;a<2;a++){ctx.beginPath();for(var xx=-20;xx<=w+20;xx+=24){var yy=h*(.018+a*.022)+Math.sin(xx*.003+a*1.7+now*.00012)*7+Math.sin(xx*.007+a+now*.00008)*3;if(xx===-20)ctx.moveTo(xx,yy);else ctx.lineTo(xx,yy);}ctx.strokeStyle=['#4be0bd','#54b8ef'][a];ctx.lineWidth=9;ctx.shadowColor=ctx.strokeStyle;ctx.shadowBlur=12;ctx.stroke();}ctx.restore();ctx.fillStyle='rgba(225,242,255,.72)';for(var st=0;st<26;st++){var sx=(st*137.5)%w,sy=(st*47.3)%Math.max(1,h*.42);ctx.globalAlpha=.35+(st%4)*.12;ctx.beginPath();ctx.arc(sx,sy,st%7===0?1.5:.8,0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;}else{var sun=ctx.createRadialGradient(w*.82,h*.12,2,w*.82,h*.12,Math.min(w,h)*.34);sun.addColorStop(0,'rgba(255,239,190,.24)');sun.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=sun;ctx.fillRect(w*.48,0,w*.52,h*.58);}
				for(var i=0;i<flakes.length;i++){
					var f=flakes[i],pulse=f.twinkle ? .92+.08*Math.sin(f.tw*f.twinkle) : 1;
					var sway=Math.sin(f.phase)*.24*f.depth, length=f.r*(1.9+f.depth*1.5);
					ctx.globalAlpha=f.alpha*pulse;
					ctx.strokeStyle='rgba(248,252,255,.96)';ctx.lineWidth=Math.max(.65,f.r*(.48+f.depth*.18));ctx.lineCap='round';
					ctx.beginPath();ctx.moveTo(f.x-sway,f.y-length*.5);ctx.lineTo(f.x+sway,f.y+length*.5);ctx.stroke();
					if(f.depth>.9){ctx.globalAlpha=f.alpha*.09;ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(f.x,f.y,f.r*1.65,0,Math.PI*2);ctx.fill();}
				}
				ctx.globalAlpha=1;
				for(var d=0;d<dust.length;d++){var q=dust[d];ctx.globalAlpha=Math.min(1,q.life/26);ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(q.x,q.y,q.r,0,Math.PI*2);ctx.fill();}
				ctx.globalAlpha=1;drawGround(ctx,cfg.pile);drawForegroundSnow(dark,cfg.pile);
				if(w>520){tree(ctx,w*.035,h-Math.min(ground(w*.035),h*.24)+5,.65,dark);tree(ctx,w*.965,h-Math.min(ground(w*.965),h*.24)+5,.72,dark);tree(ctx,w*.115,h-Math.min(ground(w*.115),h*.24)+5,.42,dark);tree(ctx,w*.885,h-Math.min(ground(w*.885),h*.24)+5,.45,dark);snowman(ctx,w*.075,h-Math.min(ground(w*.075),h*.24)+5,.72);snowman(ctx,w*.925,h-Math.min(ground(w*.925),h*.24)+5,.76);lamp(ctx,w*.16,h-Math.min(ground(w*.16),h*.24)+3,.72,dark);lamp(ctx,w*.84,h-Math.min(ground(w*.84),h*.24)+3,.72,dark);}else snowman(ctx,w*.12,h-Math.min(ground(w*.12),h*.24)+5,.62);
			},
			destroy: function () { removeForeground(); }
		};
	};
})(window);
