// 世界地圖：去過的地區點亮（郵戳色），可以縮放、拖曳、點地區
// 地圖資料 img/map/world.json 已經事先投影成 SVG 路徑（Natural Earth 投影，太平洋在中間），這裡只負責畫和操作
import { $, esc, ic, toast } from './ui.js';
import { norm, hasRegions } from './regions.js';

const SVGNS = 'http://www.w3.org/2000/svg';
// 全螢幕按鈕：四個角往外（進入）、往內（離開）
const fsSvg = d => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const FS_IN = fsSvg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>');
const FS_OUT = fsSvg('<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>');
let MAP = null, loading = null;
export function loadMap() {
  if (MAP) return Promise.resolve(MAP);
  return loading || (loading = fetch('img/map/world.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(j => {
    j.byId = new Map(j.r.map(x => [x.id, x]));
    j.byName = new Map(j.r.filter(x => x.n).map(x => [norm(x.n), x.id]));
    // 每個國家的範圍（台灣、日本是把縣市合起來；用每塊的「主要那一塊」，海外領土不算進去）
    j.cbox = new Map();
    j.r.forEach(x => { const cc = x.id.slice(0, 2), m = x.m, o = j.cbox.get(cc); j.cbox.set(cc, o ? [Math.min(o[0], m[0]), Math.min(o[1], m[1]), Math.max(o[2], m[2]), Math.max(o[3], m[3])] : m.slice()); });
    MAP = j; return j;
  }).catch(e => { loading = null; throw e; }));
}
// 「其他國家」用國家名稱找代碼（例如「秘魯」→ PE）
export const countryByName = name => (MAP && name) ? MAP.byName.get(norm(name)) || null : null;
export const mapRegion = id => MAP?.byId.get(id) || null;
export const countryName = cc => { const r = MAP?.byId.get(cc); return r?.n || cc; };

// 上一次看的位置：資料更新重畫時不要跳回全世界
let lastView = null;
// 目前位置（只放在這次開著的 app 裡，不存、不上傳）
let myPos = null;

/* 經緯度 → 地圖座標：跟 world.json 產生時用的投影一樣（Natural Earth、中心經度 150°）
   K、TX、TY 是產生地圖時算出來的比例和位移，重新產生 world.json 的話要一起更新 */
const PROJ = { lon0: 150, k: 189.82429679035957, tx: 495.86584459712054, ty: 261.62892753904254 };
export function project(lon, lat) {
  const r = Math.PI / 180, x0 = (((lon - PROJ.lon0 + 540) % 360) - 180) * r, y0 = lat * r;
  const p2 = y0 * y0, p4 = p2 * p2;
  const x = x0 * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4)));
  const y = y0 * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)));
  return [PROJ.tx + PROJ.k * x, PROJ.ty - PROJ.k * y];
}

/* 把地圖放進 host
   lit：Map(地區代碼 → 去過幾趟)
   onRegion(id)：點到點亮的地區
   onPin(pin)：點到行程地點（地點用 setPins 放上去：[{ lat, lng, svg, title, sub }]）
   onCluster(pins)：點到放到最大還分不開的數字圈（地點太近或根本同一個位置）
   label(id)：灰色地區提示用的名稱 */
export function mountWorldMap(host, { lit, onRegion, onPin, onCluster, label }) {
  const M = MAP;
  host.innerHTML = `<div class="wm">
    <div class="wm-view" role="application" aria-label="世界地圖，可以兩指縮放、拖曳，點一下看去過的旅程">
      <svg class="wm-svg" aria-hidden="true"><g class="wm-g"></g></svg>
      <button type="button" class="iconbtn wm-fs" aria-label="全螢幕看地圖" aria-pressed="false">${FS_IN}</button>
      <div class="wm-tip" hidden></div>
      <div class="wm-zoom"><button type="button" class="iconbtn wm-loc" aria-label="我現在在哪裡"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/></svg></button><button type="button" class="iconbtn" data-z="2" aria-label="放大">${ic.plus}</button><button type="button" class="iconbtn" data-z="0.5" aria-label="縮小"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 12h14"/></svg></button></div>
    </div>
    <p class="wm-src tiny faint">${esc(M.src)}</p>
  </div>`;
  const view = $('.wm-view', host), svg = $('.wm-svg', host), g = $('.wm-g', host);
  // 畫地區：一般地區一條路徑；台灣、日本的縣市邊界另外控制粗細
  const frag = document.createDocumentFragment();
  const small = []; // 很小的地區（離島、小國）：加看不見的感應圓圈，去過的再加小圓點
  M.r.forEach(r => {
    const p = document.createElementNS(SVGNS, 'path');
    p.setAttribute('d', r.d);
    p.dataset.id = r.id;
    const n = lit.get(r.id) || 0;
    p.setAttribute('class', 'wm-r' + (r.id.length > 2 ? ' fine' : '') + (n ? (n > 1 ? ' lit lit2' : ' lit') : ''));
    frag.appendChild(p);
    const size = Math.max(r.b[2] - r.b[0], r.b[3] - r.b[1]);
    if (size < 3 || n) small.push({ r, n, size });
  });
  g.appendChild(frag);
  const dots = document.createElementNS(SVGNS, 'g'), hits = document.createElementNS(SVGNS, 'g');
  dots.setAttribute('class', 'wm-dots'); hits.setAttribute('class', 'wm-hits');
  small.forEach(s => {
    const mk = cls => { const c = document.createElementNS(SVGNS, 'circle'); c.setAttribute('cx', s.r.c[0]); c.setAttribute('cy', s.r.c[1]); c.setAttribute('class', cls); c.dataset.id = s.r.id; return c; };
    if (s.n) { s.dot = mk('wm-dot' + (s.n > 1 ? ' lit2' : '')); dots.appendChild(s.dot); }
    if (s.size < 3) { s.hit = mk('wm-hit'); hits.appendChild(s.hit); }
  });
  // 目前位置：藍色圓點＋外圈（大小固定，不跟著放大）
  const me = document.createElementNS(SVGNS, 'g');
  me.setAttribute('class', 'wm-me');
  me.innerHTML = '<circle class="wm-me-halo" r="13"/><circle class="wm-me-dot" r="6"/>';
  me.style.display = 'none';
  // 行程地點：放大到城市的程度才出現；太靠近的合成一個數字圈
  const pinG = document.createElementNS(SVGNS, 'g');
  pinG.setAttribute('class', 'wm-pins');
  g.append(dots, hits, pinG, me);
  let pins = [], groups = [], clusterK = 0, hov = null;
  const PIN_Z = 10, PIN_R = 24;
  const tip = $('.wm-tip', host), locBtn = $('.wm-loc', host);

  // ── 視角：k＝放大倍率（地圖單位→畫面 px），tx、ty＝平移 ──
  let cw = 0, ch = 0, k0 = 1, k = 1, tx = 0, ty = 0, anim = 0;
  const kMax = () => k0 * 640; // 地圖資料不算很細，再大海岸線會變得很粗糙
  const clamp = () => {
    k = Math.min(kMax(), Math.max(k0, k));
    const mw = M.w * k, mh = M.h * k;
    tx = mw <= cw ? (cw - mw) / 2 : Math.min(0, Math.max(cw - mw, tx));
    ty = mh <= ch ? (ch - mh) / 2 : Math.min(0, Math.max(ch - mh, ty));
  };
  const apply = () => {
    clamp();
    g.setAttribute('transform', `translate(${tx.toFixed(2)},${ty.toFixed(2)}) scale(${k.toFixed(5)})`);
    const z = k / k0;
    // 全世界時台灣、日本的縣市邊界幾乎看不到，放大才慢慢出現
    svg.style.setProperty('--fsw', Math.min(0.8, Math.max(0, (z - 2) / 10)).toFixed(2) + 'px');
    small.forEach(s => {
      const px = s.size * k;
      if (s.dot) { s.dot.setAttribute('r', (3.2 / k).toFixed(5)); s.dot.style.display = px < 9 ? '' : 'none'; }
      if (s.hit) { s.hit.setAttribute('r', (13 / k).toFixed(5)); s.hit.style.display = z >= 6 && px < 22 ? '' : 'none'; }
    });
    // 地點：放大倍率差超過 20% 才重新分群，其他時候只調大小
    pinG.style.display = z >= PIN_Z && pins.length ? '' : 'none';
    if (z >= PIN_Z && pins.length) {
      if (!clusterK || Math.abs(Math.log(k / clusterK)) > 0.18) cluster();
      const sc = `scale(${(1 / k).toFixed(5)})`;
      groups.forEach(gr => gr.el.setAttribute('transform', `translate(${gr.x},${gr.y}) ${sc}`));
    }
    if (myPos) { const [x, y] = project(myPos.lon, myPos.lat); me.style.display = ''; me.setAttribute('transform', `translate(${x},${y}) scale(${(1 / k).toFixed(5)})`); }
    lastView = { z, cx: (cw / 2 - tx) / k, cy: (ch / 2 - ty) / k };
  };
  function cluster() {
    clusterK = k;
    if (hov && hov.includes(':')) { hov = null; tip.hidden = true; } // 重新分群後，舊的提示可能已經不對

    const r = PIN_R / k, left = pins.map((p, i) => i);
    groups = [];
    while (left.length) {
      const i = left.shift(), a = pins[i], mem = [i];
      for (let j = left.length - 1; j >= 0; j--) { const b = pins[left[j]]; if (Math.abs(a.x - b.x) < r && Math.abs(a.y - b.y) < r) mem.push(left.splice(j, 1)[0]); }
      groups.push({ mem, x: mem.reduce((s, m) => s + pins[m].x, 0) / mem.length, y: mem.reduce((s, m) => s + pins[m].y, 0) / mem.length });
    }
    pinG.innerHTML = groups.map((gr, gi) => gr.mem.length > 1
      ? `<g class="wm-pin cl" data-cl="${gi}"><circle r="13"/><text dy="4.5">${gr.mem.length}</text></g>`
      : `<g class="wm-pin" data-pin="${gr.mem[0]}"><circle r="13"/><svg x="-8.5" y="-8.5" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${pins[gr.mem[0]].svg}</svg></g>`).join('');
    [...pinG.children].forEach((el, gi) => { groups[gi].el = el; });
  }
  // 這個數字圈放到最大還分不分得開（太近或同一個位置就分不開）
  const stuck = gr => {
    const xs = gr.mem.map(m => pins[m].x), ys = gr.mem.map(m => pins[m].y);
    return k * 1.5 >= kMax() || Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * kMax() < PIN_R * 1.5;
  };
  const setPins = list => {
    pins = list.map(p => { const [x, y] = project(p.lng, p.lat); return { ...p, x, y }; });
    clusterK = 0; apply();
  };
  const zoomAt = (f, px, py) => { const nk = Math.min(kMax(), Math.max(k0, k * f)); tx = px - (px - tx) * nk / k; ty = py - (py - ty) * nk / k; k = nk; };
  const center = (z, cx, cy) => { k = k0 * z; tx = cw / 2 - cx * k; ty = ch / 2 - cy * k; };
  // 動畫移到某個視角
  const animateTo = (z1, cx1, cy1, ms = 480) => {
    cancelAnimationFrame(anim);
    const z0 = k / k0, cx0 = (cw / 2 - tx) / k, cy0 = (ch / 2 - ty) / k;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { center(z1, cx1, cy1); apply(); return; }
    const t0 = performance.now();
    const step = now => {
      const t = Math.min(1, (now - t0) / ms), e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      center(z0 * Math.pow(z1 / z0, e), cx0 + (cx1 - cx0) * e, cy0 + (cy1 - cy0) * e); apply();
      if (t < 1) anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  };
  const flyBox = b => {
    const pad = 28, bw = Math.max(b[2] - b[0], 0.3), bh = Math.max(b[3] - b[1], 0.3);
    const z = Math.min(kMax(), Math.min((cw - pad * 2) / bw, (ch - pad * 2) / bh)) / k0;
    animateTo(Math.max(1, z), (b[0] + b[2]) / 2, (b[1] + b[3]) / 2);
  };
  const flyTo = key => key === 'world' ? animateTo(1, M.w / 2, M.h / 2) : M.cbox.has(key) && flyBox(M.cbox.get(key));
  const resize = () => {
    const r = view.getBoundingClientRect();
    if (!r.width) return;
    const keep = cw ? { z: k / k0, cx: (cw / 2 - tx) / k, cy: (ch / 2 - ty) / k } : lastView;
    cw = r.width; ch = r.height; k0 = cw / M.w;
    svg.setAttribute('viewBox', `0 0 ${cw} ${ch}`);
    if (keep) center(keep.z, keep.cx, keep.cy); else center(1, M.w / 2, M.h / 2);
    apply();
  };
  const ro = new ResizeObserver(resize); ro.observe(view);
  resize();

  // ── 手勢：一指拖曳、兩指縮放、點一下；滑鼠滾輪縮放、雙擊放大 ──
  const pts = new Map();
  let base = null, tap = null;
  const local = e => { const r = view.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const snap = () => {
    const ps = [...pts.values()];
    const c = ps.length > 1 ? [(ps[0][0] + ps[1][0]) / 2, (ps[0][1] + ps[1][1]) / 2] : ps[0];
    const d = ps.length > 1 ? Math.hypot(ps[0][0] - ps[1][0], ps[0][1] - ps[1][1]) : 0;
    base = { k, tx, ty, c, d };
  };
  view.addEventListener('pointerdown', e => {
    if (e.target.closest('.wm-zoom,.wm-fs') || (e.pointerType === 'mouse' && e.button !== 0)) return;
    cancelAnimationFrame(anim);
    view.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, local(e));
    tap = pts.size === 1 ? { el: e.target.closest?.('[data-pin],[data-cl],[data-id]') || null, at: local(e), t: Date.now() } : null;
    snap();
  });
  // 滑鼠移到去過的地區：顏色變亮，旁邊顯示名稱和去過幾次
  const hover = id => {
    if (hov === id) return;
    hov && g.querySelector(`path[data-id="${hov}"]`)?.classList.remove('hov');
    hov = id;
    if (!id) { tip.hidden = true; return; }
    if (id.startsWith('pin:')) { const p = pins[+id.slice(4)]; tip.innerHTML = `<b>${esc(p.title)}</b><span>${esc(p.sub || '')}</span>`; tip.hidden = false; return; }
    if (id.startsWith('cl:')) { const gr = groups[+id.slice(3)]; tip.innerHTML = `<b>${gr.mem.length} 個地點</b><span>${stuck(gr) ? '點一下看是哪些' : '點一下放大'}</span>`; tip.hidden = false; return; }
    g.querySelector(`path[data-id="${id}"]`)?.classList.add('hov');
    tip.innerHTML = `<b>${esc(label ? label(id) : (M.byId.get(id)?.n || id))}</b><span>去過 ${lit.get(id)} 次</span>`;
    tip.hidden = false;
  };
  view.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse' && !pts.size) {
      const el = e.target.closest?.('[data-pin],[data-cl],[data-id]');
      const id = !el ? null : el.dataset.pin != null ? 'pin:' + el.dataset.pin : el.dataset.cl != null ? 'cl:' + el.dataset.cl : el.dataset.id;
      hover(id && (id.includes(':') || lit.get(id)) ? id : null);
      if (hov) { const [x, y] = local(e); tip.style.transform = `translate(${Math.min(x + 14, cw - tip.offsetWidth - 6)}px,${Math.max(6, y - tip.offsetHeight - 10)}px)`; }
    }
    if (!pts.has(e.pointerId)) return;
    if (hov) hover(null);
    pts.set(e.pointerId, local(e));
    const ps = [...pts.values()];
    if (tap && Math.hypot(ps[0][0] - tap.at[0], ps[0][1] - tap.at[1]) > 6) tap = null;
    if (ps.length === 1) { tx = base.tx + ps[0][0] - base.c[0]; ty = base.ty + ps[0][1] - base.c[1]; k = base.k; }
    else {
      const c = [(ps[0][0] + ps[1][0]) / 2, (ps[0][1] + ps[1][1]) / 2], d = Math.hypot(ps[0][0] - ps[1][0], ps[0][1] - ps[1][1]);
      const nk = Math.min(kMax(), Math.max(k0, base.k * (base.d ? d / base.d : 1)));
      // 兩指中間那一點保持在手指下面
      tx = c[0] - (base.c[0] - base.tx) * nk / base.k; ty = c[1] - (base.c[1] - base.ty) * nk / base.k; k = nk;
    }
    apply();
  });
  const up = e => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pts.size) { snap(); tap = null; return; }
    if (tap && e.type === 'pointerup' && Date.now() - tap.t < 500) {
      // 手機上手指放開後，瀏覽器還會補一個 click：那時資訊卡已經打開，click 會落在卡片外面（或卡片的按鈕上）把它關掉
      // 所以把緊接著的那一個 click 吃掉
      const eat = ev => { ev.stopPropagation(); ev.preventDefault(); };
      window.addEventListener('click', eat, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', eat, { capture: true }), 600);
      onTap(tap.el);
    }
    tap = null;
  };
  view.addEventListener('pointerup', up);
  view.addEventListener('pointercancel', up);
  view.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hover(null); });
  view.addEventListener('wheel', e => { e.preventDefault(); cancelAnimationFrame(anim); const [x, y] = local(e); zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025)), x, y); apply(); }, { passive: false });
  view.addEventListener('dblclick', e => { if (e.target.closest('.wm-zoom,.wm-fs')) return; const [x, y] = local(e); const cx = (x - tx) / k, cy = (y - ty) / k; animateTo(Math.min(kMax() / k0, k / k0 * 2.5), cx, cy, 320); });
  host.querySelectorAll('[data-z]').forEach(b => b.addEventListener('click', () => animateTo(Math.min(kMax() / k0, Math.max(1, k / k0 * +b.dataset.z)), (cw / 2 - tx) / k, (ch / 2 - ty) / k, 280)));
  // 定位：按了才問瀏覽器要位置；之前已經允許過的話，一打開就把點放上去（不移動地圖）
  const showMe = (pos, fly) => {
    myPos = { lon: pos.coords.longitude, lat: pos.coords.latitude };
    apply();
    if (fly) { const [x, y] = project(myPos.lon, myPos.lat); animateTo(Math.max(k / k0, 70), x, y); }
  };
  locBtn.addEventListener('click', () => {
    if (!navigator.geolocation) { toast('這台裝置沒辦法定位'); return; }
    const had = !!myPos; // 已經知道位置：先飛過去，再更新一次位置
    if (had) { const [x, y] = project(myPos.lon, myPos.lat); animateTo(Math.max(k / k0, 70), x, y); }
    locBtn.classList.add('busy');
    navigator.geolocation.getCurrentPosition(p => { locBtn.classList.remove('busy'); if (host.isConnected) showMe(p, !had); },
      err => { locBtn.classList.remove('busy'); toast(err.code === 1 ? '請在瀏覽器允許使用位置' : '暫時找不到位置，等一下再試試'); },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
  });
  if (myPos) apply();
  else navigator.permissions?.query({ name: 'geolocation' }).then(st => {
    if (st.state === 'granted') navigator.geolocation.getCurrentPosition(p => host.isConnected && showMe(p, false), () => {}, { maximumAge: 300000, timeout: 10000 });
  }).catch(() => {});

  // ── 全螢幕：把地圖搬到整個畫面上（手機上看得比較清楚）。手機的「返回」也是離開全螢幕 ──
  const wmEl = $('.wm', host), fsBtn = $('.wm-fs', host);
  let full = false, ph = null, fsHist = false;
  const onPop = () => setFull(false, true);
  const onHash = () => setFull(false, true); // 換頁（例如打開那天的行程）：直接離開，不要再按一次返回
  const onKey = e => { if (e.key === 'Escape' && !document.querySelector('#sheet, .dlg-bg')) setFull(false); };
  function setFull(on, viaNav = false) {
    if (on === full) return;
    full = on;
    if (on) {
      ph = document.createComment('wm');
      wmEl.before(ph); document.body.appendChild(wmEl);
      wmEl.classList.add('wm-full'); document.documentElement.classList.add('wm-lock');
      history.pushState({ wmFull: 1 }, ''); fsHist = true;
      addEventListener('popstate', onPop); addEventListener('hashchange', onHash); addEventListener('keydown', onKey);
    } else {
      removeEventListener('popstate', onPop); removeEventListener('hashchange', onHash); removeEventListener('keydown', onKey);
      wmEl.classList.remove('wm-full'); document.documentElement.classList.remove('wm-lock');
      if (ph?.isConnected) ph.replaceWith(wmEl); else wmEl.remove(); // 頁面已經重畫過：舊的地圖直接拿掉
      ph = null;
      if (fsHist && !viaNav) history.back(); // 用按鈕離開：把進入時多加的那一頁拿掉
      fsHist = false;
    }
    fsBtn.innerHTML = on ? FS_OUT : FS_IN;
    fsBtn.setAttribute('aria-label', on ? '離開全螢幕' : '全螢幕看地圖');
    fsBtn.setAttribute('aria-pressed', on);
  }
  fsBtn.addEventListener('click', () => setFull(!full));

  let sel = null;
  const select = id => { sel?.classList.remove('sel'); sel = id ? g.querySelector(`path[data-id="${id}"]`) : null; if (sel) { sel.classList.add('sel'); g.insertBefore(sel, dots); } };
  function onTap(el) {
    if (el?.dataset.pin != null) { select(null); onPin?.(pins[+el.dataset.pin]); return; }
    if (el?.dataset.cl != null) { // 數字圈：放大到分得開為止
      const gr = groups[+el.dataset.cl], xs = gr.mem.map(m => pins[m].x), ys = gr.mem.map(m => pins[m].y);
      const b = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
      // 放到最大也分不開（太近或同一個位置）：直接列出裡面的地點讓人選
      if (stuck(gr)) {
        const list = gr.mem.map(m => pins[m]);
        onCluster ? onCluster(list) : onPin?.(list[0]); return;
      }
      if (Math.max(b[2] - b[0], b[3] - b[1]) * k * 3 < PIN_R * 2) animateTo(Math.min(kMax() / k0, k / k0 * 3), gr.x, gr.y, 380);
      else flyBox(b);
      return;
    }
    const id = el?.dataset.id;
    if (!id) { select(null); return; }
    const r = M.byId.get(id), cc = id.slice(0, 2);
    // 台灣、日本在畫面上還很小的時候，點一下先放大到那個國家
    if (hasRegions(cc)) { const b = M.cbox.get(cc); if (Math.max(b[2] - b[0], b[3] - b[1]) * k < 110) { flyTo(cc); return; } }
    if (!lit.get(id)) { select(null); toast(`還沒去過 ${label ? label(id) : (r?.n || id)}`); return; }
    select(id);
    onRegion?.(id);
  }
  return { flyTo, select, setPins, destroy: () => { ro.disconnect(); cancelAnimationFrame(anim); } };
}
