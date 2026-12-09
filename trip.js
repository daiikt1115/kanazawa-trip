// ===== 金澤旅行資料（預設值）=====
// App 第一次打開時會複製這份到手機；之後在 App 內的修改存在手機裡。
// 改完這個檔案後，若要套用到手機：App →「更多」→「重設為預設行程」。
// who：'both' 兩人、'a' 我、'b' 朋友
// ll：[緯度, 經度]，分布圖用（大概位置，可在 App 內修正）

const TRIP = {
  version: 1,
  title: '金澤・日本',
  start: '2026-12-17',
  end: '2026-12-20',
  defaultNames: ['我', '朋友'],
  defaultRate: 0.21, // 1 日圓 = ? 台幣，出發前請在「花費」頁更新

  flights: [
    { label: '去程', no: 'IT294', date: '2026-12-17', from: '高雄', dep: '08:15', to: '小松', arr: '12:15' },
    { label: '回程', no: 'IT295', date: '2026-12-20', from: '小松', dep: '13:05', to: '高雄', arr: '15:25' }
  ],

  // 交通資訊（App 第一次打開時複製一份，之後可在 App 內新增、編輯）
  transport: [
    { name: '機場巴士（去程）', route: '小松機場 1 號乘車處 → 金澤站西口', time: '約 40 分', price: '¥1,400', pay: '不收 Suica，請備現金' },
    { name: '機場巴士（回程）', route: '金澤站西口 → 小松機場', time: '約 40 分', price: '¥1,400', pay: '不收 Suica，請備現金', note: '12/20 約 10:00 搭' }
  ],

  hotel: 'hotel',

  places: {
    komatsu:   { name: '小松機場', cat: 'transport', q: '小松空港' , ll: [36.3946, 136.4069] },
    stationW:  { name: '金澤站西口（機場巴士）', cat: 'transport', q: '金沢駅 西口 バス乗り場' , ll: [36.5782, 136.6466] },
    hotel:     { name: 'Smile Hotel Premium 金澤', cat: 'hotel', q: 'スマイルホテルプレミアム金沢', note: '暫定' },
    owndays:   { name: 'OWNDAYS 香林坊', cat: 'shop', hours: '10:00–20:00', q: 'OWNDAYS 香林坊' , ll: [36.5612, 136.6538] },
    jade:      { name: '肉匠 Jade 金澤', cat: 'food', q: '肉匠 Jade 金沢' },
    kenrokuen: { name: '兼六園', cat: 'sight', note: '冬季雪吊', q: '兼六園' , ll: [36.5624, 136.6626] },
    castle:    { name: '金澤城公園', cat: 'sight', q: '金沢城公園' , ll: [36.5652, 136.6594] },
    museum:    { name: '金澤 21 世紀美術館', cat: 'sight', hours: '週五開到 20:00', q: '金沢21世紀美術館' , ll: [36.5608, 136.6583] },
    nagamachi: { name: '長町武家屋敷', cat: 'sight', q: '長町武家屋敷跡' , ll: [36.5628, 136.6505] },
    higashide: { name: '東出珈琲店', cat: 'cafe', addr: '十間町 42', hours: '9:00–18:00', closed: '週三、週日', note: '起司舒芙蕾、布丁', q: '東出珈琲店 金沢' , ll: [36.5697, 136.6556] },
    oyama:     { name: '尾山神社', cat: 'sight', q: '尾山神社' , ll: [36.5655, 136.6553] },
    daimyo:    { name: '加賀料理 大名茶家', cat: 'food', addr: '此花町 7-5', hours: '午餐 11:30–14:30（L.O. 13:45）', price: '迷你會席「友禪」¥2,530', note: '必點：鴨治部煮、寒鰤生魚片', q: '大名茶家 金沢' , ll: [36.5745, 136.6527] },
    tsuchiya:  { name: '土家', cat: 'cafe', addr: '主計町 2-3', hours: '待確認', note: '百年町家咖啡廳', q: '土家 主計町 金沢' , ll: [36.5717, 136.6612] },
    manten:    { name: '滿天の湯 金澤店', cat: 'sight', note: '溫泉', q: '満天の湯 金沢店' },
    uguisu:    { name: '麵屋鶯', cat: 'food', addr: '片町 1-5-32', hours: '18:00–02:00', closed: '週日', pay: '只收現金', q: '麺屋 鶯 金沢' , ll: [36.5603, 136.6519] },
    plaza:     { name: 'プラザ樹', cat: 'cafe', addr: '尾山町 6-22', hours: '9:00–17:00', closed: '週六、週日', note: '昭和純喫茶', q: 'プラザ樹 金沢' , ll: [36.5659, 136.6545] },
    mamezara:  { name: '豆皿茶屋', cat: 'food', addr: '金澤城公園 鶴之丸休憩館', hours: '11:00–16:00', price: '姬皿御膳 ¥2,200', q: '豆皿茶屋 金沢城' , ll: [36.5641, 136.6601] },
    fumuroya:  { name: '加賀麩 不室屋 金澤百番街店', cat: 'shop', addr: '金澤站內', note: '伴手禮', q: '不室屋 金沢百番街' , ll: [36.5778, 136.6484] },
    morimori:  { name: 'もりもり寿司', cat: 'food', note: '可吃到比較少見的品項', q: 'もりもり寿し 金沢' },
    lemusee:   { name: 'Le Musée de H', cat: 'cafe', note: '甜點有層次', q: 'Le Musee de H 金沢' },
    manpuku:   { name: '能登牛 萬福', cat: 'food', q: '能登牛 萬福 金沢' },
    sugi:      { name: 'SUGI 藥局 片町 KIRARA 店', cat: 'shop', q: 'スギ薬局 片町きらら' , ll: [36.5604, 136.6513] }
  },

  days: [
    { date: '2026-12-17', title: '抵達・香林坊', items: [
      { place: 'komatsu', time: '12:15', note: 'IT294 抵達' },
      { name: '機場巴士 → 金澤站西口', place: 'komatsu', note: '1 號乘車處，約 40 分，¥1,400，不收 Suica' },
      { name: '下飛機先吃東西' },
      { name: '放行李', place: 'hotel' },
      { name: '配眼鏡', place: 'owndays' },
      { name: '晚餐', place: 'jade' }
    ]},
    { date: '2026-12-18', title: '兼六園・美術館', items: [
      { place: 'kenrokuen', note: '看雪吊' },
      { place: 'castle' },
      { place: 'museum', note: '週五開到 20:00，可排傍晚' },
      { place: 'nagamachi' }
    ]},
    { date: '2026-12-19', title: '分開行動・溫泉', items: [
      { name: '剪頭髮', who: 'b' },
      { place: 'higashide', who: 'a', time: '9:00', note: '朋友剪頭髮時去' },
      { place: 'oyama', who: 'a' },
      { name: '午餐', place: 'daimyo', who: 'a', time: '11:30' },
      { place: 'tsuchiya', who: 'a' },
      { name: '一起泡溫泉', place: 'manten' }
    ]},
    { date: '2026-12-20', title: '回程', items: [
      { name: '機場巴士 → 小松機場', place: 'stationW', time: '10:00', note: '金澤站西口，¥1,400 現金' },
      { place: 'komatsu', time: '13:05', note: 'IT295 起飛，15:25 抵達高雄' }
    ]}
  ],

  // 確定要去、日期未定
  pool: [
    { place: 'uguisu', note: '週日休 → 12/17–12/19 晚上' },
    { place: 'plaza', note: '週六日休 → 只能 12/17 或 12/18' },
    { place: 'mamezara', note: '在金澤城公園內，可配 12/18' },
    { place: 'fumuroya', note: '金澤站內，可排 12/20 搭巴士前' }
  ],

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
