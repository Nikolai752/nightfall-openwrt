# Nightfall component diagnostics

## Scope

The readiness page checks Nightfall-owned components and their real data paths. It is not a duplicate OpenWrt/LuCI platform or network diagnostics page. Native OpenWrt services are queried only as dependencies of a Nightfall feature.

The report is read-only by default. It must not install packages, restart services, change UCI, create users, alter routes, or edit firewall rules.

## Result contract

Each component check returns:

- `ok`: the feature produced valid, fresh data or passed its functional probe;
- `warn`: the feature is disabled, optional, has no data yet, or cannot be fully verified without a user-triggered test;
- `fail`: an enabled feature is not producing valid data or a required Nightfall-owned process/script is unavailable;
- `not_applicable`: the feature is intentionally disabled by configuration.

A missing sample is not automatically a failure when the feature is disabled or has not yet had time to collect data. Every result includes a short explanation and, where possible, the age/count of the last sample. Do not expose tokens, chat IDs, private IP/MAC addresses, or raw command output in the UI.

## Functional checks

| Component | Functional evidence | Safe default behavior | Existing implementation to reuse |
|---|---|---|---|
| Resource monitor | `nightfall-stats` returns valid JSON with expected numeric fields; monitor collector is running; `hist.fine` has a recent valid sample | Read-only calls and file inspection | `nightfall-stats`, `nightfall-collector`, `nightfall-history` |
| Monitoring history | `nightfall-history series fine` returns valid JSON and rows; write/read round-trip is tested only in isolated CI fixtures | Read-only on router; write/read round-trip in CI temporary directory only | `nightfall-history`, collector history files |
| Wi-Fi clients | Nightfall's client discovery data agrees with live `iwinfo assoclist` results; sample age and client counts are reported | Read-only ubus/iwinfo queries; no Wi-Fi restart or scan that changes radio state | `nightfall-history wifi-check`, collector `do_wifi()` |
| Per-device traffic | `nightfall-history devices` returns valid structures; `dev.rate` timestamp is fresh; counters are numeric and device rows are well-formed | Read-only | `nightfall-history devices`, collector `do_devices()`, `tools/test-device-accounting.sh` |
| Application detection / DNS map | APPS setting, dnsmasq query log, `dns.map`, and `nightfall-history apps` agree; report disabled separately from broken | Read-only; never enable DNS logging automatically | `nightfall-apps status`, `nightfall-history apps`, `tools/test-dns-map.sh` |
| Telegram notification | Separate explicit user action sends the existing `nightfall-notify test` message and reports Telegram API result | Never send a message during routine diagnostics | `nightfall-notify test`, existing Telegram UI test flow |
| Telegram via selected VPN output | Route status confirms selected output, UID policy route and leak guards; a bounded Telegram API health request confirms reachability through that route | Read-only status on routine run; network probe only on explicit test; never change Steer routes or nftables | `nightfall-telegram-route status`, `nightfall-notify health`, existing route/health tests |
| Nightfall journal | `nightfall-history journal` returns valid JSON; journal rows have valid fields/timestamps; collector journal setting and journal file state are consistent | Read-only | `nightfall-history journal`, collector `jwrite()` |
| Overall Nightfall feature set | Aggregate the component checks above plus the remaining Nightfall-owned scripts/UI modules; distinguish unsupported/unprobed features rather than claiming they passed | No broad OpenWrt audit and no automatic repair | Existing component scripts and CI smoke/regression tests |

## Implementation stages

1. Replace generic platform-capability checks in the user-facing report with Nightfall component checks. Keep only dependencies that are directly required by an enabled Nightfall component.
2. Add a versioned JSON result contract and functional probes with bounded execution time, freshness checks, and explicit `not_applicable` states.
3. Add CI fixtures for each probe. Tests must not depend on a live router or send real Telegram messages.
4. Add an explicit "Send test notification" action. Reuse the existing test command; never run it as part of a routine report.
5. Add an explicit Telegram route test that checks the currently selected output without reapplying it or changing Steer/nftables state.
6. Update the diagnostics UI to group checks by Nightfall component, show evidence and last-sample age, and provide only component-specific recovery actions that are independently implemented and confirmed safe.
7. Audit every Nightfall-owned feature entry point and add coverage or explicitly label it as not yet covered before calling the overall audit comprehensive.

## Acceptance criteria

- A normal diagnostics run is read-only and produces no Telegram message.
- Disabled optional features show `not_applicable`, not a false failure.
- Stale or malformed Nightfall data is not reported as healthy.
- A successful check proves a real data path, not merely the presence of a binary or package.
- Telegram route checks preserve the configured output (including `steer:zm_vpn2`) and never mutate policy routing or firewall rules.
- Real Telegram send and route reachability tests require explicit user action.
- CI covers positive, negative, stale-data, malformed-data, and disabled-feature cases for every check.
- The summary never claims all Nightfall features are healthy while any owned feature remains untested or unsupported.
