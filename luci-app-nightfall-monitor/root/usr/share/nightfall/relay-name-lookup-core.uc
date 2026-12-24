// SPDX-License-Identifier: Apache-2.0
// Pure, bounded join of local WDS evidence and names. No network or state writes.
const MAX_MACS = 32, MAX_EXCLUDE = 16, MAX_MANUAL = 65536, MAX_LEASES = 262144;
function failure() { return { ok:false, rows:[] }; }
function validmac(m) {
	return type(m) == 'string' && length(m)==17 && m != '00:00:00:00:00:00' &&
		match(m, /^[0-9a-f][02468ace](:[0-9a-f]{2}){5}$/) != null;
}
function parseRequest(req) {
	if (type(req) != 'object') return null;
	for (let k in keys(req)) if (k != 'macs' && k != 'ttl' && k != 'ubus_rpc_session') return null;
	// uhttpd/rpcd may attach the transport session. Never use or return it as data.
	if ('ubus_rpc_session' in req &&
	    (type(req.ubus_rpc_session) != 'string' || length(req.ubus_rpc_session)!=32 || !match(req.ubus_rpc_session, /^[0-9a-f]{32}$/))) return null;
	// Optional capability request. Existing clients omit ttl and receive the
	// original three-field row protocol, never extra fields.
	if ('ttl' in req && (type(req.ttl) != 'int' || req.ttl < 1 || req.ttl > 300)) return null;
	if (type(req.macs) != 'array' || length(req.macs) > MAX_MACS) return null;
	let seen = {};
	for (let m in req.macs) {
		if (!validmac(m) || m in seen) return null;
		seen[m] = true;
	}
	return req.macs;
}
function validConfig(config) {
	if (type(config) != 'object' || config.enabled !== true || !validmac(config.peer) ||
	    type(config.exclude) != 'array' || length(config.exclude) > MAX_EXCLUDE) return false;
	let seen = {};
	for (let m in config.exclude) {
		if (!validmac(m) || m in seen) return false;
		seen[m] = true;
	}
	return true;
}
function ip4(s) {
	if (type(s) != 'string' || index(s,'\n')>=0) return null;
	let a = split(s, '.');
	if (length(a) != 4) return null;
	for (let v in a) if (!match(v, /^[0-9]{1,3}$/) || +v > 255) return null;
	if (+a[0] == 0 || +a[0] == 127 || +a[0] >= 224) return null;
	return join('.', map(a, v => sprintf('%d',+v)));
}
function ip6(s) {
	if (type(s) != 'string' || index(s,'\n')>=0 || length(s) > 39 || !match(s, /^[0-9a-f:]+$/) || index(s, ':') < 0) return null;
	let parts = split(s, '::'), a = [], b = [];
	if (length(parts) > 2) return null;
	if (length(parts) == 1) a = split(parts[0], ':');
	else {
		a = parts[0] == '' ? [] : split(parts[0], ':');
		b = parts[1] == '' ? [] : split(parts[1], ':');
		if (length(a) + length(b) >= 8) return null;
	}
	for (let v in [...a,...b]) if (!match(v, /^[0-9a-f]{1,4}$/)) return null;
	if (length(parts) == 2) while (length(a) + length(b) < 8) push(a, '0');
	a = [...a,...b];
	if (length(a) != 8) return null;
	let n = map(a, v => int(v, 16));
	// Do not accept multicast, link-local, unspecified or loopback evidence.
	if (n[0] >= 0xff00 || (n[0] >= 0xfe80 && n[0] <= 0xfebf)) return null;
	if (join(':',n) == '0:0:0:0:0:0:0:0' || join(':',n) == '0:0:0:0:0:0:0:1') return null;
	return join(':', map(n, v => sprintf('%04x',v)));
}
function ifname(s) { return type(s) == 'string' && index(s,'\n')<0 && match(s, /^[a-zA-Z0-9_.:][a-zA-Z0-9_.:-]{0,14}$/) != null; }
// Validate UTF-8 rather than emitting truncated byte sequences from legacy
// metadata. Permit human-readable Unicode, but omit control and bidi formatting.
function label(s) {
	if (type(s) != 'string' || length(s) > 160) return '';
	s = trim(s);
	let chars = 0;
	for (let i=0; i<length(s);) {
		let cp = ord(s,i++), n = 0, min = 0;
		if (cp >= 0xc2 && cp <= 0xdf) { cp &= 0x1f; n=1; min=0x80; }
		else if (cp >= 0xe0 && cp <= 0xef) { cp &= 0xf; n=2; min=0x800; }
		else if (cp >= 0xf0 && cp <= 0xf4) { cp &= 7; n=3; min=0x10000; }
		else if (cp >= 0x80) return '';
		while (n--) {
			if (i >= length(s)) return '';
			let t = ord(s,i++);
			if (t < 0x80 || t > 0xbf) return '';
			cp = cp*64 + (t & 0x3f);
		}
		if (cp < min || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff) ||
		    cp < 32 || (cp >= 0x7f && cp <= 0x9f) || (cp >= 0x202a && cp <= 0x202e) ||
		    (cp >= 0x2066 && cp <= 0x2069)) return '';
		if (++chars > 40) return '';
	}
	return s;
}
function unique(map, k, v, bad) {
	if (k in map && map[k] != v) bad[k] = true;
	else map[k] = v;
}
function parseLeases(text, epoch) {
	let own = {}, owner = {}, names = {}, expiry = {}, badmac = {}, badip = {}, badname = {};
	for (let line in split(text, '\n')) {
		if (!line) continue;
		let a = split(trim(line), /\s+/);
		if (length(a) < 3 || !match(a[0], /^[0-9]{1,12}$/) || (+a[0] != 0 && +a[0] <= epoch)) continue;
		let m = lc(a[1]), ip = ip4(a[2]);
		if (!validmac(m) || !ip) continue;
		unique(own,m,ip,badmac); unique(owner,ip,m,badip);
		let e = +a[0];
		// Duplicate identical MAC/IP/name records cannot extend a finite
		// lease. Zero denotes the existing permanent dnsmasq lease convention.
		if (!(m in expiry) || (e > 0 && (expiry[m] == 0 || e < expiry[m]))) expiry[m]=e;
		let n = length(a) > 3 && a[3] != '*' ? label(a[3]) : '';
		unique(names,m,n,badname);
	}
	return {own,owner,names,expiry,badmac,badip,badname};
}
function parseManual(text) {
	let names = {}, bad = {};
	for (let line in split(text, '\n')) {
		if (!line) continue;
		let a = split(line,'|'), m = lc(a[0] || '');
		if (!validmac(m)) continue;
		if (length(a) != 4 || m in names) { bad[m] = true; continue; }
		names[m] = label(a[1]);
	}
	return {names,bad};
}
function lookup(req, config, wds, manualText, leaseText, epoch) {
	let wanted = parseRequest(req);
	if (!wanted || !validConfig(config)) return failure();
	let ttl = 'ttl' in req ? req.ttl : null;
	// In the opt-in shape a server epoch accompanies per-row absolute expiry.
	// Relay can derive remaining lifetime without assuming synchronized clocks.
	if (ttl != null && (type(epoch) != 'int' || epoch <= 0 || epoch > 999999999999)) return failure();
	function success(rows) {
		return ttl == null ? {ok:true,rows} : {ok:true,now:epoch,rows};
	}
	if (!length(wanted)) return success([]);
	if (type(wds) != 'object' || wds.ok !== true || type(wds.ports) != 'array' ||
	    type(wds.members) != 'array' || length(wds.ports) > 32 || length(wds.members) > 8192 ||
	    type(manualText) != 'string' || length(manualText) > MAX_MANUAL ||
	    type(leaseText) != 'string' || length(leaseText) > MAX_LEASES ||
	    type(epoch) != 'int' || epoch <= 0 || epoch > 999999999999) return failure();
	let ports = {}, deny = {}, paired = null, count = 0;
	for (let m in config.exclude) deny[m] = true;
	for (let p in wds.ports) {
		if (type(p) != 'array' || length(p) != 4 || !ifname(p[0]) || !ifname(p[1]) ||
		    index(p[0],p[1]+'.sta') != 0 || !match(substr(p[0],length(p[1])+4), /^[0-9]+$/) ||
		    (p[2] != '' && !validmac(p[2])) || p[0] in ports ||
		    type(p[3]) != 'int' || p[3]<0 || p[3]>7125) return failure();
		ports[p[0]]=p[2];
		if (p[2]) deny[p[2]]=true;
		if (p[2] == config.peer) { paired=p[0]; count++; }
	}
	if (count != 1) return failure();
	let macport={}, ipowner={}, v4={}, observed={}, observed4={}, badmac={}, badip={}, rows=[];
	for (let r in wds.members) {
		if (type(r) != 'array' || length(r) != 4 || !ifname(r[0]) || !(r[0] in ports) || !validmac(r[1]) ||
		    type(r[3]) != 'string' || !match(r[3], /^(REACHABLE|STALE|DELAY|PROBE)$/)) return failure();
		let ip = ip4(r[2]), v = ip || ip6(r[2]), m=r[1];
		if (!v) return failure();
		unique(macport,m,r[0],badmac); unique(ipowner,v,m,badip);
		// A shared proxy may expose several IPv4 endpoints under one MAC.
		if (ip) unique(v4,m,ip,badmac);
		// The production observer emits these members only after tracing
		// the current bridge FDB entry to a verified AP/VLAN WDS port.
		// STALE means the neighbour was seen before (not online status), but
		// the live FDB membership remains evidence of the path. Do not query
		// historical IPs or add arbitrary FDB-only endpoints.
		if (r[3] == 'REACHABLE' || r[3] == 'STALE') {
			observed[m] = true; if (ip) observed4[m]=ip;
		}
	}
	let leases=parseLeases(leaseText,epoch), manual=parseManual(manualText);
	// Cross-check all observed addresses, even stale rows for conflict exclusion.
	for (let ip in keys(ipowner)) {
		let m=ipowner[ip];
		if (ip in leases.badip || (ip in leases.owner && leases.owner[ip]!=m)) badmac[m]=true;
	}
	// Suppress every ambiguous IP claimant in one bounded linear pass.
	for (let r in wds.members) if ((ip4(r[2]) || ip6(r[2])) in badip) badmac[r[1]]=true;
	for (let m in wanted) {
		if (m in deny || macport[m] != paired || !observed[m] || m in badmac ||
		    m in leases.badmac || m in leases.badname || m in manual.bad) continue;
		if (m in leases.own && leases.own[m] in leases.badip) continue;
		if (m in v4 && m in leases.own && v4[m] != leases.own[m]) continue;
		// Exact manually assigned MAC name needs unambiguous *current FDB
		// membership*, including a STALE neighbour, rather than a live lease.
		// DHCP names additionally need an exact still-valid IPv4 lease
		// matching the REACHABLE/STALE neighbour on that same paired port.
		let row = null, expiry = null;
		if (manual.names[m]) row={mac:m,name:manual.names[m],source:'manual'};
		else if (observed4[m] && observed4[m]==leases.own[m] && leases.names[m]) {
			row={mac:m,name:leases.names[m],source:'dhcp'};
			expiry=leases.expiry[m];
		}
		if (!row) continue;
		if (ttl != null) {
			row.expires=epoch+ttl;
			if (expiry > 0 && expiry < row.expires) row.expires=expiry;
			if (row.expires <= epoch) continue;
		}
		push(rows,row);
	}
	return success(rows);
}

export { failure, parseRequest, validConfig, lookup };
