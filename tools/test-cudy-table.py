#!/usr/bin/env python3
"""Synthetic cross-language Cudy table fixtures; no real client identifiers."""
import csv
import importlib.util
import io
import json
from pathlib import Path
import subprocess
import sys
import unittest
from html import escape

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
MODULE = ROOT / "luci-app-nightfall-monitor/root/usr/libexec/nightfall-cudy/table.py"
JS = ROOT / "luci-app-nightfall-monitor/htdocs/luci-static/resources/nightfall-cudy.js"
spec = importlib.util.spec_from_file_location("cudy_table", MODULE)
table = importlib.util.module_from_spec(spec)
spec.loader.exec_module(table)


def fields(i, name, ip, mac, connection, signal, duration, speed):
    return [str(i)] * 2 + [name + connection] * 2 + [name + "\n" + ip] * 2 + [
        ip + "\n" + mac] * 2 + [speed] * 4 + [signal] * 2 + [duration] * 2


RU = fields(1, "Планшет", "192.0.2.10", "02:00:00:00:00:10",
            "Wi-Fi 5 ГГц", "-60 дБм", "2 День 03:04:05", "0,00 Кбит/с")
EN = fields(2, "Laptop", "192.0.2.11", "06:00:00:00:00:11",
            "Wi-Fi 2.4 GHz", "−72 dBm", "03:04:05", "0.00 Kbps")
ZH = fields(3, "测试设备", "192.0.2.12", "02:00:00:00:00:12",
            "Wi-Fi 5 GHz", "-62 dBm", "2天03:04:05", "0.00 千比特/秒")
ZH[-1] = "2天 03:04:05"
WIRED = fields(4, "台式机", "192.0.2.13", "02:00:00:00:00:13",
               "有线", "-", "2 days 03:04:05", "0.00 千比特/秒")
WIRED[3] = "以太网"
ROWS = [RU, EN, ZH, WIRED]
EXPECTED = [
    dict(mac="02:00:00:00:00:10", ip="192.0.2.10", name="Планшет", band="5g", rssi=-60, seconds=183845),
    dict(mac="06:00:00:00:00:11", ip="192.0.2.11", name="Laptop", band="2g", rssi=-72, seconds=11045),
    dict(mac="02:00:00:00:00:12", ip="192.0.2.12", name="测试设备", band="5g", rssi=-62, seconds=183845),
    dict(mac="02:00:00:00:00:13", ip="192.0.2.13", name="台式机", band="", rssi=None, seconds=183845)
]
HEADER = "<tr><th>Название</th><th>IP-адрес</th><th>MAC-адрес</th><th>Подключение</th></tr>"


def fragment(rows):
    return "".join("<tr>" + "".join("<td class='mobile-or-desktop'>" +
                   escape(field).replace("\n", "<br>") + "</td>" for field in row)
                   + "</tr>" for row in rows)


def html(rows, header=""):
    return "<table><tbody>" + header + fragment(rows) + "</tbody></table>"


def browser_plain(rows):
    stream = io.StringIO()
    csv.writer(stream, delimiter="\t", lineterminator="\n").writerows(rows)
    code = """
const fs=require('fs');
const api=new Function('baseclass',fs.readFileSync(process.argv[1],'utf8'))({extend:x=>x});
try { process.stdout.write(JSON.stringify(api.parseClipboard('',fs.readFileSync(0,'utf8')))); }
catch(e) { process.exit(2); }
"""
    result = subprocess.run(["node", "-e", code, str(JS)], input=stream.getvalue(), text=True, capture_output=True)
    if result.returncode:
        raise ValueError("Browser parser rejected fixture")
    return json.loads(result.stdout)


class Tests(unittest.TestCase):
    def assert_invalid(self, payload):
        with self.assertRaisesRegex(table.TableError, "^Invalid Cudy client table$"):
            table.parse_table(payload)

    def test_normalization_and_cross_language(self):
        self.assertEqual(table.parse_table(html(ROWS, HEADER)), EXPECTED)
        self.assertEqual(table.parse_table(fragment(ROWS)), EXPECTED)
        self.assertEqual(table.parse_table("<tbody>" + fragment(ROWS) + "</tbody>"), EXPECTED)
        self.assertEqual(browser_plain(ROWS), EXPECTED)
        self.assertEqual(table.parse_table(html(ROWS)), browser_plain(ROWS))

    def test_desktop_mobile_duplicates(self):
        # A selection with either responsive copy of each column is enough.
        self.assertEqual(table.parse_table(html([r[::2] for r in ROWS])), EXPECTED)
        self.assertEqual(table.parse_table(html(ROWS + [RU])), EXPECTED)
        self.assertEqual(browser_plain([RU, RU]), [EXPECTED[0]])

    def test_responsive_blocks_inside_cells(self):
        # Independent recreation of the documented mobile/desktop shape.
        # All values are synthetic; this is not a capture of a customer device.
        cells = [
            ("idx", "1"), ("hostname", "Device<br>Wi-Fi 5 GHz"),
            ("hostip", "Device<br>192.0.2.20"),
            ("ipmac", "<span>192.0.2.20</span><span>02:00:00:00:00:20</span>"),
            ("speed", "0.00 Kbps<br>0.00 Kbps"),
            ("signal", "-55 dBm"), ("online", "00:02:00")
        ]
        def row(tag, first, second):
            return '<table><tbody><tr id="cbi-table-1">' + "".join(
                f'<td><div id="cbi-table-1-{key}"><{tag} class="visible-xs">{first(value)}</{tag}>'
                f'<{tag} class="hidden-xs">{second(value)}</{tag}></div></td>' for key, value in cells
            ) + "<td><button>Action</button></td></tr></tbody></table>"
        identity = lambda value: value
        expected = [dict(mac="02:00:00:00:00:20", ip="192.0.2.20", name="Device",
                         band="5g", rssi=-55, seconds=120)]
        for tag in ("p", "div", "span"):
            self.assertEqual(table.parse_table(row(tag, identity, identity)), expected)
        self.assert_invalid(row("p", identity, lambda v: v.replace("-55", "-65")))
        self.assert_invalid(row("p", identity, lambda v: v.replace("02:00:00:00:00:20", "02:00:00:00:00:21")))
        self.assert_invalid(row("p", identity, lambda v: v.replace("192.0.2.20", "192.0.2.21")))
        self.assert_invalid(row("p", identity, lambda v: v.replace("Wi-Fi 5 GHz", "Wi-Fi 2.4 GHz")))
        self.assert_invalid(row("p", identity, lambda v: v.replace("Device", "Other")))
        self.assert_invalid(row("p", identity, lambda v: v.replace("00:02:00", "00:03:00")))
        self.assertEqual(table.parse_table(row("p", identity, lambda v: v.replace("0.00 Kbps<br>0.00 Kbps", "Up: 0.00 Kbps Down: 0.00 Kbps"))), expected)
        self.assertEqual(table.parse_table(row("p", identity, lambda v: v.replace("0.00 Kbps<br>0.00 Kbps", "Up 0 kbps Down 0 kbps"))), expected)

    def test_action_column_identified_by_header(self):
        titles = ["№", "Имя хоста", "Имя хоста", "", "IP- или MAC-адрес",
                  "Скорость в реальном времени", "Сигнал", "Продолжительность", "Действие"]
        head = "<tr>" + "".join("<th>" + escape(t) + "</th>" for t in titles) + "</tr>"
        values = ["1", "DeviceWi-Fi 5 ГГц", "Device<br>192.0.2.20", "",
                  "192.0.2.20<br>02:00:00:00:00:20", "0.00 Кбит/с<br>0.00 Кбит/с",
                  "-55 дБм", "00:02:00", "<a>Изменить</a>"]
        data = "<tr>" + "".join('<td><p class="visible-xs">' + v
               + '</p><p class="hidden-xs">' + v + '</p></td>' for v in values) + "</tr>"
        markup = "<table>" + head + data + "</table>"
        expected = [dict(mac="02:00:00:00:00:20", ip="192.0.2.20", name="Device",
                         band="5g", rssi=-55, seconds=120)]
        self.assertEqual(table.parse_table(markup), expected)
        self.assert_invalid(markup.replace("Действие", "Неизвестный столбец"))
        self.assert_invalid(markup.replace("Изменить", "192.0.2.99"))
        self.assert_invalid(markup.replace('<td><p class="visible-xs"><a>Изменить</a></p><p class="hidden-xs"><a>Изменить</a></p></td>', ""))

    def test_two_direct_divs_dialog_and_icons(self):
        titles = ["№", "Имя хоста", "Имя хоста", "", "IP- или MAC-адрес",
                  "Скорость в реальном времени", "Сигнал", "Продолжительность", "Действие"]
        h = "<tr>" + "".join("<th>" + escape(t) + "</th>" for t in titles) + "</tr>"
        values = ["1", "DeviceWi-Fi 5 ГГц", "Device<br>192.0.2.20", "",
                  "192.0.2.20<br>02:00:00:00:00:20", "0.00 Кбит/с<br>0.00 Кбит/с",
                  "-55 дБм", "00:02:00", "<a>Изменить</a>"]
        def shape(vals):
            return "<tr>" + "".join("<td><div><p class='visible-xs'>" + v +
                       "</p><p class='hidden-xs'>" + v + "</p></div><div></div></td>" for v in vals) + "</tr>"
        dialog = '<div class="modal fade"><form><input type="password" value="never-read"><input type="hidden" value="never-read">' \
                 '<span>dialog is not client content</span></form></div>'
        expected = [dict(mac="02:00:00:00:00:20", ip="192.0.2.20", name="Device",
                         band="5g", rssi=-55, seconds=120)]
        values[1] = '<i class="icon"></i><svg><title>not client text</title><path d="M0 0"/></svg>' + values[1]
        markup = "<table>" + h + "<tr></tr>" + shape(values) + "</table>" + dialog
        self.assertEqual(table.parse_table(markup), expected)
        direct = "<table>" + h + "<tr>" + "".join("<td><div>" + v + "</div><div>" + v + "</div></td>" for v in values) + "</tr></table>"
        self.assertEqual(table.parse_table(direct), expected)
        self.assert_invalid(dialog)
        self.assertEqual(table.parse_table('<form><input type="password"></form>' + markup), expected)
        self.assertEqual(table.parse_table(markup.replace('<div class="modal fade">', '<div>')), expected)
        self.assert_invalid('<form><input name="luci_password" type="password"></form>' + markup)
        self.assert_invalid('<form><input name="luci_username"></form>' + markup)
        self.assert_invalid("<table>" + h + "</table><form><input type='password'></form>")
        self.assert_invalid(('<form><input type="password"></form>' + markup).replace("Продолжительность", "Unknown"))
        self.assert_invalid(markup.replace('02:00:00:00:00:20</p><p class=', '02:00:00:00:00:21</p><p class=', 1))

    def test_stock_2533_shared_fixture(self):
        payload = (ROOT / "tools/fixtures/cudy-re3000-stock-2533.html").read_text(encoding="utf-8")
        names = ["Планшет", "Phone", "Test-TV", "测试终端", "Guest"]
        expected = [dict(mac=f"02:00:00:00:00:{i+21}", ip=f"192.0.2.{i+21}",
                         name=name, band="5g", rssi=-60-i, seconds=61+i)
                    for i, name in enumerate(names)]
        result = table.parse_table(payload)
        self.assertEqual(result, expected)
        self.assertNotIn("SYNTHETIC_IGNORED_FIELD", json.dumps(result))
        self.assertNotIn("unrelated icon label", json.dumps(result))
        icon = '<svg><title>unrelated icon label</title></svg>'
        for label in ("Station", "Станция", "在线", "offline"):
            self.assertEqual(table.parse_table(payload.replace(icon, label, 1)), expected)
        for label in ("192.0.2.99", "02:00:00:00:00:99", "Wi-Fi 5 GHz", "0.00 Kbps",
                      "-55 dBm", "00:02:00", "<form><input type='hidden'></form>"):
            self.assert_invalid(payload.replace(icon, label, 1))
        editor = '<input type="password" name="synthetic_editor" value="IGNORED" data-user="IGNORED" data-password="IGNORED">'
        action_editor = payload.replace('<button type="button">Изменить</button>', editor, 1)
        self.assertEqual(table.parse_table(action_editor), expected)
        self.assertNotIn("IGNORED", json.dumps(table.parse_table(action_editor)))
        self.assert_invalid(action_editor.replace('name="synthetic_editor"', 'name="luci_password"'))
        self.assert_invalid(payload.replace("Планшет<span>", editor + "Планшет<span>", 1))
        self.assert_invalid(payload.replace("<th>Действие</th>", "<th>Действие" + editor + "</th>", 1))
        self.assert_invalid(payload.replace("Продолжительность", "Unknown").replace(
                            '<button type="button">Изменить</button>', editor, 1))
        self.assert_invalid(payload.replace('name="example_editor_field"', 'name="luci_password"'))
        self.assert_invalid(payload.replace('<svg><title>unrelated icon label</title></svg>',
                                            '02:00:00:00:00:21', 1))
        self.assert_invalid(payload.replace("192.0.2.21<br>02:00:00:00:00:21",
                                            "192.0.2.21"))
        self.assert_invalid(payload.replace('>00:01:01</p>', '>invalid time</p>', 1))

    def test_stock_2533_mobile_name_ip_pairs(self):
        payload = (ROOT / "tools/fixtures/cudy-re3000-stock-2533-mobile-pairs.html").read_text(encoding="utf-8")
        names = ["Планшет тест", "Laptop A", "Guest", "Guest", "Music Box", "Guest", "Guest"]
        bands = ["5g", "5g", "5g", "2g", "2g", "2g", "5g"]
        signals = [-51, -55, -67, -69, -73, -55, -55]
        seconds = [121, 86522, 123, 124, 125, 126, 127]
        expected = [dict(mac=f"02:CA:00:00:00:{i+1:02d}", ip=f"192.0.2.{i+41}",
                         name=name, band=bands[i], rssi=signals[i], seconds=seconds[i])
                    for i, name in enumerate(names)]
        self.assertEqual(table.parse_table(payload), expected)
        # Both IP copies, including the second hidden-in-mobile pair, must
        # agree with each other and the authoritative IP/MAC column.
        pair = "<span>192.0.2.41</span><br><span>Планшет тест</span><br><span>192.0.2.41</span>"
        self.assertIn(pair, payload)
        self.assert_invalid(payload.replace(pair, pair.rsplit("192.0.2.41", 1)[0] + "192.0.2.99</span>", 1))
        self.assert_invalid(payload.replace(pair, pair.rsplit("192.0.2.41", 1)[0] + "192.0.2.<span>99</span></span>", 1))
        self.assertEqual(table.parse_table(payload.replace(pair, pair.rsplit("192.0.2.41", 1)[0]
                         + "192.0.2.<span>41</span></span>", 1)), expected)
        self.assert_invalid(payload.replace("192.0.2.42", "192.0.2.41"))
        self.assert_invalid(payload.replace("02:CA:00:00:00:01</span></p><p class=", "02:CA:00:00:00:99</span></p><p class=", 1))
        # Display-only alternate labels and measurements never decide identity.
        varied = payload.replace("<span>Планшет тест</span>", "<span>Alternate</span>", 1)
        varied = varied.replace("-51 дБм", "-52 дБм", 1).replace("00:02:01", "00:02:02", 1)
        self.assertEqual(table.parse_table(varied), [dict(expected[0], name="", rssi=None, seconds=None)] + expected[1:])

    def test_stock_english_rate_operation_and_display_label(self):
        import re
        payload = (ROOT / "tools/fixtures/cudy-re3000-stock-2533-mobile-pairs.html").read_text(encoding="utf-8")
        english = (payload.replace("Имя хоста", "Host Name").replace("IP- или MAC-адрес", "IP / MAC")
                   .replace("Скорость в реальном времени", "Real-Time Rate").replace("Сигнал", "Signal")
                   .replace("Продолжительность", "Duration").replace("Действие", "Operation"))
        unknown = re.sub(r"<span>Wi-Fi [^<]+</span>", "<span>Unclassified link</span>", english)
        result = table.parse_table(unknown)
        names = ["Планшет тест", "Laptop A", "Guest", "Guest", "Music Box", "Guest", "Guest"]
        self.assertEqual(len(result), 7)
        self.assertEqual([r["name"] for r in result], names)
        self.assertEqual([r["mac"] for r in result], [f"02:CA:00:00:00:{i:02d}" for i in range(1,8)])
        self.assertEqual([r["ip"] for r in result], [f"192.0.2.{i}" for i in range(41,48)])
        self.assertTrue(all(r["band"] == "" and r["rssi"] is None for r in result))
        self.assertEqual(table.parse_table(unknown.replace("Real-Time Rate", "Rate (Real Time)").replace(
                         "Operation", "Operations")), result)
        self.assert_invalid(unknown.replace("Real-Time Rate", "Rate"))
        self.assert_invalid(unknown.replace("Operation", "Unrecognized header"))
        linked = unknown.replace("<span>Unclassified link</span>", "<span>5G WiFi</span>")
        self.assertTrue(all(r["band"] == "5g" for r in table.parse_table(linked)))
        self.assertTrue(all(r["band"] == "5g" for r in table.parse_table(linked.replace("5G WiFi", "WLAN 5 GHz"))))
        self.assertTrue(all(r["band"] == "" for r in table.parse_table(linked.replace("5G WiFi", "5G"))))
        wrong = linked.replace("<span>Планшет тест</span><span>5G WiFi</span>",
                               "<span>Unrelated label</span><span>5G WiFi</span>")
        self.assertEqual(table.parse_table(wrong)[0]["band"], "")
        self.assertEqual(table.parse_table(wrong)[0]["name"], names[0])

    def test_stock_english_worker_shared_fixture(self):
        payload = (ROOT / "tools/fixtures/cudy-re3000-stock-2533-english-worker.html").read_text(encoding="utf-8")
        names = ["Example A", "Example B", "Guest", "Guest", "Example E", "Guest", "Guest"]
        expected = [dict(mac=f"02:BC:00:00:00:{i+1:02d}", ip=f"192.0.2.{i+61}",
                         name=name, band="", rssi=None, seconds=181+i)
                    for i, name in enumerate(names)]
        self.assertEqual(table.parse_table(payload), expected)

    def test_stock_primary_ip_and_client_evidence(self):
        cells = [["1"], ["Phone Wi-Fi 5 GHz"], ["Phone 192.0.2.41"], [],
                 ["02:CA:00:00:00:01"], [], [], [], []]
        self.assertEqual(table.parse_stock_row(cells)["ip"], "")
        cells[2] = ["Phone 192.0.2.41 Phone 192.0.2.42"]
        with self.assertRaises(table.TableError):
            table.parse_stock_row(cells)
        cells[2] = ["Phone 192.0.2.41"]
        cells[1] = ["Phone"]
        with self.assertRaises(table.TableError):
            table.parse_stock_row(cells)
        cells[1] = ["Phone Wi-Fi 5 GHz"]
        for primary, broken in (("2.0.2.41", "Phone 19 2.0.2.41"),
                                ("192.0.2.4", "Phone 192.0.2.4 1"),
                                ("192.0.2.41", "Phone 192.0.2 5.41")):
            cells[4] = [primary + " 02:CA:00:00:00:01"]
            cells[2] = [broken]
            with self.assertRaises(table.TableError):
                table.parse_stock_row(cells)
        cells[4] = ["192.0.2.41 02:CA:00:00:00:01"]
        cells[2] = ["Phone 192.0.2. 41"]
        self.assertEqual(table.parse_stock_row(cells)["ip"], "192.0.2.41")

    def test_legacy_repeater_fields(self):
        # Six physical columns: separate iface, optional empty hostname,
        # combined IP/MAC and rate pair. Explicit Wi-Fi band, no RSSI.
        markup = '<table><tbody><tr id="cbi-table-1"><td>1</td>' \
                 '<td><div id="cbi-table-1-iface"><p class="visible-xs">5G WiFi</p></div></td>' \
                 '<td></td><td><div id="cbi-table-1-ipmac"><p class="visible-xs">192.0.2.21<br>02:00:00:00:00:21</p></div></td>' \
                 '<td><div id="cbi-table-1-speed"><p class="visible-xs">1 Mbps<br>0 Kbps</p></div></td>' \
                 '<td><div id="cbi-table-1-online"><p class="visible-xs">01:12:00</p></div></td></tr></tbody></table>'
        self.assertEqual(table.parse_table(markup), [dict(mac="02:00:00:00:00:21", ip="192.0.2.21",
                        name="", band="5g", rssi=None, seconds=4320)])

    def test_full_template_and_metadata(self):
        actual = html(ROWS, HEADER).replace("Планшет", "Планшет<input type='hidden' value='not-client'>"
                "<span hidden>not-client</span><meta title='not-client'><img alt='not-client'>")
        page = "<!doctype html><html><head><title>Fixture</title></head><body>" \
               + "<table><tr><td>Other unrelated information</td></tr></table>" + actual + "</body></html>"
        self.assertEqual(table.parse_table(page), EXPECTED)
        self.assert_invalid("<form><input type='password'></form>" + html(ROWS))
        self.assert_invalid("<form><input type='password'></form>")
        self.assert_invalid("<html><div>Authentication required</div></html>")

    def test_empty(self):
        self.assertEqual(table.parse_table(html([], HEADER)), [])
        self.assertEqual(table.parse_table(html([], "<tr><th>设备名</th><th>IP地址</th><th>MAC地址</th></tr>")), [])
        self.assertEqual(table.parse_table(html([["No devices"]], HEADER)), [])
        self.assert_invalid(html([]))
        self.assert_invalid(html([], '<tr><th>IP</th><th>MAC</th></tr>'))
        self.assert_invalid(html([], "<tr><th>Unknown</th></tr>"))
        self.assert_invalid(html([["unexpected response"]], HEADER))

    def test_safe_error_reason(self):
        for payload, reason in [
            ("", "empty_response"), ("～" * 50000, "table_size"),
            ("<form><input type='password'></form>", "table_shape"),
            (html([RU] + [["malformed"]]), "row_format"),
            (html([RU, [x.replace("-60", "-50") for x in RU]]), "identity_conflict")
        ]:
            with self.assertRaises(table.TableError) as caught:
                table.parse_table(payload)
            self.assertEqual(str(caught.exception), "Invalid Cudy client table")
            self.assertEqual(caught.exception.reason, reason)
        self.assertEqual(table.TableError("external arbitrary string").reason, "table_shape")

    def test_conflicts_and_limits(self):
        conflict = [x.replace("-60", "-50") for x in RU]
        self.assert_invalid(html([RU, conflict]))
        with self.assertRaises(ValueError):
            browser_plain([RU, conflict])
        self.assert_invalid(html([RU, [x.replace("192.0.2.11", "192.0.2.10") for x in EN]]))
        self.assert_invalid(html([[x.replace("02:00:00:00:00:10", "03:00:00:00:00:10") for x in RU]]))
        self.assert_invalid(html([RU]) + html([EN]))
        self.assert_invalid(html([RU], HEADER) + html([], HEADER))
        self.assert_invalid(html([RU] + [["malformed"]]))
        self.assert_invalid(html([RU] * 129))
        self.assert_invalid(html([RU + ["a"] * 41]))
        self.assert_invalid(html([RU[:-1] + ["x" * 513]]))
        self.assert_invalid("～" * 50000)
        self.assert_invalid(html([RU]).replace("</td>", "", 1))
        self.assert_invalid(html([RU]).replace("</table>", ""))
        self.assert_invalid(html([RU]).replace("</td>", "<table><tr><td>nested</td></tr></table></td>", 1))


if __name__ == "__main__":
    unittest.main()
