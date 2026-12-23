#!/usr/bin/env node
'use strict';
// Exercise the real read-only history command with isolated netifd/ip fixtures.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cp = require('node:child_process');
const root = path.join(__dirname, '..');
const script = path.join(root, 'luci-app-nightfall-monitor/root/usr/libexec/nightfall-history');
const acl = require(path.join(root, 'luci-app-nightfall-monitor/root/usr/share/rpcd/acl.d/luci-app-nightfall-monitor.json'));
assert.deepEqual(acl['luci-app-nightfall-monitor'].read.file['/usr/libexec/nightfall-history cudy-neighbours6'], ['exec']);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nightfall-cudy-neighbours-'));
const bins = path.join(tmp, 'bin');
fs.mkdirSync(bins);
const calls = path.join(tmp, 'calls');
try {
	const fixture = path.join(tmp, 'fixture');
	fs.writeFileSync(fixture, '#!' + process.execPath + '\n' + `
const fs = require('node:fs'), path = require('node:path');
const [program, ...args] = process.argv.slice(1);
const name = path.basename(program);
const cfg = JSON.parse(process.env.NF_FIXTURE);
fs.appendFileSync(process.env.NF_CALLS, JSON.stringify([name,...args])+'\\n');
function requireArgs(expected) { if (JSON.stringify(args)!==JSON.stringify(expected)) process.exit(79); }
if (name === 'ubus') {
	requireArgs(['-S','call','network.interface.lan','status']);
	if(cfg.ubusError) process.exit(1);
	console.log(JSON.stringify(cfg.status));
} else if (name === 'jsonfilter') {
	const data=JSON.parse(fs.readFileSync(0,'utf8'));
	if(args.length!==2 || args[0]!=='-e' || !['@.up','@.l3_device','@.device'].includes(args[1])) process.exit(79);
	const value=data[args[1].slice(2)];
	if(value==null) process.exit(1);
	console.log(value);
} else if (name === 'ip') {
	const family=args[0];
	if(!['-4','-6'].includes(family)) process.exit(79);
	requireArgs([family,'neigh','show','dev',cfg.expectedDev]);
	if(cfg.ipError===family) {
		if(cfg.partialFailure) fs.writeFileSync(1, family==='-6' ? cfg.ndp : cfg.arp);
		process.exit(1);
	}
	if(cfg.oversize===family) { fs.writeFileSync(1, ' '.repeat(262145)+'\\n'); process.exit(0); }
	process.stdout.write(family==='-6' ? cfg.ndp : cfg.arp);
} else process.exit(79);
`, { mode: 0o755 });
	for (const name of ['ubus', 'jsonfilter', 'ip']) fs.symlinkSync(fixture, path.join(bins, name));
	const originalPath = process.env.PATH;
	const bbPath = cp.spawnSync('sh', ['-c', 'command -v busybox'], { encoding:'utf8' }).stdout.trim();
	const fixtures = [{
		cmd:'sh', prefix:[]
	}];
	if (bbPath) {
		const bb = path.join(tmp,'busybox');
		fs.mkdirSync(bb);
		fs.symlinkSync(bbPath, path.join(bb,'awk'));
		// Some BusyBox builds enable standalone ash: an "ip" applet then
		// takes precedence over PATH even when a test stub exists. Bind only
		// the two fixed IP calls in a temporary copy to the mock explicitly,
		// preserving the production code and the real command arguments.
		const bbScript = path.join(tmp, 'nightfall-history-bb');
		const original = fs.readFileSync(script, 'utf8');
		const isolated = original.replace(/\bip (-[46] neigh show dev "\$dev")/g, (_, args) =>
			'"' + path.join(bins, 'ip') + '" ' + args);
		assert.notEqual(isolated, original);
		fs.writeFileSync(bbScript, isolated);
		fixtures.push({ cmd:bbPath, prefix:['sh'], extraPath:bb, script:bbScript });
		fixtures.push({ cmd:'sh', prefix:[], extraPath:bb });
	}
	const dev = 'lan.42';
	const cfg = {
		status:{ up:true, l3_device:dev, device:'different' }, expectedDev:dev,
		ndp:'fd42::1 dev lan.42 lladdr 02:aa:bb:cc:dd:ee REACHABLE\nfd42::2 lladdr 02:aa:bb:cc:dd:ee STALE\nfd42::3 FAILED\nfd42::4 lladdr 02:aa:bb:cc:dd:ee router REACHABLE\n',
		arp:'192.0.2.1 lladdr 02:aa:bb:cc:dd:ee REACHABLE\n'
	};
	const bad = {ok:false,rows:[],ipv4:[]};
	for(const shell of fixtures) {
		function run(changes, extra = []) {
			fs.writeFileSync(calls,'');
			const result = cp.spawnSync(shell.cmd, [...shell.prefix, shell.script || script, 'cudy-neighbours6', ...extra], {
				encoding:'utf8', env:{...process.env, PATH:[bins,shell.extraPath,originalPath].filter(Boolean).join(path.delimiter),
					NF_FIXTURE:JSON.stringify({...cfg,...changes}), NF_CALLS:calls}
			});
			assert.ifError(result.error);
			assert.equal(result.status, extra.length ? 1 : 0, result.stderr);
			return JSON.parse(result.stdout);
		}
		const expected = { ok:true, rows:[
			['fd42::1','02:aa:bb:cc:dd:ee','REACHABLE','lan'],
			['fd42::2','02:aa:bb:cc:dd:ee','STALE','lan'],
			['fd42::3','','FAILED','lan'],
			['fd42::4','02:aa:bb:cc:dd:ee','ROUTER','lan']
		], ipv4:[['192.0.2.1','02:aa:bb:cc:dd:ee','REACHABLE','lan']] };
		assert.deepEqual(run({}), expected);
		assert.deepEqual(run({status:{up:true,device:dev}}), expected);
		assert.deepEqual(run({ndp:'',arp:''}), {ok:true,rows:[],ipv4:[]});
		assert.deepEqual(run({status:{up:false,l3_device:dev}}), bad);
		assert.deepEqual(run({status:{up:true}}), bad);
		assert.deepEqual(run({status:{up:true,l3_device:'-bad'}}), bad);
		assert.deepEqual(run({status:{up:true,l3_device:'foo bar'}}), bad);
		assert.deepEqual(run({status:{up:true,l3_device:'foo\\nbar'}}), bad);
		assert.deepEqual(run({ubusError:true}), bad);
		assert.deepEqual(run({ipError:'-6'}), bad);
		assert.deepEqual(run({ipError:'-4'}), bad);
		assert.deepEqual(run({ipError:'-6',partialFailure:true}), bad);
		assert.deepEqual(run({oversize:'-6'}), bad);
		assert.deepEqual(run({ndp:'fd42::1 dev wg0 lladdr 02:aa:bb:cc:dd:ee REACHABLE\n'}), bad);
		assert.deepEqual(run({ndp:'fd42::1" lladdr 02:aa:bb:cc:dd:ee REACHABLE\n'}), bad);
		assert.deepEqual(run({ndp:'fd42::1 lladdr 02:aa:bb:cc:dd:ee REACHABLE\n'.repeat(1025)}), bad);
		assert.deepEqual(run({}, ['wg0']), bad);
		assert.equal(fs.readFileSync(calls,'utf8'),'');
		console.log('OK: on-demand LAN neighbour evidence (' + shell.cmd + ')');
	}
	if (!bbPath) console.log('SKIP: BusyBox not installed (CI installs BusyBox and runs this fixture again)');
} finally {
	fs.rmSync(tmp, {recursive:true,force:true});
}
