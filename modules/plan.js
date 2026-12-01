// 行程：每天的時間軸、現在進行中、新增／編輯、地圖與導航、備案
import { doc, collection, onSnapshot, setDoc, updateDoc, deleteDoc, deleteField, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { $, $$, esc, ic, toast, copyText, localGet, localSet } from './ui.js';
import { todayIn, dayCount, tripStatus } from './places.js';
import { bookingEvents, dayTexts } from './book.js';
import { isPinKind, lookup, tripCountries, osmLink, parseCoords } from './geo.js';
import { mountDayWx, setTodayPlace, guessDayPlace, guessedPlace } from './weather.js';

// 類型圖示：11/20 改成自己畫的線條 SVG（跟底部分頁同一套粗細），顏色跟著深淺色主題
const KINDS = {
  spot: { label: '景點／活動', group: 'stay' },
  food: { label: '吃東西', group: 'stay' },
  stay: { label: '住宿', group: 'stay' },
  shop: { label: '購物', group: 'stay' },
  move: { label: '開車', group: 'go', mode: 'driving' },
  walk: { label: '步行', group: 'go', mode: 'walking' },
  train: { label: '電車／捷運', group: 'go', mode: 'transit' },
  bus: { label: '巴士', group: 'go', mode: 'transit' },
  flight: { label: '飛機', group: 'go' }
};
// 圖示換新版時改這個號碼，手機上的舊快取就不會被拿來用
export const ICON_VER = 'line1';
const isGo = k => KINDS[k]?.group === 'go';
// 舊資料：類型是「移動」但標題寫步行，當成步行
const kindOf = x => (x.kind === 'move' && /步行|走路/.test(x.title || '') ? 'walk' : (KINDS[x.kind] ? x.kind : 'spot'));
const KIND_SVG = {
  spot: '<path d="M4 8.5a2 2 0 0 1 2-2h2.2l1.4-2h4.8l1.4 2H18a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><circle cx="12" cy="12.8" r="3.3"/><circle cx="17.1" cy="9.4" r="0.95" fill="currentColor" stroke="none"/>',
  food: '<path d="M3.5 11.2h17a8.5 8.3 0 0 1-17 0z"/><path d="M9.2 20.6h5.6"/><path d="M11.4 11.2l6.3-8.4M14.3 11.2l5.4-6.8"/>',
  stay: '<g transform="translate(0 1.2)"><path d="M3.5 17V6.5M3.5 15h17M20.5 17v-4.5a2.5 2.5 0 0 0-2.5-2.5h-7.5v5"/><circle cx="7" cy="11.8" r="1.9"/></g>',
  shop: '<path d="M5.5 8.5h13l-1 11.5h-11z"/><path d="M9 11V7a3 3 0 0 1 6 0v4"/>',
  move: '<path d="M3.8 15.6v-2.8l2-4.8a1.8 1.8 0 0 1 1.7-1.1h8.3a1.8 1.8 0 0 1 1.5.8l2.9 4.3h.6a1.4 1.4 0 0 1 1.4 1.4v2.2z"/><path d="M3.8 12h16.6M11 7v5"/><circle cx="7.6" cy="17.5" r="1.9"/><circle cx="16.6" cy="17.5" r="1.9"/>',
  walk: '<circle cx="13.6" cy="4.2" r="2"/><path d="M13.1 6.9l-1.5 6.4"/><path d="M11.6 13.3l-1.7 7.3M11.6 13.3l2.4 3 .3 4.3"/><path d="M12.8 8.6c-1.8.4-3 1.5-3.6 3.1M12.8 8.6c1 1.3 2.2 2.1 3.6 2.4"/>',
  train: '<path d="M3 16.6V10a1.8 1.8 0 0 1 1.8-1.8h10.6c3 0 5.6 2.5 5.6 5.4v3z"/><path d="M5.6 11.2h7.6M16 11.2h1.6"/><path d="M9.6 8.2V5.9M8 5.6h3.2"/><circle cx="7.4" cy="18.1" r="1.4"/><circle cx="16.4" cy="18.1" r="1.4"/>',
  bus: '<path d="M3 16.2V7.2A2.2 2.2 0 0 1 5.2 5h12.3a2.5 2.5 0 0 1 2.4 1.8l1.1 3.7v5.7z"/><path d="M3 11h18M11.5 5v6"/><circle cx="6.4" cy="18.1" r="1.9"/><circle cx="17.6" cy="18.1" r="1.9"/>',
  flight: '<g transform="rotate(-40 12 12)"><path d="M15.5 10.2h4a1.9 1.9 0 0 1 0 3.8h-4l-3.8 6.8H9l2-6.8H7.2l-2 2H2.6l1.6-3.9-1.6-3.9h2.6l2 2H11L9 3.4h2.7z"/></g>'
};
// 足跡地圖的地點圖示用
export const kindSvg = k => KIND_SVG[k] || KIND_SVG.spot;
export const kindLabel = k => KINDS[k]?.label || KINDS.spot.label;
export const kindIcon = (k, go, cls = '') => `<span class="kind ${cls} ${go ? 'go' : ''}" aria-hidden="true"><svg class="ksvg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${KIND_SVG[k] || KIND_SVG.spot}</svg></span>`;
const kindImg = (x, cls = '') => { const k = kindOf(x); return kindIcon(k, isGo(k), cls); };
const durLabel = k => `${isGo(k) ? '車程時間' : '停留時間'}（分鐘，選填）`;
const W = ['日', '一', '二', '三', '四', '五', '六'];
// 地點可以是店名、地址、經緯度，或貼上的 Google Maps 網址：
// 有經緯度就用經緯度；是網址（沒有經緯度，例如 maps.app.goo.gl 短網址）就直接打開那個網址
const mapLink = q => /^https?:\/\/[^\s"'<>]+$/i.test(q) && !parseCoords(q) ? q : null;
const mapQ = q => { const c = parseCoords(q); return c ? `${c.lat},${c.lng}` : q; };
const mapsSearch = q => mapLink(q) || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQ(q))}`;
const mapsDir = (q, mode = 'driving') => mapLink(q) || `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(mapQ(q))}&travelmode=${mode}`;
const toMin = t => (/^\d{1,2}:\d{2}$/.test(t || '') ? +t.split(':')[0] * 60 + +t.split(':')[1] : null);
const fmtMin = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const durOf = x => { const a = toMin(x.start), b = toMin(x.end); return a !== null && b !== null && b >= a ? b - a : null; };

/* ───────── 日期 ───────── */
export function tripDays(t) {
  const n = dayCount(t.start, t.end), base = Date.parse(t.start + 'T00:00:00Z');
  return [...Array(n)].map((_, i) => {
    const d = new Date(base + i * 86400000);
    return { d: i + 1, date: d.toISOString().slice(0, 10), w: W[d.getUTCDay()] };
  });
}
function nowIn(tz) {
  try {
    const p = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
    return { date: todayIn(tz), min: toMin(p.replace(/^24/, '00')) };
  } catch { const d = new Date(); return { date: d.toISOString().slice(0, 10), min: d.getHours() * 60 + d.getMinutes() }; }
}
// 現在進行中／下一站
function nowMarks(items, date, tz) {
  const j = nowIn(tz); if (j.date !== date) return {};
  const list = items.filter(x => toMin(x.start) !== null);
  let now = null;
  list.forEach((x, i) => {
    const s = toMin(x.start), e = x.end ? toMin(x.end) : (list[i + 1] ? toMin(list[i + 1].start) : 24 * 60);
    if (!now && s <= j.min && j.min < e) now = x.id;
  });
  return { now, next: now ? null : (list.find(x => toMin(x.start) > j.min)?.id || null) };
}
const sortIt = (a, b) => {
  const x = toMin(a.start), y = toMin(b.start);
  if (x === null && y === null) return (a.order || 0) - (b.order || 0);
  if (x === null) return 1; if (y === null) return -1;
  return x - y || (a.order || 0) - (b.order || 0);
};

/* ───────── 調整順序 ───────── */
let reorder = null; // { tripId, day, ids }
export const isBusy = () => !!document.getElementById('sheet') || !!reorder;
export function resetPlanUI() { closeSheet(); reorder = null; }
let sortFromPlan = false; // 從行程頁按「調整順序」進來的，離開時用瀏覽器的上一頁
let keepDay = false; // 調整完順序回到行程頁時，留在剛剛那天
// 進入行程頁：旅途中（今天是這趟的某一天）就直接跳到今天，不管上次看到哪一天
export function enterPlan(t) {
  if (keepDay) { keepDay = false; return; }
  const today = todayIn(t.tz), d = tripDays(t).find(x => x.date === today)?.d;
  if (d) localSet('day:' + t.id, String(d));
}
// 從別的地方（例如足跡地圖的地點）直接打開某趟旅程的某一天
export function openPlanDay(t, day) {
  localSet('day:' + t.id, String(day));
  keepDay = true;
  location.hash = `#/trip/${t.id}/plan`;
}
export function exitSort(tripId) {
  reorder = null; keepDay = true;
  if (sortFromPlan) { sortFromPlan = false; history.back(); }
  else location.replace(`#/trip/${tripId}/plan`);
}

// 依新順序重算時間：第一個有時間的行程，開始時間不變；之後每個行程接在前一個結束之後，各自的停留時間不變
function recompute(list) {
  const timed = list.filter(x => toMin(x.start) !== null);
  if (!timed.length) return list.map(x => ({ ...x, nStart: x.start || '', nEnd: x.end || '' }));
  let cur = Math.min(...timed.map(x => toMin(x.start)));
  return list.map(x => {
    const d = durOf(x) ?? 0;
    const r = { ...x, nStart: fmtMin(cur), nEnd: d > 0 ? fmtMin(cur + d) : '', over: cur + d >= 24 * 60 };
    cur += d;
    return r;
  });
}
function renderReorder(ctx, t, days, day) {
  const all = cache[t.id]?.items || [];
  const byId = Object.fromEntries(all.map(x => [x.id, x]));
  reorder.ids = reorder.ids.filter(id => byId[id]);
  const rows = () => recompute(reorder.ids.map(id => byId[id]));
  const draw = () => {
    const rs = rows();
    const over = rs.some(r => r.over);
    $('#planBody').innerHTML = `
      <div class="dayhead"><h2 class="title">${day === 0 ? '備案' : `Day ${day}`}・調整順序</h2></div>
      <p class="small muted" style="margin:0">長按項目（或按住左邊的 ${ic.grip}）拖曳到想要的位置。${day === 0 ? '' : '時間會自動重算：第一個行程的開始時間不變，後面依序接上，每個行程的停留時間不變。'}</p>
      <ol class="ro-list" id="roList">${rs.map((r, i) => `<li class="ro-item" data-id="${esc(r.id)}" tabindex="0" aria-label="第 ${i + 1} 個：${esc(r.title)}。用鍵盤的上下鍵移動">
          <span class="ro-grip" aria-hidden="true">${ic.grip}</span>
          <span class="ro-time num">${esc(r.nStart || '—')}${r.nEnd ? `<small>${esc(r.nEnd)}</small>` : ''}</span>
          ${kindImg(r, 'sm')}
          <span class="ro-title"><b>${esc(r.title)}</b><small class="tiny faint">${esc(KINDS[kindOf(r)].label)}${durOf(r) ? `・${durOf(r)} 分` : ''}</small></span>
          </li>`).join('')}</ol>
      ${over ? '<p class="warn" role="alert">重算後有行程超過午夜 24:00，請調整順序或縮短停留時間。</p>' : ''}
      <div class="grid2"><button class="btn" id="roCancel">取消</button><button class="btn pri" id="roSave" ${over ? 'disabled' : ''}>完成</button></div>`;
    bind();
  };
  const bind = () => {
    // 拿掉了上下箭頭按鈕；用鍵盤的人可以選到項目後按上下鍵移動
    $$('.ro-item').forEach((li, i) => li.addEventListener('keydown', e => {
      const j = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : -1;
      if (j < 0 || j >= reorder.ids.length) return;
      e.preventDefault();
      [reorder.ids[i], reorder.ids[j]] = [reorder.ids[j], reorder.ids[i]];
      draw(); $$('.ro-item')[j]?.focus();
    }));
    $('#roCancel').addEventListener('click', () => exitSort(t.id));
    $('#roSave').addEventListener('click', () => {
      const rs = rows();
      rs.forEach((r, i) => {
        const orig = byId[r.id];
        if (orig.start === r.nStart && orig.end === r.nEnd && orig.order === i) return;
        updateDoc(doc(ctx.S.db, 'trips', t.id, 'items', r.id), { start: r.nStart, end: r.nEnd, order: i, updatedBy: ctx.S.user.uid, updatedAt: serverTimestamp() })
          .catch(e => toast('儲存失敗：' + (e?.code || e?.message)));
        Object.assign(orig, { start: r.nStart, end: r.nEnd, order: i }); // 先更新畫面，不用等伺服器
      });
      toast('順序已更新'); exitSort(t.id);
    });
    // 拖曳：手機長按項目（或按住左邊的 ⠿）後，項目浮起來跟著手指移動，其他項目滑開讓位；滑鼠按住 ⠿ 拖曳
    const list = $('#roList');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let drag = null;
    const kids = () => [...list.children].filter(x => x !== drag.li);
    const idsNow = () => kids().map(x => (x === drag.ph ? drag.li.dataset.id : x.dataset.id));
    const preview = () => { // 即時預覽新的時間
      recompute(idsNow().map(id => byId[id])).forEach(r => {
        const tEl = $(`.ro-item[data-id="${CSS.escape(r.id)}"] .ro-time`, list);
        if (tEl) tEl.innerHTML = `${esc(r.nStart || '—')}${r.nEnd ? `<small>${esc(r.nEnd)}</small>` : ''}`;
      });
    };
    const place = () => { // 浮起來的項目跟著手指；空位移到手指所在的位置
      const { li, ph } = drag;
      li.style.top = (drag.y - drag.dy) + 'px';
      const mid = drag.y - drag.dy + li.offsetHeight / 2;
      const base = list.getBoundingClientRect().top - list.offsetTop; // 用 offsetTop 量位置，不受讓位動畫影響
      const others = kids().filter(x => x !== ph);
      let idx = others.findIndex(x => mid < base + x.offsetTop + x.offsetHeight / 2);
      if (idx < 0) idx = others.length;
      if (idx === kids().indexOf(ph)) return;
      const before = new Map(others.map(x => [x, x.offsetTop]));
      idx < others.length ? list.insertBefore(ph, others[idx]) : list.appendChild(ph);
      if (!reduce) others.forEach(x => { const d = before.get(x) - x.offsetTop; if (d) x.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)' }); });
      preview();
    };
    const tick = () => { // 拖到畫面上下邊緣時自動捲動
      if (!drag) return;
      const dy = drag.y < 90 ? -8 : drag.y > innerHeight - 130 ? 8 : 0;
      if (dy) { scrollBy(0, dy); place(); }
      drag.raf = requestAnimationFrame(tick);
    };
    const start = (li, y) => {
      const r = li.getBoundingClientRect();
      const ph = document.createElement('li'); ph.className = 'ro-ph'; ph.setAttribute('aria-hidden', 'true'); ph.style.height = r.height + 'px';
      li.after(ph);
      Object.assign(li.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', zIndex: 60 });
      li.classList.add('dragging');
      drag = { li, ph, dy: y - r.top, y, raf: 0 };
      try { navigator.vibrate?.(12); } catch {}
      tick();
    };
    const move = y => { if (!drag) return; drag.y = y; place(); };
    const end = () => {
      if (!drag) return;
      cancelAnimationFrame(drag.raf);
      const { li, ph } = drag, ids = idsNow(), r = ph.getBoundingClientRect();
      drag = null;
      reorder.ids = ids;
      if (reduce) return draw();
      li.style.transition = 'top .16s ease-out, transform .16s ease-out, box-shadow .16s';
      li.style.top = r.top + 'px'; li.classList.remove('dragging'); li.classList.add('dropping');
      setTimeout(draw, 170);
    };
    // 滑鼠：按住 ⠿ 拖曳
    $$('.ro-grip', list).forEach(g => g.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch') return;
      e.preventDefault(); start(g.closest('.ro-item'), e.clientY);
      const mv = ev => move(ev.clientY);
      const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); end(); };
      addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    }));
    // 手指：按住 ⠿ 馬上拿起來；按住項目其他地方 0.35 秒拿起來（還沒拿起來就移動，當成捲動畫面）
    list.addEventListener('contextmenu', e => e.preventDefault());
    $$('.ro-item', list).forEach(li => li.addEventListener('touchstart', e => {
      if (drag || e.touches.length > 1 || e.target.closest('button')) return;
      const t0 = e.touches[0], sx = t0.clientX, sy = t0.clientY;
      let y = sy, timer = 0;
      const tm = ev => {
        const t = ev.touches[0]; y = t.clientY;
        if (drag) { ev.preventDefault(); move(y); return; }
        if (Math.hypot(t.clientX - sx, t.clientY - sy) > 8) cleanup(); // 是在捲動
      };
      const te = () => { cleanup(); end(); };
      const cleanup = () => { clearTimeout(timer); removeEventListener('touchmove', tm); removeEventListener('touchend', te); removeEventListener('touchcancel', te); };
      addEventListener('touchmove', tm, { passive: false }); addEventListener('touchend', te); addEventListener('touchcancel', te);
      if (e.target.closest('.ro-grip')) { e.preventDefault(); start(li, y); }
      else timer = setTimeout(() => start(li, y), 350);
    }, { passive: false }));
  };
  draw();
}

/* ───────── 即時資料 ───────── */
const cache = {}; // tripId → { items, unsub }
export function watchItems(ctx, tripId, onChange) {
  const c = cache[tripId] || (cache[tripId] = { items: null, unsub: null, listeners: new Set() });
  c.listeners.add(onChange);
  if (!c.unsub) {
    c.unsub = onSnapshot(collection(ctx.S.db, 'trips', tripId, 'items'), snap => {
      c.items = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      c.listeners.forEach(f => f());
    }, e => { console.error(e); toast('讀取行程失敗：' + (e?.code || e?.message)); });
  }
  return () => c.listeners.delete(onChange);
}
export function stopAllItems() { Object.values(cache).forEach(c => c.unsub?.()); Object.keys(cache).forEach(k => delete cache[k]); }

/* ───────── 天氣用哪個地區 ─────────
   旅程有好幾個地區時，看這天的行程（名稱、地點、備註）和交通住宿裡，哪個地區的名字出現最多次；
   一樣多時以當晚住的地方為準；都沒有出現就用旅程的第一個地區（預設） */
export function dayPlace(t, date, dayItems) {
  const cand = (t.places || []).map((p, i) => ({ i, c: (p.city || '').trim() })).filter(x => x.c);
  const def = cand.length ? cand[0].i : 0;
  if (new Set(cand.map(x => x.c)).size < 2) return { pi: def, auto: false, multi: false };
  const { texts, stays } = dayTexts(t.id, date);
  const all = [...dayItems.map(x => [x.title, x.map, x.note].join(' ')), ...texts].map(s => s.toLowerCase());
  const st = stays.join(' ').toLowerCase();
  let best = null;
  cand.forEach(x => {
    const k = x.c.toLowerCase(), n = all.filter(s => s.includes(k)).length, sb = st.includes(k) ? 1 : 0;
    if (n && (!best || n > best.n || (n === best.n && sb > best.sb))) best = { ...x, n, sb };
  });
  return best ? { pi: best.i, auto: true, multi: true } : { pi: def, auto: false, multi: true };
}

/* ───────── 畫面 ───────── */
export function renderPlan(ctx, t, sortDay = null) {
  const { S } = ctx;
  const days = tripDays(t);
  const key = 'day:' + t.id;
  const st = tripStatus(t);
  const today = todayIn(t.tz);
  const todayDay = days.find(d => d.date === today)?.d;
  let day = sortDay ?? localGet(key);
  day = day === null ? (todayDay || 1) : +day;
  if (day !== 0 && !days.some(d => d.d === day)) day = 1;
  const items = (cache[t.id]?.items || []).filter(x => x.day === day).sort(sortIt);
  if (sortDay !== null) {
    if (cache[t.id]?.items == null) { $('#planBody').innerHTML = '<div class="spinner" style="margin:30px auto" role="status" aria-label="載入中"></div>'; return; }
    if (!reorder || reorder.tripId !== t.id || reorder.day !== day) reorder = { tripId: t.id, day, ids: items.map(x => x.id) };
    return renderReorder(ctx, t, days, day);
  }
  reorder = null;
  const dinfo = days.find(d => d.d === day);
  const marks = dinfo ? nowMarks(items, dinfo.date, t.tz) : {};
  const evs = dinfo ? bookingEvents(t.id, dinfo.date) : [];
  const japan = (t.places || []).some(p => p.country === 'JP');
  const body = cache[t.id]?.items == null ? '<div class="spinner" style="margin:30px auto" role="status" aria-label="載入中"></div>'
    : (items.length || evs.length) ? `<div class="timeline">${[...items.map(x => ({ x })), ...evs.map(e => ({ e }))]
        .sort((a, b) => sortIt(a.x || { start: a.e.start, order: -1 }, b.x || { start: b.e.start, order: -1 }))
        .map(r => (r.x ? itemHTML(r.x, marks) : evHTML(t, r.e))).join('')}</div>`
    : `<div class="card empty"><p class="small muted" style="margin:0">${day === 0 ? '還沒有備案。可以放「有空再去」或「下雨時的替代方案」。' : '這天還沒有行程。'}</p></div>`;
  $('#planBody').innerHTML = `
    <nav class="daybar" id="daybar" aria-label="選擇日期">
      ${days.map(d => `<button class="daychip ${st === 'now' && todayDay === d.d ? 'today' : ''}" aria-pressed="${day === d.d}" data-day="${d.d}">
        <b>Day ${d.d}</b><span>${+d.date.slice(5, 7)}/${+d.date.slice(8)}（${d.w}）</span></button>`).join('')}
      <button class="daychip" aria-pressed="${day === 0}" data-day="0"><b>備案</b><span>口袋名單</span></button>
    </nav>
    <div class="dayhead"><h2 class="title">${day === 0 ? '備案' : `Day ${day}`}</h2>
      ${dinfo ? '<span class="wxrow" id="wxRow"></span>' : '<span class="small muted" style="flex:1">有空檔或天氣不好時的選擇</span>'}
      ${items.length >= 2 ? `<button class="btn sm" id="roStart">${ic.sort}調整順序</button>` : ''}</div>
    ${dinfo ? '<div class="wxcard" id="wxCard" hidden></div>' : ''}
    ${body}
    <button class="btn full" id="addIt">${ic.plus}新增${day === 0 ? '備案' : '行程'}</button>`;
  $('#daybar').addEventListener('click', e => {
    const b = e.target.closest('[data-day]'); if (!b) return;
    const prev = b.parentElement.querySelector('[aria-pressed="true"]')?.dataset.day;
    if (b.dataset.day === prev) return;
    const sl = $('#daybar').scrollLeft;
    localSet(key, b.dataset.day); renderPlan(ctx, t);
    // 換天動畫：日期列停在原位再平滑置中，舊的一天褪色、新的一天亮起，下面的行程淡入上浮
    const nb = $('#daybar');
    if (nb) {
      nb.scrollLeft = sl;
      nb.querySelector('[aria-pressed="true"]')?.classList.add('picked');
      nb.querySelector(`[data-day="${prev}"]`)?.classList.add('unpicked');
      for (let n = nb.nextElementSibling; n; n = n.nextElementSibling) n.classList.add('tab-in');
    }
    centerDay(true);
  });
  $('#addIt').addEventListener('click', () => editItem(ctx, t, null, day, japan));
  $('#roStart')?.addEventListener('click', () => { sortFromPlan = true; location.hash = `#/trip/${t.id}/plan/sort/${day}`; });
  $$('[data-edit]').forEach(b => b.addEventListener('click', () => editItem(ctx, t, (cache[t.id].items || []).find(x => x.id === b.dataset.edit), day, japan)));
  $$('[data-copy]').forEach(b => b.addEventListener('click', () => copyText(b.dataset.copy)));
  mountDayWx(t, dinfo && { ...dinfo, ...dayPlace(t, dinfo.date, items), items });
  // 天氣背景：旅行中的今天也用判斷出來的地區（行程裡沒寫地區名字時，用行程地點的位置判斷）
  if (todayDay) {
    const tItems = (cache[t.id]?.items || []).filter(x => x.day === todayDay), dp = dayPlace(t, today, tItems);
    const known = dp.multi && !dp.auto ? guessedPlace(t, tItems) : null;
    setTodayPlace(t, known ?? dp.pi);
    if (dp.multi && !dp.auto && known === undefined) guessDayPlace(t, tItems).then(pi => { if (pi != null) setTodayPlace(t, pi); });
  }
  centerDay(false);
  if ((marks.now || marks.next) && !renderPlan.scrolled?.[t.id]) {
    renderPlan.scrolled = { ...(renderPlan.scrolled || {}), [t.id]: true };
    const el = document.getElementById('it-' + (marks.now || marks.next));
    if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'center' }), 250);
  }
}
function centerDay(smooth) {
  const bar = $('#daybar'), sel = bar?.querySelector('[aria-pressed="true"]'); if (!sel) return;
  const br = bar.getBoundingClientRect(), sr = sel.getBoundingClientRect();
  bar.scrollTo({ left: bar.scrollLeft + (sr.left + sr.width / 2) - (br.left + br.width / 2), behavior: smooth ? 'smooth' : 'auto' });
}

function itemHTML(x, marks) {
  const s = toMin(x.start), e = toMin(x.end);
  const mins = s !== null && e !== null && e > s ? e - s : null;
  const isNow = marks.now === x.id, isNext = marks.next === x.id;
  const flag = isNow ? '<span class="chip">現在進行中</span>' : isNext ? '<span class="chip">下一站</span>' : '';
  const notes = (x.note || '').split('\n').map(l => l.trim()).filter(Boolean);
  const kk = kindOf(x), mode = KINDS[kk].mode;
  const mc = x.mapcode ? `<button class="btn sm" data-copy="${esc(x.mapcode)}">${ic.copy}Mapcode ${esc(x.mapcode)}</button>` : '';
  const editBtn = `<button class="iconbtn" data-edit="${esc(x.id)}" aria-label="編輯「${esc(x.title)}」">${ic.edit}</button>`;
  if (isGo(kk)) {
    return `<div class="it move ${isNow ? 'now' : ''}" id="it-${esc(x.id)}">
      <div class="t num">${esc(x.start || '')}</div>
      <div class="it-card mv">
        <div class="row" style="align-items:flex-start;gap:10px">
          ${kindImg(x, 'sm')}
          <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px">
            <div class="row" style="gap:8px;flex-wrap:wrap"><b style="font-size:14px">${esc(x.title)}</b>${mins ? `<span class="tiny faint num">${mins} 分</span>` : ''}${flag}</div>
            ${notes.map(n => `<span class="tiny muted">${esc(n)}</span>`).join('')}
          </div>${editBtn}
        </div>
        ${(x.map && mode) || mc ? `<div class="acts">${x.map && mode ? `<a class="btn sm pri" href="${mapsDir(x.map, mode)}" target="_blank" rel="noopener">${ic.nav}導航</a>` : ''}${mc}</div>` : ''}
      </div></div>`;
  }
  return `<div class="it ${isNow ? 'now' : ''}" id="it-${esc(x.id)}">
    <div class="t"><span class="num">${esc(x.start || '—')}</span>${x.end ? `<small class="num">${esc(x.end)}</small>` : ''}</div>
    <div class="it-card">
      <div class="row" style="align-items:flex-start;gap:10px">
        ${kindImg(x)}
        <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:4px">
          <div class="row" style="gap:8px;flex-wrap:wrap"><b style="font-size:15.5px">${esc(x.title)}</b>${flag}</div>
          ${mins || x.price ? `<div class="row tiny muted" style="gap:10px">${mins ? `<span>${ic.clock}<span class="num">${mins}</span> 分</span>` : ''}${x.price ? `<span>${ic.coin}${esc(x.price)}</span>` : ''}</div>` : ''}
        </div>${editBtn}
      </div>
      ${notes.length ? `<div class="notes">${notes.map(n => `<p>${esc(n)}</p>`).join('')}</div>` : ''}
      ${x.map || mc ? `<div class="acts">${x.map ? `<a class="btn sm" href="${mapsSearch(x.map)}" target="_blank" rel="noopener">${ic.map}地圖</a><a class="btn sm pri" href="${mapsDir(x.map)}" target="_blank" rel="noopener">${ic.nav}導航</a>` : ''}${mc}</div>` : ''}
    </div></div>`;
}

// 交通住宿自動帶進來的卡片（不能在這裡編輯，點了跳到交通住宿）
function evHTML(t, e) {
  return `<a class="it ev" href="#/trip/${esc(t.id)}/book/${esc(e.bid)}" aria-label="${esc(e.title)}，到交通住宿查看">
    <div class="t"><span class="num">${esc(e.start || '—')}</span>${e.end ? `<small class="num">${esc(e.end)}</small>` : ''}</div>
    <div class="it-card ev-card">
      <div class="row" style="align-items:center;gap:10px">${kindIcon(e.icon, e.go, 'sm')}
        <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px"><b style="font-size:14.5px">${esc(e.title)}</b>${e.sub ? `<span class="tiny muted ellip">${esc(e.sub)}</span>` : ''}</div>
        <span class="chip muted-chip">交通住宿</span></div>
    </div></a>`;
}

/* ───────── 底部彈出視窗 ───────── */
export function openSheet(html, onOpen) {
  closeSheet(true);
  const bg = document.createElement('div');
  bg.className = 'sheet-bg'; bg.id = 'sheet';
  bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(bg);
  document.body.style.overflow = 'hidden';
  // 點外面灰色區域不會關掉（避免填到一半誤觸）；按 ✕ 或 Esc 才關，有改過內容會先確認
  let dirty = false;
  bg.addEventListener('input', () => { dirty = true; });
  bg.addEventListener('change', () => { dirty = true; });
  const tryClose = () => { if (!dirty || confirm('還沒儲存，確定要關掉嗎？')) closeSheet(); };
  bg.addEventListener('click', e => { if (e.target.closest('[data-close]')) tryClose(); });
  bg.addEventListener('keydown', e => { if (e.key === 'Escape') tryClose(); });
  onOpen?.(bg.firstElementChild);
  bg.querySelector('input,textarea,select')?.focus({ preventScroll: true });
}
// 關閉時先播「往下滑走」動畫再拿掉；id 立刻拿掉，其他程式看 #sheet 就知道已經關了
export function closeSheet(now = false) {
  const bg = $('#sheet'); document.body.style.overflow = ''; if (!bg) return;
  bg.removeAttribute('id');
  if (now || matchMedia('(prefers-reduced-motion: reduce)').matches) { bg.remove(); return; }
  bg.classList.add('out');
  bg.addEventListener('animationend', () => bg.remove(), { once: true });
  setTimeout(() => bg.remove(), 400);
}

function editItem(ctx, t, x, day, japan) {
  const { S } = ctx;
  const isNew = !x;
  if (!x) {
    // 當天已經有行程：開始時間預設接在最後一筆之後
    const prev = (cache[t.id]?.items || []).filter(i => i.day === day && toMin(i.start) !== null).sort(sortIt).pop();
    x = { day, start: prev ? (prev.end || prev.start) : '', end: '', title: '', kind: 'spot', note: '', price: '', map: '', mapcode: '' };
  }
  const days = tripDays(t);
  const who = x.updatedBy ? (t.members?.[x.updatedBy]?.nickname || '已離開的成員') : '';
  const when = x.updatedAt?.toDate ? x.updatedAt.toDate() : null;
  openSheet(`<div class="sheet-h"><h3 class="title">${isNew ? '新增行程' : '編輯行程'}</h3><button class="iconbtn" data-close aria-label="關閉">✕</button></div>
    <label class="field"><span>行程項目</span><input class="input" id="fTitle" value="${esc(x.title)}" maxlength="200" placeholder="例如：美術館、拉麵、搭電車到市區"></label>
    <div class="grid2">
      <label class="field"><span>哪一天</span><select class="input" id="fDay">
        ${days.map(d => `<option value="${d.d}" ${x.day === d.d ? 'selected' : ''}>Day ${d.d}（${+d.date.slice(5, 7)}/${+d.date.slice(8)}）</option>`).join('')}
        <option value="0" ${x.day === 0 ? 'selected' : ''}>備案</option></select></label>
      <label class="field"><span>類型</span><select class="input" id="fKind">
        <optgroup label="停留">${Object.entries(KINDS).filter(([, v]) => v.group === 'stay').map(([k, v]) => `<option value="${k}" ${kindOf(x) === k ? 'selected' : ''}>${v.label}</option>`).join('')}</optgroup>
        <optgroup label="交通">${Object.entries(KINDS).filter(([, v]) => v.group === 'go').map(([k, v]) => `<option value="${k}" ${kindOf(x) === k ? 'selected' : ''}>${v.label}</option>`).join('')}</optgroup></select></label>
    </div>
    <div class="grid2">
      <div class="field"><span>開始</span><time-24 class="input t24" id="fStart" value="${esc(x.start)}" aria-label="開始"></time-24></div>
      <div class="field"><span>結束（選填）</span><time-24 class="input t24" id="fEnd" value="${esc(x.end)}" aria-label="結束"></time-24></div>
    </div>
    <div class="field"><label for="fDur" id="fDurLbl">${durLabel(kindOf(x))}</label>
      <div class="dur-row"><input class="input" type="number" inputmode="numeric" min="0" max="1440" step="5" id="fDur" value="${durOf(x) ?? ''}" placeholder="例如 60">
        <div class="dur-chips" role="group" aria-label="快速選擇分鐘">${[15, 30, 60, 90, 120].map(m => `<button type="button" class="btn sm" data-dur="${m}">${m}</button>`).join('')}</div></div>
    </div>
    <p class="tiny" id="fMins" style="margin:-4px 2px 0;min-height:1em"></p>
    <label class="field"><span>備註（一行一點）</span><textarea class="input" id="fNote" rows="3" maxlength="2000">${esc(x.note)}</textarea></label>
    <label class="field"><span>金額（參考，選填）</span><input class="input" id="fPrice" value="${esc(x.price)}" maxlength="40" placeholder="例如 ¥2,000／人"></label>
    <label class="field"><span>Google Maps 地點（店名或地址）</span><input class="input" id="fMap" value="${esc(x.map)}" maxlength="200" placeholder="店名、地址，或貼上 Google Maps 網址"></label>
    <div class="geo-st" id="fGeo" role="status" aria-live="polite" hidden></div>
    <a class="tiny" id="fMapTest" href="#" target="_blank" rel="noopener" style="margin-top:-4px">在 Google Maps 檢查這個地點 ›</a>
    ${japan || x.mapcode ? `<label class="field"><span>Mapcode（日本自駕導航用，選填）</span><input class="input" id="fMc" value="${esc(x.mapcode)}" maxlength="30" inputmode="numeric" placeholder="例如 553 075 797*77"></label>` : ''}
    ${!isNew && who ? `<p class="tiny faint" style="margin:0">最後修改：${esc(who)}${when ? `・${when.getMonth() + 1}/${when.getDate()} ${String(when.getHours()).padStart(2, '0')}:${String(when.getMinutes()).padStart(2, '0')}` : ''}</p>` : ''}
    <div class="sheet-acts">${isNew ? '' : '<button class="btn danger" id="fDel">刪除</button>'}<button class="btn pri" id="fSave">儲存</button></div>`, s => {
    const fS = $('#fStart', s), fE = $('#fEnd', s), fD = $('#fDur', s);
    const upd = () => {
      const a = toMin(fS.value), b = toMin(fE.value);
      const bad = b !== null && (a === null || b < a), mm = $('#fMins', s);
      mm.textContent = bad ? (a === null ? '有結束時間時，請先填開始時間' : '結束時間不能早於開始時間')
        : a !== null && b !== null && b > a ? `${fmtMin(a)} – ${fmtMin(b)}，共 ${b - a} 分鐘` : fD.value && a === null ? '填了開始時間，就會自動算出結束時間' : '';
      mm.style.color = bad ? 'var(--danger)' : 'var(--ink3)';
      $$('[data-dur]', s).forEach(c => c.setAttribute('aria-pressed', String(+c.dataset.dur === +fD.value)));
      const q = $('#fMap', s).value.trim();
      $('#fMapTest', s).href = q ? mapsSearch(q) : '#';
      $('#fMapTest', s).classList.toggle('hidden', !q);
    };
    // 開始＋分鐘 → 自動算結束；改結束 → 自動算分鐘
    const fromDur = () => {
      const a = toMin(fS.value), d = parseInt(fD.value, 10);
      if (a !== null && d >= 0) fE.value = fmtMin(Math.min(a + d, 23 * 60 + 59));
    };
    fS.addEventListener('input', () => { if (fD.value !== '') fromDur(); upd(); });
    fD.addEventListener('input', () => { if (fD.value === '') fE.value = ''; else fromDur(); upd(); });
    fE.addEventListener('input', () => { const a = toMin(fS.value), b = toMin(fE.value); fD.value = a !== null && b !== null && b >= a ? b - a : ''; upd(); });
    $$('[data-dur]', s).forEach(c => c.addEventListener('click', () => { fD.value = c.dataset.dur; fromDur(); upd(); }));
    $('#fKind', s).addEventListener('change', e => { $('#fDurLbl', s).textContent = durLabel(e.target.value); });
    $('#fMap', s).addEventListener('input', upd); upd();
    /* 地點座標：打完地點（停下來 1 秒或離開欄位）就去查，下面顯示找到哪裡；只是提示，不用另外按確認
       景點、美食、住宿、購物才查（交通類不畫在足跡地圖上） */
    const fMap = $('#fMap', s), fKind = $('#fKind', s), gEl = $('#fGeo', s);
    const gs = { q: x.geo ? x.geo.q : null, res: x.geo || null, p: null, err: false };
    const showGeo = () => {
      const q = fMap.value.trim();
      const on = q && isPinKind(fKind.value) && gs.q === q && (gs.p || gs.res || gs.err);
      gEl.hidden = !on;
      if (!on) return;
      const r = gs.res;
      gEl.className = 'geo-st ' + (gs.p ? 'wait' : gs.err ? 'err' : r.miss ? 'miss' : 'ok');
      gEl.innerHTML = `${ic.pin}<span>${gs.p ? '正在找這個地點…'
        : gs.err ? '現在連不上地點查詢，一樣可以存，之後會自動再找一次。'
        : r.miss ? '找不到這個地點。一樣可以存，只是不會出現在足跡地圖上；可以改成完整地址，或貼上 Google Maps 網址。'
        : `找到：${esc(r.name || '')} <a href="${osmLink(r)}" target="_blank" rel="noopener">在地圖上看</a>`}</span>`;
    };
    const findGeo = () => {
      const q = fMap.value.trim();
      if (!q || !isPinKind(fKind.value)) { showGeo(); return Promise.resolve(null); }
      if (gs.q === q && (gs.p || gs.res)) return gs.p || Promise.resolve(gs.res);
      Object.assign(gs, { q, res: null, err: false });
      const p = gs.p = lookup(q, tripCountries(t)).then(r => r, () => null).then(r => {
        if (gs.q === q) { gs.p = null; gs.res = r; gs.err = !r; showGeo(); }
        return r;
      });
      showGeo();
      return p;
    };
    let gT = 0;
    fMap.addEventListener('input', () => { clearTimeout(gT); showGeo(); gT = setTimeout(findGeo, 1000); });
    fMap.addEventListener('change', () => { clearTimeout(gT); findGeo(); });
    fKind.addEventListener('change', () => { showGeo(); findGeo(); });
    showGeo();
    $('#fSave', s).addEventListener('click', async e => {
      const btn = e.currentTarget;
      if (btn.disabled) return;
      const v = id => ($(id, s)?.value || '').trim();
      const title = v('#fTitle'); if (!title) { toast('請填寫行程項目'); return; }
      const sm = toMin(v('#fStart')), em = toMin(v('#fEnd'));
      if (em !== null && (sm === null || em < sm)) { toast(sm === null ? '有結束時間時，請先填開始時間' : '結束時間不能早於開始時間'); return; }
      const data = { day: +v('#fDay'), start: v('#fStart'), end: v('#fEnd'), title, kind: v('#fKind'), note: $('#fNote', s).value.replace(/\r/g, '').trim(),
        price: v('#fPrice'), map: v('#fMap'), mapcode: v('#fMc'), updatedBy: S.user.uid, updatedAt: serverTimestamp() };
      // 座標：還沒查完就等一下（最多 6 秒；沒網路就不等），查不到或連不上就先不存，足跡地圖會在背景補查
      if (data.map && isPinKind(data.kind) && !(gs.q === data.map && gs.res) && navigator.onLine) {
        btn.disabled = true; const old = btn.textContent; btn.textContent = '找地點中…';
        await Promise.race([findGeo(), new Promise(r => setTimeout(r, 6000))]);
        btn.disabled = false; btn.textContent = old;
        if (!document.body.contains(btn)) return; // 等的時候卡片被關掉了
      }
      const geo = data.map && isPinKind(data.kind) && gs.q === data.map && gs.res ? gs.res : null;
      if (geo) data.geo = geo; else if (!isNew && x.geo) data.geo = deleteField();
      // 不等伺服器回應：沒網路時先存在手機上，恢復連線後自動同步
      const p = isNew
        ? setDoc(doc(collection(S.db, 'trips', t.id, 'items')), { ...data, order: Date.now(), createdBy: S.user.uid, createdAt: serverTimestamp() })
        : updateDoc(doc(S.db, 'trips', t.id, 'items', x.id), data);
      p.catch(e => toast('儲存失敗：' + (e?.code || e?.message)));
      closeSheet(); localSet('day:' + t.id, String(data.day));
      toast(navigator.onLine ? '已儲存' : '已儲存，恢復連線後會自動同步');
      renderPlan(ctx, t);
    });
    $('#fDel', s)?.addEventListener('click', () => {
      if (!confirm(`刪除「${x.title}」？`)) return;
      deleteDoc(doc(S.db, 'trips', t.id, 'items', x.id)).catch(e => toast('刪除失敗：' + (e?.code || e?.message)));
      closeSheet(); toast('已刪除');
    });
  });
}
