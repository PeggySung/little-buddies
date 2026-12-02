// 旅程：首頁列表與足跡、開新旅程、旅程頁、邀請碼、加入旅程
import { doc, collection, query, where, onSnapshot, getDoc, getDocs, setDoc, updateDoc, deleteDoc, arrayUnion, arrayRemove,
  deleteField, writeBatch, serverTimestamp, Timestamp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { $, $$, esc, ic, toast, copyText, localGet, localSet, tabFrom, tabSlide, navFrom, helpBtn, bindHelp } from './ui.js';
import { avatarHTML } from './profile.js';
import { adjustForPeers } from './color.js';
import { renderPlan, watchItems, isBusy, exitSort, openSheet, closeSheet, enterPlan, kindSvg, kindLabel, tripDays, openPlanDay } from './plan.js';
import { hasGeo, needsGeo, lookup, tripCountries } from './geo.js';
import { renderBook, watchBookings } from './book.js';
import { renderChecklist, watchChecklist } from './checklist.js';
import { renderMoney, watchMoney } from './money.js';
import { renderShop, watchShop } from './shop.js';
import { COUNTRIES, countryBy, CURRENCIES, CUR_NAME, timeZones, todayIn, dayCount, tripStatus, STATUS_LABEL,
  fmtRange, placesText } from './places.js';
import { placeRegionId, regionById, hasRegions, resolveCity, suggest } from './regions.js';
import { loadMap, mountWorldMap, countryByName, countryName } from './worldmap.js';

export const APP_VERSION = 'v0.6';
const OTHER = 'OT';
// 旅程裡的左上角：叉叉，關掉這趟旅程回到旅程列表
// 從哪一頁打開這趟旅程（首頁、我的足跡、郵戳收集冊…）：按叉叉就回到那一頁（app.js 換頁時記下來）
let tripBack = '';
export const setTripBack = r => { tripBack = r || ''; };
const homeBtn = () => `<a class="iconbtn close-trip" href="#/${esc(tripBack)}" aria-label="關閉這趟旅程" style="margin-left:-10px"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></a>`;
const INVITE_DAYS = 7;

/* ───────── 訂閱管理：換頁時取消上一頁的即時更新 ───────── */
let unsubs = [], inviteSubId = null;
export function cleanup() { unsubs.forEach(u => { try { u(); } catch {} }); unsubs = []; inviteSubId = null; }
// 注意：unsubs.planFor 會隨著 unsubs = [] 一起清掉

/* ───────── 旅程清單：登入後訂閱一次，一直保持即時更新 ─────────
   每個人（小夥伴、旅伴都一樣）只讀得到自己參加的旅程，足跡也只算自己的 */
let tripsUnsub = null;
export function ensureTrips(ctx, onChange) {
  const { S } = ctx;
  if (tripsUnsub && tripsUnsub.uid === S.user.uid) return;
  stopTrips();
  const q = query(collection(S.db, 'trips'), where('memberUids', 'array-contains', S.user.uid));
  const u = onSnapshot(q, snap => { S.trips = snap.docs.map(d => ({ id: d.id, ...d.data() })); onChange(); syncMyFp(ctx); },
    e => { console.error(e); toast('讀取旅程失敗：' + (e?.code || e?.message)); });
  tripsUnsub = Object.assign(() => u(), { uid: S.user.uid });
}
export function stopTrips() { if (tripsUnsub) { tripsUnsub(); tripsUnsub = null; } }

/* ───────── 成員資料（放在旅程文件裡，同一趟的人才看得到） ───────── */
export function memberEntry(p, role) {
  return {
    nickname: p.nickname, color: p.color, colorDark: p.colorDark,
    avatarType: p.avatarType, photoURL: p.photoURL || '', avatarThumb: p.avatarThumb || '',
    coreId: p.coreId || null, driver: !!p.driver, passportName: p.passportName || '',
    role, joinedAt: Date.now()
  };
}
// 依旅程裡其他人的顏色，必要時微調自己在這趟的顏色
function withPeerColor(entry, trip, uid) {
  if (entry.coreId) return entry;
  const peers = Object.entries(trip.members || {}).filter(([k]) => k !== uid).map(([, m]) => m.color);
  const r = adjustForPeers(entry.color, entry.colorDark, peers);
  return { ...entry, color: r.color, colorDark: r.colorDark, colorAdjusted: r.adjusted };
}
// 個人檔案改了之後，同步到自己參加的每一趟旅程
export function makeSync(ctx) {
  return async () => {
    const { S } = ctx;
    const uid = S.user.uid;
    const trips = S.trips || [];
    await Promise.all(trips.filter(t => (t.memberUids || []).includes(uid)).map(t => {
      const old = t.members?.[uid] || {};
      const entry = withPeerColor({ ...memberEntry(S.profile, old.role || 'member'), joinedAt: old.joinedAt || Date.now(), ...(old.fp ? { fp: old.fp } : {}) }, t, uid);
      return updateDoc(doc(S.db, 'trips', t.id), { [`members.${uid}`]: entry, updatedAt: serverTimestamp() });
    }));
  };
}

/* ───────── 小元件 ───────── */
/* 郵票字寬：中日韓字＝1，英數約 0.55（以字級 em 計） */
function textEm(str) {
  let u = 0;
  for (const ch of str) u += /[\u2E80-\uFFFF]/.test(ch) ? 1 : /[A-Z0-9]/.test(ch) ? 0.64 : /\s/.test(ch) ? 0.3 : 0.58;
  return u;
}
/* 地名排版：一行放得下就縮字；太長就兩行；再太長改用國名 */
function fitLabel(label, fallback) {
  const W = 0.68;                         // 郵票中間可用寬度（佔直徑比例）
  const u = textEm(label);
  if (!u) return { text: '', fs: 0.22, two: false };
  if (u * 0.22 <= W) return { text: label, fs: 0.22, two: false };
  if (u * 0.125 <= W) return { text: label, fs: +(W / u).toFixed(3), two: false };
  if (u * 0.115 <= W * 2 - 0.08) return { text: label, fs: 0.115, two: true };
  if (fallback && fallback !== label) return fitLabel(fallback, '');
  return { text: label, fs: 0.115, two: true, clip: true };
}
// 一趟旅程去了幾個地區就蒐集幾枚郵戳（同一個地區重複只算一枚）
function tripPlaces(t) {
  const seen = new Set();
  return (t.places || []).filter(p => { const k = (p.country || '') + '/' + (p.countryName || '') + '/' + (p.city || '').trim(); return seen.has(k) ? false : (seen.add(k), true); });
}
// 單獨一枚的地方（旅程卡片、旅程頁、邀請頁）放第一個地區，還有其他地區就在角落標「+N」
function stampPile(t, size, rot, sm = false) {
  const n = tripPlaces(t).length;
  return n > 1 ? `<div class="stamp-pile${sm ? ' sm' : ''}">${stampHTML(t, size, rot)}<span class="stamp-n num" aria-label="共 ${n} 個地區">+${n - 1}</span></div>` : stampHTML(t, size, rot);
}
function stampHTML(t, size = 72, rot = -9, place = null) {
  const p = place || (t.places || [])[0] || {};
  const c = countryBy(p.country);
  const en = (c ? c.en : (p.countryName || '')).toUpperCase().slice(0, 22);
  const cname = (c ? c.name : p.countryName) || '';
  const L = fitLabel((p.city || cname || '').trim(), cname);
  const enFs = Math.max(0.06, Math.min(0.12, 0.62 / Math.max(1, textEm(en) * 1.12 + en.length * 0.06)));
  const ym = (t.start || '').slice(0, 7).replace('-', '.');
  return `<div class="stamp" style="--s:${size}px;transform:rotate(${rot}deg)" aria-hidden="true"><div>
    <b class="num" style="font-size:calc(var(--s) * ${enFs.toFixed(3)})">${esc(en)}</b><span class="title${L.two ? ' two' : ''}" style="font-size:calc(var(--s) * ${L.fs})">${esc(L.text)}</span><i class="num">${esc(ym)}</i></div></div>`;
}
function avatarsRow(t, max = 6) {
  const ms = Object.values(t.members || {}).sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
  const more = ms.length > max ? `<span class="av sm more">+${ms.length - max}</span>` : '';
  return `<div class="stack">${ms.slice(0, max).map(m => avatarHTML(m, 'sm')).join('')}${more}</div>`;
}
// 旅程卡片：下半部是淺米色區塊（旅伴頭像＋狀態標籤＋箭頭）
// 狀態標籤不再重複「旅行中／規劃中」：旅行中顯示第幾天，規劃中顯示倒數幾天，已結束不顯示
function tripCard(t, uid) {
  const st = tripStatus(t);
  const today = todayIn(t.tz);
  const left = dayCount(today, t.start) - 1; // 離出發還有幾天（依旅程當地日期）
  const chip = st === 'now' ? `<span class="chip now-chip">Day ${dayCount(t.start, today)} / 共 ${dayCount(t.start, t.end)} 天</span>`
    : st === 'plan' ? `<span class="chip cd">${left === 1 ? '明天出發' : `倒數 <b>${left}</b> 天`}</span>` : '';
  const solo = (t.memberUids || []).length === 1;
  return `<a class="card trip" href="#/trip/${esc(t.id)}">
    <div class="trip-top">
      <div style="display:flex;flex-direction:column;gap:6px;min-width:0">
        <div class="title" style="font-size:19px;line-height:1.35">${esc(t.name)}</div>
        <div class="small muted brk">${esc(placesText(t.places))}</div>
        <div class="num small muted" style="font-weight:700">${fmtRange(t.start, t.end)} · ${dayCount(t.start, t.end)} 天</div>
      </div>
      ${stampPile(t, 56, -8)}
    </div>
    <div class="trip-foot">
      ${avatarsRow(t)}
      <div class="row" style="gap:6px">${solo ? '<span class="chip muted-chip">獨旅</span>' : ''}${chip}<span class="trip-go" aria-hidden="true">${ic.chev}</span></div>
    </div>
  </a>`;
}

/* ───────── 首頁 ───────── */
// 足跡：自己參加過、已經出發的旅程（進行中＋已結束），照出發日由早到晚
function footprints(S) {
  const uid = S.user.uid;
  return (S.trips || []).filter(t => (t.memberUids || []).includes(uid) && tripStatus(t) !== 'plan')
    .sort(byStart);
}
// 一律照旅遊時間排（出發日、再看回程日），不照資料建立的順序
function byStart(a, b) { return a.start.localeCompare(b.start) || (a.end || '').localeCompare(b.end || '') || (a.name || '').localeCompare(b.name || ''); }
const placeCountry = p => p.country === OTHER ? (p.countryName || '其他') : (countryBy(p.country)?.name || p.country);
// 把足跡整理成：國家、地區、旅伴（每一項都記得是哪幾趟）
function fpData(S, fp) {
  const countries = new Map(), regions = new Map(), people = new Map();
  const add = (m, k, init, t) => { const x = m.get(k) || (m.set(k, { ...init, trips: [] }), m.get(k)); if (!x.trips.includes(t)) x.trips.push(t); return x; };
  fp.forEach(t => {
    (t.places || []).forEach(p => {
      const cn = placeCountry(p);
      const c = add(countries, cn, { name: cn, code: p.country, regions: new Set() }, t);
      const city = (p.city || '').trim();
      if (city) c.regions.add(city);
      add(regions, cn + '/' + city, { name: city || cn, country: cn, whole: !city }, t);
    });
    (t.memberUids || []).filter(u => u !== S.user.uid && t.members?.[u]).forEach(u => {
      const x = add(people, u, { uid: u }, t);
      x.m = t.members[u]; // fp 由早到晚：最後留下最近一趟的頭像和暱稱
    });
  });
  return { countries: [...countries.values()], regions: [...regions.values()], people: [...people.values()].sort((a, b) => b.trips.length - a.trips.length || byStart(a.trips[0], b.trips[0])) };
}
/* ───────── 足跡累計：別人也看得到的數字 ─────────
   每個人只讀得到自己參加的旅程，所以算不出別人的足跡。改成每個人把自己的足跡數字（國家、趟旅程、郵戳）
   放進自己參加的每一趟旅程的成員資料（fp），一起旅行的人點頭像就看得到；只有數字，不會透露去了哪裡。
   數字跟首頁「我的足跡」算法一樣，自己打開 app 時才會更新。 */
function myFpCounts(S) {
  const fp = footprints(S);
  return { trip: fp.length, country: fpData(S, fp).countries.length, stamp: fp.reduce((n, t) => n + tripPlaces(t).length, 0) };
}
const fpTried = new Set(); // 同一趟同一組數字只試一次（例如安全規則還沒發布，不要一直重試）
let fpTimer = null;
export function syncMyFp(ctx) {
  clearTimeout(fpTimer);
  fpTimer = setTimeout(() => {
    const { S } = ctx;
    if (!S.user || !S.trips) return;
    const uid = S.user.uid;
    const c = myFpCounts(S);
    S.trips.forEach(t => {
      const o = t.members?.[uid]; if (!o) return;
      if (o.fp && o.fp.trip === c.trip && o.fp.country === c.country && o.fp.stamp === c.stamp) return;
      const key = t.id + ':' + c.trip + '/' + c.country + '/' + c.stamp;
      if (fpTried.has(key)) return;
      fpTried.add(key);
      updateDoc(doc(S.db, 'trips', t.id), { [`members.${uid}.fp`]: { ...c, at: Date.now() } })
        .catch(e => console.warn('更新足跡數字失敗', t.id, e?.code || e));
    });
  }, 1500);
}
// 三個分頁：國家（國家＋地區的展開卡片）、趟旅程（旅程列表）、位旅伴
const FP_TABS = [['country', '國家', 'country'], ['trip', '趟旅程', 'trip'], ['buddy', '位旅伴', 'buddy']];
function fpStats(d, fp, on = null) {
  const n = { country: d.countries.length, trip: fp.length, buddy: d.people.length };
  return `<div class="stats fp-stats three" role="tablist" aria-label="足跡明細">${FP_TABS.map(([k, l, tab]) => `<a href="#/footprints/${tab}" role="tab" class="${on === tab ? 'on' : ''}" ${on === tab ? 'aria-selected="true"' : ''} aria-label="${n[k]} ${l}，看明細"><b class="num">${n[k]}</b><span class="tiny faint">${l}</span></a>`).join('')}</div>`;
}
// 郵戳並排（首頁足跡、足跡頁）時不旋轉，排起來才整齊；單獨一枚（旅程卡片、旅程頁）才歪一點
export function renderHome(ctx) {
  const { S } = ctx;
  const uid = S.user.uid;
  const core = !!S.profile.coreId;
  const draw = () => {
    if (location.hash.replace(/^#\/?/, '') !== '') return;
    const mine = S.trips ? S.trips.filter(t => (t.memberUids || []).includes(uid)) : null;
    // 首頁只放進行中、規劃中；已結束的收進「我的足跡」
    const groups = mine ? ['now', 'plan'].map(k => [k, mine.filter(t => tripStatus(t) === k).sort(byStart)]) : [];
    const doneN = mine ? mine.filter(t => tripStatus(t) === 'done').length : 0;
    const active = groups.reduce((n, [, ts]) => n + ts.length, 0);
    const fp = footprints(S);
    // 郵戳一個地區一枚，照時間由早到晚；最多放 4 格：3 枚以內＋「下一站」；超過就放「+N 更早」＋最近 3 枚
    const all = fp.flatMap(t => tripPlaces(t).map(p => [t, p]));
    const shown = all.length > 4 ? all.slice(-3) : all;
    const head = all.length > 4 ? `<div class="stamp-empty more"><b class="num">+${all.length - 3}</b><span class="tiny">更早</span></div>` : '';
    const tail = all.length < 4 ? '<div class="stamp-empty small faint">下一站</div>' : '';
    $('#main').innerHTML = `<div class="wrap">${ctx.topBar(ctx.brand)}
      <div><div class="small muted">嗨，${esc(S.profile.nickname)}</div>
        <h1 class="title" style="font-size:25px;line-height:1.35">下一趟想去哪裡粗企玩？</h1></div>
      <section class="card fp-card">
        <h2 class="title" style="font-size:17px">我的足跡</h2>
        ${fpStats(fpData(S, fp), fp)}
        ${all.length ? `<a class="stamps stamps-link" href="#/stamps" aria-label="打開郵戳收集冊，共 ${all.length} 枚郵戳">${head}${shown.map(([t, p]) => stampHTML(t, 60, 0, p)).join('')}${tail}<span class="stamps-go" aria-hidden="true">${ic.chev}</span></a>`
          : `<div class="stamps">${tail}</div>`}
      </section>
      ${core ? `<a class="btn pri full" href="#/new">${ic.plus}開新旅程</a>` : ''}
      <button type="button" class="btn full" id="joinByCode">🎟️ 用邀請碼加入旅程</button>
      ${!mine ? '<div class="spinner" style="margin:24px auto" role="status" aria-label="載入中"></div>'
        : active === 0 ? `<section class="card empty"><p class="small muted" style="margin:0">${doneN
          ? (core ? '目前沒有規劃中的旅程。按上面的「開新旅程」開始規劃下一趟吧！' : '目前沒有規劃中的旅程。小夥伴邀請你加入下一趟後，會出現在這裡。')
          : core ? '還沒有旅程。按上面的「開新旅程」開始規劃，再邀請小夥伴和旅伴加入。'
          : '小夥伴邀請你加入旅程後，旅程會出現在這裡。收到邀請連結就直接點開，或按上面的「用邀請碼加入旅程」輸入邀請碼。'}</p></section>`
        : groups.filter(([, ts]) => ts.length).map(([k, ts]) => `<section class="sec">
            <h2 class="sec-h">${STATUS_LABEL[k]}${k === 'now' ? '<span class="live-dot" aria-hidden="true"></span>' : ''}</h2>${ts.map(t => tripCard(t, uid)).join('')}</section>`).join('')}
      ${doneN ? `<a class="card done-link" href="#/done"><span>已結束的旅程</span><span class="small muted row" style="gap:2px">${doneN} 趟${ic.chev}</span></a>` : ''}
      <p class="tiny faint" style="text-align:center;margin:0">小夥伴粗企玩 ${APP_VERSION}</p>
    </div>`;
    ctx.bindTop();
    $('#joinByCode')?.addEventListener('click', joinSheet);
  };
  draw();
  syncMyFp(ctx);
}
// 手動輸入邀請碼：可以只打 6 碼，也可以貼整個邀請連結
function joinSheet() {
  openSheet(`${sheetHead('用邀請碼加入旅程')}
    <label class="field"><span>邀請碼</span><input class="input num" id="jcCode" maxlength="300" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="例如：K7MQ2X" style="font-size:22px;letter-spacing:.12em;text-transform:uppercase"></label>
    <p class="tiny faint" style="margin:0">輸入小夥伴給你的 6 碼邀請碼，或直接貼上整個邀請連結。</p>
    <p class="tiny" id="jcErr" style="margin:0;color:var(--danger)" hidden></p>
    <div class="sheet-acts"><button class="btn" data-close>取消</button><button class="btn pri" id="jcGo">加入</button></div>`, s => {
    const inp = $('#jcCode', s), errEl = $('#jcErr', s);
    const go = () => {
      const raw = inp.value.trim(), m = raw.match(/[?&#]join=([A-Za-z0-9]+)/) || raw.match(/#\/join\/([A-Za-z0-9]+)/);
      const code = (m ? m[1] : raw).replace(/[^A-Za-z0-9]/g, '').toUpperCase();
      if (!/^[A-Z0-9]{6}$/.test(code)) { errEl.textContent = '邀請碼看起來不對，請再檢查一次（6 個英文字母或數字）'; errEl.hidden = false; inp.focus(); return; }
      closeSheet(true); location.hash = `#/join/${code}`;
    };
    inp.addEventListener('input', () => { errEl.hidden = true; });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    $('#jcGo', s).addEventListener('click', go);
    setTimeout(() => inp.focus(), 50);
  });
}

/* ───────── 已結束的旅程：跟首頁一樣的旅程卡片，依年份分開，照旅遊時間由早到晚 ───────── */
export function renderDone(ctx) {
  const { S } = ctx;
  const uid = S.user.uid;
  if (location.hash.replace(/^#\/?/, '') !== 'done') return;
  const done = (S.trips || []).filter(t => (t.memberUids || []).includes(uid) && tripStatus(t) === 'done').sort(byStart);
  const years = [];
  done.forEach(t => { const y = t.start.slice(0, 4); let g = years.find(x => x[0] === y); if (!g) years.push(g = [y, []]); g[1].push(t); });
  $('#main').innerHTML = `<div class="wrap">${ctx.topBar(`<a class="iconbtn" href="#/" aria-label="回首頁" style="margin-left:-10px">${ic.back}</a>`)}
    <h1 class="title" style="font-size:25px">已結束的旅程</h1>
    ${!S.trips ? '<div class="spinner" style="margin:24px auto" role="status" aria-label="載入中"></div>'
      : !done.length ? '<section class="card empty"><p class="small muted" style="margin:0">還沒有已結束的旅程。</p></section>'
      : years.map(([y, ts]) => `<section class="sec"><h2 class="sec-h"><span class="num">${esc(y)}</span>・${ts.length} 趟</h2>
          ${ts.map(t => tripCard(t, uid)).join('')}</section>`).join('')}
  </div>`;
  ctx.bindTop();
}

// 依出發年份分組（輸入已照時間排好）
function byYear(ts) {
  const years = [];
  ts.forEach(t => { const y = t.start.slice(0, 4); let g = years.find(x => x[0] === y); if (!g) years.push(g = [y, []]); g[1].push(t); });
  return years;
}

/* ───────── 郵戳收集冊：從首頁「我的足跡」的郵戳點進來 ─────────
   一個地區一枚，全部一樣大、排成整齊的格子；照時間由早到晚，依年份分開；點郵戳到那趟旅程 */
export function renderStamps(ctx) {
  const { S } = ctx;
  if (location.hash.replace(/^#\/?/, '') !== 'stamps') return;
  const fp = footprints(S);
  const all = fp.flatMap(t => tripPlaces(t).map(p => [t, p]));
  const years = [];
  all.forEach(([t, p]) => { const y = t.start.slice(0, 4); let g = years.find(x => x[0] === y); if (!g) years.push(g = [y, []]); g[1].push([t, p]); });
  $('#main').innerHTML = `<div class="wrap">${ctx.topBar(`<a class="iconbtn" href="#/" aria-label="回首頁" style="margin-left:-10px">${ic.back}</a>`)}
    <div><h1 class="title" style="font-size:25px">郵戳收集冊</h1>
      ${all.length ? `<p class="small muted" style="margin:4px 0 0">已經蒐集 <b class="num">${all.length}</b> 枚郵戳，去一個地區蓋一枚。</p>` : ''}</div>
    ${!S.trips ? '<div class="spinner" style="margin:24px auto" role="status" aria-label="載入中"></div>'
      : !all.length ? '<section class="card empty"><p class="small muted" style="margin:0">還沒有郵戳。出發旅行後，這裡會蓋上第一枚郵票！</p></section>'
      : years.map(([y, ps]) => `<section class="sec">
          <h2 class="sec-h"><span class="num">${esc(y)}</span>・${ps.length} 枚</h2>
          <div class="stamp-book">${ps.map(([t, p]) => `<a class="stamp-cell" href="#/trip/${esc(t.id)}" aria-label="${esc((p.city || placeCountry(p)) + '，' + t.name)}">
            ${stampHTML(t, 76, 0, p)}
            <b class="small ellip">${esc(t.name)}</b>
            ${tripStatus(t) === 'now' ? `<span class="chip">${STATUS_LABEL.now}</span>` : `<span class="tiny faint num">${fmtRange(t.start, t.end)}</span>`}
          </a>`).join('')}</div></section>`).join('')}
  </div>`;
  ctx.bindTop();
}

/* ───────── 世界地圖（足跡的「國家」分頁） ───────── */
// 每個地點對到地圖上的地區；對不到的（台灣、日本的城市認不出來）另外列出來
function fpVisits(fp) {
  const v = new Map(), miss = [];
  fp.forEach(t => tripPlaces(t).forEach(p => {
    const id = placeRegionId(p, countryByName);
    if (!id) { miss.push([t, p]); return; }
    const x = v.get(id) || (v.set(id, { id, items: [], trips: [] }), v.get(id));
    x.items.push([t, p]);
    if (!x.trips.includes(t)) x.trips.push(t);
  }));
  return { v, miss };
}
// 地區顯示名稱：台灣、日本用縣市全名，其他國家用國名
const regionTitle = id => regionById(id)?.full || countryBy(id)?.name || countryName(id);
function drawWorld(ctx, fp, d) {
  const host = $('#wmHost');
  loadMap().then(() => {
    if (!host.isConnected) return;
    const { v, miss } = fpVisits(fp);
    const lit = new Map([...v].map(([id, x]) => [id, x.trips.length]));
    const wm = mountWorldMap(host, { lit, label: regionTitle, onRegion: id => regionSheet(ctx, id, v.get(id), () => wm.select(null)), onPin: p => pinSheet(p), onCluster: ps => clusterSheet(ps) });
    loadPins(ctx, fp, wm, host);
    const lead = `<p class="tiny faint wm-sum">已點亮 <b class="num">${v.size}</b> 個地區・<b class="num">${d.countries.length}</b> 個國家。去過越多次顏色越深。</p>`;
    const uid = ctx.S.user.uid;
    $('#wmMiss').innerHTML = lead + (miss.length ? `<section class="wm-miss">
        <p class="small" style="margin:0"><b>有 ${miss.length} 個地點還沒對上地圖</b></p>
        <p class="tiny faint" style="margin:0">城市欄是空的或認不出來。${miss.some(([t]) => t.ownerUid === uid) ? '到「編輯旅程」重新選一次城市建議，就會點亮。' : '請開旅程的人到「編輯旅程」重新選一次城市建議。'}</p>
        <div class="fp-r-trips">${miss.map(([t, p]) => `<a href="#/trip/${esc(t.id)}${t.ownerUid === uid ? '/edit' : ''}">
          <span class="fp-t-name">${esc(placeCountry(p))}・${esc(p.city || '（沒有填城市）')}</span><span class="fp-t-date">${esc(t.name)}</span>${ic.chev}</a>`).join('')}</div>
      </section>` : '');
  }).catch(e => {
    console.error(e);
    if (host.isConnected) host.innerHTML = '<p class="small muted" style="margin:24px 0;text-align:center">地圖載入失敗。連上網路後再重新整理一次。</p>';
  });
}
/* 行程地點：讀足跡裡每趟旅程的行程，有座標的（景點、美食、住宿、購物）畫在地圖上
   還沒查過座標的（舊資料、存檔時沒網路），在背景一筆一筆補查，查到就存回行程，下次就不用再查 */
let backfillLeft = 60; // 每次打開 app 最多補查幾筆（OpenStreetMap 的服務不能查太多）
async function loadPins(ctx, fp, wm, host) {
  const { S } = ctx;
  const lists = await Promise.all(fp.map(t => getDocs(collection(S.db, 'trips', t.id, 'items'))
    .then(q => q.docs.map(d => ({ id: d.id, ...d.data() })), () => [])));
  if (!host.isConnected) return;
  const all = [], todo = [];
  fp.forEach((t, i) => lists[i].forEach(x => { if (hasGeo(x)) all.push(pinOf(t, x)); else if (needsGeo(x)) todo.push([t, x]); }));
  wm.setPins(all);
  for (const [t, x] of todo) {
    if (!host.isConnected || backfillLeft <= 0 || !navigator.onLine) break;
    backfillLeft--;
    let g;
    try { g = await lookup(x.map, tripCountries(t)); } catch { break; } // 連不上就下次再說
    if (!g) continue;
    updateDoc(doc(S.db, 'trips', t.id, 'items', x.id), { geo: g }).catch(e => console.warn('geo', e?.code || e));
    if (typeof g.lat === 'number' && host.isConnected) { all.push(pinOf(t, { ...x, geo: g })); wm.setPins(all); }
  }
}
function pinOf(t, x) {
  const d = tripDays(t).find(y => y.d === x.day);
  const k = KIND_OK.includes(x.kind) ? x.kind : 'spot';
  return { lat: x.geo.lat, lng: x.geo.lng, svg: kindSvg(k), kind: k, title: x.title, place: x.geo.name || x.map,
    sub: `${x.day ? `Day ${x.day}${d ? `（${+d.date.slice(5, 7)}/${+d.date.slice(8)}）` : ''}` : '備案'}・${t.name}`, t, day: x.day };
}
const KIND_OK = ['spot', 'food', 'stay', 'shop'];
// 點地圖上的地點：名稱、類型、哪一天哪一趟，可以直接打開那天的行程或 Google Maps
function pinSheet(p) {
  openSheet(`${sheetHead(esc(p.title))}
    <div class="row" style="gap:8px;margin-top:-8px;flex-wrap:wrap"><span class="badge">${esc(kindLabel(p.kind))}</span><span class="small muted">${esc(p.sub)}</span></div>
    ${p.place ? `<p class="small muted" style="margin:0;display:flex;gap:6px;align-items:flex-start">${ic.pin}<span>${esc(p.place)}</span></p>` : ''}
    <div class="sheet-acts" style="margin-top:4px">
      <a class="btn" href="https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}" target="_blank" rel="noopener">${ic.map || ''}Google Maps</a>
      <button type="button" class="btn pri" id="pinGo">看那天的行程</button></div>`, s => {
    const bg = s.parentNode;
    bg.addEventListener('click', e => { if (e.target === bg) closeSheet(); });
    $('#pinGo', s).addEventListener('click', () => { closeSheet(true); openPlanDay(p.t, p.day); });
  });
}

// 放到最大還疊在一起的地點：列出來，點哪個就打開哪個
function clusterSheet(ps) {
  const list = [...ps].sort((a, b) => byStart(a.t, b.t) || (a.day || 99) - (b.day || 99));
  openSheet(`${sheetHead(`這裡有 ${list.length} 個地點`)}
    <div class="fp-r-trips">${list.map((p, i) => `<button type="button" data-i="${i}"><span class="cl-ic" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p.svg}</svg></span>
      <span class="cl-txt"><span class="fp-t-name">${esc(p.title)}</span><span class="tiny faint ellip">${esc(p.sub)}</span></span>${ic.chev}</button>`).join('')}</div>`, s => {
    const bg = s.parentNode;
    bg.addEventListener('click', e => { if (e.target === bg) closeSheet(); });
    $$('[data-i]', s).forEach(b => b.addEventListener('click', () => pinSheet(list[+b.dataset.i])));
  });
}

// 點亮的地區：地區名稱、去過幾次、郵戳、旅程清單（點了到那趟旅程）
function regionSheet(ctx, id, x, onClose) {
  if (!x) return;
  const r = regionById(id), cc = id.slice(0, 2);
  const sub = r ? [countryBy(cc)?.name, r.area && r.area !== r.name ? r.area + '地方' : ''].filter(Boolean).join('・') : '';
  const ts = [...x.trips].sort(byStart);
  openSheet(`${sheetHead(esc(regionTitle(id)))}
    <div class="row" style="gap:8px;margin-top:-8px">${sub ? `<span class="small muted">${esc(sub)}</span>` : ''}<span class="badge">去過 ${ts.length} 次</span></div>
    <div class="wm-stamps">${x.items.map(([t, p]) => stampHTML(t, 64, 0, p)).join('')}</div>
    <div class="wm-trips">${ts.map(t => `<a href="#/trip/${esc(t.id)}">
      <span class="wm-t"><b class="ellip">${esc(t.name)}</b><span class="tiny faint num">${fmtRange(t.start, t.end)} · ${dayCount(t.start, t.end)} 天</span></span>
      ${avatarsRow(t, 4)}<span class="trip-go" aria-hidden="true">${ic.chev}</span></a>`).join('')}</div>`, s => {
    const bg = s.parentNode;
    bg.addEventListener('click', e => { if (e.target === bg) closeSheet(); }); // 點外面關掉（這裡沒有要填的東西）
    // 卡片關掉時，地圖上的選取也拿掉
    const mo = new MutationObserver(() => { if (bg.id !== 'sheet') { mo.disconnect(); onClose?.(); } });
    mo.observe(bg, { attributes: true, attributeFilter: ['id'] });
    s.querySelectorAll('.wm-trips a').forEach(a => a.addEventListener('click', () => closeSheet(true)));
  });
}

/* ───────── 我的足跡：上面三個數字可以切換明細（國家、旅程列表、旅伴） ───────── */
// 旅程清單：淺米灰圓角區塊，旅程名稱為主，右邊日期和箭頭
const tripLines = ts => `<div class="fp-r-trips">${[...ts].sort(byStart).map(t => `<a href="#/trip/${esc(t.id)}">
  <span class="fp-t-name">${esc(t.name)}</span><span class="fp-t-date num">${fmtRange(t.start, t.end)}</span>${ic.chev}</a>`).join('')}</div>`;
export function renderFootprints(ctx, tab) {
  const { S } = ctx;
  if (!/^footprints(\/\w+)?$/.test(location.hash.replace(/^#\/?/, ''))) return;
  tab = tab === 'place' || tab === 'region' ? 'country' : ['country', 'trip', 'buddy'].includes(tab) ? tab : 'trip';
  const fp = footprints(S);
  const d = fpData(S, fp);
  let body;
  if (!S.trips) body = '<div class="spinner" style="margin:24px auto" role="status" aria-label="載入中"></div>';
  else if (!fp.length) body = '<section class="card empty"><p class="small muted" style="margin:0">還沒有足跡。出發旅行後，這裡會蓋上第一枚郵票！</p></section>';
  else if (tab === 'trip') {
    // 旅程列表：比首頁的卡片精簡，一列一趟（小郵戳＋名稱＋日期），照年份分開、由早到晚
    body = byYear(fp).map(([y, ts]) => `<section class="sec">
        <h2 class="sec-h"><span class="num">${esc(y)}</span>・${ts.length} 趟</h2>
        <div class="fp-list">${ts.map(t => `<a class="fp-li" href="#/trip/${esc(t.id)}">
            ${stampPile(t, 44, 0, true)}
            <span class="fp-li-txt"><b class="ellip">${esc(t.name)}</b><span class="tiny faint num">${fmtRange(t.start, t.end)} · ${dayCount(t.start, t.end)} 天</span></span>
            ${tripStatus(t) === 'now' ? `<span class="chip">${STATUS_LABEL.now}</span>` : ''}
            <span class="trip-go" aria-hidden="true">${ic.chev}</span></a>`).join('')}</div></section>`).join('');
  } else if (tab === 'country') {
    // 世界地圖（去過的地區點亮）；點地區看去過的旅程
    body = `<section class="card wm-card"><div id="wmHost"><div class="spinner" style="margin:60px auto" role="status" aria-label="地圖載入中"></div></div></section>
      <div id="wmMiss"></div>`;
  } else {
    body = d.people.length ? d.people.map(x => `<section class="card fp-item">
        <div class="row">${avatarHTML(x.m)}<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px">
          <b>${esc(x.m.nickname)}</b><span class="tiny faint">${x.m.coreId ? '小夥伴' : '旅伴'}・一起去了 ${x.trips.length} 趟</span></div></div>
        ${tripLines(x.trips)}</section>`).join('')
      : '<section class="card empty"><p class="small muted" style="margin:0">目前都是獨旅，還沒有跟別人一起出去過。</p></section>';
  }
  const ret = ctx.fpReturn?.() || ''; // 從旅程的小卡進來：返回那趟旅程
  $('#main').innerHTML = `<div class="wrap">${ctx.topBar(`<a class="iconbtn" href="#/${esc(ret)}" aria-label="${ret ? '回到旅程' : '回首頁'}" style="margin-left:-10px">${ic.back}</a>`)}
    <h1 class="title" style="font-size:25px">我的足跡</h1>
    <section class="card fp-stats-card">${fpStats(d, fp, tab)}</section>
    ${body}
  </div>`;
  ctx.bindTop();
  if (tab === 'country' && fp.length) drawWorld(ctx, fp, d);
  // 切換明細：原地換內容（不算換頁，不跳回頂端、整頁不晃），網址跟著換但不疊上一頁；只有下面的內容淡入
  $$('.fp-stats a').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    const href = a.getAttribute('href');
    if (location.hash === href) return;
    const y = window.scrollY;
    history.replaceState(null, '', href);
    ctx.markRoute?.(href.replace(/^#\/?/, ''));
    renderFootprints(ctx, href.split('/').pop());
    window.scrollTo(0, Math.min(y, document.documentElement.scrollHeight - innerHeight));
    $$('#main .wrap > .fp-stats-card ~ *').forEach(el => el.classList.add('fp-fade'));
  }));
}

/* ───────── 開新旅程／編輯旅程 ───────── */
let form = null;
export function renderTripForm(ctx, tripId) {
  const { S } = ctx;
  const editing = tripId ? (S.trips || []).find(t => t.id === tripId) : null;
  if (tripId && !editing) { location.hash = '#/'; return; }
  if (editing && editing.ownerUid !== S.user.uid) { location.hash = `#/trip/${tripId}`; return; }
  if (!form || form.id !== (tripId || 'new')) {
    form = editing
      ? { id: tripId, name: editing.name, places: JSON.parse(JSON.stringify(editing.places)), start: editing.start, end: editing.end,
          currency: editing.currency, tz: editing.tz, settleCurrency: editing.settleCurrency || 'TWD' }
      : { id: 'new', name: '', places: [{ country: 'TW', city: '' }], start: '', end: '', currency: 'TWD', tz: 'Asia/Taipei', settleCurrency: 'TWD', autoFill: true };
  }
  const f = form;
  const tzs = timeZones();
  if (!tzs.includes(f.tz)) tzs.unshift(f.tz);
  $('#main').innerHTML = `<div class="wrap">${ctx.topBar(`<a class="iconbtn" href="${editing ? `#/trip/${esc(tripId)}` : '#/'}" aria-label="取消" style="margin-left:-10px">${ic.back}</a>`)}
    <h1 class="title" style="font-size:25px">${editing ? '編輯旅程' : '開新旅程'}</h1>
    <section class="card">
      <label class="field"><span>旅程名稱</span>
        <input class="input" id="tName" maxlength="40" value="${esc(f.name)}" placeholder="例如：小夥伴粗企玩 北海道之旅"></label>
      <div class="field"><span>目的地</span>
        ${f.places.map((p, i) => `<div class="place-row">
          <select class="input" data-pc="${i}" aria-label="第 ${i + 1} 個目的地的國家">
            ${COUNTRIES.map(c => `<option value="${c.code}" ${p.country === c.code ? 'selected' : ''}>${c.name}</option>`).join('')}
            <option value="${OTHER}" ${p.country === OTHER ? 'selected' : ''}>其他國家</option></select>
          ${p.country === OTHER ? `<input class="input" data-pn="${i}" maxlength="40" value="${esc(p.countryName || '')}" placeholder="國家" aria-label="國家名稱">` : ''}
          <div class="city-box"><input class="input" data-pcity="${i}" maxlength="100" value="${esc(p.city || '')}" placeholder="${hasRegions(p.country) ? '城市／景點（會跳出建議）' : '城市／地區（選填）'}" aria-label="第 ${i + 1} 個目的地的城市" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="sug${i}"><div class="city-sug" id="sug${i}" role="listbox" hidden></div></div>
          ${f.places.length > 1 ? `<button type="button" class="iconbtn" data-prm="${i}" aria-label="移除這個目的地">✕</button>` : ''}
        </div>`).join('')}
        <button type="button" class="btn" id="addPlace">${ic.plus}再加一個目的地</button>
        ${f.places.some(p => hasRegions(p.country)) ? '<span class="tiny faint">台灣、日本的城市可以打中文、日文或英文，選了建議就會在「我的足跡」的世界地圖上點亮。</span>' : ''}
      </div>
      <div class="grid2">
        <label class="field"><span>出發日</span><input class="input" type="date" id="tStart" value="${esc(f.start)}"></label>
        <label class="field"><span>回程日</span><input class="input" type="date" id="tEnd" value="${esc(f.end)}" min="${esc(f.start)}"></label>
      </div>
      <div class="grid2">
        <label class="field"><span>當地幣別</span><select class="input" id="tCur">
          ${CURRENCIES.map(c => `<option value="${c}" ${f.currency === c ? 'selected' : ''}>${c} ${CUR_NAME[c] || ''}</option>`).join('')}</select></label>
        <label class="field"><span>結算幣別</span><select class="input" id="tSettle">
          ${CURRENCIES.map(c => `<option value="${c}" ${f.settleCurrency === c ? 'selected' : ''}>${c} ${CUR_NAME[c] || ''}</option>`).join('')}</select></label>
      </div>
      <label class="field"><span>當地時區</span><select class="input" id="tTz">
        ${tzs.map(z => `<option value="${esc(z)}" ${f.tz === z ? 'selected' : ''}>${esc(z)}</option>`).join('')}</select>
        <span class="tiny faint">行程時間都用當地時間顯示。選了國家會自動帶入，跨國旅程可以之後在行程裡每天另外設定。</span></label>
    </section>
    <p class="warn hidden" id="err" role="alert"></p>
    <button class="btn pri full" id="saveTrip">${editing ? '儲存' : '建立旅程'}</button>
    ${editing && (editing.memberUids || []).length === 1 ? '<button class="btn full danger" id="delTrip">刪除這趟旅程</button>' : ''}
  </div>`;
  ctx.bindTop();
  const sync = () => {
    f.name = $('#tName').value; f.start = $('#tStart').value; f.end = $('#tEnd').value;
    f.currency = $('#tCur').value; f.settleCurrency = $('#tSettle').value; f.tz = $('#tTz').value;
    $$('[data-pcity]').forEach(el => { f.places[+el.dataset.pcity].city = el.value; });
    $$('[data-pn]').forEach(el => { f.places[+el.dataset.pn].countryName = el.value; });
  };
  $$('[data-pc]').forEach(el => el.addEventListener('change', () => {
    sync();
    const i = +el.dataset.pc; f.places[i].country = el.value; delete f.places[i].rid;
    const c = countryBy(el.value);
    if (i === 0 && c && !editing) { f.currency = c.cur; f.tz = c.tz; } // 第一個國家決定預設幣別和時區
    renderTripForm(ctx, tripId);
  }));
  $$('[data-prm]').forEach(el => el.addEventListener('click', () => { sync(); f.places.splice(+el.dataset.prm, 1); renderTripForm(ctx, tripId); }));
  $$('[data-pcity]').forEach(el => citySuggest(el, f.places[+el.dataset.pcity]));
  $('#addPlace').addEventListener('click', () => { sync(); f.places.push({ country: f.places[f.places.length - 1].country, city: '' }); renderTripForm(ctx, tripId); });
  $('#tStart').addEventListener('change', () => { sync(); if (!f.end || f.end < f.start) { $('#tEnd').value = f.start; f.end = f.start; } $('#tEnd').min = f.start; });
  $('#saveTrip').addEventListener('click', async () => {
    sync();
    const err = validateTrip(f);
    if (err) { $('#err').textContent = err; $('#err').classList.remove('hidden'); return; }
    // 台灣、日本：存地區代碼（選了建議的用那個；自己打的字就試著對對看），世界地圖才點得亮
    const withRid = p => { const city = (p.city || '').trim(), o = { country: p.country, city }; if (hasRegions(p.country)) { const rid = p.rid || resolveCity(p.country, city); if (rid) o.rid = rid; } return o; };
    const data = { name: f.name.trim(), places: f.places.map(p => p.country === OTHER ? { country: OTHER, countryName: p.countryName.trim(), city: (p.city || '').trim() } : withRid(p)),
      start: f.start, end: f.end, currency: f.currency, tz: f.tz, settleCurrency: f.settleCurrency, updatedAt: serverTimestamp() };
    const b = $('#saveTrip'); b.disabled = true;
    try {
      if (editing) {
        await updateDoc(doc(S.db, 'trips', tripId), data);
        form = null; location.hash = `#/trip/${tripId}`; toast('已儲存');
      } else {
        const ref = doc(collection(S.db, 'trips'));
        await setDoc(ref, { ...data, ownerUid: S.user.uid, memberUids: [S.user.uid],
          members: { [S.user.uid]: memberEntry(S.profile, 'owner') }, createdAt: serverTimestamp() });
        form = null; location.hash = `#/trip/${ref.id}`; toast('旅程建立好了！');
      }
    } catch (e) { b.disabled = false; toast('存檔失敗：' + (e?.code || e?.message)); }
  });
  $('#delTrip')?.addEventListener('click', async () => {
    if (!confirm(`確定要刪除「${editing.name}」嗎？行程、交通住宿、清單、記帳會全部刪除，無法復原。`)) return;
    const b = $('#delTrip'); b.disabled = true; b.textContent = '刪除中…';
    try { await deleteTripAll(ctx, editing); form = null; location.hash = '#/'; toast('已刪除'); }
    catch (e) { b.disabled = false; b.textContent = '刪除這趟旅程'; toast('刪除失敗：' + (e?.code || e?.message)); }
  });
}
// 城市欄的建議清單：打字就跳出（台灣、日本），選了就記下地區代碼；再改字就清掉，存檔時重新對
function citySuggest(inp, place) {
  const box = inp.nextElementSibling;
  let items = [], on = -1;
  const hide = () => { box.hidden = true; inp.setAttribute('aria-expanded', 'false'); on = -1; };
  const show = () => {
    items = suggest(place.country, inp.value);
    if (!items.length) return hide();
    box.innerHTML = items.map((x, j) => `<button type="button" role="option" class="city-opt" data-j="${j}" tabindex="-1"><b>${esc(x.label)}</b>${x.sub ? `<span class="tiny faint">${esc(x.sub)}</span>` : ''}</button>`).join('');
    box.hidden = false; inp.setAttribute('aria-expanded', 'true'); on = -1;
  };
  const pick = j => { const x = items[j]; if (!x) return; inp.value = x.label; place.city = x.label; place.rid = x.rid; hide(); };
  const mark = () => box.querySelectorAll('.city-opt').forEach((b, j) => b.classList.toggle('on', j === on));
  inp.addEventListener('input', () => { delete place.rid; place.city = inp.value; show(); });
  inp.addEventListener('focus', () => { if (inp.value && !place.rid) show(); });
  inp.addEventListener('blur', () => setTimeout(hide, 120));
  inp.addEventListener('keydown', e => {
    if (box.hidden) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); on = (on + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; mark(); }
    else if (e.key === 'Enter' && on >= 0) { e.preventDefault(); pick(on); }
    else if (e.key === 'Escape') { e.stopPropagation(); hide(); }
  });
  // 用 pointerdown 選：搶在輸入框失去焦點之前
  box.addEventListener('pointerdown', e => { const b = e.target.closest('[data-j]'); if (b) { e.preventDefault(); pick(+b.dataset.j); } });
  box.addEventListener('click', e => { const b = e.target.closest('[data-j]'); if (b) pick(+b.dataset.j); });
}
function validateTrip(f) {
  if (!f.name.trim()) return '請填旅程名稱';
  if (f.places.some(p => p.country === OTHER && !(p.countryName || '').trim())) return '請填「其他國家」的國家名稱';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.start) || !/^\d{4}-\d{2}-\d{2}$/.test(f.end)) return '請選出發日和回程日';
  if (f.end < f.start) return '回程日不能早於出發日';
  if (dayCount(f.start, f.end) > 90) return '旅程最長 90 天';
  return '';
}

/* ───────── 旅程頁 ───────── */
export function renderTrip(ctx, id) {
  const { S } = ctx;
  const uid = S.user.uid;
  let invites = renderTrip.cache?.id === id ? renderTrip.cache.invites : null;
  const draw = () => {
    if (!location.hash.startsWith(`#/trip/${id}`) || location.hash.endsWith('/edit')) return;
    const t = (S.trips || []).find(x => x.id === id);
    if (!t) {
      $('#main').innerHTML = `<div class="wrap">${ctx.topBar(`<a class="iconbtn" href="#/" aria-label="回首頁" style="margin-left:-10px">${ic.back}</a>`)}
        ${S.trips ? '<section class="card"><b>找不到這趟旅程</b><p class="small muted" style="margin:0">可能已經被刪除，或你不是這趟旅程的成員。</p></section>' : '<div class="spinner" style="margin:40px auto"></div>'}</div>`;
      ctx.bindTop(); return;
    }
    const owner = t.ownerUid === uid;
    const member = (t.memberUids || []).includes(uid);
    const st = tripStatus(t);
    const ms = Object.entries(t.members || {}).sort(([, a], [, b]) => (a.role === 'owner' ? -1 : b.role === 'owner' ? 1 : (a.joinedAt || 0) - (b.joinedAt || 0)));
    const now = (() => { try { return new Intl.DateTimeFormat('zh-TW', { timeZone: t.tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()); } catch { return ''; } })();
    const active = (invites || []).filter(v => !v.disabled && v.expiresAt?.toMillis?.() > Date.now());
    const cur = active[0]; // 每趟只用一組（最新的那組）
    const base = location.origin + location.pathname;
    $('#main').innerHTML = `<div class="wrap">${ctx.topBar(member ? homeBtn() : `<a class="iconbtn" href="#/" aria-label="回首頁" style="margin-left:-10px">${ic.back}</a>`)}
      <div class="trip-top">
        <div style="display:flex;flex-direction:column;gap:6px;min-width:0">
          <h1 class="title" style="font-size:23px;line-height:1.35">${esc(t.name)}</h1>
          <div class="small muted brk">${esc(placesText(t.places))}</div>
          <div class="row" style="gap:8px"><span class="num small" style="font-weight:700">${fmtRange(t.start, t.end)} · ${dayCount(t.start, t.end)} 天</span><span class="chip">${STATUS_LABEL[st]}</span></div>
        </div>
        ${stampPile(t, 72, -9)}
      </div>
      <section class="card" style="gap:4px">
        <div class="list-row"><span class="k">當地幣別</span><span><b class="num">${esc(t.currency)}</b> ${esc(CUR_NAME[t.currency] || '')}</span></div>
        <div class="dash"></div>
        <div class="list-row"><span class="k">當地時間</span><span><b class="num">${esc(now)}</b> <span class="small faint">${esc(t.tz)}</span></span></div>
        <div class="dash"></div>
        <div class="list-row"><span class="k">結算幣別</span><span><b class="num">${esc(t.settleCurrency || 'TWD')}</b> ${esc(CUR_NAME[t.settleCurrency || 'TWD'] || '')}</span></div>
      </section>
      <section class="card">
        <div class="row" style="justify-content:space-between"><h2 class="title" style="font-size:17px">成員</h2><span class="small faint">${ms.length} 人</span></div>
        ${ms.map(([k, m]) => `<div class="row"><button type="button" class="mrow" data-who="${esc(k)}" aria-label="看${esc(m.nickname)}的足跡">${avatarHTML(m)}<span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px">
            <b>${esc(m.nickname)}${k === uid ? '<span class="small faint">（你）</span>' : ''}</b>
            <span class="tiny faint">${memberTags(m)}</span>
          </span><span class="trip-go" aria-hidden="true">${ic.chev}</span></button>${owner && k !== uid ? `<button type="button" class="btn sm" data-kick="${esc(k)}" aria-label="把${esc(m.nickname)}移出這趟旅程">移出</button>` : ''}</div>`).join('')}
        ${ms.length === 1 ? '<p class="tiny faint" style="margin:0">目前只有你一個人，就是獨旅。邀請旅伴加入後，記帳會自動出現分攤和結算。</p>' : ''}
      </section>
      ${owner ? `<section class="card">
        <div class="row" style="justify-content:space-between"><h2 class="title" style="font-size:17px">邀請旅伴</h2>${helpBtn('invite', '邀請連結說明')}</div>
        ${invites === null ? '<div class="spinner" style="margin:8px auto"></div>' : cur ? `<div class="invite">
            <div class="row" style="justify-content:space-between;align-items:flex-end">
              <div><div class="tiny faint">邀請碼</div><div class="num code">${esc(cur.id)}</div></div>
              <div class="tiny faint" style="text-align:right">${esc(fmtDate(cur.expiresAt))} 前有效</div>
            </div>
            <div class="grid2">
              <button class="btn" data-share="${esc(cur.id)}">${ic.copy}${navigator.share ? '分享連結' : '複製連結'}</button>
              <button class="btn" id="offInvite">停用</button>
            </div></div>
          <button type="button" class="invite-more" id="newInvite">換一組新的邀請碼</button>` : `<p class="small muted" style="margin:0">產生邀請連結，傳給小夥伴或旅伴。對方點開、用 Google 登入就能加入。</p>
          <button class="btn pri full" id="newInvite">${ic.plus}產生邀請連結</button>`}
      </section>` : ''}
      ${owner ? `<a class="btn full" href="#/trip/${esc(id)}/edit">${ic.edit}編輯旅程</a>` : ''}
      ${member ? `<button type="button" class="btn full danger" id="leaveTrip">${ic.out}退出這趟旅程</button>` : ''}
      ${!member ? '<p class="tiny faint" style="text-align:center;margin:0">你沒有參加這趟旅程，只能看摘要。</p>' : ''}
    </div>${member ? tabBar(id, 'info') : ''}`;
    if (member) $('.wrap').classList.add('has-tabs');
    ctx.bindTop(); bindTabs();
    $('#newInvite')?.addEventListener('click', () => {
      if (cur && !confirm('換一組新的邀請碼？舊的連結會馬上失效，還沒加入的人要用新的連結。')) return;
      createInvite(ctx, t, !!cur);
    });
    $('#leaveTrip')?.addEventListener('click', () => leaveSheet(ctx, t, active));
    $$('[data-kick]').forEach(b => b.addEventListener('click', () => kickSheet(ctx, t, b.dataset.kick, active)));
    $$('[data-who]').forEach(b => b.addEventListener('click', () => memberSheet(ctx, t, b.dataset.who)));
    $$('[data-share]').forEach(b => b.addEventListener('click', () => shareInvite(t, b.dataset.share, base)));
    bindHelp(document, { invite: ['邀請連結', `<ul><li>每趟旅程只有<b>一組</b>邀請碼，大家都用同一個連結加入。</li>
      <li>連結 ${INVITE_DAYS} 天後失效。</li><li>不想再讓人加入，就按「停用」。</li>
      <li>連結不小心傳錯人，就按「換一組新的邀請碼」，舊的會馬上失效。</li></ul>`] });
    $('#offInvite')?.addEventListener('click', async () => {
      if (!confirm('停用後，這組邀請碼就不能再用來加入。確定嗎？')) return;
      try { await disableMyInvites(ctx, id); toast('已停用'); }
      catch (e) { toast('停用失敗：' + (e?.code || e?.message)); }
    });
  };
  draw();
  const t0 = (S.trips || []).find(x => x.id === id);
  if ((!t0 || t0.ownerUid === uid) && inviteSubId !== id) {
    inviteSubId = id;
    unsubs.push(onSnapshot(query(collection(S.db, 'invites'), where('createdBy', '==', uid), where('tripId', '==', id)),
      snap => { invites = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.expiresAt?.toMillis?.() || 0) - (a.expiresAt?.toMillis?.() || 0)); renderTrip.cache = { id, invites }; draw(); },
      () => { invites = []; draw(); }));
  }
}
const memberTags = m => [m.role === 'owner' ? '建立者' : '', m.coreId ? '小夥伴' : '旅伴', m.driver ? '會開車' : '', m.colorAdjusted ? '這趟顏色有微調' : ''].filter(Boolean).join('・');
// 點成員：看對方的足跡累計、跟你一起旅行過幾趟（點自己就看自己的足跡）
function memberSheet(ctx, t, k) {
  const { S } = ctx;
  const uid = S.user.uid;
  const m = t.members?.[k]; if (!m) return;
  const me = k === uid;
  const name = esc(m.nickname);
  // 對方的足跡數字：每一趟裡都存了一份，取最新的
  const f = me ? myFpCounts(S) : (S.trips || []).map(x => x.members?.[k]?.fp).filter(Boolean).sort((a, b) => (b.at || 0) - (a.at || 0))[0];
  const stats = f ? `<div class="stats three">${[[f.country, '國家'], [f.trip, '趟旅程'], [f.stamp, '枚郵戳']].map(([n, l]) =>
      `<div><b class="num">${n}</b><span class="tiny faint">${l}</span></div>`).join('')}</div>`
    : `<p class="small muted" style="margin:0">${name}還沒更新足跡。等${name}下次打開 app，這裡就會出現去過幾個國家、幾趟旅程。</p>`;
  let together = '';
  if (!me) {
    const both = (S.trips || []).filter(x => (x.memberUids || []).includes(uid) && (x.memberUids || []).includes(k));
    const went = both.filter(x => tripStatus(x) !== 'plan').sort((a, b) => byStart(b, a)); // 最新的在上面
    const plan = both.filter(x => tripStatus(x) === 'plan').sort(byStart);
    const lines = ts => `<div class="fp-r-trips">${ts.map(t => `<a href="#/trip/${esc(t.id)}"><span class="fp-t-name">${esc(t.name)}</span><span class="fp-t-date num">${fmtRange(t.start, t.end)}</span>${ic.chev}</a>`).join('')}</div>`;
    const n = `<span class="ms-n"><b class="num">${went.length}</b> 趟</span>`;
    // 平常只顯示趟數；點趟數才展開是哪幾趟（照年份分組，最新的在上面；一起規劃中的放最後）
    together = `<section class="card ms-together">
      <div class="row" style="justify-content:space-between">
        <h4 class="title" style="font-size:16px;margin:0">跟你一起旅行</h4>
        ${went.length ? `<button type="button" class="ms-more" id="msMore" aria-expanded="false" aria-controls="msAll" aria-label="一起去過 ${went.length} 趟，看是哪幾趟">${n}<span class="ms-chev" aria-hidden="true">${ic.chev}</span></button>` : n}
      </div>
      ${went.length ? `<div id="msAll" class="ms-all" hidden>
        ${byYear(went).map(([y, ts]) => `<div class="ms-grp"><span class="tiny faint"><span class="num">${esc(y)}</span>・${ts.length} 趟</span>${lines(ts)}</div>`).join('')}
        ${plan.length ? `<div class="ms-grp"><span class="tiny faint">一起規劃中・${plan.length} 趟</span>${lines(plan)}</div>` : ''}
      </div>` : ''}
    </section>`;
  }
  openSheet(`${sheetHead(me ? '我的足跡' : `${name}的足跡`)}
    <div class="row">${avatarHTML(m, 'lg')}<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px">
      <b style="font-size:18px">${name}</b><span class="tiny faint">${memberTags(m)}</span></div></div>
    <section class="card">${stats}
      ${me ? `<a class="btn full" href="#/footprints" id="msFp">看我的足跡明細</a>` : ''}
    </section>
    ${together}`, sh => {
    $('#msFp', sh)?.addEventListener('click', () => ctx.setFpReturn?.());
    $('#msMore', sh)?.addEventListener('click', e => {
      const b = e.currentTarget, open = b.getAttribute('aria-expanded') !== 'true';
      $('#msAll', sh).hidden = !open; b.setAttribute('aria-expanded', open);
    });
  });
}
const fmtDate = ts => { const d = ts?.toDate?.(); return d ? `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : ''; };

function newCode() {
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // 去掉容易看錯的 I、L、O、0、1
  const r = crypto.getRandomValues(new Uint8Array(6));
  return [...r].map(x => A[x % A.length]).join('');
}
// 每趟旅程只留一組：產生新的之前，先把自己之前產生的停用
async function createInvite(ctx, t, replacing = false) {
  const { S } = ctx;
  const code = newCode();
  try {
    await disableMyInvites(ctx, t.id);
    await setDoc(doc(S.db, 'invites', code), {
      tripId: t.id, tripName: t.name, places: t.places, start: t.start, end: t.end, tz: t.tz,
      ownerName: S.profile.nickname, createdBy: S.user.uid, disabled: false,
      createdAt: serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now() + INVITE_DAYS * 86400000)
    });
    toast(replacing ? '換好了，舊的連結已經失效' : '邀請連結產生好了');
  } catch (e) { toast('產生失敗：' + (e?.code || e?.message)); }
}
async function shareInvite(t, code, base) {
  const url = `${base}?join=${code}`;
  const text = `一起去粗企玩！加入「${t.name}」：`;
  if (navigator.share) { try { await navigator.share({ title: '小夥伴粗企玩', text, url }); return; } catch (e) { if (e?.name === 'AbortError') return; } }
  copyText(`${text}${url}`);
}

/* ───────── 退出旅程、移出成員、刪除旅程 ─────────
   - 一般成員：自己退出。
   - 建立者：可以把成員移出；自己要退出時，把建立者交給另一位小夥伴；
     這趟沒有其他小夥伴的話，整趟旅程直接刪除（不讓旅伴單獨占用資料庫）。 */
const TRIP_SUBS = ['items', 'checklist', 'expenses', 'shop', 'shopImg', 'clients', 'settle', 'rfcash', 'bookings'];
const errText = e => e?.code === 'permission-denied' ? '沒有權限（Firestore 安全規則可能還沒更新）' : (e?.code || e?.message);
// 停用自己幫這趟旅程產生、還能用的邀請碼
async function disableMyInvites(ctx, tripId) {
  const { S } = ctx;
  const snap = await getDocs(query(collection(S.db, 'invites'), where('createdBy', '==', S.user.uid), where('tripId', '==', tripId)));
  const live = snap.docs.filter(d => !d.data().disabled);
  if (!live.length) return 0;
  const batch = writeBatch(S.db);
  live.forEach(d => batch.update(d.ref, { disabled: true }));
  await batch.commit();
  return live.length;
}
// 刪除整趟旅程：先刪掉底下的行程、清單、記帳…，再刪旅程本身（Firestore 不會自動刪子資料）
export async function deleteTripAll(ctx, t) {
  const { S } = ctx;
  ctx.stopTripSubs?.();
  for (const sub of TRIP_SUBS) {
    const snap = await getDocs(collection(S.db, 'trips', t.id, sub));
    for (let i = 0; i < snap.docs.length; i += 400) {
      const batch = writeBatch(S.db);
      snap.docs.slice(i, i + 400).forEach(d => batch.delete(d.ref));
      await batch.commit();
    }
  }
  try { await disableMyInvites(ctx, t.id); } catch (e) { console.warn('停用邀請碼失敗', e); }
  await deleteDoc(doc(S.db, 'trips', t.id));
}
const sheetHead = title => `<div class="sheet-h"><h3 class="title">${title}</h3><button class="iconbtn" data-close aria-label="關閉">✕</button></div>`;
// 勾選框不算「填到一半」，關掉視窗時不用跳「還沒儲存」
const quietInputs = s => $$('input', s).forEach(el => ['input', 'change'].forEach(ev => el.addEventListener(ev, e => e.stopPropagation())));

function leaveSheet(ctx, t, activeInvites) {
  const { S } = ctx;
  const uid = S.user.uid;
  const owner = t.ownerUid === uid;
  const others = Object.entries(t.members || {}).filter(([k]) => k !== uid && (t.memberUids || []).includes(k));
  const heirs = others.filter(([, m]) => m.coreId);
  const lose = `退出後你就看不到「${esc(t.name)}」的行程、交通住宿、清單和記帳了${tripStatus(t) === 'plan' ? '' : '，你的足跡也會少一枚郵票'}。`;
  // ── 一般成員 ──
  if (!owner) {
    openSheet(`${sheetHead('退出這趟旅程？')}
      <p class="warn" style="margin:0">${lose}</p>
      <p class="small muted" style="margin:0">你記過的帳、新增的項目會留在旅程裡，其他人還看得到。之後想回來，要請建立者再傳一次邀請連結。</p>
      <div class="sheet-acts"><button class="btn" data-close>先不要</button><button class="btn pri danger-pri" id="lvGo">確定退出</button></div>`, s => {
      $('#lvGo', s).addEventListener('click', async () => {
        const b = $('#lvGo', s); b.disabled = true;
        try {
          ctx.stopTripSubs?.();
          await updateDoc(doc(S.db, 'trips', t.id), { memberUids: arrayRemove(uid), [`members.${uid}`]: deleteField(), updatedAt: serverTimestamp() });
          closeSheet(true); location.hash = '#/'; toast(`已退出「${t.name}」`);
        } catch (e) { b.disabled = false; toast('退出失敗：' + errText(e)); }
      });
    });
    return;
  }
  // ── 建立者，有其他小夥伴可以接手 ──
  if (heirs.length) {
    let to = heirs[0][0];
    openSheet(`${sheetHead('退出這趟旅程？')}
      <p class="small muted" style="margin:0">你是建立者，退出前要把<b>建立者</b>交給這趟的另一位小夥伴（之後由他編輯旅程、產生邀請連結、移出成員）。</p>
      <div class="field"><span id="lblHeir">交給誰</span><div class="mem-pick" role="radiogroup" aria-labelledby="lblHeir">
        ${heirs.map(([k, m]) => `<button type="button" class="mem" role="radio" data-heir="${esc(k)}" aria-pressed="${k === to}" aria-checked="${k === to}">${avatarHTML(m, 'sm')}<span>${esc(m.nickname)}</span></button>`).join('')}</div></div>
      <p class="warn" style="margin:0">${lose}${activeInvites.length ? '你產生的邀請連結也會一起停用，新的建立者可以再產生。' : ''}</p>
      <div class="sheet-acts"><button class="btn" data-close>先不要</button><button class="btn pri danger-pri" id="lvGo">交給${esc(heirs[0][1].nickname)}並退出</button></div>`, s => {
      $$('[data-heir]', s).forEach(b => b.addEventListener('click', () => {
        to = b.dataset.heir;
        $$('[data-heir]', s).forEach(x => { const on = x.dataset.heir === to; x.setAttribute('aria-pressed', String(on)); x.setAttribute('aria-checked', String(on)); });
        $('#lvGo', s).textContent = `交給${t.members[to].nickname}並退出`;
      }));
      $('#lvGo', s).addEventListener('click', async () => {
        const b = $('#lvGo', s); b.disabled = true;
        try {
          try { await disableMyInvites(ctx, t.id); } catch (e) { console.warn('停用邀請碼失敗', e); }
          ctx.stopTripSubs?.();
          await updateDoc(doc(S.db, 'trips', t.id), { ownerUid: to, memberUids: arrayRemove(uid), [`members.${uid}`]: deleteField(),
            [`members.${to}.role`]: 'owner', updatedAt: serverTimestamp() });
          closeSheet(true); location.hash = '#/'; toast(`已退出，建立者交給${t.members[to].nickname}了`);
        } catch (e) { b.disabled = false; toast('退出失敗：' + errText(e)); }
      });
    });
    return;
  }
  // ── 建立者，沒有其他小夥伴：整趟刪除 ──
  const guests = others.map(([, m]) => m.nickname);
  openSheet(`${sheetHead('退出會刪除整趟旅程')}
    <p class="warn" style="margin:0"><b>這趟旅程沒有其他小夥伴可以接手</b>，你退出後「${esc(t.name)}」會直接刪除：行程、交通住宿、清單、購物清單、記帳全部刪掉，<b>無法復原</b>。</p>
    ${guests.length ? `<p class="small muted" style="margin:0">旅伴 ${guests.map(esc).join('、')} 也會一起看不到這趟旅程。想保留的話，先邀請另一位小夥伴加入，再把建立者交給他。</p>` : ''}
    <label class="row small" style="gap:8px;align-items:flex-start"><input type="checkbox" id="lvAck" style="margin-top:3px"> 我知道整趟旅程會被刪除，無法復原</label>
    <div class="sheet-acts"><button class="btn" data-close>先不要</button><button class="btn pri danger-pri" id="lvGo" disabled>刪除旅程並退出</button></div>`, s => {
    quietInputs(s);
    $('#lvAck', s).addEventListener('change', e => { $('#lvGo', s).disabled = !e.target.checked; });
    $('#lvGo', s).addEventListener('click', async () => {
      const b = $('#lvGo', s); b.disabled = true; b.textContent = '刪除中…';
      try { await deleteTripAll(ctx, t); closeSheet(true); location.hash = '#/'; toast(`「${t.name}」已刪除`); }
      catch (e) { b.disabled = false; b.textContent = '刪除旅程並退出'; toast('刪除失敗：' + errText(e)); }
    });
  });
}

function kickSheet(ctx, t, k, activeInvites) {
  const { S } = ctx;
  const m = t.members?.[k]; if (!m) return;
  const n = activeInvites.length;
  openSheet(`${sheetHead(`把${esc(m.nickname)}移出？`)}
    <div class="row">${avatarHTML(m)}<div class="small muted" style="flex:1">${esc(m.nickname)}・${m.coreId ? '小夥伴' : '旅伴'}</div></div>
    <p class="warn" style="margin:0">移出後，${esc(m.nickname)}就看不到「${esc(t.name)}」的行程、交通住宿、清單和記帳了。</p>
    <p class="small muted" style="margin:0">他記過的帳、新增的項目會留在旅程裡；記帳裡會顯示「（已離開）」。</p>
    ${n ? `<label class="row small" style="gap:8px;align-items:flex-start"><input type="checkbox" id="kkInv" checked style="margin-top:3px"> 同時停用目前的邀請連結（不然他可以用連結再加入）</label>` : ''}
    <div class="sheet-acts"><button class="btn" data-close>先不要</button><button class="btn pri danger-pri" id="kkGo">移出</button></div>`, s => {
    quietInputs(s);
    $('#kkGo', s).addEventListener('click', async () => {
      const b = $('#kkGo', s); b.disabled = true;
      try {
        await updateDoc(doc(S.db, 'trips', t.id), { memberUids: arrayRemove(k), [`members.${k}`]: deleteField(), updatedAt: serverTimestamp() });
        if ($('#kkInv', s)?.checked) { try { await disableMyInvites(ctx, t.id); } catch (e) { console.warn('停用邀請碼失敗', e); } }
        closeSheet(); toast(`已把${m.nickname}移出`);
      } catch (e) { b.disabled = false; toast('移出失敗：' + errText(e)); }
    });
  });
}

/* ───────── 加入旅程 ───────── */
export const pendingJoin = {
  get: () => localGet('join'),
  set: c => localSet('join', c),
  clear: () => localSet('join', null)
};
export async function renderJoin(ctx, code) {
  const { S } = ctx;
  const uid = S.user.uid;
  code = (code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const shell = inner => { $('#main').innerHTML = `<div class="wrap">${ctx.topBar(ctx.brand)}${inner}</div>`; ctx.bindTop(); };
  const fail = msg => { pendingJoin.clear(); shell(`<section class="card"><b>沒辦法加入</b><p class="small muted" style="margin:0">${esc(msg)}</p>
    <a class="btn full" href="#/">回首頁</a></section>`); };
  shell('<div class="spinner" style="margin:40px auto" role="status" aria-label="載入中"></div>');
  let inv;
  try {
    const snap = await getDoc(doc(S.db, 'invites', code));
    if (!snap.exists()) return fail('找不到這組邀請碼，請跟邀請你的人確認連結是否正確。');
    inv = snap.data();
  } catch (e) { return fail('讀取邀請失敗：' + (e?.code || e?.message)); }
  // 已經是成員就直接進去
  try {
    const ts = await getDoc(doc(S.db, 'trips', inv.tripId));
    if (ts.exists() && (ts.data().memberUids || []).includes(uid)) { pendingJoin.clear(); location.hash = `#/trip/${inv.tripId}`; return; }
  } catch {}
  if (inv.disabled) return fail('這組邀請碼已經停用了，請跟邀請你的人要新的連結。');
  if ((inv.expiresAt?.toMillis?.() || 0) < Date.now()) return fail('這組邀請碼已經過期了，請跟邀請你的人要新的連結。');
  const fake = { name: inv.tripName, places: inv.places, start: inv.start, end: inv.end };
  shell(`<div style="display:flex;flex-direction:column;align-items:center;gap:12px;text-align:center;padding-top:12px">
      ${stampPile(fake, 96, -8)}
      <div class="small muted">${esc(inv.ownerName)} 邀請你加入</div>
      <h1 class="title" style="font-size:25px;line-height:1.35">${esc(inv.tripName)}</h1>
      <div class="small muted brk">${esc(placesText(inv.places))}</div>
      <div class="num small" style="font-weight:700">${fmtRange(inv.start, inv.end)} · ${dayCount(inv.start, inv.end)} 天</div>
    </div>
    <section class="card row" style="flex-direction:row;align-items:center">${avatarHTML(S.profile, 'lg')}
      <div class="small muted" style="flex:1">你會以「${esc(S.profile.nickname)}」的身分加入，代表色和頭像沿用你的個人檔案。</div></section>
    <button class="btn pri full" id="doJoin">加入這趟旅程</button>
    <a class="btn full" href="#/" id="noJoin">先不要</a>`);
  $('#noJoin').addEventListener('click', () => pendingJoin.clear());
  $('#doJoin').addEventListener('click', async () => {
    const b = $('#doJoin'); b.disabled = true;
    const ref = doc(S.db, 'trips', inv.tripId);
    try {
      await updateDoc(ref, { memberUids: arrayUnion(uid), [`members.${uid}`]: memberEntry(S.profile, 'member'), joinCode: code, updatedAt: serverTimestamp() });
      pendingJoin.clear();
      // 加入後才看得到其他成員：顏色太像就只在這趟微調
      const snap = await getDoc(ref);
      const t = snap.data();
      const mine = t.members[uid];
      const adj = withPeerColor(mine, t, uid);
      if (adj.colorAdjusted) await updateDoc(ref, { [`members.${uid}`]: adj, updatedAt: serverTimestamp() });
      toast('加入成功！');
      location.hash = `#/trip/${inv.tripId}`;
    } catch (e) {
      b.disabled = false;
      toast(e?.code === 'permission-denied' ? '加入失敗：邀請碼可能剛好過期或被停用了' : '加入失敗：' + (e?.code || e?.message));
    }
  });
}

/* ───────── 旅程分頁列 ───────── */
function tabBar(id, active) {
  const tabs = [['info', '資訊', `#/trip/${id}`], ['trip', '行程', `#/trip/${id}/plan`], ['ticket', '交通住宿', `#/trip/${id}/book`], ['list', '清單', `#/trip/${id}/list`], ['money', '記帳', `#/trip/${id}/money`]];
  const icon = { info: ic.info, trip: ic.tabRoute, ticket: ic.tabBag, list: ic.tabClip, money: ic.tabReceipt };
  return `<nav class="tabbar" aria-label="旅程分頁">${tabs.map(([k, l, href]) => href
    ? `<a href="${href}" class="${active === k ? 'on' : ''}" ${active === k ? 'aria-current="page"' : ''}><span class="pill">${icon[k]}</span>${l}</a>`
    : `<button type="button" class="soon" data-soon="${l}"><span class="pill">${icon[k]}</span>${l}</button>`).join('')}</nav>`;
}
function bindTabs() {
  $$('[data-soon]').forEach(b => b.addEventListener('click', () => toast(`「${b.dataset.soon}」還在製作中，下一版開放`)));
  $$('.tabbar a:not(.on)').forEach(a => a.addEventListener('click', navFrom));
}

/* ───────── 行程頁 ───────── */
export function renderTripPlan(ctx, id, sortDay = null) {
  const { S } = ctx;
  const t = (S.trips || []).find(x => x.id === id);
  const sorting = sortDay !== null;
  const back = sorting ? `<button class="iconbtn" id="sortBack" aria-label="結束調整順序，回到行程" style="margin-left:-10px">${ic.back}</button>` : homeBtn();
  if (!t || !(t.memberUids || []).includes(S.user.uid)) {
    $('#main').innerHTML = `<div class="wrap">${ctx.topBar(back)}${S.trips ? '<section class="card"><b>找不到這趟旅程</b><p class="small muted" style="margin:0">可能已經被刪除，或你不是這趟旅程的成員。</p></section>' : '<div class="spinner" style="margin:40px auto"></div>'}</div>`;
    ctx.bindTop(); return;
  }
  $('#main').innerHTML = `<div class="wrap has-tabs">${ctx.topBar(`<div class="row" style="gap:4px;min-width:0">${back}
      <div style="min-width:0"><div class="title ellip" style="font-size:17px">${esc(t.name)}</div><div class="tiny faint ellip">${esc(placesText(t.places))}</div></div></div>`)}
    <div id="planBody" style="display:flex;flex-direction:column;gap:14px"></div>
  </div>${sorting ? '' : tabBar(id, 'trip')}`;
  if (sorting) $('.wrap').classList.remove('has-tabs');
  ctx.bindTop(); bindTabs();
  $('#sortBack')?.addEventListener('click', () => exitSort(id));
  if (!sorting) enterPlan(t); // 旅途中進來，直接看今天
  renderPlan(ctx, t, sortDay);
  if (!unsubs.planFor || unsubs.planFor !== id) {
    unsubs.planFor = id;
    const re = () => {
      if (isBusy()) return;
      const cur = (S.trips || []).find(x => x.id === id); if (!cur) return;
      const m = location.hash.match(/\/plan(?:\/sort\/(\d+))?$/);
      if (location.hash.startsWith(`#/trip/${id}/plan`) && m) renderPlan(ctx, cur, m[1] != null ? +m[1] : null);
    };
    unsubs.push(watchBookings(ctx, id, re));
    unsubs.push(watchItems(ctx, id, () => {
      if (isBusy()) return;
      const cur = (S.trips || []).find(x => x.id === id); if (!cur) return;
      const m = location.hash.match(/\/plan(?:\/sort\/(\d+))?$/);
      if (location.hash.startsWith(`#/trip/${id}/plan`) && m) renderPlan(ctx, cur, m[1] != null ? +m[1] : null);
    }));
  }
}

/* ───────── 交通住宿頁 ───────── */
export function renderTripBook(ctx, id, focusId = null) {
  const { S } = ctx;
  const t = (S.trips || []).find(x => x.id === id);
  if (!t || !(t.memberUids || []).includes(S.user.uid)) {
    $('#main').innerHTML = `<div class="wrap">${ctx.topBar(homeBtn())}${S.trips ? '<section class="card"><b>找不到這趟旅程</b><p class="small muted" style="margin:0">可能已經被刪除，或你不是這趟旅程的成員。</p></section>' : '<div class="spinner" style="margin:40px auto"></div>'}</div>`;
    ctx.bindTop(); return;
  }
  $('#main').innerHTML = `<div class="wrap has-tabs">${ctx.topBar(`<div class="row" style="gap:4px;min-width:0">${homeBtn()}
      <div style="min-width:0"><div class="title ellip" style="font-size:17px">${esc(t.name)}</div><div class="tiny faint ellip">${esc(placesText(t.places))}</div></div></div>`)}
    <div id="bookBody" style="display:flex;flex-direction:column;gap:14px"></div>
  </div>${tabBar(id, 'ticket')}`;
  ctx.bindTop(); bindTabs();
  renderBook(ctx, t, focusId);
  if (unsubs.bookFor !== id) {
    unsubs.bookFor = id;
    unsubs.push(watchBookings(ctx, id, () => {
      if (isBusy() || !location.hash.startsWith(`#/trip/${id}/book`)) return;
      const cur = (S.trips || []).find(x => x.id === id); if (cur) renderBook(ctx, cur);
    }));
  }
}

/* ───────── 準備清單頁 ───────── */
export function renderTripMoney(ctx, id) {
  const { S } = ctx;
  const t = (S.trips || []).find(x => x.id === id);
  if (!t || !(t.memberUids || []).includes(S.user.uid)) {
    $('#main').innerHTML = `<div class="wrap">${ctx.topBar(homeBtn())}${S.trips ? '<section class="card"><b>找不到這趟旅程</b><p class="small muted" style="margin:0">可能已經被刪除，或你不是這趟旅程的成員。</p></section>' : '<div class="spinner" style="margin:40px auto"></div>'}</div>`;
    ctx.bindTop(); return;
  }
  $('#main').innerHTML = `<div class="wrap has-tabs has-fab">${ctx.topBar(`<div class="row" style="gap:4px;min-width:0">${homeBtn()}
      <div style="min-width:0"><div class="title ellip" style="font-size:17px">${esc(t.name)}</div><div class="tiny faint ellip">${esc(placesText(t.places))}</div></div></div>`)}
    <div id="mnBody" style="display:flex;flex-direction:column;gap:14px"></div>
  </div><button type="button" class="fab hidden" id="fab" aria-label="記一筆">${ic.plus}</button>${tabBar(id, 'money')}`;
  ctx.bindTop(); bindTabs();
  renderMoney(ctx, t);
  if (unsubs.mnFor !== id) {
    unsubs.mnFor = id;
    unsubs.push(watchMoney(ctx, id, () => {
      if (isBusy() || location.hash !== `#/trip/${id}/money` || document.querySelector('#sheet')) return;
      const cur = (S.trips || []).find(x => x.id === id); if (cur) renderMoney(ctx, cur);
    }));
  }
}

export function renderTripChecklist(ctx, id) {
  const { S } = ctx;
  const t = (S.trips || []).find(x => x.id === id);
  if (!t || !(t.memberUids || []).includes(S.user.uid)) {
    $('#main').innerHTML = `<div class="wrap">${ctx.topBar(homeBtn())}${S.trips ? '<section class="card"><b>找不到這趟旅程</b><p class="small muted" style="margin:0">可能已經被刪除，或你不是這趟旅程的成員。</p></section>' : '<div class="spinner" style="margin:40px auto"></div>'}</div>`;
    ctx.bindTop(); return;
  }
  const seg = localGet('lsseg:' + id) === 'shop' ? 'shop' : 'ck';
  $('#main').innerHTML = `<div class="wrap has-tabs has-fab">${ctx.topBar(`<div class="row" style="gap:4px;min-width:0">${homeBtn()}
      <div style="min-width:0"><div class="title ellip" style="font-size:17px">${esc(t.name)}</div><div class="tiny faint ellip">${esc(placesText(t.places))}</div></div></div>`)}
    <div class="ttabs" role="tablist" aria-label="清單">
      <button type="button" role="tab" data-ls="ck" aria-selected="${seg === 'ck'}">${ic.list}準備清單</button><button type="button" role="tab" data-ls="shop" aria-selected="${seg === 'shop'}">${ic.bag}購物清單</button></div>
    <div id="${seg === 'ck' ? 'ckBody' : 'shBody'}" style="display:flex;flex-direction:column;gap:14px"></div>
  </div><button type="button" class="fab hidden" id="fab" aria-label="新增">${ic.plus}</button>${tabBar(id, 'list')}`;
  ctx.bindTop(); bindTabs();
  $$('[data-ls]').forEach(b => b.addEventListener('click', () => { if (b.dataset.ls === seg) return; tabFrom(b); localSet('lsseg:' + id, b.dataset.ls); renderTripChecklist(ctx, id); window.scrollTo(0, 0); tabSlide(); }));
  const again = () => {
    if (isBusy() || location.hash !== `#/trip/${id}/list` || document.querySelector('#sheet')) return;
    const cur = (S.trips || []).find(x => x.id === id); if (!cur) return;
    if ($('#ckBody')) renderChecklist(ctx, cur); else renderShop(ctx, cur);
  };
  if (seg === 'ck') {
    renderChecklist(ctx, t);
    if (unsubs.ckFor !== id) { unsubs.ckFor = id; unsubs.push(watchChecklist(ctx, id, again)); }
  } else {
    renderShop(ctx, t);
    if (unsubs.shFor !== id) { unsubs.shFor = id; unsubs.push(watchShop(ctx, id, again)); }
  }
}
