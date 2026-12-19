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