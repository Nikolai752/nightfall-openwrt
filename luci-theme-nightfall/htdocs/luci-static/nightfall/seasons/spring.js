/*! Nightfall • spring rain in a flowering cherry grove. */
(function (window) {
	'use strict';
	var modules = window.NFSeasonModules = window.NFSeasonModules || {};
	var art = window.NFScenery, sin = Math.sin, cos = Math.cos;
	function flower(c, x, y, radius, angle, shade) {
		c.save(); c.translate(x, y); c.rotate(angle); c.scale(radius, radius);
		for (var i = 0; i < 5; i++) {
			c.rotate(1.25664);
			c.fillStyle = shade; c.beginPath(); c.moveTo(0, .04);
			c.bezierCurveTo(-.9, -.68, -.3, -1.32, 0, -.87);
			c.bezierCurveTo(.32, -1.32, .85, -.64, 0, .04); c.fill();
			art.oval(c, 0, -.22, .09, .24, '#df62868c');
		}
		art.oval(c, 0, 0, .16, .16, '#ffd07d'); c.restore();
	}
	function blossom(c, s, rand) {
		s.buds = []; s.butterfly=art.butterfly;
		var right=true,scale=Math.min(s.w/720,s.scale);
		function layer(width) {
			var canvas=document.createElement('canvas');
			canvas.width=width*(s.lite?1:2);canvas.height=375*(s.lite?1:2);
			c=canvas.getContext('2d');c.scale(canvas.width/width,canvas.height/375);
			return canvas;
		}
		var colors = s.dark ? ['#ab628a','#e594b0','#ffd2da','#de83ac'] :
			['#f37d9d','#ffa6bc','#fff5ef','#ffccd2'];
		function limb(x, y, len, angle, depth) {
			var ex = x+len*cos(angle), ey = y+len*sin(angle);
			c.lineCap = 'round'; c.lineWidth = depth*depth*.49 + .65;
			c.strokeStyle = s.dark ? '#36233f' : '#654052';
			c.beginPath(); c.moveTo(x, y);
			c.quadraticCurveTo(x+len*.34, y+len*(sin(angle)*.6+.16), ex, ey); c.stroke();
			if (depth) {
				limb(ex, ey, len*(.66+.14*rand()), angle+.33*rand()-.22, depth-1);
				limb(ex, ey, len*.62, angle+(depth%2 ? 1 : -1)*(.48+rand()*.5), depth-1);
			}
			if (depth < 3) {
				for (var j = 0; j < 5; j++) {
					var px = ex+(rand()-.5)*35, py = ey+(rand()-.5)*28;
					if (!j) art.oval(c, px, py, 7, 2.3, s.dark ? '#638793' : '#8ead73', rand()*3);
					else {
						var radius = 3.2+rand()*6.6, tilt = rand()*2, shade = colors[Math.floor(rand()*4)];
						if (j === 1 && depth === 2) {
							var anchor=right?s.w:0;
							s.buds.push({ x:anchor+(right?-1:1)*px*scale,y:py*scale,anchor:anchor,px:(right?-1:1)*px*scale,py:py*scale, angle:tilt, shade:shade });
						} else if(s.month!==3 || j===1) flower(c, px, py, radius*(s.month===3? .48:1), tilt, s.month===5&&j===3?'#8fbd60':shade);
					}
				}
			}
		}
		s.right=layer(485);
		limb(-12, 42, 94, .46, 5); limb(55, 76, 80, 1.15, 4);
		limb(-10, 4, 130, .07, 5);
		right=false; s.left=layer(320); limb(-14, 176, 88, -.34, 4);
	}
	modules.spring = function (api) {
		return art.create(api, {
			season:1,
			day:{sky:['#81bddd','#f7d8df','#ffe9d0'],ridges:['#ad9bbb','#838ba7','#547886'],
				water:['#f7d9de','#83b8be','#4e8495'],bank:['#5c857f','#274e62'],bud:'#ffd3da'},
			night:{sky:['#172045','#654972','#e4a0ab'],ridges:['#624e7f','#444465','#2b395c'],
				water:['#bf86a4','#564d79','#1d3155'],bank:['#2c3457','#101f3e'],bud:'#eb91b2'},
			decorate:blossom,
			draw:function (c, s, dt, pointer) {
				var sway=s.wind*.018+.048*sin((s.t-s.shake)*13)*Math.exp(-2*(s.t-s.shake));
				var size=Math.min(s.w/720,s.scale);
				c.save();c.translate(s.w,0);c.rotate(sway);c.scale(-size,size);
				c.drawImage(s.right,0,0,485,375);c.restore();
				c.save();c.rotate(sway);c.scale(size,size);c.drawImage(s.left,0,0,320,375);c.restore();
				s.buds.forEach(function (bud, i) {
					bud.x=bud.anchor+bud.px*cos(sway)-bud.py*sin(sway);
					bud.y=bud.px*sin(sway)+bud.py*cos(sway);
					var bloom = .5+.5*sin(s.t*.32+i*1.3);
					flower(c, bud.x, bud.y, (3+7*bloom)*Math.min(s.w/720, s.scale), bud.angle, bud.shade);
				});
				art.falling(s, dt, pointer);
				s.particles.forEach(function (p, i) {
					c.save(); c.translate(p.x, p.y); c.rotate(p.rot);
					c.scale(p.size, p.size*(.28+.72*Math.abs(sin(s.t+p.phase))));
					c.fillStyle = ['#fa819bee','#ffc7d9ed','#fff0eaf0'][i%3];
					c.beginPath(); c.moveTo(0, 7); c.bezierCurveTo(-9, -2, -3, -9, 0, -5);
					c.bezierCurveTo(4, -10, 8, 1, 0, 7); c.fill(); c.restore();
				});

			}
		});
	};
})(window);
