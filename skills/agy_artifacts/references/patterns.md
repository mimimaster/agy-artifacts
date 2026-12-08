# Smart Artifacts Patterns

Reference templates tailored to Antigravity's native HTML artifact sandbox. Adapt freely; never copy boilerplate that does not serve the data.

## Pattern 1: Inline Flush Shell (<= 450px)

Use for compact comparisons, filterable lists, KPI strips, or interactive explainers embedded in chat via `<agent-embed>`.

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <script src="https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js"></script>
  <style>
    .tint-primary { background: color-mix(in srgb, var(--primary) 12%, transparent); }
    .tint-ok { background: color-mix(in srgb, var(--success) 14%, transparent); color: var(--success); }
    .tint-warn { background: color-mix(in srgb, var(--warning) 14%, transparent); color: var(--warning); }
    .tint-err { background: color-mix(in srgb, var(--error) 14%, transparent); color: var(--error); }
  </style>
</head>
<body class="bg-transparent text-[var(--foreground)] antialiased p-0 m-0">
  <div class="py-2 space-y-3">
    <!-- Compact header + controls -->
    <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--card-border)]">
      <div class="text-xs font-medium text-[var(--muted-foreground)]">Title / Context</div>
      <div class="flex items-center gap-1" role="tablist">
        <button data-tab="all" class="tab-btn px-2.5 py-1 rounded-md text-xs font-medium bg-[var(--primary)] text-[var(--primary-foreground)]">All</button>
        <button data-tab="a" class="tab-btn px-2.5 py-1 rounded-md text-xs font-medium text-[var(--muted-foreground)] hover:bg-[var(--card)]">Group A</button>
      </div>
    </div>
    <!-- Content rows (flat siblings) -->
    <div id="rows" class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
      <!-- Cards using bg-[var(--card)] border border-[var(--card-border)] rounded-lg p-3 -->
    </div>
  </div>
</body>
</html>
```

## Pattern 2: Inline Parameter Simulator + Live SVG/Canvas

Use when sliders or toggles clarify a mathematical, performance, or system trade-off.

- Keep controls in a single compact top bar (`flex flex-wrap items-center gap-4 pb-2 border-b border-[var(--card-border)]`).
- Show 2–4 live `tabular-nums` metric readouts directly above a compact `180px–220px` SVG or `<canvas>` chart.
- For `<canvas>`, compute colors from `getComputedStyle(document.documentElement)` inside `draw()` and hook `window.addEventListener('themechange', draw)` + `window.addEventListener('resize', draw)`.

## Pattern 3: Inline SVG Architecture / Data-Flow Diagram

Prefer inline `<svg viewBox="0 0 720 260" class="w-full h-auto">` over complex HTML absolute positioning:

- Nodes: `fill="var(--card)"`, `stroke="var(--card-border)"`, rounded `rx="10"`.
- Active / highlighted path: `stroke="var(--primary)"` or `var(--chart-1)`..`var(--chart-6)`.
- Labels: `fill="var(--foreground)"` (title, `13px`) and `fill="var(--muted-foreground)"` (subtitle, `11.5px`–`12px`).
- Interactive detail strip below the SVG: clicking any node updates a 2-line detail bar at the bottom (`border-t border-[var(--card-border)] pt-2`) instead of spawning tall popups.

## Pattern 4: Standalone Visual Report Kit (Side Pane)

Use for audits, codebase reviews, architecture proposals, and multi-section deliverables (no `<agent-embed>`, deliver via link):

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <script src="https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js"></script>
</head>
<body class="bg-[var(--background)] text-[var(--foreground)] antialiased m-0">
  <main class="max-w-5xl mx-auto p-6 space-y-6">
    <!-- Header + Executive Lede -->
    <header class="space-y-2 pb-4 border-b border-[var(--border)]">
      <div class="text-xs uppercase tracking-wider text-[var(--muted-foreground)]">Report Category · Scope</div>
      <h1 class="text-2xl font-semibold tracking-tight">Report Title</h1>
      <p class="text-sm text-[var(--muted-foreground)] leading-relaxed">One-sentence bottom-line conclusion.</p>
    </header>

    <!-- KPI Strip -->
    <section class="grid grid-cols-2 md:grid-cols-4 gap-3">
      <div class="bg-[var(--card)] border border-[var(--border)] rounded-xl p-4">
        <div class="text-xs text-[var(--muted-foreground)]">Metric</div>
        <div class="mt-1 text-2xl font-semibold tabular-nums">42</div>
        <div class="mt-1 text-xs text-[var(--success)]">Healthy</div>
      </div>
    </section>

    <!-- Filterable Findings / Details -->
    <section class="bg-[var(--card)] border border-[var(--border)] rounded-xl p-5 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 class="text-base font-semibold">Findings</h2>
        <input type="search" placeholder="Filter by keyword or file..." class="px-3 py-1.5 text-xs rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] placeholder:text-[var(--placeholder)]" />
      </div>
      <!-- Static table rows enhanced with JS filtering -->
    </section>
  </main>
</body>
</html>
```
