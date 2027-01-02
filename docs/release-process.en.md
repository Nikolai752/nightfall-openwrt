# Nightfall release process

**No publication:** `PO2LMO=$(sh tools/prepare-po2lmo.sh) sh tools/release-dry-run.sh HEAD` builds the committed source in scratch and validates the payload, SHA‑256 and current trilingual changelog. No installer, keys, tags or uploads. `sh tools/test-sdk-apk.sh --plan` lists the pinned SDK without downloading it. [Draft changes](audit-v1.31.0.md#english).

**Offline SDK source check:** `sh tools/test-sdk-apk.sh --check-source` compares the packaged updater byte for byte. Keep the root `install-update.sh` alongside the three package directories in a custom feed; the build does not download the installer.

This document reflects the implementation in `.github/workflows/release.yml`, `.github/workflows/check.yml`, `.github/workflows/test-build.yml`, `build-release.sh`, and `tools/check-release.sh`.

## 1. Prepare changes
1. Develop in a dedicated feature or release branch; do not push unfinished work directly to `main`.
2. Open a PR targeting `main`. The PR runs the full checks in `check.yml` and builds a test archive through `test-build.yml`.
3. The test ZIP pairs an archive signed with a disposable key and a matching installer. Use a stable release for routine installation.
4. Inspect the test archive and test it on a router. Do not merge with failing CI or unverified network changes.

**Qualifying the v1.34.0 candidate.** “Test build archive” upgrades the official v1.33.7 release to the signed test build in isolated stock OpenWrt 25.12.6 and 25.12.7 roots. It checks the source artifacts against pinned SHA‑256 hashes and the public release key, verifies that settings, history and pairing survive, and checks that a damaged archive or an attempted downgrade leaves the target unchanged. This is neither a physical-router test nor a publication: only the stable release workflow updates `latest.json` and its signature.
[Manual router checks](check-v1.34.0.md#english)

## 2. Version and documentation
Before preparing a release:
- Update `luci-theme-nightfall/htdocs/luci-static/nightfall/version.json`. When CSS or JS changes, refresh the shared cache-busting `?v=…` parameter in `luci-theme-nightfall/ucode/template/themes/nightfall/header.ut` and ensure it is consistent across the referenced assets.
- Add a top section to root `CHANGELOG.md`: `## vX.Y.Z · Short description`, followed by at least one `- ...` item.
- Use the same version in all three sections. Start in Russian, then add `### English` and `### 中文`, each followed by a `## vX.Y.Z · …` heading and a list of changes.
- Synchronize Russian, English, and Chinese README/FAQ files when features, installation, or requirements change.
- `build-release.sh` copies the root changelog to `luci-theme-nightfall/htdocs/luci-static/nightfall/CHANGELOG.md`; the copies must stay aligned.

`tools/check-release.sh` validates the tag format, the first versioned changelog heading and the presence of change bullets. Before preparing a release, collect notes in a top `## Unreleased` section with RU, `### English` and `### 中文` blocks. Branch CI and dry runs allow this section; actual release tags reject it. Before tagging, move it into a new trilingual version section and update version.json. Do not edit published notes.

For a name-lookup change, require `relay-names-native` on **both** OpenWrt 25.12.6 and 25.12.7. Review pairing/rollback instructions and `keep.d`; do not include a user's configuration, passwords, private keys or client identifiers in archives, sources, logs or screenshots. Test the previous release's updater with synthetic settings and distinguish that result from a physical-router test.

## 3. Merge and tag
1. Confirm PR CI passes and the test build has been reviewed.
2. Merge the PR into `main`. The release workflow verifies that the tagged commit is already in `origin/main`; a tag on an unmerged branch fails.
3. Use `vMAJOR.MINOR.PATCH` for a stable release and a suffix such as `v1.30.7-rc.1` for a pre-release.
4. Pushing a `v*` tag starts the Release workflow. Do not create a manual release that bypasses it.

## 4. Automated publication
The Release workflow:
1. Runs the complete reusable CI from `check.yml`.
2. Validates CHANGELOG with `tools/check-release.sh`.
3. Confirms the tag points to a commit already contained in `main`.
4. Collects all three language blocks for the version. Builds the static AArch64 DNS Observer and checks its architecture.
5. Runs `build-release.sh` to create the TAR.GZ and SHA-256 and set the archive version from the tag.
6. Verifies `version.json`, compiled LuCI Chinese catalogs, and the archive/tag version match.
7. Signs the archive, `install-update.sh` and `latest.json` with OpenWrt `usign` using GitHub Actions secret `NIGHTFALL_SIGN_KEY`, then verifies it with `luci-theme-nightfall/root/etc/nightfall-release.pub`.
8. Publishes five assets — `nightfall-root.tar.gz`, `nightfall-root.tar.gz.sha256`, `nightfall-root.tar.gz.sig`, `install-update.sh`, `install-update.sh.sig`.

Missing signing secrets or failed signature verification stop publication. **Never commit or share the private key; routers receive only the public key.**

## 5. Stable release and pre-release
- A tag without a hyphen, e.g. `v1.30.7`, is a stable release; the workflow updates `latest.json` + `latest.json.sig` on `main`.
- A tag with a hyphen, e.g. `v1.30.7-rc.1`, is a Pre-release and does **not** update `latest.json`.
- `version.json`, the tag, and the version inside the TAR.GZ must match.

## 6. Post-release verification

Compare LICENSE, NOTICE and musl-COPYRIGHT under `/usr/share/nightfall/licenses/` in the TAR.GZ with [LICENSE](../LICENSE), [NOTICE](../NOTICE) and [musl-COPYRIGHT](../LICENSES/musl-COPYRIGHT) at the release tag.

Check all five assets, successful `sha256sum -c`, successful `usign -V` with the public key, the version reported by the installer, and that `latest.json` changed only for a stable release. Then test the update on a router using the official installer. For offline updates, verify SHA-256 and SIG first; never extract the archive directly into `/`.

## 7. Test archive versus official release
| Artifact | Contents | Signature | Purpose |
| --- | --- | --- | --- |
| PR / Actions test build | TAR.GZ + SHA-256 + SIG + install-update.sh | Disposable test key | CI and preliminary inspection |
| Official GitHub Release | TAR.GZ + SHA-256 + SIG + install-update.sh + SIG | Yes | Installation and automatic updates |

Verify the test ZIP source and PR commit. Only the matching test installer uses the disposable public key. Installed clients require the release key for subsequent updates. When changing `install.sh`, refresh its SHA-256 in all three READMEs. Back up before testing.
