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
let weekBridgeHitPaths = [];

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
let activeDayTemplate = null;
let editingEventObj = null;
let tempEditingDayTplEvents = [];
// ★追加：ドラッグ作成時の日またぎ方向を保持 ("none" | "prev" | "next")
let pendingCrossDayDir = "none";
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

// ★差し替え：前日またぎ / 翌日またぎの両方に対応した安全な保存関数
function saveEventWithCrossDay(dateStr, payload, editTargetEvent = null, updateLinkedGroup = false, crossDayDir = "none") {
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

  let { title, startMin, endMin, tagId, memo, isOverlay } = payload;
  // 念のため0〜1440に収める
  startMin = Math.max(0, Math.min(1440, Math.round(startMin)));
  endMin = Math.max(0, Math.min(1440, Math.round(endMin)));

  // 日またぎ判定：ドラッグで「前日」が指定された場合、または終了<=開始の場合
  const isCrossDay = crossDayDir === "prev" || crossDayDir === "next" || endMin <= startMin;

  if (isCrossDay && startMin !== endMin) {
    const groupId = "grp_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5);
    let prevDateStr, nextDateStr;

    if (crossDayDir === "prev") {
      // 反時計回りで0:00をまたいだ → 前日 〜 当日
      prevDateStr = addDays(dateStr, -1);
      nextDateStr = dateStr;
    } else {
      // 時計回りで0:00をまたいだ / フォーム手入力（A案） → 当日 〜 翌日
      prevDateStr = dateStr;
      nextDateStr = addDays(dateStr, 1);
    }

    // 前半（prevDateStr の startMin 〜 24:00）
    if (startMin < 1440) {
      const day1 = getDayData(prevDateStr);
      if (!isOverlay) pushOverlappingInnerToOuter(day1.events, startMin, 1440);
      day1.events.push({
        id: "ev_" + Date.now() + "_1_" + Math.random().toString(36).slice(2, 5),
        groupId, title, startMin, endMin: 1440, tagId, memo, isOverlay,
        isContinuedNext: true, isContinuedPrev: false
      });
    }

    // 後半（nextDateStr の 0:00 〜 endMin）
    if (endMin > 0) {
      const day2 = getDayData(nextDateStr);
      if (!isOverlay) pushOverlappingInnerToOuter(day2.events, 0, endMin);
      day2.events.push({
        id: "ev_" + Date.now() + "_2_" + Math.random().toString(36).slice(2, 5),
        groupId, title, startMin: 0, endMin, tagId, memo, isOverlay,
        isContinuedNext: false, isContinuedPrev: true
      });
    }
  } else {
    // 通常の当日内予定（必ず startMin < endMin にする）
    const s = Math.min(startMin, endMin);
    const e = Math.max(startMin, endMin);
    if (e > s) {
      const day1 = getDayData(dateStr);
      if (!isOverlay) pushOverlappingInnerToOuter(day1.events, s, e);
      day1.events.push({
        id: "ev_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5),
        groupId: null, title, startMin: s, endMin: e, tagId, memo, isOverlay,
        isContinuedNext: false, isContinuedPrev: false
      });
    }
  }
}