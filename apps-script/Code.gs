/**
 * 金澤 2026 PWA 雲端同步（花費、購物清單）
 *
 * 設定：專案設定（齒輪）→ 指令碼屬性 → 新增
 *   TRIP_CODE = 你們自己取的旅行代碼（例：kanazawa-1217-xxxx）
 *
 * 部署：部署 → 新增部署作業 → 類型「網頁應用程式」
 *   執行身分：我　／　誰可以存取：所有人
 */

const KINDS = {
  expenses: { sheet: '花費', extra: ['日期', '類別', '品項', '日圓', '付款人', '分攤'],
              row: it => [it.date || '', it.cat || '', it.title || '', it.yen || '', it.payer || '', it.split || ''] },
  shop:     { sheet: '購物', extra: ['品名', '數量', '預算', '實付', '已買', '幫誰買'],
              row: it => [it.name || '', it.qty || '', it.budget || '', it.actual || '', it.done ? '✓' : '', it.for || ''] }
};
const BASE = ['id', 'owner', 'updated', 'deleted', 'json'];

function doGet() {
  return out({ ok: true, msg: '金澤 2026 同步服務運作中' });
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return out({ ok: false, error: '格式錯誤' }); }

  const code = PropertiesService.getScriptProperties().getProperty('TRIP_CODE');
  if (!code) return out({ ok: false, error: 'Apps Script 尚未設定 TRIP_CODE' });
  if (req.code !== code) return out({ ok: false, error: '旅行代碼錯誤' });

  if (req.action === 'ping') return out({ ok: true });
  if (req.action !== 'sync' || !KINDS[req.kind]) return out({ ok: false, error: '不支援的動作' });
  if (req.kind === 'shop' && !req.owner) return out({ ok: false, error: '缺少使用者' });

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
      const owner = req.kind === 'shop' ? req.owner : (it.payer || '');
      const row = [it.id, owner, Number(it.updated) || 0, it.deleted ? 1 : 0, JSON.stringify(it)]
        .concat(it.deleted ? k.extra.map(() => '') : k.row(it));
      const i = index[it.id];
      if (i === undefined) {
        appends.push(row); index[it.id] = -1;
      } else if (i > 0 && (Number(values[i][2]) || 0) < row[2]) {
        const keepOwner = req.kind === 'shop' ? values[i][1] : row[1];
        if (req.kind === 'shop' && keepOwner !== req.owner) return; // 不能改別人的購物清單
        sh.getRange(i + 1, 1, 1, row.length).setValues([row]);
        values[i] = row;
      }
    });
    if (appends.length) sh.getRange(sh.getLastRow() + 1, 1, appends.length, appends[0].length).setValues(appends);

    const items = sh.getDataRange().getValues().slice(1)
      .filter(r => r[0] && (req.kind !== 'shop' || r[1] === req.owner))
      .map(r => { try { return JSON.parse(r[4]); } catch (err) { return null; } })
      .filter(Boolean);
    return out({ ok: true, items: items, t: Date.now() });
  } finally {
    lock.releaseLock();
  }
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
