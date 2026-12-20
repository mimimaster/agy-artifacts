import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';
import { renderBoardView, renderCasesBlock } from './board-view.js';
import { renderFormView } from './form-view.js';
import { renderQuizSetView } from './quiz-set-view.js';
import { renderLabView } from './lab-view.js';
import { isRichTopoSpec, renderInteractiveTopoView } from './topo-view.js';

const PASSTHROUGH_SCHEMA = {
  '~standard': {
    version: 1,
    vendor: 'agy_artifacts',
    validate: (value) => ({ value }),
  },
  parse: (value) => value,
  safeParse: (value) => ({ success: true, data: value }),
};

const TONE_COLOR = {
  accent: 'var(--sa-accent)',
  success: 'var(--sa-ok)',
  warning: 'var(--sa-warn)',
  danger: 'var(--sa-err)',
};

const isStandalonePreview =
  typeof window !== 'undefined' &&
  window.self === window.top &&
  new URLSearchParams(window.location.search).has('demo');

const root = document.getElementById('app');

let app = null;
let payload = null;
let lastPayloadKey = '';
let activeCategory = '全部';
let searchQuery = '';
let activeFlowIdx = 0;
let pickedKey = null;
let pickedLabel = '';
let copiedCodeKey = '';
let copyTimer = null;
let toastText = '';
let toastTimer = null;
let caps = {};

let headerSlot = null;
let bodySlot = null;
let toastSlot = null;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function ensureLayoutSlots() {
  if (headerSlot && bodySlot && toastSlot) return;
  root.innerHTML = '';
  const shell = el('div', 'sa-shell');
  headerSlot = el('div', 'sa-slot-header');
  bodySlot = el('div', 'sa-slot-body');
  toastSlot = el('div', 'sa-slot-toast');
  shell.appendChild(headerSlot);
  shell.appendChild(bodySlot);
  shell.appendChild(toastSlot);
  root.appendChild(shell);
}

function showToast(text) {
  clearTimeout(toastTimer);
  toastText = text || '';
  renderChrome();
  if (toastText) {
    toastTimer = setTimeout(() => {
      toastText = '';
      renderChrome();
    }, 2400);
  }
}

function parseCssColorLuminance(bg) {
  if (!bg) return null;
  const rgb = bg.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)/i);
  if (rgb) {
    const alpha = rgb[4] !== undefined ? Number(rgb[4]) : 1;
    if (alpha <= 0.1) return null;
    const r = Number(rgb[1]) / 255;
    const g = Number(rgb[2]) / 255;
    const b = Number(rgb[3]) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const srgb = bg.match(/color\(\s*srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\s*\)/i);
  if (srgb) {
    const alpha = srgb[4] !== undefined ? Number(srgb[4]) : 1;
    if (alpha <= 0.1) return null;
    return 0.2126 * Number(srgb[1]) + 0.7152 * Number(srgb[2]) + 0.0722 * Number(srgb[3]);
  }
  return null;
}

function detectThemeFromBackground(explicitTheme) {
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;visibility:hidden;pointer-events:none;background:var(--color-background-primary, var(--color-background-secondary, transparent));';
  document.body.appendChild(probe);
  const bg = getComputedStyle(probe).backgroundColor;
  probe.remove();
  const lum = parseCssColorLuminance(bg);
  if (lum !== null) {
    return lum < 0.5 ? 'dark' : 'light';
  }
  if (explicitTheme === 'dark' || explicitTheme === 'light') return explicitTheme;
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

function applyContext(ctx) {
  if (!ctx) return;
  if (ctx.styles && ctx.styles.variables) {
    applyHostStyleVariables(ctx.styles.variables);
  }
  const resolved = detectThemeFromBackground(ctx.theme);
  applyDocumentTheme(resolved);
  document.documentElement.setAttribute('data-theme', resolved);
}

async function quoteToComposer(key, label, contextText) {
  const isClearing = pickedKey === key;
  try {
    if (isClearing) {
      if (app && !isStandalonePreview) {
        await app.updateModelContext({ content: [] });
      }
      pickedKey = null;
      pickedLabel = '';
      showToast('已清除输入框上下文引用');
    } else {
      if (app && !isStandalonePreview) {
        await app.updateModelContext({ content: [{ type: 'text', text: contextText }] });
      }
      pickedKey = key;
      pickedLabel = label;
      showToast(`已挂入输入框上下文：${label}`);
    }
    if (payload && (payload.view === 'flow' || payload.view === 'cheatsheet')) {
      renderBody();
    }
  } catch (err) {
    showToast(`引用失败：${err?.message || '当前视图不支持'}`);
  }
}

async function clearQuote() {
  if (!pickedKey) return;
  await quoteToComposer(pickedKey, pickedLabel, '');
}

async function sendFollowUp(label, promptText, btn) {
  const text =
    promptText || `针对「${payload.title}」中的「${label}」，请继续展开细节与实战注意事项。`;
  if (btn) btn.disabled = true;
  try {
    if (isStandalonePreview) {
      showToast(`预览模式：已模拟追问「${label}」`);
      return;
    }
    const res = await app.sendMessage({ role: 'user', content: [{ type: 'text', text }] });
    showToast(res && res.isError ? '宿主拒绝了追问发送' : `已发起关于「${label}」的追问`);
  } catch (err) {
    showToast(`追问失败：${err?.message || '当前视图不支持'}`);
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function openSourceFile(uri) {
  if (!uri) return;
  if (isStandalonePreview) {
    showToast(`预览模式：打开 ${uri}`);
    return;
  }
  try {
    const res = await app.request(
      { method: 'com.google.antigravity/toggle-aux-pane', params: { tabType: 'fileView', uri } },
      PASSTHROUGH_SCHEMA
    );
    showToast(res && res.isError ? '无法打开该源码文件' : '已在右侧栏打开源码');
  } catch {
    showToast('当前宿主不支持打开源码文件');
  }
}

async function copyText(text, key) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;opacity:0;';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    clearTimeout(copyTimer);
    copiedCodeKey = key;
    renderBody();
    copyTimer = setTimeout(() => {
      copiedCodeKey = '';
      renderBody();
    }, 1500);
  } catch {
    showToast('复制失败');
  }
}

// Bridge piwin's interact-runtime composer/propose-text directly onto MCP App updateModelContext!
window.piwinArtifact = {
  postAction(action, data) {
    if (action === 'composer/propose-text' && data && data.text) {
      const text = String(data.text);
      const short = text.length > 18 ? `${text.slice(0, 18)}…` : text;
      // Always update context (never toggle-clear when user clicks an updated lab ask button)
      pickedKey = null;
      void quoteToComposer(`piwin:${Date.now()}`, data.label || short, text);
    }
  },
};

function formatNum(n, unit) {
  const num = Number(n);
  if (!Number.isFinite(num)) return String(n);
  const str = Math.abs(num) >= 100 || Number.isInteger(num) ? String(Math.round(num * 10) / 10) : num.toFixed(1);
  return unit ? `${str}${unit}` : str;
}

function normalizeData(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const items = Array.isArray(raw.items)
    ? raw.items
        .filter((x) => x && typeof x === 'object')
        .map((it) => {
          const num = it.value !== undefined && it.value !== null ? Number(it.value) : undefined;
          return {
            name: String(it.name || '').trim(),
            code: typeof it.code === 'string' ? it.code.trim() : '',
            badge: typeof it.badge === 'string' ? it.badge.trim() : '',
            tone: ['neutral', 'accent', 'success', 'warning', 'danger'].includes(it.tone)
              ? it.tone
              : 'neutral',
            category: typeof it.category === 'string' ? it.category.trim() : '',
            value: Number.isFinite(num) ? num : undefined,
            unit: typeof it.unit === 'string' ? it.unit.trim() : '',
            summary: typeof it.summary === 'string' ? it.summary.trim() : '',
            detail: typeof it.detail === 'string' ? it.detail.trim() : '',
            metrics: Array.isArray(it.metrics)
              ? it.metrics
                  .filter((m) => m && typeof m === 'object' && m.label && m.value !== undefined)
                  .map((m) => ({ label: String(m.label).trim(), value: String(m.value).trim() }))
              : [],
            fileUri: typeof it.fileUri === 'string' && it.fileUri.startsWith('file:///') ? it.fileUri : '',
            followUpPrompt: typeof it.followUpPrompt === 'string' ? it.followUpPrompt.trim() : '',
          };
        })
    : [];

  const validViews = ['board', 'cases', 'form', 'lab', 'viz', 'xray', 'quiz', 'chart', 'flow', 'cheatsheet'];
  const view = validViews.includes(raw.view) ? raw.view : raw.chart ? 'chart' : 'flow';

  return {
    title: typeof raw.title === 'string' ? raw.title.trim() : '',
    subtitle: String(raw.subtitle || '').trim(),
    compact: Boolean(raw.compact),
    view,
    vizKind: typeof raw.vizKind === 'string' ? raw.vizKind.trim() : '',
    spec: raw.spec && typeof raw.spec === 'object' ? raw.spec : null,
    categories: Array.isArray(raw.categories)
      ? raw.categories.map((c) => String(c || '').trim()).filter(Boolean)
      : [],
    chart: raw.chart && typeof raw.chart === 'object' ? raw.chart : null,
    items,
  };
}

function collectCategories(data) {
  const set = new Set();
  for (const c of data.categories || []) if (c && c !== '全部') set.add(c);
  for (const it of data.items || []) if (it.category && it.category !== '全部') set.add(it.category);
  const arr = Array.from(set);
  return arr.length > 1 ? ['全部', ...arr] : [];
}

// ============================================================================
// Piwin Kit Mount Helpers (Lab, Viz x15, X-Ray, Quiz, Chart x6)
// ============================================================================
const VIZ_TONE_ALIASES = {
  ok: 'ok', success: 'ok', green: 'ok', valid: 'ok', done: 'ok', good: 'ok', match: 'ok',
  warn: 'warn', warning: 'warn', yellow: 'warn', amber: 'warn', orange: 'warn', pivot: 'warn', current: 'warn',
  risk: 'risk', danger: 'risk', error: 'risk', red: 'risk', dup: 'risk', duplicate: 'risk', conflict: 'risk', bad: 'risk',
  accent: 'accent', primary: 'accent', blue: 'accent', active: 'accent', window: 'accent', selected: 'accent', highlight: 'accent',
  info: 'info', cyan: 'info', teal: 'info', purple: 'info', secondary: 'info',
  muted: 'muted', neutral: 'muted', gray: 'muted', grey: 'muted', dim: 'muted', visited: 'muted',
};

function mapVizTone(val) {
  if (typeof val !== 'string') return '';
  return VIZ_TONE_ALIASES[val.trim().toLowerCase()] || '';
}

function cleanKey(k) {
  let s = String(k).trim();
  while (s.length >= 2 && ((s[0] === '"' && s[s.length - 1] === '"') || (s[0] === "'" && s[s.length - 1] === "'"))) {
    s = s.slice(1, -1).trim();
  }
  return s;
}

function normalizeToneMap(raw) {
  if (Array.isArray(raw)) {
    const out = {};
    for (const idx of raw) {
      if (idx !== null && idx !== undefined) out[cleanKey(idx)] = 'accent';
    }
    return out;
  }
  if (!raw || typeof raw !== 'object') return raw;
  const out = {};
  for (const [rawK, v] of Object.entries(raw)) {
    const k = cleanKey(rawK);
    const mapped = mapVizTone(v);
    if (!mapped) continue;
    const rangeMatch = k.match(/^(\d+)\s*(?:-|\.\.)\s*(\d+)$/);
    if (rangeMatch) {
      const a = Number(rangeMatch[1]);
      const b = Number(rangeMatch[2]);
      for (let i = Math.min(a, b); i <= Math.max(a, b) && i < 64; i++) out[String(i)] = mapped;
    } else {
      out[k] = mapped;
    }
  }
  return out;
}

function normalizeArrayPointers(raw, itemLen) {
  if (Array.isArray(raw)) {
    const out = {};
    for (const entry of raw) {
      if (!entry || typeof entry !== 'object') continue;
      const idx = entry.index ?? entry.idx ?? entry.at ?? entry.pos;
      const lbl = entry.label ?? entry.name ?? entry.text;
      if (idx !== undefined && lbl) {
        const k = cleanKey(idx);
        out[k] = out[k] ? `${out[k]},${lbl}` : String(lbl);
      }
    }
    return out;
  }
  if (!raw || typeof raw !== 'object') return raw;
  const entries = Object.entries(raw).map(([k, v]) => [cleanKey(k), v]);
  if (entries.length === 0) return raw;
  // Detect LLM inversion like {"L": 0, "R": 2} (label -> index) and convert to {"0": "L", "2": "R"}
  const looksInverted = entries.every(([k, v]) => {
    const keyIsIndex = /^\d+$/.test(k);
    const valNum = typeof v === 'number' ? v : /^\d+$/.test(cleanKey(v)) ? Number(cleanKey(v)) : NaN;
    return !keyIsIndex && Number.isInteger(valNum) && valNum >= 0 && (itemLen === 0 || valNum < itemLen);
  });
  const out = {};
  if (looksInverted) {
    for (const [lbl, v] of entries) {
      const k = cleanKey(v);
      out[k] = out[k] ? `${out[k]},${lbl}` : String(lbl);
    }
    return out;
  }
  for (const [k, v] of entries) {
    out[k] = v;
  }
  return out;
}

function extractStepNote(obj) {
  for (const key of ['note', 'caption', 'desc', 'description', 'text', 'summary', 'detail', 'explanation', 'message', 'title']) {
    if (typeof obj[key] === 'string' && obj[key].trim()) return obj[key].trim();
  }
  return undefined;
}

function extractStepUpto(obj) {
  for (const key of ['upto', 'upTo', 'up_to', 'msgCount', 'visible', 'count', 'progress']) {
    if (obj[key] !== undefined && obj[key] !== null && obj[key] !== '') {
      const n = Number(obj[key]);
      if (Number.isFinite(n)) return n;
    }
  }
  return undefined;
}

function normalizeVizFrame(kind, rawFrame, itemLen) {
  if (typeof rawFrame === 'string') return { note: rawFrame };
  if (typeof rawFrame === 'number' && Number.isFinite(rawFrame)) return { upto: rawFrame };
  if (!rawFrame || typeof rawFrame !== 'object') return rawFrame;

  // Flatten nested step wrappers models often emit (e.g. { state: { upto: 3 }, caption: "..." })
  let next = { ...rawFrame };
  for (const wrapKey of ['state', 'patch', 'override', 'data', 'changes']) {
    if (next[wrapKey] && typeof next[wrapKey] === 'object' && !Array.isArray(next[wrapKey])) {
      const inner = next[wrapKey];
      delete next[wrapKey];
      next = { ...next, ...inner };
    }
  }

  const noteVal = extractStepNote(next);
  if (noteVal !== undefined) next.note = noteVal;

  const uptoVal = extractStepUpto(next);
  if (uptoVal !== undefined) next.upto = uptoVal;

  if (Array.isArray(next.messages) && !Array.isArray(next.msgs)) {
    next.msgs = next.messages;
  }

  if (next.marks !== undefined) next.marks = normalizeToneMap(next.marks);
  if (next.linkMarks !== undefined) next.linkMarks = normalizeToneMap(next.linkMarks);
  if (Array.isArray(next.edgeMarks)) {
    next.edgeMarks = next.edgeMarks.map((e) =>
      Array.isArray(e) && e.length >= 3 ? [e[0], e[1], mapVizTone(e[2]) || e[2]] : e
    );
  }
  if (next.table && typeof next.table === 'object' && next.table.marks) {
    next.table = { ...next.table, marks: normalizeToneMap(next.table.marks) };
  }
  if (Array.isArray(next.fields)) {
    next.fields = next.fields.map((f) =>
      f && typeof f === 'object' && f.tone ? { ...f, tone: mapVizTone(f.tone) || f.tone } : f
    );
  }
  if (Array.isArray(next.blocks)) {
    next.blocks = next.blocks.map((b) =>
      b && typeof b === 'object' && b.tone ? { ...b, tone: mapVizTone(b.tone) || b.tone } : b
    );
  }
  if (kind === 'array') {
    if (next.pointers !== undefined) {
      next.pointers = normalizeArrayPointers(next.pointers, itemLen);
    }
    // Support optional window/range shorthand on array steps (e.g. window:[0,2] or start/size)
    let wStart = null;
    let wEnd = null;
    if (Array.isArray(next.window) && next.window.length >= 2) {
      wStart = Number(next.window[0]);
      wEnd = Number(next.window[1]);
    } else if (Array.isArray(next.range) && next.range.length >= 2) {
      wStart = Number(next.range[0]);
      wEnd = Number(next.range[1]);
    } else if (typeof next.start === 'number' && typeof next.size === 'number' && next.size > 0) {
      wStart = next.start;
      wEnd = next.start + next.size - 1;
    }
    if (Number.isInteger(wStart) && Number.isInteger(wEnd) && wEnd >= wStart) {
      const mergedMarks = { ...(next.marks && typeof next.marks === 'object' ? next.marks : {}) };
      for (let i = wStart; i <= wEnd; i++) {
        if (!mergedMarks[String(i)]) mergedMarks[String(i)] = 'accent';
      }
      next.marks = mergedMarks;
      if (!next.pointers || Object.keys(next.pointers).length === 0) {
        next.pointers = wStart === wEnd ? { [String(wStart)]: 'L,R' } : { [String(wStart)]: 'L', [String(wEnd)]: 'R' };
      }
    }
  } else if (next.pointers && typeof next.pointers === 'object' && !Array.isArray(next.pointers)) {
    const cleaned = {};
    for (const [k, v] of Object.entries(next.pointers)) cleaned[cleanKey(k)] = v;
    next.pointers = cleaned;
  }
  if (kind === 'layers') {
    return normalizeLayersFrame(next);
  }
  return next;
}

function gcdInt(a, b) {
  let x = Math.abs(a | 0);
  let y = Math.abs(b | 0);
  while (y) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

function normalizeLayersFrame(next) {
  const rawRows = Array.isArray(next.rows)
    ? next.rows
    : Array.isArray(next.layers)
      ? next.layers
      : Array.isArray(next.tiers)
        ? next.tiers
        : Array.isArray(next.levels)
          ? next.levels
          : Array.isArray(next.stack)
            ? next.stack
            : null;
  if (!rawRows || rawRows.length === 0) return next;

  const parsed = rawRows
    .slice(0, 12)
    .map((row, rowIdx) => {
      if (typeof row === 'string' || typeof row === 'number') {
        return {
          label: `L${rowIdx + 1}`,
          sub: undefined,
          rowTone: '',
          rowSeries: (rowIdx % 6) + 1,
          parts: [{ text: String(row) }],
          needsSpan: true,
        };
      }
      if (!row || typeof row !== 'object') return null;
      const label = String(row.label ?? row.name ?? row.title ?? row.layer ?? row.id ?? '').trim();
      const rawSub = row.sub ?? row.subtitle ?? row.desc ?? row.description ?? row.detail ?? row.note;
      let sub = rawSub !== undefined && rawSub !== null && String(rawSub).trim() ? String(rawSub).trim() : undefined;
      const rowTone = mapVizTone(row.tone ?? row.color);
      const explicitRowSeries = Number(row.series);
      const validRowSeries =
        Number.isFinite(explicitRowSeries) && explicitRowSeries >= 1 && explicitRowSeries <= 6
          ? Math.round(explicitRowSeries)
          : undefined;

      const rawParts = Array.isArray(row.parts)
        ? row.parts
        : Array.isArray(row.items)
          ? row.items
          : Array.isArray(row.components)
            ? row.components
            : Array.isArray(row.modules)
              ? row.modules
              : Array.isArray(row.nodes)
                ? row.nodes
                : Array.isArray(row.blocks)
                  ? row.blocks
                  : Array.isArray(row.cells)
                    ? row.cells
                    : [];

      let parts = rawParts
        .slice(0, 12)
        .map((p) => {
          if (typeof p === 'string' || typeof p === 'number') {
            return { text: String(p) };
          }
          if (!p || typeof p !== 'object') return null;
          const text = String(p.text ?? p.label ?? p.name ?? p.title ?? p.value ?? '').trim();
          const out = { ...p, text };
          const tone = mapVizTone(p.tone ?? p.color);
          if (tone) out.tone = tone;
          else delete out.tone;
          return out;
        })
        .filter(Boolean);

      if (parts.length === 0) {
        if (sub) {
          parts = [{ text: sub }];
          sub = undefined;
        } else if (label) {
          parts = [{ text: label }];
        }
      }

      const needsSpan = parts.length > 0 && parts.every((p) => p.from === undefined && p.to === undefined);
      const rowSeries = validRowSeries ?? (needsSpan && !rowTone ? (rowIdx % 6) + 1 : undefined);
      return { label, sub, rowTone, rowSeries, parts, needsSpan };
    })
    .filter(Boolean);

  if (parsed.length === 0) return next;

  let maxExplicitTo = 0;
  for (const r of parsed) {
    if (!r.needsSpan) {
      for (const p of r.parts) {
        const to = Number(p.to ?? p.from ?? 1);
        if (Number.isFinite(to)) maxExplicitTo = Math.max(maxExplicitTo, Math.round(to));
      }
    }
  }

  const autoCounts = parsed.filter((r) => r.needsSpan).map((r) => Math.max(1, r.parts.length));
  let totalCols = Math.max(Array.isArray(next.cols) ? next.cols.length : 0, maxExplicitTo, 1);
  if (autoCounts.length > 0) {
    let lcmCols = totalCols;
    let overflow = false;
    for (const c of autoCounts) {
      const nextLcm = (lcmCols / gcdInt(lcmCols, c)) * c;
      if (nextLcm > 12) {
        overflow = true;
        break;
      }
      lcmCols = nextLcm;
    }
    totalCols = overflow ? Math.min(12, Math.max(totalCols, ...autoCounts)) : lcmCols;
  }

  next.rows = parsed.map((r) => {
    const k = r.parts.length;
    const parts = r.parts.map((p, idx) => {
      const out = { ...p };
      if (r.needsSpan) {
        const from = Math.floor((idx * totalCols) / k) + 1;
        const to = Math.max(from, Math.floor(((idx + 1) * totalCols) / k));
        out.from = from;
        out.to = to;
      }
      if (!out.tone && r.rowTone) out.tone = r.rowTone;
      if (!out.tone && out.series === undefined && r.rowSeries !== undefined) out.series = r.rowSeries;
      return out;
    });
    return {
      label: r.label,
      ...(r.sub !== undefined ? { sub: r.sub } : {}),
      parts,
    };
  });

  if (autoCounts.length > 0 && (!Array.isArray(next.cols) || next.cols.length < totalCols)) {
    const existing = Array.isArray(next.cols) ? next.cols.slice() : [];
    while (existing.length < totalCols) existing.push(1);
    next.cols = existing;
  }

  return next;
}

function guessActorIcon(label) {
  const s = String(label || '').toLowerCase();
  if (/手机|移动|phone|mobile|ios|android/.test(s)) return 'phone';
  if (/浏览|browser|chrome|safari|用户|user|client|客户端|前端|spa|web|app/.test(s)) return 'laptop';
  if (/数据|存储|db|database|redis|mysql|postgres|sql|资源|resource|storage|bucket/.test(s)) return 'db';
  if (/网关|路由|router|gateway|proxy|nginx|cdn|lb/.test(s)) return 'router';
  if (/防火墙|firewall|waf/.test(s)) return 'firewall';
  if (/云|cloud|internet|公网|外部/.test(s)) return 'cloud';
  if (/交换|switch/.test(s)) return 'switch';
  return 'server';
}

function resolveActorRef(ref, actors) {
  if (ref === undefined || ref === null) return '';
  const raw = cleanKey(ref);
  if (actors.some((a) => String(a.id) === raw)) return raw;
  const byLabel = actors.find((a) => String(a.label) === raw);
  if (byLabel) return String(byLabel.id);
  if (/^\d+$/.test(raw)) {
    const idx = Number(raw);
    if (actors[idx]) return String(actors[idx].id);
  }
  return raw;
}

function normalizeSeqSpec(spec, steps) {
  // Normalize actors from string[] or {id,label/name,icon}[]
  const rawActors = Array.isArray(spec.actors)
    ? spec.actors
    : Array.isArray(spec.participants)
      ? spec.participants
      : Array.isArray(spec.lanes)
        ? spec.lanes
        : [];
  const actors = rawActors.map((a, idx) => {
    if (typeof a === 'string') {
      const label = a.trim() || `Actor ${idx}`;
      return { id: String(idx), label, icon: guessActorIcon(label) };
    }
    if (a && typeof a === 'object') {
      const label = String(a.label ?? a.name ?? a.title ?? a.id ?? idx).trim();
      const id = String(a.id ?? idx);
      const icon = typeof a.icon === 'string' && a.icon.trim() ? a.icon.trim() : guessActorIcon(label);
      return { ...a, id, label, icon };
    }
    return { id: String(idx), label: String(idx), icon: 'server' };
  });
  if (actors.length > 0) spec.actors = actors;

  // Synthesize msgs from steps if model placed {from, to, label, note} directly in steps[]
  let msgs = Array.isArray(spec.msgs) ? spec.msgs : Array.isArray(spec.messages) ? spec.messages : null;
  if ((!msgs || msgs.length === 0) && Array.isArray(steps) && steps.some((st) => st && typeof st === 'object' && st.from !== undefined && st.to !== undefined)) {
    msgs = [];
    const nextSteps = [];
    for (const st of steps) {
      if (!st || typeof st !== 'object') continue;
      if (st.from !== undefined && st.to !== undefined) {
        msgs.push({
          from: resolveActorRef(st.from, actors),
          to: resolveActorRef(st.to, actors),
          label: String(st.label ?? st.msg ?? st.message ?? st.action ?? st.title ?? '').trim(),
          ...(st.tone ? { tone: mapVizTone(st.tone) || st.tone } : {}),
        });
      }
      nextSteps.push({
        ...st,
        upto: msgs.length,
        note: st.note || st.label || st.msg || '',
      });
    }
    spec.msgs = msgs;
    return nextSteps;
  }

  // Otherwise normalize existing msgs actor refs & tone aliases
  if (Array.isArray(msgs) && msgs.length > 0) {
    spec.msgs = msgs.map((m) => {
      if (!m || typeof m !== 'object') return m;
      return {
        ...m,
        from: resolveActorRef(m.from, actors),
        to: resolveActorRef(m.to, actors),
        label: String(m.label ?? m.text ?? m.msg ?? m.name ?? '').trim(),
        ...(m.tone ? { tone: mapVizTone(m.tone) || m.tone } : {}),
      };
    });
  }

  // Normalize states keys (allow actor label or numeric index as key)
  if (spec.states && typeof spec.states === 'object' && !Array.isArray(spec.states) && actors.length > 0) {
    const mappedStates = {};
    for (const [k, v] of Object.entries(spec.states)) {
      mappedStates[resolveActorRef(k, actors)] = v;
    }
    spec.states = mappedStates;
  }

  return steps;
}

function normalizeVizSpec(vizKind, rawSpec) {
  if (!rawSpec || typeof rawSpec !== 'object') return { kind: vizKind, spec: rawSpec };
  // Flatten if model nested core fields under spec.viz
  let unwrapped = { ...rawSpec };
  if (unwrapped.viz && typeof unwrapped.viz === 'object' && !Array.isArray(unwrapped.viz)) {
    const innerViz = unwrapped.viz;
    delete unwrapped.viz;
    unwrapped = { ...innerViz, ...unwrapped };
  }
  // Friendly aliases for common array / gantt / graph / bits fields
  let kind = vizKind || unwrapped.vizKind || '';
  if (kind === 'array' || kind === 'stack' || kind === 'window') {
    if (!Array.isArray(unwrapped.items)) {
      const alt = unwrapped.values ?? unwrapped.arr ?? unwrapped.data ?? unwrapped.chars;
      if (Array.isArray(alt)) unwrapped.items = alt;
      else if (typeof alt === 'string' && alt.length > 0) unwrapped.items = Array.from(alt);
    }
  }
  if (kind === 'gantt' && !Array.isArray(unwrapped.segments)) {
    const alt = unwrapped.tasks ?? unwrapped.bars ?? unwrapped.items;
    if (Array.isArray(alt)) {
      unwrapped.segments = alt.map((g) =>
        g && typeof g === 'object'
          ? { label: g.label ?? g.name ?? g.id ?? '', from: g.from ?? g.start ?? 0, to: g.to ?? g.end ?? 1 }
          : g
      );
    }
  }
  if (kind === 'graph' && !Array.isArray(unwrapped.edges) && Array.isArray(unwrapped.links)) {
    unwrapped.edges = unwrapped.links;
  }
  if (kind === 'graph' && Array.isArray(unwrapped.edges)) {
    unwrapped.edges = unwrapped.edges.map((e) =>
      e && !Array.isArray(e) && typeof e === 'object' ? [e.from ?? e.source, e.to ?? e.target, e.weight ?? e.label] : e
    );
  }
  if (kind === 'bits' && !Array.isArray(unwrapped.fields)) {
    const alt = unwrapped.segments ?? unwrapped.parts;
    if (Array.isArray(alt)) {
      unwrapped.fields = alt.map((f) =>
        f && typeof f === 'object' ? { ...f, bits: f.bits ?? f.size ?? f.len ?? f.width ?? 1 } : f
      );
    }
  }

  // If model chose vizKind="window" with string/value items (character sliding window), render cleanly as array
  if (kind === 'window' && Array.isArray(unwrapped.items) && unwrapped.items.length > 0) {
    kind = 'array';
  }
  const itemLen = Array.isArray(unwrapped.items) ? unwrapped.items.length : 0;
  const spec = normalizeVizFrame(kind, unwrapped, itemLen);
  let steps = Array.isArray(unwrapped.steps)
    ? unwrapped.steps.map((st) => normalizeVizFrame(kind, st, itemLen))
    : null;

  if (kind === 'seq') {
    steps = normalizeSeqSpec(spec, steps);
  }

  if (Array.isArray(steps)) {
    // Auto-progress upto for upto-driven visualizations if model omitted per-step upto
    const uptoKinds = new Set(['seq', 'grid', 'gantt', 'seek', 'layers']);
    if (uptoKinds.has(kind) && steps.length > 1) {
      const hasDistinctUpto = new Set(steps.map((s) => s && s.upto).filter((v) => v !== undefined)).size > 1;
      if (!hasDistinctUpto) {
        steps.forEach((st, idx) => {
          if (st && typeof st === 'object') {
            st.upto = kind === 'seq' ? idx + 1 : idx;
          }
        });
      }
    }
    // Fallback note for seq steps so playback bar is never blank
    if (kind === 'seq' && Array.isArray(spec.msgs)) {
      steps.forEach((st, idx) => {
        if (st && typeof st === 'object' && !st.note) {
          const msgIdx = typeof st.upto === 'number' ? st.upto - 1 : idx;
          const m = spec.msgs[msgIdx];
          if (m && m.label) st.note = String(m.label);
        }
      });
    }
    spec.steps = steps;
  }
  return { kind, spec };
}

function topoSortCompute(rawCompute) {
  if (!rawCompute || typeof rawCompute !== 'object' || Array.isArray(rawCompute)) return rawCompute;
  const keys = Object.keys(rawCompute);
  if (keys.length <= 1) return rawCompute;
  const keySet = new Set(keys);
  const deps = new Map();
  for (const k of keys) {
    const expr = String(rawCompute[k] ?? '');
    const refs = new Set();
    const matches = expr.match(/[a-zA-Z_][a-zA-Z0-9_]*/g) || [];
    for (const id of matches) {
      if (id !== k && keySet.has(id)) refs.add(id);
    }
    deps.set(k, refs);
  }
  const ordered = [];
  const state = new Map(); // 1 = visiting, 2 = visited
  function visit(k) {
    const st = state.get(k);
    if (st === 2 || st === 1) return;
    state.set(k, 1);
    for (const d of deps.get(k) || []) visit(d);
    state.set(k, 2);
    ordered.push(k);
  }
  for (const k of keys) visit(k);
  const sorted = {};
  for (const k of ordered) sorted[k] = rawCompute[k];
  return sorted;
}

function normalizeLabSpec(rawSpec) {
  if (!rawSpec || typeof rawSpec !== 'object') return rawSpec;
  const spec = { ...rawSpec };
  if (spec.compute && typeof spec.compute === 'object') {
    spec.compute = topoSortCompute(spec.compute);
  }
  if (Array.isArray(spec.kpis)) {
    spec.kpis = spec.kpis.map((k) =>
      k && typeof k === 'object' && k.tone ? { ...k, tone: mapVizTone(k.tone) || k.tone } : k
    );
  }
  if (spec.view && typeof spec.view === 'object') {
    const v = { ...spec.view };
    for (const listKey of ['items', 'series', 'marks', 'points', 'segments']) {
      if (Array.isArray(v[listKey])) {
        v[listKey] = v[listKey].map((item) =>
          item && typeof item === 'object' && item.tone
            ? { ...item, tone: mapVizTone(item.tone) || item.tone }
            : item
        );
      }
    }
    spec.view = v;
  }
  return spec;
}

function createKitFigure(attrName, attrValue, specObj, captionText) {
  const fig = document.createElement('figure');
  if (attrValue !== undefined && attrValue !== null) {
    fig.setAttribute(attrName, String(attrValue));
  } else {
    fig.setAttribute(attrName, '');
  }
  const script = document.createElement('script');
  script.type = 'application/json';
  script.textContent = JSON.stringify(specObj);
  fig.appendChild(script);
  if (captionText) {
    const cap = document.createElement('figcaption');
    cap.textContent = captionText;
    fig.appendChild(cap);
  }
  return fig;
}

// ============================================================================
// Editorial Flow View
// ============================================================================
function renderFlowView(data) {
  const steps = data.items;
  if (steps.length === 0) return el('div', 'sa-empty', '暂无阶段数据');
  if (activeFlowIdx >= steps.length) activeFlowIdx = 0;

  const maxVal = Math.max(0, ...steps.map((s) => (typeof s.value === 'number' ? s.value : 0)));
  const totalVal = steps.reduce((sum, s) => sum + (typeof s.value === 'number' ? s.value : 0), 0);

  const wrap = el('div', 'sa-flow');
  const rail = el('div', 'sa-flow-rail' + (steps.length > 5 ? ' is-compact' : ''));

  steps.forEach((step, idx) => {
    const isActive = idx === activeFlowIdx;
    const isPicked = pickedKey === `flow:${idx}`;
    const node = el('button', 'sa-step' + (isActive ? ' is-active' : '') + (isPicked ? ' is-picked' : ''));
    node.type = 'button';

    const top = el('div', 'sa-step-top');
    top.appendChild(el('span', 'sa-step-num', String(idx + 1).padStart(2, '0')));
    if (step.tone && step.tone !== 'neutral') top.appendChild(el('span', `sa-dot sa-dot-${step.tone}`));
    node.appendChild(top);
    node.appendChild(el('div', 'sa-step-name', step.name));

    const metaVal = typeof step.value === 'number' ? formatNum(step.value, step.unit) : step.badge || '';
    if (metaVal) node.appendChild(el('div', 'sa-step-val', metaVal));

    if (maxVal > 0 && typeof step.value === 'number') {
      const bar = el('div', 'sa-step-bar');
      const fill = el('div', 'sa-step-bar-fill');
      fill.style.width = `${Math.max(8, Math.round((step.value / maxVal) * 100))}%`;
      if (TONE_COLOR[step.tone]) fill.style.background = TONE_COLOR[step.tone];
      bar.appendChild(fill);
      node.appendChild(bar);
    }

    node.addEventListener('click', () => {
      activeFlowIdx = idx;
      renderBody();
    });
    rail.appendChild(node);

    if (idx < steps.length - 1 && steps.length <= 5) {
      const arrow = el('span', 'sa-flow-arrow', '→');
      arrow.setAttribute('aria-hidden', 'true');
      rail.appendChild(arrow);
    }
  });
  wrap.appendChild(rail);

  const cur = steps[activeFlowIdx];
  const spot = el('div', 'sa-spotlight');
  const spotHead = el('div', 'sa-spot-head');

  const spotLeft = el('div', 'sa-spot-title-row');
  spotLeft.appendChild(el('span', 'sa-spot-idx', String(activeFlowIdx + 1).padStart(2, '0')));
  spotLeft.appendChild(el('span', 'sa-spot-title', cur.name));
  if (cur.badge) {
    spotLeft.appendChild(el('span', `sa-tag sa-tone-${cur.tone}`, cur.badge));
  } else if (typeof cur.value === 'number' && totalVal > 0) {
    const share = Math.round((cur.value / totalVal) * 100);
    spotLeft.appendChild(el('span', 'sa-tag sa-tone-neutral', `${formatNum(cur.value, cur.unit)} · 占 ${share}%`));
  }
  spotHead.appendChild(spotLeft);

  const nav = el('div', 'sa-spot-nav');
  const prevBtn = el('button', 'sa-nav-btn', '‹');
  prevBtn.type = 'button';
  prevBtn.disabled = activeFlowIdx === 0;
  prevBtn.addEventListener('click', () => {
    if (activeFlowIdx > 0) {
      activeFlowIdx -= 1;
      renderBody();
    }
  });
  const nextBtn = el('button', 'sa-nav-btn', '›');
  nextBtn.type = 'button';
  nextBtn.disabled = activeFlowIdx === steps.length - 1;
  nextBtn.addEventListener('click', () => {
    if (activeFlowIdx < steps.length - 1) {
      activeFlowIdx += 1;
      renderBody();
    }
  });
  nav.appendChild(prevBtn);
  nav.appendChild(nextBtn);
  spotHead.appendChild(nav);
  spot.appendChild(spotHead);

  if (cur.summary || cur.detail) spot.appendChild(el('p', 'sa-spot-body', cur.detail || cur.summary));

  if (cur.metrics.length > 0) {
    const mrow = el('div', 'sa-inline-metrics');
    for (const m of cur.metrics) {
      const kv = el('span', 'sa-kv');
      kv.appendChild(el('span', 'sa-k', m.label));
      kv.appendChild(el('span', 'sa-v', m.value));
      mrow.appendChild(kv);
    }
    spot.appendChild(mrow);
  }

  const actions = el('div', 'sa-spot-actions');
  const key = `flow:${activeFlowIdx}`;
  const isPicked = pickedKey === key;
  if (caps.updateModelContext !== undefined || isStandalonePreview) {
    const qBtn = el('button', 'sa-ghost-pill' + (isPicked ? ' is-picked' : ''), isPicked ? '✓ 已引用此阶段' : '+ 引用此阶段');
    qBtn.type = 'button';
    qBtn.addEventListener('click', () => {
      const ctx = `[用户在「${data.title}」流程中选中了阶段 ${activeFlowIdx + 1}：${cur.name}]\n${cur.detail || cur.summary}`;
      void quoteToComposer(key, cur.name, ctx);
    });
    actions.appendChild(qBtn);
  }
  if (caps.message !== undefined || isStandalonePreview) {
    const askBtn = el('button', 'sa-ghost-pill', '↗ 追问此阶段');
    askBtn.type = 'button';
    askBtn.addEventListener('click', () => void sendFollowUp(cur.name, cur.followUpPrompt, askBtn));
    actions.appendChild(askBtn);
  }
  if (cur.fileUri) {
    const fBtn = el('button', 'sa-ghost-pill', '源码');
    fBtn.type = 'button';
    fBtn.addEventListener('click', () => void openSourceFile(cur.fileUri));
    actions.appendChild(fBtn);
  }
  spot.appendChild(actions);
  wrap.appendChild(spot);
  return wrap;
}

// ============================================================================
// Editorial Cheatsheet View
// ============================================================================
function renderCheatsheetView(data) {
  const wrap = el('div', 'sa-cheat');
  const cats = collectCategories(data);

  const bar = el('div', 'sa-cheat-bar');
  const search = document.createElement('input');
  search.type = 'search';
  search.className = 'sa-cheat-search';
  search.placeholder = '筛选命令或场景…';
  search.value = searchQuery;
  search.addEventListener('input', () => {
    searchQuery = search.value;
    renderBody();
  });
  bar.appendChild(search);

  if (cats.length > 0) {
    if (!cats.includes(activeCategory)) activeCategory = '全部';
    const tabs = el('div', 'sa-tabs');
    for (const c of cats) {
      const t = el('button', 'sa-tab' + (c === activeCategory ? ' is-active' : ''), c);
      t.type = 'button';
      t.addEventListener('click', () => {
        activeCategory = c;
        renderBody();
      });
      tabs.appendChild(t);
    }
    bar.appendChild(tabs);
  }
  wrap.appendChild(bar);

  const q = searchQuery.trim().toLowerCase();
  const filtered = data.items.filter((it) => {
    if (activeCategory !== '全部' && it.category && it.category !== activeCategory) return false;
    if (!q) return true;
    return `${it.name} ${it.code} ${it.summary} ${it.badge}`.toLowerCase().includes(q);
  });

  const list = el('div', 'sa-cheat-list');
  if (filtered.length === 0) {
    list.appendChild(el('div', 'sa-empty', `没有匹配「${searchQuery}」的条目`));
  } else {
    filtered.forEach((it, idx) => {
      const key = `cheat:${it.code || it.name}:${idx}`;
      const isPicked = pickedKey === key;
      const row = el('div', 'sa-cheat-row' + (isPicked ? ' is-picked' : ''));

      const main = el('div', 'sa-cheat-main');
      if (it.code) {
        const codeBtn = el(
          'button',
          'sa-code-pill' + (copiedCodeKey === key ? ' is-copied' : ''),
          copiedCodeKey === key ? '✓ 已复制' : it.code
        );
        codeBtn.type = 'button';
        codeBtn.title = '点击复制命令';
        codeBtn.addEventListener('click', () => void copyText(it.code, key));
        main.appendChild(codeBtn);
      }

      const desc = el('div', 'sa-cheat-desc');
      if (it.name && it.name !== it.code) desc.appendChild(el('span', 'sa-cheat-name', it.name));
      if (it.summary) desc.appendChild(el('span', 'sa-cheat-summary', it.summary));
      if (it.badge) desc.appendChild(el('span', `sa-tag sa-tone-${it.tone}`, it.badge));
      main.appendChild(desc);
      row.appendChild(main);

      const hoverActs = el('div', 'sa-hover-acts');
      if (caps.updateModelContext !== undefined || isStandalonePreview) {
        const qBtn = el('button', 'sa-ghost-pill' + (isPicked ? ' is-picked' : ''), isPicked ? '✓' : '+ 引用');
        qBtn.type = 'button';
        qBtn.addEventListener('click', () => {
          void quoteToComposer(key, it.code || it.name, `[用户在「${data.title}」速查中引用了：${it.code || it.name}]\n${it.summary}`);
        });
        hoverActs.appendChild(qBtn);
      }
      if (caps.message !== undefined || isStandalonePreview) {
        const aBtn = el('button', 'sa-ghost-pill', '↗');
        aBtn.type = 'button';
        aBtn.title = '追问此命令';
        aBtn.addEventListener('click', () => void sendFollowUp(it.code || it.name, it.followUpPrompt, aBtn));
        hoverActs.appendChild(aBtn);
      }
      row.appendChild(hoverActs);
      list.appendChild(row);
    });
  }
  wrap.appendChild(list);
  return wrap;
}

let boardState = new Map();

function makeBoardContext() {
  return {
    state: boardState,
    onResize: () => syncHostSize(true),
    onCopy: (text, key) => void copyText(text, key),
    onAsk: (label, prompt) => {
      pickedKey = null;
      void quoteToComposer(`board:${Date.now()}`, label, prompt);
    },
    onSubmitMessage: async (label, promptText) => {
      if (isStandalonePreview) {
        showToast(`预览模式：已模拟提交「${label}」`);
        return true;
      }
      if (!app) return false;
      try {
        const res = await app.sendMessage({ role: 'user', content: [{ type: 'text', text: promptText }] });
        if (res && res.isError) return false;
        showToast(`已提交「${label}」到当前对话`);
        return true;
      } catch {
        return false;
      }
    },
    createChart: (chartSpec) => createKitFigure('data-piwin-chart', chartSpec.kind || 'hbar', chartSpec, ''),
  };
}

// ============================================================================
// Split Chrome vs Body Render (Preserves Lab / Viz / X-Ray / Quiz State!)
// ============================================================================
function renderChrome() {
  ensureLayoutSlots();
  headerSlot.innerHTML = '';
  toastSlot.innerHTML = '';

  if (payload) {
    const showHeader = !payload.compact && (payload.title || payload.subtitle);
    if (showHeader || (pickedKey && pickedLabel)) {
      const header = el('header', 'sa-header' + (!showHeader ? ' is-minimal' : ''));
      if (showHeader) {
        const titleWrap = el('div', 'sa-title-wrap');
        if (payload.title) titleWrap.appendChild(el('div', 'sa-title', payload.title));
        if (payload.subtitle) titleWrap.appendChild(el('div', 'sa-subtitle', payload.subtitle));
        header.appendChild(titleWrap);
      }
      if (pickedKey && pickedLabel) {
        const right = el('div', 'sa-header-right');
        const pill = el('button', 'sa-picked-pill', `✓ 已挂入：${pickedLabel} ×`);
        pill.type = 'button';
        pill.title = '点击清除输入框上下文引用';
        pill.addEventListener('click', () => void clearQuote());
        right.appendChild(pill);
        header.appendChild(right);
      }
      headerSlot.appendChild(header);
    }
  }

  if (toastText) {
    toastSlot.appendChild(el('div', 'sa-toast', toastText));
  }
}

function renderBody() {
  ensureLayoutSlots();
  if (!payload) {
    bodySlot.innerHTML = '';
    bodySlot.appendChild(el('div', 'sa-loading', '正在渲染交互视图…'));
    return;
  }

  const activeFocus = document.activeElement;
  const keepSearchFocus = activeFocus && activeFocus.classList?.contains('sa-cheat-search');
  const selStart = keepSearchFocus ? activeFocus.selectionStart : null;

  bodySlot.innerHTML = '';
  const view = payload.view;

  if (view === 'board' && payload.spec) {
    bodySlot.appendChild(renderBoardView(payload.spec, makeBoardContext()));
  } else if (view === 'cases' && payload.spec) {
    bodySlot.appendChild(renderCasesBlock(payload.spec, makeBoardContext(), 'cases'));
  } else if (view === 'form' && payload.spec) {
    bodySlot.appendChild(renderFormView(payload.spec, makeBoardContext()));
  } else if (view === 'lab' && payload.spec) {
    bodySlot.appendChild(renderLabView(normalizeLabSpec(payload.spec), makeBoardContext()));
  } else if (view === 'viz' && payload.vizKind && payload.spec) {
    const normalizedViz = normalizeVizSpec(payload.vizKind, payload.spec);
    if (normalizedViz.kind === 'topo' && isRichTopoSpec(normalizedViz.spec)) {
      bodySlot.appendChild(renderInteractiveTopoView(normalizedViz.spec, makeBoardContext()));
    } else {
      bodySlot.appendChild(createKitFigure('data-piwin-viz', normalizedViz.kind, normalizedViz.spec, ''));
    }
  } else if (view === 'xray' && payload.spec) {
    bodySlot.appendChild(createKitFigure('data-piwin-xray', '', payload.spec, ''));
  } else if (view === 'quiz' && payload.spec) {
    if (Array.isArray(payload.spec.questions) && payload.spec.questions.length > 0) {
      bodySlot.appendChild(renderQuizSetView(payload.spec, makeBoardContext()));
    } else {
      bodySlot.appendChild(createKitFigure('data-piwin-quiz', '', payload.spec, ''));
    }
  } else if (view === 'chart' && payload.chart) {
    const kind = payload.chart.kind || 'hbar';
    bodySlot.appendChild(createKitFigure('data-piwin-chart', kind, payload.chart, ''));
  } else if (view === 'cheatsheet') {
    bodySlot.appendChild(renderCheatsheetView(payload));
  } else {
    bodySlot.appendChild(renderFlowView(payload));
  }

  if (keepSearchFocus) {
    const inp = bodySlot.querySelector('.sa-cheat-search');
    if (inp) {
      inp.focus();
      if (selStart !== null) inp.setSelectionRange(selStart, selStart);
    }
  }
}

let lastReportedW = 0;
let lastReportedH = 0;
let clampCheckTimer = null;
let resizeRaf = 0;
let clampLockUntil = 0;
let pendingKitRetries = 0;

const PENDING_KIT_SELECTOR =
  'figure[data-piwin-viz]:not([data-piwin-viz-ready]), ' +
  'figure[data-piwin-chart]:not([data-piwin-chart-ready]), ' +
  'figure[data-piwin-lab]:not([data-piwin-interact-ready]), ' +
  'figure[data-piwin-quiz]:not([data-piwin-interact-ready]), ' +
  'figure[data-piwin-xray]:not([data-piwin-interact-ready])';

function hasPendingKitHydration() {
  return Boolean(bodySlot && bodySlot.querySelector(PENDING_KIT_SELECTOR));
}

function applyClampState() {
  if (isStandalonePreview || !root) return;
  const actualContentH = Math.ceil(root.getBoundingClientRect().height);
  const viewH = window.innerHeight;
  if (!(viewH > 0)) return;
  const isClamped = document.documentElement.classList.contains('sa-clamped');
  // Hysteresis band (+8 / -2) prevents subpixel edge toggling; lock suppresses scrollbar-width RO feedback
  if (!isClamped && actualContentH > viewH + 8) {
    clampLockUntil = performance.now() + 300;
    document.documentElement.classList.add('sa-clamped');
  } else if (isClamped && actualContentH <= viewH - 2) {
    clampLockUntil = performance.now() + 300;
    document.documentElement.classList.remove('sa-clamped');
  }
}

function syncHostSize(force) {
  if (isStandalonePreview || !app || !root || !payload) return;
  if (!force && performance.now() < clampLockUntil) return;
  if (resizeRaf) cancelAnimationFrame(resizeRaf);
  resizeRaf = requestAnimationFrame(() => {
    resizeRaf = 0;
    if (!force && performance.now() < clampLockUntil) return;
    // Wait for async kit hydration (viz/chart/xray/quiz) so we never report a bogus header-only height
    if (hasPendingKitHydration() && pendingKitRetries < 24) {
      pendingKitRetries += 1;
      syncHostSize(true);
      return;
    }
    pendingKitRetries = 0;
    // Measure exact rendered content height (+6px safety cushion for box-shadow/subpixels)
    const rawH = Math.ceil(Math.max(root.getBoundingClientRect().height, root.scrollHeight));
    const contentH = rawH + 6;
    const width = Math.ceil(window.innerWidth);
    if (contentH <= 6) return;

    const isClamped = document.documentElement.classList.contains('sa-clamped');
    if (isClamped && window.innerHeight > 0 && rawH <= window.innerHeight - 2) {
      clampLockUntil = performance.now() + 300;
      document.documentElement.classList.remove('sa-clamped');
    }

    const deltaH = Math.abs(contentH - lastReportedH);
    const deltaW = Math.abs(width - lastReportedW);
    const shouldReport = force || (isClamped ? deltaH > 24 || deltaW > 24 : deltaH > 1 || deltaW > 1);
    if (shouldReport) {
      lastReportedW = width;
      lastReportedH = contentH;
      void app.sendSizeChanged({ width, height: contentH });
    }
    // After host settles, evaluate clamp state with hysteresis (never remove sa-clamped prematurely)
    clearTimeout(clampCheckTimer);
    clampCheckTimer = setTimeout(applyClampState, 220);
  });
}

function setupNaturalResizeObserver() {
  if (isStandalonePreview || !root) return;
  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(() => {
      if (performance.now() < clampLockUntil) return;
      syncHostSize(false);
    });
    ro.observe(root);
  }
  if (typeof MutationObserver === 'function') {
    const mo = new MutationObserver(() => syncHostSize(false));
    mo.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        'hidden', 'class', 'style',
        'data-piwin-viz-ready', 'data-piwin-chart-ready', 'data-piwin-interact-ready',
      ],
    });
  }
  window.addEventListener('resize', () => {
    if (performance.now() < clampLockUntil) return;
    syncHostSize(false);
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) syncHostSize(false);
  });
}

function setPayload(nextRaw) {
  const normalized = normalizeData(nextRaw);
  if (!normalized) return;
  const key = JSON.stringify(normalized);
  if (key === lastPayloadKey) return;
  lastPayloadKey = key;
  payload = normalized;
  activeFlowIdx = 0;
  boardState = new Map();
  renderChrome();
  renderBody();
  syncHostSize(true);
}

function renderLoading(partial) {
  ensureLayoutSlots();
  headerSlot.innerHTML = '';
  bodySlot.innerHTML = '';
  bodySlot.appendChild(
    el('div', 'sa-loading', partial?.title ? `正在渲染：${partial.title}…` : '正在渲染交互视图…')
  );
}

// ============================================================================
// Standalone QA Fixtures (ONLY runs when window.self === window.top && ?demo=)
// ============================================================================
const DEMO_FIXTURES = {
  board_compare_repro: {
    title: '消息队列架构选型对比',
    subtitle: '结合延迟、吞吐与运维成本，中等规模事件总线优先选 NATS JetStream',
    view: 'board',
    spec: {
      blocks: [
        {
          kind: 'stats',
          items: [
            { label: '目标吞吐', value: '50K/s', trend: 'up', delta: '+40%', tone: 'accent', note: '峰值 3x 缓冲' },
            { label: '端到端 P99', value: '< 15ms', tone: 'ok', note: '同可用区' },
            { label: '运维团队', value: '2 人', tone: 'warn', note: '偏好低维护' },
          ],
        },
        {
          kind: 'compare',
          title: '候选方案权衡',
          options: [
            {
              name: 'NATS JetStream',
              pick: true,
              badge: '推荐',
              summary: '单二进制零外部依赖，延迟极低且内置持久化流。',
              metrics: [{ label: 'P99', value: '3ms' }, { label: '内存', value: '~120MB' }],
              pros: ['部署极简、3 节点即高可用', '天然支持回放与 KV/Object'],
              cons: ['超大规模生态插件少于 Kafka'],
            },
            {
              name: 'Apache Kafka',
              badge: '高吞吐',
              summary: '海量日志与流计算行业标准，生态最全。',
              metrics: [{ label: 'P99', value: '12ms' }, { label: '内存', value: '4GB+' }],
              pros: ['百万级吞吐与 Flink 深度集成', '分区重放能力极强'],
              cons: ['JVM 调优与集群运维成本高'],
            },
            {
              name: 'Redis Streams',
              badge: '轻量',
              summary: '复用现有 Redis 即可上线，适合短周期队列。',
              metrics: [{ label: 'P99', value: '2ms' }, { label: '持久化', value: '偏弱' }],
              pros: ['零新增组件、接入最快'],
              cons: ['内存受限，不适合长周期审计日志'],
            },
          ],
        },
        {
          kind: 'matrix',
          title: '关键维度热力对照',
          cols: ['NATS', 'Kafka', 'Redis Streams'],
          rows: [
            { label: '运维复杂度', cells: [{ text: '低', tone: 'ok' }, { text: '高', tone: 'risk' }, { text: '低', tone: 'ok' }] },
            { label: '持久化回放', cells: [{ text: '强', tone: 'ok' }, { text: '极强', tone: 'ok' }, { text: '有限', tone: 'warn' }] },
            { label: '百万级吞吐', cells: [{ text: '良好', tone: 'info' }, { text: '极强', tone: 'ok' }, { text: '受内存限', tone: 'warn' }] },
          ],
        },
        {
          kind: 'callout',
          tone: 'ok',
          title: '落地建议',
          text: '当前 50K/s 且团队精简，优先上线 NATS JetStream；若后续出现数 TB/日离线数仓回放，再按主题桥接至 Kafka。',
        },
      ],
      ask: { label: '给出 NATS 3 节点部署配置', prompt: '基于上述推荐，给出 NATS JetStream 3 节点生产配置与监控指标清单。' },
    },
  },
  board_tabs_repro: {
    title: '线上发布协作与检查台',
    subtitle: '一卡切换跨角色泳道交接、发布时间线与交互式上线清单',
    view: 'board',
    spec: {
      blocks: [
        {
          kind: 'tabs',
          tabs: [
            {
              label: '跨角色泳道',
              blocks: [
                {
                  kind: 'lanes',
                  phases: ['变更提交', '灰度验证', '全量放量', '回滚保障'],
                  actors: [
                    {
                      name: '开发者',
                      cells: [
                        { text: '提交 PR + 迁移脚本', to: 'CI / 发布台' },
                        null,
                        null,
                        { text: '确认根因并出修补', tone: 'warn' },
                      ],
                    },
                    {
                      name: 'CI / 发布台',
                      cells: [
                        null,
                        { text: '10% 金丝雀发布', tone: 'accent', to: '监控告警' },
                        { text: '100% 切换流量', tone: 'ok' },
                        { text: '1 分钟自动切回旧版本', tone: 'risk' },
                      ],
                    },
                    {
                      name: '监控告警',
                      cells: [
                        null,
                        { text: '校验 P99 与 5xx 阈值', tone: 'ok', to: 'CI / 发布台' },
                        { text: '持续观察 30 分钟' },
                        { text: '错误率 > 1% 触发熔断', tone: 'risk', to: 'CI / 发布台' },
                      ],
                    },
                  ],
                },
                {
                  kind: 'timeline',
                  title: '关键里程碑',
                  items: [
                    { time: 'T + 0m', title: '合并主干并生成不可变镜像', tone: 'ok', detail: '镜像哈希写入发布工单' },
                    { time: 'T + 10m', title: '10% 灰度流量观察窗口', tone: 'accent', detail: '核对延迟、错误率与慢查询' },
                    { time: 'T + 30m', title: '全量放量并封板归档', tone: 'info' },
                  ],
                },
              ],
            },
            {
              label: '上线自检清单',
              blocks: [
                {
                  kind: 'checklist',
                  title: '点击逐项勾选确认',
                  items: [
                    { label: '数据库迁移具备向后兼容性', state: 'done', note: '双写字段已提前 1 个版本上线' },
                    { label: '灰度指标看板与告警阈值就绪', state: 'done' },
                    { label: '压测验证峰值 QPS 与连接池上限', state: 'current', note: '正在跑最后一轮回归' },
                    { label: '确认一键回滚开关演练通过', state: 'todo' },
                  ],
                },
                {
                  kind: 'progress',
                  title: '发布就绪度',
                  items: [
                    { label: '单测与集成测试通过率', value: 100, unit: '%', tone: 'ok' },
                    { label: '灰度实例预热进度', value: 65, unit: '%', tone: 'accent' },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  },
  cases_repro: {
    title: '样本空间直观穷举（固定第一人选 A、B）',
    subtitle: '对称性：无论第一人选哪 2 件，第二人从 4 件中任选 2 件都有 C(4,2) = 6 种等可能结果',
    view: 'cases',
    spec: {
      given: {
        label: '第一个人',
        chips: [{ text: 'A', tone: 'accent' }, { text: 'B', tone: 'accent' }],
      },
      groupLabel: '第二个人的全部选择',
      rows: [
        { chips: [{ text: 'A', tone: 'accent' }, { text: 'B', tone: 'accent' }], meta: '2 件相同', status: 'fail', result: '不符合' },
        { chips: [{ text: 'A', tone: 'accent' }, { text: 'C' }], meta: '1 件相同', status: 'pass', result: '符合' },
        { chips: [{ text: 'A', tone: 'accent' }, { text: 'D' }], meta: '1 件相同', status: 'pass', result: '符合' },
        { chips: [{ text: 'B', tone: 'accent' }, { text: 'C' }], meta: '1 件相同', status: 'pass', result: '符合' },
        { chips: [{ text: 'B', tone: 'accent' }, { text: 'D' }], meta: '1 件相同', status: 'pass', result: '符合' },
        { chips: [{ text: 'C' }, { text: 'D' }], meta: '0 件相同', status: 'fail', result: '不符合' },
      ],
      summary: '共 6 种等可能选法，其中 4 种恰有 1 件相同：4 / 6 = 2/3',
      ask: { label: '推广到 n 种选 2 件', prompt: '把这道题推广到 n 种赠品每人选 2 件，推导恰有 1 件相同的通项公式。' },
    },
  },
  cost_lab_repro: {
    title: 'LLM API 成本估算实验室',
    subtitle: '基准单价假设：未命中输入 $2.50/1M，缓存命中 $0.25/1M（1折），输出 $10.00/1M',
    view: 'lab',
    spec: {
      presets: [
        { label: '轻量客服', values: { cache_rate: 60, in_tok: 1000, out_tok: 300, reqs: 10000 } },
        { label: '标准 RAG', values: { cache_rate: 40, in_tok: 4000, out_tok: 600, reqs: 50000 } },
        { label: '长文本 Agent', values: { cache_rate: 75, in_tok: 16000, out_tok: 1500, reqs: 100000 } },
      ],
      sliders: [
        { id: 'reqs', label: '日均请求数', min: 1000, max: 500000, step: 1000, value: 145000, unit: '次', digits: 0 },
        { id: 'in_tok', label: '平均输入 Token', min: 100, max: 32000, step: 100, value: 2400, unit: 'tok', digits: 0 },
        { id: 'out_tok', label: '平均输出 Token', min: 50, max: 8000, step: 50, value: 2000, unit: 'tok', digits: 0 },
        { id: 'cache_rate', label: '缓存命中率', min: 0, max: 95, step: 1, value: 60, unit: '%', digits: 0 },
      ],
      // Intentionally alphabetically sorted (matching Protobuf Struct serialization!) to verify topoSortCompute
      compute: {
        blended_price: '((reqs * 30 * in_tok / 1000000) * ((1 - cache_rate/100) * 2.5 + (cache_rate/100) * 0.25) + (reqs * 30 * out_tok / 1000000) * 10) / ((reqs * 30 * (in_tok + out_tok)) / 1000000)',
        cost_cache: '(reqs * 30 * in_tok / 1000000) * (cache_rate / 100) * 0.25',
        cost_in_miss: '(reqs * 30 * in_tok / 1000000) * (1 - cache_rate / 100) * 2.5',
        cost_out: '(reqs * 30 * out_tok / 1000000) * 10',
        pct_cache: 'cost_cache / total_cost * 100',
        pct_in: 'cost_in_miss / total_cost * 100',
        pct_out: 'cost_out / total_cost * 100',
        saved: '(reqs * 30 * in_tok / 1000000) * (cache_rate / 100) * (2.5 - 0.25)',
        total_cost: 'cost_in_miss + cost_cache + cost_out',
      },
      kpis: [
        { label: '月总成本', value: 'total_cost', unit: '$', digits: 0, tone: 'accent', note: '按每月 30 天估算' },
        { label: '缓存月省金额', value: 'saved', unit: '$', digits: 0, tone: 'ok', note: '命中率 {cache_rate}%' },
        { label: '综合单价', value: 'blended_price', unit: '$/1M', digits: 2, tone: 'info', note: '输入+输出混合均价' },
      ],
      view: {
        kind: 'bars',
        items: [
          { label: '未命中输入开销占比', value: 'pct_in', max: 100, unit: '%', digits: 1, tone: 'accent' },
          { label: '输出开销占比', value: 'pct_out', max: 100, unit: '%', digits: 1, tone: 'warn' },
          { label: '缓存命中输入占比', value: 'pct_cache', max: 100, unit: '%', digits: 1, tone: 'ok' },
        ],
      },
      ask: { label: '带着当前参数继续问', prompt: '当前参数下如何进一步优化 API 成本？' },
    },
  },
  lab: {
    title: 'M/M/1 排队延迟拐点实验室',
    subtitle: '拖动利用率滑块，观察系统负载超过 80% 后等待延迟如何断崖式飙升',
    view: 'lab',
    spec: {
      presets: [
        { label: '舒适区 50%', values: { rho: 50, svc: 10 } },
        { label: '警戒线 80%', values: { rho: 80, svc: 10 } },
        { label: '过载 95%', values: { rho: 95, svc: 10 } },
      ],
      sliders: [
        { id: 'rho', label: '服务器利用率 ρ', min: 10, max: 96, step: 1, value: 80, unit: '%', digits: 0 },
        { id: 'svc', label: '单次服务耗时', min: 2, max: 40, step: 1, value: 10, unit: 'ms', digits: 0 },
      ],
      compute: {
        u: 'rho / 100',
        wait: 'svc * u / (1 - u)',
        total: 'svc / (1 - u)',
        qlen: '(u * u) / (1 - u)',
      },
      kpis: [
        { label: '排队等待', value: 'wait', unit: 'ms', digits: 1, tone: 'warn' },
        { label: '端到端总延迟', value: 'total', unit: 'ms', digits: 1, tone: 'accent' },
        { label: '平均队列长度', value: 'qlen', unit: ' 个请求', digits: 1, tone: 'info' },
      ],
      view: {
        kind: 'curve',
        x: { min: 10, max: 95, label: '利用率 ρ (%)', steps: 70 },
        y: { min: 0, max: 220, unit: 'ms' },
        series: [{ label: '总响应时间', expr: 'svc / (1 - x/100)', tone: 'accent' }],
        marks: [{ x: 'rho', label: '当前负载', tone: 'risk' }],
      },
      ask: {
        label: '带着当前参数继续问',
        prompt: '在服务器利用率 {rho}%、单次服务耗时 {svc}ms 时（预计总延迟 {total}ms），给我一套限流与队列保护配置方案。',
      },
    },
  },
  oauth_shorthand_repro: {
    title: 'OAuth 2.0 Authorization Code + PKCE 全流程时序图',
    subtitle: '直接喂入字符串 actors + 无 msgs 的 steps[{from,to,label,note}] 简写格式，验证全自动合成图标与动画',
    view: 'viz',
    vizKind: 'seq',
    spec: {
      actors: ['前端/客户端', '浏览器', '认证服务器', '资源服务器'],
      steps: [
        { from: 0, to: 0, label: '1. 生成 code_verifier & code_challenge', note: '前端本地生成 code_verifier 并计算单向哈希 code_challenge，verifier 仅保存在本地。' },
        { from: 0, to: 1, label: '2. 发起授权跳转 (code_challenge, S256)', note: '前端引导浏览器跳转至 /authorize，仅附带哈希后的 code_challenge 和 state。' },
        { from: 1, to: 2, label: '3. GET /authorize?code_challenge=...', note: '浏览器向认证服务器请求授权页，此时网络中不暴露 code_verifier。' },
        { from: 2, to: 1, label: '4. 用户同意授权，绑定 code_challenge', note: '用户确认登录后，认证服务器生成一次性 authorization_code 并与 code_challenge 绑定。' },
        { from: 1, to: 0, label: '5. 302 回调 redirect_uri?code=xxx', note: '浏览器将一次性 authorization_code 带回前端回调地址。' },
        { from: 0, to: 2, label: '6. POST /token (code + code_verifier)', note: '前端向 /token 提交 authorization_code 与本地保存的明文 code_verifier。' },
        { from: 2, to: 0, label: '7. 校验 SHA256(verifier)==challenge → 返回 token', note: '认证服务器校验一致后签发 access_token 返回前端。' },
        { from: 0, to: 3, label: '8. 请求 API (Bearer access_token)', note: '前端携带 access_token 访问资源服务器受保护接口，登录完成。' },
      ],
    },
  },
  oauth_bug_repro: {
    title: 'OAuth 2.0 Authorization Code + PKCE 分步演示',
    subtitle: '复现并验证嵌套 state.upto、caption 别名与自环消息（from === to）全部正常播放',
    view: 'viz',
    vizKind: 'seq',
    spec: {
      actors: [
        { icon: 'laptop', id: 'browser', label: '浏览器 (用户)' },
        { icon: 'host', id: 'frontend', label: '前端应用 (SPA)' },
        { icon: 'server', id: 'auth', label: '认证服务器' },
        { icon: 'db', id: 'resource', label: '资源服务器' },
      ],
      msgs: [
        { from: 'browser', to: 'frontend', label: '1. 点击「登录」' },
        { from: 'frontend', to: 'frontend', label: '2. 生成 code_verifier → 计算 code_challenge' },
        { from: 'frontend', to: 'browser', label: '3. 重定向 /authorize (code_challenge, S256)' },
        { from: 'browser', to: 'auth', label: '4. 登录并同意授权' },
        { from: 'auth', to: 'browser', label: '5. 302 回调 (authorization_code)' },
        { from: 'browser', to: 'frontend', label: '6. 传递 authorization_code 给前端' },
        { from: 'frontend', to: 'auth', label: '7. POST /token (code + code_verifier)' },
        { from: 'auth', to: 'frontend', label: '8. 校验一致，返回 access_token' },
      ],
      states: {
        frontend: [['本地暂存 code_verifier', 2], ['持有 access_token', 8]],
        auth: [['记录 code_challenge', 4], ['核验通过，签发 token', 8]],
      },
      upto: 1,
      steps: [
        { caption: '第 1 步：用户在浏览器点击登录，触发 SPA 发起授权流程。', state: { upto: 1 } },
        { caption: '第 2 步：前端本地生成 code_verifier，并通过 SHA-256 计算出 code_challenge。', state: { upto: 2 } },
        { caption: '第 3 步：前端引导浏览器跳转到 /authorize，只带 code_challenge（不带 verifier）。', state: { upto: 3 } },
        { caption: '第 4 步：用户完成认证授权，认证服务器暂存绑定的 code_challenge。', state: { upto: 4 } },
        { caption: '第 5 步：认证服务器签发一次性 authorization_code 并 302 重定向回浏览器。', state: { upto: 5 } },
        { caption: '第 6 步：浏览器将回调 URL 中的 authorization_code 交给前端。', state: { upto: 6 } },
        { caption: '第 7 步：前端向 /token 提交 authorization_code + 本地保存的 code_verifier。', state: { upto: 7 } },
        { caption: '第 8 步：认证服务器验证 SHA256(verifier) == challenge 后签发 access_token。', state: { upto: 8 } },
      ],
    },
  },
  quoted_window_repro: {
    title: '无重复字符的最长子串 · 引号键容错复现',
    subtitle: '直接喂入模型曾输出的 "\\"0\\"" 转义引号键，验证着色与 L/R 指针完全恢复',
    view: 'viz',
    vizKind: 'array',
    spec: {
      index: true,
      items: ['a', 'b', 'c', 'a', 'b', 'c', 'b', 'b'],
      steps: [
        {
          marks: { '"0"': 'accent', '"1"': 'accent', '"2"': 'accent' },
          pointers: { '"0"': 'L', '"2"': 'R' },
          table: { head: ['L', 'R', '窗口子串', '长度', 'maxLen'], marks: { '"0.4"': 'ok' }, rows: [['0', '2', '"abc"', '3', '3']] },
          note: 'R 右移到 2 (\'c\')：窗口 "abc" 无重复，更新 maxLen = 3。',
        },
        {
          marks: { '"0"': 'risk', '"1"': 'accent', '"2"': 'accent', '"3"': 'risk' },
          pointers: { '"0"': 'L', '"3"': 'R' },
          table: { head: ['L', 'R', '窗口子串', '长度', 'maxLen'], marks: { '"0.2"': 'risk' }, rows: [['0', '3', '"abca" (重复)', '-', '3']] },
          note: 'R 右移到 3 (\'a\')：与索引 0 重复标红，触发左指针 L 收缩。',
        },
      ],
    },
  },
  window: {
    title: '无重复字符的最长子串 · 滑动窗口双指针',
    subtitle: '以字符串 "abcabcbb" 为例，演示右指针 R 扩张与左指针 L 收缩的过程',
    view: 'viz',
    vizKind: 'array',
    spec: {
      items: ['a', 'b', 'c', 'a', 'b', 'c', 'b', 'b'],
      speed: 1100,
      steps: [
        {
          marks: { 0: 'accent' },
          pointers: { 0: 'L,R' },
          table: { head: ['L', 'R', '窗口子串', '长度', 'maxLen'], rows: [['0', '0', '"a"', '1', '1']], marks: { '0.4': 'ok' } },
          note: '初始化：L=0, R=0，窗口 "a" 无重复，maxLen = 1。',
        },
        {
          marks: { 0: 'accent', 1: 'accent', 2: 'ok' },
          pointers: { 0: 'L', 2: 'R' },
          table: { head: ['L', 'R', '窗口子串', '长度', 'maxLen'], rows: [['0', '2', '"abc"', '3', '3']], marks: { '0.2': 'accent', '0.4': 'ok' } },
          note: 'R 右移到 2 (\'c\')：窗口 "abc" 无重复，更新 maxLen = 3。',
        },
        {
          marks: { 0: 'risk', 1: 'accent', 2: 'accent', 3: 'risk' },
          pointers: { 0: 'L', 3: 'R' },
          table: { head: ['L', 'R', '窗口子串', '长度', 'maxLen'], rows: [['0', '3', '"abca"', '冲突', '3']], marks: { '0.3': 'risk' } },
          note: 'R 右移到 3 (\'a\')：与索引 0 字符冲突（标红），触发左指针 L 右移收缩！',
        },
        {
          marks: { 0: 'muted', 1: 'accent', 2: 'accent', 3: 'ok' },
          pointers: { 1: 'L', 3: 'R' },
          table: { head: ['L', 'R', '窗口子串', '长度', 'maxLen'], rows: [['1', '3', '"bca"', '3', '3']], marks: { '0.2': 'accent', '0.4': 'ok' } },
          note: 'L 收缩到 1：剔除旧 \'a\'，合法窗口恢复为 "bca"，长度保持 3。',
        },
      ],
    },
  },
  gantt_repro: {
    title: '时间片轮转调度（Round-Robin, quantum=2）甘特图',
    subtitle: '假设 P1(5)、P2(3)、P3(4) 同时在 t=0 到达，按就绪队列顺序以时间片 2 轮转执行',
    view: 'viz',
    vizKind: 'gantt',
    spec: {
      segments: [
        { label: 'P1', from: 0, to: 2 },
        { label: 'P2', from: 2, to: 4 },
        { label: 'P3', from: 4, to: 6 },
        { label: 'P1', from: 6, to: 8 },
        { label: 'P2', from: 8, to: 9 },
        { label: 'P3', from: 9, to: 11 },
        { label: 'P1', from: 11, to: 12 },
      ],
      steps: [
        { upto: 0, note: 't = 0→2：P1 运行 2 单位，剩余 3，排回队尾。' },
        { upto: 1, note: 't = 2→4：P2 运行 2 单位，剩余 1，排回队尾。' },
        { upto: 2, note: 't = 4→6：P3 运行 2 单位，剩余 2，排回队尾。' },
        { upto: 3, note: 't = 6→8：P1 再次运行 2 单位，剩余 1。' },
        { upto: 4, note: 't = 8→9：P2 仅需 1 单位即完成，提前让出 CPU。' },
        { upto: 5, note: 't = 9→11：P3 运行最后 2 单位完成。' },
        { upto: 6, note: 't = 11→12：P1 完成最后 1 单位，总耗时 12。' },
      ],
    },
  },
  bits_repro: {
    title: 'TCP 首部 32 位字段位域结构图',
    subtitle: '每个字段按标准 32-bit 行宽排布，突出控制标志位与窗口大小',
    view: 'viz',
    vizKind: 'bits',
    spec: {
      width: 32,
      fields: [
        { name: 'Source Port', bits: 16, tone: 'accent' },
        { name: 'Dest Port', bits: 16, tone: 'accent' },
        { name: 'Sequence Number', bits: 32, tone: 'info' },
        { name: 'Acknowledgment Number', bits: 32, tone: 'ok' },
        { name: 'Off', bits: 4, tone: 'muted' },
        { name: 'Res', bits: 6, dashed: true },
        { name: 'URG', bits: 1 },
        { name: 'ACK', bits: 1, tone: 'ok' },
        { name: 'PSH', bits: 1 },
        { name: 'RST', bits: 1, tone: 'risk' },
        { name: 'SYN', bits: 1, tone: 'warn' },
        { name: 'FIN', bits: 1, tone: 'risk' },
        { name: 'Window Size', bits: 16, tone: 'warn' },
      ],
    },
  },
  viz: {
    title: 'TLS 1.3 握手与数据流（可播放分步图）',
    subtitle: '点击播放或 ◀ ▶ 单步推进，观察 1-RTT 握手阶段客户端与服务端的状态迁移',
    view: 'viz',
    vizKind: 'seq',
    spec: {
      actors: [
        { id: 'c', label: 'Browser', icon: 'laptop' },
        { id: 's', label: 'Edge Server', icon: 'server' },
      ],
      msgs: [
        { from: 'c', to: 's', label: 'ClientHello + KeyShare' },
        { from: 's', to: 'c', label: 'ServerHello + Cert + Finished' },
        { from: 'c', to: 's', label: 'Finished + HTTP GET (1-RTT)' },
        { from: 's', to: 'c', label: '200 OK + First Byte' },
      ],
      states: {
        c: [['START', 0], ['WAIT_SH', 1], ['CONNECTED', 2]],
        s: [['LISTEN', 0], ['NEGOTIATED', 2], ['SERVING', 3]],
      },
      steps: [
        { upto: 1, note: '客户端一次性发送支持的密码套件与公钥分片，省去 TLS 1.2 的额外往返' },
        { upto: 2, note: '服务端返回证书并派生会话密钥，加密通道在 1-RTT 内完成协商' },
        { upto: 3, note: '客户端校验后即可携首条 HTTP 请求直接发包' },
        { upto: 4, note: '服务端加密返回首字节响应（TTFB 完成）' },
      ],
    },
  },
  xray_regex_repro: {
    title: 'URL 正则分组与可选依赖透视图',
    subtitle: '点击上方任意分组或切换视角，高亮它在 URL 匹配中的结构锚点与可选依赖关系',
    view: 'xray',
    spec: {
      views: [
        {
          label: '结构与可选依赖',
          tokens: ['^', '(?<proto>https?)', '://', '(?<host>[a-z0-9.-]+)', '(?:', '(?<port>\\d+)', ')?', '(?<path>/[^\\s]*)?', '$'],
          links: [
            [5, 4, 0.92, '依赖冒号前缀', 'accent'],
            [5, 6, 0.85, '整组可省略', 'info'],
            [5, 3, 0.72, '限定主机端口', 'warn'],
          ],
          selected: 5,
          note: '点击任意正则片段或下方关联标签，可直观切换查看前后锚点、分隔符及可选包裹组。',
        },
        {
          label: '命名捕获组关系',
          tokens: ['^', '(?<proto>https?)', '://', '(?<host>[a-z0-9.-]+)', '(?:', '(?<port>\\d+)', ')?', '(?<path>/[^\\s]*)?', '$'],
          links: [
            [3, 1, 0.88, '协议决定默认端口', 'accent'],
            [3, 7, 0.76, '路径挂在主机后', 'ok'],
          ],
          selected: 3,
          note: '主干必选组为 proto 与 host，port 与 path 为独立可选段。',
        },
      ],
      ask: { label: '用当前分组生成测试样例', prompt: '针对当前选中的正则分组 {token}，给 3 个合法与非法 URL 边界测试用例。' },
    },
  },
  cheatsheet_repro: {
    title: 'Linux 线上性能瓶颈诊断命令速查',
    subtitle: '覆盖 CPU、内存、磁盘 I/O 与网络 4 个维度共 8 条高频命令，支持关键词搜索与一键复制',
    view: 'cheatsheet',
    categories: ['CPU', '内存', '磁盘 I/O', '网络连接'],
    items: [
      { code: 'mpstat -P ALL 1 5', name: '分核 CPU 使用率与软中断排查', category: 'CPU', summary: '识别单核打满、iowait 飙高或网卡软中断瓶颈', badge: '全核采样', tone: 'accent' },
      { code: 'pidstat -u -t -p ALL 1 5', name: '进程与线程级 CPU 占用追踪', category: 'CPU', summary: '定位具体消耗 CPU 的进程或线程', badge: '进程定位', tone: 'neutral' },
      { code: 'free -h && vmstat 1 5', name: '可用内存与 Swap 换页抖动检查', category: '内存', summary: '区分缓存占用与真实内存不足（看 available 与 si/so）', badge: '容量与换页', tone: 'neutral' },
      { code: "dmesg -T | grep -iE 'oom|killed process'", name: '排查内核 OOM Killer 强杀记录', category: '内存', summary: '确认线上进程消失是否由内存耗尽触发 OOM 导致', badge: 'OOM 现场', tone: 'danger' },
      { code: 'iostat -xz 1 5', name: '块设备 I/O 延迟与队列深度分析', category: '磁盘 I/O', summary: '通过 await、aqu-sz 与 %util 识别慢盘或 I/O 饱和', badge: '延迟与饱和度', tone: 'warning' },
      { code: 'iotop -oPa', name: '实时高磁盘读写进程定位', category: '磁盘 I/O', summary: '筛选当前产生实际磁盘 I/O 的活跃进程', badge: '刷盘进程', tone: 'neutral' },
      { code: 'ss -s && ss -antp | head -n 30', name: 'Socket 连接状态汇总与明细查看', category: '网络连接', summary: '快速统计 TCP 各状态连接数，替代老旧的 netstat', badge: '连接态统计', tone: 'accent' },
      { code: 'sar -n DEV 1 5', name: '网卡吞吐与丢包率实时观测', category: '网络连接', summary: '排查带宽打满、rxdrop/txdrop 引起的网络抖动', badge: '网卡带宽', tone: 'success' },
    ],
  },
  xray: {
    title: 'SQL 查询执行依赖透视（点击任意词元）',
    subtitle: '点击不同子句，观察 SQL 逻辑执行顺序与数据流向权重',
    view: 'xray',
    spec: {
      tokens: ['SELECT dept, AVG(ms)', 'FROM traces', 'WHERE status = 200', 'GROUP BY dept', 'HAVING AVG(ms) > 80'],
      links: [
        [1, 2, 0.95, '过滤原始行'],
        [2, 3, 0.88, '按部门分桶'],
        [3, 4, 0.78, '筛掉低延迟组'],
        [4, 0, 0.92, '最终投影输出'],
      ],
      selected: 1,
      note: 'SQL 书写从 SELECT 开始，但引擎实际从 FROM → WHERE → GROUP BY → HAVING → SELECT 逐层缩减数据量。',
      ask: {
        label: '针对选中子句优化索引',
        prompt: '针对这条 SQL 的「{token}」子句，应该如何设计联合索引来避免全表扫描？',
      },
    },
  },
  quiz_compact: {
    compact: true,
    view: 'quiz',
    spec: {
      question: '选择上方代码的最终输出顺序：',
      options: [
        { key: 'A', label: 'sync → micro2 → rAF1 → rAF2 → micro1 → timeout', correct: false, feedback: 'rAF1 内部注册的 rAF2 会排到下一渲染帧，不会紧跟在 rAF1 之后执行。' },
        { key: 'B', label: 'sync → micro2 → rAF1 → micro1 → timeout → rAF2', correct: true, feedback: '正确！微任务在每个回调结束后立即清空，而 rAF1 内新注册的 rAF2 推迟到下一帧，通常晚于 0ms 的 setTimeout。' },
        { key: 'C', label: 'sync → rAF1 → micro2 → micro1 → timeout → rAF2', correct: false, feedback: '当前同步栈结束后的 micro2 一定会先于渲染阶段的 rAF1 执行。' },
        { key: 'D', label: 'sync → micro2 → rAF1 → micro1 → rAF2 → timeout', correct: false, feedback: 'rAF1 内再次调用 requestAnimationFrame 会进入下一渲染帧队列，通常在下一轮宏任务 timeout 之后。' },
      ],
      hints: [
        '第一阶段先跑同步代码 sync，紧接着在进入渲染前清空微任务队列（micro2）。',
        'rAF 回调内部注册的微任务 micro1 会在该回调结束时立刻清空，而新注册的 rAF2 要等到下一帧。',
      ],
      ask: { label: '深入解析 Event Loop 渲染帧机制', prompt: '结合我选的 {choice}，画出浏览器一帧内微任务、rAF 与宏任务的执行顺序。' },
    },
  },
  quiz_code_repro: {
    title: 'JavaScript Event Loop 易错题挑战',
    subtitle: '考察同步任务、微任务、宏任务与 requestAnimationFrame 的执行时机',
    view: 'quiz',
    spec: {
      question: "下面这段代码在浏览器中的最终输出顺序是？ ```js requestAnimationFrame(() => { console.log('rAF1'); setTimeout(() => console.log('timeout'), 0); Promise.resolve().then(() => console.log('micro1')); requestAnimationFrame(() => console.log('rAF2')); }); Promise.resolve().then(() => console.log('micro2')); console.log('sync'); ```",
      options: [
        { key: 'A', label: 'sync → micro2 → rAF1 → rAF2 → micro1 → timeout', correct: false, feedback: 'rAF1 内部注册的 rAF2 会排到下一渲染帧，不会紧跟在 rAF1 之后执行。' },
        { key: 'B', label: 'sync → micro2 → rAF1 → micro1 → timeout → rAF2', correct: true, feedback: '正确！微任务在每个回调结束后立即清空，而 rAF1 内新注册的 rAF2 推迟到下一帧，通常晚于 0ms 的 setTimeout。' },
        { key: 'C', label: 'sync → rAF1 → micro2 → micro1 → timeout → rAF2', correct: false, feedback: '当前同步栈结束后的 micro2 一定会先于渲染阶段的 rAF1 执行。' },
        { key: 'D', label: 'sync → micro2 → rAF1 → micro1 → rAF2 → timeout', correct: false, feedback: 'rAF1 内再次调用 requestAnimationFrame 会进入下一渲染帧队列，通常在下一轮宏任务 timeout 之后。' },
      ],
      hints: [
        '第一阶段先跑同步代码 sync，紧接着在进入渲染前清空微任务队列（micro2）。',
        'rAF 回调内部注册的微任务 micro1 会在该回调结束时立刻清空，而新注册的 rAF2 要等到下一帧。',
      ],
      ask: { label: '深入解析 Event Loop 渲染帧机制', prompt: '结合我选的 {choice}，画出浏览器一帧内微任务、rAF 与宏任务的执行顺序。' },
    },
  },
  quiz: {
    title: '快速自测：微任务执行顺序',
    subtitle: '先选一个你认为的输出顺序，再查看误区解析或逐级揭开提示',
    view: 'quiz',
    spec: {
      question: '在 Node.js 中连续调用 queueMicrotask(A) 与 process.nextTick(B)，哪一个回调会先执行？',
      options: [
        { key: 'A', label: 'A 先于 B（按注册先后 FIFO）', correct: false, feedback: '常见误区：nextTick 队列独立于标准微任务队列，拥有更高优先级。' },
        { key: 'B', label: 'B 先于 A（nextTick 队列优先清空）', correct: true, feedback: '正确！Node.js 每次清空微任务前都会先把 nextTickQueue 全部跑完。' },
        { key: 'C', label: '不确定，取决于当前事件循环阶段', correct: false, feedback: '同一同步栈末尾排空时顺序是确定性的，nextTick 总是早于 Promise/queueMicrotask。' },
      ],
      hints: [
        'Node.js 维护了两条独立的微任务级队列：nextTickQueue 与 Promise/Microtask 队列。',
        '在退出当前 JS 调用栈时，Node 会先完全排空 nextTickQueue，再执行 queueMicrotask。',
      ],
    },
  },
  donut: {
    title: '200K 上下文窗口 Token 构成',
    subtitle: '读取仓库文件与多轮历史消息占了绝大部分上下文，系统与工具定义不到 15%',
    view: 'chart',
    chart: {
      kind: 'donut',
      unit: 'K',
      labels: ['读取源码文件', '多轮对话历史', '思考与输出', '系统提示词', '工具定义'],
      series: [{ name: 'Token', values: [82, 64, 28, 14, 12] }],
      center: '200K',
      centerLabel: '总预算',
    },
  },
};

if (isStandalonePreview) {
  const params = new URLSearchParams(window.location.search);
  const demo = params.get('demo') || 'lab';
  const customBg = params.get('bg');
  const themeParam = params.get('theme');
  if (customBg && /^#[0-9a-f]{3,8}$/i.test(customBg)) {
    document.documentElement.style.setProperty('--color-background-primary', customBg);
    document.body.style.background = customBg;
  } else {
    const fallbackBg = themeParam === 'dark' ? '#141518' : '#ffffff';
    document.documentElement.style.setProperty('--color-background-primary', fallbackBg);
    document.body.style.background = fallbackBg;
  }
  const detected = detectThemeFromBackground(themeParam === 'dark' ? 'dark' : 'light');
  document.documentElement.setAttribute('data-theme', detected);
  document.documentElement.style.setProperty('--color-text-primary', detected === 'dark' ? '#f4f4f5' : '#18181b');
  document.documentElement.classList.add('sa-clamped');
  document.body.style.padding = '16px 20px';
  caps = { updateModelContext: {}, message: {} };
  setPayload(DEMO_FIXTURES[demo] || DEMO_FIXTURES.lab);
} else {
  app = new App({ name: 'AgyArtifacts', version: '0.10.4' }, {}, { autoResize: false });

  app.ontoolinputpartial = (params) => {
    const args = params && params.arguments;
    if (args && (args.spec || args.chart || (Array.isArray(args.items) && args.items.length > 0))) {
      // Wait for complete tool input/result for stateful piwin kits to avoid half-baked JSON flickers
      renderLoading(args);
      return;
    }
    renderLoading(args);
  };

  app.ontoolinput = (params) => {
    const args = params && params.arguments;
    if (args && (args.spec || args.chart || (Array.isArray(args.items) && args.items.length > 0))) {
      setPayload(args);
    } else {
      renderLoading(args);
    }
  };

  app.ontoolresult = (result) => {
    let raw = result && result.structuredContent;
    if (!raw && result && Array.isArray(result.content)) {
      const firstText = result.content.find((c) => c && c.type === 'text' && typeof c.text === 'string');
      if (firstText) {
        try {
          raw = JSON.parse(firstText.text);
        } catch {
          // Plain text summary; input already rendered.
        }
      }
    }
    if (raw && (raw.spec || raw.chart || (Array.isArray(raw.items) && raw.items.length > 0))) {
      setPayload(raw);
    }
  };

  app.onhostcontextchanged = (ctx) => {
    applyContext(ctx);
  };

  (async () => {
    try {
      await app.connect();
      caps = app.getHostCapabilities() || {};
      applyContext(app.getHostContext());
      setupNaturalResizeObserver();
      if (payload) renderChrome();
      syncHostSize(true);
    } catch (err) {
      root.textContent = `agy_artifacts 初始化失败：${err?.message || err}`;
    }
  })();
}
