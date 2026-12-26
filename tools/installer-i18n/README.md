# SSH installer translations

The standalone `install-update.sh` includes the catalogue. It works offline and
does not load files, Node.js or translation services on the router. The same
file also serves rpcd. Its JSON status messages stay in Russian for LuCI's
existing translation layer.

## Contributing Simplified Chinese

1. Edit [zh-cn.json](zh-cn.json) in UTF-8. Use [en.json](en.json) for context.
   Keep the keys. Each empty value falls back to English, so partial translations
   are usable. The file also covers the migration journal and offline rollback.
2. Keep placeholders such as `{1}` and `{2}` exactly once per occurrence. You
   can reorder them. Keep commands, paths, flags, package names, `MIGRATE` and
   `MUTATING` intact. The confirmation prompt should end with a space.
   Use one line per message. Normal JSON escaping is enough.
3. From the repository root run the following commands on your development
   machine. The help commands do not install anything.

```sh
node tools/installer-i18n/sync.js
node tools/installer-i18n/sync.js --check
sh install-update.sh --help --lang zh-cn
sh tools/test-installer-i18n.sh
busybox sh tools/test-installer-i18n.sh busybox
```

Commit both `tools/installer-i18n/zh-cn.json` and the regenerated
`install-update.sh`. The two marked sections in the installer are generated.
To add a new key, update all three catalogues. Keys starting with `recovery_`
are also embedded in the saved `rollback.sh`, which retains the migration language.

## Language selection

An explicit `--lang ru`, `--lang en` or `--lang zh-cn` takes priority, even after
`--help`. With no flag, bare `--lang` or `--lang auto`, the installer reads
`uci -q get luci.main.lang` first. For automatic or unsupported LuCI settings
it uses the first nonempty value of `LC_ALL`, `LC_MESSAGES` and `LANG`.
Unknown locales fall back to Russian. Simplified Chinese aliases include
`zh_cn`, `zh-CN` and `zh_Hans`. The installer does not change LuCI settings.
External utilities such as apk and usign control their own diagnostic text.
