/*!
 * Nightfall seasonal module loader.
 * Load season modules before the shared lifecycle starts.
 */
(function (document) {
	'use strict';
	var src = document.currentScript && document.currentScript.src || '';
	var base = src.replace(/seasons\/loader\.js(?:\?.*)?$/, '');
	var files = ['seasons/winter.js', 'seasons/winter-landscape.js', 'seasons/spring.js', 'seasons/summer.js', 'seasons/autumn.js', 'seasons/aurora.js', 'seasons/fogmount.js', 'seasons/rain.js', 'seasons/underwater.js', 'seasons/stars.js', 'seasons/sunset-ocean.js', 'seasons/worlds.js', 'season-core.js'];
	function load(index) {
		if (index >= files.length) return;
		var script = document.createElement('script');
		script.src = base + files[index] + '?v=20261208loginwinterdecor1';
		script.async = false;
		script.onload = function () { load(index + 1); };
		script.onerror = function () { if (window.console) console.error('Nightfall season module failed:', script.src); load(index + 1); };
		(document.head || document.documentElement).appendChild(script);
	}
	load(0);
})(document);
