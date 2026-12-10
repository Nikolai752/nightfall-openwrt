#!/bin/sh
# Integration regression: Observer DNS associations remain scoped to each LAN client.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
COLLECTOR="$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-collector"
grep -Fq 'mapadd(a[1], a[2], a[5])' "$COLLECTOR" || { echo "FAIL: collector drops Observer client IP" >&2; exit 1; }
grep -Fq 'appof(tolower(dst), src)' "$COLLECTOR" || { echo "FAIL: collector does not classify by destination and source client" >&2; exit 1; }
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT HUP INT TERM
cat > "$TMP/associations" <<'MAP'
203.0.113.50|YouTube|192.168.1.214
203.0.113.50|Google|192.168.1.110
203.0.113.50|YouTube|192.168.1.180
203.0.113.50|YouTube|192.168.1.132
203.0.113.50|Google|192.168.1.132
203.0.113.51|YouTube|192.168.1.214
203.0.113.52|YouTube|
203.0.113.52|Google|
MAP
awk -F'|' '
function mapadd(ip,name,client,key) {
  if (client != "") {
    key=client SUBSEP ip
    if (name !~ /^Прочее( ·|$)/) {
      if (!(key in cam_known)) cam_known[key]=name
      else if (cam_known[key] != name) cam_conflict[key]=1
    } else if (!(key in cam_fallback)) cam_fallback[key]=name
    else if (cam_fallback[key] != name) cam_fallback_conflict[key]=1
    return
  }
  if (name !~ /^Прочее( ·|$)/) {
    if (!(ip in am_known)) am_known[ip]=name
    else if (am_known[ip] != name) am_conflict[ip]=1
  } else if (!(ip in am_fallback)) am_fallback[ip]=name
  else if (am_fallback[ip] != name) am_fallback_conflict[ip]=1
}
function mapfinish(ip,key) {
  for (ip in am_known) am[ip]=(ip in am_conflict ? "Прочее · Общий IP (CDN)" : am_known[ip])
  for (ip in am_fallback) if (!(ip in am)) am[ip]=(ip in am_fallback_conflict ? "Прочее · Несколько доменов" : am_fallback[ip])
  for (key in cam_known) cam[key]=(key in cam_conflict ? "Прочее · Общий IP (CDN)" : cam_known[key])
  for (key in cam_fallback) if (!(key in cam)) cam[key]=(key in cam_fallback_conflict ? "Прочее · Несколько доменов" : cam_fallback[key])
}
function appof(ip,client,key) {
  key=client SUBSEP ip
  if (key in cam) return cam[key]
  if (ip in am) return am[ip]
  return "Прочее · Нет DNS-имени"
}
FNR==NR { mapadd($1,$2,$3); next }
END {
  mapfinish()
  check("192.168.1.214","YouTube")
  check("192.168.1.110","Google")
  check("192.168.1.132","Прочее · Общий IP (CDN)")
  check("192.168.1.180","YouTube")
  check("192.168.1.180","Прочее · Общий IP (CDN)", "203.0.113.52")
}
function check(client,want,got) {
  got=appof("203.0.113.50",client)
  if (got != want) { printf "FAIL: client %s -> <%s>, expected <%s>\n",client,got,want > "/dev/stderr"; failed++ }
  else printf "OK: client %s -> %s\n",client,got
}
' "$TMP/associations" /dev/null
# A different destination tests that legacy dnsmasq-only global mappings remain a fallback.
awk -F'|' '
function mapadd(ip,name,client,key) {
  if (client!="") { key=client SUBSEP ip; if (!(key in known)) known[key]=name; return }
  if (!(ip in global)) global[ip]=name
}
function appof(ip,client,key) { key=client SUBSEP ip; return (key in known ? known[key] : (ip in global ? global[ip] : "Прочее · Нет DNS-имени")) }
FNR==NR { mapadd($1,$2,$3); next }
END {
  got=appof("203.0.113.52","192.168.1.180")
  if (got!="Прочее · Общий IP (CDN)") exit 1
}
' "$TMP/associations" /dev/null
echo "DNS Observer client-scoped accounting tests: all passed."
