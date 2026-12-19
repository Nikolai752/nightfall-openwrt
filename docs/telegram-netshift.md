# Telegram via Forkozz / NetShift

Forkozz (Zapret Manager) is based on NetShift, not Forkop. Nightfall uses NetShift's per-section Mixed Proxy mechanism. Sources: https://github.com/StressOzz/Zapret-Manager and https://github.com/yandexru45/netshift (README, Mixed Proxy; source: netshift/files/usr/bin/netshift, configure_section_mixed_proxy).

1. Configure a proxy or VPN section in Forkozz/NetShift, enable its Mixed Proxy, and apply it in that manager. Use authentication where available and ensure your firewall does not expose it to untrusted clients. Nightfall never creates a listener or edits the manager.
2. In Monitor → TG Bot → Route → Proxy, refresh outputs, select the section and apply. Send the test message.
3. The saved selector is `netshift://netshift/SECTION` (or `netshift://forkozz/SECTION`); the address, port and authentication are resolved locally from the generated sing-box configuration on each notification invocation. Credentials are not sent to LuCI or written to curl arguments.
4. Only ready, IPv4, locally bound TCP Mixed Proxy inbounds with an explicit matching outbound and a live sing-box listener are offered. Disabled sections, direct fallback selectors, invalid mappings and missing authentication fail closed at the proxy selection level. This does not independently verify the upstream VPN's own egress or all custom sing-box rules.
5. Native transparent routing, automatic listener creation, IPv6-only listeners and unsupported custom outbound graphs are out of scope for this experimental adapter. It does not change Steer support or test-all-VPN matrix. Real device testing is required.

Thanks to @yandexru45 and the NetShift contributors, and @StressOzz for documenting Forkozz in Zapret Manager.
