'use strict';
/* 會考準備器 PWA — 仿照國考準備器之單題獨立頁面作答、即點即看詳解、上機模擬考與記憶曲線錯題複習 */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const DAY = 864e5, SRS = [1, 3, 7, 14];
const GRADES = ['C', 'B', 'B+', 'B++', 'A', 'A+', 'A++'];

/* ---------- 儲存 ---------- */
const DB = {
  k: 'cap1',
  d: null,
  load() {
    try { this.d = JSON.parse(localStorage.getItem(this.k)) || {}; } catch { this.d = {}; }
    this.d.a ??= {};
    this.d.r ??= {};
    this.d.p ??= {};
    this.d.notes ??= {};
    this.d.reports ??= [];
    this.d.grade ??= 'all';
    return this.d;
  },
  save() { try { localStorage.setItem(this.k, JSON.stringify(this.d)); } catch {} },
};
DB.load();

const isRight = (q, c) => Boolean(c) && (q.an === '*' || (q.an || '').includes(c));
const isGift = q => q.an === '*' || (q.an || '').length > 1;
const finalTxt = q => q.an === '*' ? '一律給分（選任何選項都算對）' : `${q.an.split('').join('、')} 都給分`;
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

/* ---------- 分年級（跨版本參考範圍：國一 / 國二 / 國三總複習） ---------- */
const TOPIC_GRADE = {
  // 國文（螺旋式課程，依基礎到進階大約區分）
  '字音辨識': 7, '字形辨識': 7, '標點符號': 7, '詞語與成語運用': 7, '外來語與新興語詞': 7, '白話單段旨意與細節': 7, '圖表與生活資訊判讀': 7,
  '字義與一詞多義': 8, '句型與語法結構': 8, '修辭技巧判讀': 8, '書信柬帖與題辭對聯': 8, '現代散文與小說題組': 8, '新詩賞析與意象': 8, '文言寓言與歷史故事': 8,
  '國學與文化常識': 9, '跨文本比較與觀點推論': 9, '文言字詞與句意解釋': 9, '古典詩詞曲賞析': 9, '文言議論與人物評析': 9, '古今文本對讀題組': 9,
  // 英語閱讀
  '名詞與生活情境字彙': 7, '形容詞與副詞語意': 7, '代名詞、比較級與數量詞': 7, '生活圖表、廣告與時刻表': 7, '書信、對話與社群貼文': 7,
  '動詞與片語搭配': 8, '介系詞與連接詞語意': 8, '動詞時態與語態': 8, '不定詞、動名詞與分詞': 8, '助動詞與附加問句': 8, '故事敘事與人物態度': 8, '上下文語意連貫': 8,
  '關係子句與名詞子句': 9, '篇章時態與語法整合': 9, '科普、文化與議題文章': 9, '主旨推論與指代判讀': 9,
  // 英語聽力
  '人物動作與位置圖示': 7, '物品特徵、數量與價格圖示': 7, '時間、天氣與生活情境圖示': 7, '日常寒暄與請求回應': 7,
  '疑問詞問句與資訊回應': 8, '語氣態度與情境應對': 8, '日常對話細節與推論': 8,
  '廣播公告與留言訊息': 9, '觀點態度與言談目的': 9,
  // 數學
  '整數、分數與指數律運算': 7, '科學記號與概數': 7, '最大公因數與最小公倍數': 7, '一元一次與二元一次聯立方程式': 7, '一元一次不等式': 7, '直角坐標與一次函數': 7, '比例、連比與正反比': 7, '統計圖表、平均數與中位數四分位數': 7, '線對稱、視圖與立體展開圖': 7,
  '乘法公式與多項式因式分解': 8, '平方根與根式運算': 8, '畢氏定理與三角比基礎': 8, '一元二次方程式與應用': 8, '數列與等差級數': 8, '角、平行線與截線性質': 8, '三角形全等與邊角關係': 8, '平行四邊形與特殊四邊形': 8,
  '相似形與比例線段': 9, '圓的性質、切線與圓心角圓周角': 9, '三角形外心、內心與重心': 9, '二次函數圖形與極值': 9, '盒狀圖與資料分布判讀': 9, '古典機率與樹狀圖': 9,
  // 社會
  '地圖、等高線與坐標判讀': 7, '台灣地形、氣候與水文': 7, '台灣人口、產業與區域發展': 7, '史前台灣與大航海荷西明鄭時期': 7, '清領台灣政治社會與經濟文化': 7, '日治台灣統治政策與現代化變遷': 7, '戰後台灣政治民主化與外交經濟': 7, '個人成長、家庭型態與性別平權': 7, '社區參與、文化多元與媒體素養': 7, '社會規範、人權保障與社會福利': 7,
  '中國自然環境與區域特色': 8, '中國古代至明清制度、社會與文化交流': 8, '中國近代變局、民國建立與當代發展': 8, '憲政體制、中央與地方政府職權': 8, '選舉制度、政黨政治與公民參與': 8, '民法、刑法、行政法與少年法律常識': 8,
  '世界地形、氣候帶與自然景觀': 9, '世界分區地理（亞洲、歐非、美洲、大洋洲）': 9, '全球環境議題與永續發展': 9, '世界古文明、中古至近代歐洲轉型': 9, '近代帝國主義、兩次大戰與冷戰當代世界': 9, '需求供給、市場機能與機會成本': 9, '生產消費、貨幣金融、國際貿易與勞動權益': 9, '史地環境與聚落變遷題組': 9, '全球化、政經制度與社會議題題組': 9,
  // 自然
  '細胞構造、擴散滲透與酵素養分': 7, '植物構造、運輸與光合作生殖': 7, '動物消化、循環、呼吸與排泄恆定': 7, '神經、內分泌與動物行為': 7, '細胞分裂、遺傳法則與生物技術': 7, '演化、化石與生物分類命名': 7, '生態系、能量流動與環境保育': 7,
  '測量、密度與實驗設計': 8, '物質分離、純物質與水溶液濃度': 8, '波動、聲音傳播與光學反射折射透鏡': 8, '溫度、熱量傳播與比熱狀態變化': 8, '原子結構、週期表與化學式莫耳數': 8, '化學反應式、質量守恆與反應速率化學平衡': 8, '酸鹼性質、pH值與酸鹼中和滴定': 8, '氧化還原反應與活性電化學電池電解': 8, '有機化合物、聚合物與皂化生活化學': 8, '力矩、靜力平衡、壓力與浮力': 8,
  '直線運動、牛頓運動定律與圓周運動': 9, '功、動能位能與能量守恆': 9, '靜電、電路歐姆定律與電功率': 9, '電流磁效應、電磁感應與馬達發電機': 9, '地球結構、岩石礦物與外營力地表作用': 9, '板塊構造、地震與台灣地質構造': 9, '大氣組成、氣壓風系與天氣系統鋒面颱風': 9, '台灣氣候災害與全球氣候變遷': 9, '天體運行、四季晝夜、月相潮汐與日月食': 9,
};
const GRADE_INFO = {
  '7': { label: '國一', full: '國一（七年級）', max: 7, note: '依常見課綱大約篩選七年級範圍（生物、台灣史地、一元／二元一次等），各版本（康軒／翰林／南一）進度略有差異，可隨時切換。' },
  '8': { label: '國二', full: '國二（七～八年級）', max: 8, note: '包含七～八年級常見範圍（基礎理化、中國史地、因式分解／畢氏定理等），各版本進度略有差異，可隨時切換。' },
  'all': { label: '國三・全部', full: '國三・會考總複習', max: 9, note: '' },
};
const curGrade = () => (DB.d.grade === '7' || DB.d.grade === '8') ? DB.d.grade : 'all';
const topicGrade = tp => TOPIC_GRADE[tp] || 9;
const gradeTag = tp => ({ 7: '國一', 8: '國二', 9: '國三' }[topicGrade(tp)] || '國三');
const inGrade = (q, g = curGrade()) => g === 'all' || topicGrade(q.tp) <= GRADE_INFO[g].max;
function gradeTabsHTML(showNote = true) {
  const g = curGrade();
  return `<div class="grade-bar">
    <div class="seg grade-tabs" role="group" aria-label="選擇年級範圍">
      <button type="button" data-gr="7" aria-pressed="${g === '7'}" class="${g === '7' ? 'on' : ''}">國一</button>
      <button type="button" data-gr="8" aria-pressed="${g === '8'}" class="${g === '8' ? 'on' : ''}">國二</button>
      <button type="button" data-gr="all" aria-pressed="${g === 'all'}" class="${g === 'all' ? 'on' : ''}">國三・全部</button>
    </div>
    ${showNote && GRADE_INFO[g].note ? `<p class="grade-note">${esc(GRADE_INFO[g].note)}</p>` : ''}
  </div>`;
}
function bindGradeTabs(onChange) {
  document.querySelectorAll('[data-gr]').forEach(b => b.onclick = () => {
    DB.d.grade = b.dataset.gr; DB.save(); onChange();
  });
}

/* ---------- 單題問題回報與暖心鼓勵 ---------- */
const REPORT_EMAIL = 'thenaiver@gmail.com';
const REPORT_TYPES = ['答案可能有誤', '詳解／考點有誤或不清楚', '文字／數學符號顯示異常', '圖片／聽力音檔異常', '年級分類建議'];
const REPORT_CHEERS = [
  '謝謝你的細心抓蟲！願意對答案追根究底，正是會考拿 A++ 的關鍵習慣！',
  '太棒了！你不只幫自己弄懂這題，也幫了之後寫到這題的同學一起進步！',
  '敢對詳解提出疑問代表你真的有把題目讀進去，繼續保持這份好奇心！',
  '感謝你的指正！每一則回報都讓「這題會考」變得更可靠，你超讚的！',
];
function renderReportWidget(q, sid) {
  const prev = (DB.d.reports || []).some(r => r.id === q.id);
  return `<div class="report-wrap">
    <button type="button" class="report-trigger ${prev ? 'done' : ''}" id="rep-open">${prev ? '✓ 已回報過這題（點此補充）' : '⚑ 答案或詳解有問題？點我回報'}</button>
    <div class="report-box" id="rep-box" hidden>
      <b>發現疑似錯誤？謝謝你幫忙抓蟲！</b>
      <div class="mute small" style="margin-top:2px">系統會自動帶入這題的科目、年份與題號，點選原因就能直接回傳。</div>
      <div class="rep-chips">${REPORT_TYPES.map((t, i) => `<button type="button" class="rep-chip ${i === 1 ? 'on' : ''}" data-rt="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      <textarea id="rep-note" rows="3" placeholder="補充說明（選填，例如：第 2 步驟算式好像應該是…）"></textarea>
      <div class="btns" style="margin-top:8px">
        <button type="button" class="btn primary" id="rep-send">送出回報（開啟郵件）</button>
        <button type="button" class="btn" id="rep-copy">複製回報內容</button>
      </div>
      <div id="rep-thanks" class="report-thanks" hidden></div>
    </div>
  </div>`;
}
function bindReportWidget(q, sid) {
  const openBtn = $('#rep-open'), box = $('#rep-box');
  if (!openBtn || !box) return;
  openBtn.onclick = () => { box.hidden = !box.hidden; if (!box.hidden) box.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); };
  box.querySelectorAll('.rep-chip').forEach(c => c.onclick = () => c.classList.toggle('on'));
  const buildText = () => {
    const types = [...box.querySelectorAll('.rep-chip.on')].map(c => c.dataset.rt);
    const note = ($('#rep-note')?.value || '').trim();
    const meta = subjMeta(sid);
    const stemPreview = (q.st || '').replace(/\s+/g, ' ').slice(0, 120);
    const subject = `[這題會考回報] ${meta?.name || sid} ${q.y}年第${q.no}題（${types.join('、') || '題目建議'}）`;
    const body = [
      '【這題會考・單題問題回報】',
      `題目編號：${q.id}`,
      `科目年度：${meta?.name || sid}・${q.y} 年第 ${q.no} 題`,
      q.tp ? `章節知識點：${q.ch || ''}／${q.tp}（${gradeTag(q.tp)}）` : '',
      `目前答案：${q.an}`,
      `問題類型：${types.join('、') || '其他問題'}`,
      `補充說明：${note || '（無）'}`,
      stemPreview ? `題幹摘要：${stemPreview}` : '',
    ].filter(Boolean).join('\n');
    return { types, note, subject, body };
  };
  const celebrate = (types, note, extra) => {
    DB.d.reports ??= [];
    DB.d.reports.push({ id: q.id, sid, y: q.y, no: q.no, types, note, t: Date.now() });
    DB.save();
    const n = DB.d.reports.length;
    const cheer = REPORT_CHEERS[(n - 1) % REPORT_CHEERS.length];
    const th = $('#rep-thanks');
    th.innerHTML = `<b>🌟 題庫守護者・累計第 ${n} 次回報</b>${esc(cheer)}${extra ? `<div class="mute small" style="margin-top:4px">${esc(extra)}</div>` : ''}`;
    th.hidden = false;
    openBtn.classList.add('done');
    openBtn.textContent = '✓ 已回報這題・謝謝你幫大家抓蟲！';
    Fun.toast(`謝謝你幫大家抓蟲！（累計第 <b>${n}</b> 次回報）`);
  };
  $('#rep-send').onclick = () => {
    const { types, note, subject, body } = buildText();
    celebrate(types, note, `已為你準備好寄給 ${REPORT_EMAIL} 的回報信，在郵件中按下「傳送」即可！若裝置未設定信箱，也可點「複製回報內容」。`);
    location.href = `mailto:${REPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };
  $('#rep-copy').onclick = async () => {
    const { types, note, body } = buildText();
    try { await navigator.clipboard.writeText(body); } catch {}
    celebrate(types, note, `已複製回報內容！可貼到信箱寄給 ${REPORT_EMAIL}。`);
  };
}
/* 少數題目從 PDF 擷取文字失敗，留下 (cid:1234) 亂碼：不顯示亂碼，改請使用者看題目圖或官方原卷 */
const garbled = s => /\(cid:\d+\)/.test(s || '');
const optText = (q, k, v) => (!v || garbled(v)) ? `選項 ${k}（請對照${q.fg ? '上圖' : '官方原卷'}）` : esc(v);

function diffTxt(pr) {
  if (pr === null || pr === undefined) return '';
  const p = Math.round(pr * 100);
  const tier = pr >= 0.70 ? '基礎易題' : pr >= 0.50 ? '中偏易' : pr >= 0.35 ? '進階關鍵' : '精熟難題';
  return `當年全國通過率 ${p}%（${tier}）`;
}

function record(q, sid, choice) {
  const ok = isRight(q, choice), a = DB.d.a[q.id] || { n: 0, w: 0 };
  a.n++; if (!ok) a.w++; a.c = choice; a.ok = ok; a.t = Date.now(); a.s = sid;
  DB.d.a[q.id] = a;
  const r = DB.d.r[q.id];
  if (!ok) DB.d.r[q.id] = { st: 0, due: Date.now() + DAY, s: sid };
  else if (r) { r.st++; if (r.st >= SRS.length) delete DB.d.r[q.id]; else r.due = Date.now() + SRS[r.st] * DAY; }
  DB.save();
  Fun.onRecord(sid, choice);
  return ok;
}

/* ---------- 資料 ---------- */
const S = { idx: null, subj: {}, nc: null, sess: null };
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
async function getNonChoice() {
  if (!S.nc) {
    const idx = await getIndex();
    S.nc = await (await fetch(`data/nonchoice.json?v=${idx.version}`)).json();
  }
  return S.nc;
}
function subjMeta(id) { return S.idx?.subjects.find(s => s.id === id); }
function paperMeta(id, year) { return subjMeta(id)?.papers.find(p => p.y === year); }
function recentYears(idx) {
  return [...new Set(idx.subjects.flatMap(s => s.papers.map(p => p.y)))].sort((a, b) => b - a).slice(0, 3);
}

function statOf(ids) {
  let n = 0, ok = 0;
  for (const id of ids) { const a = DB.d.a[id]; if (a) { n++; if (a.ok) ok++; } }
  return { n, ok };
}
const yearLabel = p => `${p.y} 年（${p.cu || (p.y >= 111 ? '108課綱' : '九年一貫')}）`;

function gradeAt(ladder, correct) {
  if (!ladder) return '';
  return GRADES[ladder.reduce((g, minVal, idx) => (minVal !== null && correct >= minVal ? idx + 1 : g), 0)];
}

function calcCapGrade(year, sid, correct, mathNonChoiceSum = null) {
  const ladders = S.idx?.gradeLadders?.[String(year)];
  if (!ladders) return null;
  if (sid === 'math') {
    if (mathNonChoiceSum === null) {
      const low = gradeAt(ladders.math[0], correct), high = gradeAt(ladders.math[6], correct);
      return { grade: low === high ? low : `${low}～${high}`, note: '選擇題區間（選填下方非選自評級分可精算）' };
    }
    return { grade: gradeAt(ladders.math[mathNonChoiceSum], correct), note: `含非選自評 ${mathNonChoiceSum} / 6 分換算` };
  }
  if (sid.startsWith('english-')) {
    if (ladders[sid]) return { grade: gradeAt(ladders[sid], correct), note: '依當年閱讀單科級距換算' };
    const otherSid = sid === 'english-reading' ? 'english-listening' : 'english-reading';
    const otherPaperRec = DB.d.p[`${year}-${otherSid}`];
    if (otherPaperRec && Number.isInteger(otherPaperRec.ok)) {
      const readOk = sid === 'english-reading' ? correct : otherPaperRec.ok;
      const listenOk = sid === 'english-listening' ? correct : otherPaperRec.ok;
      if (ladders.english?.[listenOk]) {
        return { grade: gradeAt(ladders.english[listenOk], readOk), note: `英語整體等級（閱讀 ${readOk} 題＋聽力 ${listenOk} 題）` };
      }
    }
    return { grade: null, note: `完成 ${year} 年英語閱讀與英語聽力後可合併換算英語整體等級` };
  }
  if (ladders[sid]) return { grade: gradeAt(ladders[sid], correct), note: `依 ${year} 年官方能力等級對照表換算` };
  return null;
}

/* ---------- 共用 UI ---------- */
function setTop(title, back) {
  $('#title').textContent = title;
  const b = $('#back'); b.hidden = !back;
  b.onclick = () => (back === true ? history.back() : (location.hash = back));
  const tab = location.hash.split('/')[1] || '';
  document.querySelectorAll('.tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === ({ '': 'home', s: 'home', year: 'home', nonchoice: 'home', break: 'home', cbt: 'cbt', wrong: 'wrong', stats: 'stats', search: 'search' }[tab] || '')));
}

const LOGO = `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="clg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#12443a"/><stop offset="1" stop-color="#0f9d78"/></linearGradient></defs><rect width="64" height="64" rx="15" fill="url(#clg)"/><path d="M14 19c7-3 12-1.5 18 3 6-4.5 11-6 18-3v27c-7-3-12-1.5-18 3-6-4.5-11-6-18-3zm18 3v27" fill="none" stroke="#dcedaf" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M21 27h5m-5 7h5m12-7h5m-5 7h5" stroke="#dcedaf" stroke-width="2.4" stroke-linecap="round"/></svg>`;
let releaseQuestionMedia;
const view = h => {
  releaseQuestionMedia?.();
  releaseQuestionMedia = null;
  $('#view').innerHTML = h;
  window.scrollTo(0, 0);
};

function recentYearLinks(idx, selected) {
  return `<nav class="recent-years" aria-label="最近三屆會考">${recentYears(idx).map(year =>
    `<a class="btn ${year === selected ? 'primary' : ''}" href="#/year/${year}" ${year === selected ? 'aria-current="page"' : ''}>${year} 年</a>`
  ).join('')}</nav>`;
}

async function yearView(yearParam) {
  const idx = await getIndex();
  const year = Number(yearParam);
  if (!recentYears(idx).includes(year)) return (location.hash = '#/');
  setTop(`${year} 年國中教育會考`, '#/');
  const sources = idx.years?.[year];
  view(`${recentYearLinks(idx, year)}
    <h2>${year} 年（${year + 1911}）試卷</h2>
    <div class="card list">${idx.subjects.map(subject => {
      const paper = paperMeta(subject.id, year);
      if (!paper) return '';
      const extra = subject.id === 'math' ? '・另有 2 題非選擇題' : '';
      return `<div class="item year-paper">
        <div class="grow"><h3>${esc(subject.name)}</h3><div class="mute small">${paper.n} 題選擇${extra}・${subject.minutes} 分鐘</div></div>
        <a class="btn small year-practice" href="#/year/${year}/${subject.id}/paper" aria-label="${esc(subject.name)}逐題練習">練習</a>
        <a class="btn small" href="#/year/${year}/${subject.id}/exam" aria-label="${esc(subject.name)}模擬考">模擬考</a>
      </div>`;
    }).join('')}
      <a class="item" href="#/nonchoice/${year}"><div class="grow"><h3>數學非選與寫作</h3><div class="mute small">官方題目、草稿與分級樣卷</div></div><span aria-hidden="true">›</span></a>
    </div>
    ${sources ? `<div class="btns year-sources">
      ${officialLink(sources.archive, '官方試題與樣卷')}
      ${officialLink(sources.thresholds, '能力等級對照表')}
    </div>` : ''}`);
}

function officialLink(url, label, classes = 'btn small') {
  return url ? `<a class="${classes}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${label} ↗</a>` : '';
}

const QUALITY_FILTERS = {
  flagged: { label: '優先覆核', matches: q => Boolean(q.reviewFinding) },
  hintOnly: { label: '待補逐題解法', matches: q => !(q.of || q.solution) },
};

async function qualityOverview() {
  const idx = await getIndex();
  setTop('會考題庫覆核', '#/');
  const audit = idx.reviewAudit;
  if (!audit) return view('<p class="empty">目前無法取得題庫覆核清單</p>');
  const groups = Object.entries(QUALITY_FILTERS).map(([key, filter]) => {
    const rows = idx.subjects.filter(s => s.reviewCoverage?.[key]);
    const total = rows.reduce((sum, s) => sum + s.reviewCoverage[key], 0);
    if (!total) return key === 'flagged' ? '<p class="mute small">目前沒有優先覆核標記。</p>' : '';
    return `<h2>${filter.label} · ${total.toLocaleString()} 題</h2>
      ${key === 'hintOnly' ? '<p class="mute small">這些題目已有考點與通用練習提示，還需要補上本題的推理或計算步驟。</p>' : ''}
      <div class="card list">${rows.map(s => `<a class="item" href="#/quality/${s.id}/${key}"><b class="grow">${esc(s.name)}</b><span class="pct">${s.reviewCoverage[key]} 題</span><span aria-hidden="true">›</span></a>`).join('')}</div>`;
  }).join('');
  view(`<p class="mute small">${audit.scanned.toLocaleString()} 題選擇題已與官方答案比對・${audit.papers} 份題本。本機有 ${audit.officialExplanations} 題附官方試題說明或疑義釋復。${audit.workedSolutions ? `已有 ${audit.workedSolutions.toLocaleString()} 題補上逐題詳解。` : ''}</p>${groups}`);
}

const solutionSteps = steps => `<ol class="solution-steps">${steps.map(step => `<li>${esc(step)}</li>`).join('')}</ol>`;

/* ---------- 首頁 ---------- */
async function home() {
  const idx = await getIndex(); setTop('這題會考');
  const dueN = Object.values(DB.d.r).filter(r => r.due <= Date.now()).length;
  const totQ = idx.subjects.reduce((a, s) => a + s.n, 0);
  const totX = idx.subjects.reduce((a, s) => a + s.x, 0);
  const yrs = idx.subjects.flatMap(s => s.papers.map(p => p.y)), y0 = Math.min(...yrs), y1 = Math.max(...yrs);
  const allDone = Object.keys(DB.d.a).length;
  const g = curGrade(), gInfo = GRADE_INFO[g], repN = (DB.d.reports || []).length;

  view(`
    <section class="hero">
      <div class="hero-brand">${LOGO}<div><div class="hero-name">這題會考</div><div class="hero-sub">台灣國中教育會考・歷屆試題單題刷題</div></div></div>
      <p class="hero-line">${y0}–${y1} 年共八屆官方試題，支援分年級刷題、單題詳解考點與上機模擬考。</p>
      <div class="hero-stats"><div><b>${totQ.toLocaleString()}</b><span>選擇題</span></div><div><b>${totX.toLocaleString()}</b><span>附考點</span></div><div><b>${allDone.toLocaleString()}</b><span>我已作答</span></div></div>
      <div class="hero-cta"><a class="btn hero-main" href="#/cbt">模擬考（計時）</a><a class="btn hero-ghost" href="#/s/${idx.subjects[0].id}/rand">${g === 'all' ? '隨機練 20 題' : `${gInfo.label}隨手練 20 題`}</a></div>
    </section>
    ${gradeTabsHTML(true)}
    ${repN ? `<div class="guardian-badge"><span>🌟</span><span class="grow"><b>題庫守護者</b>：你已協助回報 <b>${repN}</b> 題，謝謝你一起讓題庫更準確！</span></div>` : ''}
    ${Fun.homeCard()}
    ${(() => { try { const x = JSON.parse(sessionStorage.getItem('cap-sess')); return x && x.cbt && !x.done ? `<a class="card row resume" href="#/q" style="color:inherit"><div class="grow"><b>模擬考進行中</b><div class="mute small">${esc(x.title)}・已答 ${Object.keys(x.picks).length} / ${x.ids.length}</div></div><span class="btn primary">繼續作答</span></a>` : ''; } catch { return ''; } })()}
    ${dueN ? `<a class="card row" href="#/wrong" style="color:inherit"><div class="grow"><b>今天有 ${dueN} 題該複習</b><div class="mute small">錯題依 1、3、7、14 天記憶曲線排程</div></div><span class="btn primary">複習</span></a>` : ''}
    ${idx.reviewAudit ? '<a class="card row" href="#/quality"><b class="grow">會考題庫覆核清單</b><span aria-hidden="true">›</span></a>' : ''}
    <h2>最近三屆</h2>${recentYearLinks(idx)}
    <h2>選擇題科目${g !== 'all' ? `（${esc(gInfo.label)}範圍）` : ''}</h2>
    ${idx.subjects.map(s => {
      const done = Object.values(DB.d.a).filter(a => a.s === s.id), ok = done.filter(a => a.ok).length;
      return `<a class="card" href="#/s/${s.id}${g !== 'all' ? '/topics' : ''}" style="display:block;color:inherit">
        <div class="row"><h3 class="grow">${esc(s.name)}</h3><span class="mute small">${g !== 'all' ? `${esc(gInfo.label)}優先・` : ''}${s.n} 題</span></div>
        <div class="mute small">已做 ${done.length} 題${done.length ? `・正確率 <span class="pct">${pct(ok, done.length)}%</span>` : ''}・附考點 ${s.x} 題</div>
        <div class="bar"><i style="width:${pct(done.length, s.n)}%"></i></div></a>`;
    }).join('')}
    <h2>非選擇題與寫作</h2>
    <a class="card row" href="#/nonchoice" style="color:inherit">
      <div class="grow"><b>數學非選（16 題）＆ 寫作測驗（8 屆）</b><div class="mute small">108–115 年題目截圖與心測中心官方評分樣卷</div></div>
      <span class="btn small">查看 ›</span>
    </a>
    <div class="card"><h3>離線使用</h3><p class="mute small" style="margin:4px 0 10px">先下載全部科目的文字題庫，沒有網路時也能單題刷題。題目附圖會在瀏覽後自動快取保存。</p>
      <button class="btn block" id="dl">下載全部會考題庫</button><div id="dlmsg" class="mute small" style="margin-top:6px"></div></div>
    <p class="mute small">試題、答案與全國通過率來自國立臺灣師範大學心理與教育測驗研究發展中心。標示「官方說明」的題目附心測中心資料來源。考點與練習提示由 AI 輔助整理。</p>`);

  bindGradeTabs(() => home());
  Fun.bindHome();
  $('#dl').onclick = async e => {
    const button = e.currentTarget, m = $('#dlmsg');
    button.disabled = true;
    try {
      if (!navigator.serviceWorker?.controller) {
        m.textContent = '離線快取準備中，請稍候再下載。';
        return;
      }
      let i = 0;
      for (const s of idx.subjects) {
        m.textContent = `下載中 ${++i}/${idx.subjects.length}：${s.name}`;
        await getSubj(s.id, true);
      }
      await getNonChoice();
      m.textContent = '完成，題庫已快取可離線作答。';
    } catch {
      m.textContent = '題庫下載未完成，請確認網路連線後再試。';
    } finally {
      button.disabled = false;
    }
  };
}

/* ---------- 數學非選與寫作樣卷 ---------- */
async function nonChoiceView(selectedYear) {
  const list = await getNonChoice();
  setTop('數學非選與寫作測驗', '#/');
  const yr = Number(selectedYear) || list[0].year;
  const cur = list.find(x => x.year === yr) || list[0];
  const notes = DB.d.notes[cur.year] || {};
  view(`
    <div class="card">
      <label class="mute small">選擇年份</label>
      <select id="nc-yr" style="margin-top:6px">${list.map(x => `<option value="${x.year}" ${x.year === cur.year ? 'selected' : ''}>${x.year} 年（${x.curriculum}）</option>`).join('')}</select>
    </div>
    ${cur.mathNonChoice ? `<div class="card">
      <h3>${cur.year} 年・數學科非選擇題（第 1～2 題）</h3>
      <p class="mute small" style="margin:4px 0 10px">可在紙上寫出完整計算與推論過程，再對照心測中心官方評分樣卷。</p>
      ${cur.mathNonChoice.fig ? `<img class="fig" src="${cur.mathNonChoice.fig}" alt="${cur.year} 年數學非選擇題" loading="lazy">` : ''}
      <div class="btns">
        ${cur.mathNonChoice.samples.map((u, i) => `<a class="btn" href="${esc(u)}" target="_blank" rel="noopener noreferrer">第 ${i + 1} 題官方評分樣卷 ↗</a>`).join('')}
      </div>
      <details class="draft-section"><summary>記下解題過程</summary>
        <label>第 1 題<textarea data-note="math1" rows="4"></textarea></label>
        <label>第 2 題<textarea data-note="math2" rows="4"></textarea></label>
      </details>
      ${cur.mathNonChoice.solutions?.map((steps, i) => `<details class="worked-solution"><summary>第 ${i + 1} 題詳解</summary>${solutionSteps(steps)}</details>`).join('') || ''}
    </div>` : ''}
    ${cur.writing ? `<div class="card">
      <h3>${cur.year} 年・寫作測驗</h3>
      <p class="mute small" style="margin:4px 0 10px">練習時間 50 分鐘，完成後可對照官方 1～6 級分樣卷與說明。</p>
      ${cur.writing.fig ? `<img class="fig" src="${cur.writing.fig}" alt="${cur.year} 年寫作測驗題目" loading="lazy">` : ''}
      <div class="btns">
        ${cur.writingSamples.map((u, i) => `<a class="btn" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${i + 1} 級分樣卷 ↗</a>`).join('')}
      </div>
      <label class="draft-section">寫作草稿<textarea data-note="writing" rows="8"></textarea></label>
      <p class="mute small">草稿只儲存在這台裝置上。</p>
    </div>` : ''}`);
  $('#nc-yr').onchange = e => (location.hash = '#/nonchoice/' + e.target.value);
  document.querySelectorAll('[data-note]').forEach(field => {
    field.value = notes[field.dataset.note] ?? '';
    field.oninput = () => {
      (DB.d.notes[cur.year] ??= {})[field.dataset.note] = field.value;
      DB.save();
    };
  });
}

/* ---------- 科目頁 ---------- */
async function subject(id, tab = 'year') {
  await getIndex(); const meta = subjMeta(id);
  if (!meta) return (location.hash = '#/');
  const sj = await getSubj(id);
  setTop(meta.name, '#/');
  const g = curGrade(), gInfo = GRADE_INFO[g];
  const gList = sj.list.filter(q => inGrade(q, g));
  const ids = gList.map(q => q.id), st = statOf(ids);
  const wrongIds = ids.filter(i => DB.d.a[i] && !DB.d.a[i].ok);
  let body = '';
  if (tab === 'year') {
    body = `${g !== 'all' ? `<p class="mute small" style="margin:-4px 0 8px">歷屆試卷為完整會考題本；若想只練 <b>${esc(gInfo.label)}</b> 範圍，請點上方「隨機 20 題」或切換「依章節知識點」。</p>` : ''}
      <div class="card list">${meta.papers.map(p => {
      const pid = sj.list.filter(q => q.ex === p.ex).map(q => q.id), s2 = statOf(pid);
      const savedPaper = DB.d.p[p.ex];
      return `<a class="item" href="#/s/${id}/paper/${p.ex}"><div class="grow"><b>${yearLabel(p)}</b>
        <div class="mute small">${p.n} 題・已做 ${s2.n}${s2.n ? `・正確率 ${pct(s2.ok, s2.n)}%` : ''}${savedPaper?.grade ? `・上次等級 ${savedPaper.grade}` : ''}</div></div>
        <span class="btn small" data-exam="${p.ex}">模擬考</span></a>`;
    }).join('')}</div>${id === 'english-listening' ? '<p class="mute small">註：109 年英語（聽力）配合防疫措施暫停施測。</p>' : ''}`;
  } else {
    const byTopic = {};
    for (const q of gList) if (q.tp) (byTopic[q.tp] ??= []).push(q.id);
    body = meta.chapters.map(c => {
      const rows = c.topics.filter(t => byTopic[t]).map(t => {
        const s2 = statOf(byTopic[t]), tg = topicGrade(t);
        return `<a class="item" href="#/s/${id}/topic/${encodeURIComponent(t)}"><div class="grow">${esc(t)}<span class="chip grade-chip g${tg}">${gradeTag(t)}</span>
          <div class="mute small">${byTopic[t].length} 題・已做 ${s2.n}${s2.n ? `・正確率 ${pct(s2.ok, s2.n)}%` : ''}</div></div><span class="mute">›</span></a>`;
      }).join('');
      return rows ? `<h2>${esc(c.name)}</h2><div class="card list">${rows}</div>` : '';
    }).join('');
    if (g !== 'all') body += `<p class="mute small">已依常見課綱篩選 <b>${esc(gInfo.label)}</b> 範圍（不同版本進度略有差異，切到「國三・全部」即可看全部章節）。</p>`;
  }
  view(`
    <div class="card"><div class="row"><div class="grow"><div class="mute small">108–115 年歷屆題庫</div><b>${esc(meta.full)}</b></div></div>
      <div class="mute small" style="margin-top:4px">${g === 'all' ? `共 ${ids.length} 題` : `${esc(gInfo.label)}範圍約 ${ids.length} 題（全科 ${sj.list.length} 題）`}・已做 ${st.n}・正確率 ${pct(st.ok, st.n)}%</div>
      <div style="margin-top:10px">${gradeTabsHTML(false)}</div>
      <div class="btns">
        <a class="btn primary" href="#/s/${id}/rand">${g === 'all' ? '隨機 20 題' : `${gInfo.label}隨機 20 題`}</a>
        <a class="btn" href="#/s/${id}/new">只做沒做過的</a>
        <a class="btn" href="#/s/${id}/wrong">只做答錯過的（${wrongIds.length}）</a>
        <a class="btn" href="#/s/${id}/custom">依分類抽題考試</a>
        <a class="btn" href="#/cbt/${id}">上機模擬考</a>
      </div></div>
    <div class="seg" id="sub-tab"><button data-t="year" class="${tab === 'year' ? 'on' : ''}">依年份（逐題練習）</button><button data-t="topic" class="${tab === 'topic' ? 'on' : ''}">依章節知識點</button></div>
    ${body}`);
  bindGradeTabs(() => subject(id, tab));
  document.querySelectorAll('#sub-tab button').forEach(b => b.onclick = () => (location.hash = `#/s/${id}${b.dataset.t === 'topic' ? '/topics' : ''}`));
  document.querySelectorAll('[data-exam]').forEach(b => b.onclick = e => { e.preventDefault(); e.stopPropagation(); location.hash = `#/exam/${id}/${b.dataset.exam}`; });
}

/* ---------- 依分類抽題 ---------- */
async function custom(id) {
  await getIndex(); const meta = subjMeta(id), sj = await getSubj(id);
  setTop('依分類抽題', `#/s/${id}`);
  const byTopic = {};
  for (const q of sj.list) if (q.tp) (byTopic[q.tp] ??= []).push(q);
  const saved = (() => { try { return JSON.parse(localStorage.getItem('cap-custom-' + id)) || {}; } catch { return {}; } })();
  const chs = meta.chapters.map(c => ({ ...c, topics: c.topics.filter(t => byTopic[t]) })).filter(c => c.topics.length);
  const years = [...new Set(sj.list.map(q => q.y))].sort((a, b) => b - a);
  view(`
    <div class="card"><h3>1. 選擇知識點範圍</h3>
      <div class="btns" style="margin:6px 0"><button class="btn small" id="g7">只選國一</button><button class="btn small" id="g8">國一～國二</button><button class="btn small" id="all">全選</button><button class="btn small" id="none">全不選</button></div>
      ${chs.map((c, ci) => `<details ${ci === 0 ? 'open' : ''}><summary><label><input type="checkbox" data-ch="${ci}"> <b>${esc(c.name)}</b></label>
        <span class="mute small">（${c.topics.reduce((s, t) => s + byTopic[t].length, 0)} 題）</span></summary>
        ${c.topics.map(t => `<label class="row small" style="padding:4px 0 4px 24px"><input type="checkbox" data-tp="${esc(t)}" data-ci="${ci}" ${saved.tp ? (saved.tp.includes(t) ? 'checked' : '') : (topicGrade(t) <= GRADE_INFO[curGrade()].max ? 'checked' : '')}>
          <span class="grow">${esc(t)}<span class="chip grade-chip g${topicGrade(t)}">${gradeTag(t)}</span></span><span class="mute">${byTopic[t].length} 題・${(() => { const s = statOf(byTopic[t].map(q => q.id)); return s.n ? pct(s.ok, s.n) + '%' : '未做'; })()}</span></label>`).join('')}
      </details>`).join('')}
    </div>
    <div class="card"><h3>2. 練習設定</h3>
      <label class="mute small">年份範圍</label>
      <select id="yr"><option value="0">全部年份（108–115 年）</option><option value="111">111 年以後（108 新課綱）</option>${years.map(y => `<option value="${y}">${y} 年以後</option>`).join('')}</select>
      <label class="mute small" style="display:block;margin-top:10px">題數</label>
      <select id="cnt">${[10, 20, 35, 50].map(n => `<option ${n === (saved.cnt || 20) ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <label class="mute small" style="display:block;margin-top:10px">抽題優先順序</label>
      <select id="pri"><option value="rand">完全隨機</option><option value="weak" ${saved.pri === 'weak' ? 'selected' : ''}>優先抽答錯過、沒做過的</option></select>
      <label class="mute small" style="display:block;margin-top:10px">作答模式</label>
      <select id="mode"><option value="p" ${saved.mode !== 'e' ? 'selected' : ''}>練習（每題點選立即看答案與詳解）</option><option value="e" ${saved.mode === 'e' ? 'selected' : ''}>考試（計時、交卷後統一看答案）</option></select>
      <p class="mute small" id="info" style="margin-top:10px"></p>
      <button class="btn primary block" id="go">開始作答</button>
    </div>`);
  const boxes = () => [...document.querySelectorAll('[data-tp]')];
  const pick = () => {
    const sel = new Set(boxes().filter(b => b.checked).map(b => b.dataset.tp)), y = +$('#yr').value;
    return sj.list.filter(q => q.tp && sel.has(q.tp) && (!y || q.y >= y));
  };
  const sync = () => {
    document.querySelectorAll('[data-ch]').forEach(c => {
      const b = boxes().filter(x => x.dataset.ci === c.dataset.ch);
      c.checked = b.every(x => x.checked);
      c.indeterminate = !c.checked && b.some(x => x.checked);
    });
    const pool = pick(), n = Math.min(+$('#cnt').value, pool.length);
    $('#info').textContent = `符合條件 ${pool.length} 題，將抽 ${n} 題${$('#mode').value === 'e' ? `，限時 ${Math.ceil(n * 1.4)} 分鐘` : ''}。`;
    $('#go').disabled = !n;
  };
  document.querySelectorAll('[data-ch]').forEach(c => c.onchange = () => { boxes().filter(x => x.dataset.ci === c.dataset.ch).forEach(x => x.checked = c.checked); sync(); });
  document.querySelectorAll('[data-ch]').forEach(c => c.closest('label').onclick = e => e.stopPropagation());
  boxes().forEach(b => b.onchange = sync);
  ['yr', 'cnt', 'mode'].forEach(k => $('#' + k).onchange = sync);
  $('#g7').onclick = () => { boxes().forEach(b => b.checked = topicGrade(b.dataset.tp) <= 7); sync(); };
  $('#g8').onclick = () => { boxes().forEach(b => b.checked = topicGrade(b.dataset.tp) <= 8); sync(); };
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
    try { localStorage.setItem('cap-custom-' + id, JSON.stringify({ tp: boxes().filter(b => b.checked).map(b => b.dataset.tp), cnt: +$('#cnt').value, pri, mode })); } catch {}
    startSession({ sid: id, ids, title: `分類${mode === 'e' ? '考試' : '練習'}・${meta.name}`, mode, limit: mode === 'e' ? Math.ceil(n * 1.4) * 60 : 0, back: `#/s/${id}/custom` });
  };
}

/* ---------- 單題獨立頁面作答 ---------- */
function startSession(o) {
  S.sess = { i: 0, picks: {}, start: Date.now(), done: false, ...o };
  try { sessionStorage.setItem('cap-sess', JSON.stringify(S.sess)); } catch {}
  location.hash = '#/q';
}
function saveSess() { try { sessionStorage.setItem('cap-sess', JSON.stringify(S.sess)); } catch {} }
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

async function begin(id, kind, arg, back = `#/s/${id}`) {
  await getIndex(); const meta = subjMeta(id);
  if (!meta) return (location.hash = '#/');
  const sj = await getSubj(id);
  let ids = [], title = '', mode = 'p', limit = 0, exKey = null, exYear = null;
  if (kind === 'paper') {
    const p = meta.papers.find(p => p.ex === arg);
    if (!p) return (location.hash = back);
    ids = sj.list.filter(q => q.ex === arg).sort((a, b) => a.no - b.no).map(q => q.id);
    title = `${p.y} 年・${meta.name}`; exKey = p.ex; exYear = p.y;
  } else if (kind === 'exam') {
    const p = meta.papers.find(p => p.ex === arg);
    if (!p) return (location.hash = back);
    ids = sj.list.filter(q => q.ex === arg).sort((a, b) => a.no - b.no).map(q => q.id);
    title = `模擬考・${p.y} 年${meta.name}`; mode = 'e'; limit = meta.minutes * 60; exKey = p.ex; exYear = p.y;
  } else if (kind === 'topic') {
    ids = sj.list.filter(q => q.tp === arg).sort((a, b) => b.y - a.y || a.no - b.no).map(q => q.id);
    title = arg;
  } else if (kind === 'rand') {
    const g = curGrade(), pool = sj.list.filter(q => inGrade(q, g));
    ids = shuffle(pool.map(q => q.id)).slice(0, 20);
    title = `${g === 'all' ? '隨機' : GRADE_INFO[g].label + '隨機'} 20 題・${meta.name}`;
  } else if (kind === 'new') {
    const g = curGrade(), pool = sj.list.filter(q => inGrade(q, g) && !DB.d.a[q.id]);
    ids = shuffle(pool.map(q => q.id)).slice(0, 20);
    title = `${g === 'all' ? '' : GRADE_INFO[g].label}沒做過的・${meta.name}`;
  } else if (kind === 'wrong') {
    const g = curGrade(), pool = sj.list.filter(q => inGrade(q, g) && DB.d.a[q.id] && !DB.d.a[q.id].ok);
    ids = shuffle(pool.map(q => q.id));
    title = `${g === 'all' ? '' : GRADE_INFO[g].label}答錯過的・${meta.name}`;
  } else if (kind === 'quality' && Object.hasOwn(QUALITY_FILTERS, arg)) {
    const filter = QUALITY_FILTERS[arg];
    ids = sj.list.filter(filter.matches).map(q => q.id);
    title = `${filter.label}・${meta.name}`;
  }
  if (!ids.length) { view('<p class="empty">這個範圍目前沒有題目</p>'); setTop(meta.name, `#/s/${id}`); return; }
  history.replaceState(null, '', back);
  startSession({ sid: id, ids, title, mode, limit, exKey, exYear, cbt: kind === 'exam', flags: {}, back });
}

function mountListeningBar(q) {
  const bar = $('#listen-bar');
  if (!bar) return;
  const audio = $('#q-audio', bar), status = $('#q-audio-msg', bar), pickBtn = $('#q-audio-pick', bar), fileIn = $('#q-audio-file', bar);
  let active = true;
  let loadTurn = 0;
  const loadAudio = async (file = null) => {
    const turn = ++loadTurn;
    status.textContent = '載入本題音檔中…';
    try {
      const url = await globalThis.CapAudio.getQuestionUrl(q.y, q.no, file);
      if (!active || turn !== loadTurn || !url) return;
      audio.src = url;
      audio.hidden = false;
      status.textContent = `${q.y} 年英語聽力・第 ${q.no} 題音檔`;
      pickBtn.hidden = true;
    } catch (err) {
      if (!active || turn !== loadTurn) return;
      status.textContent = (file ? err.message : '尚未載入聽力音檔包，可選取本機 ZIP 播放');
      pickBtn.hidden = false;
    }
  };
  pickBtn.onclick = () => fileIn.click();
  fileIn.onchange = () => { if (fileIn.files[0]) loadAudio(fileIn.files[0]); fileIn.value = ''; };
  loadAudio();
  return () => { active = false; audio.pause(); };
}

function renderQuestionMedia(q) {
  const paper = paperMeta(S.sess.sid, q.y);
  const listening = S.sess.sid === 'english-listening';
  const listenHTML = listening ? `
    <div class="listen-bar" id="listen-bar">
      <div class="listen-head"><span id="q-audio-msg" role="status">載入第 ${q.no} 題音檔…</span>
        <button type="button" class="btn small" id="q-audio-pick" hidden>選取聽力 ZIP</button>
        <input type="file" id="q-audio-file" accept=".zip,application/zip" hidden>
      </div>
      <audio id="q-audio" controls preload="auto" hidden></audio>
      ${officialLink(paper?.audio || paper?.source, '官方聽力 ZIP', 'audio-source')}
    </div>` : '';
  const passageHTML = q.pf ? `
    <details class="passage-box" open>
      <summary>📖 題組共用選文／圖表（第 ${esc(q.gr)} 題）</summary>
      <img class="fig" src="${q.pf}" alt="第 ${esc(q.gr)} 題題組選文">
    </details>` : '';
  const stemHTML = q.hs ? '' : !garbled(q.st) ? `<div class="stem">${esc(q.st)}</div>`
    : q.fg ? '' : '<div class="stem mute">這題的文字無法從原卷正確擷取，請展開下方「對照官方原卷」閱讀題目。</div>';
  const figHTML = q.fg ? `<img class="fig" src="${q.fg}" alt="第 ${q.no} 題題目圖表">` : '';
  const originalHTML = !listening && paper?.source && q.pg ? `
    <details class="original-box" id="q-original">
      <summary>對照官方原卷（PDF 第 ${q.pg} 頁）</summary>
      <div class="original-links">${officialLink(paper.source, '另開官方 PDF')}</div>
      <div class="pdf-reader"></div>
    </details>` : '';
  return listenHTML + passageHTML + stemHTML + figHTML + originalHTML;
}

function mountQuestionMedia(q) {
  const releaseAudio = mountListeningBar(q);
  const details = $('#q-original');
  let reader;
  if (details) {
    details.ontoggle = async () => {
      if (!details.open || reader) return;
      try {
        const { mountPDF } = await import('./pdf-reader.mjs');
        if (!details.isConnected || !details.open || reader) return;
        reader = mountPDF($('.pdf-reader', details), { source: `./originals/${q.ex}.pdf`, page: q.pg });
      } catch {
        if (details.isConnected) $('.pdf-reader', details).textContent = '可用上方連結開啟原卷。';
      }
    };
  }
  releaseQuestionMedia = () => { releaseAudio?.(); reader?.destroy(); };
}

let tick = null;
async function question(reviewIndex = null) {
  if (!S.sess) try { S.sess = JSON.parse(sessionStorage.getItem('cap-sess')); } catch {}
  const ss = S.sess; if (!ss) return (location.hash = '#/');
  const reviewing = reviewIndex !== null;
  if (reviewing && (!ss.done || !/^\d+$/.test(reviewIndex) || Number(reviewIndex) >= ss.ids.length)) return (location.hash = '#/q');
  if (ss.done && !reviewing) return result();
  const index = reviewing ? Number(reviewIndex) : ss.i;
  const sj = await getSubj(ss.sid), q = sj.map[ss.ids[index]];
  if (!q) return (location.hash = '#/');
  if (ss.cbt && !reviewing) return cbtQuestion(ss, sj, q);

  setTop(reviewing ? '逐題檢視' : ss.title, reviewing ? '#/q' : ss.back);
  const pick = ss.picks[q.id], exam = ss.mode === 'e' && !reviewing, shown = reviewing || (!exam && Boolean(pick));
  const optHTML = Object.entries(q.op).map(([k, v]) => {
    let cls = '';
    if (shown) cls = isRight(q, k) ? 'right' : k === pick ? 'wrong' : '';
    else if (exam && pick === k) cls = 'sel';
    return `<button class="opt ${cls}" data-k="${k}" ${reviewing ? 'disabled' : ''}><b>${k}</b><span>${optText(q, k, v)}</span></button>`;
  }).join('');

  const ansTxt = q.an === '*' ? '一律給分' : (q.an || '').split('').join('、');
  const prNote = diffTxt(q.pr);
  const official = S.idx.years?.[q.y];
  const source = q.doubtSource || (q.ref === 'doubt' ? official?.disputes : official?.specUrl);
  const sourceLabel = q.doubtSource ? '官方釋復摘要' : q.ref === 'doubt' ? '官方試題疑義釋復' : '官方試題說明';
  const finding = q.reviewFinding;
  const correct = isRight(q, pick);
  const exHTML = shown ? `<div class="ex">
      <div class="result ${!pick ? '' : correct ? 'ok' : 'bad'}">${!pick ? '未作答' : correct ? '答對了' : '答錯了'}・答案 ${ansTxt}</div>
      ${isGift(q) ? `<div class="gift">★ 官方公告：${finalTxt(q)}</div>` : ''}
      ${finding ? `<p class="mute small"><b>優先覆核</b><br>${esc(finding.note)} ${officialLink(finding.reference, '查看核對來源', 'source-link')}</p>` : ''}
      ${prNote ? `<div class="mute small" style="margin-top:4px">${esc(prNote)}</div>` : ''}
      ${q.solution ? `<h4>逐題詳解</h4>${solutionSteps(q.solution)}` : ''}
      ${q.k && !q.solution ? `<h4>考點</h4><div>${esc(q.k)}</div>` : ''}
      ${q.k && (q.of || !q.solution) ? `<h4>${q.of ? sourceLabel : '練習提示'}</h4><div>${esc(q.w)}</div>` : ''}
      ${q.of ? officialLink(source, '查看來源', 'source-link') : ''}
      ${q.k && q.tg?.length ? `<div style="margin-top:10px">${q.tg.map(t => `<span class="chip">#${esc(t)}</span>`).join('')}</div>` : ''}</div>` : '';

  view(`
    <div class="row mute small" style="margin-bottom:6px"><span class="grow">第 ${index + 1} / ${ss.ids.length} 題</span>
      ${exam && ss.limit ? `<span class="timer" id="timer"></span>` : ''}</div>
    <div class="bar" style="margin-bottom:12px"><i style="width:${pct(index + 1, ss.ids.length)}%"></i></div>
    <details class="card" ${ss.gridOpen ? 'open' : ''}><summary>題號總覽（已答 ${Object.keys(ss.picks).length} / ${ss.ids.length}）</summary><div class="grid" style="margin-top:8px">${ss.ids.map((id, i) => {
      const p = ss.picks[id], qi = sj.map[id];
      const stCls = !p ? '' : exam ? 'done' : isRight(qi, p) ? 'right' : 'wrong';
      return `<a href="#" data-go="${i}" class="${stCls} ${i === index ? 'cur' : ''}">${i + 1}</a>`;
    }).join('')}</div></details>
    <div class="card">
      <div class="q-meta">
        <span class="chip">${q.y} 年（${esc(q.cu)}）・第 ${q.no} 題</span>
        ${!exam && isGift(q) ? `<span class="chip warn">★ 一律給分</span>` : ''}
        ${!exam && q.ch ? `<span class="chip">${esc(q.ch)}</span>` : ''}
        ${!exam && q.tp ? `<span class="chip">${esc(q.tp)}</span><span class="chip grade-chip g${topicGrade(q.tp)}">${gradeTag(q.tp)}</span>` : ''}
        ${!exam && q.of ? `<span class="chip official">官方說明</span>` : ''}
        ${!exam && finding ? '<span class="chip warn">優先覆核</span>' : ''}
      </div>
      ${renderQuestionMedia(q)}
      ${optHTML}${exHTML}${!exam ? renderReportWidget(q, ss.sid) : ''}
    </div>
    <div class="qnav">
      <button class="btn" id="prev" ${index ? '' : 'disabled'}>上一題</button>
      ${index < ss.ids.length - 1 ? `<button class="btn primary" id="next">下一題</button>` : reviewing ? '' : `<button class="btn primary" id="finish">${exam ? '交卷' : '完成統計'}</button>`}
      ${reviewing ? '<a class="btn" href="#/q">回成績</a>' : ''}
    </div>`);

  mountQuestionMedia(q);
  if (!exam) bindReportWidget(q, ss.sid);
  document.querySelectorAll('.opt').forEach(b => b.onclick = () => {
    if (reviewing) return;
    if (!exam && ss.picks[q.id]) return;
    ss.picks[q.id] = b.dataset.k;
    if (!exam) record(q, ss.sid, b.dataset.k);
    saveSess(); question();
  });
  const go = i => {
    if (reviewing) { location.hash = `#/q/review/${i}`; return; }
    ss.i = i; saveSess(); question();
  };
  document.querySelectorAll('[data-go]').forEach(a => a.onclick = e => { e.preventDefault(); go(+a.dataset.go); });
  const det = $('details.card'); if (det) det.ontoggle = () => { ss.gridOpen = det.open; saveSess(); };
  $('#prev').onclick = () => go(index - 1);
  $('#next') && ($('#next').onclick = () => go(index + 1));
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
  if (!ss || ss.done || ss.finishing) return;
  if (ss.mode === 'e' && !timeout) {
    const blank = ss.ids.length - Object.keys(ss.picks).length, fl = Object.keys(ss.flags || {}).length;
    const msg = [blank && `還有 ${blank} 題沒作答`, fl && `${fl} 題標記待檢查`].filter(Boolean).join('、');
    if (!confirm(msg ? `${msg}，確定交卷？` : '確定交卷？')) return;
  }
  ss.finishing = true;
  clearInterval(tick); document.body.classList.remove('cbt-on'); removeEventListener('beforeunload', guard);
  try {
    const sj = await getSubj(ss.sid);
    if (ss.mode === 'e') {
      for (const id of ss.ids) if (ss.picks[id]) record(sj.map[id], ss.sid, ss.picks[id]);
    }
    if (ss.exKey) {
      const ok = ss.ids.filter(id => ss.picks[id] && isRight(sj.map[id], ss.picks[id])).length;
      const gInfo = ss.exYear ? calcCapGrade(ss.exYear, ss.sid, ok) : null;
      DB.d.p[ss.exKey] = { ok, n: ss.ids.length, grade: gInfo?.grade || '', t: Date.now() };
      DB.save();
    }
    ss.done = true; ss.end = Date.now();
  } finally {
    delete ss.finishing;
  }
  saveSess(); result();
}

async function result() {
  await getIndex();
  const ss = S.sess, sj = await getSubj(ss.sid);
  setTop(ss.title, ss.back);
  const qs = ss.ids.map(id => sj.map[id]);
  const ok = qs.filter(q => ss.picks[q.id] && isRight(q, ss.picks[q.id])).length;
  const answered = Object.keys(ss.picks).length;
  const byTopic = {};
  for (const q of qs) {
    const t = q.tp || '未分類';
    const o = (byTopic[t] ??= { n: 0, ok: 0 });
    o.n++;
    if (ss.picks[q.id] && isRight(q, ss.picks[q.id])) o.ok++;
  }
  const weak = Object.entries(byTopic).filter(([t, v]) => v.n >= 2 && t !== '未分類' && v.ok < v.n).sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n).slice(0, 5);
  const score = Math.round((ok / qs.length) * 100);
  const mathSum = (ss.sid === 'math' && Number.isInteger(ss.m1) && Number.isInteger(ss.m2)) ? ss.m1 + ss.m2 : null;
  const capGrade = ss.exYear ? calcCapGrade(ss.exYear, ss.sid, ok, mathSum) : null;

  view(`
    <div class="card" style="text-align:center">
      <div class="mute">${ss.mode === 'e' ? '模擬考成績' : '本次練習結果'}</div>
      <div class="big">${ss.mode === 'e' ? score + ' 分' : pct(ok, answered || qs.length) + '%'}</div>
      ${capGrade?.grade ? `<div class="grade-badge">能力等級試算 ${esc(capGrade.grade)}</div>` : ''}
      ${capGrade?.note ? `<div class="mute small" style="margin-top:4px">${esc(capGrade.note)}</div>` : ''}
      <div class="mute" style="margin-top:6px">答對 ${ok} / ${qs.length} 題${answered < qs.length ? `・未作答 ${qs.length - answered}` : ''}${ss.end ? `・用時 ${Math.max(1, Math.round((ss.end - ss.start) / 60000))} 分` : ''}</div>
      ${ss.exYear && ss.sid === 'math' ? `<div class="row" style="justify-content:center;margin-top:10px">
        <span class="mute small">非選自評</span>
        <select id="m1" aria-label="第一題自評級分" style="max-width:115px"><option value="">第 1 題級分</option>${[0, 1, 2, 3].map(v => `<option value="${v}" ${ss.m1 === v ? 'selected' : ''}>第1題 ${v}分</option>`).join('')}</select>
        <select id="m2" aria-label="第二題自評級分" style="max-width:115px"><option value="">第 2 題級分</option>${[0, 1, 2, 3].map(v => `<option value="${v}" ${ss.m2 === v ? 'selected' : ''}>第2題 ${v}分</option>`).join('')}</select>
        <a class="btn small" href="#/nonchoice/${ss.exYear}">評分樣卷</a>
      </div>` : ''}
    </div>
    ${weak.length ? `<h2>需要加強的知識點</h2><div class="card list">${weak.map(([t, v]) => `<a class="item" href="#/s/${ss.sid}/topic/${encodeURIComponent(t)}"><span class="grow">${esc(t)}</span><span class="pct">${v.ok}/${v.n}</span><span class="mute">›</span></a>`).join('')}</div>` : ''}
    <h2>逐題檢視（點題號看單題詳解）</h2>
    <div class="card"><div class="grid">${qs.map((q, i) => `<a href="#/q/review/${i}" data-r="${i}" class="${ss.picks[q.id] ? (isRight(q, ss.picks[q.id]) ? 'right' : 'wrong') : ''}" aria-label="第 ${i + 1} 題${ss.picks[q.id] ? (isRight(q, ss.picks[q.id]) ? '答對' : '答錯') : '未作答'}">${i + 1}</a>`).join('')}</div></div>
    <div class="btns"><a class="btn primary" href="${ss.back}">${ss.back === '#/cbt' ? '再考一份' : '返回選單'}</a></div>`);

  if ($('#m1')) {
    const updMath = () => {
      ss.m1 = $('#m1').value === '' ? null : +$('#m1').value;
      ss.m2 = $('#m2').value === '' ? null : +$('#m2').value;
      if (ss.exKey) {
        const sum = Number.isInteger(ss.m1) && Number.isInteger(ss.m2) ? ss.m1 + ss.m2 : null;
        const g = calcCapGrade(ss.exYear, 'math', ok, sum);
        if (g?.grade && DB.d.p[ss.exKey]) { DB.d.p[ss.exKey].grade = g.grade; DB.save(); }
      }
      saveSess(); result();
    };
    $('#m1').onchange = updMath; $('#m2').onchange = updMath;
  }
}

/* ---------- 上機模擬考 ---------- */
const guard = e => { e.preventDefault(); e.returnValue = ''; };
async function cbtSetup(sid) {
  const idx = await getIndex(); setTop('上機模擬考', sid ? `#/s/${sid}` : false);
  const saved = (() => { try { return JSON.parse(localStorage.getItem('cap-cbt')) || {}; } catch { return {}; } })();
  sid ||= saved.sid && idx.subjects.some(s => s.id === saved.sid) ? saved.sid : idx.subjects[0].id;
  const meta = subjMeta(sid);
  const years = [...new Set(meta.papers.map(p => p.y))];

  view(`
    <div class="card cbt-intro"><b>比照正式會考時間模擬</b><div class="mute small">每一題獨立頁面專注作答；作答中不顯示答案，可標記題目稍後檢查，交卷後自動換算當年 A++ ～ C 能力等級與逐題詳解。</div></div>
    <div class="card"><h3>科目</h3>
      <select id="sj">${idx.subjects.map(s => `<option value="${s.id}" ${s.id === sid ? 'selected' : ''}>${esc(s.name)}（標準 ${s.minutes} 分鐘）</option>`).join('')}</select>
      <h3 style="margin-top:14px">出題方式</h3>
      <div class="seg" id="src"><button data-v="paper">指定年份原卷</button><button data-v="rand">跨屆隨機抽題</button><button data-v="weak">弱點優先</button></div>
      <div id="opt-paper"><select id="paper">${meta.papers.map(p => `<option value="${p.ex}">${yearLabel(p)}（${p.n} 題）</option>`).join('')}</select>
        <p class="mute small">完整重現當年會考題本，交卷後依當年級距表換算 A++ ～ C 等級。</p></div>
      <div id="opt-rand" hidden>
        <div class="row"><select id="y0">${years.slice().reverse().map(y => `<option ${y === (saved.y0 || Math.min(...years)) ? 'selected' : ''}>${y}</option>`).join('')}</select><span>至</span>
          <select id="y1">${years.map(y => `<option ${y === (saved.y1 || years[0]) ? 'selected' : ''}>${y}</option>`).join('')}</select><span>年</span></div>
        <p class="mute small" id="rinfo"></p></div>
      <h3 style="margin-top:14px">題數與時間</h3>
      <div class="row"><select id="cnt">${[15, 25, 40, 50].map(n => `<option value="${n}" ${n === (saved.cnt || 25) ? 'selected' : ''}>${n} 題</option>`).join('')}</select>
        <select id="min"><option value="std">會考標準時間</option>${[25, 45, 60, 70, 80].map(m => `<option value="${m}" ${saved.min == m ? 'selected' : ''}>${m} 分鐘</option>`).join('')}<option value="0" ${saved.min === '0' ? 'selected' : ''}>不限時</option></select></div>
      <p class="mute small" id="tinfo"></p>
      <button class="btn primary block" id="go" style="margin-top:6px">開始模擬考</button>
    </div>`);

  let src = saved.src || 'paper';
  const sync = () => {
    document.querySelectorAll('#src button').forEach(b => b.classList.toggle('on', b.dataset.v === src));
    $('#opt-paper').hidden = src !== 'paper'; $('#opt-rand').hidden = src === 'paper';
    $('#cnt').disabled = src === 'paper';
    const pObj = meta.papers.find(p => p.ex === $('#paper').value) || meta.papers[0];
    const n = src === 'paper' ? pObj.n : +$('#cnt').value;
    const m = $('#min').value, mins = m === 'std' ? (src === 'paper' ? meta.minutes : Math.ceil(n * 1.4)) : +m;
    $('#tinfo').textContent = mins ? `共 ${n} 題，限時 ${mins} 分鐘。` : `共 ${n} 題，不限時。`;
    if (src !== 'paper') {
      const a = Math.min(+$('#y0').value, +$('#y1').value), b = Math.max(+$('#y0').value, +$('#y1').value);
      $('#rinfo').textContent = `從 ${a}–${b} 年題庫抽題${src === 'weak' ? '，優先抽答錯過與沒做過的題目' : ''}。`;
    }
    return { n, mins, pObj };
  };
  document.querySelectorAll('#src button').forEach(b => b.onclick = () => { src = b.dataset.v; sync(); });
  ['paper', 'y0', 'y1', 'cnt', 'min'].forEach(k => $('#' + k).onchange = sync);
  $('#sj').onchange = e => { localStorage.setItem('cap-cbt', JSON.stringify({ ...saved, sid: e.target.value, src })); cbtSetup(e.target.value); };
  sync();
  $('#go').onclick = async () => {
    const sj = await getSubj(sid), { n, mins, pObj } = sync();
    let ids, title, exKey = null, exYear = null;
    if (src === 'paper') {
      ids = sj.list.filter(q => q.ex === pObj.ex).sort((a, b) => a.no - b.no).map(q => q.id);
      title = `${pObj.y} 年會考・${meta.name}`; exKey = pObj.ex; exYear = pObj.y;
    } else {
      const a = Math.min(+$('#y0').value, +$('#y1').value), b = Math.max(+$('#y0').value, +$('#y1').value);
      let pool = shuffle(sj.list.filter(q => q.y >= a && q.y <= b));
      if (src === 'weak') { const sc = q => { const r = DB.d.a[q.id]; return !r ? 1 : r.ok ? 0 : 2; }; pool.sort((x, y) => sc(y) - sc(x)); }
      ids = shuffle(pool.slice(0, n).map(q => q.id));
      title = `${meta.name}・${a === b ? a : a + '–' + b} 年${src === 'weak' ? '弱點' : '隨機'} ${ids.length} 題`;
    }
    try { localStorage.setItem('cap-cbt', JSON.stringify({ sid, src, cnt: +$('#cnt').value, min: $('#min').value, y0: +$('#y0').value, y1: +$('#y1').value })); } catch {}
    startSession({ sid, ids, title, mode: 'e', cbt: true, exKey, exYear, flags: {}, limit: mins * 60, back: '#/cbt' });
  };
}

function cbtQuestion(ss, sj, q) {
  document.body.classList.add('cbt-on'); addEventListener('beforeunload', guard);
  ss.flags ??= {};
  const n = ss.ids.length, answered = Object.keys(ss.picks).length, flagged = !!ss.flags[q.id];
  view(`
    <div class="cbt">
      <div class="cbt-bar"><div class="grow"><div class="cbt-title">${esc(ss.title)}</div><div class="cbt-sub">已答 ${answered} / ${n}・標記 ${Object.keys(ss.flags).length}</div></div>
        <div class="cbt-time" id="timer">${ss.limit ? '' : '不限時'}</div></div>
      <div class="cbt-body">
        <div class="cbt-q">
          <div class="cbt-no">第 ${ss.i + 1} 題（原卷第 ${q.no} 題）<button class="cbt-flag ${flagged ? 'on' : ''}" id="flag">${flagged ? '★ 已標記' : '☆ 標記此題'}</button></div>
          ${renderQuestionMedia(q)}
          ${Object.entries(q.op).map(([k, v]) => `<button class="opt cbt-opt ${ss.picks[q.id] === k ? 'sel' : ''}" data-k="${k}"><i class="radio"></i><b>${k}</b><span>${optText(q, k, v)}</span></button>`).join('')}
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
    </div>`);
  mountQuestionMedia(q);
  const go = i => { ss.i = i; saveSess(); cbtQuestion(ss, sj, sj.map[ss.ids[i]]); };
  document.querySelectorAll('.cbt-opt').forEach(b => b.onclick = () => { ss.picks[q.id] = b.dataset.k; saveSess(); cbtQuestion(ss, sj, q); });
  $('#clear') && ($('#clear').onclick = () => { delete ss.picks[q.id]; saveSess(); cbtQuestion(ss, sj, q); });
  $('#flag').onclick = () => { if (ss.flags[q.id]) delete ss.flags[q.id]; else ss.flags[q.id] = 1; saveSess(); cbtQuestion(ss, sj, q); };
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
      if (el) { el.textContent = `${String(l / 60 | 0).padStart(2, '0')}:${String(l % 60 | 0 ? l % 60 : 0).padStart(2, '0')}`; el.classList.toggle('low', l <= 300); }
      if (!ss.warned && l <= 600) { ss.warned = 1; saveSess(); toast('剩下 10 分鐘'); }
    };
    draw(); tick = setInterval(draw, 1000);
  }
}
function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 3000); }

/* ---------- 錯題本（記憶曲線排程） ---------- */
async function wrong() {
  await getIndex(); setTop('錯題本');
  const now = Date.now(), items = Object.entries(DB.d.r);
  if (!items.length) return view('<p class="empty">目前沒有錯題。<br>答錯的題目會自動收進來，並依 1、3、7、14 天的記憶曲線安排複習；連續答對就會畢業移出。</p>');
  const bySubj = {};
  for (const [id, r] of items) (bySubj[r.s] ??= []).push({ id, ...r });
  view(`<p class="mute small">錯題依記憶曲線排程：答錯後隔 1 天複習，之後答對依序延到 3、7、14 天，全部答對就移出錯題本。</p>
    ${Object.entries(bySubj).map(([sid, arr]) => {
      const m = subjMeta(sid), due = arr.filter(x => x.due <= now).length;
      return `<div class="card"><div class="row"><div class="grow"><b>${esc(m?.name || sid)}</b><div class="mute small">錯題 ${arr.length} 題・今天到期應複習 ${due} 題</div></div>
        <button class="btn ${due ? 'primary' : ''}" data-s="${sid}" data-due="1" ${due ? '' : 'disabled'}>複習到期</button>
        <button class="btn" data-s="${sid}">練習全部</button></div></div>`;
    }).join('')}`);
  document.querySelectorAll('[data-s]').forEach(b => b.onclick = async () => {
    const sid = b.dataset.s, arr = bySubj[sid].filter(x => !b.dataset.due || x.due <= now).map(x => x.id);
    await getSubj(sid);
    startSession({ sid, ids: shuffle(arr), title: '錯題複習・' + (subjMeta(sid)?.name || ''), mode: 'p', back: '#/wrong' });
  });
}

/* ---------- 弱點分析 ---------- */
async function stats(sid) {
  const idx = await getIndex(); setTop('弱點分析');
  sid ||= idx.subjects[0].id;
  const sj = await getSubj(sid), meta = subjMeta(sid);
  const all = Object.values(DB.d.a), totalOk = all.filter(a => a.ok).length;
  const byT = {};
  for (const q of sj.list) {
    const a = DB.d.a[q.id];
    if (!a || !q.tp) continue;
    const o = (byT[q.tp] ??= { n: 0, ok: 0, ch: q.ch });
    o.n++; if (a.ok) o.ok++;
  }
  const rows = Object.entries(byT).sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n);
  view(`
    <div class="card"><div class="row"><div class="grow"><div class="mute small">全部科目已作答</div><div class="big" style="font-size:28px">${all.length} 題</div></div>
      <div><div class="mute small">整體正確率</div><div class="big" style="font-size:28px">${pct(totalOk, all.length)}%</div></div></div></div>
    <select id="subj">${idx.subjects.map(s => `<option value="${s.id}" ${s.id === sid ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>
    <h2>${esc(meta.name)}・各知識點正確率（由弱至強）</h2>
    ${rows.length ? `<div class="card list">${rows.map(([t, v]) => `<a class="item" href="#/s/${sid}/topic/${encodeURIComponent(t)}"><div class="grow">${esc(t)}<div class="mute small">${esc(v.ch)}・做過 ${v.n} 題</div>
      <div class="bar"><i style="width:${pct(v.ok, v.n)}%;background:${pct(v.ok, v.n) < 60 ? 'var(--bad)' : 'var(--ok)'}"></i></div></div><span class="pct">${pct(v.ok, v.n)}%</span></a>`).join('')}</div>`
      : '<p class="empty">這科還沒有作答紀錄，先挑幾題練習即可自動分析弱點！</p>'}
    <details class="card"><summary>資料備份與管理</summary><p class="mute small">作答紀錄與草稿只儲存在這台裝置上，可匯出備份。</p>
      <div class="btns"><button class="btn" id="exp">匯出紀錄</button><label class="btn">匯入紀錄<input type="file" id="imp" accept="application/json" hidden></label><button class="btn" id="clr">清除全部紀錄</button></div></details>`);
  $('#subj').onchange = e => (location.hash = '#/stats/' + e.target.value);
  $('#exp').onclick = () => { const b = new Blob([JSON.stringify(DB.d)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = '這題會考紀錄.json'; a.click(); };
  $('#imp').onchange = async e => { try { DB.d = JSON.parse(await e.target.files[0].text()); DB.d.a ??= {}; DB.d.r ??= {}; DB.d.p ??= {}; DB.d.notes ??= {}; DB.d.reports ??= []; DB.d.grade ??= 'all'; DB.save(); stats(sid); } catch { alert('檔案格式不正確'); } };
  $('#clr').onclick = () => { if (confirm('確定清除作答紀錄、錯題本與草稿？')) { DB.d = { a: {}, r: {}, p: {}, notes: {}, reports: DB.d.reports || [], grade: DB.d.grade || 'all' }; DB.save(); stats(sid); } };
}

/* ---------- 搜尋題目 ---------- */
async function search() {
  const idx = await getIndex(); setTop('搜尋題目');
  view(`<input type="search" id="kw" placeholder="輸入關鍵字，例如：東北季風、二次函數、光合作用、比較利益" autofocus>
    <p class="mute small">搜尋範圍：108–115 年全部科目（題幹、選項、考點關鍵字）</p><div id="res"></div>`);
  let timer;
  $('#kw').oninput = e => { clearTimeout(timer); timer = setTimeout(() => run(e.target.value.trim()), 220); };
  async function run(kw) {
    const res = $('#res');
    if (kw.length < 1) return (res.innerHTML = '');
    res.innerHTML = '<p class="mute">搜尋中…</p>';
    const hits = [];
    // 全形標點、上下標（CO₂、cm³）與空白都正規化後再比對，輸入 CO2 也找得到 CO₂
    const nz = t => t.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
    const key = nz(kw);
    for (const s of idx.subjects) {
      const sj = await getSubj(s.id);
      for (const q of sj.list) {
        const txt = [q.st, ...Object.values(q.op), ...(q.tg || []), q.ch || '', q.tp || '', q.k || ''].join(' ');
        if (nz(txt).includes(key)) hits.push([s, q]);
      }
    }
    const mk = t => {
      const safe = esc(t), sk = esc(kw);
      return sk ? safe.split(sk).join(`<mark>${sk}</mark>`) : safe;
    };
    res.innerHTML = hits.length ? `<p class="mute small">找到 ${hits.length} 題${hits.length > 100 ? '，顯示前 100 題' : ''}</p>` + hits.slice(0, 100).map(([s, q], i) =>
      `<a class="card" href="#" data-h="${i}" style="display:block;color:inherit"><div class="mute small">${esc(s.name)}・${q.y} 年・第 ${q.no} 題${q.ch ? `・${esc(q.ch)}` : ''}</div><div>${garbled(q.st) ? '<span class="mute">（題目文字為圖片，點開查看）</span>' : mk(q.st)}</div></a>`).join('')
      : '<p class="empty">找不到相關題目</p>';
    res.querySelectorAll('[data-h]').forEach(a => a.onclick = e => {
      e.preventDefault();
      const sel = hits.slice(0, 100), [s, clickedQ] = sel[+a.dataset.h];
      const same = sel.filter(([x]) => x.id === s.id).map(([, q]) => q.id);
      startSession({ sid: s.id, ids: same, i: same.indexOf(clickedQ.id), title: `搜尋：${kw}`, mode: 'p', back: '#/search' });
    });
  }
}

/* ---------- 鍵盤快速作答 ---------- */
addEventListener('keydown', e => {
  if (location.hash !== '#/q' || !S.sess || S.sess.done || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target?.closest('input, textarea, select')) return;
  if (e.key === 'ArrowLeft' && S.sess.i > 0) { e.preventDefault(); $('#prev')?.click(); }
  else if (e.key === 'ArrowRight' && S.sess.i < S.sess.ids.length - 1) { e.preventDefault(); $('#next')?.click(); }
  else {
    const map = { '1': 'A', '2': 'B', '3': 'C', '4': 'D' };
    const k = map[e.key] || e.key.toUpperCase();
    if (!/^[ABCD]$/.test(k)) return;
    const btn = document.querySelector(`.opt[data-k="${k}"]`);
    if (btn) { e.preventDefault(); btn.click(); }
  }
});

/* ---------- 路由 ---------- */
async function route() {
  const h = location.hash.slice(2).split('/').map(s => { try { return decodeURIComponent(s); } catch { return s; } });
  try {
    if (!h[0]) return await home();
    if (h[0] === 'year') {
      const year = Number(h[1]), idx = await getIndex();
      if (!recentYears(idx).includes(year)) { location.hash = '#/'; return; }
      if (h[2] && (h[3] === 'paper' || h[3] === 'exam')) return await begin(h[2], h[3], `${year}-${h[2]}`, `#/year/${year}`);
      return await yearView(year);
    }
    if (h[0] === 'nonchoice') return await nonChoiceView(h[1]);
    if (h[0] === 'quality') return h[1] ? await begin(h[1], 'quality', h[2], '#/quality') : await qualityOverview();
    if (h[0] === 's') {
      if (!h[2]) return await subject(h[1]);
      if (h[2] === 'topics') return await subject(h[1], 'topic');
      if (h[2] === 'custom') return await custom(h[1]);
      return await begin(h[1], h[2], h[3]);
    }
    if (h[0] === 'exam') return await begin(h[1], 'exam', h[2]);
    if (h[0] === 'cbt') return await cbtSetup(h[1]);
    if (h[0] === 'q') return await question(h[1] === 'review' ? h[2] ?? '' : null);
    if (h[0] === 'wrong') return await wrong();
    if (h[0] === 'stats') return await stats(h[1]);
    if (h[0] === 'search') return await search();
    if (h[0] === 'break') return await Fun.quick();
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

if (location.protocol === 'http:' || location.protocol === 'https:') {
  fetch('../app/manifest.webmanifest', { method: 'HEAD' }).then(r => { if (r.ok) $('#sibling-kk').hidden = false; }).catch(() => {});
}

route();
if ('serviceWorker' in navigator && (location.protocol === 'http:' || location.protocol === 'https:')) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
