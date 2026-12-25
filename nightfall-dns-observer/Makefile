include $(TOPDIR)/rules.mk

PKG_NAME:=nightfall-dns-observer
PKG_VERSION:=1.0.0
PKG_RELEASE:=2
PKG_LICENSE:=Apache-2.0
PKG_BUILD_DIR:=$(BUILD_DIR)/$(PKG_NAME)

include $(INCLUDE_DIR)/package.mk

define Package/nightfall-dns-observer
  SECTION:=utils
  CATEGORY:=Utilities
  TITLE:=Nightfall passive LAN DNS observer
  URL:=https://github.com/Nikolai752/nightfall-openwrt
  DEPENDS:=+libc
endef

define Package/nightfall-dns-observer/preinst
#!/bin/sh
root="$${IPKG_INSTROOT:-}"
if [ -e "$$root/usr/share/nightfall/tar-managed" ] || [ -e "$$root/usr/share/nightfall/observer-bundled.sha256" ]; then
	echo "Nightfall TAR installation detected. Do not mix TAR and APK; run ownership preflight before an APK transaction. This hook cannot prevent apk from writing files." >&2
	exit 1
fi
exit 0
endef

define Package/nightfall-dns-observer/description
  Passively observes UDP DNS responses on a LAN bridge and keeps a bounded,
  TTL-aware map of IP addresses, hostnames and client endpoints. It does not
  modify DNS, firewall or routing configuration.
endef

define Build/Prepare
	mkdir -p $(PKG_BUILD_DIR)
	$(CP) ./src/nightfall-dns-observer.c $(PKG_BUILD_DIR)/
endef

# Keep the package's original minimum of 2; retain SDK level 3 when present.
# Supply one definition even if both the compiler and preprocessor flags have it.
NF_COMPILE_FLAGS = $(filter-out -D_FORTIFY_SOURCE%,$(TARGET_CPPFLAGS) $(TARGET_CFLAGS))
NF_FORTIFY = $(if $(filter -D_FORTIFY_SOURCE=3,$(TARGET_CPPFLAGS) $(TARGET_CFLAGS)),-D_FORTIFY_SOURCE=3,-D_FORTIFY_SOURCE=2)

define Build/Compile
	$(TARGET_CC) $(NF_COMPILE_FLAGS) -std=c99 -Os -Wall -Wextra -Werror \
		-fstack-protector-strong -U_FORTIFY_SOURCE $(NF_FORTIFY) \
		$(TARGET_LDFLAGS) -o $(PKG_BUILD_DIR)/nightfall-dns-observer \
		$(PKG_BUILD_DIR)/nightfall-dns-observer.c
endef

define Package/nightfall-dns-observer/install
	$(INSTALL_DIR) $(1)/usr/sbin
	$(INSTALL_BIN) $(PKG_BUILD_DIR)/nightfall-dns-observer $(1)/usr/sbin/
endef

$(eval $(call BuildPackage,nightfall-dns-observer))
