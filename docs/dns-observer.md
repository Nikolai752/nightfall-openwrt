# Nightfall DNS Observer

Nightfall DNS Observer is a passive LAN DNS response collector integrated with the Resource Monitor application accounting. It observes DNS answers on the active LAN L3 device and enriches the existing application classifier. The collector resolves the interface from `ubus` (`network.interface.lan` → `l3_device`), then falls back to `network.lan.device` or a single `network.lan.ifname` value. It verifies that the interface exists before starting; if detection is missing, ambiguous, or points to a nonexistent interface, Observer is skipped and the reason is logged. It does not redirect DNS, alter dnsmasq/Steer, add firewall rules, or change routing.

## Product integration

- The `nightfall-dns-observer` OpenWrt feed package builds the C observer for the target architecture.
- `luci-app-nightfall-monitor` depends on that package when installed through the OpenWrt package manager.
- The signed Nightfall root archive carries a pinned static **AArch64-only** build at `/usr/sbin/nightfall-dns-observer`. The bundled Observer runs only on `aarch64`/`arm64`; on other CPU architectures this release does not provide Observer runtime, while the rest of Nightfall continues to work.
- The collector supervises the observer only when application accounting is enabled (`APPS=1`) and Lite mode is off.
- The observer writes `/tmp/nightfall/dns-observer.map`.
- The collector imports active observer records into the separate `/tmp/nightfall/dns-observer.apps.map` using the same `apps.list` and user-rule classifier as dnsmasq records. Observer application associations retain the querying LAN client IP through conntrack accounting; a client-specific association takes precedence over the global dnsmasq map.
- The conntrack accounting pipeline merges both sources before classifying destination IPs. Conflicting services on a shared CDN/anycast IP remain marked as a shared-IP ambiguity; the last DNS response does not win.
- The existing `dns.map` and dnsmasq offset are not replaced or reset by Observer integration.

## Responsibility boundaries

1. **DNS Observer** collects IP, hostname, TTL expiry, client IP and observed Ethernet destination MAC.
2. **Device Resolver** is authoritative for endpoint identity. The collector rebuilds `device.ipmac.map` from live DHCP leases, LuCI host hints (IPv4 and IPv6) and neighbour data. DHCP wins; conflicting leases and ambiguous host hints are not used to merge endpoints. Shared next-hop MACs are excluded from fallback attribution when multiple IPv4 neighbours share them or when a link-local EUI-64 reconstructs a live DHCP endpoint MAC different from the observed neighbour MAC. The EUI-64 rule is limited to link-local addresses and never groups global IPv6 privacy addresses by count. The Observer's Ethernet MAC is diagnostic only: a repeater can proxy or rewrite the L2 identity.
3. **Application classifier** uses the built-in `apps.list` and optional `/etc/nightfall-apps.list` rules.
4. **Monitor** attributes conntrack traffic to its LAN source IP, resolves that IP to a device with the existing resolver, and shows application totals. The Wi-Fi client list can label a downstream endpoint as being behind a repeater only when the existing station/neighbour correlation supports it.

For Cudy RE3000-style deployments, do not treat a shared neighbour MAC as the identity of every downstream device. DHCP leases take precedence. A unique LuCI Host Hint can link a privacy IPv6 address to its DHCP-backed endpoint. If the repeater hides that relationship, an administrator can add a verified alias in `/etc/nightfall-device-map.list`, one `MAC|IP` entry per line; the MAC must have a current DHCP lease. Example:

```text
02:11:22:33:44:55|fd61:1234:5678::1
```

The explicit alias overrides only the proxy-neighbour inference, never a conflicting DHCP lease. Duplicate aliases for one IP remain unresolved. Keep the file private (`chmod 600`) and remove an alias if the client address changes or is reassigned. Without a verified host hint or explicit alias, privacy IPv6 stays unresolved instead of being assigned to every client behind the repeater MAC.

## Observer map

The map is written atomically every five seconds and on clean shutdown:

```text
IP|hostname|expires_epoch|client_ip|client_mac
```

- IPv4 and IPv6 A/AAAA answers.
- Client IP and destination Ethernet MAC from the observed response frame.
- Multiple hostnames for the same IP and multiple clients are retained as separate associations.
- Repeated answers refresh the existing association instead of creating duplicates.
- CNAME answer chains are followed back to the original question; the association TTL is the minimum TTL across the CNAME chain and address record.
- Expired records are pruned; a valid map is loaded on restart.
- `DNS_KEEP_HOURS` limits retention of dnsmasq-derived entries in `dns.map`. Passive Observer associations follow the DNS answer TTL and the Observer cache bound; they are not truncated by `DNS_KEEP_HOURS`.
- Cache is bounded to 16,384 associations; if full, expired entries are removed first, then the entry nearest expiry is evicted.
- Map permissions are set to `0600`; replacement uses a temporary file and atomic rename.
- A coarse classic-BPF filter in the kernel drops non-IP/non-VLAN Ethernet frames. Detailed UDP/DNS validation remains in the parser to preserve IPv6 extension-header support.

The Observer map is separate from the application map. The importer keeps only unexpired records and reuses the same domain rules as the existing dnsmasq parser. Its application-map format is `IP|application|expires_epoch|hostname|client_ip`; client identity is not discarded. Before each application-accounting pass, the collector resolves each known endpoint address to a canonical device key: a DHCP-backed MAC when the relationship is unambiguous, otherwise the normalized IP address. IPv6 addresses are expanded to a canonical form on both the DNS and conntrack paths. Observer associations are keyed by `(device_key, destination_ip)`, so an IPv6 DNS query can explain an IPv4 conntrack flow from the same dual-stack device when host hints establish the same endpoint MAC. Different devices may still classify the same CDN/anycast IP differently. If one endpoint has conflicting application names for the same destination IP, its result remains `Прочее · Общий IP (CDN)`. The older dnsmasq map has no client identity and is used only as a global fallback when no endpoint-scoped Observer mapping exists.

## Build and tests

Host parser/cache tests:

```sh
sh tools/test-dns-observer.sh
sh tools/test-dns-map.sh
sh tools/test-dns-observer-accounting.sh
sh tools/test-device-map.sh
node tools/test-monitor-device-identity.js
```

The OpenWrt feed package is in `nightfall-dns-observer/`. It compiles the source with the target toolchain and installs `/usr/sbin/nightfall-dns-observer`. The monitor package declares it as a dependency. Release and test archives include a statically linked **AArch64-only** runtime built with the pinned OpenWrt 25.12.6 MediaTek Filogic toolchain; this covers Cudy WR3000U v1. The universal archive does not launch Observer on non-AArch64 routers.

The Observer tests cover captured YouTube A/CNAME examples, IPv6 Ethernet frame decoding, client IP/MAC extraction, duplicate refresh, shared-IP/multiple-hostname retention, per-client separation, TTL expiry, and map persistence/restore. DNS map tests cover importing Observer answers through `apps.list`, including YouTube, MAX, client identity retention, shared-IP associations and expiry. Endpoint-scoped accounting tests verify that an IPv6 Observer record can classify an IPv4 conntrack flow for the same DHCP-identified device, that different clients can map a shared destination IP to different apps, and that conflicting domains remain ambiguous. Device-map tests simulate new dual-stack clients, DHCP authority, ambiguous mappings and RE3000 proxy neighbours without requiring additional physical devices. UI device identity tests cover DHCP authority and repeater presentation.

## Manual run for diagnostics

The package-managed collector starts the observer automatically when `APPS=1`. For isolated diagnostics, stop the collector first, determine the active LAN device, then pass it to the Observer (replace the example value with the detected device):

```sh
LAN_DEVICE="$(ubus call network.interface.lan status | jsonfilter -e '@.l3_device')"
mkdir -p /tmp/nightfall
/usr/sbin/nightfall-dns-observer "$LAN_DEVICE" /tmp/nightfall/dns-observer.map
```

Stop with Ctrl-C or SIGTERM. The map can be inspected from another shell:

```sh
cat /tmp/nightfall/dns-observer.map
cat /tmp/nightfall/dns-observer.apps.map
```

## Scope and limitations

- Capture is interface-wide: no client IP allowlist is used. Devices connected by Ethernet, Wi-Fi, or a bridged access point are included when their DNS response frames traverse the selected bridge.
- This version parses unfragmented UDP DNS responses from source port 53 or 5300. IPv4/IPv6 fragmented packets and DNS over TCP are not decoded yet.
- DoH, DoT, and DoQ are encrypted transports and cannot be decoded by passive DNS packet observation. Devices using them may not contribute DNS mappings unless they also issue ordinary DNS queries.
- The Ethernet destination MAC is not guaranteed to be the endpoint MAC behind every repeater. On a proxy bridge it can identify the repeater station. Use DHCP/Device Resolver for endpoint identity.
- A DNS answer is an IP/name association, not proof that every subsequent connection to a shared CDN IP belongs to one hostname. Conflicting app associations are deliberately treated as ambiguous.
