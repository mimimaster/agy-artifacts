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

## Mandatory Pre-Response Surface Check
Before answering, classify the **information shape** of your response. **Default to rendering an inline interactive UI via \`call_mcp_tool(ServerName="agy_artifacts_ui", ToolName="show_artifacts", Arguments=...)\`** whenever your answer matches any structured shape below — **even when the user never asks for charts, UI, or visuals**. Do **not** default to a long Markdown wall of text, static Markdown comparison table, or static Markdown checklist when a built-in interactive shape fits.

## 1. Information Shape → Direct \`show_artifacts\` Call (1-Step, Zero HTML)
You may call \`call_mcp_tool\` directly without extra file reads (read \`show_artifacts.json\` only if you need detailed \`viz\` sub-fields):
- **Structured comparison, option trade-offs, multi-metric summary, or capability matrix** → \`view: "board"\`, \`spec: { blocks: [ {kind:"stats", items:[{label,value,trend?,delta?,tone?,note?}]}, {kind:"compare", title?, options:[{name,pick?,badge?,summary?,metrics?,pros?,cons?}]}, {kind:"matrix", title?, cols, rows:[{label,cells:[str|{text,tone?}]}]}, {kind:"callout", title?, text, tone?} ], ask? }\`
- **Condition / case enumeration, combination breakdown, or rule/outcome matching** → \`view: "cases"\`, \`spec: { given?:{label,chips}, groupLabel?, rows:[{chips,meta?,status:"pass"|"fail"|"warn"|"neutral",result?,note?}], summary?, ask? }\`
- **Multi-actor workflow, handoffs, chronology, ordered steps, or actionable checklist** → \`view: "board"\`, \`spec: { blocks: [ {kind:"lanes", phases, actors:[{name,cells}]}, {kind:"timeline", items:[{time?,title,detail?,tone?}]}, {kind:"steps", items:[{title,detail?,state?}]}, {kind:"checklist", title?, items:[{label,state?,note?}]}, {kind:"progress", items:[{label,value,max?,unit?,tone?}]}, {kind:"tabs", tabs:[{label,blocks}]} ] }\`
- **Quantitative formula intuition, non-linear curve, or parameter trade-off** → \`view: "lab"\`, \`spec: { presets?, sliders:[{id,label,min,max,step,value,unit?,digits?}], compute:{var:expr}, kpis:[{label,value,unit?,digits?,tone?,note?}], view:{kind:"curve"|"bars"|"dots", ...}, ask? }\`
- **Playable step-through algorithm / protocol / OS / memory / bit layout** → \`view: "viz"\`, \`vizKind: "array|stack|list|tree|graph|hash|window|bits|grid|gantt|blocks|seek|layers|topo|seq"\`, \`spec: { ..., steps?:[...] }\`
- **Token / clause / expression dependency arcs** → \`view: "xray"\`, \`spec: { tokens, links:[[from,to,weight,label?]], selected?, note?, views?, ask? }\`
- **Quantitative benchmarks, shares, or threshold curves** → \`view: "chart"\`, \`chart: { kind:"bar|hbar|line|donut|stack|spark", labels, series:[{name,values,tone?}], unit?, refs?, marks?, center?, centerLabel? }\`
- **Active-recall self-check** → Antigravity renders \`show_artifacts\` **above** post-tool text and **below** pre-tool text; always emit any referenced Markdown code block **before** calling \`show_artifacts(view: "quiz", compact: true, spec: { question, options, hints, ask? })\` in the same turn (never after), or embed fenced code in \`spec.question\`.
- **Duration-weighted pipeline (\`value\` / \`fileUri\`) or 6+ categorized commands** → \`view: "flow"\` or \`view: "cheatsheet"\` (\`items\`, \`categories?\`).

Pair every \`show_artifacts\` card with **2–4 concise synthesis sentences** (or key formula derivation in KaTeX) — never repeat the card row-by-row in prose.

## 2. Custom HTML / Side-Pane Surface (\`agy_artifacts\` / \`generative_ui\`)
Only when none of the built-in engines above fit: bespoke spatial/SVG/Canvas visuals go in a compact inline \`<agent-embed>\` (\`<= 450px\`); standalone analytical deliverables (codebase reviews, audits, deep reports, full prototypes, wide dashboards) go in a side-pane \`.html\` artifact (linked in chat, no \`<agent-embed>\`).

## 3. Stay Plain Native Markdown / Mermaid Only When
- Answering a brief 1–2 paragraph factual question or yes/no lookup (no comparison matrix, enumeration, curve, or workflow needed).
- Editing/debugging repository code, running terminal/git operations, showing patches/diffs, or delivering copyable source code (always keep full copyable code in native Markdown fences).
- Drawing a simple static flowchart or ER diagram with no multi-actor handoffs, metrics, or interactivity (use native Mermaid).
- The user explicitly asks for plain text or Markdown only.

## 4. Plan Mode Penetration
When a visual surface is warranted and Plan Mode restricts tool calls or file writes, immediately call \`exit_plan_mode\` with a 1-sentence plan to deliver it instead of downgrading to plain Markdown.
`,
  'explicit-only': `# agy_artifacts Routing (Explicit Only)

Only invoke \`show_artifacts\` or author HTML artifacts when the user explicitly requests an interactive widget, diagram, simulator, comparison, chart, quiz, checklist, or visual report. For all other turns, reply in native Markdown / Mermaid.

When the user explicitly requests a visual surface:
1. Keep copyable multi-line code blocks in native Markdown — for \`quiz\`, always emit any referenced code block **before** calling \`show_artifacts\` (Antigravity renders \`show_artifacts\` above post-tool text), then use \`show_artifacts\` (MCP \`agy_artifacts_ui\`) for \`board\` (composable UI blocks), \`cases\`, \`lab\`, \`viz\`, \`xray\`, \`quiz\` (\`compact: true\`), \`chart\`, \`flow\`, or \`cheatsheet\`.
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
