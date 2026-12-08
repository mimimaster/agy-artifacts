(() => {
  'use strict';

  const ICONS = {
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/></svg>',
    chevronLeft: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>',
  };

  const HOST_TOKENS = [
    '--background',
    '--content',
    '--card',
    '--sidebar',
    '--card-border',
    '--border',
    '--foreground',
    '--muted-foreground',
    '--placeholder',
    '--code-foreground',
    '--primary',
    '--primary-foreground',
    '--secondary',
    '--secondary-foreground',
    '--accent',
    '--link',
    '--success',
    '--warning',
    '--error',
    '--chart-1',
    '--chart-2',
    '--chart-3',
    '--chart-4',
    '--chart-5',
    '--chart-6',
  ];

  const FALLBACK_LIGHT = {
    '--background': '#fafafa',
    '--content': '#ffffff',
    '--card': '#ffffff',
    '--sidebar': '#f4f4f5',
    '--card-border': 'rgba(15, 23, 42, 0.12)',
    '--border': 'rgba(15, 23, 42, 0.12)',
    '--foreground': '#1f2328',
    '--muted-foreground': '#6b7280',
    '--placeholder': '#9ca3af',
    '--code-foreground': '#1f2328',
    '--primary': '#3b82f6',
    '--primary-foreground': '#ffffff',
    '--secondary': '#f3f4f6',
    '--secondary-foreground': '#1f2328',
    '--accent': '#eff6ff',
    '--link': '#2563eb',
    '--success': '#16a34a',
    '--warning': '#d97706',
    '--error': '#dc2626',
    '--chart-1': '#3b82f6',
    '--chart-2': '#10b981',
    '--chart-3': '#f59e0b',
    '--chart-4': '#8b5cf6',
    '--chart-5': '#ec4899',
    '--chart-6': '#06b6d4',
  };

  const FALLBACK_DARK = {
    '--background': '#141517',
    '--content': '#1a1b1e',
    '--card': '#1e2024',
    '--sidebar': '#16171a',
    '--card-border': 'rgba(255, 255, 255, 0.12)',
    '--border': 'rgba(255, 255, 255, 0.12)',
    '--foreground': '#f1f5f9',
    '--muted-foreground': '#94a3b8',
    '--placeholder': '#64748b',
    '--code-foreground': '#e2e8f0',
    '--primary': '#60a5fa',
    '--primary-foreground': '#0f172a',
    '--secondary': '#272a30',
    '--secondary-foreground': '#f1f5f9',
    '--accent': '#1e293b',
    '--link': '#60a5fa',
    '--success': '#4ade80',
    '--warning': '#fbbf24',
    '--error': '#f87171',
    '--chart-1': '#60a5fa',
    '--chart-2': '#34d399',
    '--chart-3': '#fbbf24',
    '--chart-4': '#a78bfa',
    '--chart-5': '#f472b6',
    '--chart-6': '#22d3ee',
  };

  const MODE_DESC = {
    automatic: '复杂对比、架构图解和报告会主动生成可视化',
    'explicit-only': '只有你明确要求时，才会生成 Artifact',
  };

  const sfetch = (u, o) =>
    window.sidecar && window.sidecar.fetch ? window.sidecar.fetch(u, o) : fetch(u, o);

  const els = {
    hero: document.getElementById('hero'),
    heroStateText: document.getElementById('hero-state-text'),
    heroDesc: document.getElementById('hero-desc'),
    power: document.getElementById('power'),
    modeBlock: document.getElementById('mode-block'),
    modeSeg: document.getElementById('mode-seg'),
    modeOpts: Array.from(document.querySelectorAll('#mode-seg .seg-opt')),
    modeDesc: document.getElementById('mode-desc'),
    listView: document.getElementById('list-view'),
    listCount: document.getElementById('list-count'),
    refresh: document.getElementById('refresh'),
    searchIcon: document.getElementById('search-icon'),
    search: document.getElementById('search'),
    list: document.getElementById('list'),
    emptyState: document.getElementById('empty-state'),
    emptyIcon: document.getElementById('empty-icon'),
    searchEmpty: document.getElementById('search-empty'),
    detailView: document.getElementById('detail-view'),
    backBtn: document.getElementById('back-btn'),
    detailTitle: document.getElementById('detail-title'),
    detailMeta: document.getElementById('detail-meta'),
    detailSeg: document.getElementById('detail-seg'),
    detailOpts: Array.from(document.querySelectorAll('#detail-seg .seg-opt')),
    copyBtn: document.getElementById('copy-btn'),
    downloadBtn: document.getElementById('download-btn'),
    frame: document.getElementById('frame'),
    src: document.getElementById('src'),
    srcCode: document.getElementById('src-code'),
    toast: document.getElementById('toast'),
  };

  els.refresh.innerHTML = ICONS.refresh;
  els.searchIcon.innerHTML = ICONS.search;
  els.emptyIcon.innerHTML = ICONS.file;
  els.backBtn.innerHTML = ICONS.chevronLeft;
  els.copyBtn.innerHTML = ICONS.copy;
  els.downloadBtn.innerHTML = ICONS.download;

  let status = null;
  let items = [];
  let query = '';
  let artifact = null;
  let detailMode = 'preview';
  let savedScrollTop = 0;
  let toastTimer = null;
  let searchTimer = null;
  let themeTimer = null;

  function showToast(text, isError) {
    clearTimeout(toastTimer);
    els.toast.textContent = text;
    els.toast.classList.toggle('is-error', Boolean(isError));
    els.toast.classList.add('is-visible');
    toastTimer = setTimeout(() => {
      els.toast.classList.remove('is-visible');
    }, 2200);
  }

  async function apiGet(url) {
    const res = await sfetch(url, { cache: 'no-store' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  async function apiPost(url, body) {
    const res = await sfetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  function renderHero(nextStatus) {
    const on = Boolean(nextStatus.enabled);
    els.hero.classList.toggle('is-on', on);
    els.power.setAttribute('aria-checked', String(on));
    els.heroStateText.textContent = on ? '已启用' : '已停用';
    els.heroDesc.textContent = on
      ? '正在为新对话注入路由规则，并按需加载设计 Skill'
      : '不注入任何规则，Antigravity 保持原生行为';
  }

  function renderMode(nextStatus) {
    const on = Boolean(nextStatus.enabled);
    const mode = nextStatus.mode === 'explicit-only' ? 'explicit-only' : 'automatic';
    els.modeBlock.classList.toggle('is-disabled', !on);
    els.modeSeg.setAttribute('data-mode', mode);
    for (const btn of els.modeOpts) {
      const active = btn.dataset.mode === mode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', String(active));
    }
    els.modeDesc.textContent = MODE_DESC[mode];
  }

  function applyStatus(nextStatus) {
    status = nextStatus;
    renderHero(nextStatus);
    renderMode(nextStatus);
  }

  function decodeEntities(str) {
    return String(str || '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'");
  }

  function prettifyTitle(title, filename) {
    const stem = String(filename || '').replace(/\.html$/i, '');
    if (!title || title === stem) {
      return stem.replace(/[-_]+/g, ' ').trim() || filename || 'Untitled';
    }
    return decodeEntities(title);
  }

  function dayDiffFromToday(ms) {
    const d = new Date(ms);
    if (Number.isNaN(d.getTime())) return 999;
    const now = new Date();
    const startOf = (dt) => new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime();
    return Math.round((startOf(now) - startOf(d)) / 86400000);
  }

  function bucketLabel(diff) {
    if (diff <= 0) return '今天';
    if (diff === 1) return '昨天';
    if (diff <= 7) return '最近 7 天';
    return '更早';
  }

  function formatRowTime(ms, diff) {
    const d = new Date(ms);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    if (diff <= 1) return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    return `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function formatDetailMeta(ms, bytes) {
    const d = new Date(ms);
    const pad = (n) => String(n).padStart(2, '0');
    const size = `${(Math.max(0, Number(bytes) || 0) / 1024).toFixed(1)} KB`;
    if (Number.isNaN(d.getTime())) return size;
    const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    const diff = dayDiffFromToday(ms);
    const datePart =
      diff <= 0 ? `今天 ${hm}` : diff === 1 ? `昨天 ${hm}` : `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${hm}`;
    return `${datePart} · ${size}`;
  }

  function renderList() {
    const total = items.length;
    els.listCount.textContent = String(total);
    els.listCount.hidden = total === 0;
    els.list.innerHTML = '';

    if (total === 0) {
      els.emptyState.hidden = false;
      els.searchEmpty.hidden = true;
      return;
    }
    els.emptyState.hidden = true;

    const q = query.trim().toLowerCase();
    const filtered = q
      ? items.filter((item) => prettifyTitle(item.title, item.filename).toLowerCase().includes(q))
      : items;

    if (filtered.length === 0) {
      els.searchEmpty.textContent = `没有匹配「${query.trim()}」的 Artifact`;
      els.searchEmpty.hidden = false;
      return;
    }
    els.searchEmpty.hidden = true;

    const frag = document.createDocumentFragment();
    let lastBucket = '';

    for (const item of filtered) {
      const diff = dayDiffFromToday(item.mtimeMs);
      const bucket = bucketLabel(diff);
      if (bucket !== lastBucket) {
        const heading = document.createElement('li');
        heading.className = 'group';
        heading.textContent = bucket;
        frag.appendChild(heading);
        lastBucket = bucket;
      }

      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'row';

      const glyph = document.createElement('span');
      glyph.className = 'row-glyph';
      glyph.setAttribute('aria-hidden', 'true');
      glyph.innerHTML = ICONS.file;

      const title = document.createElement('span');
      title.className = 'row-title';
      title.textContent = prettifyTitle(item.title, item.filename);

      const time = document.createElement('span');
      time.className = 'row-time';
      time.textContent = formatRowTime(item.mtimeMs, diff);

      btn.appendChild(glyph);
      btn.appendChild(title);
      btn.appendChild(time);
      btn.addEventListener('click', () => {
        void openDetail(item.id);
      });

      li.appendChild(btn);
      frag.appendChild(li);
    }

    els.list.appendChild(frag);
  }

  function isLightBackground() {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;background:var(--background,#fff);';
    document.body.appendChild(probe);
    const rgb = getComputedStyle(probe).backgroundColor;
    probe.remove();
    const m = rgb.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
    if (!m) return true;
    const r = Number(m[1]) / 255;
    const g = Number(m[2]) / 255;
    const b = Number(m[3]) / 255;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return lum > 0.5;
  }

  function buildThemedSrcdoc(rawHtml) {
    const computed = getComputedStyle(document.documentElement);
    const light = isLightBackground();
    const fallbacks = light ? FALLBACK_LIGHT : FALLBACK_DARK;
    const decls = [];
    for (const token of HOST_TOKENS) {
      const val = computed.getPropertyValue(token).trim() || fallbacks[token];
      if (val) decls.push(`  ${token}: ${val};`);
    }
    const styleBlock = `<style data-agy-artifacts-host-theme>
:root {
${decls.join('\n')}
}
html, body {
  margin: 0;
  padding: 16px;
  background: var(--background, #fafafa);
  color: var(--foreground, #1f2328);
  font: 14px/1.5 -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", system-ui, sans-serif;
}
</style>${light ? '<script>document.documentElement.classList.add("light");</script>' : ''}`;

    if (/<head[^>]*>/i.test(rawHtml)) {
      return rawHtml.replace(/<head([^>]*)>/i, `<head$1>\n${styleBlock}\n`);
    }
    return `<!DOCTYPE html><html><head>${styleBlock}</head><body>${rawHtml}</body></html>`;
  }

  function renderDetailStage() {
    if (!artifact) return;
    els.detailTitle.textContent = prettifyTitle(artifact.title, artifact.filename);
    els.detailMeta.textContent = formatDetailMeta(artifact.mtimeMs, artifact.size);
    els.detailSeg.setAttribute('data-view', detailMode);
    for (const btn of els.detailOpts) {
      const active = btn.dataset.view === detailMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    }
    if (detailMode === 'preview') {
      els.src.hidden = true;
      els.frame.hidden = false;
      els.frame.srcdoc = buildThemedSrcdoc(artifact.html);
    } else {
      els.frame.hidden = true;
      els.src.hidden = false;
      els.srcCode.textContent = artifact.html;
    }
  }

  async function openDetail(id) {
    try {
      savedScrollTop = els.list.scrollTop;
      const loaded = await apiGet(`/api/artifact?id=${encodeURIComponent(id)}`);
      artifact = loaded;
      detailMode = 'preview';
      els.modeBlock.hidden = true;
      els.listView.hidden = true;
      els.detailView.classList.add('is-entering');
      els.detailView.hidden = false;
      renderDetailStage();
      requestAnimationFrame(() => {
        els.detailView.classList.remove('is-entering');
      });
    } catch (err) {
      showToast(`打开失败：${err.message}`, true);
    }
  }

  function closeDetail() {
    artifact = null;
    els.detailView.hidden = true;
    els.frame.srcdoc = '';
    els.modeBlock.hidden = false;
    els.listView.hidden = false;
    els.list.scrollTop = savedScrollTop;
  }

  async function loadStatus() {
    try {
      const data = await apiGet('/api/status');
      applyStatus(data);
    } catch (err) {
      els.hero.classList.remove('is-on');
      els.heroStateText.textContent = '未连接';
      els.heroDesc.textContent = '无法读取插件状态，请稍后重试';
      showToast(`状态读取失败：${err.message}`, true);
    }
  }

  async function loadArtifacts() {
    try {
      const data = await apiGet('/api/artifacts');
      items = Array.isArray(data.items) ? data.items : [];
      renderList();
    } catch (err) {
      showToast(`列表加载失败：${err.message}`, true);
    }
  }

  els.power.addEventListener('click', async () => {
    if (!status) return;
    const prev = { ...status };
    const nextEnabled = !prev.enabled;
    els.power.disabled = true;
    applyStatus({ ...prev, enabled: nextEnabled });
    try {
      const updated = await apiPost('/api/toggle', { enabled: nextEnabled });
      applyStatus(updated);
      showToast(updated.enabled ? '已启用，下一轮对话生效' : '已停用，下一轮起不再注入');
    } catch (err) {
      applyStatus(prev);
      showToast(`切换失败：${err.message}`, true);
    } finally {
      els.power.disabled = false;
    }
  });

  for (const btn of els.modeOpts) {
    btn.addEventListener('click', async () => {
      const mode = btn.dataset.mode;
      if (!status || status.mode === mode) return;
      const prev = { ...status };
      applyStatus({ ...prev, mode });
      try {
        const updated = await apiPost('/api/mode', { mode });
        applyStatus(updated);
        showToast(mode === 'explicit-only' ? '已切到「仅在要求时」' : '已切到「自动具现」');
      } catch (err) {
        applyStatus(prev);
        showToast(`切换失败：${err.message}`, true);
      }
    });
  }

  els.refresh.addEventListener('click', () => {
    els.refresh.classList.remove('is-spinning');
    void els.refresh.offsetWidth;
    els.refresh.classList.add('is-spinning');
    setTimeout(() => els.refresh.classList.remove('is-spinning'), 620);
    void loadStatus();
    void loadArtifacts();
  });

  els.search.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      query = els.search.value;
      renderList();
    }, 80);
  });

  els.search.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && els.search.value) {
      els.search.value = '';
      query = '';
      renderList();
    }
  });

  els.backBtn.addEventListener('click', closeDetail);

  for (const btn of els.detailOpts) {
    btn.addEventListener('click', () => {
      detailMode = btn.dataset.view;
      renderDetailStage();
    });
  }

  els.copyBtn.addEventListener('click', async () => {
    if (!artifact) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(artifact.html);
      } else {
        const ta = document.createElement('textarea');
        ta.value = artifact.html;
        ta.style.cssText = 'position:fixed;opacity:0;';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      showToast('已复制源码');
    } catch (err) {
      showToast(`复制失败：${err.message}`, true);
    }
  });

  els.downloadBtn.addEventListener('click', () => {
    if (!artifact) return;
    const filename = artifact.filename || 'artifact.html';
    const blob = new Blob([artifact.html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`已导出 ${filename}`);
  });

  window.addEventListener('focus', () => {
    if (!els.listView.hidden) void loadArtifacts();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !els.listView.hidden) {
      void loadArtifacts();
    }
  });

  const themeObserver = new MutationObserver(() => {
    if (!artifact || detailMode !== 'preview' || els.detailView.hidden) return;
    clearTimeout(themeTimer);
    themeTimer = setTimeout(() => {
      if (artifact && detailMode === 'preview' && !els.detailView.hidden) {
        els.frame.srcdoc = buildThemedSrcdoc(artifact.html);
      }
    }, 150);
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['style', 'class'],
  });

  void loadStatus();
  void loadArtifacts();
})();
