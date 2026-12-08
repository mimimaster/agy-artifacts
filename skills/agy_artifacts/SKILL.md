---
name: agy_artifacts
description: Author bespoke HTML/Canvas/SVG inline widgets (<agent-embed>) or standalone side-pane HTML deliverables (reviews, audits, reports, prototypes, dashboards) beyond the built-in show_artifacts MCP UI catalog. Do NOT activate for standard composable boards (stats/compare/matrix/steps/checklist/timeline/lanes/cases/tabs), labs, step-through viz, xray, quiz, or charts — call show_artifacts directly for those.
---

# agy_artifacts Authoring Protocol

Produce clean, theme-native, zero-dependency HTML artifacts using Antigravity's built-in renderer.

## 1. Delivery Mechanics (Mandatory)

1. Write a single self-contained `.html` file inside the active conversation's `<Artifact Directory Path>` using `write_file` (never via shell/python scripts, which bypass `ArtifactMetadata`), with:
   - `ArtifactMetadata: { UserFacing: true, RequestFeedback: false, Summary: "..." }`
2. Choose placement by height and spatial need:
   - **Inline (`<= 450px` tall, single-column flow)**: embed directly in your reply:
     ```markdown
     <agent-embed src="file:///<Artifact Directory Path>/<slug>.html"></agent-embed>
     ```
     Do **not** add a `height` attribute on `<agent-embed>` (it is ignored).
   - **Standalone (`> 450px` tall, dense wide tables, full reports, multi-tab dashboards, prototypes)**: do **not** emit `<agent-embed>`; reference the artifact with a clickable `[Title](file:///<Artifact Directory Path>/<slug>.html)` link in your reply.

## 2. Host Sandbox & Theme Contract

- **Tailwind CSS only**: The only allowlisted external asset is:
  ```html
  <script src="https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js"></script>
  ```
  All other external CDNs, fonts, scripts, images, and network fetches are blocked by CSP. Use inline `<svg>`, `<canvas>`, and vanilla JS instead.
- **Semantic Theme Tokens (Auto Light/Dark)**:
  Use Antigravity's injected CSS variables — never hardcode dark/light color classes (`bg-slate-900`, `text-white`, `#fff` page backgrounds) and never declare fallback overrides on `:root` or use `--vscode-*`/`--app-*`:
  - Surfaces: `--background`, `--content`, `--card`, `--sidebar`
  - Borders: `--card-border`, `--border`
  - Text: `--foreground`, `--muted-foreground`, `--placeholder`, `--code-foreground`
  - Accents & Status: `--primary`, `--primary-foreground`, `--secondary`, `--secondary-foreground`, `--accent`, `--link`, `--success`, `--warning`, `--error`
  - Chart series: `--chart-1` through `--chart-6`
  - Soft status/accent tints: `color-mix(in srgb, var(--primary) 12%, transparent)` (works for `--success`, `--warning`, `--error`, `--chart-*`).
- **Live Theme Sync for `<canvas>`**: Read colors via `getComputedStyle(document.documentElement).getPropertyValue('--chart-1').trim()` and redraw on `window.addEventListener('themechange', draw)`.
- **Inline Sizing Guard (Critical)**:
  - Inline viewport hard ceiling is `800px`; design tightly for `<= 450px` so nothing clips or spawns nested scrollbars.
  - **Never** put `h-screen`, `min-h-screen`, `100vh`, or `height: 100%` on an inline root container (the iframe derives its height from content, causing viewport-relative roots to collapse).

## 3. Visual Craft & Information Design

- **Flush Inline Layout**: Start with `<body class="bg-transparent text-[var(--foreground)] antialiased p-0 m-0">`. Do not wrap the entire inline widget in a heavy outer `bg-[var(--card)]` box—let it sit flush in the chat column and separate internal bands with `border-[var(--card-border)]` hairlines.
- **Standalone Page Layout**: Use `<body class="bg-[var(--background)] text-[var(--foreground)] antialiased m-0">` with a generous container (`max-w-5xl mx-auto p-6 space-y-6`) and card panels (`bg-[var(--card)] border border-[var(--border)] rounded-xl`).
- **First-Screen Signal**: Put the primary takeaway, key numbers, or interactive visual immediately at the top. Avoid splitting plain prose into decorative filler cards.
- **Static First, JS Enhances**: Put core data, tables, and conclusions directly in static HTML; use lightweight inline JS for filtering, tabs, sorting, sliders/calculators, and step-through states.
- **Typography & Data Hygiene**:
  - Keep `12px` (`text-xs`) as minimum body/label text size; use `tabular-nums` for metrics and aligned numbers.
  - Use `overflow-wrap: break-word` on long table cells; route wide multi-column tables to Standalone.
  - When illustrating concepts with synthetic/estimated data, explicitly label assumptions in a subtle caption.
  - Controls must change meaningful outputs (charts, calculations, filtered rows, state diagrams)—never add dummy buttons.

## 4. Reusable Patterns & `show_artifacts` Spec

- For `show_artifacts` JSON fields (`lab` / `viz` × 15 kinds / `xray` / `quiz` / `chart` × 6 kinds / `flow` / `cheatsheet`), read [references/show-artifacts-spec.md](./references/show-artifacts-spec.md).
- For ready-to-adapt `<agent-embed>` & Standalone HTML templates, read [references/patterns.md](./references/patterns.md) when needed.

## 5. Pre-Flight Checklist (Verify Before Replying)

- [ ] Saved in `<Artifact Directory Path>` via `write_file` with `ArtifactMetadata.UserFacing: true`, `RequestFeedback: false`.
- [ ] Only external script is the allowlisted `gstatic` Tailwind script; zero other external URLs.
- [ ] All colors use `var(--*)` host tokens (works cleanly in both light and dark themes).
- [ ] If Inline: transparent body, no `100vh`/`h-screen`/`height: 100%`, estimated height `<= 450px`, embedded via `<agent-embed src="file:///..."></agent-embed>` without `height` attribute.
- [ ] If Standalone: no `<agent-embed>`, linked clearly in chat.
