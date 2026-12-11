'use strict';
/* 國考準備器 PWA — 純前端，作答紀錄存在本機 localStorage */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const DAY = 864e5, SRS = [1, 3, 7, 14];

/* ---------- 儲存 ---------- */
const DB = {
  k: 'kk1',
  d: null,
  load() { try { this.d = JSON.parse(localStorage.getItem(this.k)) || {}; } catch { this.d = {}; } this.d.a ??= {}; this.d.r ??= {}; return this.d; },
  save() { try { localStorage.setItem(this.k, JSON.stringify(this.d)); } catch {} },
};
DB.load();
const RV = {
  explain: ['詳解有明確問題', 'real'], original: ['原卷轉錄或附圖缺漏', 'real'],
  check: ['專業內容待核對', 'real'], book: ['教科書說法不一', 'real'], doubt: ['官方答案理由存疑', 'real'],
  gift: ['官方送分或更正', 'info'], fig: ['需對照原卷', 'info'], law: ['法規、規範數字', 'info'],
  rare: ['出處冷門', 'info'], num: ['數據年齡年份', 'info'], term: ['名詞細節未查證', 'info'],
};
const RV_DESC = {
  explain: '包含選項判定、計算、術語或和原卷互相矛盾的地方。',
  original: '題目的附圖、數字或公式在網頁上顯示不完整。',
  check: '已有可定位的疑點，仍待對照適用的教材或指引。',
  book: '不同教科書對這題的說法不一致，詳解依官方答案撰寫，需專業審查。',
  doubt: '官方答案的理由不明確或與一般教科書有出入，需專業審查。',
  gift: '官方已公告送分或更正答案，作答時以更正後答案計分。',
  fig: '題目附圖或選項需對照原卷，詳解依原卷撰寫。',
  law: '涉及法規或規範數字，條文可能修正，請以最新版本為準。',
  rare: '題目出自特定教材或文獻，出處較少見。',
  num: '涉及發展年齡、比例、年份等數字，各書數值可能略有差異。',
  term: '模式名稱、學者、分類等記憶型細節，依官方答案撰寫，尚未逐一對照原典。',
};
const reviewType = q => q.reviewFinding?.type || q.rv;
const isRight = (q, c) => Boolean(c) && (q.an === '*' || (q.an || '').includes(c));
const isGift = q => q.an === '*' || (q.an || '').length > 1 || q.rv === 'gift';
const finalTxt = q => q.an === '*' ? '一律給分（選任何選項都算對）'
  : (q.an || '').length > 1 ? `${q.an.split('').join('、')} 都給分` : `以更正後答案 ${q.an} 計分`;

function record(q, sid, choice) {
  const ok = isRight(q, choice), a = DB.d.a[q.id] || { n: 0, w: 0 };
  a.n++; if (!ok) a.w++; a.c = choice; a.ok = ok; a.t = Date.now(); a.s = sid;
  DB.d.a[q.id] = a;
  const r = DB.d.r[q.id];
  if (!ok) DB.d.r[q.id] = { st: 0, due: Date.now() + DAY, s: sid };
  else if (r) { r.st++; if (r.st >= SRS.length) delete DB.d.r[q.id]; else r.due = Date.now() + SRS[r.st] * DAY; }
  DB.save();
  Fun.onRecord(ok);
  return ok;
}

/* ---------- 資料 ---------- */
const S = { idx: null, subj: {}, sess: null };
async function getIndex() {
  if (!S.idx) S.idx = await (await fetch('data/index.json')).json();
  return S.idx;
}
async function getSubj(id, refresh = false) {
  if (refresh || !S.subj[id]) {
    const idx = await getIndex();
    const list = await (await fetch(`data/${id}.json?v=${idx.version}`)).json();
    S.subj[id] = { list, map: Object.fromEntries(list.map(q => [q.id, q])) };
  }
  return S.subj[id];
}
async function resolveSess(ss) {
  await getIndex();
  if (ss.sid === 'mix') {
    const sids = ss.sids || S.idx.professions[0].subjects.map(s => s.id);
    const loaded = await Promise.all(sids.map(async id => [id, await getSubj(id)]));
    const map = {}, sidMap = {};
    for (const [id, sj] of loaded) for (const q of sj.list) { map[q.id] = q; sidMap[q.id] = id; }
    return { map, sidOf: qid => sidMap[qid] || sids[0] };
  }
  const sj = await getSubj(ss.sid);
  return { map: sj.map, sidOf: () => ss.sid, sj };
}
function subjMeta(id) { for (const p of S.idx.professions) for (const s of p.subjects) if (s.id === id) return { ...s, prof: p.name }; }
const prof = () => DB.d.prof || S.idx.professions[0].name;

/* ---------- 共用 UI ---------- */
function setTop(title, back) {
  $('#title').textContent = title;
  const b = $('#back'); b.hidden = !back; b.onclick = () => (back === true ? history.back() : (location.hash = back));
  const tab = location.hash.split('/')[1] || '';
  document.querySelectorAll('.tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === ({ '': 'home', s: 'home', practice: 'practice', cbt: 'cbt', wrong: 'wrong', stats: 'stats' }[tab] || '')));
  const ts = $('#top-search'); if (ts) ts.classList.toggle('on', tab === 'search');
}
const LOGO = `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c86a3c"/><stop offset="1" stop-color="#e3964a"/></linearGradient></defs><rect width="64" height="64" rx="15" fill="url(#lg)"/><rect x="15" y="11" width="34" height="42" rx="6" fill="#fffdf9"/>${[0, 1, 2].map(r => [0, 1, 2].map(c => `<circle cx="${24 + c * 8}" cy="${22 + r * 10}" r="3.2" ${c === [1, 0, 2][r] ? 'fill="#c86a3c"' : 'fill="none" stroke="#dfc2ab" stroke-width="1.6"'}/>`).join('')).join('')}<circle cx="47" cy="47" r="10" fill="#2e7d5b" stroke="#fffdf9" stroke-width="3"/><path d="M42.5 47l3.2 3.2 6-6.4" fill="none" stroke="#fffdf9" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const view = h => { $('#view').innerHTML = h; window.scrollTo(0, 0); };
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
function statOf(ids) {
  let n = 0, ok = 0;
  for (const id of ids) { const a = DB.d.a[id]; if (a) { n++; if (a.ok) ok++; } }
  return { n, ok };
}
const yearLabel = p => `${p.y} 年${p.se || ''}`;
function resumeBanner(onlyPractice = false) {
  try {
    const x = JSON.parse(sessionStorage.getItem('kk-sess'));
    if (!x || x.done || !x.ids?.length) return '';
    const isExam = x.cbt || x.mode === 'e';
    if (onlyPractice && isExam) return '';
    const ansN = Object.keys(x.picks || {}).length, peekN = Object.keys(x.peeked || {}).length;
    if (!isExam && !ansN && !peekN && !x.i) return '';
    return `<a class="card row resume" href="#/q" style="color:inherit">
      <div class="grow"><b>${isExam ? '模擬考進行中' : '繼續上次隨手練'}</b>
        <div class="mute small">${esc(x.title)}・${isExam ? `已答 ${ansN} / ${x.ids.length} 題` : `第 ${x.i + 1} / ${x.ids.length} 題（每題即看詳解）`}</div></div>
      <span class="btn primary small">${isExam ? '繼續考試' : '繼續寫題'}</span></a>`;
  } catch { return ''; }
}

/* ---------- 首頁 ---------- */
async function home() {
  const idx = await getIndex(); setTop('Hi治療師');
  const P = idx.professions.find(p => p.name === prof()) || idx.professions[0];
  const dueN = Object.values(DB.d.r).filter(r => r.due <= Date.now()).length;
  const totQ = P.subjects.reduce((a, s) => a + s.n, 0), totX = P.subjects.reduce((a, s) => a + s.x, 0);
  const yrs = P.subjects.flatMap(s => s.papers.map(p => p.y)), y0 = Math.min(...yrs), y1 = Math.max(...yrs);
  const allDone = Object.keys(DB.d.a).length;
  const needsReview = P.subjects.some(s => Object.values(s.priorityReview || {}).some(Boolean));
  view(`
    <section class="hero">
      <div class="hero-brand">${LOGO}<div><div class="hero-name">Hi治療師</div><div class="hero-sub">${esc(P.name)}・國考歷屆試題</div></div></div>
      <p class="hero-line">${y0 === y1 ? y0 : y0 + '–' + y1} 年考選部歷屆試題，隨手寫題立即看詳解，也可上機計時模擬考。</p>
      <div class="hero-stats"><div><b>${totQ.toLocaleString()}</b><span>題目</span></div><div><b>${totX.toLocaleString()}</b><span>詳解</span></div><div><b>${allDone.toLocaleString()}</b><span>我已作答</span></div></div>
      <div class="hero-cta"><a class="btn hero-main" href="#/practice">隨手練・看詳解</a><a class="btn hero-ghost" href="#/cbt">上機模擬考</a></div>
    </section>
    ${resumeBanner()}
    ${Fun.homeCard()}
    <div class="seg prof-tabs" role="group" aria-label="選擇類科">${idx.professions.map(p => `<button data-p="${esc(p.name)}" aria-pressed="${p.name === P.name}" class="${p.name === P.name ? 'on' : ''}">${esc(p.name)}</button>`).join('')}</div>
    ${needsReview ? '<a class="card row" href="#/review"><b class="grow">詳解優先覆核</b><span class="mute">›</span></a>' : ''}
    ${dueN ? `<a class="card row" href="#/wrong" style="color:inherit"><div class="grow"><b>今天有 ${dueN} 題該複習</b><div class="mute">錯題依記憶曲線排程・作答即看詳解</div></div><span class="btn primary small">複習</span></a>` : ''}
    <h2>科目題庫</h2>
    ${P.subjects.map(s => {
      const done = Object.values(DB.d.a).filter(a => a.s === s.id), ok = done.filter(a => a.ok).length;
      return `<a class="card" href="#/s/${s.id}" style="display:block;color:inherit">
        <div class="row"><h3 class="grow">${esc(s.name)}</h3><span class="mute small">${s.n} 題</span></div>
        <div class="mute small">已做 ${done.length} 題${done.length ? `・正確率 <span class="pct">${pct(ok, done.length)}%</span>` : ''}・詳解 ${s.x} 題</div>
        <div class="bar"><i style="width:${pct(done.length, s.n)}%"></i></div></a>`;
    }).join('')}
    <a class="card row" id="cap-entry" href="../cap/" hidden style="color:inherit"><div class="grow"><b>這題會考・國中教育會考（108–115 年）</b><div class="mute small">八屆 55 份官方試卷、原卷同步翻頁、英聽音軌與弱點分析</div></div><span class="btn">前往 →</span></a>
    <div class="card"><h3>離線使用</h3><p class="mute small" style="margin:4px 0 10px">先下載本類科的題庫，沒有網路時也能練習。看圖題的圖片會在看過後自動保存。</p>
      <button class="btn block" id="dl">下載「${esc(P.name)}」全部題庫</button><div id="dlmsg" class="mute small" style="margin-top:6px"></div></div>
    <p class="mute small">題目與答案來源：考選部考畢試題（依著作權法第9條，考試試題不受著作權保護）。詳解為AI協助撰寫，尚未全面經專業審查；有疑義的題目會標示原因（例如「教科書說法不一」），僅供參考。</p>`);
  document.querySelectorAll('.prof-tabs button').forEach(b => b.onclick = () => { DB.d.prof = b.dataset.p; DB.save(); home(); });
  Fun.bindHome();
  fetch('../cap/manifest.webmanifest', { method: 'HEAD' }).then(r => { if (r.ok && $('#cap-entry')) $('#cap-entry').hidden = false; }).catch(() => {});
  $('#dl').onclick = async e => {
    const button = e.currentTarget, m = $('#dlmsg');
    if (!navigator.serviceWorker?.controller) {
      m.textContent = '離線功能尚未就緒，請重新開啟本頁後再試。';
      return;
    }
    button.disabled = true;
    try {
      let i = 0;
      for (const s of P.subjects) {
        m.textContent = `下載中 ${++i}/${P.subjects.length}：${s.name}`;
        await getSubj(s.id, true);
      }
      m.textContent = '完成，已可離線使用。';
    } catch {
      m.textContent = '題庫下載未完成，請連上網路後再試。';
    } finally {
      button.disabled = false;
    }
  };
}

/* ---------- 隨手練（隨時寫・立即看詳解） ---------- */
async function practiceHub(presetSid) {
  const idx = await getIndex(); setTop('隨手練・即看詳解');
  const P = idx.professions.find(p => p.name === prof()) || idx.professions[0];
  const saved = (() => { try { return JSON.parse(localStorage.getItem('kk-prac')) || {}; } catch { return {}; } })();
  const validSid = id => id === 'mix' || P.subjects.some(s => s.id === id);
  let curSid = presetSid && validSid(presetSid) ? presetSid : validSid(saved.sid) ? saved.sid : 'mix';
  let pri = saved.pri || 'new';
  const yrs = P.subjects.flatMap(s => s.papers.map(p => p.y)), y1 = Math.max(...yrs);
  const MODES = [
    ['new', '優先練沒寫過的', '先刷未作答題目，寫完自動補齊'],
    ['weak', '弱點與錯題優先', '優先抽曾答錯與還不熟的題目'],
    ['latest', `最新年度優先`, `從 ${y1} 年往回按年度順序寫`],
    ['rand', '完全隨機抽題', '零碎時間隨手練手感'],
  ];
  view(`
    <div class="card prac-hero">
      <b>隨時寫・每題立即看答案與詳解</b>
      <div class="mute small" style="margin-top:4px">不計時、無交卷壓力。點選任一選項或按「直接看答案與詳解」立即展開解析，寫幾題算幾題，隨時可停。</div>
    </div>
    ${resumeBanner(true)}
    <div class="seg prof-tabs" role="group" aria-label="選擇類科">${idx.professions.map(p => `<button data-p="${esc(p.name)}" aria-pressed="${p.name === P.name}" class="${p.name === P.name ? 'on' : ''}">${esc(p.name)}</button>`).join('')}</div>
    <div class="card">
      <h3>1. 選擇科目範圍</h3>
      <select id="p-subj" style="margin-top:6px">
        <option value="mix" ${curSid === 'mix' ? 'selected' : ''}>全部科目混合（${esc(P.name)} ${P.subjects.length} 科）</option>
        ${P.subjects.map(s => {
          const doneN = Object.values(DB.d.a).filter(a => a.s === s.id).length;
          return `<option value="${s.id}" ${s.id === curSid ? 'selected' : ''}>${esc(s.name)}（未寫 ${Math.max(0, s.n - doneN)} / ${s.n} 題）</option>`;
        }).join('')}
      </select>
      <h3 style="margin-top:14px">2. 出題偏好</h3>
      <div class="mode-pills" id="p-modes">
        ${MODES.map(([k, t, d]) => `<button type="button" class="mode-pill ${pri === k ? 'on' : ''}" data-pri="${k}"><b>${t}</b><small>${d}</small></button>`).join('')}
      </div>
      <h3 style="margin-top:12px">3. 每次題數（隨時可停）</h3>
      <select id="p-cnt" style="margin-top:6px">
        ${[[10, '10 題（零碎 5 分鐘）'], [20, '20 題（日常推薦）'], [40, '40 題'], [80, '80 題（連刷模式，隨時可停）']].map(([n, label]) =>
          `<option value="${n}" ${n === (saved.cnt || 20) ? 'selected' : ''}>${label}</option>`).join('')}
      </select>
      <button class="btn primary block" id="p-go" style="margin-top:14px">開始寫題（每題即看詳解）</button>
    </div>
    <h2>單科一鍵隨手練</h2>
    <div class="card list">
      ${P.subjects.map(s => {
        const done = Object.values(DB.d.a).filter(a => a.s === s.id), ok = done.filter(a => a.ok).length;
        return `<div class="item">
          <div class="grow"><b>${esc(s.name)}</b>
            <div class="mute small">已寫 ${done.length} / ${s.n} 題${done.length ? `・正確率 ${pct(ok, done.length)}%` : ''}</div></div>
          <div class="paper-actions">
            <button type="button" class="btn small soft" data-quick="${s.id}">隨手 20 題</button>
            <a class="btn small" href="#/s/${s.id}">歷屆／章節</a>
          </div>
        </div>`;
      }).join('')}
    </div>`);
  document.querySelectorAll('.prof-tabs button').forEach(b => b.onclick = () => { DB.d.prof = b.dataset.p; DB.save(); practiceHub(); });
  document.querySelectorAll('#p-modes .mode-pill').forEach(b => b.onclick = () => {
    pri = b.dataset.pri;
    document.querySelectorAll('#p-modes .mode-pill').forEach(x => x.classList.toggle('on', x === b));
  });
  async function launch(targetSid, count, modePri) {
    const sids = targetSid === 'mix' ? P.subjects.map(s => s.id) : [targetSid];
    const loaded = await Promise.all(sids.map(async id => [id, await getSubj(id)]));
    let pool = loaded.flatMap(([id, sj]) => sj.list.map(q => ({ q, sid: id })));
    if (modePri === 'new') {
      const sc = x => (!DB.d.a[x.q.id] ? 2 : !DB.d.a[x.q.id].ok ? 1 : 0);
      pool = shuffle(pool).sort((a, b) => sc(b) - sc(a));
    } else if (modePri === 'weak') {
      const sc = x => { const a = DB.d.a[x.q.id]; return !a ? 1 : !a.ok ? 3 : a.w ? 2 : 0; };
      pool = shuffle(pool).sort((a, b) => sc(b) - sc(a));
    } else if (modePri === 'latest') {
      pool.sort((a, b) => (b.q.y - a.q.y) || String(b.q.ex).localeCompare(String(a.q.ex)) || (a.q.no - b.q.no));
      const firstNew = pool.findIndex(x => !DB.d.a[x.q.id]);
      if (firstNew > 0) pool = pool.slice(firstNew).concat(pool.slice(0, firstNew));
    } else {
      pool = shuffle(pool);
    }
    const picked = pool.slice(0, Math.min(count, pool.length));
    if (modePri === 'new' || modePri === 'weak') shuffle(picked);
    const ids = picked.map(x => x.q.id);
    const label = targetSid === 'mix' ? `${P.name}混合` : subjMeta(targetSid).name;
    startSession({
      sid: targetSid,
      sids: targetSid === 'mix' ? sids : undefined,
      ids,
      title: `隨手練・${label}`,
      mode: 'p',
      limit: 0,
      back: '#/practice',
    });
  }
  $('#p-go').onclick = async () => {
    const btn = $('#p-go'); btn.disabled = true; btn.textContent = '準備題目中…';
    const targetSid = $('#p-subj').value, cnt = +$('#p-cnt').value;
    try { localStorage.setItem('kk-prac', JSON.stringify({ sid: targetSid, pri, cnt })); } catch {}
    await launch(targetSid, cnt, pri);
  };
  document.querySelectorAll('[data-quick]').forEach(b => b.onclick = async () => {
    b.disabled = true;
    await launch(b.dataset.quick, 20, 'new');
  });
}

async function reviewOverview(handoff = false) {
  const idx = await getIndex();
  setTop(handoff ? '待人工判定' : '詳解優先覆核', handoff ? '#/review' : '#/');
  const handoffCount = idx.professions.reduce((total, p) => total + p.subjects.reduce(
    (count, s) => count + (s.handoffCount || 0), 0), 0);
  const audits = [
    ['語言治療師與呼吸治療師', idx.explanationAudit],
    ['職能治療師與物理治療師', idx.ptOtReviewAudit],
  ];
  const auditStatus = audits.filter(([, audit]) => audit).map(([label, audit]) =>
    `<p class="mute small">${label}已掃描 ${audit.scanned.toLocaleString()} 題・${audit.papers} 份原卷</p>`).join('');
  const groups = idx.professions.map(p => {
    const subjects = p.subjects.filter(s => handoff ? s.handoffCount : Object.values(s.priorityReview || {}).some(Boolean));
    if (!subjects.length) return '';
    return `<h2>${esc(p.name)}</h2><div class="card list">${subjects.map(s => {
      if (handoff) return `<a class="item" href="#/s/${s.id}/audit/handoff"><b class="grow">${esc(s.name)}</b>
        <span class="pct">${s.handoffCount}</span></a>`;
      const counts = Object.entries(s.priorityReview);
      return `<a class="item" href="#/s/${s.id}/review"><div class="grow"><b>${esc(s.name)}</b>
        <div class="mute small">${counts.map(([key, n]) => `${RV[key][0]} ${n} 題`).join('・')}</div></div>
        <span class="pct">${counts.reduce((total, [, n]) => total + n, 0)}</span></a>`;
    }).join('')}</div>`;
  }).join('');
  if (handoff) {
    view(`<p class="mute small">${handoffCount} 題附有給分與查證資料，仍需確認題意、版本或命題依據。</p>
      ${groups || '<p class="empty">目前沒有待人工判定的題目</p>'}`);
    return;
  }
  view(`${auditStatus}<p class="mute small">依題目與詳解的一致性、原卷顯示和既有疑義列出。作答仍依官方答案計分。</p>
    ${handoffCount ? `<a class="card row" href="#/review/handoff"><b class="grow">待人工判定</b><span class="mute small">${handoffCount} 題</span></a>` : ''}
    <a class="card row" id="cap-review-entry" href="../cap/#/quality" hidden><b class="grow">國中教育會考覆核清單</b><span aria-hidden="true">›</span></a>
    ${groups || '<p class="empty">目前沒有優先覆核標記</p>'}`);
  fetch('../cap/manifest.webmanifest', { method: 'HEAD' }).then(r => {
    const link = $('#cap-review-entry');
    if (r.ok && link) link.hidden = false;
  }).catch(() => {});
}

async function reviewQuestions(id, selected, handoff = false) {
  await getIndex();
  const meta = subjMeta(id);
  const {list} = await getSubj(id);
  const path = `#/s/${id}/audit${handoff ? '/handoff' : ''}`;
  const pending = list.filter(q => RV[reviewType(q)]?.[1] === 'real' && (!handoff || q.reviewFinding?.handoff));
  const questions = selected ? pending.filter(q => q.id === selected) : pending;
  setTop(`${meta.name}・${handoff ? '待人工判定' : '逐題覆核'}`, selected ? path : handoff ? '#/review/handoff' : `#/s/${id}/review`);
  view(`<p class="mute small">${esc(meta.prof)}・${pending.length} 題${handoff ? '待人工判定' : '待審'}</p>
    ${questions.map(q => {
      const type = reviewType(q);
      const finding = q.reviewFinding;
      const [exam, category, paper] = q.id.split('-');
      const original = finding?.source || q.source ||
        `https://wwwq.moex.gov.tw/exam/wHandExamQandA_File.ashx?t=Q&code=${exam}&c=${category}&s=${paper}&q=1`;
      const links = [[original, '考選部原卷'], [finding?.answerSource, '官方給分來源'],
        [finding?.reference, '核對來源'], [q.ref, '觀念參考來源']];
      const seen = new Set();
      const sources = links.filter(([url]) => {
        if (!url?.startsWith('https://') || seen.has(url)) return false;
        seen.add(url);
        return true;
      }).map(([url, label]) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${label}</a>`);
      return `<article class="card review-question">
        <div class="row small"><b class="grow">${esc(yearLabel(q))}・第 ${q.no} 題</b><span class="chip">${RV[type][0]}</span></div>
        <p>${esc(finding?.note || q.rn || RV_DESC[type])}</p>
        <p class="small">官方給分 <strong>${esc(q.an === '*' ? '一律給分' : q.an.split('').join('、'))}</strong></p>
        ${finding?.handoff ? `<p class="small"><b>人工確認</b>　${esc(finding.handoff)}</p>` : ''}
        <details ${selected ? 'open' : ''}><summary>題目與現有詳解</summary>
          ${questionContext(q)}${questionPrompt(q)}
          <dl>${Object.entries(q.op).map(([key, value]) => `<dt>${key}　${esc(value || '請看圖')}</dt>
            ${q.o?.[key] ? `<dd>${esc(q.o[key])}</dd>` : ''}`).join('')}</dl>
          ${q.k ? `<p><b>觀念重點</b>　${esc(q.k)}</p>` : ''}
          ${q.w ? `<p><b>解題說明</b>　${esc(q.w)}</p>` : ''}
        </details>
        <div class="review-sources small">${sources.join('')}${selected ? '' : `<a href="${path}/${esc(q.id)}">單題連結</a>`}</div>
      </article>`;
    }).join('') || `<p class="empty">${selected ? '這題已離開待審清單，或題號有誤。' : '這科目前沒有待審題目。'}</p>`}`);
}

/* ---------- 科目頁 ---------- */
async function subject(id, tab = 'year') {
  await getIndex(); const meta = subjMeta(id); const sj = await getSubj(id);
  setTop(meta.name, '#/');
  const ids = sj.list.map(q => q.id), st = statOf(ids);
  const wrongIds = ids.filter(i => DB.d.a[i] && !DB.d.a[i].ok), newIds = ids.filter(i => !DB.d.a[i]);
  let body = '';
  if (tab === 'year') {
    body = `<p class="mute small" style="margin:-4px 0 8px">點選試卷或「邊寫邊看」可逐題立即對答案與看詳解（自動接續未做題號）；想計時測驗再點「模擬考」。</p>
      <div class="card list">${meta.papers.map(p => {
      const pid = sj.list.filter(q => q.ex === p.ex).map(q => q.id), s2 = statOf(pid);
      return `<a class="item" href="#/s/${id}/paper/${p.ex}"><div class="grow"><b>${yearLabel(p)}</b>
        <div class="mute small">${p.n} 題・已做 ${s2.n}${s2.n ? `・正確率 ${pct(s2.ok, s2.n)}%` : ''}${p.x ? `・詳解 ${p.x}` : ''}</div></div>
        <div class="paper-actions">
          <span class="btn small soft">${s2.n > 0 && s2.n < p.n ? '續寫詳解' : '邊寫邊看'}</span>
          <span class="btn small" data-exam="${p.ex}">模擬考</span>
        </div></a>`;
    }).join('')}</div>`;
  } else if (tab === 'review') {
    const by = {};
    for (const q of sj.list) {
      const key = reviewType(q);
      if (key) (by[key] ??= []).push(q.id);
    }
    const sec = (type, title, desc) => {
      const rows = Object.keys(RV).filter(k => RV[k][1] === type && by[k]).map(k => `<a class="item" href="#/s/${id}/rv/${k}"><div class="grow"><b>${RV[k][0]}</b>
        <div class="mute small">${RV_DESC[k]}</div></div><span class="pct">${by[k].length}</span><span class="mute">›</span></a>`).join('');
      return rows ? `<h2>${title}</h2><p class="mute small" style="margin-top:-6px">${desc}</p><div class="card list">${rows}</div>` : '';
    };
    const questionList = Object.keys(by).some(key => RV[key]?.[1] === 'real') ?
      `<a class="card row" href="#/s/${id}/audit"><b class="grow">逐題覆核清單</b><span aria-hidden="true">›</span></a>` : '';
    body = questionList + (sec('real', '優先覆核', '按類別練習可在作答後查看覆核原因。') + sec('info', '其他註記', '包含官方更正及出處提醒。'))
      || '<p class="empty">這科目前沒有待審或註記的題目</p>';
  } else {
    const byTopic = {};
    for (const q of sj.list) if (q.tp) (byTopic[q.tp] ??= []).push(q.id);
    body = meta.chapters.length ? meta.chapters.map(c => {
      const rows = c.topics.filter(t => byTopic[t]).map(t => {
        const s2 = statOf(byTopic[t]);
        return `<a class="item" href="#/s/${id}/topic/${encodeURIComponent(t)}"><div class="grow">${esc(t)}
          <div class="mute small">${byTopic[t].length} 題・已做 ${s2.n}${s2.n ? `・正確率 ${pct(s2.ok, s2.n)}%` : ''}</div></div><span class="btn small soft">即看詳解</span></a>`;
      }).join('');
      return rows ? `<h2>${esc(c.name)}</h2><div class="card list">${rows}</div>` : '';
    }).join('') || '<p class="empty">此科章節分類製作中</p>' : '<p class="empty">此科章節分類製作中</p>';
    const untagged = sj.list.length - Object.values(byTopic).reduce((s, a) => s + a.length, 0);
    if (untagged) body += `<p class="mute small">尚有 ${untagged} 題未分類（詳解製作中），請用「依年份」練習。</p>`;
  }
  view(`
    <div class="card"><div class="row"><div class="grow"><div class="mute small">${esc(meta.prof)}</div><b>${esc(meta.full)}</b></div></div>
      <div class="mute small" style="margin-top:4px">共 ${ids.length} 題・已做 ${st.n}・正確率 ${pct(st.ok, st.n)}%</div>
      <a class="btn primary block" style="margin-top:10px" href="#/s/${id}/rand">隨手練 20 題・每題即看詳解</a>
      <div class="btns">
        <a class="btn" href="#/s/${id}/new">只練沒做過的</a>
        <a class="btn" href="#/s/${id}/wrong">錯題重練（${wrongIds.length}）</a>
        <a class="btn" href="#/s/${id}/custom">依章節自由練</a>
        <a class="btn" href="#/cbt/${id}">上機模擬考</a>
      </div></div>
    <div class="seg"><button data-t="year" class="${tab === 'year' ? 'on' : ''}">依年份</button><button data-t="topic" class="${tab === 'topic' ? 'on' : ''}">依章節</button><button data-t="review" class="${tab === 'review' ? 'on' : ''}">待審註記</button></div>
    ${body}`);
  document.querySelectorAll('.seg button').forEach(b => b.onclick = () => (location.hash = `#/s/${id}${{ topic: '/topics', review: '/review' }[b.dataset.t] || ''}`));
  document.querySelectorAll('[data-exam]').forEach(b => b.onclick = e => { e.preventDefault(); e.stopPropagation(); location.hash = `#/exam/${id}/${b.dataset.exam}`; });
  S.newCount = newIds.length;
}

/* ---------- 依章節自由練 ---------- */
async function custom(id) {
  await getIndex(); const meta = subjMeta(id), sj = await getSubj(id);
  setTop('依章節自由練', `#/s/${id}`);
  const byTopic = {};
  for (const q of sj.list) if (q.tp) (byTopic[q.tp] ??= []).push(q);
  const saved = (() => { try { return JSON.parse(localStorage.getItem('kk-custom-' + id)) || {}; } catch { return {}; } })();
  const chs = meta.chapters.map(c => ({ ...c, topics: c.topics.filter(t => byTopic[t]) })).filter(c => c.topics.length);
  if (!chs.length) return view('<p class="empty">此科章節分類製作中，暫時無法依分類抽題。</p>');
  const years = [...new Set(sj.list.filter(q => q.tp).map(q => q.y))].sort((a, b) => b - a);
  const curMode = saved.mode === 'e' ? 'e' : 'p';
  view(`
    <div class="card"><h3>1. 選擇章節範圍</h3>
      <div class="btns" style="margin:6px 0"><button class="btn" id="all">全選</button><button class="btn" id="none">全不選</button></div>
      ${chs.map((c, ci) => `<details ${ci === 0 ? 'open' : ''}><summary><label><input type="checkbox" data-ch="${ci}"> <b>${esc(c.name)}</b></label>
        <span class="mute small">（${c.topics.reduce((s, t) => s + byTopic[t].length, 0)} 題）</span></summary>
        ${c.topics.map(t => `<label class="row small" style="padding:4px 0 4px 24px"><input type="checkbox" data-tp="${esc(t)}" data-ci="${ci}" ${saved.tp ? (saved.tp.includes(t) ? 'checked' : '') : ci === 0 ? 'checked' : ''}>
          <span class="grow">${esc(t)}</span><span class="mute">${byTopic[t].length} 題・${(() => { const s = statOf(byTopic[t].map(q => q.id)); return s.n ? pct(s.ok, s.n) + '%' : '未做'; })()}</span></label>`).join('')}
      </details>`).join('')}
    </div>
    <div class="card"><h3>2. 練習方式</h3>
      <label class="mute small">模式</label>
      <select id="mode"><option value="p" ${curMode === 'p' ? 'selected' : ''}>隨手練（每題立即看答案與詳解）</option><option value="e" ${curMode === 'e' ? 'selected' : ''}>計時考（交卷後再看答案）</option></select>
      <label class="mute small" style="display:block;margin-top:10px">年份範圍</label>
      <select id="yr"><option value="0">全部有分類的年份（${years.join('、')}）</option>${years.map(y => `<option value="${y}">${y} 年以後</option>`).join('')}</select>
      <label class="mute small" style="display:block;margin-top:10px">題數</label>
      <select id="cnt">${[10, 20, 40, 60, 80].map(n => `<option ${n === (saved.cnt || 20) ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <label class="mute small" style="display:block;margin-top:10px">抽題優先順序</label>
      <select id="pri"><option value="weak" ${saved.pri !== 'rand' ? 'selected' : ''}>優先抽答錯過、沒做過的</option><option value="rand" ${saved.pri === 'rand' ? 'selected' : ''}>完全隨機</option></select>
      <p class="mute small" id="info"></p>
      <button class="btn primary block" id="go">開始寫題</button>
    </div>`);
  const boxes = () => [...document.querySelectorAll('[data-tp]')];
  const sync = () => {
    document.querySelectorAll('[data-ch]').forEach(c => { const b = boxes().filter(x => x.dataset.ci === c.dataset.ch); c.checked = b.every(x => x.checked); c.indeterminate = !c.checked && b.some(x => x.checked); });
    const pool = pick(); const n = Math.min(+$('#cnt').value, pool.length);
    $('#info').textContent = `符合條件 ${pool.length} 題，將抽 ${n} 題${$('#mode').value === 'e' ? `，限時 ${Math.ceil(n * 0.75)} 分鐘` : '，每題作答立即顯示詳解'}。`;
    $('#go').disabled = !n;
  };
  const pick = () => { const sel = new Set(boxes().filter(b => b.checked).map(b => b.dataset.tp)), y = +$('#yr').value;
    return sj.list.filter(q => q.tp && sel.has(q.tp) && (!y || q.y >= y)); };
  document.querySelectorAll('[data-ch]').forEach(c => c.onchange = () => { boxes().filter(x => x.dataset.ci === c.dataset.ch).forEach(x => x.checked = c.checked); sync(); });
  document.querySelectorAll('[data-ch]').forEach(c => c.closest('label').onclick = e => e.stopPropagation());
  boxes().forEach(b => b.onchange = sync);
  ['yr', 'cnt', 'mode'].forEach(k => $('#' + k).onchange = sync);
  $('#all').onclick = () => { boxes().forEach(b => b.checked = true); sync(); };
  $('#none').onclick = () => { boxes().forEach(b => b.checked = false); sync(); };
  sync();
  $('#go').onclick = () => {
    const pool = pick(), n = Math.min(+$('#cnt').value, pool.length), mode = $('#mode').value, pri = $('#pri').value;
    let ids;
    if (pri === 'weak') {
      const score = q => { const a = DB.d.a[q.id]; return !a ? 1 : a.ok ? 0 : 2; };
      ids = shuffle(pool.slice()).sort((a, b) => score(b) - score(a)).slice(0, n).map(q => q.id);
      shuffle(ids);
    } else ids = shuffle(pool.map(q => q.id)).slice(0, n);
    try { localStorage.setItem('kk-custom-' + id, JSON.stringify({ tp: boxes().filter(b => b.checked).map(b => b.dataset.tp), cnt: +$('#cnt').value, pri, mode })); } catch {}
    startSession({ sid: id, ids, title: `章節${mode === 'e' ? '考試' : '練習'}・${meta.name}`, mode, limit: mode === 'e' ? Math.ceil(n * 0.75) * 60 : 0, back: `#/s/${id}/custom` });
  };
}

/* ---------- 作答 ---------- */
function startSession(o) {
  S.sess = { i: 0, picks: {}, peeked: {}, start: Date.now(), done: false, ...o };
  try { sessionStorage.setItem('kk-sess', JSON.stringify(S.sess)); } catch {}
  location.hash = '#/q';
}
function saveSess() { try { sessionStorage.setItem('kk-sess', JSON.stringify(S.sess)); } catch {} }
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

async function begin(id, kind, arg) {
  await getIndex(); const sj = await getSubj(id), meta = subjMeta(id);
  let ids, title, mode = 'p', limit = 0, startIdx = 0;
  if (kind === 'paper') {
    const p = meta.papers.find(p => p.ex === arg);
    ids = sj.list.filter(q => q.ex === arg).sort((a, b) => a.no - b.no).map(q => q.id);
    title = `${yearLabel(p)}・${meta.name}`;
    const firstNew = ids.findIndex(qid => !DB.d.a[qid]);
    if (firstNew > 0) startIdx = firstNew;
  }
  if (kind === 'exam') { const p = meta.papers.find(p => p.ex === arg); ids = sj.list.filter(q => q.ex === arg).sort((a, b) => a.no - b.no).map(q => q.id); title = `模擬考・${yearLabel(p)}`; mode = 'e'; limit = 60 * 60; }
  if (kind === 'topic') { ids = shuffle(sj.list.filter(q => q.tp === arg).map(q => q.id)); title = arg; }
  if (kind === 'rand') { ids = shuffle(sj.list.map(q => q.id)).slice(0, 20); title = `隨手練・${meta.name}`; }
  if (kind === 'new') { ids = shuffle(sj.list.filter(q => !DB.d.a[q.id]).map(q => q.id)).slice(0, 20); title = `沒做過的・${meta.name}`; }
  if (kind === 'rv') { ids = sj.list.filter(q => reviewType(q) === arg).map(q => q.id); title = `${RV[arg]?.[0] || '註記'}・${meta.name}`; }
  if (kind === 'wrong') { ids = shuffle(sj.list.filter(q => DB.d.a[q.id] && !DB.d.a[q.id].ok).map(q => q.id)); title = `答錯過的・${meta.name}`; }
  if (!ids.length) { view('<p class="empty">這裡目前沒有題目</p>'); setTop(meta.name, `#/s/${id}`); return; }
  const back = `#/s/${id}${kind === 'topic' ? '/topics' : kind === 'rv' ? '/review' : ''}`;
  history.replaceState(null, '', back);
  startSession({ sid: id, ids, i: startIdx, title, mode, limit, back });
}

function questionImage(q) {
  const path = q.originalImage || q.fg;
  if (!path) return '';
  const description = q.originalImage ? '原卷題幹與選項' : '原卷附圖';
  return `<a class="question-image" href="${esc(path)}" target="_blank" rel="noopener noreferrer" aria-label="放大第 ${q.no} 題${description}"><img class="fig" src="${esc(path)}" alt="第 ${q.no} 題${description}" loading="lazy"></a>`;
}

function questionPrompt(q) {
  return `<div class="stem${q.originalImage ? ' visually-hidden' : ''}">${esc(q.st)}</div>${questionImage(q)}`;
}

function questionContext(q) {
  if (!q.ctx?.length) return '';
  const context = q.ctx.map(part => `<div class="preceding-item">
    <b>第 ${part.no} 題</b><p class="${part.originalImage ? 'visually-hidden' : ''}">${esc(part.st)}</p>
    ${(part.originalImage || part.fg !== q.fg) ? questionImage(part) : ''}
  </div>`).join('');
  return `<details class="preceding" open><summary>前題情境</summary>${context}</details>`;
}

let tick = null;
async function switchToPractice() {
  const ss = S.sess; if (!ss) return;
  clearInterval(tick);
  document.body.classList.remove('cbt-on');
  removeEventListener('beforeunload', guard);
  const { map, sidOf } = await resolveSess(ss);
  ss.recorded ??= {};
  for (const id of ss.ids) {
    if (ss.picks[id] && !ss.recorded[id]) {
      record(map[id], sidOf(id), ss.picks[id]);
      ss.recorded[id] = 1;
    }
  }
  ss.mode = 'p'; ss.cbt = false; ss.limit = 0;
  ss.title = ss.title.replace(/^模擬考・/, '');
  saveSess(); question();
}

async function question() {
  if (!S.sess) try { S.sess = JSON.parse(sessionStorage.getItem('kk-sess')); } catch {}
  const ss = S.sess; if (!ss) return (location.hash = '#/');
  if (ss.done) return result();
  ss.peeked ??= {};
  const { map, sidOf } = await resolveSess(ss);
  const q = map[ss.ids[ss.i]], qSid = sidOf(q.id);
  if (!q) return (location.hash = '#/');
  if (ss.cbt) return cbtQuestion(ss, map, q);
  setTop(ss.title, ss.back);
  const pick = ss.picks[q.id], peeked = !!ss.peeked[q.id], exam = ss.mode === 'e', shown = !exam && !!(pick || peeked);
  const optHTML = Object.entries(q.op).map(([k, v]) => {
    let cls = '';
    if (shown) cls = isRight(q, k) ? 'right' : k === pick ? 'wrong' : '';
    else if (exam && pick === k) cls = 'sel';
    const why = shown && q.o?.[k] ? `<span class="why">${esc(q.o[k])}</span>` : '';
    return `<button class="opt ${cls}" data-k="${k}"><b>${k}</b><span>${esc(v) || '（請看圖）'}${why}</span></button>`;
  }).join('');
  const ansTxt = q.an === '*' ? '一律給分' : (q.an || '').split('').join('、');
  const finding = q.reviewFinding;
  const original = finding?.source || q.source;
  const originalLink = original ? `<a href="${esc(original)}" target="_blank" rel="noopener noreferrer">查看考選部原卷 ↗</a>` : '';
  const reviewLinks = [originalLink, finding?.reference
    ? `<a href="${esc(finding.reference)}" target="_blank" rel="noopener noreferrer">查看核對來源 ↗</a>` : ''].filter(Boolean).join('・');
  const resHead = pick
    ? `<div class="result ${isRight(q, pick) ? 'ok' : 'bad'}">${isRight(q, pick) ? '答對了' : '答錯了'}・答案 ${ansTxt}</div>`
    : `<div class="result ok">答案 ${ansTxt}（直接看詳解）</div>`;
  const exHTML = shown ? `<div class="ex">
      ${resHead}
      ${isGift(q) ? `<div class="gift">★ 送分／更正題・最後結果：${finalTxt(q)}</div>` : ''}
      ${finding ? `<div class="note real"><b>${RV[finding.type][0]}</b><br>${esc(finding.note)}
        ${reviewLinks ? `<div class="small">${reviewLinks}</div>` : ''}</div>` : ''}
      ${q.k ? `<h4>觀念重點</h4><div>${esc(q.k)}</div><h4>解題說明</h4><div>${esc(q.w)}</div>
        ${q.ref?.startsWith('https://') ? `<p class="small"><a href="${esc(q.ref)}" target="_blank" rel="noopener noreferrer">查看觀念參考來源 ↗</a></p>` : ''}
        ${q.source ? '<p class="mute small">詳解由 AI 協助撰寫，待專業覆核。</p>' : ''}
        ${q.rv ? `<div class="note ${RV[q.rv][1]}"><b>${RV[q.rv][1] === 'real' ? '待審' : '註記'}：${RV[q.rv][0]}</b><br>${esc(q.rn || RV_DESC[q.rv])}</div>` : ''}
        ${q.tg?.length ? `<div style="margin-top:10px">${q.tg.map(t => `<span class="chip">${esc(t)}</span>`).join('')}</div>` : ''}`
      : '<p class="mute">此題詳解製作中。</p>'}</div>` : '';
  const peekHTML = !exam && !shown ? `<div class="peek-bar"><span class="mute small">點選選項立即對答案與看詳解</span><button type="button" class="btn small soft" id="peek">直接看答案與詳解</button></div>` : '';
  const ansCount = Object.keys(ss.picks).length;
  const gridCls = id => {
    if (exam) return ss.picks[id] ? 'done' : '';
    if (ss.picks[id]) return isRight(map[id], ss.picks[id]) ? 'right' : 'wrong';
    if (ss.peeked?.[id]) return 'done';
    return '';
  };
  view(`
    <div class="row mute small" style="margin-bottom:6px">
      <span class="grow">第 ${ss.i + 1} / ${ss.ids.length} 題${!exam ? `・已寫 ${ansCount} 題` : ''}</span>
      ${exam ? `<button type="button" class="btn small soft" id="to-prac">改為邊寫邊看</button><span class="timer" id="timer"></span>`
        : (!ss.rehab && ansCount > 0 && ss.i < ss.ids.length - 1 ? `<button type="button" class="btn small" id="end-now">先寫到這</button>` : '')}
    </div>
    <div class="bar" style="margin-bottom:12px"><i style="width:${pct(ss.i + 1, ss.ids.length)}%"></i></div>
    <details class="card" ${ss.gridOpen ? 'open' : ''}><summary>題號總覽（已寫 ${ansCount} / ${ss.ids.length}）</summary><div class="grid" style="margin-top:8px">${ss.ids.map((id, i) =>
      `<a href="#" data-go="${i}" class="${gridCls(id)} ${i === ss.i ? 'cur' : ''}">${i + 1}</a>`).join('')}</div></details>
    <div class="card">
      <div class="q-meta">
        ${ss.sid === 'mix' ? `<span class="chip">${esc(subjMeta(qSid)?.name || '')}</span>` : ''}
        <span class="chip">${q.y} 年${q.se || ''}・第 ${q.no} 題</span>
        ${!exam && isGift(q) ? `<span class="chip warn">★ 送分／更正</span>` : ''}
        ${finding && !exam ? '<span class="chip warn">優先覆核</span>' : ''}
        ${q.tp && !exam ? `<span class="chip">${esc(q.tp)}</span>` : ''}
      </div>
      ${questionContext(q)}
      ${questionPrompt(q)}
      ${!exam && !shown && finding?.type === 'original' && originalLink ? `<p class="small">${originalLink}</p>` : ''}
      ${optHTML}${peekHTML}${exHTML}
    </div>
    <div class="qnav">
      <button class="btn" id="prev" ${ss.i ? '' : 'disabled'}>上一題</button>
      ${ss.i < ss.ids.length - 1 ? `<button class="btn primary" id="next">下一題</button>` : `<button class="btn primary" id="finish">${exam ? '交卷' : '完成小結'}</button>`}
    </div>`);
  document.querySelectorAll('.opt').forEach(b => b.onclick = () => {
    if (!exam && (ss.picks[q.id] || ss.peeked[q.id])) return;
    ss.picks[q.id] = b.dataset.k;
    if (!exam) {
      record(q, qSid, b.dataset.k);
      (ss.recorded ??= {})[q.id] = 1;
    }
    saveSess(); question();
  });
  $('#peek') && ($('#peek').onclick = () => { ss.peeked[q.id] = 1; saveSess(); question(); });
  $('#to-prac') && ($('#to-prac').onclick = () => switchToPractice());
  $('#end-now') && ($('#end-now').onclick = () => finish());
  document.querySelectorAll('[data-go]').forEach(a => a.onclick = e => { e.preventDefault(); ss.i = +a.dataset.go; saveSess(); question(); });
  const det = $('details.card'); if (det) det.ontoggle = () => { ss.gridOpen = det.open; saveSess(); };
  $('#prev').onclick = () => { ss.i--; saveSess(); question(); };
  $('#next') && ($('#next').onclick = () => { ss.i++; saveSess(); question(); });
  $('#finish') && ($('#finish').onclick = () => finish());
  clearInterval(tick);
  if (exam && ss.limit) {
    const draw = () => {
      const l = ss.limit - Math.floor((Date.now() - ss.start) / 1000);
      if (l <= 0) { clearInterval(tick); return finish(true); }
      const el = $('#timer'); if (el) el.textContent = `剩 ${String(l / 60 | 0).padStart(2, '0')}:${String(l % 60).padStart(2, '0')}`;
    };
    draw(); tick = setInterval(draw, 1000);
  }
}

async function finish(timeout) {
  const ss = S.sess;
  if (ss.mode === 'e' && !timeout) {
    const blank = ss.ids.length - Object.keys(ss.picks).length, fl = Object.keys(ss.flags || {}).length;
    const msg = [blank && `還有 ${blank} 題沒作答`, fl && `${fl} 題標記待檢查`].filter(Boolean).join('、');
    if (!confirm(msg ? `${msg}，確定交卷？` : '確定交卷？')) return;
  }
  clearInterval(tick); document.body.classList.remove('cbt-on'); removeEventListener('beforeunload', guard);
  if (ss.mode === 'e') {
    const { map, sidOf } = await resolveSess(ss);
    ss.recorded ??= {};
    for (const id of ss.ids) {
      if (ss.picks[id] && !ss.recorded[id]) {
        record(map[id], sidOf(id), ss.picks[id]);
        ss.recorded[id] = 1;
      }
    }
  }
  ss.done = true; ss.end = Date.now(); saveSess(); result();
}

async function result() {
  const ss = S.sess, { map } = await resolveSess(ss);
  setTop(ss.title, ss.back);
  const qs = ss.ids.map(id => map[id]).filter(Boolean);
  const ok = qs.filter(q => ss.picks[q.id] && isRight(q, ss.picks[q.id])).length, answered = Object.keys(ss.picks).length;
  const byTopic = {};
  for (const q of qs) {
    if (ss.mode !== 'e' && !ss.picks[q.id]) continue;
    const t = q.tp || '未分類'; const o = (byTopic[t] ??= { n: 0, ok: 0 }); o.n++;
    if (ss.picks[q.id] && isRight(q, ss.picks[q.id])) o.ok++;
  }
  const weak = Object.entries(byTopic).filter(([t, v]) => v.n >= 2 && v.ok < v.n && t !== '未分類').sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n).slice(0, 5);
  const score = Math.round((ok / qs.length) * 100);
  const backLabel = ss.back === '#/cbt' ? '再考一次' : ss.back === '#/practice' ? '繼續隨手練' : ss.rehab ? '回病人列表' : '返回';
  view(`${Fun.rehabResult(ss, ok)}
    <div class="card" style="text-align:center"><div class="mute">${ss.mode === 'e' ? (ss.cbt ? '上機考試成績' : ss.title.startsWith('模擬考') ? '模擬考成績' : '考試成績') : '本次隨手練小結'}</div>
      <div class="big">${ss.mode === 'e' ? score + ' 分' : (answered ? pct(ok, answered) + '%' : '—')}</div>
      ${ss.cbt ? `<div class="${score >= 60 ? 'result ok' : 'result bad'}">${score >= 60 ? '達 60 分' : '未達 60 分'}（國考以各科平均 60 分為及格）</div>` : ''}
      <div class="mute">${ss.mode === 'e' ? `答對 ${ok} / ${qs.length} 題${answered < qs.length ? `・未作答 ${qs.length - answered}` : ''}` : `已寫 ${answered} 題・答對 ${ok} 題`}${ss.end ? `・用時 ${Math.max(1, Math.round((ss.end - ss.start) / 60000))} 分` : ''}</div></div>
    ${weak.length ? `<h2>需要加強</h2><div class="card list">${weak.map(([t, v]) => `<div class="item row"><span class="grow">${esc(t)}</span><span class="pct">${v.ok}/${v.n}</span></div>`).join('')}</div>` : ''}
    <h2>逐題檢視與詳解</h2>
    <div class="card"><p class="mute small" style="margin:0 0 8px">點任一題號即可查看完整解析。</p><div class="grid">${qs.map((q, i) => `<a href="#" data-r="${i}" class="${ss.picks[q.id] ? (isRight(q, ss.picks[q.id]) ? 'right' : 'wrong') : ss.peeked?.[q.id] ? 'done' : ''}">${i + 1}</a>`).join('')}</div></div>
    <div class="btns"><a class="btn primary" href="${ss.back || '#/'}">${backLabel}</a><a class="btn" href="#/">回首頁</a></div>`);
  document.querySelectorAll('[data-r]').forEach(a => a.onclick = e => {
    e.preventDefault(); ss.done = false; ss.mode = 'p'; ss.limit = 0; ss.cbt = false; ss.i = +a.dataset.r;
    const qid = ss.ids[ss.i]; if (!ss.picks[qid]) (ss.peeked ??= {})[qid] = 1;
    ss.title = '檢視：' + ss.title.replace(/^檢視：/, ''); saveSess(); question();
  });
}

/* ---------- 上機考試 ---------- */
const guard = e => { e.preventDefault(); e.returnValue = ''; };
async function cbtSetup(sid) {
  const idx = await getIndex(); setTop('上機模擬考', sid ? `#/s/${sid}` : false);
  const P = idx.professions.find(p => p.name === prof()) || idx.professions[0];
  const saved = (() => { try { return JSON.parse(localStorage.getItem('kk-cbt')) || {}; } catch { return {}; } })();
  sid ||= saved.sid && P.subjects.some(s => s.id === saved.sid) ? saved.sid : P.subjects[0].id;
  const meta = subjMeta(sid);
  view(`
    <div class="card cbt-intro"><b>比照國考電腦化測驗</b><div class="mute small">每科 80 題、限時 60 分鐘；交卷後統一計分與看詳解。若只想邊寫邊看詳解，可改用「<a href="#/practice">隨手練</a>」，考試中也可隨時切換。</div></div>
    <div class="card"><h3>科目</h3>
      <select id="sj">${P.subjects.map(s => `<option value="${s.id}" ${s.id === sid ? 'selected' : ''}>${esc(s.name)}（${s.n} 題）</option>`).join('')}</select>
      <h3 style="margin-top:14px">出題方式</h3>
      <div class="seg" id="src"><button data-v="paper">指定年份</button><button data-v="rand">隨機抽題</button><button data-v="weak">弱點優先</button></div>
      <div id="opt-paper"><select id="paper">${meta.papers.map(p => `<option value="${p.ex}">${yearLabel(p)}（${p.n} 題）</option>`).join('')}</select>
        <p class="mute small">完整重現當次考卷，題號順序與原卷相同。</p></div>
      <div id="opt-rand" hidden>
        <div class="row"><select id="y0">${[...new Set(meta.papers.map(p => p.y))].map(y => `<option ${y === (saved.y0 || Math.min(...meta.papers.map(p => p.y))) ? 'selected' : ''}>${y}</option>`).join('')}</select><span>至</span>
          <select id="y1">${[...new Set(meta.papers.map(p => p.y))].map(y => `<option ${y === (saved.y1 || meta.papers[0].y) ? 'selected' : ''}>${y}</option>`).join('')}</select><span>年</span></div>
        <p class="mute small" id="rinfo"></p></div>
      <h3 style="margin-top:14px">題數與時間</h3>
      <div class="row"><select id="cnt">${[20, 40, 60, 80].map(n => `<option value="${n}" ${n === (saved.cnt || 80) ? 'selected' : ''}>${n} 題</option>`).join('')}</select>
        <select id="min"><option value="std">標準時間</option>${[30, 45, 60, 90].map(m => `<option value="${m}" ${saved.min == m ? 'selected' : ''}>${m} 分鐘</option>`).join('')}<option value="0" ${saved.min === '0' ? 'selected' : ''}>不限時</option></select></div>
      <p class="mute small" id="tinfo"></p>
      <button class="btn primary block" id="go" style="margin-top:6px">開始模擬考</button>
    </div>
    <p class="mute small">想針對特定章節練習並立即看詳解？到科目頁使用「依章節自由練」。</p>`);
  let src = saved.src || 'paper';
  const sync = () => {
    document.querySelectorAll('#src button').forEach(b => b.classList.toggle('on', b.dataset.v === src));
    $('#opt-paper').hidden = src !== 'paper'; $('#opt-rand').hidden = src === 'paper';
    $('#cnt').disabled = src === 'paper';
    const n = src === 'paper' ? (meta.papers.find(p => p.ex === $('#paper').value)?.n || 80) : +$('#cnt').value;
    const m = $('#min').value, mins = m === 'std' ? Math.ceil(n * 0.75) : +m;
    $('#tinfo').textContent = mins ? `共 ${n} 題，限時 ${mins} 分鐘${m === 'std' ? '（比照國考每題 45 秒）' : ''}。` : `共 ${n} 題，不限時。`;
    if (src !== 'paper') { const a = Math.min(+$('#y0').value, +$('#y1').value), b = Math.max(+$('#y0').value, +$('#y1').value);
      $('#rinfo').textContent = `從 ${a}–${b} 年的題庫抽題${src === 'weak' ? '，優先抽答錯過、沒做過的題目' : ''}。`; }
    return { n, mins };
  };
  document.querySelectorAll('#src button').forEach(b => b.onclick = () => { src = b.dataset.v; sync(); });
  ['paper', 'y0', 'y1', 'cnt', 'min'].forEach(k => $('#' + k).onchange = sync);
  $('#sj').onchange = e => { localStorage.setItem('kk-cbt', JSON.stringify({ ...saved, sid: e.target.value, src })); cbtSetup(e.target.value); };
  sync();
  $('#go').onclick = async () => {
    const sj = await getSubj(sid), { n, mins } = sync();
    let ids, title;
    if (src === 'paper') { const p = meta.papers.find(p => p.ex === $('#paper').value);
      ids = sj.list.filter(q => q.ex === p.ex).sort((a, b) => a.no - b.no).map(q => q.id); title = `${meta.name}・${yearLabel(p)}`; }
    else {
      const a = Math.min(+$('#y0').value, +$('#y1').value), b = Math.max(+$('#y0').value, +$('#y1').value);
      let pool = shuffle(sj.list.filter(q => q.y >= a && q.y <= b));
      if (src === 'weak') { const sc = q => { const r = DB.d.a[q.id]; return !r ? 1 : r.ok ? 0 : 2; }; pool.sort((x, y) => sc(y) - sc(x)); }
      ids = shuffle(pool.slice(0, n).map(q => q.id)); title = `${meta.name}・${a === b ? a : a + '–' + b} 年${src === 'weak' ? '弱點' : '隨機'} ${ids.length} 題`;
    }
    try { localStorage.setItem('kk-cbt', JSON.stringify({ sid, src, cnt: +$('#cnt').value, min: $('#min').value, y0: +$('#y0').value, y1: +$('#y1').value })); } catch {}
    startSession({ sid, ids, title, mode: 'e', cbt: true, flags: {}, limit: mins * 60, back: '#/cbt' });
  };
}

function cbtQuestion(ss, map, q) {
  document.body.classList.add('cbt-on'); addEventListener('beforeunload', guard);
  ss.flags ??= {};
  const n = ss.ids.length, answered = Object.keys(ss.picks).length, flagged = !!ss.flags[q.id];
  $('#view').innerHTML = `
    <div class="cbt">
      <div class="cbt-bar">
        <div class="grow"><div class="cbt-title">${esc(ss.title)}</div><div class="cbt-sub">已答 ${answered} / ${n}・標記 ${Object.keys(ss.flags).length}</div></div>
        <button type="button" class="cbt-switch" id="to-prac">即看詳解</button>
        <div class="cbt-time" id="timer">${ss.limit ? '' : '不限時'}</div>
      </div>
      <div class="cbt-body">
        <div class="cbt-q">
          <div class="cbt-no"><span>第 ${ss.i + 1} 題</span><button class="cbt-flag ${flagged ? 'on' : ''}" id="flag">${flagged ? '★ 已標記' : '☆ 標記此題'}</button></div>
          ${questionContext(q)}
          ${questionPrompt(q)}
          ${Object.entries(q.op).map(([k, v]) => `<button class="opt cbt-opt ${ss.picks[q.id] === k ? 'sel' : ''}" data-k="${k}"><i class="radio"></i><b>${k}</b><span>${esc(v) || '（請看圖）'}</span></button>`).join('')}
          ${ss.picks[q.id] ? `<button class="btn small cbt-clear" id="clear">清除作答</button>` : ''}
        </div>
        <aside class="cbt-panel" id="panel">
          <div class="cbt-legend"><span><i class="lg done"></i>已答</span><span><i class="lg flag"></i>標記</span><span><i class="lg"></i>未答</span></div>
          <div class="grid cbt-grid">${ss.ids.map((id, i) => `<a href="#" data-go="${i}" class="${ss.picks[id] ? 'done' : ''} ${ss.flags[id] ? 'flag' : ''} ${i === ss.i ? 'cur' : ''}">${i + 1}</a>`).join('')}</div>
        </aside>
      </div>
      <div class="cbt-nav">
        <button class="btn" id="prev" ${ss.i ? '' : 'disabled'}>上一題</button>
        <button class="btn" id="tog">題號</button>
        <button class="btn" id="next" ${ss.i < n - 1 ? '' : 'disabled'}>下一題</button>
        <button class="btn danger" id="finish">交卷</button>
      </div>
    </div>`;
  window.scrollTo(0, 0);
  const go = i => { ss.i = i; saveSess(); cbtQuestion(ss, map, map[ss.ids[i]]); };
  document.querySelectorAll('.cbt-opt').forEach(b => b.onclick = () => { ss.picks[q.id] = b.dataset.k; saveSess(); cbtQuestion(ss, map, q); });
  $('#clear') && ($('#clear').onclick = () => { delete ss.picks[q.id]; saveSess(); cbtQuestion(ss, map, q); });
  $('#flag').onclick = () => { if (ss.flags[q.id]) delete ss.flags[q.id]; else ss.flags[q.id] = 1; saveSess(); cbtQuestion(ss, map, q); };
  $('#to-prac').onclick = () => switchToPractice();
  document.querySelectorAll('[data-go]').forEach(a => a.onclick = e => { e.preventDefault(); $('#panel').classList.remove('open'); go(+a.dataset.go); });
  $('#prev').onclick = () => go(ss.i - 1);
  $('#next').onclick = () => go(ss.i + 1);
  $('#tog').onclick = () => $('#panel').classList.toggle('open');
  $('#finish').onclick = () => finish();
  clearInterval(tick);
  if (ss.limit) {
    const draw = () => {
      const l = ss.limit - Math.floor((Date.now() - ss.start) / 1000), el = $('#timer');
      if (l <= 0) { clearInterval(tick); alert('考試時間到，系統自動交卷。'); return finish(true); }
      if (el) { el.textContent = `${String(l / 60 | 0).padStart(2, '0')}:${String(l % 60).padStart(2, '0')}`; el.classList.toggle('low', l <= 300); }
      if (!ss.warned && l <= 600) { ss.warned = 1; saveSess(); toast('剩下 10 分鐘'); }
    };
    draw(); tick = setInterval(draw, 1000);
  }
}
function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 3000); }

/* ---------- 錯題本 ---------- */
async function wrong() {
  const idx = await getIndex(); setTop('錯題本');
  const now = Date.now(), items = Object.entries(DB.d.r);
  if (!items.length) return view('<p class="empty">目前沒有錯題。答錯的題目會自動收進來，並依 1、3、7、14 天的間隔安排複習；連續答對就會畢業。</p>');
  const bySubj = {};
  for (const [id, r] of items) (bySubj[r.s] ??= []).push({ id, ...r });
  view(`<p class="mute small">錯題依記憶曲線排程：每題作答立即看詳解，答錯隔 1 天複習，答對依序延到 3、7、14 天，全部答對即移出錯題本。</p>
    ${Object.entries(bySubj).map(([sid, arr]) => {
      const m = subjMeta(sid); const due = arr.filter(x => x.due <= now).length;
      return `<div class="card"><div class="row"><div class="grow"><b>${esc(m?.name || sid)}</b><div class="mute small">${esc(m?.prof || '')}・錯題 ${arr.length}・今天該複習 ${due}</div></div>
        <button class="btn ${due ? 'primary' : ''}" data-s="${sid}" data-due="1" ${due ? '' : 'disabled'}>複習</button>
        <button class="btn" data-s="${sid}">全部</button></div></div>`;
    }).join('')}`);
  document.querySelectorAll('[data-s]').forEach(b => b.onclick = async () => {
    const sid = b.dataset.s, arr = bySubj[sid].filter(x => !b.dataset.due || x.due <= now).map(x => x.id);
    await getSubj(sid);
    startSession({ sid, ids: shuffle(arr), title: '錯題複習・' + (subjMeta(sid)?.name || ''), mode: 'p', back: '#/wrong' });
  });
}

/* ---------- 分析 ---------- */
async function stats(sid) {
  const idx = await getIndex(); setTop('弱點分析');
  const P = idx.professions.find(p => p.name === prof()) || idx.professions[0];
  sid ||= P.subjects[0].id;
  const sj = await getSubj(sid), meta = subjMeta(sid);
  const all = Object.values(DB.d.a), totalOk = all.filter(a => a.ok).length;
  const byT = {};
  for (const q of sj.list) { const a = DB.d.a[q.id]; if (!a || !q.tp) continue; const o = (byT[q.tp] ??= { n: 0, ok: 0, ch: q.ch }); o.n++; if (a.ok) o.ok++; }
  const rows = Object.entries(byT).sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n);
  view(`
    <div class="card"><div class="row"><div class="grow"><div class="mute small">全部作答</div><div class="big" style="font-size:28px">${all.length} 題</div></div>
      <div><div class="mute small">整體正確率</div><div class="big" style="font-size:28px">${pct(totalOk, all.length)}%</div></div></div></div>
    <select id="subj">${P.subjects.map(s => `<option value="${s.id}" ${s.id === sid ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>
    <h2>${esc(meta.name)}・各章節正確率</h2>
    ${rows.length ? `<div class="card list">${rows.map(([t, v]) => `<a class="item" href="#/s/${sid}/topic/${encodeURIComponent(t)}"><div class="grow">${esc(t)}<div class="mute small">${esc(v.ch)}・做過 ${v.n} 題</div>
      <div class="bar"><i style="width:${pct(v.ok, v.n)}%;background:${pct(v.ok, v.n) < 60 ? 'var(--bad)' : 'var(--ok)'}"></i></div></div><span class="pct">${pct(v.ok, v.n)}%</span></a>`).join('')}</div>`
      : '<p class="empty">這科還沒有已分類題目的作答紀錄</p>'}
    <details class="card"><summary>資料管理</summary><p class="mute small">作答紀錄只存在這台裝置中，可匯出備份。</p>
      <div class="btns"><button class="btn" id="exp">匯出紀錄</button><label class="btn">匯入紀錄<input type="file" id="imp" accept="application/json" hidden></label><button class="btn" id="clr">清除全部紀錄</button></div></details>`);
  $('#subj').onchange = e => (location.hash = '#/stats/' + e.target.value);
  $('#exp').onclick = () => { const b = new Blob([JSON.stringify(DB.d)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'Hi治療師紀錄.json'; a.click(); };
  $('#imp').onchange = async e => { try { DB.d = JSON.parse(await e.target.files[0].text()); DB.d.a ??= {}; DB.d.r ??= {}; DB.save(); stats(sid); } catch { alert('檔案格式不正確'); } };
  $('#clr').onclick = () => { if (confirm('確定清除所有作答紀錄與錯題本？')) { DB.d = { prof: DB.d.prof, a: {}, r: {} }; DB.save(); stats(sid); } };
}

/* ---------- 搜尋 ---------- */
async function search() {
  const idx = await getIndex(); setTop('搜尋題目', '#/');
  const P = idx.professions.find(p => p.name === prof()) || idx.professions[0];
  view(`<input type="search" id="kw" placeholder="輸入關鍵字，例如：臂神經叢、COPM" autofocus>
    <p class="mute small">搜尋範圍：${esc(P.name)}全部科目（點選題目即可作答並看詳解）</p><div id="res"></div>`);
  let timer;
  $('#kw').oninput = e => { clearTimeout(timer); timer = setTimeout(() => run(e.target.value.trim()), 250); };
  async function run(kw) {
    const res = $('#res');
    if (kw.length < 2) return (res.innerHTML = '');
    res.innerHTML = '<p class="mute">搜尋中…</p>';
    const hits = [];
    for (const s of P.subjects) {
      const sj = await getSubj(s.id);
      for (const q of sj.list) {
        const txt = q.st + Object.values(q.op).join(' ') + (q.tg || []).join(' ') + (q.tp || '');
        if (txt.includes(kw)) hits.push([s, q]);
      }
    }
    const mk = t => esc(t).split(esc(kw)).join(`<mark>${esc(kw)}</mark>`);
    res.innerHTML = hits.length ? `<p class="mute small">找到 ${hits.length} 題${hits.length > 100 ? '，顯示前 100 題' : ''}</p>` + hits.slice(0, 100).map(([s, q], i) =>
      `<a class="card" href="#" data-h="${i}" style="display:block;color:inherit"><div class="mute small">${esc(s.name)}・${q.y} 年・第 ${q.no} 題</div><div>${mk(q.st)}</div></a>`).join('')
      : '<p class="empty">找不到相關題目</p>';
    res.querySelectorAll('[data-h]').forEach(a => a.onclick = e => {
      e.preventDefault(); const sel = hits.slice(0, 100), [s] = sel[+a.dataset.h];
      const same = sel.filter(([x]) => x.id === s.id).map(([, q]) => q.id);
      startSession({ sid: s.id, ids: same, i: same.indexOf(sel[+a.dataset.h][1].id), title: `搜尋：${kw}`, mode: 'p', back: '#/search' });
    });
  }
}

/* ---------- 路由 ---------- */
async function route() {
  const h = location.hash.slice(2).split('/').map(decodeURIComponent);
  try {
    if (!h[0]) return await home();
    if (h[0] === 'practice') return await practiceHub(h[1]);
    if (h[0] === 's') {
      if (!h[2]) return await subject(h[1]);
      if (h[2] === 'topics') return await subject(h[1], 'topic');
      if (h[2] === 'custom') return await custom(h[1]);
      if (h[2] === 'review') return await subject(h[1], 'review');
      if (h[2] === 'audit') return h[3] === 'handoff'
        ? await reviewQuestions(h[1], h[4], true) : await reviewQuestions(h[1], h[3]);
      return await begin(h[1], h[2], h[3]);
    }
    if (h[0] === 'exam') return await begin(h[1], 'exam', h[2]);
    if (h[0] === 'cbt') return await cbtSetup(h[1]);
    if (h[0] === 'q') return await question();
    if (h[0] === 'wrong') return await wrong();
    if (h[0] === 'stats') return await stats(h[1]);
    if (h[0] === 'search') return await search();
    if (h[0] === 'review') return await reviewOverview(h[1] === 'handoff');
    if (h[0] === 'spo2') return await Fun.spo2();
    if (h[0] === 'rehab') return h[1] ? await Fun.rehabStart(h[1]) : await Fun.rehab();
    location.hash = '#/';
  } catch (err) {
    console.error(err);
    view(`<p class="empty">無法載入資料${navigator.onLine ? '' : '（目前離線，這份題庫尚未下載）'}。<br><a href="#/">回首頁</a></p>`);
  }
}
addEventListener('hashchange', () => {
  clearInterval(tick);
  if (location.hash !== '#/q') { document.body.classList.remove('cbt-on'); removeEventListener('beforeunload', guard); }
  route();
});
const net = () => ($('#net').hidden = navigator.onLine);
addEventListener('online', net); addEventListener('offline', net); net();
route();
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
