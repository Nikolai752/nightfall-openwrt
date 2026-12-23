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
# Legacy extender interface labels are separate from the hostname.
BAND_PREFIX_WIFI = re.compile(r"(2[.,]4|5|6)\s*(?:g|ghz|ггц)\s*wi[\s\-‐‑–]?fi", re.I)
SIGNAL = re.compile(r"([+\-−]?[0-9]{1,3})\s*(?:дбм|dbm)", re.I)
TIME = re.compile(r"(?:([0-9]{1,4})\s*(?:день|дня|дней|дн\.?|days?|d|天)\s*)?([0-9]{1,2}):([0-5][0-9]):([0-5][0-9])", re.I)
SPEED = re.compile(r"[0-9]{1,10}(?:[.,][0-9]{1,6})?\s*(?:[кмг]?бит\s*/\s*с|[kmg]?b(?:it)?\s*(?:p|/\s*)s|[千兆吉]?比特\s*/\s*秒)", re.I)
SPEED_PAIR = re.compile(rf"(?:up(?:\s*:\s*|\s+))?{SPEED.pattern}\s+(?:down(?:\s*:\s*|\s+))?{SPEED.pattern}", re.I)
WIRED = re.compile(r"(?:ethernet|wired|lan|кабель|проводн(?:ой|ая|ое)|有线|以太网)", re.I)
WIRED_SUFFIX = re.compile(r"(.*?)(?:有线|以太网)")
EMPTY = re.compile(r"(?:[-–—]+|\*|n/a)", re.I)
INDEX = re.compile(r"[0-9]{1,4}")
CONTROL = re.compile(r"[\x00-\x1f\x7f-\x9f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]")
MARKUP = re.compile(r"""[<>&"'`]""")
HEADER_MAC = re.compile(r"(?<![A-Za-z0-9_])mac(?![A-Za-z0-9_])", re.I)
HEADER_IP = re.compile(r"(?<![A-Za-z0-9_])ip(?:v4)?(?![A-Za-z0-9_])", re.I)
HEADER_CLIENT = re.compile(r"(?:client|device|host|name|signal|duration|connection|speed|uptime|имя|назван|устройств|клиент|подключ|сигнал|скорост|врем|длител|客户端|设备|连接|信号|上线|时间|终端|速率|速度|持续)", re.I)
ACTION_HEADER = re.compile(r"(?:action(?:s)?|operation(?:s)?|действи(?:е|я)|操作)", re.I)
ICON_STATUS = re.compile(r"(?:station|sta|станция|站点|终端|online|offline|в сети|не в сети|在线|离线)", re.I)
HOST_HEADER = re.compile(r"(?:host\s*name|device\s*name|имя\s+хоста|имя\s+устройства|主机名|设备名(?:称)?)", re.I)
SPEED_HEADER = re.compile(r"(?:speed|скорость|速率|速度)", re.I)
RATE_HEADER = re.compile(r"(?<![A-Za-z0-9_])rate(?![A-Za-z0-9_])", re.I)
TIME_HEADER = re.compile(r"(?<![A-Za-z0-9_])time(?![A-Za-z0-9_])", re.I)
SIGNAL_HEADER = re.compile(r"(?:signal|сигнал|信号)", re.I)
DURATION_HEADER = re.compile(r"(?:duration|online\s*time|uptime|продолжительность|время\s+подключения|连接时长|在线时长|在线时间)", re.I)
PLACEHOLDER = re.compile(
    r"(?:no (?:devices?|clients?|data|records?)(?: found| available)?|нет (?:данных|клиентов|устройств)|暂无(?:数据|设备|客户端)|无(?:数据|设备|客户端))", re.I
)


class TableError(ValueError):
    """Generic malformed/ambiguous response; never includes source content."""

    def __init__(self, reason="table_shape"):
        self.reason = reason if reason in (
            "table_size", "table_shape", "row_format", "identity_conflict", "empty_response"
        ) else "table_shape"
        super().__init__("Invalid Cudy client table")


def invalid(reason="table_shape"):
    raise TableError(reason)


def normalized(s):
    return " ".join(CONTROL.sub(" ", s).split())


def name_value(s):
    n = normalized(MARKUP.sub("", normalized(s)))
    if len(n.encode("utf-16-le")) // 2 > MAX_NAME:
        invalid("row_format")
    return n


def mac_value(s):
    if not MAC_RE.fullmatch(s):
        invalid("row_format")
    m = s.replace("-", ":").upper()
    if int(m[:2], 16) & 1 or m == "00:00:00:00:00:00":
        invalid("row_format")
    return m


def ip_value(s):
    if not re.fullmatch(IPV4, s):
        invalid("row_format")
    parts = s.split(".")
    if any(int(p) > 255 or str(int(p)) != p for p in parts) or not 1 <= int(parts[0]) <= 223:
        invalid("row_format")
    return s


def band_value(s):
    return {"5": "5g", "6": "6g"}.get(s, "2g")


def single(values, default):
    if len(values) > 1:
        invalid("identity_conflict")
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
                invalid("identity_conflict")
            index, i = field, i + 1
            continue
        i = MAX_FIELDS
        if EMPTY.fullmatch(field) or SPEED.fullmatch(field) or SPEED_PAIR.fullmatch(field):
            continue
        if (m := MAC_CELL.fullmatch(field)):
            macs.add(mac_value(m[2]))
            if m[1]:
                ips.add(ip_value(m[1]))
        elif (m := WIFI_SUFFIX.fullmatch(field)):
            bands.add(band_value(m[2]))
            name(m[1])
        elif (m := BAND_ONLY.fullmatch(field) or BAND_PREFIX_WIFI.fullmatch(field)):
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
                invalid("row_format")
            signals.add(signal)
        elif (m := TIME.fullmatch(field)):
            days, hours = int(m[1] or "0"), int(m[2])
            seconds = days * 86400 + hours * 3600 + int(m[3]) * 60 + int(m[4])
            if (hours > 23 and m[1] is not None) or seconds > MAX_SECONDS:
                invalid("row_format")
            times.add(seconds)
        else:
            name(field)

    mac, ip, band = single(macs, ""), single(ips, ""), single(bands, "")
    rssi, seconds = single(signals, None), single(times, None)
    if not mac or wired and band or len(values) < 3 or not (band or wired or rssi is not None or seconds is not None):
        invalid("row_format")
    return dict(mac=mac, ip=ip, name=single(names, ""), band=band,
                rssi=rssi if band else None, seconds=seconds)


def is_header(fields):
    s = " ".join(fields)
    return bool(HEADER_MAC.search(s) and HEADER_IP.search(s) and not MAC_RE.search(s))


def stock_header(cells):
    """Recognize the independently observed nine-column stock RE3000 layout."""
    if len(cells) != 9:
        return False
    def text(index):
        return " ".join(cells[index])
    return (HOST_HEADER.search(text(1)) and HOST_HEADER.search(text(2))
            and not cells[3] and HEADER_IP.search(text(4)) and HEADER_MAC.search(text(4))
            and (SPEED_HEADER.search(text(5)) or RATE_HEADER.search(text(5)) and TIME_HEADER.search(text(5)))
            and SIGNAL_HEADER.search(text(6))
            and DURATION_HEADER.search(text(7)) and cells[8]
            and all(ACTION_HEADER.fullmatch(v) for v in cells[8]))


# Match complete address tokens even if inline presentation tags introduced
# whitespace around their separators. Any unmatched token in IP/MAC is an
# error; host/IP display cannot hide a second, partially split address.
IP_TOKEN = re.compile(r"(?<![0-9.])(?:[0-9]{1,10}\s*\.\s*){3}[0-9]{1,10}(?![0-9.])")
MAC_TOKEN = re.compile(r"(?:[0-9a-f]{2}\s*:\s*){5}[0-9a-f]{2}|(?:[0-9a-f]{2}\s*-\s*){5}[0-9a-f]{2}", re.I)
ADDRESS_TOKEN = re.compile(rf"(?:{MAC_TOKEN.pattern})|(?:{IP_TOKEN.pattern})", re.I)
IP_FRAGMENT = re.compile(r"[0-9]+\s*\.\s*[0-9]+\s*\.")
WIFI_MARKER = re.compile(r"wi[\s\-‐‑–]?fi\s*(2[.,]4|5|6)\s*(?:ггц|ghz)", re.I)
EN_LINKED_BAND = re.compile(r"(?:wireless|wlan)\s*(2[.,]4|5|6)\s*(?:ghz|ггц)|(?:wi[\s\-‐‑–]?fi)\s*(2[.,]4|5|6)\s*(?:ghz|ггц)", re.I)


def compact(s):
    return re.sub(r"\s+", "", s)


def display_name(values, s):
    s = normalized(s)
    if s and not EMPTY.fullmatch(s):
        try:
            values.add(name_value(s))
        except TableError:
            # An invalid/overlong display-only label cannot become identity.
            values.add("")


def stock_identity(cells):
    macs, ips = set(), set()
    for v in cells:
        if EMPTY.fullmatch(v):
            continue
        pos = 0
        for match in ADDRESS_TOKEN.finditer(v):
            if v[pos:match.start()].strip():
                invalid("row_format")
            token = compact(match[0])
            if MAC_RE.fullmatch(token):
                macs.add(mac_value(token))
            else:
                ips.add(ip_value(token))
            pos = match.end()
        if not pos or v[pos:].strip():
            invalid("row_format")
    mac = single(macs, "")
    if not mac:
        invalid("row_format")
    return mac, ips


def parse_stock_row(cells):
    """Typed parsing of the verified stock layout, without generic field inference."""
    if len(cells) != 9 or not cells[0] or not all(INDEX.fullmatch(v) for v in cells[0]):
        invalid("row_format")
    single(set(cells[0]), "")
    if any(not (EMPTY.fullmatch(v) or ICON_STATUS.fullmatch(v)) for v in cells[3]):
        invalid("row_format")

    mac, primary_ips = stock_identity(cells[4])
    primary_ip = single(primary_ips, "")
    display_ips = set()
    names, bands, signals, times = set(), set(), set(), set()
    untyped_names, display_names, paired_names = set(), set(), set()
    wired = False
    for v in cells[1]:
        if EMPTY.fullmatch(v):
            continue
        if WIRED.fullmatch(v):
            wired = True
        elif (m := WIRED_SUFFIX.fullmatch(v)):
            wired = True
            display_name(names, m[1])
        elif (m := BAND_ONLY.fullmatch(v) or BAND_PREFIX_WIFI.fullmatch(v)):
            bands.add(band_value(m[1]))
        else:
            pos = 0
            for m in WIFI_MARKER.finditer(v):
                display_name(names, v[pos:m.start()])
                bands.add(band_value(m[1]))
                pos = m.end()
            display_name(names if pos else untyped_names, v[pos:])
    # Two consecutive mobile NAME + IP presentations may live in the same
    # paragraph. Split every occurrence, compare all address tokens, and only
    # treat the leftover text as a non-authoritative display label.
    for v in cells[2]:
        if EMPTY.fullmatch(v):
            continue
        pos = 0
        for m in IP_TOKEN.finditer(v):
            rest = v[pos:m.start()]
            if IP_FRAGMENT.search(rest) or MAC_TOKEN.search(rest):
                invalid("row_format")
            token = compact(m[0])
            address = ip_value(token)
            # If whitespace split an octet itself (not merely its separator),
            # the visible token may look like a different, valid address.
            # Do not silently accept the tail/prefix of a split octet.
            first, _, _, last = address.split(".")
            before = re.search(r"(?:^|\s)([0-9]{1,3})\s+$", rest)
            after = re.match(r"\s+([0-9]{1,3})(?:\s|$)", v[m.end():])
            if (before and len(before[1] + first) <= 3 and int(before[1] + first) <= 255
                    or after and len(last + after[1]) <= 3 and int(last + after[1]) <= 255):
                invalid("row_format")
            display_name(display_names, rest)
            if primary_ip and address == primary_ip:
                display_name(paired_names, rest)
            display_ips.add(address)
            pos = m.end()
        rest = v[pos:]
        if IP_FRAGMENT.search(rest) or MAC_TOKEN.search(rest):
            invalid("row_format")
        display_name(display_names, rest)
    display_ip = single(display_ips, "")
    if primary_ip and display_ip and primary_ip != display_ip:
        invalid("identity_conflict")
    # The display column may corroborate, never invent the primary address.
    ip = primary_ip
    # Prefer the unique display hostname adjacent to a corroborated IPv4.
    # An unrecognized interface decoration in column 1 cannot erase it.
    # Explicit, contradictory known labels still make the display ambiguous.
    paired = next(iter(paired_names)) if len(paired_names) == 1 else ""
    if paired and display_names == {paired}:
        for label in untyped_names:
            # Only a recognized explicit frequency label attached to the
            # same corroborated hostname can normalize these English forms.
            if label.startswith(paired):
                suffix = label[len(paired):].strip()
                m = BAND_PREFIX_WIFI.fullmatch(suffix) or EN_LINKED_BAND.fullmatch(suffix)
                if m:
                    bands.add(band_value(next(g for g in m.groups() if g)))
        display = paired if not names or names == {paired} else ""
    else:
        all_names = names | untyped_names | display_names
        display = next(iter(all_names)) if len(all_names) == 1 else ""
    band = single(bands, "")
    if wired and band:
        invalid("row_format")

    if any(not (EMPTY.fullmatch(v) or SPEED.fullmatch(v) or SPEED_PAIR.fullmatch(v)) for v in cells[5]):
        invalid("row_format")
    for v in cells[6]:
        if EMPTY.fullmatch(v):
            continue
        m = SIGNAL.fullmatch(v)
        if not m:
            invalid("row_format")
        signal = int(m[1].replace("−", "-"))
        if not -127 <= signal <= -1:
            invalid("row_format")
        signals.add(signal)
    for v in cells[7]:
        if EMPTY.fullmatch(v):
            continue
        m = TIME.fullmatch(v)
        if not m:
            invalid("row_format")
        days, hours = int(m[1] or "0"), int(m[2])
        seconds = days * 86400 + hours * 3600 + int(m[3]) * 60 + int(m[4])
        if (hours > 23 and m[1] is not None) or seconds > MAX_SECONDS:
            invalid("row_format")
        times.add(seconds)
    if not (band or wired or signals or times):
        invalid("row_format")
    # Display name and measurements are not identity. When alternates
    # disagree, omit the display value rather than picking a first/last item.
    return dict(mac=mac, ip=ip, name=display,
                band=band, rssi=next(iter(signals)) if band and len(signals) == 1 else None,
                seconds=next(iter(times)) if len(times) == 1 else None)


def is_client_like(fields):
    values = [normalized(s) for s in fields]
    return (any(MAC_CELL.fullmatch(v) for v in values) and
            any(WIFI_SUFFIX.fullmatch(v) or BAND_ONLY.fullmatch(v) or BAND_PREFIX_WIFI.fullmatch(v) or
                WIRED.fullmatch(v) or WIRED_SUFFIX.fullmatch(v) or
                SIGNAL.fullmatch(v) or TIME.fullmatch(v) for v in values))


VOID = frozenset("area base br col embed hr img input link meta param source track wbr".split())
SKIP = frozenset("script style template svg object noscript select textarea button iframe".split())
BLOCK = frozenset(("div", "p", "br", "span"))
RESPONSIVE_TAGS = frozenset(("div", "p", "span"))
RESPONSIVE_CLASSES = frozenset(("visible-xs", "hidden-xs", "visible-xs-block", "visible-xs-inline", "visible-xs-inline-block"))


class _TableParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.candidates = []
        self.table = self.row = self.cell = None
        self.depth = 0
        self.skip = []
        self.skip_dialog = False
        self.login = False
        self.any_password = False
        self.native_login = False
        self.password_in_table = False
        self.loose = None
        self.cell_length = 0
        self.cell_count = 0
        self.variants = []
        self.frames = []
        self.cell_tags = []
        self.rows_seen = 0

    def _new_table(self, explicit=True):
        if len(self.candidates) >= MAX_TABLES:
            invalid("table_size")
        table = {"rows": [], "bad": False, "explicit": explicit, "action_password_rows": set(), "icon_form_rows": set()}
        self.candidates.append(table)
        return table

    def _add_text(self, text):
        if self.cell is not None and not self.skip and self.depth <= 1:
            self.cell_length += len(text)
            if self.cell_length > MAX_CELL:
                invalid("table_size")
            (self.frames[-1][1] if self.frames else self.cell).append(text)

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID:
            self.handle_endtag(tag)

    def handle_starttag(self, tag, attrs):
        # Only the presence of a password input is relevant to authentication.
        # A stock client page may include a non-table modal editor. Skip its
        # complete subtree, never reading any input values, even in attributes.
        # A stock icon/status cell is display-only, never a form editor.
        if (tag in ("form", "input", "select", "textarea", "button") and self.depth == 1
                and self.table is not None and self.row is not None and self.cell is not None and self.cell_count == 4):
            self.table["icon_form_rows"].add(len(self.table["rows"]))
        if tag == "input":
            # Never collect the name or value. Check only the known native login
            # field names as fixed booleans, even inside a modal.
            if any(k == "name" and (v or "").lower() in ("luci_password", "luci_username") for k, v in attrs):
                self.native_login = True
            if any(k == "type" and (v or "").lower() == "password" for k, v in attrs):
                self.any_password = True
                if not self.skip_dialog:
                    self.login = True
                    if self.depth or self.row is not None:
                        if self.depth == 1 and self.table is not None and self.row is not None and self.cell is not None and self.cell_count == 9:
                            # Possible stock action editor, not evidence that
                            # this is a client table. Validate its header/row
                            # position only after the table is complete.
                            self.table["action_password_rows"].add(len(self.table["rows"]))
                        else:
                            self.password_in_table = True
        if self.skip:
            if tag not in VOID:
                if len(self.skip) >= 64:
                    invalid("table_size")
                self.skip.append(tag)
            return
        if not self.depth and self.row is None and (tag == "dialog" or tag == "div" and any(
                k == "class" and {"modal", "modal-dialog"}.intersection((v or "").split()) for k, v in attrs)):
            self.skip_dialog = True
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
                    self.loose = self._new_table(explicit=False)
                self.table = self.loose
            self.rows_seen += 1
            if self.rows_seen > MAX_ROWS + 1:
                invalid("table_size")
            self.row = []
            self.cell_count = 0
        elif tag in ("td", "th"):
            if self.row is None or self.cell is not None:
                invalid()
            if self.cell_count >= MAX_FIELDS:
                invalid("table_size")
            self.cell, self.cell_length = [], 0
            self.cell_count += 1
            self.variants, self.frames, self.cell_tags = [], [], []
        elif self.cell is not None and tag not in VOID:
            if len(self.cell_tags) >= 24:
                invalid("table_size")
            direct_div = tag == "div" and not self.cell_tags
            responsive = tag in RESPONSIVE_TAGS and any(
                k == "class" and RESPONSIVE_CLASSES.intersection((v or "").split()) for k, v in attrs)
            self.cell_tags.append(tag)
            if direct_div or responsive:
                # The stock 2.5.33 TD has two direct DIVs. Each may contain
                # nested mobile/desktop copies. Never concatenate alternatives;
                # preserve distinct structural fields for conflict validation.
                if len(self.variants) + len(self.frames) >= 8:
                    invalid("table_size")
                self.frames.append((len(self.cell_tags), []))
            elif tag in BLOCK:
                self._add_text(" ")
        elif tag in BLOCK:
            self._add_text(" ")

    def handle_endtag(self, tag):
        if self.skip:
            if self.skip[-1] == tag:
                self.skip.pop()
                if not self.skip:
                    self.skip_dialog = False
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
        if self.cell is not None and tag not in ("td", "th", "tr"):
            if tag in VOID:
                return
            if not self.cell_tags or self.cell_tags[-1] != tag:
                invalid()
            if self.frames and self.frames[-1][0] == len(self.cell_tags):
                self.variants.append("".join(self.frames.pop()[1]))
            elif tag in BLOCK:
                self._add_text(" ")
            self.cell_tags.pop()
            return
        if tag in ("td", "th"):
            if self.cell is None or self.row is None or self.cell_tags or self.frames:
                invalid()
            # Keep responsive renderings separate and de-duplicate exact copies.
            # Non-identical copies still reach the row validator, which rejects
            # conflicting normalized identities, names, bands and measurements.
            chunks = list(dict.fromkeys(normalized(s) for s in ["".join(self.cell)] + self.variants if normalized(s)))
            if sum(map(len, self.row)) + len(chunks) > MAX_FIELDS:
                invalid("table_size")
            self.row.append(chunks)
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
        if not html:
            invalid("empty_response")
        if len(html) > MAX_HTML or len(html.encode("utf-8")) > MAX_HTML:
            invalid("table_size")
        parser = _TableParser()
        parser.feed(html)
        parser.close()
        if parser.native_login or parser.password_in_table or parser.depth or parser.row is not None or parser.cell is not None or parser.skip:
            invalid()

        candidates = []
        for table in parser.candidates:
            physical_rows = table["rows"]
            rows = [[field for cell in row for field in cell] for row in physical_rows]
            headers = [i for i, row in enumerate(rows)
                       if is_header(row) and HEADER_CLIENT.search(" ".join(row))]
            header = bool(headers)
            stock = any(stock_header(physical_rows[h]) for h in headers)
            plausible = header or any(is_client_like(row) for row in rows)
            if table["action_password_rows"] and (not table["explicit"] or not stock or
                    any(i in headers or i >= len(rows) or not any(rows[i])
                        for i in table["action_password_rows"])):
                invalid()
            if not plausible:
                continue
            if table["bad"]:
                invalid()
            # An explicitly labelled final action column contains controls,
            # not a client name. Require matching physical column counts; a
            # structural mismatch must never silently discard the final field.
            action_shapes = set()
            for h in headers:
                cells = physical_rows[h]
                action_cols = [i for i, cell in enumerate(cells)
                               if cell and all(ACTION_HEADER.fullmatch(v) for v in cell)]
                if action_cols:
                    if action_cols != [len(cells) - 1]:
                        invalid()
                    action_shapes.add(len(cells))
            if len(action_shapes) > 1:
                invalid()
            action_width = next(iter(action_shapes), None)
            clients, ips = {}, {}
            count = 0
            for row_index, row in enumerate(rows):
                text = normalized(" ".join(row))
                if not text or is_header(row) or (header and PLACEHOLDER.fullmatch(text)):
                    if row_index in table["action_password_rows"]:
                        invalid()
                    continue
                if action_width is not None:
                    cells = physical_rows[row_index]
                    if len(cells) != action_width:
                        invalid()
                    action = cells[-1]
                    # If the purported action column actually contains client
                    # address, band or measurements, the schema is ambiguous.
                    if any(MAC_RE.search(v) or re.search(IPV4, v) or WIFI_SUFFIX.fullmatch(v)
                           or BAND_ONLY.fullmatch(v) or BAND_PREFIX_WIFI.fullmatch(v)
                           or SIGNAL.fullmatch(v) or TIME.fullmatch(v) for v in action):
                        invalid("row_format")
                    row = [field for cell in cells[:-1] for field in cell]
                count += 1
                if count > MAX_ROWS:
                    invalid("table_size")
                if stock:
                    cells = physical_rows[row_index]
                    if len(cells) != 9 or row_index in table["icon_form_rows"]:
                        invalid("row_format")
                    client = parse_stock_row(cells)
                else:
                    client = parse_row(row)
                mac, ip = client["mac"], client["ip"]
                if mac in clients and clients[mac] != client:
                    invalid("identity_conflict")
                if ip and ip in ips and ips[ip] != mac:
                    invalid("identity_conflict")
                clients[mac] = client
                if ip:
                    ips[ip] = mac
            if not clients and not header:
                invalid()
            if len(clients) > MAX_ROWS:
                invalid("table_size")
            # A nameless/non-login password control can be part of the stock
            # editor even without a modal class. Allow only when an explicit
            # table matches the observed nine-column header and nonempty
            # client rows validate; never accept an empty/password response.
            if parser.any_password and not clients:
                invalid()
            if parser.login and not (table["explicit"] and clients and stock):
                invalid()
            candidates.append(list(clients.values()))
        if len(candidates) != 1:
            invalid()
        return candidates[0]
    except (UnicodeError, RecursionError, OverflowError):
        invalid()
