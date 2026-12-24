# Share verified WDS client names with Nightfall Relay

[Русский](relay-client-names.md) · [English](relay-client-names.en.md) · [简体中文](relay-client-names.zh-CN.md)

This optional lookup is off by default. Main-router Nightfall supplies **display names only** to Nightfall Relay. It does not change traffic attribution, DNS Observer, Collector, Wi-Fi configuration or blocking. [Ordinary WDS visibility](native-wds.md) does not require either pairing or credentials.

## Pair the two devices

1. On the **main router**, use supported OpenWrt with patched rpcd (native checks cover 25.12.6 and 25.12.7), HTTPS for LuCI, and `openssl` for one-time setup. If needed, install `openssl-util` from your matching official OpenWrt feed. Do not expose `/ubus` on WAN, use HTTP, or turn off certificate checking.
2. Run `/usr/libexec/nightfall-history wifi-wds` locally. In `ports`, the third field is the WDS **peer radio MAC** verified by the driver. This is not a client, management MAC, or the main AP's BSSID. Stop if the peer cannot be identified uniquely. Do not share the raw output.
3. Over interactive SSH on the **main router**, substitute your peer MAC for the fictional one below. You may append up to 16 known infrastructure MACs to exclude. Enter a new, dedicated password twice at the hidden prompt (24–128 printable ASCII characters without spaces). Never use your admin password. Setup restarts rpcd and can end current LuCI sessions.

~~~sh
/usr/libexec/nightfall-relay-names-setup enable 02:00:00:00:00:11
~~~

4. On the **extender**, install a compatible [Nightfall Relay](https://github.com/Nikolai752/nightfall-relay). Transfer **only the public certificate/CA** from a trusted source; the private TLS key stays on the main router. Substitute your main router's private LAN IPv4, its certificate's DNS SAN and the verified public file path. Give the same dedicated password at the hidden prompt. The login is fixed to `nightfall-relay-names`.

~~~sh
/usr/libexec/nightfall-relay-names-sync configure 192.168.50.1 router.home.arpa /path/to/verified-ca.pem
/usr/libexec/nightfall-relay-names-sync once &&
  /etc/init.d/nightfall-relay-names-sync enable &&
  /etc/init.d/nightfall-relay-names-sync start
~~~

On the extender, `/etc/init.d/nightfall-relay-names-sync running; echo $?` returns `0` for a running service. An empty lookup does **not** mean pairing failed: a known associated client with a verified name is required.

## Why a name may be missing

Only locally associated Wi-Fi MACs are requested (1–32 per call). The main router checks the paired WDS port, bridge forwarding entry, and LAN neighbour. A manual label saved in **Status → Devices** has priority; otherwise an unambiguous active DHCP lease must match the client's current MAC/IPv4. A `STALE` neighbour may still qualify with fresh lookup evidence but is not proof the client is online. Unknown or ambiguous clients remain unnamed; a new private MAC does not inherit a name just because it has the same IP. Labels kept only in the Overview browser's local storage are not uploaded or synchronized.

The account has a read-only ACL for `nightfall.relay.names.lookup`, not shell, UCI, network configuration or the whole client table. The optional protocol TTL is 1–300 s; DHCP results cannot outlive a finite lease. Legacy requests keep their old response shape. No remote RSSI, traffic, groups or blocking rules are shared.

## Upgrade, disable or roll back

Applying a signed **theme** update does not replace existing pairing or TLS settings. A **firmware** upgrade is separate: before a settings-preserving sysupgrade inspect `sysupgrade -l` locally; include custom TLS paths yourself if they differ from those in the keep list. Reinstall compatible application packages if needed, then verify HTTPS, peer and service. Keep any system archive containing a TLS key or rpcd hashes private and encrypted. The [Nightfall application backup](backup-restore.en.md) does not carry pairing credentials. A clean firmware install is not a migration.

To disable lookup or roll back to a version without it, stop and disable the sync service on the extender, then disable the dedicated source on the main router:

~~~sh
# Extender
/etc/init.d/nightfall-relay-names-sync stop
/etc/init.d/nightfall-relay-names-sync disable
# Main router (separate SSH session)
/usr/libexec/nightfall-relay-names-setup disable
~~~

Stopping the service alone does not erase its stored credentials. See the [Relay manual](https://github.com/Nikolai752/nightfall-relay) for local credential removal. Do not remove your active HTTPS key or change unrelated rpcd users. Never publish raw diagnostics, MACs, names, credentials or backups.
