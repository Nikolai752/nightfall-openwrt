'use strict';
// Exercise the real compiled LuCI catalogs and the pinned LuCI client lookup,
// not a mock of `_()` built directly from PO text. The release builder and CI
// use tools/prepare-po2lmo.sh, which also builds the upstream LMO library.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const po2lmo = process.env.PO2LMO || execFileSync('sh', [path.join(root, 'tools/prepare-po2lmo.sh')], {encoding:'utf8'}).trim();
const src = path.dirname(fs.realpathSync(po2lmo));
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'nf-lmo-i18n-'));
try {
	const lib = path.join(src, 'lib');
	const catalogDir = path.join(temp, 'i18n');
	fs.mkdirSync(catalogDir);
	for (const [pkg, base] of [['luci-theme-nightfall', 'nightfall'], ['luci-app-nightfall-monitor', 'nightfall-monitor']]) {
		for (const [repoLang, lang] of [['en', 'en'], ['zh_Hans', 'zh-cn']]) {
			execFileSync(po2lmo, [path.join(root, pkg, 'po', repoLang, `${base}.po`), path.join(catalogDir, `${base}.${lang}.lmo`)]);
		}
	}
	// Use the very same lmo_iterate API as LuCI's /admin/translations endpoint;
	// stream hex-encoded values to avoid treating tabs/newlines as delimiters.
	const helper = path.join(temp, 'dump.c');
	fs.writeFileSync(helper, `#include <stdio.h>\n#include "lmo.h"\nstatic void dump(uint32_t key, const char *value, int len, void *ctx) {\n  printf("%08x ", (unsigned)key);\n  for (int i=0; i<len; i++) printf("%02x", (unsigned char)value[i]);\n  putchar('\\n');\n}\nint main(int argc, char **argv) {\n  if (argc != 3 || lmo_load_catalog(argv[1], argv[2]) || lmo_change_catalog(argv[1])) return 1;\n  lmo_iterate(dump, NULL);\n  return 0;\n}\n`);
	const exe = path.join(temp, 'lmo-dump');
	execFileSync(process.env.CC || 'cc', ['-I', lib, '-o', exe, helper, path.join(lib, 'lmo.o'), path.join(lib, 'plural_formula.o')]);
	const cbi = fs.readFileSync(path.join(src, '../htdocs/luci-static/resources/cbi.js'), 'utf8');
	const begin = cbi.indexOf('function s8('), end = cbi.indexOf('function N_(');
	assert(begin >= 0 && end > begin, 'pinned LuCI client translation functions were not found');
	const keys = [
		'Включить учёт трафика по приложениям?',
		'Будет включён журнал DNS в dnsmasq (в памяти роутера) и dnsmasq перезапустится на пару секунд.',
		'Выключить учёт трафика по приложениям?',
		'Журнал DNS в dnsmasq будет возвращён к прежним настройкам.',
		'строка 1', 'строка 2',
		'Архив проверен. Нажмите «Восстановить настройки», когда будете готовы.',
		'Перезагрузите страницу LuCI, чтобы применить настройки персонализации.',
		'время;тип;событие', 'время;приоритет;служба;сообщение',
		'Снежная мастерская', 'Монитор ресурсов',
		"Nightfall в Telegram", "Telegram проекта", "Официальные каналы проекта", "Новости и релизы", "Анонсы обновлений и инструкции", "Сообщество и поддержка", "Обсуждения и помощь",
		'Найти страницу', 'Ничего не найдено', 'Закрыть', 'Очистить', 'Навигация', 'Быстрый переход',
		'Найдено: %d', 'Например, монитор', 'Попробуйте другой запрос', 'Выбор', 'Открыть',
		'Восстановление связи с Telegram', 'Сообщать о восстановлении получения команд после сбоя связи. Не влияет на уведомления о перезагрузке, команды и диагностику.'
	];
	const expected = {
		en: [
			'Enable per-app traffic tracking?', 'This enables in-memory DNS logging and restarts dnsmasq for a few seconds.',
			'Disable per-app traffic tracking?', 'This restores the previous dnsmasq DNS logging settings.',
			'line 1','line 2', 'Archive verified. Select “Restore settings” when ready.',
			'Reload LuCI to apply your personalization settings.', 'time;type;event', 'time;priority;service;message',
			'Snow Workshop', 'Resource Monitor',
			"Nightfall on Telegram", "Project Telegram", "Official project channels", "News and releases", "Update announcements and guides", "Community and support", "Discussions and help",
			'Find a page', 'No matches', 'Close', 'Clear', 'Navigation', 'Quick navigation',
			'Matches: %d', 'E.g. monitor', 'Try a different query', 'Select', 'Open',
			'Telegram connection recovery', 'Notify when command reception recovers after a connection outage. Does not affect reboot alerts, commands or diagnostics.'
		],
		'zh-cn': [
			'启用按应用流量统计？','将启用 dnsmasq 的 DNS 日志（存于路由器内存），dnsmasq 会重启几秒钟。',
			'关闭按应用流量统计？','dnsmasq 的 DNS 日志将恢复原设置。',
			'第 1 行','第 2 行','归档已验证。准备好后请点击“恢复设置”。','请刷新 LuCI 页面以应用个性化设置。',
			'时间;类型;事件','时间;优先级;服务;消息','雪人工坊','资源监控',
			"Nightfall 官方 Telegram", "项目 Telegram", "项目官方频道", "公告与版本发布", "更新公告与使用指南", "社区与支持", "讨论与帮助",
			'搜索页面', '未找到结果', '关闭', '清除', '导航', '快速导航',
			'找到 %d 项结果', '例如：监控', '请尝试其他搜索词', '选择', '打开',
			'Telegram 连接恢复', '命令接收在连接中断后恢复时发送通知。不影响重启提醒、命令或诊断。'
		],
		ru: keys
	};
	for (const lang of ['en', 'zh-cn', 'ru']) {
		const dict = {}, conflicts = new Set();
		if (lang !== 'ru') {
			const lines = execFileSync(exe, [lang, catalogDir], {encoding:'utf8'}).trimEnd().split('\n');
			for (const line of lines) {
				const [key, val] = line.split(' ');
				const value = Buffer.from(val || '', 'hex').toString('utf8');
				if (Object.hasOwn(dict, key) && dict[key] !== value) conflicts.add(key);
				dict[key] = value;
			}
		}
		const ctx = vm.createContext({window:{TR:dict}, TR:dict});
		vm.runInContext(cbi.slice(begin, end), ctx);
		const tr = ctx._;
		// Existing unmodified zh translations can use slightly different spacing
		// in the two catalogs. For this regression, require agreement on the
		// affected keys (and on all of the new English catalog).
		if (lang === 'en') assert.equal(conflicts.size, 0);
		for (const key of keys) assert(!conflicts.has(ctx.sfh(ctx.trimws(key))), `${lang}: conflicting translation for ${key}`);
		assert.deepEqual(keys.map(trKey => tr(trKey)), expected[lang]);
		assert.equal(tr("Южный берег"), {en:"Vice Coast","zh-cn":"南部海岸",ru:"Южный берег"}[lang]);
		const overviewCopy=[
			['Время с последнего замера','Time since the last reading','距上次测量的时间'],
			['Последний замер: %s с назад','Last reading: %s s ago','上次测量：%s 秒前'],
			['Последний замер: %s с назад · данные устарели','Last reading: %s s ago · out of date','上次测量：%s 秒前 · 数据已过时'],
			['Нет достоверных данных','No reliable data','无可靠数据'],
			['Как на ПК','Same as PC','同桌面端']
		];
		for(const row of overviewCopy){assert(!conflicts.has(ctx.sfh(ctx.trimws(row[0]))));assert.equal(tr(row[0]),row[{ru:0,en:1,'zh-cn':2}[lang]]);}
		for (const [a,b] of [[0,1],[2,3],[4,5]]) {
			const newline = a === 4 ? '\n' : '\n\n';
			const msg = tr(keys[a]) + newline + tr(keys[b]);
			assert.equal(msg, expected[lang][a] + newline + expected[lang][b]);
			assert(!msg.includes('\\n'));
		}
		for (const k of [6,7]) assert.equal('\n' + tr(keys[k]), '\n' + expected[lang][k]);
		for (const k of [8,9]) {
			const header = '\uFEFF' + tr(keys[k]) + '\n';
			const buf = Buffer.from(header);
			assert(buf.subarray(0,3).equals(Buffer.from([0xef,0xbb,0xbf])));
			assert.equal(header.slice(1,-1), expected[lang][k]);
			assert.equal(header.match(/\uFEFF/g).length,1);
			assert.equal(header.match(/\n/g).length,1);
			assert(!header.includes('\\n'));
		}
		console.log(`Compiled LuCI catalogs ${lang}: confirmation, gallery, backup, CSV, community menu, page search and Overview reading labels passed`);
	}
} finally { fs.rmSync(temp, {recursive:true, force:true}); }
