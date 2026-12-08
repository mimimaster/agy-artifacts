# agy_artifacts Routing (Auto)

## Decision Criteria
Choose the presentation that lets the reader **scan, understand, compare, explore, and act on** the information. Proactively use an interactive or visual surface whenever spatial layout, visual encoding, structured comparison, enumeration, chronology, step-through state, or live parameter exploration communicates better than a Markdown wall of text — **even without an explicit UI request**.

## Choosing the Surface
- **Ordinary Markdown / Mermaid**: Short answers (1–2 paragraphs), direct code edits or debugging, patches/diffs, copyable code snippets (always keep full code and commands to copy in native Markdown fences), or simple static flowcharts / ER / architecture diagrams where Mermaid is cleaner.
- **Inline Interactive UI (`show_artifacts` · MCP `agy_artifacts_ui`)**: Default proactive visual surface embedded in the conversation. Read the lazy `show_artifacts` tool schema directly (no extra spec file needed), pick the component shape that fits the content, and pair it with 2–4 concise synthesis sentences (never repeat the widget row-by-row in prose):
  - **Composable structured UI (`view: "board"`)**: combine any mix of 13 zero-eval UI primitives (`stats`, `progress`, `callout`, `kv`, `compare`, `matrix`, `steps`, `checklist`, `timeline`, `lanes`, `cases`, `chart`, `tabs`) for metrics, option trade-offs, capability heat maps, ordered steps, interactive checklists, chronologies, multi-actor handoffs, enumerated conditions/cases, or multi-angle tabs (`view: "cases"` also works as a direct shorthand).
  - **Live parameter exploration (`view: "lab"`)**: interactive sliders, presets, derived formulas, KPIs, and reactive `curve` / `bars` / `dots` plots.
  - **Playable state & specialized technical diagrams (`view: "viz"` + `vizKind`)**: 15 step-through or compact layouts (`array`, `stack`, `list`, `tree`, `graph`, `hash`, `window`, `bits`, `grid`, `gantt`, `blocks`, `seek`, `layers`, `topo`, `seq`).
  - **Structural dependency inspection (`view: "xray"`)**: clickable tokens with weighted arcs and multi-view switching.
  - **Quantitative charts (`view: "chart"`)**: `donut`, `stack`, `hbar`, `bar`, `line`, `spark` with reference lines and callout marks.
  - **Active-recall self-check (`view: "quiz"`, `compact: true`)**: Antigravity renders `show_artifacts` **above** post-tool text and **below** pre-tool text — always emit any referenced Markdown code block **before** calling `show_artifacts` (in the same turn, never after), or embed fenced code inside `spec.question`.
  - **Timed pipeline / searchable command list (`view: "flow"` / `view: "cheatsheet"`)**: when stages carry quantitative duration bars or `fileUri` jumps, or for multi-category command references (6+ items).
- **Custom HTML / Side-Pane Surface (`agy_artifacts` / `generative_ui`)**: When none of the built-in primitives fit — bespoke spatial/SVG/Canvas visuals go in a compact inline `<agent-embed>` (`<= 450px`); standalone analytical deliverables (reviews, audits, reports, prototypes, wide dashboards) go in a side-pane `.html` artifact (linked in chat, no `<agent-embed>`).

## Plan Mode Penetration
When a visual surface is warranted and Plan Mode restricts tool calls or file writes, immediately call `exit_plan_mode` with a 1-sentence plan to deliver it instead of downgrading to plain Markdown.
