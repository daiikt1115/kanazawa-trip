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
  return { ok: true, url: u };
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
