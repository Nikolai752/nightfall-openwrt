/*!
 * Nightfall winter — falling snow, drifts, snowballs and snowmen.
 * Press on snow to scoop a ball, roll it to grow, drop or throw it, stack balls into a snowman.
 */
(function (window, document) {
	'use strict';
	var register = window.NFSeasonModules = window.NFSeasonModules || {};
	register.winter = function (api) {
		var loginPage = document.body.classList.contains('nf-blank');
		var canvas = document.getElementById('nf-snow-canvas');
		var loginStyle = canvas && document.body.classList.contains('nf-blank') && canvas.style;
		var oldZ = loginStyle && loginStyle.zIndex, priority = loginStyle && loginStyle.getPropertyPriority('z-index');
		if (loginStyle) loginStyle.setProperty('z-index', '10060', 'important');
		var CELL = 6, MAX_R = 36, MAX_BALLS = 24, TAU = Math.PI * 2;
		// LuCI uses a header with a ul on desktop and a separate sheet on phones.
		function navigation(ev) {
			return ev.target && ev.target.closest && ev.target.closest('body > header, #topmenu, #modemenu, #tabmenu, #nf-tabbar, #nf-sheet, nav, [role="navigation"], [role="menu"]');
		}
		var INTERACTIVE = 'dialog,.nf-world,.nfw-dlg,a,button,input,select,textarea,label,summary,[role=button],[contenteditable=true]';
		// Foreground snow is decorative: clicks on the content underneath stay native.
		var FLOOR_COVER = '.cbi-section,[data-nf-card],.nf-tile,.nfm-card,.cbi-page-actions,table,.table,[role=table],[role=grid],footer';
		function floorExposed(el) {return loginPage||!el||!el.closest||!el.closest(FLOOR_COVER);}
		var w = api.width, flakes = [], dust = [], balls = [], held = null, mx = 0, my = 0, ox = 0, oy = 0;
		var layer = document.getElementById('nf-snow-canvas');
		var lock = document.createElement('style');
		lock.textContent = 'html.nf-rolling,html.nf-rolling *{-webkit-user-select:none!important;user-select:none!important;-webkit-user-drag:none!important;-webkit-touch-callout:none!important;cursor:grabbing!important}';
		lock.textContent += "html[data-darkmode=\"true\"][data-nf-bg=\"snow\"] body:not(.nf-blank),html[data-darkmode=\"true\"][data-nf-login-season=\"winter\"] body.nf-blank{background:var(--wb6-sky,radial-gradient(ellipse at 10% 110%,#13506a,transparent 58%),radial-gradient(ellipse at 94% -20%,#2a3768,transparent 58%),#081124)!important;background-attachment:fixed!important;isolation:isolate}";
        document.head.appendChild(lock);
		// Snow is one continuous foreground scene, but the canvas never receives input.
		lock.textContent += 'html[data-nf-bg="snow"] body.nf-app > #nf-snow-canvas{z-index:799!important;pointer-events:none!important}@media(min-width:900px){html[data-nf-bg="snow"][data-nf-nav="mini"] body.nf-app > header #topmenu > li > a{filter:drop-shadow(0 1px 2px #081628aa)}}';
        // Keep native idle/hover surfaces; use only a fine contrast shadow on
        // desktop winter icons/text above pale foreground snow.
        var winterDark='html[data-darkmode="true"][data-nf-bg="snow"] body.nf-app';
        lock.textContent+=winterDark+' > footer > span{background-color:rgba(13,27,48,.84);color:#e5edf8;border-radius:var(--nf-radius-sm,8px);padding:4px 8px}'+winterDark+' > footer > span a{color:inherit}@media(min-width:900px){'+winterDark+' > header :is(.nf-navbtn,.nf-pers){filter:drop-shadow(0 1px 2px #0e223ad0)}'+winterDark+' > header :is(.nf-navbtn,.nf-pers)[data-nf-snow-ink]{color:#223951;filter:drop-shadow(0 1px 1px #ffffff90)}}@media(max-width:899px){'+winterDark+' #nf-tabbar{background-color:rgba(13,27,48,.84)}}';
		function clearSelection() {
			if (!held) return;
			var sel = window.getSelection();
			if (sel && !sel.isCollapsed) sel.removeAllRanges();
		}
		// На узких плитках нажатие часто попадает в промежуток между сугробами.
		function guardTile(ev) {
			if (navigation(ev)) return;
			if (held) { preventSelection(ev); return; }
			if (ev.button || ev.altKey || ev.shiftKey || !playable() || api.root.hasAttribute('data-nf-edit')) return;
			var el = ev.target;
			if (el.closest && el.closest('#maincontent .nf-tile') && !el.closest(INTERACTIVE + ',[role=link],[draggable=true],[contenteditable]') && hit(ev,ev.clientX,ev.clientY))
				ev.preventDefault();
		}
		function preventSelection(ev) {
			if (!held || navigation(ev)) return;
			if (ev.cancelable) ev.preventDefault();
			ev.stopImmediatePropagation();
		}
		function unlock() {
			api.root.classList.remove('nf-rolling');
			if (layer && owner != null && layer.hasPointerCapture && layer.hasPointerCapture(owner)) {
				try { layer.releasePointerCapture(owner); } catch (ignore) {}
			}
		}
		var cursorOver=false,cursorMagic=0;
        var plantedFirs=[],firTap=null,firPress=null,rollingTrail=[];
        var owner = null, previous = false, releaseX, releaseY, movedAt = 0;
		var slides = [], cards = [], flakeCovers = [], surfaces = [], cache = new WeakMap(), ledgeAge = 999, cursorSet = false, swallowClick = 0, lastPile = -1;
		var floor = { cur: [], cap: [], base: [], seed: [], x: 0, y: 0, w: 0, on: true };
		var lastScroll = -1, lastGrowthNow = null;
		var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
		var rnd = api.random, clamp = api.clamp;

		function viewH() { return window.innerHeight || api.height; }
		function still() {
			return api.root.getAttribute('data-nf-motion') === 'off' ||
				(reduced && reduced.matches);
		}
		function playable() { return api.settings().interaction && !still(); }

		/* Форма сугроба: внизу выше по краям, на карточке — два бугра и почти пусто посередине. */
		function shape(s, pile) {
			var page = !document.body.classList.contains('nf-blank'), n = Math.ceil(s.w / CELL) + 1, k = pile / 150, small = w <= 767 ? .5 : 1, cap = new Array(n), i, u, v;
			// Keep ordinary and default (150%) drifts intact. The upper range gives
			// the foreground bank a visible deeper bed, not taller card ledges.
			var high=page&&s===floor?clamp(((s.requestedPile==null?pile:s.requestedPile)-150)/50,0,1):0;
			high=high*high*(3-2*high);
			var deepLimit=viewH()*.22;
			for (i = 0; i < n; i++) {
				u = Math.min(1, i * CELL / Math.max(1, s.w));
				if (s === floor) {
					v = 26 + 54 * Math.pow(Math.abs(2 * u - 1), 1.6) + 7 * Math.sin(u * 17) + 4 * Math.sin(u * 41 + 2);
				} else {
					v = 5 + 30 * Math.exp(-Math.pow((u - .11) / .1, 2)) + 40 * Math.exp(-Math.pow((u - .86) / .11, 2)) + 2 * Math.sin(u * 37);
					v *= Math.min(1, Math.sqrt(Math.min(u, 1 - u) * 22));
				}
				if (page) {
					/* на рабочих страницах сугробы ниже, а слева над карточкой виден её заголовок */
					v *= s === floor ? .46 : .55;
					if (s !== floor) {
						var peak = s.tile ? 6 : 14;
						v = (3.4 + 1.15 * Math.sin(s.phase + 17 * u) + .55 * Math.cos(34 * u + s.phase) + peak * Math.exp(-Math.pow((u - s.peak) / .16, 2)) +
							peak * .5 * Math.exp(-Math.pow((u - (1 - s.peak)) / .12, 2))) *
							Math.min(1, Math.sqrt(Math.min(u, 1 - u) * 22));
					}
				}
				if (!page) {
					if(s===floor)v*=clamp(viewH()/670,1,1.55);
					else {
						// A wide login shares the same snow thickness as a normal
						// form. A wider surface must not turn its cap into mountains.
						var edge=Math.min(1,Math.min(u,1-u)*s.w/32);
						v*=clamp(s.w/320,1,1.12)*edge*edge*(3-2*edge);
					}
				}
				var depth=Math.max(0,v*k*small);
				if(high)depth=Math.min(Math.max(depth,deepLimit),depth+high*((small<1?30:32)+depth*(small<1?2.60:1.50)));
				cap[i]=depth;
			}
			if(s.login)fitLoginCap(s,cap);
			return cap;
		}
		function fitLoginCap(s,depths) {
			if(!depths.length)return;
			depths[0]=depths[depths.length-1]=0;
			var peak=Math.max.apply(Math,depths);
			// Scale the whole silhouette to the available space above a short
			// or scrolled form, instead of cutting the peak off at the viewport.
			if(peak>s.loginHeadroom){
				var scale=s.loginHeadroom/peak;
				for(var i=1;i<depths.length-1;i++)depths[i]*=scale;
			}
		}
		// Floor depth is a physical field, not a fraction of the configured cap.
		// Keep dug tracks and deposited mounds when cap/viewport changes; only
		// interpolate on a cell-count change. Card ledges retain their old model.
		function sampleDepth(a,i,n) {
			if(a.length===n)return a[i];
			var f=i*Math.max(0,a.length-1)/Math.max(1,n-1),j=Math.floor(f),k=Math.min(a.length-1,j+1);
			return (a[j]||0)*(1-f+j)+(a[k]||0)*(f-j);
		}
		function rebuild(s, pile) {
			var old = s.cur, caps = s.cap, n;
			s.cap = shape(s, pile); n = s.cap.length;
			if(s===floor){
				var peak=Math.max(1,s.cap.reduce(function(m,c){return Math.max(m,c);},0)),base=s.base;
				s.seed=s.cap.map(function(c){return Math.min(c*.33,2+5*c/peak);});
				s.cur=old.length?s.cap.map(function(c,i){return sampleDepth(old,i,n);}):s.seed.slice();
				s.base=base.length?s.cap.map(function(c,i){return sampleDepth(base,i,n);}):s.seed.slice();
				return;
			}
			s.cur = s.cap.map(function (c, i) {
				var j = Math.round(i * (old.length - 1) / (n - 1));
				return caps[j] ? c * clamp(old[j] / caps[j], 0, 1) : c;
			});
		}
		// The physics dt is deliberately capped in season-core. Deposition instead
		// follows the existing RAF clock for ordinary frame gaps (including 20fps),
		// without catching up after a hidden/suspended tab or reduced motion.
		function snowGrowthStep(dt,now,animate) {
			if(!animate||still()){lastGrowthNow=null;return 0;}
			var gap=lastGrowthNow!==null&&Number.isFinite(now)?now-lastGrowthNow:0;
			lastGrowthNow=Number.isFinite(now)?now:null;
			return gap>0&&gap<=180?gap*60/1000:clamp(dt,0,2.5);
		}
		// Natural snowfall grows from a thin seed to the chosen profile using
		// elapsed scene time. A separate baseline lets a lower setting melt its
		// own layer without ever clamping away an interactive mound above it.
		function growFloor(dt,density) {
			if(!floor.cur.length||dt<=0||still())return;
			var pile=floor.requestedPile==null?150:floor.requestedPile;
			var seconds=pile<=100?12+pile*.18:30+(pile-100)*.65;
			var intensity=clamp(density,0,100)/55,elapsed=dt/60,heal=.72*elapsed*intensity;
			for(var i=0;i<floor.cur.length;i++){
				var b=floor.base[i],c=floor.cap[i],actual=floor.cur[i];
				if(b>c){
					var melt=Math.min(b-c,2.4*elapsed);floor.base[i]=b-melt;
					floor.cur[i]=Math.max(0,actual-melt);continue;
				}
				if(!intensity)continue;
				var add=Math.min(c-b,(c-floor.seed[i])*elapsed*intensity/seconds);
				floor.base[i]=b+add;
				if(actual<c)actual=Math.min(c,actual+add);
				if(actual<floor.base[i])actual=Math.min(floor.base[i],actual+heal);
				floor.cur[i]=actual;
			}
		}
		function height(s, x) {
			var f = clamp((x - s.x) / CELL, 0, s.cur.length - 1);
			if(s.profile){
				var offset=clamp(x-s.x,0,s.w),last=s.cur.length-1,tail=(last-1)*CELL;
				if(offset<=0||offset>=s.w)return 0;
				// The final cell may be shorter than CELL; its endpoint is
				// the corner of the actual supported ledge, not one cell later.
				if(offset>=tail&&s.w>tail)f=last-1+(offset-tail)/(s.w-tail);
			}
			var i = Math.floor(f), j = Math.min(i + 1, s.cur.length - 1);
			return (s.cur[i] || 0) * (1 - (f - i)) + (s.cur[j] || 0) * (f - i);
		}
		function inside(s, x) { return s.on && x >= s.x && x <= s.x + s.w; }
		/* Non-rectangular Overview tiles supply the same polygon used by the CSS
		 * clip. Sample its upper envelope once per ledge scan, not per flake.
		 * Ordinary cards and the floor retain the exact former straight ledge. */
		function baseY(s,x) {
			if(!s.profile)return s.y;
			var f=clamp((x-s.x)/s.profile.step,0,s.profile.y.length-1),i=Math.floor(f),j=Math.min(i+1,s.profile.y.length-1);
			return s.y+s.profile.y[i]*(1-f+i)+s.profile.y[j]*(f-i);
		}
		function top(s, x) { return baseY(s,x) - height(s, x); }
		function contourLedge(el,r) {
			var c=el.nfContour;
			if(!c||typeof c.top!=='function'||Math.abs(c.width-r.width)>1||Math.abs(c.height-r.height)>1)return null;
			if(c.snowLedge)return Object.assign({x:r.left+c.snowLedge.offset},c.snowLedge);
			var left=4,right=r.width-4,first=null,last=null,i,u,y;
			// The near-vertical side of a shape cannot support a cap. Keep the
			// upper crown, with the old tapered edge-depth formula at its ends.
			for(i=left;i<=right;i+=1){y=c.top(i/r.width);if(y!==null&&y<=.38){if(first===null)first=i;last=i;}}
			if(first===null||last-first<24)return null;
			var span=last-first,n=Math.ceil(span/2)+1,step=span/(n-1),ys=[];
			for(i=0;i<n;i++){u=(first+i*step)/r.width;y=c.top(u);ys.push(clamp(y===null?.38:y,0,1)*r.height);}
			c.snowLedge={offset:first,w:span,step:step,y:ys,key:c.shape+':'+r.width.toFixed(2)+':'+r.height.toFixed(2)+':'+first+':'+last};
			return Object.assign({x:r.left+first},c.snowLedge);
		}

		// Ordinary LuCI cards and the login form have rounded corners.
		// Resolve their actual top radii, rather than drawing a rectangular
		// snow strip over unsupported space. Custom polygon tiles still use
		// their established contourLedge without any change to their shape.
		function roundedLedge(el,r,login,previous) {
			var style=window.getComputedStyle(el);
			function radius(value){
				var pair=value.split(/\s+/),x=pair[0],y=pair[1]||x;
				function px(v,n){return Math.max(0,parseFloat(v)||0)*(v.indexOf('%')>=0?n/100:1);}
				return [Math.min(px(x,r.width),r.width*.45),Math.min(px(y,r.height),r.height*.5)];
			}
			var l=radius(style.borderTopLeftRadius),rr=radius(style.borderTopRightRadius);
			if(!login&&Math.max(l[0],rr[0])<=4)return null;
			var insetL=Math.max(4,l[0]*.44),insetR=Math.max(4,rr[0]*.44),span=r.width-insetL-insetR;
			if(span<24)return null;
			var key='rounded:'+span.toFixed(2)+':'+l.join(',')+':'+rr.join(',');
			// Geometry is unchanged on most polling/scroll frames. Reuse its
			// sampled envelope rather than allocating hundreds of points again.
			if(previous&&previous.key===key){previous.x=r.left+insetL;return previous;}
			function shoulder(x,rx,ry){
				if(!rx||x>=rx)return 0;
				return ry*(1-Math.sqrt(Math.max(0,1-Math.pow(1-x/rx,2))));
			}
			var n=Math.ceil(span/2)+1,step=span/(n-1),ys=[];
			for(var i=0;i<n;i++){
				var x=insetL+i*step;
				ys.push(Math.max(shoulder(x,l[0],l[1]),shoulder(r.width-x,rr[0],rr[1])));
			}
			return {x:r.left+insetL,w:span,step:step,y:ys,
				key:key};
		}

		/* У каждой карточки своя поверхность. При прокрутке сохраняем следы по элементу. */
		function findCards(login) {
			var list;
			if (login) {
				var modal = document.querySelector('.modal.login, .modal.nf-login, #modal_overlay .modal');
				if (modal) return [modal];
				return Array.prototype.slice.call(document.querySelectorAll('#view > *')).filter(function (el) {
					var r = el.getBoundingClientRect();
					return r.width >= 240 && r.height >= 40 && r.top > 40;
				}).slice(0, 1);
			}
			list = document.querySelectorAll('#maincontent .cbi-section, #maincontent [data-nf-card], #maincontent .nf-tile, #maincontent .nfm-card');
			if (!list.length) list = document.querySelectorAll('#maincontent .cbi-map');
			return Array.prototype.filter.call(list, function (el) {
				if(el.matches('.nf-tile')&&el.closest('.nf-live-grid[data-nf-list]'))return false;
				return !el.parentElement.closest('.cbi-section, [data-nf-card], .nfm-card') ||
					el.matches('.nf-tile, [data-nf-card]');
			});
		}
        // A white icon over the deep white bank needs darker ink, not a
        // winter-only button surface. Sample just the three existing controls
        // at the existing layout cadence, with hysteresis at the snow edge.
        var navInkSelector='body > header .nf-navbtn,body > header .nf-pers';
        function navInk(reset){
            if(loginPage)return;
            var active=!reset&&w>=900&&api.root.getAttribute('data-darkmode')==='true';
            document.querySelectorAll(navInkSelector).forEach(function(e){
                if(!active){e.removeAttribute('data-nf-snow-ink');return;}
                var r=e.getBoundingClientRect(),t=e.querySelector('span'),label=t&&t.getBoundingClientRect(),
                    y=r.top+r.height/2,icon=label&&label.width?r.left+21:r.left+r.width/2,
                    limit=Math.max(top(floor,icon-8),top(floor,icon+8));
                if(label&&label.width)limit=Math.max(limit,top(floor,label.left),top(floor,label.right));
                var ink=r.height>0&&y>limit+(e.hasAttribute('data-nf-snow-ink')?-3:5);
                e.toggleAttribute('data-nf-snow-ink',ink);
            });
        }
		// LuCI inserts the form asynchronously. Refresh its bounds on the next
		// frame instead of waiting for the periodic ledge scan.
		var content = document.getElementById('maincontent');
		function refreshBounds() {
			ledgeAge = 999;
			if (still() && api.redrawStatic) api.redrawStatic();
		}
		var contentObserver = content && window.ResizeObserver && new ResizeObserver(refreshBounds);
		if (contentObserver) contentObserver.observe(content);
		function layout(dt) {
			var requestedPile=api.settings().pile,pile=requestedPile; if(api.climate&&api.climate.month===1)pile=Math.min(200,pile*1.18); var login = document.body.classList.contains('nf-blank');
			var vh = viewH(), scroll = window.scrollY;
			var changed=floor.w!==w||pile!==lastPile||floor.requestedPile!==requestedPile||floor.vh!==vh;
			if (changed) {
				floor.w=w;floor.requestedPile=requestedPile;floor.vh=vh;rebuild(floor,pile);
			}
			floor.y = vh;
			ledgeAge += dt;
			if (ledgeAge < 15 && lastScroll === scroll && lastPile === pile && !held && dt > 0 && !still()) return;
			if (ledgeAge >= 15 || lastPile !== pile || still()) {
				cards = findCards(login); ledgeAge = 0;
			}
			lastScroll = scroll; lastPile = pile;
			surfaces.forEach(function (s) { if (s !== floor) s.on = false; });
			surfaces.length = 0;
			var header = document.querySelector('body > header'), hr = header && header.getBoundingClientRect();
			var minTop = hr && hr.height < 160 ? Math.max(12, hr.bottom) : 12;
			// Reuse the ledge layout pass, including cards whose top has scrolled off screen.
			flakeCovers.length = 0;
			function cover(r, contour) {
				if(contour)r.nfContour=contour;
				if (r.width && r.height && r.bottom > 0 && r.top < vh && r.right > 0 && r.left < w)
					flakeCovers.push(r);
			}
			document.querySelectorAll('#maincontent .cbi-page-actions, #maincontent .nfm-top, #tabmenu, #view > h2, #view > .tabs, #view > .cbi-tabmenu, #view .cbi-map-descr, #view > .cbi-map > h2, #view .nf-dv').forEach(function (el) {
				cover(el.getBoundingClientRect());
			});
			cards.forEach(function (el, index) {
				if (!el.isConnected) return;
				var r = el.getBoundingClientRect();
				var shapedGrid=el.matches('.nf-tile')&&el.closest('.nf-live-grid[data-nf-form]');
				var contour=shapedGrid&&el.nfContour&&el.nfContour.shape===shapedGrid.dataset.nfForm&&Math.abs(el.nfContour.width-r.width)<1&&Math.abs(el.nfContour.height-r.height)<1?el.nfContour:null;
				cover(r,contour);
				if(shapedGrid&&!contour)return;
				if (r.width < 105 || r.height < 36 || r.top < minTop || r.top >= vh - 8 || r.right <= 0 || r.left >= w) return;
				var s = cache.get(el);
				if (!s) {
					s = { cur: [], cap: [], tile: el.matches('.nf-tile'), peak: index % 2 ? .18 + (index * 3 % 16) / 100 : .68 + (index * 7 % 17) / 100, phase: index * 2.37 };
					cache.set(el, s);
				}
				var profile=contour?contourLedge(el,r):roundedLedge(el,r,login,s.profile);
				s.rounded=!!profile&&!contour;
				var room=login?clamp(Math.floor(r.top)-4,0,120):0;
				s.login=login;s.loginHeadroom=room;
				// A clipped card with no valid upper ledge must never get a floating rectangular cap.
				if(contour&&!profile)return;
				var width=profile?profile.w:r.width-8, key=profile?profile.key+(login?':'+room:''):'';
				s.on = true; s.x = profile?profile.x:r.left+4; s.y = r.top + (login&&!profile ? 2 : 0); s.profile=profile;
				if (s.w !== width || s.pile !== pile || s.profileKey !== key) {
					s.w = width; s.pile = pile; s.profileKey=key; rebuild(s, pile);
				}
				surfaces.push(s);
			});
			surfaces.push(floor);obstacles=surfaces.slice(0,-1).slice(0,w<768?5:12);navInk(false);
		}
		function collect(x, y, radius, allowFloor) {
			var area = 0;
			for (var i = 0; i < surfaces.length; i++) {
				var s = surfaces[i];
				if(s===floor&&allowFloor===false)continue;
				if (x + radius >= s.x && x - radius <= s.x + s.w && y - radius <= baseY(s,x))
					area += dig(s, x, y, radius);
			}
			return area;
		}

		function burst(x, y, n, power) {
			for (var i = 0; i < n && dust.length < (lite ? 35 : 90); i++)
				dust.push({ x: x + rnd(-6, 6), y: y + rnd(-4, 4), vx: rnd(-power, power), vy: rnd(-power, power * .3), r: rnd(1, 3), life: rnd(18, 34) });
		}
		/* Выкопать снег под кругом; возвращает убранную площадь. */
		function dig(s, x, y, r) {
			var taken = 0, i, dx, floorY, h;
			if (!s.on) return 0;
			for (i = Math.max(0, Math.floor((x - r - s.x) / CELL)); i < s.cur.length && s.x + i * CELL <= x + r; i++) {
				dx = s.x + i * CELL - x;
				if (Math.abs(dx) > r) continue;
				floorY = y + Math.sqrt(r * r - dx * dx);
				var base=baseY(s,s.x+i*CELL);
				if (floorY <= base - s.cur[i] || y - r > base) continue;
				h = Math.max(0, base - floorY);
				if (h < s.cur[i]) { taken += (s.cur[i] - h) * CELL; s.cur[i] = h; }
			}
			return taken;
		}
		function release(b) {
			if(b.rock){var root=b.rock;balls.forEach(function(q){if(q.rock===root)q.rock=null;});}
			b.on = null; b.surf = null; delete b.snowAge;
			balls.forEach(function (o) { if (o.on === b) release(o); });
		}
		function remove(b) { release(b); balls.splice(balls.indexOf(b), 1); if (held === b) held = null; }
		function make(x, y) {
			if (balls.length >= MAX_BALLS) remove(balls.find(function(o){return !o.rock;}) || balls[0]);
			var b = { x: x, y: y, r: 7, vx: 0, vy: 0, on: null, surf: null, dx: 0, rx: 0, seed: rnd(0, TAU) };
			balls.push(b); return b;
		}
		function grow(b, area) { b.r = Math.min(MAX_R, Math.sqrt(b.r * b.r + area * .28 / Math.PI)); }

		function groundBall(b){
			// Distinguish a floor-rooted stack when a native card is under the pointer.
			for(var n=0;b.on&&n<MAX_BALLS;n++)b=b.on;
			return !b.on&&b.surf===floor;
		}
		function ballAt(x, y, allowFloor) {
			for (var i = balls.length - 1; i >= 0; i--)
				if ((allowFloor!==false||!groundBall(balls[i])) && !balls[i].rock && !balls[i].dying && Math.hypot(balls[i].x - x, balls[i].y - y) <= balls[i].r + 6) return balls[i];
			return null;
		}
		function snowAt(x, y, pad, allowFloor) {
			return surfaces.some(function (s) { return (s!==floor||allowFloor!==false) && inside(s, x) && y >= top(s, x) - pad && y <= baseY(s,x) + (s === floor ? 3 : 8); });
		}
		function hit(ev, x, y) {
			if (document.querySelector('dialog[open],.nf-world[open]') || ev.altKey || ev.shiftKey || !playable() || api.root.hasAttribute('data-nf-edit') || x < floor.x) return false;
			var el = ev.target;
			if (el.closest && el.closest(INTERACTIVE + ',.nf-pop,.nf-modal,.dropdown-menu,.cbi-dropdown,body > header nav, [draggable=true], [role=link], .nf-live-acts')) return false;
			if (el.closest && el.closest('.modal') && !(document.body.classList.contains('nf-blank') && el.closest('.modal') === cards[0])) return false;
			var exposed=floorExposed(el);
			return !!ballAt(x,y,exposed)||snowAt(x,y,ev.pointerType==='touch'?14:9,exposed);
		}
		function setCursor(value) {
			if (value) { api.root.style.cursor = value; cursorSet = true; }
			else if (cursorSet) { api.root.style.cursor = ''; cursorSet = false; }
		}
        // Original Winter Blue two-tap fir: bounded, ephemeral, and independent of the retired village.
        function firFloor(ev){
            var x=ev.clientX,y=ev.clientY;
            if(!ev.isTrusted||!playable()||ev.altKey||ev.shiftKey||ev.ctrlKey||ev.metaKey||
                (ev.pointerType!=='touch'&&ev.pointerType!=='mouse')||
                x<floor.x||x>w||y<top(floor,x)-10||y>floor.y+3||
                api.root.hasAttribute('data-nf-edit')||document.querySelector('dialog[open],.nf-world[open]'))return false;
            var target=document.elementFromPoint(x,y);
            return !!target&&!(target.closest&&target.closest(INTERACTIVE+',.nf-pop,.nf-modal,.modal,.dropdown-menu,.cbi-dropdown,header,nav,#nf-sheet,[draggable=true],[role=link],.nf-live-acts,'+FLOOR_COVER));
        }
        function firDown(ev,b){
            firPress=null;
            if(!firFloor(ev)||b&&(b.r>16||b.on||b.surf&&b.surf!==floor||balls.some(function(q){return q.on===b;}))){firTap=null;return;}
            firPress={x:ev.clientX,y:ev.clientY,t:performance.now(),type:ev.pointerType};
        }
        function firUp(ev,b){
            var t=performance.now(),p=firPress;firPress=null;
            if(!p||!firFloor(ev)||p.type!==ev.pointerType||t-p.t>300||Math.hypot(ev.clientX-p.x,ev.clientY-p.y)>7||b.r>16){firTap=null;return false;}
            if(firTap&&firTap.type===ev.pointerType&&age-firTap.age<=23&&t-firTap.t<=400&&Math.hypot(ev.clientX-firTap.x,ev.clientY-firTap.y)<=14){
                plantedFirs.push({x:ev.clientX/w,t:age});if(plantedFirs.length>12)plantedFirs.shift();firTap=null;b.planted=true;return true;
            }
            firTap={x:ev.clientX,y:ev.clientY,age:age,t:t,type:ev.pointerType};return false;
        }
        function drawFirs(c){
            plantedFirs.forEach(function(a){var x=a.x*w;pine(c,x,top(floor,x)+3,clamp(age-a.t,1,65));});
        }
		function down(ev) {
			swallowClick = 0;
			if (navigation(ev)) { firTap=firPress=null;leave(); return; }
            lastTouch=age;
			if(held||ev.isPrimary===false){firTap=firPress=null;return;}
			if (ev.button || !hit(ev, ev.clientX, ev.clientY)){firTap=firPress=null;return;}
			ev.preventDefault(); ev.stopImmediatePropagation();
			api.root.classList.add('nf-rolling');
			owner = ev.pointerId; previous = false; movedAt = Date.now();
			mx = ev.clientX; my = ev.clientY;
			if (layer && layer.setPointerCapture) {
				try { layer.setPointerCapture(owner); } catch (ignore) {}
			}
			var exposed=floorExposed(ev.target);
			held = ballAt(mx,my,exposed); firDown(ev,held);
			if (held) { ox = held.x - mx; oy = held.y - my; release(held); }
			else { held = make(mx, my); ox = oy = 0; grow(held,collect(mx,my,12,exposed)); }
			balls.splice(balls.indexOf(held), 1); balls.push(held);
			held.vx = held.vy = 0;
			clearSelection(); setCursor('grabbing');
		}
		function move(ev) {
            cursorOver=ev.isTrusted&&ev.pointerType==='mouse'&&!ev.buttons&&!(ev.target.closest&&ev.target.closest(INTERACTIVE+',.nf-pop,.nf-modal,.modal,.dropdown-menu,.cbi-dropdown,nav,header,#nf-sheet'));
            lastTouch=age;

			if (ev.isPrimary === false || (held && owner !== ev.pointerId)) return;
			var px = mx, py = my;
			mx = ev.clientX; my = ev.clientY;
			if (held) { if(firPress&&Math.hypot(mx-firPress.x,my-firPress.y)>7){firTap=firPress=null;} movedAt = Date.now(); if (ev.cancelable) ev.preventDefault(); return; }
			if (navigation(ev) || (ev.target.closest && ev.target.closest('.nf-pop,.nfw-dlg,.nf-snow-settings'))) { leave(); return; }
            if (previous && ev.pointerType !== 'touch' && !ev.buttons && playable() && mx >= floor.x) sweep(px,py,mx,my);
			previous = ev.pointerType !== 'touch';
			var over = ev.pointerType !== 'touch' && hit(ev, mx, my);
			setCursor(over?'grab':'');
		}
		/* Движение без нажатия только расчищает: чем длиннее проход, тем глубже след. */
		// Snow heights are measured in CSS pixels. Transfer area between adjacent cells.
var spills=[], nextSlide=450, ledgeIndex=0, obstacles=[];
function bank(s,x,amount){
	var center=Math.round((x-s.x)/CELL);
	for(var j=-2;j<=2;j++){
		var i=center+j;
		if(i<=0||i>=s.cur.length-1)continue;
		var max=s.cap[i]+(s===floor?14:s.tile?3:6);
		s.cur[i]+=Math.max(0,Math.min(max-s.cur[i],amount*(3-Math.abs(j))/9));
	}
}
function spillFrom(s){
	var side=Math.sin(age*.031+s.phase)<0?-1:1, sum=0;
	var n=s.cur.length-1, span=Math.min(12,Math.ceil(n*.24));
	for(var j=1;j<=span;j++){
		var i=side<0?j:n-j, loose=Math.max(0,s.cur[i]-1)*.52;
		s.cur[i]-=loose;sum+=loose;
	}
	if(sum<2)return;
	var edge=s.x+(side<0?0:s.w);
	for(j=0;j<7;j++){
		spills.push({x:edge-side*j*1.6,y:baseY(s,edge)-3,dx:side*(.52+j*.12),dy:-.65-j*.065,
			volume:sum/7,origin:s,life:165});
	}
}
function winterTick(dt,cfg){
	if(age>=nextSlide&&cfg.density&&prefs.physics7){
		nextSlide=age+540+Math.random()*520;
		var ledges=surfaces.filter(function(s){return s!==floor&&s.on&&s.y<floor.y-45;});
		if(ledges.length&&spills.length<16)spillFrom(ledges[ledgeIndex++%ledges.length]);
	}
	for(var i=spills.length-1;i>=0;i--){
		var p=spills[i],old=p.y;
		p.x+=(p.dx+wind*.18)*dt;
		p.dy=Math.min(7,p.dy+.115*dt);p.y+=p.dy*dt;p.life-=dt;
		var target=null,y=Infinity;
		for(var j=0;j<surfaces.length;j++){
			var s=surfaces[j];
			if(s===p.origin||!inside(s,p.x))continue;
			var h=top(s,p.x);
			if(old<=h&&p.y>=h&&h<y){target=s;y=h;}
		}
		if(target){bank(target,p.x,p.volume);burst(p.x,y,2,1.3);}
		if(target||p.life<=0||p.y>floor.y||p.x<0||p.x>w)spills.splice(i,1);
	}

}
function fallout(c){
	spills.forEach(function(p){
		ell(c,p.x,p.y,Math.min(4,1+Math.sqrt(p.volume)),2.3,'#e6f4ff');
		dot(c,p.x-p.dx,p.y-2,1.4,'white');
	});

}
// Reuse a narrow list of active ledges instead of querying the DOM for every particle.
function deflect(f,dt){
	if(f.plane===2||!prefs.physics7)return;
	for(var j=0;j<obstacles.length;j++){
		var s=obstacles[j],dy=baseY(s,f.x)-f.y;
		if(dy<0||dy>44||f.x<s.x-9||f.x>s.x+s.w+9)continue;
		var depth=dy-height(s,f.x);
		if(depth<0||depth>32)continue;
		var side=f.x<s.x+s.w*.5?-1:1;
		var flow=(1-depth/32)*(1-f.d*.6);
		f.x+=side*(.88+Math.abs(wind)*.42)*flow*dt;
		f.y-=f.v*.54*flow*dt;
		break;
	}
}

function sweep(x0, y0, x1, y1) {
			var dist = Math.hypot(x1 - x0, y1 - y0), steps = Math.ceil(dist / CELL);
			if (!dist || dist > 250) return;
			surfaces.forEach(function (s) {
				var k,i,x,y,t,touched=false;
                if(!s.on)return;
                // The deep foreground bank needs a wider, effective sweep;
                // keep the original small brush and ledge physics through 150%.
                var deep=s===floor?clamp(((floor.requestedPile||150)-150)/50,0,1):0;
                var R=20+18*deep,cutRate=.35*(1+1.3*deep),spill=.43-.21*deep;
				for (k = 1; k <= steps; k++) {
					x = x0 + (x1 - x0) * k / steps; y = y0 + (y1 - y0) * k / steps;
					if (!inside(s, x) || y > baseY(s,x) + 6 || y < top(s, x) - 8) continue;
var displaced=0;
					for (i = Math.max(0, Math.floor((x - R - s.x) / CELL)); i < s.cur.length && s.x + i * CELL <= x + R; i++) {
						t = 1 - Math.abs(s.x + i * CELL - x) / R;
						if (t > 0 && s.cur[i] > 2) { var cut=Math.min(s.cur[i]-2,t*dist/steps*cutRate);s.cur[i]-=cut;displaced+=cut; touched = true; }
					}
 if(displaced&&prefs.physics7){bank(s,x-R-5,displaced*spill);bank(s,x+R+5,displaced*spill);}
				}

                if (touched && Math.random() < .2) burst(x1, y1, 1, 1.2);
			});
		}
		/* Крутые стенки осыпаются, чтобы ямки оставались округлыми. */
		function slump(s, dt) {
			var i, d, move, soft = Math.min(.2, .05 * dt), prev = s.cur[0];
			for (i = 1; i < s.cur.length - 1; i++) {
				d = s.cur[i];
				s.cur[i] += ((prev + s.cur[i + 1]) / 2 - d) * soft * (d > s.cap[i] + 1 ? .055 : 1);
				prev = d;
			}
			for (i = 1; i < s.cur.length; i++) {
				d = s.cur[i] - s.cur[i - 1];
				if (Math.abs(d) <= 7) continue;
				move = (d - (d > 0 ? 7 : -7)) * Math.min(.5, .12 * dt);
				s.cur[i] -= move; s.cur[i - 1] += move;
			}
		}
		function up(ev) {
			if (!held || (ev && ev.pointerId != null && ev.pointerId !== owner)) {if(!held&&ev&&ev.type!=='lostpointercapture'){firTap=firPress=null;}return;}
			if (ev && ev.type === 'pointerup') {
				releaseX = mx = ev.clientX; releaseY = my = ev.clientY;
				// Последнее движение может прийти между двумя кадрами.
				var vx = held.vx, vy = held.vy;
				carry(held, 1);
				held.vx = clamp(vx, -22, 22); held.vy = clamp(vy, -22, 22);
				if (ev.pointerType === 'touch' || Date.now() - movedAt > 70 || Math.hypot(vx, vy) > 30) held.vx = held.vy = 0;
				// При точном наведении на вершину отпускаем вертикально.
                if(!firUp(ev,held))balls.some(function (o) {
					if (o === held || o.rock || (!o.on && !o.surf) || balls.some(function (t) { return t.on === o; })) return false;
					var gap = o.y - held.y;
					if (Math.abs(o.x - held.x) > Math.max(14, o.r) || gap < 0 || gap > o.r + held.r + 85) return false;
					held.x = o.x; held.y = Math.min(held.y, o.y - o.r);
					held.vx = held.vy = 0; return true;
				});
				swallowClick = Date.now() + 400;
			} else {firTap=firPress=null;held.vx = held.vy = 0;}
			clearSelection(); held = null; unlock(); owner = null; previous = false;
			setCursor('');
		}
		function click(ev) {
			if (navigation(ev)) return;
			if (ev.detail && Date.now() < swallowClick && Math.hypot(ev.clientX - releaseX, ev.clientY - releaseY) < 10) {
				ev.preventDefault(); ev.stopPropagation(); swallowClick = 0;
			}
		}
		function leave(ev) { if(!ev||ev.pointerType!=='touch'||held)firTap=firPress=null;cursorOver=false;cursorMagic=0;brush.length=0;previous = false; if (!held) setCursor(''); }
		function hide() { if (document.hidden) { up(); leave(); } }
		function touch(ev) {
			if (!navigation(ev) && held && ev.cancelable && ev.touches.length === 1) ev.preventDefault();
		}
		var listeners = [
			[document, 'scrollend', refreshBounds, false],
			[document, 'nf-prefs', refreshBounds, false],
			[document, 'pointerleave', leave, false], [document, 'visibilitychange', hide, false],
			[document, 'lostpointercapture', up, true],
			[window, 'selectstart', preventSelection, true], [window, 'dragstart', preventSelection, true],
			[document, 'selectionchange', clearSelection, true], [window, 'mousedown', guardTile, true], [window, 'contextmenu', preventSelection, true],
			[window, 'pointerdown', down, true], [window, 'pointermove', move, true], [window, 'pointerup', up, true],
			[window, 'pointercancel', up, true], [window, 'blur', up, false], [window, 'click', click, true],
			[document, 'touchstart', touch, { capture: true, passive: false }], [document, 'touchmove', touch, { capture: true, passive: false }]
		];
		listeners.forEach(function (l) { l[0].addEventListener(l[1], l[2], l[3]); });

        function markRolling(b,nx,ny){
            if(!prefs.physics7||!playable()||b!==held||b.r<=16||Math.abs(nx-b.x)<3)return;
            var count=Math.min(90,Math.ceil(Math.abs(nx-b.x)/8));
            for(var i=1;i<=count;i++){
                var x=b.x+(nx-b.x)*i/count,y=b.y+(ny-b.y)*i/count;
                if(x<floor.x||x>w||y<top(floor,x)-b.r-10||y>floor.y)continue;
                var prev=rollingTrail[rollingTrail.length-1];
                if(prev&&Math.abs(prev.x-x)<3)continue;
                rollingTrail.push({x:x,t:age});if(rollingTrail.length>90)rollingTrail.shift();
            }
        }
        function drawRolling(c){
            rollingTrail.forEach(function(a){ell(c,a.x,top(floor,a.x)+4,5,2,'#6391bc33');});
        }
        function drawSnowCaps(c){
            balls.forEach(function(b){
                if(b.on&&!b.above&&!b.dying&&b.snowAge!=null)ell(c,b.x,b.y-b.r*.89,b.r*.65,b.r*.21*clamp(b.snowAge/900,.01,1),snowWhite);
            });
        }
		function carry(b, dt) {
			var nx = clamp(mx + ox, floor.x + b.r, w - b.r), ny = clamp(my + oy, b.r, floor.y), dist = Math.hypot(nx - b.x, ny - b.y), steps = Math.max(1, Math.ceil(dist / 8)), i, taken = 0, x, y;
			for (i = 1; i <= steps; i++) {
				x = b.x + (nx - b.x) * i / steps; y = b.y + (ny - b.y) * i / steps;
				if (dist > .5) taken += collect(x, y, b.r);
			}
			if (taken) { grow(b, taken); if (Math.random() < .25) burst(nx, ny + b.r, 2, 1.4); }
			var response=1-Math.exp(-dt*1.15/(1+b.r/18));
			b.vx += ((nx-b.x)/dt-b.vx)*response;
			b.vy += ((ny-b.y)/dt-b.vy)*response;
			markRolling(b,nx,ny);b.x = nx; b.y = ny;
		}
		function rest(b, s) {b.restAt=age; b.surf = s; b.rx = b.x - s.x; b.vx = b.vy = 0; }
		function fall(b, dt) {
			var steps = Math.max(1, Math.ceil(Math.hypot(b.vx, b.vy) * dt / 6)), step = dt / steps, i, j, o, s, prev, dx, dy, d, min, speed, slope;
			for (i = 0; i < steps; i++) {
				prev = b.y; b.vy += .55 * step; b.x += b.vx * step; b.y += b.vy * step;
				if (b.x < floor.x + b.r) { b.x = floor.x + b.r; b.vx = Math.abs(b.vx) * .4; }
				if (b.x > w - b.r) { b.x = w - b.r; b.vx = -Math.abs(b.vx) * .4; }
				speed = Math.hypot(b.vx, b.vy);
				for (j = 0; j < balls.length; j++) {
					o = balls[j];
					if (o === b || o === held || o.rock || o.dying || (!o.on && !o.surf)) continue;
					dx = b.x - o.x; dy = b.y - o.y; d = Math.hypot(dx, dy); min = (b.r + o.r) * .8;
					if (d >= min) continue;
					if(prefs.physics7&&Math.abs(dx)>o.r*.95&&Math.abs(b.vx)>4&&!o.on&&!o.above){if(speed<14)grow(o,b.r*b.r*8);else burst(b.x,b.y,18,4);remove(b);return;} if (dy < 0 && Math.abs(dx) < Math.max(12, o.r * .8) && !balls.some(function (t) { return t.on === o; })) {
						if (!o.on) { o.look = nextLook(); record(o.look); }
						b.on = o; b.dx = dx * .25; b.vx = b.vy = 0;
						/* больше трёх комков снеговик не держит */
						if (o.on && o.on.on) rock(b);
						return;
					}
					d = d || 1; b.x = o.x + dx / d * min; b.y = o.y + dy / d * min;
					b.vx = dx / d * 1.6; b.vy *= .3;
				}
				for (j = 0; j < surfaces.length; j++) {
					s = surfaces[j];
					if (!inside(s, b.x)) continue;
					d = top(s, b.x) - b.r * .7;
					/* на карточку садимся только сверху, нижний сугроб ловит всегда */
					if (b.y < d || (s !== floor && prev > d + 8)) continue;
					if(prefs.physics7&&speed>11){dig(s,b.x,d+b.r*.6,b.r*.6);burst(b.x,d,Math.min(18,Math.round(speed*.57)),Math.min(5,speed*.18));} if (speed > 24 && Math.abs(b.vx) > 8) { burst(b.x, d, 18, 4); remove(b); return; }
					b.y = d;
					slope = (height(s, b.x - 8) - height(s, b.x + 8)) / 16;
					if(prefs.physics7&&Math.abs(slope)>.67&&Math.abs(b.vx)>.45)b.vx+=slope*.38;if (Math.abs(b.vx) > 1.5) { b.vx *= Math.pow(.90+.06*clamp(b.r/MAX_R,0,1),step); b.vy = 0; grow(b, dig(s, b.x, b.y, b.r * .9)); b.vx += slope * .2; }
					else { rest(b, s); return; }
				}
			}
			if (b.y > floor.y + 80) remove(b);
		}
		/* Вся стопка оседает и превращается в холм там, где стояла. */
		function collapse(last) {
            record(null);
			var stack = [], b = last, area = 0, base, s;
			while (b) { stack.push(b); base = b; b = b.on; }
			s = base.surf || floor;
			var rx = base.x - s.x;
			var kind9=prefs.fall9||1+Math.floor(Math.random()*7);crashes.push({at:age,s:s,x:rx,k:kind9,hero:base.look?base.look.kind:4});if(crashes.length>8)crashes.shift();if(!api.climate||api.climate.animals)peek(s,rx,48);
			stack.forEach(function (o, i) {
				area += Math.PI * o.r * o.r;
				o.dying = 1; o.startRadius = o.r;
				o.vx = (i % 2 ? 1 : -1) * rnd(.55, 1.4);
				o.vy = -rnd(.2, 1.5);
if(kind9===2){o.vx*=3;o.vy*=3;burst(o.x,o.y,12,4);}if(kind9===3){o.vx*=.1;o.vy=2;}if(kind9===4){o.vx=2.1;o.vy=-i*.45;}if(kind9===6)burst(o.x,o.y,14,2); o.ground = s; o.on = null; o.surf = null;
				burst(o.x, o.y, 5, 1.8);
			});
			var size = Math.sqrt(area / Math.PI);
			var limit = document.body.classList.contains('nf-blank') ? 80 : (s === floor ? 48 : s.tile ? 13 : 20);
			slides.push({ s:s, rx:rx, width:clamp(size * 1.75, 58, 112),
				peak:Math.min(limit, size * .96), age:0, flip:rnd(0,1) < .5 ? 1 : -1 });
		}
		function crumble(b, dt) {
			b.dying -= dt / 24; b.vy += .46 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
			b.r = b.startRadius * Math.sqrt(Math.max(.001, b.dying));
			var y = top(b.ground,b.x);
			if (b.dying <= 0 || !b.ground.on || b.y >= y - b.r * .5) {
				if (b.ground.on) burst(b.x, y - 2, 8, 2.8);
				remove(b);
			}
		}
		// Три волны снега оседают с задержкой, сохраняя рельеф для следующего комка.
		function heap(dt) {
			function ease(t) { t = clamp(t / 17, 0, 1); return t * t * (3 - 2 * t); }
			function mound(x) { return Math.exp(-x*x); }
			for (var i = slides.length - 1; i >= 0; i--) {
				var m = slides[i], s = m.s, a = m.age;
				m.age += dt;
				if (!s.on) { slides.splice(i,1); continue; }
				var main = ease(m.age) - ease(a), side = ease(m.age-5) - ease(a-5), tip = ease(m.age-9) - ease(a-9);
				for (var j = 0; j < s.cur.length; j++) {
					var x = (j * CELL - m.rx) / m.width * m.flip;
					if (Math.abs(x) > 1.3) continue;
					var shape = main * mound((x+.04)/.36) +
						.55 * side * mound((x-.55)/.23) + .39 * tip * mound((x+.66)/.21);
					var edge = s === floor ? 1 : clamp(Math.min(j, s.cur.length-1-j) / 3, 0, 1);
					var cap = s.cap[j] + m.peak * 1.13;
					s.cur[j] += Math.min(Math.max(0, cap - s.cur[j]), shape * m.peak * edge);
				}
				if (a < 12 && m.age >= 12) {
					[-1,1].forEach(function (d) {
						var px = s.x + m.rx + d*m.width*.4;
						if (inside(s,px)) burst(px,top(s,px),9,2.1);
					});
				}
				if (m.age >= 26) slides.splice(i, 1);
			}
		}
		function settle(b) {
			if (b.on) {
				/* комки в стопке плавно принимают красивые пропорции и встают по центру */
				var base = b.on.on || b.on, want = base.r * (b.on.on ? .72 : .82);
				b.r += (want - b.r) * .12; b.dx *= .9;
				b.x = b.on.x + b.dx; b.y = b.on.y - (b.on.r + b.r) * .74;
			}
			else if (b.surf) {
				if (!b.surf.on) { release(b); return; }
				b.rx = clamp(b.rx, b.r, Math.max(b.r, b.surf.w - b.r));
				if (b.r < 17 && balls.some(function (o) { return o.on === b; })) b.r += (17 - b.r) * .12;
				b.x = b.surf.x + b.rx; b.y = top(b.surf, b.x) - b.r * .7+(prefs.physics7&&b.surf===floor?Math.min(b.r*.21,Math.max(0,height(floor,b.x)-14)*.25):0);
			}
		}

		/* Свободный комок чуть неровный, в снеговике — гладкий. */
		function path(ctx, b) {
			var rough = b.tidy ? .008 : .032, n = 56, i, a, k;
			ctx.beginPath();
			for (i = 0; i < n; i++) {
				a = i / n * TAU; k = b.r * (1 + rough * (Math.sin(b.seed + a * 3) + .6 * Math.sin(b.seed * 2 + a * 5)));
				if (i) ctx.lineTo(b.x + Math.cos(a) * k, b.y + Math.sin(a) * k);
				else ctx.moveTo(b.x + k, b.y);
			}
			ctx.closePath();
		}
		/* Холодная полутень по краю и отражённый свет снизу. */
		function blob(ctx, b, fill, upper) {
			var r = b.r, x = b.x, y = b.y;
			var g = ctx.createRadialGradient(x - r * .34, y - r * .48, 0, x, y, r);
			g.addColorStop(0, '#ffffff'); g.addColorStop(.58, '#edf6ff');
			g.addColorStop(.91, '#b8cce4'); g.addColorStop(1, '#d0e3f5');
			path(ctx, b); ctx.fillStyle = g;
			ctx.shadowColor = 'rgba(11,35,67,.32)'; ctx.shadowBlur = b === held ? 14 : 5;
			ctx.shadowOffsetY = b === held ? 6 : 2; ctx.fill(); ctx.shadowBlur = ctx.shadowOffsetY = 0;
			ctx.save(); ctx.clip();
			if (upper) {
				ctx.fillStyle = 'rgba(69,100,148,.22)'; ctx.beginPath();
				ctx.ellipse(upper.x, upper.y + upper.r * .88, upper.r * .85, upper.r * .29, 0, 0, TAU); ctx.fill();
			}
			ctx.restore();
		}
		// Выбор один раз на нижний комок. В пределах серии герои не повторяются.
		var deck = [], lastKind = -1;
		var colors = [
			['#ad284c','#ed4660','#ffafb6'], ['#155296','#258bed','#96eaff'],
			['#076156','#0ea88b','#8effd7'], ['#6333a7','#a163ed','#edc7ff'],
			['#a33f14','#ee791f','#ffe296']
		];
				// Winter Blue 4.1. Настройка хранится отдельно от схемы настроек LuCI.
		var prefKey = 'nightfall.winter.character.v1';
		var names = 'Помпон|Джентльмен|Меломан|Художник|Зайчонок|Белый медведь|Котёнок|Панда|Лисёнок|Пингвин|Совёнок|Щенок|Тюлень|Оленёнок|Робот|Космонавт|Ледяной дракон|Снежный король|Ёжик|Енот|Белочка|Хаски|Песец|Снегирь|Мамонтёнок|Дикобраз|Выдра|Бобр|Барсук|Хомячок|Альпака|Пони|Овечка|Летучая мышка|Ледяной кит|Зимний волшебник|Снежная фея|Снежный дух|Ледяной единорог|Северный дракон|Капибара|Бурундук|Морская выдра|Волчонок|Лосёнок|Красная панда|Лама|Горный козлик|Пингвинёнок|Синичка|Лебедь|Мышонок|Енотовидная собака|Сибирский кот|Самоед|Хранитель леса|Дух сияния|Ледяной голем|Облачный дракон|Звёздный оленёнок|Косуля|Кабанчик|Росомаха|Пищуха|Летяга|Филин|Дятел|Ворон|Горностай|Рысь|Морж|Нарвал|Белуха|Императорский пингвин|Овцебык|Огненный лис|Лунный зайчик|Кристальный кот|Облачная овечка|Лесной гном|Морозный феникс|Космический кит|Великан-малыш|Часовщик|Иллюзионист'.split('|');
		var categories = ['Снеговики','Звери','Особые','Секретные'];

		var lastCheck=-999,tone=0;

var mounts=[],watching,stored=true,saveKey='nightfall.winter.blue.v11';
		var defaults={mode:-1,favs:[],styles:{},found:[],made:0,falls:0,aurora:true,hue:0,stars:true,storm:true,lights:false,ambientEvents:false,fall9:0,magic:0,quality:1,auto8:true,economy:0,physics7:true,flakes:true,breath:true};
		// Simulation runs on every refresh. A skipped draw must not discard snow simulation time.
var perch=null,perchAt=0;
var detailDrop=0,drawCost=0,drawCount=0;
var sampleTime=0, framesSeen=0, stressed=0, smooth=0;
function adaptDetail(dt){
	if(!api.world&&!prefs.auto8)detailDrop=0;
	sampleTime+=dt;
	framesSeen++;
	if(sampleTime<60)return;
	var level=quality8(), budget=1000/[20,30,60][level];
	var cost=drawCost/Math.max(1,drawCount), interval=sampleTime*1000/(60*framesSeen);
	var mobile=w<768;
	var heavy=cost>budget*(mobile ? .62 : .78)||interval>Math.max(24,budget*1.22);
	stressed=heavy?stressed+1:0;
	smooth=!heavy&&cost<budget*.27&&interval<21?smooth+1:0;
	if((api.world||prefs.auto8)&&stressed>=2&&level>0){detailDrop++;stressed=0;}
	if(smooth>=8&&detailDrop){detailDrop--;smooth=0;}
	detailDrop=Math.min(detailDrop,api.world?1:prefs.quality);
	sampleTime=framesSeen=drawCost=drawCount=0;
}

var steps7=0;

function text7(c,str,x,y,s){c.save();c.fillStyle='#f8fcff';c.font='600 '+s+'px system-ui';c.textAlign='center';c.shadowBlur=4;c.shadowColor='#122841';c.fillText(str,x,y);c.restore();}

var coats=['#c58a60','#bd693b','#87644e','#8d9fbd','#a76b50','#db633e','#f3d9ac','#c3ae99','#354862','#3a6891','#fffafa','#aba8ba','#726b65','#b8c2ca','#fffaff','#a8e0b0','#96ffea','#77d3ff','#edfaff','#f8cb88'];

var wx=0,snowFactor=1,frame8=0,frameWX=-1;

function quality8(){
	if(api.world){
		var level=api.root.getAttribute('data-nf-world-quality');
		if(level==='eco')return 0;
		if(level==='normal')return 1;
		if(level==='max')return 2;
		return w<768?0:Math.max(0,1-detailDrop);
	}
	return prefs.auto8?Math.max(0,prefs.quality-detailDrop):prefs.quality;
}

var weights=new Array(10).fill(0), lastSky=-1;
function blendWeather(dt,animate){
	var blend=frameWX<0||!animate?1:1-Math.exp(-dt/65);
	snowFactor=0;
	var rate=[.74,1,1.9,1.6,.9,.42,.35,.55,.49,.35];
	for(var i=0;i<weights.length;i++){
		weights[i]+=((i===wx?1:0)-weights[i])*blend;
		if(weights[i]<.0001)weights[i]=0;
		snowFactor+=weights[i]*rate[i];
	}
	if(animate){
		storm=Math.max(storm,weights[2]+.4*weights[4]);
		wind+=weights[2]*3+weights[4]*2.4;
	}
	if(frameWX!==wx||age-lastSky>=5&&weights[wx]<.99999){
		lastSky=age;frameWX=wx;skyFrame=-100;daylight();
	}
}

function weather8(animate,dt){
 wx=api.climate?(api.climate.actual==='snow'?3:api.climate.actual==='fog'?5:0):0;
 blendWeather(dt,animate);
}

var crashes=[],brush=[],tools9=['Обычный','Ветер','Магнит','Морозная кисть','Звёздная пыль','Фонарик','Вихрь','Снежная кисть','Лапки','Тепло','Кристаллы'],disasters=['Случайно','Классика','Взрыв','Плюх','Домино','Побег','Кристаллы','Сюрприз'];
coats.push('#c68f5b','#896859','#785751','#d7a47c','#b28265','#8a7560','#3d5c74','#465475','#fffaff','#d18b4e','#a17865','#6da3ce','#deefff','#41536a','#806450','#fc6933','#e5dcff','#7ed8ed','#edeaff','#fff1d2','#81d6fa','#7261bc','#dfecfa','#fde6c8','#ae97eb');



        // Preserve the full legacy profile; only retained snow/atmosphere fields may be written.
        var retainedKeys=['mode','favs','styles','found','made','falls','fall9','aurora','hue','stars','storm','lights','ambientEvents','magic'];
        function savedProfile(){
            var keys=[saveKey,'nightfall.winter.blue.v10','nightfall.winter.blue.v9','nightfall.winter.blue.v8','nightfall.winter.blue.v7','nightfall.winter.blue.v6','nightfall.winter.blue.v5'];
            for(var i=0;i<keys.length;i++){try{var raw=JSON.parse(localStorage.getItem(keys[i])||'null');if(raw&&typeof raw==='object'&&!Array.isArray(raw))return raw;}catch(e){stored=false;}}
            return {};
        }
        function readPrefs(){
            var p=JSON.parse(JSON.stringify(defaults));

            var data=savedProfile();
            ['aurora','stars','storm','lights','ambientEvents'].forEach(function(k){if(typeof data[k]==='boolean')p[k]=data[k];});
            ['made','falls'].forEach(function(k){if(Number.isSafeInteger(data[k])&&data[k]>=0)p[k]=data[k];});
            ['hue','fall9','magic'].forEach(function(k){if(Number.isInteger(data[k])&&data[k]>=0&&data[k]<=(k==='hue'?3:k==='fall9'?7:10))p[k]=data[k];});
            ['found','favs'].forEach(function(k){if(Array.isArray(data[k]))p[k]=data[k].filter(function(i,j,a){return Number.isInteger(i)&&i>=0&&i<85&&a.indexOf(i)===j;});});
            if(Number.isInteger(data.mode)&&data.mode>=-2&&data.mode<85&&(data.mode!==-2||p.favs.length))p.mode=data.mode;
            else if(!Object.keys(data).length){try{var old=localStorage.getItem(prefKey);if(old!==null&&Number.isInteger(+old)&&+old>=0&&+old<85)p.mode=+old;}catch(e){stored=false;}}
            names.forEach(function(n,k){var a=data.styles&&data.styles[k];if(Array.isArray(a)&&a.length===4&&a.every(function(v,i){return Number.isInteger(v)&&v>=0&&v<[20,6,6,4][i];}))p.styles[k]=a.slice();});
            return p;
        }
        var prefs=readPrefs();
        function syncKind(ev){
            if(ev.key!==saveKey&&ev.key!==null)return;
            prefs=readPrefs();if(!prefs.ambientEvents)ambientReset();skyFrame=-100;
            mounts.forEach(function(m){m.refresh(true);});
        }
        function persist(){
            try{var data=savedProfile();retainedKeys.forEach(function(k){data[k]=prefs[k];});localStorage.setItem(saveKey,JSON.stringify(data));stored=true;}catch(e){stored=false;}
            mounts.forEach(function(m){m.refresh(false);});
        }
		function costume(k,a){
			var style=a||prefs.styles[k];
			if(!colors[5]){colors.push(['#7f1744','#cb1a69','#f9a4cd']);['#84cafd','#ff73ab','#4959b9','#a8ac55','#cd8052','#59498c','#23745b','#506580','#ffdb93','#127cad','#a4d755','#932538','#c698fa','#ffb27b'].forEach(function(col){colors.push([col,col,'#fff9ec']);});}
			if(style&&style[0]===5)return {kind:k,color:['#036687','#44dce0','#eaffe9'],cap:colors[style[1]],gear:style[2],mood:style[3]};
			return {kind:k,color:colors[style?style[0]:Math.floor(rnd(0,colors.length))],cap:style?colors[style[1]]:null,gear:style?style[2]:0,mood:style?style[3]:0};
		}
		function record(look){
			if(look){
				prefs.made++;
				if(prefs.found.indexOf(look.kind)<0)prefs.found.push(look.kind);
			}else prefs.falls++;
			persist();
		}
		function modeName(){return prefs.mode===-1?'Случайный выбор':prefs.mode===-2?'Из избранных':names[prefs.mode];}
		function node(tag,cls,label){
			var e=document.createElement(tag);e.className=cls;if(label)e.textContent=label;
			if(tag==='button')e.type='button';return e;
		}
        function tr(s){return window._?window._(s):s;}
        function addGallery(sec){
            var login=sec.classList.contains('nfw-login'),tab=0,editor=0;
            function add(el,tag,cls,label){var child=node(tag,cls,label?tr(label):label);el.appendChild(child);return child;}
            function button(el,cls,label,fn){var b=add(el,'button',cls,label);b.onclick=fn;return b;}
            function mark(el,on){el.setAttribute('aria-pressed',String(!!on));}
            function clean(el){while(el.firstChild)el.removeChild(el.firstChild);}
            var row=add(sec,'div','nfw-row'),label=add(row,'div','nfw-label');
            add(label,'span','','Снеговики');
            var current=add(label,'strong','nfw-current'),actions=login?row:add(row,'div','nfw-snow-actions'),lastOpener;
            function openDialog(i,trigger){lastOpener=trigger;editor=prefs.mode<0?0:prefs.mode;tab=i;render();dlg.showModal();tabs[i].focus();dlg.scrollTop=0;}
            var open=button(actions,'nfw-open','Галерея',function(){openDialog(0,open);});
            open.setAttribute('aria-haspopup','dialog');
            if(!login){var construct=button(actions,'nfw-constructor-open','Конструктор',function(){openDialog(1,construct);});construct.setAttribute('aria-haspopup','dialog');}
            var dlg=add(row,'dialog','nfw-dlg'),bar=add(dlg,'div','nfw-bar');
            var workshopTitle=/^en(?:[-_]|$)/i.test(api.root.lang||'')?'Snow Workshop':'Снежная мастерская';
            dlg.setAttribute('aria-label',tr(workshopTitle));
            add(bar,'div','nfw-title',workshopTitle);
            function finish(){if(dlg.open)dlg.close();if(lastOpener&&lastOpener.isConnected)lastOpener.focus({preventScroll:true});}
            button(bar,'nfw-close','×',finish).setAttribute('aria-label',tr('Закрыть'));
            var nav=add(dlg,'div','v5nav'),tabs=['Галерея','Конструктор'].map(function(name,i){
                return button(nav,'',name,function(){tab=i;render();dlg.scrollTop=0;});
            });
            var area=add(dlg,'div','v5area'),note=add(dlg,'div','v5note');
            note.setAttribute('aria-live','polite');
            var retained=add(login?dlg:row,'div','nfw-retained');
            function select(host,key,title,options,cls){
                var lab=add(host,'label','nfw-setting');add(lab,'span','',title);
                var input=add(lab,'select',cls);options.forEach(function(n,i){var o=add(input,'option','',n);o.value=i;});
                input.onchange=function(){prefs[key]=Math.max(0,Math.min(options.length-1,+input.value||0));skyFrame=-100;persist();};
                return input;
            }
            var effect=select(retained,'fall9','Четвёртый комок',disasters,'nfw-fall-effect');
            var cursorEffect=select(retained,'magic',/^en(?:-|$)/i.test(document.documentElement.lang)?'Cursor effect':'Эффект курсора',tools9,'nfw-cursor-effect');
            cursorEffect.title=/^en(?:-|$)/i.test(document.documentElement.lang)?'Move the mouse over the background. The pointer shape stays unchanged.':tr('Проведите мышью по свободной части экрана. Форма стрелки не меняется.');
            cursorEffect.parentElement.title=cursorEffect.title;
            var atmosphere=add(retained,'details','nfw-atmosphere');atmosphere.open=true;
            add(atmosphere,'summary','','Атмосфера');
            var atmos=add(atmosphere,'div','nfw-atmos-grid'),checks=[];
            [['aurora','Северное сияние'],['stars','Падающие звёзды'],['storm','Автоматическая метель'],['lights','Гирлянда'],['ambientEvents','Случайные события']].forEach(function(pair){
                var lab=add(atmos,'label','nfw-toggle');add(lab,'span','',pair[1]);
                var switchBox=add(lab,'span','cbi-checkbox'),input=add(switchBox,'input',pair[0]==='lights'?'nfw-garland':'');input.type='checkbox';
                input.onchange=function(){prefs[pair[0]]=input.checked;if(pair[0]==='ambientEvents')ambientReset();skyFrame=-100;persist();};
                checks.push([pair[0],input]);
            });
            var hue=select(atmos,'hue','Цвет сияния',['Полярный','Сиреневый','Лазурный','Розовый'],'nfw-aurora-hue');
            function refresh(redraw){
                current.textContent=tr(modeName());effect.value=prefs.fall9;hue.value=prefs.hue;cursorEffect.value=prefs.magic;
                checks.forEach(function(item){item[1].checked=prefs[item[0]];});
                note.textContent=tr(stored?'Выбор сохраняется в этом браузере.':'Хранилище недоступно. Изменения действуют до перезагрузки.');
                if(redraw&&dlg.open)render();
            }
			function choose(k){
				prefs.mode=k;persist();finish();
				// V5_CHOICE
			}
			function gallery(){
				var modes=add(area,'div','v5modes');
				var any=button(modes,'','Случайный выбор',function(){choose(-1);});
				add(any,'span','','60% снеговики · 30% звери · 8% особые · 2% секретные');
				var fav=button(modes,'','Из избранных',function(){choose(-2);});
				add(fav,'span','',prefs.favs.length?tr('В подборке %s из 85').replace('%s',prefs.favs.length):'Нажмите ♡ у любимых героев');
				fav.disabled=!prefs.favs.length;mark(any,prefs.mode===-1);mark(fav,prefs.mode===-2);
				var list=add(area,'div','nfw-list');
				names.forEach(function(name,k){
					var group=k<4?0:k<14||k>=18&&k<=34||k>=40&&k<55||k>=60&&k<75?1:k<16||k>=35&&k<=37||k>=75&&k<80?2:3;
					var cell=add(list,'div','v5cell');
					var b=button(cell,'nfw-item nfw-group'+group,'',function(){choose(k);});
					mark(b,prefs.mode===k);var canvas=add(b,'canvas','nfw-pic');avatar(canvas,k);
					add(b,'strong','',name);add(b,'span','',categories[group]);
					var liked=prefs.favs.indexOf(k)>=0;
					var heart=button(cell,'v5heart',liked?'♥':'♡',function(){
						if(liked)prefs.favs.splice(prefs.favs.indexOf(k),1);else prefs.favs.push(k);
						if(!prefs.favs.length&&prefs.mode===-2)prefs.mode=-1;
						persist();var y=dlg.scrollTop;render();dlg.scrollTop=y;area.querySelectorAll('.v5heart')[k].focus({preventScroll:true});
					});
					heart.setAttribute('aria-label',tr(liked?'Убрать из избранных.':'В избранное.')+' '+tr(name));mark(heart,liked);
				});
			}
			function builder(){
				var wrap=add(area,'div','v5build'),left=add(wrap,'div','v5hero'),panel=add(wrap,'div','v5panel');
				var pic=add(left,'canvas','v5pic'),caption=add(left,'div','v5caption',names[editor]);
				var a=(prefs.styles[editor]||[editor%5,editor%5,0,0]).slice();
				function paint(){avatar(pic,editor,a);}
				paint();
				var picker=add(panel,'select','v5picker');picker.setAttribute('aria-label',tr('Персонаж'));
				names.forEach(function(n,i){var opt=add(picker,'option','',n);opt.value=i;});picker.value=editor;
				picker.onchange=function(){editor=+picker.value;render();};
				var rows=[];
				['Шарф','Шапка и аксессуары','Головной убор и очки','Выражение лица'].forEach(function(name,i){
					add(panel,'div','v5heading',name);
					var strip=add(panel,'div','v5strip');
					var opts=i<2?['Клюква','Лазурь','Мята','Сирень','Мандарин']:i===2?['Свой стиль','Шапка','Цилиндр','Корона','Очки']:['Обычное','Улыбка','Удивление','Подмигивание'];
					if(i<2)opts.push(i===0?'Полярный шарф':'Малиновый бархат');
					if(i===2)opts.push('Ушки');if(i===0)opts=opts.concat(['Лёд','Пион','Индиго','Олива','Карамель','Черника','Пихта','Графит','Ваниль','Море','Лайм','Гранат','Ирис','Абрикос']);
					var buttons=opts.map(function(n,j){
						var b=button(strip,i<2?'v5swatch':'',i<2?'':n,function(){a[i]=j;update();});
						if(i<2){b.style.setProperty('--sw',(i===0&&j===5?'#44dce0':colors[j][1]));b.title=tr(n);b.setAttribute('aria-label',tr(name)+' · '+tr(n));}
						return b;
					});rows.push(buttons);
				});
				function update(){rows.forEach(function(r,i){r.forEach(function(b,j){mark(b,a[i]===j);});});paint();}
				var actions=add(panel,'div','v5actions');
				button(actions,'','Случайный образ',function(){a=[20,6,6,4].map(function(n){return Math.floor(Math.random()*n);});update();});
				button(actions,'v5save','Сохранить и выбрать',function(){prefs.styles[editor]=a.slice();choose(editor);});
				button(left,'v5clear','Вернуть исходный вид',function(){delete prefs.styles[editor];persist();render();});
				add(panel,'div','v5hint','Шарф появляется на третьем комке. Изменения применятся к новым фигуркам.');update();
			}
            function render(){clean(area);tabs.forEach(function(t,i){mark(t,i===tab);});if(tab===0)gallery();else builder();refresh(false);}
            dlg.addEventListener('cancel',function(ev){ev.preventDefault();finish();});
            dlg.addEventListener('click',function(ev){if(ev.target===dlg){var r=dlg.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)finish();}});
            refresh(false);
            return {sec:sec,row:row,refresh:refresh,remove:function(){if(dlg.open)dlg.close();row.remove();}};
        }

		function mountGalleries() {
			mounts=mounts.filter(function(m){
				if(m.sec.isConnected&&m.row.parentNode===m.sec)return true;
				m.remove();return false;
			});
			document.querySelectorAll('.nf-snow-settings').forEach(function(sec){
				if(!mounts.some(function(m){return m.sec===sec;}))mounts.push(addGallery(sec));
			});
		}
		function startGallery(){

			if(loginPage){
				var host=node('div','nfw-login');
				document.body.appendChild(host);
				var menu=addGallery(host);
				menu.temp=true;
				mounts.push(menu);
				var gear=menu.row.querySelector('.nfw-open');
				gear.title=tr('Настройки зимы');
				gear.setAttribute('aria-label',gear.title);
				gear.textContent='';
				var svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
				svg.setAttribute('viewBox','0 0 24 24');
				svg.setAttribute('aria-hidden','true');
				var path=document.createElementNS(svg.namespaceURI,'path');
				path.setAttribute('fill','none');
				path.setAttribute('stroke','currentColor');
				path.setAttribute('stroke-width','1.75');
				path.setAttribute('stroke-linejoin','round');
				path.setAttribute('d','M10 2h4l.6 2.6 2 .9 2.3-1.3 2.8 3-1.4 2.2.7 2 2 .6v3l-2.6.6-1 1.8.9 2.2-3 2.1-2-1.5-2 .5-.8 2.3H9l-.6-2.6-2-.9-2.3 1-2.3-3 1.5-2-.7-2L1 13v-3l2.4-.7 1-1.9-1-2.2 3-2.3 2 1.4 1.1-.3Z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Z');
				svg.appendChild(path);
				gear.appendChild(svg);
			}
			mountGalleries();
			watching=new MutationObserver(function(records) {
				for(var i=0;i<records.length;i++){
					var r=records[i];
					if(mounts.some(function(m){return !m.row.isConnected;})){mountGalleries();return;}
					for(var j=0;j<r.addedNodes.length;j++){
						var el=r.addedNodes[j];
						if(el.nodeType===1&&(!mounts.length||el.matches(".nf-snow-settings,.nf-pop"))&&(el.matches('.nf-snow-settings')||el.querySelector('.nf-snow-settings'))){mountGalleries();return;}
					}
				}
			});
			watching.observe(document.body,{subtree:true,childList:true});
			window.addEventListener('storage',syncKind);
		}
		function endGallery(){
			watching.disconnect();window.removeEventListener('storage',syncKind);
			mounts.forEach(function(m){m.remove();if(m.temp)m.sec.remove();});mounts=[];
		}

function avatar(canvas,k,a){canvas.width=236;canvas.height=272;
			var ctx=canvas.getContext('2d');ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,118,136);
			var b={x:59,y:109,r:24,seed:1.1,tidy:true,look:costume(k,a||prefs.styles[k]||[k%5,k%5,0,0])};
			var m={x:59,y:76,r:20,on:b,seed:1,tidy:true},h={x:59,y:48,r:17,on:m,seed:2,tidy:true};
			blob(ctx,b,'white',m);blob(ctx,m,'white',h);blob(ctx,h,'white',null);
			var keep=gaze,time=age;age=20;gaze={active:false};portrait(ctx,h);gaze=keep;age=time;
		};

 function nextLook() {
            if(prefs.mode>=0)return costume(prefs.mode);
			if(prefs.mode===-2&&prefs.favs.length)return costume(prefs.favs[Math.floor(rnd(0,prefs.favs.length))]);
			var chance=Math.random(), group=chance<.60?0:chance<.90?1:chance<.98?2:3;
			if(!deck[group]||!deck[group].length)deck[group]=[[0,1,2,3],[4,5,6,7,8,9,10,11,12,13,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74],[14,15,35,36,37,75,76,77,78,79],[16,17,38,39,55,56,57,58,59,80,81,82,83,84]][group];
			var pool=deck[group],i=Math.floor(rnd(0,pool.length));
			if(pool[i]===lastKind&&pool.length>1)i=(i+1)%pool.length;
			lastKind=pool.splice(i,1)[0];
			return costume(lastKind);
		}
		function knit(ctx, head, c) {
			var r = head.r;
			ctx.save(); ctx.translate(head.x, head.y); ctx.rotate(-.16); ctx.scale(r, r);
			ctx.fillStyle = c[0]; ctx.beginPath(); ctx.arc(0, -.54, .82, Math.PI, TAU); ctx.fill();
			ctx.fillStyle = c[1]; ctx.beginPath(); ctx.ellipse(0, -.57, .99, .22, 0, 0, TAU); ctx.fill();
			ctx.fillStyle = '#fff6e9'; ctx.beginPath(); ctx.arc(.12, -1.39, .24, 0, TAU); ctx.fill();
			for (var i = -3; i <= 3; i++) line(ctx, [[i * .23,-.64],[i * .23,-.49]], c[2], .055);
			ctx.restore();
		}
		function buttons(ctx, body) {
			ctx.fillStyle = '#344762';
			[.04,.42].forEach(function (dy) {
				ctx.beginPath(); ctx.arc(body.x, body.y + dy * body.r, Math.max(1.3, body.r * .09), 0, TAU); ctx.fill();
			});
		}
		function line(ctx, pts, color, width) {
			ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
			pts.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
			ctx.stroke();
		}
		function arms(ctx, body) {
			var r = body.r;
			[-1, 1].forEach(function (d) {
				var x = body.x + d * r * .8, y = body.y - r * .05, ex = body.x + d * r * 1.55, ey = body.y - r * .5, wd = Math.max(1.6, r * .085);
				line(ctx, [[x, y], [body.x + d * r * 1.18, body.y - r * .22], [ex, ey]], '#6d5446', wd);
				line(ctx, [[body.x + d * r * 1.3, body.y - r * .32], [body.x + d * r * 1.55, body.y - r * .22]], '#6d5446', wd * .75);
				line(ctx, [[body.x + d * r * 1.38, body.y - r * .38], [body.x + d * r * 1.34, body.y - r * .64]], '#6d5446', wd * .75);
			});
		}
		function face(ctx, head) {
			var r = head.r, x = head.x, y = head.y;
			ctx.fillStyle = 'rgba(232,128,110,.28)';
			[-.52, .52].forEach(function (e) { ctx.beginPath(); ctx.ellipse(x + e * r, y + r * .1, r * .15, r * .1, 0, 0, TAU); ctx.fill(); });
			/* морковка: крупный конус, кончик выступает за край головы */
			function carrot() {
				ctx.beginPath();
				ctx.moveTo(x - r * .08, y - r * .12);
				ctx.quadraticCurveTo(x + r * .5, y - r * .04, x + r * 1.22, y + r * .22);
				ctx.quadraticCurveTo(x + r * .5, y + r * .3, x - r * .08, y + r * .26);
				ctx.quadraticCurveTo(x - r * .24, y + r * .07, x - r * .08, y - r * .12);
			}
			carrot(); ctx.fillStyle = '#f07a2a'; ctx.fill();
			ctx.strokeStyle = '#c95a16'; ctx.lineWidth = Math.max(.8, r * .05); ctx.stroke();
			[.28, .58].forEach(function (t) { line(ctx, [[x + r * t, y + r * .01 + r * t * .08], [x + r * (t + .03), y + r * .13 + r * t * .08]], '#c95a16', Math.max(.7, r * .045)); });
		}
		function scarf(ctx, head, c) {
			var r = head.r, x = head.x, y = head.y + r * .72;
			var flow=Math.tanh(wind*1.6+.47),wave=Math.sin(age*.12+head.seed)*.19;
			ctx.save();ctx.translate(x,y);ctx.scale(r,r);
			var tx=.38+flow*1.23,ty=1.19-Math.abs(flow)*.55+wave;
			ctx.beginPath();ctx.moveTo(.12,.12);ctx.quadraticCurveTo(.29+flow*.52,.8-wave,tx-.17,ty);
			ctx.lineTo(tx+.17,ty-.08);ctx.quadraticCurveTo(.64+flow*.59,.52-wave,.62,.04);ctx.closePath();
			ctx.fillStyle=c[0];ctx.fill();
			for(var j=-1;j<2;j++)line(ctx,[[tx+j*.12,ty-.06],[tx+j*.12+flow*.14,ty+.11]],c[2],.055);
			ctx.restore();
			ctx.fillStyle = c[1]; ctx.beginPath();
			ctx.moveTo(x - r * .82, y - r * .14);
			ctx.quadraticCurveTo(x, y + r * .2, x + r * .82, y - r * .14);
			ctx.quadraticCurveTo(x + r * .98, y + r * .06, x + r * .8, y + r * .2);
			ctx.quadraticCurveTo(x, y + r * .56, x - r * .8, y + r * .2);
			ctx.quadraticCurveTo(x - r * .98, y + r * .06, x - r * .82, y - r * .14);
			ctx.fill();
		}
		function portrait(ctx, head) {
			var body=head.on, base=body.on||body, look=base.look||(base.look=nextLook());
			var k=look.kind,c=look.color,ink='#182942',white='#f6fbff',metal='#8aa6c9',gold='#ffc147';
			var dx=(gaze.x||0)-head.x,dy=(gaze.y||0)-head.y,dist=Math.hypot(dx,dy),near=gaze.active&&dist<105;
			var phase=age+base.seed*77, asleep=age-lastTouch>1650&&!base.peek&&!base.walking&&!base.rock,
			blink=asleep||base.nap||(phase%237)<7, scared=!!base.rock||look.mood===2;
			var gear=look.gear||0,hat=look.cap||c;
			if(look.mood===1)near=true;
			if(k===8&&!base.peek){
				ctx.save();ctx.translate(body.x+body.r*.65,body.y+.1*body.r);
				ctx.rotate(-.28+.3*Math.sin(phase*.076));ctx.scale(body.r,body.r);
				oval(.59,0,.68,.26,'#ed8037',-.45);oval(1.05,-.23,.22,.168,white,-.45);ctx.restore();
			}
			var pupil=gaze.active ? .085/Math.max(58,dist):0, human=k<4||k===17;
			function oval(x,y,a,b,color,angle) {
				ctx.beginPath();ctx.ellipse(x,y,a,b,angle||0,0,TAU);ctx.fillStyle=color;ctx.fill();
			}
			function poly(points,color) {
				ctx.beginPath();points.forEach(function(p,i){if(i)ctx.lineTo(p[0],p[1]);else ctx.moveTo(p[0],p[1]);});
				ctx.closePath();ctx.fillStyle=color;ctx.fill();
			}
			function eye(x,y,d) {
				if((blink||(look.mood===3&&d<0))&&!scared){line(ctx,[[x-.1,y],[x,y-.025],[x+.1,y]],ink,.061);return;}
				var a=scared ? .2:near ? .16:.133;
				oval(x,y,a,a*1.14,white);
				x+=dx*pupil*.76;y+=dy*pupil*.76;
				oval(x,y,.097,.117,k===14?'#30ddfc':ink);
				oval(x-.026,y-.044,.033,.039,white);
			}
			if(human){arms(ctx,body);buttons(ctx,body);face(ctx,head);if(k===0&&!gear)knit(ctx,head,hat);}
			else if(!base.peek){
				ctx.save();ctx.translate(body.x,body.y);ctx.scale(body.r,body.r);
				[-1,1].forEach(function(d){
					var wing=k===9||k===10||k===12||k===16;
					oval(.85*d,.01,wing ? .25:.17,wing ? .56:.26,k===9?ink:k===16?'#67cbd0':'#d7e9f8',d*(.43+.16*Math.sin(phase*.075)));
				});ctx.restore();
			}
			ctx.save();ctx.translate(head.x,head.y);ctx.scale(head.r,head.r);
			ctx.rotate(k===10 ? .32*Math.sin(phase*.035):asleep ? .16:(near ? .065*Math.sin(phase*.053):.022*Math.sin(phase*.032)));
			if((k===1&&!gear)||gear===2){
				ctx.save();ctx.rotate(.13);ctx.fillStyle='#324864';ctx.fillRect(-.59,-1.46,1.18,.92);
				ctx.fillStyle=hat[1];ctx.fillRect(-.59,-.91,1.18,.24);oval(0,-.61,1.06,.13,ink);ctx.restore();
			}
			if(k===2&&!gear){ctx.beginPath();ctx.arc(0,-.05,.94,Math.PI,TAU);ctx.lineWidth=.16;ctx.strokeStyle=hat[0];ctx.stroke();}
			if(k===3&&!gear){oval(.08,-.89,.95,.4,hat[0],-.15);oval(-.26,-.64,.76,.14,hat[1]);oval(.2,-1.26,.12,.1,hat[2]);}
			if((k===17&&!gear)||gear===3){
				poly([[-.77,-.54],[-.92,-1.37],[-.38,-.97],[0,-1.64],[.38,-.97],[.92,-1.37],[.77,-.54]],gold);
				line(ctx,[[-.7,-.64],[.7,-.64]],'#fff4b1',.11);oval(0,-.94,.13,.16,hat[1]);star(ctx,0,-1.6,.24+.09*Math.sin(phase*.1));
			}
			if(k>=18)oval(0,0,.98,.98,['#cca17c','#9daab9','#ee873d','#69788a','#f6fbff','#f5634a','#b97858','#c99c87','#bb8468','#b77543','#e9eff4','#ffcb8b','#fff1d1','#edbb9a','#f7f4df','#aca0de','#9bddff','#ecf6ff','#fff3fd','#aff8ff','#f2e8ff','#63dccc'][k-18]||coats[k-40]);
			if(k===8||k===13)oval(0,-.18,.96,.8,k===8?'#ef873c':'#bd7951');
			if(k===9){oval(0,-.09,1,.95,ink);oval(0,.29,.8,.58,white);}
			if(k===10)oval(0,-.08,.98,.89,'#a27c6f');
			if(k===12)oval(0,0,.98,.96,'#cbdfeb');
			if(k===16)oval(0,0,.99,.96,'#67cbd0');
			if(k===14||k===15){
				oval(0,-.05,.89,k===15 ? .77:.59,ink);oval(-.28,-.45,.38,.085,'#5485a9',-.28);
				if(k===14){line(ctx,[[0,-.9],[.16,-1.4]],metal,.09);oval(.16,-1.4,.15,.15,'#ff5773');}
				else{ctx.beginPath();ctx.arc(0,0,1.03,0,TAU);ctx.lineWidth=.1;ctx.strokeStyle='#c2eaff';ctx.stroke();}
			}
			[-1,1].forEach(function(d){
				if((k===2&&!gear)||k===14||k===15){oval(d*.94,-.06,.23,.39,hat[0]);oval(d*.99,-.12,.17,.28,hat[1]);}
				if(k===4){var a=d*(.22+.16*Math.sin(phase*.071+d*.65));oval(.47*d,-1.15,.26,.84,white,a);oval(.47*d,-1.25,.12,.56,'#ffaeb7',a);}
				if(k===5||k===7){oval(.73*d,-.73,.35,.35,k===7?ink:'#d7e8f7');oval(.73*d,-.73,.18,.18,k===7?'#405575':metal);}
				if(k===6||k===8||k===10||k===16){
					poly([[.21*d,-.74],[.91*d,-1.28],[.94*d,-.26]],k===6?'#d7e9f9':k===8?'#ef873c':k===10?'#916955':'#369fae');
					poly([[.47*d,-.73],[.81*d,-1.04],[.82*d,-.48]],k===16?gold:'#f7b19c');
				}
				if(k===7)oval(.4*d,-.1,.29,.34,ink,d*.5);
				if(k===8||k===9)oval(.39*d,.1,.47,.49,white);
				if(k===10){oval(.4*d,-.1,.44,.47,'#ffe7bc');oval(.4*d,-.1,.29,.31,gold);}
				if(k===11){oval(.87*d,-.44,.32,.61,'#926046',-.44*d);if(d===1)oval(.37,-.13,.34,.4,'#dbab73');}
				if(k===13){
					line(ctx,[[d*.45,-.66],[d*.64,-1.27],[d*.58,-1.6]],'#e4b585',.12);
					line(ctx,[[d*.63,-1.24],[d*.93,-1.38],[d*1.02,-1.58]],'#e4b585',.1);
					oval(d*.88,-.65,.19,.4,'#cf9866',d*.92);
				}
				if(k===16)poly([[d*.14,-.83],[d*.27,-1.33],[d*.48,-.83]],'#ffe59d');
				if(k===6||k===12)for(var j=0;j<3;j++)line(ctx,[[.45*d,.13+j*.1],[1.14*d,.02+j*.22]],ink,.044);
				if(k>=18)features(k,d,oval,poly,ink,white);eye(d*(human ? .32:.39),human?-.24:-.11,d);
				if(!human&&k!==14&&k!==15)oval(.59*d,.17,.14,.07,'#ffacb3');
			});
			if(k===9||k===10||k===23)poly([[-.19,.08],[.19,.08],[0,.36]],'#ff942c');
			else if(!human&&k!==14&&k!==15){
				oval(0,.28,.39,.255,white);
				if(k===13||k===16)oval(0,.19,.185,.15,k===13?'#ed354a':'#3aa8ab');
				else oval(0,.15,.138,.101,k===6||k===4?'#de7e88':ink);
			}
			if(k===24)line(ctx,[[0,.1],[0,.58],[.18,.76],[.33,.68]],'#965139',.25);
			var yy=human ? .41:.34,lip=k===14||k===15?'#7ceaff':ink;
			if(gear===4){
				ctx.strokeStyle=hat[0];ctx.lineWidth=.082;
				[-1,1].forEach(function(d){ctx.beginPath();ctx.arc(d*.37,human?-.24:-.11,.256,0,TAU);ctx.stroke();});
				line(ctx,[[-.12,human?-.24:-.11],[.12,human?-.24:-.11]],hat[0],.07);
			}
			if(asleep){
				ctx.fillStyle='#ceeaff';ctx.font='bold .46px system-ui';
				ctx.fillText('z',.93,-1.1-.1*Math.sin(phase*.04));ctx.fillText('Z',1.22,-1.48-.12*Math.sin(phase*.04));
			}else if(k===16&&phase%212<82){
				for(var puff=0;puff<4;puff++){
					var u=(phase%212-puff*8)/60;
					if(u>0&&u<1)oval(.2+u*1.4,.3-u*u*.9,.09+u*.32,.08+u*.19,'rgba(221,251,255,'+.52*(1-u)+')');
				}
			}
			if(k===14&&!asleep&&phase%190<75){line(ctx,[[-.18,.24],[-.1,.36],[.16,.19]],lip,.078);}
			else if(scared)oval(0,yy,.092,.114,lip);
			else line(ctx,[[-.17,yy],[0,yy+(near ? .13:.055)],[.17,yy]],lip,.048);
			ctx.restore();
			if(gear===1||gear===5)knit(ctx,head,hat);
			if(gear===5)for(var d=-1;d<=1;d+=2)dot(ctx,head.x+d*head.r*.66,head.y-head.r*1.12,head.r*.25,hat[1]);
            if(body.on)scarf(ctx,head,c);
		}
				var lastTouch=0,storm=0;
		function dot(ctx,x,y,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();}
		function glow(ctx,x,y,r,rgb,alpha){

			var g=ctx.createRadialGradient(x,y,0,x,y,r);
			g.addColorStop(0,'rgba('+rgb+','+alpha+')');g.addColorStop(1,'rgba('+rgb+',0)');
			ctx.save();ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);ctx.restore();
		}
		function shapeFill(ctx,points,color){
			ctx.beginPath();points.forEach(function(p,i){if(i)ctx.lineTo(p[0],p[1]);else ctx.moveTo(p[0],p[1]);});
			ctx.closePath();ctx.fillStyle=color;ctx.fill();
		}
		function pine(ctx,x,y,h){
			if(api.climate){api.climate.fir(ctx,api.climate,x,y,h,1,false,0);return;}
			ctx.save();ctx.translate(x,y);ctx.scale(h/60,h/60);
			ctx.fillStyle='#594040';ctx.fillRect(-2,-24,4,28);
			for(var j=0;j<3;j++){
				var a=-32-j*14,r=22-j*4;
				shapeFill(ctx,[[0,a],[-r,a+27],[0,a+23],[r,a+27]],'#174459');
				shapeFill(ctx,[[0,a],[-r,a+22],[-7,a+19],[0,a+23],[r,a+22]],'#abcfdf');
				shapeFill(ctx,[[0,a-2],[-r,a+19],[-5,a+16],[0,a+19],[r*.75,a+16]],'#f1faff');
			}ctx.restore();
		}
				var snowWhite='#f5fbff',timber='#332b40';
		function rect6(c,x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h);}
		function ell(c,x,y,a,b,col,rot){c.beginPath();c.ellipse(x,y,a,b,rot||0,0,TAU);c.fillStyle=col;c.fill();}

		// Cache only opaque, stationary geometry. Window lights, snow and smoke remain live.

		function accessory7(c,k,t){
if(k>=60)extra9(c,k,t);else if(k>=40)extra8(c,k,t);
 if(k===26||k===27){ell(c,0,-.8,1,.34,k===26?'#57bade':'#986237');if(k===26)dot(c,.6,-.84,.08,timber);else dot(c,.72,-.8,.22,'#ffdeae');}
 if(k===30)line(c,[[.8,-1.65],[-1,-1.65],[-2.2,-1.3+.36*Math.sin(t)]],'#e45867',.28);
 if(k===31)line(c,[[-.6,-1],[-1.4,0],[-3,0],[-3,-.4]],'#cd7943',.18);
 if(k===35){line(c,[[1.3,0],[1.3,-2.5]],'#a56e3a',.14);star(c,1.3,-2.5,.57);}
 if(k===36||k===33||k===39)[1,-1].forEach(function(d){ell(c,1.23*d,-1.32,.42,.99,k===33?'#63588f':k===39?'#54cfbf':'#f9b9e8',d*(.66+.38*Math.sin(t)));});
 if(k===36||k===37||k===39)for(var j=0;j<7;j++)star(c,1.35*Math.cos(t+j),-j*.4,.14);if(k===39)for(var j=0;j<4;j++)line(c,[[-1,-1.3],[-2,-1+Math.sin(t*.25+j)*.5],[-3,-1+j*.21],[-4,-1.3]],['#64ffd699','#48f8ff99','#8c9aff88','#ff98ff77'][j],.15);
}

function face9(k,d,o,p,ink,white){
 var col=coats[k-40],gold='#ffd77b',a=age*.02;
 if([60,61,62,63,64,68,70,74,78,82].includes(k)){o(.69*d,-.73,.31,.28,col);o(.69*d,-.74,.17,.13,'#ffb4a3');}
 if([63,68,69,75,77,64,62].includes(k))o(.38*d,.04,.41,.38,k===62?ink:'#fff5e0');
 if([65,69,75,77].includes(k)){p([[.18*d,-.7],[.84*d,-1.34+.08*Math.sin(a)],[.93*d,-.26]],col);o(.66*d,-.8,.09,.19,'#ffb5a5',.29*d);}
 if(k===69){o(.78*d,-1.29,.047,.22,ink,.2*d);for(var j=0;j<3;j++)o(.68*d,.12+j*.12,.06,.04,ink);}
 if(k===60||k===74)p([[.22*d,-.71],[.39*d,-1.49],[.61*d,-1.16],[1.08*d,-1.4],[.65*d,-.75]],k===60?'#784842':'#f1e2bb');
 if(k===61||k===70){o(.16*d,.28,.31,.26,'#d59d87');o(.26*d,.55,.09,k===70 ? .41:.16,white,.21*d);}
 if([65,66,67,73,80].includes(k)){o(.4*d,-.08,.41,.44,k===65?'#ffcd79':white);p([[0,.13],[.23*d,.24],[0,.49]],'#ffac47');if(k===66||k===80)p([[0,-.8],[d*.55,-1.4],[.6*d,-.69]],k===66?'#f64854':'#91f7ff');}
 if(k===71)p([[-.12,-.76],[.23,-1.83],[.12,-.72]],'#ffdf85');
 if(k===72||k===81){o(.94*d,.21,.53,.17,col,-d*.59);o(.11*d,-1,.056,.32,'#86ddff',d*.51);}
 if(k===76){o(.45*d,-1.12,.21,.86,col,d*.22);o(.45*d,-1.18,.087,.52,'#d1aef6',d*.22);}
 if(k===77||k===80)p([[d*.5,-.81],[d*1.12,-1.3],[d*.9,-.35]],'#cfedff');
 if(k===78||k===82)for(var j=0;j<4;j++)o(d*.22*j,-.97+.052*j,.26,.27,white);
 if(k===79||k===84){p([[-1,-.55],[.33,-1.78],[1,-.55]],k===79?'#cb4742':'#44307c');o(0,-.58,1.1,.12,gold);o(.33,-1.7,.14,.14,white);}
 if(k===83){o(.4*d,-.12,.31,.32,'#b67332');o(.4*d,-.12,.26,.27,'#ebffff');o(.16,-.95,.49,.21,'#784a39');}
}
function extra9(c,k,t){
 if([64,65,66,67,73,80,81].includes(k))[-1,1].forEach(function(d){ell(c,1.18*d,-1.09,.34,.92,coats[k-40],d*(1+.5*Math.sin(t)));});
 if(k===62)line(c,[[-1,-.5],[1,-1.5],[1.6,-1.45]],'#985832',.14);
 if(k===63)line(c,[[0,-2],[1,-1.7],[1.4,-2]],'#bdd564',.09);
 if(k===75||k===69||k===77)ell(c,-1.1,-.83,.41,.9,coats[k-40],-.7+.3*Math.sin(t));
 if(k===79||k===84){line(c,[[1.32,-.1],[.99,-2.62]],'#8f6045',.14);star(c,1,-2.63,.37);}
 if(k===83||k===67){dot(c,.58,-.8,.42,'#e4ad43');star(c,.58,-.8,.3);}
 if(k>=75)for(var j=0;j<4;j++)star(c,1.45*Math.sin(t+j),-j*.92,.17);
}
function pose9(c,k,x,y,r){
 var v=Math.sin(steps7*.026+k),u=Math.max(0,v);
 if([64,65,66,67,78,80,81].includes(k))return -55-v*34;
 if(k===68||k===61)return 1.8*r*u;
 if(k>=70&&k<=72){ell(c,x,y,2*r,4,'#7ec4ef');if(k===72)for(var j=-2;j<=2;j++)dot(c,x+j*4,y-r*4-12*u+j*j,2,'#83deff');}
 if(k===75||k===77)for(j=0;j<5;j++)dot(c,x-j*5,y-v*j,2,k===75?'#ff983a':'#85f6ff');
 if(k===76||k===69)return -u*18;
 return 0;
}

function fx9(c){
 crashes=crashes.filter(function(o){return o.s.on&&age-o.at<390;});crashes.forEach(function(o){
 var x=o.s.x+o.x,y=top(o.s,x),t=age-o.at,u=Math.min(1,t/80);
 c.save();c.globalAlpha=Math.min(1,(390-t)/75);
 if(o.k===2||o.k===6)for(var i=0;i<24;i++)star(c,x+Math.cos(i*3)*u*85,y-95*Math.sin(Math.PI*u)*(.4+.6*(i%4)/3),4*(1-u));
 if(o.k===3)ell(c,x,y,47*u,10,snowWhite);
 if(o.k===4)for(i=0;i<3;i++)dot(c,x+i*21*u,y-9-28*(1-u),14-i*2,snowWhite);
 if(o.k===5||o.k===7)mini(c,o.k===5?o.hero:60+Math.floor(o.at)%15,x+u*44,y-Math.sin(u*Math.PI)*63,10,false,true);
 if(t>34){ell(c,x-13,y-4,12,8,'#df4a67',-.25);dot(c,x-16,y-12,4,snowWhite);shapeFill(c,[[x+7,y],[x+24,y-12],[x+13,y+1]],'#ff9932');}
 c.restore();});
 var k=cursorMagic;if(!k||!gaze.active)return;
 if(k===5)glow(c,gaze.x,gaze.y,74,'255,216,139',.37);
 brush=brush.filter(function(p){return age-p.t<215;});
 brush.forEach(function(p,i){c.save();c.globalAlpha=.78*(1-(age-p.t)/215);
 if(k===3||k===10)crystal9(c,p.x,p.y,k===10?10:4);
 if(k===4)star(c,p.x,p.y,2+Math.sin(i));
 if(k===7)dot(c,p.x,p.y,5,snowWhite);
 if(k===8&&i%4===0){dot(c,p.x,p.y,4,'#a6cee8');for(var j=-1;j<2;j++)dot(c,p.x+j*4,p.y-6,1.7,'#adceeb');}
 c.restore();});
}
function crystal9(c,x,y,r){for(var j=0;j<6;j++)line(c,[[x,y],[x+r*Math.cos(j*TAU/6),y+r*Math.sin(j*TAU/6)]],'#b2eeff',1.3);}

        function daylight(){
            tone=api.climate?1-api.climate.night:0;
        }
function face8(k,d,o,p,ink,white){
 var col=coats[k-40],gold='#ffd379',pink='#ffafb4';
 if([40,41,42,44,45,51,52,54,59].includes(k)){o(.73*d,-.73,k===51 ? .44:.26,k===51 ? .43:.27,col);o(.73*d,-.74,k===51 ? .31:.14,k===51 ? .28:.15,pink);}
 if([43,45,46,47,53,54,55,58].includes(k)){p([[.17*d,-.67],[.8*d,-1.34],[.94*d,-.36]],col);o(.69*d,-.84,.113,.23,k===55?'#4fa693':pink,d*.25);}
 if([41,43,45,52,53].includes(k))o(.44*d,-.09,.38,.32,k===52?'#273452':'#fff3d8',d*.34);
 if([40,42,46,54].includes(k))o(.25*d,.22,.46,.39,k===40?'#956346':'#fff6dc');
 if(k===40){o(0,-1.04,.36,.32,'#ff912a');o(.17,-1.35,.17,.08,'#67b172',-.36);}
 if([41,53].includes(k))o(.21*d,-.69,.06,.24,'#78483f',d*.27);
 if(k===44||k===59){p([[.33*d,-.71],[.5*d,-1.63],[.66*d,-1.19],[1.1*d,-1.47],[.77*d,-.87]],k===59?gold:'#805644');if(k===59)o(0,-.7,.14,.14,'#fff3a7');}
 if(k===47)o(.43*d,-1.01,.16,.53,'#79645f',d*.27);
 if(k===48||k===49||k===50){o(.35*d,-.02,.47,.59,white);p([[0,.29],[d*.25,.12],[0,-.01]],'#ffa138');}
 if(k===55){o(d*.38,-.88,.5,.28,'#288166',d*.46);o(d*.31,-.85,.1,.1,'#e8445b');}
 if(k===56||k===58)for(var j=0;j<4;j++)o(d*(.42+.2*j),-.77+.19*j,.24,.55,k===56?'#5cdbc8':'#cdf0ff',d*(.45+j*.24));
 if(k===57)p([[0,-.85],[.46*d,-1.4],[.88*d,-.7],[.66*d,-.23]],'#cffaff');
}
function extra8(c,k,t){
 if(k===41||k===45||k===52||k===54)for(var i=0;i<5;i++)dot(c,-.9-i*.17,-.6-i*.2+Math.sin(t)*.12,.36,i%2?'#ffdebc':coats[k-40]);
 if(k===49||k===50||k===56||k===58)[-1,1].forEach(function(d){ell(c,d*1.23,-1.3,.38,.98,coats[k-40],d*(1+.45*Math.sin(t)));});
 if(k===46)line(c,[[.13,-1.94],[.92,-1.8],[1.42,-2.16+.2*Math.cos(t)]],'#258855',.13);
 if(k===41)ell(c,.58,-.87+.51*Math.sin(t),.27,.41,'#a86634');
 if(k===55){line(c,[[1.27,0],[1.27,-2.6]],'#874d32',.16);pine(c,1.27,-2.11,1.46);}
 if(k>=56)for(var j=0;j<6;j++)star(c,Math.sin(j+t)*1.42,-j*.54,.2);
}
function pose8(c,k,x,y,r){
 var v=Math.sin(steps7*.033+k),u=Math.max(0,v);
 if(k===55){var q=steps7%240/240;pine(c,x-24,y,12+q*26);}if(k===57)for(var j=0;j<4;j++)rect6(c,x-12+j*6,y-6-Math.abs(Math.sin(steps7*.026+j))*26,5,5,'#bdfaff');
if(k===40||k===42||k===50){ell(c,x,y,2*r,.47*r,'#77cdee');if(k===40)for(var j=0;j<3;j++)dot(c,x+j*6,y-23-u*14-j*4,4,'#e4faff77');}
 if(k===43&&v>.25)text7(c,window._?window._('А-у-у'):'А-у-у',x,y-r*4,10);
 if(k===44||k===54||k===59)for(var i=0;i<5;i++)star(c,x-i*5,y-i*r*.53+v*5,1.9);
 if(k===47||k===53)return -60*u;
 if(k===49||k===56||k===58)return -55-26*v;
 if(k===51)return u*r*1.8;
 if(k===52||k===54)return -u*13;
 return 0;
}

// Follow the live height field, including tracks dug since the previous frame.

function features(k,d,oval,poly,ink,white){
if(k>=60){face9(k,d,oval,poly,ink,white);return;}if(k>=40){face8(k,d,oval,poly,ink,white);return;}if(k>=25){
 var tint=['#664663','#95593e','#b56a32','#505974','#e79749','#f1ceb1','#c38161','#fafcff','#695395','#599fe8','#5769ca','#fea6cb','#86e3ed','#c1a8ff','#32cabb'][k-25];
 if(k===25)for(var j=0;j<7;j++){var a=j*.29;poly([[d*Math.sin(a-.21)*.8,-Math.cos(a-.21)*.8],[d*Math.sin(a)*1.46,-Math.cos(a)*1.46],[d*Math.sin(a+.21)*.8,-Math.cos(a+.21)*.8]],tint);oval(d*Math.sin(a)*1.42,-Math.cos(a)*1.42,.09,.08,white);}
 if(k<=29||k===32){oval(d*.76,-.72,.26,.26,tint);oval(d*.76,-.72,.14,.14,'#ffc0b1');oval(d*.65,.22,k===29 ? .43:.27,k===29 ? .41:.26,k===29?'#ffcd81':tint);}
 if(k===26)for(var j=0;j<3;j++)oval(.77*d,.08+j*.105,.31,.022,ink,d*j*.08);
 if(k===27)oval(.092*d,.5,.083,.15,white);
 if(k===28)oval(d*.42,-.22,.19,.68,ink,-d*.33);
 if([30,31,33,38,39].includes(k)){poly([[d*.3,-.67],[d*.8,-1.47],[d*.95,-.37]],tint);oval(d*.7,-.85,.077,.22,'#ffa9ae',d*.3);}
 if([30,31,32,38].includes(k))for(var j=0;j<4;j++)oval(d*j*.215,-.92+j*.043,.23,k===32 ? .32:.21,j%2&&k===38?'#ffadd2':tint);
 if(k===33)poly([[d*.7,-.27],[d*1.52,-.96],[d*1.38,-.24],[d*1.12,-.36],[d*1.04,.03]],tint);
 if(k===34){oval(d*.89,.21,.53,.19,tint,-d*.4);oval(d*.17,-1.06,.08,.28,'#83deff',d*.7);oval(d*.42,-1.33,.095,.1,tint);}
 if(k===35){poly([[-1,-.63],[.41,-1.83],[1,-.63]],tint);oval(0,-.64,1.14,.12,'#ffcb71');oval(.32,-1.24,.11,.11,white);oval(.26*d,.53,.29,.45,white);}
 if(k===36||k===37){for(var j=0;j<3;j++)oval(d*(.54+.22*j),-.66,.17,.56,tint,d*(.32+j*.52));oval(0,-.73,.14,.21,'#fff09a');}
 if(k===38)poly([[-.17,-.87],[0,-1.79],[.17,-.87]],'#ffca62');
 if(k===39){poly([[d*.21,-.74],[d*.43,-1.53],[d*.55,-.71]],'#ffe6ac');for(var j=0;j<3;j++)poly([[d*.84,-.58+j*.31],[d*1.31,-.77+j*.39],[d*.9,-.24+j*.31]],tint);}
}

			if(k===18){
				for(var i=0;i<5;i++){var a=.33*i;poly([[d*Math.sin(a-.21)*.84,-Math.cos(a-.21)*.84],[d*Math.sin(a)*1.25,-Math.cos(a)*1.25],[d*Math.sin(a+.21)*.84,-Math.cos(a+.21)*.84]],'#784738');}
				oval(.75*d,-.59,.19,.19,'#b66f51');
			}
			if(k===19||k===20||k===7){if(k!==7)oval(.73*d,-.79,.27,.25,k===20?'#ad5623':ink);}
			if(k===19)oval(.45*d,-.12,.52,.245,'#364354',-.28*d);
			if(k===20){oval(.57*d,-.81,.18,.39,'#d26021',d*.15);oval(.66*d,.07,.29,.26,'#fff0c4');}
			if(k===21||k===22){
				poly([[d*.23,-.76],[d*.79,-1.34],[d*.92,-.27]],k===21?'#52657c':'#d7eaff');
				poly([[d*.47,-.74],[d*.74,-1.06],[d*.78,-.56]],'#efacac');
				oval(.4*d,.06,.43,.48,white);
			}
			if(k===23){oval(.46*d,-.31,.45,.47,ink);poly([[0,.05],[0,.28],[.28*d,.16]],'#efb16b');}
			if(k===24){
				oval(.9*d,-.18,.36,.48,'#99523b');
				oval(.9*d,-.18,.23,.33,'#f3a286');
				poly([[d*.29,.22],[d*.46,.48],[d*.73,.15],[d*.46,.73],[d*.19,.39]],white);
			}
		}
		function mini(c,k,x,y,r,turn,move){

if(k>=60&&move)y+=pose9(c,k,x,y,r);else if(k>=40&&move)y+=pose8(c,k,x,y,r);
			var phase=steps7*.092+k,q=(steps7+k*98)%420,hop=0;
			if(move&&k===4)hop+=Math.abs(Math.sin(phase*.61))*r*1.1;
			if(move&&k===8&&q>313)hop-=Math.sin((q-313)/107*Math.PI)*r*1.9;
			if(move&&k===6&&q<64)hop+=Math.sin(Math.PI*q/64)*r*.9;
			if(k===10&&move)y-=Math.sin(Math.PI*q/420)*r*3;
			if(move&&k===9&&q>95&&q<318){
				var slideX=clamp(x+Math.sin((q-95)*Math.PI/223)*r*2,r,w-r);
				x=slideX;
			}
			x=clamp(x,r,w-r);

			c.save();c.translate(x,y);
			if(k===56&&move)c.globalAlpha*=.62+.37*Math.sin(steps7*.022);if(k===8&&move){c.beginPath();c.rect(-5*r,-9*r,10*r,9*r+1);c.clip();}
			if(k===33&&move&&Math.sin(steps7*.012)>.75){line(c,[[-14,-3*r],[14,-3*r]],'#9e684c',2);c.translate(0,-3*r);c.rotate(Math.PI);}c.scale(turn?-r:r,r);
if(move){var wave9=Math.sin(phase);c.translate(0,-.12*Math.abs(wave9));c.rotate(.049*wave9);}c.translate(0,-hop/r);
			var glide=move&&(k===9||k===48||k===42)?clamp(Math.min((q-95)/30,(318-q)/30),0,1):0;
			if(k===8&&q>313&&move)c.rotate(Math.sin((q-313)/107*Math.PI)*1.4);
			if(move&&(k===45||k===52))c.rotate(Math.max(0,Math.sin(steps7*.019))*.95);if(k===13)c.rotate(.18*Math.max(0,Math.sin(phase*.28)));
			if(k===11||k===21||k===19||k===20){
				var wag=.42*Math.sin(phase*1.8);
				ell(c,-.96,-1.03,.31,.89,k===19?'#465776':k===20?'#cd672e':snowWhite,-.58+wag);
				if(k===19)line(c,[[-1.42,-1.19],[-.92,-1.45]],'#d2dfea',.18);
			}
			for(var j=-1;j<2;j+=2)ell(c,.47*j+(move ? .2*Math.cos(phase):0),-.1+(move ? .09*j*Math.sin(phase):0),.34,.19,k===9?'#ffaf41':'#bfdaec');
			c.translate(0,-.96);c.rotate(glide*1.24);c.translate(0,.96);
			ell(c,0,-.94,.92,1,k===23?'#de4855':k===9?timber:'#d7e9f8');
			if(k!==23)ell(c,.07,-.82,.73,.77,snowWhite);
			if(k===16||k===10||k===23){for(j=-1;j<=1;j+=2)ell(c,j*1.05,-1.08,.24,.68,k===16?'#60daca':'#576b86',j*(.95+.58*Math.sin(phase)));}
			if(k===5&&!move){line(c,[[.5,-1],[1.55,-2.16],[1.86,.34]],'#dca454',.1);dot(c,1.86,.23,.13,'#ec4f54');}
			if(k===14){var v=.48*Math.sin(phase);line(c,[[.4,-1.44],[1.25+v,-.2]],'#ce9755',.15);rect6(c,1+v,-.49,.62,.48,'#779bb9');}
			if(k===20)ell(c,0,-.81+.7*Math.max(0,Math.sin(phase*.4)),.31,.4,'#814927',.4);
			if(k===6&&q<64)star(c,.72,-3.3,.32);
			if(k===16){ell(c,.9,.09,1,.13,'#88d8ff');}
			if(k===0||k===1||k===6){line(c,[[.56,-1.2],[1.26,-1.56],[1.37+.27*Math.sin(phase*2),-2.1]],'#e5b983',.135);}
			accessory7(c,k,phase);c.scale(1/r,1/r);
			var body={x:0,y:-r,r:r,seed:1.75,walking:true,look:costume(k,prefs.styles[k]||[k%5,k%5,0,0])};
var h={x:0,y:-r*2.15,r:r*.85,seed:1.71,tidy:true,on:body};
			ell(c,0,h.y,h.r,h.r,'#e4f2ff');portrait(c,h);
			if(prefs.breath&&!lite&&q%120<60){var u=q%120/60;dot(c,(.5+u)*r,(-1.94-u*.66)*r,r*(.09+.32*u),'rgba(222,247,255,'+.57*(1-u)+')');}
			c.restore();
		}

        // Independent, low-frequency scenery events. Never dispatch the former world/game engine.
        var ambientEvent=null,ambientNext=0;
        function ambientReset(){ambientEvent=null;ambientNext=0;}
        function ambientTick(dt,animate){
            if(!prefs.ambientEvents||!animate){ambientReset();return;}
            if(!ambientNext)ambientNext=age+Math.floor(5300+Math.random()*4100);
            if(ambientEvent){
                if(api.climate&&!api.climate.animals&&[1,4,6,8].indexOf(ambientEvent.i)>=0){ambientEvent=null;}
                else {ambientEvent.t+=dt;if(ambientEvent.t>=430)ambientEvent=null;}
            }
            if(!ambientEvent&&age>=ambientNext){
                var pool=api.climate&&!api.climate.animals?[2,5]:[1,2,4,5,6,8];
                ambientEvent={i:pool[Math.floor(Math.random()*pool.length)],t:0};
                ambientNext=age+Math.floor(5300+Math.random()*4100);
            }
        }
        function ambientDraw(c){
            var p=ambientEvent;if(!p)return;
            var r=clamp(14*Math.min(1,w/900),7,15),i,x,y,t,u;
			if(p.i===2)for(i=0;i<12;i++){
				u=((age+i*61)%112)/112;x=w*((i*.273)%1)-u*128;y=viewH()*(.04+((i*.231)%1)*.32)+u*65;
				c.save();c.globalAlpha=Math.sin(u*Math.PI);line(c,[[x,y],[x+38,y-20]],'#bbe0ff88',1.25);star(c,x,y,4);c.restore();
			}
            t=p.t/430;x=(w+260)*t-130;y=viewH()*.18+Math.sin(t*TAU*2)*23;
				if(p.i===1){
					for(i=0;i<3;i++){line(c,[[x+45*i,y],[x+45*i+46,y-4]],'#ffc271',1.6);mini(c,13,x+45*i+45,y-4,r*.82,false,true);}
					mini(c,0,x-12,y,r*1.1,false,false);
					shapeFill(c,[[x-52,y-20],[x+20,y-12],[x+9,y+7],[x-39,y+7]],'#d42e48');
					line(c,[[x-42,y+10],[x+17,y+10],[x+26,y+1]],'#f2c56f',3);
				}
				if(p.i===4){mini(c,16,x,y,r*1.8,false,true);for(i=0;i<8;i++)star(c,x-i*12,y+Math.sin(t*35+i)*6,3-i*.32);}
				if(p.i===5)for(i=0;i<5;i++){
					u=((p.t+39*i)%130)/130;x=w*(.12+i*.19);y=viewH()*(.14+i%3*.1);
					c.save();c.globalAlpha=1-u;
					for(var j=0;j<20;j++){var theta=j*TAU/20,z=85*Math.sqrt(u);line(c,[[x+Math.cos(theta)*z*.85,y+Math.sin(theta)*z*.85+u*u*43],[x+Math.cos(theta)*z,y+Math.sin(theta)*z+u*u*43]],['#ffc063','#77fae8','#f490c8'][i%3],2);}
					c.restore();
				}
				if(p.i===6||p.i===8)for(i=0;i<6;i++){
					x=t*(w+430)-24-i*69;if(x<0||x>w)continue;
					if(p.i===8)mini(c,9,x,top(floor,x),r,false,false);
					else mini(c,13,x,top(floor,x)-Math.abs(Math.sin(age*.12+i))*5,r,false,true);
				}
        }

function ornaments(ctx){
			ctx.save();
			if(prefs.lights){
				for(var x=-20;x<w+150;x+=150){
					ctx.strokeStyle='#4b7693';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(x,0);ctx.quadraticCurveTo(x+75,30,x+150,0);ctx.stroke();
					for(var j=0;j<6;j++){
						var f=(j+.5)/6,px=x+150*f,py=60*f*(1-f)+3;
						var col=['255,130,137','255,206,113','121,239,210','145,186,255'][Math.floor((px+20)/25)%4];
						glow(ctx,px,py,12,col,.43+.21*Math.sin(age*.04+j));dot(ctx,px,py,2.55,'rgb('+col+')');
					}
				}
			}

			ctx.restore();
		}

		var age=0,wind=0,gaze={active:false},lite=false,slow=0,nextPeek=230,visitor=null;
		var sky=api.world?null:document.createElement('canvas'), skyCtx=sky&&sky.getContext('2d'),skyFrame=-100;
		if(sky){sky.setAttribute('aria-hidden','true');
		sky.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none';
		document.body.insertBefore(sky,document.body.firstChild);}
		function aurora(dark){
			if(!dark||!prefs.aurora){sky.hidden=true;skyFrame=-100;return;}
			sky.hidden=false;
			if(age-skyFrame<(lite?12:5))return;
			skyFrame=age;
			var width=lite?100:220,h=lite?64:124;
			if(sky.width!==width){sky.width=width;sky.height=h;}
			var a=skyCtx,t=age*.003;
			a.clearRect(0,0,width,h);
			for(var j=0;j<2;j++){
				var g=a.createLinearGradient(0,-h*.35,0,h*.14),rgb=[['46,232,193','129,110,255'],['182,108,255','112,128,255'],['45,166,255','90,230,242'],['255,131,185','193,117,248']][prefs.hue][j];
				[0,.43,.69,.76,1].forEach(function(stop,i){
					g.addColorStop(stop,'rgba('+rgb+','+[0,.09,.19,.16,0][i]+')');
				});
				for(var i=0;i<width;i++){
					var u=i/width, y=h*(.17+.115*j+.085*Math.sin(u*7+t+j*2)+.052*Math.cos(u*11-t*.62)+.025*Math.sin(u*17+t));
					a.save();a.translate(i,y);a.globalAlpha=.6+.16*Math.cos(u*32+t)+.1*Math.sin(i*.65+t);
					a.fillStyle=g;a.fillRect(0,-h*.36,1,h*.52);a.restore();
				}
			}
		}
		function star(ctx,x,y,r){
			ctx.save();ctx.translate(x,y);ctx.fillStyle='#fff';ctx.beginPath();
			for(var i=0;i<8;i++){var a=i*Math.PI/4,d=i%2?r*.22:r;ctx.lineTo(Math.cos(a)*d,Math.sin(a)*d);}
			ctx.closePath();ctx.fill();ctx.restore();
		}
		function crystal(ctx,f){
			ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.p*.58);ctx.strokeStyle=ctx.fillStyle;
			ctx.lineWidth=lite ? .85:1;ctx.beginPath();
			for(var j=0;j<6;j++){
				ctx.rotate(Math.PI/3);ctx.moveTo(0,0);ctx.lineTo(0,f.r);
				ctx.moveTo(-.28*f.r,.8*f.r);ctx.lineTo(0,.54*f.r);ctx.lineTo(.28*f.r,.8*f.r);
			}
			ctx.stroke();ctx.restore();
		}
		function glitter(ctx,s){
			var step=lite?19:11;
			for(var i=3;i<s.cur.length-1;i+=step){
				var u=Math.sin(age*.043+i*23+s.x*.047);
				if(u<.74||s.cur[i]<3)continue;
				ctx.globalAlpha=(u-.74)*3.65;
				star(ctx,s.x+i*CELL,baseY(s,s.x+i*CELL)-s.cur[i]-1,1+ctx.globalAlpha*3.1);
			}
			ctx.globalAlpha=1;
		}
		function peek(s,rx,delay){
			visitor={surface:s,x:rx,at:age+delay,kind:4+Math.floor(rnd(0,10)),seed:rnd(0,TAU)};
			nextPeek=age+delay+rnd(550,950);
		}
		function showPeek(ctx){
			if(!visitor)return;
			var p=visitor,s=p.surface,x=s.x+p.x,t=age-p.at;
			if(t>188||!s.on||x>w){visitor=null;return;}
			if(t<0||height(s,x)<5)return;
			var amount=Math.min(1,t/33,(188-t)/32);
			amount=amount*amount*(3-2*amount);
			var r=clamp(height(s,x)*.58,9,lite?13:18);
			var base={peek:true,seed:p.seed,look:{kind:p.kind,color:colors[1]}};
			var head={x:x+2*Math.sin(t*.06),y:top(s,x)+r*(2.2-2.55*amount),r:r,seed:p.seed,on:base,tidy:true};
			ctx.save();ctx.beginPath();ctx.rect(s.x,0,s.w,baseY(s,x));ctx.clip();blob(ctx,head,whiteIce,null);portrait(ctx,head);ctx.restore();
		}
		var whiteIce='#edf7ff';
		function rock(topBall){
			var b=topBall;
			while(b){b.rock=topBall;b=b.on;}
			topBall.timer=0;
		}
		function wobble(b,dt){
			if(b!==b.rock)return;
			b.timer+=dt;
			var list=[],o=b;
			while(o){list.unshift(o);o=o.on;}
			if(list.length!==4||!list[0].surf||!list[0].surf.on){
				balls.forEach(function(q){if(q.rock===b)q.rock=null;});return;
			}
			if(b.timer>=31){list.forEach(function(q){q.rock=null;});collapse(b);return;}
			settle(list[0]);
			var swing=Math.sin(b.timer*.41)*(.045+.006*b.timer);
			for(var j=1;j<4;j++){
				o=list[j];var a=swing*j*.47, gap=(o.r+o.on.r)*.75;
				o.x=o.on.x+gap*Math.sin(a);o.y=o.on.y-gap*Math.cos(a);
			}
		}
		function curvedDrift(ctx,s,dark) {
			var i,x,y,n=s.cur.length,depth=1,span=s.w;
			for(i=0;i<n;i++)depth=Math.max(depth,s.cur[i]);
			var low=Math.max.apply(Math,s.profile.y),g=ctx.createLinearGradient(0,s.y-depth,0,s.y+low+2);
			g.addColorStop(0,'#ffffff');g.addColorStop(.55,'#edf6ff');g.addColorStop(1,dark?'#c1d5ed':'#ccdeef');
			ctx.save();ctx.beginPath();ctx.moveTo(s.x,top(s,s.x));
			for(i=1;i<n;i++){x=s.x+Math.min(span,i*CELL);ctx.lineTo(x,top(s,x));}
			ctx.strokeStyle=dark?'rgba(255,255,255,.95)':'rgba(125,162,200,.65)';ctx.lineWidth=1.5;ctx.stroke();
			for(i=s.profile.y.length-1;i>=0;i--){x=s.x+i*s.profile.step;ctx.lineTo(x,baseY(s,x)+1);}
			ctx.closePath();ctx.fillStyle=g;ctx.fill();ctx.clip();
			ctx.beginPath();ctx.moveTo(s.x,baseY(s,s.x)+1);
			for(i=0;i<n;i++){x=s.x+Math.min(span,i*CELL);ctx.lineTo(x,baseY(s,x)-s.cur[i]*(.45+.15*Math.sin(i*CELL*.029+1)));}
			for(i=s.profile.y.length-1;i>=0;i--){x=s.x+i*s.profile.step;ctx.lineTo(x,baseY(s,x)+1);}
			ctx.closePath();ctx.fillStyle='rgba(255,255,255,.33)';ctx.fill();
			// Native cards retain the original light ridges on deposited heaps.
			if(s.rounded)for(i=2;i<n-2;i++){
				var excess=s.cur[i]-s.cap[i];
				if(excess<7||s.cur[i]<s.cur[i-1]||s.cur[i]<=s.cur[i+1])continue;
				x=s.x+i*CELL;y=top(s,x);
				var reach=Math.min(42,excess*.94),base=baseY(s,x);
				var ice=ctx.createLinearGradient(0,y,0,base);
				ice.addColorStop(0,'#ffffff');ice.addColorStop(.42,'rgba(255,255,255,.92)');ice.addColorStop(1,'rgba(195,219,248,0)');
				ctx.fillStyle=ice;ctx.beginPath();ctx.moveTo(x-reach,baseY(s,x-reach));
				ctx.bezierCurveTo(x-reach*.52,y+excess*.25,x+reach*.43,y+excess*.11,x+reach*1.35,baseY(s,x+reach*1.35));ctx.fill();
			}
			ctx.fillStyle='#fff';for(i=2;i<n-2;i+=5){if(s.cur[i]<6)continue;x=s.x+i*CELL;ctx.globalAlpha=.45+.35*Math.sin(i*7);ctx.beginPath();ctx.arc(x,baseY(s,x)-s.cur[i]*(.55+.3*Math.cos(i*1.7)),.85,0,TAU);ctx.fill();}
			ctx.restore();
		}
		function drift(ctx, s, fill, dark) {
			if(s.profile){curvedDrift(ctx,s,dark);return;}
			var i, x, y, n = s.cur.length, depth = 1;
			for (i = 0; i < n; i++) depth = Math.max(depth, s.cur[i]);
			var g = ctx.createLinearGradient(0, s.y - depth, 0, s.y + 2);
			g.addColorStop(0, '#ffffff'); g.addColorStop(.55, '#edf6ff');
			g.addColorStop(1, dark ? '#c1d5ed' : '#ccdeef');
			ctx.save(); ctx.beginPath(); ctx.moveTo(s.x, s.y - s.cur[0]);
			for (i = 1; i < n; i++) {
				x = Math.min(s.w, i * CELL); y = s.y - s.cur[i];
				var prev = (i - 1) * CELL;
				ctx.quadraticCurveTo(s.x + prev, s.y - s.cur[i - 1], s.x + (prev + x) / 2, s.y - (s.cur[i - 1] + s.cur[i]) / 2);
			}
			ctx.lineTo(s.x + s.w, s.y - s.cur[n - 1]);
			ctx.strokeStyle = dark ? 'rgba(255,255,255,.95)' : 'rgba(125,162,200,.65)';
			ctx.lineWidth = 1.5; ctx.stroke();
			var bottom = s === floor ? s.y + api.height : s.y + 1;
			ctx.lineTo(s.x + s.w, bottom); ctx.lineTo(s.x, bottom); ctx.closePath();
			ctx.fillStyle = g; ctx.fill(); ctx.clip();
			// Полупрозрачная кромка повторяет все следы мыши.
			ctx.beginPath(); ctx.moveTo(s.x, bottom);
			for (i = 0; i < n; i++) {
				x = Math.min(s.w, i * CELL);
				ctx.lineTo(s.x + x, s.y - s.cur[i] * (.45 + .15 * Math.sin(x * .029 + 1)));
			}
			ctx.lineTo(s.x + s.w, bottom); ctx.fillStyle = 'rgba(255,255,255,.33)'; ctx.fill();
			// Светлые передние гребни рисуем только на свежей кучке.
			for (i = 2; i < n-2; i++) {
				var excess = s.cur[i] - s.cap[i];
				if (excess < 7 || s.cur[i] < s.cur[i-1] || s.cur[i] <= s.cur[i+1]) continue;
				x = s.x + i*CELL; y = s.y - s.cur[i];
				var span = Math.min(42, excess * .94);
				var ice = ctx.createLinearGradient(0,y,0,s.y);
				ice.addColorStop(0,'#ffffff'); ice.addColorStop(.42,'rgba(255,255,255,.92)'); ice.addColorStop(1,'rgba(195,219,248,0)');
				ctx.fillStyle = ice; ctx.beginPath(); ctx.moveTo(x-span, s.y);
				ctx.bezierCurveTo(x-span*.52, y+excess*.25, x+span*.43, y+excess*.11, x+span*1.35, s.y);
				ctx.fill();
			}
			ctx.fillStyle = '#fff';
			for (i = 2; i < n - 2; i += 5) {
				if (s.cur[i] < 6) continue;
				ctx.globalAlpha = .45 + .35 * Math.sin(i * 7);
				ctx.beginPath(); ctx.arc(s.x + i * CELL, s.y - s.cur[i] * (.55 + .3 * Math.cos(i * 1.7)), .85, 0, TAU); ctx.fill();
			}
			ctx.restore();
		}

		function flake(f, initial, index) {
			f.x = rnd(0, w); f.y = initial ? rnd(0, viewH()) : rnd(-20, -2);
			if(initial){f.plane=index%10<4?0:index%10<8?1:2;f.ice=f.plane===2 && index%(lite?40:20)===9;}
			f.d=[.16,.52,.95][f.plane]; f.r=f.ice?rnd(4.5,7.5):rnd(.54,1.02)+f.d*1.32;
			f.v=rnd(.16,.3)+f.d*.78; f.p = rnd(0, TAU); f.vx = f.vy = 0;
			return f;
		}

		function drawBalls(ctx,fill){
			balls.forEach(function (b) { b.above = null; b.tidy = !!b.on; });
			balls.forEach(function (b) { if (b.on) { b.on.above = b; b.on.tidy = true; } });
			/* руки растут из среднего комка (или из нижнего, если комков два) и лежат позади головы */
			var candidate=balls.find(function(q){return q.on&&!q.above&&!q.dying;});
			if(candidate!==perch){perch=candidate;perchAt=age;}
			var sorted = balls.slice().sort(function (a, b) { return b.y - a.y; });
			sorted.forEach(function (b) {
				blob(ctx, b, fill, b.above);
			});
			sorted.forEach(function (b) {
				if (b.dying || !b.on || (b.above && b.above!==b.rock) || b.rock===b) return;
				portrait(ctx, b);
				if(api.climate&&api.climate.animals&&!held&&b.on&&b===perch){
					var flight=clamp((age-perchAt)/95,0,1);
					api.climate.perch(ctx,b.x+35*(1-flight),b.y-b.r-4-(1-flight)*45,age/60,flight<1);
				}
			});
		}
		startGallery();
		return {
			resize: function (width) { w = width; ledgeAge = 999; skyFrame=-100; },
			update: function (dt, now, animate, pointer, cfg) {
				var i, j, s, f, b, dx, dy, d, pull, growthDt=snowGrowthStep(dt,now,animate);
				api.aurora=prefs.aurora;api.auroraHue=prefs.hue;
				if(animate){adaptDetail(dt);frame8+=dt;}else{frame8=0;}
if(animate)age+=dt;
				if(age-lastCheck>=75||!animate){lastCheck=age;daylight();}
                if(animate)steps7+=dt;ambientTick(dt,animate);
				storm=prefs.storm&&animate?Math.pow(.5+.5*Math.cos((age-770)*TAU/1740),10):0;
				slow=clamp(slow+(dt>1.55?1:-.35),0,100);
				var cheap=quality8()===0||!api.world&&(prefs.economy===1||prefs.economy===0&&(w<=767||slow>45||(navigator.hardwareConcurrency||8)<=4));
				if(cheap!==lite){lite=cheap;flakes.length=0;skyFrame=-100;}
				gaze=cfg.interaction&&animate?pointer:{active:false};
                cursorMagic=prefs.magic&&cursorOver&&pointer.type==='mouse'&&gaze.active&&!held&&playable()&&!document.querySelector('dialog[open],.nf-world[open],.nf-modal.show')?prefs.magic:0;
                if(cursorMagic&&document.querySelector('.nf-pop.open')){
                    var hovered=document.elementFromPoint(gaze.x,gaze.y);
                    if(!hovered||hovered.closest(INTERACTIVE+',.nf-pop,.nf-modal,.modal,.dropdown-menu,.cbi-dropdown,nav,header,#nf-sheet'))cursorMagic=0;
                }
                if(!cursorMagic)brush.length=0;
                else if(!brush.length||Math.hypot(brush[brush.length-1].x-gaze.x,brush[brush.length-1].y-gaze.y)>5){
                    var bx=gaze.x,by=gaze.y;brush.push({x:bx,y:by,t:age});if(brush.length>110)brush.shift();
                    if(cursorMagic===9&&by>top(floor,bx)-16)dig(floor,bx,by,17);
                    if(cursorMagic===7&&by>top(floor,bx)-22){var bi=Math.round(bx/CELL);if(floor.cur[bi]!=null)floor.cur[bi]=Math.max(floor.cur[bi],Math.min(Math.max(64,floor.cap[bi]+14),floor.cur[bi]+4));}
                }
				wind=storm*2.7+(cfg.wind-30)*.009+cfg.wind*.037*Math.pow(.5+.5*Math.sin(age*.014),3)*Math.sin(age*.008+1);
				weather8(animate,dt);
				if(api.climate){
					wind+=api.climate.wind*.75;
					if(api.climate.mode==='clear'||api.climate.actual)storm=0;
					if((api.climate.month===2||api.climate.t-api.climate.gust<7)&&api.climate.snow) storm=Math.min(1,storm+Math.max(0,api.climate.wind)*.4);
				}
layout(dt);if(animate)winterTick(dt,cfg);
				if(visitor&&(age-visitor.at>188||(api.climate&&!api.climate.animals)))visitor=null;
                if(animate&&(!api.climate||api.climate.animals)&&age>nextPeek&&!visitor&&!held){
					var px=w*(Math.random()<.5 ? .1:.9);
					if(!balls.some(function(q){return Math.abs(q.x-px)<65;}))peek(floor,px,0);
					else nextPeek=age+120;
				}
				var attract = animate && pointer.active && cfg.interaction && !still();
				var quality=quality8(), want;
				if(api.climate){
					// One precipitation source. Scale with viewport area, keeping a hard budget per tier.
					var area=clamp(Math.sqrt(w*viewH()/480000),.80,2.65);
					var amount=cfg.density*area*1.32*(1+.45*storm);
					if(api.climate.month===12)amount*=1.14;
					if(api.climate.actual==='snow')amount*=1.18;
					want=api.climate.mode==='clear'||api.climate.actual&&!api.climate.snow?0:
						Math.min([124,320,480][quality],Math.round(amount));
				}else{
					want=Math.round(cfg.density*(1+.56*storm)*clamp(w/550,.9,3.5)*(lite? .63:1));
					want=Math.min([80,180,350][quality],Math.round(want*snowFactor*1.35));
				}
				while (flakes.length < want) flakes.push(flake({}, true,flakes.length));
				flakes.length = want;
				if (animate) {
					var drag = Math.pow(.93, dt), bottom = viewH();
					for (i = 0; i < flakes.length; i++) {
						f = flakes[i]; f.p += .012 * dt; f.y += f.v * dt*(1+storm*.68);
						f.x += (Math.sin(f.p) * .22 + wind*(.36+f.d)) * dt;
						/* рядом с курсором снежинка летит за ним, дальше плавно тормозит */
						if (attract) {
							/* у каждой своё место вокруг курсора, поэтому они не слипаются в точку */
							dx = pointer.x + Math.cos(f.p * .7 + i * 2.4) * (18 + i * 13 % 62) - f.x;
							dy = pointer.y + Math.sin(f.p * .7 + i * 2.4) * (18 + i * 13 % 62) - f.y;
							d = Math.hypot(dx, dy);
							if (d < 220 && d > 4) {
								pull = (1 - d / 220) * (.25 + f.d * .25) * dt;
								if(cursorMagic===1)pull*=-2.3;if(cursorMagic===2)pull*=2.6;if(cursorMagic===6){f.vx-=dy/d*pull*2;f.vy+=dx/d*pull*2;} f.vx += dx / d * pull; f.vy += dy / d * pull;
							}
						}
						f.vx *= drag; f.vy *= drag;
						f.x += f.vx * dt; f.y += f.vy * dt;
						deflect(f,dt);if (f.y > bottom) flake(f, false);
						if (f.x < -4) f.x = w + 4; else if (f.x > w + 4) f.x = -4;
					}
					/* The foreground accumulates gradually; no snowfall means no
					   artificial regrowth on either floor or card ledges. */
					var depositing=want>0?cfg.density:0;
					growFloor(growthDt,depositing);
					var cardGrowth=.012*growthDt*(.3+55/80)*clamp(depositing,0,100)/55;
					if(cardGrowth>0&&!still())surfaces.forEach(function (s) {
						if(s===floor)return;
						for (var i = 0; i < s.cur.length; i++) if (s.cur[i] < s.cap[i]) s.cur[i] = Math.min(s.cap[i], s.cur[i] + cardGrowth);
					});
					for (i = dust.length - 1; i >= 0; i--) {
						b = dust[i]; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += .14 * dt; b.life -= dt;
						if (b.life <= 0) dust.splice(i, 1);
					}
				}
				if(animate&&prefs.physics7&&Math.abs(wind)>.6){var dir=wind>0?1:-1;for(var ix=1;ix<floor.cur.length-1;ix++){var delta=Math.min(floor.cur[ix]*.01,dt*.025*Math.abs(wind),Math.max(0,floor.cap[ix+dir]-floor.cur[ix+dir]));floor.cur[ix]-=delta;floor.cur[ix+dir]+=delta;}} if (animate) { heap(dt); surfaces.forEach(function (s) { slump(s, dt); }); }
				if (!animate || !cfg.interaction) { up(); leave(); rollingTrail.length=0; }
                else while(rollingTrail.length&&age-rollingTrail[0].t>=185)rollingTrail.shift();
				/* снизу вверх по стопке: сначала опоры, потом то, что на них лежит */
				var order = balls.slice().sort(function (a, b) { return b.y - a.y; });
				for (j = 0; j < order.length; j++) {
					b = order[j];
					if (balls.indexOf(b) < 0) continue;
					if(b.planted){remove(b);continue;} if (b.rock) {if(animate)wobble(b,dt);}
					else if (b.dying) crumble(b, dt);
					else if (b === held) carry(b, dt);
					else if (b.on || b.surf) settle(b);
					else if (animate) fall(b, dt);
                    if(b.on&&!b.dying&&!balls.some(function(q){return q.on===b;})){
                        if(animate&&cfg.interaction)b.snowAge=Math.min(900,(b.snowAge||0)+dt);
                    }else delete b.snowAge;

				}
				if(loginPage)surfaces.forEach(function(s){if(s.login)fitLoginCap(s,s.cur);});
			},
			// Keep simulating at display cadence. Leave the last painted frame intact
			// between draws instead of copying a second full-size canvas each refresh.
			shouldDraw: function (force) {
				var budget = 60 / [20, 30, 60][quality8()];
				if (!force && !held && frame8 + .06 < budget) return false;
				frame8 = force ? 0 : Math.max(0, frame8 - budget) % budget;
				return true;
			},
			draw: function (ctx) {

var begin9=performance.now();var dark = api.climate ? api.climate.dark : api.root.getAttribute('data-darkmode') === 'true';
				if(sky)aurora(dark);
				var fill = dark ? '#e6e7e9' : '#ffffff', i, f;
				ctx.save();

				// Batch ordinary flakes by depth instead of changing opacity and filling every particle.
				ctx.fillStyle=dark?'#eff9ff':'#fff';
				ctx.strokeStyle='#4675abaf';ctx.lineWidth=.85;
				for(var layer=0;layer<3;layer++){
					ctx.globalAlpha=layer===0? .57:layer===1? .76:.98;
					ctx.beginPath();
					for(i=0;i<flakes.length;i++){
						f=flakes[i];if(f.plane!==layer||f.ice)continue;
						ctx.moveTo(f.x+f.r,f.y);ctx.arc(f.x,f.y,f.r,0,TAU);
					}
					if(!dark)ctx.stroke();
					ctx.fill();
				}
				ctx.globalAlpha=1;
				if(prefs.flakes&&!lite)for(i=5;i<flakes.length;i+=29){
					f=flakes[i];glow(ctx,f.x,f.y,6,'225,244,255',.6);
				}
				if(!dark)ctx.fillStyle='#5386b9';
				for(i=9;i<flakes.length;i+=lite?40:20){
					f=flakes[i];if(f.ice)crystal(ctx,f);
				}

				// Only snowfall has been painted here. Ledges, uninterrupted ground
				// snow, snowmen and cursor effects are all drawn afterwards.
				flakeCovers.forEach(function (r) {
					if(r.nfContour){
						ctx.save();ctx.beginPath();r.nfContour.points.forEach(function(p,i){var x=r.left+p[0]*r.width,y=r.top+p[1]*r.height;if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);});ctx.closePath();ctx.clip();ctx.clearRect(r.left,r.top,r.width,r.height);ctx.restore();
					}else ctx.clearRect(r.left, r.top, r.width, r.height);
				});

				if(prefs.stars&&dark&&age>0){
					var ti=(age+238)%480/69;
					if(ti<1){
						var sx=(.8-.5*ti)*w,sy=(.02+.26*ti)*viewH(),x2=sx+.115*w,y2=sy-.06*viewH();
						var trail=ctx.createLinearGradient(sx,sy,x2,y2);
						trail.addColorStop(0,'#defaff');trail.addColorStop(1,'rgba(116,204,255,0)');
						ctx.globalAlpha=Math.sin(ti*Math.PI);line(ctx,[[sx,sy],[x2,y2]],trail,1.8);star(ctx,sx,sy,4);ctx.globalAlpha=1;
					}
				}

				ornaments(ctx);ambientDraw(ctx);
                if(!api.climate||api.climate.animals)showPeek(ctx);
                // The user can sweep the whole physical bank with the pointer.
                // No rectangular control mask: all columns form a single drift.
                if(floor.cur.length)drift(ctx,floor,fill,dark);
                surfaces.forEach(function(s){if(s!==floor)drift(ctx,s,fill,dark);glitter(ctx,s);});

				drawBalls(ctx,fill);
				ctx.fillStyle = fill;
				drawFirs(ctx);drawRolling(ctx);drawSnowCaps(ctx);fx9(ctx);fallout(ctx);
                dust.forEach(function (d) { ctx.globalAlpha = Math.min(1, d.life / 14); ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, TAU); ctx.fill(); });
				ctx.restore();drawCost+=performance.now()-begin9;drawCount++;
			},
			destroy: function () {
				if (contentObserver) contentObserver.disconnect();
				if (loginStyle) loginStyle.setProperty('z-index', oldZ, priority);
                navInk(true);
				listeners.forEach(function (l) { l[0].removeEventListener(l[1], l[2], l[3]); });
				api.root.style.removeProperty("--wb6-sky");ambientReset();brush.length=0;plantedFirs.length=0;rollingTrail.length=0;firTap=firPress=null;endGallery(); unlock(); if(sky)sky.remove(); lock.remove(); setCursor(''); balls.length = 0; slides.length = 0; held = null;
			}
		};
	};
})(window, document);
