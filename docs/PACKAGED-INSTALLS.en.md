# Installation and update paths for firmware builders

[Русский](PACKAGED-INSTALLS.md) · [English](PACKAGED-INSTALLS.en.md) · [简体中文](PACKAGED-INSTALLS.zh-CN.md)

Nightfall can reach a router in three different ways. Each form has a different update path, and mixing them is deliberately blocked. This guide explains which form fits firmware builds and how to keep devices updatable.

## The three installation forms

### 1. Signed tar installer (default, self-updating)

The one-command installer and the in-place updater (`/usr/libexec/nightfall-update`) install plain files onto the router. Every archive is verified against the release signature before anything is installed. Devices installed this way update themselves: LuCI, SSH and the Telegram bot all share the same signed updater.

**This is the only form that can update in place.** Choose it whenever possible.

### 2. OpenWrt packages built from the shipped Makefiles

The repository ships `luci-theme-nightfall/Makefile`, `luci-app-nightfall-monitor/Makefile` and `nightfall-dns-observer/Makefile`, so firmware builders can compile Nightfall into their images as proper apk/opkg packages. Files installed this way are **owned by the package manager**.

Nightfall has no public APK feed. Package updates require a builder feed or new firmware. Existing APK installations can switch to signed TAR updates over SSH.

Builders should retain the exact signed APKs for each release and the trusted public key.

### 3. Preinstalled as plain files in the firmware image (recommended for builders)

OpenWrt buildroot copies everything under its `files/` overlay into the image verbatim, **without registering any package ownership**. Extracting a release archive into that overlay gives you the best of both worlds:

- Nightfall works out of the box after flashing
- the file layout is identical to what the signed installer produces
- if the known conflicting packages are not installed, the tar updater detects no registration of them and devices keep updating through the normal signed channel

To refresh the baked-in version before building, download the latest `nightfall-root.tar.gz` release asset and extract it into the buildroot `files/` tree, preserving paths. A minimal helper looks like:

```sh
cd /path/to/buildroot || exit 1
TAG=v1.33.1   # example published tag; pin the actual published tag you choose (not latest)
WORKDIR=$(mktemp -d) || exit 1
trap 'rm -rf "$WORKDIR"' EXIT
curl -fsSL -o "$WORKDIR/nightfall-root.tar.gz" \
  https://github.com/Nikolai752/nightfall-openwrt/releases/download/$TAG/nightfall-root.tar.gz || exit 1
curl -fsSL -o "$WORKDIR/nightfall-root.tar.gz.sig" \
  https://github.com/Nikolai752/nightfall-openwrt/releases/download/$TAG/nightfall-root.tar.gz.sig || exit 1
cat > "$WORKDIR/nightfall-release.pub" <<'KEY'
untrusted comment: Nightfall release key
RWRjPPmozW9U+pdpKtqOwjdoNVx5jLQ1sLpJOKWfdA7g+blLlVC6dY1v
KEY
# verify the signature BEFORE extracting; the archive version is checked against the tag
usign -V -p "$WORKDIR/nightfall-release.pub" -x "$WORKDIR/nightfall-root.tar.gz.sig" -m "$WORKDIR/nightfall-root.tar.gz" || exit 1
ARCHVER=$(tar -xzOf "$WORKDIR/nightfall-root.tar.gz" ./www/luci-static/nightfall/version.json 2>/dev/null | sed -n 's/.*"version":[[:space:]]*"\([^"]*\)".*/\1/p')
[ "$ARCHVER" = "${TAG#v}" ] || { echo "version mismatch: archive $ARCHVER, tag $TAG" >&2; exit 1; }
mkdir -p files
tar -xzf "$WORKDIR/nightfall-root.tar.gz" -C files
```

(Adjust for your download restrictions; any mirror prefix that serves release assets works — fetch the `.sig` through the same prefix. The public key is the same one embedded in `install-update.sh`. Every download step aborts the script on error, so a stray archive of a different version left in a shared temp dir can never be picked up: the work directory is freshly created and the archive version is checked against the tag before extraction.)

Do **not** also enable the Nightfall apk packages in the same image — that recreates the mixed ownership the guard exists to prevent.

## Why the tar updater refuses packaged installations

Since v1.31, before changing services or installed files, the installer checks apk/opkg registrations for the known packages `luci-theme-nightfall` and `luci-app-nightfall-monitor`, and for `nightfall-dns-observer` if the archive contains the replacement `usr/sbin/nightfall-dns-observer` binary. This is a package-name check, not a per-file ownership audit. Renamed or custom packages and an already mixed installation may go undetected. Overwriting package-managed files desynchronizes the package database, so do not mix installation methods even in the absence of a warning. When a conflict is detected, the installer refuses to proceed and reports:

```
Пакет luci-theme-nightfall установлен пакетным менеджером, TAR-обновление отклонено. Обновляйте пересборкой прошивки или смените способ установки: docs/PACKAGED-INSTALLS.md
```

The regular updater stopped before replacing files. Choose one of these paths.

1. **Keep the packaged form** and update through firmware rebuilds/reflashes or the builder’s own compatible signed feed, if available.
2. **For future firmware builds**, switch to the `files/` overlay form above so the question never comes up again.
3. Migrate an existing APK installation over SSH as described below.

## One-time APK → TAR migration

Migration and rollback require `flock`. After a crash, retry recovery without removing `/tmp/nightfall-update.lock`. Concurrent writers are refused. The installer will not take over a legacy directory lock.

Use a trusted current copy of `install-update.sh`, separate from the installed updater. Back up settings and history off-device and arrange firmware recovery first. This migration excludes opkg. Both modes check the TAR signature, version, space and removal plan and snapshot Relay pairing.

Save `install-update.sh` and `install-update.sh.sig` from one [published stable release](https://github.com/Nikolai752/nightfall-openwrt/releases) in a separate directory. Record the chosen tag so that recovery uses exactly the same installer. Verify the signature there with a trusted key before running the installer. Stop if the key is missing or verification fails. A reboot clears `/tmp`. If necessary, download and verify the same installer again before `--resume`.

```sh
usign -V -p /etc/nightfall-release.pub -m install-update.sh -x install-update.sh.sig
```

**Installation and recovery language.** In v1.32.1, `--lang ru`, `--lang en` or `--lang zh-cn` sets the language of messages, errors and the journal. Automatic selection checks `luci.main.lang`, then the SSH session locale, and defaults to Russian. You can specify the language again when resuming, for example `sh install-update.sh --resume --lang en`. The rollback script retains the original migration language. Always type `MIGRATE` to confirm.

- **With offline rollback** run `sh install-update.sh --migrate --apk-dir /tmp/original-apks`. Missing packages are looked up in configured feeds. Exact package IDs and trusted individual signatures are required. A signed index alone is insufficient.
- **Without APK rollback** run `sh install-update.sh --migrate --no-rollback --lang en` in a terminal. Check the package list and type `MIGRATE`. A failure may require reflashing. Piped confirmation is rejected.

After interruption, ensure the process has stopped. Inspect `state`, `mode` and `journal.log` in the private `/etc/nightfall-migrate` directory. For `PREPARING` or `PREPARED`, correct the problem and retry. For `MUTATING`, use `sh /etc/nightfall-migrate/rollback.sh` in rollback mode or `sh install-update.sh --resume` in forward mode. Resume verifies the cached TAR again. Never clear the marker by hand or use an old rollback after later updates. After `DONE`, check Relay, settings and history. Use regular LuCI, SSH or Telegram updates from then on.

## Firmware dependencies and the AArch64 limitation

The `files/` overlay form and the in-place updater need these in the image:

- `usign` — verifies the signature of every archive before installation (the updater refuses to run without it)
- `base64` — the busybox applet or `coreutils-base64` (the updater can install the package itself, but a pre-baked image is safer offline)
- `wget` or `curl` — release downloads (stock busybox wget is sufficient)
- `luci-base` — the theme and the app are LuCI components

Architecture limitation: the release archive carries a static DNS Observer built for **AArch64 only** (details in [dns-observer](dns-observer.md)). The current Collector starts it automatically only when `uname -m` is `aarch64` or `arm64`, full application accounting is enabled (`APPS=1`, `LITE` is not `1`), the binary is executable and a LAN interface is resolved. On other architectures passive Observer capture does not start; the UI and other monitoring do not require this binary, but classification without Observer is limited. The `nightfall-dns-observer/` package can be compiled with the target toolchain for experiments, but a native build on non-AArch64 alone does not enable automatic startup: separate integration changes and testing are needed. Do not run the AArch64 binary on an incompatible device; the package-install limitations in section 2 still apply.

## Quick reference

| Installation form | Out of box in firmware | In-place updates | Ownership |
|---|---|---|---|
| Signed tar installer | no (install once) | yes, signed and verified | tar updater |
| apk/opkg packages | yes | **no official feed** | package manager |
| `files/` overlay preinstall | yes | yes, signed and verified | tar updater |
