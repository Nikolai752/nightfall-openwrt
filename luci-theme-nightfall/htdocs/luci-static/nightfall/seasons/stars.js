/*!
 * Nightfall Stars Live — layered starfield, soft nebulae and pointer parallax.
 */
(function (window) {
	'use strict';
	var modules = window.NFSeasonModules = window.NFSeasonModules || {};
	modules.stars = function (api) {
		var w=api.width,h=api.height,rnd=api.random,clamp=api.clamp,stars=[],px=0,py=0;
		function resize(width,height) {
			w=width;h=height;
			/* Keep the sky spacious: the CSS layer supplies nebulae, Canvas supplies stars. */
			var count=clamp(Math.round(w*h/14500),72,150);
			while(stars.length<count) {
				var size=rnd(.35,1.65),roll=rnd(0,1);
				stars.push({
					x:rnd(0,w),y:rnd(0,h),
					r:size,depth:rnd(.2,1),
					phase:rnd(0,6.28),speed:rnd(.004,.014),
					alpha:rnd(.32,.88),
					darkColor:roll>.88?'#b9d8ff':(roll>.68?'#d9d4ff':'#f1f6ff'),
					lightColor:roll>.88?'#496f9d':(roll>.68?'#68749e':'#42536d'),
					glow:roll>.91
				});
			}
			if(stars.length>count) stars.length=count;
		}
		resize(w,h);
		return {
			resize:resize,
			update:function(dt,now,animate,pointer) {
				if(!animate)return;
				if(pointer.active&&(pointer.type==='mouse'||pointer.type==='pen')) {
					px+=(clamp(pointer.x/Math.max(1,w)-.5,-.5,.5)-px)*.009*dt;
					py+=(clamp(pointer.y/Math.max(1,h)-.5,-.5,.5)-py)*.009*dt;
				}else{px*=Math.pow(.995,dt);py*=Math.pow(.995,dt);}
				for(var i=0;i<stars.length;i++){stars[i].phase+=stars[i].speed*dt;}
			},
			draw:function(ctx) {
				ctx.save();
				ctx.globalCompositeOperation='screen';
				for(var i=0;i<stars.length;i++) {
					var s=stars[i],tw=.62+.38*(.5+.5*Math.sin(s.phase));
					var x=s.x+px*30*s.depth,y=s.y+py*22*s.depth;
					ctx.globalAlpha=s.alpha*tw;
					var lightMode=document.documentElement.getAttribute('data-darkmode')!=='true';
					var starColor=lightMode?s.lightColor:s.darkColor;
					ctx.fillStyle=starColor;
					if(s.glow) {
						ctx.shadowColor=starColor;
						ctx.shadowBlur=7+5*tw;
					}
					ctx.beginPath();
					ctx.arc(x,y,s.r*(.82+.18*tw),0,Math.PI*2);
					ctx.fill();
					if(s.glow) {
						ctx.shadowBlur=0;
						ctx.globalAlpha*=.3;
						ctx.strokeStyle=starColor;
						ctx.lineWidth=.55;
						ctx.beginPath();
						ctx.moveTo(x-3.5,y);ctx.lineTo(x+3.5,y);
						ctx.moveTo(x,y-3.5);ctx.lineTo(x,y+3.5);
						ctx.stroke();
					}
				}
				ctx.restore();
			}
		};
	};
})(window);
