// ===== 金澤 2026 PWA =====
'use strict';

// ---------- 工具 ----------
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const LS = {
  get(k, d) { try { const v = localStorage.getItem('kz_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('kz_' + k, JSON.stringify(v)); } catch (e) { toast('儲存失敗：瀏覽器空間不足或被封鎖'); } }
};
const WD = ['日', '一', '二', '三', '四', '五', '六'];
const parseDate = s => new Date(s + 'T00:00:00');
const md = s => { const d = parseDate(s); return `${d.getMonth() + 1}/${d.getDate()}`; };
const wd = s => WD[parseDate(s).getDay()];
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const yen = n => '¥' + Math.round(n).toLocaleString('en-US');
const twd = n => 'NT$' + Math.round(n).toLocaleString('en-US');
const mapUrl = q => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2200);
}

// ---------- 狀態 ----------
function seedPlan() {
  const add = it => ({ id: uid(), who: 'both', ...it });
  return {
    version: TRIP.version,
    days: TRIP.days.map(d => ({ date: d.date, title: d.title, items: d.items.map(add) })),
    pool: TRIP.pool.map(add)
  };
}
let plan = LS.get('plan', null) || seedPlan();
let names = LS.get('names', TRIP.defaultNames.slice());
let me = LS.get('me', null);              // 'a' | 'b'
let rate = LS.get('rate', TRIP.defaultRate);
let checks = LS.get('checks', null) || TRIP.checklist.map(t => ({ id: uid(), text: t, done: false }));
let expenses = LS.get('expenses', []);
const ui = { day: 0, mine: false, edit: false, shopBy: 'store' };
let shop = LS.get('shop', []);

const savePlan = () => LS.set('plan', plan);
const P = id => TRIP.places[id] || null;
const itemName = it => it.name || (P(it.place) || {}).name || '（未命名）';
const itemQuery = it => it.q || (P(it.place) ? (P(it.place).q || P(it.place).name) : (it.name ? it.name + ' 金沢' : ''));
const whoName = w => w === 'a' ? names[0] : w === 'b' ? names[1] : '兩人';
const otherOf = w => (w === 'a' ? 'b' : 'a');

// ---------- 天氣（Open-Meteo，有網路時更新，離線顯示上次資料）----------
const WX_URL = 'https://api.open-meteo.com/v1/forecast?latitude=36.5613&longitude=136.6562'
  + '&current=temperature_2m,apparent_temperature,weather_code'
  + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,snowfall_sum'
  + '&timezone=Asia%2FTokyo&forecast_days=16';
const TENKI_URL = 'https://tenki.jp/forecast/4/20/5610/17201/10days.html';
let wx = LS.get('wx', null);
function wxCode(c) {
  if (c === 0) return ['☀️', '晴'];
  if (c === 1) return ['🌤️', '晴時多雲'];
  if (c === 2) return ['⛅', '多雲'];
  if (c === 3) return ['☁️', '陰'];
  if (c === 45 || c === 48) return ['🌫️', '霧'];
  if (c >= 51 && c <= 57) return ['🌦️', '毛毛雨'];
  if (c === 66 || c === 67) return ['🌧️', '凍雨'];
  if (c >= 61 && c <= 65) return ['🌧️', '雨'];
  if (c === 77) return ['🌨️', '霰'];
  if (c >= 71 && c <= 75) return ['❄️', '雪'];
  if (c >= 80 && c <= 82) return ['🌦️', '陣雨'];
  if (c === 85 || c === 86) return ['🌨️', '陣雪'];
  if (c >= 95) return ['⛈️', '雷雨'];
  return ['🌡️', '—'];
}
function wxDay(date) {
  if (!wx || !wx.daily) return null;
  const i = wx.daily.time.indexOf(date);
  if (i < 0) return null;
  const d = wx.daily;
  return { code: d.weather_code[i], max: d.temperature_2m_max[i], min: d.temperature_2m_min[i], pop: d.precipitation_probability_max[i], snow: d.snowfall_sum[i] };
}
function wxUpdated() {
  if (!wx) return '';
  const d = new Date(wx.t);
  return `更新於 ${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
const deg = n => Math.round(n) + '°';
async function loadWx(force) {
  if (!force && wx && Date.now() - wx.t < 30 * 60e3) return;
  try {
    const r = await fetch(WX_URL);
    if (!r.ok) throw new Error(r.status);
    const d = await r.json();
    wx = { t: Date.now(), current: d.current, daily: d.daily };
    LS.set('wx', wx);
    const page = (location.hash.slice(1) || 'home').split('/')[0];
    if (page === 'home' || page === 'plan') render(true);
    else if (force) toast('天氣已更新');
  } catch (e) { if (force) toast('天氣更新失敗（可能沒有網路）'); }
}
function wxNowCard() {
  if (!wx) return `<div class="card wxnow"><div class="sub">金澤天氣：${navigator.onLine ? '載入中…' : '尚無資料，連上網路後會自動更新'}</div></div>`;
  const c = wx.current, [ic, tx] = wxCode(c.weather_code);
  return `
  <div class="card wxnow">
    <div class="wxic">${ic}</div>
    <div class="body">
      <div><b>金澤現在 ${deg(c.temperature_2m)}</b>　${tx}・體感 ${deg(c.apparent_temperature)}</div>
      <div class="meta">${wxUpdated()}　<a href="#" data-act="wxrefresh">重新整理</a>　<a href="${TENKI_URL}" target="_blank" rel="noopener">tenki.jp ›</a></div>
    </div>
  </div>`;
}
function wxDayLine(date) {
  const w = wxDay(date);
  if (!w) return `<div class="card wxline sub">${wx ? '預報還沒涵蓋這天（最多 16 天）' : '天氣：尚無資料'}</div>`;
  const [ic, tx] = wxCode(w.code);
  const warn = (w.pop >= 60 || w.snow > 0) ? `<div class="wxwarn">⚠ ${w.snow > 0 ? '可能下雪，穿防滑鞋' : '降雨機率高'}・記得帶傘</div>` : '';
  return `
  <div class="card wxline">
    <div><span class="wxic-s">${ic}</span> <b>${tx}</b>　${deg(w.min)} / ${deg(w.max)}　降水 ${w.pop ?? '—'}%${w.snow > 0 ? `　降雪 ${w.snow} cm` : ''}</div>
    ${warn}
    <div class="meta">${wxUpdated()}　<a href="${TENKI_URL}" target="_blank" rel="noopener">tenki.jp 逐時預報 ›</a></div>
  </div>`;
}
function wxBadge(date) {
  const w = wxDay(date);
  if (!w) return '';
  return `<div class="wxbadge">${wxCode(w.code)[0]}<small>${deg(w.min)} / ${deg(w.max)}</small></div>`;
}

// ---------- 路由 ----------
const routes = { home, plan: planPage, check: checkPage, map: mapPage, shop: shopPage, stay: stayPage, food: foodPage, money: moneyPage, more: morePage };
function render(keepScroll) {
  const [r, arg] = (location.hash.slice(1) || 'home').split('/');
  const fn = routes[r] || home;
  $('#app').innerHTML = fn(arg);
  document.querySelectorAll('.tabbar a').forEach(a => {
    const tab = a.dataset.tab;
    const map = { check: 'home', stay: 'home', food: 'home', map: 'home' };
    a.classList.toggle('on', tab === (map[r] || r || 'home'));
  });
  if (keepScroll !== true) window.scrollTo(0, 0);
}
window.addEventListener('hashchange', () => render());

// ---------- 首頁 ----------
function countdownHTML() {
  const today = parseDate(todayStr()), s = parseDate(TRIP.start), e = parseDate(TRIP.end);
  const diff = Math.round((s - today) / 864e5);
  if (diff > 0) return `<div class="count"><span>出發倒數</span><b>${diff}</b><span>天</span></div>`;
  if (today <= e) return `<div class="count"><span>旅行中・第</span><b>${Math.round((today - s) / 864e5) + 1}</b><span>天</span></div>`;
  return `<div class="count"><span>旅程結束，歡迎回家</span></div>`;
}
function home() {
  const nDays = plan.days.length;
  const t = todayStr();
  return `
  <section class="hero">
    <h1>${esc(TRIP.title)}</h1>
    <div class="sub">${TRIP.start.replace(/-/g, '.')} — ${md(TRIP.end).replace('/', '.')} · ${nDays} 天 ${nDays - 1} 夜</div>
    ${countdownHTML()}
  </section>
  ${wxNowCard()}
  <div class="grid6">
    <a href="#plan"><span>🗓️</span>行程</a>
    <a href="#check"><span>✅</span>出發前確認</a>
    <a href="#map"><span>📍</span>地圖</a>
    <a href="#stay"><span>🏨</span>住宿・交通</a>
    <a href="#food"><span>🍣</span>餐廳</a>
    <a href="#money"><span>💴</span>花費</a>
  </div>
  <h2>每日行程</h2>
  ${plan.days.map((d, i) => `
    <a class="card daycard ${d.date === t ? 'today' : ''}" href="#plan/${i}">
      <div class="badge">DAY ${i + 1}<small>${md(d.date)}（${wd(d.date)}）</small></div>
      <div>
        <div class="t">${esc(d.title || '')}</div>
        <div class="sub">${d.items.slice(0, 3).map(it => esc(itemName(it))).join('・')}${d.items.length > 3 ? '…' : ''}</div>
      </div>
      ${wxBadge(d.date)}
    </a>`).join('')}`;
}

// ---------- 行程 ----------
function placeMeta(it) {
  const p = P(it.place);
  if (!p) return '';
  const bits = [];
  if (p.addr) bits.push(esc(p.addr));
  if (p.hours) bits.push('🕘 ' + esc(p.hours));
  if (p.closed) bits.push(`<span class="warn">休 ${esc(p.closed)}</span>`);
  if (p.pay) bits.push(`<span class="warn">${esc(p.pay)}</span>`);
  if (p.price) bits.push(esc(p.price));
  if (p.note) bits.push(esc(p.note));
  return bits.length ? `<div class="meta">${bits.join('　')}</div>` : '';
}
function itemHTML(it, idx, where) {
  const q = itemQuery(it);
  const whoTag = it.who && it.who !== 'both' ? `<span class="who ${it.who}">${esc(whoName(it.who))}</span>` : '';
  const showName = it.name && it.place ? `${esc(it.name)}<span class="sub">｜${esc(P(it.place).name)}</span>` : esc(itemName(it));
  const dayOpts = plan.days.map((d, i) => `<option value="${i}">移到 DAY ${i + 1}</option>`).join('');
  const edit = ui.edit ? `
    <div class="edit-row">
      <button data-act="up" data-w="${where}" data-i="${idx}">↑</button>
      <button data-act="down" data-w="${where}" data-i="${idx}">↓</button>
      <button data-act="edit" data-w="${where}" data-i="${idx}">✎ 編輯</button>
      <select data-act="move" data-w="${where}" data-i="${idx}">
        <option value="">移動…</option>${dayOpts}<option value="pool">移到待排</option>
      </select>
      <button class="del" data-act="del" data-w="${where}" data-i="${idx}">刪除</button>
    </div>` : (where === 'pool' ? `
    <div class="edit-row"><select data-act="move" data-w="pool" data-i="${idx}"><option value="">排入…</option>${dayOpts.replace(/移到/g, '排入')}</select></div>` : '');
  return `
  <div class="card item">
    <div class="no">${where === 'pool' ? '•' : idx + 1}</div>
    <div class="body">
      <div class="name">${it.time ? `<span class="time">${esc(it.time)}</span>` : ''}${showName}${whoTag}</div>
      ${it.note ? `<div class="note">${esc(it.note)}</div>` : ''}
      ${placeMeta(it)}
      ${edit}
    </div>
    ${q && !ui.edit ? `<a class="btn ghost sm maplink" href="${mapUrl(q)}" target="_blank" rel="noopener">地圖</a>` : ''}
  </div>`;
}
function planPage(arg) {
  if (arg !== undefined && arg !== '') ui.day = arg === 'pool' ? 'pool' : Math.min(+arg || 0, plan.days.length - 1);
  const isPool = ui.day === 'pool';
  const list = isPool ? plan.pool : plan.days[ui.day].items;
  const where = isPool ? 'pool' : ui.day;
  const visible = list.map((it, i) => [it, i]).filter(([it]) => !ui.mine || !me || it.who === 'both' || it.who === me || !it.who);
  const d = isPool ? null : plan.days[ui.day];
  return `
  <div class="tabs">
    ${plan.days.map((dd, i) => `<button class="${ui.day === i ? 'on' : ''}" data-day="${i}">DAY ${i + 1}<br><small>${md(dd.date)}（${wd(dd.date)}）</small></button>`).join('')}
    <button class="${isPool ? 'on' : ''}" data-day="pool">待排<br><small>${plan.pool.length} 項</small></button>
  </div>
  <div class="toolbar">
    <button class="chip ${ui.mine ? 'on' : ''}" data-act="mine">${ui.mine ? '只看我的' : '全部'}</button>
    <button class="chip ${ui.edit ? 'on' : ''}" data-act="editmode">${ui.edit ? '完成' : '✎ 編輯'}</button>
  </div>
  ${d ? `<h2 style="margin-top:0">${esc(d.title || '')}${ui.edit ? ` <button class="btn ghost sm" data-act="title">改標題</button>` : ''}</h2>` : `<h2 style="margin-top:0">確定要去・日期未定</h2>`}
  ${d ? wxDayLine(d.date) : ''}
  ${visible.length ? visible.map(([it, i]) => itemHTML(it, i, where)).join('') : `<div class="empty">${isPool ? '待排清單是空的' : '這天還沒有行程'}</div>`}
  <button class="btn ghost block" data-act="add">＋ 新增${isPool ? '待排項目' : '行程'}</button>`;
}
function listOf(w) { return w === 'pool' ? plan.pool : plan.days[+w].items; }

function itemForm(it, onSave, title) {
  const placeOpts = Object.entries(TRIP.places).map(([k, p]) => `<option value="${k}" ${it.place === k ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
  openModal(title, `
    <label>名稱（選了地點可留空）</label><input id="f-name" value="${esc(it.name || '')}" placeholder="例：午餐、逛街">
    <label>地點</label><select id="f-place"><option value="">（無／自訂）</option>${placeOpts}</select>
    <div class="row2">
      <div><label>時間</label><input id="f-time" value="${esc(it.time || '')}" placeholder="例：11:30"></div>
      <div><label>誰</label><select id="f-who">
        <option value="both" ${!it.who || it.who === 'both' ? 'selected' : ''}>兩人</option>
        <option value="a" ${it.who === 'a' ? 'selected' : ''}>${esc(names[0])}</option>
        <option value="b" ${it.who === 'b' ? 'selected' : ''}>${esc(names[1])}</option></select></div>
    </div>
    <label>備註</label><textarea id="f-note">${esc(it.note || '')}</textarea>
    <label>自訂地圖搜尋字（不填就用地點名稱）</label><input id="f-q" value="${esc(it.q || '')}" placeholder="例：近江町市場">
    <div class="btns"><button class="btn ghost" data-close>取消</button><button class="btn" id="f-save">儲存</button></div>`);
  $('#f-save').onclick = () => {
    const v = id => $('#' + id).value.trim();
    const out = { ...it, name: v('f-name'), place: v('f-place'), time: v('f-time'), who: v('f-who'), note: v('f-note'), q: v('f-q') };
    if (!out.name && !out.place) { toast('請填名稱或選地點'); return; }
    ['name', 'place', 'time', 'note', 'q'].forEach(k => { if (!out[k]) delete out[k]; });
    onSave(out); closeModal();
  };
}

// ---------- 出發前確認 ----------
function checkPage() {
  const done = checks.filter(c => c.done).length;
  return `
  <a class="back" href="#home">‹ 首頁</a>
  <div class="card">
    <h3>出發前確認</h3>
    <div class="sub">已完成 ${done} / ${checks.length}</div>
    <div class="progress"><div style="width:${checks.length ? done / checks.length * 100 : 0}%"></div></div>
  </div>
  <div class="card">
    ${checks.map((c, i) => `
      <div class="check ${c.done ? 'done' : ''}">
        <input type="checkbox" data-act="ck" data-i="${i}" ${c.done ? 'checked' : ''}>
        <span>${esc(c.text)}</span>
        <button class="x" data-act="ckdel" data-i="${i}">✕</button>
      </div>`).join('') || '<div class="empty">沒有項目</div>'}
  </div>
  <div class="card">
    <div style="display:flex;gap:8px"><input id="ck-new" placeholder="新增項目"><button class="btn" data-act="ckadd">加入</button></div>
  </div>`;
}

// ---------- 地圖 ----------
function mapRow(name, q, sub) {
  return `<div class="lrow"><div class="body"><div>${esc(name)}</div>${sub ? `<div class="meta">${sub}</div>` : ''}</div>
    <a class="btn ghost sm" href="${mapUrl(q)}" target="_blank" rel="noopener">開地圖</a></div>`;
}
function mapPage() {
  const back = '<a class="back" href="#home">‹ 首頁</a>';
  const seen = new Set();
  const rowsFor = items => items.filter(it => itemQuery(it)).map(it => {
    const key = it.place || it.q || it.name;
    const dup = seen.has(key); seen.add(key);
    const p = P(it.place);
    return dup ? '' : mapRow(p ? p.name : itemName(it), itemQuery(it), p && p.addr ? esc(p.addr) : '');
  }).join('');
  const extra = [...TRIP.extras.eat, ...TRIP.extras.maybe, ...TRIP.extras.souvenir].filter(k => !seen.has(k))
    .map(k => { seen.add(k); const p = P(k); return mapRow(p.name, p.q || p.name, p.addr ? esc(p.addr) : ''); }).join('');
  return `${back}
  <div class="sub" style="margin:0 4px 10px">點「開地圖」會開 Google 地圖（需要網路）。地址離線也看得到。</div>
  ${plan.days.map((d, i) => { const r = rowsFor(d.items); return r ? `<h2>DAY ${i + 1}・${md(d.date)}（${wd(d.date)}）</h2><div class="card">${r}</div>` : ''; }).join('')}
  ${(() => { const r = rowsFor(plan.pool); return r ? `<h2>待排</h2><div class="card">${r}</div>` : ''; })()}
  ${extra ? `<h2>其他口袋名單</h2><div class="card">${extra}</div>` : ''}`;
}

// ---------- 住宿・交通 ----------
function stayPage() {
  const h = P(TRIP.hotel);
  return `
  <a class="back" href="#home">‹ 首頁</a>
  <h2 style="margin-top:0">住宿</h2>
  <div class="card lrow" style="padding:14px 16px">
    <div class="body"><div class="name"><b>${esc(h.name)}</b>${h.note ? `<span class="tag">${esc(h.note)}</span>` : ''}</div>
    <div class="meta">${md(TRIP.start)} – ${md(TRIP.end)}・${plan.days.length - 1} 晚</div></div>
    <a class="btn ghost sm" href="${mapUrl(h.q || h.name)}" target="_blank" rel="noopener">地圖</a>
  </div>
  <h2>航班</h2>
  ${TRIP.flights.map(f => `
    <div class="card">
      <div class="sub">${f.label}・${md(f.date)}（${wd(f.date)}）・${f.no}</div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px">
        <div><div class="big">${f.dep}</div><div>${f.from}</div></div>
        <div class="sub">✈ ──────</div>
        <div style="text-align:right"><div class="big">${f.arr}</div><div>${f.to}</div></div>
      </div>
    </div>`).join('')}
  <h2>${esc(TRIP.bus.name)}</h2>
  <div class="card">
    <div class="name"><b>${esc(TRIP.bus.route)}</b></div>
    <div class="meta">${esc(TRIP.bus.time)}・${esc(TRIP.bus.price)}・<span class="warn" style="color:var(--warn)">${esc(TRIP.bus.note)}</span></div>
  </div>`;
}

// ---------- 餐廳 ----------
function plannedDay(placeId) {
  for (let i = 0; i < plan.days.length; i++) if (plan.days[i].items.some(it => it.place === placeId)) return `DAY ${i + 1}`;
  if (plan.pool.some(it => it.place === placeId)) return '待排';
  return '';
}
function foodPage() {
  const groups = [['food', '餐廳'], ['cafe', '咖啡・甜點']];
  return `
  <a class="back" href="#home">‹ 首頁</a>
  ${groups.map(([cat, label]) => `
    <h2 ${cat === 'food' ? 'style="margin-top:0"' : ''}>${label}</h2>
    <div class="card">
    ${Object.entries(TRIP.places).filter(([, p]) => p.cat === cat).map(([k, p]) => {
      const pd = plannedDay(k);
      return `<div class="lrow"><div class="body"><div><b>${esc(p.name)}</b>${pd ? `<span class="tag">${pd}</span>` : ''}</div>${placeMeta({ place: k })}</div>
        <a class="btn ghost sm" href="${mapUrl(p.q || p.name)}" target="_blank" rel="noopener">地圖</a></div>`;
    }).join('')}
    </div>`).join('')}`;
}

// ---------- 花費 ----------
function shares(e) {
  // 回傳 {a: 應負擔, b: 應負擔}
  if (e.split === 'a') return { a: e.yen, b: 0 };
  if (e.split === 'b') return { a: 0, b: e.yen };
  return { a: e.yen / 2, b: e.yen / 2 };
}
function settlement() {
  const bal = { a: 0, b: 0 }; // 正數 = 別人欠他
  expenses.forEach(e => { const s = shares(e); bal[e.payer] += e.yen; bal.a -= s.a; bal.b -= s.b; });
  return bal;
}
const CATS = ['餐飲', '交通', '購物', '門票', '住宿', '其他'];
function moneyPage() {
  const total = expenses.reduce((s, e) => s + e.yen, 0);
  const bal = settlement();
  const myShare = me ? expenses.reduce((s, e) => s + shares(e)[me], 0) : null;
  let settleTxt = '目前兩邊打平';
  if (Math.abs(bal.a) >= 1) settleTxt = bal.a > 0 ? `${names[1]} 要給 ${names[0]} ${yen(bal.a)}（約 ${twd(bal.a * rate)}）` : `${names[0]} 要給 ${names[1]} ${yen(-bal.a)}（約 ${twd(-bal.a * rate)}）`;
  const byDate = {};
  expenses.slice().sort((x, y) => (y.date + y.id).localeCompare(x.date + x.id)).forEach(e => (byDate[e.date] = byDate[e.date] || []).push(e));
  const byCat = CATS.map(c => [c, expenses.filter(e => e.cat === c).reduce((s, e) => s + e.yen, 0)]).filter(([, v]) => v);
  return `
  <div class="card">
    <div class="sub">總花費（兩人）</div>
    <div class="big">${yen(total)}</div>
    <div class="sub">約 ${twd(total * rate)}${myShare != null ? `　・${esc(names[me === 'a' ? 0 : 1])}負擔 ${yen(myShare)}（${twd(myShare * rate)}）` : ''}</div>
    ${byCat.length ? `<div class="meta">${byCat.map(([c, v]) => `${c} ${yen(v)}`).join('　')}</div>` : ''}
    ${expenses.length ? `<div class="settle">💱 ${settleTxt}</div>` : ''}
  </div>
  <div class="card">
    <h3>日圓 ⇄ 台幣</h3>
    <div class="row2">
      <div><label>日圓</label><input id="cv-jpy" type="number" inputmode="decimal" placeholder="1000"></div>
      <div><label>台幣</label><input id="cv-twd" type="number" inputmode="decimal" placeholder="${Math.round(1000 * rate)}"></div>
    </div>
    <label>匯率：1 日圓 = ? 台幣</label>
    <input id="cv-rate" type="number" step="0.0001" inputmode="decimal" value="${rate}">
  </div>
  <button class="btn block" data-act="expadd">＋ 記一筆</button>
  ${Object.keys(byDate).length ? Object.entries(byDate).map(([d, list]) => `
    <h2>${md(d)}（${wd(d)}）<span class="sub">　${yen(list.reduce((s, e) => s + e.yen, 0))}</span></h2>
    <div class="card">${list.map(e => `
      <div class="exp" data-act="expedit" data-id="${e.id}">
        <div><div>${esc(e.title || e.cat)}</div><div class="meta">${esc(e.cat)}・${esc(whoName(e.payer))}付・${e.split === 'even' ? '平分' : '算' + esc(whoName(e.split))}</div></div>
        <div class="r"><b>${yen(e.yen)}</b><div class="meta">${twd(e.yen * rate)}</div></div>
      </div>`).join('')}</div>`).join('') : '<div class="empty" style="margin-top:12px">還沒有記帳</div>'}`;
}
function expForm(e) {
  const isNew = !e;
  const t = todayStr();
  e = e || { id: uid(), date: t >= TRIP.start && t <= TRIP.end ? t : TRIP.start, cat: '餐飲', title: '', yen: '', payer: me || 'a', split: 'even' };
  const dayOpts = plan.days.map(d => `<option value="${d.date}" ${e.date === d.date ? 'selected' : ''}>${md(d.date)}（${wd(d.date)}）</option>`).join('')
    + (plan.days.some(d => d.date === e.date) ? '' : `<option value="${e.date}" selected>${md(e.date)}</option>`);
  openModal(isNew ? '記一筆' : '編輯花費', `
    <label>金額（日圓）</label><input id="e-yen" type="number" inputmode="numeric" value="${e.yen}" placeholder="0">
    <div class="sub" id="e-twd"></div>
    <label>品項</label><input id="e-title" value="${esc(e.title)}" placeholder="例：大名茶家午餐">
    <div class="row2">
      <div><label>日期</label><select id="e-date">${dayOpts}</select></div>
      <div><label>類別</label><select id="e-cat">${CATS.map(c => `<option ${e.cat === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
    </div>
    <div class="row2">
      <div><label>誰付的</label><select id="e-payer"><option value="a" ${e.payer === 'a' ? 'selected' : ''}>${esc(names[0])}</option><option value="b" ${e.payer === 'b' ? 'selected' : ''}>${esc(names[1])}</option></select></div>
      <div><label>分攤</label><select id="e-split">
        <option value="even" ${e.split === 'even' ? 'selected' : ''}>兩人平分</option>
        <option value="a" ${e.split === 'a' ? 'selected' : ''}>全算${esc(names[0])}</option>
        <option value="b" ${e.split === 'b' ? 'selected' : ''}>全算${esc(names[1])}</option></select></div>
    </div>
    <div class="btns">
      ${isNew ? '<button class="btn ghost" data-close>取消</button>' : '<button class="btn danger" id="e-del">刪除</button>'}
      <button class="btn" id="e-save">儲存</button>
    </div>`);
  const upd = () => { const v = +$('#e-yen').value || 0; $('#e-twd').textContent = v ? `約 ${twd(v * rate)}` : ''; };
  $('#e-yen').oninput = upd; upd();
  if (isNew) setTimeout(() => $('#e-yen').focus(), 50);
  $('#e-save').onclick = () => {
    const v = +$('#e-yen').value;
    if (!v || v <= 0) { toast('請輸入金額'); return; }
    const out = { ...e, yen: v, title: $('#e-title').value.trim(), date: $('#e-date').value, cat: $('#e-cat').value, payer: $('#e-payer').value, split: $('#e-split').value, updated: Date.now() };
    const i = expenses.findIndex(x => x.id === out.id);
    if (i >= 0) expenses[i] = out; else expenses.push(out);
    LS.set('expenses', expenses); closeModal(); render();
  };
  const del = $('#e-del');
  if (del) del.onclick = () => { if (confirm('刪除這筆？')) { expenses = expenses.filter(x => x.id !== e.id); LS.set('expenses', expenses); closeModal(); render(); } };
}

// ---------- 購物清單 ----------
const saveShop = () => LS.set('shop', shop);
const shopStore = s => (P(s.place) ? P(s.place).name : '') || s.store || '未指定店家';
const shopFor = s => s.for || '自己';
function shopRow(s) {
  const p = P(s.place);
  const meta = [];
  if (s.done && s.actual) meta.push(`實付 ${yen(s.actual)}（${twd(s.actual * rate)}）`);
  else if (s.budget) meta.push(`預算 ${yen(s.budget)}（${twd(s.budget * rate)}）`);
  meta.push(ui.shopBy === 'store' ? '幫 ' + esc(shopFor(s)) : esc(shopStore(s)));
  if (s.note) meta.push(esc(s.note));
  return `
  <div class="check ${s.done ? 'done' : ''}">
    <input type="checkbox" data-act="shopck" data-id="${s.id}" ${s.done ? 'checked' : ''}>
    <span data-act="shopedit" data-id="${s.id}" style="cursor:pointer">${esc(s.name)}${s.qty > 1 ? ` <b>×${s.qty}</b>` : ''}<div class="meta">${meta.join('・')}</div></span>
    ${p ? `<a class="btn ghost sm" href="${mapUrl(p.q || p.name)}" target="_blank" rel="noopener">地圖</a>` : ''}
  </div>`;
}
function shopPage() {
  const done = shop.filter(s => s.done).length;
  const budget = shop.reduce((t, s) => t + (+s.budget || 0), 0);
  const actual = shop.reduce((t, s) => t + (s.done ? (+s.actual || 0) : 0), 0);
  const keyOf = ui.shopBy === 'store' ? shopStore : shopFor;
  const groups = {};
  shop.forEach(s => (groups[keyOf(s)] = groups[keyOf(s)] || []).push(s));
  const order = Object.keys(groups).sort((a, b) => {
    const ra = groups[a].every(s => s.done), rb = groups[b].every(s => s.done);
    if (ra !== rb) return ra ? 1 : -1;
    if (a === '未指定店家') return 1; if (b === '未指定店家') return -1;
    return 0;
  });
  return `
  <div class="card">
    <h3>購物清單</h3>
    <div class="sub">已買 ${done} / ${shop.length}</div>
    <div class="progress"><div style="width:${shop.length ? done / shop.length * 100 : 0}%"></div></div>
    <div class="meta" style="margin-top:8px">預算合計 ${yen(budget)}（${twd(budget * rate)}）　實付 ${yen(actual)}（${twd(actual * rate)}）</div>
  </div>
  <div class="toolbar">
    <button class="chip ${ui.shopBy === 'store' ? 'on' : ''}" data-act="shopby" data-by="store">依店家</button>
    <button class="chip ${ui.shopBy === 'for' ? 'on' : ''}" data-act="shopby" data-by="for">依幫誰買</button>
  </div>
  ${shop.length ? order.map(k => {
    const list = groups[k].slice().sort((a, b) => a.done - b.done);
    return `<h2>${esc(k)}<span class="sub">　${list.filter(s => s.done).length}/${list.length}</span></h2>
      <div class="card">${list.map(shopRow).join('')}</div>`;
  }).join('') : '<div class="empty">還沒有要買的東西</div>'}
  <button class="btn block" data-act="shopadd">＋ 新增要買的東西</button>
  <div class="sub" style="text-align:center;margin-top:12px">點品名可以編輯・清單只存在這支手機</div>`;
}
function shopForm(s) {
  const isNew = !s;
  s = s || { id: uid(), name: '', qty: 1, budget: '', place: '', store: '', for: '', note: '', done: false, actual: '' };
  const placeOpts = Object.entries(TRIP.places).filter(([, p]) => p.cat !== 'transport')
    .sort(([, a], [, b]) => (a.cat === 'shop' ? 0 : 1) - (b.cat === 'shop' ? 0 : 1))
    .map(([k, p]) => `<option value="${k}" ${s.place === k ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
  const fors = [...new Set(['自己', ...shop.map(x => x.for).filter(Boolean)])];
  const stores = [...new Set(shop.map(x => x.store).filter(Boolean))];
  openModal(isNew ? '新增要買的東西' : '編輯', `
    <label>品名</label><input id="s-name" value="${esc(s.name)}" placeholder="例：加賀棒茶">
    <div class="row2">
      <div><label>數量</label><input id="s-qty" type="number" inputmode="numeric" min="1" value="${s.qty || 1}"></div>
      <div><label>預算（日圓，總共）</label><input id="s-budget" type="number" inputmode="numeric" value="${s.budget || ''}" placeholder="0"></div>
    </div>
    <label>在哪買</label><select id="s-place"><option value="">（自己填店名）</option>${placeOpts}</select>
    <input id="s-store" list="dl-store" value="${esc(s.store || '')}" placeholder="店名，例：近江町市場" style="margin-top:6px">
    <datalist id="dl-store">${stores.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
    <label>幫誰買</label><input id="s-for" list="dl-for" value="${esc(s.for || '')}" placeholder="自己">
    <datalist id="dl-for">${fors.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
    <label>備註</label><input id="s-note" value="${esc(s.note || '')}" placeholder="例：要買綠色包裝">
    <label><input type="checkbox" id="s-done" ${s.done ? 'checked' : ''} style="width:auto;vertical-align:-2px"> 已買</label>
    <label>實際價格（日圓）</label><input id="s-actual" type="number" inputmode="numeric" value="${s.actual || ''}" placeholder="買了再填">
    <div class="btns">
      ${isNew ? '<button class="btn ghost" data-close>取消</button>' : '<button class="btn danger" id="s-del">刪除</button>'}
      <button class="btn" id="s-save">儲存</button>
    </div>`);
  const sel = $('#s-place'), st = $('#s-store');
  const sync = () => st.classList.toggle('hidden', !!sel.value);
  sel.onchange = sync; sync();
  if (isNew) setTimeout(() => $('#s-name').focus(), 50);
  $('#s-save').onclick = () => {
    const name = $('#s-name').value.trim();
    if (!name) { toast('請輸入品名'); return; }
    const out = { ...s, name, qty: Math.max(1, +$('#s-qty').value || 1), budget: +$('#s-budget').value || '', place: sel.value,
      store: sel.value ? '' : st.value.trim(), for: $('#s-for').value.trim(), note: $('#s-note').value.trim(),
      done: $('#s-done').checked, actual: +$('#s-actual').value || '' };
    const i = shop.findIndex(x => x.id === out.id);
    if (i >= 0) shop[i] = out; else shop.push(out);
    saveShop(); closeModal(); render(true);
  };
  const del = $('#s-del');
  if (del) del.onclick = () => { if (confirm(`刪除「${s.name}」？`)) { shop = shop.filter(x => x.id !== s.id); saveShop(); closeModal(); render(true); } };
}
function askActual(s) {
  openModal(`買到了：${s.name}`, `
    <label>實際價格（日圓，可留空）</label><input id="a-yen" type="number" inputmode="numeric" placeholder="${s.budget || 0}">
    <div class="sub" id="a-twd"></div>
    <div class="btns"><button class="btn ghost" id="a-skip">略過</button><button class="btn" id="a-save">儲存</button></div>`);
  const upd = () => { const v = +$('#a-yen').value || 0; $('#a-twd').textContent = v ? `約 ${twd(v * rate)}` : ''; };
  $('#a-yen').oninput = upd;
  setTimeout(() => $('#a-yen').focus(), 50);
  $('#a-skip').onclick = () => { closeModal(); render(true); };
  $('#a-save').onclick = () => { s.actual = +$('#a-yen').value || ''; saveShop(); closeModal(); render(true); };
}

// ---------- 更多 ----------
function extraList(keys, canAdd) {
  return keys.map(k => {
    const p = P(k); const pd = plannedDay(k);
    return `<div class="lrow"><div class="body"><div><b>${esc(p.name)}</b>${pd ? `<span class="tag">${pd}</span>` : ''}</div>${placeMeta({ place: k })}</div>
      ${canAdd && !pd ? `<button class="btn ghost sm" data-act="topool" data-k="${k}">加入待排</button>` : ''}
      <a class="btn ghost sm" href="${mapUrl(p.q || p.name)}" target="_blank" rel="noopener">地圖</a></div>`;
  }).join('');
}
function morePage() {
  return `
  <h2 style="margin-top:0">🎁 伴手禮</h2><div class="card">${extraList(TRIP.extras.souvenir, true)}</div>
  <h2>🍽️ 可吃</h2><div class="card">${extraList(TRIP.extras.eat, true)}</div>
  <h2>🤔 可能要去</h2><div class="card">${extraList(TRIP.extras.maybe, true)}</div>

  <h2>⚙️ 設定</h2>
  <div class="card">
    <div class="row2">
      <div><label>名字 1</label><input id="s-n0" value="${esc(names[0])}"></div>
      <div><label>名字 2</label><input id="s-n1" value="${esc(names[1])}"></div>
    </div>
    <label>這支手機是誰的</label>
    <select id="s-me"><option value="a" ${me === 'a' ? 'selected' : ''}>${esc(names[0])}</option><option value="b" ${me === 'b' ? 'selected' : ''}>${esc(names[1])}</option></select>
    <button class="btn block" data-act="savesettings">儲存設定</button>
  </div>

  <h2>📤 行程分享・備份</h2>
  <div class="card">
    <div class="sub">把你的行程傳給朋友：按「分享／下載行程」，用 LINE 傳檔案給他，他在這裡按「匯入行程」。</div>
    <button class="btn block" data-act="export">分享／下載行程</button>
    <button class="btn ghost block" data-act="import">匯入行程</button>
    <input type="file" id="imp-file" accept=".json,application/json" class="hidden">
    <button class="btn danger block" data-act="reset">重設為預設行程（trip.js）</button>
  </div>
  <div class="sub" style="text-align:center;margin-top:16px">金澤 2026・資料只存在這支手機</div>`;
}

// ---------- Modal ----------
function openModal(title, html) { $('#modal-title').textContent = title; $('#modal-body').innerHTML = html; $('#modal').classList.remove('hidden'); }
function closeModal() { $('#modal').classList.add('hidden'); $('#modal-body').innerHTML = ''; }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal' || e.target.hasAttribute('data-close')) closeModal(); });

// ---------- 匯出／匯入 ----------
async function exportPlan() {
  const data = JSON.stringify({ type: 'kz-plan', v: 1, exported: new Date().toISOString(), plan }, null, 1);
  const fname = `金澤行程_${todayStr()}.json`;
  try {
    const file = new File([data], fname, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: '金澤行程' }); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  a.download = fname; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function importPlan(file) {
  const fr = new FileReader();
  fr.onload = () => {
    let obj;
    try { obj = JSON.parse(fr.result); } catch (e) { toast('檔案格式不對'); return; }
    if (!obj || obj.type !== 'kz-plan' || !obj.plan || !Array.isArray(obj.plan.days)) { toast('這不是金澤行程檔'); return; }
    openModal('匯入行程', `
      <p>這會<b>取代</b>你目前的行程（花費和清單不受影響）。</p>
      <div class="btns" style="flex-direction:column">
        <button class="btn ghost" id="im-backup">先下載目前行程備份</button>
        <button class="btn" id="im-go">匯入並取代</button>
        <button class="btn ghost" data-close>取消</button>
      </div>`);
    $('#im-backup').onclick = () => exportPlan();
    $('#im-go').onclick = () => { plan = obj.plan; savePlan(); closeModal(); toast('已匯入'); location.hash = '#plan/0'; render(); };
  };
  fr.readAsText(file);
}

// ---------- 事件 ----------
document.addEventListener('click', e => {
  const dayBtn = e.target.closest('[data-day]');
  if (dayBtn) { ui.day = dayBtn.dataset.day === 'pool' ? 'pool' : +dayBtn.dataset.day; history.replaceState(null, '', '#plan/' + ui.day); render(); return; }
  const el = e.target.closest('[data-act]');
  if (!el || el.tagName === 'SELECT' || (el.tagName === 'INPUT' && el.type !== 'checkbox')) return;
  const act = el.dataset.act, w = el.dataset.w, i = +el.dataset.i;
  switch (act) {
    case 'mine':
      if (!me) { toast('先到「更多 → 設定」選這支手機是誰的'); return; }
      ui.mine = !ui.mine; render(); break;
    case 'editmode': ui.edit = !ui.edit; render(); break;
    case 'up': case 'down': {
      const l = listOf(w), j = act === 'up' ? i - 1 : i + 1;
      if (j < 0 || j >= l.length) return;
      [l[i], l[j]] = [l[j], l[i]]; savePlan(); render(); break;
    }
    case 'del':
      if (confirm(`刪除「${itemName(listOf(w)[i])}」？`)) { listOf(w).splice(i, 1); savePlan(); render(); }
      break;
    case 'edit':
      itemForm(listOf(w)[i], out => { listOf(w)[i] = out; savePlan(); render(); }, '編輯行程');
      break;
    case 'add': {
      const where = ui.day;
      itemForm({ id: uid(), who: 'both' }, out => { listOf(where).push(out); savePlan(); render(); }, ui.day === 'pool' ? '新增待排' : `新增到 DAY ${ui.day + 1}`);
      break;
    }
    case 'title': {
      const d = plan.days[ui.day]; const t = prompt('這天的標題', d.title || '');
      if (t != null) { d.title = t.trim(); savePlan(); render(); }
      break;
    }
    case 'ck': checks[i].done = el.checked; LS.set('checks', checks); render(); break;
    case 'ckdel': if (confirm(`刪除「${checks[i].text}」？`)) { checks.splice(i, 1); LS.set('checks', checks); render(); } break;
    case 'ckadd': {
      const v = $('#ck-new').value.trim(); if (!v) return;
      checks.push({ id: uid(), text: v, done: false }); LS.set('checks', checks); render(); break;
    }
    case 'wxrefresh': e.preventDefault(); loadWx(true); break;
    case 'shopadd': shopForm(); break;
    case 'shopedit': shopForm(shop.find(x => x.id === el.dataset.id)); break;
    case 'shopby': ui.shopBy = el.dataset.by; render(true); break;
    case 'shopck': {
      const s = shop.find(x => x.id === el.dataset.id);
      s.done = el.checked; saveShop();
      if (s.done && !s.actual) askActual(s); else render(true);
      break;
    }
    case 'expadd': expForm(); break;
    case 'expedit': expForm(expenses.find(x => x.id === el.dataset.id)); break;
    case 'topool': plan.pool.push({ id: uid(), who: 'both', place: el.dataset.k }); savePlan(); toast('已加入待排'); render(); break;
    case 'savesettings':
      names = [$('#s-n0').value.trim() || TRIP.defaultNames[0], $('#s-n1').value.trim() || TRIP.defaultNames[1]];
      me = $('#s-me').value; LS.set('names', names); LS.set('me', me); toast('已儲存'); render(); break;
    case 'export': exportPlan(); break;
    case 'import': $('#imp-file').click(); break;
    case 'reset':
      if (confirm('把行程重設為 trip.js 的預設內容？你在 App 裡的修改會消失（花費和清單不受影響）。')) { plan = seedPlan(); savePlan(); toast('已重設'); render(); }
      break;
  }
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.act === 'move' && el.value !== '') {
    const from = listOf(el.dataset.w), i = +el.dataset.i;
    const [it] = from.splice(i, 1);
    (el.value === 'pool' ? plan.pool : plan.days[+el.value].items).push(it);
    savePlan(); toast(el.value === 'pool' ? '已移到待排' : `已移到 DAY ${+el.value + 1}`); render();
  }
  if (el.id === 'imp-file' && el.files[0]) { importPlan(el.files[0]); el.value = ''; }
});
document.addEventListener('input', e => {
  const id = e.target.id;
  if (id === 'cv-rate') { const v = +e.target.value; if (v > 0) { rate = v; LS.set('rate', rate); } }
  if (id === 'cv-jpy' || id === 'cv-rate') { const v = +$('#cv-jpy').value; $('#cv-twd').value = v ? Math.round(v * rate) : ''; }
  if (id === 'cv-twd') { const v = +e.target.value; $('#cv-jpy').value = v ? Math.round(v / rate) : ''; }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'ck-new') $('[data-act="ckadd"]').click(); });

// ---------- 第一次打開：問是誰 ----------
function askWho() {
  openModal('這支手機是誰的？', `
    <div class="sub">用來「只看我的」行程和記帳預設付款人。之後可在「更多 → 設定」修改名字。</div>
    <div class="btns"><button class="btn" data-me="a">${esc(names[0])}</button><button class="btn" data-me="b">${esc(names[1])}</button></div>`);
  document.querySelectorAll('[data-me]').forEach(b => b.onclick = () => { me = b.dataset.me; LS.set('me', me); closeModal(); render(); });
}

// ---------- 啟動 ----------
render();
if (!me) askWho();
loadWx();
window.addEventListener('online', () => loadWx());
document.addEventListener('visibilitychange', () => { if (!document.hidden) loadWx(); });
if ('serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return;
    reloaded = true; location.reload();
  });
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => {}));
}
