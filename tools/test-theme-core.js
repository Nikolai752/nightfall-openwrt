'use strict';

// These focused tests exercise the real theme functions while leaving the DOM
// startup, LuCI RPC and router alone. Keep the executable core in one place so
// the popup, native Wi-Fi and VM tests cannot silently assemble different APIs.
const fs = require('node:fs'), path = require('node:path');
const parts = ['preferences-sync', 'colors', 'login', 'login-studio',
  'backgrounds-animation', 'overview-personalization', 'system-personalization',
  'appearance-weather', 'backup'];
module.exports = () => parts.map(name => fs.readFileSync(path.join(__dirname,
  '../luci-theme-nightfall/modules/theme', name + '.js.part'), 'utf8')).join('\n');
