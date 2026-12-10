// ===== 金澤旅行資料（預設值）=====
// App 第一次打開時會複製這份到手機；之後在 App 內的修改存在手機裡。
// 改完這個檔案後，若要套用到手機：App →「更多」→「重設為預設行程」。
// who：'both' 兩人、'a' 凱婷、'b' 詩婷
// ll：[緯度, 經度]，Google 路線用（大概位置，可在 App 內修正）
// stop：最近的巴士站，how／min／cost 是從金澤站出發的搭法（整理自 hokuriku.letsgojp.com）

const TRIP = {
  version: 1,
  title: '金澤・日本',
  start: '2026-12-17',
  end: '2026-12-20',
  defaultNames: ['凱婷', '詩婷'],
  defaultRate: 0.21,
  // 唯讀分享連結用的 Apps Script 網址（對方打開短連結時從這裡讀行程）
  shareApi: 'https://script.google.com/macros/s/AKfycbzJqZK7tR_vXbRU692DIneKdCOqgq-RoePSbherdXgho3PJD5mD7ZS0Ixh1FoCu9mr-yg/exec', // 1 日圓 = ? 台幣，出發前請在「花費」頁更新

  flights: [
    { label: '去程', no: 'IT294', date: '2026-12-17', from: '高雄', dep: '08:15', to: '小松', arr: '12:15' },
    { label: '回程', no: 'IT295', date: '2026-12-20', from: '小松', dep: '13:05', to: '高雄', arr: '15:25' }
  ],

  // 交通資訊（App 會自動加入還沒看過的項目，之後可在 App 內新增、編輯、刪除）
  // 周遊巴士等資料整理自 hokuriku.letsgojp.com/archives/368415/
  transport: [
    { key: 'air1', name: '機場巴士（去程）', route: '小松機場 1 號乘車處 → 金澤站西口', time: '約 40 分', price: '¥1,400', pay: '不收 Suica，請備現金' },
    { key: 'air2', name: '機場巴士（回程）', route: '金澤站西口 → 小松機場', time: '約 40 分', price: '¥1,400', pay: '不收 Suica，請備現金', note: '12/20 約 10:00 搭' },
    { key: 'loopR', name: '城下町周遊巴士・右迴（紅色）', route: '金澤站東口 7 號月台 → 近江町市場 → 橋場町（東茶屋街）→ 兼六園下・金澤城 → 廣坂（21 世紀美術館）',
      time: '約 15 分一班，8:30–18:00，繞一圈約 40–45 分', price: '¥220', pay: '可刷 Suica，下車付款',
      note: '從金澤站：近江町市場約 5–6 分、東茶屋街約 12 分、兼六園／金澤城約 18 分、21 世紀美術館約 21 分。兼六園、金澤城、美術館搭這個方向。' },
    { key: 'loopL', name: '城下町周遊巴士・左迴（綠色）', route: '金澤站東口 7 號月台 → 近江町市場 → 南町・尾山神社 → 香林坊 → 片町',
      time: '約 20 分一班，8:38–17:58', price: '¥220', pay: '可刷 Suica，下車付款',
      note: '從金澤站：尾山神社約 8 分、香林坊約 10 分（長町武家屋敷再走約 5 分）、片町約 12 分。搭錯方向會繞很久。' },
    { key: 'pass', name: '金澤市內 1 日自由乘車券', route: '周遊巴士、Flat 巴士、指定區域路線巴士', price: '¥800',
      pay: '車上不賣，要先買',
      note: '周遊巴士搭 4 次以上回本。點燈巴士不能用。購買：金澤站東口 7 號月台附近北鐵集團詢問處（7:00–19:00）、西口巴士總站 4 號月台附近北陸鐵道售票中心（7:00–19:30）。出示可享市內 27 處設施優惠（如 21 世紀美術館）。下車時出示印有日期的那面。' },
    { key: 'light', name: '金澤點燈巴士（夜間，週六）', route: '金澤站東口 7 號月台 → 金澤城、兼六園下、21 世紀美術館、主計町茶屋街',
      time: '每週六，19:00–21:40，約 20 分一班', price: '¥300', pay: '一日券不能用；IC 卡、信用卡感應出發前再確認',
      note: '12/19（六）晚上可以搭。' },
    { key: 'tips', name: '巴士搭乘提醒',
      note: '台灣悠遊卡、一卡通不能用。機台通常不收 5,000、10,000 日圓鈔，備 1,000 日圓鈔。後門上車、前門下車，快到站按鈴。巴士幾乎沒有放行李的空間。金澤站和百番街一帶約有 892 個投幣置物櫃（約 ¥500–1,100），大型櫃容易客滿。' }
  ],

  hotel: 'hotel',

  places: {
    komatsu:   { name: '小松機場', cat: 'transport', q: '小松空港' , ll: [36.3946, 136.4069] },
    stationW:  { name: '金澤站西口（機場巴士）', cat: 'transport', q: '金沢駅 西口 バス乗り場' , ll: [36.5782, 136.6466] },
    hotel:     { name: 'Smile Hotel Premium 金澤', cat: 'hotel', q: 'スマイルホテルプレミアム金沢', note: '暫定' },
    owndays:   { name: 'OWNDAYS 香林坊', cat: 'shop', hours: '10:00–20:00', q: 'OWNDAYS 香林坊' , ll: [36.5612, 136.6538] , stop: { name: '香林坊', how: '周遊巴士左迴', min: '10', cost: '¥220' } },
    jade:      { name: '肉匠 Jade 金澤', cat: 'food', q: '肉匠 Jade 金沢' },
    kenrokuen: { name: '兼六園', cat: 'sight', note: '冬季雪吊', q: '兼六園' , ll: [36.5624, 136.6626] , stop: { name: '兼六園下', how: '周遊巴士右迴', min: '18', cost: '¥220' } },
    castle:    { name: '金澤城公園', cat: 'sight', q: '金沢城公園' , ll: [36.5652, 136.6594] , stop: { name: '兼六園下（石川門向い）', how: '周遊巴士右迴', min: '18', cost: '¥220' } },
    museum:    { name: '金澤 21 世紀美術館', cat: 'sight', hours: '週五開到 20:00', q: '金沢21世紀美術館' , ll: [36.5608, 136.6583] , stop: { name: '廣坂', how: '周遊巴士右迴', min: '21', cost: '¥220' } },
    nagamachi: { name: '長町武家屋敷', cat: 'sight', q: '長町武家屋敷跡' , ll: [36.5628, 136.6505] , stop: { name: '香林坊', how: '周遊巴士左迴', min: '10', cost: '¥220', note: '下車再走約 5 分' } },
    higashide: { name: '東出珈琲店', cat: 'cafe', addr: '十間町 42', hours: '9:00–18:00', closed: '週三、週日', note: '起司舒芙蕾、布丁', q: '東出珈琲店 金沢' , ll: [36.5697, 136.6556] , stop: { name: '武藏之辻', how: '周遊巴士（左右迴都可）', min: '6', cost: '¥220' } },
    oyama:     { name: '尾山神社', cat: 'sight', q: '尾山神社' , ll: [36.5655, 136.6553] , stop: { name: '南町・尾山神社', how: '周遊巴士左迴', min: '8', cost: '¥220' } },
    daimyo:    { name: '加賀料理 大名茶家', cat: 'food', addr: '此花町 7-5', hours: '午餐 11:30–14:30（L.O. 13:45）', price: '迷你會席「友禪」¥2,530', note: '必點：鴨治部煮、寒鰤生魚片', q: '大名茶家 金沢' , ll: [36.5745, 136.6527] },
    tsuchiya:  { name: '土家', cat: 'cafe', addr: '主計町 2-3', hours: '待確認', note: '百年町家咖啡廳', q: '土家 主計町 金沢' , ll: [36.5717, 136.6612] , stop: { name: '橋場町', how: '周遊巴士右迴', min: '12', cost: '¥220' } },
    manten:    { name: '滿天の湯 金澤店', cat: 'sight', note: '溫泉', q: '満天の湯 金沢店' },
    uguisu:    { name: '麵屋鶯', cat: 'food', addr: '片町 1-5-32', hours: '18:00–02:00', closed: '週日', pay: '只收現金', q: '麺屋 鶯 金沢' , ll: [36.5603, 136.6519] , stop: { name: '片町', how: '周遊巴士左迴', min: '12', cost: '¥220' } },
    plaza:     { name: 'プラザ樹', cat: 'cafe', addr: '尾山町 6-22', hours: '9:00–17:00', closed: '週六、週日', note: '昭和純喫茶', q: 'プラザ樹 金沢' , ll: [36.5659, 136.6545] },
    mamezara:  { name: '豆皿茶屋', cat: 'food', addr: '金澤城公園 鶴之丸休憩館', hours: '11:00–16:00', price: '姬皿御膳 ¥2,200', q: '豆皿茶屋 金沢城' , ll: [36.5641, 136.6601] , stop: { name: '兼六園下（石川門向い）', how: '周遊巴士右迴', min: '18', cost: '¥220', note: '在金澤城公園內' } },
    fumuroya:  { name: '加賀麩 不室屋 金澤百番街店', cat: 'souvenir', addr: '金澤站內', note: '伴手禮', q: '不室屋 金沢百番街' , ll: [36.5778, 136.6484] , stop: { name: '金澤站內', how: '步行', min: '', cost: '' } },
    morimori:  { name: 'もりもり寿司', cat: 'food', note: '可吃到比較少見的品項', q: 'もりもり寿し 金沢' },
    lemusee:   { name: 'Le Musée de H', cat: 'cafe', note: '甜點有層次', q: 'Le Musee de H 金沢' },
    manpuku:   { name: '能登牛 萬福', cat: 'food', q: '能登牛 萬福 金沢' },
    sugi:      { name: 'SUGI 藥局 片町 KIRARA 店', cat: 'shop', q: 'スギ薬局 片町きらら' , ll: [36.5604, 136.6513] , stop: { name: '片町', how: '周遊巴士左迴', min: '12', cost: '¥220' } }
  },

  days: [
    { date: '2026-12-17', title: '', items: [
      { place: 'komatsu', time: '12:15', note: 'IT294 抵達' },
      { name: '機場巴士 → 金澤站西口', place: 'komatsu', note: '1 號乘車處，約 40 分，¥1,400，不收 Suica' }
    ]},
    { date: '2026-12-18', title: '', items: [] },
    { date: '2026-12-19', title: '', items: [] },
    { date: '2026-12-20', title: '', items: [
      { name: '機場巴士 → 小松機場', place: 'stationW', time: '10:00', note: '金澤站西口，¥1,400 現金' },
      { place: 'komatsu', time: '13:05', note: 'IT295 起飛，15:25 抵達高雄' }
    ]}
  ],

  // 確定要去、日期未定（App 內「待排」）
  pool: [],

  // 伴手禮／可吃／可能要去 的預設內容（App 內可新增、編輯、刪除）
  extras: {
    souvenir: ['fumuroya'],
    eat: ['morimori', 'lemusee', 'manpuku'],
    maybe: ['sugi']
  },

  checklist: [
    '護照（效期 6 個月以上）',
    '登機資訊 IT294 / IT295',
    '日圓現金（機場巴士 ¥1,400 × 2、麵屋鶯只收現金）',
    '信用卡',
    'eSIM／網卡',
    '飯店訂房確認',
    '目前的眼鏡／度數資料（OWNDAYS 配眼鏡）',
    '保暖外套、手套、圍巾',
    '防滑好走的鞋、雨具',
    '行動電源、充電線',
    '溫泉用品（毛巾可現場租借再確認）',
    '常備藥'
  ]
};
