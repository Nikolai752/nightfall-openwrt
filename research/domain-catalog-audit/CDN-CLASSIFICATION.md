# CDN и принадлежность доменов: первый ручной разбор

Статус: исследовательская классификация, не runtime-конфигурация.

## Принцип
Не считать домен приложением только потому, что он присутствует в geosite-списке. Разделяем service_domain, service_cdn, shared_platform, separate_product, ads_telemetry, ambiguous и typosquat_or_abuse.

## YouTube
v2fly data/youtube явно содержит googlevideo.com, ytimg.com, ggpht.com, YouTube API-хосты и full:yt3.googleusercontent.com. googleusercontent.com, googleapis.com, gstatic.com и google.com — широкие Google namespaces.
- googlevideo.com: YouTube video delivery.
- ytimg.com и точный yt3.googleusercontent.com: YouTube CDN/изображения.
- ggpht.com: пока shared/medium confidence; не считать всю зону эксклюзивной YouTube.
- Не включать общие Google parent suffixes в YouTube.

## VK
v2fly data/vk явно разделяет core VK, Ads/tracking, CDNs, VK Messenger и VK Pay.
- CDN-зоны из секции CDNs можно относить к VK family.
- Messenger и Pay — отдельные продукты.
- @ads/@telemetry endpoints исключать из обычного пользовательского VK usage.
- mradx.net есть в ru-routing-dat VK, но рассмотренные источники не объясняют его роль: ambiguous.

## Ozon
ru-routing-dat объединяет marketplace, bank/finance, travel, seller, express/delivery, tech и CDN. Сводить их в один Ozon app bucket нельзя без смешения разных продуктов. ocdn.me, o-cdn.com, o-static.com пока относятся к Ozon ecosystem CDN, не автоматически к marketplace.

## Wildberries / RWB
Разделять marketplace, статическую доставку, RWB corporate, WB Pay/Bank, Wibes и рекламные/аналитические хосты. В v2fly Wildberries рекламные и analytics/Sentry endpoints помечены @ads и @telemetry.

## X5
Разделять Пятёрочку, Перекрёсток, Чижик, 5Post, Впрок и Около. X5 corporate/identity — семейство, не конкретный магазин. Источник отдельно предупреждает, что x5media.ru включает рекламу.

## Почему нельзя полагаться на имя CDN-провайдера
CloudFront, Akamai, Fastly, Cloudflare, Azure Edge и Google shared infrastructure обслуживают множество клиентов. По одному IP или факту наличия CDN-хоста в списке нельзя установить приложение.

## Правила для Nightfall
- Не использовать широкие parent suffixes CDN-провайдера как app rules.
- Хранить app-specific CDN namespaces отдельно от generic shared infrastructure.
- Для VK, Ozon, WB/RWB и X5 назначать отдельные app_id и при необходимости family_id.
- При конфликте hostname не выбирать «последний DNS ответ»; сохранять неоднозначность.
- Если hostname нельзя связать с конкретным сервисом, оставлять Unknown/Shared.

## Следующая проверка
1. Разобрать конкретные FQDN из DNS Observer на реальных устройствах.
2. Сопоставить их с apps.list и клиентским контекстом.
3. Подготовить тесты конфликтов YouTube vs Google Photos, VK vs VK Pay/Messenger, Ozon marketplace vs Bank/Travel/Seller, WB marketplace vs Wibes/Pay, X5 brand vs corporate.
4. Только после проверки подготовить reviewed app map.

## Результат первой ручной разметки (проверка CI 2026-12-11)

Классификатор применил вручную описанные правила к 6 174 вхождениям domain/full:
- service_domain: 375;
- service_cdn: 79;
- shared_platform: 229;
- separate_product: 59;
- ads_telemetry: 18;
- ambiguous: 12;
- unreviewed: 5 402.

Высокая уверенность у 728 вхождений. Это число вхождений, не число уникальных hostname. Большая часть каталога намеренно оставлена unreviewed: ручная разметка пока охватывает YouTube, VK, Ozon, Wildberries/RWB, X5 и несколько общих инфраструктурных/рекламных зон. Не следует трактовать этот пилот как полную классификацию всех 76 приложений.

CI успешно выполнил parser/classifier tests, flatten, сравнение с apps.list, ручную классификацию и загрузку отчёта. Результат — исследовательский CSV; он не подключён к runtime Nightfall.
