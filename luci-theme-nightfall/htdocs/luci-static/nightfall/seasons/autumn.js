/*!
 * Nightfall autumn — bounded falling leaves and persistent ground accumulation.
 */
(function (window) {
	'use strict';
	var modules=window.NFSeasonModules=window.NFSeasonModules||{};
	modules.autumn=function(api){
		var leaves=[],pile=[],w=api.width,h=api.height,rnd=api.random,clamp=api.clamp,wind=0;
		var colors=['#d9480f','#f59f00','#c92a2a','#e67700','#a8431a'];
		function seed(p,initial){p.x=rnd(0,w);p.y=initial?rnd(-10,h):rnd(-35,-8);p.vx=rnd(-.2,.2);p.vy=rnd(.32,.78);p.phase=rnd(0,6.28);p.rot=rnd(0,6.28);p.spin=rnd(-.025,.025);p.size=rnd(6,12);p.alpha=rnd(.58,.94);p.color=Math.floor(rnd(0,colors.length));p.settled=false;}
		function resize(width,height){w=width;h=height;var n=Math.max(36,Math.min(72,Math.round(w/20)));while(leaves.length<n){var p={};seed(p,true);leaves.push(p);}}
		function settle(p){p.settled=true;p.x=clamp(p.x,0,w);p.y=h-rnd(3,12);p.vx=0;p.vy=0;pile.push({x:p.x,y:p.y,rot:p.rot,size:p.size,color:p.color,alpha:p.alpha});if(pile.length>260)pile.shift();}
		for(var i=0;i<54;i++){var p={};seed(p,true);leaves.push(p);}
		return{resize:resize,update:function(dt,now,animate,pointer){
			if(!animate)return;wind=Math.sin(now*.00019)*.18+Math.sin(now*.00043)*.1;
			for(var i=0;i<leaves.length;i++){var p=leaves[i];if(p.settled)continue;p.phase+=.02*dt;p.rot+=p.spin*dt;p.vx+=(wind+Math.sin(p.phase)*.12-p.vx)*.012*dt;p.vy+=(.55-p.vy)*.004*dt;
				if(pointer.active){var dx=p.x-pointer.x,dy=p.y-pointer.y,dist=Math.sqrt(dx*dx+dy*dy);if(dist<235&&dist>1){var f=(1-dist/235);p.vx+=(dx/dist)*f*.19*dt+(-dy/dist)*f*.075*dt+pointer.vx*.004*f;p.vy+=(dy/dist)*f*.13*dt+(dx/dist)*f*.06*dt+pointer.vy*.003*f;}}
				p.vx=clamp(p.vx,-.95,.95);p.vy=clamp(p.vy,.22,.92);p.x+=p.vx*dt;p.y+=p.vy*dt;
				if(p.y>h-8){settle(p);seed(p,false);}
				if(p.x<-35)p.x=w+25;if(p.x>w+35)p.x=-25;
			}},draw:function(ctx){
			var sun=ctx.createRadialGradient(w*.82,h*.16,2,w*.82,h*.16,Math.min(w,h)*.45);sun.addColorStop(0,'rgba(255,183,91,.18)');sun.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=sun;ctx.fillRect(w*.35,0,w*.65,h*.78);
			for(var i=0;i<pile.length;i++)drawLeaf(ctx,pile[i],colors);
			for(var j=0;j<leaves.length;j++)if(!leaves[j].settled)drawLeaf(ctx,leaves[j],colors);ctx.globalAlpha=1;
		}};
		function drawLeaf(ctx,p,colors){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot);ctx.scale(p.size/9,p.size/9);ctx.globalAlpha=p.alpha;ctx.fillStyle=colors[p.color];ctx.beginPath();ctx.moveTo(0,-10);ctx.bezierCurveTo(10,-7,10,6,0,11);ctx.bezierCurveTo(-10,6,-10,-7,0,-10);ctx.fill();ctx.strokeStyle='rgba(65,35,15,.45)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(0,9);ctx.stroke();ctx.restore();}
	};
})(window);
