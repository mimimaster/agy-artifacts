/**
 * Interactive chat intake form (`view: "form"`).
 * Renders compact theme-native fields (text, number, textarea, select, radio,
 * checkbox, slider) and submits structured answers directly back to the active
 * conversation via MCP App `sendMessage` (with composer-context / clipboard fallback).
 */

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function normOption(raw) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== 'object') {
    const s = String(raw).trim();
    return s ? { value: s, label: s } : null;
  }
  const label = String(raw.label ?? raw.text ?? raw.name ?? raw.value ?? '').trim();
  const value = String(raw.value ?? label).trim();
  return label ? { value, label } : null;
}

function normField(raw, idx) {
  if (!raw || typeof raw !== 'object') return null;
  const rawType = String(raw.type || raw.kind || 'text').trim().toLowerCase();
  const typeMap = {
    text: 'text',
    input: 'text',
    string: 'text',
    number: 'number',
    int: 'number',
    float: 'number',
    textarea: 'textarea',
    multiline: 'textarea',
    select: 'select',
    dropdown: 'select',
    radio: 'radio',
    single: 'radio',
    checkbox: 'checkbox',
    multi: 'checkbox',
    multiselect: 'checkbox',
    chips: 'checkbox',
    slider: 'slider',
    range: 'slider',
  };
  const type = typeMap[rawType] || 'text';
  const id = String(raw.id || raw.name || `f_${idx}`).trim();
  const label = String(raw.label || raw.title || id).trim();
  const options = (Array.isArray(raw.options) ? raw.options : []).map(normOption).filter(Boolean);
  const hasLongOption = options.some((o) => o.label.length > 10);
  const hasLongSelect = type === 'select' && options.some((o) => o.label.length > 18);
  return {
    id,
    label,
    type,
    required: Boolean(raw.required),
    placeholder: typeof raw.placeholder === 'string' ? raw.placeholder : '',
    unit: typeof raw.unit === 'string' ? raw.unit : '',
    hint: typeof raw.hint === 'string' ? raw.hint : typeof raw.note === 'string' ? raw.note : '',
    fullWidth: Boolean(raw.fullWidth || raw.wide || type === 'textarea' || type === 'checkbox' || (type === 'radio' && (options.length > 3 || hasLongOption)) || hasLongSelect),
    min: raw.min !== undefined ? Number(raw.min) : undefined,
    max: raw.max !== undefined ? Number(raw.max) : undefined,
    step: raw.step !== undefined ? Number(raw.step) : undefined,
    value: raw.value ?? raw.defaultValue ?? raw.default,
    options,
  };
}

function isFieldFilled(field, val) {
  if (field.type === 'checkbox') return Array.isArray(val) && val.length > 0;
  if (field.type === 'slider' || field.type === 'number') return val !== '' && val !== null && val !== undefined && Number.isFinite(Number(val));
  return typeof val === 'string' ? val.trim().length > 0 : val !== null && val !== undefined && String(val).trim().length > 0;
}

function formatFieldValue(field, val) {
  if (field.type === 'checkbox') {
    const arr = Array.isArray(val) ? val : [];
    if (!arr.length) return '';
    return arr
      .map((v) => field.options.find((o) => o.value === v)?.label || v)
      .join('、');
  }
  if (field.type === 'radio' || field.type === 'select') {
    if (!val) return '';
    return field.options.find((o) => o.value === val)?.label || String(val);
  }
  if (val === '' || val === null || val === undefined) return '';
  return field.unit ? `${val} ${field.unit}` : String(val).trim();
}

export function renderFormView(spec, ctx) {
  const rawSections = Array.isArray(spec.sections) && spec.sections.length
    ? spec.sections
    : [{ title: '', fields: Array.isArray(spec.fields) ? spec.fields : [] }];

  let fieldCounter = 0;
  const sections = rawSections
    .filter((s) => s && typeof s === 'object')
    .map((s) => ({
      title: typeof s.title === 'string' ? s.title.trim() : '',
      note: typeof s.note === 'string' ? s.note.trim() : '',
      fields: (Array.isArray(s.fields) ? s.fields : [])
        .map((f) => normField(f, fieldCounter++))
        .filter(Boolean),
    }))
    .filter((s) => s.fields.length > 0);

  const allFields = sections.flatMap((s) => s.fields);
  const stateKey = 'form:values';
  let values = ctx.state.get(stateKey);
  if (!values || typeof values !== 'object') {
    values = {};
    for (const f of allFields) {
      if (f.type === 'checkbox') {
        values[f.id] = Array.isArray(f.value) ? f.value.map(String) : [];
      } else if (f.type === 'slider') {
        const min = Number.isFinite(f.min) ? f.min : 0;
        const max = Number.isFinite(f.max) ? f.max : 100;
        values[f.id] = Number.isFinite(Number(f.value)) ? Number(f.value) : Math.round((min + max) / 2);
      } else if (f.value !== undefined && f.value !== null) {
        values[f.id] = String(f.value);
      } else if (f.type === 'radio' && f.required && f.options.length > 0) {
        values[f.id] = '';
      } else {
        values[f.id] = '';
      }
    }
    ctx.state.set(stateKey, values);
  }

  let submittedText = ctx.state.get('form:submittedText') || '';
  let submitStatus = ctx.state.get('form:status') || '';
  let missingIds = new Set();
  const useTabs = sections.length >= 2 && allFields.length > 8;
  let activeSec = Math.min(sections.length - 1, Math.max(0, Number(ctx.state.get('form:sec') || 0)));

  const root = el('div', 'sf-form');
  const formEl = el('form', 'sf-form-inner');
  formEl.noValidate = true;

  const progressSlot = el('div', 'sf-bar');
  const tabSlot = el('div', 'sf-sec-tabs');
  const bodySlot = el('div', 'sf-sections');
  const footSlot = el('div', 'sf-foot');
  const resultSlot = el('div', 'sf-result');

  formEl.appendChild(progressSlot);
  if (useTabs) formEl.appendChild(tabSlot);
  formEl.appendChild(bodySlot);
  formEl.appendChild(footSlot);
  root.appendChild(formEl);
  root.appendChild(resultSlot);

  function renderTabs() {
    if (!useTabs) return;
    tabSlot.innerHTML = '';
    sections.forEach((sec, idx) => {
      const reqs = sec.fields.filter((f) => f.required);
      const reqDone = reqs.filter((f) => isFieldFilled(f, values[f.id])).length;
      const done = reqs.length > 0 ? reqDone === reqs.length : sec.fields.some((f) => isFieldFilled(f, values[f.id]));
      const hasMissing = sec.fields.some((f) => missingIds.has(f.id));
      const cleanTitle = (sec.title || `第 ${idx + 1} 部分`).replace(/^[一二三四五六七八九十\d]+[、.\s]+/, '');
      const shortTitle = cleanTitle.length > 10 ? `${cleanTitle.slice(0, 10)}…` : cleanTitle;
      const btn = el('button', `sf-sec-tab${idx === activeSec ? ' is-on' : ''}${done ? ' is-done' : ''}${hasMissing ? ' is-err' : ''}`);
      btn.type = 'button';
      btn.appendChild(el('span', 'sf-sec-idx', done ? '✓' : String(idx + 1)));
      btn.appendChild(el('span', '', shortTitle));
      if (reqs.length) btn.appendChild(el('span', 'sf-sec-cnt', `${reqDone}/${reqs.length}`));
      btn.addEventListener('click', () => {
        activeSec = idx;
        ctx.state.set('form:sec', idx);
        renderTabs();
        renderFields();
        renderFooter();
        ctx.onResize();
      });
      tabSlot.appendChild(btn);
    });
  }

  function updateProgress() {
    const reqFields = allFields.filter((f) => f.required);
    const reqDone = reqFields.filter((f) => isFieldFilled(f, values[f.id])).length;
    const totalDone = allFields.filter((f) => isFieldFilled(f, values[f.id])).length;
    progressSlot.innerHTML = '';
    const left = el(
      'span',
      'sf-bar-txt',
      reqFields.length
        ? `必填已完成 ${reqDone} / ${reqFields.length} · 总计已填 ${totalDone} / ${allFields.length}`
        : `已填写 ${totalDone} / ${allFields.length} 项`
    );
    const pct = (reqFields.length ? reqDone / reqFields.length : allFields.length ? totalDone / allFields.length : 0) * 100;
    const track = el('div', 'sf-prog-track');
    const fill = el('div', 'sf-prog-fill');
    fill.style.width = `${pct.toFixed(1)}%`;
    track.appendChild(fill);
    progressSlot.appendChild(left);
    progressSlot.appendChild(track);
    renderTabs();
  }

  function renderFields() {
    bodySlot.innerHTML = '';
    const visibleSections = useTabs ? [sections[activeSec]] : sections;
    for (const sec of visibleSections) {
      const secEl = el('section', 'sf-sec');
      if (sec.title || sec.note) {
        const hd = el('div', 'sf-sec-hd');
        if (sec.title) hd.appendChild(el('div', 'sf-sec-title', sec.title));
        if (sec.note) hd.appendChild(el('div', 'sf-sec-note', sec.note));
        secEl.appendChild(hd);
      }
      const grid = el('div', 'sf-grid');
      for (const f of sec.fields) {
        const wrap = el('div', `sf-field${f.fullWidth ? ' is-wide' : ''}${missingIds.has(f.id) ? ' is-missing' : ''}`);
        const lblRow = el('div', 'sf-lbl-row');
        const lbl = el('label', 'sf-lbl', f.label);
        lbl.htmlFor = `sf_${f.id}`;
        if (f.required) lbl.appendChild(el('span', 'sf-req', ' *'));
        lblRow.appendChild(lbl);
        if (f.hint) lblRow.appendChild(el('span', 'sf-hint', f.hint));
        wrap.appendChild(lblRow);

        const clearMissing = () => {
          if (missingIds.has(f.id)) {
            missingIds.delete(f.id);
            wrap.classList.remove('is-missing');
          }
          ctx.state.set(stateKey, values);
          updateProgress();
        };

        if (f.type === 'text' || f.type === 'number') {
          const inpWrap = el('div', 'sf-inp-wrap');
          const inp = document.createElement('input');
          inp.id = `sf_${f.id}`;
          inp.className = 'sf-input';
          inp.type = f.type;
          if (f.placeholder) inp.placeholder = f.placeholder;
          if (f.min !== undefined && Number.isFinite(f.min)) inp.min = String(f.min);
          if (f.max !== undefined && Number.isFinite(f.max)) inp.max = String(f.max);
          if (f.step !== undefined && Number.isFinite(f.step)) inp.step = String(f.step);
          inp.value = values[f.id] ?? '';
          inp.addEventListener('input', () => {
            values[f.id] = inp.value;
            clearMissing();
          });
          inpWrap.appendChild(inp);
          if (f.unit) inpWrap.appendChild(el('span', 'sf-unit', f.unit));
          wrap.appendChild(inpWrap);
        } else if (f.type === 'textarea') {
          const ta = document.createElement('textarea');
          ta.id = `sf_${f.id}`;
          ta.className = 'sf-textarea';
          ta.rows = 2;
          if (f.placeholder) ta.placeholder = f.placeholder;
          ta.value = values[f.id] ?? '';
          ta.addEventListener('input', () => {
            values[f.id] = ta.value;
            clearMissing();
          });
          wrap.appendChild(ta);
        } else if (f.type === 'select') {
          const sel = document.createElement('select');
          sel.id = `sf_${f.id}`;
          sel.className = 'sf-select';
          const ph = document.createElement('option');
          ph.value = '';
          ph.textContent = f.placeholder || '请选择…';
          sel.appendChild(ph);
          for (const opt of f.options) {
            const o = document.createElement('option');
            o.value = opt.value;
            o.textContent = opt.label;
            if (String(values[f.id] ?? '') === opt.value) o.selected = true;
            sel.appendChild(o);
          }
          sel.addEventListener('change', () => {
            values[f.id] = sel.value;
            clearMissing();
          });
          wrap.appendChild(sel);
        } else if (f.type === 'radio') {
          const pills = el('div', 'sf-pills');
          for (const opt of f.options) {
            const active = values[f.id] === opt.value;
            const btn = el('button', `sf-pill${active ? ' is-on' : ''}`, opt.label);
            btn.type = 'button';
            btn.setAttribute('aria-pressed', String(active));
            btn.addEventListener('click', () => {
              values[f.id] = opt.value;
              for (const sib of pills.querySelectorAll('.sf-pill')) {
                const on = sib === btn;
                sib.classList.toggle('is-on', on);
                sib.setAttribute('aria-pressed', String(on));
              }
              clearMissing();
            });
            pills.appendChild(btn);
          }
          wrap.appendChild(pills);
        } else if (f.type === 'checkbox') {
          const pills = el('div', 'sf-pills');
          const cur = new Set(Array.isArray(values[f.id]) ? values[f.id] : []);
          for (const opt of f.options) {
            const active = cur.has(opt.value);
            const btn = el('button', `sf-pill is-multi${active ? ' is-on' : ''}`);
            btn.type = 'button';
            btn.setAttribute('aria-pressed', String(active));
            btn.appendChild(el('span', 'sf-chk-dot', active ? '✓' : ''));
            btn.appendChild(el('span', '', opt.label));
            btn.addEventListener('click', () => {
              if (cur.has(opt.value)) cur.delete(opt.value);
              else cur.add(opt.value);
              values[f.id] = [...cur];
              const on = cur.has(opt.value);
              btn.classList.toggle('is-on', on);
              btn.setAttribute('aria-pressed', String(on));
              btn.querySelector('.sf-chk-dot').textContent = on ? '✓' : '';
              clearMissing();
            });
            pills.appendChild(btn);
          }
          wrap.appendChild(pills);
        } else if (f.type === 'slider') {
          const min = Number.isFinite(f.min) ? f.min : 0;
          const max = Number.isFinite(f.max) ? f.max : 100;
          const step = Number.isFinite(f.step) && f.step > 0 ? f.step : 1;
          const row = el('div', 'sf-slider-row');
          const inp = document.createElement('input');
          inp.id = `sf_${f.id}`;
          inp.type = 'range';
          inp.min = String(min);
          inp.max = String(max);
          inp.step = String(step);
          inp.value = String(values[f.id] ?? min);
          const out = el('span', 'sf-slider-val', `${inp.value}${f.unit}`);
          inp.addEventListener('input', () => {
            values[f.id] = Number(inp.value);
            out.textContent = `${inp.value}${f.unit}`;
            clearMissing();
          });
          row.appendChild(inp);
          row.appendChild(out);
          wrap.appendChild(row);
        }

        if (missingIds.has(f.id)) {
          wrap.appendChild(el('div', 'sf-err', '请填写此必填项'));
        }
        grid.appendChild(wrap);
      }
      secEl.appendChild(grid);
      bodySlot.appendChild(secEl);
    }
  }

  function buildSubmissionText() {
    const prefix = typeof spec.promptPrefix === 'string' && spec.promptPrefix.trim()
      ? spec.promptPrefix.trim()
      : '以下是我填写的表单信息，请据此为我生成个性化方案：';
    const lines = [prefix, ''];
    for (const sec of sections) {
      const secLines = [];
      for (const f of sec.fields) {
        const formatted = formatFieldValue(f, values[f.id]);
        if (formatted) secLines.push(`- **${f.label}**：${formatted}`);
      }
      if (secLines.length) {
        if (sec.title) lines.push(`### ${sec.title}`);
        lines.push(...secLines, '');
      }
    }
    return lines.join('\n').trim();
  }

  function renderResult() {
    resultSlot.innerHTML = '';
    if (!submittedText) {
      resultSlot.hidden = true;
      return;
    }
    resultSlot.hidden = false;
    const box = el('div', 'sf-res-box');
    const hd = el('div', 'sf-res-hd');
    hd.appendChild(el('strong', 'sf-res-title', submitStatus || '已整理表单内容'));
    const copyBtn = el('button', 'sf-btn-ghost', '复制摘要');
    copyBtn.type = 'button';
    copyBtn.addEventListener('click', () => {
      if (ctx.onCopy) ctx.onCopy(submittedText, 'form-summary');
      copyBtn.textContent = '已复制 ✓';
      setTimeout(() => { copyBtn.textContent = '复制摘要'; }, 1500);
    });
    hd.appendChild(copyBtn);
    box.appendChild(hd);
    const pre = el('pre', 'sf-res-pre', submittedText);
    box.appendChild(pre);
    resultSlot.appendChild(box);
  }

  function renderFooter() {
    footSlot.innerHTML = '';
    const leftActs = el('div', 'sf-foot-l');
    const resetBtn = el('button', 'sf-btn-ghost', '重置');
    resetBtn.type = 'button';
    resetBtn.addEventListener('click', () => {
      for (const f of allFields) {
        values[f.id] = f.type === 'checkbox' ? [] : f.type === 'slider' ? (Number.isFinite(f.min) ? f.min : 0) : '';
      }
      missingIds.clear();
      submittedText = '';
      submitStatus = '';
      activeSec = 0;
      ctx.state.set('form:sec', 0);
      ctx.state.set(stateKey, values);
      ctx.state.set('form:submittedText', '');
      ctx.state.set('form:status', '');
      renderFields();
      updateProgress();
      renderFooter();
      renderResult();
      ctx.onResize();
    });
    leftActs.appendChild(resetBtn);

    const rightActs = el('div', 'sf-foot-r');
    if (useTabs && activeSec > 0) {
      const prevBtn = el('button', 'sf-btn-ghost', '← 上一节');
      prevBtn.type = 'button';
      prevBtn.addEventListener('click', () => {
        activeSec -= 1;
        ctx.state.set('form:sec', activeSec);
        renderTabs();
        renderFields();
        renderFooter();
        ctx.onResize();
      });
      rightActs.appendChild(prevBtn);
    }
    if (useTabs && activeSec < sections.length - 1) {
      const nextBtn = el('button', 'sf-btn-ghost', '下一节 →');
      nextBtn.type = 'button';
      nextBtn.addEventListener('click', () => {
        activeSec += 1;
        ctx.state.set('form:sec', activeSec);
        renderTabs();
        renderFields();
        renderFooter();
        ctx.onResize();
      });
      rightActs.appendChild(nextBtn);
    }

    const submitLabel = typeof spec.submitLabel === 'string' && spec.submitLabel.trim()
      ? spec.submitLabel.trim()
      : '提交并生成方案';
    const submitBtn = el('button', 'sf-btn-primary', submitLabel);
    submitBtn.type = 'submit';
    rightActs.appendChild(submitBtn);

    footSlot.appendChild(leftActs);
    footSlot.appendChild(rightActs);
  }

  formEl.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    missingIds = new Set();
    for (const f of allFields) {
      if (f.required && !isFieldFilled(f, values[f.id])) missingIds.add(f.id);
    }
    if (missingIds.size > 0) {
      if (useTabs) {
        const firstBadSec = sections.findIndex((s) => s.fields.some((f) => missingIds.has(f.id)));
        if (firstBadSec >= 0) {
          activeSec = firstBadSec;
          ctx.state.set('form:sec', activeSec);
        }
      }
      renderTabs();
      renderFields();
      renderFooter();
      ctx.onResize();
      const firstErr = bodySlot.querySelector('.is-missing');
      if (firstErr && firstErr.scrollIntoView) firstErr.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }

    submittedText = buildSubmissionText();
    ctx.state.set('form:submittedText', submittedText);
    const submitBtn = footSlot.querySelector('.sf-btn-primary');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = '正在提交到对话…';
    }
    let delivered = false;
    if (ctx.onSubmitMessage) {
      try {
        delivered = await ctx.onSubmitMessage(spec.submitLabel || '表单提交', submittedText);
      } catch {
        delivered = false;
      }
    }
    if (delivered) {
      submitStatus = '✓ 已直接发送到当前对话，正在为你生成个性化方案';
    } else {
      if (ctx.onAsk) ctx.onAsk(spec.submitLabel || '表单信息', submittedText);
      submitStatus = '✓ 已挂入输入框上下文（可直接发送，或点右侧复制）';
    }
    ctx.state.set('form:status', submitStatus);
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = typeof spec.submitLabel === 'string' && spec.submitLabel.trim() ? spec.submitLabel.trim() : '提交并生成方案';
    }
    renderResult();
    ctx.onResize();
  });

  renderFields();
  updateProgress();
  renderFooter();
  renderResult();
  return root;
}
