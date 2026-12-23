<p align="center">
  <img src="./assets/logo.svg" width="56" height="56" alt="agy_artifacts logo" />
</p>

<h1 align="center">agy_artifacts</h1>

<p align="center">
  <strong>Adaptive Intelligent UI &amp; Quiet UI Interactive Artifacts Plugin for Google Antigravity</strong>
</p>

<p align="center">
  <a href="./README.md">中文</a> · <a href="./README.en.md"><strong>English</strong></a> · <a href="./CHANGELOG.md">Changelog</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-v0.10.3-2563eb?style=flat-square" alt="version v0.10.3" />
  <img src="https://img.shields.io/badge/license-MITNC--1.0-059669?style=flat-square" alt="MITNC-1.0 License" />
  <img src="https://img.shields.io/badge/node-%3E%3D20-334155?style=flat-square" alt="Node >= 20" />
  <img src="https://img.shields.io/badge/protocol-MCP%20Apps%20(SEP--1865)-7c3aed?style=flat-square" alt="MCP Apps SEP-1865" />
  <img src="https://img.shields.io/badge/runtime-Zero--Eval%20%26%20Zero--Deps-0891b2?style=flat-square" alt="Zero-Eval & Zero-Deps" />
</p>

---

Turn walls of static Markdown into **clean, interactive Quiet UI widgets** rendered directly inside your Antigravity chat stream. The model only passes lightweight structured JSON — no fragile HTML generation required — to render **10 built-in zero-`eval` engines** (`board` with 13 composable primitives, chat-submitting `form`, live parameter `lab`, clickable architecture `viz/topo`, multi-question `quiz` with weak-topic diagnosis, sample-space `cases`, dependency arc `xray`, 6-in-1 SVG `chart`, duration `flow`, and searchable `cheatsheet`), paired with a zero-injection sidecar control panel.

## Showcase (v0.10 Quiet UI)

| Composable Comparison Board · KPI Strip + Cards + Matrix | Interactive Parameter Lab · Presets + Live Curve + Sliders |
| :---: | :---: |
| ![Comparison Board](./assets/screenshots/board-compare.png) | ![Interactive Parameter Lab](./assets/screenshots/lab.png) |

| Clickable Architecture Topology · Chains + Service Zones | Chat Intake Form · Progress + Multi-Section + Chat Submit |
| :---: | :---: |
| ![Clickable Architecture Topology](./assets/screenshots/topo.png) | ![Chat Intake Form](./assets/screenshots/form.png) |

| Multi-Question Quiz · Instant Grading + Weak-Topic Report | Grouped Priority Checklist · Live Completion Tracking |
| :---: | :---: |
| ![Multi-Question Quiz](./assets/screenshots/quiz.png) | ![Grouped Priority Checklist](./assets/screenshots/checklist.png) |

<details>
<summary>Expand: Sample-Space / Condition Enumeration (<code>cases</code>)</summary>

![Sample-Space Enumeration](./assets/screenshots/cases.png)

</details>

---

## Key Highlights

- **Information-Shape Routing (Visual-First)**: Automatically chooses the clearest visual representation for comparisons, trade-offs, enumerations, interactive formulas, architectures, quizzes, intake forms, and checklists — even when you never ask for a chart or UI. Keeps brief factual answers, code diffs, copyable source blocks, and simple static Mermaid diagrams in native Markdown.
- **Quiet UI Design Language**: Neutral surfaces, crisp `1px` hairlines, unified `10px / 8px / 6px` radii, segmented controls, hairline-divided KPI strips, and `6px` semantic dots. Automatically samples the host background luminance and adapts to light, warm paper, and dark themes via CSS `color-mix()`.
- **Unfolded, Zero-Jitter Inline Sizing**: Hysteretic height synchronization + automatic tab compaction for tall multi-block boards eliminates nested scrollbars and `ResizeObserver` flicker.
- **Open Standard & Zero-Dependency Runtime**: Built on **MCP Apps (SEP-1865)**. Both `mcp/server.mjs` and `sidecars/panel/` run on pure Node.js ESM with zero runtime `node_modules`, zero `eval`/`new Function`, zero outbound `fetch`, and a pre-bundled `mcp/app.html` — clone and run immediately.
- **Zero-Injection Sidecar Panel**: Toggle between **Auto**, **Explicit Only**, and **Disabled** from the right sidebar; when disabled, rules and skills are moved cleanly into `.paused/` so zero prompt tokens are injected.

---

## 10 Built-In `show_artifacts` Engines

| `view` | Best For | Interactive Capabilities |
| :--- | :--- | :--- |
| `board` | Structured comparisons, trade-offs, workflows, plans | Composes **13 zero-`eval` primitives**: `stats`, `progress`, `callout`, `kv`, `compare`, `matrix`, `steps`, `checklist` (grouped + `P0/P1/P2` + live progress), `timeline`, `lanes`, `cases`, `chart`, `tabs` (auto-compacts tall boards) |
| `cases` | Sample-space breakdowns, condition & rule matching | Given-condition header + tinted chips + filter tabs (`All / Pass / Fail`) + match-rate meter |
| `form` | Multi-question requirements intake | Text, number, select, radio, checkbox, and slider fields; submitting sends structured answers directly back into chat via MCP `sendMessage` |
| `lab` | Math, physics, finance, and system performance models | Presets + hairline KPI strip + topologically sorted safe expressions (`if/gt/lt/sin/cos/log/clamp`) + live SVG `curve`/`bars`/`dots` with key-point markers |
| `viz` | Architectures, algorithms, protocols, OS & hardware | **15 specialized diagrams**: `topo` (clickable nodes, zones & chain tabs), `seq`, `array`, `stack`, `list`, `tree`, `graph`, `hash`, `window`, `bits`, `grid`, `gantt`, `blocks`, `seek`, `layers`, with `◀ ▶` playback |
| `xray` | Regex groups, SQL clauses, AST / packet dependencies | Full-width tokens + collision-free layered dependency arcs + click-to-focus + multi-view switcher |
| `quiz` | Single code self-checks & multi-question practice sets | Compact single-question pad or 5–15 question drill set with question nav, instant feedback, layered hints, accuracy stats & weak-topic diagnosis |
| `chart` | Benchmarks, shares, and threshold curves | 6-in-1 SVG charts (`donut`, `bar`, grouped multi-series `hbar`, `line`, `stack`, `spark`) with reference lines & annotations |
| `flow` | Multi-stage pipelines with latency bars or code links | Quantitative duration bars, spotlight details & `fileUri` jumps |
| `cheatsheet` | 6+ categorized CLI / ops commands | Live keyword search + category tabs + one-click copy |

> For bespoke scenarios beyond the 10 built-in engines (playable Canvas pixel games, multi-page SaaS prototypes, 3D Canvas2D models, discrete-event simulators), the bundled `agy_artifacts` skill seamlessly authors self-contained single-file HTML (`<agent-embed>` or side-pane reports).

---

## Quick Install (Zero `npm install`)

Requires **Node.js >= 20**. Clone directly into Antigravity's global plugins directory:

```bash
git clone https://github.com/mimimaster/agy-artifacts.git ~/.gemini/config/plugins/agy_artifacts
```

Antigravity automatically discovers the plugin and activates it on your next turn.

### Update

```bash
git -C ~/.gemini/config/plugins/agy_artifacts pull --ff-only
```

### Try These Prompts

- `Compare Java, Go, and Rust for backend services across learning curve, productivity, performance, ecosystem, and hiring — include a capability matrix and grouped bar chart.`
- `Explain the M/M/1 queueing latency cliff above 80% utilization with interactive sliders and presets.`
- `Four prizes are available; two customers each pick 2 distinct prizes at random. Visually enumerate the sample space to show why the probability of sharing exactly 1 prize is 2/3.`
- `Explain a high-concurrency flash-sale e-commerce architecture with a clickable topology diagram showing sync calls, async queues, and service boundaries.`
- `Instead of asking me questions one by one, give me an interactive intake form to collect my fitness goals and constraints so you can build a 12-week plan.`

---

## Sidecar Control Panel & Development

Open **Plugins > agy_artifacts** (`sidecar://agy_artifacts/panel/`) in Antigravity to toggle Auto / Explicit Only / Disabled mode or browse exported HTML artifacts.

For local development:

```bash
git clone https://github.com/mimimaster/agy-artifacts.git ~/Developer/agy-artifacts
cd ~/Developer/agy-artifacts
npm install

npm run build         # Rebuild self-contained mcp/app.html from mcp/src/*
npm run check         # Syntax, manifest, version parity, rules parity, safety & privacy scan
npm run sync          # Sync clean runtime files to ~/.gemini/config/plugins/agy_artifacts
npm run deploy:local  # Run build + check + sync (auto-refreshes MCP inside Antigravity)
```

---

## 友情链接 / Links

[Linux.Do](https://linux.do) — 新的理想型社区

---

## License

[MITNC-1.0 (MIT + NO CLAUDE License)](./LICENSE) © 2026 mimimaster
