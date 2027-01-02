// Vaultet — app/08b-budget-ui.js : หน้าต่างจัดการงบประมาณและรายการงบบนหน้าหลัก (ds139)
// (แยกจาก app/08-plans-ui.js เพื่อให้ขนาดไฟล์ไม่เกิน ~600 บรรทัด — โหลดต่อจาก 08-plans-ui.js)
let budgetEditingId = null;
let budgetFormKind = "expense";
let budgetFormOpen = false;

function budgetCatSvg(cats, kind){
  const first = Array.isArray(cats) && cats.length ? cats[0] : "";
  const type = kind === "saving" ? "saving" : "expense";
  const path = typeof window.vaultetCatIcon === "function" ? window.vaultetCatIcon(first, type) : FALLBACK_REC_ICON;
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${path || FALLBACK_REC_ICON}</svg>`;
}
function budgetStatusMeta(status){
  return {
    DONE: { label: "ครบเป้า", cls: "safe" },
    SAVING: { label: "กำลังออม", cls: "watch" },
    SAFE: { label: "ปกติ", cls: "safe" },
    WATCH: { label: "เฝ้าดู", cls: "watch" },
    OVER: { label: "เกินงบ", cls: "over" }
  }[status] || { label: "ปกติ", cls: "safe" };
}
function budgetPillCls(status, sv){
  if(status === "OVER") return "is-over";
  if(status === "WATCH") return "is-today";
  if(sv && status === "SAVING") return "is-save";
  return "is-soon";
}

function setBudgetFormOpen(open, opts = {}){
  budgetFormOpen = !!open;
  const card = document.getElementById("budgetFormCard");
  const addBtn = document.getElementById("openBudgetFormBtn");
  const footEdit = document.getElementById("budgetFormFoot");
  const titleEl = document.getElementById("budgetFormTitle");
  const saveBtn = document.getElementById("saveBudgetBtn");
  if(card) card.hidden = !budgetFormOpen;
  if(addBtn) addBtn.hidden = budgetFormOpen;
  if(footEdit) footEdit.hidden = !budgetFormOpen;
  if(titleEl){
    titleEl.textContent = budgetEditingId
      ? "แก้ไขงบ" + (opts.title ? " · " + opts.title : "")
      : "เพิ่มงบใหม่";
  }
  if(saveBtn){
    saveBtn.textContent = budgetEditingId ? "บันทึกการแก้ไข" : "บันทึกงบ";
  }
  if(!budgetFormOpen){
    budgetEditingId = null;
    const amtEl = document.getElementById("budgetAmountInput");
    const nameEl = document.getElementById("budgetNameInput");
    if(amtEl) amtEl.value = "";
    if(nameEl) nameEl.value = "";
    renderBudgetCategorySelect([]);
  }else if(opts.scroll && card){
    card.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
  updateBudgetRecurringHint();
}
window.vaultetCloseBudgetForm = () => {
  setBudgetFormOpen(false);
  renderBudgetManager();
};

function updateBudgetKindUI(){
  document.querySelectorAll("#budgetKindToggle [data-bk]").forEach(b => {
    const on = b.dataset.bk === budgetFormKind;
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", on ? "true" : "false");
  });
  const amtLabel = document.getElementById("budgetAmountLabel");
  if(amtLabel) amtLabel.textContent = budgetFormKind === "saving" ? "เป้าออมต่อเดือน (บาท)" : "งบต่อเดือน (บาท)";
  const amtInput = document.getElementById("budgetAmountInput");
  if(amtInput) amtInput.placeholder = budgetFormKind === "saving" ? "เช่น 3000" : "เช่น 5000";
  const catLabel = document.getElementById("budgetCatLabel");
  if(catLabel) catLabel.textContent = budgetFormKind === "saving" ? "เลือกหมวดออม (เลือกได้หลายอัน)" : "เลือกหมวดรายจ่าย (เลือกได้หลายอัน)";
  updateBudgetRecurringHint();
}
function renderBudgetCategorySelect(selected){
  const el = document.getElementById("budgetCategoryInput");
  if(!el) return;
  const cats = CATS_BY_TYPE[budgetFormKind] || [];
  const sel = new Set(selected || getBudgetSelectedCats());
  el.innerHTML = cats.map(c =>
    `<label class="v-check"><input type="checkbox" value="${escapeHtml(c)}" ${sel.has(c) ? "checked" : ""} /><span>${escapeHtml(c)}</span></label>`
  ).join("");
  updateBudgetRecurringHint();
}
function getBudgetSelectedCats(){
  return Array.from(document.querySelectorAll("#budgetCategoryInput input:checked")).map(x => x.value);
}
function updateBudgetRecurringHint(){
  const el = document.getElementById("budgetRecurringHint");
  if(!el) return;
  if(!budgetFormOpen || budgetFormKind !== "expense" || typeof getRecurringBudgetHint !== "function"){
    el.hidden = true; el.innerHTML = ""; el.classList.remove("is-warn"); return;
  }
  const cats = getBudgetSelectedCats();
  const month = document.getElementById("budgetMonthInput")?.value || monthKey(todayISO());
  const hint = getRecurringBudgetHint(cats, month);
  if(!hint || !(hint.total > 0) || !hint.items.length){
    el.hidden = true; el.innerHTML = ""; el.classList.remove("is-warn"); return;
  }
  const raw = (document.getElementById("budgetAmountInput")?.value || "").trim();
  const num = raw === "" ? NaN : Number(raw);
  const hasAmt = raw !== "" && Number.isFinite(num) && num >= 0;
  const totalC = toCents(hint.total);
  const amtC = hasAmt ? toCents(num) : NaN;
  const isWarn = hasAmt && amtC < totalC;
  const names = hint.items.map(it => it.count > 1 ? `${it.name} ×${it.count}` : it.name);
  const shown = names.slice(0, 4).join(", ") + (names.length > 4 ? ` และอีก ${names.length - 4} รายการ` : "");
  let mainTxt, subTxt;
  if(isWarn){
    mainTxt = `งบที่กรอกน้อยกว่าบิลประจำ (฿${fmt(hint.total)})`;
    subTxt = `บิลเดือนนี้: ${shown} · ขาดอีก ฿${fmt(Math.round(totalC - amtC) / 100)}`;
  }else{
    mainTxt = `หมวดที่เลือกมีบิลประจำเดือนนี้ ฿${fmt(hint.total)}`;
    if(hasAmt){
      const extra = Math.round(amtC - totalC) / 100;
      subTxt = extra > 0 ? `${shown} · เหลือเผื่อใช้เพิ่ม ฿${fmt(extra)}` : `${shown} · พอดีกับยอดบิลประจำ`;
    }else{
      subTxt = hint.autoTotal > 0 ? `${shown} · ถ้าตั้งงบเองจะใช้ยอดที่กรอกแทนงบอัตโนมัติ` : shown;
    }
  }
  const icPath = isWarn
    ? '<path d="M12 9v4"/><circle cx="12" cy="17" r=".8" fill="currentColor"/><path d="M10.3 3.9 2.6 17.5a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/>'
    : FALLBACK_REC_ICON;
  const fillBtn = (isWarn || !hasAmt)
    ? `<button type="button" class="v-bm-rec-hint-fill" data-fill-amt="${hint.total}">ใช้ยอดบิล ฿${fmt(hint.total)}</button>`
    : "";
  el.classList.toggle("is-warn", isWarn);
  el.innerHTML = `<span class="v-bm-rec-hint-ic" aria-hidden="true"><svg viewBox="0 0 24 24">${icPath}</svg></span><div class="v-bm-rec-hint-body"><div class="v-bm-rec-hint-main">${escapeHtml(mainTxt)}</div><div class="v-bm-rec-hint-sub">${escapeHtml(subTxt)}</div>${fillBtn}</div>`;
  el.hidden = false;
}
function openBudgetManager(){
  budgetEditingId = null;
  budgetFormKind = "expense";
  const mi = document.getElementById("budgetMonthInput");
  if(mi) mi.value = monthKey(todayISO());
  setBudgetFormOpen(false);
  updateBudgetKindUI();
  renderBudgetManager();
  const body = document.getElementById("budgetSheetBody");
  if(body) body.scrollTop = 0;
  document.getElementById("budgetOverlay")?.classList.add("open");
}

function budgetRowHtml(r, manage){
  const sv = r.kind === "saving", m = budgetStatusMeta(r.status), w = Math.min(100, Math.max(0, r.pct));
  const col = sv ? "var(--v-save)" : (r.status === "OVER" ? "var(--v-out)" : r.status === "WATCH" ? "var(--v-xfer)" : "var(--v-accent)");
  const rem = sv
    ? (r.remaining <= 0 ? (r.remaining === 0 ? "ครบเป้าแล้ว" : `เกินเป้า ฿${fmt(Math.abs(r.remaining))}`) : `อีก ฿${fmt(r.remaining)} ถึงเป้า`)
    : (r.remaining < 0 ? `เกิน ฿${fmt(Math.abs(r.remaining))}` : `เหลือ ฿${fmt(r.remaining)}`);
  const pace = sv
    ? (r.remainingDays > 0 && r.remaining > 0 ? `ออมเฉลี่ย ฿${fmt(r.remaining / r.remainingDays)}/วัน` : (r.remaining > 0 ? "หมดเดือนแล้ว ยังไม่ถึงเป้า" : ""))
    : (r.remainingDays > 0 ? `ใช้ได้เฉลี่ย ฿${fmt(r.dailyAllowance)}/วัน` : (r.projected > r.budget ? "pace สูงกว่างบ" : ""));
  const proj = !sv && (r.status === "OVER" || r.status === "WATCH") ? `คาดทั้งเดือน ฿${fmt(r.projected)}` : "";
  const meta1 = [rem, pace].filter(Boolean).join(" · ");
  if(!manage){
    const autoNote = r.autoRecurring ? `จากบิลประจำ${r.autoNames?.length ? ` (${r.autoNames.join(", ")})` : ""}` : "";
    const detail = [autoNote, pace, proj].filter(Boolean).join(" · ");
    const stTxt = sv ? (r.remaining <= 0 ? "ครบเป้า" : `อีก ฿${fmt(r.remaining)}`) : (r.status === "OVER" ? `เกินงบ ฿${fmt(Math.abs(r.remaining))}` : r.status === "WATCH" ? `${rem} · เฝ้าดู` : rem);
    const stCls = !sv && r.status === "OVER" ? "over" : !sv && r.status === "WATCH" ? "watch" : "";
    return `<details class="v-brow v-brow-c"><summary><div class="v-brow-top"><span class="v-brow-name">${escapeHtml(r.category)}<span class="v-brow-st ${stCls}">${escapeHtml(stTxt)}</span></span><span class="v-brow-amt">฿${fmt(r.spent)}<small> / ฿${fmt(r.budget)}</small></span></div><div class="v-bar v-bar-xs"><i style="width:${w}%;background:${col}"></i></div></summary>${detail ? `<div class="v-brow-more">${escapeHtml(detail)}</div>` : ""}</details>`;
  }
  const isEditing = !r.autoRecurring && budgetFormOpen && budgetEditingId === r.id;
  const icTone = sv ? " is-save" : (r.status === "OVER" ? " is-over" : r.status === "WATCH" ? " is-today" : "");
  const spentTone = r.status === "OVER" ? " is-over" : (sv ? " is-save" : "");
  const metaParts = [rem, pace, proj].filter(Boolean);
  const metaHtml = metaParts.map(t => `<span class="v-rec-nw">${escapeHtml(t)}</span>`).join(" · ");
  const hasSubcats = !r.autoRecurring && Array.isArray(r.categories) && r.categories.length > 1 && r.category !== r.categories.join(" + ");
  const subLine = r.autoRecurring
    ? `<div class="v-bm-subcats">อัตโนมัติจากบิลประจำ${r.autoNames?.length ? " · " + escapeHtml(r.autoNames.join(", ")) : ""}</div>`
    : (hasSubcats ? `<div class="v-bm-subcats">${escapeHtml(r.categories.join(" · "))}</div>` : "");
  const actsLeft = r.autoRecurring
    ? `<span class="v-bm-pct">${Math.round(r.pct)}% · จากบิลประจำ</span>`
    : `<span class="v-bm-pct${isEditing ? " is-editing" : ""}">${isEditing ? "กำลังแก้ไข" : `${Math.round(r.pct)}% · ${sv ? "เป้าออม" : "งบรายจ่าย"}`}</span>`;
  const actsRight = r.autoRecurring
    ? `<button type="button" class="v-bm-auto-btn budget-override-btn" data-cat="${escapeHtml(r.categories[0])}" data-amt="${r.budget}">กำหนดงบเอง</button><button type="button" class="v-bm-rec-btn budget-open-rec-btn" aria-label="จัดการค่าใช้จ่ายประจำ">บิลประจำ</button>`
    : `<button type="button" class="icon-btn budget-edit-btn" data-id="${escapeHtml(r.id)}" aria-label="แก้ไขงบ" title="แก้ไข">${ICON_EDIT}</button><button type="button" class="icon-btn budget-delete-btn" data-id="${escapeHtml(r.id)}" aria-label="ลบงบ" title="ลบ">${ICON_TRASH}</button>`;
  return `<div class="v-rec-card v-brow${isEditing ? " is-editing" : ""}" data-id="${escapeHtml(r.id)}">
    <div class="v-rec-top">
      <span class="v-rec-ic${icTone}" aria-hidden="true">${budgetCatSvg(r.categories, r.kind)}</span>
      <div class="v-rec-info">
        <div class="v-rec-name-row">
          <span class="v-rec-name">${escapeHtml(r.category)}</span>
          <span class="v-rec-pill ${budgetPillCls(r.status, sv)}">${m.label}</span>
        </div>
        ${subLine}
        <div class="v-rec-meta">${metaHtml}</div>
      </div>
      <div class="v-bm-amt">
        <span class="v-bm-spent${spentTone}">฿${fmt(r.spent)}</span>
        <span class="v-bm-cap">/ ฿${fmt(r.budget)}</span>
      </div>
    </div>
    <div class="v-bar v-bm-bar"><i style="width:${w}%;background:${col}"></i></div>
    <div class="v-rec-acts">
      <div class="v-rec-acts-l">${actsLeft}</div>
      <div class="v-rec-acts-r">${actsRight}</div>
    </div>
  </div>`;
}

function renderBudgetManager(){
  const month = document.getElementById("budgetMonthInput")?.value || monthKey(todayISO());
  const s = computeBudgetSummary(month);
  const sv = computeBudgetSummary(month, "saving");
  const summaryEl = document.getElementById("budgetManageSummary");
  const listHead = document.getElementById("budgetListHead");
  const listCount = document.getElementById("budgetListCount");
  const listEl = document.getElementById("budgetManageList");
  if(summaryEl){
    if(s.budgetCount > 0){
      const remTxt = s.totalRemaining < 0 ? `เกิน ฿${fmt(Math.abs(s.totalRemaining))}` : `เหลือ ฿${fmt(s.totalRemaining)}`;
      const remCls = s.totalRemaining < 0 ? "v-bm-over-txt" : "";
      const sideHtml = sv.budgetCount > 0
        ? `<div class="v-rec-sum-lbl">เป้าออม</div>
           <div class="v-rec-sum-mini v-bm-save-txt">฿${fmt(sv.totalSpent)} / ฿${fmt(sv.totalBudget)}</div>
           <div class="v-rec-sum-sub">${Math.round(sv.totalPct)}%</div>`
        : `<div class="v-rec-sum-lbl">ใช้ไปแล้ว</div>
           <div class="v-rec-sum-mini">${Math.round(s.totalPct)}%</div>
           ${s.overCount > 0 ? `<span class="v-rec-pill is-over">เกินงบ ${s.overCount} หมวด</span>` : `<div class="v-rec-sum-sub">${s.budgetCount} งบ</div>`}`;
      summaryEl.innerHTML = `<div class="v-rec-sum">
        <div class="v-rec-sum-main">
          <div class="v-rec-sum-lbl">งบรายจ่ายรวม</div>
          <div class="v-rec-sum-val">฿${fmt(s.totalBudget)}</div>
          <div class="v-rec-sum-sub">ใช้ไป ฿${fmt(s.totalSpent)} · <span class="${remCls}">${remTxt}</span></div>
        </div>
        <div class="v-rec-sum-side">${sideHtml}</div>
      </div>`;
    }else if(sv.budgetCount > 0){
      summaryEl.innerHTML = `<div class="v-rec-sum">
        <div class="v-rec-sum-main">
          <div class="v-rec-sum-lbl">เป้าออมรวม</div>
          <div class="v-rec-sum-val v-bm-save-txt">฿${fmt(sv.totalBudget)}</div>
          <div class="v-rec-sum-sub">ออมแล้ว ฿${fmt(sv.totalSpent)}</div>
        </div>
        <div class="v-rec-sum-side">
          <div class="v-rec-sum-lbl">คืบหน้า</div>
          <div class="v-rec-sum-mini">${Math.round(sv.totalPct)}%</div>
          <div class="v-rec-sum-sub">${sv.budgetCount} เป้า</div>
        </div>
      </div>`;
    }else{
      summaryEl.innerHTML = "";
    }
  }
  const totalCount = s.rows.length + sv.rows.length;
  if(listHead) listHead.hidden = totalCount === 0;
  if(listCount) listCount.textContent = `${totalCount} รายการ`;
  if(!listEl) return;
  if(!totalCount){
    listEl.innerHTML = `<div class="empty-state">ยังไม่ได้ตั้งงบสำหรับเดือน ${escapeHtml(monthLabel(month))}<div class="v-bm-empty-sub">กด “+ เพิ่มงบ” ด้านล่างเพื่อเริ่มต้น</div></div>`;
    return;
  }
  if(s.rows.length && sv.rows.length){
    listEl.innerHTML = `<div class="v-bm-sec">งบรายจ่าย (${s.rows.length})</div>`
      + s.rows.map(r => budgetRowHtml(r, true)).join("")
      + `<div class="v-bm-sec">งบรายออม (${sv.rows.length})</div>`
      + sv.rows.map(r => budgetRowHtml(r, true)).join("");
  }else{
    listEl.innerHTML = s.rows.concat(sv.rows).map(r => budgetRowHtml(r, true)).join("");
  }
  listEl.querySelectorAll(".budget-override-btn").forEach(btn => btn.addEventListener("click", () => {
    const cat = btn.dataset.cat || "";
    budgetEditingId = null;
    budgetFormKind = "expense";
    renderBudgetCategorySelect(cat ? [cat] : []);
    updateBudgetKindUI();
    document.getElementById("budgetNameInput").value = "";
    document.getElementById("budgetAmountInput").value = btn.dataset.amt || "";
    setBudgetFormOpen(true, { scroll: true });
    const titleEl = document.getElementById("budgetFormTitle");
    if(titleEl && cat) titleEl.textContent = "กำหนดงบเอง · " + cat;
  }));
  listEl.querySelectorAll(".budget-open-rec-btn").forEach(btn => btn.addEventListener("click", () => {
    setBudgetFormOpen(false);
    document.getElementById("budgetOverlay")?.classList.remove("open");
    renderRecurringManageList();
    document.getElementById("recurringOverlay")?.classList.add("open");
  }));
  listEl.querySelectorAll(".budget-edit-btn").forEach(btn => btn.addEventListener("click", () => {
    const b = budgets.find(x => x.id === btn.dataset.id);
    if(!b) return;
    budgetEditingId = b.id;
    budgetFormKind = b.kind === "saving" ? "saving" : "expense";
    document.getElementById("budgetMonthInput").value = b.month;
    renderBudgetCategorySelect(b.categories);
    updateBudgetKindUI();
    document.getElementById("budgetNameInput").value = b.name || "";
    document.getElementById("budgetAmountInput").value = b.amount;
    setBudgetFormOpen(true, { title: b.category, scroll: true });
    renderBudgetManager();
  }));
  listEl.querySelectorAll(".budget-delete-btn").forEach(btn => btn.addEventListener("click", async () => {
    const b = budgets.find(x => x.id === btn.dataset.id);
    if(!b) return;
    if(!(await vaultetAsk("ลบ", `ลบงบ ${b.category} เดือน ${monthLabel(b.month)} ใช่ไหม?`, true))) return;
    budgets = budgets.filter(x => x.id !== b.id);
    saveBudgets();
    if(budgetEditingId === b.id) setBudgetFormOpen(false);
    renderBudgetManager();
    render();
    showToast("ลบงบประมาณแล้ว");
  }));
}

function renderBudgetDashboard(){
  const card = document.getElementById("budgetDashboardCard"); if(!card) return;
  const s = computeBudgetSummary(), sv = computeBudgetSummary(monthKey(todayISO()), "saving"), bf = getBufferInfo();
  card.style.display = "block";
  const bigRow = card.querySelector(".v-big-row"), bar = card.querySelector(":scope > .v-bar");
  const isEmpty = !s.budgetCount && !sv.budgetCount && !bf;
  if(bigRow) bigRow.style.display = isEmpty ? "none" : "";
  if(bar) bar.style.display = isEmpty ? "none" : "";
  if(isEmpty){ document.getElementById("budgetDashboardSub").textContent = "ยังไม่ได้ตั้งงบเดือนนี้"; document.getElementById("budgetDashboardRows").innerHTML = ""; return; }
  const rem = document.getElementById("budgetDashboardRemaining"), sub = document.getElementById("budgetDashboardSub"), fill = document.getElementById("budgetDashboardFill");
  if(s.budgetCount){
    // เกินงบรวมแต่มีเงินสำรองรองรับอยู่ = สีเหลือง; สำรองก็ไม่พอ = สีแดง
    const over = s.totalRemaining < 0, over$ = Math.abs(s.totalRemaining), covered = over && bf && bf.remaining >= over$;
    const bigLbl = rem.nextElementSibling; if(bigLbl) bigLbl.textContent = over ? "งบรวมทุกหมวด" : "คงเหลือ";
    rem.textContent = over ? "เกิน ฿" + fmt(over$) : "฿" + fmt(s.totalRemaining); rem.style.color = over ? (covered ? "var(--v-xfer)" : "var(--v-out)") : "";
    const resv = over && bf ? (covered ? `<br>มีเงินสำรอง ฿${fmt(bf.remaining)} รองรับอยู่` : `<br>เงินสำรองเหลือ ฿${fmt(Math.max(0, bf.remaining))} ไม่พอรองรับ`) : "";
    sub.innerHTML = `ใช้ ฿${fmt(s.totalSpent)} จาก ฿${fmt(s.totalBudget)} · เหลือ ${s.remainingDays} วัน${resv}`;
    fill.style.width = Math.min(100, Math.max(0, s.totalPct)) + "%"; fill.style.background = over ? (covered ? "var(--v-xfer)" : "var(--v-out)") : s.totalPct >= 80 ? "var(--v-xfer)" : "var(--v-accent)";
  }else if(sv.budgetCount){
    const bigLbl2 = rem.nextElementSibling; if(bigLbl2) bigLbl2.textContent = "ออมแล้ว";
    rem.textContent = "฿" + fmt(sv.totalSpent); rem.style.color = "var(--v-save)";
    sub.textContent = `ออมแล้ว ฿${fmt(sv.totalSpent)} จากเป้า ฿${fmt(sv.totalBudget)} · เหลือ ${sv.remainingDays} วัน`;
    fill.style.width = Math.min(100, Math.max(0, sv.totalPct)) + "%"; fill.style.background = "var(--v-save)";
  }else{
    const low = bf.remaining < 0;
    const bigLbl3 = rem.nextElementSibling; if(bigLbl3) bigLbl3.textContent = low ? "เกินสำรอง" : "เงินสำรองคงเหลือ";
    rem.textContent = (low ? "เกิน ฿" : "฿") + fmt(Math.abs(bf.remaining)); rem.style.color = low ? "var(--v-out)" : "";
    sub.textContent = `ใช้ไปนอกงบ ฿${fmt(bf.used)} จาก ฿${fmt(bf.amount)} · เหลือ ${bf.daysLeft} วัน`;
    fill.style.width = (bf.amount > 0 ? Math.min(100, Math.max(0, bf.used / bf.amount * 100)) : 0) + "%";
    fill.style.background = low ? "var(--v-out)" : "var(--v-accent)";
  }
  const order = { OVER: 0, WATCH: 1, SAFE: 2 };
  const sorted = s.rows.slice().sort((a, b) => order[a.status] - order[b.status]);
  const hotRows = sorted.filter(r => r.status === "OVER" || r.status === "WATCH"), calmRows = sorted.filter(r => r.status !== "OVER" && r.status !== "WATCH");
  // หมวดที่ต้องดูขึ้นก่อน ตามด้วยหมวดปกติ (โชว์ครบทุกหมวด มีหัวข้อกลุ่มเมื่อมีทั้งสองกลุ่ม)
  const grp = (t, rows) => `<div class="v-subhead v-subhead-g"><span>${t}</span><span class="v-subhead-r">${rows.length} หมวด</span></div>` + rows.map(r => budgetRowHtml(r, false)).join("");
  let html = (hotRows.length && calmRows.length) ? grp("ต้องดู", hotRows) + grp("ปกติ", calmRows) : hotRows.concat(calmRows).map(r => budgetRowHtml(r, false)).join("");
  if(sv.budgetCount){
    html += `<div class="v-subhead"><span>เป้าออมเดือนนี้</span>${sv.rows.length > 1 ? `<span class="v-subhead-r">฿${fmt(sv.totalSpent)} / ฿${fmt(sv.totalBudget)} · ${fmt(sv.totalPct)}%</span>` : ""}</div>` + sv.rows.map(r => budgetRowHtml(r, false)).join("");
  }
  if(bf){
    const low = bf.remaining < 0, col = low ? "var(--v-out)" : "var(--v-accent)", w = bf.amount > 0 ? Math.min(100, Math.max(0, bf.used / bf.amount * 100)) : 0;
    html += `<div class="v-subhead"><span>เงินสำรองเผื่อเหตุไม่คาดฝัน</span><span class="v-pill v-pill-${low ? "over" : "safe"}">${low ? "เกินสำรอง" : "พร้อมใช้"}</span></div><div class="v-brow"><div class="v-brow-top"><span class="v-brow-name">ใช้ไปนอกงบ<span class="v-brow-st ${low ? "over" : ""}">${low ? "เกิน" : "เหลือ"} ฿${fmt(Math.abs(bf.remaining))}${bf.swept > 0 ? ` · ย้ายไปออมแล้ว ฿${fmt(bf.swept)}` : ""}</span></span><span class="v-brow-amt">฿${fmt(bf.used)}<small> / ฿${fmt(bf.amount)}</small></span></div><div class="v-bar v-bar-sm"><i style="width:${w}%;background:${col}"></i></div></div>`;
  }
  // เตือนช่วงท้ายเดือน (เหลือ ≤5 วัน)
  if(s.remainingDays <= 5){
    const tips = [];
    if(bf && bf.remaining < 0) tips.push(`ใช้เกินเงินสำรอง ฿${fmt(Math.abs(bf.remaining))} → เดือนหน้าลดหมวดไม่จำเป็นชดเชย`);
    if(sv.budgetCount && sv.totalRemaining > 0) tips.push(`เป้าออมยังขาด ฿${fmt(sv.totalRemaining)}`);
    if(s.overCount) tips.push(`เกินงบ ${s.overCount} หมวด`);
    if(tips.length){
      // ตอนโหลดหน้าแรก ai.js (ที่มีระบบแจ้งเตือน) ยังไม่โหลด: ข้ามไปก่อน รอบ render ถัดไปค่อยเพิ่ม
      if(typeof loadVaultetNotifications === "function") try{
        const mk = monthKey(todayISO()), nid = "monthend-" + mk, list = loadVaultetNotifications();
        if(!list.some(n => n.id === nid)){ list.unshift({ id: nid, icon: "🗓", title: "ใกล้สิ้นเดือนแล้ว", body: tips.join(" · "), read: false, day: todayISO(), createdAt: new Date().toISOString() }); saveVaultetNotifications(list); if(typeof renderVaultetNotifications === "function") renderVaultetNotifications(); }
      }catch(err){ console.error(err); }
    }
  }
  document.getElementById("budgetDashboardRows").innerHTML = html;
}

document.getElementById("budgetDashboardManageBtn")?.addEventListener("click", openBudgetManager);
document.getElementById("closeBudgetBtn")?.addEventListener("click", () => {
  setBudgetFormOpen(false);
  document.getElementById("budgetOverlay")?.classList.remove("open");
});
document.getElementById("budgetOverlay")?.addEventListener("click", () => {
  setBudgetFormOpen(false);
  document.getElementById("budgetOverlay")?.classList.remove("open");
});
document.getElementById("openBudgetFormBtn")?.addEventListener("click", () => {
  budgetEditingId = null;
  budgetFormKind = "expense";
  document.getElementById("budgetAmountInput").value = "";
  document.getElementById("budgetNameInput").value = "";
  renderBudgetCategorySelect([]);
  updateBudgetKindUI();
  setBudgetFormOpen(true, { scroll: true });
  renderBudgetManager();
});
document.getElementById("cancelBudgetFormBtn")?.addEventListener("click", window.vaultetCloseBudgetForm);
document.getElementById("budgetFormCloseBtn")?.addEventListener("click", window.vaultetCloseBudgetForm);
document.getElementById("budgetKindToggle")?.addEventListener("click", e => {
  const b = e.target.closest("[data-bk]");
  if(!b) return;
  budgetFormKind = b.dataset.bk;
  budgetEditingId = null;
  const titleEl = document.getElementById("budgetFormTitle");
  if(titleEl) titleEl.textContent = "เพิ่มงบใหม่";
  const saveBtn = document.getElementById("saveBudgetBtn");
  if(saveBtn) saveBtn.textContent = "บันทึกงบ";
  renderBudgetCategorySelect([]);
  updateBudgetKindUI();
});
document.getElementById("budgetMonthInput")?.addEventListener("change", () => {
  setBudgetFormOpen(false);
  renderBudgetManager();
});
document.getElementById("saveBudgetBtn")?.addEventListener("click", () => {
  const kind = budgetFormKind;
  const month = document.getElementById("budgetMonthInput").value || monthKey(todayISO());
  const cats = getBudgetSelectedCats();
  const name = (document.getElementById("budgetNameInput").value || "").trim();
  const category = name || cats.join(" + ");
  const rawAmt = (document.getElementById("budgetAmountInput").value || "").trim();
  const amount = rawAmt === "" ? NaN : Number(rawAmt);
  if(!/^\d{4}-\d{2}$/.test(month)){ showToast("เลือกเดือนให้ถูกต้อง"); return; }
  if(!cats.length){ showToast(kind === "saving" ? "เลือกหมวดออมอย่างน้อย 1 หมวด" : "เลือกหมวดรายจ่ายอย่างน้อย 1 หมวด"); return; }
  const clash = budgets.find(x => x.enabled !== false && x.month === month && x.id !== budgetEditingId && (x.kind || "expense") === kind && x.categories.some(c => cats.includes(c)) && (budgetEditingId || budgetKey(x) !== bKey(month, cats, kind)));
  if(clash){ showToast(`หมวดซ้ำกับงบ "${clash.category}" แล้ว`); return; }
  if(!isFinite(amount) || amount < 0){ showToast("กรอกจำนวนเงินให้ถูกต้อง"); return; }
  const now = new Date().toISOString(), amt = Math.round(amount * 100) / 100;
  if(budgetEditingId){
    const b = budgets.find(x => x.id === budgetEditingId);
    if(b){ b.month = month; b.kind = kind; b.category = category; b.categories = cats; b.name = name; b.amount = amt; b.updatedAt = now; b.enabled = true; }
  }else{
    const existing = budgets.find(x => x.enabled !== false && budgetKey(x) === bKey(month, cats, kind));
    if(existing){ existing.amount = amt; existing.name = name; existing.category = category; existing.updatedAt = now; }
    else budgets.push({ id: makeId(), kind, category, categories: cats, name, amount: amt, period: "monthly", month, enabled: true, createdAt: now, updatedAt: now });
  }
  saveBudgets();
  setBudgetFormOpen(false);
  renderBudgetManager();
  render();
  showToast("บันทึกแล้ว");
});

document.getElementById("budgetCategoryInput")?.addEventListener("change", updateBudgetRecurringHint);
document.getElementById("budgetAmountInput")?.addEventListener("input", updateBudgetRecurringHint);
document.getElementById("budgetRecurringHint")?.addEventListener("click", e => {
  const btn = e.target.closest(".v-bm-rec-hint-fill");
  if(!btn) return;
  const inp = document.getElementById("budgetAmountInput");
  if(inp){ inp.value = btn.dataset.fillAmt || ""; inp.focus(); }
  updateBudgetRecurringHint();
});

registerViewRenderer("home", renderBudgetDashboard);
