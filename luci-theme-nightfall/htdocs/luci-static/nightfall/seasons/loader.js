/*!
 * Nightfall seasonal module loader. CSS-only backgrounds require no canvas scripts.
 */
(function (document, window) {
	'use strict';
	var src = document.currentScript && document.currentScript.src || '';
	var base = src.replace(/seasons\/loader\.js(?:\?.*)?$/, '');
	var version = src.indexOf('?') >= 0 ? src.slice(src.indexOf('?')) : '';
	var requested = Object.create(null), selection = 0, last = '';
	var assets = {
		winter:'seasons/winter.js', spring:'seasons/spring.js', summer:'seasons/summer.js', autumn:'seasons/autumn.js',
		aurora:'seasons/aurora.js', fogmount:'seasons/fogmount.js', rain:'seasons/rain.js', underwater:'seasons/underwater.js',
		stars:'seasons/stars.js', sunset:'seasons/sunset-ocean.js', ocean:'seasons/sunset-ocean.js',
		mountains:'seasons/worlds.js', waves:'seasons/worlds.js', forest:'seasons/worlds.js', space:'seasons/worlds.js'
	};
	function load(path) {
		if (!requested[path]) requested[path] = new Promise(function (resolve, reject) {
			var script=document.createElement('script'); script.src=base+path+version;
			script.onload=resolve; script.onerror=function () { delete requested[path]; reject(new Error('Nightfall scene unavailable')); };
			(document.head || document.documentElement).appendChild(script);
		});
		return requested[path];
	}
	function sync() {
		if (!document.body || document.hidden) return;
		var login=document.body.classList.contains('nf-blank'), root=document.documentElement;
		var name=root.getAttribute(login?'data-nf-login-season':'data-nf-bg') || '';
		if (name==='snow') name='winter'; if (name==='leaves') name='autumn';
		if (root.getAttribute('data-nf-decor') === 'off') name='';
		var key=name; if (key===last) return; last=key;
		var ticket=++selection;
		if (!Object.prototype.hasOwnProperty.call(assets,name)) return;
		// Register scene factories only after their shared drawing library is available.
		var scenic = name === 'winter' || name === 'spring' || name === 'summer' || name === 'autumn';
		var needed = [scenic ? load('seasons/landscape.js').then(function () {
			if (ticket === selection) return load(assets[name]);
		}) : load(assets[name])];
		Promise.all(needed).then(function () {
			if (ticket!==selection) return;
			return load('season-core.js').then(function () {
				if (ticket===selection) document.dispatchEvent(new Event('nf-season-ready'));
			});
		}).catch(function () { if (ticket===selection) last=''; }); // retry only on a later preference/visibility change
	}
	document.addEventListener('nf-prefs',sync);
	document.addEventListener('visibilitychange',sync);
	window.addEventListener('resize',sync,{passive:true});
	if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',sync,{once:true}); else sync();
})(document, window);
