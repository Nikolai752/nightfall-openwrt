/*!
 * Nightfall spring — slow sakura petals with gentle drift and swirl.
 */
(function (window) {
	'use strict';
	var modules=window.NFSeasonModules=window.NFSeasonModules||{};
	modules.spring=function(api){
		var petals=[],w=api.width,h=api.height,rnd=api.random,clamp=api.clamp,wind=0;
		var colors=['#ffc1d5','#ffd8e5','#f6a9c5','#fff0f4','#f8b7cc'];
		function seed(p,initial){p.x=rnd(-20,w+20);p.y=initial?rnd(-20,h):rnd(-35,-8);p.vx=rnd(-.18,.18);p.vy=rnd(.22,.62);p.phase=rnd(0,6.28);p.rot=rnd(0,6.28);p.spin=rnd(-.012,.012);p.size=rnd(5,11);p.alpha=rnd(.5,.9);p.color=Math.floor(rnd(0,colors.length));p.life=0;}
		function resize(width,height){w=width;h=height;while(petals.length<Math.max(28,Math.min(58,Math.round(w/24)))){var p={};seed(p,true);petals.push(p);}}
		for(var i=0;i<44;i++){var p={};seed(p,true);petals.push(p);}
		return{resize:resize,update:function(dt,now,animate,pointer){
			if(!animate)return;wind=Math.sin(now*.00022)*.16+Math.sin(now*.00051)*.08;
			for(var i=0;i<petals.length;i++){var p=petals[i];p.phase+=.018*dt;p.rot+=p.spin*dt;p.vx+=(wind+Math.sin(p.phase)*.12-p.vx)*.018*dt;p.vy+=(.42-p.vy)*.006*dt;
				if(pointer.active){var dx=p.x-pointer.x,dy=p.y-pointer.y,dist=Math.sqrt(dx*dx+dy*dy);if(dist<205&&dist>1){var force=(1-dist/205);p.vx+=(dx/dist)*force*.14*dt+(-dy/dist)*force*.055*dt+pointer.vx*.003*force;p.vy+=(dy/dist)*force*.10*dt+(dx/dist)*force*.045*dt+pointer.vy*.002*force;}}
				p.vx=clamp(p.vx,-.85,.85);p.vy=clamp(p.vy,.16,.85);p.x+=p.vx*dt;p.y+=(p.vy+Math.sin(p.phase)*.16)*dt;
				if(p.y>h+35||p.x<-45||p.x>w+45)seed(p,false);
			}},draw:function(ctx){
			var bloom=ctx.createRadialGradient(w*.5,0,2,w*.5,0,Math.min(w,h)*.65);bloom.addColorStop(0,'rgba(255,176,205,.16)');bloom.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=bloom;ctx.fillRect(0,0,w,h*.72);
			for(var i=0;i<petals.length;i++){var p=petals[i];ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot);ctx.scale(p.size/8,p.size/8);ctx.globalAlpha=p.alpha;ctx.fillStyle=colors[p.color];ctx.beginPath();ctx.moveTo(0,-9);ctx.bezierCurveTo(9,-8,10,4,0,10);ctx.bezierCurveTo(-10,4,-9,-8,0,-9);ctx.fill();ctx.restore();}ctx.globalAlpha=1;
		}};
	};
})(window);
