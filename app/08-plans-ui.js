// Vaultet — app/08-plans-ui.js : รายการที่ต้องจ่าย/ค่าใช้จ่ายประจำ (หน้าต่าง), เงินสำรองฉุกเฉิน, งบประมาณ (หน้าจอ)
// (แยกจาก app.js เดิม — โหลดเรียงตามเลขไฟล์ ทุกไฟล์ใช้ตัวแปร/ฟังก์ชันร่วมกันแบบ global)
// ----- Helpers: recurring/upcoming sheets (ds136) -----
const UPCOMING_FILTER_OPTS = [
  { v: "30d", t: "30 วัน", l: "ยอดใน 30 วัน" },
  { v: "7d", t: "7 วัน", l: "ยอดใน 7 วัน" },
  { v: "thisMonth", t: "เดือนนี้", l: "ยอดเดือนนี้" },
  { v: "nextMonth", t: "เดือนหน้า", l: "ยอดเดือนหน้า" },
  { v: "all", t: "ทั้งหมด", l: "ยอดที่กำลังจะถึง" }
];
const FALLBACK_REC_ICON = '<path d="M17 2l4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>';
function recurringDateLabel(iso){
  if(typeof window.vaultetDateLabel === "function"){
    const lbl = window.vaultetDateLabel(iso);
    if(lbl) return lbl;
  }
  return isValidISODate(iso) ? dayLabel(iso) : (iso || "-");
}
function recurringCatSvg(cat){
  const path = typeof window.vaultetCatIcon === "function" ? window.vaultetCatIcon(cat || "", "expense") : FALLBACK_REC_ICON;
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${path || FALLBACK_REC_ICON}</svg>`;
}
function recurringBudgetRowHtml(r){
  const on = !!r.includeInBudget, off = r.status !== "active", cat = r.category || "ไม่ระบุหมวด";
  const manualCov = !off && on && typeof isCategoryManualBudgeted === "function" && isCategoryManualBudgeted(cat);
  const sub = off ? "หยุดใช้งานอยู่" : manualCov ? `หมวด ${cat} · ใช้งบที่ตั้งเองอยู่` : `หมวด ${cat}`;
  return `<label class="v-rec-bgt-row${off ? " is-off" : ""}"><span class="v-rec-bgt-txt"><span class="v-rec-bgt-lbl">เข้างบอัตโนมัติ</span><span class="v-rec-bgt-sub">${escapeHtml(sub)}</span></span><input type="checkbox" class="v-switch v-rec-sw rec-auto-budget-sw" data-id="${escapeHtml(r.id)}" role="switch" aria-label="เข้างบอัตโนมัติ ${escapeHtml(r.name)}"${on ? " checked" : ""}${off ? " disabled" : ""} /></label>`;
}
function bindRecurringBudgetSwitches(container, rerenderFn){
  if(!container) return;
  container.querySelectorAll(".rec-auto-budget-sw").forEach(sw => {
    sw.addEventListener("change", () => {
      const r = recurringExpenses.find(x => x.id === sw.dataset.id);
      if(!r) return;
      r.includeInBudget = !!sw.checked;
      saveRecurring();
      const body = container.closest(".v-rec-body"), top = body ? body.scrollTop : 0;
      rerenderFn();
      if(body) body.scrollTop = top;
      render();
      if(document.getElementById("budgetOverlay")?.classList.contains("open") && typeof renderBudgetManager === "function") renderBudgetManager();
      const manualCov = r.includeInBudget && typeof isCategoryManualBudgeted === "function" && isCategoryManualBudgeted(r.category);
      showToast(r.includeInBudget ? (manualCov ? `เปิดแล้ว · เดือนนี้ยึดงบหมวด ${r.category} ที่ตั้งเองไว้ก่อน` : `เปิดเข้างบอัตโนมัติแล้ว (หมวด ${r.category})`) : "ปิดเข้างบอัตโนมัติแล้ว");
    });
  });
}

// ----- Upcoming overlay: filter chips, compact summary, modern bill cards, mark paid / skip -----
function renderUpcomingOverlay(){
  const sel = document.getElementById("upcomingFilterSelect");
  if(sel) sel.value = upcomingFilter;
  const chipBox = document.getElementById("upcomingFilterChips");
  if(chipBox){
    chipBox.innerHTML = UPCOMING_FILTER_OPTS.map(o =>
      `<button type="button" class="v-rec-chip${o.v === upcomingFilter ? " is-on" : ""}" data-uf="${o.v}" aria-pressed="${o.v === upcomingFilter ? "true" : "false"}">${o.t}</button>`
    ).join("");
    chipBox.querySelectorAll(".v-rec-chip").forEach(btn => {
      btn.addEventListener("click", () => {
        upcomingFilter = btn.dataset.uf;
        renderUpcomingOverlay();
      });
    });
  }
  const summary = getUpcomingSummary();
  const items = getUpcomingOccurrences(upcomingFilter);
  const shownTotal = items.reduce((s, o) => s + toCents(o.r.amount), 0) / 100;
  const filterMeta = UPCOMING_FILTER_OPTS.find(o => o.v === upcomingFilter) || UPCOMING_FILTER_OPTS[0];
  document.getElementById("upcomingStatsGrid").innerHTML = `
    <div class="v-rec-sum">
      <div class="v-rec-sum-main">
        <div class="v-rec-sum-lbl">${filterMeta.l}</div>
        <div class="v-rec-sum-val">฿${fmt(shownTotal)}</div>
        <div class="v-rec-sum-sub">${items.length ? `${items.length} รายการ` : "ไม่มีรายการในช่วงนี้"}</div>
      </div>
      <div class="v-rec-sum-side">
        <div class="v-rec-sum-lbl">ประมาณต่อเดือน</div>
        <div class="v-rec-sum-mini">฿${fmt(computeMonthlyRecurringCost())}</div>
        ${summary.overdue > 0 ? `<span class="v-rec-pill is-over">ค้างจ่าย ฿${fmt(summary.overdue)}</span>` : ""}
      </div>
    </div>
  `;
  const listEl = document.getElementById("upcomingFullList");
  if(!items.length){
    listEl.innerHTML = `<div class="empty-state">ไม่มีรายการที่กำลังจะถึงในช่วงนี้</div>`;
    return;
  }
  listEl.innerHTML = items.map(({r, status, days}) => {
    const dayText = status==="overdue" ? `เลยกำหนด ${Math.abs(days)} วัน` : status==="dueToday" ? "วันนี้" : `อีก ${days} วัน`;
    const pillCls = status==="overdue" ? "is-over" : status==="dueToday" ? "is-today" : (days <= 7 ? "is-soon" : "is-muted");
    const icCls = status==="overdue" ? " is-over" : status==="dueToday" ? " is-today" : "";
    const accName = accounts.find(a => a.id===r.accountId)?.name || "บัญชีที่ถูกลบ";
    const metaTail = [frequencyLabel(r.frequency), accounts.length > 1 ? escapeHtml(accName) : ""].filter(Boolean).map(t => `<span class="v-rec-nw">${t}</span>`).join(" · ");
    const link = getReservedLinkInfo(r);
    const reservedLine = !link ? "" : link.shortfall <= 0
      ? `<div class="v-rec-resv is-ok">กันไว้แล้ว ฿${fmt(link.reservedAmount)} · ครบแล้ว</div>`
      : `<div class="v-rec-resv is-warn">กันไว้แล้ว ฿${fmt(link.reservedAmount)} · ยังขาด ฿${fmt(link.shortfall)}</div>`;
    return `<div class="v-rec-card">
      <div class="v-rec-top">
        <span class="v-rec-ic${icCls}" aria-hidden="true">${recurringCatSvg(r.category)}</span>
        <div class="v-rec-info">
          <div class="v-rec-name-row">
            <span class="v-rec-name">${escapeHtml(r.name)}</span>
            <span class="v-rec-pill ${pillCls}">${dayText}</span>
          </div>
          <div class="v-rec-meta">ครบกำหนด <span class="v-rec-date">${escapeHtml(recurringDateLabel(r.nextDueDate))}</span>${metaTail ? ` · ${metaTail}` : ""}</div>
          ${reservedLine}
        </div>
        <span class="v-rec-amt${status==="overdue" ? " is-over" : ""}">฿${fmt(r.amount)}</span>
      </div>
      ${recurringBudgetRowHtml(r)}
      <div class="v-rec-acts">
        <div class="v-rec-acts-l">
          <button type="button" class="v-rec-pay mark-paid-btn" data-id="${r.id}">จ่ายแล้ว</button>
        </div>
        <div class="v-rec-acts-r">
          <button type="button" class="v-rec-ghost skip-recurring-btn" data-id="${r.id}">ข้ามรอบนี้</button>
        </div>
      </div>
    </div>`;
  }).join("");
  bindRecurringBudgetSwitches(listEl, renderUpcomingOverlay);
  listEl.querySelectorAll(".mark-paid-btn").forEach(btn => {
    btn.addEventListener("click", () => openMarkPaid(btn.dataset.id));
  });
  listEl.querySelectorAll(".skip-recurring-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      const r = recurringExpenses.find(x => x.id === btn.dataset.id);
      if(!r) return;
      if(!(await vaultetAsk("ข้ามรอบนี้", `ข้ามรอบนี้ของ "${r.name}" ใช่ไหม? จะไม่สร้างรายจ่าย และเลื่อนไปกำหนดครั้งถัดไป`, false))) return;
      if(!isValidISODate(r.startDate)) r.startDate = r.nextDueDate;
      r.nextDueDate = computeNextDueDate(r.nextDueDate, r.frequency, r.startDate);
      saveRecurring();
      renderUpcomingOverlay();
      renderUpcomingWidget();
      render();
      showToast("ข้ามรอบนี้แล้ว");
    });
  });
}
document.getElementById("upcomingFilterSelect").addEventListener("change", (e) => {
  upcomingFilter = e.target.value;
  renderUpcomingOverlay();
});
// เปิดรายการทั้งหมด: แตะที่การ์ด #upcomingCard (ผูกใน app/09-nav-home.js)
// ปิดแผ่นแบบเลื่อนลงนุ่ม ๆ (ถ้าเครื่องตั้งลดการเคลื่อนไหวก็ปิดทันที)
function closeUpcomingSheet(){ document.getElementById("upcomingOverlay").classList.remove("open"); } // เลื่อนลงนุ่มด้วย CSS กลาง (.overlay)
document.getElementById("closeUpcomingBtn").addEventListener("click", closeUpcomingSheet);
document.getElementById("upcomingOverlay").addEventListener("click", closeUpcomingSheet);

// ----- Recurring management overlay (add / mark paid / edit / pause / resume / cancel / delete) -----
function renderRecurringManageList(){
  document.getElementById("monthlyRecurringNum").textContent = "฿" + fmt(computeMonthlyRecurringCost());
  const subEl = document.getElementById("recurringActiveSub");
  if(subEl){
    const activeN = recurringExpenses.filter(r => r.status === "active").length;
    const pausedN = recurringExpenses.filter(r => r.status === "paused").length;
    const cancelledN = recurringExpenses.filter(r => r.status === "cancelled").length;
    const parts = [];
    if(activeN) parts.push(`${activeN} รายการใช้งานอยู่`);
    if(pausedN) parts.push(`พัก ${pausedN}`);
    if(cancelledN) parts.push(`ยกเลิก ${cancelledN}`);
    subEl.textContent = parts.length ? parts.join(" · ") : "ยังไม่มีรายการ";
  }
  const el = document.getElementById("recurringManageList");
  if(!recurringExpenses.length){
    el.innerHTML = `<div class="empty-state">ยังไม่มีค่าใช้จ่ายประจำ</div>`;
    return;
  }
  const rank = { active: 0, paused: 1, cancelled: 2 };
  const sorted = [...recurringExpenses].sort((a,b) => (rank[a.status] ?? 3) - (rank[b.status] ?? 3) || a.nextDueDate.localeCompare(b.nextDueDate));
  el.innerHTML = sorted.map(r => {
    const accName = accounts.find(a => a.id===r.accountId)?.name || "บัญชีที่ถูกลบ";
    const ended = r.status === "active" && r.endDate && isValidISODate(r.endDate) && isValidISODate(r.nextDueDate) && r.nextDueDate > r.endDate;
    const displayStatus = ended ? "ended" : (r.status === "active" ? getDueStatus(r) : r.status);
    const off = r.status !== "active" || ended;
    const pillCls = displayStatus==="overdue" ? "is-over" : displayStatus==="dueToday" ? "is-today" : off ? "is-muted" : "is-soon";
    const icCls = displayStatus==="overdue" ? " is-over" : displayStatus==="dueToday" ? " is-today" : off ? " is-off" : "";
    const metaTail = [frequencyLabel(r.frequency), accounts.length > 1 ? escapeHtml(accName) : ""].filter(Boolean).map(t => `<span class="v-rec-nw">${t}</span>`).join(" · ");
    return `<div class="v-rec-card${off ? " is-off" : ""}">
      <div class="v-rec-top">
        <span class="v-rec-ic${icCls}" aria-hidden="true">${recurringCatSvg(r.category)}</span>
        <div class="v-rec-info">
          <div class="v-rec-name-row">
            <span class="v-rec-name">${escapeHtml(r.name)}</span>
            <span class="v-rec-pill ${pillCls}">${ended ? "สิ้นสุดแล้ว" : statusLabel(displayStatus)}</span>
          </div>
          <div class="v-rec-meta">ครบกำหนด <span class="v-rec-date">${escapeHtml(recurringDateLabel(r.nextDueDate))}</span>${metaTail ? ` · ${metaTail}` : ""}</div>
        </div>
        <span class="v-rec-amt${displayStatus==="overdue" ? " is-over" : ""}">฿${fmt(r.amount)}</span>
      </div>
      ${recurringBudgetRowHtml(r)}
      <div class="v-rec-acts">
        <div class="v-rec-acts-l">
          ${r.status==="active" && !ended
            ? `<button type="button" class="v-rec-pay mark-paid-btn" data-id="${r.id}">จ่ายแล้ว</button>`
            : `<span class="v-rec-state-note">${ended ? "สิ้นสุดแล้ว" : statusLabel(r.status)}</span>`}
        </div>
        <div class="v-rec-acts-r">
          <button type="button" class="icon-btn edit-recurring-btn" data-id="${r.id}" aria-label="แก้ไข" title="แก้ไข">${ICON_EDIT}</button>
          ${r.status==="active" ? `<button type="button" class="icon-btn pause-recurring-btn" data-id="${r.id}" aria-label="หยุดชั่วคราว" title="หยุดชั่วคราว">${ICON_PAUSE}</button>` : `<button type="button" class="icon-btn resume-recurring-btn" data-id="${r.id}" aria-label="เปิดใช้งาน" title="เปิดใช้งาน">${ICON_PLAY}</button>`}
          ${r.status!=="cancelled" ? `<button type="button" class="icon-btn cancel-recurring-btn" data-id="${r.id}" aria-label="ยกเลิก" title="ยกเลิกรายการนี้">${ICON_BAN}</button>` : ""}
          <button type="button" class="icon-btn delete-recurring-btn" data-id="${r.id}" aria-label="ลบ" title="ลบ">${ICON_TRASH}</button>
        </div>
      </div>
    </div>`;
  }).join("");
  bindRecurringBudgetSwitches(el, renderRecurringManageList);

  el.querySelectorAll(".mark-paid-btn").forEach(btn => {
    btn.addEventListener("click", () => openMarkPaid(btn.dataset.id));
  });
  el.querySelectorAll(".edit-recurring-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      const r = recurringExpenses.find(x => x.id === btn.dataset.id);
      if(!r) return;
      const v = await askRecurringForm(r);
      if(!v) return;
      const dueChanged = v.next !== r.nextDueDate;
      r.name = v.name; r.amount = v.amt; r.category = v.cat || r.category; r.accountId = v.acc || r.accountId;
      r.frequency = v.freq; r.nextDueDate = v.next; if(dueChanged || !isValidISODate(r.startDate)) r.startDate = v.next; r.endDate = v.end || "";
      r.note = v.note || ""; if(reservedItems.length) r.reservedItemId = v.link || "";
      r.includeInBudget = v.autoBudget === "1";
      saveRecurring();
      renderRecurringManageList();
      renderUpcomingWidget();
      render();
      showToast("บันทึกการแก้ไขแล้ว");
    });
  });
  el.querySelectorAll(".pause-recurring-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const r = recurringExpenses.find(x => x.id === btn.dataset.id);
      if(!r) return;
      r.status = "paused"; saveRecurring(); renderRecurringManageList(); renderUpcomingWidget(); render();
      showToast("หยุดชั่วคราวแล้ว");
    });
  });
  el.querySelectorAll(".resume-recurring-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const r = recurringExpenses.find(x => x.id === btn.dataset.id);
      if(!r) return;
      r.status = "active"; saveRecurring(); renderRecurringManageList(); renderUpcomingWidget(); render();
      showToast("เปิดใช้งานแล้ว");
    });
  });
  el.querySelectorAll(".cancel-recurring-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      if(!(await vaultetAsk("ยกเลิกค่าใช้จ่าย", "ยกเลิกค่าใช้จ่ายประจำนี้ใช่ไหม? จะไม่แสดงใน Upcoming อีก แต่ประวัติการจ่ายเดิมจะยังอยู่เหมือนเดิม", true))) return;
      const r = recurringExpenses.find(x => x.id === btn.dataset.id);
      if(!r) return;
      r.status = "cancelled"; saveRecurring(); renderRecurringManageList(); renderUpcomingWidget(); render();
    });
  });
  el.querySelectorAll(".delete-recurring-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      if(!(await vaultetAsk("ลบ", "ลบค่าใช้จ่ายประจำนี้ใช่ไหม? รายการที่เคยบันทึกว่าจ่ายไปแล้วจะไม่ถูกลบ", true))) return;
      recurringExpenses = recurringExpenses.filter(x => x.id !== btn.dataset.id);
      saveRecurring(); renderRecurringManageList(); renderUpcomingWidget(); render();
    });
  });
}
document.getElementById("manageRecurringBtn")?.addEventListener("click", () => {
  renderRecurringManageList();
  document.getElementById("recurringOverlay").classList.add("open");
});
document.getElementById("openRecurringFromUpcomingBtn").addEventListener("click", () => {
  document.getElementById("upcomingOverlay").classList.remove("open");
  renderRecurringManageList();
  document.getElementById("recurringOverlay").classList.add("open");
});
document.getElementById("closeRecurringBtn").addEventListener("click", () => {
  document.getElementById("recurringOverlay").classList.remove("open");
});
document.getElementById("recurringOverlay").addEventListener("click", () => {
  document.getElementById("recurringOverlay").classList.remove("open");
});
document.getElementById("addRecurringBtn").addEventListener("click", async () => {
  if(!accounts.length){ showToast("ยังไม่มีบัญชีเลย เพิ่มบัญชีก่อน"); return; }
  if(!(CATS_BY_TYPE.expense || []).length){ showToast("ยังไม่มีหมวดรายจ่ายเลย เพิ่มหมวดก่อน"); return; }
  const v = await askRecurringForm(null);
  if(!v) return;
  recurringExpenses.push({
    id: makeId(), name: v.name, amount: v.amt, category: v.cat, accountId: v.acc || accounts[0].id,
    frequency: v.freq, nextDueDate: v.next, startDate: v.next, endDate: "",
    note: v.note || "", status: "active", reservedItemId: v.link || "", lastPaidDate: "",
    includeInBudget: v.autoBudget === "1"
  });
  saveRecurring();
  renderRecurringManageList();
  renderUpcomingWidget();
  render();
  showToast("เพิ่มค่าใช้จ่ายประจำแล้ว");
});

// ----- Forecast overlay: read-only cash flow projection (Phase 5) -----

// ----- Mark as Paid: สร้าง Expense Transaction จริงเมื่อกดยืนยันเท่านั้น -----
function openMarkPaid(id){
  const r = recurringExpenses.find(x => x.id === id);
  if(!r) return;
  markPaidRecurringId = id;
  document.getElementById("markPaidTitle").textContent = `บันทึกว่าจ่ายแล้ว — ${r.name}`;
  document.getElementById("markPaidAmount").value = r.amount;
  const cats = CATS_BY_TYPE.expense.length ? CATS_BY_TYPE.expense : [r.category];
  const catEl = document.getElementById("markPaidCategory");
  catEl.innerHTML = cats.map(c =>
    `<option value="${escapeHtml(c)}" ${c===r.category ? "selected" : ""}>${escapeHtml(c)}</option>`
  ).join("");
  catEl.value = cats.includes(r.category) ? r.category : cats[0];
  catEl.__vSync?.();
  const accEl = document.getElementById("markPaidAccount");
  accEl.innerHTML = accounts.map(a =>
    `<option value="${a.id}" ${a.id===r.accountId ? "selected" : ""}>${escapeHtml(a.name)}</option>`
  ).join("");
  if(accounts.some(a => a.id === r.accountId)) accEl.value = r.accountId;
  accEl.__vSync?.();
  const dateEl = document.getElementById("markPaidDate");
  dateEl.value = todayISO();
  dateEl.__vSync?.();
  document.getElementById("markPaidNote").value = r.note || "";
  document.getElementById("upcomingOverlay").classList.remove("open");
  document.getElementById("recurringOverlay").classList.remove("open");
  document.getElementById("markPaidOverlay").classList.add("open");
}
document.getElementById("closeMarkPaidBtn").addEventListener("click", () => {
  document.getElementById("markPaidOverlay").classList.remove("open");
  markPaidRecurringId = null;
});
document.getElementById("markPaidOverlay").addEventListener("click", () => {
  document.getElementById("markPaidOverlay").classList.remove("open");
  markPaidRecurringId = null;
});
document.getElementById("markPaidSubmitBtn").addEventListener("click", () => {
  const r = recurringExpenses.find(x => x.id === markPaidRecurringId);
  if(!r){ showToast("ไม่พบรายการ"); return; }
  const amt = parseFloat(document.getElementById("markPaidAmount").value);
  if(!amt || amt<=0){ showToast("กรอกจำนวนเงินให้ถูกต้อง"); return; }
  const category = document.getElementById("markPaidCategory").value || r.category;
  const accountId = document.getElementById("markPaidAccount").value || r.accountId;
  const date = document.getElementById("markPaidDate").value || todayISO();
  if(!isValidISODate(date)){ showToast("วันที่ไม่ถูกต้อง"); return; }
  const note = document.getElementById("markPaidNote").value.trim();
  // สร้าง Expense Transaction จริง — ใช้ยอดที่จ่ายจริง (อาจต่างจากยอดประมาณการของ recurring)
  entries.unshift({ id: makeId(), type: "expense", amount: amt, category, accountId, date, note, recurringId: r.id });
  saveEntries();
  r.lastPaidDate = date;
  if(!isValidISODate(r.startDate)) r.startDate = r.nextDueDate;
  r.nextDueDate = computeNextDueDate(r.nextDueDate, r.frequency, r.startDate); // เลื่อนไปครั้งถัดไป ไม่สร้างซ้ำ
  saveRecurring();
  document.getElementById("markPaidOverlay").classList.remove("open");
  markPaidRecurringId = null;
  render();
  showToast("บันทึกว่าจ่ายแล้ว");
});

// ===== Round 2: Emergency Fund UI =====
function emergencyStatusMeta(status){ return {CRITICAL:{label:"ยังไม่ถึงครึ่งเป้าหมาย",cls:"critical"},WATCH:{label:"กำลังสร้างเงินสำรอง",cls:"watch"},HEALTHY:{label:"ถึงเป้าหมายแล้ว",cls:"healthy"}}[status] || {label:"กำลังประเมิน",cls:"watch"}; }
function renderEmergencyCategories(){
  const el=document.getElementById("emergencyEssentialCategories"); if(!el)return;
  const cats=CATS_BY_TYPE.expense||[]; const chosen=new Set(emergencyFundConfig.essentialCategories||[]);
  el.innerHTML=cats.map(c=>`<label class="v-check"><input type="checkbox" value="${escapeHtml(c)}" ${chosen.has(c)?"checked":""}><span>${escapeHtml(c)}</span></label>`).join("");
}
function syncEmergencySeg(){
  const v = document.getElementById("emergencyMonthsInput")?.value || "3";
  document.querySelectorAll("#emergencyMonthsSeg [data-em]").forEach(b => {
    const on = b.dataset.em === v;
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", on ? "true" : "false");
  });
}
function renderEmergencyPreview(){
  const sel = document.getElementById("emergencyMonthsInput")?.value || "3";
  const rawM = sel === "custom" ? Number(document.getElementById("emergencyCustomMonthsInput")?.value) : Number(sel);
  const previewMonths = isFinite(rawM) && rawM >= 1 && rawM <= 24 ? Math.round(rawM) : (Number(emergencyFundConfig.targetMonths) || 3);
  const checkedCats = [...document.querySelectorAll("#emergencyEssentialCategories input:checked")].map(x => x.value);
  const prevCfg = emergencyFundConfig;
  let e;
  try{
    emergencyFundConfig = normalizeEmergencyConfig({
      targetMonths: previewMonths,
      essentialCategories: checkedCats.length ? checkedCats : (prevCfg.essentialCategories || [])
    });
    e = computeEmergencyFund();
  } finally {
    emergencyFundConfig = prevCfg;
  }
  const avg = document.getElementById("emergencyEssentialAvg"), target = document.getElementById("emergencyRecommendedTarget"), sub = document.getElementById("emergencyTargetSub");
  if(avg) avg.textContent = "฿" + fmt(e.monthlyEssentialExpense);
  if(target) target.textContent = "฿" + fmt(e.recommendedEmergencyFund);
  if(sub) sub.textContent = checkedCats.length ? `เป้าหมาย ${fmt(previewMonths)} เดือน` : "เลือกอย่างน้อย 1 หมวด";
}
function openEmergencyManager(){
  const months=Number(emergencyFundConfig.targetMonths)||3; const preset=[3,6].includes(months)?String(months):"custom";
  document.getElementById("emergencyMonthsInput").value=preset;
  document.getElementById("emergencyCustomMonthsWrap").style.display=preset==="custom"?"block":"none";
  document.getElementById("emergencyCustomMonthsInput").value=preset==="custom"?months:"";
  syncEmergencySeg();
  renderEmergencyCategories(); renderEmergencyPreview(); document.getElementById("emergencyOverlay").classList.add("open");
}
function renderEmergencyDashboard(){
  const card=document.getElementById("emergencyDashboardCard"); if(!card)return; const e=computeEmergencyFund();
  card.style.display="block";
  const meta=emergencyStatusMeta(e.status);
  document.getElementById("emergencyDashboardSplit").textContent=`แยกออมไว้ ฿${fmt(e.emergencySaved)} + เงินพร้อมใช้ ฿${fmt(e.cashAvailable)}`;
  document.getElementById("emergencyDashboardAmount").textContent="฿"+fmt(e.currentAvailableReserve);
  document.getElementById("emergencyDashboardTarget").textContent="฿"+fmt(e.recommendedEmergencyFund);
  document.getElementById("emergencyDashboardCoverage").textContent=e.monthlyEssentialExpense>0?fmt(e.reserveCoverageMonths)+" เดือน":"ยังประเมินไม่ได้";
  document.getElementById("emergencyDashboardSub").textContent=e.recommendedEmergencyFund>0?`เป้าหมาย ${fmt(e.targetMonths)} เดือน · ค่าใช้จ่ายจำเป็นเฉลี่ย ฿${fmt(e.monthlyEssentialExpense)}`:"ยังไม่มีข้อมูลค่าใช้จ่ายจำเป็นเพียงพอ";
  const fill=document.getElementById("emergencyDashboardFill"); fill.style.width=Math.min(100,Math.max(0,e.reserveProgressPercent))+"%"; fill.style.background=e.status==="CRITICAL"?"var(--v-out)":e.status==="WATCH"?"var(--v-xfer)":"var(--v-accent)";
  document.getElementById("emergencyDashboardStatus").innerHTML=`<span class="v-pill v-pill-${meta.cls==="critical"?"over":meta.cls==="watch"?"watch":"safe"}">${meta.label}${e.reserveShortfall>0?` · ขาด ฿${fmt(e.reserveShortfall)}`:""}</span>`;
}
document.getElementById("emergencyDashboardManageBtn")?.addEventListener("click",openEmergencyManager);
document.getElementById("closeEmergencyBtn")?.addEventListener("click",()=>document.getElementById("emergencyOverlay").classList.remove("open"));
document.getElementById("emergencyOverlay")?.addEventListener("click",()=>document.getElementById("emergencyOverlay").classList.remove("open"));
document.getElementById("emergencyMonthsSeg")?.addEventListener("click",e=>{
  const b=e.target.closest("[data-em]"); if(!b)return;
  const sel=document.getElementById("emergencyMonthsInput"); sel.value=b.dataset.em;
  document.getElementById("emergencyCustomMonthsWrap").style.display=b.dataset.em==="custom"?"block":"none";
  syncEmergencySeg(); renderEmergencyPreview();
});
document.getElementById("emergencyMonthsInput")?.addEventListener("change",e=>{ const custom=e.target.value==="custom"; document.getElementById("emergencyCustomMonthsWrap").style.display=custom?"block":"none"; syncEmergencySeg(); renderEmergencyPreview(); });
document.getElementById("emergencyCustomMonthsInput")?.addEventListener("input",renderEmergencyPreview);
document.getElementById("emergencyEssentialCategories")?.addEventListener("change",renderEmergencyPreview);
document.getElementById("saveEmergencyBtn")?.addEventListener("click",()=>{
  const sel=document.getElementById("emergencyMonthsInput").value; let months=sel==="custom"?Number(document.getElementById("emergencyCustomMonthsInput").value):Number(sel);
  if(!isFinite(months)||months<1||months>24){showToast("จำนวนเดือนต้องอยู่ระหว่าง 1–24 เดือน");return;}
  const cats=[...document.querySelectorAll("#emergencyEssentialCategories input:checked")].map(x=>x.value);
  if(!cats.length){showToast("เลือกอย่างน้อย 1 หมวดค่าใช้จ่ายจำเป็น");return;}
  emergencyFundConfig=normalizeEmergencyConfig({targetMonths:months,essentialCategories:cats}); saveEmergencyFundConfig();
  document.getElementById("emergencyOverlay").classList.remove("open"); renderEmergencyDashboard(); render(); refreshProactiveCard(true); showToast("บันทึกเป้าหมายเงินสำรองแล้ว");
});

function getBrainBaseIncome(actualIncome){
  // ฐานรายได้ที่ใช้ประเมิน: 1) รายได้ประมาณการจากโปรไฟล์  2) ค่าเฉลี่ยรายรับ 3 เดือนย้อนหลัง  3) รายรับจริงเดือนนี้
  let est=null;
  try{ const p=(typeof loadAIProfile==='function')?loadAIProfile():null; if(p&&Number(p.monthlyIncomeEstimate)>0) est=Number(p.monthlyIncomeEstimate); }catch(e){}
  if(est==null){ try{ const raw=JSON.parse(localStorage.getItem('vaultet_user_profile_v1')||'null'); if(raw&&Number(raw.monthlyIncomeEstimate)>0) est=Number(raw.monthlyIncomeEstimate); }catch(e){} }
  if(est!=null) return {value:est,source:'profile'};
  let bl=null; try{ bl=getIncomeBaseline(); }catch(e){}
  if(bl&&bl.months>0&&bl.avg>0) return {value:bl.avg,source:'baseline'};
  return {value:Number(actualIncome)||0,source:'actual'};
}
window.getBrainBaseIncome=getBrainBaseIncome;
registerViewRenderer("plan", renderEmergencyDashboard);
