#!/bin/sh
# Stage a PRIVATE, offline APK recovery/upgrade plan. No package install, no
# service stop, no config/DB writes. A successful plan is NOT authorization to
# install: live apply/reboot recovery remains a separate release gate.
set -eu
umask 077
export LC_ALL=C
ROOT=; candidate=; ckey=; originals=; okeys=; version=; output=; budget=
usage() {
    echo 'Usage: nightfall-apk-prepare.sh [--root FIXTURE] --candidate REPO --candidate-key PUB.pem --originals REPO --original-keys DIR --version APK-VERSION --output PRIVATE-NEW-DIR [--space-budget-kib N]' >&2
    exit 2
}
fail() { printf 'APK prepare refused: %s\n' "$*" >&2; exit 1; }
while [ "$#" -gt 0 ]; do
    [ "$#" -ge 2 ] || usage
    case "$1" in
        --root) ROOT=$2 ;; --candidate) candidate=$2 ;; --candidate-key) ckey=$2 ;;
        --originals) originals=$2 ;; --original-keys) okeys=$2 ;;
        --version) version=$2 ;; --output) output=$2 ;; --space-budget-kib) budget=$2 ;;
        *) usage ;;
    esac
    shift 2
done
for value in "$candidate" "$ckey" "$originals" "$okeys" "$version" "$output"; do
    [ -n "$value" ] || usage
done
version_valid() {
    printf '%s\n' "$1" | grep -Eq '^[0-9]+(\.[0-9]+)+(_(alpha|beta|pre|rc)[0-9]+)?-r[0-9]+$' &&
        apk version -c "$1" >/dev/null 2>&1
}
command -v apk >/dev/null 2>&1 || fail 'apk unavailable'
version_valid "$version" || fail 'unsupported target version'
if [ -n "$budget" ]; then
    case "$budget" in *[!0-9]*|'') usage ;; esac
    [ "$budget" -gt 0 ] || usage
fi
if [ -n "$ROOT" ]; then
    ROOT=$(CDPATH= cd -- "$ROOT" && pwd -P) || fail 'fixture root unavailable'
    [ "$ROOT" != / ] || fail 'use no --root for the running system'
else
    [ "$(id -u)" = 0 ] || fail 'root is required on a running router'
fi
absdir() { CDPATH= cd -- "$1" && pwd -P; }
candidate=$(absdir "$candidate") || fail 'candidate repository unavailable'
originals=$(absdir "$originals") || fail 'original repository unavailable'
okeys=$(absdir "$okeys") || fail 'original key directory unavailable'
for p in "$candidate" "$originals"; do
    [ -f "$p/packages.adb" ] && [ ! -L "$p/packages.adb" ] || fail 'signed packages.adb required'
done
case "$output" in /*) ;; *) fail 'output must be absolute' ;; esac
parent=$(absdir "$(dirname "$output")") || fail 'private output parent unavailable'
leaf=$(basename "$output")
case "$leaf" in .|..|''|*[!A-Za-z0-9._-]*) fail 'invalid output directory name' ;; esac
output="$parent/$leaf"
[ ! -e "$output" ] && [ ! -L "$output" ] || fail 'output already exists'
# Stock OpenWrt BusyBox lacks stat. Use numeric owner and an exact mode,
# rejecting ambiguous metadata rather than relaxing the private-kit requirement.
caller=$(id -u) || fail 'cannot determine caller identity'
[ -n "$caller" ] && meta=$(LC_ALL=C ls -ldn "$parent" 2>/dev/null) &&
    printf '%s\n' "$meta" | awk -v owner="$caller" 'NR == 1 && $1 == "drwx------" && $3 ~ /^[0-9]+$/ && $3 == owner { ok=1 } END { exit !(NR == 1 && ok) }' || fail 'output parent must be owned by caller and mode 700'
if [ -z "$ROOT" ]; then
    case "$parent" in /tmp|/tmp/*|/run|/run/*|/var/run|/var/run/*) fail 'use private persistent storage for a recovery plan' ;; esac
fi
for p in "$candidate" "$originals" "$okeys" "$parent"; do
    case "$p" in *[!A-Za-z0-9_./-]*) fail 'unsupported path characters' ;; esac
done
src=$(CDPATH= cd -- "$(dirname "$0")" && pwd)
if [ -n "$ROOT" ]; then preflight=$(sh "$src/nightfall-apk-preflight.sh" --root "$ROOT") || fail 'ownership preflight failed'
else preflight=$(sh "$src/nightfall-apk-preflight.sh") || fail 'ownership preflight failed'; fi
case "$preflight" in ownership=apk*) ;; *) fail 'initial scope is an existing complete APK installation only' ;; esac

# Read known release fields; never source the device's shell config.
release_file="$ROOT/etc/openwrt_release"
field() { sed -n "s/^$1='\([^']*\)'$/\1/p" "$release_file"; }
release=$(field DISTRIB_RELEASE); target=$(field DISTRIB_TARGET); architecture=$(field DISTRIB_ARCH)
case "$release" in 25.12.6|25.12.7) ;; *) fail 'unsupported OpenWrt release' ;; esac
[ "$target" = mediatek/filogic ] && [ "$architecture" = aarch64_cortex-a53 ] || fail 'unsupported OpenWrt target/ABI'
# Only READ the native identity fields; never copy or edit its records.
db="$ROOT/lib/apk/db/installed"
alt="$ROOT/usr/lib/apk/db/installed"
if [ ! -f "$db" ]; then db=$alt; fi
[ -f "$db" ] && [ -r "$db" ] || fail 'installed APK database unavailable'
if [ -f "$alt" ] && [ "$(readlink -f "$db")" != "$(readlink -f "$alt")" ]; then fail 'ambiguous APK database'; fi
world="$ROOT/etc/apk/world"
[ -f "$world" ] && [ ! -L "$world" ] || fail 'APK world unavailable'

work=$(mktemp -d "$parent/.nightfall-apk-plan.XXXXXXXX") || fail 'cannot create private output stage'
trap 'rm -rf "$work"' EXIT
trap 'exit 1' HUP INT TERM
mkdir "$work/candidate" "$work/originals" "$work/candidate-keys" "$work/original-keys"
copy_key() {
    [ -f "$1" ] && [ ! -L "$1" ] || fail 'public key is not a regular file'
    [ "$(wc -c < "$1")" -le 65536 ] || fail 'public key file too large'
    grep -Eq '^-----BEGIN (RSA )?PUBLIC KEY-----$' "$1" &&
        grep -Eq '^-----END (RSA )?PUBLIC KEY-----$' "$1" || fail 'public PEM key required'
    if grep -q 'PRIVATE KEY' "$1"; then fail 'private key not accepted'; fi
    cp "$1" "$2" || fail 'cannot stage public key'
}
copy_key "$ckey" "$work/candidate-keys/candidate.pem"
n=0
for k in "$okeys"/*; do
    [ -e "$k" ] || continue
    n=$((n+1)); [ "$n" -le 16 ] || fail 'too many original trust keys'
    copy_key "$k" "$work/original-keys/key-$n.pem"
done
[ "$n" -gt 0 ] || fail 'original trust key required'
cp "$candidate/packages.adb" "$work/candidate/packages.adb"
cp "$originals/packages.adb" "$work/originals/packages.adb"
cp "$world" "$work/original.world"
sha256sum "$db" "$world" > "$work/db-before.sha256"

# Read-only apk invocations, explicitly isolated repositories and key sets.
# For --root fixtures, root-tmpfs=no models persistent disks only in scratch.
apkr() {
    if [ -n "$ROOT" ]; then
        apk --root "$ROOT" --root-tmpfs=no --repositories-file /dev/null --no-network --no-cache "$@"
    else
        apk --repositories-file /dev/null --no-network --no-cache "$@"
    fi
}
repoapk() (
    repo=$1; keys=$2; shift 2
    apkr --keys-dir "$keys" --repository "file://$repo/packages.adb" "$@"
)
qcandidate() { repoapk "$candidate" "$work/candidate-keys" "$@"; }
qoriginal() { repoapk "$originals" "$work/original-keys" "$@"; }

# Signed index entry binds the build ABI and independent Observer release.
# It is metadata only, never installed.
meta=$(qcandidate query --all-matches --from repositories --fields name,version,arch,description nightfall-apk-feed-info) || fail 'candidate index/metadata not trusted'
[ "$(printf '%s\n' "$meta" | grep -c '^Name: ')" = 1 ] || fail 'candidate metadata missing or ambiguous'
[ "$(printf '%s\n' "$meta" | sed -n 's/^Name: //p')" = nightfall-apk-feed-info ] || fail 'missing channel metadata'
[ "$(printf '%s\n' "$meta" | sed -n 's/^Version: //p')" = "$version" ] || fail 'channel version mismatch'
[ "$(printf '%s\n' "$meta" | sed -n 's/^Arch: //p')" = noarch ] || fail 'invalid channel metadata architecture'
desc=$(printf '%s\n' "$meta" | sed -n 's/^Description: //p')
prefix="NF-APK-V1 $release $target $architecture "
case "$desc" in "$prefix"*) observer=${desc#"$prefix"} ;; *) fail 'candidate OpenWrt release/ABI mismatch' ;; esac
version_valid "$observer" || fail 'invalid Observer metadata'
printf '%s\n' "$desc" > "$work/signed-abi.txt"

packages='luci-theme-nightfall luci-app-nightfall-monitor nightfall-dns-observer'
for p in luci-i18n-nightfall-zh-cn luci-i18n-nightfall-monitor-zh-cn; do
    if apkr info -e "$p" >/dev/null 2>&1; then packages="$packages $p"; fi
done
awk -v wanted="$packages" '
  BEGIN { RS=""; FS="\n"; n=split(wanted,w," "); for(i=1;i<=n;i++) need[w[i]]=1 }
  {
    p=v=a=c=""; np=nv=na=nc=0; for(i=1;i<=NF;i++){
      if($i~/^P:/) { p=substr($i,3); np++ } else if($i~/^V:/) { v=substr($i,3); nv++ }
      else if($i~/^A:/) { a=substr($i,3); na++ } else if($i~/^C:/) { c=substr($i,3); nc++ }
    }
    if(p in need) {
      if(np!=1 || nv!=1 || na!=1 || nc!=1 || seen[p]++ || v!~/^[0-9A-Za-z._~-]+$/ || a!~/^[0-9A-Za-z_.-]+$/ || c!~/^Q[12][A-Za-z0-9+\/=]+$/) bad=1;
      print p "|" v "|" a "|" c
    }
  }
  END { for(p in need) if(seen[p]!=1) bad=1; exit bad }
' "$db" > "$work/installed-identities.tmp" || fail 'installed identity unavailable'
sort "$work/installed-identities.tmp" > "$work/installed-identities.tsv"
rm "$work/installed-identities.tmp"
# Tested recovery tier: each target has an explicit plain, exact-version or
# exact native identity world entry. Tagged/range/dependency-only entries need
# separate native constraint-restoration tests before a future apply.
awk -F'|' '
  FNR==NR {v[$1]=$2; c[$1]=$4; next}
  { for(p in v) if(index($0,p)==1 && (length($0)==length(p) || substr($0,length(p)+1,1)~/[=@<>~]/)) {
      if(seen[p]++ || ($0!=p && $0!=p "=" v[p] && $0!=p "><" c[p])) bad=1
    }
  }
  END {for(p in v)if(seen[p]!=1)bad=1;exit bad}
' "$work/installed-identities.tsv" "$world" || fail 'unsupported original APK world constraints (tag/range/dependency-only)'

# ROM-embedded ownership is outside MVP until actual squashfs recovery tested.
while IFS='|' read -r p old a identity; do
    expected=noarch; [ "$p" != nightfall-dns-observer ] || expected=$architecture
    [ "$a" = "$expected" ] || fail "installed package architecture mismatch: $p"
    apkr info -L "$p" > "$work/owned.$p" || fail "cannot read installed paths: $p"
    sed '1d;/^$/d' "$work/owned.$p" > "$work/paths.$p"
    while IFS= read -r f; do
        case "$f" in /*|*'..'*|*[!A-Za-z0-9._/-]*|'') fail 'unexpected installed path format' ;; esac
        [ ! -e "$ROOT/rom/$f" ] && [ ! -L "$ROOT/rom/$f" ] || fail 'ROM-embedded Nightfall outside current recovery scope'
        # UCI defaults are intentionally consumed on OpenWrt.
        case "$f" in etc/uci-defaults/*) ;; *)
            [ -e "$ROOT/$f" ] || [ -L "$ROOT/$f" ] || fail "missing installed payload: /$f" ;;
        esac
    done < "$work/paths.$p"
done < "$work/installed-identities.tsv"

# Index digest and local APK unique-id can differ: apk uses different native
# identities when installing a signed index entry vs a local .apk file.
# Fetch the immutable original version closure first, then prove exact IDs
# against an empty native solver below. Never substitute by name/version alone.
set --
: > "$work/original-targets.txt"
while IFS='|' read -r p old a identity; do
    set -- "$@" "$p=$old"
    printf '%s><%s\n' "$p" "$identity" >> "$work/original-targets.txt"
    info=$(qoriginal query --all-matches --from repositories --fields name,version,arch "$p") || fail "original index unavailable: $p"
    [ "$(printf '%s\n' "$info" | grep -c '^Name: ')" = 1 ] &&
      [ "$(printf '%s\n' "$info" | sed -n 's/^Version: //p')" = "$old" ] &&
      [ "$(printf '%s\n' "$info" | sed -n 's/^Arch: //p')" = "$a" ] || fail "original immutable version mismatch: $p"
done < "$work/installed-identities.tsv"
printf '%s\n' "$@" > "$work/original-versions.txt"
qoriginal query --recursive --from repositories --fields name,version,arch,file-size,installed-size "$@" > "$work/original-closure.txt" 2>"$work/closure.err" ||
    fail 'original package/dependency closure unavailable'
[ -s "$work/original-closure.txt" ] && [ ! -s "$work/closure.err" ] || fail 'original package/dependency closure unavailable'
set --
for p in $packages; do
    want=$version; [ "$p" != nightfall-dns-observer ] || want=$observer
    set -- "$@" "$p=$want"
    info=$(qcandidate query --all-matches --from repositories --fields name,version,arch "$p") || fail "candidate unavailable: $p"
    [ "$(printf '%s\n' "$info" | grep -c '^Name: ')" = 1 ] || fail "ambiguous candidate: $p"
    [ "$(printf '%s\n' "$info" | sed -n 's/^Name: //p')" = "$p" ] &&
      [ "$(printf '%s\n' "$info" | sed -n 's/^Version: //p')" = "$want" ] || fail "candidate version mismatch: $p"
    expected=noarch; [ "$p" != nightfall-dns-observer ] || expected=$architecture
    [ "$(printf '%s\n' "$info" | sed -n 's/^Arch: //p')" = "$expected" ] || fail "candidate architecture mismatch: $p"
done
printf '%s\n' "$@" > "$work/candidate-targets.txt"
set -- $packages nightfall-apk-feed-info
qcandidate query --all-matches --from repositories --fields name,version,arch,file-size,installed-size "$@" > "$work/candidate-sizes.txt" 2>"$work/candidate-sizes.err" || fail 'cannot estimate candidate sizes'
[ ! -s "$work/candidate-sizes.err" ] || fail 'cannot estimate candidate sizes'
# Accept only complete signed package records, never diagnostics. APK omits
# zero numeric fields, so Installed-Size may be absent, but File-Size may not.
size_records() {
    awk -v abi="$architecture" 'BEGIN{RS="";FS="\n"}
      {
        name=ver=arch=size=""; nn=nv=na=nf=ni=0
        for(i=1;i<=NF;i++) {
          if($i~/^Name: [A-Za-z0-9][A-Za-z0-9+_.-]*$/) {name=substr($i,7);nn++}
          else if($i~/^Version: [A-Za-z0-9][A-Za-z0-9._~-]*$/) {ver=substr($i,10);nv++}
          else if($i~/^Arch: [A-Za-z0-9_.-]+$/) {arch=substr($i,7);na++}
          else if($i~/^File-Size: [1-9][0-9]*$/) {size=substr($i,12);nf++}
          else if($i~/^Installed-Size: [0-9]+$/) ni++
          else bad=1
        }
        if(nn!=1 || nv!=1 || na!=1 || nf!=1 || ni>1 || seen[name]++ || (arch!=abi && arch!="noarch")) bad=1
        print name "|" ver "|" arch "|" size; n++
      }
      END{exit bad || !n}' "$1"
}
size_records "$work/original-closure.txt" > "$work/original-files.tmp" || fail 'incomplete signed size metadata'
size_records "$work/candidate-sizes.txt" > "$work/candidate-files.tmp" || fail 'incomplete signed size metadata'
# The recursive result must include every exact installed target. Candidate
# results must have exactly the requested set, including the metadata APK.
awk -F'|' 'FNR==NR {wanted[$1]=$2 "|" $3; next}
    ($1 in wanted) {if($2 "|" $3!=wanted[$1] || seen[$1]++) bad=1}
    END {for(p in wanted)if(seen[p]!=1)bad=1; exit bad}' "$work/installed-identities.tsv" "$work/original-files.tmp" || fail 'original closure omits immutable target'
awk -F'|' -v abi="$architecture" -v meta="$version" '
    FNR==NR {split($0,a,"="); wanted[a[1]]=a[2]; next}
    {wanted["nightfall-apk-feed-info"]=meta; expected=($1=="nightfall-dns-observer" ? abi : "noarch");
     if(!($1 in wanted) || $2!=wanted[$1] || $3!=expected || seen[$1]++)bad=1}
    END {for(p in wanted)if(seen[p]!=1)bad=1; exit bad}' "$work/candidate-targets.txt" "$work/candidate-files.tmp" || fail 'candidate signed metadata set mismatch'
# Conservative space for two copies, extraction, both payload directions and reserve.
space() { df -Pk "$1" | awk 'END{if($4~/^[0-9]+$/) print $4; else exit 1}'; }
kit_free=$(space "$parent") || fail 'cannot read kit disk space'
overlay_path="$ROOT/overlay"; [ -d "$overlay_path" ] || overlay_path="${ROOT:-/}"
overlay_free=$(space "$overlay_path") || fail 'cannot read overlay space'
[ -z "$budget" ] || { [ "$kit_free" -le "$budget" ] || kit_free=$budget; }
need=$(awk '/^File-Size: /{f+=$2} /^Installed-Size: /{i+=$2} END {print int((2*f+i+1023)/1024)+8192}' "$work/original-closure.txt" "$work/candidate-sizes.txt")
need_overlay=$(awk '/^Installed-Size: /{i+=$2} END {print int((i+1023)/1024)+8192}' "$work/original-closure.txt" "$work/candidate-sizes.txt")
[ "$kit_free" -ge "$need" ] && [ "$overlay_free" -ge "$need_overlay" ] || fail 'insufficient space for offline recovery staging'
printf 'kit_required_kib=%s\noverlay_required_kib=%s\n' "$need" "$need_overlay" > "$work/space.txt"
# Fetch into freshly created directories; apk fetch may succeed even when a
# requested dependency is absent. Prove the exact signed set and sizes after
# each fetch, then compare every file with a second fresh, index-verified copy.
check_files() (
    dir=$1; listing=$2; reference=${3:-}
    expected=0
    while IFS='|' read -r name ver arch size; do
        filename="$name-$ver.apk"; f="$dir/$filename"
        [ -f "$f" ] && [ ! -L "$f" ] && [ "$(wc -c < "$f" | awk '{print $1}')" = "$size" ] || exit 1
        [ -z "$reference" ] || cmp -s "$f" "$reference/$filename" || exit 1
        expected=$((expected+1))
    done < "$listing"
    actual=0
    for f in "$dir"/*.apk; do
        [ -f "$f" ] && [ ! -L "$f" ] || exit 1
        actual=$((actual+1))
    done
    [ "$actual" = "$expected" ]
)
set --; while IFS= read -r constraint; do set -- "$@" "$constraint"; done < "$work/original-versions.txt"
qoriginal fetch --recursive --from repositories --output "$work/originals" "$@" >/dev/null 2>"$work/fetch.err" &&
    [ ! -s "$work/fetch.err" ] && check_files "$work/originals" "$work/original-files.tmp" || fail 'original fetch/identity verification failed'
set -- $packages nightfall-apk-feed-info
qcandidate fetch --from repositories --output "$work/candidate" "$@" >/dev/null 2>"$work/fetch.err" &&
    [ ! -s "$work/fetch.err" ] && check_files "$work/candidate" "$work/candidate-files.tmp" || fail 'candidate fetch/identity verification failed'
mkdir "$work/recheck"
set --; while IFS= read -r constraint; do set -- "$@" "$constraint"; done < "$work/original-versions.txt"
repoapk "$work/originals" "$work/original-keys" fetch --recursive --from repositories --output "$work/recheck" "$@" >/dev/null 2>"$work/fetch.err" &&
    [ ! -s "$work/fetch.err" ] && check_files "$work/recheck" "$work/original-files.tmp" "$work/originals" || fail 'staged original recovery index incomplete or differs from verified identity'
rm -r "$work/recheck"; mkdir "$work/recheck"
set -- $packages nightfall-apk-feed-info
repoapk "$work/candidate" "$work/candidate-keys" fetch --from repositories --output "$work/recheck" "$@" >/dev/null 2>"$work/fetch.err" &&
    [ ! -s "$work/fetch.err" ] && check_files "$work/recheck" "$work/candidate-files.tmp" "$work/candidate" || fail 'staged candidate index incomplete or differs from verified identity'
rm -r "$work/recheck"
rm "$work/original-files.tmp" "$work/candidate-files.tmp" "$work/fetch.err" "$work/closure.err" "$work/candidate-sizes.err"
cmp -s "$candidate/packages.adb" "$work/candidate/packages.adb" &&
    cmp -s "$originals/packages.adb" "$work/originals/packages.adb" || fail 'source index changed during plan'


# Proof of recovery source identity in a fresh native DB, never the router DB.
# If original was index-installed, exact signed index identities suffice.
# A local-file install can have another unique-id; only trusted, individually
# signed original files are eligible for that fallback. No trust bypass.
probe="$work/identity-probe"
mkdir "$probe"
probeapk() {
    apk --root "$probe" --root-tmpfs=no --arch "$architecture" --repositories-file /dev/null --no-network --no-cache \
        --keys-dir "$work/original-keys" --repository "file://$work/originals/packages.adb" "$@"
}
probeapk add --initdb --no-scripts --no-chown >/dev/null || fail 'cannot initialize disposable identity proof'
set --; while IFS= read -r constraint; do set -- "$@" "$constraint"; done < "$work/original-targets.txt"
if probeapk add --simulate "$@" > "$work/original-solver.txt" 2>&1; then
    printf '%s\n' index-identity > "$work/original-mode"
else
    set --
    while IFS='|' read -r p old a identity; do
        original="$work/originals/$p-$old.apk"
        [ -f "$original" ] && [ ! -L "$original" ] || fail "original package absent: $p"
        apk --keys-dir "$work/original-keys" verify "$original" >/dev/null ||
            fail "local original identity requires individually signed artifact: $p"
        set -- "$@" "$original"
    done < "$work/installed-identities.tsv"
    while IFS= read -r constraint; do set -- "$@" "$constraint"; done < "$work/original-targets.txt"
    probeapk add --simulate "$@" > "$work/original-solver.txt" 2>&1 || fail 'original artifact does not match installed native identity'
    printf '%s\n' local-signed-identity > "$work/original-mode"
fi
rm -r "$probe"

apk --keys-dir "$work/candidate-keys" verify "$work/candidate/nightfall-apk-feed-info-$version.apk" >/dev/null || fail 'candidate metadata artifact signature invalid'
# Signed candidate payloads must be individually verified and every path checked
# against an explicit product namespace and native installed owner.
allowed_path() (
    p=$1; f=$2
    case "$f" in "lib/apk/packages/$p.list"|"lib/apk/packages/$p.conffiles"|"lib/apk/packages/$p.conffiles_static") return 0 ;; esac
    case "$p:$f" in
        luci-theme-nightfall:www/luci-static/nightfall/*|luci-theme-nightfall:www/luci-static/nightfall-dark|luci-theme-nightfall:www/luci-static/nightfall-light|luci-theme-nightfall:www/luci-static/resources/menu-nightfall.js|luci-theme-nightfall:www/luci-static/resources/nightfall-*.js|luci-theme-nightfall:www/luci-static/resources/view/nightfall/*|luci-theme-nightfall:usr/share/ucode/luci/template/themes/nightfall/*|luci-theme-nightfall:usr/share/ucode/luci/template/themes/nightfall-dark|luci-theme-nightfall:usr/share/ucode/luci/template/themes/nightfall-light|luci-theme-nightfall:etc/nightfall-release.pub|luci-theme-nightfall:etc/uci-defaults/30_luci-theme-nightfall|luci-theme-nightfall:usr/share/luci/menu.d/luci-theme-nightfall.json) return 0 ;;
        luci-app-nightfall-monitor:www/luci-static/resources/nightfall-*.js|luci-app-nightfall-monitor:www/luci-static/resources/view/nightfall/*|luci-app-nightfall-monitor:usr/libexec/nightfall-*|luci-app-nightfall-monitor:usr/libexec/rpcd/nightfall.relay.names|luci-app-nightfall-monitor:usr/share/nightfall/*|luci-app-nightfall-monitor:etc/init.d/nightfall-collector|luci-app-nightfall-monitor:etc/hotplug.d/dhcp/95-nightfall-access|luci-app-nightfall-monitor:etc/uci-defaults/40_nightfall-collector|luci-app-nightfall-monitor:lib/upgrade/keep.d/nightfall-*|luci-app-nightfall-monitor:usr/share/luci/menu.d/luci-app-nightfall-monitor.json|luci-app-nightfall-monitor:usr/share/rpcd/acl.d/luci-app-nightfall-monitor.json|luci-app-nightfall-monitor:usr/share/rpcd/acl.d/nightfall-relay-names.json) return 0 ;;
        nightfall-dns-observer:usr/sbin/nightfall-dns-observer) return 0 ;;
        luci-i18n-nightfall-zh-cn:usr/lib/lua/luci/i18n/nightfall.zh-cn.lmo|luci-i18n-nightfall-zh-cn:etc/uci-defaults/luci-i18n-nightfall-zh-cn|luci-i18n-nightfall-monitor-zh-cn:usr/lib/lua/luci/i18n/nightfall-monitor.zh-cn.lmo|luci-i18n-nightfall-monitor-zh-cn:etc/uci-defaults/luci-i18n-nightfall-monitor-zh-cn) return 0 ;;
    esac
    return 1
)
: > "$work/candidate-paths.tsv"
set --
for p in $packages; do
    want=$version; [ "$p" != nightfall-dns-observer ] || want=$observer
    f="$work/candidate/$p-$want.apk"
    [ -f "$f" ] && [ ! -L "$f" ] || fail "candidate file missing: $p"
    apk --keys-dir "$work/candidate-keys" verify "$f" >/dev/null || fail "candidate package signature invalid: $p"
    mkdir "$work/extract"
    apk --keys-dir "$work/candidate-keys" extract --no-chown --destination "$work/extract" "$f" >/dev/null || fail "cannot inspect candidate payload: $p"
    (cd "$work/extract" && find . ! -type d -print) > "$work/file-list"
    while IFS= read -r raw; do
        path=${raw#./}
        case "$path" in /*|*'..'*|*[!A-Za-z0-9._/-]*|'') fail 'invalid candidate path' ;; esac
        allowed_path "$p" "$path" || fail "unexpected candidate path for $p: /$path"
        case "$path" in usr/share/nightfall/tar-managed|usr/share/nightfall/observer-bundled.sha256) fail 'TAR marker in candidate package' ;; esac
        if [ -L "$work/extract/$path" ]; then
            link=$(readlink "$work/extract/$path")
            case "$path:$link" in
                www/luci-static/nightfall-dark:nightfall|www/luci-static/nightfall-light:nightfall|usr/share/ucode/luci/template/themes/nightfall-dark:nightfall|usr/share/ucode/luci/template/themes/nightfall-light:nightfall|www/luci-static/nightfall/bg.json:/etc/nightfall-bg.json|www/luci-static/nightfall/prefs.json:/etc/nightfall-prefs.json|www/luci-static/nightfall/logo.json:/etc/nightfall-logo.json) ;;
                *) fail "unexpected candidate symlink: /$path" ;;
            esac
        else
            [ -f "$work/extract/$path" ] || fail "special candidate payload path: /$path"
        fi
        owner=$(apkr query --from installed --fields name --match owner "/$path" 2>"$work/owner.err") ||
            { [ -z "$owner" ] && [ ! -s "$work/owner.err" ] || fail "cannot read owner: /$path"; }
        if [ -n "$owner" ] && [ "$owner" != "Name: $p" ]; then fail "another package owns: /$path"; fi
        if [ -e "$ROOT/$path" ] || [ -L "$ROOT/$path" ]; then
            grep -Fxq "$path" "$work/paths.$p" && [ "$owner" = "Name: $p" ] || fail "unowned existing candidate path: /$path"
        fi
        dir=$(dirname "$path")
        while [ "$dir" != . ]; do
            [ ! -L "$ROOT/$dir" ] || fail "symlink parent outside initial scope: /$dir"
            dir=$(dirname "$dir")
        done
        printf '%s|%s\n' "$p" "$path" >> "$work/candidate-paths.tsv"
    done < "$work/file-list"
    rm -r "$work/extract"
    set -- "$@" "$f"
done
awk -F'|' 'seen[$2]++ {bad=1} END {exit bad}' "$work/candidate-paths.tsv" || fail 'overlapping candidate payload ownership'
# Native solver may only replace the explicit existing Nightfall packages.
repoapk "$work/candidate" "$work/candidate-keys" add --simulate "$@" > "$work/simulate.txt" 2>&1 ||
    fail 'candidate solver rejected exact local files'
# Native progress is padded to the total width, e.g. "( 1/10)".
# Require sequential, complete action lines and exactly one terminal OK; any
# warning, malformed action or other unexpected native output is refused.
awk -F'|' '
    FILENAME==ARGV[1] {old[$1]=$2; next}
    FILENAME==ARGV[2] {split($0,a,"=");want[a[1]]=a[2];next}
    /^OK: [0-9]+(\.[0-9]+)? (B|KiB|MiB|GiB|TiB) in [0-9]+ packages$/ {if(summary++)bad=1; next}
    /^\( *[1-9][0-9]*\/[1-9][0-9]*\) / {
        line=$0; sub(/^\( */,"",line); split(line,step,"/"); total=step[2];sub(/\).*/,"",total)
        if(summary || step[1]+0!=++actions || (actions>1 && total+0!=count))bad=1
        count=total+0; sub(/^[^)]*\) /,"",line); split(line,parts," "); op=parts[1];p=parts[2]
        if(!(p in old) || !(p in want) || seen[p]++)bad=1
        if(op=="Reinstalling") {if(old[p]!=want[p] || line!=op " " p " (" want[p] ")")bad=1}
        else if(op~/^(Upgrading|Downgrading|Replacing)$/) {
            if(line!=op " " p " (" old[p] " -> " want[p] ")" || (op=="Replacing")!=(old[p]==want[p]))bad=1
        } else bad=1
        next
    }
    {bad=1}
    END{for(p in old)if(old[p]!=want[p] && !seen[p])bad=1; exit bad || summary!=1 || actions!=count}
' "$work/installed-identities.tsv" "$work/candidate-targets.txt" "$work/simulate.txt" || fail 'solver would change packages outside explicit replacement scope'
sha256sum -c "$work/db-before.sha256" >/dev/null || fail 'installed database/world changed during preparation'
cmp -s "$world" "$work/original.world" || fail 'world changed during preparation'
# Do not read/copy private config or credentials here: later quiesced commit
# must snapshot them locally and perform its own state/lock revalidation.
(cd "$work"; sha256sum candidate/packages.adb candidate/*.apk originals/packages.adb originals/*.apk candidate-keys/* original-keys/* original.world installed-identities.tsv candidate-paths.tsv signed-abi.txt original-targets.txt original-versions.txt original-mode original-solver.txt original-closure.txt candidate-targets.txt candidate-sizes.txt space.txt simulate.txt db-before.sha256 > kit.sha256)
printf '%s\n' 'PREPARED_PLAN_ONLY: no live apply, no rollback guarantee; revalidate before a future implementation' > "$work/STATE"
[ ! -e "$output" ] && [ ! -L "$output" ] || fail 'output appeared during preparation'
mv -T "$work" "$output" || fail 'could not finalize private plan'
trap - EXIT
printf 'APK plan prepared (NOT installation approval): %s\n' "$output"
