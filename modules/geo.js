// 地點座標：把行程的「Google Maps 地點」文字換成經緯度，足跡的世界地圖才畫得出點
// 用 OpenStreetMap 的免費查詢服務（Nominatim；找不到再試 Photon）。Nominatim 規定每秒最多查 1 次，所以全部排隊慢慢查
// 查到的結果存在行程的 geo 欄位：{ q: 查的時候的地點文字, lat, lng, name }；找不到是 { q, miss: true }

// 會畫在地圖上的類型（交通類不畫）
export const PIN_KINDS = ['spot', 'food', 'stay', 'shop'];
export const isPinKind = k => PIN_KINDS.includes(k || 'spot');

// 這筆行程需要（重新）查座標嗎：類型要畫點、有填地點、還沒查過或地點文字改過
export const needsGeo = x => isPinKind(x.kind) && !!(x.map || '').trim() && (!x.geo || x.geo.q !== x.map.trim());
// 已經查到座標的
export const hasGeo = x => isPinKind(x.kind) && x.geo && typeof x.geo.lat === 'number' && x.geo.q === (x.map || '').trim();

/* 直接寫座標或貼 Google Maps 網址：不用查，直接讀出經緯度
   例如「25.0330, 121.5654」、…/@34.6687,135.5013,17z、…?q=34.66,135.50、…!3d34.66!4d135.50 */
export function parseCoords(text) {
  const s = String(text || '');
  const ok = (a, b) => { const lat = +a, lng = +b; return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0) ? { lat, lng } : null; };
  let m = s.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/); if (m) return ok(m[1], m[2]);
  m = s.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/); if (m) return ok(m[1], m[2]);
  m = s.match(/[?&](?:q|query|ll|destination)=(-?\d+\.\d+)(?:,|%2C)\s*(-?\d+\.\d+)/i); if (m) return ok(m[1], m[2]);
  m = s.trim().match(/^(-?\d{1,2}\.\d+)\s*[,，\s]\s*(-?\d{1,3}\.\d+)$/); if (m) return ok(m[1], m[2]);
  return null;
}

// 排隊：兩次查詢之間至少隔 1.1 秒
let last = 0, chain = Promise.resolve();
const queue = fn => {
  const run = chain.then(async () => {
    const wait = last + 1100 - Date.now();
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    last = Date.now();
    return fn();
  });
  chain = run.catch(() => {}); // 這次失敗不影響後面排隊的
  return run;
};

// 地址太長：只留前面幾段（店名、街道、區、市）
const shortName = parts => parts.map(x => String(x || '').trim()).filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).slice(0, 4).join('，').slice(0, 300);

async function nominatim(q, ccs) {
  const u = new URL('https://nominatim.openstreetmap.org/search');
  u.search = new URLSearchParams({ format: 'jsonv2', limit: '1', q, 'accept-language': 'zh-TW,zh,ja,en' }).toString();
  if (ccs.length) u.searchParams.set('countrycodes', ccs.join(','));
  const r = await fetch(u, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error('nominatim ' + r.status);
  const j = await r.json();
  const h = j[0];
  return h ? { lat: +(+h.lat).toFixed(6), lng: +(+h.lon).toFixed(6), name: shortName(String(h.display_name || '').split(',')) } : null;
}
async function photon(q, ccs) {
  const u = new URL('https://photon.komoot.io/api/');
  u.search = new URLSearchParams({ q, limit: '5' }).toString();
  const r = await fetch(u);
  if (!r.ok) throw new Error('photon ' + r.status);
  const j = await r.json();
  const f = (j.features || []).find(f => !ccs.length || ccs.includes(String(f.properties?.countrycode || '').toLowerCase()));
  if (!f) return null;
  const p = f.properties || {}, [lng, lat] = f.geometry.coordinates;
  return { lat: +lat.toFixed(6), lng: +lng.toFixed(6), name: shortName([p.name, p.street && (p.street + (p.housenumber ? ' ' + p.housenumber : '')), p.district, p.city, p.state]) };
}

/* 查一個地點：回傳要存進 geo 的內容 { q, lat, lng, name } 或 { q, miss: true }
   ccs：旅程去的國家代碼（只在這些國家裡找，比較不會找錯）
   沒有網路、服務掛掉會丟出錯誤（這時不要存 miss，之後再查） */
const memo = new Map();
export function lookup(text, ccs = []) {
  const q = String(text || '').trim();
  if (!q) return Promise.resolve(null);
  const c = parseCoords(q);
  if (c) return Promise.resolve({ q, ...c, name: `${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}` });
  const cc = [...new Set(ccs.map(x => String(x || '').toLowerCase()).filter(x => /^[a-z]{2}$/.test(x)))];
  const key = q + '|' + cc.join(',');
  if (memo.has(key)) return memo.get(key);
  // 日本的地址常常查不到門牌（例如「道頓堀1-4-16」），就去掉門牌號碼再查一次，至少落在那條街附近
  const noNum = !/[\d０-９]/.test(q.slice(-6)) ? q : q.replace(/[\s\d０-９\-−－丁目番地号號之,，]+$/u, '').trim();
  const p = queue(() => nominatim(q, cc))
    .then(h => h || (noNum && noNum !== q && noNum.length >= 3 ? queue(() => nominatim(noNum, cc)) : null))
    .then(h => h || queue(() => photon(q, cc)))
    .then(h => (h ? { q, ...h } : { q, miss: true }))
    .catch(e => { memo.delete(key); throw e; });
  memo.set(key, p);
  return p;
}
// 旅程去的國家（「其他國家」沒有代碼，就不限制國家）
export const tripCountries = t => (t.places || []).some(p => p.country === 'OT') ? [] : (t.places || []).map(p => p.country);
// 在 OpenStreetMap 上看這個點
export const osmLink = g => `https://www.openstreetmap.org/?mlat=${g.lat}&mlon=${g.lng}#map=17/${g.lat}/${g.lng}`;
