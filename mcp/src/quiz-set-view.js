/**
 * Multi-question interactive quiz drill & weak-topic diagnosis view.
 * Activated when `view: "quiz"` receives `spec.questions` (an array of questions);
 * single-question `spec.question` continues to use the compact `data-piwin-quiz` kernel.
 */

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function normQuestion(raw, idx) {
  if (!raw || typeof raw !== 'object') return null;
  const stem = String(raw.question ?? raw.stem ?? raw.prompt ?? '').trim();
  if (!stem) return null;
  const options = (Array.isArray(raw.options) ? raw.options : [])
    .filter((o) => o && typeof o === 'object')
    .slice(0, 6)
    .map((o, oi) => ({
      key: o.key != null ? String(o.key).trim() : String.fromCharCode(65 + oi),
      label: String(o.label ?? o.text ?? '').trim(),
      correct: o.correct === true,
      feedback: String(o.feedback ?? o.reason ?? '').trim(),
    }));
  if (!options.length) return null;
  const hints = (Array.isArray(raw.hints) ? raw.hints : [])
    .map((h) => String(h ?? '').trim())
    .filter(Boolean);
  return {
    id: String(raw.id ?? `q${idx + 1}`),
    topic: String(raw.topic ?? raw.category ?? raw.tag ?? '综合').trim(),
    difficulty: typeof raw.difficulty === 'string' ? raw.difficulty.trim() : '',
    question: stem,
    explanation: String(raw.explanation ?? raw.analysis ?? '').trim(),
    options,
    hints,
  };
}

export function renderQuizSetView(spec, ctx) {
  const questions = (Array.isArray(spec.questions) ? spec.questions : [])
    .map(normQuestion)
    .filter(Boolean)
    .slice(0, 20);

  if (!questions.length) {
    return el('div', 'sa-empty', '未提供有效题目列表');
  }

  const stateKey = 'quizset:state';
  let st = ctx.state.get(stateKey);
  if (!st || !Array.isArray(st.answers) || st.answers.length !== questions.length) {
    st = {
      index: 0,
      mode: 'practice', // 'practice' | 'report'
      answers: questions.map(() => null), // selected option index per question
      unlockedHints: questions.map(() => 0),
    };
    ctx.state.set(stateKey, st);
  }

  const root = el('div', 'sq-wrap');

  function stats() {
    let answered = 0;
    let correct = 0;
    const byTopic = new Map();
    questions.forEach((q, i) => {
      const entry = byTopic.get(q.topic) || { topic: q.topic, total: 0, answered: 0, correct: 0 };
      entry.total += 1;
      const ans = st.answers[i];
      if (ans !== null && ans !== undefined) {
        answered += 1;
        entry.answered += 1;
        if (q.options[ans]?.correct) {
          correct += 1;
          entry.correct += 1;
        }
      }
      byTopic.set(q.topic, entry);
    });
    const topics = [...byTopic.values()].sort((a, b) => {
      const ra = a.answered ? a.correct / a.answered : 1;
      const rb = b.answered ? b.correct / b.answered : 1;
      return ra - rb;
    });
    return { answered, correct, total: questions.length, topics };
  }

  function paint() {
    root.innerHTML = '';
    const info = stats();
    const accPct = info.answered ? Math.round((info.correct / info.answered) * 100) : 0;

    // Top navigation bar
    const top = el('div', 'sq-top');
    const nav = el('div', 'sq-nav');
    questions.forEach((q, i) => {
      const ans = st.answers[i];
      let cls = 'sq-num';
      if (st.mode === 'practice' && i === st.index) cls += ' is-cur';
      if (ans !== null && ans !== undefined) {
        cls += q.options[ans]?.correct ? ' is-ok' : ' is-err';
      }
      const btn = el('button', cls, String(i + 1));
      btn.type = 'button';
      btn.title = `第 ${i + 1} 题 · ${q.topic}`;
      btn.addEventListener('click', () => {
        st.index = i;
        st.mode = 'practice';
        paint();
        ctx.onResize();
      });
      nav.appendChild(btn);
    });
    top.appendChild(nav);

    const right = el('div', 'sq-top-r');
    right.appendChild(
      el('span', 'sq-stat', `已答 ${info.answered}/${info.total}${info.answered ? ` · 正确率 ${accPct}%` : ''}`)
    );
    const repBtn = el(
      'button',
      `sq-rep-btn${st.mode === 'report' ? ' is-on' : ''}`,
      st.mode === 'report' ? '返回做题' : '统计与诊断'
    );
    repBtn.type = 'button';
    repBtn.addEventListener('click', () => {
      st.mode = st.mode === 'report' ? 'practice' : 'report';
      paint();
      ctx.onResize();
    });
    right.appendChild(repBtn);
    top.appendChild(right);
    root.appendChild(top);

    if (st.mode === 'report') {
      paintReport(info);
      return;
    }

    const q = questions[st.index];
    const picked = st.answers[st.index];
    const card = el('div', 'sq-card');

    const meta = el('div', 'sq-meta');
    meta.appendChild(el('span', 'sq-idx', `第 ${st.index + 1} / ${questions.length} 题`));
    meta.appendChild(el('span', 'sb-badge is-accent', q.topic));
    if (q.difficulty) meta.appendChild(el('span', 'sb-badge is-neutral', q.difficulty));
    card.appendChild(meta);

    const stem = el('div', 'sq-stem');
    const lines = q.question.split('\n');
    lines.forEach((ln, idx) => {
      if (idx > 0) stem.appendChild(document.createElement('br'));
      stem.appendChild(document.createTextNode(ln));
    });
    card.appendChild(stem);

    const opts = el('div', `sq-opts${q.options.length <= 4 ? ' is-grid' : ''}`);
    q.options.forEach((o, oi) => {
      let cls = 'pi-quiz-opt';
      if (picked !== null && picked !== undefined) {
        if (o.correct) cls += ' is-ok';
        else if (oi === picked) cls += ' is-risk';
      }
      const btn = el('button', cls);
      btn.type = 'button';
      btn.appendChild(el('span', 'pi-opt-key', o.key));
      btn.appendChild(el('span', 'pi-opt-lbl', o.label));
      btn.addEventListener('click', () => {
        st.answers[st.index] = oi;
        paint();
        ctx.onResize();
      });
      opts.appendChild(btn);
    });
    card.appendChild(opts);

    if (picked !== null && picked !== undefined) {
      const opt = q.options[picked];
      const fb = el('div', 'pi-quiz-fb');
      fb.setAttribute('data-t', opt?.correct ? 'ok' : 'risk');
      const correctOpt = q.options.find((x) => x.correct);
      const lead = opt?.correct
        ? `✓ 答对了（${opt.key}）：`
        : `✕ 选了 ${opt?.key}，正确答案是 ${correctOpt?.key || '—'}：`;
      fb.appendChild(el('strong', '', lead));
      const detail = [opt?.feedback, q.explanation].filter(Boolean).join(' ');
      fb.appendChild(document.createTextNode(detail || (opt?.correct ? '思路准确。' : '建议复核题干条件与公式。')));
      card.appendChild(fb);
    } else if (q.hints.length) {
      const unlocked = st.unlockedHints[st.index] || 0;
      const hintBar = el('div', 'sq-hints');
      const hBtn = el(
        'button',
        'sf-btn-ghost',
        unlocked < q.hints.length ? `查看提示 (${unlocked}/${q.hints.length})` : '提示已全部展开'
      );
      hBtn.type = 'button';
      hBtn.disabled = unlocked >= q.hints.length;
      hBtn.addEventListener('click', () => {
        st.unlockedHints[st.index] = Math.min(q.hints.length, unlocked + 1);
        paint();
        ctx.onResize();
      });
      hintBar.appendChild(hBtn);
      for (let hi = 0; hi < unlocked; hi++) {
        hintBar.appendChild(el('div', 'sq-hint-item', `提示 ${hi + 1}：${q.hints[hi]}`));
      }
      card.appendChild(hintBar);
    }

    // Bottom navigation
    const foot = el('div', 'sq-foot');
    const prevBtn = el('button', 'sf-btn-ghost', '← 上一题');
    prevBtn.type = 'button';
    prevBtn.disabled = st.index === 0;
    prevBtn.addEventListener('click', () => {
      st.index = Math.max(0, st.index - 1);
      paint();
      ctx.onResize();
    });

    const isLast = st.index === questions.length - 1;
    const nextBtn = el(
      'button',
      isLast ? 'sf-btn-primary' : 'sf-btn-ghost',
      isLast ? '查看正确率与薄弱点诊断 →' : '下一题 →'
    );
    nextBtn.type = 'button';
    nextBtn.addEventListener('click', () => {
      if (isLast) st.mode = 'report';
      else st.index = Math.min(questions.length - 1, st.index + 1);
      paint();
      ctx.onResize();
    });

    foot.appendChild(prevBtn);
    foot.appendChild(nextBtn);
    card.appendChild(foot);
    root.appendChild(card);
  }

  function paintReport(info) {
    const rep = el('div', 'sq-report');
    const overallPct = info.total ? Math.round((info.correct / info.total) * 100) : 0;
    const answeredPct = info.answered ? Math.round((info.correct / info.answered) * 100) : 0;

    // Top summary stats
    const kpis = el('div', 'sb-stats');
    const tiles = [
      { label: '总正确率', value: `${overallPct}%`, tone: overallPct >= 80 ? 'ok' : overallPct >= 50 ? 'warn' : 'risk', note: `答对 ${info.correct} / ${info.total} 题` },
      { label: '已答正确率', value: info.answered ? `${answeredPct}%` : '—', tone: 'accent', note: `已作答 ${info.answered} 题` },
      { label: '未作答', value: `${info.total - info.answered} 题`, tone: info.total - info.answered > 0 ? 'warn' : 'ok', note: info.total - info.answered > 0 ? '可点击上方题号补答' : '已全部完成' },
    ];
    for (const t of tiles) {
      const tile = el('div', `sb-stat is-${t.tone}`);
      tile.appendChild(el('span', 'sb-stat-lbl', t.label));
      const row = el('div', 'sb-stat-val-row');
      row.appendChild(el('strong', 'sb-stat-val', t.value));
      tile.appendChild(row);
      tile.appendChild(el('span', 'sb-stat-note', t.note));
      kpis.appendChild(tile);
    }
    rep.appendChild(kpis);

    // Weak topic bars
    const sec = el('div', 'sb-block');
    const hd = el('div', 'sb-sec-hd');
    hd.appendChild(el('div', 'sb-sec-title', '按知识点掌握度与薄弱点诊断'));
    sec.appendChild(hd);

    const list = el('div', 'sb-prog-list');
    const weakTopics = [];
    for (const t of info.topics) {
      const pct = t.total ? Math.round((t.correct / t.total) * 100) : 0;
      const isWeak = t.answered > 0 && t.correct < t.answered;
      if (isWeak) weakTopics.push(t.topic);
      const tone = t.answered === 0 ? 'neutral' : pct >= 80 ? 'ok' : pct >= 50 ? 'warn' : 'risk';
      const row = el('div', 'sb-prog');
      const top = el('div', 'sb-prog-top');
      const left = el('span', 'sb-prog-lbl');
      left.appendChild(document.createTextNode(t.topic));
      if (isWeak) {
        left.appendChild(document.createTextNode(' '));
        left.appendChild(el('span', 'sb-badge is-risk', '薄弱'));
      }
      top.appendChild(left);
      top.appendChild(el('b', 'sb-prog-val', `${t.correct}/${t.total} (${pct}%)`));
      const track = el('div', 'sb-prog-track');
      const fill = el('div', `sb-prog-fill is-${tone}`);
      fill.style.width = `${pct}%`;
      track.appendChild(fill);
      row.appendChild(top);
      row.appendChild(track);
      list.appendChild(row);
    }
    sec.appendChild(list);
    rep.appendChild(sec);

    // Footer actions
    const foot = el('div', 'sq-foot');
    const resetBtn = el('button', 'sf-btn-ghost', '全部重做');
    resetBtn.type = 'button';
    resetBtn.addEventListener('click', () => {
      st.answers = questions.map(() => null);
      st.unlockedHints = questions.map(() => 0);
      st.index = 0;
      st.mode = 'practice';
      paint();
      ctx.onResize();
    });
    foot.appendChild(resetBtn);

    const drillPrompt = weakTopics.length
      ? `我刚完成了这套练习（正确率 ${overallPct}%），薄弱知识点集中在：${weakTopics.join('、')}。请针对这些薄弱知识点总结避坑要点，并再出 3 道变式强化题。`
      : `我刚完成了这套练习（正确率 ${overallPct}%，已答 ${info.answered}/${info.total} 题），请帮我做进阶拔高训练。`;
    const drillBtn = el('button', 'sf-btn-primary', weakTopics.length ? `针对薄弱点出强化题 (${weakTopics.length}项)` : '继续进阶强化训练');
    drillBtn.type = 'button';
    drillBtn.addEventListener('click', async () => {
      let sent = false;
      if (ctx.onSubmitMessage) {
        try { sent = await ctx.onSubmitMessage('薄弱点强化', drillPrompt); } catch { sent = false; }
      }
      if (!sent && ctx.onAsk) ctx.onAsk('薄弱点强化', drillPrompt);
    });
    foot.appendChild(drillBtn);
    rep.appendChild(foot);
    root.appendChild(rep);
  }

  paint();
  return root;
}
