/*!
 * Nightfall Stars Live — twinkle, depth, constellation lines and pointer parallax.
 */
(function (window) {
	'use strict';
	var modules = window.NFSeasonModules = window.NFSeasonModules || {};
	modules.stars = function (api) {
		var w=api.width,h=api.height,rnd=api.random,clamp=api.clamp,stars=[],px=0,py=0;
		/* Normalized star maps: Ursa Major, Cassiopeia, Orion, Cygnus and Lyra. */
		var patterns=[
			{name:'Ursa Major',box:[.08,.14,.15,.20],points:[[0,.55],[.23,.38],[.43,.48],[.63,.18],[.79,.10],[.88,.42],[.67,.66]],edges:[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,2]]},
			{name:'Cassiopeia',box:[.78,.10,.13,.16],points:[[0,.38],[.24,.68],[.49,.18],[.73,.63],[1,.30]],edges:[[0,1],[1,2],[2,3],[3,4]]},
			{name:'Orion',box:[.42,.70,.14,.20],points:[[.12,.10],[.78,.08],[.38,.38],[.50,.40],[.63,.42],[.25,.78],[.78,.82]],edges:[[0,2],[2,3],[3,4],[4,1],[2,5],[4,6]]},
			{name:'Cygnus',box:[.82,.64,.12,.21],points:[[.50,0],[.50,.28],[.12,.50],[.88,.50],[.50,.72],[.50,1]],edges:[[0,1],[1,2],[1,3],[1,4],[4,5]]},
			{name:'Lyra',box:[.18,.68,.09,.15],points:[[.50,0],[.15,.42],[.85,.42],[.50,.70],[.50,1]],edges:[[0,1],[0,2],[1,3],[2,3],[3,4]]}
		];
		var figures=[];
		function layoutFigures(){
			figures=[];
			var unit=Math.min(w,h);
			for(var p=0;p<patterns.length;p++){
				var def=patterns[p],bx=def.box[0]*w,by=def.box[1]*h,bw=def.box[2]*w,bh=def.box[3]*h;
				var pts=[];
				for(var j=0;j<def.points.length;j++){
					var q=def.points[j];
					pts.push({x:bx+q[0]*bw+(rnd(0,1)-.5)*unit*.009,y:by+q[1]*bh+(rnd(0,1)-.5)*unit*.009,phase:rnd(0,6.28),speed:rnd(.004,.012)});
				}
				figures.push({points:pts,edges:def.edges});
			}
		}
		function resize(width,height) {
			w=width;h=height;
			var count=clamp(Math.round(w*h/9000),90,220);
			while(stars.length<count) stars.push({x:rnd(0,w),y:rnd(0,h*.82),r:rnd(.45,1.8),depth:rnd(.25,1),phase:rnd(0,6.28),speed:rnd(.006,.018),alpha:rnd(.28,.8)});
			if(stars.length>count) stars.length=count;
			layoutFigures();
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
				for(var i=0;i<stars.length;i++){stars[i].phase+=stars[i].speed*dt;}
				for(var f=0;f<figures.length;f++)for(var k=0;k<figures[f].points.length;k++)figures[f].points[k].phase+=figures[f].points[k].speed*dt;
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
				/* Draw constellation guides first, then brighter anchor stars. */
				for(var a=0;a<figures.length;a++){
					var fig=figures[a];
					ctx.beginPath();
					for(var e=0;e<fig.edges.length;e++){
						var p1=fig.points[fig.edges[e][0]],p2=fig.points[fig.edges[e][1]];
						var x1=p1.x+px*42,y1=p1.y+py*30,x2=p2.x+px*42,y2=p2.y+py*30;
						ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);
					}
					ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.shadowColor='#78bfff';ctx.shadowBlur=7;ctx.strokeStyle='#b9dcff';ctx.globalAlpha=.72;ctx.lineWidth=1.15;ctx.stroke();ctx.shadowBlur=0;ctx.strokeStyle='#e7f4ff';ctx.globalAlpha=.58;ctx.lineWidth=.65;ctx.stroke();ctx.restore();
					for(var n=0;n<fig.points.length;n++){
						var star=fig.points[n],tw=.82+.18*(.5+.5*Math.sin(star.phase));
						var sx=star.x+px*42,sy=star.y+py*30;
						ctx.save();ctx.globalAlpha=.38;ctx.fillStyle='#80bfff';ctx.shadowColor='#65b5ff';ctx.shadowBlur=9;ctx.beginPath();ctx.arc(sx,sy,5.5,0,Math.PI*2);ctx.fill();ctx.restore();
						ctx.globalAlpha=.94*tw;ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(sx,sy,2.1+tw*.35,0,Math.PI*2);ctx.fill();
						ctx.save();ctx.globalAlpha=.48*tw;ctx.strokeStyle='#e8f5ff';ctx.shadowColor='#ffffff';ctx.shadowBlur=4;ctx.lineWidth=.65;ctx.beginPath();ctx.moveTo(sx-3.5,sy);ctx.lineTo(sx+3.5,sy);ctx.moveTo(sx,sy-3.5);ctx.lineTo(sx,sy+3.5);ctx.stroke();ctx.restore();
					}
				}
				ctx.restore();
			}
		};
	};
})(window);
