# Steer DNS map (optional)

Nightfall Collector can use the read-only local `steer dns-map` schema 1 interface introduced in Steer 2.7.0. Thanks to [xyzmean and the Steer project](https://github.com/splify2/steer/issues/45#issuecomment-7749112540) for implementing the API.

The integration is optional; no Steer package, upgrade, route change, or DNS configuration change is required. Older versions (including Zapret Manager installations with Steer 2.5), disabled export, malformed or unsupported schema, timeout and incomplete pagination fall back to existing accounting. The collector checks availability by attempting the command and backs off on failure. DNS Observer, dnsmasq and existing IP-prefix rules keep their priority. The Steer map is a global last-resort source, not a per-client DNS record; conflicting labels are ambiguous, and channel/out never replace conntrack routing evidence.

The collector refreshes at most every 30 seconds, with a five-minute retry delay after failure. The command is bounded to 32 pages of 64 records, a four-second timeout (with one-second kill grace), and a per-page file size limit. Partial snapshots are not published; if the export exceeds these limits it is ignored. Real-IP TTL is capped locally at 60 seconds; fake-IP uses a short 30-second validity window, and only the advertised IP, not its backend, is classified. Each page is a point-in-time snapshot, not an atomic server-wide transaction. The map is kept in runtime storage only. Steer administrators can disable export with `dns.export_map: false`.

Real-router testing and performance measurements with Steer 2.7.0 are required before merging. Existing accumulated traffic is not rewritten.
