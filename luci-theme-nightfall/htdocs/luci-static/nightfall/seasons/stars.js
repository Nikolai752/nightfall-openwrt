/*!
 * Nightfall Stars Live — subtle twinkle, depth and pointer parallax.
 */
(function (window) {
	'use strict';
	var modules = window.NFSeasonModules = window.NFSeasonModules || {};
	modules.stars = function (api) {
		var w=api.width,h=api.height,rnd=api.random,clamp=api.clamp,stars=[],px=0,py=0;
		function resize(width,height) {
			w=width;h=height;
			var count=clamp(Math.round(w*h/9000),90,220);
			while(stars.length<count) stars.push({x:rnd(0,w),y:rnd(0,h*.82),r:rnd(.45,1.8),depth:rnd(.25,1),phase:rnd(0,6.28),speed:rnd(.006,.018),alpha:rnd(.28,.8)});
			if(stars.length>count) stars.length=count;
		}
		resize(w,h);
		return {
			resize:resize,
			update:function(dt,now,animate,pointer) {
				if(!animate)return;
				if(pointer.active&&(pointer.type==='mouse'||pointer.type==='pen')) {
					px+=(clamp(pointer.x/Math.max(1,w)-.5,-.5,.5)-px)*.012*dt;
					py+=(clamp(pointer.y/Math.max(1,h)-.5,-.5,.5)-py)*.012*dt;
				}else{px*=Math.pow(.995,dt);py*=Math.pow(.995,dt);}
				for(var i=0;i<stars.length;i++){var s=stars[i];s.phase+=s.speed*dt;}
			},
			draw:function(ctx) {
				ctx.save();ctx.globalCompositeOperation='screen';
				for(var i=0;i<stars.length;i++){
					var s=stars[i],tw=.58+.42*(.5+.5*Math.sin(s.phase));
					var x=s.x+px*34*s.depth,y=s.y+py*24*s.depth;
					ctx.globalAlpha=s.alpha*tw;ctx.fillStyle='#eaf3ff';
					ctx.beginPath();ctx.arc(x,y,s.r*(.82+.18*tw),0,Math.PI*2);ctx.fill();
					if(s.r>1.45){ctx.globalAlpha*=.25;ctx.strokeStyle='#d9e8ff';ctx.lineWidth=.6;ctx.beginPath();ctx.moveTo(x-3,y);ctx.lineTo(x+3,y);ctx.moveTo(x,y-3);ctx.lineTo(x,y+3);ctx.stroke();}
				}
				ctx.restore();
			}
		};
	};
})(window);
