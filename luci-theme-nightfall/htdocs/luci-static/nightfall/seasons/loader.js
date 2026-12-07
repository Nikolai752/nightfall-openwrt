/*!
 * Nightfall seasonal module loader.
 * Load season modules before the shared lifecycle starts.
 */
(function (document) {
	'use strict';
	var base = (document.currentScript && document.currentScript.src || '').replace(/[^/]*$/, '');
	var files = ['seasons/winter.js', 'seasons/spring.js', 'seasons/summer.js', 'seasons/autumn.js', 'season-core.js'];
	function load(index) {
		if (index >= files.length) return;
		var script = document.createElement('script');
		script.src = base + files[index] + '?v=20261207s';
		script.async = false;
		script.onload = function () { load(index + 1); };
		script.onerror = function () { if (window.console) console.error('Nightfall season module failed:', files[index]); };
		(document.head || document.documentElement).appendChild(script);
	}
	load(0);
})(document);
