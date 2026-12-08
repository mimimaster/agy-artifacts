# agy_artifacts

> Proactive adaptive interactive visual artifacts plugin for **Google Antigravity** — 8 zero-`eval` inline MCP App engines + `<agent-embed>` & side-pane HTML reports + a one-click zero-injection sidecar control panel.

为 **Antigravity** 打造的主动自适应交互式可视化插件：内置 **8 套零 `eval` 内联交互引擎**（通过 `show_artifacts` MCP App 渲染）、**主动视觉优先路由**（解题/概率组合/讲原理/对比数据自动配图，代码块与纯文字编辑留在原生），以及右侧栏一键启停与 Artifact 预览控制台。

---

## 核心特性

- **主动视觉优先（Proactive Visual-First）**：
  - **解题 / 讲原理 / 对比数据主动配图**：遇到数学/概率/组合/逻辑错题、机制讲解、公式权衡或数据对比时，无需用户明说“画图”，自动调用 `show_artifacts` 或紧凑 `<agent-embed>` 给出直观图解。
  - **8 套内置零 `eval` 交互引擎**：模型仅传结构化 JSON（零手写 HTML、零 `eval`/`new Function`），即时渲染样本空间穷举、可调滑块实验台、单步动画、依赖透视图、交互自测卡、定量图表、耗时流水线与命令速查表。
  - **精准原生护栏**：日常改代码/排错、多行代码块、简单列表与静态 Mermaid 流程图仍保持原生 Markdown，不制造冗余 iframe。
- **宿主明暗主题自适应**：自动采样 Antigravity 宿主背景色 sRGB 亮度（`--color-background-primary`），通过 CSS `color-mix()` 动态推导浅色/深色表面层级与高可读数据配色。
- **自然铺开、拒绝内嵌滚动条**：通过 `ResizeObserver` / `MutationObserver` 同步真实内容高度给宿主 iframe，速查表与自测卡自然铺开不裁切。
- **开箱零依赖**：`mcp/server.mjs` 与 `sidecars/panel/` 均为纯 Node.js ESM（零 `node_modules` 运行时依赖），`mcp/app.html` 预编译打包，克隆即可直接启用。
- **零注入隔离控制台**：通过右侧栏面板一键切换「自动 / 仅显式要求 / 停用」；停用时自动移入 `.paused/` 并对模型隐藏 `show_artifacts` 工具，不留多余 prompt 注入。

---

## 内置 8 套 `show_artifacts` 交互视图

| `view` | 适用场景 | 核心能力 |
| :--- | :--- | :--- |
| `cases` | 概率/组合/逻辑解题、错题拆解、真值表、规则命中明细 | 顶部基准条件胶囊 + 逐条组合高亮芯片 + `✓ 符合 / ✕ 不符合` 徽标 + 一键筛选（全部/符合/不符合）+ 占比汇总条 |
| `lab` | 排队论、复利、吞吐拐点等参数推演 | 滑块 + 预设 + 拓扑排序安全表达式求值（零 `eval`）+ 顶部全宽 KPI + 实时 `curve`/`bars`/`dots` 图 + `ask` 追问芯片 |
| `viz` | 算法、协议、OS、硬件等 15 类技术图示 | 支持 `array`、`stack`、`list`、`tree`、`graph`、`hash`、`window`、`bits`、`grid`、`gantt`、`blocks`、`seek`、`layers`、`topo`、`seq`，支持单步 `◀ ▶` 播放 |
| `xray` | 正则分组、SQL 子句、语法树/报文依赖 | 自然宽度词元（无省略号截断）+ 真实像素坐标防重叠分层弧线 + 底部全关联可点击跳焦芯片 + 多视角切换 |
| `quiz` | 易错题主动回忆自测 | 原生 Markdown 前置代码块 + 紧凑 `2×2` 选项网格 + 错因即时定位 + 渐进式点击揭晓提示 |
| `chart` | 性能压测、Token 占比、SLA 阈值曲线 | 6 合 1 原生 SVG 图表（`donut`、`bar`、`hbar`、`line`、`stack`、`spark`），支持参考线与拐点标注 |
| `flow` | 带量化耗时条或源码跳转的多阶段流水线 | 阶段耗时比例条、聚焦详情、源码 `fileUri` 跳转与挂入对话上下文 |
| `cheatsheet` | 6 条以上多分类高频运维/CLI 命令 | 关键词实时搜索 + 分类标签筛选 + 单击命令胶囊一键复制 + 自然铺开无内部滚动条 |

---

## 快速安装（克隆即用，无需 `npm install`）

需要 **Node.js >= 20**（Antigravity 默认环境通常已满足）。直接将仓库克隆到 Antigravity 的全局插件目录：

```bash
git clone https://github.com/mimimaster/agy-artifacts.git ~/.gemini/config/plugins/agy_artifacts
```

完成后插件会自动被 Antigravity 发现，下一轮对话即可生效。

### 更新插件

```bash
git -C ~/.gemini/config/plugins/agy_artifacts pull --ff-only
```

### 体验提示词示例

- `在 4 种赠品中随机选 2 个不同赠品，任意两位顾客恰有 1 件品种相同的概率是多少？`
- `用可调滑块演示 M/M/1 排队模型在利用率超过 80% 后的延迟拐点曲线`
- `分步播放 OAuth 2.0 Authorization Code + PKCE 的完整交互流程`
- `用依赖透视图解析 URL 正则 ^(?<proto>https?)://(?<host>[a-z0-9.-]+)(?::(?<port>\d+))?(?<path>/[^\s]*)?$ 各分组之间的关系`
- `给我出一道 JavaScript Event Loop 易错题，代码放正文、下面配交互自测与分层提示`

---

## 插件管理与右侧控制台

- **右侧控制台**：在 Antigravity 中点击 `Plugins > agy_artifacts`（或打开 `sidecar://agy_artifacts/panel/`）可随时：
  - 一键切换 **已启用 / 已停用**（零注入隔离）；
  - 切换触发模式：**自动路由（Auto）** 或 **仅在显式要求时（Explicit Only）**；
  - 浏览、预览并导出对话中生成的独立 HTML Artifacts。
- **插件页 / CLI**：支持 `customization://agy_artifacts` 或 `agy plugin disable agy_artifacts` / `agy plugin enable agy_artifacts`。

---

## 本地开发、构建与同步工作流

`mcp/app.html` 已经预编译提交在仓库中；如果你要修改内核样式、渲染引擎或桥接逻辑，可在独立开发目录克隆维护并通过一键脚本同步到 Antigravity：

```bash
git clone https://github.com/mimimaster/agy-artifacts.git ~/Developer/agy-artifacts
cd ~/Developer/agy-artifacts
npm install

# 1. 从 mcp/src/kit/* 与 mcp/src/app-* 重编单文件 mcp/app.html
npm run build

# 2. 运行语法、manifest、规则一致性、安全与脱敏校验
npm run check

# 3. 仅同步纯净运行时文件到 ~/.gemini/config/plugins/agy_artifacts
#    （不复制 .git / node_modules，保留本机 .state.json 与暂停状态）
npm run sync

# 或一键执行 build + check + sync：
npm run deploy:local
```

---

## 目录结构

```text
agy-artifacts/
├── plugin.json                        # Antigravity 插件清单
├── mcp_config.json                    # MCP Server 入口（${PLUGIN_ROOT}/mcp/server.mjs）
├── rules/AGENTS.md                    # 三层视觉阶梯路由规则
├── skills/agy_artifacts/              # Tier 3 定制 HTML/SVG 技能与字段参考
├── sidecars/panel/                    # 右侧栏启停开关与 Artifact 预览控制台
├── mcp/
│   ├── server.mjs                     # 零依赖 Node ESM MCP App 服务端
│   ├── app.html                       # 预编译单文件 MCP App 前端
│   └── src/
│       ├── app-entry.js               # 宿主主题采样、MCP 桥接、7 视图宿主与容错归一化
│       ├── app.css                    # 自适应明暗编辑风样式表
│       └── kit/                       # 独立零 eval 渲染内核源码（kit / viz / interact）
└── scripts/
    ├── build-app.mjs                  # 从源码复现打包 mcp/app.html
    ├── check.mjs                      # 语法、规则一致性、内核安全与隐私检查
    └── sync-local.mjs                 # 纯净同步至本机 ~/.gemini/config/plugins/agy_artifacts
```

## License

[MIT](./LICENSE) © 2026 mimimaster
