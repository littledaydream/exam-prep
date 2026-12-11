'use strict';
/* Hi治療師 日常激勵機制：彈力帶阻力等級、每日練習目標、復健你的病人、血氧快問快答。
   全部存在本機（DB.d.g），由 app.js 的 record() / home() / result() / route() 呼叫。 */
const Fun = (() => {
  const BANDS = [
    { name: '黃色', c: '#f2d43b', at: 0 }, { name: '紅色', c: '#d95448', at: 50 }, { name: '綠色', c: '#3d9968', at: 150 },
    { name: '藍色', c: '#4878bd', at: 300 }, { name: '深褐', c: '#5c4335', at: 600 }, { name: '銀色', c: '#a6acb5', at: 1000 },
    { name: '金色', c: '#d4a930', at: 1600 },
  ];
  const GOALS = [10, 20, 40, 80];
  const NAMES = ['王伯伯', '林阿姨', '陳小弟', '張奶奶', '李先生', '黃小姐'];
  const STAGES = ['臥床', '坐起', '助行', '獨走', '出院'];
  const LEVEL_N = 10, PASS = 8, MAX = STAGES.length - 1;

  const dayKey = (t = Date.now()) => new Date(t).toLocaleDateString('sv');
  function g() {
    const d = DB.d;
    if (!d.g) {
      const ok = Object.values(d.a).reduce((s, a) => s + (a.n - a.w), 0);
      d.g = { ok, days: {}, goal: 20, rehab: {}, spo2: {} };
    }
    d.g.days ??= {}; d.g.rehab ??= {}; d.g.spo2 ??= {}; d.g.goal ??= 20;
    return d.g;
  }
  const bandIdx = ok => BANDS.reduce((i, b, k) => (ok >= b.at ? k : i), 0);
  function streak() {
    const G = g(); let n = 0, t = Date.now();
    if ((G.days[dayKey(t)] || 0) < G.goal) t -= DAY;
    while ((G.days[dayKey(t)] || 0) >= G.goal) { n++; t -= DAY; }
    return n;
  }

  /* ---------- 小圖 ---------- */
  const band = (c, w = 56) => `<span class="fx-band" style="--c:${c};width:${w}px"></span>`;
  const ICON = {
    monitor: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M6 12h3l1.5-3 2 6 1.5-3H18M9 21h6M12 17v4"/></svg>',
    bed: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6v13M3 15h18v4M21 15v-3a3 3 0 0 0-3-3h-7v6"/><circle cx="7" cy="11" r="2"/></svg>',
  };

  /* ---------- 提示 ---------- */
  function toast(html) {
    document.querySelectorAll('.fx-toast').forEach(t => t.remove());
    const el = document.createElement('div');
    el.className = 'fx-toast'; el.innerHTML = html;
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('on'));
    setTimeout(() => { el.classList.remove('on'); setTimeout(() => el.remove(), 400); }, 2600);
  }

  /* ---------- 每次作答 ---------- */
  function onRecord(ok) {
    const G = g(), k = dayKey(), before = bandIdx(G.ok), was = G.days[k] || 0;
    G.days[k] = was + 1;
    if (ok) G.ok++;
    DB.save();
    const after = bandIdx(G.ok);
    if (after > before) toast(`${band(BANDS[after].c, 36)}阻力升級：換上${BANDS[after].name}彈力帶`);
    else if (was < G.goal && was + 1 >= G.goal) toast(`今日目標達成（${G.goal} 題）・連續 ${streak()} 天`);
  }

  /* ---------- 首頁：今日練習紀錄 ---------- */
  function homeCard() {
    const G = g(), bi = bandIdx(G.ok), B = BANDS[bi], nx = BANDS[bi + 1];
    const today = G.days[dayKey()] || 0, st = streak();
    const prog = nx ? pct(G.ok - B.at, nx.at - B.at) : 100;
    return `<section class="fx-form">
      <div class="fx-form-h"><b>今日練習紀錄</b><span>${new Date().toLocaleDateString('zh-TW')}</span></div>
      <div class="fx-body">
        <div class="fx-bandrow">${band(B.c)}<b>${B.name}彈力帶</b><span class="fx-lv">Lv.${bi + 1}</span></div>
        <div class="fx-meter"><i style="width:${prog}%"></i></div>
        <div class="mute small" style="margin-top:6px">${nx ? `累計答對 ${G.ok} 題，再 ${nx.at - G.ok} 題升級${nx.name}彈力帶` : `累計答對 ${G.ok} 題，已達最高阻力等級`}</div>
        <div class="fx-daily">
          <span>今日已寫 <b>${today}</b> / <select id="fun-goal" aria-label="每日目標題數">${GOALS.map(n => `<option ${n === G.goal ? 'selected' : ''}>${n}</option>`).join('')}</select> 題</span>
          <span>${st ? `連續 <b>${st}</b> 天達標` : '完成今日目標即累計天數'}</span>
        </div>
      </div>
      <div class="fx-actions">
        <a class="fx-link" href="#/rehab">${ICON.bed}<span class="grow"><b>復健你的病人</b><small>${rehabDone()} 位已出院</small></span><span aria-hidden="true">›</span></a>
        <a class="fx-link" href="#/spo2">${ICON.monitor}<span class="grow"><b>血氧快問快答</b><small>60 秒・最高 ${G.spo2[prof()] || 0} 題</small></span><span aria-hidden="true">›</span></a>
      </div>
    </section>`;
  }
  function bindHome() {
    const s = $('#fun-goal');
    if (s) s.onchange = () => { g().goal = +s.value; DB.save(); home(); };
  }

  /* ---------- 復健你的病人 ---------- */
  const rehabKey = sid => g().rehab[sid] || (g().rehab[sid] = { stage: 0, stars: [] });
  function rehabDone() {
    const P = S.idx?.professions.find(p => p.name === prof());
    return P ? P.subjects.filter(s => (g().rehab[s.id]?.stage || 0) >= MAX).length : 0;
  }
  const fim = stage => 18 + Math.round((Math.min(stage, MAX) / MAX) * 108);
  const steps = stage => `<ol class="fx-steps">${STAGES.map((t, k) => `<li class="${k < stage || stage >= MAX ? 'done' : k === stage ? 'now' : ''}">${t}</li>`).join('')}</ol>`;
  async function rehab() {
    const idx = await getIndex(); setTop('復健你的病人', '#/');
    const P = idx.professions.find(p => p.name === prof()) || idx.professions[0];
    view(`<p class="mute small">每一科是一位復健個案。每關 ${LEVEL_N} 題（每題作答立即看詳解），答對 ${PASS} 題就進步一階；${MAX} 關都過即可順利出院。</p>
      ${P.subjects.map((s, i) => {
        const R = rehabKey(s.id), done = R.stage >= MAX, f = fim(R.stage), bed = String(i + 1).padStart(2, '0');
        return `<a class="fx-bedcard${done ? ' out' : ''}" href="${done ? '#/rehab' : `#/rehab/${s.id}`}" ${done ? 'data-done="1"' : ''}>
          <div class="fx-bed-h"><span>${esc(P.name.replace('治療師', ''))}治療科</span><span>床號 <b>${bed}</b></span></div>
          <div class="fx-bed-b">
            <div class="fx-bed-name"><b>${NAMES[i % NAMES.length]}</b><span>科目：${esc(s.name)}</span></div>
            <span class="chip" style="align-self:start;margin:0">${s.n} 題</span>
            <div class="fx-bed-fim"><span>FIM</span><div class="fx-meter"><i style="width:${pct(f - 18, 108)}%"></i></div><b>${f}</b><span>/126</span></div>
            ${steps(R.stage)}
            <div class="fx-bed-f">${done ? '<span class="fx-stamp">已出院</span>' : `<span>第 ${R.stage + 1} / ${MAX} 關（每題即看詳解）</span><span class="fx-go">開始治療 ›</span>`}</div>
          </div></a>`;
      }).join('')}`);
    document.querySelectorAll('[data-done]').forEach(a => a.onclick = e => { e.preventDefault(); toast('這位病人已經康復出院囉'); });
  }
  async function rehabStart(sid) {
    await getIndex(); const sj = await getSubj(sid), meta = subjMeta(sid);
    const R = rehabKey(sid); if (R.stage >= MAX) return (location.hash = '#/rehab');
    const P = S.idx.professions.find(p => p.subjects.some(s => s.id === sid));
    const name = NAMES[P.subjects.findIndex(s => s.id === sid) % NAMES.length];
    const score = q => { const a = DB.d.a[q.id]; return !a ? 2 : a.ok ? 0 : 1; };
    const ids = shuffle(sj.list.slice()).sort((a, b) => score(b) - score(a)).slice(0, LEVEL_N).map(q => q.id);
    history.replaceState(null, '', '#/rehab');
    startSession({ sid, ids, title: `${name}・第 ${R.stage + 1} 關（${meta.name}）`, mode: 'p', limit: 0, back: '#/rehab', rehab: { sid, name, stage: R.stage } });
  }
  function rehabResult(ss, ok) {
    if (!ss.rehab) return '';
    const R = rehabKey(ss.rehab.sid), pass = ok >= PASS;
    if (!ss.rehabDone) {
      ss.rehabDone = true; ss.rehabPass = pass;
      if (pass && R.stage === ss.rehab.stage) { R.stars[R.stage] = Math.max(R.stars[R.stage] || 0, ok); R.stage++; }
      DB.save(); saveSess();
    }
    const st = Math.min(R.stage, MAX), out = R.stage >= MAX;
    const head = ss.rehabPass ? (out ? `${esc(ss.rehab.name)}康復出院` : `${esc(ss.rehab.name)}進步到「${STAGES[st]}」`) : `${esc(ss.rehab.name)}還需要再練習`;
    const note = ss.rehabPass ? `FIM ${fim(R.stage)} / 126` : `答對 ${PASS} 題才能過關，再陪他練習一次`;
    return `<div class="fx-bedcard fx-bed-result"><div class="fx-bed-h"><span>治療結果</span><span>${ok} / ${LEVEL_N}</span></div>
      <div class="fx-bed-b"><div class="fx-bed-name"><b>${head}</b><span>${note}</span></div>${steps(R.stage)}
      ${out && ss.rehabPass ? '<div class="fx-bed-f"><span class="fx-stamp">已出院</span></div>' : ''}</div></div>`;
  }

  /* ---------- 血氧快問快答 ---------- */
  let timer = null;
  const fits = q => q.op && Object.keys(q.op).length === 4 && !q.fg && !q.originalImage && !q.ctx?.length && q.an && q.an !== '*'
    && (q.st || '').length <= 90 && Object.values(q.op).every(v => v && v.length <= 34);
  const ECG = 'M0 20h14l3-3 3 3h6l2 4 3-20 3 24 2-8h8l4-4 4 4h18';
  const PLETH = 'M0 20c6 0 8-16 14-16s6 8 10 8 6-4 9-4 5 12 11 12h12';
  function monitor(spo2, hr, left, combo) {
    const low = spo2 < 94;
    return `<div class="fx-mon${low ? ' low' : ''}">
      <div class="fx-mon-top"><span>ROOM 01</span><span>${low ? '<b class="fx-alarm">SpO₂ 注意</b>' : '呼吸平穩'}</span><span id="fun-t">${left === null ? '--:--' : `00:${String(left).padStart(2, '0')}`}</span></div>
      <div class="fx-mon-row ecg"><svg viewBox="0 0 160 30" preserveAspectRatio="none"><path pathLength="100" d="${ECG}"/><path pathLength="100" d="${ECG}" transform="translate(80 0)"/></svg>
        <div class="fx-mon-num"><small>HR <em>bpm</em></small><b>${hr}</b></div></div>
      <div class="fx-mon-row pleth"><svg viewBox="0 0 160 30" preserveAspectRatio="none"><path pathLength="100" d="${PLETH}"/><path pathLength="100" d="${PLETH}" transform="translate(60 0)"/><path pathLength="100" d="${PLETH}" transform="translate(120 0)"/></svg>
        <div class="fx-mon-num"><small>SpO₂ <em>%</em></small><b>${spo2}</b></div></div>
      <div class="fx-mon-bot"><span>目標維持 ≥ 90%</span><span>${combo >= 2 ? `連對 ×${combo}` : '&nbsp;'}</span></div>
    </div>`;
  }
  async function spo2() {
    clearInterval(timer);
    const idx = await getIndex(); setTop('血氧快問快答', '#/');
    const P = idx.professions.find(p => p.name === prof()) || idx.professions[0], G = g();
    view(`${monitor(99, 72, null, 0)}
      <div class="card fx-brief"><p>60 秒短題快答挑戰：答錯一題血氧下降 2%、心跳加快，低於 90% 即結束；連續答對能讓心跳恢復平穩。</p>
      <p class="mute small">題目從「${esc(P.name)}」各科隨機抽出・最高紀錄 ${G.spo2[P.name] || 0} 題</p>
      <button class="btn primary block" id="go">開始挑戰</button></div>`);
    $('#go').onclick = async () => {
      $('#go').disabled = true; $('#go').textContent = '準備題目中…';
      const lists = await Promise.all(P.subjects.map(s => getSubj(s.id).then(sj => sj.list.map(q => ({ q, sid: s.id })))));
      const pool = shuffle(lists.flat().filter(x => fits(x.q)));
      run(P.name, pool);
    };
  }
  function run(pname, pool) {
    const R = { spo2: 99, hr: 72, combo: 0, best: 0, ok: 0, n: 0, i: 0, end: Date.now() + 60000, lock: false };
    const here = location.hash, clock = () => Math.max(0, Math.ceil((R.end - Date.now()) / 1000));
    const draw = () => {
      const x = pool[R.i % pool.length], q = x.q;
      view(`${monitor(R.spo2, R.hr, clock(), R.combo)}
        <div class="card"><div class="stem">${esc(q.st)}</div>
          <div class="fun-opts">${Object.entries(q.op).map(([k, v]) => `<button class="opt" data-k="${k}"><b>${k}</b><span>${esc(v)}</span></button>`).join('')}</div></div>
        <p class="mute small" style="text-align:center">已答 ${R.n} 題・答對 ${R.ok} 題</p>`);
      document.querySelectorAll('.fun-opts .opt').forEach(b => b.onclick = () => {
        if (R.lock) return; R.lock = true;
        const right = record(q, x.sid, b.dataset.k);
        R.n++;
        document.querySelectorAll('.fun-opts .opt').forEach(o => { if (isRight(q, o.dataset.k)) o.classList.add('right'); });
        if (right) { R.ok++; R.combo++; R.best = Math.max(R.best, R.combo); R.hr = Math.max(64, R.hr - 2); }
        else { b.classList.add('wrong'); R.combo = 0; R.spo2 -= 2; R.hr = Math.min(140, R.hr + 9); }
        setTimeout(() => { R.lock = false; R.i++; if (R.spo2 < 90) return over('血氧低於 90%'); if (!clock()) return over('時間到'); draw(); }, right ? 450 : 1100);
      });
    };
    const over = why => {
      clearInterval(timer);
      const G = g(), prev = G.spo2[pname] || 0, rec = R.ok > prev;
      if (rec) { G.spo2[pname] = R.ok; DB.save(); }
      view(`<div class="fx-form fx-report">
          <div class="fx-form-h"><b>挑戰結果</b><span>${why}</span></div>
          <table><tr><th>答對</th><td><b>${R.ok}</b> 題${rec ? '<span class="fx-stamp sm">新紀錄</span>' : ''}</td></tr>
            <tr><th>作答</th><td>${R.n} 題</td></tr><tr><th>最長連對</th><td>${R.best} 題</td></tr>
            <tr><th>結束時 SpO₂</th><td>${R.spo2}%</td></tr><tr><th>最高紀錄</th><td>${Math.max(prev, R.ok)} 題</td></tr></table></div>
        <div class="btns"><button class="btn primary" id="again">再玩一次</button><a class="btn" href="#/wrong">看錯題詳解</a></div>`);
      $('#again').onclick = () => run(pname, shuffle(pool));
    };
    clearInterval(timer);
    timer = setInterval(() => {
      if (location.hash !== here) return clearInterval(timer);
      const left = clock(), t = $('#fun-t');
      if (t) t.textContent = `00:${String(left).padStart(2, '0')}`;
      if (!left && !R.lock) over('時間到');
    }, 250);
    draw();
  }

  return { onRecord, homeCard, bindHome, rehab, rehabStart, rehabResult, spo2 };
})();
