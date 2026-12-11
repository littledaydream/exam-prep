'use strict';
/* 這題會考 遊戲化機制：五科等級（成績單）、今日答案卡、下課 10 分鐘快答、會考倒數（黑板）。
   全部存在本機（DB.d.g），由 app.js 的 record() / home() / route() 呼叫。 */
const Fun = (() => {
  // 會考五科；英語把閱讀與聽力合併計算
  const GROUPS = [
    { key: 'zh', name: '國文', short: '國', ids: ['chinese'] },
    { key: 'en', name: '英語', short: '英', ids: ['english-reading', 'english-listening'] },
    { key: 'ma', name: '數學', short: '數', ids: ['math'] },
    { key: 'so', name: '社會', short: '社', ids: ['social'] },
    { key: 'sc', name: '自然', short: '自', ids: ['science'] },
  ];
  // 題庫「答對過的不重複題數」占比 → 等級
  const LADDER = [['C', 0], ['B', 0.05], ['B+', 0.15], ['B++', 0.30], ['A', 0.45], ['A+', 0.65], ['A++', 0.85]];
  const GOALS = [10, 20, 40, 80];
  const QUICK_SUBJ = ['chinese', 'social', 'science'];  // 純文字短題較多的科目
  const DEFAULT_EXAM = '2027-05-15';                     // 116 年會考預設日期，公布後可自行修改

  const dayKey = (t = Date.now()) => new Date(t).toLocaleDateString('sv');
  function g() {
    const d = DB.d;
    d.g ??= {};
    const G = d.g;
    G.days ??= {}; G.goal ??= 20; G.sheet ??= { day: '', k: [] }; G.best ??= 0; G.exam ??= DEFAULT_EXAM; G.gr ??= {};
    if (G.sheet.day !== dayKey()) G.sheet = { day: dayKey(), k: [] };
    return G;
  }
  const streak = () => {
    const G = g(); let n = 0, t = Date.now();
    if ((G.days[dayKey(t)] || 0) < G.goal) t -= DAY;
    while ((G.days[dayKey(t)] || 0) >= G.goal) { n++; t -= DAY; }
    return n;
  };

  /* ---------- 等級 ---------- */
  function groupStat(G0) {
    const tot = G0.ids.reduce((s, id) => s + (subjMeta(id)?.n || 0), 0);
    const ok = Object.values(DB.d.a).filter(a => a.ok && G0.ids.includes(a.s)).length;
    const f = tot ? ok / tot : 0;
    const li = LADDER.reduce((i, [, at], k) => (f >= at ? k : i), 0);
    const nx = LADDER[li + 1];
    return { ok, tot, li, grade: LADDER[li][0], need: nx ? Math.max(1, Math.ceil(nx[1] * tot) - ok) : 0, next: nx?.[0] };
  }
  const summary = stats => {
    const a = stats.filter(s => s.li >= 4).length, b = stats.filter(s => s.li >= 1 && s.li < 4).length, c = 5 - a - b;
    return [a && `${a}A`, b && `${b}B`, c && `${c}C`].filter(Boolean).join('');
  };

  /* ---------- 提示 ---------- */
  function toast(html) {
    document.querySelectorAll('.cf-toast').forEach(t => t.remove());   // 新提示取代舊的（升級優先於塗滿）
    const el = document.createElement('div');
    el.className = 'cf-toast'; el.innerHTML = html;
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('on'));
    setTimeout(() => { el.classList.remove('on'); setTimeout(() => el.remove(), 400); }, 2600);
  }

  /* ---------- 每次作答 ---------- */
  function onRecord(sid, choice) {
    const G = g(), k = dayKey(), was = G.days[k] || 0;
    G.days[k] = was + 1;
    if (G.sheet.k.length < 80) G.sheet.k.push(choice);
    const grp = GROUPS.find(x => x.ids.includes(sid));
    let up = null;
    if (grp && S.idx) {
      const st = groupStat(grp), prev = G.gr[grp.key] ?? st.li;
      if (st.li > prev) up = `${grp.name}升到 <b>${st.grade}</b>`;
      G.gr[grp.key] = Math.max(prev, st.li);
    }
    DB.save();
    if (up) toast(up);
    else if (was < G.goal && was + 1 >= G.goal) toast(`今天的答案卡塗滿了・連續 <b>${streak()}</b> 天`);
  }

  /* ---------- 首頁 ---------- */
  function countdown() {
    const G = g(), gr = typeof curGrade === 'function' ? curGrade() : 'all';
    let week = 0; for (let i = 0; i < 7; i++) week += G.days[dayKey(Date.now() - i * DAY)] || 0;
    if (gr !== 'all') {
      const tag = gr === '7' ? '國一打基礎' : '國二累積實力';
      const msg = week ? `這週已經累積寫了 ${week} 題，穩穩推進超棒的！` : '今天先隨手寫 5 題，輕鬆熟悉會考題感吧';
      return `<div class="cf-board">
        <div class="cf-board-l">${tag}</div>
        <div class="cf-board-n">${week}<span>題／週</span></div>
        <div class="cf-board-s">${esc(msg)}</div>
        <i class="cf-chalk" aria-hidden="true"></i></div>`;
    }
    const d = new Date(G.exam + 'T08:00:00');
    const left = Math.ceil((d - Date.now()) / DAY);
    const roc = d.getFullYear() - 1911;
    const total = S.idx.subjects.reduce((s, x) => s + x.n, 0), done = Object.keys(DB.d.a).length;
    const rounds = left > 0 ? ((done + (week / 7) * left) / total) : 0;
    const pace = !week ? '這週還沒開始，今天先寫幾題吧'
      : rounds >= 1 ? `照這週的速度，考前可以把題庫寫完 ${rounds.toFixed(1)} 輪`
      : `照這週的速度只寫得完 ${Math.round(rounds * 100)}%，每天多 ${Math.ceil((total - done) / Math.max(1, left) - week / 7)} 題就追得上`;
    return `<div class="cf-board">
      <div class="cf-board-l">距 ${roc} 年會考</div>
      <div class="cf-board-n">${left > 0 ? left : 0}<span>天</span></div>
      <div class="cf-board-s">${esc(pace)}</div>
      <label class="cf-board-d">${d.getMonth() + 1}/${d.getDate()} <input type="date" id="cf-date" value="${G.exam}" aria-label="會考日期"></label>
      <i class="cf-chalk" aria-hidden="true"></i></div>`;
  }
  function report() {
    const stats = GROUPS.map(groupStat);
    const low = stats.map((s, i) => ({ ...s, i })).filter(s => s.next).sort((a, b) => a.li - b.li || a.need - b.need)[0];
    return `<div class="cf-report">
      <div class="cf-report-h"><span>能力等級（題庫試算）</span><b>${summary(stats)}</b></div>
      <table><tr>${GROUPS.map(x => `<th>${x.name}</th>`).join('')}</tr>
        <tr>${stats.map(s => `<td class="g${s.li}">${s.grade}</td>`).join('')}</tr></table>
      <div class="cf-report-f">${low ? `${GROUPS[low.i].name}再答對 ${low.need} 題就升 ${low.next}` : '五科都是 A++'}<span>答對過的題數占題庫比例換算，非官方成績</span></div>
    </div>`;
  }
  function sheet() {
    const G = g(), n = G.goal, picks = G.sheet.k, today = G.days[dayKey()] || 0, st = streak();
    const rows = Array.from({ length: n }, (_, i) => `<div class="cf-row"><em>${i + 1}</em>${['A', 'B', 'C', 'D'].map(k =>
      `<span class="${picks[i] === k ? 'on' : ''}">${k}</span>`).join('')}</div>`).join('');
    return `<div class="cf-sheet">
      <div class="cf-sheet-h"><b>今日答案卡</b><span>${Math.min(today, n)} / ${n}</span></div>
      <div class="cf-grid">${rows}</div>
      <div class="cf-sheet-f"><span>每天
        <select id="cf-goal" aria-label="每日目標題數">${GOALS.map(v => `<option ${v === n ? 'selected' : ''}>${v}</option>`).join('')}</select> 題</span>
        <span>${st ? `連續 ${st} 天塗滿` : '塗滿一張就開始累積天數'}</span></div>
    </div>`;
  }
  function homeCard() {
    const G = g();
    return `<section class="cf">
      ${countdown()}
      ${report()}
      ${sheet()}
      <a class="cf-break" href="#/break"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a6 6 0 0 0-6 6v4l-2 3h16l-2-3V9a6 6 0 0 0-6-6zM10 19a2 2 0 0 0 4 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>
        <span class="grow"><b>下課 10 分鐘</b><small>60 秒快答・最高 ${G.best} 題</small></span><span aria-hidden="true">›</span></a>
    </section>`;
  }
  function bindHome() {
    const s = $('#cf-goal'), d = $('#cf-date');
    if (s) s.onchange = () => { g().goal = +s.value; DB.save(); home(); };
    if (d) d.onchange = () => { if (d.value) { g().exam = d.value; DB.save(); home(); } };
  }

  /* ---------- 下課 10 分鐘 ---------- */
  let timer = null;
  const fits = q => q.op && Object.keys(q.op).length === 4 && !q.fg && !q.pf && !q.hs && q.an && q.an.length === 1
    && (q.st || '').length <= 90 && Object.values(q.op).every(v => v && v.length <= 34)
    // 排除擷取失敗的亂碼，以及下標遺失的化學式（例如 C₂H₆ 變成 CH26）
    && ![q.st, ...Object.values(q.op)].some(t => garbled(t) || /[A-Z][a-z]?\s*\d|\d\s*[A-Z][a-z]?\d/.test(t));
  const BELL = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a6 6 0 0 0-6 6v4l-2 3h16l-2-3V9a6 6 0 0 0-6-6zM10 19a2 2 0 0 0 4 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
  async function quick() {
    clearInterval(timer);
    await getIndex(); setTop('下課 10 分鐘', '#/');
    const G = g(), gr = typeof curGrade === 'function' ? curGrade() : 'all';
    const gLabel = typeof GRADE_INFO !== 'undefined' ? GRADE_INFO[gr].full : '全部範圍';
    view(`<div class="cf-quick-intro">
        <div class="cf-bell">${BELL}</div>
        <h2>鐘響前，能答幾題？</h2>
        <p>國文、社會、自然的短題混在一起出（目前年級：<b>${esc(gLabel)}</b>）。60 秒內盡量答，答錯不扣時間，錯的題目會自動收進錯題本。</p>
        <div class="cf-quick-best"><span>最高紀錄</span><b>${G.best}</b><span>題</span></div>
        <button class="btn primary block" id="go">開始</button></div>`);
    $('#go').onclick = async () => {
      $('#go').disabled = true; $('#go').textContent = '準備題目中…';
      const lists = await Promise.all(QUICK_SUBJ.map(id => getSubj(id).then(sj => sj.list.filter(fits).map(q => ({ q, sid: id })))));
      const all = lists.flat();
      const filtered = typeof inGrade === 'function' ? all.filter(x => inGrade(x.q, gr)) : all;
      run(shuffle(filtered.length >= 10 ? filtered : all));
    };
  }
  function run(pool) {
    const R = { combo: 0, top: 0, ok: 0, n: 0, i: 0, end: Date.now() + 60000, lock: false };
    const here = location.hash, name = id => subjMeta(id)?.name || '';
    const clock = () => Math.max(0, Math.ceil((R.end - Date.now()) / 1000));
    const draw = () => {
      const x = pool[R.i % pool.length], q = x.q, left = clock();
      view(`<div class="cf-qhead"><span class="cf-qclock" id="cf-t">0:${String(left).padStart(2, '0')}</span>
          <span class="cf-qscore">答對 <b>${R.ok}</b>${R.combo >= 2 ? `<em>連對 ${R.combo}</em>` : ''}</span></div>
        <div class="cf-ruler"><i id="cf-tb" style="width:${(left / 60) * 100}%"></i></div>
        <div class="card cf-qcard"><div class="cf-qsub">${esc(name(x.sid))}・${q.y} 年第 ${q.no} 題</div><div class="stem">${esc(q.st)}</div>
          <div class="cf-opts">${Object.entries(q.op).map(([k, v]) => `<button class="opt" data-k="${k}"><b>${k}</b><span>${esc(v)}</span></button>`).join('')}</div></div>`);
      document.querySelectorAll('.cf-opts .opt').forEach(b => b.onclick = () => {
        if (R.lock) return; R.lock = true;
        const right = record(q, x.sid, b.dataset.k);
        R.n++;
        document.querySelectorAll('.cf-opts .opt').forEach(o => { if (isRight(q, o.dataset.k)) o.classList.add('right'); });
        if (right) { R.ok++; R.combo++; R.top = Math.max(R.top, R.combo); } else { b.classList.add('wrong'); R.combo = 0; }
        setTimeout(() => { R.lock = false; R.i++; if (!clock()) return over(); draw(); }, right ? 450 : 1100);
      });
    };
    const over = () => {
      clearInterval(timer);
      const G = g(), prev = G.best, rec = R.ok > prev;
      if (rec) { G.best = R.ok; DB.save(); }
      view(`<div class="cf-quick-intro">
          <div class="cf-bell ring">${BELL}</div>
          <h2>鐘響了</h2>
          <div class="cf-quick-best"><span>這節答對</span><b>${R.ok}</b><span>題</span></div>
          <p>${rec ? '刷新最高紀錄。' : `最高紀錄 ${prev} 題。`}共答 ${R.n} 題，最長連對 ${R.top} 題。</p>
          <div class="btns"><button class="btn primary" id="again">再一節</button><a class="btn" href="#/wrong">看錯題本</a></div></div>`);
      $('#again').onclick = () => run(shuffle(pool));
    };
    clearInterval(timer);
    timer = setInterval(() => {
      if (location.hash !== here) return clearInterval(timer);
      const left = clock(), t = $('#cf-t'), tb = $('#cf-tb');
      if (t) t.textContent = `0:${String(left).padStart(2, '0')}`;
      if (tb) tb.style.width = `${(left / 60) * 100}%`;
      if (!left && !R.lock) over();
    }, 250);
    draw();
  }

  return { onRecord, homeCard, bindHome, quick, toast };
})();
