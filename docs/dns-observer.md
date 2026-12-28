# Nightfall DNS Observer

[Русский](dns-observer.ru.md) · [English](dns-observer.md) · [简体中文](dns-observer.zh-CN.md)

Nightfall DNS Observer is a passive LAN DNS and IPv6 event observer integrated with the Resource Monitor application accounting. It observes DNS answers on the active LAN L3 device and enriches the existing application classifier. The collector resolves the interface from `ubus` (`network.interface.lan` → `l3_device`), then falls back to `network.lan.device` or a single `network.lan.ifname` value. It verifies that the interface exists before starting; if detection is missing, ambiguous, or points to a nonexistent interface, Observer is skipped and the reason is logged. It does not redirect DNS, alter dnsmasq/Steer, add firewall rules, or change routing.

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
2. **Device Resolver** rebuilds `device.ipmac.map` from active DHCP leases, LuCI host hints, the neighbour table and the IPv6 evidence described below. An Ethernet destination MAC in a DNS reply may identify a repeater, so the classifier does not use it as an endpoint key.
3. **Application classifier** uses the built-in `apps.list` and optional `/etc/nightfall-apps.list` rules.
4. **Monitor** attributes conntrack traffic to its LAN source IP, resolves that IP to a device with the existing resolver, and shows application totals. The Wi-Fi client list can label a downstream endpoint as being behind a repeater only when the existing station/neighbour correlation supports it.

## Automatic IPv6 identification

For a quick check without editing settings, see [Русский](traffic-accounting.md), [English](traffic-accounting.en.md) or [简体中文](traffic-accounting.zh-CN.md).

- **DHCP and neighbours.** A unique live IPv4 lease anchors the endpoint. Link-local and ULA modified EUI-64 addresses can recover a MAC that matches a live lease. Several clients sharing a repeater MAC stay separate.
- **DHCPv6.** The resolver reads `ubus call dhcp ipv6leases` under either [device](https://github.com/openwrt/odhcpd/blob/5d7be43f8b9dec0eb47e245cfab81108bb131273/src/ubus.c#L113) or interface. It checks bound individual addresses, lease and address lifetimes and Ethernet DUID-LL or DUID-LLT. Delegated prefixes and hostnames cannot establish ownership.
- **New temporary addresses.** The Observer pairs a Duplicate Address Detection solicitation with a link-local [MLDv2](https://www.rfc-editor.org/rfc/rfc3810) join within ten seconds on the same Ethernet path. A [solicited-node group](https://www.rfc-editor.org/rfc/rfc4291#section-2.7.1) encodes only the low 24 address bits. The resolver checks the full target against a current neighbour, the reporter against a DHCP-backed identity and rejects observed suffix collisions or conflicting owners. This is passive evidence, not authentication.
- **Limits.** Observer tracks up to 256 groups in memory. Pairs expire after six hours at most and are rebuilt on startup. A missed join, a report without a link-local source, filtered multicast, or an expired pair can leave a privacy address unresolved. DNS names and a common destination IP alone never establish an identity.

The private companion file `/tmp/nightfall/dns-observer.map.v6` is separate from the DNS cache. It is refreshed when events change. Ignore rows whose expiry is in the past.

```text
target_ipv6|reporter_link_local|observed_path_mac|expires_epoch
```

### Optional manual fallback

Only use an address confirmed on the device. For an unresolved ULA behind a proxy, substitute the actual endpoint MAC and IPv6 address in this example.

```sh
/usr/libexec/nightfall-device-map --confirm-ipv6 02:11:22:33:44:55 fd12:3456::1234
```

The command checks a live DHCP lease, neighbour presence and conflicts. The entry under `/tmp/nightfall/confirmed6/` lasts up to 24 hours or until reboot. A new confirmation replaces the previous temporary entry for that MAC. Collector refreshes its map on the next pass.

For stable addresses only, an administrator can put one verified `MAC|IP` entry per line in `/etc/nightfall-device-map.list`. The MAC needs a current DHCP lease. Keep this file private (mode 0600), back it up separately and remove reassigned addresses. Conflicting static owners stay unresolved. Avoid permanent entries for rotating privacy addresses.

## Observer map

Every five seconds and on clean shutdown the Observer checks whether it needs to write the map. It replaces the file atomically when records change or the file is absent. Startup normalizes valid legacy four-column rows to the current format with `-` in the missing MAC field. The LuCI count includes unexpired data rows, not the header:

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

The Observer map is separate from the application map. The importer keeps only unexpired records and reuses the same domain rules as the existing dnsmasq parser. Its application-map format is `IP|application|expires_epoch|hostname|client_ip`; client identity is not discarded. Before each application-accounting pass, the collector resolves each known endpoint address to a canonical device key: a DHCP-backed MAC when the relationship is unambiguous, otherwise the normalized IP address. IPv6 addresses are expanded to a canonical form on both the DNS and conntrack paths. Observer associations are keyed by `(device_key, destination_ip)`, so an IPv6 DNS query can explain an IPv4 conntrack flow from the same dual-stack device when the resolver establishes the same endpoint MAC. Different devices may still classify the same CDN/anycast IP differently. If one endpoint has conflicting application names for the same destination IP, its result remains `Прочее · Общий IP (CDN)`. The older dnsmasq map has no client identity and is used only as a global fallback when no endpoint-scoped Observer mapping exists.

## Build and tests

Host parser/cache tests:

```sh
sh tools/test-dns-observer.sh
sh tools/test-dns-map.sh
sh tools/test-dns-observer-accounting.sh
sh tools/test-device-map.sh
sh tools/test-device-accounting.sh
sh tools/test-collector-lifecycle.sh
sh tools/test-persist.sh
node tools/test-monitor-device-identity.js
```

The OpenWrt feed package is in `nightfall-dns-observer/`. It compiles the source with the target toolchain and installs `/usr/sbin/nightfall-dns-observer`. The monitor package declares it as a dependency. Release and test archives include a statically linked **AArch64-only** runtime built with the pinned OpenWrt 25.12.6 MediaTek Filogic toolchain; this covers Cudy WR3000U v1. The universal archive does not launch Observer on non-AArch64 routers.

The Observer tests cover captured YouTube A/CNAME examples, IPv6 Ethernet frame decoding, client IP/MAC extraction, duplicate refresh, shared-IP/multiple-hostname retention, per-client separation, TTL expiry, and map persistence/restore. DNS map tests cover importing Observer answers through `apps.list`, including YouTube, MAX, client identity retention, shared-IP associations and expiry. Endpoint-scoped accounting tests verify that an IPv6 Observer record can classify an IPv4 conntrack flow for the same DHCP-identified device, that different clients can map a shared destination IP to different apps, and that conflicting domains remain ambiguous. Device-map tests simulate new dual-stack clients, DHCP authority, ambiguous mappings and RE3000 proxy neighbours without requiring additional physical devices. UI device identity tests cover DHCP authority and repeater presentation.

## Read-only diagnostics

With application accounting enabled and Lite off, check the selected interface and the running service. Check the last completed sample and DNS map sizes without printing browsing history. The automatic resolver can fall back to UCI when ubus lacks an L3 device.

```sh
ubus call network.interface.lan status | jsonfilter -e '@.l3_device'
ubus call service list '{"name":"nightfall-collector"}' | grep -E '"running"|/usr/sbin/nightfall-dns-observer'
cat /tmp/nightfall/collector.timing
wc -l /tmp/nightfall/dns-observer.map /tmp/nightfall/dns-observer.apps.map
awk -F'|' -v now="$(date +%s)" '$4+0>now {n++} END {print n+0}' /tmp/nightfall/dns-observer.map.v6
```

The last value counts live pairs across the entire LAN. Zero immediately after startup is possible. Check one endpoint separately using the [device procedure](traffic-accounting.en.md). Avoid running a second Observer against the same files or sharing unredacted maps.

## Scope and limitations

- Capture is interface-wide: no client IP allowlist is used. Devices connected by Ethernet, Wi-Fi, or a bridged access point are included when their DNS response frames traverse the selected bridge.
- This version parses unfragmented UDP DNS responses from source port 53 or 5300. IPv4/IPv6 fragmented packets and DNS over TCP are not decoded yet.
- DoH, DoT, and DoQ are encrypted transports and cannot be decoded by passive DNS packet observation. Devices using them may not contribute DNS mappings unless they also issue ordinary DNS queries.
- The Ethernet destination MAC is not guaranteed to be the endpoint MAC behind every repeater. On a proxy bridge it can identify the repeater station. Use DHCP/Device Resolver for endpoint identity.
- A DNS answer is an IP/name association, not proof that every subsequent connection to a shared CDN IP belongs to one hostname. Conflicting app associations are deliberately treated as ambiguous.
