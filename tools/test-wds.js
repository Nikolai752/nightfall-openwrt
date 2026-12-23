#!/usr/bin/env node
'use strict';
// Exercise the package entry point called by LuCI, not a second topology model.
const fs=require('node:fs'), os=require('node:os'), path=require('node:path');
const vm=require('node:vm'), cp=require('node:child_process'), assert=require('node:assert/strict');
const lib=path.resolve(__dirname,'../luci-app-nightfall-monitor/root/usr/libexec');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'nightfall-wds-'));
const write=(k,s)=>fs.writeFileSync(path.join(tmp,k),s);
const script=(k,s)=>{write(k,'#!/bin/sh\n'+s+'\n');fs.chmodSync(path.join(tmp,k),0o755);};
const m=n=>'02:00:00:00:00:'+n;
const A='phy1-ap0.sta2', B='phy0-ap0.sta3';
try {
	const env={...process.env,PATH:tmp+':'+process.env.PATH,NF_WDS_SYSFS:path.join(tmp,'sys'),T:tmp,NF_DIR:tmp};
	const run=()=>JSON.parse(cp.execFileSync('sh',[path.join(lib,'nightfall-history'),'wifi-wds'],{env,encoding:'utf8'}));
	script('ubus','echo "${1} ${2} ${3} ${4}" >>"$T/log"; [ "$3" = network.interface.lan ] && echo status');
	script('jsonfilter','case "$2" in @.up) echo true;; @.l3_device) echo br-lab;; *) exit 1;; esac');
	script('iw',`case "$2:$3" in
		${A}:info|${B}:info) echo "type AP/VLAN";;
		phy1-ap0:info) echo 'channel 44 (5220 MHz), width: 80 MHz';;
		phy0-ap0:info) echo 'channel 1 (2412 MHz), width: 20 MHz';;
		${A}:station) echo 'Station ${m('30')} (on ${A})';;
		esac`);
	script('brctl','[ "$1:$2" = showmacs:br-lab ] && cat "$T/fdb"');
	script('ip','[ "$2:$3:$4:$5" = neigh:show:dev:br-lab ] && cat "$T/${1}"');
	assert.equal(run().ok,true);assert(!fs.existsSync(path.join(tmp,'log')),'no WDS: no ubus or remote requests');
	for(const [d,n] of [[A,7],[B,11],['lan1',5],['phy1-ap0.stax',9]]) {
		const dir=path.join(env.NF_WDS_SYSFS,'br-lab','brif',d);fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'port_no'),'0x'+n.toString(16)+'\n');
	}
	write('fdb', ['port no mac addr is local? ageing timer',
		[7,m('31'),'no'],[7,m('32'),'no'],[7,m('33'),'no'],[5,m('34'),'no'],[7,m('35'),'yes'],[7,m('36'),'no'],[11,m('36'),'no'],
		[7,m('30'),'no'],[11,m('37'),'no'],[7,m('38'),'no'],[7,m('39'),'no']].
		map(v=>Array.isArray(v)?v.join(' ')+' 1.01':v).join('\n')+'\n');
	write('-4',[[31,'REACHABLE'],[32,'STALE'],[33,'FAILED'],[34,'REACHABLE'],[35,'REACHABLE'],[36,'REACHABLE'],
		[30,'REACHABLE'],[37,'DELAY'],[38,'PROBE'],[39,'REACHABLE']].map(([n,s])=>
		'192.0.2.'+n+' dev br-lab lladdr '+m(String(n))+' '+s).join('\n')+'\n'+
		'192.0.2.52 dev br-lab lladdr '+m('31')+' REACHABLE\n192.0.2.52 dev br-lab lladdr '+m('32')+' REACHABLE\n');
	write('-6','2001:db8::31 dev br-lab lladdr '+m('31')+' STALE\nfe80::31 dev br-lab lladdr '+m('31')+' REACHABLE\n2001:db8::90 dev br-lab lladdr '+m('31')+' router REACHABLE\n');
	const snap=run(); assert(snap.ok);assert.equal(snap.ports.length,2);
	assert.deepEqual(new Set(snap.members.map(r=>r[2])), new Set(['192.0.2.31','192.0.2.32','192.0.2.37','192.0.2.38','192.0.2.39','2001:db8::31']));
	const ctx={_:s=>s,baseclass:{extend:v=>v}}, file=path.resolve(__dirname,'../luci-app-nightfall-monitor/htdocs/luci-static/resources/nightfall-monitor-traffic.js');
	const model=vm.runInNewContext('(function(){'+fs.readFileSync(file,'utf8')+'})()',ctx);
	const direct=[{mac:m('30'),dev:'phy0-ap0',band:'2g',signal:-89},{mac:m('30'),dev:'phy1-ap0',band:'5g',signal:-55},
		{mac:m('38'),dev:'phy0-ap0',signal:-32},{mac:m('40'),dev:'phy1-ap0',signal:-61}];
	const hints={}, leases=[['192.0.2.39',m('85'),'Later owner']];
	const rows=JSON.parse(JSON.stringify(model.monitorBuildWifiDisplayRows(direct,hints,[],leases,snap)));
	const byMac=n=>rows.filter(r=>r.mac.toLowerCase()===m(n));
	assert.equal(byMac('30').length,1);assert.equal(byMac('30')[0].signal,-55);assert.equal(byMac('30')[0].wdsBand,'5g');
	assert.equal(byMac('31').length,1);assert.deepEqual(byMac('31')[0].wdsIps,['192.0.2.31','2001:db8::31']);
	assert.equal(byMac('31')[0].signal,null);assert.equal(byMac('31')[0].upstream,m('30').toUpperCase());
	assert.equal(byMac('32')[0].proxyState,'STALE');assert.equal(byMac('37')[0].upstream,'WDS:'+B.toUpperCase());
	assert.equal(byMac('38').length,1);assert.equal(byMac('38')[0].proxy,undefined);assert.equal(byMac('39').length,0);
	assert.equal(byMac('40')[0].signal,-61);
	const legacy=model.monitorBuildWifiDisplayRows(direct,hints,[],leases);
	assert.equal(JSON.stringify(legacy),JSON.stringify(model.monitorBuildWifiDisplayRows(direct,hints,[],leases,{ok:false})));
	write('-4','192.0.2.44 dev wan lladdr '+m('31')+' REACHABLE\n');assert.equal(run().ok,false);
	script('brctl','exit 1');assert.equal(run().ok,false);
	console.log('WDS topology: scoped FDB/ARP/NDP via history, no DHCP, two ports, IPv6, ambiguity, roam, peer duplicates and failures: OK');
} finally {fs.rmSync(tmp,{force:true,recursive:true});}
