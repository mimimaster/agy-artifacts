import { existsSync, readFileSync, realpathSync, watch } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const PLUGIN_ROOT = resolve(__dirname, '..');
const APP_HTML_PATH = join(__dirname, 'app.html');
const ACTIVE_RULE_PATH = join(PLUGIN_ROOT, 'rules', 'AGENTS.md');
const RESOURCE_URI = 'ui://agy-artifacts/view.html';
const RESOURCE_MIME = 'text/html;profile=mcp-app';

const SUPPORTED_VERSIONS = new Set([
  '2025-11-25',
  '2025-06-18',
  '2025-03-26',
  '2024-11-05',
]);
const DEFAULT_VERSION = '2025-03-26';
const VALID_VIEWS = new Set(['board', 'cases', 'form', 'lab', 'viz', 'xray', 'quiz', 'chart', 'flow', 'cheatsheet']);
const VALID_VIZ_KINDS = new Set([
  'array', 'stack', 'list', 'tree', 'graph', 'hash', 'window',
  'bits', 'grid', 'gantt', 'blocks', 'seek', 'layers', 'topo', 'seq',
]);
const VALID_TONES = new Set(['neutral', 'accent', 'success', 'warning', 'danger']);
const VALID_CHART_KINDS = new Set(['bar', 'hbar', 'line', 'donut', 'stack', 'spark']);

const SHOW_ARTIFACTS_TOOL = {
  name: 'show_artifacts',
  title: 'Show Artifacts',
  description:
    'Render compact, theme-adaptive interactive UI inline using zero-eval built-in components (no hand-written HTML). ' +
    'Use proactively for explanatory, analytical, or structured responses whenever visual layout, diagrams, step-through views, comparisons, enumerations, or interactive controls help the reader understand better than a Markdown wall of text (keep full copyable code in Markdown fences beside the visual). Supported `view` modes:\n' +
    '- "board": Composable Intelligent UI surface (`spec: {blocks: [...], ask?}`) combining any mix of 13 built-in blocks: ' +
    '`stats` (KPIs + trend deltas), `progress`, `callout`, `kv`, `compare` (side-by-side cards w/ `pick`), `matrix` (heat-map table), ' +
    '`steps` (numbered status rail), `checklist` (clickable checklist + live counter), `timeline`, `lanes` (multi-actor swimlane w/ `to` handoffs), ' +
    '`cases` (enumeration/match breakdown w/ filter pills), `chart`, and `tabs` (multi-angle switcher).\n' +
    '- "cases": Shorthand for a standalone `cases` enumeration/condition-matching breakdown card (`spec`: `{given?, groupLabel?, rows, summary?, ask?}`).\n' +
    '- "form": Interactive inline intake/requirements form (`spec`: `{sections:[{title?,fields:[{id,label,type:"text|number|textarea|select|radio|checkbox|slider",options?,required?,unit?,placeholder?}]}], submitLabel?, promptPrefix?}`). Submitting sends structured answers DIRECTLY back into the chat via MCP `sendMessage` so you can immediately generate a personalized plan.\n' +
    '- "lab": Interactive parameter sandbox (sliders + presets + topologically-evaluated `compute` with `if/gt/lt/sin/cos/tan/sqrt/log/exp/clamp` + KPIs + live `curve` with dynamic bounds, zero-axes, `points` & `marks` / `bars` / `dots` + `ask` chip). Pass `spec`.\n' +
    '- "viz": Playable step-through animation (`steps` with `◀ ▶` player) or specialized technical diagrams (`array|stack|list|tree|graph|hash|window|bits|grid|gantt|blocks|seek|layers|topo|seq`). For `vizKind="topo"`, include node `detail`/`responsibilities`/`tech`/`flows`/`zone`, labeled `links`, and optional `chains` to render a clickable architecture explorer. Pass `vizKind` + `spec`.\n' +
    '- "xray": Clickable token/clause/SQL/regex/packet weighted dependency arc inspector (`spec`: `{tokens, links, selected, note, views, ask}`).\n' +
    '- "quiz": Interactive self-check — supports single-question (`spec: {question, options, hints, ask}`) OR multi-question drill set with accuracy & weak-topic diagnosis (`spec: {questions:[{topic, question, options:[{key,label,correct,feedback}], explanation?, hints?}]}`). RENDER ORDER for single-question code quiz: emit any referenced Markdown code block BEFORE calling `show_artifacts`, then set `compact: true`.\n' +
    '- "chart": Quantitative SVG chart (`chart`: `{kind: "bar"|"hbar"|"line"|"donut"|"stack"|"spark", labels, series, unit, refs, marks, center, centerLabel, area, values}`).\n' +
    '- "flow": Multi-stage pipeline stepper with quantitative duration/latency bars (`value`) or `fileUri` source jumps.\n' +
    '- "cheatsheet": Searchable, categorized 1-click-copy command reference (best for 6+ commands).',
  inputSchema: {
    type: 'object',
    required: ['view'],
    properties: {
      title: { type: 'string', description: 'Short descriptive visual title (omit or set compact:true for minimal quiz answer pads under Markdown prose)' },
      subtitle: { type: 'string', description: 'One-line takeaway conclusion' },
      compact: { type: 'boolean', description: 'When true, omits the top title header so the interactive kernel sits seamlessly right below Markdown prose/code blocks (recommended for quiz)' },
      view: {
        type: 'string',
        enum: ['board', 'cases', 'form', 'lab', 'viz', 'xray', 'quiz', 'chart', 'flow', 'cheatsheet'],
        description: 'Interactive UI engine to render',
      },
      vizKind: {
        type: 'string',
        enum: ['array', 'stack', 'list', 'tree', 'graph', 'hash', 'window', 'bits', 'grid', 'gantt', 'blocks', 'seek', 'layers', 'topo', 'seq'],
        description: 'Required when view="viz": visualization kind',
      },
      spec: {
        type: 'object',
        description:
          'Required for view="board", "cases", "lab", "viz", "xray", or "quiz".\n' +
          '- board: {blocks:[...], ask?:{label,prompt}}. Each block has `kind`:\n' +
          '  * stats: {title?, items:[{label, value, trend?:"up"|"down"|"flat", delta?, tone?, note?}]}\n' +
          '  * progress: {title?, items:[{label, value, max?, unit?, tone?, note?}]}\n' +
          '  * callout: {title?, text, tone?:"ok"|"warn"|"risk"|"info"|"accent"}\n' +
          '  * kv: {title?, items:[{key, value, code?, badge?, tone?}]}\n' +
          '  * compare: {title?, options:[{name, pick?, badge?, summary?, metrics?:[{label,value}], pros?:[], cons?:[]}]}\n' +
          '  * matrix: {title?, cols:[...], rows:[{label, cells:[str|{text,tone?}]}]}\n' +
          '  * steps: {title?, items:[{title, detail?, state?:"done"|"current"|"blocked"|"todo", badge?}]}\n' +
          '  * checklist: {title?, items:[str|{label, group?, priority?:"P0"|"P1"|"P2", state?:"done"|"current"|"blocked"|"todo", note?}]}\n' +
          '  * timeline: {title?, items:[{time?, title, detail?, tone?, badge?}]}\n' +
          '  * lanes: {title?, phases:[...], actors:[{name, cells:[null|str|{text,to?,tone?}|[...]]}]}\n' +
          '  * cases: {given?:{label,chips?:[str|{text,tone?}]}, groupLabel?, rows:[{label?,chips?,meta?,status?:"pass"|"fail"|"warn"|"neutral",result?,note?}], summary?}\n' +
          '  * chart: {title?, chart:{kind,labels,series,...}} | tabs: {tabs:[{label, blocks:[...]}]}\n' +
          '- cases: same fields as the `cases` block above, plus optional `ask`.\n' +
          '- form: {sections:[{title?, note?, fields:[{id, label, type:"text|number|textarea|select|radio|checkbox|slider", options?, required?, unit?, placeholder?, min?, max?, step?}]}], submitLabel?, promptPrefix?} (or flat `fields:[...]`). Submits directly back to chat.\n' +
          '- lab: {presets?:[{label,values}], sliders:[{id,label,min,max,step,value,unit?,digits?}], compute?:{var:expr (supports if/gt/lt/ge/le/eq/sin/cos/tan/sqrt/log/exp/pow/clamp/pi)}, kpis?:[{label,value?,text?,unit?,digits?,tone?,note?}], view:{kind:"curve"|"bars"|"dots", x?:{min,max,label,unit}, y?:{min,max,unit}, series?:[{expr,label,tone}], points?:[{x,y,label,tone}], marks?:[{x?,y?,label,tone}]}, ask?:{label,prompt}}.\n' +
          '- viz (flat steps:[{...override, note:"..."}]; tones: accent|ok|warn|risk|info|muted; NEVER nest under state:{}, NEVER quote keys):\n' +
          '  * seq: {actors:[{id,label,icon:"laptop|host|server|db|phone|cloud|router"}], msgs:[{from,to,label}], states?:{actorId:[[label,afterMsgCount]]}, steps:[{upto:1,note:"..."},...]}\n' +
          '  * array (use for string/two-pointer/sliding-window): {items:[...], marks:{"0":"accent"}, pointers:{"0":"L","2":"R"}, table?:{head,rows,marks}, steps:[{marks,pointers,table,note}]}\n' +
          '  * stack: {items, capacity, marks} | list: {nodes:[{id,value,col,row,head}], next:{id:id}, marks, linkMarks, pointers}\n' +
          '  * tree: {tree:[level-order, null], marks, balance?:true} | graph: {nodes:{id:[x,y]}, edges:[[a,b,weight?]], directed?:true, marks, edgeMarks}\n' +
          '  * hash: {buckets:[[keys]], marks} | window (TCP numeric only): {count, size, start, marks} | bits: {fields:[{name,bits,value?,tone?}], width:32}\n' +
          '  * grid: {cols, rows:[{label,cells}], marks, now, upto} | gantt: {segments:[{label,from,to}], upto} | blocks: {total, unit, blocks:[{label,from,to,kind,tone}]}\n' +
          '  * seek: {range:[min,max], path:[...], upto} | layers: {cols, rows:[{label,sub,parts:[{text,from,to,series}]}], upto}\n' +
          '  * topo: {nodes:[{id,icon,x,y,label,sub,zone?,tone?,role?,responsibilities?:[],tech?:[],flows?,metrics?:[{label,value}]}], links:[[a,b,label?,style?]|{from,to,label?,async?}], zones?:[{id?,x?,y?,w?,h?,label,tone?}], chains?:[{id,label,nodes:[]}]} (prefer structured JSON objects; pixel coords: horizontal gap >= 210, vertical gap >= 110; auto-spreads tight coords and auto-wraps zones by id/label; click any node to inspect details!)\n' +
          '- xray: {tokens:[...], links:[[from,to,weight,label?]], selected?, note?, views?, ask?}.\n' +
          '- quiz: single-question `{question, options?:[{key,label,correct?,feedback?}], hints?:[...], ask?}` OR multi-question drill `{questions:[{topic, difficulty?, question, options:[{key,label,correct?,feedback?}], explanation?, hints?:[]}]} ` (with auto accuracy & weak-topic diagnosis).',
      },
      categories: {
        type: 'array',
        items: { type: 'string' },
        description: 'For view="cheatsheet": filter tab labels',
      },
      chart: {
        type: 'object',
        description: 'Required for view="chart": {kind, labels, series:[{name,values,tone?}], tones?, unit?, min?, max?, height?, values?, area?, center?, centerLabel?, refs?, marks?}',
        required: ['labels', 'series'],
        properties: {
          kind: { type: 'string', enum: ['bar', 'hbar', 'line', 'donut', 'stack', 'spark'] },
          unit: { type: 'string' },
          labels: { type: 'array', items: { type: 'string' } },
          series: {
            type: 'array',
            items: {
              type: 'object',
              required: ['name', 'values'],
              properties: {
                name: { type: 'string' },
                values: { type: 'array', items: { type: 'number' } },
                tone: { type: 'string' },
              },
            },
          },
          tones: { type: 'array', items: { type: 'string' } },
          min: { type: 'number' },
          max: { type: 'number' },
          height: { type: 'number' },
          values: { type: 'boolean' },
          area: { type: 'boolean' },
          center: { type: 'string' },
          centerLabel: { type: 'string' },
          refs: { type: 'array', items: { type: 'object' } },
          marks: { type: 'array', items: { type: 'object' } },
        },
      },
      items: {
        type: 'array',
        description: 'Required for view="flow" (ordered stages) or view="cheatsheet" (commands with code)',
        items: {
          type: 'object',
          required: ['name'],
          properties: {
            name: { type: 'string' },
            code: { type: 'string' },
            badge: { type: 'string' },
            tone: { type: 'string', enum: ['neutral', 'accent', 'success', 'warning', 'danger'] },
            category: { type: 'string' },
            value: { type: 'number' },
            unit: { type: 'string' },
            summary: { type: 'string' },
            detail: { type: 'string' },
            metrics: {
              type: 'array',
              items: {
                type: 'object',
                required: ['label', 'value'],
                properties: {
                  label: { type: 'string' },
                  value: { type: 'string' },
                },
              },
            },
            fileUri: { type: 'string' },
            followUpPrompt: { type: 'string' },
          },
        },
      },
    },
  },
  _meta: {
    ui: { resourceUri: RESOURCE_URI },
    'ui/resourceUri': RESOURCE_URI,
  },
};

function isPluginActive() {
  return existsSync(ACTIVE_RULE_PATH);
}

function readAppHtml() {
  return readFileSync(APP_HTML_PATH, 'utf8');
}

function sanitizeTone(val) {
  return VALID_TONES.has(val) ? val : 'neutral';
}

function parseMaybeJson(val) {
  if (typeof val !== 'string') return val;
  const trimmed = val.trim();
  if (!trimmed || (trimmed[0] !== '{' && trimmed[0] !== '[')) return val;
  try {
    return JSON.parse(trimmed);
  } catch {
    return val;
  }
}

function sanitizeArgs(raw) {
  const view = VALID_VIEWS.has(raw?.view) ? raw.view : '';
  const compact = Boolean(raw?.compact);
  const title = typeof raw?.title === 'string' ? raw.title.trim() : '';
  const subtitle = typeof raw?.subtitle === 'string' ? raw.subtitle.trim() : '';
  const parsedSpec = parseMaybeJson(raw?.spec);
  const parsedBlocks = parseMaybeJson(raw?.blocks);
  let spec = parsedSpec && typeof parsedSpec === 'object' && !Array.isArray(parsedSpec) ? parsedSpec : null;
  if (!spec && view === 'board' && Array.isArray(parsedBlocks)) {
    spec = { blocks: parsedBlocks };
  }
  const rawVizKind = raw?.vizKind || spec?.vizKind;
  const vizKind = VALID_VIZ_KINDS.has(rawVizKind) ? rawVizKind : '';
  const parsedCats = parseMaybeJson(raw?.categories);
  const categories = Array.isArray(parsedCats)
    ? parsedCats.map((c) => String(c || '').trim()).filter(Boolean).slice(0, 8)
    : [];

  let chart = null;
  const parsedChart = parseMaybeJson(raw?.chart);
  if (parsedChart && typeof parsedChart === 'object' && !Array.isArray(parsedChart)) {
    const labels = Array.isArray(parsedChart.labels)
      ? parsedChart.labels.map((l) => String(l ?? '').trim()).filter(Boolean).slice(0, 24)
      : [];
    const series = Array.isArray(parsedChart.series)
      ? parsedChart.series
          .filter((s) => s && typeof s === 'object' && Array.isArray(s.values))
          .slice(0, 6)
          .map((s) => ({
            name: String(s.name || 'Series').trim(),
            values: s.values.slice(0, labels.length).map((v) => {
              const n = Number(v);
              return Number.isFinite(n) ? n : 0;
            }),
            ...(typeof s.tone === 'string' && s.tone ? { tone: s.tone } : {}),
          }))
      : [];
    if (labels.length > 0 && series.length > 0) {
      chart = {
        ...parsedChart,
        kind: VALID_CHART_KINDS.has(parsedChart.kind) ? parsedChart.kind : 'hbar',
        unit: typeof parsedChart.unit === 'string' ? parsedChart.unit.trim() : '',
        labels,
        series,
      };
    }
  }

  const parsedItems = parseMaybeJson(raw?.items);
  const rawItems = Array.isArray(parsedItems) ? parsedItems : [];
  const items = rawItems
    .filter((item) => item && typeof item === 'object')
    .slice(0, 16)
    .map((item) => {
      const numVal = item.value !== undefined && item.value !== null ? Number(item.value) : undefined;
      return {
        name: String(item.name || 'Item').trim(),
        code: typeof item.code === 'string' ? item.code.trim() : '',
        badge: typeof item.badge === 'string' ? item.badge.trim() : '',
        tone: sanitizeTone(item.tone),
        category: typeof item.category === 'string' ? item.category.trim() : '',
        value: Number.isFinite(numVal) ? numVal : undefined,
        unit: typeof item.unit === 'string' ? item.unit.trim() : '',
        summary: typeof item.summary === 'string' ? item.summary.trim() : '',
        detail: typeof item.detail === 'string' ? item.detail.trim() : '',
        metrics: Array.isArray(item.metrics)
          ? item.metrics
              .filter((m) => m && typeof m === 'object' && m.label && m.value !== undefined)
              .slice(0, 6)
              .map((m) => ({ label: String(m.label).trim(), value: String(m.value).trim() }))
          : [],
        fileUri:
          typeof item.fileUri === 'string' && item.fileUri.startsWith('file:///')
            ? item.fileUri
            : '',
        followUpPrompt: typeof item.followUpPrompt === 'string' ? item.followUpPrompt.trim() : '',
      };
    });

  return { title, subtitle, compact, view, vizKind, spec, categories, chart, items };
}

export function handleJsonRpc(msg) {
  if (!msg || typeof msg !== 'object') return null;
  const hasId = Object.prototype.hasOwnProperty.call(msg, 'id') && msg.id !== undefined;
  if (!hasId) return null;

  const { id } = msg;
  const method = String(msg.method || '');

  if (method === 'initialize') {
    const requested = String(msg.params?.protocolVersion || '').trim();
    const protocolVersion = SUPPORTED_VERSIONS.has(requested) ? requested : DEFAULT_VERSION;
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion,
        capabilities: {
          tools: { listChanged: true },
          resources: {},
        },
        serverInfo: {
          name: 'agy_artifacts_ui',
          version: '0.10.4',
        },
        instructions:
          'Call `show_artifacts` directly via `call_mcp_tool` to render compact, zero-eval interactive UI inline. ' +
          'Choose `view`: "board" (13 composable primitives including grouped priority `checklist`, `compare`, `matrix`, `lanes`, multi-series `chart`, `tabs`), ' +
          '"cases" (condition/combination breakdown), "form" (inline intake form that submits directly back to chat via MCP sendMessage), ' +
          '"lab" (sliders + formula w/ if/trig/dynamic bounds + curve w/ zero-axes & key points), "viz" (15 CS layouts; `topo` supports clickable module details & service zones), ' +
          '"xray" (weighted dependency arcs), "quiz" (single-question OR multi-question `questions[]` set with accuracy & weak-topic diagnosis), ' +
          '"chart" (6-in-1 SVG charts including grouped multi-series `hbar`), "flow", or "cheatsheet". Pair with 2-4 concise synthesis sentences.',
      },
    };
  }

  if (method === 'ping') {
    return { jsonrpc: '2.0', id, result: {} };
  }

  if (method === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        tools: isPluginActive() ? [SHOW_ARTIFACTS_TOOL] : [],
      },
    };
  }

  if (method === 'tools/call') {
    const name = msg.params?.name;
    if (name !== 'show_artifacts') {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32602, message: `Unknown tool: ${name}` },
      };
    }
    if (!isPluginActive()) {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          isError: true,
          content: [{ type: 'text', text: 'agy_artifacts is currently paused.' }],
        },
      };
    }
    const args = sanitizeArgs(msg.params?.arguments);
    if (!args.view) {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          isError: true,
          content: [{ type: 'text', text: 'view must be one of: board, cases, form, lab, viz, xray, quiz, chart, flow, cheatsheet.' }],
        },
      };
    }
    if (args.view === 'viz' && (!args.vizKind || !args.spec)) {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          isError: true,
          content: [{ type: 'text', text: 'view="viz" requires both vizKind and spec.' }],
        },
      };
    }
    if (args.view === 'viz') {
      const s = args.spec?.viz && typeof args.spec.viz === 'object' ? { ...args.spec.viz, ...args.spec } : args.spec;
      if (args.vizKind === 'seq') {
        const hasActors = Array.isArray(s.actors) && s.actors.length > 0 || Array.isArray(s.participants) && s.participants.length > 0;
        const hasMsgs =
          (Array.isArray(s.msgs) && s.msgs.length > 0) ||
          (Array.isArray(s.messages) && s.messages.length > 0) ||
          (Array.isArray(s.steps) && s.steps.some((st) => st && typeof st === 'object' && st.from !== undefined && st.to !== undefined));
        if (!hasActors || !hasMsgs) {
          return {
            jsonrpc: '2.0',
            id,
            result: {
              isError: true,
              content: [{
                type: 'text',
                text: 'vizKind="seq" requires actors:[{id,label,icon}] and msgs:[{from,to,label}] with steps:[{upto:1,note:"..."}].',
              }],
            },
          };
        }
      }
      if (args.vizKind === 'array') {
        const hasItems = Array.isArray(s.items) || Array.isArray(s.values) || Array.isArray(s.data) || typeof s.chars === 'string';
        if (!hasItems) {
          return {
            jsonrpc: '2.0',
            id,
            result: {
              isError: true,
              content: [{
                type: 'text',
                text: 'vizKind="array" requires items:[...] with marks:{"0":"accent"} and pointers:{"0":"L"}.',
              }],
            },
          };
        }
      }
      if (args.vizKind === 'topo') {
        const hasNodes = Array.isArray(s.nodes) && s.nodes.some((n) => (
          (typeof n === 'string' && n.trim().length > 0) ||
          (n && typeof n === 'object' && !Array.isArray(n) && (n.id ?? n.key ?? n.name ?? n.label) != null && String(n.id ?? n.key ?? n.name ?? n.label).trim() !== '')
        ));
        if (!hasNodes) {
          return {
            jsonrpc: '2.0',
            id,
            result: {
              isError: true,
              content: [{
                type: 'text',
                text: 'vizKind="topo" requires nodes:[{id,label,sub?,x?,y?,zone?,icon?,role?}] and links:[{from,to,label?,async?}] (optional zones:[{id?,label,tone?}], chains:[{id,label,nodes:[]}]).',
              }],
            },
          };
        }
      }
    }
    if ((args.view === 'board' || args.view === 'cases' || args.view === 'form' || args.view === 'lab' || args.view === 'xray' || args.view === 'quiz') && !args.spec) {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          isError: true,
          content: [{ type: 'text', text: `view="${args.view}" requires a spec object.` }],
        },
      };
    }
    if (args.view === 'chart' && !(args.chart && args.chart.labels.length > 0 && args.chart.series.length > 0)) {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          isError: true,
          content: [{ type: 'text', text: 'view="chart" requires chart.labels and chart.series.' }],
        },
      };
    }
    if ((args.view === 'flow' || args.view === 'cheatsheet') && args.items.length === 0) {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          isError: true,
          content: [{ type: 'text', text: `view="${args.view}" requires a non-empty items array.` }],
        },
      };
    }

    return {
      jsonrpc: '2.0',
      id,
      result: {
        content: [
          {
            type: 'text',
            text: `Interactive visual rendered inline for the user: "${args.title}" (view=${args.view}${args.vizKind ? `/${args.vizKind}` : ''}). Do NOT repeat its data in prose; add only a concise 2-4 sentence synthesis.`,
          },
        ],
        structuredContent: args,
      },
    };
  }

  if (method === 'resources/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        resources: [
          {
            uri: RESOURCE_URI,
            name: 'agy_artifacts Interactive Visual',
            mimeType: RESOURCE_MIME,
            _meta: { ui: { prefersBorder: false }, 'com.google.antigravity/ui': { scrollable: false } },
          },
        ],
      },
    };
  }

  if (method === 'resources/read') {
    const uri = msg.params?.uri;
    if (uri !== RESOURCE_URI) {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32602, message: `Unknown resource URI: ${uri}` },
      };
    }
    try {
      const text = readAppHtml();
      return {
        jsonrpc: '2.0',
        id,
        result: {
          contents: [
            {
              uri: RESOURCE_URI,
              mimeType: RESOURCE_MIME,
              text,
              _meta: { ui: { prefersBorder: false }, 'com.google.antigravity/ui': { scrollable: false } },
            },
          ],
        },
      };
    } catch (err) {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32603, message: `Failed to read app HTML: ${err?.message || err}` },
      };
    }
  }

  if (method === 'resources/templates/list') {
    return { jsonrpc: '2.0', id, result: { resourceTemplates: [] } };
  }

  if (method === 'prompts/list') {
    return { jsonrpc: '2.0', id, result: { prompts: [] } };
  }

  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  };
}

function startStdioServer() {
  let framingMode = 'line';
  let rawBuffer = Buffer.alloc(0);
  let lastActive = isPluginActive();
  let watchTimer = null;

  function writeMessage(payload, mode = framingMode) {
    const serialized = JSON.stringify(payload);
    if (mode === 'lsp') {
      const byteLen = Buffer.byteLength(serialized, 'utf8');
      process.stdout.write(`Content-Length: ${byteLen}\r\n\r\n${serialized}`);
    } else {
      process.stdout.write(`${serialized}\n`);
    }
  }

  function dispatch(parsed, mode) {
    if (Array.isArray(parsed)) {
      const out = parsed.map((item) => handleJsonRpc(item)).filter(Boolean);
      if (out.length > 0) writeMessage(out, mode);
      return;
    }
    const response = handleJsonRpc(parsed);
    if (response) writeMessage(response, mode);
  }

  function drainBuffer() {
    while (rawBuffer.length > 0) {
      const preview = rawBuffer.subarray(0, Math.min(rawBuffer.length, 64)).toString('utf8');
      if (/^Content-Length:/i.test(preview.trimStart())) {
        framingMode = 'lsp';
        const crlfIdx = rawBuffer.indexOf('\r\n\r\n');
        const lfIdx = crlfIdx < 0 ? rawBuffer.indexOf('\n\n') : -1;
        const headerEnd = crlfIdx >= 0 ? crlfIdx : lfIdx;
        const sepLen = crlfIdx >= 0 ? 4 : 2;
        if (headerEnd < 0) return;

        const headerStr = rawBuffer.subarray(0, headerEnd).toString('utf8');
        const lenMatch = headerStr.match(/Content-Length:\s*(\d+)/i);
        if (!lenMatch) {
          rawBuffer = rawBuffer.subarray(headerEnd + sepLen);
          continue;
        }
        const contentLen = Number(lenMatch[1]);
        const totalLen = headerEnd + sepLen + contentLen;
        if (rawBuffer.length < totalLen) return;

        const bodyStr = rawBuffer.subarray(headerEnd + sepLen, totalLen).toString('utf8');
        rawBuffer = rawBuffer.subarray(totalLen);
        try {
          dispatch(JSON.parse(bodyStr), 'lsp');
        } catch {
          // Ignore malformed frame.
        }
        continue;
      }

      const nlIdx = rawBuffer.indexOf(0x0a);
      if (nlIdx < 0) return;
      const lineStr = rawBuffer.subarray(0, nlIdx).toString('utf8').trim();
      rawBuffer = rawBuffer.subarray(nlIdx + 1);
      if (!lineStr) continue;
      try {
        dispatch(JSON.parse(lineStr), framingMode);
      } catch {
        // Ignore non-JSON line.
      }
    }
  }

  function checkActiveChanged() {
    clearTimeout(watchTimer);
    watchTimer = setTimeout(() => {
      const next = isPluginActive();
      if (next !== lastActive) {
        lastActive = next;
        try {
          writeMessage({ jsonrpc: '2.0', method: 'notifications/tools/list_changed' });
        } catch {
          // Ignore broken pipe on shutdown.
        }
      }
    }, 150);
    watchTimer.unref?.();
  }

  try {
    const w = watch(PLUGIN_ROOT, checkActiveChanged);
    w.unref?.();
  } catch {
    // Best-effort watch.
  }
  try {
    const rw = watch(join(PLUGIN_ROOT, 'rules'), checkActiveChanged);
    rw.unref?.();
  } catch {
    // Best-effort watch.
  }

  process.stdin.on('data', (chunk) => {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8');
    rawBuffer = rawBuffer.length === 0 ? buf : Buffer.concat([rawBuffer, buf]);
    drainBuffer();
  });

  const exitCleanly = () => {
    drainBuffer();
    if (process.stdout.writableNeedDrain) {
      process.stdout.once('drain', () => process.exit(0));
    } else {
      process.stdout.end(() => process.exit(0));
    }
  };
  process.stdin.on('end', exitCleanly);
  process.on('SIGTERM', () => process.exit(0));
  process.on('SIGINT', () => process.exit(0));
  process.stdin.resume();
}

const invokedPath = process.argv[1] ? realpathSync(resolve(process.argv[1])) : '';
const selfPath = realpathSync(fileURLToPath(import.meta.url));
if (invokedPath && invokedPath === selfPath) {
  startStdioServer();
}
