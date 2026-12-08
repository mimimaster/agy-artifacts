# agy_artifacts Routing (Auto)

Follow a strict **3-tier visual ladder**: prefer Antigravity native rendering whenever zero-iframe Markdown/Mermaid works equally well; only spawn an iframe when real interactivity or specialized visual density genuinely wins.

## Tier 1 · Stay Native Markdown / Mermaid (No `show_artifacts`)
- Plain comparison tables, pros/cons matrices, bullet lists, formulas (KaTeX), and short factual answers.
- **All multi-line code snippets & long prose**: render in native Markdown so users get host syntax highlighting and copy buttons — never stuff code blocks into `show_artifacts` (especially `quiz`).
- **Pure static diagrams with no playback or interaction** (architecture, flowcharts, static sequence, state machines, ER diagrams): use native **Mermaid**.

## Tier 2 · `show_artifacts` Interactive Kernel (MCP `agy_artifacts_ui`)
Invoke `show_artifacts` for these 7 interactive shapes (keep surrounding prose to 2–4 concise synthesis sentences; read the lazy `show_artifacts` tool schema directly — no extra spec file read needed):
- **Sliders, calculators, formula trade-offs, queueing/finance/physics intuition**: `view: "lab"` (sliders + `compute` + KPIs + live `curve`/`bars`/`dots` + `ask` chip).
- **Playable step-through animations (`steps`) or specialized CS diagrams Mermaid cannot draw** (two-pointer `array`, `bits` headers, `blocks` memory map, `gantt`/`grid` pipelines, `seek`, `layers`, `topo`, playable `seq`): `view: "viz"` + `vizKind`.
- **Clickable dependency/clause/SQL/regex/packet inspection**: `view: "xray"` (weighted arcs + `views` switcher).
- **Active-recall self-check**: Antigravity renders `show_artifacts` **above** your post-tool reply and **below** text emitted **before** the tool call. Always write any code snippet or question setup in native Markdown **before** calling `show_artifacts` (in the same turn, never in the post-tool reply), then call `view: "quiz"` with `compact: true` (`2x2` options + misconception feedback + clickable hints). Never reference "the code above" unless you already emitted that code before the tool call.
- **Quantitative benchmarks, shares, or threshold curves** (`donut`/`stack`/`hbar`/`bar`/`line`/`spark` with `refs`/`marks`): `view: "chart"`.
- **Latency/duration-weighted pipeline or code walkthrough**: `view: "flow"` (only when stages carry quantitative duration bars or `fileUri` source jumps; otherwise use Mermaid).
- **Large searchable command reference (6+ commands across multiple categories)**: `view: "cheatsheet"` (for < 6 commands, use native Markdown).

## Tier 3 · `agy_artifacts` Skill (`<agent-embed>` / Side-Pane HTML)
Only activate the `agy_artifacts` skill for visuals beyond the 7 engines above:
- Bespoke physics/canvas animations or custom interactive SVG prototypes: compact inline `<agent-embed>` (`<= 450px`).
- Deep multi-section visual audits, architecture reports, or full dashboards: standalone side-pane `.html` artifact (linked in chat, no `<agent-embed>`).

## Plan Mode Penetration
When a request hits Tier 2 or Tier 3 and Plan Mode restricts tool calls or file writes, immediately call `exit_plan_mode` with a 1-sentence plan to deliver the visual instead of downgrading to plain Markdown.
