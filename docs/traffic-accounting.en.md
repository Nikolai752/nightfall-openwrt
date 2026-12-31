# Application traffic, VPN and IPv6

[Русский](traffic-accounting.md) · [English](traffic-accounting.en.md) · [简体中文](traffic-accounting.zh-CN.md)

## Three minutes of client speed

In **Status → Devices**, the top RX/TX chart sums already-published accounted Internet rates for LAN/VLAN clients with IPv4 and IPv6. It is not a measurement of the WAN port, internal LAN traffic or the router's own connections. Values can therefore differ from WAN and from the older sum of current IPv4 device rows.

After a successful cycle Collector keeps up to 64 samples from the last 180 seconds in `/tmp/nightfall/client.speed.ram`: timestamp, interval, aggregate RX/TX and an incomplete-accounting flag. This new series contains no IP/MAC addresses, names or per-device history; it is not copied into browser storage, backups, or persistent USB/flash history. An individual device's speed chart accumulates on the open page; daily and multi-day cumulative counters retain their existing storage rules. The new series reuses published rates without another conntrack scan; a failed write does not cancel primary accounting.

No-data, accumulating-history, sample-gap and offloading warnings describe data quality, not zero traffic. Collector must be running with conntrack accounting enabled, and several consecutive successful cycles are needed. Stale or failed samples are not interpolated. Clock discontinuities and Collector restart begin a new series. With flow offloading, do not treat the chart as a complete throughput measurement.

## My rules

1. Go to Overview → Traffic by application → Unrecognized. Select ＋ Rule beside a domain. Choose a catalog app, your existing rule or a new name and icon.
2. For traffic without DNS, open Today → Recognition diagnostics. Select a TCP or UDP destination without a DNS name. Verify the service first. Multiple apps may share CDN endpoints and confirmed DNS names can take precedence.
3. Add more addresses under My rules. Remove one with × and save, disable the rule temporarily or confirm deletion of the entire rule. Rules apply to all devices and routes.

For example, one TV application can contain `video.example.org`, `stream.example.net` and `192.0.2.5/tcp/8443`. Domains include subdomains. IPv4 and IPv6 destinations require a protocol and port. The editor accepts 1–64 addresses per rule and a payload up to 4096 bytes. Exact duplicates are rejected. Reopen the list if another tab changed it.

By default LuCI and Telegram regroup exact “Other · domain” matches on read. Turn off the history option to reverse this view. Raw counters and already classified traffic remain intact. Historical IP-only and ambiguous CDN entries stay under Other. Active connections can retain their old name until reconnection.

Nightfall backups include `/etc/nightfall-apps.list`. The editor only changes rows marked `nf-ui`. Disabled rows use the `#nf-off:` prefix. Manual rules remain in place. TVIP already includes `tvip-media.net` without matching all traffic on port 80.

## Turn accounting on or off without losing DNS settings

When enabled, Nightfall saves the original dnsmasq logging options (`logqueries` and `logfacility`) in `/etc/nightfall-apps.prev`. If LuCI has pending DHCP changes, apply or discard **your own** edits before retrying. Disabling accounting without a snapshot does not reset dnsmasq. If you have since changed the logging settings to a different configuration, Nightfall leaves them alone.

If the snapshot is missing and dnsmasq still writes to `/tmp/nightfall-dns.log`, Nightfall blocks disabling accounting and uninstalling. Restore the old logging settings manually or choose another `logfacility`, apply your changes and restart dnsmasq. Then retry. This prevents an unmanaged log from filling RAM.

If restoration fails, keep the snapshot. Check the error, dnsmasq and any pending DHCP edits, then retry disabling accounting. A full uninstall stops before removing Nightfall files if this step fails. Before an OpenWrt upgrade **with settings retained**, check `sysupgrade -l`: custom rules in `/etc/nightfall-apps.list` and the snapshot in `/etc/nightfall-apps.prev` are on the keep list when present. This does not back up traffic history.

### Daily quotas

Daily quota usage is tracked per MAC from new samples after the upgrade. Existing IP totals are preserved and do not count against a new owner’s quota. The collector adds a delta to `quota.day` only when both samples identify the same owner. Handover intervals and conflicting leases are skipped for quota purposes. Totals can therefore differ from `dev.day`. When history persistence is enabled, daily quota counters are saved along with it.

Without query IDs in a dnsmasq log, adjacent replies can belong to different queries. Nightfall classifies the name on the address reply itself, not the name from a previous CNAME entry. Some traffic may remain under Other rather than be assigned to the wrong app.

## Reading the identification percentage

The bar shows the share of downloaded and uploaded bytes outside Other for the selected device and period. It includes apps beyond the visible leaders and identified apps with an unknown route. It works without Steer and is hidden when there is no traffic.

A unique DNS Observer answer for the same device can identify subsequent bytes on a previously ambiguous connection. Existing history is unchanged. The catalog adds Wildberries media domains including geobasket.ru and the specific Apple host apple-relay.fastly-edge.com. Other Fastly hosts are evaluated separately.

New flows with verified `kinopoisk.ru` and `music.yandex.ru` domains are labelled Kinopoisk and Yandex Music. Shared `strm.yandex.net` and `strm.yandex.ru` hosts are labelled Yandex · streaming: DNS cannot reliably distinguish music from video on a shared CDN. Other domains matched by the generic Yandex rule keep the Yandex label. When the same device and destination match several services, the traffic stays under Other · Shared IP (CDN). Existing history is not redistributed, and active connections may retain the prior label.

## 1. Enable accounting

Open **Overview → Traffic by application** and enable accounting in full mode. Open a new site or video and wait two sampling cycles. If the card is empty, check these values over SSH.

```sh
cat /www/luci-static/nightfall/version.json
grep -E '^(APPS|LITE|DNS_KEEP_HOURS)=' /etc/nightfall-monitor.conf
sysctl net.netfilter.nf_conntrack_acct
ubus call service list '{"name":"nightfall-collector"}' | grep -E '"running"|/usr/(libexec/nightfall-collector|sbin/nightfall-dns-observer)'
cat /tmp/nightfall/collector.timing
```

Look for `APPS=1`, Lite mode off, `nf_conntrack_acct = 1` and `rc=0` for the last completed cycle. Settings using defaults can be absent. Compare `start` after two cycles. If it stays unchanged, check Collector. The difference between `dev_done` and `start` measures processing time without the sleep interval.

![Application traffic card with synthetic data, Russian UI](demo/traffic-card.png)

_Application traffic card with synthetic data, Russian UI._

| Indicator | What to check |
| --- | --- |
| Collector | If stopped, current counters cannot refresh. Check `logread \| grep -i nightfall`. |
| DNS Observer | The bundled binary requires AArch64, full mode and a detectable LAN interface. The dnsmasq source remains available without Observer. |
| VPN / Direct | Waiting means no qualifying traffic today. An undetermined route means only Unknown has been seen. The indicator does not test the VPN server. |

## 2. Check a device behind a repeater

A phone may query DNS over IPv6 and download over IPv4. Nightfall checks active DHCP leases, LuCI host hints and neighbours. It also checks DHCPv6 Ethernet DUID-LL/LLT and paired DAD and MLDv2 messages seen by Observer when the address appears. A shared repeater MAC cannot distinguish clients.

1. Once Observer starts, reconnect one device to Wi-Fi, open a new video and wait two Collector cycles.
2. Replace `192.0.2.21` with its current IPv4 address. This builds a separate map without manual aliases and leaves your settings intact.
3. Compare the output with the Wi-Fi address list on the device. Ignore address order and leading zeros.

```sh
IP=192.0.2.21
(
  set -e
  umask 077
  T=$(mktemp -d /tmp/nf-check.XXXXXX)
  trap 'rm -f "$T/map"; rmdir "$T"' EXIT
  NF_STATIC_MAP=/dev/null NF_CONFIRMED_DIR="$T" /usr/libexec/nightfall-device-map > "$T/map"
  awk -F'|' -v ip="$IP" '
    { mac[$1]=$2 }
    END {
      if (!(ip in mac)) { print "IPv4 not found"; exit 1 }
      for (a in mac) if (mac[a]==mac[ip]) print a
    }' "$T/map"
)
```

A link-local `fe80::` or stable address alone does not confirm a temporary address. Check the Wi-Fi network and multicast forwarding. Observer rebuilds event pairs after startup. A pair lasts up to six hours and requires a current neighbour entry. Conflicts can leave an address unresolved. See [Device Map and optional manual aliases](dns-observer.md).

## 3. Compare apps and routes

Run twice on the same day, before and after viewing. Compare byte increments. The second command shows the first ten destination rows for the device.

```sh
IP=192.0.2.21
awk -F'|' -v ip="$IP" '$1==ip {print $2,$3,$4,$5}' /tmp/nightfall/apps.day
awk -F'|' -v ip="$IP" '$1==ip {print $2,$3,$4,$5}' /tmp/nightfall/apps.ip.day | head
```

Rows contain the app, route, RX and TX in bytes. The second table substitutes the destination IP for the app. A CDN address can serve multiple apps. The daily destination table keeps up to 5,000 rows across the network ranked by combined RX and TX.

- **VPN / Direct / Unknown** describe the route. A known app can have an unknown route and vice versa. A VPN on the client and encrypted DNS limit visibility.
- **No DNS name** can mean direct IP access, cached DNS or expired evidence. Conflicting services for one client and address can produce a shared CDN label.
- **Retention** for dnsmasq uses `DNS_KEEP_HOURS` in `/etc/nightfall-monitor.conf` (6–168 hours, default 6). Observer uses DNS TTL. Changes apply to new samples.
- **After idle periods**, missing flows leave the active list. Collector retains up to 2,048 baselines in `ct.recent` for up to 120 seconds and counts the increase if a flow resumes. A fully empty table retires flows. A failed read preserves the previous baseline.

## 4. Check history storage

```sh
grep -E '^(mode|persist|persist_dir|persist_last|persist_error|persist_blocked)=' /tmp/nightfall/info
df -h
```

With persistence enabled, check the volume containing `persist_dir`, `persist=1`, `persist_error=0`, `persist_blocked=0` and a newer `persist_last` after the next save. A reboot can lose the unsaved interval in RAM. Daily WAN totals in `traffic.daily` use exact interface-counter increments. On graceful stop Collector attempts to flush the current day and any deferred dated increments. If the local WAN write fails, other history files are still saved to an available drive and persistence reports an error. Deferred increments remain in RAM until a successful flush; both extra Steer fields in `apps.hist` survive USB restoration. If restore fails, keep the archive, check the mount, free space and logs. [Settings backups](backup-restore.en.md) and history persistence are separate.

Remove addresses, device names and domains before sharing diagnostics.
