/**
 * Composable zero-eval Intelligent UI surface (`view: "board"` and `view: "cases"`).
 * Implements 13 theme-adaptive primitives inspired by piwin's component/diagram/report
 * kits and Intelligent UI catalogs:
 *   stats | progress | callout | kv | compare | matrix | steps |
 *   checklist | timeline | lanes | cases | chart | tabs
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

export function normTone(raw, fallback = 'neutral') {
  const s = String(raw ?? '').trim().toLowerCase();
  if (['ok', 'success', 'green', 'pass', 'good', 'done'].includes(s)) return 'ok';
  if (['warn', 'warning', 'amber', 'yellow', 'partial', 'caution'].includes(s)) return 'warn';
  if (['risk', 'danger', 'error', 'red', 'fail', 'bad', 'blocked'].includes(s)) return 'risk';
  if (['info', 'cyan', 'teal'].includes(s)) return 'info';
  if (['accent', 'blue', 'primary', 'brand', 'active'].includes(s)) return 'accent';
  if (['muted', 'subtle', 'gray', 'grey'].includes(s)) return 'muted';
  if (s === 'neutral') return 'neutral';
  return fallback;
}

function normState(raw) {
  const s = String(raw ?? '').trim().toLowerCase();
  if (['done', 'complete', 'completed', 'ok', 'pass', 'checked', 'true'].includes(s)) return 'done';
  if (['current', 'active', 'doing', 'in_progress', 'wip'].includes(s)) return 'current';
  if (['blocked', 'error', 'fail', 'risk'].includes(s)) return 'blocked';
  return 'todo';
}

function normCaseChip(raw) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== 'object') return { text: String(raw), tone: 'neutral' };
  const text = String(raw.text ?? raw.label ?? raw.value ?? '').trim();
  if (!text) return null;
  let tone = raw.tone ? normTone(raw.tone, 'neutral') : '';
  if (!tone && (raw.active || raw.highlight || raw.match || raw.selected)) tone = 'accent';
  return { text, tone: tone || 'neutral' };
}

function normCaseStatus(raw) {
  if (raw === true) return 'pass';
  if (raw === false) return 'fail';
  const s = String(raw ?? '').trim().toLowerCase();
  if (['pass', 'ok', 'match', 'matched', 'yes', 'true', 'valid', 'success', 'hit'].includes(s)) return 'pass';
  if (['fail', 'risk', 'danger', 'error', 'miss', 'no', 'false', 'invalid', 'reject'].includes(s)) return 'fail';
  if (['warn', 'warning', 'partial', 'edge'].includes(s)) return 'warn';
  return 'neutral';
}

function makeStatusIcon(status, resultText) {
  const badge = el('span', `sa-case-res is-${status}`);
  if (status === 'pass' || status === 'fail' || status === 'warn') {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('width', '15');
    svg.setAttribute('height', '15');
    svg.setAttribute('aria-hidden', 'true');
    const circle = document.createElementNS(SVG_NS, 'circle');
    circle.setAttribute('cx', '8');
    circle.setAttribute('cy', '8');
    circle.setAttribute('r', '6.5');
    circle.setAttribute('fill', 'none');
    circle.setAttribute('stroke', 'currentColor');
    circle.setAttribute('stroke-width', '1.4');
    svg.appendChild(circle);
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.5');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    if (status === 'pass') path.setAttribute('d', 'M5.2 8.2 L7.1 10.1 L10.9 6.1');
    else if (status === 'fail') path.setAttribute('d', 'M5.8 5.8 L10.2 10.2 M10.2 5.8 L5.8 10.2');
    else path.setAttribute('d', 'M8 5.2 L8 8.6 M8 10.8 L8 10.9');
    svg.appendChild(path);
    badge.appendChild(svg);
  }
  const label = resultText || (status === 'pass' ? '符合' : status === 'fail' ? '不符合' : '');
  if (label) badge.appendChild(el('span', '', label));
  return badge;
}

function renderSectionHead(block) {
  const title = typeof block.title === 'string' ? block.title.trim() : '';
  const note = typeof block.note === 'string' ? block.note.trim() : '';
  if (!title && !note) return null;
  const hd = el('div', 'sb-sec-hd');
  if (title) hd.appendChild(el('div', 'sb-sec-title', title));
  if (note) hd.appendChild(el('div', 'sb-sec-note', note));
  return hd;
}

function renderAskFooter(ask, ctx) {
  if (!ask || typeof ask !== 'object' || !ask.prompt) return null;
  const foot = el('div', 'sb-foot');
  const btn = el('button', 'pi-ask', String(ask.label || '继续追问'));
  btn.type = 'button';
  btn.addEventListener('click', () => {
    ctx.onAsk(String(ask.label || '追问'), String(ask.prompt));
  });
  foot.appendChild(btn);
  return foot;
}

// ---------------------------------------------------------------------------
// 1. cases — Enumeration / sample-space / rule-matching breakdown
// ---------------------------------------------------------------------------
export function renderCasesBlock(spec, ctx, stateKey = 'cases') {
  const rawRows = Array.isArray(spec.rows)
    ? spec.rows
    : Array.isArray(spec.cases)
      ? spec.cases
      : Array.isArray(spec.items)
        ? spec.items
        : [];
  const rows = rawRows
    .filter((r) => r && typeof r === 'object')
    .map((r) => ({
      label: typeof r.label === 'string' ? r.label.trim() : '',
      chips: (Array.isArray(r.chips) ? r.chips : Array.isArray(r.items) ? r.items : [])
        .map(normCaseChip)
        .filter(Boolean),
      meta: typeof r.meta === 'string' ? r.meta.trim() : typeof r.detail === 'string' ? r.detail.trim() : '',
      status: normCaseStatus(r.status ?? r.match ?? r.valid ?? r.ok),
      result: typeof r.result === 'string' ? r.result.trim() : typeof r.badge === 'string' ? r.badge.trim() : '',
      note: typeof r.note === 'string' ? r.note.trim() : '',
    }));

  const passCount = rows.filter((r) => r.status === 'pass').length;
  const failCount = rows.filter((r) => r.status === 'fail').length;
  const hasFilter = passCount > 0 && failCount > 0;
  let activeFilter = ctx.state.get(stateKey) || 'all';
  if (!hasFilter) activeFilter = 'all';

  const card = el('div', 'sa-cases-card');

  const paint = () => {
    card.innerHTML = '';

    if (spec.given && typeof spec.given === 'object') {
      const gRow = el('div', 'sa-cases-given');
      const gLeft = el('div', 'sa-cases-given-l');
      if (spec.given.label) gLeft.appendChild(el('span', 'sa-cases-given-lbl', String(spec.given.label)));
      if (spec.given.note) gLeft.appendChild(el('span', 'sa-cases-given-note', String(spec.given.note)));
      gRow.appendChild(gLeft);
      const gChips = (Array.isArray(spec.given.chips) ? spec.given.chips : [])
        .map((c) => {
          const parsed = normCaseChip(c);
          if (parsed && typeof c !== 'object') parsed.tone = 'accent';
          return parsed;
        })
        .filter(Boolean);
      if (gChips.length) {
        const chipWrap = el('div', 'sa-cases-chips');
        for (const ch of gChips) chipWrap.appendChild(el('span', `sa-case-chip is-${ch.tone}`, ch.text));
        gRow.appendChild(chipWrap);
      }
      card.appendChild(gRow);
    }

    const groupLabel = typeof spec.groupLabel === 'string' ? spec.groupLabel.trim() : '';
    if (groupLabel || hasFilter) {
      const bar = el('div', 'sa-cases-bar');
      bar.appendChild(el('div', 'sa-cases-group', groupLabel || '全部情况'));
      if (hasFilter) {
        const tabs = el('div', 'sa-tabs');
        const defs = [
          { id: 'all', label: `全部 ${rows.length}` },
          { id: 'pass', label: `符合 ${passCount}` },
          { id: 'fail', label: `不符合 ${failCount}` },
        ];
        for (const d of defs) {
          const b = el('button', `sa-tab${activeFilter === d.id ? ' is-active' : ''}`, d.label);
          b.type = 'button';
          b.addEventListener('click', () => {
            activeFilter = d.id;
            ctx.state.set(stateKey, d.id);
            paint();
            ctx.onResize();
          });
          tabs.appendChild(b);
        }
        bar.appendChild(tabs);
      }
      card.appendChild(bar);
    }

    const visible = rows.filter((r) => (activeFilter === 'all' ? true : r.status === activeFilter));
    const list = el('div', 'sa-cases-list');
    for (const row of visible) {
      const rEl = el('div', `sa-case-row is-${row.status}`);
      const left = el('div', 'sa-case-left');
      if (row.chips.length) {
        const chips = el('div', 'sa-cases-chips');
        for (const ch of row.chips) chips.appendChild(el('span', `sa-case-chip is-${ch.tone}`, ch.text));
        left.appendChild(chips);
      }
      if (row.label || row.meta || row.note) {
        const body = el('div', 'sa-case-body');
        if (row.label || row.meta) {
          const main = el('div', 'sa-case-main');
          if (row.label) main.appendChild(el('span', 'sa-case-label', row.label));
          if (row.meta) main.appendChild(el('span', 'sa-case-meta', row.meta));
          body.appendChild(main);
        }
        if (row.note) body.appendChild(el('div', 'sa-case-note', row.note));
        left.appendChild(body);
      }
      rEl.appendChild(left);
      if (row.status !== 'neutral' || row.result) rEl.appendChild(makeStatusIcon(row.status, row.result));
      list.appendChild(rEl);
    }
    card.appendChild(list);

    const totalCount =
      Number.isFinite(Number(spec.ratio?.total)) && Number(spec.ratio.total) > 0
        ? Number(spec.ratio.total)
        : rows.length;
    const matchCount = Number.isFinite(Number(spec.ratio?.match)) ? Number(spec.ratio.match) : passCount;
    const hasRatio = totalCount > 0 && (passCount > 0 || failCount > 0 || spec.ratio);
    const summaryText =
      typeof spec.summary === 'string' && spec.summary.trim()
        ? spec.summary.trim()
        : hasRatio
          ? `符合 ${matchCount} / ${totalCount}（${((matchCount / totalCount) * 100).toFixed(1).replace(/\.0$/, '')}%）`
          : '';

    if (summaryText || (spec.ask && spec.ask.prompt)) {
      const foot = el('div', 'sa-cases-foot');
      const sumSide = el('div', 'sa-cases-sum-wrap');
      if (summaryText) sumSide.appendChild(el('span', 'sa-cases-sum', summaryText));
      if (hasRatio) {
        const pct = Math.max(0, Math.min(100, (matchCount / totalCount) * 100));
        const track = el('div', 'sa-cases-meter');
        const fill = el('div', 'sa-cases-meter-fill');
        fill.style.width = `${pct.toFixed(1)}%`;
        track.appendChild(fill);
        sumSide.appendChild(track);
      }
      foot.appendChild(sumSide);
      if (spec.ask && typeof spec.ask === 'object' && spec.ask.prompt) {
        const askBtn = el('button', 'pi-ask', String(spec.ask.label || '继续追问'));
        askBtn.type = 'button';
        askBtn.addEventListener('click', () => ctx.onAsk(String(spec.ask.label || '追问'), String(spec.ask.prompt)));
        foot.appendChild(askBtn);
      }
      card.appendChild(foot);
    }
  };

  paint();
  return card;
}

// ---------------------------------------------------------------------------
// 2. stats — Metric strip with left accent hairline & trend deltas (piwin-stat)
// ---------------------------------------------------------------------------
function renderStatsBlock(block) {
  const items = Array.isArray(block.items) ? block.items.filter((x) => x && typeof x === 'object') : [];
  const wrap = el('div', 'sb-block');
  const hd = renderSectionHead(block);
  if (hd) wrap.appendChild(hd);
  const grid = el('div', 'sb-stats');
  for (const it of items.slice(0, 8)) {
    const tone = normTone(it.tone, 'neutral');
    const tile = el('div', `sb-stat${tone !== 'neutral' ? ` is-${tone}` : ''}`);
    if (it.label) tile.appendChild(el('span', 'sb-stat-lbl', String(it.label)));
    const valRow = el('div', 'sb-stat-val-row');
    valRow.appendChild(el('strong', 'sb-stat-val', String(it.value ?? '—')));
    const trend = String(it.trend ?? '').trim().toLowerCase();
    const delta = it.delta !== undefined && it.delta !== null ? String(it.delta).trim() : '';
    if (delta || ['up', 'down', 'flat'].includes(trend)) {
      const tTone = normTone(it.trendTone ?? it.tone, trend === 'up' ? 'ok' : trend === 'down' ? 'risk' : 'muted');
      const arrow = trend === 'up' ? '▲ ' : trend === 'down' ? '▼ ' : trend === 'flat' ? '— ' : '';
      valRow.appendChild(el('span', `sb-trend is-${tTone}`, `${arrow}${delta}`));
    }
    tile.appendChild(valRow);
    if (it.note) tile.appendChild(el('span', 'sb-stat-note', String(it.note)));
    grid.appendChild(tile);
  }
  wrap.appendChild(grid);
  return wrap;
}

// ---------------------------------------------------------------------------
// 3. progress — Label + numeric readout + rounded bar (piwin-progress)
// ---------------------------------------------------------------------------
function renderProgressBlock(block) {
  const items = Array.isArray(block.items) ? block.items.filter((x) => x && typeof x === 'object') : [];
  const wrap = el('div', 'sb-block');
  const hd = renderSectionHead(block);
  if (hd) wrap.appendChild(hd);
  const list = el('div', 'sb-prog-list');
  for (const it of items.slice(0, 12)) {
    const max = Number.isFinite(Number(it.max)) && Number(it.max) > 0 ? Number(it.max) : 100;
    const val = Number.isFinite(Number(it.value)) ? Number(it.value) : 0;
    const pct = Math.max(0, Math.min(100, (val / max) * 100));
    const unit = it.unit !== undefined ? String(it.unit) : max === 100 ? '%' : `/${max}`;
    const tone = normTone(it.tone, 'accent');
    const row = el('div', 'sb-prog');
    const top = el('div', 'sb-prog-top');
    top.appendChild(el('span', 'sb-prog-lbl', String(it.label || '')));
    const valLabel = typeof it.display === 'string' && it.display.trim() ? it.display.trim() : `${val}${unit}`;
    top.appendChild(el('b', 'sb-prog-val', valLabel));
    const track = el('div', 'sb-prog-track');
    const fill = el('div', `sb-prog-fill is-${tone}`);
    fill.style.width = `${pct.toFixed(1)}%`;
    track.appendChild(fill);
    row.appendChild(top);
    row.appendChild(track);
    if (it.note) row.appendChild(el('div', 'sb-prog-note', String(it.note)));
    list.appendChild(row);
  }
  wrap.appendChild(list);
  return wrap;
}

// ---------------------------------------------------------------------------
// 4. callout — Concise semantic banner (piwin-callout)
// ---------------------------------------------------------------------------
function renderCalloutBlock(block) {
  const tone = normTone(block.tone, 'info');
  const box = el('div', `sb-callout is-${tone}`);
  if (block.title) box.appendChild(el('div', 'sb-callout-title', String(block.title)));
  const body = block.text ?? block.body ?? block.content ?? '';
  if (body) box.appendChild(el('div', 'sb-callout-body', String(body)));
  return box;
}

// ---------------------------------------------------------------------------
// 5. kv — Clean 2-column key-value spec grid (piwin-kv)
// ---------------------------------------------------------------------------
function renderKvBlock(block) {
  const items = Array.isArray(block.items) ? block.items.filter((x) => x && typeof x === 'object') : [];
  const wrap = el('div', 'sb-block');
  const hd = renderSectionHead(block);
  if (hd) wrap.appendChild(hd);
  const dl = el('dl', 'sb-kv');
  for (const it of items.slice(0, 16)) {
    dl.appendChild(el('dt', 'sb-kv-k', String(it.key ?? it.label ?? '')));
    const dd = el('dd', 'sb-kv-v');
    const valStr = String(it.value ?? '');
    if (it.code) dd.appendChild(el('code', 'sb-code', valStr));
    else dd.appendChild(el('span', '', valStr));
    if (it.badge) {
      const tone = normTone(it.tone, 'neutral');
      dd.appendChild(el('span', `sb-badge is-${tone}`, String(it.badge)));
    }
    dl.appendChild(dd);
  }
  wrap.appendChild(dl);
  return wrap;
}

// ---------------------------------------------------------------------------
// 6. compare — Side-by-side option cards with lifted pick (piwin-compare)
// ---------------------------------------------------------------------------
function renderCompareBlock(block) {
  const options = Array.isArray(block.options)
    ? block.options
    : Array.isArray(block.items)
      ? block.items
      : [];
  const wrap = el('div', 'sb-block');
  const hd = renderSectionHead(block);
  if (hd) wrap.appendChild(hd);
  const grid = el('div', 'sb-compare');
  for (const opt of options.filter((x) => x && typeof x === 'object').slice(0, 4)) {
    const isPick = Boolean(opt.pick || opt.recommended);
    const card = el('article', `sb-opt${isPick ? ' is-pick' : ''}`);
    const top = el('div', 'sb-opt-top');
    top.appendChild(el('h3', 'sb-opt-name', String(opt.name ?? opt.title ?? '')));
    const badgeText = typeof opt.badge === 'string' && opt.badge.trim() ? opt.badge.trim() : isPick ? '推荐' : '';
    if (badgeText) {
      const bTone = normTone(opt.tone, isPick ? 'accent' : 'neutral');
      top.appendChild(el('span', `sb-badge is-${bTone}`, badgeText));
    }
    card.appendChild(top);
    if (opt.summary) card.appendChild(el('p', 'sb-opt-sum', String(opt.summary)));

    if (Array.isArray(opt.metrics) && opt.metrics.length) {
      const ms = el('div', 'sb-opt-metrics');
      for (const m of opt.metrics.slice(0, 6)) {
        if (!m || typeof m !== 'object') continue;
        const kv = el('div', 'sb-opt-kv');
        kv.appendChild(el('span', 'sb-opt-mk', String(m.label ?? m.key ?? '')));
        kv.appendChild(el('b', 'sb-opt-mv', String(m.value ?? '')));
        ms.appendChild(kv);
      }
      card.appendChild(ms);
    }

    const pros = Array.isArray(opt.pros) ? opt.pros.map((s) => String(s || '').trim()).filter(Boolean) : [];
    const cons = Array.isArray(opt.cons) ? opt.cons.map((s) => String(s || '').trim()).filter(Boolean) : [];
    if (pros.length || cons.length) {
      const ul = el('ul', 'sb-opt-pts');
      for (const p of pros.slice(0, 5)) {
        const li = el('li', 'is-pro');
        li.appendChild(el('span', 'sb-pt-mark', '+'));
        li.appendChild(el('span', '', p));
        ul.appendChild(li);
      }
      for (const c of cons.slice(0, 5)) {
        const li = el('li', 'is-con');
        li.appendChild(el('span', 'sb-pt-mark', '−'));
        li.appendChild(el('span', '', c));
        ul.appendChild(li);
      }
      card.appendChild(ul);
    }
    grid.appendChild(card);
  }
  wrap.appendChild(grid);
  return wrap;
}

function stripLeadingOrdinal(text) {
  return String(text ?? '').replace(/^\s*(?:第\s*\d+\s*[步阶段项]\s*[:：、.\-]?\s*|\d+\s*[.、)\]:：]\s*)/, '').trim() || String(text ?? '');
}

// ---------------------------------------------------------------------------
// 7. matrix — Status heat-map comparison matrix (piwin-matrix)
// ---------------------------------------------------------------------------
function renderMatrixBlock(block) {
  const rawCols = Array.isArray(block.cols) ? block.cols.map((c) => String(c ?? '').trim()) : [];
  const rows = Array.isArray(block.rows) ? block.rows.filter((r) => r && typeof r === 'object') : [];
  const maxCells = rows.reduce((m, r) => Math.max(m, Array.isArray(r.cells) ? r.cells.length : 0), 0);
  // Resilience: if the model placed the row-header label into cols[0] (cols.length === maxCells + 1),
  // hoist cols[0] into rowHeader so data columns never shift right by one slot.
  let rowHeader = typeof block.rowHeader === 'string' ? block.rowHeader.trim() : '';
  let cols = rawCols;
  if (!rowHeader && maxCells > 0 && rawCols.length === maxCells + 1) {
    rowHeader = rawCols[0];
    cols = rawCols.slice(1);
  }
  const wrap = el('div', 'sb-block');
  const hd = renderSectionHead(block);
  if (hd) wrap.appendChild(hd);
  const scroller = el('div', 'sb-scroll');
  const table = el('table', 'sb-matrix');
  if (cols.length) {
    const thead = el('thead');
    const tr = el('tr');
    tr.appendChild(el('th', 'sb-mx-corner', rowHeader));
    for (const c of cols) tr.appendChild(el('th', '', c));
    thead.appendChild(tr);
    table.appendChild(thead);
  }
  const tbody = el('tbody');
  const colCount = Math.max(cols.length, maxCells);
  for (const r of rows.slice(0, 20)) {
    const tr = el('tr');
    tr.appendChild(el('th', '', String(r.label ?? r.name ?? '')));
    const cells = Array.isArray(r.cells) ? r.cells : [];
    for (let i = 0; i < colCount; i++) {
      const raw = cells[i];
      let text = '';
      let tone = 'neutral';
      if (raw && typeof raw === 'object') {
        text = String(raw.text ?? raw.label ?? raw.value ?? '');
        tone = normTone(raw.tone ?? raw.status, 'neutral');
      } else if (raw !== undefined && raw !== null) {
        text = String(raw);
      }
      const td = el('td', tone !== 'neutral' ? `is-${tone}` : '', text);
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  scroller.appendChild(table);
  wrap.appendChild(scroller);
  return wrap;
}

// ---------------------------------------------------------------------------
// 8. steps — Numbered rail with state markers (piwin-steps)
// ---------------------------------------------------------------------------
function renderStepsBlock(block) {
  const items = Array.isArray(block.items)
    ? block.items
    : Array.isArray(block.steps)
      ? block.steps
      : [];
  const wrap = el('div', 'sb-block');
  const hd = renderSectionHead(block);
  if (hd) wrap.appendChild(hd);
  const ol = el('ol', 'sb-steps');
  items.filter((x) => x && typeof x === 'object').slice(0, 16).forEach((it, idx) => {
    const state = normState(it.state ?? it.status);
    const li = el('li', `sb-step is-${state}`);
    const markerText = state === 'done' ? '✓' : state === 'blocked' ? '!' : String(idx + 1);
    li.appendChild(el('span', 'sb-step-dot', markerText));
    const body = el('div', 'sb-step-body');
    const titleRow = el('div', 'sb-step-title-row');
    titleRow.appendChild(el('strong', 'sb-step-title', stripLeadingOrdinal(it.title ?? it.label ?? it.name ?? '')));
    if (it.badge) titleRow.appendChild(el('span', `sb-badge is-${normTone(it.tone, 'neutral')}`, String(it.badge)));
    body.appendChild(titleRow);
    const detail = it.detail ?? it.summary ?? it.note ?? '';
    if (detail) body.appendChild(el('div', 'sb-step-detail', String(detail)));
    li.appendChild(body);
    ol.appendChild(li);
  });
  wrap.appendChild(ol);
  return wrap;
}

// ---------------------------------------------------------------------------
// 9. checklist — Interactive clickable checklist with priority/group & live %
// ---------------------------------------------------------------------------
function renderChecklistBlock(block, ctx, stateKey) {
  const rawItems = Array.isArray(block.items) ? block.items : [];
  const items = rawItems
    .map((x) =>
      typeof x === 'string'
        ? { label: x, state: 'todo', note: '', group: '', priority: '' }
        : x && typeof x === 'object'
          ? {
              label: String(x.label ?? x.title ?? x.text ?? '').trim(),
              state: normState(x.checked === true ? 'done' : x.state ?? x.status),
              note: typeof x.note === 'string' ? x.note.trim() : typeof x.detail === 'string' ? x.detail.trim() : '',
              group: typeof x.group === 'string' ? x.group.trim() : typeof x.phase === 'string' ? x.phase.trim() : '',
              priority: typeof x.priority === 'string' ? x.priority.trim().toUpperCase() : '',
            }
          : null,
    )
    .filter((x) => x && x.label);

  let states = ctx.state.get(stateKey);
  if (!Array.isArray(states) || states.length !== items.length) {
    states = items.map((it) => it.state);
    ctx.state.set(stateKey, states);
  }
  const filterKey = `${stateKey}:filter`;
  let activeFilter = ctx.state.get(filterKey) || 'all';

  const hasGroups = items.some((it) => it.group);
  const wrap = el('div', 'sb-block');

  const renderItemRow = (it, idx) => {
    const st = states[idx];
    const li = el('li', `sb-check-item is-${st}`);
    const btn = el('button', 'sb-check-btn');
    btn.type = 'button';
    btn.setAttribute('aria-pressed', String(st === 'done'));
    const box = el('span', 'sb-check-box', st === 'done' ? '✓' : st === 'blocked' ? '✕' : st === 'current' ? '•' : '');
    const txtWrap = el('span', 'sb-check-txt-wrap');
    const lblRow = el('span', 'sb-check-lbl-row');
    if (it.priority) {
      const pCls = /^P0/i.test(it.priority) ? 'is-p0' : /^P1/i.test(it.priority) ? 'is-p1' : /^P2/i.test(it.priority) ? 'is-p2' : 'is-neutral';
      lblRow.appendChild(el('span', `sb-prio ${pCls}`, it.priority));
    }
    lblRow.appendChild(el('span', 'sb-check-lbl', it.label));
    txtWrap.appendChild(lblRow);
    if (it.note) txtWrap.appendChild(el('span', 'sb-check-note', it.note));
    btn.appendChild(box);
    btn.appendChild(txtWrap);
    btn.addEventListener('click', () => {
      states[idx] = states[idx] === 'done' ? 'todo' : 'done';
      ctx.state.set(stateKey, states);
      paint();
      ctx.onResize();
    });
    li.appendChild(btn);
    return li;
  };

  const paint = () => {
    wrap.innerHTML = '';
    const doneCount = states.filter((s) => s === 'done').length;
    const total = items.length;
    const pct = total ? Math.round((doneCount / total) * 100) : 0;

    const topBar = el('div', 'sb-check-hd');
    topBar.appendChild(el('div', 'sb-sec-title', String(block.title || '任务检查清单')));
    const right = el('div', 'sb-check-hd-r');
    right.appendChild(el('span', 'sb-check-pct', `${pct}%`));
    right.appendChild(el('span', 'sb-check-count', `${doneCount} / ${total}`));
    if (total >= 4) {
      const tabs = el('div', 'sa-tabs');
      for (const d of [
        { id: 'all', label: '全部' },
        { id: 'todo', label: `未完成 ${total - doneCount}` },
        { id: 'done', label: `已完成 ${doneCount}` },
      ]) {
        const b = el('button', `sa-tab${activeFilter === d.id ? ' is-active' : ''}`, d.label);
        b.type = 'button';
        b.addEventListener('click', () => {
          activeFilter = d.id;
          ctx.state.set(filterKey, d.id);
          paint();
          ctx.onResize();
        });
        tabs.appendChild(b);
      }
      right.appendChild(tabs);
    }
    topBar.appendChild(right);
    wrap.appendChild(topBar);

    const track = el('div', 'sb-prog-track sb-check-bar');
    const fill = el('div', 'sb-prog-fill is-ok');
    fill.style.width = `${pct}%`;
    track.appendChild(fill);
    wrap.appendChild(track);

    const matchFilter = (idx) => {
      if (activeFilter === 'done') return states[idx] === 'done';
      if (activeFilter === 'todo') return states[idx] !== 'done';
      return true;
    };

    if (hasGroups) {
      const groups = [];
      const byName = new Map();
      items.forEach((it, idx) => {
        const gName = it.group || '其他任务';
        let g = byName.get(gName);
        if (!g) {
          g = { name: gName, indices: [] };
          byName.set(gName, g);
          groups.push(g);
        }
        g.indices.push(idx);
      });
      const gWrap = el('div', 'sb-check-groups');
      for (const g of groups) {
        const vis = g.indices.filter(matchFilter);
        if (!vis.length) continue;
        const gDone = g.indices.filter((i) => states[i] === 'done').length;
        const box = el('div', 'sb-check-group');
        const gHd = el('div', 'sb-check-group-hd');
        gHd.appendChild(el('span', '', g.name));
        gHd.appendChild(el('span', 'sb-check-count', `${gDone} / ${g.indices.length}`));
        box.appendChild(gHd);
        const ul = el('ul', 'sb-checklist');
        for (const idx of vis) ul.appendChild(renderItemRow(items[idx], idx));
        box.appendChild(ul);
        gWrap.appendChild(box);
      }
      wrap.appendChild(gWrap);
    } else {
      const ul = el('ul', 'sb-checklist');
      items.forEach((it, idx) => {
        if (matchFilter(idx)) ul.appendChild(renderItemRow(it, idx));
      });
      wrap.appendChild(ul);
    }
  };

  paint();
  return wrap;
}

// ---------------------------------------------------------------------------
// 10. timeline — Chronological rail with haloed status dots (piwin-timeline)
// ---------------------------------------------------------------------------
function renderTimelineBlock(block) {
  const items = Array.isArray(block.items)
    ? block.items
    : Array.isArray(block.events)
      ? block.events
      : [];
  const wrap = el('div', 'sb-block');
  const hd = renderSectionHead(block);
  if (hd) wrap.appendChild(hd);
  const ol = el('ol', 'sb-timeline');
  for (const it of items.filter((x) => x && typeof x === 'object').slice(0, 16)) {
    const tone = normTone(it.tone ?? it.status, 'accent');
    const li = el('li', `sb-tl-item is-${tone}`);
    li.appendChild(el('span', 'sb-tl-dot'));
    const body = el('div', 'sb-tl-body');
    if (it.time || it.date) body.appendChild(el('time', 'sb-tl-time', String(it.time ?? it.date)));
    const titleRow = el('div', 'sb-step-title-row');
    titleRow.appendChild(el('strong', 'sb-tl-title', String(it.title ?? it.label ?? it.name ?? '')));
    if (it.badge) titleRow.appendChild(el('span', `sb-badge is-${tone}`, String(it.badge)));
    body.appendChild(titleRow);
    const detail = it.detail ?? it.summary ?? it.note ?? '';
    if (detail) body.appendChild(el('div', 'sb-tl-detail', String(detail)));
    li.appendChild(body);
    ol.appendChild(li);
  }
  wrap.appendChild(ol);
  return wrap;
}

// ---------------------------------------------------------------------------
// 11. lanes — Multi-actor swimlane handoff table (piwin-lanes)
// ---------------------------------------------------------------------------
function renderLanesBlock(block) {
  const phases = Array.isArray(block.phases) ? block.phases.map((p) => String(p ?? '')) : [];
  const actors = Array.isArray(block.actors)
    ? block.actors.filter((a) => a && typeof a === 'object')
    : Array.isArray(block.rows)
      ? block.rows.filter((a) => a && typeof a === 'object')
      : [];
  const wrap = el('div', 'sb-block');
  const hd = renderSectionHead(block);
  if (hd) wrap.appendChild(hd);
  const scroller = el('div', 'sb-scroll');
  const table = el('table', 'sb-lanes');

  const thead = el('thead');
  const htr = el('tr');
  htr.appendChild(el('th', 'sb-lane-corner', String(block.actorHeader || '角色 \\ 阶段')));
  phases.forEach((p, idx) => {
    const th = el('th', 'sb-lane-phase');
    th.appendChild(el('span', 'sb-lane-num', String(idx + 1)));
    th.appendChild(el('span', '', stripLeadingOrdinal(p)));
    htr.appendChild(th);
  });
  thead.appendChild(htr);
  table.appendChild(thead);

  const tbody = el('tbody');
  for (const actor of actors.slice(0, 10)) {
    const tr = el('tr');
    tr.appendChild(el('th', 'sb-lane-actor', String(actor.name ?? actor.label ?? '')));
    const cells = Array.isArray(actor.cells) ? actor.cells : Array.isArray(actor.steps) ? actor.steps : [];
    for (let i = 0; i < phases.length; i++) {
      const td = el('td', 'sb-lane-cell');
      const raw = cells[i];
      const entries = Array.isArray(raw) ? raw : raw ? [raw] : [];
      for (const entry of entries) {
        if (!entry) continue;
        const obj = typeof entry === 'string' ? { text: entry } : entry;
        const text = String(obj.text ?? obj.label ?? obj.title ?? '').trim();
        if (!text) continue;
        const tone = normTone(obj.tone ?? obj.status, 'neutral');
        const step = el('div', `sb-lane-step${tone !== 'neutral' ? ` is-${tone}` : ''}`);
        step.appendChild(el('span', 'sb-lane-dot'));
        const content = el('div', 'sb-lane-txt');
        content.appendChild(el('span', '', text));
        if (obj.to) content.appendChild(el('span', 'sb-lane-to', `→ ${obj.to}`));
        step.appendChild(content);
        td.appendChild(step);
      }
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  scroller.appendChild(table);
  wrap.appendChild(scroller);
  return wrap;
}

// ---------------------------------------------------------------------------
// 12. tabs — Multi-angle tab container (recursive blocks per tab!)
// ---------------------------------------------------------------------------
function renderTabsBlock(block, ctx, stateKey, depth) {
  const tabs = Array.isArray(block.tabs) ? block.tabs.filter((t) => t && typeof t === 'object') : [];
  if (!tabs.length) return el('div');
  let activeIdx = Number(ctx.state.get(stateKey) || 0);
  if (activeIdx < 0 || activeIdx >= tabs.length) activeIdx = 0;

  const wrap = el('div', 'sb-tabs-block');
  const paint = () => {
    wrap.innerHTML = '';
    const bar = el('div', 'pi-pills');
    tabs.forEach((t, idx) => {
      const btn = el('button', `pi-pill${idx === activeIdx ? ' is-on' : ''}`, String(t.label ?? `视角 ${idx + 1}`));
      btn.type = 'button';
      btn.addEventListener('click', () => {
        activeIdx = idx;
        ctx.state.set(stateKey, idx);
        paint();
        ctx.onResize();
      });
      bar.appendChild(btn);
    });
    wrap.appendChild(bar);

    const active = tabs[activeIdx];
    const body = el('div', 'sb-stack');
    const subBlocks = Array.isArray(active.blocks)
      ? active.blocks
      : active.block
        ? [active.block]
        : Array.isArray(active.sections)
          ? active.sections
          : inferBlockKind(active) && inferBlockKind(active) !== 'tabs'
            ? [active]
            : [];
    subBlocks.forEach((b, bi) => {
      const node = renderBlock(b, ctx, `${stateKey}.t${activeIdx}.b${bi}`, depth + 1);
      if (node) body.appendChild(node);
    });
    wrap.appendChild(body);
  };

  paint();
  return wrap;
}

const KNOWN_BLOCK_KINDS = new Set([
  'stats', 'metrics', 'kpi', 'kpis',
  'progress', 'bars',
  'callout', 'note', 'banner',
  'kv', 'meta', 'specs',
  'compare', 'comparison', 'options',
  'matrix', 'heatmap', 'table',
  'steps', 'stepper',
  'checklist', 'tasks',
  'timeline', 'milestones',
  'lanes', 'swimlane', 'swimlanes',
  'cases', 'breakdown', 'enumeration',
  'chart', 'tabs',
]);

function inferBlockKind(block) {
  if (!block || typeof block !== 'object') return '';
  const explicit = String(block.kind ?? block.type ?? '').trim().toLowerCase();
  if (explicit && KNOWN_BLOCK_KINDS.has(explicit)) return explicit;

  // Structural duck-typing fallback when the model omits or typos `kind`
  if (Array.isArray(block.tabs) && block.tabs.length) return 'tabs';
  if (block.chart && typeof block.chart === 'object') return 'chart';
  if (Array.isArray(block.phases) && (Array.isArray(block.actors) || Array.isArray(block.rows))) return 'lanes';
  if (Array.isArray(block.cols) && Array.isArray(block.rows)) return 'matrix';
  if (Array.isArray(block.options) && block.options.length) return 'compare';
  if (Array.isArray(block.cases)) return 'cases';
  if (Array.isArray(block.rows) && block.rows.length) {
    const sample = block.rows.find((r) => r && typeof r === 'object');
    if (sample && (Array.isArray(sample.cells) || Array.isArray(sample.values))) return 'matrix';
    if (sample && (Array.isArray(sample.chips) || 'status' in sample || 'match' in sample || 'result' in sample)) return 'cases';
    return 'matrix';
  }
  if (Array.isArray(block.events) && block.events.length) return 'timeline';
  if (Array.isArray(block.steps) && block.steps.length) return 'steps';
  if (Array.isArray(block.items) && block.items.length) {
    const objItems = block.items.filter((x) => x && typeof x === 'object');
    if (!objItems.length) return 'checklist';
    if (objItems.some((x) => 'key' in x && 'value' in x)) return 'kv';
    if (objItems.some((x) => 'pros' in x || 'cons' in x || 'pick' in x || 'recommended' in x)) return 'compare';
    if (objItems.some((x) => 'time' in x || 'date' in x)) return 'timeline';
    if (objItems.some((x) => 'checked' in x || 'priority' in x || 'group' in x)) return 'checklist';
    if (objItems.some((x) => 'max' in x || (typeof x.value === 'number' && !('trend' in x) && !('delta' in x) && 'unit' in x))) return 'progress';
    if (objItems.some((x) => 'value' in x && !('detail' in x))) return 'stats';
    if (objItems.some((x) => 'title' in x && ('detail' in x || 'state' in x || 'status' in x || 'summary' in x))) return 'steps';
    return 'checklist';
  }
  if (typeof block.text === 'string' || typeof block.body === 'string' || typeof block.content === 'string') return 'callout';
  return explicit;
}

function renderBlock(block, ctx, stateKey, depth = 0) {
  if (!block || typeof block !== 'object') return null;
  const kind = inferBlockKind(block);
  if (kind === 'stats' || kind === 'metrics' || kind === 'kpi' || kind === 'kpis') return renderStatsBlock(block);
  if (kind === 'progress' || kind === 'bars') return renderProgressBlock(block);
  if (kind === 'callout' || kind === 'note' || kind === 'banner') return renderCalloutBlock(block);
  if (kind === 'kv' || kind === 'meta' || kind === 'specs') return renderKvBlock(block);
  if (kind === 'compare' || kind === 'comparison' || kind === 'options') return renderCompareBlock(block);
  if (kind === 'matrix' || kind === 'heatmap' || kind === 'table') return renderMatrixBlock(block);
  if (kind === 'steps' || kind === 'stepper') return renderStepsBlock(block);
  if (kind === 'checklist' || kind === 'tasks') return renderChecklistBlock(block, ctx, stateKey);
  if (kind === 'timeline' || kind === 'milestones') return renderTimelineBlock(block);
  if (kind === 'lanes' || kind === 'swimlane' || kind === 'swimlanes') return renderLanesBlock(block);
  if (kind === 'cases' || kind === 'breakdown' || kind === 'enumeration') return renderCasesBlock(block, ctx, stateKey);
  if (kind === 'chart' && block.chart && ctx.createChart) {
    const wrap = el('div', 'sb-block');
    const hd = renderSectionHead(block);
    if (hd) wrap.appendChild(hd);
    wrap.appendChild(ctx.createChart(block.chart));
    return wrap;
  }
  if (kind === 'tabs' && depth < 2) return renderTabsBlock(block, ctx, stateKey, depth);
  return null;
}

const HEAVY_KINDS = new Set([
  'compare', 'comparison', 'options',
  'matrix', 'heatmap', 'table',
  'lanes', 'swimlane', 'swimlanes',
  'checklist', 'tasks',
  'steps', 'stepper',
  'timeline', 'milestones',
  'cases', 'breakdown', 'enumeration',
  'kv', 'meta', 'specs',
  'chart',
]);

const DEFAULT_TAB_LABEL = {
  compare: '方案对比', comparison: '方案对比', options: '方案对比',
  matrix: '维度矩阵', heatmap: '维度矩阵', table: '对照矩阵',
  lanes: '角色泳道', swimlane: '角色泳道', swimlanes: '角色泳道',
  checklist: '自检清单', tasks: '任务清单',
  steps: '实施步骤', stepper: '实施步骤',
  timeline: '时间线', milestones: '里程碑',
  cases: '情况拆解', breakdown: '情况拆解', enumeration: '情况拆解',
  kv: '核心契约', meta: '规格摘要', specs: '规格摘要',
  chart: '数据图表',
};

function shortTabTitle(block, idx) {
  const kind = inferBlockKind(block);
  const raw = typeof block.title === 'string' ? block.title.trim() : '';
  if (!raw) return DEFAULT_TAB_LABEL[kind] || `视角 ${idx + 1}`;
  const compact = raw.replace(/（[^）]*）|\([^)]*\)/g, '').replace(/^[^·]+·\s*/, '').trim();
  if (compact.length >= 2 && compact.length <= 12) return compact;
  return DEFAULT_TAB_LABEL[kind] || `${compact.slice(0, 11)}…`;
}

function estimateBlockHeight(block) {
  const k = inferBlockKind(block);
  if (k === 'compare' || k === 'comparison' || k === 'options') {
    const opts = Array.isArray(block.options) ? block.options : Array.isArray(block.items) ? block.items : [];
    if (opts.length >= 4) return 500;
    let maxItems = 0;
    for (const o of opts) {
      const m = Array.isArray(o?.metrics) ? o.metrics.length : 0;
      const p = Array.isArray(o?.pros) ? o.pros.length : 0;
      const c = Array.isArray(o?.cons) ? o.cons.length : 0;
      if (m + p + c > maxItems) maxItems = m + p + c;
    }
    return 110 + maxItems * 26;
  }
  if (k === 'matrix' || k === 'heatmap' || k === 'table') return 56 + (Array.isArray(block.rows) ? block.rows.length : 3) * 38;
  if (k === 'lanes' || k === 'swimlane' || k === 'swimlanes') return 64 + (Array.isArray(block.actors) ? block.actors.length : 3) * 76;
  if (k === 'checklist' || k === 'tasks') return 64 + (Array.isArray(block.items) ? block.items.length : 4) * 36;
  if (k === 'cases' || k === 'breakdown' || k === 'enumeration') return 96 + (Array.isArray(block.rows) ? block.rows.length : 4) * 42;
  if (k === 'steps' || k === 'stepper' || k === 'timeline' || k === 'milestones') return 48 + (Array.isArray(block.items) ? block.items.length : 4) * 56;
  if (k === 'kv' || k === 'meta' || k === 'specs') return 40 + (Array.isArray(block.items) ? block.items.length : 4) * 32;
  if (k === 'chart') return 260;
  if (k === 'stats' || k === 'metrics' || k === 'kpi' || k === 'kpis') return 86;
  if (k === 'callout' || k === 'note' || k === 'banner') return 84;
  if (k === 'progress' || k === 'bars') return 48 + (Array.isArray(block.items) ? block.items.length : 3) * 36;
  return 100;
}

function autoCompactBlocks(blocks) {
  const hasExplicitTabs = blocks.some((b) => inferBlockKind(b) === 'tabs');
  if (hasExplicitTabs || blocks.length < 2) return blocks;

  const heavyIndices = [];
  let estTotal = 110;
  blocks.forEach((b, idx) => {
    const k = inferBlockKind(b);
    if (HEAVY_KINDS.has(k)) heavyIndices.push(idx);
    estTotal += estimateBlockHeight(b);
  });
  if (heavyIndices.length < 3 && !(heavyIndices.length >= 2 && estTotal > 720)) return blocks;

  // Keep leading stats/progress above the tabs and trailing callout below the tabs,
  // and fold the >= 3 heavy middle sections into crisp interactive pill tabs so inline height stays <= 750px.
  const out = [];
  const tailCallouts = [];
  const tabs = [];
  blocks.forEach((b) => {
    const k = inferBlockKind(b);
    if (tabs.length === 0 && (k === 'stats' || k === 'metrics' || k === 'kpi' || k === 'kpis')) {
      out.push(b);
    } else if (k === 'callout' || k === 'note' || k === 'banner') {
      tailCallouts.push(b);
    } else {
      const label = shortTabTitle(b, tabs.length);
      tabs.push({ label, blocks: [{ ...b, title: '' }] });
    }
  });
  if (tabs.length >= 2) {
    out.push({ kind: 'tabs', tabs });
    for (const c of tailCallouts) out.push(c);
    return out;
  }
  return blocks;
}

export function renderBoardView(spec, ctx) {
  const root = el('div', 'sb-board');
  const rawBlocks = Array.isArray(spec.blocks)
    ? spec.blocks
    : Array.isArray(spec.sections)
      ? spec.sections
      : inferBlockKind(spec)
        ? [spec]
        : [];

  const blocks = autoCompactBlocks(rawBlocks);

  blocks.forEach((b, idx) => {
    const node = renderBlock(b, ctx, `b${idx}`, 0);
    if (node) root.appendChild(node);
  });

  const foot = renderAskFooter(spec.ask, ctx);
  if (foot) root.appendChild(foot);
  return root;
}
