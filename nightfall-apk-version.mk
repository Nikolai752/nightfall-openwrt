# Shared metadata for the two LuCI packages and their Chinese translations.
# The whole multi-package source feed must be retained, not isolated directories.
# No git timestamp, mtime or build host contributes to the package version.
NF_APK_ROOT:=$(realpath $(CURDIR)/..)
NF_APK_VERSION:=$(strip $(shell python3 "$(NF_APK_ROOT)/tools/nightfall-apk-version.py"))
ifeq ($(NF_APK_VERSION),)
  $(error Cannot derive Nightfall APK version from canonical version.json)
endif
PKG_VERSION:=$(NF_APK_VERSION)
# Packaging revision: increment when packaging changes without a new Nightfall
# version. Never publish different payloads under an existing version/revision.
PKG_RELEASE:=1
PKG_PO_VERSION:=$(PKG_VERSION)-r$(PKG_RELEASE)
