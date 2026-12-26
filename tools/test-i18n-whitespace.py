#!/usr/bin/env python3
# Регрессионный тест: msgid в po-файлах не должны содержать начальных/конечных
# пробелов или повторных пробельных символов. po2lmo хранит хэш msgid как есть,
# а lmo_canon_hash() при поиске нормализует пробелы — такие ключи никогда не
# совпадут, и строка молча остаётся на языке msgid. Дубликаты ключей после
# нормализации также запрещены: в .lmo попадает только один из них.
import re
import sys

def canon(s):
    return re.sub(r'\s+', ' ', s).strip()

fail = 0
for pof in ['luci-app-nightfall-monitor/po/zh_Hans/nightfall-monitor.po',
            'luci-theme-nightfall/po/zh_Hans/nightfall.po']:
    try:
        src = open(pof, encoding='utf-8').read()
    except FileNotFoundError:
        print(f'ОШИБКА: нет файла {pof}')
        fail = 1
        continue
    seen = {}
    bad_ws = []
    bad_dup = []
    for ent in src.split('\n\n'):
        m = re.search(r'msgid "((?:[^"\\]|\\.)*)"\nmsgstr', ent)
        if not m:
            continue
        mid = m.group(1).replace('\\"', '"').replace('\\\\', '\\')
        if not mid:
            continue
        c = canon(mid)
        if c != mid:
            bad_ws.append(mid[:50])
        elif c in seen:
            bad_dup.append(c[:50])
        seen.setdefault(c, ent[:0] or True)
    for b in bad_ws[:5]:
        print(f'ОШИБКА: {pof}: пробелы в msgid: {b!r}')
    for d in bad_dup[:5]:
        print(f'ОШИБКА: {pof}: дубликат ключа после нормализации: {d!r}')
    if bad_ws or bad_dup:
        print(f'ОШИБКА: {pof}: пробельных msgid={len(bad_ws)}, дубликатов={len(bad_dup)}')
        fail = 1
    else:
        print(f'OK: {pof}: {len(seen)} ключей, пробелов и дубликатов нет')
sys.exit(fail)
