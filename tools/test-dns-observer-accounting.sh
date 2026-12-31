#!/bin/sh
# Integration regression: Observer DNS associations resolve to the same endpoint across address families.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
COLLECTOR="$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-collector"
grep -Fq 'mapadd(a[1], a[2], a[5], "observer", a[4])' "$COLLECTOR" || { echo "FAIL: collector drops Observer client IP or hostname" >&2; exit 1; }
grep -Fq 'devicekey(client) SUBSEP ip' "$COLLECTOR" || { echo "FAIL: collector does not use resolved endpoint identity for Observer mappings" >&2; exit 1; }
grep -Fq 'appforflow(key, tolower(dst), src, fresh)' "$COLLECTOR" || { echo "FAIL: collector does not preserve destination classification per conntrack flow" >&2; exit 1; }
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT HUP INT TERM
# Extract complete production functions with brace counting, avoiding copies of classifier logic.
extract_function() {
	awk -v name="$1" '
		index($0, "function " name "(") { active=1 }
		active {
			print
			for (i=1; i<=length($0); i++) {
				c=substr($0,i,1)
				if (c=="{") depth++
				else if (c=="}") depth--
			}
			if (active && depth==0) exit
		}
	' "$COLLECTOR" >> "$TMP/functions.awk"
}
: > "$TMP/functions.awk"
for fn in ld pad4 hexdec normip devicekey mapadd mapfinish appof appforflow; do extract_function "$fn"; done
cat >> "$TMP/functions.awk" <<'AWK'
function check(ip, client, want, got) {
  got = appof(ip, client)
  if (got != want) { printf "FAIL: %s from %s -> <%s>, expected <%s>\n", ip, client, got, want > "/dev/stderr"; failed++ }
  else printf "OK: %s from %s -> %s\n", ip, client, got
}
function check_flow(flow, ip, client, want, fresh, got) {
  got = appforflow(flow, ip, client, fresh)
  if (got != want) { printf "FAIL: flow %s -> <%s>, expected <%s>\n", flow, got, want > "/dev/stderr"; failed++ }
  else printf "OK: flow %s -> %s\n", flow, got
}
BEGIN {
  # These aliases are produced by nightfall-device-map from DHCP + unique host hints.
  devmac[normip("192.168.7.191")] = "02:31:70:22:00:1E"
  devmac[normip("fd42:7a:1:1:276c:4695:2520:e8b4")] = "02:31:70:22:00:1E"
  devmac[normip("192.168.7.180")] = "02:31:70:22:00:1A"

  # A later media answer may refine only a global Google label on this endpoint.
  pc="192.168.7.191"; alias6="fd42:7a:1:1:276c:4695:2520:e8b4"; neighbor="192.168.7.180"
  total=split("tcp udp neighbor unknown stale nonmedia suffix lookalike conflict fallback port other trusted global steer prefix",cases," ")
  for (i=1; i<=total; i++) {
    f="video-" cases[i]; mode=cases[i]; dst="198.51.100." i
    map_fresh=(mode!="stale")
    sp3[f]=(mode=="tcp"?"tcp":"udp"); sdp[f]=(mode=="port"?"5228":"443")
    src=(mode=="unknown"?"192.168.7.111":pc)
    original=(mode=="other"?"Netflix":"Google")
    mapadd(dst,original,(mode=="trusted"?src:""))
    mapfinish()
    check_flow(f,dst,src,original,1)
    if (mode=="trusted") {delete cam_known[devicekey(src),dst];delete cam[devicekey(src),dst]}
    host=(mode=="nonmedia"?"youtube.com":mode=="suffix"?"googlevideo.com.evil":mode=="lookalike"?"notgooglevideo.com":"R1.GoogleVideo.COM.")
    owner=(mode=="neighbor"?neighbor:mode=="unknown"?src:alias6)
    if (mode=="global" || mode=="steer") mapadd(dst,"YouTube","",mode,host)
    else mapadd(dst,"YouTube",owner,"observer",host)
    if (mode=="conflict") mapadd(dst,"Google",pc,"observer","google.com")
    if (mode=="fallback") mapadd(dst,"Прочее · example.org",pc,"observer","example.org")
    if (mode=="prefix") exact[dst,"udp","443"]="OtherApp"
    mapfinish()
    promote=(mode=="tcp" || mode=="udp")
    check_flow(f,dst,src,(promote?"YouTube":original),0)
    if (origin[f] != ((promote || mode=="trusted")?"observer":"dnsmasq")) failed++
  }

  # DNS answer was observed while Redmi Pad used IPv6; conntrack later reports its IPv4.
  mapadd("74.125.100.241", "YouTube", "fd42:7a:1:1:276c:4695:2520:e8b4")
  # A separate endpoint may use the same CDN address for Google; it must stay separate.
  mapadd("74.125.100.241", "Google", "192.168.7.180")

  # Address textual forms must normalize equally on Observer and conntrack sides.
  mapadd("2001:4860:4860::8888", "YouTube", "fd42:7a:1:1:276c:4695:2520:e8b4")

  # The same client resolving conflicting domains for the same destination remains ambiguous.
  mapadd("203.0.113.50", "YouTube", "192.168.7.132")
  mapadd("203.0.113.50", "Google", "192.168.7.132")

  # Global dnsmasq data remains a fallback when no client-scoped association exists.
  mapadd("203.0.113.52", "YouTube", "")
  mapadd("203.0.113.52", "Google", "")
  # Steer is global and never overrides existing Observer/dnsmasq attribution.
  mapadd("203.0.113.72", "YouTube", "192.168.7.191")
  mapadd("203.0.113.72", "Telegram", "", "steer")
  mapadd("203.0.113.52", "Telegram", "", "steer")
  mapadd("203.0.113.70", "YouTube", "", "steer")
  mapadd("203.0.113.71", "YouTube", "", "steer")
  mapadd("203.0.113.71", "Прочее · example.org", "", "steer")
  mapadd("2001:db8::70", "Telegram", "", "steer")
  mapfinish()
  check("203.0.113.72", "192.168.7.191", "YouTube")
  check("203.0.113.72", "192.168.7.110", "Telegram")
  check("203.0.113.70", "192.168.7.110", "YouTube")
  check("203.0.113.71", "192.168.7.110", "Прочее · Общий IP (CDN)")
  check("2001:db8:0:0:0:0:0:70", "192.168.7.110", "Telegram")
  mapadd("203.0.113.73", "OpenAI", "", "steer")
  mapadd("203.0.113.73", "OpenAI", "", "steer")
  check_flow("early-steer", "203.0.113.73", "192.168.7.110", "OpenAI", 1)
  delete sam["203.0.113.73"]
  check_flow("early-steer", "203.0.113.73", "192.168.7.110", "OpenAI", 0)
  mapadd("203.0.113.73", "Telegram", "192.168.7.110")
  mapfinish()
  check_flow("early-steer", "203.0.113.73", "192.168.7.110", "Telegram", 0)
  if ("early-steer" in provisional) failed++
  npf=1; pf[1]="203.0.113.70"; pfa[1]="Prefix"
  check("203.0.113.70", "192.168.7.110", "Prefix")
  npf=0
  mapadd("203.0.113.80", "Прочее · example.org", "")
  mapadd("203.0.113.81", "Прочее · example.org", "")
  mapadd("203.0.113.81", "Прочее · example.net", "")
  mapadd("203.0.113.81", "OpenAI", "", "steer")
  mapadd("203.0.113.80", "Прочее · client.org", "192.168.7.191")
  mapfinish()
  check_flow("weak", "203.0.113.80", "192.168.7.110", "Прочее · example.org", 1)
  mapadd("203.0.113.80", "OpenAI", "", "steer")
  check_flow("weak", "203.0.113.80", "192.168.7.110", "OpenAI", 0)
  check("203.0.113.80", "192.168.7.191", "Прочее · client.org")
  check("203.0.113.81", "192.168.7.110", "Прочее · Несколько доменов")
  mapadd("203.0.113.80", "Telegram", "", "steer")
  check("203.0.113.80", "192.168.7.110", "Прочее · example.org")
  check_flow("weak", "203.0.113.80", "192.168.7.110", "Прочее · example.org", 0)
  if ("weak" in provisional) failed++
  # A late, unambiguous answer for this endpoint can resolve a global CDN conflict.
  check_flow("late-client", "203.0.113.52", "192.168.7.110", "Прочее · Общий IP (CDN)", 1)
  mapadd("203.0.113.52", "Google", "192.168.7.191")
  mapfinish()
  check_flow("late-client", "203.0.113.52", "192.168.7.110", "Прочее · Общий IP (CDN)", 0)
  mapadd("203.0.113.52", "YouTube", "192.168.7.110")
  mapfinish()
  check_flow("late-client", "203.0.113.52", "192.168.7.110", "YouTube", 0)
  ld(prefixfile)
  mapadd("2001:db8:1::12", "Прочее · example.org", "")
  mapfinish()
  check("2001:0db8:0001:0000:0000:0000:0000:0012", "192.168.7.110", "TestApp")
  check("2001:db8:1::13", "192.168.7.110", "TestApp")
  check("2001:db8:10::13", "192.168.7.110", "Прочее · Нет DNS-имени")

  check("74.125.100.241", "192.168.7.191", "YouTube")
  check("74.125.100.241", "192.168.7.180", "Google")
  check("2001:4860:4860:0:0:0:0:8888", "192.168.7.191", "YouTube")
  check("203.0.113.50", "192.168.7.132", "Прочее · Общий IP (CDN)")
  check("203.0.113.52", "192.168.7.180", "Прочее · Общий IP (CDN)")
  # A shared repeater MAC is deliberately absent from the endpoint map: no cross-device bleed.
  check("74.125.100.241", "192.168.7.110", "Прочее · Нет DNS-имени")

  # Existing conntrack flow keeps its known service after the DNS association expires.
  flowapp["established"] = "YouTube"
  check_flow("established", "203.0.113.99", "192.168.7.132", "YouTube", 0)
  # Reused 5-tuple with reset counters is a new flow and must be classified afresh.
  check_flow("established", "203.0.113.99", "192.168.7.132", "Прочее · Нет DNS-имени", 1)
  # A flow first seen without DNS can be upgraded when a DNS answer appears later.
  check_flow("late-dns", "203.0.113.60", "192.168.7.132", "Прочее · Нет DNS-имени", 0)
  mapadd("203.0.113.60", "GitHub", "192.168.7.132")
  mapfinish()
  check_flow("late-dns", "203.0.113.60", "192.168.7.132", "GitHub", 0)
  # After idle, another endpoint still has a live video answer for the
  # same IP. It cannot supply a label for a new flow of this client.
  mapadd("203.0.113.90", "YouTube", "fd42:7a:1:1::abcd")
  mapfinish()
  flowapp["idle-reuse"] = "YouTube"
  check_flow("idle-reuse", "203.0.113.90", "192.168.7.191", "Прочее · Нет DNS-имени", 1)
  mapadd("203.0.113.90", "YouTube", "192.168.7.191")
  mapfinish()
  check_flow("idle-reuse", "203.0.113.90", "192.168.7.191", "YouTube", 0)
  ld(catalog)
  if (appof("185.193.90.41","192.168.7.214","tcp","54423")!="Ассистент" || chosen!="ip") failed++
  if (appof("82.202.247.238","192.168.7.105","tcp","54412")!="Ассистент" || chosen!="ip") failed++
  if (appof("46.243.182.126","192.168.7.214","tcp","80")!="Ассистент" || chosen!="ip") failed++
  if (appof("46.243.182.126","192.168.7.105","tcp","44444")!="Ассистент" || chosen!="ip") failed++
  if (appof("46.243.182.126","192.168.7.105","udp","44444")!="Прочее · Нет DNS-имени") failed++
  if (appof("46.243.182.127","192.168.7.214","tcp","80")!="Прочее · Нет DNS-имени") failed++
  if (appof("46.243.182.126","192.168.7.214","tcp","443")!="Прочее · Нет DNS-имени") failed++
  mapadd("46.243.182.126","Прочее · example.org","192.168.7.214")
  mapfinish()
  flowapp["old-http"]="Прочее · example.org";sp3["old-http"]="tcp";sdp["old-http"]="80"
  check_flow("old-http","46.243.182.126","192.168.7.214","Ассистент",0)
  mapadd("46.243.182.126","GitHub","192.168.7.214")
  mapfinish()
  if (appof("46.243.182.126","192.168.7.214","tcp","80")!="GitHub") failed++
  if (appof("212.119.211.35","192.168.7.214","tcp","54417")!="Ассистент" || chosen!="ip") failed++
  if (appof("37.48.253.193","192.168.7.105","tcp","54411")!="Ассистент" || chosen!="ip") failed++
  if (appof("37.48.253.193","192.168.7.105","tcp","54419")!="Ассистент" || chosen!="relay") failed++
  if (appof("37.48.253.193","192.168.7.105","udp","54419")!="Прочее · Нет DNS-имени") failed++
  if (appof("37.48.253.193","192.168.7.105","tcp","443")!="Прочее · Нет DNS-имени") failed++
  sp3["relay"]="tcp"; sdp["relay"]="54419"
  check_flow("relay","37.48.253.193","192.168.7.105","Ассистент",1)
  mapadd("37.48.253.193","GitHub","192.168.7.105")
  mapfinish()
  check_flow("relay","37.48.253.193","192.168.7.105","GitHub",0)
  if (appof("193.232.113.220", "192.168.7.214", "tcp", "54415") != "Ассистент") failed++
  if (appof("193.232.113.221", "192.168.7.214", "tcp", "54413") != "Ассистент") failed++
  if (appof("193.232.113.221", "192.168.7.214", "udp", "54413") != "Прочее · Нет DNS-имени") failed++
  if (appof("203.0.113.221", "192.168.7.214", "tcp", "54413") != "Прочее · Нет DNS-имени") failed++
  mapadd("193.232.113.221", "GitHub", "192.168.7.214")
  mapfinish()
  if (appof("193.232.113.221", "192.168.7.214", "tcp", "54413") != "GitHub") failed++
  if (appof("46.243.182.113", "192.168.7.214", "tcp", "80") != "Ассистент" || chosen != "ip") failed++
  if (appof("193.232.113.242", "192.168.7.214", "tcp", "54417") != "Ассистент") failed++
  if (appof("46.243.182.113", "192.168.7.214", "udp", "80") != "Прочее · Нет DNS-имени") failed++
  if (appof("46.243.182.113", "192.168.7.214", "tcp", "8080") != "Прочее · Нет DNS-имени") failed++
  if (appof("46.243.182.11", "192.168.7.214", "tcp", "80") != "Прочее · Нет DNS-имени") failed++
  if (appof("2001:0db8:20:0:0:0:0:1", "192.168.7.214", "udp", "123") != "Local") failed++
  if (appof("203.0.113.241", "192.168.7.214", "udp", "0") != "Прочее · Нет DNS-имени") failed++
  mapadd("46.243.182.113","Example","192.168.7.214")
  mapfinish()
  if (appof("46.243.182.113","192.168.7.214","tcp","80") != "Example" || !disagree) failed++
  # One CDN address shared by unrelated clients: separate only explicit evidence.
  mapadd("198.51.100.245","Кинопоиск","192.0.2.10","observer","graphql.kinopoisk.ru")
  mapadd("198.51.100.245","Яндекс Музыка","192.0.2.11","observer","music.yandex.ru")
  mapadd("198.51.100.245","Яндекс · стриминг","192.0.2.12","observer","edge.strm.yandex.net")
  mapadd("198.51.100.245","Кинопоиск","")
  mapadd("198.51.100.245","Яндекс · стриминг","")
  mapfinish()
  check("198.51.100.245","192.0.2.10","Кинопоиск")
  check("198.51.100.245","192.0.2.11","Яндекс Музыка")
  check("198.51.100.245","192.0.2.12","Яндекс · стриминг")
  check("198.51.100.245","192.0.2.13","Прочее · Общий IP (CDN)")
  mapadd("198.51.100.245","Яндекс Музыка","192.0.2.10","observer","music.yandex.ru")
  mapfinish()
  check("198.51.100.245","192.0.2.10","Прочее · Общий IP (CDN)")
  # Existing connections retain the original app label, not a retroactive split.
  sp3["old-yandex"]="tcp"; sdp["old-yandex"]="443"
  flowapp["old-yandex"]="Яндекс"; origin["old-yandex"]="dnsmasq"
  check_flow("old-yandex","198.51.100.245","192.0.2.12","Яндекс",0)
  check_flow("old-yandex","198.51.100.245","192.0.2.12","Яндекс · стриминг",1)
  if (failed) exit 1
}
AWK
echo 'TestApp||2001:db8:1:' > "$TMP/prefix"
echo 'Local|||2001:db8:20::1/udp/123 203.0.113.241/udp/0' >> "$TMP/prefix"
awk -v catalog="$ROOT/luci-app-nightfall-monitor/root/usr/share/nightfall/apps.list" -v prefixfile="$TMP/prefix" -f "$TMP/functions.awk"
echo "DNS Observer endpoint-scoped accounting tests: all passed."
