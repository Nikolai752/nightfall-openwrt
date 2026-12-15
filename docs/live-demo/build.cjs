/* Build a static demo using the existing Nightfall CSS source modules. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const repo = path.resolve(__dirname, '../..');
const output = process.argv[2] && path.resolve(process.argv[2]);
if (!output || output === repo || output.startsWith(repo + '/luci-')) throw new Error('Provide a separate output directory');
fs.mkdirSync(output, {recursive:true});
const src = path.join(repo, 'luci-theme-nightfall/modules/cascade');
const base = fs.readFileSync(path.join(src,'base.css.part'),'utf8');
const overview = fs.readFileSync(path.join(src,'overview-glass.css.part'),'utf8');
const baseEnd = base.indexOf('/* Reset.less');
const overviewEnd = overview.indexOf('.nf-ttl {');
if (baseEnd<0 || overviewEnd<0) throw new Error('Nightfall CSS source boundaries changed; review demo build');
fs.writeFileSync(path.join(output,'theme.css'),base.slice(0,baseEnd)+'\n'+overview.slice(0,overviewEnd));
for (const name of ['index.html','demo.css','demo.js']) fs.copyFileSync(path.join(__dirname,name),path.join(output,name));
for (const name of ['LICENSE','NOTICE']) fs.copyFileSync(path.join(repo,name),path.join(output,name));
console.log('Static demo built in '+output);
