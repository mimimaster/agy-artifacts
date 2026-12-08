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
  automatic: `# agy_artifacts Routing (Auto)

## Decision Criteria
Choose the presentation that lets the reader **scan, understand, compare, explore, and act on** the information. Proactively use an interactive or visual surface whenever spatial layout, visual encoding, structured comparison, enumeration, chronology, step-through state, or live parameter exploration communicates better than a Markdown wall of text — **even without an explicit UI request**.

## Choosing the Surface
- **Ordinary Markdown / Mermaid**: Short answers (1–2 paragraphs), direct code edits or debugging, patches/diffs, copyable code snippets (always keep full code and commands to copy in native Markdown fences), or simple static flowcharts / ER / architecture diagrams where Mermaid is cleaner.
- **Inline Interactive UI (\`show_artifacts\` · MCP \`agy_artifacts_ui\`)**: Default proactive visual surface embedded in the conversation. Read the lazy \`show_artifacts\` tool schema directly (no extra spec file needed), pick the component shape that fits the content, and pair it with 2–4 concise synthesis sentences (never repeat the widget row-by-row in prose):
  - **Composable structured UI (\`view: "board"\`)**: combine any mix of 13 zero-eval UI primitives (\`stats\`, \`progress\`, \`callout\`, \`kv\`, \`compare\`, \`matrix\`, \`steps\`, \`checklist\`, \`timeline\`, \`lanes\`, \`cases\`, \`chart\`, \`tabs\`) for metrics, option trade-offs, capability heat maps, ordered steps, interactive checklists, chronologies, multi-actor handoffs, enumerated conditions/cases, or multi-angle tabs (\`view: "cases"\` also works as a direct shorthand).
  - **Live parameter exploration (\`view: "lab"\`)**: interactive sliders, presets, derived formulas, KPIs, and reactive \`curve\` / \`bars\` / \`dots\` plots.
  - **Playable state & specialized technical diagrams (\`view: "viz"\` + \`vizKind\`)**: 15 step-through or compact layouts (\`array\`, \`stack\`, \`list\`, \`tree\`, \`graph\`, \`hash\`, \`window\`, \`bits\`, \`grid\`, \`gantt\`, \`blocks\`, \`seek\`, \`layers\`, \`topo\`, \`seq\`).
  - **Structural dependency inspection (\`view: "xray"\`)**: clickable tokens with weighted arcs and multi-view switching.
  - **Quantitative charts (\`view: "chart"\`)**: \`donut\`, \`stack\`, \`hbar\`, \`bar\`, \`line\`, \`spark\` with reference lines and callout marks.
  - **Active-recall self-check (\`view: "quiz"\`, \`compact: true\`)**: Antigravity renders \`show_artifacts\` **above** post-tool text and **below** pre-tool text — always emit any referenced Markdown code block **before** calling \`show_artifacts\` (in the same turn, never after), or embed fenced code inside \`spec.question\`.
  - **Timed pipeline / searchable command list (\`view: "flow"\` / \`view: "cheatsheet"\`)**: when stages carry quantitative duration bars or \`fileUri\` jumps, or for multi-category command references (6+ items).
- **Custom HTML / Side-Pane Surface (\`agy_artifacts\` / \`generative_ui\`)**: When none of the built-in primitives fit — bespoke spatial/SVG/Canvas visuals go in a compact inline \`<agent-embed>\` (\`<= 450px\`); standalone analytical deliverables (reviews, audits, reports, prototypes, wide dashboards) go in a side-pane \`.html\` artifact (linked in chat, no \`<agent-embed>\`).

## Plan Mode Penetration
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
