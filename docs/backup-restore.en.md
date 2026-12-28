# Nightfall settings backup and restore

[Русский](backup-restore.md) · [English](backup-restore.en.md) · [简体中文](backup-restore.zh-CN.md)

A Nightfall archive contains application settings and personalization. Back up OpenWrt separately for LAN, WAN, Wi-Fi, firewall and DHCP. Earlier builds were tested on a Cudy WR3000U v1 running OpenWrt 25.12.6. Check restoration on your own hardware before relying on it.

## Storage

With `PERSIST_DIR=/mnt/sda1/nightfall` on mounted USB/SD storage, archives go to `/mnt/sda1/nightfall-backups/`. When external storage is unavailable, the helper reports a temporary location in `/tmp/nightfall-backups/`. Copy the archive off the router before rebooting. Once the mount returns, new backups use external storage again.

`BACKUP_KEEP` retains 1 to 20 completed, automatically named external backups from this router, default 5. The newly verified archive is retained even after a clock correction; archives of another router with the same hostname prefix and custom-named archives are not removed. This rotation does not apply to temporary RAM copies.

```sh
grep -E '^(PERSIST_DIR|BACKUP_KEEP)=' /etc/nightfall-monitor.conf
find /mnt -type f -path '*/nightfall-backups/nightfall-backup-*.tar.gz' -print 2>/dev/null
ls -lh /tmp/nightfall-backups/ 2>/dev/null
```

## Create and inspect an archive

Use **Create backup now** in Resource Monitor settings or run the following over SSH.

```sh
/usr/libexec/nightfall-backup create
```

The output includes the archive path, file count and storage. Save a copy on your computer. Replace the example path below. Both commands inspect the archive without applying it. They check the format, manifest, allowed files and checksums. Inspect the file list and use only a trusted archive.

```sh
ARCHIVE=/path/to/nightfall-backup-example.tar.gz
/usr/libexec/nightfall-backup list "$ARCHIVE" &&
/usr/libexec/nightfall-backup restore "$ARCHIVE"
```

## Restore

**Telegram.** The backup button creates and checks a local copy and sends the file to the chat. Under the file, choose the verification and restore action to inspect the local archive. Confirm replacement within five minutes or cancel. Repeat verification if the request expires. The bot restarts itself and Collector after a successful restore.

**SSH.** Only after reviewing the preview, use the same shell and archive path to replace current settings.

```sh
/usr/libexec/nightfall-backup restore "$ARCHIVE" apply &&
/etc/init.d/nightfall-collector restart
```

Nightfall stages replacements and rollback copies before applying changes. If restoration fails, it attempts to restore the previous files. If rollback also fails, inspect `/etc` before proceeding. Never extract a backup directly into `/`.

## Scope and privacy

- The manifest can include monitor configuration, preferences, logo and background, device groups, known and blocked devices, application rules, logs and the release public key. Only existing files are included. Keep archives private.
- The archive omits `TG_TOKEN` and `TG_PROXY`. Current values on the destination router are retained on restore. Configure them separately on a new router.
- Back up `/etc/nightfall-device-map.list` separately. Verify address ownership before reusing it. Temporary confirmations and DAD/MLD pairs are rebuilt or expire.
- [Traffic history](traffic-accounting.en.md) is saved separately to `PERSIST_DIR`. The settings archive does not preserve RAM counters or replace a copy of the history directory.
- OpenWrt sysupgrade with settings retained is separate from a Nightfall backup. Its keep list includes `/etc/nightfall-apps.list` (custom rules) and `/etc/nightfall-apps.prev` (original dnsmasq logging settings) when they exist. Check `sysupgrade -l` before flashing.

## Nightfall Relay pairing

A Nightfall application backup does not include pairing configuration, rpcd/uhttpd configuration or the TLS private key. A theme update does not require restoring a system archive or pairing again. Before a **firmware** sysupgrade with settings retained, inspect `sysupgrade -l` locally. The source's keep list covers existing `/etc/config/nightfall_relay_names`, `/etc/config/rpcd`, `/etc/config/uhttpd` and `/etc/uhttpd-relay.{crt,key,pem}`; check custom TLS paths separately. A system backup can contain the TLS private key and password hash: encrypt it and never attach it to a support report. [Post-update checks and safe disabling](relay-client-names.en.md).
