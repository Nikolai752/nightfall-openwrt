"""Strict, inert extraction of the stock Cudy client table.

Only normalized client rows leave this module. No URL fetching, logging, HTML
serialization or access to attributes containing client data is performed.
"""
import re
from html.parser import HTMLParser

MAX_HTML = 128 * 1024
MAX_ROWS = 128
MAX_FIELDS = 40
MAX_CELL = 512
MAX_SECONDS = 366 * 86400
MAX_NAME = 80
MAX_TABLES = 32
IPV4 = r"(?:[0-9]{1,3}\.){3}[0-9]{1,3}"
MAC = r"(?:[0-9a-f]{2}:){5}[0-9a-f]{2}|(?:[0-9a-f]{2}-){5}[0-9a-f]{2}"
MAC_RE = re.compile(r"(?:" + MAC + r")", re.I)
MAC_CELL = re.compile(rf"(?:({IPV4})\s+)?({MAC})", re.I)
IP_SUFFIX = re.compile(rf"(?:(.*?)\s+)?({IPV4})")
WIFI_SUFFIX = re.compile(r"(.*?)wi[\s\-‐‑–]?fi\s*(2[.,]4|5|6)\s*(?:ггц|ghz)", re.I)
BAND_ONLY = re.compile(r"(2[.,]4|5|6)\s*(?:ггц|ghz)", re.I)
SIGNAL = re.compile(r"([+\-−]?[0-9]{1,3})\s*(?:дбм|dbm)", re.I)
TIME = re.compile(r"(?:([0-9]{1,4})\s*(?:день|дня|дней|дн\.?|days?|d|天)\s*)?([0-9]{1,2}):([0-5][0-9]):([0-5][0-9])", re.I)
SPEED = re.compile(r"[0-9]{1,10}(?:[.,][0-9]{1,6})?\s*(?:[кмг]?бит\s*/\s*с|[kmg]?b(?:it)?\s*(?:p|/\s*)s|[千兆吉]?比特\s*/\s*秒)", re.I)
WIRED = re.compile(r"(?:ethernet|wired|lan|кабель|проводн(?:ой|ая|ое)|有线|以太网)", re.I)
WIRED_SUFFIX = re.compile(r"(.*?)(?:有线|以太网)")
EMPTY = re.compile(r"(?:[-–—]+|\*|n/a)", re.I)
INDEX = re.compile(r"[0-9]{1,4}")
CONTROL = re.compile(r"[\x00-\x1f\x7f-\x9f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]")
MARKUP = re.compile(r"""[<>&"'`]""")
HEADER_MAC = re.compile(r"(?<![A-Za-z0-9_])mac(?![A-Za-z0-9_])", re.I)
HEADER_IP = re.compile(r"(?<![A-Za-z0-9_])ip(?:v4)?(?![A-Za-z0-9_])", re.I)
HEADER_CLIENT = re.compile(r"(?:client|device|host|name|signal|duration|connection|speed|uptime|имя|назван|устройств|клиент|подключ|сигнал|скорост|врем|длител|客户端|设备|连接|信号|上线|时间|终端|速率|速度|持续)", re.I)
PLACEHOLDER = re.compile(
    r"(?:no (?:devices?|clients?|data|records?)(?: found| available)?|нет (?:данных|клиентов|устройств)|暂无(?:数据|设备|客户端)|无(?:数据|设备|客户端))", re.I
)


class TableError(ValueError):
    """Generic malformed/ambiguous response; never includes source content."""


def invalid():
    raise TableError("Invalid Cudy client table")


def normalized(s):
    return " ".join(CONTROL.sub(" ", s).split())


def name_value(s):
    n = normalized(MARKUP.sub("", normalized(s)))
    if len(n.encode("utf-16-le")) // 2 > MAX_NAME:
        invalid()
    return n


def mac_value(s):
    if not MAC_RE.fullmatch(s):
        invalid()
    m = s.replace("-", ":").upper()
    if int(m[:2], 16) & 1 or m == "00:00:00:00:00:00":
        invalid()
    return m


def ip_value(s):
    if not re.fullmatch(IPV4, s):
        invalid()
    parts = s.split(".")
    if any(int(p) > 255 or str(int(p)) != p for p in parts) or not 1 <= int(parts[0]) <= 223:
        invalid()
    return s


def band_value(s):
    return {"5": "5g", "6": "6g"}.get(s, "2g")


def single(values, default):
    if len(values) > 1:
        invalid()
    return next(iter(values), default)


def parse_row(fields):
    values = [v for field in fields if (v := normalized(field))]
    macs, ips, names, bands, signals, times = (set() for _ in range(6))
    wired, index, i = False, "", 0

    def name(s):
        if s and not EMPTY.fullmatch(s):
            names.add(name_value(s))

    for field in values:
        if i < 2 and INDEX.fullmatch(field):
            if index and field != index:
                invalid()
            index, i = field, i + 1
            continue
        i = MAX_FIELDS
        if EMPTY.fullmatch(field) or SPEED.fullmatch(field):
            continue
        if (m := MAC_CELL.fullmatch(field)):
            macs.add(mac_value(m[2]))
            if m[1]:
                ips.add(ip_value(m[1]))
        elif (m := WIFI_SUFFIX.fullmatch(field)):
            bands.add(band_value(m[2]))
            name(m[1])
        elif (m := BAND_ONLY.fullmatch(field)):
            bands.add(band_value(m[1]))
        elif WIRED.fullmatch(field):
            wired = True
        elif (m := WIRED_SUFFIX.fullmatch(field)):
            wired = True
            name(m[1])
        elif (m := IP_SUFFIX.fullmatch(field)):
            ips.add(ip_value(m[2]))
            name(m[1])
        elif (m := SIGNAL.fullmatch(field)):
            signal = int(m[1].replace("−", "-"))
            if not -127 <= signal <= -1:
                invalid()
            signals.add(signal)
        elif (m := TIME.fullmatch(field)):
            days, hours = int(m[1] or "0"), int(m[2])
            seconds = days * 86400 + hours * 3600 + int(m[3]) * 60 + int(m[4])
            if (hours > 23 and m[1] is not None) or seconds > MAX_SECONDS:
                invalid()
            times.add(seconds)
        else:
            name(field)

    mac, ip, band = single(macs, ""), single(ips, ""), single(bands, "")
    rssi, seconds = single(signals, None), single(times, None)
    if not mac or wired and band or len(values) < 3 or not (band or wired or rssi is not None or seconds is not None):
        invalid()
    return dict(mac=mac, ip=ip, name=single(names, ""), band=band,
                rssi=rssi if band else None, seconds=seconds)


def is_header(fields):
    s = " ".join(fields)
    return bool(HEADER_MAC.search(s) and HEADER_IP.search(s) and not MAC_RE.search(s))


def is_client_like(fields):
    values = [normalized(s) for s in fields]
    return (any(MAC_CELL.fullmatch(v) for v in values) and
            any(WIFI_SUFFIX.fullmatch(v) or BAND_ONLY.fullmatch(v) or
                WIRED.fullmatch(v) or WIRED_SUFFIX.fullmatch(v) or
                SIGNAL.fullmatch(v) or TIME.fullmatch(v) for v in values))


VOID = frozenset("area base br col embed hr img input link meta param source track wbr".split())
SKIP = frozenset("script style template svg object noscript select textarea button iframe".split())
BLOCK = frozenset(("div", "p", "br"))


class _TableParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.candidates = []
        self.table = self.row = self.cell = None
        self.depth = 0
        self.skip = []
        self.login = False
        self.loose = None
        self.cell_length = 0
        self.rows_seen = 0

    def _new_table(self):
        if len(self.candidates) >= MAX_TABLES:
            invalid()
        table = {"rows": [], "bad": False}
        self.candidates.append(table)
        return table

    def _add_text(self, text):
        if self.cell is not None and not self.skip and self.depth <= 1:
            self.cell_length += len(text)
            if self.cell_length > MAX_CELL:
                invalid()
            self.cell.append(text)

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID:
            self.handle_endtag(tag)

    def handle_starttag(self, tag, attrs):
        # Do not read value/title/alt/data attributes, even in visible cells.
        # Only the presence of a password field is relevant to authentication.
        if tag == "input" and any(k == "type" and (v or "").lower() == "password" for k, v in attrs):
            self.login = True
        if self.skip:
            if tag not in VOID:
                if len(self.skip) >= 64:
                    invalid()
                self.skip.append(tag)
            return
        if tag in SKIP or (tag not in ("tr", "td", "th", "table", "tbody", "thead", "tfoot") and
                          any(k == "hidden" or k == "aria-hidden" and v == "true" for k, v in attrs)):
            if tag not in VOID:
                self.skip.append(tag)
            return
        if tag == "table":
            if self.depth:
                self.table["bad"] = True
            else:
                if self.row is not None:
                    invalid()
                self.loose = None
                self.table = self._new_table()
            self.depth += 1
            return
        if self.depth > 1:
            return
        if tag == "tr":
            if self.row is not None:
                invalid()
            if not self.depth:
                if self.loose is None:
                    self.loose = self._new_table()
                self.table = self.loose
            self.rows_seen += 1
            if self.rows_seen > MAX_ROWS + 1:
                invalid()
            self.row = []
        elif tag in ("td", "th"):
            if self.row is None or self.cell is not None or len(self.row) >= MAX_FIELDS:
                invalid()
            self.cell, self.cell_length = [], 0
        elif tag in BLOCK:
            self._add_text(" ")

    def handle_endtag(self, tag):
        if self.skip:
            if self.skip[-1] == tag:
                self.skip.pop()
            return
        if tag == "table":
            if self.depth <= 0:
                invalid()
            self.depth -= 1
            if not self.depth:
                if self.row is not None or self.cell is not None:
                    invalid()
                self.table = None
            return
        if self.depth > 1:
            return
        if tag in ("td", "th"):
            if self.cell is None or self.row is None:
                invalid()
            self.row.append("".join(self.cell))
            self.cell = None
        elif tag == "tr":
            if self.row is None or self.cell is not None or self.table is None:
                invalid()
            self.table["rows"].append(self.row)
            self.row = None
        elif tag in BLOCK:
            self._add_text(" ")

    def handle_data(self, data):
        self._add_text(data)


def parse_table(html: str) -> list[dict]:
    """Return canonical client dicts, or [] only for an identified empty table.

    The response can be a table, loose <tr> fragment, or a full template. A
    unique candidate is required; unrelated tables and non-table content are
    never used as client records. Fail closed on login/malformed responses.
    """
    if not isinstance(html, str):
        invalid()
    try:
        # UTF-8 bytes, not Python codepoints; surrogate input is malformed.
        if not html or len(html) > MAX_HTML or len(html.encode("utf-8")) > MAX_HTML:
            invalid()
        parser = _TableParser()
        parser.feed(html)
        parser.close()
        if parser.login or parser.depth or parser.row is not None or parser.cell is not None or parser.skip:
            invalid()

        candidates = []
        for table in parser.candidates:
            rows = table["rows"]
            header = any(is_header(row) and HEADER_CLIENT.search(' '.join(row)) for row in rows)
            plausible = header or any(is_client_like(row) for row in rows)
            if not plausible:
                continue
            if table["bad"]:
                invalid()
            clients, ips = {}, {}
            count = 0
            for row in rows:
                text = normalized(" ".join(row))
                if not text or is_header(row) or (header and PLACEHOLDER.fullmatch(text)):
                    continue
                count += 1
                if count > MAX_ROWS:
                    invalid()
                client = parse_row(row)
                mac, ip = client["mac"], client["ip"]
                if mac in clients and clients[mac] != client:
                    invalid()
                if ip and ip in ips and ips[ip] != mac:
                    invalid()
                clients[mac] = client
                if ip:
                    ips[ip] = mac
            if not clients and not header:
                invalid()
            if len(clients) > MAX_ROWS:
                invalid()
            candidates.append(list(clients.values()))
        if len(candidates) != 1:
            invalid()
        return candidates[0]
    except (UnicodeError, RecursionError, OverflowError):
        invalid()
