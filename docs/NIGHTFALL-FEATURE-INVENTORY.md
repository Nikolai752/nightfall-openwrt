# Nightfall feature inventory and functional diagnostic plan

Branch: `feature/system-readiness` (PR #249). This inventory is based on the Nightfall-owned executables in `root/usr/libexec` and their documented command interfaces. It defines what must be proven before a component can be reported healthy; it does not claim that these checks are already implemented.

## Diagnostic contract

- The routine report is read-only. It must not toggle features, write UCI, restart services, create/restore backups, send Wake-on-LAN packets, run a speed test, install updates, or change firewall/routing state.
- A disabled feature is `not_applicable`. A feature with no first sample or no configured target is `warn` where appropriate, not automatically `fail`.
- `ok` requires functional evidence from the feature's own data path, not just an executable or package check.
- Active tests with side effects must be separate, explicit user actions and clearly identify the effect before execution.
- UI output must redact credentials, tokens, chat identifiers, private device addresses, and raw command output.

## Implementation status in PR #249

The current checker implements read-only probes for the following areas:

- Resource monitor, monitoring history, Wi-Fi client discovery, per-device traffic, application accounting/DNS-map presence, Telegram configuration/route status, and Nightfall journal read path.
- Device blocking: reads device and group JSON; when devices are actively blocked, verifies the inet nightfall forward chain and that each active MAC appears in the live nft table. With no active blocks, reports that enforcement is not currently exercised rather than claiming it was tested.
- Guest Wi-Fi timer: reads timer state and eligible AP candidates; validates stored deadlines against the current time and checks that referenced APs are still enabled in the read-only wireless UCI view. It never runs tick, on, or off.
- DNS statistics: reads nightfall-dns top, validates the JSON/status and distinguishes a populated query log from an enabled but empty log.
- Security center: validates the nightfall-sec summary data path and distinguishes security findings from a failed diagnostic.
- Theme updater: validates installed version.json and the updater's local status; it deliberately does not call the network-fetching check command or start an update.
- Backup integrity: inspects existing nightfall-backup-*.tar.gz archives with the backup utility's read-only list/manifest/checksum path. It never creates or restores an archive.

The application/DNS-map probe currently checks the Nightfall apps status and history output plus whether DNS log/map data exists. Full map freshness, hostname-to-application matching and rule-precedence verification still require the dedicated deterministic DNS-map fixtures and remain a separate follow-up. Likewise, no live block/unblock, guest timer tick, update install, backup creation, or restore is run by the routine report.

CI fixtures for the new checks cover populated, empty, malformed and failure states where applicable. Their workflow result is pending; these probes must not be treated as CI-verified until the current PR checks complete.
## Component inventory

| Nightfall feature | Existing implementation / read-only evidence | Functional proof required | Side-effecting test (explicit only) |
|---|---|---|---|
| Device blocking and schedules | `nightfall-block list`, `groups`, `log`; nft table `inet nightfall`; `/etc/nightfall-block.list`, device/group metadata | Parse device/group records; compare enabled/manual/schedule/quota state with the Nightfall nft sets/chains and recent event log; detect stale/missing rules without applying them | Block/unblock a dedicated test device only; never touch a real device during routine diagnostics |
| Guest Wi-Fi timer | `nightfall-guest status`, `cands`; `/etc/nightfall-guest.list`; UCI `wireless` sections | Validate each timer entry references a real `wifi-iface`, has a valid future expiry, and matches the configured enabled/disabled state; verify expired entries are handled by collector tick | Enable/disable a selected guest SSID for a short timer only after explicit confirmation; this interrupts clients |
| DNS statistics | `nightfall-dns top`; dnsmasq `logqueries`; `logread` | Validate JSON schema, query totals, record freshness and consistency between enabled state and actual dnsmasq query records; empty log is warn when just enabled | No write test; do not enable DNS query logging automatically |
| DNS application map | `nightfall-dns-map`; system and user `apps.list`; `/tmp/nightfall/dns.map` | In CI, feed deterministic dnsmasq query/reply fixtures and verify hostname-to-app matching, TTL/age expiry, user-rule precedence, deduplication and bounded output; on router validate schema, timestamps and that mappings use retained hostnames | No synthetic live DNS requests during routine diagnostics |
| Security center | `nightfall-sec summary`, `updates`; Wi-Fi encryption, listening sockets, security settings and nft-based temporary address blocks | Validate summary schema and each reported finding against live UCI/proc/nft evidence; ensure update findings distinguish available updates from scan errors; verify temporary block records and expiry | Add/remove a test block only with explicit confirmation; never alter security settings automatically |
| Wake-on-LAN | `nightfall-wol check`; LAN interface selection and available send methods | Verify at least one supported sender is executable and the LAN broadcast interface can be resolved; report capability separately from target reachability (WoL cannot prove a sleeping device received a packet) | Send magic packet only after user selects a saved device and confirms |
| Theme updater | `nightfall-update check`, `status`; installed `version.json`; release metadata, archive checksum and optional signature | Check version JSON schema, compare installed/latest versions, validate update metadata and report status age/state; CI tests checksum/signature failure, interrupted download, install failure and rollback result | Download/install only via explicit update action; diagnostics must never start `run` |
| Backup and restore | `nightfall-backup create`, `list`, `restore` preview/apply; mount information and backup manifest | Read-only: validate destination availability, list existing archives, inspect archive paths/manifest/checksum and confirm required files are present; CI performs create→inspect→restore round-trip in temporary roots | Creating a backup writes an archive; restoring mutates router config. Keep both outside routine diagnostics and require explicit confirmation |
| Internet speed test | `nightfall-speed` and `/tmp/nightfall/speed.log` | Validate latest result row fields, timestamp, status and numeric values; report stale/missing measurements distinctly from failed measurement | Starting a test downloads data and consumes bandwidth; run only after explicit user action |
| Network diagnostics | `nightfall-diag check`, `ping`, `trace`, `route`, `dns`, `bloat` | Validate check output and distinguish local configuration, DNS resolution, reachability and route failures; never treat one ping as proof of full network health | Trace/bloat or target probes only on explicit request; bounded time and traffic |
| Device and app traffic / monitoring | `nightfall-history devices`, `apps`, resource and history commands; collector output | Validate counters, timestamps, monotonicity/reset handling, device attribution, DNS-map attribution and data freshness; cover zero traffic and counter rollover in CI | Routine checks read only |
| Configuration and customization | `nightfall-config get`, `disks`; prefs/logo/background JSON | Validate effective config against schema/defaults, parse customization JSON, check persistence destination/mount and readable files without rewriting them | Set/reset/logo/background changes remain user actions |
| Nightfall journal and logs | `nightfall-history journal`, `nightfall-log read`; collector journal writer | Validate record schema, timestamps, ordering, retention and read path; compare journal setting with actual records | Write/read round-trip in CI temporary directory; no synthetic log entries on router |
| Telegram bot and widgets | `nightfall-bot` status/report/widget/clients/traffic/apps/speed/guest/block/backup/update handlers | CI stubs every read-only handler and verifies payload schema, error handling, authorization and command routing; route and delivery evidence are reported separately | Sending a real notification, changing a device, restarting a service, creating backup, or updating requires explicit action |

## Implementation order

1. Add read-only checks for device blocking, guest Wi-Fi timer, DNS statistics/map, security, Wake-on-LAN capability, updater metadata, backup archive inspection, speed-test history, network diagnostics, configuration and journal.
2. Add deterministic shell fixtures for valid, disabled, empty, stale, malformed and inconsistent states. Reuse the scripts' `NF_*` test overrides wherever present.
3. Add isolated integration tests: DNS map fixtures; block/nft state fixtures; backup create/list/restore in a temporary root; updater download/checksum/signature/rollback fixtures; history/journal write/read in a temporary directory.
4. Add explicit action controls only for tests that send traffic or mutate state. Display the target and expected impact before the user confirms.
5. Audit all LuCI views, RPC methods and bot handlers against this inventory. Every Nightfall-owned feature must be marked covered, not applicable, or not yet covered.

## Acceptance criteria

- No routine check changes router state or sends network traffic beyond bounded read-only status queries.
- No component is green solely because its script exists.
- Findings include evidence, last update/sample age and a useful explanation.
- CI tests both success and failure paths, including malformed and stale data.
- The overall result cannot say "all Nightfall components healthy" while any Nightfall-owned module is not covered.
- OpenWrt/LuCI-native functionality is not duplicated as a separate Nightfall feature check; it is inspected only when a Nightfall component depends on it.
