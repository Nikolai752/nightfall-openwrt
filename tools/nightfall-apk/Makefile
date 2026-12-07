include $(TOPDIR)/rules.mk

PKG_NAME:=luci-theme-nightfall
PKG_VERSION:=$(NIGHTFALL_VERSION)
PKG_RELEASE:=1
PKG_LICENSE:=Apache-2.0

include $(INCLUDE_DIR)/package.mk

PKG_BUILD_DIR:=$(BUILD_DIR)/$(PKG_NAME)-$(NIGHTFALL_VERSION)

define Package/luci-theme-nightfall
  SECTION:=luci
  CATEGORY:=LuCI
  TITLE:=Nightfall theme and monitor
  DEPENDS:=+luci-base +coreutils-base64
  PKGARCH:=all
endef

define Build/Prepare
	test -n "$(NIGHTFALL_ROOT_ARCHIVE)"
	mkdir -p $(PKG_BUILD_DIR)/payload
	$(TAR) -xzf "$(NIGHTFALL_ROOT_ARCHIVE)" -C $(PKG_BUILD_DIR)/payload
endef

define Build/Compile
endef

define Package/luci-theme-nightfall/preinst
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] || {
	[ -x /etc/init.d/nightfall-collector ] && /etc/init.d/nightfall-collector stop 2>/dev/null
}
exit 0
endef

define Package/luci-theme-nightfall/postinst
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] || {
	for f in /etc/uci-defaults/30_luci-theme-nightfall /etc/uci-defaults/40_nightfall-collector; do
		[ -f "$$f" ] && { sh "$$f"; rm -f "$$f"; }
	done
	rm -f /www/luci-static/resources/view/nightfall/sysauth.js
	rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache 2>/dev/null
	/etc/init.d/rpcd reload 2>/dev/null || /etc/init.d/rpcd restart 2>/dev/null
	/etc/init.d/nightfall-collector restart 2>/dev/null
}
exit 0
endef

define Package/luci-theme-nightfall/postrm
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] || {
	uci -q delete luci.themes.Nightfall
	uci -q delete luci.themes.NightfallDark
	uci -q delete luci.themes.NightfallLight
	uci commit luci
}
endef

define Package/luci-theme-nightfall/install
	$(INSTALL_DIR) $(1)
	cp -a $(PKG_BUILD_DIR)/payload/. $(1)/
	chmod 0755 $(1)/usr/libexec/nightfall-* $(1)/etc/init.d/nightfall-collector $(1)/etc/uci-defaults/* 2>/dev/null || true
endef

$(eval $(call BuildPackage,luci-theme-nightfall))
