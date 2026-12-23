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
