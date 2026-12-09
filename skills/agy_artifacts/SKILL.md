---
name: agy_artifacts
description: Author bespoke HTML/Canvas/SVG inline widgets (<agent-embed>) or standalone side-pane HTML deliverables (reviews, audits, reports, prototypes, dashboards) beyond the built-in show_artifacts MCP UI catalog. Do NOT activate for standard composable boards (stats/compare/matrix/steps/checklist/timeline/lanes/cases/tabs), labs, step-through viz, xray, quiz, or charts — call show_artifacts directly for those.
---

# agy_artifacts Authoring Protocol

Produce clean, theme-native, zero-dependency HTML artifacts using Antigravity's built-in renderer.

## 1. Delivery Mechanics (Mandatory)

1. Write a single self-contained `.html` file inside the active conversation's `<Artifact Directory Path>` using `write_file` (never via shell/python scripts, which bypass `ArtifactMetadata`), with:
   - `ArtifactMetadata: { UserFacing: true, RequestFeedback: false, Summary: "..." }`
2. Choose placement by height, spatial need, and explicit user intent:
   - **Inline (`<= 450px` default; up to `<= 680px` when the user explicitly says "直接在当前对话中..." for a mini-app/prototype)**: embed directly in your reply:
     ```markdown
     <agent-embed src="file:///<Artifact Directory Path>/<slug>.html"></agent-embed>
     ```
     Do **not** add a `height` attribute on `<agent-embed>` (it is ignored).
   - **Standalone (`> 450px` tall when inline is NOT requested, dense wide tables, full reports, multi-tab dashboards)**: do **not** emit `<agent-embed>`; reference the artifact with a clickable `[Title](file:///<Artifact Directory Path>/<slug>.html)` link in your reply.

## 2. Host Sandbox & Theme Contract

- **Tailwind CSS only**: The only allowlisted external asset is:
  ```html
  <script src="https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js"></script>
  ```
  All other external CDNs, fonts, scripts, images, and network fetches are blocked by CSP. Use inline `<svg>`, `<canvas>`, and vanilla JS instead.
- **Semantic Theme Tokens (Auto Light/Dark)**:
  Use Antigravity's injected CSS variables — **NEVER** hardcode dark/light color classes or dark hex panel backgrounds (`bg-slate-900`, `text-white`, `#0b0f14`, `#111827`, `#fff`) because light-mode `var(--foreground)` dark text becomes invisible on hardcoded dark containers! Never declare fallback overrides on `:root` or use `--vscode-*`/`--app-*`:
  - Surfaces: `--background`, `--content`, `--card`, `--sidebar`
  - Borders: `--card-border`, `--border`
  - Text: `--foreground`, `--muted-foreground`, `--placeholder`, `--code-foreground`
  - Accents & Status: `--primary`, `--primary-foreground`, `--secondary`, `--secondary-foreground`, `--accent`, `--link`, `--success`, `--warning`, `--error`
  - Chart series: `--chart-1` through `--chart-6`
  - Soft status/accent tints: `color-mix(in srgb, var(--primary) 12%, transparent)` (works for `--success`, `--warning`, `--error`, `--chart-*`).
- **Canvas2D, 3D & Live Theme Sync Safety (Critical)**:
  - Canvas2D `ctx.strokeStyle` / `ctx.fillStyle` **CANNOT** parse `var(--...)` or `color-mix(...)` — invalid strings silently draw nothing! Always resolve real colors via `getComputedStyle(document.documentElement).getPropertyValue('--chart-1').trim() || '#2563eb'`, guard `canvas.width > 0 && canvas.height > 0` before drawing, redraw on `window.addEventListener('themechange', draw)`, and prefer crisp inline `<svg>` over `<canvas>` for curves/diagrams whenever possible.
  - **Interactive 3D Models (No Blank WebGL)**: For 3D explainers (rotate/zoom/explode/cutaway), prefer a deterministic **Canvas2D 3D projection engine** (3D rotation matrix + depth-sorted painter's-algorithm shaded polygons/cylinders + crisp outlines) over raw hand-written WebGL 1.0 shaders, which frequently produce blank meshes on macOS Metal/ANGLE due to `pow(0.0, y)` returning `NaN`, `UNSIGNED_SHORT` index overflow, or winding bugs. If using WebGL, NEVER pass `0.0` into `pow()` (always clamp `pow(max(x, 1e-4), p)`).
- **Sizing & Side-Pane Responsive Guard (Critical)**:
  - Inline viewport hard ceiling is `800px`; design tightly for `<= 450px` (or `<= 680px` when user explicitly asks for an inline app) so nothing clips or spawns nested scrollbars. Give inline roots small horizontal breathing room (`px-1`).
  - Antigravity's standalone side-pane viewer is typically **`600–720px` wide** (not full desktop `1440px`): **ALWAYS** add `flex-wrap` and `min-w-0` to top toolbars, filter bars, and search inputs so controls wrap cleanly instead of overlapping at `640px`.
  - **Never** put `h-screen`, `min-h-screen`, `100vh`, or `height: 100%` on ANY artifact root container (inline OR standalone — iframe heights derive from content, causing collapse or infinite height ratcheting!).
- **Research Budget Guard**:
  - Before authoring data-heavy HTML artifacts (shopping comparisons, travel itineraries), cap `search_web` calls to **at most 4–6 targeted queries** — do not spiral into dozens of scraping steps. If embedding external product photos, convert them to compact inline WebP `data:image/webp;base64,...` (since external `<img src="https://...">` is blocked by CSP).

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
