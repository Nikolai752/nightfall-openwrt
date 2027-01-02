/*! Nightfall • maple leaves, drifting lake fog and autumn showers. */
(function (window) {
	'use strict';
	var modules = window.NFSeasonModules = window.NFSeasonModules || {};
	var art = window.NFScenery, sin = Math.sin;
	var colors = ['#e85a24','#ffc049','#ce3740','#f69a29','#ae4230'];
	var maple = new Path2D('M0 8 L-7 9 -6 6 -12 1 -9 0 -10 -5 -5 -3 -5 -6 -2 -3 -3 -10 -1 -9 0 -14 3 -8 5 -10 4 -3 8 -6 8 -3 12 -4 10 1 12 2 6 6 7 9 Z');
	var veins = new Path2D('M0 13 L0 -10 M-7 -2 L0 5 8 -2');
	function leaf(c, p, fold) {
		c.save(); c.translate(p.x, p.y); c.rotate(p.rot);
		c.scale(p.size*fold, p.size);
		c.fillStyle = colors[p.color]; c.fill(maple);
		c.strokeStyle = '#6e2b227d'; c.lineWidth = .95; c.stroke(veins); c.restore();
	}
	function grove(c, s, rand) {
		if (s.login) return;
		[0, 1].forEach(function (side) {
			c.save();
			if (side) { c.translate(s.w, 0); c.scale(-1, 1); }
			for (var j = 0; j < 8; j++) {
				var x = (7-j)*s.w*.028, y = s.h*(side ? .92 : .86)+j*2;
				var r = s.scale*(18+rand()*22+j*4);
				// Root flare extends eight sprite units toward the lake. Anchor even
				// its outer edge inside the actual curved bank, not a fixed screen Y.
				y=Math.min(s.h-1,Math.max(y,art.foregroundGround(s,side,x+8*r*.021)+2*s.scale));
				art.groveTree(c,s,x,y,r,j%2?1:-1);
			}
			c.restore();
		});
	}
	modules.autumn = function (api) {
		var pile = [], next = 0;
		return art.create(api, {
			season:3,
			day:{sky:['#8c9fae','#eeba93','#ffde96'],ridges:['#af7e73','#96605d','#6d4445'],
				water:['#f5c29b','#bc8a77','#6b5560'],bank:['#974d34','#512f37'],bud:'#faba54'},
			night:{sky:['#191c39','#65405c','#c97650'],ridges:['#67405c','#503549','#392b42'],
				water:['#a4574c','#653d52','#241e39'],bank:['#492539','#20192a'],bud:'#e18c46'},
			resize:function (s) {
				pile.length = next = 0;s.pile=pile;
				for(var i=0;i<s.particles.length;i++)pile.push({x:i*s.w/s.particles.length,y:s.h-5-i%8,rot:i,size:.73,color:i%5});next=pile.length;
				s.particles.forEach(function (p, i) { p.color = i%colors.length; });
			},
			decorate:grove,
			draw:function (c, s, dt, pointer) {
				pile.forEach(function(p){
					if(dt>0&&s.wind*s.particleWind>1&&p.y>s.h-15&&Math.random()<dt*.55){p.vy=-80-Math.random()*130;p.vx=40+Math.random()*65;}
					if(!p.vy)return;
					p.vy+=dt*180;p.y+=dt*p.vy;p.x=(p.x+s.w+dt*(p.vx+40*Math.sin(p.rot)))%s.w;p.rot+=dt*5;
					if(p.y>=s.h-4){p.vy=0;p.y=s.h-4-Math.random()*9;}
				});
				art.falling(s, dt, pointer, function (p) {
					pile[next] = {x:p.x, y:s.h-3-Math.random()*8, rot:p.rot, color:p.color, size:p.size};
					next = (next+1)%Math.max(1,s.particles.length*2);
				});
				pile.forEach(function (p) { leaf(c, p, 1); });
				s.particles.forEach(function (p) { leaf(c, p, .27+.73*Math.abs(sin(s.t+p.phase))); });

			}
		});
	};
})(window);
