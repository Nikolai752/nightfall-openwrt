// SPDX-License-Identifier: Apache-2.0
import { open, lstat, popen, stdin } from 'fs';
import { cursor } from 'uci';
import { failure, parseRequest, validConfig, lookup } from '/usr/share/nightfall/relay-name-lookup-core.uc';
function readBounded(path, max, optional) {
	let info = lstat(path);
	if (!info) return optional ? '' : null;
	if (info.type != 'file' || info.size > max) return null;
	let f = open(path, 'r');
	if (!f) return null;
	let content = f.read(max+1);
	let closed = f.close();
	return closed && type(content) == 'string' && length(content) <= max ? content : null;
}
function readConfig() {
	// Dedicated config is absent/off until provisioned. Ignore uncommitted UCI deltas.
	let info=lstat('/etc/config/nightfall_relay_names');
	if (!info || info.type!='file' || info.size>16384) return null;
	let c=cursor('/etc/config','/dev/null');
	let row=c.get_all('nightfall_relay_names','lookup');
	if (!row || row['.type']!='lookup' || row.enabled!='1') return null;
	let config={enabled:true,peer:row.peer,exclude:row.exclude??[]};
	return validConfig(config) ? config : null;
}
function call() {
	// Limit input before decoding; session tokens are never printed or retained.
	let raw=stdin.read(2049);
	if (type(raw)!='string' || length(raw)>2048) return failure();
	let req=json(raw), wanted=parseRequest(req);
	if (!wanted) return failure();
	let config=readConfig(); if (!config) return failure();
	if (!length(wanted)) return lookup(req,config,null,'','',time());
	let manual=readBounded('/etc/nightfall-devices.list',65536,true);
	let leases=readBounded('/tmp/dhcp.leases',262144,true);
	if (manual==null || leases==null) return failure();
	// No command or argument is derived from the request. Reuse the local
	// production live WDS observer; resolve only its REACHABLE/STALE members.
	let p=popen('/usr/libexec/nightfall-wds 2>/dev/null','r');
	if (!p) return failure();
	let text=p.read(1048577), status=p.close();
	if (status!=0 || type(text)!='string' || length(text)>1048576) return failure();
	// If the owner changed/disabled pairing while local observation ran, do
	// not return a result under its former authority.
	let latest=readConfig();
	if (!latest || sprintf('%J',latest)!=sprintf('%J',config)) return failure();
	return lookup(req,config,json(text),manual,leases,time());
}
let result;
try { result=call(); } catch (e) { result=failure(); }
printf('%J\n',result);
