const STORAGE_KEY = "circle_planner_state_v1";

// ==========================================
// トータルテーマ＆カラーパレット定義
// ==========================================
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

// ==========================================
// 日付・時刻ユーティリティ（日曜始まり統一）
// ==========================================
function getTodayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function addDays(dateStr, diff) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d + diff);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

// 日曜日始まりの7日間を返す
function getWeekDates(baseDateStr) {
  const [y, m, d] = baseDateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const day = dt.getDay(); // 0:日曜 〜 6:土曜
  const sunday = addDays(baseDateStr, -day);
  return Array.from({ length: 7 }, (_, i) => addDays(sunday, i));
}

function timeStrToMin(str) {
  const [h, m] = str.split(":").map(Number);
  return h * 60 + m;
}

function minToTimeStr(min) {
  const clamped = Math.max(0, Math.min(1440, Math.round(min)));
  if (clamped === 1440) return "24:00";
  const h = String(Math.floor(clamped / 60)).padStart(2, "0");
  const m = String(clamped % 60).padStart(2, "0");
  return `${h}:${m}`;
}

function minToInputTimeStr(min) {
  if (min >= 1440) return "23:59";
  return minToTimeStr(min);
}

function formatDuration(minutes) {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m}分`;
  if (m === 0) return `${h}時間`;
  return `${h}時間${m}分`;
}

// ==========================================
// 初期サンプルデータ生成
// ==========================================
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

// ==========================================
// 状態管理 & Undo履歴スタック
// ==========================================
let appState = loadState();
let undoStack = [];
let currentDate = getTodayStr();
let currentView = "day";
let reportScope = "day";
let selectedTagId = appState.tags[0].id;

let hitRegions = [];
let badgeHitRegions = [];
let handleHitRegions = [];
let weekHitRegions = [];
let weekDayHitBoxes = [];
let weekBridgeHitPaths = []; // 週間ブリッジ線の当たり判定用

let hoveredGroupId = null;
let hoveredEventId = null;
let selectedEventId = null;

let repeatMode = "single";
let miniCalYearMonth = { year: Number(currentDate.slice(0, 4)), month: Number(currentDate.slice(5, 7)) };
let multiSelectedDates = new Set();

let dragState = {
  mode: "none",
  anchorMin: null,
  currentMin: null,
  cumulativeDelta: 0,
  lastRawAngle: null,
  targetEvent: null
};

let lastShareDataUrl = null;
let pendingTemplate = null;
let activeDayTemplate = null; // 適用/編集中の1日テンプレ

function pushUndoSnapshot() {
  undoStack.push(JSON.stringify(appState));
  if (undoStack.length > 30) undoStack.shift();
  updateUndoButton();
}

function execUndo() {
  if (undoStack.length === 0) return;
  const prevJson = undoStack.pop();
  appState = JSON.parse(prevJson);
  selectedEventId = null;
  saveState();
  updateUndoButton();
  refreshAll();
}

function updateUndoButton() {
  const btn = document.getElementById("btnUndo");
  if (btn) btn.disabled = undoStack.length === 0;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (!parsed.customPalettes) parsed.customPalettes = [];
      if (!parsed.dayTemplates) parsed.dayTemplates = createDefaultDayTemplates();
      if (!parsed.weekTemplates) parsed.weekTemplates = [];
      if (!parsed.settings.accentColor) parsed.settings.accentColor = "#6366f1";
      if (!parsed.settings.accentSecondary) parsed.settings.accentSecondary = "#ec4899";
      return parsed;
    }
  } catch (e) {
    console.error("Failed to load state:", e);
  }
  const def = createDefaultState();
  saveState(def);
  return def;
}

function saveState(state = appState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getDayData(dateStr) {
  if (!appState.days[dateStr]) {
    appState.days[dateStr] = { memo: "", events: [] };
  }
  return appState.days[dateStr];
}

function applyVisualTheme() {
  const html = document.documentElement;
  html.setAttribute("data-ui-style", appState.settings.uiStyle || "modern");
  html.setAttribute("data-theme", appState.settings.themeMode || "light");

  const accent = appState.settings.accentColor || "#6366f1";
  const accentSec = appState.settings.accentSecondary || accent;
  html.style.setProperty("--accent", accent);
  html.style.setProperty("--accent-secondary", accentSec);

  if (appState.settings.activePaletteId === "mono") {
    if (appState.settings.themeMode === "dark") {
      html.style.setProperty("--bg-main", "#09090b");
      html.style.setProperty("--bg-card", "#18181b");
      html.style.setProperty("--bg-sub", "#27272a");
    } else {
      html.style.setProperty("--bg-main", "#f4f4f5");
      html.style.setProperty("--bg-card", "#ffffff");
      html.style.setProperty("--bg-sub", "#e4e4e7");
    }
  } else {
    html.style.removeProperty("--bg-main");
    html.style.removeProperty("--bg-card");
    html.style.removeProperty("--bg-sub");
  }
}

// ==========================================
// 1日の区切り時刻（dayStartHour）オフセット抽出
// ==========================================
function getEffectiveDayEvents(dateStr) {
  const startOffset = (appState.settings.dayStartHour || 0) * 60;
  const todayEvents = getDayData(dateStr).events || [];

  if (startOffset === 0) {
    return todayEvents.map((ev) => ({
      ...ev,
      effStartMin: ev.startMin,
      effEndMin: ev.endMin,
      sourceDate: dateStr
    }));
  }

  const nextDateStr = addDays(dateStr, 1);
  const nextEvents = getDayData(nextDateStr).events || [];
  const result = [];

  todayEvents.forEach((ev) => {
    const s = Math.max(ev.startMin, startOffset);
    const e = Math.min(ev.endMin, 1440);
    if (e > s) {
      result.push({
        ...ev,
        effStartMin: s - startOffset,
        effEndMin: e - startOffset,
        sourceDate: dateStr
      });
    }
  });

  nextEvents.forEach((ev) => {
    const s = Math.max(ev.startMin, 0);
    const e = Math.min(ev.endMin, startOffset);
    if (e > s) {
      result.push({
        ...ev,
        effStartMin: s + (1440 - startOffset),
        effEndMin: e + (1440 - startOffset),
        sourceDate: nextDateStr
      });
    }
  });

  return result;
}

// ==========================================
// 重複自動外周退避
// ==========================================
function pushOverlappingInnerToOuter(events, targetStart, targetEnd, excludeId = null) {
  events.forEach((ev) => {
    if (ev.id === excludeId) return;
    if (!ev.isOverlay) {
      if (ev.endMin > targetStart && ev.startMin < targetEnd) {
        ev.isOverlay = true;
      }
    }
  });
}

function saveEventWithCrossDay(dateStr, payload, editTargetEvent = null, updateLinkedGroup = false) {
  if (editTargetEvent) {
    if (editTargetEvent.groupId && updateLinkedGroup) {
      [addDays(dateStr, -1), dateStr, addDays(dateStr, 1)].forEach((d) => {
        const dayObj = getDayData(d);
        dayObj.events = dayObj.events.filter((e) => e.groupId !== editTargetEvent.groupId);
      });
    } else {
      const dayObj = getDayData(dateStr);
      dayObj.events = dayObj.events.filter((e) => e.id !== editTargetEvent.id);
    }
  }

  const { title, startMin, endMin, tagId, memo, isOverlay } = payload;

  if (endMin <= startMin) {
    const groupId = "grp_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5);
    const nextDate = addDays(dateStr, 1);

    const day1 = getDayData(dateStr);
    if (!isOverlay) pushOverlappingInnerToOuter(day1.events, startMin, 1440);
    day1.events.push({
      id: "ev_" + Date.now() + "_1_" + Math.random().toString(36).slice(2, 5),
      groupId,
      title,
      startMin,
      endMin: 1440,
      tagId,
      memo,
      isOverlay,
      isContinuedNext: true,
      isContinuedPrev: false
    });

    if (endMin > 0) {
      const day2 = getDayData(nextDate);
      if (!isOverlay) pushOverlappingInnerToOuter(day2.events, 0, endMin);
      day2.events.push({
        id: "ev_" + Date.now() + "_2_" + Math.random().toString(36).slice(2, 5),
        groupId,
        title,
        startMin: 0,
        endMin,
        tagId,
        memo,
        isOverlay,
        isContinuedNext: false,
        isContinuedPrev: true
      });
    }
  } else {
    const day1 = getDayData(dateStr);
    if (!isOverlay) pushOverlappingInnerToOuter(day1.events, startMin, endMin);
    day1.events.push({
      id: "ev_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5),
      groupId: null,
      title,
      startMin,
      endMin,
      tagId,
      memo,
      isOverlay,
      isContinuedNext: false,
      isContinuedPrev: false
    });
  }
}

// ==========================================
// 1日ビュー Canvas 描画（多重外周レーン自動拡張 ＋ 灰色時刻点線ガイド）
// ==========================================
function assignOverlayLanes(overlayEvents) {
  // 重なり合う外周予定を lane 0, 1, 2, ... に自動割り当て
  const sorted = [...overlayEvents].sort((a, b) => a.effStartMin - b.effStartMin);
  const laneEnds = [];
  const laneMap = new Map();

  sorted.forEach((ev) => {
    let placedLane = -1;
    for (let i = 0; i < laneEnds.length; i++) {
      if (ev.effStartMin >= laneEnds[i]) {
        placedLane = i;
        laneEnds[i] = ev.effEndMin;
        break;
      }
    }
    if (placedLane === -1) {
      placedLane = laneEnds.length;
      laneEnds.push(ev.effEndMin);
    }
    laneMap.set(ev.id, placedLane);
  });

  return { laneMap, totalLanes: laneEnds.length };
}

function drawDayChartToContext(ctx, size, targetDateStr, options = {}) {
  const isDark = appState.settings.themeMode === "dark" && !options.forceLight;
  const accentColor = appState.settings.accentColor || "#6366f1";
  const cx = size / 2;
  const cy = size / 2;

  const effectiveEvents = getEffectiveDayEvents(targetDateStr);
  const innerEvents = effectiveEvents.filter((e) => !e.isOverlay);
  const overlayEvents = effectiveEvents.filter((e) => e.isOverlay);
  const { laneMap, totalLanes } = assignOverlayLanes(overlayEvents);

  // 多重リング数に応じてベース半径を自動縮小し、外周と時刻ラベルの余白を確保
  const laneThickness = Math.max(10, Math.min(18, size * 0.032));
  const laneGap = 4;
  const baseScale = Math.max(0.24, 0.315 - Math.max(0, totalLanes - 1) * 0.032);
  const outerRadius = size * baseScale;
  const innerRadius = outerRadius * (appState.settings.donutRatio ?? 0.45);
  const maxOuterEdge = totalLanes > 0
    ? outerRadius + laneGap + totalLanes * (laneThickness + laneGap)
    : outerRadius;

  const startOffsetHour = appState.settings.dayStartHour || 0;
  const labelDisplay = appState.settings.labelDisplay || "title_time";
  const centerDisplay = appState.settings.centerDisplay || "memo";
  const dayData = getDayData(targetDateStr);

  const regions = [];
  const badges = [];
  const handles = [];
  const callouts = [];

  // 1. ベース円
  ctx.beginPath();
  ctx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
  if (innerRadius > 0) ctx.arc(cx, cy, innerRadius, 0, Math.PI * 2, true);
  ctx.fillStyle = isDark ? "#334155" : "#f1f5f9";
  ctx.fill();

  // 2. 1時間ごとの補助線
  ctx.save();
  for (let h = 0; h < 24; h++) {
    const angle = (h / 24) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * innerRadius, cy + Math.sin(angle) * innerRadius);
    ctx.lineTo(cx + Math.cos(angle) * outerRadius, cy + Math.sin(angle) * outerRadius);
    ctx.strokeStyle = isDark
      ? (h % 6 === 0 ? "#64748b" : "#475569")
      : (h % 6 === 0 ? "#cbd5e1" : "#e2e8f0");
    ctx.lineWidth = h % 6 === 0 ? 1.5 : 0.8;
    ctx.stroke();
  }
  ctx.restore();

  const effMinToAngle = (min) => (min / 1440) * Math.PI * 2 - Math.PI / 2;

  const drawSegmentWithLabel = (ev, rIn, rOut, isOverlayRing) => {
    const tag = appState.tags.find((t) => t.id === ev.tagId) || appState.tags[0];
    let dispStart = ev.effStartMin;
    let dispEnd = ev.effEndMin;

    if (!options.hideInteractive && dragState.targetEvent && dragState.targetEvent.id === ev.id) {
      if (dragState.mode === "resize_start") dispStart = dragState.currentMin;
      if (dragState.mode === "resize_end") dispEnd = dragState.currentMin;
    }

    const startAngle = effMinToAngle(dispStart);
    const endAngle = effMinToAngle(dispEnd);
    const isHovered = !options.hideInteractive && hoveredEventId === ev.id;
    const isSelected = !options.hideInteractive && selectedEventId === ev.id;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, isHovered || isSelected ? rOut + 3 : rOut, startAngle, endAngle);
    if (rIn > 0) {
      ctx.arc(cx, cy, rIn, endAngle, startAngle, true);
    } else {
      ctx.lineTo(cx, cy);
    }
    ctx.closePath();

    ctx.fillStyle = tag.color;
    ctx.fill();

    if (isSelected) {
      ctx.strokeStyle = isDark ? "#ffffff" : "#0f172a";
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (isHovered) {
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 3;
      ctx.stroke();
    } else {
      ctx.strokeStyle = isDark ? "#1e293b" : "#ffffff";
      ctx.lineWidth = isOverlayRing ? 1.5 : 2;
      ctx.stroke();
    }
    ctx.restore();

    regions.push({
      event: ev,
      startMin: dispStart,
      endMin: dispEnd,
      rMin: rIn,
      rMax: rOut + 4
    });

    if (isSelected) {
      const midR = (rIn + rOut) / 2;
      [
        { type: "resize_start", ang: startAngle },
        { type: "resize_end", ang: endAngle }
      ].forEach((hObj) => {
        const hx = cx + Math.cos(hObj.ang) * midR;
        const hy = cy + Math.sin(hObj.ang) * midR;
        ctx.save();
        ctx.beginPath();
        ctx.arc(hx, hy, 7, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();

        handles.push({ type: hObj.type, event: ev, x: hx, y: hy, r: 14 });
      });
    }

    const duration = (dispEnd - dispStart + 1440) % 1440 || (dispEnd === dispStart ? 0 : 1440);
    const midAngle = (startAngle + endAngle) / 2;
    let prefix = "";
    if (ev.isContinuedPrev) prefix = "←";
    if (ev.isContinuedNext) prefix = "→";
    const hours = (duration / 60).toFixed(1).replace(/\.0$/, "");
    const fullText = labelDisplay === "title"
      ? `${prefix}${ev.title}`
      : `${prefix}${ev.title} (${hours}h)`;

    if (!isOverlayRing && duration >= 75 && (rOut - rIn) >= 32) {
      const labelRadius = rIn > 0 ? (rIn + rOut) / 2 : rOut * 0.62;
      const lx = cx + Math.cos(midAngle) * labelRadius;
      const ly = cy + Math.sin(midAngle) * labelRadius;

      ctx.save();
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (labelDisplay === "icon") {
        ctx.font = "19px 'Material Symbols Rounded'";
        ctx.fillText(tag.icon, lx, ly);
      } else {
        ctx.font = "700 10.5px 'Noto Sans JP', sans-serif";
        ctx.fillText(duration >= 105 ? fullText : `${prefix}${ev.title}`, lx, ly, rOut - rIn - 6);
      }
      ctx.restore();
    } else if (duration > 0) {
      callouts.push({
        angle: midAngle,
        rEdge: (rIn + rOut) / 2,
        text: `${prefix}${ev.title}`,
        color: tag.color
      });
    }

    if (!isOverlayRing && ev.isContinuedNext) {
      const bPos = drawCrossDayBadge(ctx, cx, cy, outerRadius, endAngle - 0.05, "→翌日", tag.color);
      badges.push({ ...bPos, targetDate: addDays(targetDateStr, 1) });
    }
    if (!isOverlayRing && ev.isContinuedPrev) {
      const bPos = drawCrossDayBadge(ctx, cx, cy, outerRadius, startAngle + 0.05, "←前日", tag.color);
      badges.push({ ...bPos, targetDate: addDays(targetDateStr, -1) });
    }
  };

  // 3. 内周予定 & 多重外周予定の描画
  innerEvents.forEach((ev) => drawSegmentWithLabel(ev, innerRadius, outerRadius, false));
  overlayEvents.forEach((ev) => {
    const laneIdx = laneMap.get(ev.id) || 0;
    const rIn = outerRadius + laneGap + laneIdx * (laneThickness + laneGap);
    const rOut = rIn + laneThickness;
    drawSegmentWithLabel(ev, rIn, rOut, true);
  });

  // 4. 外周の時刻目盛り ＋ 灰色点線ガイド（多重リング時も分かりやすく）
  const labelDist = maxOuterEdge + 22;
  ctx.save();
  for (let h = 0; h < 24; h += 3) {
    const angle = (h / 24) * Math.PI * 2 - Math.PI / 2;
    const actualHour = (h + startOffsetHour) % 24;

    // 灰色の点線ガイド（内側の外縁から時刻数字の手前まで）
    const lineStartR = outerRadius + 2;
    const lineEndR = labelDist - 12;
    ctx.beginPath();
    ctx.setLineDash([3, 3]);
    ctx.moveTo(cx + Math.cos(angle) * lineStartR, cy + Math.sin(angle) * lineStartR);
    ctx.lineTo(cx + Math.cos(angle) * lineEndR, cy + Math.sin(angle) * lineEndR);
    ctx.strokeStyle = isDark ? "rgba(148, 163, 184, 0.55)" : "rgba(148, 163, 184, 0.7)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 時刻数字
    ctx.setLineDash([]);
    ctx.fillStyle = isDark ? "#94a3b8" : "#64748b";
    ctx.font = "600 10.5px 'Inter', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const tx = cx + Math.cos(angle) * labelDist;
    const ty = cy + Math.sin(angle) * labelDist;
    ctx.fillText(`${actualHour}:00`, tx, ty);
  }
  ctx.restore();

  // 5. 外周引き出し線（コールアウト）の衝突回避レイアウト描画
  const leftCallouts = [];
  const rightCallouts = [];
  const elbowBaseR = labelDist + 16;

  callouts.forEach((c) => {
    const x1 = cx + Math.cos(c.angle) * c.rEdge;
    const y1 = cy + Math.sin(c.angle) * c.rEdge;
    const rawY2 = cy + Math.sin(c.angle) * elbowBaseR;
    const isRight = Math.cos(c.angle) >= 0;
    const item = { ...c, x1, y1, y2: rawY2, isRight };
    if (isRight) rightCallouts.push(item);
    else leftCallouts.push(item);
  });

  const resolveVerticalOverlap = (list) => {
    list.sort((a, b) => a.y2 - b.y2);
    const minGap = 15;
    const topLimit = 14;
    const bottomLimit = size - 14;
    for (let i = 1; i < list.length; i++) {
      if (list[i].y2 < list[i - 1].y2 + minGap) {
        list[i].y2 = list[i - 1].y2 + minGap;
      }
    }
    if (list.length > 0 && list[list.length - 1].y2 > bottomLimit) {
      list[list.length - 1].y2 = bottomLimit;
      for (let i = list.length - 2; i >= 0; i--) {
        if (list[i].y2 > list[i + 1].y2 - minGap) {
          list[i].y2 = Math.max(topLimit, list[i + 1].y2 - minGap);
        }
      }
    }
  };

  resolveVerticalOverlap(leftCallouts);
  resolveVerticalOverlap(rightCallouts);

  [...leftCallouts, ...rightCallouts].forEach((c) => {
    const dy = c.y2 - cy;
    const safeR = Math.max(elbowBaseR, Math.abs(dy) + 6);
    const dxCircle = Math.sqrt(Math.max(0, safeR * safeR - dy * dy));
    const x2 = c.isRight
      ? Math.min(size - 78, cx + Math.max(dxCircle, elbowBaseR * 0.72))
      : Math.max(78, cx - Math.max(dxCircle, elbowBaseR * 0.72));
    const x3 = c.isRight ? x2 + 10 : x2 - 10;
    const maxTextWidth = c.isRight ? (size - x3 - 8) : (x3 - 8);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(c.x1, c.y1);
    ctx.lineTo(x2, c.y2);
    ctx.lineTo(x3, c.y2);
    ctx.strokeStyle = c.color;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.arc(c.x1, c.y1, 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isDark ? "#f8fafc" : "#0f172a";
    ctx.font = "700 10px 'Noto Sans JP', sans-serif";
    ctx.textAlign = c.isRight ? "left" : "right";
    ctx.textBaseline = "middle";
    ctx.fillText(c.text, x3 + (c.isRight ? 4 : -4), c.y2, Math.max(38, maxTextWidth));
    ctx.restore();
  });

  // 6. 新規作成ドラッグ中の範囲プレビュー
  let previewRange = null;
  if (!options.hideInteractive && dragState.mode === "create_new" && dragState.anchorMin !== null) {
    const isCCW = dragState.cumulativeDelta < 0;
    const sMin = isCCW ? dragState.currentMin : dragState.anchorMin;
    const eMin = isCCW ? dragState.anchorMin : dragState.currentMin;
    previewRange = { sMin, eMin };

    const sAngle = effMinToAngle(sMin);
    const eAngle = effMinToAngle(eMin);
    const activeTag = appState.tags.find((t) => t.id === selectedTagId) || appState.tags[0];

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, outerRadius + 4, sAngle, eAngle);
    if (innerRadius > 0) {
      ctx.arc(cx, cy, innerRadius, eAngle, sAngle, true);
    } else {
      ctx.lineTo(cx, cy);
    }
    ctx.closePath();
    ctx.fillStyle = activeTag.color;
    ctx.globalAlpha = 0.55;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.restore();
  }

  // 7. 中央エリア描画
  if (innerRadius > 24 && centerDisplay !== "none") {
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    if (previewRange) {
      const realStart = (previewRange.sMin + startOffsetHour * 60) % 1440;
      const realEnd = (previewRange.eMin + startOffsetHour * 60) % 1440;
      ctx.fillStyle = accentColor;
      ctx.font = "700 10px 'Noto Sans JP', sans-serif";
      ctx.fillText(dragState.cumulativeDelta < 0 ? "反時計回り選択" : "時計回り選択", cx, cy - 10);
      ctx.fillStyle = isDark ? "#f8fafc" : "#0f172a";
      ctx.font = "800 11.5px 'Inter', sans-serif";
      ctx.fillText(`${minToTimeStr(realStart)} 〜 ${minToTimeStr(realEnd)}`, cx, cy + 9);
    } else if (dragState.mode === "resize_start" || dragState.mode === "resize_end") {
      const realCur = (dragState.currentMin + startOffsetHour * 60) % 1440;
      ctx.fillStyle = accentColor;
      ctx.font = "700 10px 'Noto Sans JP', sans-serif";
      ctx.fillText(dragState.mode === "resize_start" ? "開始時刻を変更" : "終了時刻を変更", cx, cy - 10);
      ctx.fillStyle = isDark ? "#f8fafc" : "#0f172a";
      ctx.font = "800 13px 'Inter', sans-serif";
      ctx.fillText(minToTimeStr(realCur), cx, cy + 9);
    } else if (centerDisplay === "date") {
      const [y, m, d] = targetDateStr.split("-").map(Number);
      const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(y, m - 1, d).getDay()];
      ctx.fillStyle = isDark ? "#f8fafc" : "#0f172a";
      ctx.font = "700 12px 'Inter', sans-serif";
      ctx.fillText(targetDateStr.replace(/-/g, "/"), cx, cy - 7);
      ctx.fillStyle = accentColor;
      ctx.font = "700 11px 'Inter', sans-serif";
      ctx.fillText(dow, cx, cy + 10);
    } else if (centerDisplay === "sleep") {
      const sleepMin = effectiveEvents
        .filter((e) => !e.isOverlay && e.tagId === "tag_sleep")
        .reduce((acc, e) => acc + (e.effEndMin - e.effStartMin), 0);
      ctx.fillStyle = accentColor;
      ctx.font = "700 10px 'Noto Sans JP', sans-serif";
      ctx.fillText("睡眠時間", cx, cy - 10);
      ctx.fillStyle = isDark ? "#f8fafc" : "#0f172a";
      ctx.font = "800 14px 'Inter', sans-serif";
      ctx.fillText(`${(sleepMin / 60).toFixed(1)}h`, cx, cy + 9);
    } else {
      ctx.fillStyle = isDark ? "#94a3b8" : "#64748b";
      ctx.font = "600 10px 'Inter', sans-serif";
      ctx.fillText(targetDateStr.replace(/-/g, "/"), cx, cy - 9);

      const memo = dayData.memo || "No Theme";
      ctx.fillStyle = isDark ? "#f8fafc" : "#0f172a";
      ctx.font = "700 11px 'Noto Sans JP', sans-serif";
      ctx.fillText(memo, cx, cy + 9, innerRadius * 1.65);
    }
    ctx.restore();
  }

  return { regions, badges, handles };
}

function renderCircleChart() {
  const canvas = document.getElementById("circleCanvas");
  const wrapper = canvas.parentElement;
  if (!wrapper || wrapper.clientWidth === 0) return;

  const dpr = window.devicePixelRatio || 1;
  const size = wrapper.clientWidth;

  canvas.width = size * dpr;
  canvas.height = size * dpr;

  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, size, size);

  const res = drawDayChartToContext(ctx, size, currentDate);
  hitRegions = res.regions;
  badgeHitRegions = res.badges;
  handleHitRegions = res.handles;
}

function drawCrossDayBadge(ctx, cx, cy, r, angle, text, color) {
  ctx.save();
  const bx = cx + Math.cos(angle) * (r * 0.92);
  const by = cy + Math.sin(angle) * (r * 0.92);
  const w = 40;
  const h = 20;
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.roundRect(bx - w / 2, by - h / 2, w, h, 7);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 9px 'Noto Sans JP', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, bx, by);
  ctx.restore();
  return { x: bx, y: by, w, h };
}

function updateSelectedEventBar() {
  const bar = document.getElementById("selectedEventBar");
  if (!selectedEventId) {
    bar.classList.add("hidden");
    return;
  }
  const ev = getEffectiveDayEvents(currentDate).find((e) => e.id === selectedEventId);
  if (!ev) {
    selectedEventId = null;
    bar.classList.add("hidden");
    return;
  }
  const tag = appState.tags.find((t) => t.id === ev.tagId) || appState.tags[0];
  document.getElementById("selEvDot").style.backgroundColor = tag.color;
  document.getElementById("selEvTitle").textContent = ev.title;
  document.getElementById("selEvTime").textContent = `${minToTimeStr(ev.startMin)}〜${minToTimeStr(ev.endMin)} (${ev.isOverlay ? "外周" : "内周"})`;
  document.getElementById("toggleRingLabel").textContent = ev.isOverlay ? "内周(メイン)へ" : "外周(サブ)へ";
  bar.classList.remove("hidden");
}

// ==========================================
// 週間ビュー描画（日曜始まり・ブリッジ線ホバー＆クリック対応）
// ==========================================
function renderWeekView() {
  const weekDates = getWeekDates(currentDate);
  const startLabel = weekDates[0].replace(/-/g, "/");
  const endLabel = weekDates[6].slice(5).replace(/-/g, "/");
  document.getElementById("weekRangeLabel").textContent = `${startLabel} 〜 ${endLabel}`;

  const canvas = document.getElementById("weekCanvas");
  const wrapper = canvas.parentElement;
  if (!wrapper || wrapper.clientWidth === 0) return;

  const isDark = appState.settings.themeMode === "dark";
  const accentColor = appState.settings.accentColor || "#6366f1";
  const dpr = window.devicePixelRatio || 1;
  const width = Math.max(wrapper.clientWidth, 780);
  const height = 430;

  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.height = `${height}px`;

  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, width, height);

  weekHitRegions = [];
  weekDayHitBoxes = [];
  weekBridgeHitPaths = [];

  const positions = [
    { row: 0, col: 0, colsInRow: 4 }, // 日
    { row: 0, col: 1, colsInRow: 4 }, // 月
    { row: 0, col: 2, colsInRow: 4 }, // 火
    { row: 0, col: 3, colsInRow: 4 }, // 水
    { row: 1, col: 0, colsInRow: 3 }, // 木
    { row: 1, col: 1, colsInRow: 3 }, // 金
    { row: 1, col: 2, colsInRow: 3 }  // 土
  ];

  const rowHeight = height / 2;
  const outerR = Math.min(width / 4 * 0.34, rowHeight * 0.34, 72);
  const innerR = outerR * (appState.settings.donutRatio ?? 0.45);
  const dowNames = ["日", "月", "火", "水", "木", "金", "土"];
  const groupAnchors = {};

  weekDates.forEach((dateStr, idx) => {
    const pos = positions[idx];
    const cellW = width / pos.colsInRow;
    const cx = cellW * (pos.col + 0.5);
    const cy = rowHeight * (pos.row + 0.54);

    weekDayHitBoxes.push({
      dateStr,
      xMin: cx - outerR - 16,
      xMax: cx + outerR + 16,
      yMin: cy - outerR - 34,
      yMax: cy + outerR + 16
    });

    ctx.save();
    const isToday = dateStr === getTodayStr();
    ctx.fillStyle = isToday ? accentColor : idx === 0 ? "#ef4444" : idx === 6 ? "#3b82f6" : isDark ? "#e2e8f0" : "#334155";
    ctx.font = "700 13px 'Noto Sans JP', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`${dateStr.slice(5).replace("-", "/")} (${dowNames[idx]})`, cx, cy - outerR - 14);
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    if (innerR > 0) ctx.arc(cx, cy, innerR, 0, Math.PI * 2, true);
    ctx.fillStyle = isDark ? "#334155" : "#f1f5f9";
    ctx.fill();

    const events = getDayData(dateStr).events || [];
    const minToAngle = (min) => (min / 1440) * Math.PI * 2 - Math.PI / 2;

    events.filter((e) => !e.isOverlay).forEach((ev) => {
      const tag = appState.tags.find((t) => t.id === ev.tagId) || appState.tags[0];
      const startAngle = minToAngle(ev.startMin);
      const endAngle = minToAngle(ev.endMin);
      const isHighlighted = hoveredGroupId && ev.groupId === hoveredGroupId;

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, isHighlighted ? outerR + 4 : outerR, startAngle, endAngle);
      if (innerR > 0) {
        ctx.arc(cx, cy, innerR, endAngle, startAngle, true);
      } else {
        ctx.lineTo(cx, cy);
      }
      ctx.closePath();

      ctx.fillStyle = tag.color;
      ctx.fill();
      ctx.strokeStyle = isHighlighted ? (isDark ? "#ffffff" : "#0f172a") : (isDark ? "#1e293b" : "#ffffff");
      ctx.lineWidth = isHighlighted ? 2.5 : 1.5;
      ctx.stroke();
      ctx.restore();

      weekHitRegions.push({
        dateStr,
        event: ev,
        cx,
        cy,
        rMin: innerR,
        rMax: outerR + 5,
        startMin: ev.startMin,
        endMin: ev.endMin
      });

      if (ev.groupId) {
        if (!groupAnchors[ev.groupId]) groupAnchors[ev.groupId] = [];
        const anchorAngle = ev.isContinuedNext ? endAngle : startAngle;
        const midR = innerR > 0 ? (innerR + outerR) / 2 : outerR * 0.6;
        groupAnchors[ev.groupId].push({
          x: cx + Math.cos(anchorAngle) * midR,
          y: cy + Math.sin(anchorAngle) * midR,
          color: tag.color,
          dateStr
        });
      }
    });

    if (innerR > 16) {
      const totalMin = events.filter((e) => !e.isOverlay).reduce((acc, e) => acc + (e.endMin - e.startMin), 0);
      ctx.save();
      ctx.fillStyle = isDark ? "#cbd5e1" : "#475569";
      ctx.font = "700 11px 'Inter', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${(totalMin / 60).toFixed(1)}h`, cx, cy);
      ctx.restore();
    }
  });

  // 日またぎブリッジ線描画 ＋ ベジェ曲線の当たり判定パス記録
  Object.entries(groupAnchors).forEach(([groupId, pts]) => {
    if (pts.length < 2) return;
    pts.sort((a, b) => a.dateStr.localeCompare(b.dateStr));
    for (let i = 0; i < pts.length - 1; i++) {
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const isHighlighted = hoveredGroupId === groupId;
      const cp1x = p1.x + 30;
      const cp1y = Math.min(p1.y, p2.y) - 36;
      const cp2x = p2.x - 30;
      const cp2y = Math.min(p1.y, p2.y) - 36;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);

      ctx.strokeStyle = p1.color;
      ctx.globalAlpha = isHighlighted ? 1 : 0.5;
      ctx.lineWidth = isHighlighted ? 6 : 3.5;
      ctx.setLineDash(isHighlighted ? [] : [5, 4]);
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.fillStyle = p1.color;
      [p1, p2].forEach((p) => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, isHighlighted ? 5.5 : 3.5, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();

      // サンプリング点を保存してマウスホバー／クリック判定に利用
      const samples = [];
      for (let t = 0; t <= 1; t += 0.05) {
        const inv = 1 - t;
        const sx = inv * inv * inv * p1.x + 3 * inv * inv * t * cp1x + 3 * inv * t * t * cp2x + t * t * t * p2.x;
        const sy = inv * inv * inv * p1.y + 3 * inv * inv * t * cp1y + 3 * inv * t * t * cp2y + t * t * t * p2.y;
        samples.push({ x: sx, y: sy });
      }
      weekBridgeHitPaths.push({
        groupId,
        targetDate: p1.dateStr,
        samples
      });
    }
  });

  renderWeekTemplateList();
}

function renderWeekTemplateList() {
  const container = document.getElementById("weekTemplateList");
  if (!container) return;
  container.innerHTML = "";
  if (!appState.weekTemplates || appState.weekTemplates.length === 0) {
    container.innerHTML = `<span style="font-size:0.82rem; color:var(--text-sub);">保存された週間テンプレートはまだありません。「今週をテンプレ保存」から作成できます。</span>`;
    return;
  }
  appState.weekTemplates.forEach((wt) => {
    const item = document.createElement("div");
    item.className = "tpl-item";

    const applyBtn = document.createElement("button");
    applyBtn.type = "button";
    applyBtn.className = "tpl-add-trigger";
    applyBtn.innerHTML = `<span class="material-symbols-rounded" style="font-size:16px; color:var(--accent);">date_range</span>${wt.name}`;
    applyBtn.onclick = () => {
      const mode = confirm(`週間テンプレート「${wt.name}」を表示中の週に適用しますか？\n\nOK = 既存の予定を上書きして入れ替え\nキャンセル = 既存予定の上に追加（保護）`)
        ? "overwrite"
        : "append";
      pushUndoSnapshot();
      const weekDates = getWeekDates(currentDate);
      weekDates.forEach((dStr, idx) => {
        const dayTplData = wt.days[idx] || { memo: "", events: [] };
        const dayObj = getDayData(dStr);
        if (mode === "overwrite") {
          dayObj.memo = dayTplData.memo || "";
          dayObj.events = (dayTplData.events || []).map((ev, eIdx) => ({
            ...ev,
            id: "ev_" + Date.now() + "_" + idx + "_" + eIdx
          }));
        } else {
          (dayTplData.events || []).forEach((ev, eIdx) => {
            dayObj.events.push({
              ...ev,
              id: "ev_" + Date.now() + "_" + idx + "_" + eIdx,
              isOverlay: true
            });
          });
        }
      });
      saveState();
      refreshAll();
    };

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "tpl-action-icon";
    delBtn.innerHTML = `<span class="material-symbols-rounded" style="font-size:15px;">close</span>`;
    delBtn.onclick = () => {
      if (!confirm(`週間テンプレート「${wt.name}」を削除しますか？`)) return;
      appState.weekTemplates = appState.weekTemplates.filter((x) => x.id !== wt.id);
      saveState();
      renderWeekTemplateList();
    };

    item.append(applyBtn, delBtn);
    container.appendChild(item);
  });
}

// ==========================================
// 月間ビュー描画（日曜始まり）
// ==========================================
function renderMonthView() {
  const [y, m] = currentDate.split("-").map(Number);
  document.getElementById("monthTitleLabel").textContent = `${y}年 ${m}月`;

  const grid = document.getElementById("monthCalendarGrid");
  grid.innerHTML = "";

  const firstDay = new Date(y, m - 1, 1);
  const lastDate = new Date(y, m, 0).getDate();
  const startOffset = firstDay.getDay(); // 0:日曜 〜 6:土曜

  for (let i = 0; i < startOffset; i++) {
    const emptyCell = document.createElement("div");
    emptyCell.className = "month-cell empty";
    grid.appendChild(emptyCell);
  }

  const todayStr = getTodayStr();
  for (let d = 1; d <= lastDate; d++) {
    const dateStr = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const dayData = getDayData(dateStr);

    const cell = document.createElement("div");
    cell.className = "month-cell" + (dateStr === todayStr ? " is-today" : "");

    const dateLabel = document.createElement("div");
    dateLabel.className = "month-cell-date";
    dateLabel.textContent = d;

    const miniCanvas = document.createElement("canvas");
    miniCanvas.width = 58;
    miniCanvas.height = 58;
    drawMiniMonthDonut(miniCanvas, dayData.events || []);

    const memoDiv = document.createElement("div");
    memoDiv.className = "month-cell-memo";
    memoDiv.textContent = dayData.memo || "";

    cell.append(dateLabel, miniCanvas, memoDiv);
    cell.onclick = () => {
      currentDate = dateStr;
      selectedEventId = null;
      switchView("day");
    };
    grid.appendChild(cell);
  }
}

function drawMiniMonthDonut(canvas, events) {
  const ctx = canvas.getContext("2d");
  const cx = 29;
  const cy = 29;
  const rOut = 25;
  const rIn = 11;

  ctx.beginPath();
  ctx.arc(cx, cy, rOut, 0, Math.PI * 2);
  ctx.arc(cx, cy, rIn, 0, Math.PI * 2, true);
  ctx.fillStyle = appState.settings.themeMode === "dark" ? "#334155" : "#e2e8f0";
  ctx.fill();

  events.filter((e) => !e.isOverlay).forEach((ev) => {
    const tag = appState.tags.find((t) => t.id === ev.tagId) || appState.tags[0];
    const sAng = (ev.startMin / 1440) * Math.PI * 2 - Math.PI / 2;
    const eAng = (ev.endMin / 1440) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, rOut, sAng, eAng);
    ctx.arc(cx, cy, rIn, eAng, sAng, true);
    ctx.closePath();
    ctx.fillStyle = tag.color;
    ctx.fill();
  });
}

// ==========================================
// 1日テンプレート一覧・適用モーダル・予定微調整エディタ
// ==========================================
function renderDayTemplates() {
  const container = document.getElementById("dayTemplateList");
  if (!container) return;
  container.innerHTML = "";
  (appState.dayTemplates || []).forEach((dt) => {
    const card = document.createElement("div");
    card.className = "day-tpl-card";
    card.innerHTML = `
      <div class="day-tpl-card-top">
        <button type="button" class="day-tpl-name-btn">${dt.name}</button>
        <button type="button" class="tpl-action-icon" title="中身を編集">
          <span class="material-symbols-rounded" style="font-size:16px;">edit</span>
        </button>
      </div>
      <div class="day-tpl-meta">${dt.events.length}件の予定 ・ ${dt.memo || "メモなし"}</div>
    `;

    card.querySelector(".day-tpl-name-btn").onclick = () => openDayTplApplyModal(dt);
    card.querySelector(".tpl-action-icon").onclick = () => openDayTplEditModal(dt);
    container.appendChild(card);
  });
}

function openDayTplApplyModal(dt) {
  activeDayTemplate = dt;
  document.getElementById("dayTplApplyTitle").textContent = `「${dt.name}」を適用`;
  const preview = document.getElementById("dayTplApplyPreview");
  preview.innerHTML = dt.events.map((ev) => {
    const tag = appState.tags.find((t) => t.id === ev.tagId) || appState.tags[0];
    return `<div style="display:flex;align-items:center;gap:6px;font-size:0.84rem;">
      <span class="tpl-dot" style="background:${tag.color}"></span>
      <strong>${ev.title}</strong>
      <span style="color:var(--text-sub);">${minToTimeStr(ev.startMin)}〜${minToTimeStr(ev.endMin)}</span>
    </div>`;
  }).join("");
  document.getElementById("dayTplApplyModal").showModal();
}

let tempEditingDayTplEvents = [];

function openDayTplEditModal(dt) {
  activeDayTemplate = dt;
  document.getElementById("editDayTplName").value = dt.name;
  document.getElementById("editDayTplMemo").value = dt.memo || "";
  tempEditingDayTplEvents = dt.events.map((e) => ({ ...e }));
  renderDayTplEventsEditor();
  document.getElementById("dayTplEditModal").showModal();
}

function renderDayTplEventsEditor() {
  const list = document.getElementById("dayTplEventsEditorList");
  list.innerHTML = "";
  const tagOpts = appState.tags.map((t) => `<option value="${t.id}">${t.name}</option>`).join("");

  tempEditingDayTplEvents.forEach((ev, idx) => {
    const row = document.createElement("div");
    row.className = "day-tpl-ev-row";
    row.innerHTML = `
      <input type="text" value="${ev.title}" placeholder="予定名" />
      <input type="time" value="${minToInputTimeStr(ev.startMin)}" />
      <input type="time" value="${minToInputTimeStr(ev.endMin)}" />
      <select>${tagOpts}</select>
      <button type="button" class="icon-btn" style="width:28px;height:28px;color:var(--danger);" title="行を削除">
        <span class="material-symbols-rounded" style="font-size:16px;">delete</span>
      </button>
    `;
    const inputs = row.querySelectorAll("input, select");
    inputs[0].oninput = (e) => { ev.title = e.target.value; };
    inputs[1].onchange = (e) => { ev.startMin = timeStrToMin(e.target.value); };
    inputs[2].onchange = (e) => {
      let em = timeStrToMin(e.target.value);
      if (em === 1439) em = 1440;
      ev.endMin = em;
    };
    inputs[3].value = ev.tagId;
    inputs[3].onchange = (e) => { ev.tagId = e.target.value; };
    row.querySelector("button").onclick = () => {
      tempEditingDayTplEvents.splice(idx, 1);
      renderDayTplEventsEditor();
    };
    list.appendChild(row);
  });
}

// ==========================================
// シェア用PNGカード画像合成
// ==========================================
function generateShareCardImage() {
  const cardW = 800;
  const cardH = 920;
  const offCanvas = document.createElement("canvas");
  offCanvas.width = cardW;
  offCanvas.height = cardH;
  const ctx = offCanvas.getContext("2d");

  const isDark = appState.settings.themeMode === "dark";
  const accentColor = appState.settings.accentColor || "#6366f1";
  const accentSec = appState.settings.accentSecondary || accentColor;

  const grad = ctx.createLinearGradient(0, 0, cardW, cardH);
  if (appState.settings.activePaletteId === "mono") {
    grad.addColorStop(0, isDark ? "#09090b" : "#e4e4e7");
    grad.addColorStop(1, isDark ? "#27272a" : "#f4f4f5");
  } else if (isDark) {
    grad.addColorStop(0, "#0f172a");
    grad.addColorStop(1, "#1e1b4b");
  } else {
    grad.addColorStop(0, "#eef2ff");
    grad.addColorStop(1, "#fdf2f8");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, cardW, cardH);

  ctx.save();
  ctx.fillStyle = isDark ? "#1e293b" : "#ffffff";
  ctx.beginPath();
  ctx.roundRect(40, 40, cardW - 80, cardH - 80, 32);
  ctx.fill();
  ctx.strokeStyle = isDark ? "#334155" : "#e2e8f0";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  const [y, m, d] = currentDate.split("-").map(Number);
  const dow = ["日", "月", "火", "水", "木", "金", "土"][new Date(y, m - 1, d).getDay()];
  const dayData = getDayData(currentDate);

  ctx.save();
  ctx.fillStyle = accentColor;
  ctx.font = "800 18px 'Inter', sans-serif";
  ctx.fillText("24h Circle Planner", 80, 98);

  ctx.fillStyle = isDark ? "#f8fafc" : "#0f172a";
  ctx.font = "800 32px 'Inter', 'Noto Sans JP', sans-serif";
  ctx.fillText(`${currentDate.replace(/-/g, "/")} (${dow})`, 80, 142);

  if (dayData.memo) {
    ctx.fillStyle = isDark ? "#cbd5e1" : "#475569";
    ctx.font = "600 20px 'Noto Sans JP', sans-serif";
    ctx.fillText(`“ ${dayData.memo} ”`, 80, 178, cardW - 160);
  }
  ctx.restore();

  ctx.save();
  ctx.translate(150, 200);
  drawDayChartToContext(ctx, 500, currentDate, { hideInteractive: true });
  ctx.restore();

  const effEvs = getEffectiveDayEvents(currentDate).filter((e) => !e.isOverlay);
  const tagSums = appState.tags.map((t) => {
    const min = effEvs.filter((e) => e.tagId === t.id).reduce((s, e) => s + (e.effEndMin - e.effStartMin), 0);
    return { ...t, min };
  }).filter((t) => t.min > 0).sort((a, b) => b.min - a.min).slice(0, 4);

  let chipX = 80;
  const chipY = 740;
  tagSums.forEach((t) => {
    const label = `${t.name}: ${(t.min / 60).toFixed(1)}h`;
    ctx.save();
    ctx.font = "700 16px 'Noto Sans JP', sans-serif";
    const w = ctx.measureText(label).width + 38;
    ctx.fillStyle = isDark ? "#334155" : "#f1f5f9";
    ctx.beginPath();
    ctx.roundRect(chipX, chipY, w, 38, 12);
    ctx.fill();

    ctx.fillStyle = t.color;
    ctx.beginPath();
    ctx.arc(chipX + 18, chipY + 19, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isDark ? "#f8fafc" : "#0f172a";
    ctx.fillText(label, chipX + 30, chipY + 25);
    ctx.restore();
    chipX += w + 12;
  });

  ctx.save();
  ctx.fillStyle = accentSec;
  ctx.font = "600 14px 'Inter', sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("Created with 24h Circle Planner", cardW - 80, cardH - 65);
  ctx.restore();

  return offCanvas.toDataURL("image/png");
}

// ==========================================
// 時間分析レポート描画
// ==========================================
function renderTimeReport(containerId, scope) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const targetDates = scope === "day" ? [currentDate] : getWeekDates(currentDate);
  const totalCapacityMin = targetDates.length * 1440;
  const tagTotals = {};
  appState.tags.forEach((t) => (tagTotals[t.id] = 0));

  let plannedMin = 0;

  targetDates.forEach((d) => {
    const evs = scope === "day" ? getEffectiveDayEvents(d) : (getDayData(d).events || []).map((e) => ({
      ...e,
      effStartMin: e.startMin,
      effEndMin: e.endMin
    }));

    evs.filter((e) => !e.isOverlay).forEach((ev) => {
      const dur = ev.effEndMin - ev.effStartMin;
      if (tagTotals[ev.tagId] !== undefined) {
        tagTotals[ev.tagId] += dur;
      } else {
        tagTotals["tag_life"] = (tagTotals["tag_life"] || 0) + dur;
      }
      plannedMin += dur;
    });
  });

  const freeMin = Math.max(0, totalCapacityMin - plannedMin);
  container.innerHTML = "";

  appState.tags.forEach((tag) => {
    const min = tagTotals[tag.id] || 0;
    const pct = ((min / totalCapacityMin) * 100).toFixed(1);
    const avgMin = min / targetDates.length;

    const row = document.createElement("div");
    row.className = "report-row";
    row.innerHTML = `
      <div class="report-row-top">
        <span class="report-tag-name">
          <span class="tpl-dot" style="background:${tag.color}"></span>
          ${tag.name}
        </span>
        <span class="report-stats">
          ${formatDuration(min)} ${scope === "week" ? `(平均 ${formatDuration(avgMin)}/日)` : ""} ・ ${pct}%
        </span>
      </div>
      <div class="report-bar-bg">
        <div class="report-bar-fill" style="width:${Math.min(100, pct)}%; background:${tag.color};"></div>
      </div>
    `;
    container.appendChild(row);
  });

  const freePct = ((freeMin / totalCapacityMin) * 100).toFixed(1);
  const freeRow = document.createElement("div");
  freeRow.className = "report-row";
  freeRow.innerHTML = `
    <div class="report-row-top">
      <span class="report-tag-name" style="color:var(--text-sub);">
        <span class="tpl-dot" style="background:#cbd5e1"></span>
        未設定・フリー時間
      </span>
      <span class="report-stats">${formatDuration(freeMin)} ・ ${freePct}%</span>
    </div>
    <div class="report-bar-bg">
      <div class="report-bar-fill" style="width:${freePct}%; background:#cbd5e1;"></div>
    </div>
  `;
  container.appendChild(freeRow);
}

// ==========================================
// 繰り返し＆複数日選択 ミニカレンダー制御（日曜始まり）
// ==========================================
function setRepeatMode(mode) {
  repeatMode = mode;
  document.querySelectorAll(".rep-tab").forEach((b) => {
    b.classList.toggle("active", b.dataset.repMode === mode);
  });
  document.getElementById("repWeeklyPanel").classList.toggle("hidden", mode !== "weekly");
  document.getElementById("repMonthlyPanel").classList.toggle("hidden", mode !== "monthly");
  document.getElementById("repMultiPanel").classList.toggle("hidden", mode !== "multi");

  if (mode === "weekly") {
    const [y, m, d] = currentDate.split("-").map(Number);
    const dow = new Date(y, m - 1, d).getDay();
    document.querySelectorAll(".dow-checkboxes input").forEach((cb) => {
      cb.checked = Number(cb.value) === dow;
    });
  } else if (mode === "monthly") {
    document.getElementById("repMonthDay").value = Number(currentDate.slice(8, 10));
  } else if (mode === "multi") {
    multiSelectedDates = new Set([currentDate]);
    miniCalYearMonth = { year: Number(currentDate.slice(0, 4)), month: Number(currentDate.slice(5, 7)) };
    renderMiniCalendar();
  }
}

function renderMiniCalendar() {
  const { year, month } = miniCalYearMonth;
  document.getElementById("miniCalMonthLabel").textContent = `${year}年 ${month}月`;
  document.getElementById("multiSelectedCount").textContent = multiSelectedDates.size;

  const grid = document.getElementById("miniCalGrid");
  grid.innerHTML = "";
  ["日", "月", "火", "水", "木", "金", "土"].forEach((w) => {
    const el = document.createElement("div");
    el.className = "mini-cal-dow";
    el.textContent = w;
    grid.appendChild(el);
  });

  const firstDay = new Date(year, month - 1, 1);
  const lastDate = new Date(year, month, 0).getDate();
  const offset = firstDay.getDay();

  for (let i = 0; i < offset; i++) {
    const empty = document.createElement("div");
    empty.className = "mini-cal-day empty";
    grid.appendChild(empty);
  }

  for (let d = 1; d <= lastDate; d++) {
    const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "mini-cal-day" + (multiSelectedDates.has(dateStr) ? " selected" : "");
    btn.textContent = d;
    btn.onclick = () => {
      if (multiSelectedDates.has(dateStr)) multiSelectedDates.delete(dateStr);
      else multiSelectedDates.add(dateStr);
      renderMiniCalendar();
    };
    grid.appendChild(btn);
  }
}

function getTargetDatesForSubmission() {
  if (repeatMode === "single") return [currentDate];

  if (repeatMode === "weekly") {
    const checkedDows = Array.from(document.querySelectorAll(".dow-checkboxes input:checked")).map((cb) => Number(cb.value));
    if (checkedDows.length === 0) return [currentDate];
    const weeks = Number(document.getElementById("repWeeksCount").value) || 4;
    const dates = [];
    for (let i = 0; i < weeks * 7; i++) {
      const dStr = addDays(currentDate, i);
      const [y, m, d] = dStr.split("-").map(Number);
      const dow = new Date(y, m - 1, d).getDay();
      if (checkedDows.includes(dow)) dates.push(dStr);
    }
    return dates.length > 0 ? dates : [currentDate];
  }

  if (repeatMode === "monthly") {
    const targetDay = Math.max(1, Math.min(31, Number(document.getElementById("repMonthDay").value) || 1));
    const months = Number(document.getElementById("repMonthsCount").value) || 3;
    const [baseY, baseM] = currentDate.split("-").map(Number);
    const dates = [];
    for (let i = 0; i < months; i++) {
      const dt = new Date(baseY, baseM - 1 + i, 1);
      const y = dt.getFullYear();
      const m = dt.getMonth() + 1;
      const lastD = new Date(y, m, 0).getDate();
      const dayClamped = Math.min(targetDay, lastD);
      dates.push(`${y}-${String(m).padStart(2, "0")}-${String(dayClamped).padStart(2, "0")}`);
    }
    return dates;
  }

  if (repeatMode === "multi") {
    return multiSelectedDates.size > 0 ? Array.from(multiSelectedDates).sort() : [currentDate];
  }

  return [currentDate];
}

// ==========================================
// UIレンダリング＆モーダル制御
// ==========================================
function renderTagSelector() {
  const container = document.getElementById("tagSelector");
  if (!appState.tags.some((t) => t.id === selectedTagId)) {
    selectedTagId = appState.tags[0].id;
  }
  container.innerHTML = "";
  appState.tags.forEach((tag) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tag-chip" + (tag.id === selectedTagId ? " selected" : "");
    if (tag.id === selectedTagId) btn.style.backgroundColor = tag.color;
    btn.innerHTML = `<span class="material-symbols-rounded">${tag.icon}</span>${tag.name}`;
    btn.onclick = () => {
      selectedTagId = tag.id;
      renderTagSelector();
    };
    container.appendChild(btn);
  });

  const addInlineBtn = document.createElement("button");
  addInlineBtn.type = "button";
  addInlineBtn.className = "tag-add-inline-btn";
  addInlineBtn.title = "新しいタグを追加";
  addInlineBtn.innerHTML = `<span class="material-symbols-rounded" style="font-size:18px;">add</span>`;
  addInlineBtn.onclick = () => {
    resetTagForm();
    renderManageTagList();
    document.getElementById("tagModal").showModal();
  };
  container.appendChild(addInlineBtn);
}

function renderTemplates() {
  const container = document.getElementById("templateList");
  container.innerHTML = "";
  appState.templates.forEach((tpl) => {
    const tag = appState.tags.find((t) => t.id === tpl.tagId) || appState.tags[0];
    const item = document.createElement("div");
    item.className = "tpl-item";

    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "tpl-add-trigger";
    addBtn.innerHTML = `<span class="tpl-dot" style="background:${tag.color}"></span>${tpl.title}`;
    addBtn.onclick = () => openTemplateConfirmModal(tpl);

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "tpl-action-icon";
    editBtn.title = "テンプレート編集";
    editBtn.innerHTML = `<span class="material-symbols-rounded" style="font-size:15px;">edit</span>`;
    editBtn.onclick = () => openTemplateEditModal(tpl);

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "tpl-action-icon";
    delBtn.title = "テンプレート削除";
    delBtn.innerHTML = `<span class="material-symbols-rounded" style="font-size:15px;">close</span>`;
    delBtn.onclick = () => {
      if (!confirm(`テンプレート「${tpl.title}」を削除しますか？`)) return;
      pushUndoSnapshot();
      appState.templates = appState.templates.filter((t) => t.id !== tpl.id);
      saveState();
      renderTemplates();
    };

    item.append(addBtn, editBtn, delBtn);
    container.appendChild(item);
  });
}

function openTemplateConfirmModal(tpl) {
  pendingTemplate = tpl;
  const tag = appState.tags.find((t) => t.id === tpl.tagId) || appState.tags[0];
  document.getElementById("tplConfirmBody").innerHTML = `
    <div style="display:flex; align-items:center; gap:8px; font-weight:700; font-size:1rem;">
      <span class="tpl-dot" style="background:${tag.color}"></span>
      <span>${tpl.title}</span>
    </div>
    <div style="color:var(--text-sub); font-size:0.85rem;">
      時間帯：<strong>${minToTimeStr(tpl.startMin)} 〜 ${minToTimeStr(tpl.endMin)}</strong>（タグ：${tag.name}）
    </div>
  `;
  document.getElementById("tplConfirmOverlay").checked = true;
  document.getElementById("tplConfirmModal").showModal();
}

function openTemplateEditModal(tpl = null) {
  const modal = document.getElementById("tplModal");
  document.getElementById("tplTag").innerHTML = appState.tags.map((t) => `<option value="${t.id}">${t.name}</option>`).join("");
  if (tpl) {
    document.getElementById("tplModalTitle").textContent = "テンプレートを編集";
    document.getElementById("editTplId").value = tpl.id;
    document.getElementById("tplTitle").value = tpl.title;
    document.getElementById("tplStart").value = minToInputTimeStr(tpl.startMin);
    document.getElementById("tplEnd").value = minToInputTimeStr(tpl.endMin);
    document.getElementById("tplTag").value = tpl.tagId;
  } else {
    document.getElementById("tplModalTitle").textContent = "テンプレートを新規作成";
    document.getElementById("editTplId").value = "";
    document.getElementById("tplForm").reset();
  }
  modal.showModal();
}

function renderEventList() {
  const list = document.getElementById("eventList");
  const effectiveEvents = getEffectiveDayEvents(currentDate);
  const sorted = [...effectiveEvents].sort((a, b) => a.effStartMin - b.effStartMin);

  list.innerHTML = "";
  let totalMin = 0;

  if (sorted.length === 0) {
    list.innerHTML = `<li style="text-align:center; color:var(--text-sub); font-size:0.85rem; padding:16px;">予定はまだありません。右上の「予定を追加」かグラフをドラッグして作成できます。</li>`;
  }

  sorted.forEach((ev) => {
    const tag = appState.tags.find((t) => t.id === ev.tagId) || appState.tags[0];
    if (!ev.isOverlay) totalMin += (ev.effEndMin - ev.effStartMin);

    let contBadge = "";
    if (ev.isContinuedNext) contBadge = `<span class="cont-badge">→翌日へ継続</span>`;
    if (ev.isContinuedPrev) contBadge = `<span class="cont-badge">←前日から継続</span>`;

    const li = document.createElement("li");
    li.className = "event-item" + (selectedEventId === ev.id ? " is-selected" : "");
    li.style.borderLeftColor = tag.color;
    li.innerHTML = `
      <div>
        <div class="ev-info-main">${ev.title} ${contBadge} <small style="color:var(--text-sub);">[${ev.isOverlay ? '外周' : '内周'}]</small></div>
        <div class="ev-info-sub">${minToTimeStr(ev.startMin)} 〜 ${minToTimeStr(ev.endMin)} (${ev.sourceDate.slice(5)}) ・ ${tag.name}</div>
      </div>
      <button type="button" class="ev-item-edit-btn">
        <span class="material-symbols-rounded" style="font-size:15px;">edit</span> 編集
      </button>
    `;

    li.addEventListener("mouseenter", () => {
      hoveredEventId = ev.id;
      renderCircleChart();
    });
    li.addEventListener("mouseleave", () => {
      if (hoveredEventId === ev.id) {
        hoveredEventId = null;
        renderCircleChart();
      }
    });

    li.addEventListener("click", () => {
      selectedEventId = ev.id;
      updateSelectedEventBar();
      renderEventList();
      renderCircleChart();
    });

    li.querySelector(".ev-item-edit-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      openEditEventModal(ev);
    });

    list.appendChild(li);
  });

  document.getElementById("totalPlannedTime").textContent = `合計 ${(totalMin / 60).toFixed(1)}h`;
}

let editingEventObj = null;

function openAddEventModal(presetStartMin = 540, presetEndMin = 660) {
  editingEventObj = null;
  document.getElementById("formTitle").textContent = "予定を追加";
  document.getElementById("editEventId").value = "";
  document.getElementById("eventForm").reset();
  document.getElementById("evStart").value = minToInputTimeStr(presetStartMin);
  document.getElementById("evEnd").value = minToInputTimeStr(presetEndMin === 0 ? 1440 : presetEndMin);
  document.getElementById("evOverlay").checked = true;
  document.getElementById("repeatSection").classList.remove("hidden");
  setRepeatMode("single");
  renderTagSelector();

  document.getElementById("btnSubmitEvent").innerHTML = `<span class="material-symbols-rounded">add</span>予定を追加する`;
  document.getElementById("btnDeleteEvent").classList.add("hidden");
  document.getElementById("eventModal").showModal();
  setTimeout(() => document.getElementById("evTitle").focus(), 50);
}

function openEditEventModal(ev) {
  if (ev.sourceDate && ev.sourceDate !== currentDate) {
    currentDate = ev.sourceDate;
    refreshAll();
  }
  editingEventObj = ev;
  document.getElementById("formTitle").textContent = "予定を編集";
  document.getElementById("editEventId").value = ev.id;
  document.getElementById("evTitle").value = ev.title;
  document.getElementById("evStart").value = minToInputTimeStr(ev.startMin);
  document.getElementById("evEnd").value = minToInputTimeStr(ev.endMin);
  document.getElementById("evMemo").value = ev.memo || "";
  document.getElementById("evOverlay").checked = !!ev.isOverlay;
  document.getElementById("repeatSection").classList.add("hidden");
  selectedTagId = ev.tagId;
  renderTagSelector();

  document.getElementById("btnSubmitEvent").innerHTML = `<span class="material-symbols-rounded">check</span>変更を保存`;
  document.getElementById("btnDeleteEvent").classList.remove("hidden");
  document.getElementById("eventModal").showModal();
}

function updateDateHeader() {
  document.getElementById("datePicker").value = currentDate;
  const [y, m, d] = currentDate.split("-").map(Number);
  const dow = ["日", "月", "火", "水", "木", "金", "土"][new Date(y, m - 1, d).getDay()];
  document.getElementById("dayOfWeekLabel").textContent = `${dow}曜日`;
  document.getElementById("dayMemoInput").value = getDayData(currentDate).memo || "";
}

function resetTagForm() {
  document.getElementById("tagModalHeading").textContent = "タグ（ジャンル）の追加・編集";
  document.getElementById("editTagId").value = "";
  document.getElementById("tagForm").reset();
  document.getElementById("btnSubmitTag").textContent = "タグを追加";
  document.getElementById("btnCancelTagEdit").classList.add("hidden");
}

function renderManageTagList() {
  const ul = document.getElementById("manageTagList");
  ul.innerHTML = "";
  appState.tags.forEach((tag) => {
    const li = document.createElement("li");
    li.className = "manage-tag-item";
    li.innerHTML = `
      <span style="display:inline-flex;align-items:center;gap:8px;">
        <span class="tpl-dot" style="background:${tag.color}"></span>
        <span class="material-symbols-rounded" style="font-size:18px;">${tag.icon}</span>
        ${tag.name}
      </span>
      <div style="display:flex; align-items:center; gap:8px;">
        <button type="button" class="text-btn btn-edit-tag">編集</button>
      </div>
    `;
    const btnGroup = li.querySelector("div");
    btnGroup.querySelector(".btn-edit-tag").onclick = () => {
      document.getElementById("tagModalHeading").textContent = `タグ「${tag.name}」を編集`;
      document.getElementById("editTagId").value = tag.id;
      document.getElementById("newTagName").value = tag.name;
      document.getElementById("newTagColor").value = tag.color;
      document.getElementById("newTagIcon").value = tag.icon;
      document.getElementById("btnSubmitTag").textContent = "変更を保存";
      document.getElementById("btnCancelTagEdit").classList.remove("hidden");
    };

    if (!tag.isSystem) {
      const delBtn = document.createElement("button");
      delBtn.className = "text-btn";
      delBtn.style.color = "var(--danger)";
      delBtn.textContent = "削除";
      delBtn.onclick = () => {
        if (!confirm(`タグ「${tag.name}」を削除しますか？\n（紐づく予定は「生活・移動」へ自動振り替えされます）`)) return;
        pushUndoSnapshot();
        Object.values(appState.days).forEach((day) => {
          day.events.forEach((ev) => {
            if (ev.tagId === tag.id) ev.tagId = "tag_life";
          });
        });
        appState.templates.forEach((tpl) => {
          if (tpl.tagId === tag.id) tpl.tagId = "tag_life";
        });
        appState.tags = appState.tags.filter((t) => t.id !== tag.id);
        saveState();
        renderManageTagList();
        refreshAll();
      };
      btnGroup.appendChild(delBtn);
    } else {
      const sysBadge = document.createElement("span");
      sysBadge.className = "sub-badge";
      sysBadge.textContent = "標準";
      btnGroup.appendChild(sysBadge);
    }
    ul.appendChild(li);
  });
}

function renderCustomModalUI() {
  document.querySelectorAll("#uiStyleSelector .opt-card").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.style === appState.settings.uiStyle);
  });
  document.querySelectorAll("#themeModeSelector .opt-card").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.themeVal === appState.settings.themeMode);
  });

  const pList = document.getElementById("palettePresetList");
  pList.innerHTML = "";
  const allPalettes = [...PRESET_PALETTES, ...(appState.customPalettes || [])];
  allPalettes.forEach((pal) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "palette-chip" + (pal.id === appState.settings.activePaletteId ? " active" : "");
    const dotsHtml = pal.colors.slice(0, 5).map((c) => `<span style="background:${c}"></span>`).join("");
    const badgeLabel = pal.uiStyle ? ` (${pal.uiStyle}/${pal.themeMode === "dark" ? "暗" : "明"})` : "";
    chip.innerHTML = `<span class="palette-dots">${dotsHtml}</span>${pal.name}${badgeLabel}`;

    chip.onclick = () => {
      pushUndoSnapshot();
      appState.settings.activePaletteId = pal.id;
      appState.settings.accentColor = pal.accent || pal.colors[0];
      appState.settings.accentSecondary = pal.accentSecondary || pal.colors[1] || pal.accent;
      if (pal.uiStyle) appState.settings.uiStyle = pal.uiStyle;
      if (pal.themeMode) appState.settings.themeMode = pal.themeMode;
      appState.tags.forEach((t, i) => {
        t.color = pal.colors[i % pal.colors.length];
      });
      saveState();
      renderCustomModalUI();
      refreshAll();
    };

    if (pal.isCustom) {
      const delX = document.createElement("span");
      delX.className = "palette-del-x";
      delX.textContent = "×";
      delX.onclick = (e) => {
        e.stopPropagation();
        appState.customPalettes = appState.customPalettes.filter((p) => p.id !== pal.id);
        saveState();
        renderCustomModalUI();
      };
      chip.appendChild(delX);
    }
    pList.appendChild(chip);
  });

  document.getElementById("editAccentColor").value = appState.settings.accentColor || "#6366f1";

  const tagColorsContainer = document.getElementById("editTagColorsContainer");
  tagColorsContainer.innerHTML = "";
  appState.tags.forEach((tag) => {
    const lbl = document.createElement("label");
    lbl.className = "mini-color-picker";
    lbl.innerHTML = `<span>${tag.name}</span><input type="color" value="${tag.color}" />`;
    lbl.querySelector("input").addEventListener("input", (e) => {
      tag.color = e.target.value;
      appState.settings.activePaletteId = "custom_editing";
      saveState();
      refreshAll();
    });
    tagColorsContainer.appendChild(lbl);
  });

  const ratioPct = Math.round((appState.settings.donutRatio ?? 0.45) * 100);
  document.getElementById("donutRatioSlider").value = ratioPct;
  document.getElementById("donutRatioVal").textContent = `${ratioPct}%`;
  document.getElementById("centerDisplaySelect").value = appState.settings.centerDisplay || "memo";
  document.getElementById("labelDisplaySelect").value = appState.settings.labelDisplay || "title_time";
}

function switchView(viewName) {
  currentView = viewName;
  document.querySelectorAll(".tab-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.view === viewName);
  });
  document.getElementById("dayViewContainer").classList.toggle("hidden", viewName !== "day");
  document.getElementById("weekViewContainer").classList.toggle("hidden", viewName !== "week");
  document.getElementById("monthViewContainer").classList.toggle("hidden", viewName !== "month");
  refreshAll();
}

function refreshAll() {
  applyVisualTheme();
  updateUndoButton();
  if (currentView === "day") {
    updateDateHeader();
    updateSelectedEventBar();
    renderTagSelector();
    renderDayTemplates();
    renderTemplates();
    renderEventList();
    renderCircleChart();
    renderTimeReport("dayReportContainer", reportScope);
  } else if (currentView === "week") {
    renderWeekView();
    renderTimeReport("weekReportContainer", "week");
  } else {
    renderMonthView();
  }
}

function getRawAngleFromPointer(e, canvas) {
  const rect = canvas.getBoundingClientRect();
  const clientX = e.touches ? e.touches[0].clientX : e.clientX;
  const clientY = e.touches ? e.touches[0].clientY : e.clientY;
  const x = clientX - rect.left - rect.width / 2;
  const y = clientY - rect.top - rect.height / 2;
  let angle = Math.atan2(y, x) + Math.PI / 2;
  if (angle < 0) angle += Math.PI * 2;
  return angle;
}

function snapAngleToMin(angle) {
  const rawMin = (angle / (Math.PI * 2)) * 1440;
  const snap = appState.settings.snapMinutes || 15;
  return (Math.round(rawMin / snap) * snap) % 1440;
}

// ==========================================
// 初期化＆イベントリスナー
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
  applyVisualTheme();

  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
      const activeTag = document.activeElement?.tagName;
      if (activeTag === "INPUT" || activeTag === "TEXTAREA") return;
      e.preventDefault();
      execUndo();
    }
  });
  document.getElementById("btnUndo").onclick = execUndo;

  const startHourSelect = document.getElementById("dayStartHourSelect");
  for (let h = 0; h < 24; h++) {
    const opt = document.createElement("option");
    opt.value = h;
    opt.textContent = `${h}:00始まり`;
    if (h === (appState.settings.dayStartHour || 0)) opt.selected = true;
    startHourSelect.appendChild(opt);
  }
  startHourSelect.addEventListener("change", (e) => {
    appState.settings.dayStartHour = Number(e.target.value);
    saveState();
    refreshAll();
  });

  document.getElementById("snapMinutesSelect").addEventListener("change", (e) => {
    appState.settings.snapMinutes = Number(e.target.value);
    saveState();
  });

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });

  document.querySelectorAll(".mini-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      reportScope = btn.dataset.reportScope;
      document.querySelectorAll(".mini-tab").forEach((b) => b.classList.toggle("active", b === btn));
      renderTimeReport("dayReportContainer", reportScope);
    });
  });

  refreshAll();
  window.addEventListener("resize", refreshAll);

  // 1日ビュー日付ナビ
  document.getElementById("datePicker").addEventListener("change", (e) => {
    if (e.target.value) {
      currentDate = e.target.value;
      selectedEventId = null;
      refreshAll();
    }
  });
  document.getElementById("btnPrevDay").onclick = () => {
    currentDate = addDays(currentDate, -1);
    selectedEventId = null;
    refreshAll();
  };
  document.getElementById("btnNextDay").onclick = () => {
    currentDate = addDays(currentDate, 1);
    selectedEventId = null;
    refreshAll();
  };

  // 週間・月間ナビ
  document.getElementById("btnPrevWeek").onclick = () => {
    currentDate = addDays(currentDate, -7);
    refreshAll();
  };
  document.getElementById("btnNextWeek").onclick = () => {
    currentDate = addDays(currentDate, 7);
    refreshAll();
  };
  document.getElementById("btnPrevMonth").onclick = () => {
    const [y, m] = currentDate.split("-").map(Number);
    const dt = new Date(y, m - 2, 1);
    currentDate = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-01`;
    refreshAll();
  };
  document.getElementById("btnNextMonth").onclick = () => {
    const [y, m] = currentDate.split("-").map(Number);
    const dt = new Date(y, m, 1);
    currentDate = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-01`;
    refreshAll();
  };

  // 前日コピー
  document.getElementById("btnCopyPrevDay").onclick = () => {
    const prevDate = addDays(currentDate, -1);
    const prevEvents = getDayData(prevDate).events;
    if (!prevEvents || prevEvents.length === 0) {
      alert("前日の予定データがありません。");
      return;
    }
    if (!confirm(`${prevDate} の予定をコピーして上書きしますか？`)) return;
    pushUndoSnapshot();
    getDayData(currentDate).events = prevEvents.map((ev, idx) => ({
      ...ev,
      id: "ev_" + Date.now() + "_" + idx,
      groupId: null,
      isContinuedNext: false,
      isContinuedPrev: false
    }));
    saveState();
    refreshAll();
  };

  document.getElementById("dayMemoInput").addEventListener("input", (e) => {
    getDayData(currentDate).memo = e.target.value;
    saveState();
    renderCircleChart();
  });

  // 1日テンプレート：今日を保存
  document.getElementById("btnSaveTodayAsDayTpl").onclick = () => {
    const dayData = getDayData(currentDate);
    if (!dayData.events || dayData.events.length === 0) {
      alert("保存する予定がありません。");
      return;
    }
    const name = prompt("1日テンプレートの名前を入力してください：", dayData.memo || "マイ1日テンプレ");
    if (!name) return;
    pushUndoSnapshot();
    appState.dayTemplates.push({
      id: "dtpl_" + Date.now(),
      name: name.trim(),
      memo: dayData.memo || "",
      events: dayData.events.map((ev) => ({
        title: ev.title,
        startMin: ev.startMin,
        endMin: ev.endMin,
        tagId: ev.tagId,
        isOverlay: !!ev.isOverlay
      }))
    });
    saveState();
    renderDayTemplates();
  };

  // 週間テンプレート：今週を保存
  document.getElementById("btnSaveWeekAsTpl").onclick = () => {
    const name = prompt("週間テンプレートの名前を入力してください：", "マイ週間テンプレ");
    if (!name) return;
    pushUndoSnapshot();
    const weekDates = getWeekDates(currentDate);
    appState.weekTemplates.push({
      id: "wtpl_" + Date.now(),
      name: name.trim(),
      days: weekDates.map((dStr) => {
        const d = getDayData(dStr);
        return {
          memo: d.memo || "",
          events: (d.events || []).map((ev) => ({
            title: ev.title,
            startMin: ev.startMin,
            endMin: ev.endMin,
            tagId: ev.tagId,
            isOverlay: !!ev.isOverlay
          }))
        };
      })
    });
    saveState();
    renderWeekTemplateList();
  };

  // 1日テンプレート適用モーダル
  document.getElementById("btnCloseDayTplApplyModal").onclick = () => document.getElementById("dayTplApplyModal").close();
  document.getElementById("btnOpenDayTplEditFromApply").onclick = () => {
    document.getElementById("dayTplApplyModal").close();
    if (activeDayTemplate) openDayTplEditModal(activeDayTemplate);
  };
  document.getElementById("btnExecDayTplApply").onclick = () => {
    if (!activeDayTemplate) return;
    const mode = document.querySelector('input[name="dayTplApplyMode"]:checked').value;
    pushUndoSnapshot();
    const dayObj = getDayData(currentDate);
    if (mode === "overwrite") {
      dayObj.memo = activeDayTemplate.memo || "";
      dayObj.events = activeDayTemplate.events.map((ev, idx) => ({
        ...ev,
        id: "ev_" + Date.now() + "_" + idx,
        groupId: null
      }));
    } else {
      activeDayTemplate.events.forEach((ev, idx) => {
        dayObj.events.push({
          ...ev,
          id: "ev_" + Date.now() + "_" + idx,
          groupId: null,
          isOverlay: true
        });
      });
    }
    saveState();
    document.getElementById("dayTplApplyModal").close();
    refreshAll();
  };

  // 1日テンプレート編集モーダル
  document.getElementById("btnCloseDayTplEditModal").onclick = () => document.getElementById("dayTplEditModal").close();
  document.getElementById("btnAddDayTplEventRow").onclick = () => {
    tempEditingDayTplEvents.push({
      title: "新しい予定",
      startMin: 600,
      endMin: 660,
      tagId: appState.tags[0].id,
      isOverlay: false
    });
    renderDayTplEventsEditor();
  };
  document.getElementById("btnSaveDayTplChanges").onclick = () => {
    if (!activeDayTemplate) return;
    pushUndoSnapshot();
    activeDayTemplate.name = document.getElementById("editDayTplName").value.trim() || activeDayTemplate.name;
    activeDayTemplate.memo = document.getElementById("editDayTplMemo").value.trim();
    activeDayTemplate.events = tempEditingDayTplEvents.map((e) => ({ ...e }));
    saveState();
    document.getElementById("dayTplEditModal").close();
    renderDayTemplates();
  };
  document.getElementById("btnDeleteDayTpl").onclick = () => {
    if (!activeDayTemplate) return;
    if (!confirm(`1日テンプレート「${activeDayTemplate.name}」を削除しますか？`)) return;
    pushUndoSnapshot();
    appState.dayTemplates = appState.dayTemplates.filter((dt) => dt.id !== activeDayTemplate.id);
    saveState();
    document.getElementById("dayTplEditModal").close();
    renderDayTemplates();
  };

  // 選択中バー：内周 ⇄ 外周 優先度入れ替え
  document.getElementById("btnToggleRingLayer").onclick = () => {
    if (!selectedEventId) return;
    const effEv = getEffectiveDayEvents(currentDate).find((e) => e.id === selectedEventId);
    if (!effEv) return;

    pushUndoSnapshot();
    const targetDay = getDayData(effEv.sourceDate || currentDate);
    const orig = targetDay.events.find((item) => item.id === effEv.id);
    if (orig) {
      const nextIsOverlay = !orig.isOverlay;
      if (!nextIsOverlay) {
        pushOverlappingInnerToOuter(targetDay.events, orig.startMin, orig.endMin, orig.id);
      }
      orig.isOverlay = nextIsOverlay;
    }
    saveState();
    refreshAll();
  };

  document.getElementById("btnQuickEditModal").onclick = () => {
    const ev = getEffectiveDayEvents(currentDate).find((e) => e.id === selectedEventId);
    if (ev) openEditEventModal(ev);
  };
  document.getElementById("btnDeselectEv").onclick = () => {
    selectedEventId = null;
    updateSelectedEventBar();
    renderEventList();
    renderCircleChart();
  };

  // 繰り返し＆ミニカレンダーイベント
  document.querySelectorAll(".rep-tab").forEach((btn) => {
    btn.onclick = () => setRepeatMode(btn.dataset.repMode);
  });
  document.getElementById("btnMiniCalPrev").onclick = () => {
    miniCalYearMonth.month -= 1;
    if (miniCalYearMonth.month < 1) {
      miniCalYearMonth.month = 12;
      miniCalYearMonth.year -= 1;
    }
    renderMiniCalendar();
  };
  document.getElementById("btnMiniCalNext").onclick = () => {
    miniCalYearMonth.month += 1;
    if (miniCalYearMonth.month > 12) {
      miniCalYearMonth.month = 1;
      miniCalYearMonth.year += 1;
    }
    renderMiniCalendar();
  };

  document.getElementById("btnOpenAddEventModal").onclick = () => openAddEventModal();
  document.getElementById("btnCloseEventModal").onclick = () => document.getElementById("eventModal").close();

  document.getElementById("eventForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const title = document.getElementById("evTitle").value.trim();
    const startMin = timeStrToMin(document.getElementById("evStart").value);
    let endMin = timeStrToMin(document.getElementById("evEnd").value);
    if (endMin === 1439) endMin = 1440;
    const memo = document.getElementById("evMemo").value.trim();
    const isOverlay = document.getElementById("evOverlay").checked;

    let updateLinkedGroup = false;
    if (editingEventObj && editingEventObj.groupId) {
      updateLinkedGroup = confirm("この予定は日またぎで連続しています。\n前後日のつながっている予定もまとめて更新しますか？");
    }

    pushUndoSnapshot();
    const payload = { title, startMin, endMin, tagId: selectedTagId, memo, isOverlay };

    if (editingEventObj) {
      saveEventWithCrossDay(currentDate, payload, editingEventObj, updateLinkedGroup);
    } else {
      getTargetDatesForSubmission().forEach((dStr) => {
        saveEventWithCrossDay(dStr, payload, null, false);
      });
    }

    saveState();
    document.getElementById("eventModal").close();
    refreshAll();
  });

  document.getElementById("btnDeleteEvent").onclick = () => {
    if (!editingEventObj) return;
    pushUndoSnapshot();
    if (editingEventObj.groupId) {
      const delAll = confirm("この予定は日またぎで連続しています。\nつながっている前後日の予定もまとめて削除しますか？（キャンセルで当日分のみ削除）");
      if (delAll) {
        [addDays(currentDate, -1), currentDate, addDays(currentDate, 1)].forEach((d) => {
          const dayObj = getDayData(d);
          dayObj.events = dayObj.events.filter((e) => e.groupId !== editingEventObj.groupId);
        });
      } else {
        const dayObj = getDayData(currentDate);
        dayObj.events = dayObj.events.filter((e) => e.id !== editingEventObj.id);
      }
    } else {
      const dayObj = getDayData(currentDate);
      dayObj.events = dayObj.events.filter((e) => e.id !== editingEventObj.id);
    }
    if (selectedEventId === editingEventObj.id) selectedEventId = null;
    saveState();
    document.getElementById("eventModal").close();
    refreshAll();
  };

  // ==========================================
  // 1日ビュー Canvas マウス・タッチ操作
  // ==========================================
  const canvasEl = document.getElementById("circleCanvas");
  let pointerDownInfo = null;

  const onPointerDown = (e) => {
    const rect = canvasEl.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const dx = px - rect.width / 2;
    const dy = py - rect.height / 2;
    const dist = Math.hypot(dx, dy);

    const rawAngle = getRawAngleFromPointer(e, canvasEl);
    const snappedMin = snapAngleToMin(rawAngle);

    const hitHandle = handleHitRegions.find((h) => Math.hypot(px - h.x, py - h.y) <= h.r);
    if (hitHandle) {
      e.preventDefault();
      dragState = {
        mode: hitHandle.type,
        anchorMin: snappedMin,
        currentMin: snappedMin,
        cumulativeDelta: 0,
        lastRawAngle: rawAngle,
        targetEvent: hitHandle.event
      };
      pointerDownInfo = { px, py, moved: false };
      renderCircleChart();
      return;
    }

    const outerR = rect.width * 0.315;
    const innerR = outerR * (appState.settings.donutRatio ?? 0.45);
    const inRing = dist >= innerR * 0.8 && dist <= outerR * 1.4;

    pointerDownInfo = { px, py, dist, rawAngle, snappedMin, inRing, moved: false };
  };

  const onPointerMove = (e) => {
    if (!pointerDownInfo && dragState.mode === "none") return;

    const rect = canvasEl.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const px = clientX - rect.left;
    const py = clientY - rect.top;

    if (pointerDownInfo && !pointerDownInfo.moved) {
      if (Math.hypot(px - pointerDownInfo.px, py - pointerDownInfo.py) > 6) {
        pointerDownInfo.moved = true;
        if (dragState.mode === "none" && pointerDownInfo.inRing) {
          dragState = {
            mode: "create_new",
            anchorMin: pointerDownInfo.snappedMin,
            currentMin: pointerDownInfo.snappedMin,
            cumulativeDelta: 0,
            lastRawAngle: pointerDownInfo.rawAngle,
            targetEvent: null
          };
        }
      }
    }

    if (dragState.mode !== "none") {
      e.preventDefault();
      const rawAngle = getRawAngleFromPointer(e, canvasEl);
      let diff = rawAngle - dragState.lastRawAngle;
      if (diff > Math.PI) diff -= Math.PI * 2;
      if (diff < -Math.PI) diff += Math.PI * 2;
      dragState.cumulativeDelta += diff;
      dragState.lastRawAngle = rawAngle;
      dragState.currentMin = snapAngleToMin(rawAngle);
      renderCircleChart();
    }
  };

  const onPointerUp = () => {
    if (dragState.mode === "create_new") {
      const isCCW = dragState.cumulativeDelta < 0;
      const effS = isCCW ? dragState.currentMin : dragState.anchorMin;
      const effE = isCCW ? dragState.anchorMin : dragState.currentMin;

      dragState.mode = "none";
      pointerDownInfo = null;
      renderCircleChart();

      if (effS !== effE) {
        const offsetMin = (appState.settings.dayStartHour || 0) * 60;
        const realStart = (effS + offsetMin) % 1440;
        const realEnd = (effE + offsetMin) % 1440;
        openAddEventModal(realStart, realEnd);
      }
      return;
    }

    if (dragState.mode === "resize_start" || dragState.mode === "resize_end") {
      const ev = dragState.targetEvent;
      const offsetMin = (appState.settings.dayStartHour || 0) * 60;
      const newEffStart = dragState.mode === "resize_start" ? dragState.currentMin : ev.effStartMin;
      const newEffEnd = dragState.mode === "resize_end" ? dragState.currentMin : ev.effEndMin;

      dragState.mode = "none";
      pointerDownInfo = null;

      if (newEffStart !== newEffEnd) {
        pushUndoSnapshot();
        const realStart = (newEffStart + offsetMin) % 1440;
        let realEnd = (newEffEnd + offsetMin) % 1440;
        if (realEnd === 0 && newEffEnd === 1440) realEnd = 1440;

        const targetDay = getDayData(ev.sourceDate || currentDate);
        const orig = targetDay.events.find((item) => item.id === ev.id);
        if (orig) {
          orig.startMin = realStart;
          orig.endMin = realEnd === 0 ? 1440 : realEnd;
          if (!orig.isOverlay) {
            pushOverlappingInnerToOuter(targetDay.events, orig.startMin, orig.endMin, orig.id);
          }
        }
        saveState();
      }
      refreshAll();
      return;
    }

    if (pointerDownInfo && !pointerDownInfo.moved) {
      const { px, py, dist, snappedMin, inRing } = pointerDownInfo;
      pointerDownInfo = null;

      const hitBadge = badgeHitRegions.find(
        (b) => Math.abs(px - b.x) <= b.w / 2 + 4 && Math.abs(py - b.y) <= b.h / 2 + 4
      );
      if (hitBadge) {
        currentDate = hitBadge.targetDate;
        selectedEventId = null;
        refreshAll();
        return;
      }

      const hitEv = [...hitRegions].reverse().find(
        (r) => dist >= r.rMin && dist <= r.rMax && snappedMin >= r.startMin && snappedMin <= r.endMin
      );
      if (hitEv) {
        if (selectedEventId === hitEv.event.id) {
          openEditEventModal(hitEv.event);
        } else {
          selectedEventId = hitEv.event.id;
          updateSelectedEventBar();
          renderEventList();
          renderCircleChart();
        }
        return;
      }

      if (inRing) {
        selectedEventId = null;
        updateSelectedEventBar();
        const offsetMin = (appState.settings.dayStartHour || 0) * 60;
        const realStart = (snappedMin + offsetMin) % 1440;
        const realEnd = (realStart + 60) % 1440;
        openAddEventModal(realStart, realEnd);
      }
    }

    pointerDownInfo = null;
  };

  canvasEl.addEventListener("mousedown", onPointerDown);
  window.addEventListener("mousemove", onPointerMove);
  window.addEventListener("mouseup", onPointerUp);

  canvasEl.addEventListener("touchstart", onPointerDown, { passive: false });
  window.addEventListener("touchmove", onPointerMove, { passive: false });
  window.addEventListener("touchend", onPointerUp);

  // ==========================================
  // 週間ビュー Canvas ホバー＆クリック（日またぎ線含む）
  // ==========================================
  const weekCanvas = document.getElementById("weekCanvas");

  const findHoveredBridge = (mx, my) => {
    for (const bp of weekBridgeHitPaths) {
      if (bp.samples.some((pt) => Math.hypot(mx - pt.x, my - pt.y) <= 10)) {
        return bp;
      }
    }
    return null;
  };

  weekCanvas.addEventListener("mousemove", (e) => {
    const rect = weekCanvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    let foundGroup = null;

    // 1. ブリッジ線上のホバー判定
    const hitBridge = findHoveredBridge(mx, my);
    if (hitBridge) {
      foundGroup = hitBridge.groupId;
    } else {
      // 2. 各日円グラフ上のセグメント判定
      for (const r of weekHitRegions) {
        const dx = mx - r.cx;
        const dy = my - r.cy;
        const dist = Math.hypot(dx, dy);
        if (dist >= r.rMin && dist <= r.rMax) {
          let angle = Math.atan2(dy, dx) + Math.PI / 2;
          if (angle < 0) angle += Math.PI * 2;
          const min = (angle / (Math.PI * 2)) * 1440;
          if (min >= r.startMin && min <= r.endMin && r.event.groupId) {
            foundGroup = r.event.groupId;
            break;
          }
        }
      }
    }

    if (foundGroup !== hoveredGroupId) {
      hoveredGroupId = foundGroup;
      renderWeekView();
    }
  });

  weekCanvas.addEventListener("click", (e) => {
    const rect = weekCanvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    // ブリッジ線をクリックした場合はその開始日の1日ビューへジャンプ
    const hitBridge = findHoveredBridge(mx, my);
    if (hitBridge) {
      currentDate = hitBridge.targetDate;
      selectedEventId = null;
      switchView("day");
      return;
    }

    const box = weekDayHitBoxes.find(
      (b) => mx >= b.xMin && mx <= b.xMax && my >= b.yMin && my <= b.yMax
    );
    if (box) {
      currentDate = box.dateStr;
      selectedEventId = null;
      switchView("day");
    }
  });

  // ==========================================
  // 単品テンプレート確認＆作成・編集モーダル
  // ==========================================
  const tplConfirmModal = document.getElementById("tplConfirmModal");
  document.getElementById("btnCloseTplConfirmModal").onclick = () => tplConfirmModal.close();
  document.getElementById("btnCancelTplAdd").onclick = () => tplConfirmModal.close();
  document.getElementById("btnExecTplAdd").onclick = () => {
    if (!pendingTemplate) return;
    pushUndoSnapshot();
    const isOverlay = document.getElementById("tplConfirmOverlay").checked;
    saveEventWithCrossDay(currentDate, {
      title: pendingTemplate.title,
      startMin: pendingTemplate.startMin,
      endMin: pendingTemplate.endMin,
      tagId: pendingTemplate.tagId,
      memo: "",
      isOverlay
    });
    saveState();
    tplConfirmModal.close();
    refreshAll();
  };

  const tplModal = document.getElementById("tplModal");
  document.getElementById("btnOpenTplModal").onclick = () => openTemplateEditModal(null);
  document.getElementById("btnCloseTplModal").onclick = () => tplModal.close();

  document.getElementById("tplForm").addEventListener("submit", (e) => {
    e.preventDefault();
    pushUndoSnapshot();
    const editId = document.getElementById("editTplId").value;
    const payload = {
      id: editId || "tpl_" + Date.now(),
      title: document.getElementById("tplTitle").value.trim(),
      startMin: timeStrToMin(document.getElementById("tplStart").value),
      endMin: timeStrToMin(document.getElementById("tplEnd").value),
      tagId: document.getElementById("tplTag").value
    };
    if (editId) {
      const idx = appState.templates.findIndex((t) => t.id === editId);
      if (idx !== -1) appState.templates[idx] = payload;
    } else {
      appState.templates.push(payload);
    }
    saveState();
    renderTemplates();
    tplModal.close();
  });

  // ==========================================
  // タグ追加・編集・管理モーダル
  // ==========================================
  const tagModal = document.getElementById("tagModal");
  document.getElementById("btnOpenTagModal").onclick = () => {
    resetTagForm();
    renderManageTagList();
    tagModal.showModal();
  };
  document.getElementById("btnCloseTagModal").onclick = () => tagModal.close();
  document.getElementById("btnCancelTagEdit").onclick = resetTagForm;

  document.getElementById("tagForm").addEventListener("submit", (e) => {
    e.preventDefault();
    pushUndoSnapshot();
    const editId = document.getElementById("editTagId").value;
    const name = document.getElementById("newTagName").value.trim();
    const color = document.getElementById("newTagColor").value;
    const icon = document.getElementById("newTagIcon").value;

    if (editId) {
      const target = appState.tags.find((t) => t.id === editId);
      if (target) {
        target.name = name;
        target.color = color;
        target.icon = icon;
      }
    } else {
      const newId = "tag_" + Date.now();
      appState.tags.push({ id: newId, name, color, icon, isSystem: false });
      selectedTagId = newId;
    }
    saveState();
    resetTagForm();
    renderManageTagList();
    refreshAll();
  });

  // ==========================================
  // カスタムモーダル操作
  // ==========================================
  const customModal = document.getElementById("customModal");
  document.getElementById("btnOpenCustomModal").onclick = () => {
    renderCustomModalUI();
    customModal.showModal();
  };
  document.getElementById("btnCloseCustomModal").onclick = () => customModal.close();

  document.querySelectorAll("#uiStyleSelector .opt-card").forEach((btn) => {
    btn.onclick = () => {
      appState.settings.uiStyle = btn.dataset.style;
      saveState();
      renderCustomModalUI();
      refreshAll();
    };
  });

  document.querySelectorAll("#themeModeSelector .opt-card").forEach((btn) => {
    btn.onclick = () => {
      appState.settings.themeMode = btn.dataset.themeVal;
      saveState();
      renderCustomModalUI();
      refreshAll();
    };
  });

  document.getElementById("editAccentColor").addEventListener("input", (e) => {
    appState.settings.accentColor = e.target.value;
    appState.settings.accentSecondary = e.target.value;
    appState.settings.activePaletteId = "custom_editing";
    saveState();
    refreshAll();
  });

  document.getElementById("btnSaveCustomPalette").onclick = () => {
    const nameInput = document.getElementById("customPaletteName");
    const name = nameInput.value.trim() || `マイテーマ${(appState.customPalettes.length + 1)}`;
    const newPal = {
      id: "pal_custom_" + Date.now(),
      name,
      isCustom: true,
      uiStyle: appState.settings.uiStyle,
      themeMode: appState.settings.themeMode,
      accent: appState.settings.accentColor || "#6366f1",
      accentSecondary: appState.settings.accentSecondary || "#ec4899",
      colors: appState.tags.map((t) => t.color)
    };
    appState.customPalettes.push(newPal);
    appState.settings.activePaletteId = newPal.id;
    nameInput.value = "";
    saveState();
    renderCustomModalUI();
  };

  document.getElementById("donutRatioSlider").addEventListener("input", (e) => {
    const pct = Number(e.target.value);
    appState.settings.donutRatio = pct / 100;
    document.getElementById("donutRatioVal").textContent = `${pct}%`;
    saveState();
    refreshAll();
  });

  document.getElementById("centerDisplaySelect").addEventListener("change", (e) => {
    appState.settings.centerDisplay = e.target.value;
    saveState();
    refreshAll();
  });

  document.getElementById("labelDisplaySelect").addEventListener("change", (e) => {
    appState.settings.labelDisplay = e.target.value;
    saveState();
    refreshAll();
  });

  document.getElementById("btnExportJson").onclick = () => {
    const blob = new Blob([JSON.stringify(appState, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `24h-circle-planner-${currentDate}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  document.getElementById("inputImportJson").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const imported = JSON.parse(ev.target.result);
        if (imported && imported.days && imported.tags) {
          pushUndoSnapshot();
          appState = imported;
          saveState();
          refreshAll();
          alert("データを復元しました！");
          customModal.close();
        }
      } catch (err) {
        alert("JSONファイルの読み込みに失敗しました。");
      }
    };
    reader.readAsText(file);
  });

  const shareModal = document.getElementById("shareModal");
  document.getElementById("btnShareImage").onclick = () => {
    lastShareDataUrl = generateShareCardImage();
    document.getElementById("sharePreviewImg").src = lastShareDataUrl;
    shareModal.showModal();
  };
  document.getElementById("btnCloseShareModal").onclick = () => shareModal.close();

  document.getElementById("btnDownloadPng").onclick = () => {
    if (!lastShareDataUrl) return;
    const a = document.createElement("a");
    a.href = lastShareDataUrl;
    a.download = `my-24h-${currentDate}.png`;
    a.click();
  };

  document.getElementById("btnWebShare").onclick = async () => {
    if (!lastShareDataUrl) return;
    try {
      const res = await fetch(lastShareDataUrl);
      const blob = await res.blob();
      const file = new File([blob], `my-24h-${currentDate}.png`, { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `My 24h Schedule (${currentDate})`,
          text: getDayData(currentDate).memo || "今日の1日円グラフ！",
          files: [file]
        });
      } else {
        alert("お使いのブラウザは直接の共有シートに未対応のため、「画像を保存 (PNG)」から保存してシェアしてください！");
      }
    } catch (err) {
      console.log("Share cancelled:", err);
    }
  };

  document.getElementById("btnResetSample").onclick = () => {
    if (!confirm("すべてのデータを初期サンプルに戻しますか？")) return;
    pushUndoSnapshot();
    appState = createDefaultState();
    currentDate = getTodayStr();
    selectedEventId = null;
    saveState();
    refreshAll();
  };
});