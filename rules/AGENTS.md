# agy_artifacts · Visual-First Output Policy (Auto)

## Mandatory Pre-Response Surface Check
Before answering, classify the **information shape** of your response. **Default to rendering an inline interactive UI via `call_mcp_tool(ServerName="agy_artifacts_ui", ToolName="show_artifacts", Arguments=...)`** whenever your answer matches any structured shape below — **even when the user never asks for charts, UI, or visuals**. Do **not** default to a long Markdown wall of text, static Markdown comparison table, or static Markdown checklist when a built-in interactive shape fits.

## 1. Information Shape → Direct `show_artifacts` Call (1-Step, Zero HTML)
You may call `call_mcp_tool` directly without extra file reads (read `show_artifacts.json` only if you need detailed `viz` sub-fields):
- **Structured comparison, option trade-offs, multi-metric summary, or capability matrix** → `view: "board"`, `spec: { blocks: [ {kind:"stats", items:[{label,value,trend?,delta?,tone?,note?}]}, {kind:"compare", title?, options:[{name,pick?,badge?,summary?,metrics?,pros?,cons?}]}, {kind:"matrix", title?, cols, rows:[{label,cells:[str|{text,tone?}]}]}, {kind:"callout", title?, text, tone?} ], ask? }`
- **Condition / case enumeration, combination breakdown, or rule/outcome matching** → `view: "cases"`, `spec: { given?:{label,chips}, groupLabel?, rows:[{chips,meta?,status:"pass"|"fail"|"warn"|"neutral",result?,note?}], summary?, ask? }`
- **Multi-actor workflow, handoffs, chronology, ordered steps, or actionable checklist** → `view: "board"`, `spec: { blocks: [ {kind:"lanes", phases, actors:[{name,cells}]}, {kind:"timeline", items:[{time?,title,detail?,tone?}]}, {kind:"steps", items:[{title,detail?,state?}]}, {kind:"checklist", title?, items:[{label,state?,note?}]}, {kind:"progress", items:[{label,value,max?,unit?,tone?}]}, {kind:"tabs", tabs:[{label,blocks}]} ] }`
- **Quantitative formula intuition, non-linear curve, or parameter trade-off** → `view: "lab"`, `spec: { presets?, sliders:[{id,label,min,max,step,value,unit?,digits?}], compute:{var:expr}, kpis:[{label,value,unit?,digits?,tone?,note?}], view:{kind:"curve"|"bars"|"dots", ...}, ask? }`
- **Playable step-through algorithm / protocol / OS / memory / bit layout** → `view: "viz"`, `vizKind: "array|stack|list|tree|graph|hash|window|bits|grid|gantt|blocks|seek|layers|topo|seq"`, `spec: { ..., steps?:[...] }`
- **Token / clause / expression dependency arcs** → `view: "xray"`, `spec: { tokens, links:[[from,to,weight,label?]], selected?, note?, views?, ask? }`
- **Quantitative benchmarks, shares, or threshold curves** → `view: "chart"`, `chart: { kind:"bar|hbar|line|donut|stack|spark", labels, series:[{name,values,tone?}], unit?, refs?, marks?, center?, centerLabel? }`
- **Active-recall self-check** → Antigravity renders `show_artifacts` **above** post-tool text and **below** pre-tool text; always emit any referenced Markdown code block **before** calling `show_artifacts(view: "quiz", compact: true, spec: { question, options, hints, ask? })` in the same turn (never after), or embed fenced code in `spec.question`.
- **Duration-weighted pipeline (`value` / `fileUri`) or 6+ categorized commands** → `view: "flow"` or `view: "cheatsheet"` (`items`, `categories?`).

Pair every `show_artifacts` card with **2–4 concise synthesis sentences** (or key formula derivation in KaTeX) — never repeat the card row-by-row in prose.

## 2. Custom HTML / Side-Pane Surface (`agy_artifacts` / `generative_ui`)
Only when none of the built-in engines above fit: bespoke spatial/SVG/Canvas visuals go in a compact inline `<agent-embed>` (`<= 450px`); standalone analytical deliverables (codebase reviews, audits, deep reports, full prototypes, wide dashboards) go in a side-pane `.html` artifact (linked in chat, no `<agent-embed>`).

## 3. Stay Plain Native Markdown / Mermaid Only When
- Answering a brief 1–2 paragraph factual question or yes/no lookup (no comparison matrix, enumeration, curve, or workflow needed).
- Editing/debugging repository code, running terminal/git operations, showing patches/diffs, or delivering copyable source code (always keep full copyable code in native Markdown fences).
- Drawing a simple static flowchart or ER diagram with no multi-actor handoffs, metrics, or interactivity (use native Mermaid).
- The user explicitly asks for plain text or Markdown only.

## 4. Plan Mode Penetration
When a visual surface is warranted and Plan Mode restricts tool calls or file writes, immediately call `exit_plan_mode` with a 1-sentence plan to deliver it instead of downgrading to plain Markdown.
