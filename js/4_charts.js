function assignOverlayLanes(overlayEvents) {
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

  ctx.beginPath();
  ctx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
  if (innerRadius > 0) ctx.arc(cx, cy, innerRadius, 0, Math.PI * 2, true);
  ctx.fillStyle = isDark ? "#334155" : "#f1f5f9";
  ctx.fill();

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
    if (rIn > 0) ctx.arc(cx, cy, rIn, endAngle, startAngle, true);
    else ctx.lineTo(cx, cy);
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

    regions.push({ event: ev, startMin: dispStart, endMin: dispEnd, rMin: rIn, rMax: rOut + 4 });

    if (isSelected) {
      const midR = (rIn + rOut) / 2;
      [{ type: "resize_start", ang: startAngle }, { type: "resize_end", ang: endAngle }].forEach((hObj) => {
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
    let prefix = ev.isContinuedPrev ? "←" : ev.isContinuedNext ? "→" : "";
    const hours = (duration / 60).toFixed(1).replace(/\.0$/, "");
    const fullText = labelDisplay === "title" ? `${prefix}${ev.title}` : `${prefix}${ev.title} (${hours}h)`;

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
        text: `${ev.title}`,
        color: tag.color,
        isContinuedPrev: !!ev.isContinuedPrev,
        isContinuedNext: !!ev.isContinuedNext
      });
    }

    if (!isOverlayRing && ev.isContinuedNext) {
      badges.push({ ...drawCrossDayBadge(ctx, cx, cy, outerRadius, endAngle - 0.05, "→翌日", tag.color), targetDate: addDays(targetDateStr, 1) });
    }
    if (!isOverlayRing && ev.isContinuedPrev) {
      badges.push({ ...drawCrossDayBadge(ctx, cx, cy, outerRadius, startAngle + 0.05, "←前日", tag.color), targetDate: addDays(targetDateStr, -1) });
    }
  };

  innerEvents.forEach((ev) => drawSegmentWithLabel(ev, innerRadius, outerRadius, false));
  overlayEvents.forEach((ev) => {
    const laneIdx = laneMap.get(ev.id) || 0;
    const rIn = outerRadius + laneGap + laneIdx * (laneThickness + laneGap);
    drawSegmentWithLabel(ev, rIn, rIn + laneThickness, true);
  });

  const labelDist = maxOuterEdge + 22;
  ctx.save();
  for (let h = 0; h < 24; h += 3) {
    const angle = (h / 24) * Math.PI * 2 - Math.PI / 2;
    const actualHour = (h + startOffsetHour) % 24;

    ctx.beginPath();
    ctx.setLineDash([3, 3]);
    ctx.moveTo(cx + Math.cos(angle) * (outerRadius + 2), cy + Math.sin(angle) * (outerRadius + 2));
    ctx.lineTo(cx + Math.cos(angle) * (labelDist - 12), cy + Math.sin(angle) * (labelDist - 12));
    ctx.strokeStyle = isDark ? "rgba(148, 163, 184, 0.55)" : "rgba(148, 163, 184, 0.7)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.fillStyle = isDark ? "#94a3b8" : "#64748b";
    ctx.font = "600 10.5px 'Inter', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${actualHour}:00`, cx + Math.cos(angle) * labelDist, cy + Math.sin(angle) * labelDist);
  }
  ctx.restore();

  // コールアウト描画
  const leftCallouts = [];
  const rightCallouts = [];
  const elbowBaseR = labelDist + 16;
  callouts.forEach((c) => {
    const item = {
      ...c,
      x1: cx + Math.cos(c.angle) * c.rEdge,
      y1: cy + Math.sin(c.angle) * c.rEdge,
      y2: cy + Math.sin(c.angle) * elbowBaseR,
      isRight: Math.cos(c.angle) >= 0
    };
    if (item.isRight) rightCallouts.push(item);
    else leftCallouts.push(item);
  });

  const resolveVerticalOverlap = (list) => {
    list.sort((a, b) => a.y2 - b.y2);
    const minGap = 15;
    for (let i = 1; i < list.length; i++) {
      if (list[i].y2 < list[i - 1].y2 + minGap) list[i].y2 = list[i - 1].y2 + minGap;
    }
    if (list.length > 0 && list[list.length - 1].y2 > size - 14) {
      list[list.length - 1].y2 = size - 14;
      for (let i = list.length - 2; i >= 0; i--) {
        if (list[i].y2 > list[i + 1].y2 - minGap) list[i].y2 = Math.max(14, list[i + 1].y2 - minGap);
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
    const maxTextWidth = Math.max(38, c.isRight ? (size - x3 - 26) : (x3 - 26));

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
    const textX = x3 + (c.isRight ? 4 : -4);
    ctx.fillText(c.text, textX, c.y2, maxTextWidth);

    if (c.isContinuedPrev || c.isContinuedNext) {
      const measuredW = Math.min(maxTextWidth, ctx.measureText(c.text).width);
      const btnR = 8.5;
      const btnX = c.isRight
        ? textX + measuredW + btnR + 4
        : textX - measuredW - btnR - 4;
      const btnY = c.y2;

      ctx.beginPath();
      ctx.arc(btnX, btnY, btnR, 0, Math.PI * 2);
      ctx.fillStyle = "#0f172a";
      ctx.fill();
      ctx.strokeStyle = c.color;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = "700 9px 'Noto Sans JP', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(c.isContinuedPrev ? "←" : "→", btnX, btnY + 0.5);

      badges.push({
        x: btnX,
        y: btnY,
        w: btnR * 2 + 4,
        h: btnR * 2 + 4,
        targetDate: c.isContinuedPrev ? addDays(targetDateStr, -1) : addDays(targetDateStr, 1)
      });
    }
    ctx.restore();
  });

  // ドラッグ新規作成プレビュー
  let previewRange = null;
  if (!options.hideInteractive && dragState.mode === "create_new" && dragState.anchorMin !== null) {
    const isCCW = dragState.cumulativeDelta < 0;
    const sMin = isCCW ? dragState.currentMin : dragState.anchorMin;
    const eMin = isCCW ? dragState.anchorMin : dragState.currentMin;
    previewRange = { sMin, eMin };

    const activeTag = appState.tags.find((t) => t.id === selectedTagId) || appState.tags[0];
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, outerRadius + 4, effMinToAngle(sMin), effMinToAngle(eMin));
    if (innerRadius > 0) ctx.arc(cx, cy, innerRadius, effMinToAngle(eMin), effMinToAngle(sMin), true);
    else ctx.lineTo(cx, cy);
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

  // 中央表示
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
        .reduce((acc, e) => acc + Math.max(0, e.effEndMin - e.effStartMin), 0);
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
      ctx.fillStyle = isDark ? "#f8fafc" : "#0f172a";
      ctx.font = "700 11px 'Noto Sans JP', sans-serif";
      ctx.fillText(dayData.memo || "No Theme", cx, cy + 9, innerRadius * 1.65);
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

function renderWeekView() {
  const weekDates = getWeekDates(currentDate);
  document.getElementById("weekRangeLabel").textContent = `${weekDates[0].replace(/-/g, "/")} 〜 ${weekDates[6].slice(5).replace(/-/g, "/")}`;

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
    { row: 0, col: 0, colsInRow: 4 }, { row: 0, col: 1, colsInRow: 4 },
    { row: 0, col: 2, colsInRow: 4 }, { row: 0, col: 3, colsInRow: 4 },
    { row: 1, col: 0, colsInRow: 3 }, { row: 1, col: 1, colsInRow: 3 },
    { row: 1, col: 2, colsInRow: 3 }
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

    weekDayHitBoxes.push({ dateStr, xMin: cx - outerR - 16, xMax: cx + outerR + 16, yMin: cy - outerR - 34, yMax: cy + outerR + 16 });

    ctx.save();
    ctx.fillStyle = dateStr === getTodayStr() ? accentColor : idx === 0 ? "#ef4444" : idx === 6 ? "#3b82f6" : isDark ? "#e2e8f0" : "#334155";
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
      if (innerR > 0) ctx.arc(cx, cy, innerR, endAngle, startAngle, true);
      else ctx.lineTo(cx, cy);
      ctx.closePath();

      ctx.fillStyle = tag.color;
      ctx.fill();
      ctx.strokeStyle = isHighlighted ? (isDark ? "#ffffff" : "#0f172a") : (isDark ? "#1e293b" : "#ffffff");
      ctx.lineWidth = isHighlighted ? 2.5 : 1.5;
      ctx.stroke();
      ctx.restore();

      weekHitRegions.push({ dateStr, event: ev, cx, cy, rMin: innerR, rMax: outerR + 5, startMin: ev.startMin, endMin: ev.endMin });

      if (ev.groupId) {
        if (!groupAnchors[ev.groupId]) groupAnchors[ev.groupId] = [];
        const anchorAngle = ev.isContinuedNext ? endAngle : startAngle;
        const midR = innerR > 0 ? (innerR + outerR) / 2 : outerR * 0.6;
        groupAnchors[ev.groupId].push({ x: cx + Math.cos(anchorAngle) * midR, y: cy + Math.sin(anchorAngle) * midR, color: tag.color, dateStr });
      }
    });

    if (innerR > 16) {
      const totalMin = events.filter((e) => !e.isOverlay).reduce((acc, e) => acc + Math.max(0, e.endMin - e.startMin), 0);
      ctx.save();
      ctx.fillStyle = isDark ? "#cbd5e1" : "#475569";
      ctx.font = "700 11px 'Inter', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${(totalMin / 60).toFixed(1)}h`, cx, cy);
      ctx.restore();
    }
  });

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

      const samples = [];
      for (let t = 0; t <= 1; t += 0.05) {
        const inv = 1 - t;
        samples.push({
          x: inv * inv * inv * p1.x + 3 * inv * inv * t * cp1x + 3 * inv * t * t * cp2x + t * t * t * p2.x,
          y: inv * inv * inv * p1.y + 3 * inv * inv * t * cp1y + 3 * inv * t * t * cp2y + t * t * t * p2.y
        });
      }
      weekBridgeHitPaths.push({ groupId, targetDate: p1.dateStr, samples });
    }
  });

  renderWeekTemplateList();
}

function renderMonthView() {
  const [y, m] = currentDate.split("-").map(Number);
  document.getElementById("monthTitleLabel").textContent = `${y}年 ${m}月`;

  const grid = document.getElementById("monthCalendarGrid");
  grid.innerHTML = "";
  const firstDay = new Date(y, m - 1, 1);
  const lastDate = new Date(y, m, 0).getDate();
  const startOffset = firstDay.getDay();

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
  ctx.beginPath();
  ctx.arc(29, 29, 25, 0, Math.PI * 2);
  ctx.arc(29, 29, 11, 0, Math.PI * 2, true);
  ctx.fillStyle = appState.settings.themeMode === "dark" ? "#334155" : "#e2e8f0";
  ctx.fill();

  events.filter((e) => !e.isOverlay).forEach((ev) => {
    const tag = appState.tags.find((t) => t.id === ev.tagId) || appState.tags[0];
    ctx.beginPath();
    ctx.arc(29, 29, 25, (ev.startMin / 1440) * Math.PI * 2 - Math.PI / 2, (ev.endMin / 1440) * Math.PI * 2 - Math.PI / 2);
    ctx.arc(29, 29, 11, (ev.endMin / 1440) * Math.PI * 2 - Math.PI / 2, (ev.startMin / 1440) * Math.PI * 2 - Math.PI / 2, true);
    ctx.closePath();
    ctx.fillStyle = tag.color;
    ctx.fill();
  });
}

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
  const tagSums = appState.tags.map((t) => ({
    ...t,
    min: effEvs.filter((e) => e.tagId === t.id).reduce((s, e) => s + Math.max(0, e.effEndMin - e.effStartMin), 0)
  })).filter((t) => t.min > 0).sort((a, b) => b.min - a.min).slice(0, 4);

  let chipX = 80;
  tagSums.forEach((t) => {
    const label = `${t.name}: ${(t.min / 60).toFixed(1)}h`;
    ctx.save();
    ctx.font = "700 16px 'Noto Sans JP', sans-serif";
    const w = ctx.measureText(label).width + 38;
    ctx.fillStyle = isDark ? "#334155" : "#f1f5f9";
    ctx.beginPath();
    ctx.roundRect(chipX, 740, w, 38, 12);
    ctx.fill();
    ctx.fillStyle = t.color;
    ctx.beginPath();
    ctx.arc(chipX + 18, 759, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isDark ? "#f8fafc" : "#0f172a";
    ctx.fillText(label, chipX + 30, 765);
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

// ★追加：週間ビュー画像生成
function generateWeekShareImage() {
  const weekCanvas = document.getElementById("weekCanvas");
  const cardW = 1000;
  const cardH = 740;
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
  ctx.roundRect(36, 36, cardW - 72, cardH - 72, 28);
  ctx.fill();
  ctx.strokeStyle = isDark ? "#334155" : "#e2e8f0";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  const weekDates = getWeekDates(currentDate);
  ctx.save();
  ctx.fillStyle = accentColor;
  ctx.font = "800 18px 'Inter', sans-serif";
  ctx.fillText("24h Circle Planner - Weekly", 76, 88);
  ctx.fillStyle = isDark ? "#f8fafc" : "#0f172a";
  ctx.font = "800 30px 'Inter', 'Noto Sans JP', sans-serif";
  ctx.fillText(`${weekDates[0].replace(/-/g, "/")} 〜 ${weekDates[6].slice(5).replace(/-/g, "/")}`, 76, 130);
  ctx.restore();

  // 既存の週間Canvasを中央に描き込む
  if (weekCanvas && weekCanvas.width > 0 && weekCanvas.height > 0) {
    const targetW = cardW - 140;
    const targetH = (weekCanvas.height / weekCanvas.width) * targetW;
    ctx.drawImage(weekCanvas, 70, 155, targetW, Math.min(targetH, 420));
  }

  // 下部に週間タグ集計チップ
  const tagTotals = {};
  appState.tags.forEach((t) => (tagTotals[t.id] = 0));
  weekDates.forEach((d) => {
    (getDayData(d).events || []).filter((e) => !e.isOverlay).forEach((ev) => {
      const dur = Math.max(0, ev.endMin - ev.startMin);
      tagTotals[ev.tagId] = (tagTotals[ev.tagId] || 0) + dur;
    });
  });
  const topTags = appState.tags
    .map((t) => ({ ...t, min: tagTotals[t.id] || 0 }))
    .filter((t) => t.min > 0)
    .sort((a, b) => b.min - a.min)
    .slice(0, 5);

  let chipX = 76;
  topTags.forEach((t) => {
    const label = `${t.name}: ${(t.min / 60).toFixed(1)}h`;
    ctx.save();
    ctx.font = "700 15px 'Noto Sans JP', sans-serif";
    const w = ctx.measureText(label).width + 36;
    ctx.fillStyle = isDark ? "#334155" : "#f1f5f9";
    ctx.beginPath();
    ctx.roundRect(chipX, 600, w, 36, 12);
    ctx.fill();
    ctx.fillStyle = t.color;
    ctx.beginPath();
    ctx.arc(chipX + 16, 618, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isDark ? "#f8fafc" : "#0f172a";
    ctx.fillText(label, chipX + 28, 623);
    ctx.restore();
    chipX += w + 10;
  });

  ctx.save();
  ctx.fillStyle = accentSec;
  ctx.font = "600 14px 'Inter', sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("Created with 24h Circle Planner", cardW - 76, cardH - 60);
  ctx.restore();

  return offCanvas.toDataURL("image/png");
}

// ★追加：月間カレンダー画像生成
function generateMonthShareImage() {
  const [y, m] = currentDate.split("-").map(Number);
  const firstDay = new Date(y, m - 1, 1);
  const lastDate = new Date(y, m, 0).getDate();
  const startOffset = firstDay.getDay();
  const rows = Math.ceil((startOffset + lastDate) / 7);

  const cardW = 1000;
  const cellH = 112;
  const gridTop = 180;
  const cardH = gridTop + rows * cellH + 135;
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
  ctx.roundRect(36, 36, cardW - 72, cardH - 72, 28);
  ctx.fill();
  ctx.strokeStyle = isDark ? "#334155" : "#e2e8f0";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.fillStyle = accentColor;
  ctx.font = "800 18px 'Inter', sans-serif";
  ctx.fillText("24h Circle Planner - Monthly", 76, 88);
  ctx.fillStyle = isDark ? "#f8fafc" : "#0f172a";
  ctx.font = "800 32px 'Inter', 'Noto Sans JP', sans-serif";
  ctx.fillText(`${y}年 ${m}月`, 76, 130);
  ctx.restore();

  const gridLeft = 68;
  const gridW = cardW - 136;
  const cellW = gridW / 7;
  const dows = ["日", "月", "火", "水", "木", "金", "土"];

  dows.forEach((dw, idx) => {
    ctx.save();
    ctx.fillStyle = idx === 0 ? "#ef4444" : idx === 6 ? "#3b82f6" : isDark ? "#94a3b8" : "#64748b";
    ctx.font = "700 14px 'Noto Sans JP', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(dw, gridLeft + cellW * (idx + 0.5), gridTop - 14);
    ctx.restore();
  });

  const tagTotals = {};
  appState.tags.forEach((t) => (tagTotals[t.id] = 0));

  for (let d = 1; d <= lastDate; d++) {
    const idx = startOffset + (d - 1);
    const col = idx % 7;
    const row = Math.floor(idx / 7);
    const x = gridLeft + col * cellW;
    const yPos = gridTop + row * cellH;
    const dateStr = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const dayData = getDayData(dateStr);

    ctx.save();
    ctx.fillStyle = isDark ? "#0f172a" : "#f8fafc";
    ctx.strokeStyle = isDark ? "#334155" : "#e2e8f0";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(x + 3, yPos + 3, cellW - 6, cellH - 6, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isDark ? "#e2e8f0" : "#334155";
    ctx.font = "700 13px 'Inter', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(String(d), x + 12, yPos + 22);

    const cx = x + cellW / 2;
    const cy = yPos + cellH / 2 + 6;
    const outerR = 26;
    const innerR = 11;

    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2, true);
    ctx.fillStyle = isDark ? "#334155" : "#e2e8f0";
    ctx.fill();

    (dayData.events || []).filter((e) => !e.isOverlay).forEach((ev) => {
      const tag = appState.tags.find((t) => t.id === ev.tagId) || appState.tags[0];
      const dur = Math.max(0, ev.endMin - ev.startMin);
      tagTotals[ev.tagId] = (tagTotals[ev.tagId] || 0) + dur;

      ctx.beginPath();
      ctx.arc(cx, cy, outerR, (ev.startMin / 1440) * Math.PI * 2 - Math.PI / 2, (ev.endMin / 1440) * Math.PI * 2 - Math.PI / 2);
      ctx.arc(cx, cy, innerR, (ev.endMin / 1440) * Math.PI * 2 - Math.PI / 2, (ev.startMin / 1440) * Math.PI * 2 - Math.PI / 2, true);
      ctx.closePath();
      ctx.fillStyle = tag.color;
      ctx.fill();
    });
    ctx.restore();
  }

  // 下部に月間タグ集計チップ
  const topTags = appState.tags
    .map((t) => ({ ...t, min: tagTotals[t.id] || 0 }))
    .filter((t) => t.min > 0)
    .sort((a, b) => b.min - a.min)
    .slice(0, 5);

  const chipY = gridTop + rows * cellH + 22;
  let chipX = 76;
  topTags.forEach((t) => {
    const label = `${t.name}: ${(t.min / 60).toFixed(1)}h`;
    ctx.save();
    ctx.font = "700 15px 'Noto Sans JP', sans-serif";
    const w = ctx.measureText(label).width + 36;
    ctx.fillStyle = isDark ? "#334155" : "#f1f5f9";
    ctx.beginPath();
    ctx.roundRect(chipX, chipY, w, 36, 12);
    ctx.fill();
    ctx.fillStyle = t.color;
    ctx.beginPath();
    ctx.arc(chipX + 16, chipY + 18, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isDark ? "#f8fafc" : "#0f172a";
    ctx.fillText(label, chipX + 28, chipY + 23);
    ctx.restore();
    chipX += w + 10;
  });

  ctx.save();
  ctx.fillStyle = accentSec;
  ctx.font = "600 14px 'Inter', sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("Created with 24h Circle Planner", cardW - 76, cardH - 56);
  ctx.restore();

  return offCanvas.toDataURL("image/png");
}