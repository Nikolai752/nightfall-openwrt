/*! Nightfall • sunbeams, drifting cumulus, fireflies at the water's edge. */
(function (window, document) {
	'use strict';
	var modules = window.NFSeasonModules = window.NFSeasonModules || {};
	var art = window.NFScenery, sin = Math.sin;
	function cloudSprite(dark) {
		var cloud = document.createElement('canvas');
		cloud.width = 360; cloud.height = 112;
		var c = cloud.getContext('2d');
		var shade = art.wash(c, 8, 103, dark ? ['#8499b4','#354767','#273b5b00'] :
			['#fffff9','#fff9ed','#fff4ed00']);
		c.beginPath();
		for (var i = 0; i < 29; i++) {
			var x = 26+i*11, r = (12+32*sin(i*Math.PI/28))*(.84+.16*sin(i*1.5));
			var y = 81-r*.72+sin(i*.67)*5;
			c.moveTo(x+r*1.37, y); c.ellipse(x, y, r*1.37, r, 0, 0, Math.PI*2);
		}
		c.fillStyle = shade; c.fill();
		return cloud;
	}
	function rays(c, s) {
		c.save(); c.translate(s.sun, s.sunY);
		c.globalAlpha = .15+.04*sin(s.t*.43);
		var length = s.h*.52;
		for (var i = 0; i < 8; i++) {
			c.save(); c.rotate(-.63+i*.27+.025*sin(i+s.t*.21));
			c.fillStyle = art.wash(c, 0, length, ['#ffffed','#fff6bd88','#ffedb000']);
			c.beginPath(); c.moveTo(-2, 0); c.lineTo(-length*(i%2 ? .11 : .04), length);
			c.lineTo(length*.045, length); c.lineTo(2, 0); c.fill(); c.restore();
		}
		c.restore();
	}
	modules.summer = function (api) {
		var cloud, firefly = document.createElement('canvas');
		firefly.width = firefly.height = 48;
		var g = firefly.getContext('2d');
		art.halo(g, 24, 24, 24, '#cefb6460'); art.halo(g, 24, 24, 10, '#f2ff91de');
		art.oval(g, 24, 24, 2.8, 2.8, '#fffedf');
        // A single, occasional daylight flight independent of the click gesture.
        // Scene time already pauses when hidden or reduced motion is requested.
        var idleFlight=null,nextIdle=null;
        function resetIdle(){idleFlight=null;nextIdle=null;}
        function visibility(){if(document.hidden)resetIdle();}
        document.addEventListener('visibilitychange',visibility);
        function drawIdle(c,s){
            if(document.hidden||s.dark||!s.animate||!s.animals||api.root.getAttribute('data-nf-world-animals')==='off'){
                resetIdle();return;
            }
            if(nextIdle===null)nextIdle=s.t+6+Math.random()*7;
            if(idleFlight&&s.t-idleFlight.t>=idleFlight.life){
                idleFlight=null;nextIdle=s.t+14+Math.random()*18;
            }
            if(!idleFlight&&s.t>=nextIdle){
                var side=Math.random()<.5?0:1;
                idleFlight={t:s.t,life:5+Math.random()*2,side:side,
                    anchor:side?.06+Math.random()*.09:.18+Math.random()*.11,
                    phase:Math.random()*Math.PI*2,color:Math.floor(Math.random()*2)};
            }
            if(!idleFlight)return;
            var f=idleFlight,age=s.t-f.t,k=s.scale;
            c.save();c.globalAlpha=Math.min(1,age/.45,(f.life-age)/.8);
            for(var i=0;i<(s.lite?1:2);i++){
                var phase=f.phase+age*(1.15+i*.19)+i*1.9;
                var local=api.clamp(f.anchor*s.w+k*(18*Math.sin(phase)+i*12),14,s.w*(f.side?.24:.36));
                var x=f.side?s.w-local:local;
                var y=api.clamp(art.foregroundGround(s,f.side,local)-k*(18+10*i+8*Math.sin(phase*1.8)),12,s.h-12);
                art.butterfly(c,x,y,s.t,i+f.color,k*.96,.17+.16*Math.sin(phase*.7));
            }
            c.restore();
        }
        var scene=art.create(api, {
			season:2,
			day:{sky:['#378dcc','#92dcf2','#fff1ac'],ridges:['#6daba8','#36867b','#236358'],
				water:['#d9efdf','#5cbebb','#157892'],bank:['#5c9547','#174e39'],bud:'#ffe578'},
			night:{sky:['#091734','#12406a','#66adab'],ridges:['#285377','#1c4560','#123547'],
				water:['#5496ab','#124a68','#082742'],bank:['#113842','#061c2b'],bud:'#88a74b'},
			decorate:function (c, s) { cloud = cloudSprite(s.dark); },
			draw:function (c, s, dt, pointer) {
				if (!s.dark && s.cover<.52) rays(c, s);
				var shade=0;
				c.globalAlpha = s.dark ? .36 : .74;
				for (var i = 0; i < (s.lite ? 3 : 6); i++) {
					var width = (190+i%3*74)*s.scale, span = s.w+width;
					var x = ((i*.381+.27)*span+s.t*(4+i*.9))%span-width;
					var yCloud=s.h*(.02+(i*7%5)*.064);
					c.drawImage(cloud, x, yCloud, width, width*.31);
					if(!s.dark)shade=Math.max(shade,1-Math.hypot((x+width*.5-s.sun)/(width*.54),(yCloud+width*.18-s.sunY)/(width*.24)));
				}
				if(shade>0){c.globalAlpha=.22*shade;c.fillStyle='#192e4e';c.fillRect(0,0,s.w,s.h);}
				if(!s.animals||!s.interact||!s.animate||api.root.getAttribute('data-nf-world-interact')==='off'||api.root.getAttribute('data-nf-world-animals')==='off')s.land=null;
				if(!s.animals||api.root.getAttribute('data-nf-world-animals')==='off'){resetIdle();return;}
				s.particles.forEach(function (p,i) {
					var t = p.phase+s.t*p.speed;
					var y = s.h*.32+p.y*.63+9*sin(t);
					var touching=s.t-s.touch.t<.55;
					var dx=p.x-(touching?s.touch.x:pointer.x), dy=y-(touching?s.touch.y:pointer.y);
					if((touching||pointer.active)&&dx*dx+dy*dy<32400){
						var force=touching||pointer.down||s.speed>350?3.5:-.68;
						p.x+=dx*dt*force;p.y+=dy*dt*force;
					}else{
						var group=i%3, focus=s.w*(.50+.32*sin(s.t*.11+group*2));
						p.x+=dt*((focus-p.x)*.13+21*sin(t*.71));
						p.y+=dt*((s.h*(.15+.28*group)-p.y)*.14+12*sin(t*.89));
					}
					p.x=(p.x+s.w)%s.w;p.y=api.clamp(p.y,0,s.h);
					var size = p.size*(s.dark ? 34 : 24)*s.scale;
					c.globalAlpha = (.2+.8*Math.pow(.5+.5*sin(t*2.7), 2))*(s.dark ? 1 : .86);
					c.drawImage(firefly, p.x-size/2, y-size/2, size, size);
				});
				drawIdle(c,s);
				// One temporary land gesture at a time; no extra timer or animation loop.
				var land=s.land,age=land?s.t-land.t:0;
				if(land&&(age>=4.5||land.dark!==s.dark)){s.land=null;land=null;}
				if(land){
					c.save();c.globalAlpha=Math.min(1,age/.22,(4.5-age)/.75);
					var fly=1-Math.exp(-age*2.7),k=s.scale;
					for(i=0;i<(s.dark?(s.lite?4:7):(s.lite?2:3));i++){
						var phase=age*(s.dark?2.1:3.2)+i*2.4;
						var px=api.clamp(land.x+fly*k*(Math.cos(phase)*(s.dark?25:32)+(i%3-1)*15),12,s.w-12);
						var py=api.clamp(land.y-fly*k*(15+i%3*13+age*7+Math.sin(phase)*11),12,s.h-12);
						if(s.dark){var size=(26+7*Math.sin(phase))*k;c.drawImage(firefly,px-size/2,py-size/2,size,size);}
						else art.butterfly(c,px,py,s.t,i,k*1.12,0);
					}
					c.restore();
				}
			}
		});
        var destroy=scene.destroy;scene.destroy=function(){resetIdle();document.removeEventListener('visibilitychange',visibility);if(destroy)destroy.call(scene);};
        return scene;
	};
})(window, document);
