'use strict';
// Each LuCI package must build on its own. Maintain shared code in the theme
// and commit the synchronized monitor copies for standalone OpenWrt builds.
const fs = require('node:fs');
const path = require('node:path');
const theme = path.resolve(__dirname, '../luci-theme-nightfall/modules');
const monitor = path.resolve(__dirname, '../luci-app-nightfall-monitor/htdocs/luci-static/resources');
const write = process.argv.includes('--write');
const read = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');

function section(source, name) {
    const marker = 'function ' + name + '(';
    const start = source.indexOf(marker);
    const indent = source.slice(source.lastIndexOf('\n', start) + 1, start);
    const end = source.indexOf('\n' + indent + '}', start);
    if (start < 0 || start !== source.lastIndexOf(marker) || !/^\t*$/.test(indent) || end < 0)
        throw Error('Cannot locate a unique function ' + name);
    return { indent, body: source.slice(start, end + indent.length + 2) };
}

function sync(from, to, names) {
    const src = read(path.join(theme, from));
    const file = path.join(monitor, 'nightfall-monitor-' + to + '.js');
    let target = read(file);
    for (const name of names) {
        const a = section(src, name), b = section(target, name);
        let body = a.body.replaceAll('\n' + a.indent, '\n' + b.indent);
        if (name === 'trBackup') body = body.replace(/\btr\(/g, '_(');
        if (body === b.body) continue;
        if (!write) throw Error(name + ' differs. Run node tools/sync-shared-ui.js --write');
        target = target.replace(b.body, () => body);
    }
    if (write && target !== read(file)) fs.writeFileSync(file, target);
}
sync('overview/charts-details.js.part', 'charts', ['SVG', 'nfPlot']);
sync('theme/backup.js.part', 'settings', ['trBackup', 'trBackupOut']);
console.log('Shared UI sources match');
