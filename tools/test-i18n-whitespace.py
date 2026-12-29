#!/usr/bin/env python3
# Регрессионный тест: msgid в po-файлах не должны содержать начальных/конечных
# пробелов или повторных пробельных символов. po2lmo хранит хэш msgid как есть,
# а lmo_canon_hash() при поиске нормализует пробелы — такие ключи никогда не
# совпадут, и строка молча остаётся на языке msgid. Дубликаты ключей после
# нормализации также запрещены: в .lmo попадает только один из них.
import re
import sys
from pathlib import Path


def po_string(token):
    # Match po2lmo's extract_string(): only escaped quotes and backslashes
    # lose their escape character. In particular, \n remains literal.
    match = re.fullmatch(r'"((?:[^"\\]|\\.)*)"', token.strip())
    if not match:
        raise ValueError(f'Некорректная строка PO: {token!r}')
    return re.sub(r'\\(["\\])', r'\1', match.group(1))


def msgids(src):
    """Read each active key, including continuations, without relying on blank lines."""
    parts = []
    for line in src.split('\n'):
        line = line.lstrip()
        if parts and line.startswith('"'):
            parts.append(po_string(line))
            continue
        if parts:
            yield ''.join(parts)
            parts = []
        if re.match(r'^msgid\s', line):
            parts = [po_string(line[5:])]
    if parts:
        yield ''.join(parts)


def canon(s):
    # LuCI checks individual bytes of UTF-8, leaving non-ASCII spaces intact.
    return re.sub(r'\s+', ' ', s, flags=re.ASCII).strip(' ')


def inspect_catalog(src):
    seen = set()
    bad_ws = []
    bad_dup = []
    for mid in msgids(src):
        if not mid:
            continue
        c = canon(mid)
        if c != mid:
            bad_ws.append(mid[:50])
        if c in seen:
            bad_dup.append(c[:50])
        seen.add(c)
    return seen, bad_ws, bad_dup


# Adjacent entries are valid PO. The second and third keys must both be checked.
fixture = ('msgid ""\nmsgstr ""\n"Language: zh_Hans\\n"\n'
           'msgid "Кулер"\nmsgstr "风扇"\n'
           'msgid "IPv6-адрес: "\nmsgstr "IPv6 地址："\n'
           'msgid ""\n"Ку"\n"лер"\nmsgstr "风扇"\n'
           '#~ msgid " Устаревший "\n')
if inspect_catalog(fixture) != ({'Кулер', 'IPv6-адрес:'}, ['IPv6-адрес: '], ['Кулер']):
    sys.exit('ОШИБКА: проверка соседних и многострочных msgid не работает')
if po_string(r'"A\n\"B\"\\C"') != r'A\n"B"\C':
    sys.exit('ОШИБКА: экранирование msgid отличается от po2lmo')

fail = 0
for pof in ['luci-app-nightfall-monitor/po/zh_Hans/nightfall-monitor.po',
            'luci-theme-nightfall/po/zh_Hans/nightfall.po']:
    try:
        seen, bad_ws, bad_dup = inspect_catalog(Path(pof).read_text(encoding='utf-8'))
    except (OSError, ValueError) as error:
        print(f'ОШИБКА: {pof}: {error}')
        fail = 1
        continue
    if not seen:
        print(f'ОШИБКА: {pof}: отсутствуют ключи перевода')
        fail = 1
        continue
    for b in bad_ws[:5]:
        print(f'ОШИБКА: {pof}: пробелы в msgid: {b!r}')
    for d in bad_dup[:5]:
        print(f'ОШИБКА: {pof}: дубликат ключа после нормализации: {d!r}')
    if bad_ws or bad_dup:
        print(f'ОШИБКА: {pof}: пробельных msgid={len(bad_ws)}, дубликатов={len(bad_dup)}')
        fail = 1
    else:
        print(f'OK: {pof}: {len(seen)} ключей, пробелов и дубликатов нет')

    en = Path(pof.replace('/zh_Hans/', '/en/'))
    src = en.read_text(encoding='utf-8')
    ids, ws, dup = inspect_catalog(src)
    # English entries use a single line per field. Check every translation,
    # including shared lookup keys and printf arguments in their original order.
    entries = re.findall(r'^msgid (".+")\nmsgstr (".*")$', src, re.M)
    if ws or dup or seen - ids or len(entries) != len(ids):
        sys.exit(f'{en}: invalid catalog or missing translations: {sorted(seen - ids)[:5]}')
    for key, value in entries:
        k, v = po_string(key), po_string(value)
        if not v.strip() or re.search('[а-яёА-ЯЁ]', v) or re.findall('%[ds%]', k) != re.findall('%[ds%]', v):
            sys.exit(f'{en}: invalid translation for {k!r}')
    print(f'OK: {en}: {len(ids)} entries')
sys.exit(fail)
