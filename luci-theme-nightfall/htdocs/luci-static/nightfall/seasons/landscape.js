/*! Nightfall • shared lake, weather and frame budget for all four seasons. */
(function (window, document) {
	'use strict';
	var tau = Math.PI * 2, sin = Math.sin;
	// Shared winter palettes. The default retains Studio's original lake colours.
	var WINTER_AURORAS=[
		{ribbon:['#50e7ca00','#55f4d935','#7efcee00'],glow:['#49ffd631','#9085ff33']},
		{ribbon:['#b28bff00','#c58dff35','#f0b5ff00'],glow:['#ad87ff31','#d296ff33']},
		{ribbon:['#459fff00','#6dd4ff35','#a8f3ff00'],glow:['#52bfff31','#77f4dd33']},
		{ribbon:['#ff80ad00','#ff95c335','#ffc5e100'],glow:['#ff89c231','#cf80ff33']}
	];
	function oval(c, x, y, rx, ry, color, angle) {
		c.fillStyle = color;
		c.beginPath(); c.ellipse(x, y, rx, ry, angle || 0, 0, tau); c.fill();
	}
	function wash(c, top, bottom, colors) {
		var g = c.createLinearGradient(0, top, 0, bottom);
		colors.forEach(function (color, i) { g.addColorStop(i / (colors.length - 1), color); });
		return g;
	}
	function halo(c, x, y, r, color) {
		var g = c.createRadialGradient(x, y, 0, x, y, r);
		g.addColorStop(0, color); g.addColorStop(1, color.slice(0, 7) + '00');
		c.fillStyle = g; c.fillRect(x - r, y - r, 2*r, 2*r);
	}
	// Reproducible detail avoids reshuffling the landscape when the address bar moves.
	function randomSource(seed) {
		return function () {
			seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
			return seed / 4294967296;
		};
	}
	// Exact foreground shoreline profile, shared by terrain and rooted decorations.
	function bankProfile(s,side,layer) {
		var span=s.w*(side?.32:.47)*(1-layer*.25),rise=s.h*(side?.13:.2)*(1-layer*.36);
		return {span:span,at:function(x){return s.h-rise*Math.pow(Math.max(0,1-x/span),1.65);}};
	}
	function foregroundGround(s,side,x) {return bankProfile(s,side,0).at(x);}
	function lake(c, s, palette, rand) {
		var w = s.w, h = s.h, horizon = h*.65, x, y, i;
		c.fillStyle = wash(c, 0, horizon, palette.sky);
		c.fillRect(0, 0, w, h);
		if (s.dark) {
			for (i = 0; i < w/10; i++) oval(c, rand()*w, rand()*h*.42, .65, .65, '#fff5db99');
		}
		var r = Math.min(w, h)*.046;
		halo(c, s.sun, s.sunY, r*5.8, s.dark ? '#d9f3ff42' : '#fff3bbbc');
		oval(c, s.sun, s.sunY, r, r, s.dark ? '#f5f7ea' : '#fffbdc');
		if (s.dark) {
			for (i = 0; i < 10; i++) oval(c, s.sun+r*(rand()-.5), s.sunY+r*(rand()-.5), r*rand()*.21, r*.08, '#bcbfc633');
		}
		palette.ridges.forEach(function (color, level) {
			var phase = 2.4*level + .5;
			function ridge(u) {
				return h*(.455 + .069*level + .052*sin(u*6+phase) + .022*sin(u*16+phase*2)
					+ .009*sin(u*31+phase) + .003*sin(u*89+phase));
			}
			c.beginPath(); c.moveTo(0, horizon);
			for (x = 0; x <= w+4; x+=4) c.lineTo(x, ridge(x/w)-rand()*1.6);
			c.lineTo(w, horizon); c.closePath();
			c.fillStyle = color; c.fill();
			if (level === 2) {
				for (x = 0; x < w; x+=3) {
					y = ridge(x/w);
					var size = (3 + 12*rand())*s.scale;
					c.beginPath(); c.moveTo(x-3, y+2); c.lineTo(x, y-size); c.lineTo(x+3, y+2); c.fill();
				}
			}
			c.fillStyle = wash(c, h*(.4+level*.066), horizon, ['#ffffff00', s.dark ? '#bbdaed24' : '#fff5e399']);
			c.fillRect(0, h*(.4+level*.066), w, horizon-h*(.4+level*.066));
		});
		c.fillStyle = wash(c, horizon, h, palette.water);
		c.fillRect(0, horizon, w, h-horizon);
		// Reflect just the far shore; small broken strokes catch the light on the water.
		c.save(); c.globalAlpha = .32; c.translate(0, horizon); c.scale(1, -.62);
		c.drawImage(c.canvas, 0, 0, c.canvas.width, Math.floor(c.canvas.height*.65), 0, -horizon, w, horizon);
		c.restore();
		for (i = 0; i < w*.86; i++) {
			var depth = rand(), glint = i%4 === 0;
			x = glint ? s.sun + (rand()-.5)*r*(1+5*depth) : rand()*w;
			y = horizon + depth*h*.35;
			c.fillStyle = glint ? '#fffddd85' : i%2 ? '#f0effa40' : '#1933561a';
			c.fillRect(x, y, 2+rand()*(7+depth*18), .45+depth);
		}
		// Frame the lake with two banks, grasses, and reflected reeds.
		[0, 1].forEach(function (side) {
			c.save();
			if (side) { c.translate(w, 0); c.scale(-1, 1); }
			for (i = 0; i < 2; i++) {
				var profile = bankProfile(s,side,i), span = profile.span;
				var ink = palette.bank[i];
				c.fillStyle = ink; c.beginPath(); c.moveTo(0, h);
				for (x = 0; x <= span; x+=2) {
					y = profile.at(x);
					c.lineTo(x, y-rand()*3);
				}
				c.lineTo(span, h); c.fill();
				for (x = 0; x < span; x+=2) {
					y = profile.at(x);
					var length = s.scale*(5+rand()*39)*(1-x/span);
					c.strokeStyle = ink; c.lineWidth = 1.5;
					c.beginPath(); c.moveTo(x, y+2); c.quadraticCurveTo(x, y-length*.6, x+length*(rand()-.3), y-length); c.stroke();
					if (rand() < .19) oval(c, x, y-length*.65, 1.8, 2.4, palette.bud, rand()*3);
				}
			}
			c.restore();
		});
	}
	function shower(c, s, strength) {
		var w = s.w, h = s.h, time = s.t;
		c.save(); c.lineWidth = .9;
		for (var layer = 0; layer < 2; layer++) {
			c.strokeStyle = s.dark ? '#d4e4ff' : '#557496';
			c.globalAlpha = (.15 + layer*.13)*strength;
			c.beginPath();
			for (var i = 0; i < s.count*1.6; i++) {
				var y = (i*117.3 + time*(285+layer*134+i%13*9))%(h+32)-16;
				var x = (w+40+(i*83.29+layer*23)%(w+40)-((time*50)%(w+40)))%(w+40)-10;
				c.moveTo(x, y); c.lineTo(x-1.6, y+9+layer*5);
			}
			c.stroke();
		}
		c.restore();
	}
	function falling(s, dt, pointer, settle) {
		s.particles.forEach(function (p) {
			var sway = (s.wind*39+sin(s.t*.56)*15 + sin(p.phase+s.t*p.speed)*22) * s.particleWind;
			var dx = p.x-pointer.x, dy = p.y-pointer.y;
			if (pointer.active && dx*dx+dy*dy < 22500) {
				var force = 1-Math.sqrt(dx*dx+dy*dy)/150;
				p.vx += (dx-dy*.38)*force*dt*6; p.vy += dy*force*dt*4;
			}
			p.vx *= Math.exp(-dt*2); p.vy *= Math.exp(-dt*2);
			p.x += (sway+p.vx)*dt; p.y += (22+p.size*15+p.vy+sin(p.phase+s.t)*6)*dt;
			p.rot += p.spin*dt;
			if (p.x < -18) p.x = s.w+17;
			if (p.x > s.w+18) p.x = -17;
			if (p.y > s.h-4) {
				if (settle) settle(p);
				p.y = -16; p.x = Math.random()*s.w;
			}
		});
	}
	// All positions are CSS pixels. Time advances only while the scene is visible.
	var cos = Math.cos, pi = Math.PI;
	function limit(n) { return Math.min(1, Math.max(0, n)); }
	function smooth(n) { n=limit(n); return n*n*(3-2*n); }
	function mix(a,b,u) { return a+(b-a)*u; }
	function range(a,b) { return mix(a,b,Math.random()); }
	function line(c,ink,width,points,fill) {
		c.beginPath(); c.moveTo(points[0],points[1]);
		for (var i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
		if (fill) { c.closePath(); c.fillStyle=fill; c.fill(); }
		if (ink) { c.strokeStyle=ink; c.lineWidth=width; c.stroke(); }
	}
	function ring(c,x,y,rx,ry,color) {
		c.strokeStyle=color; c.lineWidth=1; c.beginPath(); c.ellipse(x,y,rx,ry,0,0,tau); c.stroke();
	}
	function pose(c,x,y,k,face) { c.save(); c.translate(x,y); c.scale(k*(face||1),k); }
	function add(list,p,n) { if (list.length>=n) list.shift(); list.push(p); }
	function distance(a,x,y) { return Math.hypot(a.x-x,a.y-y); }
	function blendColor(a,b,value) {
		var rgb=[];
		for(var i=1;i<=5;i+=2) rgb.push(Math.round(mix(parseInt(a.slice(i,i+2),16),parseInt(b.slice(i,i+2),16),value)));
		return 'rgb('+rgb.join(',')+')';
	}
	function lighting(s,scene) {
		var result={};
		Object.keys(scene.day).forEach(function(k) {
			var a=scene.day[k], b=scene.night[k];
			result[k]=Array.isArray(a) ? a.map(function(v,i){return blendColor(v,b[i],s.night);}) : blendColor(a,b,s.night);
		});
		return result;
	}
	function calendar(s,root) {
		var now=new Date(), month=+(root.getAttribute('data-nf-demo-month')||now.getMonth()+1);
		var quarter=Math.floor(month%12/3);
		s.month=quarter===s.season ? month : s.season*3+1;
		var mode=root.getAttribute('data-nf-world-time')||'auto';
		var hour=now.getHours()+now.getMinutes()/60+now.getSeconds()/3600;
		if(mode==='theme') hour=root.getAttribute('data-darkmode')==='true'?0:12;
		else if(mode==='day') hour=12;
		else if(mode==='night') hour=0;
		else if(root.hasAttribute('data-nf-demo-hour')) hour=+root.getAttribute('data-nf-demo-hour');
		s.hour=hour;
		s.night=hour<8 ? 1-smooth((hour-5)/3) : smooth((hour-17)/6);
		s.twilight=hour<8 ? sin(pi*limit((hour-5)/3)) : sin(pi*limit((hour-17)/4.5));
		s.dark=s.night>=.50;
		s.lamps=hour<8 ? 1-smooth((hour-5.5)/2) : smooth((hour-18)/2.5);
		s.animals=root.getAttribute('data-nf-world-animals')!=='off';
		s.interact=root.getAttribute('data-nf-world-interact')!=='off';
		s.mode=root.getAttribute('data-nf-world-weather')||'random';
		s.actual=s.mode==='real' ? root.getAttribute('data-nf-wx') : '';
		s.breeze=s.actual ? limit((+root.getAttribute('data-nf-wx-wind')||0)/45) : 0;
		s.quality=root.getAttribute('data-nf-world-quality')||'auto';
		s.lite=s.quality==='eco'||(s.quality==='auto'&&(s.compact||s.slow));
		s.sun=s.w*(.68+.12*Math.sin((hour-12)*pi/12));
		s.sunY=s.h*(.22+.16*s.twilight+(s.month===6?-.045:0));
	}
	function event(s,big) {
		var t=s.t;
		if(big){
			s.major=t;
			if(s.mode==='random'){
				s.rainStart=t; s.rainEnd=t+range(26,52);
				s.thunder=s.season===2 && Math.random()<(s.month===7? .50:.23);
			}
			if(s.season===2 && s.dark && Math.random()<(s.month===8? .85:.35)) s.stars=s.mode==='random'?s.rainEnd+5:t;
			if(s.season===3 && Math.random()<.42) s.fox=t;
			s.flock=t; s.nextMajor=t+range(180,300);
		} else {
			var r=Math.random();
			if(r<.45) s.gust=t;
			else if(s.season===2) s.jump=t;
			else if(s.season===3 && r>.92) s.fox=t;
			else s.flock=t;
			s.nextSmall=t+range(30,90);
		}
	}
	function weather(s,dt) {
		var t=s.t;
		if(t>=s.nextSmall) event(s,false);
		if(t>=s.nextMajor) event(s,true);
		var random=s.mode==='random', real=s.actual, showering=random && t>=s.rainStart && t<s.rainEnd;
		var wet=real ? real==='storm'||real==='rain' : showering && s.season!==0;
		var storm=real==='storm'||(showering&&s.thunder);
		s.storm=!!storm;
		var snow=real==='snow'||(random&&((s.month===11&&showering)||s.season===0));
		s.snow=snow;
		var strength=real ? 1 : smooth((t-s.rainStart)/7)*smooth((s.rainEnd-t)/8);
		if(s.wasWet&&!wet&&s.mode!=='clear') s.rainbow=t;
		s.wasWet=wet;
		var target=wet&&!snow ? strength : 0;
		s.rain=mix(s.rain,target,s.initial||!s.animate||s.mode==='clear'?1:limit(dt*1.6));
		s.wet=limit(s.wet+dt*(s.rain*.095-.009));
		s.growth=limit(s.growth+dt*(s.wet>.28? .042:-.004));
		var cloud=real==='cloud'||real==='fog'||storm||real==='snow';
		s.cover=mix(s.cover,cloud? .82:s.rain*.7,s.initial||!s.animate||s.mode==='clear'?1:limit(dt));
		s.fog=real==='fog'?1:random?limit((s.month===11? .84:s.season===3? .46:.09)*(.8+.55*sin(t*.075))+
			(s.hour>=5&&s.hour<8? .45*s.twilight:0)):0;
		var gust=sin(pi*limit((t-s.gust)/7));
		s.wind=.24*sin(t*.65)+gust*1.55+s.breeze*1.6+(storm?1.15:0)+(showering&&s.month===2?1.4:0);
		if(gust>.38 && t-s.lastBurst>1.3) shake(s,s.w*(s.season? .81:.925),s.season?s.h*.17:s.h*.65-104*s.scale);
	}
	function splash(s,x,y,strong) {
		if(!s.animate)return;
		add(s.ripples,{x:x,y:y,t:s.t,strong:strong},s.lite?8:18);
		if(strong) for(var j=0;j<(s.lite?5:10);j++)
			add(s.drops,{x:x,y:y,vx:range(-46,46),vy:range(-110,-42),end:y},32);
	}
	function shake(s,x,y) {
		if(!s.animate||s.t-s.lastBurst<.38)return;
		s.shake=s.lastBurst=s.t;s.shedX=x;
		for(var i=0;i<(s.lite?9:22);i++)
			add(s.burst,{x:x+range(-28,28),y:y+range(-15,12),vx:range(-58,58),vy:range(-45,20),a:range(0,6),t:s.t},s.lite?22:54);
	}
	function reaction(s,p,dt) {
		if(!s.interact||!s.animate||!p.active) {s.speed=s.hover=0; s.oldX=null;return;}
		var dx=s.oldX==null?0:p.x-s.oldX, dy=s.oldX==null?0:p.y-s.oldY;
		s.oldX=p.x; s.oldY=p.y;
		s.speed=Math.hypot(dx,dy)/Math.max(.015,dt);
		s.hover=s.speed<16?s.hover+dt:0;
		s.dx=dx; s.dy=dy;
		if(s.speed>40 && (p.y<s.h*.31&&(p.x<s.w*.26||p.x>s.w*.66)||
			(p.x<s.w*.17||p.x>s.w*.805)&&p.y<s.h*.66&&p.y>s.h*.65-166*s.scale))
			shake(s,p.x,p.y);
		if(s.pile && p.y>s.h-66 && s.speed>12) s.pile.forEach(function(a) {
			if(distance(p,a.x,a.y)>54)return;
			a.x=Math.max(2,Math.min(s.w-2,a.x+dx*.84));
			if(dy<-5||s.speed>820){a.vy=-Math.min(220,70+s.speed*.1);a.vx=dx*3;}
			else a.y=s.h-5-range(0,12);
		});
	}
	// Seasonal interactions follow the same curved foreground banks, headlands,
	// islands and bridge drawn by lake()/shore(). A small shore margin avoids
	// treating reed/water boundary pixels as open water.
	function sceneArea(s,x,y) {
		var w=s.w,h=s.h,k=s.scale,shoreY=h*.65;
		if(x<0||x>w||y<0||y>h)return 'sky';
		for(var side=0;side<2;side++){
			var local=side?w-x:x,b=bankProfile(s,side,0);
			if(local<=b.span&&y>=b.at(local)-3)return 'land';
		}
		function island(cx,cy,rx,ry){var dx=(x-cx)/(rx+1),dy=(y-cy)/(ry+1);return dx*dx+dy*dy<=1;}
		if(island(w*.128,shoreY+5*k,w*.205,12*k)||island(w*.128,shoreY-k,w*.205,11*k)||
			island(w*.76,shoreY-k,w*.31,5*k)||island(w*.944,shoreY-3*k,w*.16,10*k)||
			island(w*.94,shoreY-7*k,w*.16,8*k)||island(w*.509,shoreY+4*k,w*.055,7*k)||
			island(w*.509,shoreY,w*.055,6*k))return 'land';
		var bridge=(x/w-.293)/.204;
		if(bridge>=0&&bridge<=1){
			var deck=shoreY-k*(6+17*sin(pi*bridge));
			if(y>=deck-11*k&&y<=deck+4*k)return 'land';
			if(y<shoreY+5*k&&y>=deck-2*k&&(Math.abs(bridge-6/22)*w*.204<3*k||Math.abs(bridge-16/22)*w*.204<3*k))return 'land';
		}
		// The rendered shore has little stones and reeds just beyond the ellipses.
		if(Math.abs(y-shoreY)<13*k){for(var j=0;j<90;j++){
			var px=w*((j*.618)%1);
			if(px>w*.30&&px<w*.47)continue;
			if(island(px,shoreY+sin(j*3)*2+(px<w*.28?8:3)*k,k*(2+j%7),2*k))return 'land';
		}}
		if(y>shoreY)return 'water';
		// A click on a mountain silhouette or the cottage hillside is also land;
		// empty sky never starts a ground interaction.
		for(var level=0;level<3;level++){
			var phase=2.4*level+.5,u=x/w,ridge=h*(.455+.069*level+.052*sin(u*6+phase)+.022*sin(u*16+phase*2)+.009*sin(u*31+phase)+.003*sin(u*89+phase));
			if(y>=ridge-1)return 'land';
		}
		return 'sky';
	}
	function summerFeed(s,x,y) {
		// Keep the fish's small feeding orbit in water even at the edge of a bank.
		var k=s.scale,rx=18+20*k,ry=7+6*k;
		for(var i=0;i<8;i++){
			if(sceneArea(s,x,y)==='water'&&sceneArea(s,x-rx,y)==='water'&&sceneArea(s,x+rx,y)==='water'&&
				sceneArea(s,x,y-ry)==='water'&&sceneArea(s,x,y+ry)==='water')break;
			x=mix(x,s.w*.5,.30);y=mix(y,s.h*.82,.30);
		}
		s.feed={x:x,y:y,t:s.t};
	}
	function tap(s,x,y) {
		if(!s.interact||!s.animate||s.login||(s.season!==0&&document.documentElement.getAttribute('data-nf-world-interact')==='off'))return;
		if(s.season===2){
			var root=document.documentElement;
			if(!s.animals||root.getAttribute('data-nf-world-animals')==='off'||root.getAttribute('data-nf-world-interact')==='off')return;
			var area=sceneArea(s,x,y);
			if(area==='water'){summerFeed(s,x,y);splash(s,x,y,true);}
			else if(area==='land')s.land={x:x,y:y,t:s.t,dark:s.dark};
			else return;
			s.touch={x:x,y:y,t:s.t};return;
		}
		if(y<s.h*.33 || (y<s.h*.66&&(x<s.w*.18||x>s.w*.82)))shake(s,x,y);
		if(s.season===1||s.season===3){
			if(document.documentElement.getAttribute('data-nf-world-interact')==='off')return;
			var terrain=sceneArea(s,x,y);
			if(terrain==='water'){s.feed={x:x,y:y,t:s.t};splash(s,x,y,true);}
			else if(terrain==='land'){
				if(s.season===3){
					if(s.growth>.12&&Math.hypot(x-s.w*.12,y-s.h*.91)<32*s.scale){s.sprout=s.t;return;}
					if(s.animals&&document.documentElement.getAttribute('data-nf-world-animals')!=='off'&&y>s.h-42&&s.pile.some(function(p){return Math.abs(p.x-x)<35;})){s.peek=s.t;s.peekX=x;return;}
				}
				// Reuse the existing petal/leaf burst, without shaking all branches.
				if(s.lastBurst!==s.t)for(var j=0;j<(s.lite?6:11);j++)
					add(s.burst,{x:x+range(-10,10),y:y+range(-7,1),vx:range(-24,24),vy:range(-72,-28),a:range(0,6),t:s.t},s.lite?22:54);
			}else return;
			s.touch={x:x,y:y,t:s.t};return;
		}
		if(y>s.h*.65) {s.feed={x:x,y:y,t:s.t}; splash(s,x,y,true);}
		s.touch={x:x,y:y,t:s.t};
	}
	function inputs(s) {
		var start;
		function down(e){
			start=null;
			if(!s.interact||!s.animate||e.button||e.isPrimary===false||e.target.closest('button,a,input,select,textarea,nav,header,dialog,label,[role=button],.nf-pop,.cbi-section,.nfm-card,.nf-tile,.modal,[contenteditable]'))return;
			start={x:e.clientX,y:e.clientY,id:e.pointerId};
		}
		function up(e) {
			if(start&&e.pointerId===start.id&&distance(start,e.clientX,e.clientY)<9&&
				(s.season===0||(!e.target.closest('button,a,input,select,textarea,nav,header,dialog,label,[role=button],.nf-pop,.cbi-section,.nfm-card,.nf-tile,.modal,[contenteditable]')&&!document.querySelector('dialog[open],.nf-world[open]'))))tap(s,e.clientX,e.clientY);
			start=null;
		}
		function move(e){if(start&&e.pointerId===start.id&&distance(start,e.clientX,e.clientY)>=9)start=null;}
		function cancel(){start=null;}
		function demo(e){
			if(!document.documentElement.hasAttribute('data-nf-preview'))return;
			if(e.detail==='gust'){s.gust=s.t;s.flock=s.t;s.jump=s.t;}
			if(e.detail==='rain'){s.gust=s.t;s.rainStart=s.t-6;s.rainEnd=s.t+12;s.thunder=s.season===2;}
			if(e.detail==='rare'){s.rainEnd=s.t;s.auroraStart=s.t;s.fox=s.stars=s.rainbow=s.t;s.sprout=s.t;s.growth=.96;s.wet=.86;s.flock=s.t;}
		}
		var listeners={pointerdown:down,pointerup:up,pointercancel:cancel,scroll:cancel,'nf-demo':demo};
		if(s.season!==0)listeners.pointermove=move;
		Object.keys(listeners).forEach(function(k){document.addEventListener(k,listeners[k],{passive:true,capture:true});});
		return function(){Object.keys(listeners).forEach(function(k){document.removeEventListener(k,listeners[k],true);});};
	}

	// Small transparent sprites. Draw each bough once, then bend the whole crown in the wind.
	function spruce(seed,dark,bare) {
		var cv=document.createElement('canvas'), rand=randomSource(450+seed*911);
		cv.width=264;cv.height=432;
		var c=cv.getContext('2d'); c.scale(2,2);c.translate(66,207);
		var pine=dark?['#091e32','#0e3544','#20556a']:['#133847','#19535a','#347875'];
		var snow=dark?['#476d95','#85a8ca','#c7e4f8','#f2fbff']:['#88adc9','#bed9ec','#eef9ff','#ffffff'];
		c.lineCap='round';c.lineJoin='round';
		line(c,null,0,[-5,1,-1,-190,3,-189,5,1],'#482c32');
		line(c,'#835444',1.8,[-2,-1,-1,-60]);
		function bough(x,y,side,len,drop,front) {
			c.save();c.translate(x,y);c.scale(side,1);
			var thickness=len*.19+2.6, rise=rand()*4;
			function edge(q){return drop*(.76*q+.26*sin(q*2.7)) - rise*q*q;}
			var path=[-2,-3];
			for(var j=1;j<=7;j++){
				var f=j/7;
				path.push(f*len,edge(f)-2-rand()*2);
			}
			path.push(len+3,edge(1)-1,len-2,edge(1)+4);
			for(j=9;j>=0;j--){
				f=j/10;
				var fringe=thickness*(1-f*.63)*(1+rand()*.65);
				path.push(f*len+4,edge(f)+fringe+3,f*len,edge(f)+fringe*.44);
			}
			line(c,null,0,path,pine[front?1:0]);
			for(j=0;j<16;j++){
				f=rand();var xx=len*f,yy=edge(f)+2,sz=(1-f*.5)*(4+rand()*6);
				line(c,pine[j%3],.65+rand(),[xx,yy,xx+sz*.62,yy+sz]);
			}
			if(!bare||rand()<.16){
				var depth=(front?5:4)+len*.055;
				for(j=0;j<8;j++){
					f=j/8;var px=f*len,py=edge(f)-1.4;
					var rx=(len/7+1.6)*(.85+rand()*.36),ry=depth*(.8+rand()*.3)*(1-.5*f);
					var rot=.48*(1-f)-.08;
					oval(c,px,py+1,rx*1.22,ry+1,snow[0],rot);
					oval(c,px,py-.4,rx*1.17,ry,snow[1],rot);
					oval(c,px-.4,py-ry*.44,rx*1.06,ry*.78,snow[side===1&&!front?1:2],rot);
					if(side<0||front)oval(c,px-1,py-ry*.9,rx*.74,ry*.32,snow[3],rot);
				}
			}
			c.restore();
		}
		for(var j=0;j<11;j++){
			var f=j/10,y=-42-f*148,width=47-39*f,tilt=(rand()-.5)*3;
			for(var d=-1;d<=1;d+=2){
				var len=width*(.79+rand()*.28);
				bough(tilt,y+rand()*5,d,len,len*.53+7,false);
				bough(tilt,y-2,d,len*.76,len*.63+7,true);
			}
			bough(tilt,y-4,j%2?-1:1,width*.28,width*.46+8,true);
		}
		oval(c,0,-193,2.8,6,snow[2],.1);
		return cv;
	}
	function drawFir(c,s,x,y,height,variant,shed,rotation) {
		if(!s.firs||s.firNight!==s.dark){s.firs={};s.firNight=s.dark;}
		var id=variant+(shed?3:0);
		var cv=s.firs[id]||(s.firs[id]=spruce(variant,s.dark,shed));
		c.save();c.translate(x,y);c.rotate(rotation||0);
		var scale=height/200;
		c.drawImage(cv,-66*scale,-207*scale,132*scale,216*scale);c.restore();
	}
	// Per-tree transition: shed from the *current* snow amount, hold, then
	// recover. The existing falling burst and cached sprites are reused.
	// Repeated shakes during shedding never restart the fade.
	var FIR_SHED_SECONDS=.85, FIR_HOLD_SECONDS=.85, FIR_RECOVER_SECONDS=6;
	function firSnow(s,i,x,y,height,p,newShake) {
		var hit=newShake&&Math.abs(x-s.shedX)<s.scale*52;
		var hover=p.active&&Math.abs(p.x-x)<Math.max(14*s.scale,height*.29)&&p.y>=y-height&&p.y<y;
		var a=s.firShed[i],t=s.t,snow;
		if(!a){
			if(!hit)return 1;
			s.firShed[i]={start:t,from:1,hold:null};return 1;
		}
		if(a.hold===null){
			var progress=limit((t-a.start)/FIR_SHED_SECONDS);
			if(progress<1)return a.from*(1-smooth(progress));
			a.hold=a.start+FIR_SHED_SECONDS;
		}
		snow=smooth((t-a.hold-FIR_HOLD_SECONDS)/FIR_RECOVER_SECONDS);
		if(snow>=1&&!hit){s.firShed[i]=null;return 1;}
		if(hit||hover){
			if(snow>0){a.start=t;a.from=snow;a.hold=null;return snow;}
			a.hold=t;return 0;
		}
		return snow;
	}
	function recoveringFir(c,s,x,y,height,variant,snow,rotation) {
		if(snow>=1){drawFir(c,s,x,y,height,variant,false,rotation);return;}
		drawFir(c,s,x,y,height,variant,true,rotation);
		if(snow>0){c.save();c.globalAlpha*=snow;drawFir(c,s,x,y,height,variant,false,rotation);c.restore();}
	}
	function forest(c,s,p) {
		var k=s.scale,w=s.w,y=s.h*.65,t=s.t;
		var bend=.023*s.wind+.046*sin((t-s.shake)*15)*Math.exp(-2*(t-s.shake));
		var row=[[.034,81,1],[.067,105,2],[.137,68,1],[.806,62,2],[.874,100,0],[.963,119,1],
			[.099,145,0],[.012,61,2],[.925,159,2],[.84,89,1],[.99,76,0]];
		if(!s.firShed)s.firShed=new Array(row.length);
		var newShake=s.firLastShake!==s.shake;s.firLastShake=s.shake;
		row.forEach(function(a,i){
			var x=a[0]*w,height=a[1]*k*(w<550? .91:1), side=i%2?1:-1;
			var snow=firSnow(s,i,x,y-2*k,height,p,newShake),rotation=(snow>=1?bend*.58:snow<=0?bend*1.65:bend*mix(1.65,.58,snow))+.018*side;
			oval(c,x,y,16*k,3*k,s.dark?'#506b8b':'#9db8d3');
			recoveringFir(c,s,x,y-2*k,height,a[2],snow,rotation);
			oval(c,x+3,y-k,9*k,3.8*k,s.dark?'#cee1f7':'#f9ffff');
			if(s.month===12&&(i===6||i===8)){
				c.save();c.translate(x,y-2*k); c.rotate(rotation);
				for(var j=0;j<13;j++){
					var d=j/13,lx=sin(j*2.3)*height*(.038+d*.126),ly=height*(-.79+.664*d);
					var tint=['#ffbd5f','#ec7774','#77fae8','#ffedac'][j%4];
					c.globalAlpha=.72+.27*sin(t*1.6+j);
					if(!s.lite)halo(c,lx,ly,5*k,tint+'ac');
					oval(c,lx,ly,1.52*k,1.52*k,tint);
				}
				c.restore();
			}
		});
	}

	// The same headland, footbridge and cottage stay in place all year.
	function shore(c,s) {
		var w=s.w,h=s.h,y=h*.65,k=s.scale,ice=!s.season, thaw=s.month===3;
		var cliff=ice?'#7898b7':s.dark?'#142738':s.season===3?'#834332':'#356456';
		var grass=ice||thaw?'#e7f6ff':s.dark?'#324d53':s.month===8?'#d4b565':s.season===3?'#bd763f':'#88aa61';
		if(ice) {
			c.fillStyle=wash(c,y,h,s.dark?['#78b6d050','#bde7ff30']:['#ecfbff94','#a7d6ef88']);
			c.fillRect(0,y,w,h-y);
			for(var j=0;j<20;j++){
				var a=w*((.21+j*.618)%1),b=y+(j*31.7)%(h*.3);
				line(c,'#eeffff58',1,[a,b,a+14,b-3,a+20,b-2,a+31,b-7]);
			}
		}
		oval(c,w*.128,y+5*k,w*.205,12*k,cliff);
		oval(c,w*.128,y-1*k,w*.205,11*k,grass);
		// A narrow far bank connects the woodland trail across the lake.
		oval(c,w*.76,y-1*k,w*.31,5*k,cliff);
		oval(c,w*.944,y-3*k,w*.16,10*k,cliff);
		oval(c,w*.94,y-7*k,w*.16,8*k,grass);
		for (var j=0;j<90;j++) {
			var px=w*((j*.618)%1);
			if(px>w*.30&&px<w*.47)continue;
			var py=y+sin(j*3)*2;
			oval(c,px,py+(px<w*.28?8:3)*k,k*(2+j%7),2*k,j%3?cliff:grass);
			if(!ice&&px>w*.54)line(c,grass,1.3,[px,py,px-2,py-k*(3+j%7)]);
		}
		oval(c,w*.509,y+4*k,w*.055,7*k,cliff);
		oval(c,w*.509,y,w*.055,6*k,grass);
		c.save(); c.lineJoin='round'; c.lineCap='round';
		for(var i=0;i<2;i++) {
			c.save(); c.translate(0,y); if(i){c.scale(1,-.77);c.globalAlpha=.22;}
			var path=[],rail=[];
			for(var n=0;n<=22;n++){
				var x=w*(.293+.204*n/22),dy=-k*(6+17*sin(pi*n/22));
				path.push(x,dy);rail.push(x,dy-8*k);
				if(n%2===0)line(c,'#533f3d',2*k,[x,dy+1,x,dy-10*k]);
				if(n===6||n===16)line(c,'#4b3835',4*k,[x,dy,x,3*k]);
			}
			line(c,'#4c3538',6*k,path);line(c,ice?'#f8ffff':'#bf7950',2*k,path);
			line(c,ice?'#e9ffff':'#824535',2*k,rail); c.restore();
		}
		pose(c,w*.216,y-7*k,k);
		var timber=s.dark?'#4b3944':'#ac5d37', roof=s.dark?'#232033':'#583343';
		c.fillStyle=timber;c.fillRect(-31,-34,61,34);
		for(i=-31;i<0;i+=4)line(c,'#31182642',1,[-31,i,29,i]);
		line(c,roof,2,[-32,-32,-12,-53,8,-32],timber);
		c.fillStyle=roof;c.fillRect(12,-56,7,23);
		line(c,roof,1,[-12,-53,20,-53,38,-30,6,-30],roof);
		line(c,ice?'#e5f7ff':'#d68454',ice?5:2,[-36,-29,-12,-54,21,-54,38,-31]);
		line(c,ice?'#e5f7ff':'#d68454',3,[-12,-54,7,-30,38,-30]);
		c.fillStyle='#392533';c.fillRect(-6,-21,10,21);
		[-23,13].forEach(function(x){
			c.fillStyle='#3a242b';c.fillRect(x-2,-23,14,16);
			c.fillStyle=s.dark?'#352838':'#779bb1';c.fillRect(x,-21,10,12);
			line(c,'#f3bf85',1,[x+5,-21,x+5,-9]);line(c,'#f3bf85',1,[x,-15,x+10,-15]);
			line(c,'#ecc093',2,[x-3,-8,x+13,-8]);
		});
		oval(c,-12,-39,4,4,'#291d29');oval(c,-12,-39,2.7,2.7,'#ffc386');
		line(c,'#e2945b',1.6,[-30,-30,-30,0,29,0,29,-29]);line(c,'#f1bc8a',1,[-5,-20,3,-20]);
		for(i=0;i<5;i++)line(c,'#ffffff28',1,[-8+i*3,-50+i*4,20+i*3,-50+i*4]);
		c.fillStyle=roof;c.fillRect(10,-58,11,4);
		oval(c,1,-9,1,1,'#fed287');
		if(s.month===12) for(i=0;i<13;i++)oval(c,5+i*2.7,-28+3*sin(i*pi/12),1.2,1.3,['#ff7867','#fff6a0','#79ffdc'][i%3]);
		c.restore();c.restore();
	}
	// Deciduous silhouettes are painted once per palette and side, rather than
	// rebuilt every frame. All twigs and leaf marks use a fixed seed so resizing
	// or switching performance levels does not reshuffle the shoreline.
	var TREE_W=116,TREE_H=132,TREE_BOTTOM=126,TREE_RES=2;
	function treePalette(s) {
		if(s.season===1&&s.month!==5)return s.dark?
			['#473951','#67435f','#86586f','#bd8295','#e7b0b6']:
			['#9b486c','#c87592','#e5a0ad','#ffd4d6','#fff0e3'];
		if(s.season===1)return s.dark?
			['#173d3c','#27534b','#386354','#5a8665','#83a77b']:
			['#447747','#62a35d','#83bd6d','#afd681','#e0e9a1'];
		if(s.season===2)return s.dark?
			['#163b38','#244b43','#386052','#56795c','#7d976b']:
			['#26533e','#39794b','#55914c','#7caf5c','#b2ca75'];
		if(s.month===9)return s.dark?
			['#3a4936','#55583d','#79693b','#aa8551','#c4a471']:
			['#606e36','#9e983f','#c4aa47','#e6bb55','#f5d77f'];
		return s.dark?
			['#4a3035','#764031','#a25d3f','#c27f4d','#e4a96b']:
			['#8d402c','#bb6032','#d78738','#eca748','#fbd078'];
	}
	function organicCrown(c,x,y,rx,ry,rand,color) {
		var points=[],n=16,i,a,rad;
		for(i=0;i<n;i++){
			a=i*tau/n;rad=.82+.29*rand();
			points.push([x+cos(a)*rx*rad,y+sin(a)*ry*rad]);
		}
		c.beginPath();c.moveTo((points[n-1][0]+points[0][0])*.5,(points[n-1][1]+points[0][1])*.5);
		for(i=0;i<n;i++){
			var a0=points[i],b0=points[(i+1)%n];
			c.quadraticCurveTo(a0[0],a0[1],(a0[0]+b0[0])*.5,(a0[1]+b0[1])*.5);
		}
		c.closePath();c.fillStyle=color;c.fill();
	}
	function twig(c,points,width,color) {
		c.beginPath();c.moveTo(points[0],points[1]);
		c.quadraticCurveTo(points[2],points[3],points[4],points[5]);
		c.strokeStyle=color;c.lineWidth=width;c.stroke();
	}
	// A slightly crooked central stem and alternating forked limbs, with second
	// order twigs. The left and right tree are related, not identical stamps.
	function treeLimbs(side) {
		var shift=side>0?0:3;
		return [
			[-1,-23,-13,-32,-33,-55+shift,4.0],[-8,-31,-18,-46,-22,-57+shift,1.8],[-19,-45,-30,-49,-38,-57+shift,1.0],
			[1,-35,16,-44,34,-66+shift,3.8],[13,-43,18,-57,20,-72+shift,1.8],[23,-55,36,-57,41,-70+shift,.9],
			[-1,-49,-17,-62,-35,-82-shift,3.3],[-13,-58,-17,-75,-16,-88-shift,1.65],[-24,-71,-37,-77,-43,-85-shift,.85],
			[0,-59,13,-73,30,-93+shift,2.7],[10,-71,12,-86,8,-101+shift,1.45],[22,-84,36,-88,40,-99+shift,.8],
			[1,-78,-8,-94,-19,-112+shift,2.15],[-7,-94,-20,-101,-26,-108+shift,.9],
			[1,-87,8,-103,4,-117+shift,1.7],[7,-100,16,-107,22,-115+shift,.8]
		];
	}
	function treeSprite(s,side) {
		var cv=document.createElement('canvas'),g=cv.getContext('2d'),rand=randomSource(side>0?219:607),colors=treePalette(s),
			bare=s.month===3||s.month===11,limbs=treeLimbs(side),ink=s.dark?'#483e47':'#624230',shade=s.dark?'#2d2936':'#493028',light=s.dark?'#76616a':'#b48460';
		cv.width=TREE_W*TREE_RES;cv.height=TREE_H*TREE_RES;
		g.setTransform(TREE_RES,0,0,TREE_RES,TREE_W*TREE_RES/2,TREE_BOTTOM*TREE_RES);
		g.lineCap='round';g.lineJoin='round';
		var masses=[[-29,-71,16,13],[-21,-91,20,16],[-6,-104,22,17],[16,-99,19,17],[31,-81,14,16],[18,-67,22,14],[-9,-69,23,15],[0,-87,25,19]];
		if(!bare){
			// Broad connected shadow silhouette with an uneven crown perimeter.
			masses.forEach(function(a){organicCrown(g,a[0]+(rand()-.5)*5,a[1]+(rand()-.5)*4,a[2],a[3],rand,colors[0]);});
		}
		// Tapered trunk with flared roots, warm side light, and curved bark.
		g.fillStyle=shade;g.beginPath();g.moveTo(-7,1);
		g.bezierCurveTo(-3,-8,-5,-25,-4,-39);g.bezierCurveTo(-2,-58,2,-80,-1,-104);
		g.quadraticCurveTo(3,-107,4,-101);g.bezierCurveTo(8,-79,1,-57,3,-40);
		g.bezierCurveTo(3,-21,4,-7,8,1);g.quadraticCurveTo(0,-2,-7,1);g.fill();
		g.fillStyle=ink;g.beginPath();g.moveTo(-5,0);g.bezierCurveTo(-2,-16,-4,-31,0,-49);
		g.bezierCurveTo(5,-72,1,-90,2,-103);g.bezierCurveTo(5,-81,3,-59,1,-40);g.bezierCurveTo(1,-21,2,-9,4,0);g.closePath();g.fill();
		twig(g,[-2,-3,-1,-26,0,-53],1,light);
		limbs.forEach(function(b){twig(g,b,b[6]+.45,shade);twig(g,b,b[6]*.67,ink);});
		if(!bare){
			// Broken leaf masses overlap irregularly; lower outer twigs remain visible.
			masses.forEach(function(a,i){
				var x=a[0]+(rand()-.5)*5,y=a[1]+(rand()-.5)*5;
				organicCrown(g,x,y,a[2]*.94,a[3]*.9,rand,colors[1+(i%2)]);
				organicCrown(g,x-4,y-5,a[2]*.65,a[3]*.58,rand,colors[2+(i%2)]);
				organicCrown(g,x+3,y-9,a[2]*.42,a[3]*.34,rand,colors[3]);
				for(var j=0;j<21;j++) {
					var angle=rand()*tau,r=Math.sqrt(rand())*.82,px=x+cos(angle)*a[2]*r,py=y+sin(angle)*a[3]*r;
					var len=1.2+rand()*2.2,dx=cos(angle)*len,dy=sin(angle)*len;
					g.fillStyle=colors[rand()<.22?4:rand()<.52?3:2];g.beginPath();
					if(s.season===1&&s.month!==5&&j%3===0){
						// Small blossoms rather than stacked discs: petal-shaped four-point contour.
						g.moveTo(px,py-len);g.quadraticCurveTo(px+len,py-len,px+len*.5,py);
						g.quadraticCurveTo(px+len,py+len,px,py+len*.65);g.quadraticCurveTo(px-len,py+len,px-len*.55,py);
						g.quadraticCurveTo(px-len,py-len,px,py-len);
					}else{
						g.moveTo(px-dx,py-dy);g.quadraticCurveTo(px-dy*.48,py+dx*.48,px+dx,py+dy);
						g.quadraticCurveTo(px+dy*.48,py-dx*.48,px-dx,py-dy);
					}
					g.closePath();g.fill();
				}
			});
		}
		return {canvas:cv,limbs:limbs};
	}
	function clearTrees(s) {
		if(s.treeSprites)s.treeSprites.forEach(function(v){if(v){v.canvas.width=0;v.canvas.height=0;}});
		s.treeSprites=null;s.treePaletteKey='';
	}
	function getTreeSprite(s,side) {
		var key=s.season+':'+s.month+':'+Number(s.dark),index=side>0?0:1;
		if(s.treePaletteKey!==key){clearTrees(s);s.treePaletteKey=key;s.treeSprites=[];}
		return s.treeSprites[index]||(s.treeSprites[index]=treeSprite(s,side));
	}
	function paintTree(c,sprite) {
		c.drawImage(sprite.canvas,-TREE_W/2,-TREE_BOTTOM,TREE_W,TREE_H);
	}
	// Static foreground groves reuse the same two transparent sprite buffers.
	// Anisotropic scaling keeps the original tall, narrow autumn tree footprint.
	function groveTree(c,s,x,y,r,side) {
		var sprite=getTreeSprite(s,side);
		c.save();c.translate(x,y);c.scale(r*.021*side,r*.026);paintTree(c,sprite);c.restore();
	}
	function tree(c,s,x,size,side) {
		var k=s.scale*size,t=s.t,sprite=getTreeSprite(s,side);
		pose(c,x,s.h*.65-4*k,k,side);
		var bend=.032*s.wind+.055*sin((t-s.shake)*15)*Math.exp(-3*(t-s.shake));
		c.rotate(bend*side);paintTree(c,sprite);
		if(s.month===3||s.month===11){
			// Preserve branch snow settling/shaking on the bare spring/autumn stage.
			c.lineCap='round';sprite.limbs.forEach(function(b,i){
				if(s.month===3||i%3===0)twig(c,[b[0],b[1]-1,b[2],b[3]-1.5,b[4],b[5]-1],.75+s.branchSnow*1.6,'#e7f6ff');
			});
		}
		c.restore();
	}
	function home(c,s,p) {
		var t=s.t,k=s.scale,y=s.h*.65-7*k,x=s.w*.216;
		if(s.season===0)forest(c,s,p);
		else {tree(c,s,s.w*.11,.96,1);tree(c,s,s.w*.90,1.18,-1);}
		pose(c,x,y,k);
		c.globalAlpha=s.lamps;
		[-23,13].forEach(function(a) {
			halo(c,a+5,-15,28,'#ffb54185');
			c.fillStyle='#ffd385'; c.fillRect(a,-21,10,12);
			line(c,'#663528',1,[a+5,-21,a+5,-9]);line(c,'#663528',1,[a,-15,a+10,-15]);
		});
		if(s.season===0||s.season===3||s.lamps>.1) for(var i=0;i<8;i++){
			var f=(t*.21+i/8)%1;
			c.globalAlpha=(1-f)*.5;
			oval(c,15+f*(12+sin(t*.72+f*4)*10+s.wind*17),-58-f*55,2+f*8,3+f*7,'#ebedf0');
		}
		if(s.season===0)for(i=0;i<6;i++) {
			var p=(t*.065+i*.37)%1, icicle=(5+i%3*3)*(s.month===2?1-p:1);
			c.globalAlpha=.9;
			line(c,null,0,[7+i*5,-29,10+i*5,-29,8+i*5,-29+icicle],'#b6e6ff');
			if(s.month===2)oval(c,8+i*5,-28+icicle+(p>.8?440*Math.pow(p-.8,2):0),1,p+.8,'#cefbff');
		}
		c.restore();
		if(s.twilight>0)line(c,null,0,[x-31*k,y,x+30*k,y,x-45*k,y+22*k,x-80*k,y+22*k],'rgba(35,21,49,'+s.twilight*.23+')');
		if(s.month===3) {
			line(c,'#bdf5ff',4,[s.w*.02,y,s.w*.06,y-7,s.w*.08,y+2,s.w*.12,y+4]);
			oval(c,s.w*.22,s.h*.9,s.w*.08,6,'#ebf6ffdb');
		}
	}
	function garden(c,s,p) {
		var w=s.w,h=s.h,k=s.scale,t=s.t;
		if(s.season===0)return;
		for(var i=0;i<(s.lite?22:44);i++){
			var u=(i*.618)%1, x=w*(i%2? .975-.22*u:.015+.29*u);
			var y=h*(.995-(i%2? .10:.17)*Math.pow(1-u,1.7)), height=(18+i%5*5)*k;
			var near=p.active?limit(1-distance(p,x,y)/90):0;
			var lean=k*(sin(i*.1+t*1.7)*4+s.wind*9)+near*(x-p.x)*.84;
			var tip=y-height*(1-near*.36);
			line(c,s.dark?'#1e4040':s.month>=8?'#b68b3c':'#527335',2,[x,y,x+lean*.24,(y+tip)/2,x+lean,tip]);
			if(i%3||s.season===3)continue;
			for(var j=0;j<6;j++)oval(c,x+lean+cos(j*pi/3)*4*k,tip+sin(j*pi/3)*4*k,3*k,1.7*k,
				s.month===3?'#ffffff':s.season===1?'#ffc9df':'#ffc532',j*pi/3);
			oval(c,x+lean,tip,2.7*k,2.7*k,s.season===1?'#f69449':'#833e27');
		}
	}

	function water(c,s,dt) {
		var t=s.t,w=s.w,h=s.h,i,j;
		if(s.season!==0){
			for(i=0;i<(s.lite?12:32);i++){
				var u=i*.618%1,x=w*u+sin(t+i)*4,y=h*(.676+i*.137% .205);
				line(c,'#fdfbea75',.9,[x,y,x+8+sin(t*1.6+i)*7,y]);
			}
			if(s.lamps>0){
				c.save();c.globalAlpha=s.lamps*.45;
				for(i=0;i<13;i++) {var a=w*.216+sin(i*3+t)*7;line(c,'#ffd991',1.8,[a-5,h*.68+i*2,a+7,h*.68+i*2]);}
				c.restore();
			}
		}
		if(t>s.nextDrop&&s.animate){
			if(s.rain>.07)splash(s,range(.12,.88)*w,range(.68,.86)*h,false);
			if(s.season===1&&(s.wet>.15||s.rain>.12)){
				var bud=s.buds&&s.buds[Math.floor(Math.random()*s.buds.length)];
				if(bud)add(s.drops,{x:bud.x,y:bud.y,vx:0,vy:1,end:h*.713},32);
			}
			s.nextDrop=t+(s.lite? .58:.25);
		}
		for(i=s.drops.length-1;i>=0;i--){
			var d=s.drops[i]; d.x+=d.vx*dt; d.vy+=315*dt;d.y+=d.vy*dt;
			oval(c,d.x,d.y,1.3,2.4,'#e3faffcc');
			if(d.y>=d.end){s.drops.splice(i,1);if(d.vx===0)splash(s,d.x,d.end,false);}
		}
		c.save();
		for(i=s.ripples.length-1;i>=0;i--){
			var r=s.ripples[i],age=t-r.t;
			if(age>1.8){s.ripples.splice(i,1);continue;}
			for(j=0;j<(r.strong?3:1);j++){
				var f=(age-j*.17)/1.4;if(f<=0||f>1)continue;
				c.globalAlpha=1-f;
				ring(c,r.x,r.y,1+f*(r.strong?70:24),1+f*(r.strong?15:6),'#f4fcff');
			}
		}
		c.restore();
	}
	function atmosphere(c,s) {
		var t=s.t,w=s.w,h=s.h,i;
		c.save();
		if(s.twilight>0){
			c.fillStyle=wash(c,0,h*.93,['#d9666b00','#ff99589c','#ef866200']);
			c.globalAlpha=s.twilight;c.fillRect(0,0,w,h);
		}
		if(s.hour>=5&&s.hour<8&&s.season!==2) {
			c.save();c.translate(s.sun,s.sunY);c.globalAlpha=.13*s.twilight;
			for(i=-3;i<=3;i++){
				c.save();c.rotate(i*.27);
				line(c,null,0,[0,0,-h*.052,h*.43,h*.014,h*.43],wash(c,0,h*.43,['#ffe7ae','#ffe7ae00']));c.restore();
			}
			c.restore();
		}
		if(s.month===7&&!s.dark)halo(c,s.sun,s.sunY,h*.42,'#ffb63132');
		if(s.month===1)for(i=0;i<20;i++) {
			var x=(i*.618%1)*w,y=h*.68+(i%6)*14;
			line(c,'#ddf8ff70',1,[x-9,y+3,x,y,x-5,y-7,x,y,x+9,y-4]);
		}
		if(!s.season&&s.dark&&s.aurora) {
			// Use the original lake's polar palette by default; the retained
			// Winter Blue colour selector also controls the shared scenery.
			var auroraColours=WINTER_AURORAS[s.auroraHue||0];
			if(t-s.auroraStart<24){
				for(i=0;i<36;i++){
					var ax=w*i/35,ay=h*(.25+.07*sin(i*.27+t*.4)+.04*cos(i*.7+t*.2));
					c.fillStyle=wash(c,ay-h*.25,ay,auroraColours.ribbon);
					c.fillRect(ax,ay-h*.25,w/35+1,h*.25);
				}
			}
			for(i=0;i<9;i++){
				c.save();c.translate(w*(i/8),h*(.15+.073*sin(i*.6+t*.24)));c.scale(w*.2,h*.2);
				halo(c,0,0,1,auroraColours.glow[i%3?0:1]);c.restore();
			}
		}
		var arc=t-s.rainbow;
		if(s.season===1&&arc>=0&&arc<29&&s.rain<.35) {
			c.globalAlpha=.46*sin(pi*arc/29);
			['#f54e55','#ff9943','#fff377','#69d989','#58cdf9','#9573ee'].forEach(function(color,j) {
				c.strokeStyle=color;c.lineWidth=h*.006;
				c.beginPath();c.arc(w*.46,h*.625,h*(.36-j*.0055),pi,tau);c.stroke();
			});
		}
		if(s.season===2&&s.dark&&t>=s.stars&&t-s.stars<16){
			for(i=0;i<4;i++){
				var f=((t-s.stars+i*1.7)%4)/1.1;if(f>1)continue;
				var sx=w*(.3+i*.2-f*.22),sy=h*(.04+f*.23);
				c.globalAlpha=sin(pi*f);
				line(c,'#e1faff',1.3,[sx,sy,sx+w*.06,sy-h*.063]);halo(c,sx,sy,6,'#edffffef');
			}
		}
		if(s.fog>.01)for(i=0;i<4;i++){
			c.save(); c.globalAlpha=s.fog*.61;
			c.translate(w*(.14+i*.25+.16*sin(t*.09+i)),h*(.51+i*.062)+6*sin(t*.24+i));
			c.scale(w*.65,h*.115);halo(c,0,0,1,s.dark?'#b0c1dbbd':'#fff3eaff');c.restore();
		}
		c.restore();
	}
	function overhead(c,s,dt) {
		var t=s.t,w=s.w,h=s.h,i;
		c.save();
		if(s.cover>.01) {
			c.globalAlpha=s.cover;
			c.fillStyle=wash(c,0,h,['#45506bda','#49516e58']);c.fillRect(0,0,w,h);
			oval(c,s.sun,s.sunY,Math.min(w,h)*.07,Math.min(w,h)*.065,'#697285');
			for(i=0;i<10;i++) oval(c,w*(i*.13-.09)+sin(t*.19+i)*w*.04,s.sunY+h*.018*sin(i*3),w*.15,h*.057,'#707b91');
		}
		c.globalAlpha=1;
		if(s.storm && t%13<.55){
			c.globalAlpha=.54*sin(pi*(t%13)/.55);
			line(c,'#fffada',1.9,[w*.37,h*.23,w*.32,h*.33,w*.35,h*.32,w*.29,h*.45]);
			halo(c,w*.35,h*.25,h*.22,'#edefef46');
		}
		if(s.rain>.02) shower(c,s,s.rain);
		if(s.snow&&s.season!==0)for(i=0;i<s.count;i++)oval(c,((i*71.43+t*8)%w),(i*24+t*(21+i%12))%h,1.8,1.8,'#fafbffff');
		for(i=s.burst.length-1;i>=0;i--){
			var b=s.burst[i],f=t-b.t;
			if(f>4){s.burst.splice(i,1);continue;}
			b.x+=dt*(b.vx+s.wind*28); b.vy+=dt*31; b.y+=b.vy*dt;
			c.globalAlpha=limit(4-f);oval(c,b.x,b.y,3,1.8,['#fcffff','#ffaac4','#ffe181','#f98629'][s.season],b.a+t*3);
		}
		c.restore();
	}

	function bird(c,x,y,k,t,flight) {
		pose(c,x,y,k);
		if(flight) {
			var flap=sin(t*12)*7;
			line(c,'#222c41',2,[-12,flap,-5,flap*.7-2,0,1,6,flap*.7-2,12,flap]);
		}else {
			line(c,'#4c3340',1,[-3,0,-3,-5,3,-4,3,0]);
			sprite(c,'robin',robin);
		}
		c.restore();
	}
	function birds(c,s) {
		var t=s.t,w=s.w,h=s.h,k=s.scale, f=(t-s.flock)/19;
		if(f>=0&&f<1) for(var i=-4;i<=4;i++)bird(c,(w+240)*f-60-Math.abs(i)*26*k,h*.27+i*13*k,k*.75,t+i*.4,true);
		if(s.dark&&s.season!==0){
			pose(c,w*.884,h*.65-78*k,k);
			oval(c,0,-6,8,11,'#443440');oval(c,0,-14,9,7,'#6a4f46');
			for(var j=-1;j<=1;j+=2){
				oval(c,4*j,-14,3.8,3.8,'#ffdea2');oval(c,4*j,-14,2,t%6<.11? .24:2.6,'#2b1f26');
			}
			line(c,null,0,[-2,-11,2,-11,0,-8],'#fba944');c.restore();
		}
		if(s.season===1){
			var u=s.shake<0 ? (t+6)%28 : (t-s.shake)%28;
			var lift=u<4?sin(pi*u/4):0;
			bird(c,w*.11+k*(12+lift*130),h*.65-k*(111+lift*135),k,t,lift>.01);
		}
	}
	function springLife(c,s,p,dt) {
		var t=s.t,k=s.scale,w=s.w,h=s.h;
		if(t>=s.scan) {
			s.scan=t+1.6; s.perches=[];
			var cards=document.querySelectorAll('#maincontent .cbi-section, #maincontent .nfm-card, #maincontent [data-nf-card]');
			for(var j=0;j<Math.min(12,cards.length);j++){
				var box=cards[j].getBoundingClientRect();
				if(box.top>55&&box.top<h-30&&box.width>110)s.perches.push({x:box.right-36,y:box.top-9});
			}
		}
		for(var i=0;i<(s.lite?2:4);i++){
			var a=s.insects[i],cycle=(t+4.3*i)%19;
			var stop=i===1&&s.perches.length ? s.perches[0] : s.buds[i*2%s.buds.length]||{x:w*.22,y:h*.87};
			var settle=limit((cycle-8)/4)*limit((18-cycle)/2);
			var x=mix((.5+.38*cos(t*.27+i*2.35))*w,stop.x,settle);
			var y=mix(h*(.45+.23*sin(t*.51+1.4*i))+15*sin(t*1.7+i),stop.y,settle);
			if(!a)a=s.insects[i]={x:x,y:y};
			if(i===0&&s.hover>1.3){x=p.x;y=p.y-8;settle=1;}
			else if(p.active&&distance(p,a.x,a.y)<74){x=a.x+(a.x>p.x?65:-65);y=a.y-48;settle=0;}
			a.x=mix(a.x,x,limit(dt*3.2));a.y=mix(a.y,y,limit(dt*3.2));
			s.butterfly(c,a.x,a.y,t,i,k*(.86+.15*(i%2)),settle);
		}
		for(i=0;i<(s.lite?2:4);i++) {
			var u=t*.23+i,b=s.buds[Math.floor(u)%s.buds.length],d=s.buds[(Math.floor(u)+1)%s.buds.length];
			if(!b||!d)break;
			var f=smooth((u%1)*1.4);
			pose(c,mix(b.x,d.x,f)+8*cos(t*4+i),mix(b.y,d.y,f)+sin(pi*f)*44+5*sin(t*6),k);
			oval(c,-2,-4,4,3,'#ecffffcc',sin(t*39));oval(c,0,0,5,3,'#ffb421');
			line(c,'#50342a',2,[-1,-3,-1,3]);oval(c,4,0,2,2,'#382836');c.restore();
		}
		var leap=Math.max(0,sin(t*1.45))*16;
		pose(c,w*(.16+.065*sin(t*.64)),h*.83-leap*k,k);
		c.scale(1+.12*leap/16,1-.08*leap/16);sprite(c,'frog',frog);c.restore();
		if(!s.dark){
			var visit=(t+2)%34;
			if(visit<10){
				var f=visit/10,hareX=w*(.03+.13*sin(pi*f)),hop=Math.max(0,sin(t*4.5))*9*k;
				var ground=foregroundGround(s,0,hareX+9*k)+4*k;
				c.save();c.globalAlpha=limit(visit*1.4)*limit((10-visit)*1.4);
				oval(c,hareX,ground,9*k,2*k,'#4138323c');
				pose(c,hareX,ground-hop,k*.88,f<.5?1:-1);sprite(c,'spring-hare',springHare);c.restore();c.restore();
			}
			var stroll=(t+16)%37,linger=s.wet>.12||s.rain>.06?24:15;
			if(stroll<linger){
				var f2=stroll/24,snailX=w*(.96-.10*f2),snailGround=foregroundGround(s,1,w-snailX+12*k)+3*k;
				pose(c,snailX,snailGround,k*.86,-1);c.globalAlpha=limit(stroll)*limit(linger-stroll);
				sprite(c,'spring-snail',springSnail);c.restore();
			}
		}
	}
	// Paint fine plumage and fur only on first use. Movable parts share the body transform.
	var wildlife=Object.create(null);
	function sprite(c,name,paint) {
		var canvas=wildlife[name];
		if(!canvas){
			canvas=wildlife[name]=document.createElement('canvas');
			canvas.width=240;canvas.height=180;
			var g=canvas.getContext('2d');
			g.setTransform(3,0,0,3,120,126);
			paint(g);
		}
		c.drawImage(canvas,-40,-42,80,60);
	}
	function ink(c,fill,path) {c.fillStyle=fill;c.fill(new Path2D(path));}
	function eye(c,x,y,r) {
		oval(c,x,y,r*1.25,r*1.25,'#ffc46d');oval(c,x,y,r,r,'#101722');
		oval(c,x+r*.23,y-r*.38,r*.33,r*.33,'#fff');
	}
	function robin(g) {
		ink(g,'#273540','M-6 -12L-21 -10L-17 -7L-5 -7');
		ink(g,wash(g,-23,-2,['#7b6f5b','#9c805c','#fff0d4']),'M-12 -10Q-9 -19 -2 -19C2 -29 17 -23 11 -10Q8 1 -4 -4Z');
		ink(g,wash(g,-20,-6,['#f9b841','#d55621','#faac54']),'M11 -19Q15 -11 8 -6Q0 -7 0 -15Q4 -22 11 -19');
		ink(g,'#494c4a','M1 -16Q-7 -20 -15 -9Q2 -9 1 -16');
		ink(g,'#b4ac8e','M-2 -15L-11 -11L-3 -13M-4 -16L-10 -14L-5 -15');
		ink(g,'#29202a','M11 -18L17 -16L11 -15');
		eye(g,7,-19,1.48);
	}
	function frog(g) {
		ink(g,'#427148','M-7 -6Q-20 -9 -12 4L-17 5L-9 6L0 3L11 6L17 5L12 3Q19 -11 6 -6');
		oval(g,0,-1,10,7,'#e3db8e');
		oval(g,0,-5,12,6,wash(g,-11,0,['#abc953','#5a9a37','#386943']));
		for(var j=-1;j<2;j+=2){
			oval(g,7*j,-9,4.4,4.5,'#88b94f');eye(g,7*j,-9,2.6);
			oval(g,j*2,-5,.75,.66,'#233e31');oval(g,7*j,4,2,4,'#7dab45',-.4*j);
			oval(g,j*9,7,3,1.2,'#d4d854');
			oval(g,j*9,-4,2,1,'#c7dd70');
		}
		ink(g,'#394930','M-9 -3Q0 1 9 -3Q0 3 -9 -3');
	}
	function springHare(g) {
		var fur=wash(g,-24,0,['#928779','#c7b9a2','#eee0cc','#a39382']);
		oval(g,-12,-7,4.7,4.7,'#eee8df');
		ink(g,fur,'M-13 -6Q-18 -14 -7 -19Q2 -21 9 -10L13 -3Q2 3 -12 -3Z');
		oval(g,-6,-2,7,2.4,'#a39180');oval(g,8,-2,4.5,2,'#cfbca4');
		ink(g,fur,'M3 -16Q4 -25 12 -23Q21 -23 20 -15L24 -12Q20 -7 10 -10Z');
		ink(g,'#908475','M7 -21Q0 -38 4 -39Q11 -34 12 -23Z');
		ink(g,'#b5a493','M12 -22Q10 -42 15 -42Q22 -31 17 -21Z');
		ink(g,'#cda9aa','M13 -25Q12 -37 15 -39Q18 -32 16 -25Z');
		oval(g,16,-18,1.8,1.8,'#392c30');oval(g,16.5,-18.5,.55,.55,'#fff');oval(g,23,-12,1.2,1.1,'#563f44');
	}
	function springSnail(g) {
		oval(g,0,1,16,2,'#34504436');
		ink(g,wash(g,-9,1,['#647d4d','#a0aa65','#c9ca85']),'M-16 -2Q-8 -7 5 -4Q11 -5 13 -10Q16 -13 20 -10Q23 -7 17 -4Q11 2 -16 1Z');
		oval(g,-3,-9,10,9,wash(g,-19,0,['#734a35','#b57b4a','#e2b378']));
		line(g,'#855333',1.8,[-11,-8,-10,-14,-4,-17,2,-15,5,-11,3,-6,-2,-4,-6,-7,-5,-11,-1,-12,1,-9]);
		line(g,'#e3bd83',1,[-9,-13,-5,-16,0,-15,4,-12]);
		line(g,'#657c4d',1.4,[15,-10,13,-17,16,-19]);line(g,'#657c4d',1.4,[18,-11,21,-17,24,-18]);
		oval(g,16,-19,1.3,1.3,'#392c30');oval(g,24,-18,1.3,1.3,'#392c30');
	}
	function mallard(g) {
		ink(g,'#203246','M-11 -3Q-19 -4 -23 -12L-13 -10L-19 -14L-7 -10');
		ink(g,wash(g,-14,0,['#746d67','#a7a5a1','#f5eee2','#9a9ba8']),'M-20 -9Q-14 -14 5 -11L13 -12Q21 -6 13 -1Q-9 3 -20 -9');
		ink(g,wash(g,-13,0,['#582f25','#a85632','#612f28']),'M7 -13L15 -13Q23 -2 9 0Q12 -5 7 -13');
		ink(g,'#213d71','M-16 -9L-4 -9L-7 -5L-16 -7');
		ink(g,'#fff9ef','M-17 -11L-3 -10L-6 -8L-16 -9');
		ink(g,wash(g,-14,-6,['#d8caba','#64554c','#aaa199']),'M-17 -11Q2 -18 7 -8Q-4 -4 -17 -11');
		for(var i=0;i<4;i++)ink(g,'#efe5d88a','M'+(3-i*3)+' -9q-3 1 -6 -2q3 2 6 1');
		ink(g,'#fffce9','M6 -14L14 -15L16 -11Q11 -9 7 -11');
		ink(g,wash(g,-27,-12,['#142c3d','#096757','#168867','#0d3d37']),'M6 -13C9 -18 3 -19 8 -25C13 -30 23 -24 20 -19Q20 -17 15 -16L15 -13Q11 -11 6 -13');
		ink(g,'#53b799','M9 -24Q14 -28 18 -23Q14 -26 9 -24');
		ink(g,'#dc861c','M19 -21L29 -17Q24 -14 18 -17');
		ink(g,'#ffdb54','M19 -21Q22 -19 28 -19L29 -17L18 -18');eye(g,16,-22,1.45);
	}
	function chick(g) {
		ink(g,wash(g,-17,0,['#815033','#df952b','#fff1a7','#c88226']),'M-15 -13Q-9 -11 3 -14L12 -12C22 3 -12 4 -14 -9Z');
		oval(g,-4,-8,8,4,'#995332');oval(g,-4,-7,4.5,2,'#ffd56d');
		ink(g,wash(g,-26,-9,['#854321','#ffbd39','#ffe28c']),'M3 -12C-6 -26 16 -31 17 -19Q18 -13 11 -11L6 -8');
		ink(g,'#894321','M0 -21Q9 -19 15 -21Q10 -17 1 -18');
		ink(g,'#e67c24','M15 -19L24 -15L15 -15');eye(g,11,-20,1.85);
	}
	function duck(c,x,y,k,face,baby) {
		pose(c,x,y,k,face);
		oval(c,-3,2,22,2.5,'#1547694a');
		ring(c,-3,1,25,3,'#ffffff95');
		line(c,'#ffffff96',1,[-18,1,-34,3,-40,2]);
		sprite(c,baby?'chick':'mallard',baby?chick:mallard);
		oval(c,4,1,16,.85,'#fffce4b5');
		c.restore();
	}
	function trout(g) {
		ink(g,'#995134','M-11 -5L-9 -12Q-2 -12 0 -5M-12 3L-15 9L-7 6M-1 6L0 11L7 5');
		ink(g,wash(g,-8,8,['#19424a','#698653','#ff9860','#ffe2ab','#fff3d4']),'M-19 -2C-9 -6 2 -12 17 -4L22 0L18 1L21 2C10 10 -3 9 -18 2Z');
		ink(g,'#c94d3b99','M-18 0Q3 -2 13 0Q2 4 -18 0');
		ink(g,'#ffb964','M10 2Q5 10 0 7L5 2');
		ink(g,'#844931','M12 -5Q8 -1 13 5Q6 1 12 -5');
		ink(g,'#fff7cf','M13 -5Q9 -2 14 4Q8 -1 13 -5');
		for(var i=0;i<22;i++)oval(g,-11+(i*7%20),-4.8+((i*17)%11)*.45,.64,.55,i%3?'#172e38':'#fff4c2');
		eye(g,16,-2,1.75);
	}
	function fish(c,phase) {
		c.save();c.translate(-17,0);
		c.rotate(.31*sin(phase));c.scale(.79+.20*cos(phase),1);
		ink(c,'#b04431','M1 -2Q-4 -4 -14 -9L-11 0L-14 9L1 2');
		ink(c,'#ff9856','M-2 0L-13 -7L-7 0L-12 7');
		c.restore();sprite(c,'trout',trout);
	}
	function spikes(g) {
		oval(g,-4,-10,17,11,wash(g,-20,0,['#321c22','#764c35','#b58d69']));
		var rand=randomSource(33);
		for(var i=0;i<78;i++){
			var a=rand()*pi,r=.46+.56*rand(),x=-4+cos(a)*15*r,y=-10-sin(a)*10*r;
			ink(g,['#ebca91','#44271c','#a67345','#593331'][i%4],'M'+x+' '+y+'l-5 -5l2 6');
		}
		ink(g,wash(g,-14,-1,['#82513b','#e6b987','#ffe8cb']),'M5 -14Q12 -16 17 -9L24 -7Q22 -1 8 -2Q2 -6 5 -14');
		oval(g,7,-13,3.8,4,'#683c2d');oval(g,8,-13,2.3,2.6,'#cf946c');
		eye(g,14,-9,1.6);oval(g,23,-7,2.3,2,'#211d24');
	}
	function hedgehog(c,x,y,k,dir,t) {
		pose(c,x,y,k,dir);
		oval(c,0,1,19,2,'#31172440');
		for(var j=-1;j<2;j+=2)oval(c,j*(9+sin(t*10)*3),0,3,1.9,'#432832');
		sprite(c,'hedgehog',spikes);c.restore();
	}
	function squirrel(c,t,bury) {
		c.save();c.translate(-6,-6);c.rotate(sin(t*4)*.16);
		sprite(c,'brush',function(g){
			ink(g,wash(g,-30,3,['#ffbd67','#d46625','#872818']),'M3 4C-14 6 -24 -20 -16 -28C-5 -39 7 -25 -5 -20Q-11 -19 -10 -24C-13 -21 -7 -12 0 -11Z');
			ink(g,'#ffb665','M-10 -2Q-28 -27 -10 -30Q-24 -25 -10 -2');
		});c.restore();
		oval(c,0,-9,9,10,wash(c,-18,0,['#f79440','#a13917']));
		oval(c,5,-10,4,8,'#ffe2ae',.2);oval(c,0,-2,8,2,'#743320');
		c.save();c.translate(4,-13);c.rotate(bury?1.18:.09);
		sprite(c,'squirrel',function(g){
			ink(g,'#94321c','M-3 -9L-4 -21L2 -13L6 -20L7 -7');
			ink(g,'#eb7026','M-5 -2Q-7 -15 5 -13Q11 -12 14 -5Q12 2 0 0');
			ink(g,'#ffdfae','M4 -4L13 -6Q11 2 3 0');
			eye(g,7,-8,1.65);oval(g,13,-6,1.55,1.2,'#312332');
			oval(g,11,1,3.6,4,'#76381b');oval(g,11,0,4,1.5,'#50251b');oval(g,6,3,5,1.6,'#b94b19',.2);
		});c.restore();c.restore();
	}
	function fox(c,t) {
		var step=sin(t*6)*4;
		c.save();c.translate(-10,-13);c.rotate(sin(t*3)*.10);
		sprite(c,'tail',function(g){
			ink(g,wash(g,-6,8,['#ffbe5e','#d45620','#9c2a15']),'M2 -4C-14 -11 -22 6 -38 3C-31 13 -14 11 1 3');
			ink(g,'#fff5dc','M-26 2L-24 5L-28 6L-23 10Q-35 10 -38 3Z');
		});c.restore();
		for(var j=-1;j<2;j+=2){
			line(c,'#50292b',3,[j*9,-11,j*11-step,-1,j*11-step+3,0]);
			line(c,'#301e26',3.3,[j*10,-10,j*9+step,-1,j*9+step+3,0]);
		}
		sprite(c,'fox',function(g){
			var red=wash(g,-24,-5,['#ffb254','#e56624','#a73a1b']);
			ink(g,red,'M-16 -8Q-20 -24 -2 -21L12 -21L19 -15L13 -6L8 -6Q1 -10 -7 -9Q-14 -3 -16 -8');
			ink(g,'#572124','M11 -20L7 -36L18 -29L26 -34L25 -21');
			ink(g,'#ef8636','M10 -23L9 -33L17 -26L24 -32L25 -24L32 -17L24 -13L13 -11');
			ink(g,'#ffefce','M9 -19Q15 -22 23 -17L32 -17Q29 -12 20 -12L15 -6L10 -10L15 -10');
			eye(g,22,-22,1.45);oval(g,32,-17,2,1.6,'#211d23');
		});c.restore();
	}
	function butterfly(c, x, y, t, i, scale, rest) {
		c.save(); c.translate(x, y); c.rotate(sin(t*2+i)*.37);
		c.scale(scale, scale);
		var fold = .25+.75*Math.abs(cos(t*(9-rest*7)+i));
		for (var side = -1; side <= 1; side+=2) {
			c.save(); c.scale(side*fold, 1);
			oval(c, 6, -4, 9, 4.9, '#382c49', -.7);
			oval(c, 5, 3, 5.6, 4.3, '#382c49', .58);
			oval(c, 5.3, -3.4, 6.7, 3.4, i%2 ? '#ffb653' : '#61c5fa', -.7);
			oval(c, 4.5, 3, 3.9, 2.9, i%2 ? '#ff8264' : '#658af3', .58);
			oval(c, 11, -8, .9, .9, '#fffde1'); c.restore();
		}
		oval(c, 0, 0, 1.1, 5.8, '#31223e'); c.restore();
	}
	function summerLife(c,s) {
		var w=s.w,h=s.h,t=s.t,k=s.scale,i;
		if(s.animals){
			for(i=0;i<4;i++){
				var follow=t*.097-i*36*k/(w*.29);
				duck(c,w*(.5+.29*sin(follow)),h*.767+sin(t*2-i)*2+i*5*k,
					k*(i? .63:1.04),cos(follow)>0?1:-1,i);
			}
			for(i=0;i<(s.lite?2:4);i++) {
				pose(c,w*(.50+.32*sin(t*.56+i*3)),h*(.67+.12*sin(t*.91+i*4)),k);
				line(c,'#184552',2,[-11,0,6,0]);
				oval(c,3,0,4,2,'#2bccca');
				for(var j=-1;j<2;j+=2)oval(c,-2,j*3,8,1.7,'#edffffbc',j*(.45+.23*cos(t*38)));
				c.restore();
			}
			if(t-s.jump>2.2&&t>=s.nextFish){s.jump=t; s.nextFish=t+range(14,32);}
			var flying=t-s.jump, fed=t-s.feed.t;
			for(i=0;i<3;i++){
				var f=smooth(fed/.9)*limit((6-fed)/2),jump=i===0&&flying<1.6;
				var x=mix(w*(.48+.18*sin(t*.37+i)),s.feed.x+cos(i*2+t)*18,f);
				var y=mix(h*(.86+.025*sin(i+t)),s.feed.y+sin(i*2+t)*7,f);
				if(jump){x=w*.55+flying*k*52;y=h*.82-sin(pi*flying/1.6)*k*45;}
				if(i===0&&flying>=1.50&&s.jump>=0&&s.lastFish!==s.jump){s.lastFish=s.jump;splash(s,w*.55+80*k,h*.82,true);}
				pose(c,x,y,k,cos(t*.37+i)>0||jump?1:-1);c.globalAlpha=jump?1:.60+.34*f;
				if(jump)c.rotate(-cos(pi*flying/1.6)*.86);
				var size=jump?1.18:.82-i*.09;
				c.scale(size,size);fish(c,t*11+i);c.restore();
			}
		}
		pose(c,w*(.52+.32*sin(t*.038+.86)),h*.705+1.6*sin(t*1.9),k);
		c.rotate(.045*sin(t*2));line(c,null,0,[-24,-6,22,-6,14,1,-17,1],'#7a3a29');
		line(c,'#64332a',1.8,[0,-6,0,-42]);line(c,null,0,[-2,-40,-19,-10,-2,-10],'#fff4d8');
		line(c,null,0,[3,-34,3,-10,17,-10],'#f76e4d');c.restore();
		if(s.lamps>.1&&s.rain<.3) {
			pose(c,w*.88,h*.924,k);c.globalAlpha=s.lamps;
			halo(c,0,-10,46+4*sin(t*6),'#ff962d97');line(c,'#583329',5,[-14,0,13,-4]);
			for(i=0;i<4;i++)oval(c,3*i-5,-9,4,8+4*sin(t*7+i),i===2?'#fff092':'#ff7939',.22*sin(i+t*7));c.restore();
		}
	}
	// Autumn has its own occasional lake visitor. The painted body is cached;
	// only the wake and tail sway change. Path stays in the lake's open water.
	function beaverBody(g) {
		var fur=wash(g,-19,1,['#513c30','#93694b','#c2986c','#6d503b']);
		oval(g,-6,-2,18,8,'#5b402c');ink(g,fur,'M-23 -1Q-22 -13 -8 -14Q1 -17 10 -10Q23 -11 24 -1Q4 5 -19 2Z');
		oval(g,8,-14,8,7.5,fur);oval(g,3,-20,3.8,4.2,'#72503a');oval(g,3,-20,2,2.4,'#c38f72');
		oval(g,17,-10,7,5,'#c89e76');oval(g,22,-11,2.8,2,'#2d2424');eye(g,12,-16,1.55);
		ink(g,'#f1e7d0','M20 -8L24 -8L23 -4L20 -4');
	}
	function autumnBeaver(c,s) {
		var u=(s.t+3)%43;
		if(u>=17)return;
		var f=u/17,dir=Math.floor((s.t+3)/43)%2?-1:1,k=s.scale;
		var x=s.w*(dir>0?.25+.50*f:.75-.50*f),y=s.h*.782+sin(u*2.7)*1.5*k;
		pose(c,x,y,k*.92,dir);c.globalAlpha=limit(u/1.3)*limit((17-u)/1.3)*(s.dark?.78:1);
		oval(c,-5,2,23,3.3,'#493f3c55');ring(c,-5,1,29,3.5,'#e6c6b694');
		line(c,'#f3d9bb8a',1,[-19,1,-29,3,-40,4]);
		c.save();c.translate(-15,-1);c.rotate(sin(u*3.4)*.10);oval(c,-10,1,11,4.2,'#674b39',.15);line(c,'#ac8a65',.85,[-15,-1,-5,3]);c.restore();
		sprite(c,'autumn-beaver',beaverBody);oval(c,4,1.5,12,.9,'#f9d5b59c');c.restore();
	}
	function autumnLife(c,s) {
		var t=s.t,w=s.w,h=s.h,k=s.scale,i;
		if(s.wet>.02) {
			oval(c,w*.81,h*.949,51*k*s.wet,6*k,'#93b7d59e');
			oval(c,w*.80,h*.947,28*k*s.wet,1.2,'#efffffad');
		}
		if(s.growth>.03)for(i=0;i<3;i++){
			var size=s.growth*(i===0?1:i===1? .7:.65*smooth((t-s.sprout)/3));
			if(i===2&&s.sprout<0)continue;
			pose(c,w*.12+(i===1?-15:i===2?13:0)*k,h*.919+(i%2)*5,k*size);
			oval(c,0,-6,3,8,'#ffebc5');oval(c,0,-14,10,6,'#c6432d');
			oval(c,-3,-16,1.6,1.3,'#ffedcd');oval(c,4,-13,1.5,1.5,'#ffebba');c.restore();
		}
		if(!s.animals)return;
		autumnBeaver(c,s);
		var peek=t-s.peek;
		if(peek<5)hedgehog(c,s.peekX,h+7-22*limit(peek*3)*limit((5-peek)*2),k,1,t);
		else hedgehog(c,w*(.5+.42*sin(t*.105)),h-7+2*sin(t*7),k,cos(t*.105)>0?1:-1,t);
		var f=t%28, pos=smooth((f%14)/9),face=f<14?1:-1,bury=f%14>9;
		pose(c,w*(face>0? .11+.785*pos:.895-.785*pos),h*.65-(pos>.19&&pos<.50?17*k*sin(pi*(pos-.19)/.31):0)-(bury?0:Math.abs(sin(t*6))*7),k,face);
		squirrel(c,t,bury);
		var visit=t-s.fox;
		if(visit<19){
			pose(c,w*(.915-.24*sin(pi*visit/19)),h*.65+2*sin(t*6),k,visit<9.5?-1:1);
			fox(c,t);
		}
	}
	// Extend the original smooth ice circuit behind the page cards, with
	// naturally slower turns. The lake's bottom banks remain outside this path.
	function skaterPosition(s,i) {
		var a=s.t*.34+i*2.13;
		return {a:a,x:s.w*(.50+.36*sin(a)),y:s.h*(.788+.038*cos(a)),face:cos(a)>0?1:-1};
	}
	function skaters(c,s) {
		if(!s.animals)return;
		for(var i=0;i<(s.lite?2:3);i++){
			var pos=skaterPosition(s,i),a=pos.a;
			pose(c,pos.x,pos.y,s.scale,pos.face);
			c.rotate(.14*cos(a));
			oval(c,0,2,14,2,'#29567a40');
			sprite(c,'penguin',function(g){
				oval(g,2,0,7,2,'#ffa236');oval(g,0,-13,9,14,wash(g,-29,-1,['#0d162a','#2e4e6a','#101d37']));
				oval(g,3,-11,6,10,wash(g,-21,-1,['#ffcc7b','#ffffff','#b0c9df']));
				oval(g,1,-23,7,7,'#162a40');oval(g,4,-21,4,4,'#fce9c7');
				ink(g,'#f39023','M7 -23L15 -21L7 -20');eye(g,5,-24,1.3);
			});
			oval(c,-7,-13,3,9,'#122841',-.82+.32*sin(a*7));
			line(c,'#e1fbff',1.6,[-11,2,8,2,11,0]);c.restore();
		}
	}

	function create(api,scene) {
		var base=document.createElement('canvas'), elapsed=0, lastPaint=0, key='', readAt=-1, root=api.root;
		var s={fir:drawFir,perch:function(c,x,y,t,f){bird(c,x,y,.68,t,f);},season:scene.season,t:0,initial:true,animate:false,particles:[],burst:[],drops:[],ripples:[],
			feed:{t:-100,x:0,y:0},touch:{t:-100,x:0,y:0},animals:true,interact:true,
			shake:-100,lastBurst:-100,hover:0,dx:0,dy:0,speed:0,branchSnow:1,
			nextSmall:range(30,90),nextMajor:range(180,300),gust:-30,stars:-100,flock:-50,
			sprout:-100,peek:-100,fox:-100,jump:-100,nextFish:range(5,14),rainbow:-100,
			insects:[],scan:0,perches:[],rainStart:8,rainEnd:31,wet:0,rain:0,cover:0,growth:0,
			nextDrop:0,login:document.body.classList.contains('nf-blank')};
		if(scene.season===2){s.rainStart=90;s.rainEnd=119;}
		if(scene.season===0){s.rainStart=24;s.rainEnd=48;}
		var inactive={active:false,x:-999,y:-999},detach=inputs(s);
		function resize(w,h,dpi) {
			s.w=w;s.h=h;s.dpi=dpi;s.scale=api.clamp(Math.min(w/860,h/650),.65,1.4);
			s.compact=w<768||(navigator.hardwareConcurrency||8)<=4;
			calendar(s,root);
			if(!s.season){weather(s,0);api.climate=s;}
			s.count=Math.round(api.clamp(w/23,18,s.lite?30:70));
			s.particles=[]; s.drops=[];s.burst=[];s.ripples=[];s.insects=[];s.scan=0;
			if(s.season===2){s.feed.t=-100;s.touch.t=-100;s.land=null;}
			var rand=randomSource(91), adjustable=s.season===1 || s.season===3;
			var raw=adjustable ? root.getAttribute('data-nf-ui-season-density') : null;
			var particleCount=Math.round(s.count * (raw===null || !Number.isFinite(+raw) ? 1 : api.clamp(+raw/100,0,1)));
			s.particleWind=1;
			for(var i=0;i<particleCount;i++)s.particles.push({x:rand()*w,y:rand()*h,vx:0,vy:0,phase:rand()*tau,
				speed:.6+rand(),size:.46+rand()*.74,spin:rand()*1.6-.8,rot:rand()*tau});
			var ratio=Math.min(dpi||1,Math.sqrt((s.lite?720000:1700000)/(w*h)));
			base.width=Math.max(1,Math.round(w*ratio));base.height=Math.max(1,Math.round(h*ratio));
			key='';if(scene.resize)scene.resize(s);
		}
		var load=0, frames=0, costly=0;
		return {
			resize:resize,
			update:function(dt,now,animate) {
				s.animate=animate;s.aurora=api.aurora!==false;s.auroraHue=Number.isInteger(api.auroraHue)&&api.auroraHue>=0&&api.auroraHue<4?api.auroraHue:0;
				if(animate)s.t+=dt/60;
				elapsed+=dt;
			},
			shouldDraw:function(force) {
				if(force||s.t>=readAt){
					var lite=s.lite;calendar(s,root);
					if(s.season===1 || s.season===3){var wind=root.getAttribute('data-nf-ui-season-wind');s.particleWind=wind===null || !Number.isFinite(+wind) ? 1 : api.clamp(+wind/100,0,1);}
					if(lite!==s.lite)resize(s.w,s.h,s.dpi);
					readAt=s.t+1;
				}
				var interval=s.lite?(s.slow?4:3):s.quality==='max'?1:2;
				if(!force&&elapsed+.04<interval)return false;
				elapsed=force?0:Math.max(0,elapsed-interval)%interval;
				return true;
			},
			draw:function(c,w,h,now,pointer) {
				var start=performance.now(),dt=Math.min(.12,s.t-lastPaint);
				lastPaint=s.t;
				var p=s.interact&&s.animate&&!s.login?pointer:inactive;
				weather(s,dt); reaction(s,p,dt);
				s.branchSnow=.12+.88*limit((s.t-s.shake)/13);
				var stamp=s.month*1000000+Math.round(s.night*100)*1000+Math.round(s.hour*30)+(s.dark? .5:0);
				if(key!==stamp) {
					var b=base.getContext('2d'),rand=randomSource(470);
					b.setTransform(base.width/w,0,0,base.height/h,0,0);
					b.clearRect(0,0,w,h); b.save();
					if(!s.login){lake(b,s,lighting(s,scene),rand);shore(b,s);}
					if(scene.decorate)scene.decorate(b,s,rand);
					b.restore();key=stamp;
				}
				c.save();c.drawImage(base,0,0,w,h);
				if(!s.login) {
					atmosphere(c,s); home(c,s,p); garden(c,s,p);
					if(s.animals)birds(c,s);
					if(s.season===0)skaters(c,s);
					if(s.season===1&&s.animals)springLife(c,s,p,dt);
					if(s.season===2)summerLife(c,s);
					if(s.season===3)autumnLife(c,s);
				}
				c.save();if(scene.draw)scene.draw(c,s,dt,p);c.restore();
				if(!s.login)water(c,s,dt);
				overhead(c,s,dt);c.restore();s.initial=false;
				load+=performance.now()-start;
				if(++frames>=45) {
					costly=load/frames>14?Math.min(3,costly+1):Math.max(0,costly-1);
					if(costly>=2)s.slow=true;
					if(!costly)s.slow=false;
					load=frames=0;
				}
			},
			destroy:function(){detach();clearTrees(s);base.width=base.height=0;}
		};
	}
	// Winter's snow rests on top of LuCI cards. Keep the opaque lake behind them.
	function winter(api,front) {
		if(document.body.classList.contains('nf-blank'))return front;
		var bg=document.createElement('canvas'),ctx=bg.getContext('2d');
		if(!ctx)return front;
		bg.setAttribute('aria-hidden','true');bg.id='nf-winter-lake';
		bg.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:0;pointer-events:none';
		document.body.insertBefore(bg,document.body.firstChild);
		var back=create(api,{season:0,
			day:{sky:['#619aca','#acd6f4','#fff0e3'],ridges:['#97a5c1','#6b80a1','#587898'],water:['#d8f6ff','#a2cde4','#78b0d1'],bank:['#afd3ec','#e2f6ff'],bud:'#ffffff'},
			night:{sky:['#09132c','#163a64','#8986ae'],ridges:['#4b507c','#33476b','#182f55'],water:['#6689ac','#32557a','#0d2852'],bank:['#6586a6','#a5cce6'],bud:'#e7f6ff'}});
		var width,height,drawBack;
		return {
			resize:function(w,h,dpi){
				width=w;height=window.innerHeight||h;
				var ratio=Math.min(1,Math.sqrt(1250000/(width*height)));
				bg.width=Math.round(width*ratio);bg.height=Math.round(height*ratio);
				ctx.setTransform(bg.width/width,0,0,bg.height/height,0,0);
				back.resize(width,height,ratio);front.resize(w,h,dpi);
			},
			update:function(dt,now,animate,p,cfg){
				back.update(dt,now,animate);
				if(!animate){calendar(api.climate,api.root);weather(api.climate,0);}
				front.update(dt,now,animate,p,cfg);
			},
			shouldDraw:function(force){
				if(!front.shouldDraw(force))return false;
				drawBack=back.shouldDraw(force);return true;
			},
			draw:function(c,w,h,now,p,cfg){
				if(drawBack)back.draw(ctx,width,height,now,p);
				front.draw(c,w,h,now,p,cfg);
			},
			destroy:function(){front.destroy();back.destroy();bg.remove();}
		};
	}
	window.NFScenery={oval:oval,halo:halo,wash:wash,shower:shower,falling:falling,butterfly:butterfly,foregroundGround:foregroundGround,groveTree:groveTree,create:create,winter:winter};
})(window, document);
