// 小夥伴粗企玩：登入、路由、首頁
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, memoryLocalCache,
  doc, getDoc, getDocFromServer, setDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js';
import { stopAllItems, resetPlanUI, isBusy } from './modules/plan.js';
import { stopAllBookings } from './modules/book.js';
import { stopAllChecklist } from './modules/checklist.js';
import { stopAllMoney } from './modules/money.js';
import { stopAllShop } from './modules/shop.js';
import { renderMyCards, stopCards } from './modules/cards.js';
import { $, esc, ic, toast, applyTheme, toggleTheme, isDark, copyText, navSlide } from './modules/ui.js';
import { CORE } from './modules/color.js';
import { setWxTrip } from './modules/weather.js';
import { renderOnboarding, renderProfile, renderEdit, renderQuizRedo, avatarHTML } from './modules/profile.js';
import { renderHome, renderFootprints, renderStamps, renderDone, renderTripForm, renderTrip, renderTripPlan, renderTripBook, renderTripChecklist, renderTripMoney, renderJoin, setTripBack, ensureTrips, stopTrips, cleanup, makeSync, pendingJoin } from './modules/trips.js';

applyTheme();

/* ───────── Firebase ───────── */
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
let db;
try { db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
catch { db = initializeFirestore(app, { localCache: memoryLocalCache() }); }

// 共用狀態：目前登入者、個人檔案、是不是核心成員
const S = { user: null, profile: null, coreId: null, db, auth };

/* ───────── 判斷是不是核心成員 ─────────
   安全規則只讓核心成員讀得到自己的 coreSeats/{代號}（文件不需要存在）。
   依序試讀四個位置，讀得到的那個就是自己；全部被拒絕就是旅伴。 */
async function detectCore() {
  for (const c of CORE) {
    try { await getDocFromServer(doc(db, 'coreSeats', c.id)); return c.id; }
    catch (e) { if (e?.code !== 'permission-denied') throw e; }
  }
  return null;
}

/* ───────── 旅伴升級成小夥伴 ─────────
   先用旅伴身分建好個人檔案、之後才被加進核心名單的人（例如阿蓁），登入時改成小夥伴身分。
   每台裝置、每份核心名單只檢查一次（旅伴不會每次打開都多讀資料）；名單有變才會再檢查。 */
async function upgradeToCore(user) {
  const key = `lb-coreCheck-${user.uid}`, mark = CORE.map(c => c.id).join(',');
  try { if (localStorage.getItem(key) === mark) return null; } catch {}
  const id = await detectCore();
  try { localStorage.setItem(key, mark); } catch {}
  const c = CORE.find(x => x.id === id);
  if (!c) return null;
  const patch = { coreId: c.id, color: c.color, colorDark: c.colorDark, colorName: `${c.name}的代表色`, colorDesc: '',
    avatarType: 'core', avatarData: '', avatarThumb: '', updatedAt: serverTimestamp() };
  await setDoc(doc(db, 'users', user.uid), patch, { merge: true });
  return patch;
}

/* ───────── 畫面：登入前 ───────── */
function inAppBrowser() {
  const ua = navigator.userAgent || '';
  if (/\bLine\//i.test(ua)) return 'LINE';
  if (/FBAN|FBAV|FB_IAB|Messenger/i.test(ua)) return 'Facebook';
  if (/Instagram/i.test(ua)) return 'Instagram';
  if (/MicroMessenger/i.test(ua)) return '微信';
  return null;
}
const gateHead = () => `<img class="logo" src="img/icon-512.png" alt="小夥伴粗企玩 LITTLE BUDDIES 圖示">
  <div><h1>小夥伴粗企玩</h1><div class="en">LITTLE BUDDIES</div></div>`;

function showLogin(errText = '') {
  const iab = inAppBrowser();
  let body;
  if (iab) {
    const ext = new URL(location.href); ext.searchParams.set('openExternalBrowser', '1');
    body = `<div class="card"><b>請改用 Chrome 或 Safari 開啟</b>
      <p class="small muted" style="margin:0">你現在在 ${esc(iab)} 的內建瀏覽器裡，Google 不允許在這裡登入。</p>
      ${iab === 'LINE' ? `<a class="btn pri full" href="${esc(ext.href)}">用外部瀏覽器開啟</a>` : `<p class="small muted" style="margin:0">請點右上角「⋯」，選「在瀏覽器中開啟」。</p>`}
      <button class="btn full" id="copyUrl">${ic.copy}複製網址</button></div>`;
  } else {
    body = `${pendingJoin.get() ? '<p class="small muted" style="margin:0">你收到一趟旅程的邀請！先用 Google 帳號登入，就能看到邀請內容。</p>' : ''}
      <button class="gbtn" id="loginBtn">${ic.google}用 Google 帳號登入</button>
      ${errText ? `<p class="warn">${esc(errText)}</p>` : ''}
      <p class="tiny faint" style="margin:0">旅伴請用小夥伴邀請你時的 Google 帳號登入</p>`;
  }
  $('#main').innerHTML = `<div class="gate">${gateHead()}${body}</div>`;
  $('#copyUrl')?.addEventListener('click', () => copyText(location.href.split('?')[0]));
  $('#loginBtn')?.addEventListener('click', async () => {
    try {
      const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, p);
    } catch (e) {
      if (e?.code === 'auth/popup-closed-by-user' || e?.code === 'auth/cancelled-popup-request') return;
      const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
      showLogin(standalone ? '從主畫面開啟時登入失敗。請改用 Chrome 或 Safari 直接開網址登入。' : '登入失敗：' + (e?.code || e?.message || e));
    }
  });
}
function showMessage(title, text, withLogout = false) {
  $('#main').innerHTML = `<div class="gate">${gateHead()}<div class="card"><b>${esc(title)}</b>
    <p class="small muted" style="margin:0">${esc(text)}</p>
    ${withLogout ? '<button class="btn full" id="out">登出</button>' : '<button class="btn full" id="reload">重新整理</button>'}</div></div>`;
  $('#out')?.addEventListener('click', () => signOut(auth));
  $('#reload')?.addEventListener('click', () => location.reload());
}

/* ───────── 共用頂部列 ───────── */
function topBar(left) {
  const p = S.profile;
  return `<header class="top">${left}
    <div class="row" style="gap:2px">
      <button class="iconbtn" id="themeBtn" aria-label="${isDark() ? '切換成淺色模式' : '切換成夜間模式'}">${isDark() ? ic.sun : ic.moon}</button>
      ${p ? `<a class="iconbtn" href="#/me" aria-label="我的個人檔案">${avatarHTML(p, 'hd')}</a>` : ''}
    </div></header>`;
}
function bindTop() {
  $('#themeBtn')?.addEventListener('click', () => { toggleTheme(); render(true); });
}
const brand = `<a class="brand" href="#/"><img src="img/icon-192.png" alt=""><span>小夥伴粗企玩</span></a>`;

/* ───────── 路由 ───────── */
let lastRoute = null;
// 打開旅程之前在看哪一頁、捲到哪裡：旅程左上角的叉叉回到那一頁，並捲回原本的位置
const isTripRoute = r => /^trip\//.test(r || '');
let backRoute = null, backScroll = 0, restoreScroll = null;
// 從旅程裡自己的小卡打開「我的足跡」：足跡頁的返回要回到那趟旅程，那趟旅程的叉叉也維持原本要回去的地方
let fpReturn = null;
function render(keep = false) {
  if (!S.user) return;
  if (!S.profile) return renderOnboarding(ctx);
  const route = location.hash.replace(/^#\/?/, '');
  // 天氣背景：只在旅程頁（編輯旅程除外）依那趟旅程的當地天氣顯示
  { const tm = route.match(/^trip\/([\w-]+)/); setWxTrip(tm && !route.endsWith('/edit') ? (S.trips || []).find(x => x.id === tm[1]) : null); }
  if (route !== lastRoute && !keep) {
    if (route === '') fpReturn = null;
    if (fpReturn && route === fpReturn.route && /^footprints/.test(lastRoute || '')) { backRoute = fpReturn.back; setTripBack(backRoute); restoreScroll = fpReturn.scroll; fpReturn = null; }
    else if (isTripRoute(route) && !isTripRoute(lastRoute)) { backRoute = lastRoute && !/^join\//.test(lastRoute) ? lastRoute : ''; backScroll = window.scrollY; setTripBack(backRoute); }
    else if (!isTripRoute(route) && isTripRoute(lastRoute) && route === backRoute) restoreScroll = backScroll;
    cleanup(); lastRoute = route; window.scrollTo(0, 0);
  }
  if (restoreScroll !== null) { const y = restoreScroll; restoreScroll = null; requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo(0, y))); }
  let m;
  if (route === 'me') return renderProfile(ctx);
  if (route === 'me/edit') return renderEdit(ctx);
  if (route === 'me/cards') return renderMyCards(ctx);
  if (route === 'me/color' && !S.profile.coreId) return renderQuizRedo(ctx);
  if (route === 'new' && S.profile.coreId) return renderTripForm(ctx, null);
  if ((m = route.match(/^footprints(?:\/(\w+))?$/))) return renderFootprints(ctx, m[1]);
  if (route === 'done') return renderDone(ctx);
  if (route === 'stamps') return renderStamps(ctx);
  if ((m = route.match(/^trip\/([\w-]+)\/edit$/))) return renderTripForm(ctx, m[1]);
  if ((m = route.match(/^trip\/([\w-]+)$/))) return renderTrip(ctx, m[1]);
  if ((m = route.match(/^trip\/([\w-]+)\/plan$/))) return renderTripPlan(ctx, m[1]);
  if ((m = route.match(/^trip\/([\w-]+)\/plan\/sort\/(\d+)$/))) return renderTripPlan(ctx, m[1], +m[2]);
  if ((m = route.match(/^trip\/([\w-]+)\/book(?:\/([\w-]+))?$/))) return renderTripBook(ctx, m[1], m[2] || null);
  if ((m = route.match(/^trip\/([\w-]+)\/list$/))) return renderTripChecklist(ctx, m[1]);
  if ((m = route.match(/^trip\/([\w-]+)\/money$/))) return renderTripMoney(ctx, m[1]);
  if ((m = route.match(/^join\/([A-Za-z0-9]+)$/))) return renderJoin(ctx, m[1]);
  if (route !== '') { location.replace('#/'); return; }
  renderHome(ctx);
}
// 旅程資料有變動時，只重畫「看資料」的頁面（表單頁不重畫，以免打到一半的字不見）
function onTrips() {
  const route = location.hash.replace(/^#\/?/, '');
  if (route === '' || route === 'done' || route === 'stamps' || /^footprints(\/\w+)?$/.test(route) || /^trip\/[\w-]+$/.test(route) || (/^trip\/[\w-]+\/(plan|book|list|money)$/.test(route) && !isBusy() && !document.querySelector('#sheet'))) render(true);
}
function afterOnboard() {
  ensureTrips(ctx, onTrips);
  const code = pendingJoin.get();
  location.hash = code ? `#/join/${code}` : '#/';
  render();
}
// 停掉所有旅程底下（行程、交通住宿、清單、記帳、購物）的即時更新；退出旅程或旅程被刪除時用
const stopTripSubs = () => { cleanup(); stopAllItems(); stopAllBookings(); stopAllChecklist(); stopAllMoney(); stopAllShop(); };
// 頁面自己用 replaceState 換網址（例如足跡切換明細）時告訴路由，叉叉才知道要回哪個明細
const markRoute = r => { lastRoute = r; };
const ctx = { S, render, topBar, bindTop, brand, afterOnboard, stopTripSubs, markRoute,
  setFpReturn: () => { fpReturn = { route: lastRoute, back: backRoute, scroll: window.scrollY }; }, fpReturn: () => fpReturn?.route || '', inviteCode: () => pendingJoin.get(), signOut: () => { try { localStorage.removeItem(`lb-coreCheck-${S.user?.uid}`); } catch {} stopTrips(); stopTripSubs(); stopCards(); return signOut(auth); }, setProfile: p => { S.profile = p; } };
ctx.afterProfileSave = makeSync(ctx);
window.addEventListener('hashchange', () => { resetPlanUI(); render(); navSlide(); });

/* ───────── 邀請連結：?join=邀請碼 ───────── */
{
  const u = new URL(location.href);
  const code = u.searchParams.get('join');
  if (code) {
    pendingJoin.set(code.toUpperCase());
    u.searchParams.delete('join');
    history.replaceState(null, '', u.pathname + u.search + `#/join/${code.toUpperCase()}`);
  }
}

/* ───────── 登入狀態 ───────── */
onAuthStateChanged(auth, async user => {
  S.user = user; S.profile = null; S.coreId = null; S.trips = null; lastRoute = null;
  if (!user) { stopTrips(); setWxTrip(null); return showLogin(); }
  $('#main').innerHTML = '<div class="gate"><div class="spinner" role="status" aria-label="載入中"></div></div>';
  // 15 秒還讀不到就顯示「連不上」，不要一直轉圈
  const withTimeout = (p, ms = 15000) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error('timeout'), { code: 'timeout' })), ms))]);
  try {
    const snap = await withTimeout(getDoc(doc(db, 'users', user.uid)));
    if (snap.exists()) {
      S.profile = { id: user.uid, ...snap.data() };
      let needSync = false;
      if (!S.profile.coreId && navigator.onLine) {
        try {
          const patch = await withTimeout(upgradeToCore(user));
          if (patch) { S.profile = { ...S.profile, ...patch }; needSync = true; toast(`${S.profile.nickname || ''}，你現在是小夥伴了！`); }
        } catch (e) { console.warn('檢查小夥伴身分失敗', e); }
      }
      S.coreId = S.profile.coreId || null;
      // 剛升級：旅程清單第一次讀到時，把新的顏色和頭像同步到自己參加的旅程
      ensureTrips(ctx, () => {
        // 有旅程不見了（自己退出、被移出、旅程被刪除）：先停掉那些旅程的即時更新，免得一直跳「沒有權限」
        const ids = new Set((S.trips || []).map(t => t.id));
        if (S.tripIds && [...S.tripIds].some(x => !ids.has(x))) stopTripSubs();
        S.tripIds = ids;
        if (needSync) { needSync = false; ctx.afterProfileSave().catch(e => console.warn('同步旅程成員資料失敗', e)); }
        onTrips();
      });
      const code = pendingJoin.get();
      if (code && !location.hash.startsWith('#/join/')) location.replace(`#/join/${code}`);
    } else {
      if (!navigator.onLine) return showMessage('第一次登入需要網路', '連上網路後再重新整理一次，之後沒有訊號也能打開。');
      S.coreId = await withTimeout(detectCore());
    }
    render();
  } catch (e) {
    console.error(e);
    if (e?.code === 'permission-denied') return showMessage('沒有權限', 'Firestore 安全規則可能還沒發布。請確認後再重新整理。', true);
    if (e?.code === 'unavailable' || e?.code === 'timeout') return showMessage('連不上伺服器', '等了 15 秒還是讀不到資料。請確認網路後按「重新整理」；一直這樣的話，請截圖給負責維護 app 的小夥伴。');
    showMessage('出了點問題', String(e?.code || e?.message || e), true);
  }
});

/* ───────── 離線快取 ───────── */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
