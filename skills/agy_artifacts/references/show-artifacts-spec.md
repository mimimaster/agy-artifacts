# `show_artifacts` JSON Field Reference (On-Demand)

All 8 interactive views are rendered inline by the `agy_artifacts_ui` MCP server (`show_artifacts`). Pair visuals with concise Markdown/KaTeX takeaways; keep multi-line code blocks and plain static flowcharts (Mermaid) in native Markdown.

## 0. `view: "cases"` — Sample-Space & Case-Enumeration Breakdown Card
Ideal for math/probability/combinatorics/logic problems, wrong-answer screenshots, truth tables, and rule/filter match breakdowns:
```json
{
  "title": "样本空间直观穷举（固定第一人选 A、B）",
  "subtitle": "第二人共有 C(4,2) = 6 种等可能选法，其中 4 种恰有 1 件相同",
  "view": "cases",
  "spec": {
    "given": { "label": "第一个人", "chips": [{"text": "A", "tone": "accent"}, {"text": "B", "tone": "accent"}] },
    "groupLabel": "第二个人的全部选择",
    "rows": [
      { "chips": [{"text":"A","tone":"accent"},{"text":"B","tone":"accent"}], "meta": "2 件相同", "status": "fail", "result": "不符合" },
      { "chips": [{"text":"A","tone":"accent"},{"text":"C"}], "meta": "1 件相同", "status": "pass", "result": "符合" },
      { "chips": [{"text":"C"},{"text":"D"}], "meta": "0 件相同", "status": "fail", "result": "不符合" }
    ],
    "summary": "共 6 种，其中 4 种符合：4 / 6 = 2/3",
    "ask": { "label": "推广到 n 种", "prompt": "把这道题推广到 n 种赠品选 2 件的通项公式" }
  }
}
```
(`chips` accepts strings or `{text, tone?: "neutral"|"accent"|"ok"|"warn"|"risk"|"info"}`; filter tabs auto-appear when both `pass` and `fail` rows exist.)

## 1. `view: "lab"` — Interactive Parameter Lab (Sliders + Live Formula + Plot)
Zero-`eval` safe arithmetic: `+ - * / ^ ( )`, `min max abs round floor ceil clamp sqrt log exp sin cos tan`, `pi e`. `compute` keys are topologically sorted automatically, so variable order never breaks derived formulas.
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
- `topo`: `{nodes:[{id,icon,x,y,label,sub}], links:[[a,b,"wireless"?]], zones:[{x,y,w,h,label}], at, via:[a,b], marks:{id:tone}}` (icons: `host laptop phone server db hub switch router firewall ap cloud`)
- `seq`: `{actors:[{id,label,icon}], msgs:[{from,to,label}], states:{actorId:[[label,afterMsgCount]]}, steps:[{upto:1, note:"..."}, {upto:2, note:"..."}]}` (`upto` is 1-based message count; omit top-level `upto` or advance `upto` 1..N in `steps`).

## 3. `view: "xray"` — Clickable Dependency Arc Inspector
`spec`: `{tokens:[..], links:[[fromIdx,toIdx,weight,"label?"]], selected:0, note:"...", views?:[{label,tokens,links,selected,note}], ask?:{label,prompt}}` (`{token}` / `{view}` interpolated in `ask.prompt`).

## 4. `view: "quiz"` — Compact Interactive Answer Pad
**CRITICAL RENDER ORDER**: Antigravity renders `show_artifacts` cards **above** your post-tool reply and **below** assistant text emitted **before** the tool call. Therefore, ALWAYS emit any code block or question setup in normal Markdown prose in your assistant message **BEFORE** calling `show_artifacts` (in the same turn — NEVER in the post-tool reply!), then call `show_artifacts` with `compact: true` so the compact interactive answer pad renders directly underneath the code. If you did not emit the code before the tool call, include the fenced code block inside `spec.question` rather than pointing upward at missing code:
`{ "view": "quiz", "compact": true, "spec": { "question": "选择上方代码的最终输出顺序：", "options": [{"key":"A","label":"...","correct":true,"feedback":"..."}], "hints": ["hint 1","hint 2"], "ask": {"label":"...","prompt":"..."} } }` (`{choice}` / `{choiceLabel}` interpolated).

## 5. `view: "chart"` — 6-in-1 Quantitative SVG Charts
`chart`: `{kind:"bar"|"hbar"|"line"|"donut"|"stack"|"spark", labels:[..], series:[{name,values,tone?}], tones?:[..], unit:"ms", min?, max?, height?, values?:true, area?:true, center?:"200K", centerLabel?:"预算", refs?:[{y,from?,to?,label}], marks?:[{at,label,tone}]}`.

## 6. `view: "flow"` & `view: "cheatsheet"`
- `flow` (only when stages carry quantitative duration/latency bars or `fileUri` jumps; use Mermaid for plain static steps): `items: [{name, value?, unit?, badge?, tone?, summary, detail?, metrics?:[{label,value}], fileUri?}]`.
- `cheatsheet` (only for 6+ categorized commands needing search/filter): `categories?: [..]`, `items: [{name, code, category?, summary, badge?, tone?}]`.
