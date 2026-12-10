# Nightfall DNS Observer

Passive LAN DNS response observer for OpenWrt. It listens on the selected bridge (normally `br-lan`) and records DNS answers seen for **all clients on that bridge**. It does not redirect DNS, alter dnsmasq/Steer, add firewall rules, or change routing.

## What it records

The separate map is written atomically every five seconds and on clean shutdown:

```text
IP|hostname|expires_epoch|client_ip|client_mac
```

- IPv4 and IPv6 A/AAAA answers.
- Client IP and destination Ethernet MAC from the observed response frame.
- Multiple hostnames for the same IP and multiple clients are retained as separate associations.
- Repeated answers refresh the existing association instead of creating duplicates.
- CNAME answer chains are followed back to the original question; the association TTL is the minimum TTL across the CNAME chain and address record.
- Expired records are pruned; a valid map is loaded on restart.
- Cache is bounded to 16,384 associations; if full, expired entries are removed first, then the entry nearest expiry is evicted.
- Map permissions are set to `0600`; replacement uses a temporary file and atomic rename.
- A coarse classic-BPF filter in the kernel drops non-IP/non-VLAN Ethernet frames. Detailed UDP/DNS validation remains in the parser to preserve IPv6 extension-header support.

## Build and tests

```sh
sh tools/test-dns-observer.sh
```

The tests cover captured YouTube A/CNAME examples, IPv6 Ethernet frame decoding, client IP/MAC extraction, duplicate refresh, shared-IP/multiple-hostname retention, per-client separation, TTL expiry, and map persistence/restore. Both parser-test and production binaries compile with `-Wall -Wextra -Werror`.

## Run on OpenWrt

```sh
mkdir -p /tmp/nightfall
/tmp/nightfall-dns-observer br-lan /tmp/nightfall/dns-observer.map
```

Stop with Ctrl-C or SIGTERM. The process prints counters to stderr at shutdown. The map is refreshed while it runs, so it can also be inspected from another shell:

```sh
cat /tmp/nightfall/dns-observer.map
```

The default map path, when the second argument is omitted, is `/tmp/nightfall/dns-observer.map`.

## Scope and limitations

- Capture is interface-wide: no client IP allowlist is used. Devices connected by Ethernet, Wi-Fi, or a bridged access point are included when their DNS response frames traverse the selected bridge.
- This version parses unfragmented UDP DNS responses from source port 53 or 5300. IPv4/IPv6 fragmented packets and DNS over TCP are not decoded yet.
- DoH, DoT, and DoQ are encrypted transports and cannot be decoded by passive DNS packet observation. Devices using them may not contribute DNS mappings unless they also issue ordinary DNS queries.
- The MAC is taken from the Ethernet destination address of the observed response. This is the client MAC on the normal bridged LAN egress path; deployments with unusual L2 encapsulation should verify it. Device display names are deliberately not inferred here; a later collector integration can join the recorded IP/MAC to DHCP leases and IPv6 neighbor data.
- The observer map is intentionally separate from `dns.map`; no collector integration is included until live router validation is complete.
- The map contains DNS-derived IP/name associations, not proof that every subsequent connection to a shared CDN IP belongs to one hostname. Keep all associations; do not collapse a shared IP to a single application.
