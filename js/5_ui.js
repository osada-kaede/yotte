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

function updateDateHeader() {
  document.getElementById("datePicker").value = currentDate;
  const [y, m, d] = currentDate.split("-").map(Number);
  const dow = ["日", "月", "火", "水", "木", "金", "土"][new Date(y, m - 1, d).getDay()];
  document.getElementById("dayOfWeekLabel").textContent = `${dow}曜日`;
  document.getElementById("dayMemoInput").value = getDayData(currentDate).memo || "";
}

function renderTagSelector() {
  const container = document.getElementById("tagSelector");
  if (!appState.tags.some((t) => t.id === selectedTagId)) selectedTagId = appState.tags[0].id;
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

function renderEventList() {
  const list = document.getElementById("eventList");
  const sorted = [...getEffectiveDayEvents(currentDate)].sort((a, b) => a.effStartMin - b.effStartMin);
  list.innerHTML = "";
  let totalMin = 0;

  if (sorted.length === 0) {
    list.innerHTML = `<li style="text-align:center; color:var(--text-sub); font-size:0.85rem; padding:16px;">予定はまだありません。右上の「予定を追加」かグラフをドラッグして作成できます。</li>`;
  }

  sorted.forEach((ev) => {
    const tag = appState.tags.find((t) => t.id === ev.tagId) || appState.tags[0];
// （totalMin を加算している行を差し替え）
    if (!ev.isOverlay) totalMin += Math.max(0, ev.effEndMin - ev.effStartMin);

    let contBadge = ev.isContinuedNext ? `<span class="cont-badge">→翌日へ継続</span>` : ev.isContinuedPrev ? `<span class="cont-badge">←前日から継続</span>` : "";

    const li = document.createElement("li");
    li.className = "event-item" + (selectedEventId === ev.id ? " is-selected" : "");
    li.style.borderLeftColor = tag.color;
    li.innerHTML = `
      <div>
        <div class="ev-info-main">${ev.title} ${contBadge} <small style="color:var(--text-sub);">[${ev.isOverlay ? '外周' : '内周'}]</small></div>
        <div class="ev-info-sub">${minToTimeStr(ev.startMin)} 〜 ${minToTimeStr(ev.endMin)} (${ev.sourceDate.slice(5)}) ・ ${tag.name}</div>
      </div>
      <button type="button" class="ev-item-edit-btn"><span class="material-symbols-rounded" style="font-size:15px;">edit</span> 編集</button>
    `;

    li.addEventListener("mouseenter", () => { hoveredEventId = ev.id; renderCircleChart(); });
    li.addEventListener("mouseleave", () => { if (hoveredEventId === ev.id) { hoveredEventId = null; renderCircleChart(); } });
    li.addEventListener("click", () => { selectedEventId = ev.id; updateSelectedEventBar(); renderEventList(); renderCircleChart(); });
    li.querySelector(".ev-item-edit-btn").addEventListener("click", (e) => { e.stopPropagation(); openEditEventModal(ev); });
    list.appendChild(li);
  });

  document.getElementById("totalPlannedTime").textContent = `合計 ${(totalMin / 60).toFixed(1)}h`;
}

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
        <button type="button" class="tpl-action-icon" title="中身を編集"><span class="material-symbols-rounded" style="font-size:16px;">edit</span></button>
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
  document.getElementById("dayTplApplyPreview").innerHTML = dt.events.map((ev) => {
    const tag = appState.tags.find((t) => t.id === ev.tagId) || appState.tags[0];
    return `<div style="display:flex;align-items:center;gap:6px;font-size:0.84rem;">
      <span class="tpl-dot" style="background:${tag.color}"></span>
      <strong>${ev.title}</strong>
      <span style="color:var(--text-sub);">${minToTimeStr(ev.startMin)}〜${minToTimeStr(ev.endMin)}</span>
    </div>`;
  }).join("");
  document.getElementById("dayTplApplyModal").showModal();
}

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
      <button type="button" class="icon-btn" style="width:28px;height:28px;color:var(--danger);" title="行を削除"><span class="material-symbols-rounded" style="font-size:16px;">delete</span></button>
    `;
    const inputs = row.querySelectorAll("input, select");
    inputs[0].oninput = (e) => { ev.title = e.target.value; };
    inputs[1].onchange = (e) => { ev.startMin = timeStrToMin(e.target.value); };
    inputs[2].onchange = (e) => { let em = timeStrToMin(e.target.value); ev.endMin = em === 1439 ? 1440 : em; };
    inputs[3].value = ev.tagId;
    inputs[3].onchange = (e) => { ev.tagId = e.target.value; };
    row.querySelector("button").onclick = () => { tempEditingDayTplEvents.splice(idx, 1); renderDayTplEventsEditor(); };
    list.appendChild(row);
  });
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
      const mode = confirm(`週間テンプレート「${wt.name}」を表示中の週に適用しますか？\n\nOK = 既存の予定を上書きして入れ替え\nキャンセル = 既存予定の上に追加（保護）`) ? "overwrite" : "append";
      pushUndoSnapshot();
      getWeekDates(currentDate).forEach((dStr, idx) => {
        const dayTplData = wt.days[idx] || { memo: "", events: [] };
        const dayObj = getDayData(dStr);
        if (mode === "overwrite") {
          dayObj.memo = dayTplData.memo || "";
          dayObj.events = (dayTplData.events || []).map((ev, eIdx) => ({ ...ev, id: "ev_" + Date.now() + "_" + idx + "_" + eIdx }));
        } else {
          (dayTplData.events || []).forEach((ev, eIdx) => dayObj.events.push({ ...ev, id: "ev_" + Date.now() + "_" + idx + "_" + eIdx, isOverlay: true }));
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
    editBtn.innerHTML = `<span class="material-symbols-rounded" style="font-size:15px;">edit</span>`;
    editBtn.onclick = () => openTemplateEditModal(tpl);

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "tpl-action-icon";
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
      <span class="tpl-dot" style="background:${tag.color}"></span><span>${tpl.title}</span>
    </div>
    <div style="color:var(--text-sub); font-size:0.85rem;">時間帯：<strong>${minToTimeStr(tpl.startMin)} 〜 ${minToTimeStr(tpl.endMin)}</strong>（タグ：${tag.name}）</div>
  `;
  document.getElementById("tplConfirmOverlay").checked = true;
  document.getElementById("tplConfirmModal").showModal();
}

function openTemplateEditModal(tpl = null) {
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
  document.getElementById("tplModal").showModal();
}

function renderTimeReport(containerId, scope) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const targetDates = scope === "day" ? [currentDate] : getWeekDates(currentDate);
  const totalCapacityMin = targetDates.length * 1440;
  const tagTotals = {};
  appState.tags.forEach((t) => (tagTotals[t.id] = 0));
  let plannedMin = 0;

  targetDates.forEach((d) => {
    const evs = scope === "day" ? getEffectiveDayEvents(d) : (getDayData(d).events || []).map((e) => ({ ...e, effStartMin: e.startMin, effEndMin: e.endMin }));
    evs.filter((e) => !e.isOverlay).forEach((ev) => {
      const dur = ev.effEndMin - ev.effStartMin;
      if (tagTotals[ev.tagId] !== undefined) tagTotals[ev.tagId] += dur;
      else tagTotals["tag_life"] = (tagTotals["tag_life"] || 0) + dur;
      plannedMin += dur;
    });
  });

  const freeMin = Math.max(0, totalCapacityMin - plannedMin);
  container.innerHTML = "";

  appState.tags.forEach((tag) => {
    const min = tagTotals[tag.id] || 0;
    const pct = ((min / totalCapacityMin) * 100).toFixed(1);
    const row = document.createElement("div");
    row.className = "report-row";
    row.innerHTML = `
      <div class="report-row-top">
        <span class="report-tag-name"><span class="tpl-dot" style="background:${tag.color}"></span>${tag.name}</span>
        <span class="report-stats">${formatDuration(min)} ${scope === "week" ? `(平均 ${formatDuration(min / targetDates.length)}/日)` : ""} ・ ${pct}%</span>
      </div>
      <div class="report-bar-bg"><div class="report-bar-fill" style="width:${Math.min(100, pct)}%; background:${tag.color};"></div></div>
    `;
    container.appendChild(row);
  });

  const freePct = ((freeMin / totalCapacityMin) * 100).toFixed(1);
  const freeRow = document.createElement("div");
  freeRow.className = "report-row";
  freeRow.innerHTML = `
    <div class="report-row-top">
      <span class="report-tag-name" style="color:var(--text-sub);"><span class="tpl-dot" style="background:#cbd5e1"></span>未設定・フリー時間</span>
      <span class="report-stats">${formatDuration(freeMin)} ・ ${freePct}%</span>
    </div>
    <div class="report-bar-bg"><div class="report-bar-fill" style="width:${freePct}%; background:#cbd5e1;"></div></div>
  `;
  container.appendChild(freeRow);
}

function setRepeatMode(mode) {
  repeatMode = mode;
  document.querySelectorAll(".rep-tab").forEach((b) => b.classList.toggle("active", b.dataset.repMode === mode));
  document.getElementById("repWeeklyPanel").classList.toggle("hidden", mode !== "weekly");
  document.getElementById("repMonthlyPanel").classList.toggle("hidden", mode !== "monthly");
  document.getElementById("repMultiPanel").classList.toggle("hidden", mode !== "multi");

  if (mode === "weekly") {
    const [y, m, d] = currentDate.split("-").map(Number);
    const dow = new Date(y, m - 1, d).getDay();
    document.querySelectorAll(".dow-checkboxes input").forEach((cb) => (cb.checked = Number(cb.value) === dow));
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

  const offset = new Date(year, month - 1, 1).getDay();
  const lastDate = new Date(year, month, 0).getDate();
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
      if (checkedDows.includes(new Date(y, m - 1, d).getDay())) dates.push(dStr);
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
      const y = dt.getFullYear(), m = dt.getMonth() + 1;
      dates.push(`${y}-${String(m).padStart(2, "0")}-${String(Math.min(targetDay, new Date(y, m, 0).getDate())).padStart(2, "0")}`);
    }
    return dates;
  }
  if (repeatMode === "multi") return multiSelectedDates.size > 0 ? Array.from(multiSelectedDates).sort() : [currentDate];
  return [currentDate];
}

function openAddEventModal(presetStartMin = 540, presetEndMin = 660, crossDayDir = "none") {
  editingEventObj = null;
  pendingCrossDayDir = crossDayDir; // ★追加
  document.getElementById("formTitle").textContent =
    crossDayDir === "prev" ? "予定を追加（前日またぎ）" :
    crossDayDir === "next" ? "予定を追加（翌日またぎ）" : "予定を追加";
  // ...以下そのまま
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
  if (ev.sourceDate && ev.sourceDate !== currentDate) { currentDate = ev.sourceDate; refreshAll(); }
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
        <span class="material-symbols-rounded" style="font-size:18px;">${tag.icon}</span>${tag.name}
      </span>
      <div style="display:flex; align-items:center; gap:8px;"><button type="button" class="text-btn btn-edit-tag">編集</button></div>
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
        Object.values(appState.days).forEach((day) => day.events.forEach((ev) => { if (ev.tagId === tag.id) ev.tagId = "tag_life"; }));
        appState.templates.forEach((tpl) => { if (tpl.tagId === tag.id) tpl.tagId = "tag_life"; });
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
  document.querySelectorAll("#uiStyleSelector .opt-card").forEach((btn) => btn.classList.toggle("active", btn.dataset.style === appState.settings.uiStyle));
  document.querySelectorAll("#themeModeSelector .opt-card").forEach((btn) => btn.classList.toggle("active", btn.dataset.themeVal === appState.settings.themeMode));

  const pList = document.getElementById("palettePresetList");
  pList.innerHTML = "";
  [...PRESET_PALETTES, ...(appState.customPalettes || [])].forEach((pal) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "palette-chip" + (pal.id === appState.settings.activePaletteId ? " active" : "");
    chip.innerHTML = `<span class="palette-dots">${pal.colors.slice(0, 5).map((c) => `<span style="background:${c}"></span>`).join("")}</span>${pal.name}${pal.uiStyle ? ` (${pal.uiStyle}/${pal.themeMode === "dark" ? "暗" : "明"})` : ""}`;
    chip.onclick = () => {
      pushUndoSnapshot();
      appState.settings.activePaletteId = pal.id;
      appState.settings.accentColor = pal.accent || pal.colors[0];
      appState.settings.accentSecondary = pal.accentSecondary || pal.colors[1] || pal.accent;
      if (pal.uiStyle) appState.settings.uiStyle = pal.uiStyle;
      if (pal.themeMode) appState.settings.themeMode = pal.themeMode;
      appState.tags.forEach((t, i) => (t.color = pal.colors[i % pal.colors.length]));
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
  document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === viewName));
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
}function updateSelectedEventBar() {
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

function updateDateHeader() {
  document.getElementById("datePicker").value = currentDate;
  const [y, m, d] = currentDate.split("-").map(Number);
  const dow = ["日", "月", "火", "水", "木", "金", "土"][new Date(y, m - 1, d).getDay()];
  document.getElementById("dayOfWeekLabel").textContent = `${dow}曜日`;
  document.getElementById("dayMemoInput").value = getDayData(currentDate).memo || "";
}

function renderTagSelector() {
  const container = document.getElementById("tagSelector");
  if (!appState.tags.some((t) => t.id === selectedTagId)) selectedTagId = appState.tags[0].id;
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

function renderEventList() {
  const list = document.getElementById("eventList");
  const sorted = [...getEffectiveDayEvents(currentDate)].sort((a, b) => a.effStartMin - b.effStartMin);
  list.innerHTML = "";
  let totalMin = 0;

  if (sorted.length === 0) {
    list.innerHTML = `<li style="text-align:center; color:var(--text-sub); font-size:0.85rem; padding:16px;">予定はまだありません。右上の「予定を追加」かグラフをドラッグして作成できます。</li>`;
  }

  sorted.forEach((ev) => {
    const tag = appState.tags.find((t) => t.id === ev.tagId) || appState.tags[0];
    if (!ev.isOverlay) totalMin += Math.max(0, ev.effEndMin - ev.effStartMin);

    let contBadge = ev.isContinuedNext ? `<span class="cont-badge">→翌日へ継続</span>` : ev.isContinuedPrev ? `<span class="cont-badge">←前日から継続</span>` : "";

    const li = document.createElement("li");
    li.className = "event-item" + (selectedEventId === ev.id ? " is-selected" : "");
    li.style.borderLeftColor = tag.color;
    li.innerHTML = `
      <div>
        <div class="ev-info-main">${ev.title} ${contBadge} <small style="color:var(--text-sub);">[${ev.isOverlay ? '外周' : '内周'}]</small></div>
        <div class="ev-info-sub">${minToTimeStr(ev.startMin)} 〜 ${minToTimeStr(ev.endMin)} (${ev.sourceDate.slice(5)}) ・ ${tag.name}</div>
      </div>
      <button type="button" class="ev-item-edit-btn"><span class="material-symbols-rounded" style="font-size:15px;">edit</span> 編集</button>
    `;

    li.addEventListener("mouseenter", () => { hoveredEventId = ev.id; renderCircleChart(); });
    li.addEventListener("mouseleave", () => { if (hoveredEventId === ev.id) { hoveredEventId = null; renderCircleChart(); } });
    li.addEventListener("click", () => { selectedEventId = ev.id; updateSelectedEventBar(); renderEventList(); renderCircleChart(); });
    li.querySelector(".ev-item-edit-btn").addEventListener("click", (e) => { e.stopPropagation(); openEditEventModal(ev); });
    list.appendChild(li);
  });

  document.getElementById("totalPlannedTime").textContent = `合計 ${(totalMin / 60).toFixed(1)}h`;
}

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
        <button type="button" class="tpl-action-icon" title="中身を編集"><span class="material-symbols-rounded" style="font-size:16px;">edit</span></button>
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
  document.getElementById("dayTplApplyPreview").innerHTML = dt.events.map((ev) => {
    const tag = appState.tags.find((t) => t.id === ev.tagId) || appState.tags[0];
    return `<div style="display:flex;align-items:center;gap:6px;font-size:0.84rem;">
      <span class="tpl-dot" style="background:${tag.color}"></span>
      <strong>${ev.title}</strong>
      <span style="color:var(--text-sub);">${minToTimeStr(ev.startMin)}〜${minToTimeStr(ev.endMin)}</span>
    </div>`;
  }).join("");
  document.getElementById("dayTplApplyModal").showModal();
}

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
      <button type="button" class="icon-btn" style="width:28px;height:28px;color:var(--danger);" title="行を削除"><span class="material-symbols-rounded" style="font-size:16px;">delete</span></button>
    `;
    const inputs = row.querySelectorAll("input, select");
    inputs[0].oninput = (e) => { ev.title = e.target.value; };
    inputs[1].onchange = (e) => { ev.startMin = timeStrToMin(e.target.value); };
    inputs[2].onchange = (e) => { let em = timeStrToMin(e.target.value); ev.endMin = em === 1439 ? 1440 : em; };
    inputs[3].value = ev.tagId;
    inputs[3].onchange = (e) => { ev.tagId = e.target.value; };
    row.querySelector("button").onclick = () => { tempEditingDayTplEvents.splice(idx, 1); renderDayTplEventsEditor(); };
    list.appendChild(row);
  });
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
      const mode = confirm(`週間テンプレート「${wt.name}」を表示中の週に適用しますか？\n\nOK = 既存の予定を上書きして入れ替え\nキャンセル = 既存予定の上に追加（保護）`) ? "overwrite" : "append";
      pushUndoSnapshot();
      getWeekDates(currentDate).forEach((dStr, idx) => {
        const dayTplData = wt.days[idx] || { memo: "", events: [] };
        const dayObj = getDayData(dStr);
        if (mode === "overwrite") {
          dayObj.memo = dayTplData.memo || "";
          dayObj.events = (dayTplData.events || []).map((ev, eIdx) => ({ ...ev, id: "ev_" + Date.now() + "_" + idx + "_" + eIdx }));
        } else {
          (dayTplData.events || []).forEach((ev, eIdx) => dayObj.events.push({ ...ev, id: "ev_" + Date.now() + "_" + idx + "_" + eIdx, isOverlay: true }));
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
    editBtn.innerHTML = `<span class="material-symbols-rounded" style="font-size:15px;">edit</span>`;
    editBtn.onclick = () => openTemplateEditModal(tpl);

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "tpl-action-icon";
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
      <span class="tpl-dot" style="background:${tag.color}"></span><span>${tpl.title}</span>
    </div>
    <div style="color:var(--text-sub); font-size:0.85rem;">時間帯：<strong>${minToTimeStr(tpl.startMin)} 〜 ${minToTimeStr(tpl.endMin)}</strong>（タグ：${tag.name}）</div>
  `;
  document.getElementById("tplConfirmOverlay").checked = true;
  document.getElementById("tplConfirmModal").showModal();
}

function openTemplateEditModal(tpl = null) {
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
  document.getElementById("tplModal").showModal();
}

// ★更新：day / week / month の3スコープ対応
function renderTimeReport(containerId, scope) {
  const container = document.getElementById(containerId);
  if (!container) return;

  let targetDates;
  if (scope === "day") {
    targetDates = [currentDate];
  } else if (scope === "month") {
    const [y, m] = currentDate.split("-").map(Number);
    const lastDate = new Date(y, m, 0).getDate();
    targetDates = Array.from({ length: lastDate }, (_, i) =>
      `${y}-${String(m).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`
    );
  } else {
    targetDates = getWeekDates(currentDate);
  }

  const totalCapacityMin = targetDates.length * 1440;
  const tagTotals = {};
  appState.tags.forEach((t) => (tagTotals[t.id] = 0));
  let plannedMin = 0;

  targetDates.forEach((d) => {
    const evs = scope === "day"
      ? getEffectiveDayEvents(d)
      : (getDayData(d).events || []).map((e) => ({ ...e, effStartMin: e.startMin, effEndMin: e.endMin }));
    evs.filter((e) => !e.isOverlay).forEach((ev) => {
      const dur = Math.max(0, ev.effEndMin - ev.effStartMin);
      if (tagTotals[ev.tagId] !== undefined) tagTotals[ev.tagId] += dur;
      else tagTotals["tag_life"] = (tagTotals["tag_life"] || 0) + dur;
      plannedMin += dur;
    });
  });

  const freeMin = Math.max(0, totalCapacityMin - plannedMin);
  container.innerHTML = "";

  appState.tags.forEach((tag) => {
    const min = tagTotals[tag.id] || 0;
    const pct = ((min / totalCapacityMin) * 100).toFixed(1);
    const avgText = scope !== "day" ? `(平均 ${formatDuration(min / targetDates.length)}/日)` : "";
    const row = document.createElement("div");
    row.className = "report-row";
    row.innerHTML = `
      <div class="report-row-top">
        <span class="report-tag-name"><span class="tpl-dot" style="background:${tag.color}"></span>${tag.name}</span>
        <span class="report-stats">${formatDuration(min)} ${avgText} ・ ${pct}%</span>
      </div>
      <div class="report-bar-bg"><div class="report-bar-fill" style="width:${Math.min(100, pct)}%; background:${tag.color};"></div></div>
    `;
    container.appendChild(row);
  });

  const freePct = ((freeMin / totalCapacityMin) * 100).toFixed(1);
  const freeRow = document.createElement("div");
  freeRow.className = "report-row";
  freeRow.innerHTML = `
    <div class="report-row-top">
      <span class="report-tag-name" style="color:var(--text-sub);"><span class="tpl-dot" style="background:#cbd5e1"></span>未設定・フリー時間</span>
      <span class="report-stats">${formatDuration(freeMin)} ・ ${freePct}%</span>
    </div>
    <div class="report-bar-bg"><div class="report-bar-fill" style="width:${freePct}%; background:#cbd5e1;"></div></div>
  `;
  container.appendChild(freeRow);
}

function setRepeatMode(mode) {
  repeatMode = mode;
  document.querySelectorAll(".rep-tab").forEach((b) => b.classList.toggle("active", b.dataset.repMode === mode));
  document.getElementById("repWeeklyPanel").classList.toggle("hidden", mode !== "weekly");
  document.getElementById("repMonthlyPanel").classList.toggle("hidden", mode !== "monthly");
  document.getElementById("repMultiPanel").classList.toggle("hidden", mode !== "multi");

  if (mode === "weekly") {
    const [y, m, d] = currentDate.split("-").map(Number);
    const dow = new Date(y, m - 1, d).getDay();
    document.querySelectorAll(".dow-checkboxes input").forEach((cb) => (cb.checked = Number(cb.value) === dow));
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

  const offset = new Date(year, month - 1, 1).getDay();
  const lastDate = new Date(year, month, 0).getDate();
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
      if (checkedDows.includes(new Date(y, m - 1, d).getDay())) dates.push(dStr);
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
      const y = dt.getFullYear(), m = dt.getMonth() + 1;
      dates.push(`${y}-${String(m).padStart(2, "0")}-${String(Math.min(targetDay, new Date(y, m, 0).getDate())).padStart(2, "0")}`);
    }
    return dates;
  }
  if (repeatMode === "multi") return multiSelectedDates.size > 0 ? Array.from(multiSelectedDates).sort() : [currentDate];
  return [currentDate];
}

function openAddEventModal(presetStartMin = 540, presetEndMin = 660, crossDayDir = "none") {
  editingEventObj = null;
  pendingCrossDayDir = crossDayDir;
  document.getElementById("formTitle").textContent =
    crossDayDir === "prev" ? "予定を追加（前日またぎ）" :
    crossDayDir === "next" ? "予定を追加（翌日またぎ）" : "予定を追加";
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
  if (ev.sourceDate && ev.sourceDate !== currentDate) { currentDate = ev.sourceDate; refreshAll(); }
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
        <span class="material-symbols-rounded" style="font-size:18px;">${tag.icon}</span>${tag.name}
      </span>
      <div style="display:flex; align-items:center; gap:8px;"><button type="button" class="text-btn btn-edit-tag">編集</button></div>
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
        Object.values(appState.days).forEach((day) => day.events.forEach((ev) => { if (ev.tagId === tag.id) ev.tagId = "tag_life"; }));
        appState.templates.forEach((tpl) => { if (tpl.tagId === tag.id) tpl.tagId = "tag_life"; });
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
  document.querySelectorAll("#uiStyleSelector .opt-card").forEach((btn) => btn.classList.toggle("active", btn.dataset.style === appState.settings.uiStyle));
  document.querySelectorAll("#themeModeSelector .opt-card").forEach((btn) => btn.classList.toggle("active", btn.dataset.themeVal === appState.settings.themeMode));

  const pList = document.getElementById("palettePresetList");
  pList.innerHTML = "";
  [...PRESET_PALETTES, ...(appState.customPalettes || [])].forEach((pal) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "palette-chip" + (pal.id === appState.settings.activePaletteId ? " active" : "");
    chip.innerHTML = `<span class="palette-dots">${pal.colors.slice(0, 5).map((c) => `<span style="background:${c}"></span>`).join("")}</span>${pal.name}${pal.uiStyle ? ` (${pal.uiStyle}/${pal.themeMode === "dark" ? "暗" : "明"})` : ""}`;
    chip.onclick = () => {
      pushUndoSnapshot();
      appState.settings.activePaletteId = pal.id;
      appState.settings.accentColor = pal.accent || pal.colors[0];
      appState.settings.accentSecondary = pal.accentSecondary || pal.colors[1] || pal.accent;
      if (pal.uiStyle) appState.settings.uiStyle = pal.uiStyle;
      if (pal.themeMode) appState.settings.themeMode = pal.themeMode;
      appState.tags.forEach((t, i) => (t.color = pal.colors[i % pal.colors.length]));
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
  document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === viewName));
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
    renderTimeReport("monthReportContainer", "month");
  }
}