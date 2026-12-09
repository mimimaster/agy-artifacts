# Changelog

All notable changes to `agy_artifacts` are documented here.

## v0.10.3 (2026-12-09)
- **Principle-driven proactive routing**: Aligned `rules/AGENTS.md`, `sidecars/panel/state-manager.mjs`, and `mcp/server.mjs` with a clean visual-for-understanding principle for explanatory and analytical answers, introduced the `Code beside a visual` rule (so delivering copyable code no longer suppresses visuals), and clarified `Plan Mode Penetration` for explanatory questions while keeping genuinely brief answers in plain Markdown.

## v0.10.2 (2026-12-09)
- **Eliminate premature header-only height race**: Guarded `syncHostSize` against reporting placeholder height before `payload` arrives or before async kit figures (`viz`, `chart`, `lab`, `quiz`, `xray`) stamp their `-ready` attributes, and added a `visibilitychange` re-sync hook so cards never get stuck collapsed to header height.

## v0.10.1 (2026-12-09)
- **Zero-jitter inline sizing**: Eliminated the `sa-clamped` ↔ `ResizeObserver` scrollbar oscillation loop with a `+8px / -2px` hysteresis band, `300ms` toggle lock, and single `html` scroll container.
- **Auto-compacting tall boards**: Extended `autoCompactBlocks` with chat-column height estimation so multi-block boards (e.g. 4-option `compare` + `matrix`) automatically fold into clean segmented tabs and stay unfolded inline.
- **Open-source polish**: Added Quiet UI showcase screenshots (`assets/screenshots/`), bilingual `README.md` / `README.en.md`, `CHANGELOG.md`, updated `show-artifacts-spec.md`, and enforced cross-file version parity in `scripts/check.mjs`.

## v0.10.0 (2026-12-09)
- **Quiet UI visual refresh**: Redesigned built-in `show_artifacts` surfaces (`app.css`, `board.css`, `views-extra.css`) to a unified Linear / Vercel / Apple editorial aesthetic — segmented controls replacing solid black pills, 1px hairline-divided KPI strips, editorial matrix tables with 6px semantic dots, 2-column aligned compare metrics, left-rail callouts, aligned `cases` row notes, and top-aligned accent sliders.

## v0.9.1 (2026-12-09)
- Added Canvas2D 3D projection & WebGL `pow()` NaN safety guidelines plus `640px` side-pane toolbar wrapping rules in `skills/agy_artifacts/SKILL.md`.

## v0.9.0 (2026-12-09)
- Added `view: "form"` interactive chat intake forms with MCP `sendMessage` submission.
- Added multi-question `quiz` drill sets with accuracy stats and weak-topic diagnosis.
- Added clickable architecture explorer for `vizKind: "topo"` (service zones, chain tabs & node detail drawer).
- Added grouped multi-series `chart` (`hbar`), enhanced `lab` (`if/gt/lt` & curve key points), and grouped priority `checklist` (`P0/P1/P2`).

## v0.8.0 – v0.8.1 (2026-12-08)
- Added composable `view: "board"` with 13 zero-`eval` UI primitives and automatic multi-section tab compaction.
- Hardened stringified JSON normalization, matrix column alignment, and proactive visual-first routing.

## v0.7.0 (2026-12-08)
- Added `view: "cases"` sample-space & condition enumeration breakdown view.

## v0.6.0 (2026-12-08)
- Initial open-source release with 7 interactive engines (`lab`, `viz`, `xray`, `quiz`, `chart`, `flow`, `cheatsheet`), zero-injection sidecar control panel, and `<agent-embed>` skill.
