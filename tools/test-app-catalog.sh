#!/bin/sh
# Regression checks for the built-in application domain catalog (including newly added retail and CDN mappings).
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
RULES="$ROOT/luci-app-nightfall-monitor/root/usr/share/nightfall/apps.list"
YOUTUBE_FIXTURE="$ROOT/tools/fixtures/youtube-domains.txt"
[ -r "$RULES" ] || { echo "Missing app catalog: $RULES" >&2; exit 1; }
[ -r "$YOUTUBE_FIXTURE" ] || { echo "Missing YouTube domain fixture: $YOUTUBE_FIXTURE" >&2; exit 1; }
awk -v rules="$RULES" -v fixture="$YOUTUBE_FIXTURE" '
function load(f, line, a, d, n, i) {
  while ((getline line < f) > 0) {
    if (line ~ /^#/ || line == "") continue
    n = split(line, a, "|")
    if (n < 2 || a[1] == "") { print "FAIL: malformed rule: " line > "/dev/stderr"; failed++; continue }
    split(a[2], d, " ")
    for (i in d) if (d[i] != "") {
      key = tolower(d[i])
      if (key in owner && owner[key] != a[1]) { print "FAIL: duplicate domain " key ": " owner[key] " / " a[1]; failed++ }
      owner[key] = a[1]
      if (index(d[i], "*")) { nglob++; gpat[nglob] = d[i]; gapp[nglob] = a[1] }
      else if (!(d[i] in dom)) dom[d[i]] = a[1]
    }
  }
  close(f)
}
function globmatch(s, p, si, pi, star, mark, c) {
  si = 1; pi = 1; star = 0; mark = 0
  while (si <= length(s)) {
    c = substr(p, pi, 1)
    if (pi <= length(p) && c == substr(s, si, 1)) { si++; pi++ }
    else if (pi <= length(p) && c == "*") { star = pi; mark = si; pi++ }
    else if (star) { pi = star + 1; si = ++mark }
    else return 0
  }
  while (substr(p, pi, 1) == "*") pi++
  return pi > length(p)
}
function cls(n, p, i, dot) {
  n = tolower(n); sub(/\.$/, "", n)
  if (n in dom) return dom[n]
  # Specific wildcard service hosts beat parent domains.
  for (i = 1; i <= nglob; i++) if (globmatch(n, gpat[i])) return gapp[i]
  p = n
  while (1) { dot = index(p, "."); if (!dot) break; p = substr(p, dot + 1); if (p in dom) return dom[p] }
  return ""
}
function check(host, want, got) { got = cls(host); if (got != want) { printf "FAIL: %s -> <%s>, expected <%s>\n", host, got, want > "/dev/stderr"; failed++ } else printf "OK: %s -> %s\n", host, got }
BEGIN {
  load(rules)
  check("www.youtube.com", "YouTube")
  check("www.youtube.com", "YouTube")
  check("rr1---sn.googlevideo.com", "YouTube")
  check("notyoutube.com", "")
  check("googlevideo.com.evil", "")
  check("youtube.com.evil", "")
  check("mail.google.com", "Google")
  check("lh3.googleusercontent.com", "Google")
  check("yt3.googleusercontent.com", "YouTube")
  check("yt3.ggpht.com", "YouTube")
  check("geo0.ggpht.com", "Google")
  check("i.ytimg.com", "YouTube")
  check("i9.ytimg.com", "YouTube")
  check("manifest.googlevideo.com", "YouTube")
  check("signaler-pa.youtube.com", "YouTube")
  check("yting.com", "YouTube")
  check("mail.googleusercontent.com", "Google")
  check("youtube.googleapis.com", "YouTube")
  check("youtubeembeddedplayer.googleapis.com", "YouTube")
  check("jnn-pa.googleapis.com", "YouTube")
  check("wide-youtube.l.google.com", "YouTube")
  check("yt-video-upload.l.google.com", "YouTube")
  check("video.rutube.ru", "RuTube")
  check("graphql.kinopoisk.ru", "Кинопоиск")
  check("hd.kinopoisk.ru", "Кинопоиск")
  check("music.yandex.ru", "Яндекс Музыка")
  check("api.music.yandex.ru", "Яндекс Музыка")
  check("edge-01.strm.yandex.net", "Яндекс · стриминг")
  check("strm.yandex.ru", "Яндекс · стриминг")
  check("cdn.strm.yandex.net", "Яндекс · стриминг")
  check("tracking.ott.yandex.net", "Яндекс")
  check("uniproxy.alice.yandex.net", "Яндекс")
  check("yastatic.net", "Яндекс")
  check("kinopoisk.ru.example", "")
  check("music.yandex.ru.example", "")
  check("strm.yandex.net.example", "")
  check("cdn.rtbcdn.ru", "")
  check("tv.tvip-media.net", "TVIP · Телевидение")
  check("tv.tvip-media.net.example", "")
  check("xn--80akicokc0aablc.xn--p1ai", "Ассистент")
  check("relay.net.anydesk.com", "AnyDesk")
  check("rs.rustdesk.com", "RustDesk")
  check("master.teamviewer.com", "TeamViewer")
  check("api.splashtop.com", "Splashtop")
  check("remotedesktop.google.com", "Chrome Remote Desktop")
  check("stream.vkuserlive.net", "VK Видео")
  check("video.vkvideo.ru", "VK Видео")
  check("st-ok.cdn-vk.ru", "ВКонтакте")
  check("api.vkontakte.ru", "ВКонтакте")
  check("i.okcdn.ru", "Одноклассники")
  check("calls.okcdn.ru", "MAX")
  check("videowebrtc.okcdn.ru", "MAX")
  check("videostun17.okcdn.ru", "MAX")
  check("maxvd512.okcdn.ru", "MAX")
  check("vkvd419.okcdn.ru", "VK Видео")
  check("st.okcdn.ru", "Одноклассники")
  check("api.okcdn.ru", "Одноклассники")
  check("call123-abc.vkuser.net", "MAX")
  check("max1-11.vkuser.net", "MAX")
  check("vk1-7.vkuser.net", "ВКонтакте")
  check("ok1-4.vkuser.net", "Одноклассники")
  check("ok.ru", "Одноклассники")
  check("oaistatic.com", "OpenAI")
  check("cdn.oaistatic.com", "OpenAI")
  check("oaiusercontent.com", "OpenAI")
  check("files.oaiusercontent.com", "OpenAI")
  check("vkuserphoto.ru", "ВКонтакте")
  check("vkuser.net", "")
  check("cdn.wbbasket.ru", "Wildberries")
  check("pay.paywb.com", "Wildberries")
  check("cdn.aaplimg.com", "Apple")
  check("api-vs.push-apple.com.akadns.net", "Apple")
  check("usbos2.icloud-content.com", "Apple")
  check("api.apple-cloudkit.com", "Apple")
  check("login.microsoftonline.com", "Microsoft")
  check("res.cdn.office.net", "Microsoft")
  check("aloha46.viber.com", "Viber")
  check("us.appbackupapi.micloud.xiaomi.net", "Xiaomi")
  check("grs.dbankcloud.com", "Huawei")
  check("play.googleapis.com", "Google Play")
  check("meet.google.com", "Google Meet")
  check("drive.google.com", "Google Drive")
  check("mesu.g.aaplimg.com", "Apple")
  check("home.imgsmail.ru", "Mail.ru")
  check("assets.datacloudmail.ru", "Mail.ru")
  check("static.dzeninfra.ru", "Дзен")
  check("cdn.vkuservideo.net", "VK Видео")
  check("api.oneme.ru", "MAX")
  check("static.windows.net", "Microsoft")
  check("photo.vkuserphoto.ru", "ВКонтакте")
  check("cdn.okcdn.ru", "Одноклассники")
  check("api.odnoklassniki.ru", "Одноклассники")
  check("assets.playrix.com", "Playrix")
  check("edge.skype.com", "Skype")
  check("api.max.ru", "MAX")
  check("majestic-files.com", "Majestic RolePlay")
  check("cdn.majestic-files.net", "Majestic RolePlay")
  check("sentry-majestic.com", "Majestic RolePlay")
  check("events.sentry-majestic.com", "Majestic RolePlay")
  check("majestic-files.net.evil", "")
  check("sentry-majestic.com.example.org", "")
  check("static.wb.ru", "Wildberries")
  check("api.wibes.ru", "Wibes")
  check("cdn.ozon.ru", "Ozon")
  check("magnit.ru", "Магнит")
  check("app.magnit.ru", "Магнит")
  check("5ka.ru", "X5")
  check("shop.5ka.ru", "X5")
  check("api.5ka.ru", "X5")
  check("x5.ru", "X5")
  check("api.x5.ru", "X5")
  check("x5club.ru", "X5")
  check("club.x5club.ru", "X5")
  check("x5media.ru", "X5")
  check("media.x5media.ru", "X5")
  check("fix-price.com", "Fix Price")
  check("app.fix-price.com", "Fix Price")
  check("vkuser.net", "")
  check("cdn77.org", "")
  check("ecdnx.com", "")
  check("githubusercontent.com", "GitHub")
  check("drive.google.com", "Google Drive")
  check("photos.google.com", "Google Photos")
  check("p123-icloud.com", "")
  check("api.icloud.com", "Apple")
  check("api.oneme.ru", "MAX")
  check("static.wildberries.ru", "Wildberries")
  check("m.avito.ru", "Avito")
  check("dzen.ru", "Дзен")
  check("app.rustore.ru", "RuStore")
  check("api.tbank.ru", "Т-Банк")
  check("download.kaspersky.com", "Kaspersky")
  check("githubassets.com", "GitHub")
  check("unmapped.cdn77.org", "")
  while ((getline host < fixture) > 0) {
    expected = (host == "lh3.googleusercontent.com") ? "Google" : "YouTube"
    check(host, expected)
    check("probe." host, expected)
  }
  close(fixture)
  if (failed) exit 1
}'
echo "Application catalog tests: all passed."
