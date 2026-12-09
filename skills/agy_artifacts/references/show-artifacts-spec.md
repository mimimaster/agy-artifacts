# `show_artifacts` JSON Field Reference (On-Demand)

All built-in views are rendered inline by the `agy_artifacts_ui` MCP server (`show_artifacts`). Pair visuals with concise Markdown/KaTeX synthesis; keep copyable multi-line code blocks and simple static flowcharts (Mermaid) in native Markdown.

## 0. `view: "board"` — Composable Intelligent UI Surface (13 Primitives)
Combine any sequence of blocks in `spec: { blocks: [...], ask?: { label, prompt } }`:
- `stats`: `{ kind: "stats", title?, items: [{ label, value, trend?: "up"|"down"|"flat", delta?, tone?, note? }] }`
- `progress`: `{ kind: "progress", title?, items: [{ label, value, max?: 100, unit?: "%", tone?, note? }] }`
- `callout`: `{ kind: "callout", title?, text, tone?: "ok"|"warn"|"risk"|"info"|"accent" }`
- `kv`: `{ kind: "kv", title?, items: [{ key, value, code?: true, badge?, tone? }] }`
- `compare`: `{ kind: "compare", title?, options: [{ name, pick?: true, badge?, summary?, metrics?: [{ label, value }], pros?: [...], cons?: [...] }] }`
- `matrix`: `{ kind: "matrix", title?, rowHeader?, cols: [...], rows: [{ label, cells: [str | { text, tone?: "ok"|"warn"|"risk"|"info"|"accent" }] }] }`
- `steps`: `{ kind: "steps", title?, items: [{ title, detail?, state?: "done"|"current"|"blocked"|"todo", badge? }] }`
- `checklist`: `{ kind: "checklist", title?, items: [str | { label, group?, priority?: "P0"|"P1"|"P2", state?: "done"|"current"|"blocked"|"todo", note? }] }` (interactive clickable checkboxes, optional stage grouping, priority badges, filter pills & live completion counter)
- `timeline`: `{ kind: "timeline", title?, items: [{ time?, title, detail?, tone?, badge? }] }`
- `lanes`: `{ kind: "lanes", title?, actorHeader?, phases: [...], actors: [{ name, cells: [null | str | { text, to?, tone? } | [...]] }] }`
- `cases` (also available directly as top-level `view: "cases"`): `{ kind: "cases", given?: { label, chips?: [str | { text, tone? }] }, groupLabel?, rows: [{ label?, chips?, meta?, status?: "pass"|"fail"|"warn"|"neutral", result?, note? }], summary? }`
- `chart`: `{ kind: "chart", title?, chart: { kind, labels, series, ... } }`
- `tabs`: `{ kind: "tabs", tabs: [{ label, blocks: [...] }] }` (multi-angle single-card switcher; tall multi-block boards automatically fold heavy sections into segmented tabs to stay unfolded inline)

## 0b. `view: "form"` — Interactive Chat Intake Form
Collect structured requirements in one inline form instead of multi-turn Q&A. Submitting sends formatted answers directly back into the chat via MCP `sendMessage`:
```json
{
  "title": "需求信息采集表",
  "view": "form",
  "spec": {
    "sections": [
      {
        "title": "基础条件",
        "fields": [
          { "id": "goal", "label": "核心目标", "type": "radio", "options": ["方案 A", "方案 B"], "required": true },
          { "id": "budget", "label": "预算", "type": "slider", "min": 10, "max": 200, "step": 10, "value": 50, "unit": "k" },
          { "id": "stack", "label": "技术栈偏好", "type": "checkbox", "options": ["Go", "Rust", "Java"] }
        ]
      }
    ],
    "submitLabel": "提交并生成方案",
    "promptPrefix": "根据以下表单信息生成个性化方案："
  }
}
```
Supported field `type` values: `"text" | "number" | "textarea" | "select" | "radio" | "checkbox" | "slider"`.

## 1. `view: "lab"` — Interactive Parameter Lab (Sliders + Live Formula + Plot)
Zero-`eval` safe arithmetic: `+ - * / ^ ( )`, `if gt lt min max abs round floor ceil clamp sqrt log exp sin cos tan`, `pi e`. `compute` keys are topologically sorted automatically, and `curve` plots support dynamic bounds, zero-axes, `points: [{ x, y, label, tone }]`, and `marks`.
```json
{
  "title": "M/M/1 排队延迟拐点",
  "subtitle": "负载超过 80% 后排队延迟呈非线性飙升",
  "view": "lab",
  "spec": {
    "presets": [{"label": "舒适 50%", "values": {"rho": 50, "svc": 10}}],
    "sliders": [{"id": "rho", "label": "利用率 ρ", "min": 10, "max": 95, "step": 1, "value": 80, "unit": "%", "digits": 0}],
    "compute": {"wait": "svc * (rho/100) / (1 - rho/100)"},
    "kpis": [{"label": "排队等待", "value": "wait", "unit": "ms", "digits": 1, "tone": "warn", "note": "当前 {rho}%"}],
    "view": {
      "kind": "curve",
      "x": {"min": 10, "max": 95, "label": "利用率 (%)", "steps": 60},
      "y": {"min": 0, "max": 200, "unit": "ms"},
      "series": [{"label": "总延迟", "expr": "svc / (1 - x/100)", "tone": "accent"}],
      "marks": [{"x": "rho", "label": "当前", "tone": "risk"}]
    },
    "ask": {"label": "带着当前参数继续问", "prompt": "利用率 {rho}% 时给一套限流方案"}
  }
}
```
Other `spec.view.kind` options:
- `"bars"`: `{"kind": "bars", "items": [{"label": "...", "value": "varOrExpr", "max": 100, "unit": "%", "digits": 1, "tone": "accent"}]}`
- `"dots"`: `{"kind": "dots", "total": 400, "cols": 25, "segments": [{"label": "真阳性", "count": "varOrExpr", "tone": "ok"}], "restLabel": "其他"}`

## 2. `view: "viz"` — 15 Playable Step-Through Technical Visualizations
Pass top-level `vizKind` + `spec`. Add **flat** `steps: [{...partialOverride, "note": "one short sentence"}]` for a `◀ ▶` playable scrubber (`speed` ms per step); omit `steps` for a still diagram.
- **CRITICAL**: Put step overrides (`upto`, `marks`, `pointers`, `note`) **directly on each step object** — NEVER nest under `state: {}`, NEVER use `caption`, NEVER double-quote map keys (`"0"`, not `"\"0\""`).
- Tones (exact keys): `accent` (active/window) | `ok` (confirmed/best) | `warn` (pivot/attention) | `risk` (conflict/duplicate) | `info` | `muted` (evicted/done). Optional `table`: `{"head":[..],"rows":[["lbl",..]],"marks":{"0.4":"ok"}}`.
- `array`: `{items, marks:{"0":"accent","1":"accent","2":"ok"}, pointers:{"0":"L","2":"R"}, index:true}` — **Use `array` (NOT `window`) for string/element two-pointer & sliding-window algorithms!** Always map `pointers` as `{"<index>": "<label>"}` and color active window indices in `marks` on every step (`risk` for conflicts, `muted` for shrunk elements).
- `stack`: `{items, capacity, marks:{i:tone}}`
- `list`: `{nodes:[{id,value,col,row:0|1,head}], next:{id:id}, marks:{id:tone}, linkMarks:{fromId:tone}, pointers:{id:"p"}}`
- `tree`: `{tree:[level-order, null gaps], marks:{val:tone}, balance:true}`
- `graph`: `{nodes:{id:[x,y]}, edges:[[a,b,weight?]], directed:true, marks:{id:tone}, edgeMarks:[[a,b,tone]]}`
- `hash`: `{buckets:[[keys]], marks:{"b"|"b.i":tone}}`
- `window`: `{count, size, start, marks:{i:tone}}` — numeric TCP sequence sliding window (`0..count-1` only; for character arrays use `array`).
- `bits`: `{fields:[{name,bits,value?,tone?,dashed?}], width:32}`
- `grid`: `{cols:[..], rows:[{label,cells:[..]}], marks:{"r.c":tone}, now, upto}`
- `gantt`: `{segments:[{label,from,to}], upto}`
- `blocks`: `{total, unit, blocks:[{label,from,to,kind:"free"|"fixed",tone}]}`
- `seek`: `{range:[min,max], path:[..], upto}`
- `layers`: `{cols:[weights], rows:[{label,sub,parts:[{text,from,to,series:1}]}], upto}`
- `topo`: `{nodes:[{id,icon,x,y,label,sub,zone?,role?,responsibilities?:[..],tech?:[..],flows?:[..]}], links:[[a,b,"label?","async"|"wireless"?]], zones:[{x,y,w,h,label,tone?}], chains?:[{label,nodes:[..],links?:[[a,b]]}], at, via:[a,b], marks:{id:tone}}` (when nodes include `role`/`responsibilities`/`tech`/`flows` or `chains`, renders a clickable architecture explorer with chain tabs and a bottom detail panel; icons: `host laptop phone server db hub switch router firewall ap cloud`)
- `seq`: `{actors:[{id,label,icon}], msgs:[{from,to,label}], states:{actorId:[[label,afterMsgCount]]}, steps:[{upto:1, note:"..."}, {upto:2, note:"..."}]}` (`upto` is 1-based message count; omit top-level `upto` or advance `upto` 1..N in `steps`).

## 3. `view: "xray"` — Clickable Dependency Arc Inspector
`spec`: `{tokens:[..], links:[[fromIdx,toIdx,weight,"label?"]], selected:0, note:"...", views?:[{label,tokens,links,selected,note}], ask?:{label,prompt}}` (`{token}` / `{view}` interpolated in `ask.prompt`).

## 4. `view: "quiz"` — Single Self-Check or Multi-Question Drill Set
- **Single-question code quiz (`compact: true`)**: Antigravity renders `show_artifacts` cards **above** your post-tool reply and **below** assistant text emitted **before** the tool call. ALWAYS emit any referenced Markdown code block **BEFORE** calling `show_artifacts`, then pass `compact: true`:
  `{ "view": "quiz", "compact": true, "spec": { "question": "选择上方代码的最终输出顺序：", "options": [{"key":"A","label":"...","correct":true,"feedback":"..."}], "hints": ["hint 1","hint 2"], "ask": {"label":"...","prompt":"..."} } }` (`{choice}` / `{choiceLabel}` interpolated).
- **Multi-question drill set (5–15 questions)**: Pass `spec: { questions: [{ topic, difficulty?, question, options: [{ key, label, correct, feedback }], explanation?, hints?: [...] }] }` to render question number navigation, instant grading, accuracy statistics, and weak-topic diagnosis.

## 5. `view: "chart"` — 6-in-1 Quantitative SVG Charts
`chart`: `{kind:"bar"|"hbar"|"line"|"donut"|"stack"|"spark", labels:[..], series:[{name,values,tone?}], tones?:[..], unit:"ms", min?, max?, height?, values?:true, area?:true, center?:"200K", centerLabel?:"预算", refs?:[{y,from?,to?,label}], marks?:[{at,label,tone}]}` (`hbar` supports grouped multi-series bars with automatic legend).

## 6. `view: "flow"` & `view: "cheatsheet"`
- `flow` (only when stages carry quantitative duration/latency bars or `fileUri` jumps; use Mermaid for plain static steps): `items: [{name, value?, unit?, badge?, tone?, summary, detail?, metrics?:[{label,value}], fileUri?}]`.
- `cheatsheet` (only for 6+ categorized commands needing search/filter): `categories?: [..]`, `items: [{name, code, category?, summary, badge?, tone?}]`.
