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

const CJK_RE = /[\u1100-\u115f\u2e80-\u9fff\uac00-\ud7a3\uf900-\ufaff\ufe10-\ufe6f\uff00-\uff60\uffe0-\uffe6]/;
const WIDE_ASCII_RE = /[WM@%#&]/;
const NARROW_ASCII_RE = /[ilI1.,:;/\-|!'"`()[\]\s]/;

function charAdvance(ch, fontSize) {
  if (CJK_RE.test(ch)) return fontSize * 1.02;
  if (WIDE_ASCII_RE.test(ch)) return fontSize * 0.8;
  if (NARROW_ASCII_RE.test(ch)) return fontSize * 0.36;
  return fontSize * 0.62;
}

function measureTextWidth(str, fontSize) {
  let w = 0;
  for (const ch of String(str || '')) w += charAdvance(ch, fontSize);
  return w;
}

function fitText(str, maxPx, fontSize) {
  const text = String(str || '');
  if (!text) return '';
  if (measureTextWidth(text, fontSize) <= maxPx) return text;
  const ellW = fontSize * 0.85;
  let w = 0;
  let out = '';
  for (const ch of text) {
    const cw = charAdvance(ch, fontSize);
    if (w + cw + ellW > maxPx) break;
    out += ch;
    w += cw;
  }
  return out ? `${out}…` : text.slice(0, 1);
}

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

const NUM_TOKEN_RE = /^-?\d+(?:\.\d+)?$/;
const ARROW_LINK_RE = /^\s*(.+?)\s*(-\.->|-->|==>|=>|->|⇢|~>|→|➜|➔|⇒|➡|<->|↔)\s*([^:：|()]+?)(?:\s*(?:[:：|]\s*(.*)|\(([^)]*)\)))?\s*$/;
const ASYNC_ARROW_RE = /^(?:-\.->|-->|⇢|~>)$/;
const STYLE_WORD_RE = /^(wireless|async|dashed|dotted)$/i;
const ID_LABEL_RE = /^([a-zA-Z0-9_-]+)\s*[:：]\s*(.+)$/;
const CHAIN_SPLIT_RE = /-\.->|-->|==>|=>|->|~>|↔|<->|[\s→➜➔⇒➡⇢,、;/|]+/;

function normNode(raw, marks) {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const parts = trimmed.split('|').map((s) => s.trim());
    if (!parts.some(Boolean)) return null;
    let id = '';
    let label = '';
    let sub = '';
    let x = 80;
    let y = 80;
    let icon = 'server';
    let tone = '';
    let zone = '';
    let role = '';

    if (parts.length === 1) {
      const m = parts[0].match(ID_LABEL_RE);
      if (m) {
        id = m[1].trim();
        label = m[2].trim();
      } else {
        id = parts[0];
        label = parts[0];
      }
    } else if (parts.length === 2) {
      id = parts[0];
      label = parts[1] || parts[0];
    } else {
      id = parts[0];
      label = parts[1] || parts[0];
      const rest = parts.slice(2);
      let numIdx = -1;
      for (let i = 0; i < rest.length - 1; i++) {
        if (NUM_TOKEN_RE.test(rest[i]) && NUM_TOKEN_RE.test(rest[i + 1])) {
          numIdx = i;
          break;
        }
      }
      let extra;
      if (numIdx >= 0) {
        x = Number(rest[numIdx]);
        y = Number(rest[numIdx + 1]);
        sub = rest.slice(0, numIdx).filter(Boolean).join(' · ');
        extra = rest.slice(numIdx + 2).filter(Boolean);
      } else {
        sub = rest[0] || '';
        extra = rest.slice(1).filter(Boolean);
      }
      for (const tok of extra) {
        const lower = tok.toLowerCase();
        const maybeTone = normTone(lower);
        if (!tone && maybeTone) {
          tone = maybeTone;
        } else if (icon === 'server' && Object.prototype.hasOwnProperty.call(VIZ_ICONS, lower)) {
          icon = lower;
        } else if (!zone) {
          zone = tok;
        } else if (!role) {
          role = tok;
        }
      }
    }
    if (!id) return null;
    if (!tone && marks && marks[id]) tone = normTone(marks[id]);
    return {
      id,
      x: num(x, 80),
      y: num(y, 80),
      w: 140,
      h: 56,
      icon,
      label: label || id,
      sub,
      zone,
      tone,
      role,
      responsibilities: [],
      tech: [],
      flows: '',
      metrics: [],
    };
  }
  if (Array.isArray(raw)) {
    const joined = raw.map((v) => (v == null ? '' : String(v).trim())).join('|');
    return normNode(joined, marks);
  }
  if (raw && typeof raw === 'object') {
    const rawId = raw.id ?? raw.key ?? raw.name ?? raw.label;
    if (rawId == null || String(rawId).trim() === '') return null;
    const id = String(rawId).trim();
    return {
      id,
      x: num(raw.x, 80),
      y: num(raw.y, 80),
      w: 140,
      h: 56,
      icon: String(raw.icon || 'server').toLowerCase(),
      label: String(raw.label ?? raw.name ?? raw.title ?? id),
      sub: String(raw.sub ?? raw.subtitle ?? raw.desc ?? ''),
      zone: String(raw.zone ?? raw.boundary ?? raw.layer ?? raw.group ?? ''),
      tone: normTone(raw.tone || (marks && marks[id])),
      role: String(raw.role ?? raw.detail ?? raw.description ?? ''),
      responsibilities: Array.isArray(raw.responsibilities) ? raw.responsibilities.map(String) : [],
      tech: Array.isArray(raw.tech) ? raw.tech.map(String) : (typeof raw.tech === 'string' && raw.tech ? [raw.tech] : []),
      flows: String(raw.flows ?? ''),
      metrics: Array.isArray(raw.metrics) ? raw.metrics : [],
    };
  }
  return null;
}

function normLink(raw) {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const m = trimmed.match(ARROW_LINK_RE);
    if (m) {
      const from = m[1].trim();
      const arrow = m[2];
      const to = m[3].trim();
      if (!from || !to) return null;
      const rawLabel = (m[4] ?? m[5] ?? '').trim();
      const labelIsStyle = STYLE_WORD_RE.test(rawLabel);
      return {
        from,
        to,
        label: labelIsStyle ? '' : rawLabel,
        async: ASYNC_ARROW_RE.test(arrow) || labelIsStyle,
        chain: '',
      };
    }
    if (trimmed.includes('|')) {
      return normLink(trimmed.split('|').map((s) => s.trim()));
    }
    return null;
  }
  if (Array.isArray(raw)) {
    const a = String(raw[0] ?? '').trim();
    const b = String(raw[1] ?? '').trim();
    if (!a || !b) return null;
    const p2 = raw[2] != null ? String(raw[2]).trim() : '';
    const p3 = raw[3] != null ? String(raw[3]).trim() : '';
    const isStyle = STYLE_WORD_RE.test(p2);
    return {
      from: a,
      to: b,
      label: isStyle ? '' : p2,
      async: isStyle || STYLE_WORD_RE.test(p3),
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

function normZone(raw) {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const parts = trimmed.split('|').map((s) => s.trim());
    if (!parts.some(Boolean)) return null;
    if (parts.length === 1) {
      const m = parts[0].match(ID_LABEL_RE);
      if (m) return { id: m[1].trim(), label: m[2].trim(), x: 0, y: 0, w: 0, h: 0, tone: '' };
      return { id: '', label: parts[0], x: 0, y: 0, w: 0, h: 0, tone: '' };
    }
    const id = parts[0];
    const label = parts[1] || parts[0];
    let x = 0, y = 0, w = 0, h = 0, tone = '';
    if (parts.length >= 3) {
      const rest = parts.slice(2);
      let numIdx = -1;
      for (let i = 0; i <= rest.length - 4; i++) {
        if (NUM_TOKEN_RE.test(rest[i]) && NUM_TOKEN_RE.test(rest[i + 1]) && NUM_TOKEN_RE.test(rest[i + 2]) && NUM_TOKEN_RE.test(rest[i + 3])) {
          numIdx = i;
          break;
        }
      }
      let extra = rest;
      if (numIdx >= 0) {
        x = Number(rest[numIdx]);
        y = Number(rest[numIdx + 1]);
        w = Math.max(0, Number(rest[numIdx + 2]));
        h = Math.max(0, Number(rest[numIdx + 3]));
        extra = [...rest.slice(0, numIdx), ...rest.slice(numIdx + 4)];
      }
      for (const tok of extra) {
        const maybeTone = normTone(tok);
        if (!tone && maybeTone) tone = maybeTone;
      }
    }
    return { id, label, x, y, w, h, tone };
  }
  if (raw && typeof raw === 'object') {
    return {
      id: String(raw.id ?? raw.key ?? '').trim(),
      label: String(raw.label ?? raw.name ?? raw.title ?? '').trim(),
      x: num(raw.x),
      y: num(raw.y),
      w: Math.max(0, num(raw.w)),
      h: Math.max(0, num(raw.h)),
      tone: normTone(raw.tone),
    };
  }
  return null;
}

function normChain(raw, nodeMap) {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const m = trimmed.match(/^([^:：|]+?)\s*[:：|]\s*(.+)$/);
    if (!m) return null;
    const label = m[1].trim();
    let tokens = m[2].split(CHAIN_SPLIT_RE).map((s) => s.trim()).filter(Boolean);
    if (nodeMap && nodeMap.size > 0) {
      const matched = tokens.filter((t) => nodeMap.has(t));
      if (matched.length > 0) tokens = matched;
    }
    if (!label || !tokens.length) return null;
    return { id: label, label, nodes: tokens };
  }
  if (raw && typeof raw === 'object') {
    const label = String(raw.label ?? raw.name ?? raw.title ?? '').trim();
    const id = String(raw.id ?? label).trim();
    const rawNodes = raw.nodes ?? raw.path ?? raw.steps;
    let tokens = [];
    if (Array.isArray(rawNodes)) {
      tokens = rawNodes.map((v) => String(v ?? '').trim()).filter(Boolean);
    } else if (typeof rawNodes === 'string') {
      tokens = rawNodes.split(CHAIN_SPLIT_RE).map((s) => s.trim()).filter(Boolean);
    }
    if (nodeMap && nodeMap.size > 0) {
      const matched = tokens.filter((t) => nodeMap.has(t));
      if (matched.length > 0) tokens = matched;
    }
    if (!label || !tokens.length) return null;
    return { id: id || label, label, nodes: tokens };
  }
  return null;
}

export function normalizeTopoSpec(spec) {
  const s = spec && typeof spec === 'object' ? spec : {};
  const marks = s.marks && typeof s.marks === 'object' ? s.marks : null;
  const nodes = (Array.isArray(s.nodes) ? s.nodes : []).map((n) => normNode(n, marks)).filter(Boolean);
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const links = (Array.isArray(s.links) ? s.links : []).map(normLink).filter((l) => l && nodeMap.has(l.from) && nodeMap.has(l.to));
  const zones = (Array.isArray(s.zones) ? s.zones : []).map(normZone).filter(Boolean);
  const chains = (Array.isArray(s.chains) ? s.chains : []).map((c) => normChain(c, nodeMap)).filter(Boolean);
  return { nodes, links, zones, chains };
}

function layoutTopology(nodes, zones) {
  const NODE_H = 56;
  const MIN_W = 140;
  const MAX_W = 204;
  const GAP_X = 56;
  const GAP_Y = 52;
  const MIN_COLLIDE_X = 36;
  const MIN_COLLIDE_Y = 34;

  for (const n of nodes) {
    const titleW = measureTextWidth(n.label, 11.5);
    const subW = n.sub ? measureTextWidth(n.sub, 9.8) : 0;
    const textW = Math.max(titleW, subW);
    n.w = Math.max(MIN_W, Math.min(MAX_W, Math.ceil(36 + textW + 14)));
    n.h = NODE_H;
  }

  const normZones = zones.map((z) => ({
    raw: z,
    id: String(z.id ?? '').trim(),
    x: num(z.x),
    y: num(z.y),
    w: Math.max(0, num(z.w)),
    h: Math.max(0, num(z.h)),
    label: String(z.label ?? ''),
    tone: normTone(z.tone),
    members: new Set(),
  }));

  // Track which nodes originally belonged to each zone (by id, explicit zone name, or containment)
  for (const z of normZones) {
    const zId = z.id.toLowerCase();
    const zLbl = z.label.trim().toLowerCase();
    for (const n of nodes) {
      const nZone = n.zone.trim().toLowerCase();
      const byId = Boolean(zId && nZone && nZone === zId);
      const byName = Boolean(zLbl && nZone && (nZone === zLbl || zLbl.includes(nZone) || nZone.includes(zLbl)));
      const byGeom = z.w > 0 && z.h > 0 && n.x >= z.x && n.x <= z.x + z.w && n.y >= z.y && n.y <= z.y + z.h;
      if (byId || byName || byGeom) z.members.add(n);
    }
  }

  if (nodes.length > 1) {
    let minNX = Infinity, maxNX = -Infinity, minNY = Infinity, maxNY = -Infinity;
    for (const n of nodes) {
      minNX = Math.min(minNX, n.x);
      maxNX = Math.max(maxNX, n.x);
      minNY = Math.min(minNY, n.y);
      maxNY = Math.max(maxNY, n.y);
    }
    const spanX = maxNX - minNX;
    const spanY = maxNY - minNY;

    if (spanX < 1 && spanY < 1) {
      // All nodes collapsed to same point or missing coordinates: lay out in a clean grid
      const cols = Math.min(4, Math.max(2, Math.ceil(Math.sqrt(nodes.length))));
      const cellW = Math.max(...nodes.map((n) => n.w)) + GAP_X;
      const cellH = NODE_H + GAP_Y;
      nodes.forEach((n, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        n.x = 100 + col * cellW;
        n.y = 80 + row * cellH;
      });
    } else {
      // Compute anisotropic expansion factors when coordinates are tightly packed (e.g. 0..100 or small px)
      let scaleX = 1;
      let scaleY = 1;
      const MAX_SCALE = 24;

      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const dx = Math.abs(b.x - a.x);
          const dy = Math.abs(b.y - a.y);
          const reqX = (a.w + b.w) / 2 + GAP_X;
          const reqY = (a.h + b.h) / 2 + GAP_Y;

          if (dx >= reqX || dy >= reqY) continue;
          if (dx < 1e-3 && dy < 1e-3) continue;

          const rx = spanX > 1e-3 ? dx / spanX : 0;
          const ry = spanY > 1e-3 ? dy / spanY : 0;

          if (dx > 1e-3 && (dy < 1e-3 || rx >= ry)) {
            const need = reqX / dx;
            if (need <= MAX_SCALE) scaleX = Math.max(scaleX, need);
          } else if (dy > 1e-3) {
            const need = reqY / dy;
            if (need <= MAX_SCALE) scaleY = Math.max(scaleY, need);
          }
        }
      }

      if (scaleX > 1.01 || scaleY > 1.01) {
        let originX = minNX;
        let originY = minNY;
        for (const z of normZones) {
          if (z.w > 0 && z.h > 0) {
            originX = Math.min(originX, z.x);
            originY = Math.min(originY, z.y);
          }
        }
        for (const n of nodes) {
          n.x = originX + (n.x - originX) * scaleX;
          n.y = originY + (n.y - originY) * scaleY;
        }
        for (const z of normZones) {
          z.x = originX + (z.x - originX) * scaleX;
          z.y = originY + (z.y - originY) * scaleY;
          z.w *= scaleX;
          z.h *= scaleY;
        }
      }

      // Iterative AABB collision separation to guarantee zero residual overlap
      for (let iter = 0; iter < 36; iter++) {
        let moved = false;
        for (let i = 0; i < nodes.length; i++) {
          for (let j = i + 1; j < nodes.length; j++) {
            const a = nodes[i];
            const b = nodes[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const minDx = (a.w + b.w) / 2 + MIN_COLLIDE_X;
            const minDy = (a.h + b.h) / 2 + MIN_COLLIDE_Y;
            const ovX = minDx - Math.abs(dx);
            const ovY = minDy - Math.abs(dy);
            if (ovX > 0.5 && ovY > 0.5) {
              moved = true;
              if (ovX <= ovY) {
                const dir = dx === 0 ? (i < j ? 1 : -1) : Math.sign(dx);
                const push = ovX / 2 + 0.5;
                a.x -= dir * push;
                b.x += dir * push;
              } else {
                const dir = dy === 0 ? (i < j ? 1 : -1) : Math.sign(dy);
                const push = ovY / 2 + 0.5;
                a.y -= dir * push;
                b.y += dir * push;
              }
            }
          }
        }
        if (!moved) break;
      }
    }
  }

  // Ensure zones cleanly wrap their member nodes with label headroom
  for (const z of normZones) {
    if (z.members.size > 0) {
      let zMinX = Infinity, zMinY = Infinity, zMaxX = -Infinity, zMaxY = -Infinity;
      for (const n of z.members) {
        zMinX = Math.min(zMinX, n.x - n.w / 2);
        zMinY = Math.min(zMinY, n.y - n.h / 2);
        zMaxX = Math.max(zMaxX, n.x + n.w / 2);
        zMaxY = Math.max(zMaxY, n.y + n.h / 2);
      }
      const padX = 18;
      const padTop = z.label ? 30 : 18;
      const padBottom = 18;
      const bx = zMinX - padX;
      const by = zMinY - padTop;
      const bx2 = zMaxX + padX;
      const by2 = zMaxY + padBottom;
      if (z.w <= 0 || z.h <= 0) {
        z.x = bx;
        z.y = by;
        z.w = bx2 - bx;
        z.h = by2 - by;
      } else {
        const nx = Math.min(z.x, bx);
        const ny = Math.min(z.y, by);
        const nx2 = Math.max(z.x + z.w, bx2);
        const ny2 = Math.max(z.y + z.h, by2);
        z.x = nx;
        z.y = ny;
        z.w = nx2 - nx;
        z.h = ny2 - ny;
      }
    }
  }

  return normZones;
}

export function isRichTopoSpec(spec) {
  if (!spec || typeof spec !== 'object') return false;
  const nodes = Array.isArray(spec.nodes) ? spec.nodes : [];
  const links = Array.isArray(spec.links) ? spec.links : [];
  const zones = Array.isArray(spec.zones) ? spec.zones : [];
  const chains = Array.isArray(spec.chains) ? spec.chains : [];
  const hasStringShorthand =
    nodes.some((n) => typeof n === 'string' && n.trim()) ||
    links.some((l) => typeof l === 'string' && l.trim()) ||
    zones.some((z) => typeof z === 'string' && z.trim()) ||
    chains.some((c) => typeof c === 'string' && c.trim());
  if ((spec.at != null || spec.via != null || (Array.isArray(spec.steps) && spec.steps.length > 0)) && !hasStringShorthand) {
    return false;
  }
  const hasNodeDetails = nodes.some((n) => (typeof n === 'string' && n.trim()) || (n && (n.detail || n.responsibilities || n.tech || n.flows || n.role || n.metrics || n.zone)));
  const hasRichLinks = links.some((l) => (l && !Array.isArray(l)) || (Array.isArray(l) && l.length >= 3 && l[2] !== 'wireless'));
  const hasRichZones = zones.some((z) => (typeof z === 'string' && z.trim()) || (z && typeof z === 'object' && !(num(z.w) > 0 && num(z.h) > 0)));
  const hasChains = chains.length > 0;
  return hasNodeDetails || hasRichLinks || hasRichZones || hasChains;
}

export function renderInteractiveTopoView(spec, ctx) {
  const { nodes, links, zones: rawZones, chains } = normalizeTopoSpec(spec);
  const root = el('div', 'st-wrap');
  if (nodes.length === 0) {
    root.appendChild(el('div', 'st-empty', '暂无可渲染的拓扑节点，请检查 nodes 数据格式'));
    return root;
  }

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const zoneLabelById = new Map();
  for (const z of rawZones) {
    if (z.id && z.label) zoneLabelById.set(z.id.toLowerCase(), z.label);
  }

  const zones = layoutTopology(nodes, rawZones);

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const n of nodes) {
    minX = Math.min(minX, n.x - n.w / 2);
    minY = Math.min(minY, n.y - n.h / 2);
    maxX = Math.max(maxX, n.x + n.w / 2);
    maxY = Math.max(maxY, n.y + n.h / 2);
  }
  for (const z of zones) {
    if (z.w > 0 && z.h > 0) {
      minX = Math.min(minX, z.x);
      minY = Math.min(minY, z.y);
      maxX = Math.max(maxX, z.x + z.w);
      maxY = Math.max(maxY, z.y + z.h);
    }
  }
  if (!Number.isFinite(minX)) { minX = 0; minY = 0; maxX = 640; maxY = 260; }
  const pad = 24;
  const vbX = Math.floor(minX - pad);
  const vbY = Math.floor(minY - pad);
  const vbW = Math.max(360, Math.ceil(maxX - minX + pad * 2));
  const vbH = Math.max(180, Math.ceil(maxY - minY + pad * 2));

  let selectedId = ctx.state.get('topo:selected') || (nodes.find((n) => n.role || n.responsibilities.length || n.tech.length)?.id ?? nodes[0]?.id ?? '');
  let activeChain = ctx.state.get('topo:chain') || 'all';
  const uid = `st-${Math.random().toString(36).slice(2, 8)}`;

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
    let clipDefs = '';
    nodes.forEach((n, idx) => {
      const x = n.x - n.w / 2;
      const y = n.y - n.h / 2;
      clipDefs += `<clipPath id="${uid}-c${idx}"><rect x="${(x + 34).toFixed(1)}" y="${(y + 4).toFixed(1)}" width="${Math.max(20, n.w - 42).toFixed(1)}" height="${(n.h - 8).toFixed(1)}"/></clipPath>`;
    });

    let body = `<defs>
      <marker id="${uid}-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1.5 L 9 5 L 0 8.5 z" class="st-arr-fill"/>
      </marker>
      <marker id="${uid}-arr-hot" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1.5 L 9 5 L 0 8.5 z" class="st-arr-hot"/>
      </marker>
      ${clipDefs}
    </defs>`;

    // Zones
    for (const z of zones) {
      if (z.w <= 0 || z.h <= 0) continue;
      const tAttr = z.tone ? ` data-t="${z.tone}"` : '';
      body += `<rect class="st-zone"${tAttr} x="${z.x.toFixed(1)}" y="${z.y.toFixed(1)}" width="${z.w.toFixed(1)}" height="${z.h.toFixed(1)}" rx="12"/>`;
      if (z.label) {
        body += `<text class="st-zone-lbl"${tAttr} x="${(z.x + 12).toFixed(1)}" y="${(z.y + 17).toFixed(1)}">${esc(z.label)}</text>`;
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
      const cut = (node, ux, uy) => {
        const hw = node.w / 2 + 4;
        const hh = node.h / 2 + 4;
        const tx = Math.abs(ux) > 1e-6 ? hw / Math.abs(ux) : 1e9;
        const ty = Math.abs(uy) > 1e-6 ? hh / Math.abs(uy) : 1e9;
        const t = Math.min(tx, ty);
        return [node.x + ux * t, node.y + uy * t];
      };
      const ux = dx / len;
      const uy = dy / len;
      const [x1, y1] = cut(a, ux, uy);
      const [x2, y2] = cut(b, -ux, -uy);

      const pk = l.from < l.to ? `${l.from}|${l.to}` : `${l.to}|${l.from}`;
      const totalPair = pairCount.get(pk) || 1;
      const idxPair = pairSeen.get(pk) || 0;
      pairSeen.set(pk, idxPair + 1);
      const curveOffset = totalPair > 1 ? (idxPair === 0 ? -20 : 20) : 0;

      const mx = (x1 + x2) / 2 - uy * curveOffset;
      const my = (y1 + y2) / 2 + ux * curveOffset;
      const pathD = curveOffset
        ? `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`
        : `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;

      const cls = `st-edge${l.async ? ' is-async' : ''}${hot ? ' is-hot' : ''}${!inChain ? ' is-dim' : ''}`;
      body += `<path class="${cls}" d="${pathD}" marker-end="url(#${uid}-${hot ? 'arr-hot' : 'arr'})"/>`;

      if (l.label) {
        const lx = curveOffset ? (x1 + 2 * mx + x2) / 4 : (x1 + x2) / 2;
        const ly = curveOffset ? (y1 + 2 * my + y2) / 4 : (y1 + y2) / 2;
        const shownLabel = fitText(l.label, 124, 10);
        const estW = Math.min(138, Math.max(38, Math.ceil(measureTextWidth(shownLabel, 10) + 14)));
        body += `<g class="st-edge-lbl-g${hot ? ' is-hot' : ''}${!inChain ? ' is-dim' : ''}">` +
          `<rect class="st-edge-pill" x="${(lx - estW / 2).toFixed(1)}" y="${(ly - 9).toFixed(1)}" width="${estW.toFixed(1)}" height="18" rx="9"/>` +
          `<text class="st-edge-lbl" x="${lx.toFixed(1)}" y="${(ly + 3.5).toFixed(1)}" text-anchor="middle">${esc(shownLabel)}</text></g>`;
      }
    }

    // Clickable Nodes
    nodes.forEach((n, idx) => {
      const isSel = n.id === selectedId;
      const inChain = !chainNodeSet || chainNodeSet.has(n.id);
      const ico = VIZ_ICONS[n.icon] || VIZ_ICONS.server;
      const x = n.x - n.w / 2;
      const y = n.y - n.h / 2;
      const maxTextPx = Math.max(40, n.w - 46);
      const shownTitle = fitText(n.label, maxTextPx, 11.5);
      const shownSub = n.sub ? fitText(n.sub, maxTextPx, 9.8) : '';
      const tAttr = n.tone ? ` data-t="${n.tone}"` : '';
      const cls = `st-node${isSel ? ' is-sel' : ''}${!inChain ? ' is-dim' : ''}`;
      body += `<g class="${cls}"${tAttr} data-topo-node="${esc(n.id)}" role="button" tabindex="0">` +
        `<title>${esc(n.sub ? `${n.label} — ${n.sub}` : n.label)}</title>` +
        `<rect class="st-node-bg" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${n.w}" height="${n.h}" rx="10"/>` +
        `<svg class="st-node-ico" x="${(x + 9).toFixed(1)}" y="${(y + 18).toFixed(1)}" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ico}</svg>` +
        `<g clip-path="url(#${uid}-c${idx})">` +
        `<text class="st-node-title" x="${(x + 35).toFixed(1)}" y="${(y + (shownSub ? 24 : 32)).toFixed(1)}">${esc(shownTitle)}</text>` +
        (shownSub ? `<text class="st-node-sub" x="${(x + 35).toFixed(1)}" y="${(y + 41).toFixed(1)}">${esc(shownSub)}</text>` : '') +
        `</g></g>`;
    });

    const minWStyle = vbW > 1020 ? ` style="min-width:${Math.min(vbW, 1180)}px"` : '';
    svgBox.innerHTML = `<svg class="st-svg"${minWStyle} viewBox="${vbX} ${vbY} ${vbW} ${vbH}" role="img" aria-label="系统架构拓扑图">${body}</svg>`;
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
      const zoneBadge = cur.zone ? (zoneLabelById.get(cur.zone.toLowerCase()) || cur.zone) : '';
      if (zoneBadge) hLeft.appendChild(el('span', 'sb-badge is-accent', zoneBadge));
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
