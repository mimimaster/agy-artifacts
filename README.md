<p align="center">
  <img src="./assets/logo.svg" width="56" height="56" alt="agy_artifacts logo" />
</p>

<h1 align="center">agy_artifacts</h1>

<p align="center">
  <strong>AGY的Intelligence UI或者说ARTIFACT具现</strong>
</p>

<p align="center">
  <a href="./README.md"><strong>中文</strong></a> · <a href="./README.en.md">English</a> · <a href="./CHANGELOG.md">Changelog</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-v0.10.3-2563eb?style=flat-square" alt="version v0.10.3" />
  <img src="https://img.shields.io/badge/license-MIT-059669?style=flat-square" alt="MIT License" />
  <img src="https://img.shields.io/badge/node-%3E%3D20-334155?style=flat-square" alt="Node >= 20" />
  <img src="https://img.shields.io/badge/protocol-MCP%20Apps%20(SEP--1865)-7c3aed?style=flat-square" alt="MCP Apps SEP-1865" />
  <img src="https://img.shields.io/badge/runtime-Zero--Eval%20%26%20Zero--Deps-0891b2?style=flat-square" alt="Zero-Eval & Zero-Deps" />
</p>

---
其实你正常使用即可，Agent自己会主动调用（提示词），然后agy的内部资源我们是尽量复用的，所以，这些渲染UI说实话，真他妈丑，但也算是图文并茂了，很方便你理解，没法子，agy不让反代嘛，不然就是花点时间搞一组好看点的UI，手里没claude，实在不想搞，况且傻逼Electron吃内存，搞太炫酷，内存又控制不好，他妈的，总有一天，我要用rust重写一切，以下是不同场景的调用情况：
让 AI 回复从「大段静态 Markdown 文字墙」升级为**按信息形态自动呈现的 Quiet UI 交互卡片**：模型只需传入轻量结构化 JSON，即可在对话流内 1 步渲染 **10 类内置零 `eval` 交互引擎**（可组合看板 `board` × 13 种原语、可回传聊天的交互表单 `form`、公式滑块实验室 `lab`、可点击架构拓扑 `viz/topo`、多题刷题诊断 `quiz`、样本空间穷举 `cases`、依赖弧线透视 `xray`、6 合 1 原生 SVG 图表 `chart`、量化流水线 `flow`、命令速查表 `cheatsheet`），并附带右侧栏零注入启停控制台。

## 实机效果一览（v0.10 Quiet UI）

| 选型对比看板 · 指标条 + 对比卡 + 圆点矩阵 + 建议条 | 交互式参数实验室 · 预设 + 合并 KPI + 实时曲线 + 滑块 |
| :---: | :---: |
| ![选型对比看板](./assets/screenshots/board-compare.png) | ![交互式参数实验室](./assets/screenshots/lab.png) |

| 可点击系统架构拓扑 · 链路切换 + 服务边界 + 节点职责 | 交互式需求采集表单 · 进度条 + 分组填写 + 回传聊天 |
| :---: | :---: |
| ![可点击系统架构拓扑](./assets/screenshots/topo.png) | ![交互式需求采集表单](./assets/screenshots/form.png) |

| 多题交互测验 · 题号导航 + 即时判分 + 薄弱项诊断 | 分组优先级任务清单 · 阶段折叠 + 勾选联动完成率 |
| :---: | :---: |
| ![多题交互测验](./assets/screenshots/quiz.png) | ![分组优先级任务清单](./assets/screenshots/checklist.png) |

<details>
<summary>展开查看：样本空间穷举拆解（<code>cases</code>）实机效果</summary>

![样本空间穷举拆解](./assets/screenshots/cases.png)

</details>

---

## 核心特性

- **信息形态主动路由（Visual-First Routing）**：不硬编码学科或题型，按阅读与交互效率自动决策——涉及方案对比、多维权衡、条件穷举、参数曲线、架构拓扑、刷题自测、需求采集或分阶段任务时，无需用户明说即主动用交互界面回答；简短问答、代码编辑/diff、可复制源码块与简单静态 Mermaid 仍保持原生 Markdown。
- **Quiet UI 视觉体系（Linear / Vercel / Apple 编辑部风格）**：中性画布、单层 `1px` 发丝线描边、统一 `10px / 8px / 6px` 圆角、分段式切换控件、合并式 KPI 条与克制的 `6px` 语义圆点；自动采样 Antigravity 宿主背景色亮度，通过 `color-mix()` 无缝适配浅色、暖纸与深色主题。
- **自然铺开、零抖动自适应布局**：内置滞回高度同步与高密度看板自动 Tab 折叠，杜绝内嵌滚动条与 `ResizeObserver` 震荡闪烁。
- **开放标准 + 零依赖安全内核**：基于 **MCP Apps（SEP-1865）** 开放协议；`mcp/server.mjs` 与 `sidecars/panel/` 均为纯 Node.js ESM（零 `node_modules` 运行时依赖），表达式求值与渲染引擎全程零 `eval` / 零外网 `fetch`，`mcp/app.html` 预编译打包，克隆即用。
- **零注入隔离控制台**：右侧栏面板支持一键切换「自动路由 / 仅显式要求 / 停用」；停用时自动移入 `.paused/` 并对模型隐藏工具，不浪费任何上下文 Token。

---

## 内置 10 类 `show_artifacts` 引擎一览

| `view` | 适用信息形态 | 核心交互能力 |
| :--- | :--- | :--- |
| `board` | 任意结构化信息组合（选型、复盘、协作、排期） | 自由拼装 **13 种零 `eval` 原语**：`stats`、`progress`、`callout`、`kv`、`compare`、`matrix`、`steps`、`checklist`（分组+`P0/P1/P2`+勾选联动）、`timeline`、`lanes`、`cases`、`chart`、`tabs`（高密度自动折叠） |
| `cases` | 概率样本空间、条件穷举、规则命中拆解 | 基准条件栏 + 浅底组合芯片 + 筛选分段条（全部/符合/不符合）+ 命中率细进度条 |
| `form` | 多维度需求收集、定制方案前的信息采集 | 输入框、单选、多选、下拉、滑块与分组进度条，提交后通过 MCP `sendMessage` **直接回传结构化答案到聊天** |
| `lab` | 数学公式、物理实验、财务现金流、系统拐点 | 预设分段条 + 合并 KPI 条 + 拓扑安全表达式（含 `if/gt/lt/sin/cos/log/clamp`）+ 实时 SVG `curve`/`bars`/`dots` + 极值标注 |
| `viz` | 架构拓扑、算法过程、协议握手、OS/硬件图示 | 支持 **15 类图示**：`topo`（可点击节点详情+链路筛选）、`seq`、`array`、`stack`、`list`、`tree`、`graph`、`hash`、`window`、`bits`、`grid`、`gantt`、`blocks`、`seek`、`layers`，支持 `◀ ▶` 单步播放 |
| `xray` | 正则分组、SQL 子句、语法树/报文依赖 | 自然宽度词元（无截断）+ 防重叠分层弧线 + 点击跳焦 + 多视角切换 |
| `quiz` | 单题易错自测 & 5–15 题综合刷题测评 | 单题紧凑答题卡（配合正文代码块）或多题套卷（题号导航、即时判分、分层提示、正确率与薄弱知识点诊断） |
| `chart` | 性能对比、Token 占比、SLA 阈值曲线 | 6 合 1 原生 SVG 图表（`donut`、`bar`、分组多系列 `hbar`、`line`、`stack`、`spark`），支持参考线与拐点标注 |
| `flow` | 带量化耗时条或源码跳转的多阶段流水线 | 阶段耗时比例条、聚焦详情与 `fileUri` 源码跳转 |
| `cheatsheet` | 6 条以上多分类运维 / CLI 命令速查 | 实时关键词搜索 + 分类分段筛选 + 单击一键复制 |

> 超出内置 10 类引擎的场景（如像素小游戏、多页 SaaS 原型、3D Canvas2D 拆解、复杂离散事件模拟器），由附带的 `agy_artifacts` Skill 自动承接生成自包含单文件 HTML（支持 `<agent-embed>` 内嵌或侧栏独立报告）。

---

## 快速安装（克隆即用，无需 `npm install`）

环境要求：**Node.js >= 20**。直接将仓库克隆到 Antigravity 的全局插件目录即可：

```bash
git clone https://github.com/mimimaster/agy-artifacts.git ~/.gemini/config/plugins/agy_artifacts
```

完成后 Antigravity 会自动加载插件，下一轮对话直接生效。

### 更新插件

```bash
git -C ~/.gemini/config/plugins/agy_artifacts pull --ff-only
```

### 立刻试一试（推荐体验提示词）

- `将 Java、Go、Rust 三种后端技术路线做并排对比与能力矩阵，并用横向条形图展示各维度差异`
- `用可调滑块演示 M/M/1 排队模型在利用率超过 80% 后的延迟拐点曲线`
- `在 4 种赠品中随机选 2 个不同赠品，任意两位顾客恰有 1 件品种相同的概率是多少？`
- `用可点击架构图解释高并发电商秒杀与履约系统，标注同步调用、异步消息队列和服务边界`
- `不要逐个向我提问，用一张交互表单一次性收集我的健身与饮食信息，提交后帮我制定 12 周计划`

---

## 右侧控制台与插件管理

- **右侧控制台**：在 Antigravity 中点击 `Plugins > agy_artifacts`（或打开 `sidecar://agy_artifacts/panel/`）：
  - 一键切换 **已启用 / 已停用**（停用即零注入隔离）；
  - 切换触发策略：**自动路由（Auto）** 或 **仅显式要求（Explicit Only）**；
  - 浏览、预览并导出对话中生成的独立 HTML Artifacts。
- **插件页 / CLI**：支持 `customization://agy_artifacts` 或 `agy plugin disable agy_artifacts` / `agy plugin enable agy_artifacts`。

---

## 本地开发与构建

`mcp/app.html` 已预编译提交在仓库中；如需二次开发，可在独立目录克隆并通过脚本一键构建、校验与热同步：

```bash
git clone https://github.com/mimimaster/agy-artifacts.git ~/Developer/agy-artifacts
cd ~/Developer/agy-artifacts
npm install

npm run build         # 从 mcp/src/* 重新打包单文件 mcp/app.html
npm run check         # 语法、manifest、版本一致性、规则同步、安全与隐私扫描
npm run sync          # 仅同步纯净运行时文件到 ~/.gemini/config/plugins/agy_artifacts
npm run deploy:local  # 一键执行 build + check + sync（在 Antigravity 内自动热刷新 MCP）
```

---

## 目录结构

```text
agy-artifacts/
├── plugin.json                        # Antigravity 插件清单
├── mcp_config.json                    # MCP Server 入口（${PLUGIN_ROOT}/mcp/server.mjs）
├── rules/AGENTS.md                    # Visual-First 自动路由规则
├── skills/agy_artifacts/              # 定制 HTML/SVG 技能与 show_artifacts 字段参考
├── sidecars/panel/                    # 右侧栏启停开关与 Artifact 预览控制台
├── assets/
│   ├── logo.svg                       # 插件图标
│   └── screenshots/                   # Quiet UI 实机效果图
├── mcp/
│   ├── server.mjs                     # 零依赖 Node ESM MCP App 服务端（SEP-1865）
│   ├── app.html                       # 预编译单文件 MCP App 前端
│   └── src/
│       ├── app-entry.js               # 主题采样、MCP 桥接、滞回高度同步与视图调度
│       ├── app.css                    # Quiet UI 基础 Token 与通用控件样式
│       ├── board-view.js / board.css  # 可组合 13 种原语渲染器与样式
│       ├── form-view.js               # 交互式采集表单（支持回传聊天）
│       ├── lab-view.js                # 增强参数实验室（动态坐标轴与关键点标注）
│       ├── quiz-set-view.js           # 多题刷题套卷与薄弱知识点诊断
│       ├── topo-view.js               # 可点击交互式系统架构拓扑
│       ├── views-extra.css            # 扩展视图主题自适应样式
│       └── kit/                       # 独立零 eval 渲染内核源码（kit / viz / interact）
└── scripts/
    ├── build-app.mjs                  # 从源码复现打包 mcp/app.html
    ├── check.mjs                      # 语法、版本、规则一致性、安全与脱敏检查
    └── sync-local.mjs                 # 纯净同步至本机 ~/.gemini/config/plugins/agy_artifacts
```

---

## 友情链接

[Linux.Do](https://linux.do) — 新的理想型社区

---

## License

[MIT](./LICENSE) © 2026 mimimaster
