// 信用卡：小夥伴共用的卡片庫（跨旅程）。每張卡的 owners 記著哪些人有這張卡（勾選框）。
// 這一版只用來記帳時記「刷哪張卡、用什麼付款方式」和回國核對帳單；回饋規則之後再加（見〈信用卡功能規劃.md〉）
import { doc, collection, onSnapshot, setDoc, updateDoc, deleteDoc, serverTimestamp, arrayUnion, arrayRemove, writeBatch } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { $, $$, esc, ic, toast, localGet, localSet } from './ui.js';
import { openSheet, closeSheet } from './plan.js';

/* ───────── 沖繩那趟用過的 7 張卡（卡片庫是空的時候可以一鍵加入）───────── */
const SEED = [
  { id: 'esun-kumamon', bank: '玉山銀行', name: '玉山 熊本熊卡', color: '#111111', googlePay: false, applePay: true, wallets: [{ id: 'paypay-esun', name: 'PayPay（玉山Wallet）' }] },
  { id: 'ubot-jiho', bank: '聯邦銀行', name: '聯邦 吉鶴卡', color: '#B8002E', googlePay: true, applePay: true, wallets: [] },
  { id: 'sinopac-cash-jcb', bank: '永豐銀行', name: '永豐 現金回饋JCB卡', color: '#E4002B', googlePay: true, applePay: true, wallets: [] },
  { id: 'sinopac-dawho', bank: '永豐銀行', name: '永豐 大戶DAWHO卡', color: '#1A1A1A', googlePay: true, applePay: true, wallets: [] },
  { id: 'taishin-richart', bank: '台新銀行', name: '台新 Richart卡', color: '#E60012', googlePay: true, applePay: true, wallets: [{ id: 'paypay-taishin', name: 'PayPay（台新Pay+）' }] },
  { id: 'esun-ubear', bank: '玉山銀行', name: '玉山 U Bear卡', color: '#F5A623', googlePay: true, applePay: true, wallets: [] },
  { id: 'mega-bt21', bank: '兆豐銀行', name: '兆豐 BT21卡', color: '#7FD1B9', googlePay: true, applePay: true, wallets: [] }
].map(c => ({ ...c, foreignFee: 1.5 }));
const SWATCH = ['#111111', '#E60012', '#B8002E', '#F5A623', '#7FD1B9', '#1E5AA8', '#0F8B5F', '#7A4CC2', '#C9A227', '#8A8F98', '#E5649A', '#00A3C4'];

/* ───────── 即時資料：整個卡片庫只訂閱一次 ───────── */
const st = { list: null, err: false, unsub: null, fns: new Set() };
export function watchCards(db, fn) {
  st.fns.add(fn);
  if (!st.unsub) {
    st.unsub = onSnapshot(collection(db, 'cardLibrary'), snap => {
      st.err = false; st.list = snap.docs.map(d => ({ id: d.id, ...d.data() })); st.fns.forEach(f => f());
    }, e => { console.warn(e); st.err = true; st.list = st.list || []; st.fns.forEach(f => f()); });
  }
  return () => st.fns.delete(fn);
}
export function stopCards() { st.unsub?.(); st.unsub = null; st.list = null; st.fns.clear(); pageHook = null; }
export const cardsLoaded = () => st.list != null;
export const allCards = () => st.list || [];
export const cardById = id => allCards().find(c => c.id === id) || null;
// 某個人有的卡（打勾的）；常用的排前面
export const cardsOwnedBy = uid => allCards().filter(c => (c.owners || []).includes(uid)).sort(byName);
const byName = (a, b) => a.name.localeCompare(b.name, 'zh-Hant');

// 卡片短名：拿掉開頭的銀行名稱和括號，例如「玉山 熊本熊卡（日圓雙幣）」→「熊本熊卡」
export const shortName = c => !c ? '已刪除的卡' : (c.name.replace(/[（(].*?[）)]/g, '').trim().split(/\s+/).slice(-1)[0] || c.name);
export const swatch = (c, cls = '') => `<i class="cc-sw ${cls}" style="background:${esc(c?.color || '#8A8F98')}" aria-hidden="true"></i>`;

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
  const { S } = ctx, me = S.user.uid;
  if (!pageHook) pageHook = watchCards(S.db, () => { if (location.hash === '#/me/cards' && !document.querySelector('#sheet, .dlg-bg')) renderMyCards(ctx); });
  const list = allCards(), mine = list.filter(c => (c.owners || []).includes(me)).sort(byName), rest = list.filter(c => !(c.owners || []).includes(me)).sort(byName);
  const pays = phonePays();
  const row = c => {
    const on = (c.owners || []).includes(me);
    return `<div class="cc-row"><button type="button" class="ck-box" data-own="${esc(c.id)}" role="checkbox" aria-checked="${on}" aria-label="${esc(c.name)}">${on ? ic.check : ''}</button>
      <button type="button" class="cc-name" data-cedit="${esc(c.id)}">${swatch(c, 'lg')}<span><b>${esc(c.name)}</b>${c.bank ? `<span class="tiny faint">${esc(c.bank)}</span>` : ''}</span></button></div>`;
  };
  $('#main').innerHTML = `<div class="wrap">${ctx.topBar(`<a class="iconbtn" href="#/me" aria-label="回個人檔案" style="margin-left:-10px">${ic.back}</a>`)}
    <h1 class="title" style="font-size:24px;margin:0">我的信用卡</h1>
    <section class="card" style="gap:10px"><b>我的手機能用</b>
      <div class="mn-filter">${PHONE.map(([k, l]) => `<button type="button" class="pillbtn" data-phone="${k}" aria-pressed="${pays.includes(k)}">${l}</button>`).join('')}</div></section>
    ${list.length ? `<p class="tiny faint" style="margin:0">勾選自己有的卡。卡片是小夥伴共用的，大家看得到誰刷哪張卡。</p>
      <div class="ck-list">${[...mine, ...rest].map(row).join('')}</div>`
      : st.list == null ? '<div class="spinner" style="margin:30px auto" role="status" aria-label="載入中"></div>'
      : `<section class="card empty"><p class="small muted" style="margin:0">${st.err ? '讀不到卡片庫，可能是安全規則還沒更新。' : '卡片庫還是空的。'}</p>
          ${st.err ? '' : `<button class="btn pri full" id="ccSeed">加入沖繩用過的 7 張卡</button>`}</section>`}
    <button class="btn full" id="ccNew">${ic.plus}新增一張卡</button>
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
  $$('[data-cedit]').forEach(b => b.addEventListener('click', () => editCard(ctx, cardById(b.dataset.cedit))));
  $('#ccNew').addEventListener('click', () => editCard(ctx, null));
  $('#ccSeed')?.addEventListener('click', async e => {
    e.target.disabled = true;
    const bt = writeBatch(S.db);
    SEED.forEach(({ id, ...c }) => bt.set(doc(S.db, 'cardLibrary', id), { ...c, owners: [], createdBy: me, createdAt: serverTimestamp(), updatedBy: me, updatedAt: serverTimestamp() }));
    try { await bt.commit(); toast('已加入 7 張卡，勾選自己有的'); } catch (x) { err(x); e.target.disabled = false; }
  });
}
const err = e => toast(e?.code === 'permission-denied' ? '存不進去：安全規則可能還沒更新' : '儲存失敗：' + (e?.code || e?.message));

function editCard(ctx, c) {
  const { S } = ctx, me = S.user.uid;
  let color = c?.color || SWATCH[0], gp = c ? c.googlePay !== false : true, ap = c ? !!c.applePay : true;
  openSheet(`<div class="sheet-h"><h3 class="title">${c ? '編輯卡片' : '新增卡片'}</h3><button class="iconbtn" data-close aria-label="關閉">✕</button></div>
    <label class="field"><span>卡名</span><input class="input" id="cName" maxlength="40" value="${esc(c?.name || '')}" placeholder="例如：玉山 熊本熊卡"></label>
    <label class="field"><span>銀行（選填）</span><input class="input" id="cBank" maxlength="20" value="${esc(c?.bank || '')}" placeholder="例如：玉山銀行"></label>
    <div class="field"><span>顏色</span><div class="cc-colors" id="cColor">${SWATCH.map(h => `<button type="button" data-col="${h}" aria-pressed="${h.toUpperCase() === color.toUpperCase()}" aria-label="顏色 ${h}" style="background:${h}"></button>`).join('')}</div></div>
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
