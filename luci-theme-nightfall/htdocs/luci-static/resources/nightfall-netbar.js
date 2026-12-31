'use strict';
'require baseclass';
'require fs';

/* Nightfall: thin status line at the top edge: green = internet works, red = no connection.
 * Source: nightfall-collector (ping history). No data (collector stopped) = line is hidden. */
/* Optional tiny indicators reuse the one existing alerts request, which
 * carries the last fine sample. No new timer or RPC, no anonymous view. */
function compactWatch() {
	let bar=null, fly=null, active=null, sample=null, received=0;
	const names={net:_('Пинг'),cpu:'CPU',mem:'RAM',temp:_('Темп.'),wan:'WAN'};
	function getPrefs(){return window.Nightfall&&window.Nightfall.prefs?window.Nightfall.prefs():{};}
	function close(focus){const old=active;active=null;if(fly)fly.hidden=true;if(old){old.setAttribute('aria-expanded','false');if(focus&&old.isConnected)old.focus({preventScroll:true});}}
	function age(){const r=sample&&sample.info&&sample.info.started&&sample.last&&sample.last[0];if(!r||!Number.isFinite(r[0])||!Number.isFinite(sample.now)||sample.now<r[0])return null;return Math.max(0,Math.floor(sample.now-r[0]+(Date.now()-received)/1000));}
	function value(k){const a=age(),r=sample&&sample.last&&sample.last[0],v=r&&({net:r[7],cpu:r[1],mem:r[2],temp:r[3],wan:r[4]})[k];if(a==null||a>90||!Number.isFinite(v))return '—';if(k==='net')return v<0||(sample.active||[]).some(x=>x[0]==='wan')?_('Нет связи'):Math.round(v)+' '+_('мс');if(v<0)return '—';if(k==='cpu'||k==='mem')return Math.round(v)+'%';if(k==='temp')return Math.round(v)+'°C';return (v*8/1e6).toLocaleString(undefined,{maximumFractionDigits:1})+' '+_('Мбит/с');}
	function info(k,item){const a=age(),v=value(k);close(false);active=item;item.setAttribute('aria-expanded','true');const title=E('b',{},names[k]+' · '+v),status=E('small',{},a==null||a>90?_('Нет свежих данных'):_('Образец Collector: %s с назад').format(a));const edit=E('button',{type:'button',click:ev=>{ev.stopPropagation();close(false);let b=document.querySelector('.nf-pers-main');if(!b)return;if(!b.getClientRects().length)document.querySelector('.nf-burger')?.click();if(!document.querySelector('.nf-pop.open'))b.click();document.querySelector('.nf-pop [data-t="look"]')?.click();document.querySelector('[data-nf-watch-settings]')?.scrollIntoView({block:'center'});}},_('Настроить'));
		fly.replaceChildren(title,status,edit);fly.hidden=false;edit.focus({preventScroll:true});}
	function render(){const p=getPrefs(),width=innerWidth,all=String(p.ovWatchKeys||'').split(',').filter((x,i,a)=>Object.prototype.hasOwnProperty.call(names,x)&&a.indexOf(x)===i),visible=p.ovWatch===true&&all.length&&(width>=900||p.ovWatchMobile===true),crumb=document.querySelector('#nf-crumb');
		if(!visible||!crumb||document.body.classList.contains('nf-blank')){if(bar){close(false);bar.remove();bar=fly=null;}return;}
		if(!bar){bar=E('div',{class:'nf-watch-mini',role:'group','aria-label':_('Показатели наблюдения')});fly=E('div',{class:'nf-watch-fly',hidden:'','role':'dialog','aria-label':_('Данные панели наблюдения')});bar.append(fly);crumb.append(bar);}const keys=all.slice(0,width<350?1:width<900?2:3);
		for(const old of Array.from(bar.querySelectorAll('button[data-key]')))if(!keys.includes(old.dataset.key)){if(active===old)close(false);old.remove();}
		const a=age();keys.forEach(k=>{let b=bar.querySelector('button[data-key="'+k+'"]');const v=value(k);if(!b){b=E('button',{type:'button','data-key':k,class:'nf-watch-chip','aria-haspopup':'dialog','aria-expanded':'false',click:ev=>{ev.stopPropagation();if(active===b)close(true);else info(k,b);}},[E('i'),E('span',{},names[k]),E('b')]);bar.insertBefore(b,fly);}b.lastElementChild.textContent=v;b.dataset.unknown=String(v==='—');b.title=names[k]+': '+v+(a!=null&&a<=90?' · '+_('Образец Collector: %s с назад').format(a):' · '+_('Нет свежих данных'));if(active===b){const t=fly.querySelector('b'),s=fly.querySelector('small');if(t)t.textContent=names[k]+' · '+v;if(s)s.textContent=a!=null&&a<=90?_('Образец Collector: %s с назад').format(a):_('Нет свежих данных');}});
	}
	document.addEventListener('nf-prefs',render);window.addEventListener('resize',render);document.addEventListener('keydown',ev=>{if(active&&ev.key==='Escape'){ev.stopPropagation();close(true);}});document.addEventListener('click',ev=>{if(bar&&active&&!bar.contains(ev.target))close(false);});render();
	return h=>{sample=h;received=Date.now();render();};
}

return baseclass.extend({
	__init__() {
		if (!document.body || document.getElementById('nf-netbar')) return;

		const bar = E('div', { 'id': 'nf-netbar', 'title': _( 'Интернет: нет данных' ) });
		document.body.appendChild(bar);
		const watch=compactWatch();

		const tick = () => {
			if (document.hidden) return;
			fs.exec('/usr/libexec/nightfall-history', [ 'alerts' ]).then(res => {
				let h = null;
				try { h = JSON.parse(res.stdout); } catch (e) { /* ignore */ }
				watch(h);
				const last = h && h.info && h.info.started ? (h.last || [])[0] : null;
				const fresh = last && h.now - last[0] <= 90;
				if (!fresh) { bar.removeAttribute('data-s'); bar.title = _( 'Интернет: нет данных (сборщик не запущен)' ); return; }
				const wanDown = (h.active || []).some(a => a[0] === 'wan');
				const ok = last[7] >= 0 && !wanDown;
				bar.setAttribute('data-s', ok ? 'ok' : 'bad');
				bar.title = ok ? _( 'Интернет работает, задержка %s мс' ).format( Math.round(last[7]) ) : _( 'Нет связи с интернетом' );
			}).catch(() => {bar.removeAttribute('data-s');watch(null);});
		};

		/* «Живой фон»: скорость WAN → data-nf-load 0…4 (плавно меняет скорость и яркость анимации) */
		const root = document.documentElement;
		const live = () => {
			if (document.hidden || root.getAttribute('data-nf-bg') !== 'live') return;
			fs.exec('/usr/libexec/nightfall-history', [ 'series', 'fine' ]).then(res => {
				let h = null;
				try { h = JSON.parse(res.stdout); } catch (e) { /* ignore */ }
				const rows = h && h.rows || [];
				const r = rows[rows.length - 1];
				if (!r || r[4] < 0 || r[5] < 0) return;
				const v = r[4] + r[5];
				root.setAttribute('data-nf-load', v < 5e4 ? 0 : v < 5e5 ? 1 : v < 2e6 ? 2 : v < 8e6 ? 3 : 4);
			}).catch(() => {});
		};

		tick();
		live();
		window.setInterval(tick, 10000);
		window.setInterval(live, 15000);
	}
});
