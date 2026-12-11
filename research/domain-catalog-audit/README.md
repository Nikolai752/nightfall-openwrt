# Nightfall domain catalog audit (research only)

This workflow is isolated from runtime code. It does not modify apps.list, router configuration, PR #294, or main.

- Recursively resolves include dependencies from v2fly/domain-list-community and ru-routing-dat.
- Preserves rule types, rule attributes, affiliations, include filters, source paths, line numbers and dependency chains.
- Implements v2fly selective inclusion: @attr requires the attribute; @-attr excludes it. These are selection filters, not attributes added to included rules.
- Detects cycles and missing includes; keeps duplicate occurrences and reports exact overlaps.
- Flags likely CDN/infrastructure and tracking/telemetry patterns for manual review only.

Run tests: python -m unittest discover -s research/domain-catalog-audit/tests -v
Run audit: python research/domain-catalog-audit/build_catalog.py --sources research/domain-catalog-audit/data/sources.json --out audit-output

Outputs are research evidence, not an apps.list import. Shared infrastructure and broad source categories require manual validation and DNS Observer evidence.
