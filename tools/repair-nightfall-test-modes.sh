#!/bin/sh
# Only the two known private test builds. No network, service or UCI changes.
set -eu
export LC_ALL=C
umask 077
src=${1:-/tmp/nightfall-root.tar.gz}
d=$(mktemp -d /tmp/nf-modes.XXXXXX)
trap 'rm -rf "$d"' EXIT
trap 'exit 1' HUP TERM INT
[ -f "$src" ] && [ ! -L "$src" ] || { echo "Нет исходного TAR: $src" >&2; exit 1; }
cp "$src" "$d/input"
digest=$(sha256sum "$d/input")
case "${digest%% *}" in
	ac371cd5bd43d88006447217c1d37163f8371a92c8c79340b3ebd403fecbb798) v=1.34.0-test.1 ;;
	15d4a3d5686d7db68424deea5b67a0c9e4b0673f82955e9e17cd5526af7c8d75) v=1.34.0-test.2 ;;
	*) echo "Неизвестный архив, остановка" >&2; exit 1 ;;
esac
mkdir "$d/ref"
tar -xzf "$d/input" -C "$d/ref"
file=www/luci-static/nightfall/version.json
cmp -s "$d/ref/$file" "/$file" || { echo "Установленная версия отличается, остановка" >&2; exit 1; }
tar -tvzf "$d/input" > "$d/list"
awk '$1=="drwx------" || $1=="-rw-------" {print $1, $NF}' "$d/list" > "$d/selected"
dirs=0; files=0; skipped=0
while read -r mode path; do
	path=${path#./}
	p=/${path%/}
	[ -e "$p" ] || continue
	if [ -L "$p" ] || [ "$(readlink -f "$p")" != "$p" ]; then
		echo "Пропущена ссылка: $p" >&2
		skipped=$((skipped+1))
		continue
	fi
	actual=$(ls -ld "$p")
	[ "${actual%% *}" = "$mode" ] || continue
	case "$mode" in
		drwx------) chmod 755 "$p"; dirs=$((dirs+1)) ;;
		-rw-------)
			if cmp -s "$d/ref/$path" "$p"; then
				chmod 644 "$p"; files=$((files+1))
			else
				echo "Файл изменён, пропущен: $p" >&2
				skipped=$((skipped+1))
			fi ;;
	esac
done < "$d/selected"
echo "$v dirs=$dirs files=$files skipped=$skipped"
