/**
 * Interactive theme-native architecture / system topology diagram (`vizKind: "topo"`).
 * Renders crisp service-boundary zones, clickable module cards/nodes, directional
 * sync/async edges with haloed labels, optional call-chain filter tabs, and a
 * click-to-inspect Module Detail Inspector panel below the diagram.
 */

const VIZ_ICONS = {
  host: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M9 20h6M12 16v4"/>',
  laptop: '<rect x="5" y="5" width="14" height="10" rx="1"/><path d="M3 18.5h18"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 17.5h2"/>',
  server: '<rect x="4" y="3.5" width="16" height="7" rx="1.5"/><rect x="4" y="13.5" width="16" height="7" rx="1.5"/><path d="M7.5 7h.01M7.5 17h.01M11 7h5.5M11 17h5.5"/>',
  db: '<ellipse cx="12" cy="6" rx="7" ry="2.5"/><path d="M5 6v12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5"/>',
  queue: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M8 6v12M13 6v12M17 10l2 2-2 2"/>',
  cache: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  gateway: '<rect x="3.5" y="5" width="17" height="14" rx="1.5"/><path d="M3.5 9.7h17M3.5 14.3h17M9 5v4.7M15 5v4.7M12 9.7v4.6"/>',
  router: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v10M7 12h10"/>',
  firewall: '<rect x="3.5" y="5" width="17" height="14" rx="1.5"/><path d="M3.5 9.7h17M3.5 14.3h17M9 5v4.7M15 5v4.7"/>',
  cloud: '<path d="M7.2 18.5a4.2 4.2 0 0 1-.4-8.38 5.5 5.5 0 0 1 10.7 1.3A3.6 3.6 0 0 1 17.2 18.5Z"/>',
};

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, (c) => (
    c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '"' ? '&quot;' : '&#39;'
  ));
}

function num(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function normTone(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (['ok', 'success', 'green'].includes(s)) return 'ok';
  if (['warn', 'warning', 'amber'].includes(s)) return 'warn';
  if (['risk', 'danger', 'error', 'red'].includes(s)) return 'risk';
  if (['info', 'cyan', 'teal'].includes(s)) return 'info';
  if (['accent', 'primary', 'blue'].includes(s)) return 'accent';
  return '';
}

function normLink(raw) {
  if (Array.isArray(raw)) {
    const a = String(raw[0] ?? '').trim();
    const b = String(raw[1] ?? '').trim();
    if (!a || !b) return null;
    const p2 = raw[2] != null ? String(raw[2]).trim() : '';
    const p3 = raw[3] != null ? String(raw[3]).trim() : '';
    const isStyle = /^(wireless|async|dashed|dotted)$/i.test(p2);
    return {
      from: a,
      to: b,
      label: isStyle ? '' : p2,
      async: isStyle || /^(wireless|async|dashed|dotted)$/i.test(p3),
      chain: '',
    };
  }
  if (raw && typeof raw === 'object') {
    const from = String(raw.from ?? raw.source ?? '').trim();
    const to = String(raw.to ?? raw.target ?? '').trim();
    if (!from || !to) return null;
    return {
      from,
      to,
      label: String(raw.label ?? raw.text ?? '').trim(),
      async: Boolean(raw.async || raw.dashed || /^(wireless|async|dashed)$/i.test(String(raw.style || raw.type || ''))),
      chain: String(raw.chain || raw.group || '').trim(),
      tone: normTone(raw.tone),
    };
  }
  return null;
}

export function isRichTopoSpec(spec) {
  if (!spec || typeof spec !== 'object') return false;
  const nodes = Array.isArray(spec.nodes) ? spec.nodes : [];
  const links = Array.isArray(spec.links) ? spec.links : [];
  const hasNodeDetails = nodes.some((n) => n && (n.detail || n.responsibilities || n.tech || n.flows || n.role || n.metrics));
  const hasRichLinks = links.some((l) => (l && !Array.isArray(l)) || (Array.isArray(l) && l.length >= 3 && l[2] !== 'wireless'));
  const hasChains = Array.isArray(spec.chains) && spec.chains.length > 0;
  return hasNodeDetails || hasRichLinks || hasChains;
}

export function renderInteractiveTopoView(spec, ctx) {
  const rawNodes = Array.isArray(spec.nodes) ? spec.nodes.filter((n) => n && n.id != null) : [];
  const nodes = rawNodes.map((n) => ({
    id: String(n.id),
    x: num(n.x, 80),
    y: num(n.y, 80),
    icon: String(n.icon || 'server').toLowerCase(),
    label: String(n.label ?? n.name ?? n.id),
    sub: String(n.sub ?? n.subtitle ?? ''),
    zone: String(n.zone ?? n.boundary ?? ''),
    tone: normTone(n.tone || (spec.marks && spec.marks[String(n.id)])),
    role: String(n.role ?? n.detail ?? ''),
    responsibilities: Array.isArray(n.responsibilities) ? n.responsibilities.map(String) : [],
    tech: Array.isArray(n.tech) ? n.tech.map(String) : (typeof n.tech === 'string' && n.tech ? [n.tech] : []),
    flows: String(n.flows ?? ''),
    metrics: Array.isArray(n.metrics) ? n.metrics : [],
  }));

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const links = (Array.isArray(spec.links) ? spec.links : []).map(normLink).filter((l) => l && nodeMap.has(l.from) && nodeMap.has(l.to));
  const zones = (Array.isArray(spec.zones) ? spec.zones : []).filter((z) => z && typeof z === 'object');
  const chains = (Array.isArray(spec.chains) ? spec.chains : []).filter((c) => c && typeof c === 'object' && c.label);

  // Auto-spread coordinates cleanly if nodes are tightly packed
  const NODE_W = 132;
  const NODE_H = 54;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const n of nodes) {
    minX = Math.min(minX, n.x - NODE_W / 2);
    minY = Math.min(minY, n.y - NODE_H / 2);
    maxX = Math.max(maxX, n.x + NODE_W / 2);
    maxY = Math.max(maxY, n.y + NODE_H / 2);
  }
  for (const z of zones) {
    const zx = num(z.x), zy = num(z.y), zw = num(z.w), zh = num(z.h);
    minX = Math.min(minX, zx);
    minY = Math.min(minY, zy);
    maxX = Math.max(maxX, zx + zw);
    maxY = Math.max(maxY, zy + zh);
  }
  if (!Number.isFinite(minX)) { minX = 0; minY = 0; maxX = 640; maxY = 260; }
  const pad = 20;
  const vbX = Math.floor(minX - pad);
  const vbY = Math.floor(minY - pad);
  const vbW = Math.max(360, Math.ceil(maxX - minX + pad * 2));
  const vbH = Math.max(180, Math.ceil(maxY - minY + pad * 2));

  let selectedId = ctx.state.get('topo:selected') || (nodes.find((n) => n.role || n.responsibilities.length || n.tech.length)?.id ?? nodes[0]?.id ?? '');
  let activeChain = ctx.state.get('topo:chain') || 'all';

  const root = el('div', 'st-wrap');

  function paint() {
    root.innerHTML = '';

    // Top bar: chain tabs (if provided) + clean legend
    const bar = el('div', 'st-bar');
    if (chains.length) {
      const tabs = el('div', 'sa-tabs');
      const allBtn = el('button', `sa-tab${activeChain === 'all' ? ' is-active' : ''}`, '全部架构');
      allBtn.type = 'button';
      allBtn.addEventListener('click', () => {
        activeChain = 'all';
        ctx.state.set('topo:chain', 'all');
        paint();
        ctx.onResize();
      });
      tabs.appendChild(allBtn);
      for (const ch of chains) {
        const cid = String(ch.id ?? ch.label);
        const btn = el('button', `sa-tab${activeChain === cid ? ' is-active' : ''}`, String(ch.label));
        btn.type = 'button';
        btn.addEventListener('click', () => {
          activeChain = cid;
          ctx.state.set('topo:chain', cid);
          paint();
          ctx.onResize();
        });
        tabs.appendChild(btn);
      }
      bar.appendChild(tabs);
    } else {
      bar.appendChild(el('span', 'st-tip', '点击任意模块节点查看职责与实现细节'));
    }
    const leg = el('div', 'st-legend');
    leg.innerHTML = '<span><i class="st-leg-sync"></i>同步调用</span><span><i class="st-leg-async"></i>异步/消息</span><span><i class="st-leg-zone"></i>服务边界</span>';
    bar.appendChild(leg);
    root.appendChild(bar);

    const activeChainObj = activeChain === 'all' ? null : chains.find((c) => String(c.id ?? c.label) === activeChain);
    const chainNodeSet = activeChainObj && Array.isArray(activeChainObj.nodes) ? new Set(activeChainObj.nodes.map(String)) : null;

    // Build SVG
    const svgBox = el('div', 'st-canvas');
    let body = `<defs>
      <marker id="st-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1.5 L 9 5 L 0 8.5 z" class="st-arr-fill"/>
      </marker>
      <marker id="st-arr-hot" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1.5 L 9 5 L 0 8.5 z" class="st-arr-hot"/>
      </marker>
    </defs>`;

    // Zones
    for (const z of zones) {
      const zx = num(z.x), zy = num(z.y), zw = num(z.w), zh = num(z.h);
      const tAttr = z.tone ? ` data-t="${normTone(z.tone)}"` : '';
      body += `<rect class="st-zone"${tAttr} x="${zx}" y="${zy}" width="${zw}" height="${zh}" rx="12"/>`;
      if (z.label) {
        body += `<text class="st-zone-lbl"${tAttr} x="${zx + 10}" y="${zy + 15}">${esc(z.label)}</text>`;
      }
    }

    // Links (clip to card borders so arrows never hide under boxes)
    const pairCount = new Map();
    for (const l of links) {
      const k = l.from < l.to ? `${l.from}|${l.to}` : `${l.to}|${l.from}`;
      pairCount.set(k, (pairCount.get(k) || 0) + 1);
    }
    const pairSeen = new Map();

    for (const l of links) {
      const a = nodeMap.get(l.from);
      const b = nodeMap.get(l.to);
      const inChain = !chainNodeSet || (chainNodeSet.has(l.from) && chainNodeSet.has(l.to));
      const touchesSelected = l.from === selectedId || l.to === selectedId;
      const hot = touchesSelected && inChain;

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      // Box border intersection approximation
      const cut = (x, y, ux, uy) => {
        const hw = NODE_W / 2 + 4;
        const hh = NODE_H / 2 + 4;
        const tx = Math.abs(ux) > 1e-6 ? hw / Math.abs(ux) : 1e9;
        const ty = Math.abs(uy) > 1e-6 ? hh / Math.abs(uy) : 1e9;
        const t = Math.min(tx, ty);
        return [x + ux * t, y + uy * t];
      };
      const ux = dx / len;
      const uy = dy / len;
      const [x1, y1] = cut(a.x, a.y, ux, uy);
      const [x2, y2] = cut(b.x, b.y, -ux, -uy);

      const pk = l.from < l.to ? `${l.from}|${l.to}` : `${l.to}|${l.from}`;
      const totalPair = pairCount.get(pk) || 1;
      const idxPair = pairSeen.get(pk) || 0;
      pairSeen.set(pk, idxPair + 1);
      const curveOffset = totalPair > 1 ? (idxPair === 0 ? -18 : 18) : 0;

      const mx = (x1 + x2) / 2 - uy * curveOffset;
      const my = (y1 + y2) / 2 + ux * curveOffset;
      const pathD = curveOffset
        ? `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`
        : `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;

      const cls = `st-edge${l.async ? ' is-async' : ''}${hot ? ' is-hot' : ''}${!inChain ? ' is-dim' : ''}`;
      body += `<path class="${cls}" d="${pathD}" marker-end="url(#${hot ? 'st-arr-hot' : 'st-arr'})"/>`;

      if (l.label) {
        const lx = curveOffset ? (x1 + 2 * mx + x2) / 4 : (x1 + x2) / 2;
        const ly = curveOffset ? (y1 + 2 * my + y2) / 4 : (y1 + y2) / 2;
        const estW = Math.min(110, Math.max(36, l.label.length * 7.5 + 12));
        body += `<g class="st-edge-lbl-g${hot ? ' is-hot' : ''}${!inChain ? ' is-dim' : ''}">` +
          `<rect class="st-edge-pill" x="${(lx - estW / 2).toFixed(1)}" y="${(ly - 9).toFixed(1)}" width="${estW.toFixed(1)}" height="18" rx="9"/>` +
          `<text class="st-edge-lbl" x="${lx.toFixed(1)}" y="${(ly + 3.5).toFixed(1)}" text-anchor="middle">${esc(l.label)}</text></g>`;
      }
    }

    // Clickable Nodes
    for (const n of nodes) {
      const isSel = n.id === selectedId;
      const inChain = !chainNodeSet || chainNodeSet.has(n.id);
      const ico = VIZ_ICONS[n.icon] || VIZ_ICONS.server;
      const x = n.x - NODE_W / 2;
      const y = n.y - NODE_H / 2;
      const tAttr = n.tone ? ` data-t="${n.tone}"` : '';
      const cls = `st-node${isSel ? ' is-sel' : ''}${!inChain ? ' is-dim' : ''}`;
      body += `<g class="${cls}"${tAttr} data-topo-node="${esc(n.id)}" role="button" tabindex="0">` +
        `<rect class="st-node-bg" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${NODE_W}" height="${NODE_H}" rx="10"/>` +
        `<svg class="st-node-ico" x="${(x + 9).toFixed(1)}" y="${(y + 15).toFixed(1)}" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ico}</svg>` +
        `<text class="st-node-title" x="${(x + 35).toFixed(1)}" y="${(y + (n.sub ? 24 : 31)).toFixed(1)}">${esc(n.label.slice(0, 12))}</text>` +
        (n.sub ? `<text class="st-node-sub" x="${(x + 35).toFixed(1)}" y="${(y + 40).toFixed(1)}">${esc(n.sub.slice(0, 16))}</text>` : '') +
        `</g>`;
    }

    svgBox.innerHTML = `<svg class="st-svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" role="img" aria-label="系统架构拓扑图">${body}</svg>`;
    svgBox.addEventListener('click', (ev) => {
      const target = ev.target?.closest?.('[data-topo-node]');
      if (!target) return;
      const nid = target.getAttribute('data-topo-node');
      if (nid && nodeMap.has(nid)) {
        selectedId = nid;
        ctx.state.set('topo:selected', nid);
        paint();
        ctx.onResize();
      }
    });
    root.appendChild(svgBox);

    // Module Inspector Card
    const cur = nodeMap.get(selectedId);
    if (cur) {
      const panel = el('div', 'st-detail');
      const head = el('div', 'st-detail-hd');
      const hLeft = el('div', 'st-detail-hl');
      hLeft.appendChild(el('strong', 'st-detail-title', cur.label));
      if (cur.zone) hLeft.appendChild(el('span', 'sb-badge is-accent', cur.zone));
      if (cur.sub) hLeft.appendChild(el('span', 'st-detail-sub', cur.sub));
      head.appendChild(hLeft);
      if (cur.flows) head.appendChild(el('span', 'st-detail-flow', cur.flows));
      panel.appendChild(head);

      const cols = el('div', 'st-detail-grid');
      if (cur.role || cur.responsibilities.length) {
        const box = el('div', 'st-detail-box');
        box.appendChild(el('div', 'st-detail-lbl', '核心职责'));
        if (cur.role) box.appendChild(el('p', 'st-detail-p', cur.role));
        if (cur.responsibilities.length) {
          const ul = el('ul', 'st-detail-ul');
          for (const item of cur.responsibilities.slice(0, 5)) ul.appendChild(el('li', '', item));
          box.appendChild(ul);
        }
        cols.appendChild(box);
      }
      if (cur.tech.length || cur.metrics.length) {
        const box = el('div', 'st-detail-box');
        box.appendChild(el('div', 'st-detail-lbl', '实现细节与关键指标'));
        if (cur.tech.length) {
          const ul = el('ul', 'st-detail-ul');
          for (const item of cur.tech.slice(0, 5)) ul.appendChild(el('li', '', item));
          box.appendChild(ul);
        }
        if (cur.metrics.length) {
          const ms = el('div', 'st-detail-metrics');
          for (const m of cur.metrics.slice(0, 4)) {
            if (!m || typeof m !== 'object') continue;
            const pill = el('span', 'st-m-pill');
            pill.appendChild(el('span', '', `${m.label}:`));
            pill.appendChild(el('b', '', String(m.value)));
            ms.appendChild(pill);
          }
          box.appendChild(ms);
        }
        cols.appendChild(box);
      }
      if (!cols.childNodes.length) {
        // Fallback: list connected inbound/outbound edges cleanly
        const inc = links.filter((l) => l.to === cur.id).map((l) => `${nodeMap.get(l.from)?.label}${l.label ? `(${l.label})` : ''}`);
        const out = links.filter((l) => l.from === cur.id).map((l) => `${nodeMap.get(l.to)?.label}${l.label ? `(${l.label})` : ''}`);
        const box = el('div', 'st-detail-box');
        box.appendChild(el('div', 'st-detail-lbl', '上下游连接'));
        box.appendChild(el('p', 'st-detail-p', `上游：${inc.length ? inc.join('、') : '入口'} ｜ 下游：${out.length ? out.join('、') : '终端'}`));
        cols.appendChild(box);
      }
      panel.appendChild(cols);
      root.appendChild(panel);
    }
  }

  paint();
  return root;
}
