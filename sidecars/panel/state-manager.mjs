import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const PLUGIN_ROOT = path.resolve(__dirname, '../..');
export const BRAIN_ROOT = path.join(os.homedir(), '.gemini', 'antigravity', 'brain');

const ACTIVE_RULES_DIR = path.join(PLUGIN_ROOT, 'rules');
const ACTIVE_RULE_FILE = path.join(ACTIVE_RULES_DIR, 'AGENTS.md');
const ACTIVE_SKILLS_DIR = path.join(PLUGIN_ROOT, 'skills');
const ACTIVE_SKILL_DIR = path.join(ACTIVE_SKILLS_DIR, 'agy_artifacts');

const PAUSED_ROOT = path.join(PLUGIN_ROOT, '.paused');
const PAUSED_RULES_DIR = path.join(PAUSED_ROOT, 'rules');
const PAUSED_RULE_FILE = path.join(PAUSED_RULES_DIR, 'AGENTS.md');
const PAUSED_SKILLS_DIR = path.join(PAUSED_ROOT, 'skills');
const PAUSED_SKILL_DIR = path.join(PAUSED_SKILLS_DIR, 'agy_artifacts');

const STATE_FILE = path.join(PLUGIN_ROOT, '.state.json');

const MAX_ARTIFACT_BYTES = 2 * 1024 * 1024;
const VALID_ARTIFACT_ID_RE = /^[a-zA-Z0-9_-]+\/[a-zA-Z0-9._-]+\.html$/;

const RULES_BY_MODE = {
  automatic: `# agy_artifacts · Visual-First Output Policy (Auto)

## Decision Principle
Choose the presentation that lets the reader scan, understand, compare, or verify fastest. **Proactively render an inline interactive UI via \`call_mcp_tool(ServerName="agy_artifacts_ui", ToolName="show_artifacts", Arguments=...)\` for explanatory, analytical, or structured responses whenever a visual layout, diagram, step-through view, enumeration, comparison, or interactive control helps the user understand better than a Markdown wall of text — even when the user never asks for charts, UI, or visuals.** Prefer 1-step built-in \`show_artifacts\` over hand-authoring slow HTML whenever a built-in engine fits.

- **Code beside a visual**: an interactive visual communicates intuition, structure, or dynamics; full copyable source code, patches, diffs, and commands still belong in ordinary Markdown code fences beside it. Providing code never rules out a visual when a visual genuinely aids understanding.

## 1. Built-In \`show_artifacts\` Capabilities (1-Step, Zero HTML)
Call \`call_mcp_tool\` directly without extra file reads (read \`show_artifacts.json\` only if you need detailed \`viz\` sub-fields):
- **Comparisons, trade-offs, multi-metric summaries, or capability matrices** → \`view: "board"\`, \`spec: { blocks: [ {kind:"stats", items:[{label,value,trend?,delta?,tone?,note?}]}, {kind:"compare", title?, options:[{name,pick?,badge?,summary?,metrics?,pros?,cons?}]}, {kind:"matrix", title?, cols, rows:[{label,cells:[str|{text,tone?}]}]}, {kind:"chart", chart:{kind:"hbar",...}}, {kind:"callout", title?, text, tone?} ], ask? }\`
- **Case / condition enumeration, sample-space breakdown, or rule/outcome matching** → \`view: "cases"\`, \`spec: { given?:{label,chips}, groupLabel?, rows:[{chips,meta?,status:"pass"|"fail"|"warn"|"neutral",result?,note?}], summary?, ask? }\`
- **Requirements / intake form (inputs, radio, multi-select, dropdowns, sliders)** → \`view: "form"\`, \`spec: { sections:[{title?, fields:[{id,label,type:"text|number|textarea|select|radio|checkbox|slider",options?,required?,unit?,placeholder?}]}], submitLabel?, promptPrefix? }\`. Prefer \`view: "form"\` over static HTML forms because submitting sends structured answers directly back into chat via MCP \`sendMessage\`.
- **Multi-actor workflows, handoffs, chronology, ordered reasoning steps, or grouped/prioritized task checklists** → \`view: "board"\`, \`spec: { blocks: [ {kind:"lanes", phases, actors:[{name,cells}]}, {kind:"timeline", items:[{time?,title,detail?,tone?}]}, {kind:"steps", items:[{title,detail?,state?}]}, {kind:"checklist", title?, items:[{label,group?,priority?:"P0"|"P1"|"P2",state?,note?}]}, {kind:"progress", items:[{label,value,max?,unit?,tone?}]}, {kind:"tabs", tabs:[{label,blocks}]} ] }\`
- **Interactive parameter intuition & live curves** (e.g., math, physics, finance, queueing, or system dynamics) → \`view: "lab"\`, \`spec: { presets?, sliders:[{id,label,min,max,step,value,unit?,digits?}], compute:{var:expr (supports if/gt/lt/sin/cos/tan/sqrt/log/clamp/pi)}, kpis:[{label,value?,text?,unit?,digits?,tone?,note?}], view:{kind:"curve"|"bars"|"dots", x?:{min,max,label}, y?:{min,max,unit}, series?, points?:[{x,y,label,tone}], marks?:[{x?,y?,label,tone}]}, ask? }\`
- **Clickable architecture diagrams or step-through mechanism/process visualizations** → \`view: "viz"\`, \`vizKind: "topo|seq|array|stack|list|tree|graph|hash|window|bits|grid|gantt|blocks|seek|layers"\`. For clickable architecture diagrams (\`vizKind: "topo"\`), pass \`nodes:[{id,icon,x,y,label,sub,zone,role,responsibilities,tech,flows}]\`, labeled \`links\`, \`zones\`, and optional \`chains\`. For layered stacks (\`vizKind: "layers"\`), pass \`rows:[{label,sub?,parts:[{text,from,to,tone?|series?}]}]\` (or \`layers:[{name,desc?,items,color?}]\`).
- **Token / clause / expression dependency arcs** → \`view: "xray"\`, \`spec: { tokens, links:[[from,to,weight,label?]], selected?, note?, views?, ask? }\`
- **Quantitative benchmarks, shares, or threshold curves** → \`view: "chart"\`, \`chart: { kind:"bar|hbar|line|donut|stack|spark", labels, series:[{name,values,tone?}], unit?, refs?, marks?, center?, centerLabel? }\` (\`hbar\` supports grouped multi-series bars with auto legend).
- **Single self-check OR multi-question practice quiz with accuracy & weak-topic diagnosis** → \`view: "quiz"\`. For a single code question, emit any referenced Markdown code block **before** calling \`show_artifacts(view: "quiz", compact: true, spec: { question, options, hints, ask? })\`. For a multi-question drill set (5–15 questions), pass \`spec: { questions: [{ topic, question, options:[{key,label,correct,feedback}], explanation?, hints? }] }\`.
- **Duration-weighted pipelines (\`value\` / \`fileUri\`) or 6+ categorized commands** → \`view: "flow"\` or \`view: "cheatsheet"\` (\`items\`, \`categories?\`).

Pair every \`show_artifacts\` card with **2–4 concise synthesis sentences** (plus any necessary derivations or full copyable code in Markdown) — never repeat the card row-by-row in prose.

## 2. Custom HTML / Side-Pane Surface (\`agy_artifacts\` / \`generative_ui\`)
Only when none of the built-in engines above fit (e.g., playable Canvas pixel games, discrete-event simulators, multi-page SaaS prototypes, multi-chart executive dashboards, visual shopping reports, geo route itineraries):
- Default compact inline \`<agent-embed>\` target is \`<= 450px\`; when the user explicitly requests an inline interactive app ("直接在当前对话中..."), embed via \`<agent-embed>\` and design tightly within \`<= 680px\` desktop height (never exceeding \`800px\`).
- Otherwise deliver wide multi-panel reports/dashboards/simulators as a standalone side-pane \`.html\` artifact (linked in chat, no \`<agent-embed>\`).

## 3. Stay Plain Native Markdown / Mermaid When
- Ordinary prose is already the clearest, simplest form (e.g., brief 1–2 paragraph factual answers, yes/no lookups, or short direct derivations where a widget adds noise rather than clarity).
- Performing routine repository edits, debugging, running terminal/git operations, or showing patches/diffs.
- Drawing a simple static flowchart or ER diagram with no multi-actor handoffs, metrics, or interactivity (use native Mermaid).
- The user explicitly asks for plain text or Markdown only.

## 4. Plan Mode Penetration
Rendering a \`show_artifacts\` visual that helps the user understand is a concrete deliverable — even when the user's request is an explanatory question or problem-solving prompt. If Plan Mode restricts tool calls or file writes, immediately call \`exit_plan_mode\` with a 1-sentence plan to deliver the visual instead of downgrading to plain Markdown.
`,
  'explicit-only': `# agy_artifacts Routing (Explicit Only)

Only invoke \`show_artifacts\` or author HTML artifacts when the user explicitly requests an interactive widget, diagram, simulator, comparison, chart, form, quiz, checklist, or visual report. For all other turns, reply in native Markdown / Mermaid.

When the user explicitly requests a visual surface:
1. Keep copyable multi-line code blocks in native Markdown — for \`quiz\`, always emit any referenced code block **before** calling \`show_artifacts\` (Antigravity renders \`show_artifacts\` above post-tool text), then use \`show_artifacts\` (MCP \`agy_artifacts_ui\`) for \`board\` (composable UI blocks), \`cases\`, \`form\`, \`lab\`, \`viz\`, \`xray\`, \`quiz\` (\`compact: true\`), \`chart\`, \`flow\`, or \`cheatsheet\`.
2. Activate \`agy_artifacts\` (or \`generative_ui\`) only for custom inline \`<agent-embed>\` SVG/Canvas visuals or standalone side-pane HTML deliverables beyond those built-in engines.
3. If Plan Mode restricts tool execution or file writing, call \`exit_plan_mode\` with a 1-sentence plan to deliver the requested visual.
`,
};

async function exists(targetPath) {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function readStateMeta() {
  try {
    const raw = await fs.readFile(STATE_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    const mode = parsed?.mode === 'explicit-only' ? 'explicit-only' : 'automatic';
    return { mode };
  } catch {
    return { mode: 'automatic' };
  }
}

async function writeStateMeta(meta) {
  const mode = meta?.mode === 'explicit-only' ? 'explicit-only' : 'automatic';
  await fs.writeFile(STATE_FILE, JSON.stringify({ mode }, null, 2) + '\n', 'utf8');
  return { mode };
}

async function movePath(fromPath, toPath) {
  if (!(await exists(fromPath))) return false;
  await fs.mkdir(path.dirname(toPath), { recursive: true });
  if (await exists(toPath)) {
    await fs.rm(toPath, { recursive: true, force: true });
  }
  await fs.rename(fromPath, toPath);
  return true;
}

export async function getStatus() {
  const [hasRuleFile, hasSkillDir, meta] = await Promise.all([
    exists(ACTIVE_RULE_FILE),
    exists(ACTIVE_SKILL_DIR),
    readStateMeta(),
  ]);
  const enabled = hasRuleFile || hasSkillDir;
  return {
    enabled,
    mode: meta.mode,
    hasRuleFile,
    hasSkillDir,
    pluginRoot: PLUGIN_ROOT,
    updatedAt: Date.now(),
  };
}

export async function setEnabled(nextEnabled) {
  const wantEnabled = Boolean(nextEnabled);
  const meta = await readStateMeta();

  if (wantEnabled) {
    if (await exists(PAUSED_SKILL_DIR)) {
      await movePath(PAUSED_SKILL_DIR, ACTIVE_SKILL_DIR);
    }
    await fs.mkdir(ACTIVE_RULES_DIR, { recursive: true });
    await fs.writeFile(ACTIVE_RULE_FILE, RULES_BY_MODE[meta.mode], 'utf8');
    if (await exists(PAUSED_RULE_FILE)) {
      await fs.rm(PAUSED_RULE_FILE, { force: true });
    }
  } else {
    if (await exists(ACTIVE_RULE_FILE)) {
      await movePath(ACTIVE_RULE_FILE, PAUSED_RULE_FILE);
    }
    if (await exists(ACTIVE_SKILL_DIR)) {
      await movePath(ACTIVE_SKILL_DIR, PAUSED_SKILL_DIR);
    }
  }

  return getStatus();
}

export async function setMode(nextMode) {
  const normalized = nextMode === 'explicit-only' ? 'explicit-only' : 'automatic';
  await writeStateMeta({ mode: normalized });
  const status = await getStatus();

  if (status.enabled) {
    await fs.mkdir(ACTIVE_RULES_DIR, { recursive: true });
    await fs.writeFile(ACTIVE_RULE_FILE, RULES_BY_MODE[normalized], 'utf8');
  } else {
    await fs.mkdir(PAUSED_RULES_DIR, { recursive: true });
    await fs.writeFile(PAUSED_RULE_FILE, RULES_BY_MODE[normalized], 'utf8');
  }

  return getStatus();
}

function extractTitle(html, fallback) {
  const titleMatch = html.match(/<title[^>]*>([^<]{1,120})<\/title>/i);
  if (titleMatch?.[1]?.trim()) return titleMatch[1].trim();
  const h1Match = html.match(/<h1[^>]*>([^<]{1,120})<\/h1>/i);
  if (h1Match?.[1]?.trim()) return h1Match[1].trim();
  return fallback;
}

export async function listArtifacts(limit = 60) {
  if (!(await exists(BRAIN_ROOT))) return [];

  const convEntries = await fs.readdir(BRAIN_ROOT, { withFileTypes: true });
  const items = [];

  for (const conv of convEntries) {
    if (!conv.isDirectory() || conv.name.startsWith('.')) continue;
    const convPath = path.join(BRAIN_ROOT, conv.name);
    let files;
    try {
      files = await fs.readdir(convPath, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const file of files) {
      if (!file.isFile() || file.name.startsWith('.') || !file.name.endsWith('.html')) {
        continue;
      }
      const id = `${conv.name}/${file.name}`;
      if (!VALID_ARTIFACT_ID_RE.test(id)) continue;

      const fullPath = path.join(convPath, file.name);
      try {
        const stat = await fs.stat(fullPath);
        if (stat.size > MAX_ARTIFACT_BYTES) continue;
        const headSlice = await fs.readFile(fullPath, 'utf8');
        items.push({
          id,
          filename: file.name,
          title: extractTitle(headSlice.slice(0, 4096), file.name.replace(/\.html$/i, '')),
          conversationId: conv.name,
          size: stat.size,
          mtimeMs: stat.mtimeMs,
        });
      } catch {
        // Ignore transient or unreadable files.
      }
    }
  }

  items.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return items.slice(0, limit);
}

export async function readArtifact(id) {
  if (typeof id !== 'string' || !VALID_ARTIFACT_ID_RE.test(id)) {
    throw Object.assign(new Error('Invalid artifact id'), { statusCode: 400 });
  }
  const resolved = path.resolve(BRAIN_ROOT, id);
  const rootWithSep = BRAIN_ROOT.endsWith(path.sep) ? BRAIN_ROOT : BRAIN_ROOT + path.sep;
  if (!resolved.startsWith(rootWithSep)) {
    throw Object.assign(new Error('Forbidden artifact path'), { statusCode: 403 });
  }

  const stat = await fs.stat(resolved);
  if (stat.size > MAX_ARTIFACT_BYTES) {
    throw Object.assign(new Error('Artifact exceeds 2 MiB limit'), { statusCode: 413 });
  }

  const html = await fs.readFile(resolved, 'utf8');
  const [conversationId, filename] = id.split('/');
  return {
    id,
    filename,
    title: extractTitle(html.slice(0, 4096), filename.replace(/\.html$/i, '')),
    conversationId,
    size: stat.size,
    mtimeMs: stat.mtimeMs,
    html,
  };
}
