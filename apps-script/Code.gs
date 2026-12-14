/**
 * 金澤 2026 PWA 雲端同步（花費、購物清單、行程資料，每人各自一份）
 *
 * 設定：專案設定（齒輪）→ 指令碼屬性 → 新增
 *   TRIP_CODE = 你們自己取的旅行代碼（例：kanazawa-1217-xxxx）
 *
 * 部署：部署 → 新增部署作業 → 類型「網頁應用程式」
 *   執行身分：我　／　誰可以存取：所有人
 */

const KINDS = {
  expenses: { sheet: '花費', extra: ['日期', '類別', '品項', '日圓'],
              row: it => [it.date || '', it.cat || '', it.title || '', it.yen || ''] },
  shop:     { sheet: '購物', extra: ['品名', '數量', '預算', '實付', '已買', '幫誰買'],
              row: it => [it.name || '', it.qty || '', it.budget || '', it.actual || '', it.done ? '✓' : '', it.for || ''] },
  state:    { sheet: '行程資料', extra: ['項目'],
              row: it => [String(it.id || '').split(':')[1] || ''] }
};
const BASE = ['id', 'owner', 'updated', 'deleted', 'json'];  // owner：a = 凱婷、b = 詩婷

function doGet(e) {
  const id = e && e.parameter && e.parameter.v;
  if (id) {
    const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('分享');
    if (!sh) return out({ ok: false, error: '找不到這個分享' });
    const rows = sh.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) if (rows[i][0] === id) return out({ ok: true, data: JSON.parse(rows[i][2]) });
    return out({ ok: false, error: '找不到這個分享，可能已經失效' });
  }
  return out({ ok: true, msg: '金澤 2026 同步服務運作中' });
}

// 唯讀分享：存一份行程快照，回傳短代號
function publish(req) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('分享');
  if (!sh) { sh = ss.insertSheet('分享'); sh.getRange(1, 1, 1, 3).setValues([['id', 'updated', 'json']]); }
  const rows = sh.getDataRange().getValues();
  if (req.action === 'unpublish') {
    for (let i = rows.length - 1; i >= 1; i--) if (rows[i][0] === req.id) sh.deleteRow(i + 1);
    return { ok: true };
  }
  const json = JSON.stringify(req.data || {});
  if (json.length > 45000) return { ok: false, error: '行程太長，無法分享' };
  if (req.id) {
    for (let i = 1; i < rows.length; i++) if (rows[i][0] === req.id) { sh.getRange(i + 1, 2, 1, 2).setValues([[new Date(), json]]); return { ok: true, id: req.id }; }
  }
  const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
  let id = '';
  for (let i = 0; i < 8; i++) id += chars[Math.floor(Math.random() * chars.length)];
  sh.appendRow([id, new Date(), json]);
  return { ok: true, id: id };
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return out({ ok: false, error: '格式錯誤' }); }

  const code = PropertiesService.getScriptProperties().getProperty('TRIP_CODE');
  if (!code) return out({ ok: false, error: 'Apps Script 尚未設定 TRIP_CODE' });
  if (req.code !== code) return out({ ok: false, error: '旅行代碼錯誤' });

  if (req.action === 'ping') return out({ ok: true });
  if (req.action === 'resolve') return out(resolveUrl(req.url));
  if (req.action === 'publish' || req.action === 'unpublish') return out(publish(req));
  if (req.action !== 'sync' || !KINDS[req.kind]) return out({ ok: false, error: '不支援的動作' });
  if (!req.owner) return out({ ok: false, error: '缺少使用者' });

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const k = KINDS[req.kind];
    const sh = getSheet(k);
    const values = sh.getDataRange().getValues();
    const index = {};
    for (let i = 1; i < values.length; i++) index[values[i][0]] = i;

    const appends = [];
    (req.items || []).forEach(it => {
      if (!it || !it.id) return;
      const owner = req.owner;
      const row = [it.id, owner, Number(it.updated) || 0, it.deleted ? 1 : 0, JSON.stringify(it)]
        .concat(it.deleted ? k.extra.map(() => '') : k.row(it));
      const i = index[it.id];
      if (i === undefined) {
        appends.push(row); index[it.id] = -1;
      } else if (i > 0 && (Number(values[i][2]) || 0) < row[2]) {
        if (values[i][1] !== req.owner) return; // 不能改別人的資料
        sh.getRange(i + 1, 1, 1, row.length).setValues([row]);
        values[i] = row;
      }
    });
    if (appends.length) sh.getRange(sh.getLastRow() + 1, 1, appends.length, appends[0].length).setValues(appends);

    const items = sh.getDataRange().getValues().slice(1)
      .filter(r => r[0] && r[1] === req.owner)
      .map(r => { try { return JSON.parse(r[4]); } catch (err) { return null; } })
      .filter(Boolean);
    return out({ ok: true, items: items, t: Date.now() });
  } finally {
    lock.releaseLock();
  }
}

// 把 Google 地圖短網址展開成完整網址（裡面有名稱和座標）
function resolveUrl(url) {
  if (!/^https:\/\/(maps\.app\.goo\.gl|goo\.gl|(www\.)?google\.[a-z.]+)\//.test(url || '')) return { ok: false, error: '不是 Google 地圖連結' };
  let u = url;
  for (let i = 0; i < 6; i++) {
    const res = UrlFetchApp.fetch(u, { followRedirects: false, muteHttpExceptions: true });
    const code = res.getResponseCode();
    const h = res.getAllHeaders();
    const loc = h['Location'] || h['location'];
    if (code >= 300 && code < 400 && loc) {
      u = loc;
      const c = u.match(/consent\.google\.[^/]+\/.*[?&]continue=([^&]+)/);
      if (c) u = decodeURIComponent(c[1]);
      if (/\/maps\/(place|search)\/|[?&]q=|@-?\d+\.\d+,-?\d+\.\d+/.test(u)) break;
      continue;
    }
    break;
  }
  // 分享店家的短網址常常只有店名沒有座標：再讀一次 Google 地圖頁面，把座標接在網址後面（App 會讀 @緯度,經度）
  if (!/!3d-?\d+\.\d+!4d-?\d+\.\d+|@-?\d+\.\d+,-?\d+\.\d+/.test(u) && /^https:\/\/(www\.|maps\.)?google\.[a-z.]+\//.test(u)) {
    try {
      const page = UrlFetchApp.fetch(u, {
        followRedirects: true, muteHttpExceptions: true,
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', 'Accept-Language': 'ja,zh-TW;q=0.8,en;q=0.6' }
      });
      const ll = llFromHtml(page.getContentText());
      if (ll) u += (u.indexOf('#') < 0 ? '#' : '') + '@' + ll[0] + ',' + ll[1];
    } catch (e) {}
  }
  // 頁面也讀不到：用網址裡的地址（優先）或店名，請 Google 內建的地圖查詢座標
  if (!/!3d-?\d+\.\d+!4d-?\d+\.\d+|@-?\d+\.\d+,-?\d+\.\d+/.test(u)) {
    const ll = geocodeFromUrl(u);
    if (ll) u += (u.indexOf('#') < 0 ? '#' : '') + '@' + ll[0] + ',' + ll[1];
  }
  return { ok: true, url: u };
}

// 網址裡的「店名, 〒郵遞區號 地址」拆成 [店名, 地址]
function nameAddrFromUrl(u) {
  let seg = '';
  const m = u.match(/\/maps\/(?:place|search)\/([^/@?#]+)/) || u.match(/[?&]q=([^&#]+)/);
  if (!m) return null;
  try { seg = decodeURIComponent(m[1].replace(/\+/g, ' ')).trim(); } catch (e) { return null; }
  if (!seg || /^-?\d+\.\d+\s*,\s*-?\d+\.\d+$/.test(seg)) return null;
  const i = seg.search(/[,，]/);
  if (i < 0) return [seg, ''];
  const rest = seg.slice(i + 1).replace(/^\s*日本[、,，]?\s*/, '').replace(/〒?\s*\d{3}-?\d{4}\s*/, '').trim();
  return /[都道府県市区町村]|丁目|\d/.test(rest) ? [seg.slice(0, i).trim(), rest] : [seg, ''];
}

function geocodeFromUrl(u) {
  const na = nameAddrFromUrl(u);
  if (!na) return null;
  const tries = [];
  if (na[1]) tries.push(na[1]);
  if (na[0]) tries.push(na[0] + ' 金沢');
  const ok = (la, lo) => la > 20 && la < 46 && lo > 122 && lo < 154;
  for (let i = 0; i < tries.length; i++) {
    try {
      const r = Maps.newGeocoder().setRegion('jp').setLanguage('ja').geocode(tries[i]);
      if (r && r.status === 'OK' && r.results && r.results.length) {
        const loc = r.results[0].geometry.location;
        if (ok(loc.lat, loc.lng)) return [+loc.lat.toFixed(6), +loc.lng.toFixed(6)];
      }
    } catch (e) {}
  }
  return null;
}

// 從 Google 地圖頁面的 HTML 找座標，只接受日本附近的值
function llFromHtml(html) {
  if (!html) return null;
  const ok = (la, lo) => la > 20 && la < 46 && lo > 122 && lo < 154;
  const pats = [
    /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,                         // 店家資料
    /center=(-?\d+\.\d+)(?:%2C|,)(-?\d+\.\d+)/,                // 預覽圖 meta
    /\/@(-?\d+\.\d+),(-?\d+\.\d+),\d+(?:\.\d+)?z/,             // 正式網址
    /\[null,null,(-?\d+\.\d+),(-?\d+\.\d+)\]/                  // 頁面資料裡的座標
  ];
  for (let i = 0; i < pats.length; i++) {
    const m = html.match(pats[i]);
    if (m && ok(+m[1], +m[2])) return [(+m[1]).toFixed(6) * 1, (+m[2]).toFixed(6) * 1];
  }
  // 初始畫面中心：[[[縮放,經度,緯度]
  const v = html.match(/APP_INITIALIZATION_STATE=\[\[\[(-?\d+\.?\d*),(-?\d+\.\d+),(-?\d+\.\d+)\]/);
  if (v && ok(+v[3], +v[2])) return [(+v[3]).toFixed(6) * 1, (+v[2]).toFixed(6) * 1];
  return null;
}

function getSheet(k) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(k.sheet);
  if (!sh) {
    sh = ss.insertSheet(k.sheet);
    const header = BASE.concat(k.extra);
    sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.hideColumns(1, 5); // 系統欄位藏起來，只看後面的可讀欄位
  }
  return sh;
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
