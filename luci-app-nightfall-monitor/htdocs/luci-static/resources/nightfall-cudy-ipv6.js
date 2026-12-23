'use strict';
'require baseclass';

function endpointMac(value) {
	if (typeof value !== 'string' || !/^(?:[0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(value)) return '';
	const mac = value.toUpperCase();
	return (parseInt(mac.slice(0, 2), 16) & 1) || mac === '00:00:00:00:00:00' ? '' : mac;
}

/* Return only GUA or ULA host addresses. A link-local address is not unique
 * without an interface, and mapped IPv4 is not IPv6 endpoint evidence. */
function ipv6Address(value) {
	if (typeof value !== 'string' || !/^[0-9a-f:]+$/i.test(value) || !value.includes(':')) return '';
	const parts = value.toLowerCase().split('::');
	if (parts.length > 2) return '';
	const left = parts[0] ? parts[0].split(':') : [];
	const right = parts.length === 2 && parts[1] ? parts[1].split(':') : [];
	const count = left.length + right.length;
	if ((parts.length === 1 ? count !== 8 : count >= 8) ||
		!left.concat(right).every(x => /^[0-9a-f]{1,4}$/.test(x))) return '';
	const words = left.concat(Array(8 - count).fill('0'), right).map(x => parseInt(x, 16));
	if ((words[0] & 0xe000) !== 0x2000 && (words[0] & 0xfe00) !== 0xfc00) return '';
	// RFC 5952: compress the longest zero run (first if tied).
	let start = -1, length = 1;
	for (let i = 0; i < words.length;) {
		if (words[i] !== 0) { i++; continue; }
		let end = i + 1;
		while (end < words.length && words[end] === 0) end++;
		if (end - i > length) { start = i; length = end - i; }
		i = end;
	}
	const hex = words.map(x => x.toString(16));
	return start < 0 ? hex.join(':') : hex.slice(0, start).join(':') + '::' + hex.slice(start + length).join(':');
}

function ipv4Address(value) {
	if (typeof value !== 'string' || !/^\d{1,3}(?:\.\d{1,3}){3}$/.test(value)) return '';
	const bytes = value.split('.').map(Number);
	return bytes.every(n => n <= 255) ? bytes.join('.') : '';
}

/* Optional, display-only evidence for a manually imported single endpoint.
 * Rows: [address, lladdr, NUD-state, scope] from a trusted router neighbour
 * snapshot. Only explicit "lan" scope is usable as positive evidence.
 * Legacy devices.neigh triples do not carry scope: they can rule out a
 * claim (shared MAC or conflicting owner), but cannot establish one.
 * sharedRadios is the array of all known repeater/radio MAC addresses.
 * An empty result means no confirmed, individual IPv6 address is known. */
function ipv6For(mac, neighbours, sharedRadios) {
	const target = endpointMac(mac);
	if (!target || !Array.isArray(neighbours) || !Array.isArray(sharedRadios) ||
		sharedRadios.some(radio => !endpointMac(radio)) ||
		sharedRadios.some(radio => endpointMac(radio) === target)) return [];

	const v4 = new Set(), candidates = new Map();
	for (const row of neighbours) {
		if (!Array.isArray(row)) continue;
		const owner = endpointMac(row[1]), ip = ipv6Address(row[0]);
		if (!ip) {
			// Multiple IPv4 neighbours on one MAC may indicate a proxy.
			const ipv4 = ipv4Address(row[0]);
			if (ipv4 && owner === target) v4.add(ipv4);
			continue;
		}
		if (!candidates.has(ip)) candidates.set(ip, { confirmed: false, conflict: false });
		const evidence = candidates.get(ip);
		// Even a stale or unscoped contradictory owner is disqualifying.
		if (!owner || owner !== target) evidence.conflict = true;
		else if (row[3] === 'lan' && typeof row[2] === 'string' && row[2].toUpperCase() === 'REACHABLE')
			evidence.confirmed = true;
	}
	if (v4.size > 1) return [];
	return Array.from(candidates).filter(([, evidence]) => evidence.confirmed && !evidence.conflict)
		.map(([ip]) => ip).sort();
}

return baseclass.extend({ ipv6For: ipv6For });
