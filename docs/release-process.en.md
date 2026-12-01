# Nightfall release process

This document reflects the implementation in `.github/workflows/release.yml`, `.github/workflows/check.yml`, `.github/workflows/test-build.yml`, `build-release.sh`, and `tools/check-release.sh`.

## 1. Prepare changes
1. Develop in a dedicated feature or release branch; do not push unfinished work directly to `main`.
2. Open a PR targeting `main`. The PR runs the full checks in `check.yml` and builds a test archive through `test-build.yml`.
3. The test artifact contains a TAR.GZ and SHA-256 checksum but is **not signed**. It is for CI and archive inspection, not installation on routers enforcing signature verification.
4. Inspect the test archive and test it on a router. Do not merge with failing CI or unverified network changes.

## 2. Version and documentation
Before merging:
- Update `luci-theme-nightfall/htdocs/luci-static/nightfall/version.json`.
- Add a top section to root `CHANGELOG.md`: `## vX.Y.Z · Short description`, followed by at least one `- ...` item.
- Add the English changelog section in the established format.
- Synchronize Russian, English, and Chinese README/FAQ files when features, installation, or requirements change.
- `build-release.sh` copies the root changelog to `luci-theme-nightfall/htdocs/luci-static/nightfall/CHANGELOG.md`; the copies must stay aligned.

`tools/check-release.sh` validates the tag format, the first changelog heading, and the presence of change bullets.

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
4. Builds release notes from the top changelog section.
5. Runs `build-release.sh` to create the TAR.GZ and SHA-256 and set the archive version from the tag.
6. Verifies `version.json`, compiled LuCI Chinese catalogs, and the archive/tag version match.
7. Signs the archive with OpenWrt `usign` using GitHub Actions secret `NIGHTFALL_SIGN_KEY`, then verifies it with `luci-theme-nightfall/root/etc/nightfall-release.pub`.
8. Publishes `nightfall-root.tar.gz`, `nightfall-root.tar.gz.sha256`, and `nightfall-root.tar.gz.sig`.

Missing signing secrets or failed signature verification stop publication. **Never commit or share the private key; routers receive only the public key.**

## 5. Stable release and pre-release
- A tag without a hyphen, e.g. `v1.30.7`, is a stable release; the workflow updates `latest.json` on `main`.
- A tag with a hyphen, e.g. `v1.30.7-rc.1`, is a Pre-release and does **not** update `latest.json`.
- `version.json`, the tag, and the version inside the TAR.GZ must match.

## 6. Post-release verification
Check all three assets, successful `sha256sum -c`, successful `usign -V` with the public key, the version reported by the installer, and that `latest.json` changed only for a stable release. Then test the update on a router using the official installer. For offline updates, verify SHA-256 and SIG first; never extract the archive directly into `/`.

## 7. Test archive versus official release
| Artifact | Contents | Signature | Purpose |
| --- | --- | --- | --- |
| PR / Actions test build | TAR.GZ + SHA-256 | No | CI and preliminary inspection |
| Official GitHub Release | TAR.GZ + SHA-256 + SIG | Yes | Installation and automatic updates |

A missing `nightfall-root.tar.gz.sig` when installing a test build is expected: the test workflow does not sign archives. Routers with an installed public key need the official Release artifact.