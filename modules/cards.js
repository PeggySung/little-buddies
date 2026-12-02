// 信用卡：小夥伴共用的卡片庫（跨旅程）。每張卡的 owners 記著哪些人有這張卡（勾選框）。
// 這一版只用來記帳時記「刷哪張卡、用什麼付款方式」和回國核對帳單；回饋規則之後再加（見〈信用卡功能規劃.md〉）
import { doc, collection, onSnapshot, setDoc, updateDoc, deleteDoc, serverTimestamp, arrayUnion, arrayRemove, runTransaction } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { $, $$, esc, ic, toast, localGet, localSet } from './ui.js';
import { openSheet, closeSheet } from './plan.js';

/* ───────── 預設卡片：沖繩那趟用過的 9 張卡（卡片庫少了就自動補上）─────────
   卡面圖片連到銀行官網（沖繩版 2026/10 整理；合庫樂活卡用袋鼠金融的圖）。讀不到時改畫手繪卡片
   crop：[左, 上, 寬, 高]（比例），把官網圖片的白邊、倒影裁掉；portrait：直式卡面，轉成橫的 */
const ESUN = 'https://www.esunbank.com/bank/-/media/New%20ESUNBANK/Credit%20Card/Card%20Intro/bank-card/';
const MEGA = 'https://www.megabank.com.tw/-/media/mega/images/bankv2/personal/credit-card/card/credit-card-detail/520x520/43_bt21green.png';
const FACES = {
  'sinopac-cash-jcb': [{ name: '現金回饋JCB卡', url: 'https://bank.sinopac.com/upload/sinopac/picture/16c98d0bff700000bd35.jpg', crop: [0.0933, 0.0632, 0.8067, 0.8026] }],
  'sinopac-dawho': [{ name: 'DAWHO', url: 'https://bank.sinopac.com/upload/sinopac/picture/1a031bf3e0700000aa0f.png', crop: [0.1017, 0.0632, 0.7983, 0.7947] }],
  'esun-kumamon': [{ name: '向左左', url: ESUN + 'Copy%20of%20e-card/KU02', crop: [0.111, 0.3856, 0.394, 0.2767] },
    { name: '很友好', url: ESUN + 'Copy%20of%20e-card/KU02', crop: [0.626, 0.2244, 0.249, 0.4378], portrait: true }],
  'esun-ubear': [{ name: '黃（悠遊卡）', url: ESUN + 'u-bear/C_230x145Y' }, { name: '粉（愛金卡）', url: ESUN + 'u-bear/UBear-P230144' }, { name: '黑（無儲值）', url: ESUN + 'u-bear/C_230x145B' }],
  'ubot-jiho': [{ name: '吉鶴卡', url: 'https://activity.ubot.com.tw/eCardWeb/images/cardInfo/JST59.png' }],
  'taishin-richart': [{ name: 'Richart卡', url: 'https://www.taishinbank.com.tw/TSB/export/sites/TSB/images/creditcard/R111.gif', portrait: true }],
  'mega-bt21': [{ name: '經典黃', url: MEGA, crop: [0.3385, 0.0846, 0.6154, 0.3846] }, { name: '方格綠', url: MEGA, crop: [0.0462, 0.4962, 0.6154, 0.3846] }],
  'tcb-lohas': [{ name: '樂活卡', url: 'https://static.roo.cash/cards/tcb-lohas.png' }],
  'first-wonderful': [{ name: 'Wonderful星璨卡', url: 'https://card.firstbank.com.tw/sites/card/image/1565690679393' }]
};
const SEED = [
  { id: 'esun-kumamon', bank: '玉山銀行', name: '玉山 熊本熊卡', color: '#111111', googlePay: false, applePay: true, wallets: [{ id: 'paypay-esun', name: 'PayPay（玉山Wallet）' }] },
  { id: 'ubot-jiho', bank: '聯邦銀行', name: '聯邦 吉鶴卡', color: '#B8002E', googlePay: true, applePay: true, wallets: [] },
  { id: 'sinopac-cash-jcb', bank: '永豐銀行', name: '永豐 現金回饋JCB卡', color: '#E4002B', googlePay: true, applePay: true, wallets: [] },
  { id: 'sinopac-dawho', bank: '永豐銀行', name: '永豐 大戶DAWHO卡', color: '#1A1A1A', googlePay: true, applePay: true, wallets: [] },
  { id: 'taishin-richart', bank: '台新銀行', name: '台新 Richart卡', color: '#E60012', googlePay: true, applePay: true, wallets: [{ id: 'paypay-taishin', name: 'PayPay（台新Pay+）' }] },
  { id: 'esun-ubear', bank: '玉山銀行', name: '玉山 U Bear卡', color: '#F5A623', googlePay: true, applePay: true, wallets: [] },
  { id: 'mega-bt21', bank: '兆豐銀行', name: '兆豐 BT21卡', color: '#7FD1B9', googlePay: true, applePay: true, wallets: [] },
  { id: 'tcb-lohas', bank: '合作金庫', name: '合庫 樂活卡', color: '#3D6B3A', googlePay: true, applePay: true, wallets: [] },
  { id: 'first-wonderful', bank: '第一銀行', name: '一銀 星璨卡', color: '#4FBFBC', googlePay: true, applePay: true, wallets: [] }
].map(c => ({ ...c, foreignFee: 1.5 }));
// 預設卡片的卡名、顏色、能不能綁 Google Pay 等以程式裡的資料為準（資料庫裡被改錯也不影響），大家不能改
export const isPreset = id => SEED.some(c => c.id === id);
function presetOf(id) { const p = SEED.find(c => c.id === id); if (!p) return {}; const { id: _, ...rest } = p; return rest; }
const SWATCH = ['#111111', '#E60012', '#B8002E', '#F5A623', '#7FD1B9', '#1E5AA8', '#0F8B5F', '#7A4CC2', '#C9A227', '#8A8F98', '#E5649A', '#00A3C4'];

/* ───────── 即時資料：整個卡片庫只訂閱一次 ───────── */
const st = { list: null, err: false, unsub: null, fns: new Set(), uid: null };
export function watchCards(db, fn, uid) {
  st.fns.add(fn); if (uid) st.uid = uid;
  if (!st.unsub) {
    st.unsub = onSnapshot(collection(db, 'cardLibrary'), snap => {
      st.err = false; st.list = snap.docs.map(d => ({ id: d.id, ...d.data(), ...presetOf(d.id) })); st.fns.forEach(f => f());
      if (!snap.metadata?.fromCache) seedMissing(db);
    }, e => { console.warn(e); st.err = true; st.list = st.list || []; st.fns.forEach(f => f()); });
  }
  return () => st.fns.delete(fn);
}
// 卡片庫少了預設卡就自動補上（小夥伴打開 app 時檢查一次；同時有兩個人在補也不會蓋掉別人的勾選）
let seeded = false;
async function seedMissing(db) {
  const me = st.uid; if (seeded || !me) return;
  const miss = SEED.filter(c => !st.list.some(x => x.id === c.id)); seeded = true;
  for (const { id, ...c } of miss) {
    const ref = doc(db, 'cardLibrary', id);
    try { await runTransaction(db, async tx => { if ((await tx.get(ref)).exists()) return; tx.set(ref, { ...c, owners: [], createdBy: me, createdAt: serverTimestamp(), updatedBy: me, updatedAt: serverTimestamp() }); }); }
    catch (e) { console.warn('補預設卡片失敗', id, e); }
  }
}
export function stopCards() { st.unsub?.(); st.unsub = null; st.list = null; st.fns.clear(); pageHook = null; seeded = false; }
export const cardsLoaded = () => st.list != null;
export const allCards = () => st.list || [];
export const cardById = id => allCards().find(c => c.id === id) || null;
// 某個人有的卡（打勾的）；常用的排前面
export const cardsOwnedBy = uid => allCards().filter(c => (c.owners || []).includes(uid)).sort(byName);
const byName = (a, b) => a.name.localeCompare(b.name, 'zh-Hant');

// 卡片短名：拿掉開頭的銀行名稱和括號，例如「玉山 熊本熊卡（日圓雙幣）」→「熊本熊卡」
export const shortName = c => !c ? '已刪除的卡' : (c.name.replace(/[（(].*?[）)]/g, '').trim().split(/\s+/).slice(-1)[0] || c.name);
/* ───────── 卡面：官網卡面照片，讀不到時畫一張手繪卡片 ─────────
   size：s 小標籤、''（預設）選卡按鈕、m 分組標題、l 我的信用卡清單。每支手機各自記自己選的卡面 */
export const facesOf = c => c?.images?.length ? c.images : FACES[c?.id] || [];
export const faceIdx = c => { const n = +(localGet('cardface:' + c?.id) || 0); return n < facesOf(c).length ? n : 0; };
export const setFace = (c, i) => localSet('cardface:' + c.id, i ? String(i) : null);
const imgState = new Map(), imgWait = {}; // url → ok／fail／loading
const lum = h => { const n = parseInt(String(h || '#999999').slice(1), 16); return ((n >> 16) * 299 + (n >> 8 & 255) * 587 + (n & 255) * 114) / 1000; };
function handCard(c, small) {
  const col = c?.color || '#8A8F98', light = lum(col) > 150, line = light ? '#2B3A4E' : '#FFFDF8';
  return `<span class="hc"><svg viewBox="0 0 64 40" aria-hidden="true"><path d="M5.5 2.2C20 1.4 44 1.6 58.6 2.4c2.2.2 3.4 1.6 3.5 3.8.3 9.6.3 18.4-.1 28-.1 2.2-1.5 3.6-3.7 3.7-14.8.6-38.6.5-53.2-.1-2.1-.1-3.4-1.5-3.5-3.6C1.3 24.6 1.2 15.8 1.7 6c.1-2.2 1.6-3.6 3.8-3.8z" fill="${esc(col)}" stroke="rgba(43,58,78,.28)" stroke-width="${small ? 2.5 : 1.6}" stroke-linejoin="round"/>${small ? '' : `<rect x="8" y="13" width="11" height="8.5" rx="2" fill="#F4C25B" stroke="#2B3A4E" stroke-width="1.4"/><path d="M8 17.2h11M13.5 13v8.5" stroke="#2B3A4E" stroke-width=".9" opacity=".55"/><path d="M8 29.5h7M18 29.5h7M28 29.5h7" stroke="${line}" stroke-width="2.2" stroke-linecap="round" opacity=".85"/><path d="M44 7.5c5 .4 9 2.6 11.5 6" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none" opacity="${light ? .75 : .35}"/>`}</svg></span>`;
}
export function cardArt(c, size = '', idx = faceIdx(c)) {
  const im = facesOf(c)[idx], cls = `cart ${size}`;
  if (!im || imgState.get(im.url) === 'fail') return `<span class="${cls}" aria-hidden="true">${handCard(c, size === 's')}</span>`;
  let st2 = `background-image:url('${esc(im.url)}');`;
  if (im.crop) { const [x, y, w, h] = im.crop; st2 += `background-size:${100 / w}% ${100 / h}%;background-position:${w < 1 ? x / (1 - w) * 100 : 0}% ${h < 1 ? y / (1 - h) * 100 : 0}%;`; }
  return `<span class="${cls}" aria-hidden="true"><span class="face ${im.portrait ? 'r' : ''}" data-img="${esc(im.url)}" data-cid="${esc(c.id)}"><i style="${st2}"></i></span></span>`;
}
// 圖片讀不到（銀行改網址、離線又沒快取）就換成手繪卡片
function checkFaces(root = document) {
  root.querySelectorAll('.face[data-img]').forEach(f => {
    const u = f.dataset.img, s0 = imgState.get(u);
    const swap = () => { const box = f.parentElement; if (box) box.innerHTML = handCard(cardById(f.dataset.cid) || FALLBACK(f.dataset.cid), box.classList.contains('s')); };
    if (s0 === 'fail') return swap();
    if (s0 === 'ok') return;
    (imgWait[u] = imgWait[u] || []).push(swap);
    if (s0 === 'loading') return;
    imgState.set(u, 'loading');
    const im = new Image();
    im.onload = () => { imgState.set(u, 'ok'); delete imgWait[u]; };
    im.onerror = () => { imgState.set(u, 'fail'); (imgWait[u] || []).forEach(g => g()); delete imgWait[u]; };
    im.src = u;
  });
}
const FALLBACK = id => SEED.find(x => x.id === id) || null;
let faceT = 0;
new MutationObserver(() => { clearTimeout(faceT); faceT = setTimeout(() => checkFaces(), 30); }).observe(document.body, { childList: true, subtree: true });

/* ───────── 付款方式 ─────────
   實體卡、Google Pay、Apple Pay、掃碼錢包（PayPay 等，跟著卡片）、線上。
   Google Pay／Apple Pay 只列卡片支援、而且自己手機能用的（每支手機各自記，預設只有 Google Pay） */
const PHONE = [['googlepay', 'Google Pay'], ['applepay', 'Apple Pay']];
export const phonePays = () => { const v = localGet('phonepay'); return v == null ? ['googlepay'] : v.split(',').filter(Boolean); };
export function methodsFor(c, forMe = true) {
  if (!c) return [];
  const mine = phonePays();
  return [['card', '實體卡'],
    ...PHONE.filter(([k]) => (k === 'googlepay' ? c.googlePay !== false : !!c.applePay) && (!forMe || mine.includes(k))),
    ...(c.wallets || []).map(w => ['wallet:' + w.id, w.name]),
    ['online', '線上刷卡']];
}
export function methodLabel(c, m) {
  if (!m) return '';
  return { card: '實體卡', googlepay: 'Google Pay', applepay: 'Apple Pay', online: '線上刷卡' }[m]
    || (c?.wallets || []).find(w => 'wallet:' + w.id === m)?.name || m.replace(/^wallet:/, '');
}

/* ───────── 我的信用卡（#/me/cards）───────── */
let pageHook = null;
export function renderMyCards(ctx) {
  const { S } = ctx, me = S.user.uid, core = !!S.coreId; // 只有小夥伴能新增、修改卡片
  if (!pageHook) pageHook = watchCards(S.db, () => { if (location.hash === '#/me/cards' && !document.querySelector('#sheet, .dlg-bg')) renderMyCards(ctx); }, core ? me : null);
  const list = allCards(), mine = list.filter(c => (c.owners || []).includes(me)).sort(byName), rest = list.filter(c => !(c.owners || []).includes(me)).sort(byName);
  const pays = phonePays();
  const row = c => {
    const on = (c.owners || []).includes(me);
    return `<div class="cc-row"><button type="button" class="ck-box" data-own="${esc(c.id)}" role="checkbox" aria-checked="${on}" aria-label="${esc(c.name)}">${on ? ic.check : ''}</button>
      <button type="button" class="cc-name" data-cedit="${esc(c.id)}">${cardArt(c, 'l')}<span><b>${esc(c.name)}</b>${c.bank ? `<span class="tiny faint">${esc(c.bank)}</span>` : ''}</span></button></div>`;
  };
  $('#main').innerHTML = `<div class="wrap">${ctx.topBar(`<a class="iconbtn" href="#/me" aria-label="回個人檔案" style="margin-left:-10px">${ic.back}</a>`)}
    <h1 class="title" style="font-size:24px;margin:0">我的信用卡</h1>
    <section class="card" style="gap:10px"><b>我的手機能用</b>
      <div class="mn-filter">${PHONE.map(([k, l]) => `<button type="button" class="pillbtn" data-phone="${k}" aria-pressed="${pays.includes(k)}">${l}</button>`).join('')}</div></section>
    ${list.length ? `<p class="tiny faint" style="margin:0">勾選自己有的卡。卡片是小夥伴共用的，大家看得到誰刷哪張卡。</p>
      <div class="ck-list">${[...mine, ...rest].map(row).join('')}</div>`
      : st.list == null ? '<div class="spinner" style="margin:30px auto" role="status" aria-label="載入中"></div>'
      : st.err ? `<section class="card empty"><p class="small muted" style="margin:0">讀不到卡片庫，可能是安全規則還沒更新。</p></section>`
      : '<div class="spinner" style="margin:30px auto" role="status" aria-label="載入中"></div>'}
    ${core ? `<button class="btn full" id="ccNew">${ic.plus}新增一張卡</button>` : '<p class="tiny faint" style="margin:0;text-align:center">沒有你的卡的話，請小夥伴幫忙新增。</p>'}
  </div>`;
  ctx.bindTop();
  $$('[data-phone]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.phone, now = phonePays(), next = now.includes(k) ? now.filter(x => x !== k) : [...now, k];
    localSet('phonepay', next.join(',')); renderMyCards(ctx);
  }));
  $$('[data-own]').forEach(b => b.addEventListener('click', () => {
    const c = cardById(b.dataset.own), on = (c.owners || []).includes(me);
    c.owners = on ? c.owners.filter(u => u !== me) : [...(c.owners || []), me]; // 先改畫面
    renderMyCards(ctx); $(`[data-own="${CSS.escape(c.id)}"]`)?.focus();
    updateDoc(doc(S.db, 'cardLibrary', c.id), { owners: on ? arrayRemove(me) : arrayUnion(me) }).catch(err);
  }));
  $$('[data-cedit]').forEach(b => b.addEventListener('click', () => openCard(ctx, cardById(b.dataset.cedit), () => { if (location.hash === '#/me/cards') renderMyCards(ctx); })));
  $('#ccNew')?.addEventListener('click', () => editCard(ctx, null));
}
const err = e => toast(e?.code === 'permission-denied' ? '存不進去：安全規則可能還沒更新' : '儲存失敗：' + (e?.code || e?.message));

// 點一張卡：上面是自己的卡面（只存在這支手機），下面是這張卡能怎麼刷；自己新增的卡才能改卡片資料
function openCard(ctx, c, onFace) {
  const fs = facesOf(c), ms = methodsFor(c, false);
  openSheet(`<div class="sheet-h"><h3 class="title">${esc(c.name)}</h3><button class="iconbtn" data-close aria-label="關閉">✕</button></div>
    <div class="cc-hero" id="cHero">${cardArt(c, 'xl')}</div>
    ${fs.length > 1 ? `<div class="field"><span>我的卡面 <span class="tiny faint">只改你自己看到的</span></span><div class="cc-faces">${fs.map((f, i) => `<button type="button" data-face="${i}" aria-pressed="${faceIdx(c) === i}">${cardArt(c, 'l', i)}<span class="tiny">${esc(f.name)}</span></button>`).join('')}</div></div>` : ''}
    <div class="field"><span>可以這樣刷</span><div class="mn-filter">${ms.map(([, l]) => `<span class="tag cc-m">${esc(l)}</span>`).join('')}</div>
      ${c.googlePay === false ? '<span class="tiny faint">不能綁 Google Pay</span>' : ''}</div>
    ${isPreset(c.id) || !ctx.S.coreId ? '' : `<div class="sheet-acts"><button class="btn full" id="cEdit">${ic.edit}編輯卡片資料</button></div>`}`, s => {
    $$('[data-face]', s).forEach(b => b.addEventListener('click', () => {
      setFace(c, +b.dataset.face); onFace?.();
      $$('[data-face]', s).forEach(y => y.setAttribute('aria-pressed', String(y === b))); $('#cHero', s).innerHTML = cardArt(c, 'xl');
    }));
    $('#cEdit', s)?.addEventListener('click', () => editCard(ctx, c));
  });
}

function editCard(ctx, c) {
  const { S } = ctx, me = S.user.uid;
  let color = c?.color || SWATCH[0], gp = c ? c.googlePay !== false : true, ap = c ? !!c.applePay : true;
  openSheet(`<div class="sheet-h"><h3 class="title">${c ? '編輯卡片' : '新增卡片'}</h3><button class="iconbtn" data-close aria-label="關閉">✕</button></div>
    ${c ? '<p class="tiny faint" style="margin:0">卡片資料是大家共用的，改了所有人都會看到。</p>' : ''}
    <label class="field"><span>卡名</span><input class="input" id="cName" maxlength="40" value="${esc(c?.name || '')}" placeholder="例如：玉山 熊本熊卡"></label>
    <label class="field"><span>銀行（選填）</span><input class="input" id="cBank" maxlength="20" value="${esc(c?.bank || '')}" placeholder="例如：玉山銀行"></label>
    <div class="field"><span>顏色 <span class="tiny faint">（卡片圖示）</span></span><div class="cc-colors" id="cColor">${SWATCH.map(h => `<button type="button" data-col="${h}" aria-pressed="${h.toUpperCase() === color.toUpperCase()}" aria-label="顏色 ${h}" style="background:${h}"></button>`).join('')}</div></div>
    <div class="field"><span>可以綁</span><div class="mn-filter"><button type="button" class="pillbtn" id="cGp" aria-pressed="${gp}">Google Pay</button><button type="button" class="pillbtn" id="cAp" aria-pressed="${ap}">Apple Pay</button></div></div>
    ${c?.wallets?.length ? `<p class="tiny faint" style="margin:0">掃碼付款：${c.wallets.map(w => esc(w.name)).join('、')}</p>` : ''}
    <p class="small" id="cErr" style="margin:0;color:var(--danger)"></p>
    <div class="sheet-acts">${c && c.createdBy === me ? '<button class="btn danger" id="cDel">刪除</button>' : ''}<button class="btn pri" id="cSave">儲存</button></div>`, s => {
    $$('[data-col]', s).forEach(b => b.addEventListener('click', () => { color = b.dataset.col; $$('[data-col]', s).forEach(y => y.setAttribute('aria-pressed', String(y === b))); }));
    $('#cGp', s).addEventListener('click', e => { gp = !gp; e.currentTarget.setAttribute('aria-pressed', gp); });
    $('#cAp', s).addEventListener('click', e => { ap = !ap; e.currentTarget.setAttribute('aria-pressed', ap); });
    $('#cSave', s).addEventListener('click', () => {
      const name = $('#cName', s).value.trim(); if (!name) { $('#cErr', s).textContent = '請填卡名'; return; }
      if (allCards().some(x => x.name === name && x.id !== c?.id)) { $('#cErr', s).textContent = '卡片庫已經有這張卡了'; return; }
      const data = { name, bank: $('#cBank', s).value.trim(), color, googlePay: gp, applePay: ap, updatedBy: me, updatedAt: serverTimestamp() };
      if (c) updateDoc(doc(S.db, 'cardLibrary', c.id), data).catch(err);
      else setDoc(doc(collection(S.db, 'cardLibrary')), { ...data, foreignFee: 1.5, wallets: [], owners: [me], createdBy: me, createdAt: serverTimestamp() }).catch(err);
      closeSheet(); toast(c ? '已儲存' : '已新增，也幫你勾起來了');
    });
    $('#cDel', s)?.addEventListener('click', () => {
      if (!confirm(`從卡片庫刪除「${c.name}」？\n大家都會看不到這張卡，以前記帳選過這張卡的會顯示「已刪除的卡」。`)) return;
      deleteDoc(doc(S.db, 'cardLibrary', c.id)).catch(err); closeSheet(); toast('已刪除');
    });
  });
}

/* ───────── 下拉選單：電腦上換成自己畫的選單（瀏覽器預設的太醜）；手機用系統內建的 ─────────
   原本的 <select> 留著當資料來源，選了會照常觸發 change */
export function fancySelect(sel, optHTML = o => esc(o.text), btnHTML = o => esc(o.text)) {
  if (!sel || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const wrap = document.createElement('div'); wrap.className = 'fsel';
  sel.before(wrap); wrap.appendChild(sel);
  sel.classList.add('fsel-native'); sel.tabIndex = -1; sel.setAttribute('aria-hidden', 'true');
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'input fsel-btn'; btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-label', sel.getAttribute('aria-label') || '');
  wrap.appendChild(btn);
  const paint = () => { const o = sel.selectedOptions[0]; btn.innerHTML = `<span class="fsel-v ${!o || o.disabled ? 'ph' : ''}">${o ? btnHTML(o) : ''}</span>${ic.down}`; };
  let list = null;
  const outside = e => { if (!wrap.contains(e.target)) close(); };
  function close() { list?.remove(); list = null; btn.setAttribute('aria-expanded', 'false'); document.removeEventListener('pointerdown', outside, true); }
  const pick = v => { close(); btn.focus(); if (sel.value === v) return; sel.value = v; paint(); sel.dispatchEvent(new Event('change', { bubbles: true })); };
  const open = () => {
    list = document.createElement('div'); list.className = 'fsel-list'; list.setAttribute('role', 'listbox');
    list.innerHTML = [...sel.options].filter(o => !o.disabled).map(o => `<button type="button" role="option" data-v="${esc(o.value)}" aria-selected="${o.selected}">${optHTML(o)}</button>`).join('');
    wrap.appendChild(list); btn.setAttribute('aria-expanded', 'true');
    list.querySelectorAll('[data-v]').forEach(b => b.addEventListener('click', () => pick(b.dataset.v)));
    (list.querySelector('[aria-selected="true"]') || list.firstElementChild)?.focus();
    document.addEventListener('pointerdown', outside, true);
  };
  btn.addEventListener('click', () => list ? close() : open());
  wrap.addEventListener('keydown', e => {
    if (!list) return;
    const bs = [...list.querySelectorAll('[data-v]')], i = bs.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.stopPropagation(); close(); btn.focus(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); bs[Math.min(i + 1, bs.length - 1)]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); bs[Math.max(i - 1, 0)]?.focus(); }
    else if (e.key === 'Tab') close();
  });
  paint();
}
