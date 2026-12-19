const STORAGE_KEY = "circle_planner_state_v1";

// トータルテーマ＆カラーパレット定義
const PRESET_PALETTES = [
  { id: "pastel",   name: "パステル",     accent: "#6366f1", accentSecondary: "#ec4899", colors: ["#818cf8", "#34d399", "#fbbf24", "#f472b6", "#94a3b8"] },
  { id: "standard", name: "スタンダード", accent: "#2563eb", accentSecondary: "#06b6d4", colors: ["#3b82f6", "#10b981", "#f59e0b", "#ec4899", "#64748b"] },
  { id: "earth",    name: "アース",       accent: "#92400e", accentSecondary: "#65a30d", colors: ["#78716c", "#65a30d", "#d97706", "#b45309", "#a8a29e"] },
  { id: "vivid",    name: "ビビッド",     accent: "#7c3aed", accentSecondary: "#f97316", colors: ["#8b5cf6", "#06b6d4", "#f97316", "#f43f5e", "#71717a"] },
  { id: "mono",     name: "モノトーン",   accent: "#1e293b", accentSecondary: "#64748b", colors: ["#1e293b", "#475569", "#64748b", "#94a3b8", "#cbd5e1"] }
];

// 標準1日テンプレート（5パターン）
function createDefaultDayTemplates() {
  return [
    {
      id: "dtpl_1",
      name: "大学＋バイトの日",
      memo: "学業とバイトの両立DAY",
      events: [
        { title: "睡眠", startMin: 30, endMin: 450, tagId: "tag_sleep", isOverlay: false },
        { title: "大学講義", startMin: 540, endMin: 900, tagId: "tag_study", isOverlay: false },
        { title: "バイト", startMin: 1020, endMin: 1320, tagId: "tag_work", isOverlay: false }
      ]
    },
    {
      id: "dtpl_2",
      name: "全休・自習集中",
      memo: "課題＆資格に集中！",
      events: [
        { title: "睡眠", startMin: 0, endMin: 480, tagId: "tag_sleep", isOverlay: false },
        { title: "午前集中タイム", startMin: 540, endMin: 750, tagId: "tag_study", isOverlay: false },
        { title: "昼食・休憩", startMin: 750, endMin: 810, tagId: "tag_life", isOverlay: false },
        { title: "午後自習", startMin: 840, endMin: 1080, tagId: "tag_study", isOverlay: false },
        { title: "運動・散歩", startMin: 1080, endMin: 1140, tagId: "tag_life", isOverlay: false }
      ]
    },
    {
      id: "dtpl_3",
      name: "休日ゆったり",
      memo: "しっかり回復する日",
      events: [
        { title: "たっぷり睡眠", startMin: 60, endMin: 600, tagId: "tag_sleep", isOverlay: false },
        { title: "家事・買い出し", startMin: 660, endMin: 780, tagId: "tag_life", isOverlay: false },
        { title: "趣味・リラックス", startMin: 840, endMin: 1140, tagId: "tag_play", isOverlay: false },
        { title: "映画・動画", startMin: 1200, endMin: 1350, tagId: "tag_play", isOverlay: false }
      ]
    },
    {
      id: "dtpl_4",
      name: "テスト前追い込み",
      memo: "過去問＆暗記に全振り",
      events: [
        { title: "睡眠", startMin: 90, endMin: 450, tagId: "tag_sleep", isOverlay: false },
        { title: "午前テスト対策", startMin: 510, endMin: 750, tagId: "tag_study", isOverlay: false },
        { title: "午後演習", startMin: 810, endMin: 1110, tagId: "tag_study", isOverlay: false },
        { title: "夜復習", startMin: 1170, endMin: 1410, tagId: "tag_study", isOverlay: false }
      ]
    },
    {
      id: "dtpl_5",
      name: "遊び満喫DAY",
      memo: "友達とお出かけ！",
      events: [
        { title: "睡眠", startMin: 60, endMin: 510, tagId: "tag_sleep", isOverlay: false },
        { title: "お出かけ準備・移動", startMin: 540, endMin: 660, tagId: "tag_life", isOverlay: false },
        { title: "ランチ＆お出かけ", startMin: 660, endMin: 1080, tagId: "tag_play", isOverlay: false },
        { title: "夜ご飯・遊び", startMin: 1080, endMin: 1320, tagId: "tag_play", isOverlay: false }
      ]
    }
  ];
}

// 初期サンプルデータ生成
function createDefaultState() {
  const today = getTodayStr();
  const week = getWeekDates(today);
  const [sun, mon, tue, wed, thu, fri, sat] = week;

  return {
    settings: {
      uiStyle: "modern",
      themeMode: "light",
      activePaletteId: "pastel",
      accentColor: "#6366f1",
      accentSecondary: "#ec4899",
      dayStartHour: 0,
      donutRatio: 0.45,
      centerDisplay: "memo",
      labelDisplay: "title_time",
      snapMinutes: 15
    },
    customPalettes: [],
    tags: [
      { id: "tag_sleep", name: "睡眠", color: "#818cf8", icon: "bedtime", isSystem: false },
      { id: "tag_study", name: "大学・学習", color: "#34d399", icon: "school", isSystem: false },
      { id: "tag_work",  name: "バイト・仕事", color: "#fbbf24", icon: "work", isSystem: false },
      { id: "tag_play",  name: "趣味・遊び", color: "#f472b6", icon: "sports_esports", isSystem: false },
      { id: "tag_life",  name: "生活・移動", color: "#94a3b8", icon: "directions_walk", isSystem: true }
    ],
    templates: [
      { id: "tpl_1", title: "睡眠 (7h)", startMin: 0, endMin: 420, tagId: "tag_sleep" },
      { id: "tpl_2", title: "大学講義", startMin: 540, endMin: 870, tagId: "tag_study" },
      { id: "tpl_3", title: "バイト", startMin: 1020, endMin: 1260, tagId: "tag_work" },
      { id: "tpl_4", title: "夜更かしゲーム", startMin: 1380, endMin: 120, tagId: "tag_play" }
    ],
    dayTemplates: createDefaultDayTemplates(),
    weekTemplates: [],
    days: {
      [sun]: {
        memo: "来週に向けて整える日",
        events: [
          { id: "su1", groupId: null, title: "睡眠", startMin: 30, endMin: 480, tagId: "tag_sleep", memo: "", isOverlay: false },
          { id: "su2", groupId: null, title: "部屋片付け・買い出し", startMin: 600, endMin: 780, tagId: "tag_life", memo: "", isOverlay: false },
          { id: "su3", groupId: null, title: "課題まとめ", startMin: 840, endMin: 1080, tagId: "tag_study", memo: "", isOverlay: false },
          { id: "su4", groupId: null, title: "リラックス・早寝", startMin: 1200, endMin: 1380, tagId: "tag_life", memo: "", isOverlay: false }
        ]
      },
      [mon]: {
        memo: "週明けの授業スタート",
        events: [
          { id: "m1", groupId: null, title: "睡眠", startMin: 30, endMin: 450, tagId: "tag_sleep", memo: "", isOverlay: false },
          { id: "m2", groupId: null, title: "大学講義", startMin: 540, endMin: 900, tagId: "tag_study", memo: "", isOverlay: false },
          { id: "m3", groupId: null, title: "カフェバイト", startMin: 1020, endMin: 1320, tagId: "tag_work", memo: "", isOverlay: false }
        ]
      },
      [tue]: {
        memo: "課題とサークル",
        events: [
          { id: "tu1", groupId: null, title: "睡眠", startMin: 60, endMin: 480, tagId: "tag_sleep", memo: "", isOverlay: false },
          { id: "tu2", groupId: null, title: "ゼミ・課題", startMin: 600, endMin: 930, tagId: "tag_study", memo: "", isOverlay: false },
          { id: "tu3", groupId: null, title: "サークル活動", startMin: 1050, endMin: 1260, tagId: "tag_play", memo: "", isOverlay: false }
        ]
      },
      [wed]: {
        memo: "水曜はバイト後にゲーム！",
        events: [
          { id: "w1", groupId: null, title: "睡眠", startMin: 30, endMin: 450, tagId: "tag_sleep", memo: "", isOverlay: false },
          { id: "w2", groupId: null, title: "大学講義", startMin: 540, endMin: 840, tagId: "tag_study", memo: "", isOverlay: false },
          { id: "w3", groupId: null, title: "バイト", startMin: 960, endMin: 1260, tagId: "tag_work", memo: "", isOverlay: false },
          { id: "w4", groupId: "grp_sample_1", title: "夜更かしゲーム", startMin: 1380, endMin: 1440, tagId: "tag_play", memo: "ランクマ", isOverlay: false, isContinuedNext: true, isContinuedPrev: false }
        ]
      },
      [thu]: {
        memo: "ちょっと寝坊した木曜日",
        events: [
          { id: "th0", groupId: "grp_sample_1", title: "夜更かしゲーム", startMin: 0, endMin: 120, tagId: "tag_play", memo: "ランクマ", isOverlay: false, isContinuedNext: false, isContinuedPrev: true },
          { id: "th1", groupId: null, title: "睡眠", startMin: 120, endMin: 540, tagId: "tag_sleep", memo: "", isOverlay: false },
          { id: "th2", groupId: null, title: "午後講義", startMin: 780, endMin: 1050, tagId: "tag_study", memo: "", isOverlay: false },
          { id: "th3", groupId: null, title: "読書・自習", startMin: 1140, endMin: 1320, tagId: "tag_study", memo: "", isOverlay: false }
        ]
      },
      [fri]: {
        memo: "華金！友達とご飯",
        events: [
          { id: "f1", groupId: null, title: "睡眠", startMin: 30, endMin: 450, tagId: "tag_sleep", memo: "", isOverlay: false },
          { id: "f2", groupId: null, title: "大学講義", startMin: 540, endMin: 870, tagId: "tag_study", memo: "", isOverlay: false },
          { id: "f3", groupId: "grp_sample_2", title: "友達と飲み＆カラオケ", startMin: 1140, endMin: 1440, tagId: "tag_play", memo: "", isOverlay: false, isContinuedNext: true, isContinuedPrev: false }
        ]
      },
      [sat]: {
        memo: "休日は自分の時間を満喫",
        events: [
          { id: "sa0", groupId: "grp_sample_2", title: "友達と飲み＆カラオケ", startMin: 0, endMin: 90, tagId: "tag_play", memo: "", isOverlay: false, isContinuedNext: false, isContinuedPrev: true },
          { id: "sa1", groupId: null, title: "休日睡眠", startMin: 90, endMin: 570, tagId: "tag_sleep", memo: "8時間睡眠", isOverlay: false },
          { id: "sa2", groupId: null, title: "通学・移動", startMin: 660, endMin: 720, tagId: "tag_life", memo: "", isOverlay: false },
          { id: "sa3", groupId: null, title: "英語リスニング", startMin: 660, endMin: 720, tagId: "tag_study", memo: "移動中", isOverlay: true },
          { id: "sa4", groupId: null, title: "カフェ＆ショッピング", startMin: 720, endMin: 1020, tagId: "tag_play", memo: "", isOverlay: false },
          { id: "sa5", groupId: null, title: "映画鑑賞", startMin: 1140, endMin: 1350, tagId: "tag_play", memo: "", isOverlay: false }
        ]
      }
    }
  };
}