// 刷卡回饋計算：規則比對、上限週期（含結帳日）、滿額門檻、國外手續費、匯率。結果一律是估算
// 規則格式見〈信用卡功能規劃.md〉第六節；記帳只用到：日期、幣別、金額、品名、分類、付款方式、付款人
import { localGet, localSet } from './ui.js';
import { COUNTRIES } from './places.js';

/* ───────── 匯率（台幣換算，上限和門檻都是台幣）─────────
   有網路時抓 open.er-api.com（免費、不用金鑰），存在手機上 12 小時；抓不到用上次的；從沒抓過用大概的匯率 */
const FX_FALLBACK = { TWD: 1, JPY: 4.7, KRW: 43, USD: 0.031, EUR: 0.029, GBP: 0.025, THB: 1.05, HKD: 0.24, CNY: 0.22, SGD: 0.041, VND: 800, MYR: 0.14, PHP: 1.8, IDR: 500, AUD: 0.048, NZD: 0.053, CAD: 0.043, MOP: 0.25, CHF: 0.027, CZK: 0.72, TRY: 1.3 };
let fx = null;
try { fx = JSON.parse(localGet('fx:TWD') || 'null'); } catch { fx = null; }
let fxLoading = false;
export function refreshFx(onDone) {
  if (fxLoading || (fx && Date.now() - fx.at < 12 * 3600e3) || !navigator.onLine) return;
  fxLoading = true;
  fetch('https://open.er-api.com/v6/latest/TWD').then(r => r.json()).then(j => {
    if (j?.result === 'success' && j.rates) { fx = { at: Date.now(), rates: j.rates }; localSet('fx:TWD', JSON.stringify(fx)); onDone?.(); }
  }).catch(() => {}).finally(() => { fxLoading = false; });
}
// 1 台幣 = 多少外幣
const perTwd = cur => cur === 'TWD' ? 1 : fx?.rates?.[cur] || FX_FALLBACK[cur] || null;
export const toTwd = (amt, cur) => { const r = perTwd(cur); return r ? amt / r : null; };
export const fromTwd = (twd, cur) => { const r = perTwd(cur); return r ? twd * r : null; };
export const fxGuess = cur => cur !== 'TWD' && !fx?.rates?.[cur]; // 用的是大概的匯率

/* ───────── 這筆是在哪個國家刷的 ─────────
   台幣＝台灣；其他幣別找旅程裡用這個幣別的國家；找不到就用旅程第一個不是台灣的國家 */
export function payCountry(t, cur) {
  if (cur === 'TWD') return 'TW';
  const cs = (t.places || []).map(p => p.country).filter(Boolean);
  return cs.find(c => COUNTRIES.find(x => x.code === c)?.cur === cur) || cs.find(c => c !== 'TW') || COUNTRIES.find(x => x.cur === cur)?.code || '??';
}
export const tripCountries = t => [...new Set((t.places || []).map(p => p.country).filter(Boolean))];

/* ───────── 比對 ───────── */
// 記帳的分類 → 規則的固定類別
const CAT_MAP = { food: 'dining', move: 'transport', stay: 'lodging', fun: 'other', shop: 'shopping', other: 'other' };
const norm = s => String(s || '').normalize('NFKC').toLowerCase();
// 英文 1～2 個字的關鍵字（例如 GU）要整個字一樣才算，免得 Gucci 也被當成 GU
const storeHit = (name, kws) => {
  const n = norm(name), raw = String(name || '').normalize('NFKC');
  return (kws || []).some(k => /^[A-Za-z]{1,2}$/.test(k) ? new RegExp(`(^|[^A-Za-z])${k}([^A-Za-z]|$)`).test(raw) : n.includes(norm(k)));
};
const countryOk = (list, country) => !list?.length || list.includes('ALL') || list.includes(country) || (list.includes('*') && country !== 'TW');
const methodOk = (list, m) => !list?.length || list.includes(m) || (list.includes('*') && !String(m).startsWith('wallet:'));
const inPeriod = (r, date) => !r.period || ((!r.period.start || date >= r.period.start) && (!r.period.end || date <= r.period.end));
export const expired = (r, today) => !!r.period?.end && r.period.end < today;
// 這筆消費符不符合規則的通路條件（不看日期、登錄、條件）
function whereOk(r, x) {
  if (!countryOk(r.countries, x.country)) return false;
  if (!methodOk(r.methods, x.method)) return false;
  if (r.physicalOnly && x.method === 'online') return false;
  const cat = x.method === 'online' ? 'online' : CAT_MAP[x.cat] || 'other';
  const hasCat = r.categories?.length, hasStore = r.stores?.length;
  if (!hasCat && !hasStore) return true;
  return (hasCat && (r.categories.includes('*') || r.categories.includes(cat))) || (hasStore && storeHit(x.name, r.stores));
}

/* ───────── 週期 ───────── */
const ymd = (y, m, d) => { const dt = new Date(Date.UTC(y, m, d)); return dt.toISOString().slice(0, 10); };
const lastDay = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
// 回傳 [開始, 結束]（含）
export function cycleOf(cycle, date, rule, stmtDay) {
  const y = +date.slice(0, 4), m = +date.slice(5, 7) - 1, d = +date.slice(8, 10);
  if (cycle === 'campaign') return [rule.period?.start || '0000-01-01', rule.period?.end || '9999-12-31'];
  if (cycle === 'quarter') { const q = Math.floor(m / 3) * 3; return [ymd(y, q, 1), ymd(y, q + 3, 0)]; }
  if (cycle === 'statement' && stmtDay) {
    const cut = (yy, mm) => Math.min(stmtDay, lastDay(yy, mm));
    if (d <= cut(y, m)) return [ymd(y, m - 1, Math.min(stmtDay, lastDay(y, m - 1)) + 1), ymd(y, m, cut(y, m))];
    return [ymd(y, m, cut(y, m) + 1), ymd(y, m + 1, Math.min(stmtDay, lastDay(y, m + 1)))];
  }
  return [ymd(y, m, 1), ymd(y, m + 1, 0)]; // month，或沒填結帳日的 statement 用自然月估
}
const inCycle = (w, date) => date >= w[0] && date <= w[1];
const capKey = r => r.cap?.shareKey || r.id;

/* ───────── 計算一筆 ─────────
   card：卡片（rules、conditions、foreignFee）；me：這個人在這張卡的設定 { stmt, conds, reg, adj }
   x：{ date, cur, amount, name, cat, method, country }
   hist：這個人用這張卡的其他記帳（同樣格式，算已用額度和門檻用），要排在這筆之前的才算 */
export function calc(card, me, x, hist = []) {
  const rules = card.rules || [], conds = new Set(me?.conds || []), reg = new Set(me?.reg || []);
  const twd = toTwd(x.amount, x.cur) ?? 0;
  const foreign = x.country !== 'TW';
  const lines = [], hints = [];
  let feeWaived = false, totalTwd = 0;
  const used = {}; // 這次用掉的額度（同一筆裡共用上限的規則）
  for (const r of rules) {
    if (!inPeriod(r, x.date) || !whereOk(r, x)) continue;
    if (r.minTwd && twd < r.minTwd) continue;
    const missing = (r.requires || []).filter(c => !conds.has(c));
    const needReg = r.registration && !reg.has(r.id);
    if (missing.length || needReg) {
      if (!missing.length && needReg && r.kind === 'bonus' && !r.registration.full) hints.push({ type: 'reg', rule: r, rate: r.rate });
      continue;
    }
    let base = twd;
    // 滿額門檻：同一張卡、同一個週期、符合範圍的消費累積
    if (r.threshold) {
      const th = r.threshold, w = cycleOf(th.cycle, x.date, r, me?.stmt);
      const scope = h => inCycle(w, h.date) && countryOk(th.countries, h.country) && !(th.physicalOnly && h.method === 'online');
      const before = hist.filter(scope).reduce((n, h) => n + (toTwd(h.amount, h.cur) ?? 0), 0);
      const after = before + (scope(x) ? twd : 0);
      if (after < th.amount) { hints.push({ type: 'th', rule: r, need: th.amount - after }); continue; }
      if (th.excessOnly) base = Math.max(0, after - Math.max(th.amount, before));
    }
    let got = base * r.rate / 100, capped = false, left = null;
    if (r.cap) {
      const w = cycleOf(r.cap.cycle, x.date, r, me?.stmt), k = capKey(r);
      // 以前的記帳在這個上限用掉多少（同 shareKey 的規則一起算）＋手動調整＋這筆前面的規則
      const share = rules.filter(q => q.cap && capKey(q) === k);
      let prev = (me?.adj?.[k] || 0) + (used[k] || 0);
      for (const h of hist) if (inCycle(w, h.date)) for (const q of share) {
        if (!inPeriod(q, h.date) || !whereOk(q, h) || (q.requires || []).some(c => !conds.has(c)) || (q.registration && !reg.has(q.id))) continue;
        const ht = toTwd(h.amount, h.cur) ?? 0;
        prev += r.cap.type === 'spend' ? ht : ht * q.rate / 100;
      }
      if (r.cap.type === 'spend') { const room = Math.max(0, r.cap.amount - prev); if (base > room) { capped = true; base = room; got = base * r.rate / 100; } used[k] = (used[k] || 0) + base; left = Math.max(0, room - base); }
      else { const room = Math.max(0, r.cap.amount - prev); if (got > room) { capped = true; got = room; } used[k] = (used[k] || 0) + got; left = Math.max(0, room - got); }
    }
    if (r.feeWaived) feeWaived = true;
    totalTwd += got;
    lines.push({ rule: r, twd: got, capped, left });
  }
  const fee = foreign && !feeWaived ? twd * (card.foreignFee ?? 1.5) / 100 : 0;
  const netTwd = totalTwd - fee;
  return { twd, netTwd, rate: twd ? netTwd / twd * 100 : 0, fee, lines, hints, net: fromTwd(netTwd, x.cur) };
}

/* ───────── 剩餘額度（刷卡分頁的進度條）─────────
   回傳這張卡在這個日期、這些國家有上限或門檻的規則目前的狀態 */
export function capStatus(card, me, date, countries, hist) {
  const rules = card.rules || [], conds = new Set(me?.conds || []), reg = new Set(me?.reg || []);
  const seen = new Set(), out = [];
  for (const r of rules) {
    if (!r.cap && !r.threshold) continue;
    if (!inPeriod(r, date) || !countries.some(c => countryOk(r.countries, c))) continue;
    if ((r.requires || []).some(c => !conds.has(c)) || (r.registration && !reg.has(r.id))) continue;
    if (r.threshold) {
      const th = r.threshold, w = cycleOf(th.cycle, date, r, me?.stmt);
      const sum = hist.filter(h => inCycle(w, h.date) && countryOk(th.countries, h.country) && !(th.physicalOnly && h.method === 'online')).reduce((n, h) => n + (toTwd(h.amount, h.cur) ?? 0), 0);
      if (sum < th.amount) { out.push({ rule: r, type: 'th', need: th.amount - sum }); continue; }
    }
    if (!r.cap) continue;
    const k = capKey(r); if (seen.has(k)) continue; seen.add(k);
    const w = cycleOf(r.cap.cycle, date, r, me?.stmt), share = rules.filter(q => q.cap && capKey(q) === k);
    let usedAmt = me?.adj?.[k] || 0;
    for (const h of hist) if (inCycle(w, h.date)) for (const q of share) {
      if (!inPeriod(q, h.date) || !whereOk(q, h) || (q.requires || []).some(c => !conds.has(c)) || (q.registration && !reg.has(q.id))) continue;
      const ht = toTwd(h.amount, h.cur) ?? 0;
      usedAmt += r.cap.type === 'spend' ? ht : ht * q.rate / 100;
    }
    out.push({ rule: r, type: 'cap', used: Math.min(usedAmt, r.cap.amount), cap: r.cap.amount, spend: r.cap.type === 'spend', key: k, window: w, guessed: r.cap.cycle === 'statement' && !me?.stmt });
  }
  return out;
}

/* ───────── 匯入 JSON 的檢查 ───────── */
const CATS = ['*', 'dining', 'shopping', 'daily', 'transport', 'lodging', 'online', 'other'];
const CYCLES = ['statement', 'month', 'quarter', 'campaign'];
const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const isCountry = c => c === '*' || c === 'ALL' || /^[A-Z]{2}$/.test(c);
// 貼上的文字 → { card, errors }。可以是整段 AI 回答（會找出 JSON 的部分）
export function parseCardJson(text) {
  let s = String(text || '').trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/); if (fence) s = fence[1].trim();
  const a = s.indexOf('{'), b = s.lastIndexOf('}'); if (a >= 0 && b > a) s = s.slice(a, b + 1);
  let j; try { j = JSON.parse(s); } catch { return { errors: ['看不懂這段 JSON，請確認有完整貼上'] }; }
  const c = j.card || j, errors = [];
  if (typeof c.name !== 'string' || !c.name.trim()) errors.push('缺少卡名 name');
  if (c.color && !/^#[0-9A-Fa-f]{6}$/.test(c.color)) errors.push('顏色 color 要像 #E60012');
  if (!Array.isArray(c.rules) || !c.rules.length) errors.push('缺少回饋規則 rules');
  const condIds = new Set((c.conditions || []).map(x => x?.id));
  const ids = new Set();
  (c.rules || []).forEach((r, i) => {
    const at = `第 ${i + 1} 條規則${r?.name ? `「${r.name}」` : ''}`;
    if (!r || typeof r !== 'object') { errors.push(`${at}格式不對`); return; }
    if (!r.id) errors.push(`${at}缺少 id`); else if (ids.has(r.id)) errors.push(`${at}的 id 重複`); else ids.add(r.id);
    if (typeof r.rate !== 'number' || r.rate < 0 || r.rate > 100) errors.push(`${at}的回饋率 rate 不是數字`);
    if (!['base', 'bonus'].includes(r.kind)) errors.push(`${at}的 kind 要是 base 或 bonus`);
    if (!r.period || !isDate(r.period.start) || !isDate(r.period.end)) errors.push(`${at}缺少活動期間 period（YYYY-MM-DD）`);
    if (!Array.isArray(r.countries) || !r.countries.every(isCountry)) errors.push(`${at}的國家 countries 看不懂`);
    if (r.categories && !r.categories.every(x => CATS.includes(x))) errors.push(`${at}的類別 categories 不認得`);
    if (r.cap && (typeof r.cap.amount !== 'number' || !CYCLES.includes(r.cap.cycle))) errors.push(`${at}的上限 cap 不完整`);
    if (r.threshold && (typeof r.threshold.amount !== 'number' || !CYCLES.includes(r.threshold.cycle))) errors.push(`${at}的門檻 threshold 不完整`);
    (r.requires || []).forEach(q => { if (!condIds.has(q)) errors.push(`${at}用到的條件「${q}」沒有寫在 conditions`); });
  });
  return { card: c, errors: errors.slice(0, 6) };
}
// 新舊規則的差異：{ add, change, del }
export function diffRules(oldRules = [], newRules = []) {
  const o = new Map(oldRules.map(r => [r.id, JSON.stringify(r)])), n = new Map(newRules.map(r => [r.id, JSON.stringify(r)]));
  return { add: [...n.keys()].filter(k => !o.has(k)).length, change: [...n.keys()].filter(k => o.has(k) && o.get(k) !== n.get(k)).length, del: [...o.keys()].filter(k => !n.has(k)).length };
}

/* ───────── 給 AI 的查詢 prompt ───────── */
export function queryPrompt(card, countries, today, current) {
  const sample = { schemaVersion: 1, card: { id: 'esun-kumamon', bank: '玉山銀行', name: '玉山 熊本熊卡', color: '#111111', foreignFee: 1.5, googlePay: false, applePay: true, checkedAt: today,
    sources: [{ title: '玉山銀行｜熊本熊卡', url: 'https://...' }],
    wallets: [{ id: 'paypay-esun', name: 'PayPay（玉山Wallet）' }],
    conditions: [{ id: 'ebill', text: '已設定電子帳單' }],
    rules: [
      { id: 'jp_base', name: '日本一般消費', kind: 'base', rate: 2.5, countries: ['JP'], categories: ['*'], methods: ['card', 'applepay', 'online'], period: { start: '2026-07-01', end: '2026-12-31' } },
      { id: 'jp_designated', name: '指定店加碼', kind: 'bonus', rate: 6, countries: ['JP'], stores: ['唐吉', 'ドンキ', 'Don Quijote', '松本清', 'マツキヨ'], methods: ['card', 'applepay', 'online'], requires: ['ebill'],
        cap: { type: 'reward', amount: 500, cycle: 'statement', shareKey: 'kumamon_6' }, registration: { url: 'https://...', note: '活動期間登錄一次' }, period: { start: '2026-07-01', end: '2026-12-31' }, note: '帳單看不出店名就不算' },
      { id: 'jp_15k', name: '日本實體滿額加碼', kind: 'bonus', rate: 3, countries: ['JP'], categories: ['*'], methods: ['*'], physicalOnly: true,
        threshold: { amount: 15000, cycle: 'month', countries: ['JP'], physicalOnly: true, excessOnly: true }, cap: { type: 'reward', amount: 1000, cycle: 'month' }, period: { start: '2026-07-01', end: '2026-12-31' } },
      { id: 'paypay', name: '玉山Wallet 付 PayPay', kind: 'base', rate: 3.5, countries: ['JP'], categories: ['*'], methods: ['wallet:paypay-esun'], physicalOnly: true, feeWaived: true, period: { start: '2026-07-01', end: '2026-12-31' } }
    ] } };
  return `請幫我查台灣發行的信用卡「${card?.name || '（卡名）'}」目前在 ${countries} 消費的回饋規則，今天是 ${today}。

要查的內容：
- 國外一般消費的基本回饋（台灣國內消費也一起查）
- 所有在這些國家能用的加碼活動（指定店家、行動支付、掃碼支付如 PayPay、線上訂房等）
- 每個活動的回饋率、回饋上限與計算週期、是否需要登錄、活動期間、限定的付款方式、滿額門檻
- 要先符合的條件（例如電子帳單、自動扣繳、切換方案），寫在 conditions，規則用 requires 引用
- 國外交易手續費、是否能綁 Google Pay／Apple Pay

規則：
1. 只用銀行官網或可信的整理網站，附來源連結。查不到或不確定的寫進 note，不要自己猜。
2. 每條規則一定要有活動期間 period（YYYY-MM-DD）。已經結束的活動不要放。
3. countries 用兩個大寫字母的國碼（JP、KR、TW…）；"*" 代表所有國外，"ALL" 代表國內外都算。
4. categories 只能用：*（所有一般消費）、dining、shopping、daily、transport、lodging、online、other。
5. 指定店家用 stores 列關鍵字，同時寫當地文字、中文、英文。
6. methods 只能用：*（實體卡、Google Pay、Apple Pay、線上，不含掃碼）、card、googlepay、applepay、online、wallet:<錢包 id>（錢包要寫在 wallets）。
7. cap.type：reward（回饋金額上限）或 spend（消費金額上限），金額都用台幣；cycle：statement（每期帳單）、month、quarter、campaign（整個活動期間）。共用上限的規則用同一個 shareKey。
8. threshold：期間內累積達到 amount（台幣）才給回饋；excessOnly: true 代表只有超過門檻的部分有回饋。
9. 需要登錄的活動寫 registration（url、note）。
10. 只輸出一段 JSON，放在程式碼區塊裡，格式完全照下面的範例，欄位名稱不能改。

範例：
\`\`\`json
${JSON.stringify(sample, null, 1)}
\`\`\`
${current ? `\n這是目前的資料，請在這份上面修改，規則 id 能沿用就沿用：\n\`\`\`json\n${JSON.stringify({ schemaVersion: 1, card: current }, null, 1)}\n\`\`\`\n` : ''}`;
}
