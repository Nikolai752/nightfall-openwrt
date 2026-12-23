#
# Nightfall resource monitor for LuCI (OpenWrt 25.12+)
# Licensed under the Apache License, Version 2.0
#

include $(TOPDIR)/rules.mk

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
	echo "Nightfall TAR installation detected. Back up settings and remove the TAR installation before installing packages." >&2
	exit 1
fi
if [ -z "$$root" ] && [ -x /etc/init.d/nightfall-cudy ]; then
	/etc/init.d/nightfall-cudy stop >/dev/null 2>&1 || :
fi
exit 0
endef

# Runtime Python and cryptography are intentionally opt-in. The ordinary
# monitor and manual snapshot work without these packages.
define Package/luci-app-nightfall-monitor/prerm
#!/bin/sh
root="$${IPKG_INSTROOT:-}"
if [ -z "$$root" ] && [ "$${PKG_UPGRADE:-0}" != 1 ]; then
	/etc/init.d/nightfall-cudy stop >/dev/null 2>&1 || :
	/etc/init.d/nightfall-cudy disable >/dev/null 2>&1 || :
	rm -rf /etc/nightfall-cudy-private /tmp/nightfall-cudy
fi
exit 0
endef

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
