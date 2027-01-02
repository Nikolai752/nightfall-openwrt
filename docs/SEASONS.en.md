# Nightfall · Four seasons around one lake

Open **Personalization → Appearance → Seasons**. A thumbnail immediately selects the background and the star favorites it. All four seasons use the same lakeside scene with a shore, bridge and cottage. The sign-in screen has a separate seasonal effect, which does not replace the chosen login background.


![Four seasonal landscapes](media/seasons-v1.33.3.jpg)

[Mobile / Телефон / 手机](media/seasons-mobile-v1.33.3.jpg) · Screenshots are from a browser demonstration with synthetic interface elements.

## Settings

| Option | Behavior |
| --- | --- |
| Season | Auto follows the browser calendar (Northern Hemisphere). A different manually selected season uses its middle month. |
| Time of day | Auto uses the local clock; Follow theme matches light/dark UI. Day or night can be fixed. |
| Weather | Random simulates weather locally, Clear disables precipitation, Real uses the selected city or coordinates. |
| Animals | Controls wildlife including butterflies, fireflies, fish and penguins. |
| Interactivity | Controls pointer/touch responses, snow clearing and snowman building. Autonomous wildlife can appear even with interactivity disabled. |
| Performance | Automatic, economy, standard or maximum. |

**Real weather and privacy.** Only Real seasonal weather or the separate Weather background needs external weather requests to Open-Meteo, with wttr.in as a possible fallback. The browser sends coordinates rounded to two decimals; forecasts are cached for 30 minutes. Random and Clear do not need seasonal forecast requests. Coordinates use the existing theme preferences; no additional router service is needed.

Across all seasons and ordinary backgrounds, collapsed sidebar flyouts follow the theme material: Liquid Glass uses translucent glass with the selected blur and a readability tint, macOS uses its frosted material, and Fluent stays opaque. A separate decorative layer samples the actual page backdrop; menu items and hit targets remain native. Turning glass off gives an opaque flyout. Expanded and mobile navigation are unchanged.

## What the seasons do

| Season | Landscape and actions |
| --- | --- |
| Spring | Blossom, fresh greenery, birds, butterflies, frog, occasional hare and snail (visible longer in rain). Touch a branch, water or ground: water makes ripples and land scatters petals. |
| Summer | Duck family, fish, flowers, clouds, storms and nighttime fireflies. Daytime butterflies appear near flowers independently: a first flight after 6–13 active scene seconds, then occasional 5–7-second flights. Economy mode draws fewer butterflies. Ground taps independently attract butterflies by day or fireflies at night. Water taps attract fish without leading them onto the shore. |
| Autumn | Natural deciduous trees rooted in the actual bank, falling leaves, squirrel, hedgehog and occasional swimming beaver. Ground taps scatter leaves; only water taps make ripples. Existing mushroom and leaf-pile reactions remain when their conditions are met. |
| Winter | Snowman building, deep drifts, firs on double tap, garland, blizzards, stars and aurora. Fir snow sheds smoothly and returns after the pointer leaves; penguins skate further behind cards on the ice. |

Choose unobstructed space between cards. Water, ground, islands and bridges are distinguished; a return drag or native LuCI control press is not a land/water tap. The login screen uses decorative seasonal effects and its winter workshop. Small landscape weather events occur after 30–90 active seconds, larger ones after 3–5 minutes. Autonomous butterflies use their own bounded cycle inside the same renderer.

## Winter and Snow Workshop

Snow follows the top edge of rounded cards inside LuCI. On wide sign-in forms, the snow cap no longer grows thicker with the width of the form and tapers off at its edges. Drift height, accumulation and clearing controls are unchanged.

**Interactive snow** offers snowfall 0–100%, wind 0–100% and snowdrift height 10–200%. At 200%, the bottom bank is especially deep while remaining responsive to the viewport; target heights through 150% and card-top snow are unchanged. Bottom snow begins as a thin layer and builds gradually according to intensity; 0%, or Clear/Real weather without snowfall, adds no new snow. At 55% intensity, the layer reaches the 100% target in about 30 seconds and the 200% target in about 95 seconds of active scenery. The bottom snowbank and snowmen form one continuous foreground layer without rectangular gaps. Deep snow can temporarily hide a label; move the pointer to clear it. Native buttons and links continue to work; on a phone, lower the snow depth in settings if needed. The sidebar retains native transparent controls and adapts label/icon ink above white snow. Changing the slider or rotating the screen preserves the current snow field; reloading starts a new thin layer. Gallery and Constructor open Snow Workshop. See the [Snow Workshop guide](WINTER-BLUE.en.md): 85 characters, favorites, eight fourth-snowball options including random selection, eleven cursor effects, four aurora hues, stars, blizzards, garland, peeking animals and optional random events. Snow on cards still occasionally slides off by itself.

[Snowdrift accumulation over time](media/snow-growth-v1.33.3.jpg) (actual frames at 55% intensity).

[Foreground bank and clearing a label with the mouse](media/snow-clearing-v1.33.3.jpg) (actual demonstration at 200%, synthetic data).

## Performance and saved preferences

Auto simplifies effects on narrow screens and lower-powered devices. The target is 20 fps in economy, 30 in standard and up to 60 in maximum mode; actual performance depends on the device and workload. Trees and wildlife artwork are cached and particle counts are bounded. Hidden tabs stop the main render loop; reduced motion or disabled animation leaves a static frame. No new router service runs.

General seasonal choices use the existing theme preference store. Snowman selection, favorites and styles remain local to the current browser. Older profiles are not deleted, but the separate village, train, tasks, currency, games and device mappings are no longer used. Seasonal rendering does not interfere with traffic accounting or the production updater. A separate v1.33.3 improvement adds an [aggregate three-minute client speed series in RAM](traffic-accounting.en.md#three-minutes-of-client-speed) without changing accumulated history storage rules. After installing, reload LuCI without cache (Ctrl+F5 on desktop; reopen the page or web app on phones).

[Snow Workshop](WINTER-BLUE.en.md) · [FAQ](../FAQ.en.md) · [Русский](SEASONS.md) · [简体中文](SEASONS.zh-CN.md)
