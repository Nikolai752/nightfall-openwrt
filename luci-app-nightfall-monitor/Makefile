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
	# English is built into LuCI, so luci.mk creates no separate en package.
	$(INSTALL_DIR) $(PKG_BUILD_DIR)/root/usr/lib/lua/luci/i18n
	po2lmo ./po/en/nightfall-monitor.po $(PKG_BUILD_DIR)/root/usr/lib/lua/luci/i18n/nightfall-monitor.en.lmo
endef

define Package/luci-app-nightfall-monitor/preinst
#!/bin/sh
root="$${IPKG_INSTROOT:-}"
if [ -e "$$root/usr/share/nightfall/tar-managed" ] || [ -e "$$root/usr/share/nightfall/observer-bundled.sha256" ]; then
	echo "Nightfall TAR installation detected. Back up settings and remove the TAR installation before installing packages." >&2
	exit 1
fi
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

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
