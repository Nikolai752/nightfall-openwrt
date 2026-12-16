# Steer DNS map (optional)

[Русский](steer-dns-map.md) · [English](steer-dns-map.en.md) · [简体中文](steer-dns-map.zh-CN.md)

Nightfall Collector can use the read-only local `steer dns-map` schema 1 interface introduced in Steer 2.7.0. Thanks to [xyzmean and the Steer project](https://github.com/splify2/steer/issues/45#issuecomment-7749112540) for implementing the API.

The integration is optional; no Steer package, upgrade, route change, or DNS configuration change is required. Older versions (including Zapret Manager installations with Steer 2.5), disabled export, malformed or unsupported schema, timeout and incomplete pagination fall back to existing accounting. The collector checks availability by attempting the command and backs off on failure. DNS Observer, dnsmasq and existing IP-prefix rules keep their priority. The Steer map is a global last-resort source, not a per-client DNS record; conflicting labels are ambiguous, and channel/out never replace conntrack routing evidence.

The collector refreshes at most every 30 seconds, with a five-minute retry delay after failure. Each command has a three-second timeout and a file size limit. The whole import has four seconds for up to 32 pages of 64 records. Partial snapshots are discarded. Real-IP TTL is capped locally at 60 seconds. Fake-IP uses a 30-second validity window and only the advertised address is classified. Pages are separate snapshots. Steer administrators can disable export with `dns.export_map: false`.

A Steer label stays provisional for the lifetime of the flow, including brief gaps in conntrack dumps. Later Observer, dnsmasq or prefix evidence can correct subsequent traffic. Repeated domains attributed to one app do not create a conflict. For example, `chatgpt.com` and `codex-cloud-backend.chatgpt.com` on the same address both match OpenAI.

## Verify on OpenWrt

Enable application accounting in full mode. Wait for two collection cycles. Open **Resource Monitor → Overview → Nightfall resources**. The Steer panel is hidden when Steer is unavailable or accounting is disabled. Record and unique IP counts describe the last complete, deduplicated snapshot. Six domain–address pairs can represent four distinct IPs. Failed imports show no counts.

IP matches count traffic to addresses in the live Steer map at sampling time, including shared IPs and apps already identified by Observer. Additional identification counts bytes only when Steer supplied the app label. Eleven matching addresses can therefore contribute zero additional bytes. DNS lookups alone add no traffic.

Both percentages use all uploads and downloads for the selected period and device. Do not add them. An established flow can keep its app label after the IP expires. A single unknown dnsmasq domain can be refined by an unambiguous Steer label if there is no device-specific answer, conflict or matching prefix.

```sh
cat /tmp/nightfall/steer-dns.status
cat /tmp/nightfall/collector.timing
```

- `ready` means the collector imported records. It does not imply active connections.
- `empty` means the query succeeded with no usable records.
- `unavailable` means Steer, timeout or the import helper is missing.
- `failed` means the import failed. Check jshn and run `steer dns-map --limit 32` locally as root. Redact addresses and domains before sharing output.

`elapsed_ms` measures import time at roughly 10 ms resolution. `helper_peak_kib` measures peak RSS of the shell script up to the last processed page. It excludes child processes and tmpfs files. Run `sh tools/test-steer-capacity.sh` from the source tree to test a synthetic 2,048-entry map. Only the jshn mode measures the device parser.

Optional fields 6 and 7 in `apps.day` store additional and IP-matched bytes respectively. In `apps.hist` they are fields 7 and 8. Missing fields count as zero. Previous intervals are not recalculated.

## Attribution diagnostics

In the app traffic card, select Unrecognized or Attribution diagnostics to open searchable dialogs with independent scrolling. The first uses the selected period and device. Diagnostics are available for today.

Nightfall separates concurrent CNAME chains in numbered dnsmasq logs. Today shows IPv4 UDP bindings for 127.0.0.1#port entries in the first dnsmasq instance. This checks local sockets without testing resolution or changing settings. Added Plati.Market and digiseller2.mycdn.ink.

In full mode with app accounting enabled, select Today and a device. Per-client totals include each source, older connections without a recorded source and Other. The final column counts bytes where unambiguous sources name different apps. These bytes are already included. RAM retains up to 128 client addresses and the 512 largest Other combinations across the network. Evicted records may restart at zero. Collection starts at installation and resets at midnight, reboot, clearing or disabling accounting.

~~~text
/tmp/nightfall/apps.sources
client|observer|dnsmasq|steer|ip_rules|legacy|other|disagreement_bytes
/tmp/nightfall/apps.other
client|destination|protocol|port|route|nodns/cdn/multi/domain|bytes
~~~

## Remote access and late DNS answers

For exact TCP and UDP destinations, add an optional fourth field to `/etc/nightfall-apps.list`, for example `Remote|||192.0.2.5/tcp/8443 2001:db8::5/udp/8443`.

Use space-separated IPv4 or IPv6 destinations with tcp or udp and ports 1–65535. Three-field rules still work. User entries win identical exact matches. Exact rules precede prefixes and respect per-device answers and known dnsmasq labels. Address ownership may change. These rules affect reporting only.

The next sample within 45 seconds can transfer the previous no-DNS bytes from Other when Observer, dnsmasq or Steer provides an unambiguous answer for the same live flow, route and day. Gaps, counter resets, ID changes or ambiguity prevent transfer. Totals and previous days stay unchanged.
