/*!
 * Nightfall Sunset and Ocean Live — gentle light shimmer and moving water.
 */
(function (window) {
	'use strict';
	var modules = window.NFSeasonModules = window.NFSeasonModules || {};
	function create(kind, api) {
		var w=api.width,h=api.height,phase=0,px=0,clamp=api.clamp;
		function resize(width,height){w=width;h=height;}
		function update(dt,now,animate,pointer){
			if(animate)phase+=dt*(kind==='sunset'?.004:.006);
			if(pointer.active&&(pointer.type==='mouse'||pointer.type==='pen'))px+=(clamp(pointer.x/Math.max(1,w)-.5,-.5,.5)-px)*.012*dt;
			else px*=Math.pow(.994,dt);
		}
		function draw(ctx){
			ctx.save();ctx.globalCompositeOperation='screen';
			if(kind==='sunset'){
				var horizon=h*.56, glow=ctx.createRadialGradient(w*.5+px*w*.04,horizon,2,w*.5+px*w*.04,horizon,Math.min(w,h)*.42);
				glow.addColorStop(0,'rgba(255,218,156,.10)');glow.addColorStop(1,'rgba(255,190,130,0)');
				ctx.fillStyle=glow;ctx.fillRect(0,horizon-h*.35,w,h*.7);
				for(var i=0;i<15;i++){var y=horizon+18+i*5+Math.sin(phase*1.7+i*.8)*3,x=w*.5+Math.sin(phase*.7+i)*w*.025;
					ctx.globalAlpha=.07+(i%4)*.012;ctx.strokeStyle='#ffe5b5';ctx.lineWidth=1+(i%3)*.35;ctx.beginPath();ctx.moveTo(x-w*(.035+i*.002),y);ctx.lineTo(x+w*(.035+i*.002),y+Math.sin(phase+i)*1.5);ctx.stroke();}
			}else{
				for(var layer=0;layer<4;layer++){
					var base=h*(.58+layer*.105),amp=h*(.006+layer*.002),drift=phase*(layer%2?-.8:1)+layer*1.7;
					ctx.globalAlpha=.045+layer*.012;ctx.strokeStyle=layer%2?'#a7edff':'#d7f8ff';ctx.lineWidth=1+layer*.45;
					ctx.beginPath();
					for(var x=0;x<=w+12;x+=Math.max(18,w/28)){var n=x/Math.max(1,w),y=base+Math.sin(n*8+drift)*amp+Math.sin(n*17-drift*.7)*amp*.3+px*h*.006;if(x===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}
					ctx.stroke();
				}
			}
			ctx.restore();
		}
		return {resize:resize,update:update,draw:draw};
	}
	modules.sunset=function(api){return create('sunset',api);};
	modules.ocean=function(api){return create('ocean',api);};
})(window);
