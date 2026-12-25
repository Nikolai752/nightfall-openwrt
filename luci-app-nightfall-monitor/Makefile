#
# Nightfall resource monitor for LuCI (OpenWrt 25.12+)
# Licensed under the Apache License, Version 2.0
#

include $(TOPDIR)/rules.mk
include $(realpath $(CURDIR)/..)/nightfall-apk-version.mk

LUCI_TITLE:=Nightfall resource monitor (CPU, memory, temperature, network, history)
LUCI_DEPENDS:=+luci-base +coreutils-base64 +ip-full +shadow-su +shadow-useradd +curl +usign +nightfall-dns-observer
LUCI_PKGARCH:=all

# monitor.js embeds ~480 lines of CSS in template literals; jsmin does not
# understand backtick strings and mangles them. Ship assets verbatim.
LUCI_MINIFY_JS:=0
LUCI_MINIFY_CSS:=0

PKG_LICENSE:=Apache-2.0

define Build/Prepare/luci-app-nightfall-monitor
	sh ./modules/build.sh "$(PKG_BUILD_DIR)"
endef

define Package/luci-app-nightfall-monitor/preinst
#!/bin/sh
root="$${IPKG_INSTROOT:-}"
if [ -e "$$root/usr/share/nightfall/tar-managed" ] || [ -e "$$root/usr/share/nightfall/observer-bundled.sha256" ]; then
	echo "Nightfall TAR installation detected. Do not mix TAR and APK; run ownership preflight before an APK transaction. This hook cannot prevent apk from writing files." >&2
	exit 1
fi
# Native APK replaces a package using the *new* pre-upgrade hook, not old prerm.
# Do not touch the live host while constructing an image (IPKG_INSTROOT).
if [ -z "$$root" ] && [ "$${PKG_UPGRADE:-0}" = 1 ] && command -v apk >/dev/null 2>&1; then
    init=/etc/init.d/nightfall-collector
    [ -x "$$init" ] || exit 1
    ubus -S call service list '{"name":"nightfall-collector"}' >/dev/null 2>&1 || exit 1
    d=/tmp/nightfall-apk-upgrade
    if ! (umask 077; mkdir -m 700 "$$d"); then
        # A previous interrupted upgrade needs its own recovery decision.
        # Stock OpenWrt BusyBox does not include stat; use numeric ls metadata.
        if [ -d "$$d" ] && [ ! -L "$$d" ] && meta=$$(LC_ALL=C ls -ldn "$$d" 2>/dev/null) &&
           printf '%s\n' "$$meta" | awk 'NR == 1 && $$1 == "drwx------" && $$3 ~ /^[0-9]+$$/ && $$3 == 0 { ok=1 } END { exit !(NR == 1 && ok) }' &&
           [ ! -e "$$d/blocked" ] && [ ! -L "$$d/blocked" ]; then
            (umask 077; : > "$$d/blocked")
        fi
        exit 1
    fi
    active=stopped; enabled=disabled
    "$$init" running >/dev/null 2>&1 && active=running
    "$$init" enabled >/dev/null 2>&1 && enabled=enabled
    if [ "$$active" = running ]; then
        "$$init" stop >/dev/null 2>&1 || exit 1
        i=0
        while :; do
            ubus -S call service list '{"name":"nightfall-collector"}' >/dev/null 2>&1 || exit 1
            running=0
            "$$init" running >/dev/null 2>&1 && running=1
            # procd stops asynchronously; wait for its known Nightfall processes.
            for proc in /proc/[0-9]*; do
                [ -r "$$proc/cmdline" ] || continue
                cmd=$$(tr '\000' ' ' < "$$proc/cmdline" 2>/dev/null) || continue
                case "$$cmd" in
                    "/bin/sh /usr/libexec/nightfall-collector "*|"sh /usr/libexec/nightfall-collector "*|"/bin/sh /usr/libexec/nightfall-bot "*|"sh /usr/libexec/nightfall-bot "*|"/usr/sbin/nightfall-dns-observer "*) running=1; break ;;
                esac
            done
            [ "$$running" = 1 ] || break
            [ "$$i" -lt 20 ] || exit 1
            sleep 1; i=$$((i + 1))
        done
    fi
    # Ready is recorded only after the service has stopped.
    (umask 077; printf '%s %s\n' "$$active" "$$enabled" > "$$d/state") || exit 1
fi
exit 0
endef

# OpenWrt's default postinst runs before this extra hook. Keep LuCI reload
# behavior and verify that the package upgrade preserved the service choices.
define Package/luci-app-nightfall-monitor/postinst
#!/bin/sh
[ -z "$${IPKG_INSTROOT:-}" ] || exit 0
if [ "$${PKG_UPGRADE:-0}" = 1 ] && command -v apk >/dev/null 2>&1; then
    d=/tmp/nightfall-apk-upgrade
    # Match the exact root-owned private directory; stock BusyBox has no stat.
    [ -d "$$d" ] && [ ! -L "$$d" ] && meta=$$(LC_ALL=C ls -ldn "$$d" 2>/dev/null) &&
           printf '%s\n' "$$meta" | awk 'NR == 1 && $$1 == "drwx------" && $$3 ~ /^[0-9]+$$/ && $$3 == 0 { ok=1 } END { exit !(NR == 1 && ok) }' || exit 1
    [ ! -e "$$d/blocked" ] && [ ! -L "$$d/blocked" ] || exit 1
    ubus -S call service list '{"name":"nightfall-collector"}' >/dev/null 2>&1 || exit 1
    [ -f "$$d/state" ] && [ ! -L "$$d/state" ] || exit 1
    read -r active enabled < "$$d/state" || exit 1
    init=/etc/init.d/nightfall-collector
    case "$$active:$$enabled" in running:enabled|running:disabled|stopped:enabled|stopped:disabled) ;; *) exit 1;; esac
    now=disabled; "$$init" enabled >/dev/null 2>&1 && now=enabled
    [ "$$now" = "$$enabled" ] || exit 1
    if [ "$$active" = running ]; then
        i=0
        until "$$init" running >/dev/null 2>&1; do
            [ "$$i" -lt 5 ] || exit 1
            sleep 1; i=$$((i + 1))
        done
    else
        if "$$init" running >/dev/null 2>&1; then exit 1; fi
    fi
    rm -f "$$d/state" && rmdir "$$d" || exit 1
fi
rm -f /tmp/luci-indexcache.*
rm -rf /tmp/luci-modulecache/
/etc/init.d/rpcd reload 2>/dev/null
exit 0
endef

# Preserve a pairing on a package upgrade, but revoke its dedicated account
# on explicit package removal (never during image creation).
define Package/luci-app-nightfall-monitor/prerm
#!/bin/sh
[ -z "$${IPKG_INSTROOT:-}" ] || exit 0
[ "$${PKG_UPGRADE:-0}" != 1 ] && [ "$$1" != upgrade ] || exit 0
if [ -x /usr/libexec/nightfall-relay-names-setup ] &&
   { [ -e /etc/config/nightfall_relay_names ] || uci -q get rpcd.nightfall_relay_names >/dev/null 2>&1; }; then
	/usr/libexec/nightfall-relay-names-setup disable || exit 1
fi
exit 0
endef

define Package/luci-i18n-nightfall-monitor-zh-cn/preinst
#!/bin/sh
root="$${IPKG_INSTROOT:-}"
if [ -e "$$root/usr/share/nightfall/tar-managed" ] || [ -e "$$root/usr/share/nightfall/observer-bundled.sha256" ]; then
	echo "Nightfall TAR installation detected. Do not mix TAR and APK; run ownership preflight before an APK transaction. This hook cannot prevent apk from writing files." >&2
	exit 1
fi
exit 0
endef

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
