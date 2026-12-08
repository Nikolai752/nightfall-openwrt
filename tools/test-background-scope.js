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
  /html\\[data-nf-bg="snow"\\] body:not\\(\\.nf-blank\\) > #nf-snow-canvas/,
  /html\\[data-nf-bg="leaves"\\] body:not\\(\\.nf-blank\\) > #nf-snow-canvas/,
  /html\\[data-nf-bg="spring"\\] body:not\\(\\.nf-blank\\) > #nf-snow-canvas/,
  /html\\[data-nf-bg="summer"\\] body:not\\(\\.nf-blank\\) > #nf-snow-canvas/
];
for (const rule of seasonalCanvasRules) {
  if (!rule.test(cascade)) errors.push('cascade.css: seasonal canvas is not restricted to non-login pages: ' + rule);
}
if (!/\\.nf-pop \\{[^}]*box-sizing:\\s*border-box/s.test(cascade) ||
    !/\\.nf-bg-search \\{[^}]*max-width:\\s*100%/s.test(cascade)) {
  errors.push('cascade.css: background picker must fit inside the personalisation flyout');
}

const js = fs.readFileSync(jsPath, 'utf8');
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
