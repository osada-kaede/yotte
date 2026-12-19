document.addEventListener("DOMContentLoaded", () => {
  applyVisualTheme();

  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
      if (["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) return;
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
  startHourSelect.addEventListener("change", (e) => { appState.settings.dayStartHour = Number(e.target.value); saveState(); refreshAll(); });
  document.getElementById("snapMinutesSelect").addEventListener("change", (e) => { appState.settings.snapMinutes = Number(e.target.value); saveState(); });

  document.querySelectorAll(".tab-btn").forEach((btn) => btn.addEventListener("click", () => switchView(btn.dataset.view)));
  document.querySelectorAll(".mini-tab").forEach((btn) => btn.addEventListener("click", () => {
    reportScope = btn.dataset.reportScope;
    document.querySelectorAll(".mini-tab").forEach((b) => b.classList.toggle("active", b === btn));
    renderTimeReport("dayReportContainer", reportScope);
  }));

  refreshAll();
  window.addEventListener("resize", refreshAll);

  // 日付・週・月ナビ
  document.getElementById("datePicker").addEventListener("change", (e) => { if (e.target.value) { currentDate = e.target.value; selectedEventId = null; refreshAll(); } });
  document.getElementById("btnPrevDay").onclick = () => { currentDate = addDays(currentDate, -1); selectedEventId = null; refreshAll(); };
  document.getElementById("btnNextDay").onclick = () => { currentDate = addDays(currentDate, 1); selectedEventId = null; refreshAll(); };
  document.getElementById("btnPrevWeek").onclick = () => { currentDate = addDays(currentDate, -7); refreshAll(); };
  document.getElementById("btnNextWeek").onclick = () => { currentDate = addDays(currentDate, 7); refreshAll(); };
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

  // 前日コピー & メモ
  document.getElementById("btnCopyPrevDay").onclick = () => {
    const prevDate = addDays(currentDate, -1);
    const prevEvents = getDayData(prevDate).events;
    if (!prevEvents || prevEvents.length === 0) return alert("前日の予定データがありません。");
    if (!confirm(`${prevDate} の予定をコピーして上書きしますか？`)) return;
    pushUndoSnapshot();
    getDayData(currentDate).events = prevEvents.map((ev, idx) => ({ ...ev, id: "ev_" + Date.now() + "_" + idx, groupId: null, isContinuedNext: false, isContinuedPrev: false }));
    saveState();
    refreshAll();
  };
  document.getElementById("dayMemoInput").addEventListener("input", (e) => { getDayData(currentDate).memo = e.target.value; saveState(); renderCircleChart(); });

  // 1日・週間テンプレート保存
  document.getElementById("btnSaveTodayAsDayTpl").onclick = () => {
    const dayData = getDayData(currentDate);
    if (!dayData.events || dayData.events.length === 0) return alert("保存する予定がありません。");
    const name = prompt("1日テンプレートの名前を入力してください：", dayData.memo || "マイ1日テンプレ");
    if (!name) return;
    pushUndoSnapshot();
    appState.dayTemplates.push({
      id: "dtpl_" + Date.now(), name: name.trim(), memo: dayData.memo || "",
      events: dayData.events.map((ev) => ({ title: ev.title, startMin: ev.startMin, endMin: ev.endMin, tagId: ev.tagId, isOverlay: !!ev.isOverlay }))
    });
    saveState();
    renderDayTemplates();
  };
  document.getElementById("btnSaveWeekAsTpl").onclick = () => {
    const name = prompt("週間テンプレートの名前を入力してください：", "マイ週間テンプレ");
    if (!name) return;
    pushUndoSnapshot();
    appState.weekTemplates.push({
      id: "wtpl_" + Date.now(), name: name.trim(),
      days: getWeekDates(currentDate).map((dStr) => {
        const d = getDayData(dStr);
        return { memo: d.memo || "", events: (d.events || []).map((ev) => ({ title: ev.title, startMin: ev.startMin, endMin: ev.endMin, tagId: ev.tagId, isOverlay: !!ev.isOverlay })) };
      })
    });
    saveState();
    renderWeekTemplateList();
  };

  // 1日テンプレート適用＆編集モーダル
  document.getElementById("btnCloseDayTplApplyModal").onclick = () => document.getElementById("dayTplApplyModal").close();
  document.getElementById("btnOpenDayTplEditFromApply").onclick = () => { document.getElementById("dayTplApplyModal").close(); if (activeDayTemplate) openDayTplEditModal(activeDayTemplate); };
  document.getElementById("btnExecDayTplApply").onclick = () => {
    if (!activeDayTemplate) return;
    const mode = document.querySelector('input[name="dayTplApplyMode"]:checked').value;
    pushUndoSnapshot();
    const dayObj = getDayData(currentDate);
    if (mode === "overwrite") {
      dayObj.memo = activeDayTemplate.memo || "";
      dayObj.events = activeDayTemplate.events.map((ev, idx) => ({ ...ev, id: "ev_" + Date.now() + "_" + idx, groupId: null }));
    } else {
      activeDayTemplate.events.forEach((ev, idx) => dayObj.events.push({ ...ev, id: "ev_" + Date.now() + "_" + idx, groupId: null, isOverlay: true }));
    }
    saveState();
    document.getElementById("dayTplApplyModal").close();
    refreshAll();
  };

  document.getElementById("btnCloseDayTplEditModal").onclick = () => document.getElementById("dayTplEditModal").close();
  document.getElementById("btnAddDayTplEventRow").onclick = () => { tempEditingDayTplEvents.push({ title: "新しい予定", startMin: 600, endMin: 660, tagId: appState.tags[0].id, isOverlay: false }); renderDayTplEventsEditor(); };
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
    if (!activeDayTemplate || !confirm(`1日テンプレート「${activeDayTemplate.name}」を削除しますか？`)) return;
    pushUndoSnapshot();
    appState.dayTemplates = appState.dayTemplates.filter((dt) => dt.id !== activeDayTemplate.id);
    saveState();
    document.getElementById("dayTplEditModal").close();
    renderDayTemplates();
  };

  // 選択中バー
  document.getElementById("btnToggleRingLayer").onclick = () => {
    if (!selectedEventId) return;
    const effEv = getEffectiveDayEvents(currentDate).find((e) => e.id === selectedEventId);
    if (!effEv) return;
    pushUndoSnapshot();
    const targetDay = getDayData(effEv.sourceDate || currentDate);
    const orig = targetDay.events.find((item) => item.id === effEv.id);
    if (orig) {
      const nextIsOverlay = !orig.isOverlay;
      if (!nextIsOverlay) pushOverlappingInnerToOuter(targetDay.events, orig.startMin, orig.endMin, orig.id);
      orig.isOverlay = nextIsOverlay;
    }
    saveState();
    refreshAll();
  };
  document.getElementById("btnQuickEditModal").onclick = () => { const ev = getEffectiveDayEvents(currentDate).find((e) => e.id === selectedEventId); if (ev) openEditEventModal(ev); };
  document.getElementById("btnDeselectEv").onclick = () => { selectedEventId = null; updateSelectedEventBar(); renderEventList(); renderCircleChart(); };

  // 繰り返し＆ミニカレンダー
  document.querySelectorAll(".rep-tab").forEach((btn) => (btn.onclick = () => setRepeatMode(btn.dataset.repMode)));
  document.getElementById("btnMiniCalPrev").onclick = () => { miniCalYearMonth.month -= 1; if (miniCalYearMonth.month < 1) { miniCalYearMonth.month = 12; miniCalYearMonth.year -= 1; } renderMiniCalendar(); };
  document.getElementById("btnMiniCalNext").onclick = () => { miniCalYearMonth.month += 1; if (miniCalYearMonth.month > 12) { miniCalYearMonth.month = 1; miniCalYearMonth.year += 1; } renderMiniCalendar(); };

  // 予定追加・編集モーダル
  document.getElementById("btnOpenAddEventModal").onclick = () => openAddEventModal();
  document.getElementById("btnCloseEventModal").onclick = () => document.getElementById("eventModal").close();
  document.getElementById("eventForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const title = document.getElementById("evTitle").value.trim();
    const startMin = timeStrToMin(document.getElementById("evStart").value);
    let endMin = timeStrToMin(document.getElementById("evEnd").value);
    if (endMin === 1439) endMin = 1440;
    const payload = { title, startMin, endMin, tagId: selectedTagId, memo: document.getElementById("evMemo").value.trim(), isOverlay: document.getElementById("evOverlay").checked };
    let updateLinkedGroup = editingEventObj?.groupId ? confirm("この予定は日またぎで連続しています。\n前後日のつながっている予定もまとめて更新しますか？") : false;
    pushUndoSnapshot();
    if (editingEventObj) {
      saveEventWithCrossDay(currentDate, payload, editingEventObj, updateLinkedGroup, "none");
    } else {
      getTargetDatesForSubmission().forEach((dStr) => saveEventWithCrossDay(dStr, payload, null, false, pendingCrossDayDir));
    }
    pendingCrossDayDir = "none"; // リセット

    // ★この3行を追加
    saveState();
    document.getElementById("eventModal").close();
    refreshAll();
  });
  document.getElementById("btnDeleteEvent").onclick = () => {
    if (!editingEventObj) return;
    pushUndoSnapshot();
    if (editingEventObj.groupId && confirm("この予定は日またぎで連続しています。\nつながっている前後日の予定もまとめて削除しますか？（キャンセルで当日分のみ削除）")) {
      [addDays(currentDate, -1), currentDate, addDays(currentDate, 1)].forEach((d) => { const dayObj = getDayData(d); dayObj.events = dayObj.events.filter((e) => e.groupId !== editingEventObj.groupId); });
    } else {
      const dayObj = getDayData(currentDate);
      dayObj.events = dayObj.events.filter((e) => e.id !== editingEventObj.id);
    }
    if (selectedEventId === editingEventObj.id) selectedEventId = null;
    saveState();
    document.getElementById("eventModal").close();
    refreshAll();
  };

  // 1日円グラフ操作
  const canvasEl = document.getElementById("circleCanvas");
  let pointerDownInfo = null;
  const onPointerDown = (e) => {
    const rect = canvasEl.getBoundingClientRect();
    const px = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
    const py = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
    const dist = Math.hypot(px - rect.width / 2, py - rect.height / 2);
    const rawAngle = getRawAngleFromPointer(e, canvasEl);
    const snappedMin = snapAngleToMin(rawAngle);
    const hitHandle = handleHitRegions.find((h) => Math.hypot(px - h.x, py - h.y) <= h.r);
    if (hitHandle) {
      e.preventDefault();
      dragState = { mode: hitHandle.type, anchorMin: snappedMin, currentMin: snappedMin, cumulativeDelta: 0, lastRawAngle: rawAngle, targetEvent: hitHandle.event };
      pointerDownInfo = { px, py, moved: false };
      renderCircleChart();
      return;
    }
    const outerR = rect.width * 0.315;
    pointerDownInfo = { px, py, dist, rawAngle, snappedMin, inRing: dist >= outerR * (appState.settings.donutRatio ?? 0.45) * 0.8 && dist <= outerR * 1.4, moved: false };
  };
  const onPointerMove = (e) => {
    if (!pointerDownInfo && dragState.mode === "none") return;
    const rect = canvasEl.getBoundingClientRect();
    const px = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
    const py = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
    if (pointerDownInfo && !pointerDownInfo.moved && Math.hypot(px - pointerDownInfo.px, py - pointerDownInfo.py) > 6) {
      pointerDownInfo.moved = true;
      if (dragState.mode === "none" && pointerDownInfo.inRing) {
        dragState = { mode: "create_new", anchorMin: pointerDownInfo.snappedMin, currentMin: pointerDownInfo.snappedMin, cumulativeDelta: 0, lastRawAngle: pointerDownInfo.rawAngle, targetEvent: null };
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
      const anchor = dragState.anchorMin;
      const current = dragState.currentMin;
      dragState.mode = "none";
      pointerDownInfo = null;
      renderCircleChart();

      if (anchor !== current) {
        const offsetMin = (appState.settings.dayStartHour || 0) * 60;
        const realAnchor = (anchor + offsetMin) % 1440;
        const realCurrent = (current + offsetMin) % 1440;

        let startMin, endMin;
        let crossDayDir = "none";

        if (isCCW) {
          // 反時計回り：ドラッグし始めた点(anchor)が終了、戻った点(current)が開始
          startMin = realCurrent;
          endMin = realAnchor === 0 ? 1440 : realAnchor;
          // 0:00をまたいで過去に戻った場合 → 前日またぎ
          if (startMin > endMin) crossDayDir = "prev";
        } else {
          // 時計回り：ドラッグし始めた点(anchor)が開始、進んだ点(current)が終了
          startMin = realAnchor;
          endMin = realCurrent === 0 ? 1440 : realCurrent;
          // 0:00をまたいで未来に進んだ場合 → 翌日またぎ
          if (endMin < startMin) crossDayDir = "next";
        }

        openAddEventModal(startMin, endMin, crossDayDir);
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
        const targetDay = getDayData(ev.sourceDate || currentDate);
        const orig = targetDay.events.find((item) => item.id === ev.id);
        if (orig) {
          orig.startMin = (newEffStart + offsetMin) % 1440;
          let realEnd = (newEffEnd + offsetMin) % 1440;
          orig.endMin = realEnd === 0 ? 1440 : realEnd;
          if (!orig.isOverlay) pushOverlappingInnerToOuter(targetDay.events, orig.startMin, orig.endMin, orig.id);
        }
        saveState();
      }
      refreshAll();
      return;
    }
    if (pointerDownInfo && !pointerDownInfo.moved) {
      const { px, py, dist, snappedMin, inRing } = pointerDownInfo;
      pointerDownInfo = null;
      const hitBadge = badgeHitRegions.find((b) => Math.abs(px - b.x) <= b.w / 2 + 4 && Math.abs(py - b.y) <= b.h / 2 + 4);
      if (hitBadge) { currentDate = hitBadge.targetDate; selectedEventId = null; refreshAll(); return; }
      const hitEv = [...hitRegions].reverse().find((r) => dist >= r.rMin && dist <= r.rMax && snappedMin >= r.startMin && snappedMin <= r.endMin);
      if (hitEv) {
        if (selectedEventId === hitEv.event.id) openEditEventModal(hitEv.event);
        else { selectedEventId = hitEv.event.id; updateSelectedEventBar(); renderEventList(); renderCircleChart(); }
        return;
      }
      if (inRing) {
        selectedEventId = null;
        updateSelectedEventBar();
        const realStart = (snappedMin + (appState.settings.dayStartHour || 0) * 60) % 1440;
        openAddEventModal(realStart, (realStart + 60) % 1440);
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

  // 週間ビュー操作
  const weekCanvas = document.getElementById("weekCanvas");
  const findHoveredBridge = (mx, my) => weekBridgeHitPaths.find((bp) => bp.samples.some((pt) => Math.hypot(mx - pt.x, my - pt.y) <= 10));
  weekCanvas.addEventListener("mousemove", (e) => {
    const rect = weekCanvas.getBoundingClientRect();
    const mx = e.clientX - rect.left, my = e.clientY - rect.top;
    let foundGroup = findHoveredBridge(mx, my)?.groupId || null;
    if (!foundGroup) {
      for (const r of weekHitRegions) {
        const dist = Math.hypot(mx - r.cx, my - r.cy);
        if (dist >= r.rMin && dist <= r.rMax) {
          let angle = Math.atan2(my - r.cy, mx - r.cx) + Math.PI / 2;
          if (angle < 0) angle += Math.PI * 2;
          const min = (angle / (Math.PI * 2)) * 1440;
          if (min >= r.startMin && min <= r.endMin && r.event.groupId) { foundGroup = r.event.groupId; break; }
        }
      }
    }
    if (foundGroup !== hoveredGroupId) { hoveredGroupId = foundGroup; renderWeekView(); }
  });
  weekCanvas.addEventListener("click", (e) => {
    const rect = weekCanvas.getBoundingClientRect();
    const mx = e.clientX - rect.left, my = e.clientY - rect.top;
    const hitBridge = findHoveredBridge(mx, my);
    if (hitBridge) { currentDate = hitBridge.targetDate; selectedEventId = null; switchView("day"); return; }
    const box = weekDayHitBoxes.find((b) => mx >= b.xMin && mx <= b.xMax && my >= b.yMin && my <= b.yMax);
    if (box) { currentDate = box.dateStr; selectedEventId = null; switchView("day"); }
  });

  // 単品テンプレ・タグ・カスタム・シェア・リセット
  document.getElementById("btnCloseTplConfirmModal").onclick = () => document.getElementById("tplConfirmModal").close();
  document.getElementById("btnCancelTplAdd").onclick = () => document.getElementById("tplConfirmModal").close();
  document.getElementById("btnExecTplAdd").onclick = () => {
    if (!pendingTemplate) return;
    pushUndoSnapshot();
    saveEventWithCrossDay(currentDate, { title: pendingTemplate.title, startMin: pendingTemplate.startMin, endMin: pendingTemplate.endMin, tagId: pendingTemplate.tagId, memo: "", isOverlay: document.getElementById("tplConfirmOverlay").checked });
    saveState();
    document.getElementById("tplConfirmModal").close();
    refreshAll();
  };
  document.getElementById("btnOpenTplModal").onclick = () => openTemplateEditModal(null);
  document.getElementById("btnCloseTplModal").onclick = () => document.getElementById("tplModal").close();
  document.getElementById("tplForm").addEventListener("submit", (e) => {
    e.preventDefault();
    pushUndoSnapshot();
    const editId = document.getElementById("editTplId").value;
    const payload = { id: editId || "tpl_" + Date.now(), title: document.getElementById("tplTitle").value.trim(), startMin: timeStrToMin(document.getElementById("tplStart").value), endMin: timeStrToMin(document.getElementById("tplEnd").value), tagId: document.getElementById("tplTag").value };
    if (editId) { const idx = appState.templates.findIndex((t) => t.id === editId); if (idx !== -1) appState.templates[idx] = payload; }
    else appState.templates.push(payload);
    saveState();
    renderTemplates();
    document.getElementById("tplModal").close();
  });

  document.getElementById("btnOpenTagModal").onclick = () => { resetTagForm(); renderManageTagList(); document.getElementById("tagModal").showModal(); };
  document.getElementById("btnCloseTagModal").onclick = () => document.getElementById("tagModal").close();
  document.getElementById("btnCancelTagEdit").onclick = resetTagForm;
  document.getElementById("tagForm").addEventListener("submit", (e) => {
    e.preventDefault();
    pushUndoSnapshot();
    const editId = document.getElementById("editTagId").value;
    const name = document.getElementById("newTagName").value.trim(), color = document.getElementById("newTagColor").value, icon = document.getElementById("newTagIcon").value;
    if (editId) { const target = appState.tags.find((t) => t.id === editId); if (target) { target.name = name; target.color = color; target.icon = icon; } }
    else { const newId = "tag_" + Date.now(); appState.tags.push({ id: newId, name, color, icon, isSystem: false }); selectedTagId = newId; }
    saveState();
    resetTagForm();
    renderManageTagList();
    refreshAll();
  });

  document.getElementById("btnOpenCustomModal").onclick = () => { renderCustomModalUI(); document.getElementById("customModal").showModal(); };
  document.getElementById("btnCloseCustomModal").onclick = () => document.getElementById("customModal").close();
  document.querySelectorAll("#uiStyleSelector .opt-card").forEach((btn) => (btn.onclick = () => { appState.settings.uiStyle = btn.dataset.style; saveState(); renderCustomModalUI(); refreshAll(); }));
  document.querySelectorAll("#themeModeSelector .opt-card").forEach((btn) => (btn.onclick = () => { appState.settings.themeMode = btn.dataset.themeVal; saveState(); renderCustomModalUI(); refreshAll(); }));
  document.getElementById("editAccentColor").addEventListener("input", (e) => { appState.settings.accentColor = e.target.value; appState.settings.accentSecondary = e.target.value; appState.settings.activePaletteId = "custom_editing"; saveState(); refreshAll(); });
  document.getElementById("btnSaveCustomPalette").onclick = () => {
    const nameInput = document.getElementById("customPaletteName");
    const newPal = { id: "pal_custom_" + Date.now(), name: nameInput.value.trim() || `マイテーマ${appState.customPalettes.length + 1}`, isCustom: true, uiStyle: appState.settings.uiStyle, themeMode: appState.settings.themeMode, accent: appState.settings.accentColor || "#6366f1", accentSecondary: appState.settings.accentSecondary || "#ec4899", colors: appState.tags.map((t) => t.color) };
    appState.customPalettes.push(newPal);
    appState.settings.activePaletteId = newPal.id;
    nameInput.value = "";
    saveState();
    renderCustomModalUI();
  };
  document.getElementById("donutRatioSlider").addEventListener("input", (e) => { const pct = Number(e.target.value); appState.settings.donutRatio = pct / 100; document.getElementById("donutRatioVal").textContent = `${pct}%`; saveState(); refreshAll(); });
  document.getElementById("centerDisplaySelect").addEventListener("change", (e) => { appState.settings.centerDisplay = e.target.value; saveState(); refreshAll(); });
  document.getElementById("labelDisplaySelect").addEventListener("change", (e) => { appState.settings.labelDisplay = e.target.value; saveState(); refreshAll(); });
  document.getElementById("btnExportJson").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(appState, null, 2)], { type: "application/json" }));
    a.download = `24h-circle-planner-${currentDate}.json`;
    a.click();
  };
  document.getElementById("inputImportJson").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const imported = JSON.parse(ev.target.result);
        if (imported?.days && imported?.tags) { pushUndoSnapshot(); appState = imported; saveState(); refreshAll(); alert("データを復元しました！"); document.getElementById("customModal").close(); }
      } catch { alert("JSONファイルの読み込みに失敗しました。"); }
    };
    reader.readAsText(file);
  });

  document.getElementById("btnShareImage").onclick = () => { lastShareDataUrl = generateShareCardImage(); document.getElementById("sharePreviewImg").src = lastShareDataUrl; document.getElementById("shareModal").showModal(); };
  document.getElementById("btnCloseShareModal").onclick = () => document.getElementById("shareModal").close();
  document.getElementById("btnDownloadPng").onclick = () => { if (!lastShareDataUrl) return; const a = document.createElement("a"); a.href = lastShareDataUrl; a.download = `my-24h-${currentDate}.png`; a.click(); };
  document.getElementById("btnWebShare").onclick = async () => {
    if (!lastShareDataUrl) return;
    try {
      const file = new File([await (await fetch(lastShareDataUrl)).blob()], `my-24h-${currentDate}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ title: `My 24h Schedule (${currentDate})`, text: getDayData(currentDate).memo || "今日の1日円グラフ！", files: [file] });
      else alert("お使いのブラウザは直接の共有シートに未対応のため、「画像を保存 (PNG)」から保存してシェアしてください！");
    } catch (err) { console.log("Share cancelled:", err); }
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
});document.addEventListener("DOMContentLoaded", () => {
  applyVisualTheme();

  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
      if (["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) return;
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
  startHourSelect.addEventListener("change", (e) => { appState.settings.dayStartHour = Number(e.target.value); saveState(); refreshAll(); });
  document.getElementById("snapMinutesSelect").addEventListener("change", (e) => { appState.settings.snapMinutes = Number(e.target.value); saveState(); });

  document.querySelectorAll(".tab-btn").forEach((btn) => btn.addEventListener("click", () => switchView(btn.dataset.view)));
  document.querySelectorAll(".mini-tab").forEach((btn) => btn.addEventListener("click", () => {
    reportScope = btn.dataset.reportScope;
    document.querySelectorAll(".mini-tab").forEach((b) => b.classList.toggle("active", b === btn));
    renderTimeReport("dayReportContainer", reportScope);
  }));

  refreshAll();
  window.addEventListener("resize", refreshAll);

  // 日付・週・月ナビ
  document.getElementById("datePicker").addEventListener("change", (e) => { if (e.target.value) { currentDate = e.target.value; selectedEventId = null; refreshAll(); } });
  document.getElementById("btnPrevDay").onclick = () => { currentDate = addDays(currentDate, -1); selectedEventId = null; refreshAll(); };
  document.getElementById("btnNextDay").onclick = () => { currentDate = addDays(currentDate, 1); selectedEventId = null; refreshAll(); };
  document.getElementById("btnPrevWeek").onclick = () => { currentDate = addDays(currentDate, -7); refreshAll(); };
  document.getElementById("btnNextWeek").onclick = () => { currentDate = addDays(currentDate, 7); refreshAll(); };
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

  // 前日コピー & メモ
  document.getElementById("btnCopyPrevDay").onclick = () => {
    const prevDate = addDays(currentDate, -1);
    const prevEvents = getDayData(prevDate).events;
    if (!prevEvents || prevEvents.length === 0) return alert("前日の予定データがありません。");
    if (!confirm(`${prevDate} の予定をコピーして上書きしますか？`)) return;
    pushUndoSnapshot();
    getDayData(currentDate).events = prevEvents.map((ev, idx) => ({ ...ev, id: "ev_" + Date.now() + "_" + idx, groupId: null, isContinuedNext: false, isContinuedPrev: false }));
    saveState();
    refreshAll();
  };
  document.getElementById("dayMemoInput").addEventListener("input", (e) => { getDayData(currentDate).memo = e.target.value; saveState(); renderCircleChart(); });

  // 1日・週間テンプレート保存
  document.getElementById("btnSaveTodayAsDayTpl").onclick = () => {
    const dayData = getDayData(currentDate);
    if (!dayData.events || dayData.events.length === 0) return alert("保存する予定がありません。");
    const name = prompt("1日テンプレートの名前を入力してください：", dayData.memo || "マイ1日テンプレ");
    if (!name) return;
    pushUndoSnapshot();
    appState.dayTemplates.push({
      id: "dtpl_" + Date.now(), name: name.trim(), memo: dayData.memo || "",
      events: dayData.events.map((ev) => ({ title: ev.title, startMin: ev.startMin, endMin: ev.endMin, tagId: ev.tagId, isOverlay: !!ev.isOverlay }))
    });
    saveState();
    renderDayTemplates();
  };
  document.getElementById("btnSaveWeekAsTpl").onclick = () => {
    const name = prompt("週間テンプレートの名前を入力してください：", "マイ週間テンプレ");
    if (!name) return;
    pushUndoSnapshot();
    appState.weekTemplates.push({
      id: "wtpl_" + Date.now(), name: name.trim(),
      days: getWeekDates(currentDate).map((dStr) => {
        const d = getDayData(dStr);
        return { memo: d.memo || "", events: (d.events || []).map((ev) => ({ title: ev.title, startMin: ev.startMin, endMin: ev.endMin, tagId: ev.tagId, isOverlay: !!ev.isOverlay })) };
      })
    });
    saveState();
    renderWeekTemplateList();
  };

  // 1日テンプレート適用＆編集モーダル
  document.getElementById("btnCloseDayTplApplyModal").onclick = () => document.getElementById("dayTplApplyModal").close();
  document.getElementById("btnOpenDayTplEditFromApply").onclick = () => { document.getElementById("dayTplApplyModal").close(); if (activeDayTemplate) openDayTplEditModal(activeDayTemplate); };
  document.getElementById("btnExecDayTplApply").onclick = () => {
    if (!activeDayTemplate) return;
    const mode = document.querySelector('input[name="dayTplApplyMode"]:checked').value;
    pushUndoSnapshot();
    const dayObj = getDayData(currentDate);
    if (mode === "overwrite") {
      dayObj.memo = activeDayTemplate.memo || "";
      dayObj.events = activeDayTemplate.events.map((ev, idx) => ({ ...ev, id: "ev_" + Date.now() + "_" + idx, groupId: null }));
    } else {
      activeDayTemplate.events.forEach((ev, idx) => dayObj.events.push({ ...ev, id: "ev_" + Date.now() + "_" + idx, groupId: null, isOverlay: true }));
    }
    saveState();
    document.getElementById("dayTplApplyModal").close();
    refreshAll();
  };

  document.getElementById("btnCloseDayTplEditModal").onclick = () => document.getElementById("dayTplEditModal").close();
  document.getElementById("btnAddDayTplEventRow").onclick = () => { tempEditingDayTplEvents.push({ title: "新しい予定", startMin: 600, endMin: 660, tagId: appState.tags[0].id, isOverlay: false }); renderDayTplEventsEditor(); };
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
    if (!activeDayTemplate || !confirm(`1日テンプレート「${activeDayTemplate.name}」を削除しますか？`)) return;
    pushUndoSnapshot();
    appState.dayTemplates = appState.dayTemplates.filter((dt) => dt.id !== activeDayTemplate.id);
    saveState();
    document.getElementById("dayTplEditModal").close();
    renderDayTemplates();
  };

  // 選択中バー
  document.getElementById("btnToggleRingLayer").onclick = () => {
    if (!selectedEventId) return;
    const effEv = getEffectiveDayEvents(currentDate).find((e) => e.id === selectedEventId);
    if (!effEv) return;
    pushUndoSnapshot();
    const targetDay = getDayData(effEv.sourceDate || currentDate);
    const orig = targetDay.events.find((item) => item.id === effEv.id);
    if (orig) {
      const nextIsOverlay = !orig.isOverlay;
      if (!nextIsOverlay) pushOverlappingInnerToOuter(targetDay.events, orig.startMin, orig.endMin, orig.id);
      orig.isOverlay = nextIsOverlay;
    }
    saveState();
    refreshAll();
  };
  document.getElementById("btnQuickEditModal").onclick = () => { const ev = getEffectiveDayEvents(currentDate).find((e) => e.id === selectedEventId); if (ev) openEditEventModal(ev); };
  document.getElementById("btnDeselectEv").onclick = () => { selectedEventId = null; updateSelectedEventBar(); renderEventList(); renderCircleChart(); };

  // 繰り返し＆ミニカレンダー
  document.querySelectorAll(".rep-tab").forEach((btn) => (btn.onclick = () => setRepeatMode(btn.dataset.repMode)));
  document.getElementById("btnMiniCalPrev").onclick = () => { miniCalYearMonth.month -= 1; if (miniCalYearMonth.month < 1) { miniCalYearMonth.month = 12; miniCalYearMonth.year -= 1; } renderMiniCalendar(); };
  document.getElementById("btnMiniCalNext").onclick = () => { miniCalYearMonth.month += 1; if (miniCalYearMonth.month > 12) { miniCalYearMonth.month = 1; miniCalYearMonth.year += 1; } renderMiniCalendar(); };

  // 予定追加・編集モーダル
  document.getElementById("btnOpenAddEventModal").onclick = () => openAddEventModal();
  document.getElementById("btnCloseEventModal").onclick = () => document.getElementById("eventModal").close();
  document.getElementById("eventForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const title = document.getElementById("evTitle").value.trim();
    const startMin = timeStrToMin(document.getElementById("evStart").value);
    let endMin = timeStrToMin(document.getElementById("evEnd").value);
    if (endMin === 1439) endMin = 1440;
    const payload = { title, startMin, endMin, tagId: selectedTagId, memo: document.getElementById("evMemo").value.trim(), isOverlay: document.getElementById("evOverlay").checked };
    let updateLinkedGroup = editingEventObj?.groupId ? confirm("この予定は日またぎで連続しています。\n前後日のつながっている予定もまとめて更新しますか？") : false;
    pushUndoSnapshot();
    if (editingEventObj) {
      saveEventWithCrossDay(currentDate, payload, editingEventObj, updateLinkedGroup, "none");
    } else {
      getTargetDatesForSubmission().forEach((dStr) => saveEventWithCrossDay(dStr, payload, null, false, pendingCrossDayDir));
    }
    pendingCrossDayDir = "none";

    saveState();
    document.getElementById("eventModal").close();
    refreshAll();
  });
  document.getElementById("btnDeleteEvent").onclick = () => {
    if (!editingEventObj) return;
    pushUndoSnapshot();
    if (editingEventObj.groupId && confirm("この予定は日またぎで連続しています。\nつながっている前後日の予定もまとめて削除しますか？（キャンセルで当日分のみ削除）")) {
      [addDays(currentDate, -1), currentDate, addDays(currentDate, 1)].forEach((d) => { const dayObj = getDayData(d); dayObj.events = dayObj.events.filter((e) => e.groupId !== editingEventObj.groupId); });
    } else {
      const dayObj = getDayData(currentDate);
      dayObj.events = dayObj.events.filter((e) => e.id !== editingEventObj.id);
    }
    if (selectedEventId === editingEventObj.id) selectedEventId = null;
    saveState();
    document.getElementById("eventModal").close();
    refreshAll();
  };

  // 1日円グラフ操作
  const canvasEl = document.getElementById("circleCanvas");
  let pointerDownInfo = null;
  const onPointerDown = (e) => {
    const rect = canvasEl.getBoundingClientRect();
    const px = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
    const py = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
    const dist = Math.hypot(px - rect.width / 2, py - rect.height / 2);
    const rawAngle = getRawAngleFromPointer(e, canvasEl);
    const snappedMin = snapAngleToMin(rawAngle);
    const hitHandle = handleHitRegions.find((h) => Math.hypot(px - h.x, py - h.y) <= h.r);
    if (hitHandle) {
      e.preventDefault();
      dragState = { mode: hitHandle.type, anchorMin: snappedMin, currentMin: snappedMin, cumulativeDelta: 0, lastRawAngle: rawAngle, targetEvent: hitHandle.event };
      pointerDownInfo = { px, py, moved: false };
      renderCircleChart();
      return;
    }
    const outerR = rect.width * 0.315;
    pointerDownInfo = { px, py, dist, rawAngle, snappedMin, inRing: dist >= outerR * (appState.settings.donutRatio ?? 0.45) * 0.8 && dist <= outerR * 1.4, moved: false };
  };
  const onPointerMove = (e) => {
    if (!pointerDownInfo && dragState.mode === "none") return;
    const rect = canvasEl.getBoundingClientRect();
    const px = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
    const py = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
    if (pointerDownInfo && !pointerDownInfo.moved && Math.hypot(px - pointerDownInfo.px, py - pointerDownInfo.py) > 6) {
      pointerDownInfo.moved = true;
      if (dragState.mode === "none" && pointerDownInfo.inRing) {
        dragState = { mode: "create_new", anchorMin: pointerDownInfo.snappedMin, currentMin: pointerDownInfo.snappedMin, cumulativeDelta: 0, lastRawAngle: pointerDownInfo.rawAngle, targetEvent: null };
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
      const anchor = dragState.anchorMin;
      const current = dragState.currentMin;
      dragState.mode = "none";
      pointerDownInfo = null;
      renderCircleChart();

      if (anchor !== current) {
        const offsetMin = (appState.settings.dayStartHour || 0) * 60;
        const realAnchor = (anchor + offsetMin) % 1440;
        const realCurrent = (current + offsetMin) % 1440;

        let startMin, endMin;
        let crossDayDir = "none";

        if (isCCW) {
          startMin = realCurrent;
          endMin = realAnchor === 0 ? 1440 : realAnchor;
          if (startMin > endMin) crossDayDir = "prev";
        } else {
          startMin = realAnchor;
          endMin = realCurrent === 0 ? 1440 : realCurrent;
          if (endMin < startMin) crossDayDir = "next";
        }

        openAddEventModal(startMin, endMin, crossDayDir);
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
        const targetDay = getDayData(ev.sourceDate || currentDate);
        const orig = targetDay.events.find((item) => item.id === ev.id);
        if (orig) {
          orig.startMin = (newEffStart + offsetMin) % 1440;
          let realEnd = (newEffEnd + offsetMin) % 1440;
          orig.endMin = realEnd === 0 ? 1440 : realEnd;
          if (!orig.isOverlay) pushOverlappingInnerToOuter(targetDay.events, orig.startMin, orig.endMin, orig.id);
        }
        saveState();
      }
      refreshAll();
      return;
    }
    if (pointerDownInfo && !pointerDownInfo.moved) {
      const { px, py, dist, snappedMin, inRing } = pointerDownInfo;
      pointerDownInfo = null;
      const hitBadge = badgeHitRegions.find((b) => Math.abs(px - b.x) <= b.w / 2 + 4 && Math.abs(py - b.y) <= b.h / 2 + 4);
      if (hitBadge) { currentDate = hitBadge.targetDate; selectedEventId = null; refreshAll(); return; }
      const hitEv = [...hitRegions].reverse().find((r) => dist >= r.rMin && dist <= r.rMax && snappedMin >= r.startMin && snappedMin <= r.endMin);
      if (hitEv) {
        if (selectedEventId === hitEv.event.id) openEditEventModal(hitEv.event);
        else { selectedEventId = hitEv.event.id; updateSelectedEventBar(); renderEventList(); renderCircleChart(); }
        return;
      }
      if (inRing) {
        selectedEventId = null;
        updateSelectedEventBar();
        const realStart = (snappedMin + (appState.settings.dayStartHour || 0) * 60) % 1440;
        openAddEventModal(realStart, (realStart + 60) % 1440);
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

  // 週間ビュー操作
  const weekCanvas = document.getElementById("weekCanvas");
  const findHoveredBridge = (mx, my) => weekBridgeHitPaths.find((bp) => bp.samples.some((pt) => Math.hypot(mx - pt.x, my - pt.y) <= 10));
  weekCanvas.addEventListener("mousemove", (e) => {
    const rect = weekCanvas.getBoundingClientRect();
    const mx = e.clientX - rect.left, my = e.clientY - rect.top;
    let foundGroup = findHoveredBridge(mx, my)?.groupId || null;
    if (!foundGroup) {
      for (const r of weekHitRegions) {
        const dist = Math.hypot(mx - r.cx, my - r.cy);
        if (dist >= r.rMin && dist <= r.rMax) {
          let angle = Math.atan2(my - r.cy, mx - r.cx) + Math.PI / 2;
          if (angle < 0) angle += Math.PI * 2;
          const min = (angle / (Math.PI * 2)) * 1440;
          if (min >= r.startMin && min <= r.endMin && r.event.groupId) { foundGroup = r.event.groupId; break; }
        }
      }
    }
    if (foundGroup !== hoveredGroupId) { hoveredGroupId = foundGroup; renderWeekView(); }
  });
  weekCanvas.addEventListener("click", (e) => {
    const rect = weekCanvas.getBoundingClientRect();
    const mx = e.clientX - rect.left, my = e.clientY - rect.top;
    const hitBridge = findHoveredBridge(mx, my);
    if (hitBridge) { currentDate = hitBridge.targetDate; selectedEventId = null; switchView("day"); return; }
    const box = weekDayHitBoxes.find((b) => mx >= b.xMin && mx <= b.xMax && my >= b.yMin && my <= b.yMax);
    if (box) { currentDate = box.dateStr; selectedEventId = null; switchView("day"); }
  });

  // 単品テンプレ・タグ・カスタム・リセット
  document.getElementById("btnCloseTplConfirmModal").onclick = () => document.getElementById("tplConfirmModal").close();
  document.getElementById("btnCancelTplAdd").onclick = () => document.getElementById("tplConfirmModal").close();
  document.getElementById("btnExecTplAdd").onclick = () => {
    if (!pendingTemplate) return;
    pushUndoSnapshot();
    saveEventWithCrossDay(currentDate, { title: pendingTemplate.title, startMin: pendingTemplate.startMin, endMin: pendingTemplate.endMin, tagId: pendingTemplate.tagId, memo: "", isOverlay: document.getElementById("tplConfirmOverlay").checked });
    saveState();
    document.getElementById("tplConfirmModal").close();
    refreshAll();
  };
  document.getElementById("btnOpenTplModal").onclick = () => openTemplateEditModal(null);
  document.getElementById("btnCloseTplModal").onclick = () => document.getElementById("tplModal").close();
  document.getElementById("tplForm").addEventListener("submit", (e) => {
    e.preventDefault();
    pushUndoSnapshot();
    const editId = document.getElementById("editTplId").value;
    const payload = { id: editId || "tpl_" + Date.now(), title: document.getElementById("tplTitle").value.trim(), startMin: timeStrToMin(document.getElementById("tplStart").value), endMin: timeStrToMin(document.getElementById("tplEnd").value), tagId: document.getElementById("tplTag").value };
    if (editId) { const idx = appState.templates.findIndex((t) => t.id === editId); if (idx !== -1) appState.templates[idx] = payload; }
    else appState.templates.push(payload);
    saveState();
    renderTemplates();
    document.getElementById("tplModal").close();
  });

  document.getElementById("btnOpenTagModal").onclick = () => { resetTagForm(); renderManageTagList(); document.getElementById("tagModal").showModal(); };
  document.getElementById("btnCloseTagModal").onclick = () => document.getElementById("tagModal").close();
  document.getElementById("btnCancelTagEdit").onclick = resetTagForm;
  document.getElementById("tagForm").addEventListener("submit", (e) => {
    e.preventDefault();
    pushUndoSnapshot();
    const editId = document.getElementById("editTagId").value;
    const name = document.getElementById("newTagName").value.trim(), color = document.getElementById("newTagColor").value, icon = document.getElementById("newTagIcon").value;
    if (editId) { const target = appState.tags.find((t) => t.id === editId); if (target) { target.name = name; target.color = color; target.icon = icon; } }
    else { const newId = "tag_" + Date.now(); appState.tags.push({ id: newId, name, color, icon, isSystem: false }); selectedTagId = newId; }
    saveState();
    resetTagForm();
    renderManageTagList();
    refreshAll();
  });

  document.getElementById("btnOpenCustomModal").onclick = () => { renderCustomModalUI(); document.getElementById("customModal").showModal(); };
  document.getElementById("btnCloseCustomModal").onclick = () => document.getElementById("customModal").close();
  document.querySelectorAll("#uiStyleSelector .opt-card").forEach((btn) => (btn.onclick = () => { appState.settings.uiStyle = btn.dataset.style; saveState(); renderCustomModalUI(); refreshAll(); }));
  document.querySelectorAll("#themeModeSelector .opt-card").forEach((btn) => (btn.onclick = () => { appState.settings.themeMode = btn.dataset.themeVal; saveState(); renderCustomModalUI(); refreshAll(); }));
  document.getElementById("editAccentColor").addEventListener("input", (e) => { appState.settings.accentColor = e.target.value; appState.settings.accentSecondary = e.target.value; appState.settings.activePaletteId = "custom_editing"; saveState(); refreshAll(); });
  document.getElementById("btnSaveCustomPalette").onclick = () => {
    const nameInput = document.getElementById("customPaletteName");
    const newPal = { id: "pal_custom_" + Date.now(), name: nameInput.value.trim() || `マイテーマ${appState.customPalettes.length + 1}`, isCustom: true, uiStyle: appState.settings.uiStyle, themeMode: appState.settings.themeMode, accent: appState.settings.accentColor || "#6366f1", accentSecondary: appState.settings.accentSecondary || "#ec4899", colors: appState.tags.map((t) => t.color) };
    appState.customPalettes.push(newPal);
    appState.settings.activePaletteId = newPal.id;
    nameInput.value = "";
    saveState();
    renderCustomModalUI();
  };
  document.getElementById("donutRatioSlider").addEventListener("input", (e) => { const pct = Number(e.target.value); appState.settings.donutRatio = pct / 100; document.getElementById("donutRatioVal").textContent = `${pct}%`; saveState(); refreshAll(); });
  document.getElementById("centerDisplaySelect").addEventListener("change", (e) => { appState.settings.centerDisplay = e.target.value; saveState(); refreshAll(); });
  document.getElementById("labelDisplaySelect").addEventListener("change", (e) => { appState.settings.labelDisplay = e.target.value; saveState(); refreshAll(); });
  document.getElementById("btnExportJson").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(appState, null, 2)], { type: "application/json" }));
    a.download = `24h-circle-planner-${currentDate}.json`;
    a.click();
  };
  document.getElementById("inputImportJson").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const imported = JSON.parse(ev.target.result);
        if (imported?.days && imported?.tags) { pushUndoSnapshot(); appState = imported; saveState(); refreshAll(); alert("データを復元しました！"); document.getElementById("customModal").close(); }
      } catch { alert("JSONファイルの読み込みに失敗しました。"); }
    };
    reader.readAsText(file);
  });

  // ★シェア・画像保存（1日・週間・月間共通）
  let lastShareFilename = `my-24h-${currentDate}.png`;
  const openShareModalWith = (dataUrl, title, filename) => {
    lastShareDataUrl = dataUrl;
    lastShareFilename = filename;
    document.getElementById("shareModalTitle").textContent = title;
    document.getElementById("sharePreviewImg").src = dataUrl;
    document.getElementById("shareModal").showModal();
  };

  document.getElementById("btnShareImage").onclick = () => {
    openShareModalWith(generateShareCardImage(), "1日の円グラフを保存・シェア", `my-24h-${currentDate}.png`);
  };
  document.getElementById("btnShareWeekImage").onclick = () => {
    openShareModalWith(generateWeekShareImage(), "週間ビューを保存・シェア", `my-week-${currentDate}.png`);
  };
  document.getElementById("btnShareMonthImage").onclick = () => {
    openShareModalWith(generateMonthShareImage(), "月間カレンダーを保存・シェア", `my-month-${currentDate.slice(0, 7)}.png`);
  };

  document.getElementById("btnCloseShareModal").onclick = () => document.getElementById("shareModal").close();
  document.getElementById("btnDownloadPng").onclick = () => {
    if (!lastShareDataUrl) return;
    const a = document.createElement("a");
    a.href = lastShareDataUrl;
    a.download = lastShareFilename;
    a.click();
  };
  document.getElementById("btnWebShare").onclick = async () => {
    if (!lastShareDataUrl) return;
    try {
      const file = new File([await (await fetch(lastShareDataUrl)).blob()], lastShareFilename, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: `24h Circle Planner (${lastShareFilename})`,
          text: getDayData(currentDate).memo || "24h Circle Plannerのスケジュール画像！",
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