#
# Copyright (C) 2008-2014 The LuCI Team <luci@lists.subsignal.org>
#
# This is free software, licensed under the Apache License, Version 2.0 .
#

include $(TOPDIR)/rules.mk

LUCI_TITLE:=Nightfall Theme
LUCI_DEPENDS:=+luci-base

# csstidy drops every CSS custom property (--nf-*, var() refs) and modern
# layout props (grid, gap) this theme relies on; jsmin corrupts JS that
# embeds CSS/data-URIs in template literals. Ship assets verbatim.
LUCI_MINIFY_CSS:=0
LUCI_MINIFY_JS:=0

PKG_LICENSE:=Apache-2.0

define Package/luci-theme-nightfall/postrm
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] || {
	uci -q delete luci.themes.Nightfall
	uci -q delete luci.themes.NightfallDark
	uci -q delete luci.themes.NightfallLight
	uci commit luci
}
endef

define Build/Prepare/luci-theme-nightfall
	sh ./modules/build.sh "$(PKG_BUILD_DIR)"
	# English is built into LuCI, so luci.mk creates no separate en package.
	$(INSTALL_DIR) $(PKG_BUILD_DIR)/root/usr/lib/lua/luci/i18n
	po2lmo ./po/en/nightfall.po $(PKG_BUILD_DIR)/root/usr/lib/lua/luci/i18n/nightfall.en.lmo
endef

define Package/luci-theme-nightfall/preinst
#!/bin/sh
root="$${IPKG_INSTROOT:-}"
if [ -e "$$root/usr/share/nightfall/tar-managed" ] || [ -e "$$root/usr/share/nightfall/observer-bundled.sha256" ]; then
	echo "Nightfall TAR installation detected. Back up settings and remove the TAR installation before installing packages." >&2
	exit 1
fi
exit 0
endef

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
