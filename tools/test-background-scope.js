#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const cssRoot = path.join(root, 'luci-theme-nightfall/htdocs/luci-static/nightfall');
const jsPath = path.join(cssRoot, 'nightfall.js');
const cssFiles = [
  path.join(cssRoot, 'cascade.css'),
  ...fs.readdirSync(path.join(cssRoot, 'backgrounds'))
    .filter((name) => name.endsWith('.css'))
    .sort()
    .map((name) => path.join(cssRoot, 'backgrounds', name))
];
const errors = [];

for (const file of cssFiles) {
  const css = fs.readFileSync(file, 'utf8');
  // Inspect each CSS rule's selector prelude; declarations are not examined.
  for (const match of css.matchAll(/([^{}]+)\{/g)) {
    const prelude = match[1];
    if (prelude.startsWith('@')) continue;
    for (const selector of prelude.split(',')) {
      const s = selector.trim();
      if (/\[data-nf-bg=/.test(s) && /\bbody(?:\b|::)/.test(s) &&
          !/body:not\(\.nf-blank\)/.test(s)) {
        errors.push(path.relative(root, file) + ': page background is not isolated from login: ' + s.slice(0, 180));
      }
      if (/\[data-nf-login-bg=/.test(s) && /\bbody(?:\b|::)/.test(s) &&
          !/body\.nf-blank/.test(s)) {
        errors.push(path.relative(root, file) + ': login background is not scoped to nf-blank: ' + s.slice(0, 180));
      }
    }
  }
}

const cascade = fs.readFileSync(path.join(cssRoot, 'cascade.css'), 'utf8');
const seasonalCanvasRules = [
  'html[data-nf-bg="snow"] body:not(.nf-blank) > #nf-snow-canvas',
  'html[data-nf-bg="leaves"] body:not(.nf-blank) > #nf-snow-canvas',
  'html[data-nf-bg="spring"] body:not(.nf-blank) > #nf-snow-canvas',
  'html[data-nf-bg="summer"] body:not(.nf-blank) > #nf-snow-canvas',
  'html[data-nf-bg="aurora"] body:not(.nf-blank) > #nf-snow-canvas',
  'html[data-nf-bg="fogmount"] body:not(.nf-blank) > #nf-snow-canvas',
  'html[data-nf-bg="rain"] body:not(.nf-blank) > #nf-snow-canvas',
  'html[data-nf-bg="underwater"] body:not(.nf-blank) > #nf-snow-canvas',
  'html[data-nf-bg="stars"] body:not(.nf-blank) > #nf-snow-canvas',
  'html[data-nf-bg="sunset"] body:not(.nf-blank) > #nf-snow-canvas',
  'html[data-nf-bg="ocean"] body:not(.nf-blank) > #nf-snow-canvas',
  'html[data-nf-bg="mountains"] body:not(.nf-blank) > #nf-snow-canvas',
  'html[data-nf-bg="waves"] body:not(.nf-blank) > #nf-snow-canvas',
  'html[data-nf-bg="forest"] body:not(.nf-blank) > #nf-snow-canvas',
  'html[data-nf-bg="space"] body:not(.nf-blank) > #nf-snow-canvas'
];
if (!cascade.includes('#nf-snow-canvas { display: none; }') ||
    !cascade.includes('display: block; z-index: 0 !important;') ||
    !cascade.includes('body > header { z-index: 800; }') ||
    !cascade.includes('body > #maincontent, body > footer { position: relative; z-index: 1; }')) {
  errors.push('cascade.css: seasonal canvas default/active display rules are inconsistent');
}
const allBackgroundCss = cssFiles.map((file) => fs.readFileSync(file, 'utf8')).join('\n');
for (const rule of seasonalCanvasRules) {
  if (!allBackgroundCss.includes(rule)) errors.push('background CSS: seasonal canvas is not restricted to non-login pages: ' + rule);
}
if (!cascade.includes('.nf-pop { box-sizing: border-box;') ||
    !cascade.includes('width: calc(100% - 8px) !important;') || !cascade.includes('overflow-x: hidden;')) {
  errors.push('cascade.css: background picker must fit inside the personalisation flyout');
}

const js = fs.readFileSync(jsPath, 'utf8');

const seasonCore = fs.readFileSync(path.join(cssRoot, 'season-core.js'), 'utf8');
const seasonLoader = fs.readFileSync(path.join(cssRoot, 'seasons/loader.js'), 'utf8');
const canvasModules = [
  ['aurora', 'aurora.js'], ['fogmount', 'fogmount.js'], ['rain', 'rain.js'],
  ['underwater', 'underwater.js'], ['stars', 'stars.js'],
  ['sunset', 'sunset-ocean.js'], ['ocean', 'sunset-ocean.js'],
  ['mountains', 'worlds.js'], ['waves', 'worlds.js'], ['forest', 'worlds.js'], ['space', 'worlds.js']
];
for (const [moduleName, fileName] of canvasModules) {
  const modulePath = path.join(cssRoot, 'seasons', fileName);
  if (!fs.existsSync(modulePath)) errors.push('seasons: missing Canvas module ' + moduleName);
  else if (!fs.readFileSync(modulePath, 'utf8').includes('modules.' + moduleName) &&
           !fs.readFileSync(modulePath, 'utf8').includes('register.' + moduleName)) {
    errors.push('seasons: Canvas module is not registered: ' + moduleName);
  }
  if (!seasonLoader.includes("'seasons/" + fileName + "'")) {
    errors.push('seasons/loader.js: Canvas module is not loaded: ' + moduleName);
  }
}
if (!seasonLoader.includes('Promise.all(needed)') || !seasonLoader.includes('ticket!==selection') || !seasonLoader.includes("load('season-core.js')")) {
  errors.push('seasons/loader.js: selected chunks must settle before the lifecycle, ignoring a stale selection');
}
if (!seasonCore.includes("root.getAttribute('data-nf-login-season')") ||
    !seasonCore.includes("if (login && value === 'off') return '';")) {
  errors.push('season-core.js: login season must be independent from the theme season');
}
if (!js.includes("loginSeason: 'off'") ||
    !js.includes("data-nf-login-season") ||
    !js.includes("seg2('loginSeason'") ||
    !js.includes("], true)).concat(seg2('loginSeason'") ||
    !js.includes("'❄️ ' + tr('Зима')") ||
    !js.includes("'🌸 ' + tr('Весна')") ||
    !js.includes("'☀️ ' + tr('Лето')") ||
    !js.includes("'🍂 ' + tr('Осень')") ||
    !js.includes("[ 'loginSeason', 'off' ]")) {
  errors.push('nightfall.js: independent seasonal login selector or colored season labels are missing');
}
for (const season of ['winter', 'spring', 'summer', 'autumn']) {
  if (!cascade.includes('html[data-nf-login-season="' + season + '"] body.nf-blank > #nf-snow-canvas')) {
    errors.push('cascade.css: login canvas is not enabled for season ' + season);
  }
}

const loginBackgrounds = ['mica', 'flat', 'aurora', 'waves', 'tod', 'rain', 'sunset',
  'mountains', 'city', 'space', 'lava', 'cyber', 'rainglass', 'forest', 'fogmount',
  'underwater', 'photo'];
const loginAnimations = ['off', 'net', 'bubbles', 'meteors', 'rain', 'sparks', 'matrix',
  'petals', 'ripples', 'orbits', 'confetti'];

for (const value of loginBackgrounds) {
  if (!js.includes("'" + value + "'")) errors.push('nightfall.js: missing login background option ' + value);
}
for (const value of loginAnimations) {
  if (!js.includes("'" + value + "'")) errors.push('nightfall.js: missing login animation option ' + value);
}

if (errors.length) {
  console.error('Проверка изоляции фонов: ОШИБКА');
  errors.forEach((error) => console.error(' - ' + error));
  process.exit(1);
}

console.log('Проверка изоляции фонов: OK (' + cssFiles.length +
  ' CSS-файлов, ' + loginBackgrounds.length + ' вариантов фона входа, ' +
  (loginAnimations.length - 1) + ' анимаций + выключено)');
