/*!
 * Nightfall summer — a full layered woodland clearing with warm sunlight and fireflies.
 */
(function (window) {
	'use strict';
	var modules=window.NFSeasonModules=window.NFSeasonModules||{};
	modules.summer=function(api){
		var w=api.width,h=api.height,flies=[],trees=[],rnd=api.random;
		function resize(width,height){w=width;h=height;trees=[];for(var i=0;i<Math.max(18,Math.round(w/48));i++)trees.push({x:(i/(Math.max(18,Math.round(w/48))-1))*w+rnd(-18,18),s:rnd(.55,1.35),layer:i%3});}
		for(var i=0;i<34;i++)flies.push({x:rnd(0,w),y:rnd(h*.25,h*.88),phase:rnd(0,6.28),speed:rnd(.12,.42),r:rnd(1.4,3.2),tw:rnd(.7,1.8)});
		function hill(ctx,y,color,amp,phase){ctx.beginPath();ctx.moveTo(0,h);for(var x=0;x<=w+20;x+=20){var yy=y+Math.sin(x*.006+phase)*amp+Math.sin(x*.014+phase*2)*amp*.3;ctx.lineTo(x,yy);}ctx.lineTo(w,h);ctx.closePath();ctx.fillStyle=color;ctx.fill();}
		function conifer(ctx,x,base,s,color){ctx.save();ctx.translate(x,base);ctx.scale(s,s);ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,-116);ctx.lineTo(-35,-58);ctx.lineTo(-18,-60);ctx.lineTo(-48,-17);ctx.lineTo(-25,-20);ctx.lineTo(-57,0);ctx.lineTo(57,0);ctx.lineTo(25,-20);ctx.lineTo(48,-17);ctx.lineTo(18,-60);ctx.lineTo(35,-58);ctx.closePath();ctx.fill();ctx.fillStyle='#5c4935';ctx.fillRect(-3,-2,6,13);ctx.restore();}
		function draw(ctx,now){
			var sky=ctx.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#83c8e8');sky.addColorStop(.48,'#d7e8d2');sky.addColorStop(.78,'#f3c28e');sky.addColorStop(1,'#78945d');ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
			var sx=w*.76,sy=h*.2,sun=ctx.createRadialGradient(sx,sy,4,sx,sy,Math.min(w,h)*.34);sun.addColorStop(0,'rgba(255,250,205,.95)');sun.addColorStop(.18,'rgba(255,225,151,.55)');sun.addColorStop(1,'rgba(255,210,145,0)');ctx.fillStyle=sun;ctx.fillRect(sx-Math.min(w,h)*.36,0,Math.min(w,h)*.72,Math.min(w,h)*.72);
			ctx.save();ctx.globalAlpha=.12;ctx.strokeStyle='#fff4c4';ctx.lineWidth=2;for(var ray=-4;ray<=4;ray++){ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(sx+ray*w*.16,h*.82);ctx.stroke();}ctx.restore();
			hill(ctx,h*.48,'#9bb88c',h*.035,.4);hill(ctx,h*.57,'#668b62',h*.045,1.7);hill(ctx,h*.68,'#416c4d',h*.04,2.4);
			for(var i=0;i<trees.length;i++){var t=trees[i],base=h*(t.layer===0?.68:t.layer===1?.79:.9),scale=t.s*(t.layer===0?.68:t.layer===1?.88:1);conifer(ctx,t.x,base,scale,t.layer===0?'#456e58':t.layer===1?'#28563e':'#173e30');}
			var meadow=ctx.createLinearGradient(0,h*.68,0,h);meadow.addColorStop(0,'#6f995d');meadow.addColorStop(1,'#244b35');ctx.fillStyle=meadow;ctx.beginPath();ctx.moveTo(0,h*.72);ctx.quadraticCurveTo(w*.5,h*.62,w,h*.73);ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.closePath();ctx.fill();
			ctx.save();ctx.strokeStyle='rgba(192,218,133,.7)';ctx.lineWidth=1.2;for(var g=0;g<Math.round(w/9);g++){var gx=(g*37.7)%w,gy=h*.76+(g%9)*h*.025;ctx.beginPath();ctx.moveTo(gx,gy+12);ctx.quadraticCurveTo(gx-4,gy+3,gx-2,gy-5);ctx.moveTo(gx,gy+12);ctx.quadraticCurveTo(gx+4,gy+4,gx+6,gy-3);ctx.stroke();}ctx.restore();
			/* A soft vignette adds depth without turning the whole scene into a blur. */
			var vignette=ctx.createRadialGradient(w*.5,h*.48,Math.min(w,h)*.18,w*.5,h*.48,Math.max(w,h)*.78);vignette.addColorStop(.55,'rgba(14,42,27,0)');vignette.addColorStop(1,'rgba(10,31,24,.25)');ctx.fillStyle=vignette;ctx.fillRect(0,0,w,h);
		}
		resize(w,h);
		return{resize:resize,update:function(dt,now,animate,pointer){if(!animate)return;for(var i=0;i<flies.length;i++){var p=flies[i];p.phase+=.012*dt;p.x+=Math.cos(p.phase)*p.speed*dt;p.y+=Math.sin(p.phase*.8)*p.speed*.65*dt;if(pointer.active){var dx=pointer.x-p.x,dy=pointer.y-p.y,d=Math.sqrt(dx*dx+dy*dy);if(d<130&&d>1){p.x-=dx/d*.35*dt;p.y-=dy/d*.35*dt;}}if(p.x<0)p.x=w;if(p.x>w)p.x=0;if(p.y<h*.2)p.y=h*.86;if(p.y>h*.92)p.y=h*.25;}},draw:function(ctx,width,height,now){draw(ctx,now);for(var i=0;i<flies.length;i++){var p=flies[i],a=.25+.7*Math.pow(Math.sin(now*.001*p.tw+p.phase)*.5+.5,2),glow=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,p.r*4);glow.addColorStop(0,'rgba(255,235,143,'+(a*.65)+')');glow.addColorStop(.35,'rgba(255,214,105,'+(a*.25)+')');glow.addColorStop(1,'rgba(255,214,105,0)');ctx.fillStyle=glow;ctx.beginPath();ctx.arc(p.x,p.y,p.r*4,0,Math.PI*2);ctx.fill();ctx.fillStyle='rgba(255,248,190,'+a+')';ctx.beginPath();ctx.arc(p.x,p.y,p.r*.65,0,Math.PI*2);ctx.fill();}}};
	};
})(window);
