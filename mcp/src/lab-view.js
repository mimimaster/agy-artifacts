/**
 * Enhanced zero-eval interactive parameter lab (`view: "lab"`).
 * Extends the core piwin lab spec with:
 * - Conditional safe expression helpers (`if`, `gt`, `lt`, `ge`, `le`, `eq`, `pow`)
 * - Dynamic axis bounds (`x.min`/`x.max`/`y.min`/`y.max` evaluated via expressions)
 * - Automatic x=0 / y=0 coordinate axes when 0 lies within bounds
 * - Highlighted point markers (`view.points: [{ x, y, label?, tone? }]`)
 * - Both vertical (`marks` with `x`) and horizontal (`marks` with `y`) reference lines
 * - Optional formatted string display on KPIs via `text` template (e.g., `({vx}, {vy})`)
 */

const TONES = {
  warn: 'warn', warning: 'warn', accent: 'accent', active: 'accent',
  ok: 'ok', success: 'ok', risk: 'risk', danger: 'risk', error: 'risk',
  info: 'info', muted: 'muted', neutral: 'muted',
};

function own(m, k) { return !!m && Object.prototype.hasOwnProperty.call(m, k); }
function iObj(v) { return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }
function iArr(v, n) { return Array.isArray(v) ? v.slice(0, n || 120) : []; }
function iNum(v, f) { const n = Number(v); return Number.isFinite(n) ? n : (f || 0); }
function iEsc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, (c) => (
    c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '"' ? '&quot;' : '&#39;'
  ));
}
function it(t) {
  const k = typeof t === 'string' && TONES[t.toLowerCase()];
  return k ? ` data-t="${k}"` : '';
}
function iq(v) { return Math.round(v * 10) / 10; }
function iFmt(v, digits) {
  const n = Number(v);
  if (!Number.isFinite(n)) return '0';
  const z = Math.abs(n) < 1e-9 ? 0 : n;
  const d = typeof digits === 'number' && digits >= 0 && digits <= 6
    ? digits
    : (Math.abs(z) >= 100 || Math.abs(z - Math.round(z)) < 1e-6 ? 0 : Math.abs(z) >= 10 ? 1 : 2);
  const s = z.toFixed(d);
  return s === '-0' || /^-0\.0+$/.test(s) ? s.slice(1) : s;
}
function iTemplate(tpl, env) {
  return String(tpl == null ? '' : tpl).replace(/\{([a-zA-Z_]\w*)(?::(\d))?\}/g, (m, k, d) => (
    own(env, k) ? iFmt(env[k], d == null ? undefined : Number(d)) : m
  ));
}

const LAB_FUNCS = {
  min: (a) => (a.length ? Math.min(...a) : 0),
  max: (a) => (a.length ? Math.max(...a) : 0),
  abs: (a) => Math.abs(a[0] || 0),
  round: (a) => Math.round(a[0] || 0),
  floor: (a) => Math.floor(a[0] || 0),
  ceil: (a) => Math.ceil(a[0] || 0),
  sqrt: (a) => ((a[0] || 0) < 0 ? 0 : Math.sqrt(a[0] || 0)),
  log: (a) => ((a[0] || 0) <= 0 ? 0 : Math.log(a[0] || 0)),
  exp: (a) => Math.exp(Math.max(-60, Math.min(60, a[0] || 0))),
  sin: (a) => Math.sin(a[0] || 0),
  cos: (a) => Math.cos(a[0] || 0),
  tan: (a) => Math.tan(a[0] || 0),
  pow: (a) => { const p = Math.pow(a[0] || 0, a[1] || 0); return Number.isFinite(p) ? p : 0; },
  clamp: (a) => Math.max(a[1] || 0, Math.min(a[2] || 0, a[0] || 0)),
  if: (a) => ((a[0] || 0) > 0 ? (a[1] || 0) : (a[2] || 0)),
  ifelse: (a) => ((a[0] || 0) > 0 ? (a[1] || 0) : (a[2] || 0)),
  gt: (a) => ((a[0] || 0) > (a[1] || 0) ? 1 : 0),
  ge: (a) => ((a[0] || 0) >= (a[1] || 0) ? 1 : 0),
  lt: (a) => ((a[0] || 0) < (a[1] || 0) ? 1 : 0),
  le: (a) => ((a[0] || 0) <= (a[1] || 0) ? 1 : 0),
  eq: (a) => (Math.abs((a[0] || 0) - (a[1] || 0)) < 1e-9 ? 1 : 0),
};

function tokenizeExpr(raw) {
  const src = String(raw == null ? '' : raw).slice(0, 320);
  const out = [];
  let i = 0;
  const n = src.length;
  while (i < n && out.length < 160) {
    const ch = src.charAt(i);
    if (ch <= ' ') { i += 1; continue; }
    if ((ch >= '0' && ch <= '9') || (ch === '.' && src.charAt(i + 1) >= '0' && src.charAt(i + 1) <= '9')) {
      const start = i;
      let dot = false;
      while (i < n) {
        const c = src.charAt(i);
        if (c >= '0' && c <= '9') i += 1;
        else if (c === '.' && !dot) { dot = true; i += 1; }
        else break;
      }
      out.push({ t: 'n', v: Number(src.slice(start, i)) });
      continue;
    }
    if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_') {
      const idStart = i;
      while (i < n) {
        const ic = src.charAt(i);
        if ((ic >= 'a' && ic <= 'z') || (ic >= 'A' && ic <= 'Z') || (ic >= '0' && ic <= '9') || ic === '_') i += 1;
        else break;
      }
      out.push({ t: 'i', v: src.slice(idStart, i) });
      continue;
    }
    if ('+-*/^(),'.includes(ch)) { out.push({ t: 'o', v: ch }); i += 1; continue; }
    return null;
  }
  return out;
}

export function evalLabExpr(expr, env) {
  if (typeof expr === 'number') return Number.isFinite(expr) ? expr : 0;
  const key = typeof expr === 'string' ? expr.trim() : '';
  if (!key) return 0;
  if (own(env, key)) return iNum(env[key], 0);
  const toks = tokenizeExpr(key);
  if (!toks || !toks.length) return 0;
  let pos = 0;
  let depth = 0;
  const peek = () => toks[pos] || null;
  const next = () => toks[pos++] || null;

  function parseAdd() {
    let left = parseMul();
    while (peek() && peek().t === 'o' && (peek().v === '+' || peek().v === '-')) {
      const op = next().v;
      const right = parseMul();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }
  function parseMul() {
    let left = parsePow();
    while (peek() && peek().t === 'o' && (peek().v === '*' || peek().v === '/')) {
      const op = next().v;
      const right = parsePow();
      left = op === '*' ? left * right : (Math.abs(right) < 1e-12 ? 0 : left / right);
    }
    return left;
  }
  function parsePow() {
    const base = parseUnary();
    if (peek() && peek().t === 'o' && peek().v === '^') {
      next();
      const exp = parsePow();
      const p = Math.pow(base, exp);
      return Number.isFinite(p) ? p : 0;
    }
    return base;
  }
  function parseUnary() {
    if (peek() && peek().t === 'o' && (peek().v === '+' || peek().v === '-')) {
      const op = next().v;
      const val = parseUnary();
      return op === '-' ? -val : val;
    }
    return parsePrimary();
  }
  function parsePrimary() {
    if (depth > 28) return 0;
    depth += 1;
    const tok = next();
    let val = 0;
    if (!tok) { depth -= 1; return 0; }
    if (tok.t === 'n') {
      val = Number.isFinite(tok.v) ? tok.v : 0;
    } else if (tok.t === 'o' && tok.v === '(') {
      val = parseAdd();
      if (peek() && peek().t === 'o' && peek().v === ')') next();
    } else if (tok.t === 'i') {
      const name = tok.v;
      if (peek() && peek().t === 'o' && peek().v === '(') {
        next();
        const args = [];
        if (!peek() || peek().t !== 'o' || peek().v !== ')') {
          args.push(parseAdd());
          while (peek() && peek().t === 'o' && peek().v === ',') { next(); args.push(parseAdd()); }
        }
        if (peek() && peek().t === 'o' && peek().v === ')') next();
        val = own(LAB_FUNCS, name) ? LAB_FUNCS[name](args) : 0;
      } else if (own(env, name)) {
        val = iNum(env[name], 0);
      } else if (name === 'pi' || name === 'PI') {
        val = Math.PI;
      } else if (name === 'e' || name === 'E') {
        val = Math.E;
      }
    }
    depth -= 1;
    return Number.isFinite(val) ? val : 0;
  }
  const result = parseAdd();
  return Number.isFinite(result) ? result : 0;
}

function evalBound(raw, env, fallback) {
  if (raw === null || raw === undefined || raw === '') return fallback;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : fallback;
  const v = evalLabExpr(String(raw), env);
  return Number.isFinite(v) ? v : fallback;
}

function renderLabDots(view, env) {
  const total = Math.max(10, Math.min(400, Math.round(iNum(view.total, 100))));
  const cols = Math.max(5, Math.min(25, Math.round(iNum(view.cols, total >= 250 ? 25 : 20))));
  const segs = iArr(view.segments, 8);
  const counts = [];
  let used = 0;
  for (const raw of segs) {
    const seg = iObj(raw);
    const c = Math.max(0, Math.min(total - used, Math.round(evalLabExpr(seg.count, env))));
    counts.push({ label: seg.label == null ? '' : String(seg.label), count: c, tone: seg.tone });
    used += c;
  }
  const rest = Math.max(0, total - used);
  let cells = '';
  for (const item of counts) {
    const tAttr = it(item.tone || 'accent');
    for (let k = 0; k < item.count; k++) cells += `<span class="pi-dot"${tAttr}></span>`;
  }
  const restTone = it(view.restTone);
  for (let r = 0; r < rest; r++) cells += `<span class="pi-dot pi-dot-rest"${restTone}></span>`;
  const legend = counts.map((item) => `<span><i class="pi-sw"${it(item.tone || 'accent')}></i>${iEsc(item.label)} <b>${item.count}</b></span>`);
  if (rest > 0 && view.restLabel) {
    legend.push(`<span><i class="pi-sw pi-sw-rest"${restTone}></i>${iEsc(view.restLabel)} <b>${rest}</b></span>`);
  }
  return `<div class="pi-board">${view.title ? `<div class="pi-board-hd">${iEsc(iTemplate(view.title, env))}</div>` : ''}<div class="pi-dots" style="grid-template-columns:repeat(${cols},1fr)">${cells}</div><div class="pi-legend">${legend.join('')}</div></div>`;
}

function renderLabBars(view, env) {
  const items = iArr(view.items, 16).map((raw) => {
    const itSpec = iObj(raw);
    return {
      label: itSpec.label == null ? '' : String(itSpec.label),
      val: evalLabExpr(itSpec.value, env),
      max: itSpec.max == null ? null : evalLabExpr(itSpec.max, env),
      unit: itSpec.unit == null ? '' : String(itSpec.unit),
      digits: itSpec.digits,
      tone: itSpec.tone || 'accent',
    };
  });
  let autoMax = 1e-9;
  for (const item of items) autoMax = Math.max(autoMax, Math.abs(item.val));
  const rows = items.map((item) => {
    const cap = item.max != null && item.max > 0 ? item.max : autoMax;
    const pct = Math.max(0, Math.min(100, (Math.max(0, item.val) / cap) * 100));
    return `<div class="pi-bar-row"><div class="pi-bar-top"><span>${iEsc(item.label)}</span><b>${iEsc(iFmt(item.val, item.digits) + item.unit)}</b></div><div class="pi-bar-track"><div class="pi-bar-fill"${it(item.tone)} style="width:${iq(pct)}%"></div></div></div>`;
  });
  return `<div class="pi-board"><div class="pi-bars">${rows.join('')}</div></div>`;
}

function renderLabCurve(view, env) {
  const xSpec = iObj(view.x);
  const ySpec = iObj(view.y);
  const xMin = evalBound(xSpec.min, env, 0);
  let xMax = evalBound(xSpec.max, env, 10);
  if (xMax <= xMin) xMax = xMin + 1;
  const steps = Math.max(16, Math.min(180, Math.round(iNum(xSpec.steps, 72))));
  const seriesSpec = iArr(view.series, 6);

  const sampled = [];
  let yMin = Infinity;
  let yMax = -Infinity;
  for (const raw of seriesSpec) {
    const ser = iObj(raw);
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const xv = xMin + ((xMax - xMin) * i) / steps;
      const local = { ...env, x: xv };
      const yv = evalLabExpr(ser.expr, local);
      pts.push([xv, yv]);
      if (yv < yMin) yMin = yv;
      if (yv > yMax) yMax = yv;
    }
    sampled.push({ label: ser.label == null ? '' : String(ser.label), tone: ser.tone || 'accent', pts });
  }

  if (ySpec.min != null && ySpec.min !== '') yMin = evalBound(ySpec.min, env, yMin);
  if (ySpec.max != null && ySpec.max !== '') yMax = evalBound(ySpec.max, env, yMax);
  if (!Number.isFinite(yMin) || !Number.isFinite(yMax) || yMax <= yMin) {
    yMin = 0;
    yMax = 1;
  } else if (ySpec.min == null && ySpec.max == null) {
    // Give clean top/bottom breathing room when auto-scaled
    const pad = (yMax - yMin) * 0.08;
    yMax += pad;
    if (yMin < 0) yMin -= pad;
  }

  const W = 420, H = 220, L = 46, R = 16, T = 16, B = 28;
  const pw = W - L - R;
  const ph = H - T - B;
  const sx = (x) => L + ((x - xMin) / (xMax - xMin)) * pw;
  const sy = (y) => T + ph - ((y - yMin) / (yMax - yMin)) * ph;
  const unit = ySpec.unit == null ? '' : String(ySpec.unit);
  const xUnit = xSpec.unit == null ? '' : String(xSpec.unit);

  let body = '';
  // Horizontal grid + Y ticks
  for (let g = 0; g <= 4; g++) {
    const gy = T + (ph * g) / 4;
    const gv = yMax - ((yMax - yMin) * g) / 4;
    body += `<line class="pi-grid" x1="${L}" y1="${iq(gy)}" x2="${W - R}" y2="${iq(gy)}"/>`;
    body += `<text class="pi-tick" x="${L - 6}" y="${iq(gy + 3.5)}" text-anchor="end">${iEsc(iFmt(gv, 1) + unit)}</text>`;
  }

  // Zero coordinate axes when 0 lies inside domain/range
  if (yMin < 0 && yMax > 0) {
    const zy = sy(0);
    body += `<line class="pi-axis" x1="${L}" y1="${iq(zy)}" x2="${W - R}" y2="${iq(zy)}"/>`;
  }
  if (xMin < 0 && xMax > 0) {
    const zx = sx(0);
    body += `<line class="pi-axis" x1="${iq(zx)}" y1="${T}" x2="${iq(zx)}" y2="${T + ph}"/>`;
  }

  // Bottom border axis & X ticks
  body += `<line class="pi-axis" x1="${L}" y1="${T + ph}" x2="${W - R}" y2="${T + ph}"/>`;
  body += `<text class="pi-tick" x="${L}" y="${H - 8}">${iEsc(iFmt(xMin, 1) + xUnit)}</text>`;
  body += `<text class="pi-tick" x="${W - R}" y="${H - 8}" text-anchor="end">${iEsc(iFmt(xMax, 1) + xUnit)}</text>`;
  if (xSpec.label) {
    body += `<text class="pi-tick" x="${iq(L + pw / 2)}" y="${H - 8}" text-anchor="middle">${iEsc(xSpec.label)}</text>`;
  }

  // Curves (clipped to plot area so curves outside y bounds never spill over ticks)
  const clipId = `lab-clip-${Math.random().toString(36).slice(2, 7)}`;
  body = `<defs><clipPath id="${clipId}"><rect x="${L}" y="${T}" width="${pw}" height="${ph}"/></clipPath></defs>${body}`;

  const legend = [];
  let curvesMarkup = '';
  for (const s of sampled) {
    const d = s.pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${iq(sx(p[0]))} ${iq(sy(p[1]))}`).join(' ');
    curvesMarkup += `<path class="pi-curve"${it(s.tone)} d="${d}"/>`;
    if (s.label) legend.push(`<span><i class="pi-sw"${it(s.tone)}></i>${iEsc(s.label)}</span>`);
  }
  body += `<g clip-path="url(#${clipId})">${curvesMarkup}</g>`;

  // Reference marks (vertical x or horizontal y)
  for (const rawMk of iArr(view.marks, 8)) {
    const mk = iObj(rawMk);
    const toneAttr = it(mk.tone || 'warn');
    if (mk.x !== undefined && mk.x !== null && mk.x !== '') {
      const mx = evalLabExpr(mk.x, env);
      if (mx >= xMin && mx <= xMax) {
        const px = sx(mx);
        const anchor = px > W - R - 76 ? 'end' : 'start';
        const lx = anchor === 'end' ? px - 5 : px + 5;
        body += `<line class="pi-mark-line"${toneAttr} x1="${iq(px)}" y1="${T}" x2="${iq(px)}" y2="${T + ph}"/>`;
        if (mk.label) {
          body += `<text class="pi-mark-lbl"${toneAttr} x="${iq(lx)}" y="${T + 11}" text-anchor="${anchor}">${iEsc(iTemplate(mk.label, env))}</text>`;
        }
      }
    } else if (mk.y !== undefined && mk.y !== null && mk.y !== '') {
      const my = evalLabExpr(mk.y, env);
      if (my >= yMin && my <= yMax) {
        const py = sy(my);
        body += `<line class="pi-mark-line"${toneAttr} x1="${L}" y1="${iq(py)}" x2="${W - R}" y2="${iq(py)}"/>`;
        if (mk.label) {
          body += `<text class="pi-mark-lbl"${toneAttr} x="${W - R - 4}" y="${iq(py - 4)}" text-anchor="end">${iEsc(iTemplate(mk.label, env))}</text>`;
        }
      }
    }
  }

  // Highlighted key points on the curve (vertex, apex, landing, zero-crossing)
  for (const rawPt of iArr(view.points, 8)) {
    const pt = iObj(rawPt);
    const pxVal = evalLabExpr(pt.x, env);
    const pyVal = evalLabExpr(pt.y, env);
    if (pxVal >= xMin && pxVal <= xMax && pyVal >= yMin && pyVal <= yMax) {
      const px = sx(pxVal);
      const py = sy(pyVal);
      const toneAttr = it(pt.tone || 'risk');
      body += `<circle class="pi-lab-pt"${toneAttr} cx="${iq(px)}" cy="${iq(py)}" r="4.5"/>`;
      if (pt.label) {
        const anchor = px > W - R - 84 ? 'end' : px < L + 60 ? 'start' : 'middle';
        const lx = anchor === 'end' ? px - 7 : anchor === 'start' ? px + 7 : px;
        const ly = py < T + 22 ? py + 15 : py - 9;
        body += `<text class="pi-mark-lbl pi-pt-lbl"${toneAttr} x="${iq(lx)}" y="${iq(ly)}" text-anchor="${anchor}">${iEsc(iTemplate(pt.label, env))}</text>`;
      }
    }
  }

  return `<div class="pi-board"><svg class="pi-svg" viewBox="0 0 ${W} ${H}">${body}</svg>${legend.length ? `<div class="pi-legend">${legend.join('')}</div>` : ''}</div>`;
}

export function renderLabView(spec, ctx) {
  const figure = document.createElement('figure');
  figure.className = 'pi-lab-host';
  const stage = document.createElement('div');
  stage.className = 'pi-stage';
  figure.appendChild(stage);

  const sliders = iArr(spec.sliders, 10).map((raw, idx) => {
    const s = iObj(raw);
    const min = iNum(s.min, 0);
    let max = iNum(s.max, 100);
    if (max <= min) max = min + 1;
    const val = Math.max(min, Math.min(max, iNum(s.value, min)));
    return {
      id: typeof s.id === 'string' && s.id ? s.id : `v${idx}`,
      label: s.label == null ? `参数 ${idx + 1}` : String(s.label),
      min,
      max,
      step: iNum(s.step, (max - min) / 100) || 1,
      value: val,
      unit: s.unit == null ? '' : String(s.unit),
      digits: s.digits,
    };
  });

  const presets = iArr(spec.presets, 8);
  const compute = iObj(spec.compute);
  const computeOrder = (() => {
    const keys = Object.keys(compute);
    const has = {};
    const vis = {};
    const out = [];
    for (const k of keys) has[k] = 1;
    function dfs(k) {
      if (vis[k]) return;
      vis[k] = 1;
      const ids = String(compute[k] == null ? '' : compute[k]).match(/[a-zA-Z_]\w*/g) || [];
      for (const id of ids) if (id !== k && has[id]) dfs(id);
      out.push(k);
    }
    for (const k of keys) dfs(k);
    return out;
  })();

  const kpis = iArr(spec.kpis, 6);
  const view = iObj(spec.view);
  const values = {};
  for (const s of sliders) values[s.id] = s.value;

  let presetEl = null;
  if (presets.length) {
    presetEl = document.createElement('div');
    presetEl.className = 'pi-pills';
    stage.appendChild(presetEl);
  }

  const bodyEl = document.createElement('div');
  bodyEl.className = view.kind ? 'pi-lab-grid' : 'pi-lab-stack';
  const viewEl = view.kind ? document.createElement('div') : null;
  const sideEl = document.createElement('div');
  sideEl.className = 'pi-lab-side';
  const kpiEl = document.createElement('div');
  kpiEl.className = 'pi-kpis';
  const ctrlEl = document.createElement('div');
  ctrlEl.className = 'pi-controls';
  if (viewEl) bodyEl.appendChild(viewEl);
  sideEl.appendChild(kpiEl);
  if (sliders.length) sideEl.appendChild(ctrlEl);
  bodyEl.appendChild(sideEl);
  stage.appendChild(bodyEl);

  const inputs = {};
  const valSpans = {};
  for (const s of sliders) {
    const row = document.createElement('div');
    row.className = 'pi-slider-row';
    const lbl = document.createElement('label');
    lbl.textContent = s.label;
    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(s.min);
    input.max = String(s.max);
    input.step = String(s.step);
    input.value = String(s.value);
    input.setAttribute('aria-label', s.label);
    const out = document.createElement('span');
    out.className = 'pi-slider-val';
    input.addEventListener('input', () => {
      values[s.id] = iNum(input.value, s.value);
      activePreset = -1;
      paint();
    });
    row.appendChild(lbl);
    row.appendChild(input);
    row.appendChild(out);
    ctrlEl.appendChild(row);
    inputs[s.id] = input;
    valSpans[s.id] = out;
  }

  let activePreset = -1;
  for (let pi = 0; pi < presets.length; pi++) {
    const pv = iObj(iObj(presets[pi]).values);
    let ok = 0;
    let all = 1;
    for (const pk in pv) {
      if (own(pv, pk) && own(values, pk)) {
        ok = 1;
        if (Math.abs(values[pk] - iNum(pv[pk], 0)) > 1e-6) { all = 0; break; }
      }
    }
    if (ok && all) { activePreset = pi; break; }
  }

  let lastEnv = {};

  function computeEnv() {
    const env = { ...values };
    for (const ck of computeOrder) env[ck] = evalLabExpr(compute[ck], env);
    lastEnv = env;
    return env;
  }

  function paint() {
    const env = computeEnv();
    for (const s of sliders) {
      valSpans[s.id].textContent = iFmt(values[s.id], s.digits) + s.unit;
    }
    if (presetEl) {
      presetEl.innerHTML = presets.map((p, idx) => {
        const label = iObj(p).label == null ? `预设 ${idx + 1}` : String(iObj(p).label);
        return `<button type="button" class="pi-pill${idx === activePreset ? ' is-on' : ''}" data-pi-preset="${idx}">${iEsc(label)}</button>`;
      }).join('');
    }
    kpiEl.innerHTML = kpis.map((raw) => {
      const k = iObj(raw);
      const unit = k.unit == null ? '' : String(k.unit);
      const display = typeof k.text === 'string' && k.text.trim()
        ? iTemplate(k.text, env)
        : iFmt(evalLabExpr(k.value, env), k.digits) + unit;
      return `<div class="pi-kpi"${it(k.tone || 'accent')}>` +
        `<div class="pi-kpi-lbl">${iEsc(k.label || '')}</div>` +
        `<div class="pi-kpi-num">${iEsc(display)}</div>` +
        (k.note ? `<div class="pi-kpi-note">${iEsc(iTemplate(k.note, env))}</div>` : '') +
        `</div>`;
    }).join('');
    if (viewEl) {
      if (view.kind === 'dots') viewEl.innerHTML = renderLabDots(view, env);
      else if (view.kind === 'bars') viewEl.innerHTML = renderLabBars(view, env);
      else if (view.kind === 'curve') viewEl.innerHTML = renderLabCurve(view, env);
    }
    if (ctx.onResize) ctx.onResize();
  }

  if (presetEl) {
    presetEl.addEventListener('click', (event) => {
      const btn = event.target?.closest?.('button[data-pi-preset]');
      if (!btn) return;
      const idx = Number(btn.getAttribute('data-pi-preset'));
      const pv = iObj(iObj(presets[idx]).values);
      activePreset = idx;
      for (const k in pv) {
        if (own(pv, k) && own(inputs, k)) {
          values[k] = iNum(pv[k], values[k]);
          inputs[k].value = String(values[k]);
        }
      }
      paint();
    });
  }

  paint();

  if (spec.ask && typeof spec.ask === 'object' && spec.ask.prompt) {
    const bar = document.createElement('div');
    bar.className = 'pi-ask-bar';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pi-ask';
    btn.textContent = String(spec.ask.label || '带当前参数追问');
    btn.addEventListener('click', () => {
      const prompt = iTemplate(spec.ask.prompt, lastEnv);
      if (ctx.onAsk) ctx.onAsk(btn.textContent, prompt);
    });
    bar.appendChild(btn);
    stage.appendChild(bar);
  }

  return figure;
}
