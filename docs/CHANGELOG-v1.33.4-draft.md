# Nightfall v1.33.4 — draft release notes / проект / 草稿

**Не выпущено · Not yet released · 尚未发布.** Stable: v1.33.3. These notes cover the proposed UI changes in PR #362 only; copy the three release blocks to the top of `CHANGELOG.md` together with the version change during the actual release preparation. No release date or tag is assigned.

## Русский

## v1.33.4 · Читаемость и единый материал интерфейса

- **Монитор ресурсов → Журнал:** фильтры уровня события переносятся при нехватке ширины. Все пять доступны на телефоне, в том числе при открытом боковом меню; на широком экране компоновка сохранена.
- **Telegram:** основная кнопка «Сохранить настройки» использует читаемый цвет текста с учётом акцента профиля, включая «Аврору».
- **Liquid Glass:** обычные и опасные действия в штатных формах LuCI читаемы при принудительно светлом стекле в тёмной теме и наоборот; назначения и акцентные кнопки сохранены.
- **Система → Автозагрузка:** штатные кнопки располагаются адаптивно на узком экране без горизонтального переполнения; код системной страницы не изменён.
- **Монитор ресурсов и TG Bot:** статусная полоска, четыре карточки показателей и верхние кнопки «Пауза/Действия» используют прозрачный материал Liquid Glass выбранного тона; другие темы и режим без стекла сохранены.
- **Панель сохранения LuCI:** «Сохранить» и «Сброс» используют лёгкую стеклянную заливку, сама панель полупрозрачна с достаточным контрастом. «Сохранить и применить» сохраняет акцент, а выпадающие списки и текущая компоновка не меняются.
- **Документация:** краткие README на трёх языках, отдельная галерея опубликованной v1.33.3 с синтетическими данными и отдельные снимки предстоящих исправлений v1.33.4.

### English

## v1.33.4 · Readability and consistent interface materials

- **Resource Monitor → Journal:** severity filters wrap when space is limited. All five are accessible on phones, including with the sidebar open; the wide layout is retained.
- **Telegram:** the primary Save settings button uses readable text matched to the profile accent, including Aurora.
- **Liquid Glass:** standard and destructive actions in native LuCI forms remain readable with a forced light material on a dark theme or the reverse; action semantics and primary accent buttons remain unchanged.
- **System → Startup:** native actions fit narrow screens without horizontal overflow; the system view code is unchanged.
- **Resource Monitor and TG Bot:** the status strip, four metric cards and Pause/Actions controls use translucent Liquid Glass material in the selected tone; other styles and Glass-off rendering are retained.
- **LuCI save bar:** Save and Reset use a light glass tint; the bar is translucent with readable contrast. Save & Apply retains its accent, with the existing layout and dropdown behavior unchanged.
- **Documentation:** consistent concise READMEs in three languages, a separate released v1.33.3 showcase with synthetic data, and distinct previews of the upcoming v1.33.4 fixes.

### 中文

## v1.33.4 · 提升可读性与统一界面材质

- **资源监控 → 日志：** 空间不足时，事件级别筛选器自动换行。手机及侧栏打开时均可使用全部五个筛选器，宽屏布局保持不变。
- **Telegram：** “保存设置”主按钮的文字颜色适配预设强调色，包括极光预设，确保可读性。
- **Liquid Glass：** 深色主题强制使用浅色玻璃或相反色调时，原生 LuCI 表单中的普通与危险操作文字保持清晰；操作功能和强调色主按钮不变。
- **系统 → 自启动：** 原生操作按钮适配窄屏，避免横向溢出；系统页面代码不变。
- **资源监控与 TG Bot：** 状态栏、四个指标卡片及顶部暂停/操作按钮采用所选色调的半透明 Liquid Glass 材质；其他风格及关闭玻璃效果时的外观不变。
- **LuCI 保存栏：** 保存与重置按钮使用淡玻璃材质，保存栏半透明并保持文字对比度。“保存并应用”保留强调色，原有布局及下拉列表行为不变。
- **文档：** 三种语言的简洁一致 README，独立展示已发布 v1.33.3 模拟数据图库，并单独提供即将发布的 v1.33.4 修复预览。
