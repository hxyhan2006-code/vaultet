// Vaultet — app/05-render-form.js : วาดหน้าหลัก (render) และฟอร์มเพิ่ม/แก้รายการ
// (แยกจาก app.js เดิม — โหลดเรียงตามเลขไฟล์ ทุกไฟล์ใช้ตัวแปร/ฟังก์ชันร่วมกันแบบ global)
// ตัวจัดการการวาดหน้าจอแยกตามแท็บ — วาดเฉพาะแท็บที่เปิดอยู่ ลดงานซ้ำและเลิกห่อ render() ซ้อนกัน
const _vaultetViewRenderers = { home: [], list: [], plan: [], analysis: [], game: [], always: [] };
const _vaultetViewDirty = { home: true, list: true, plan: true, analysis: true, game: true };
let _vaultetActiveView = "home";
let _vaultetRenderBooted = false;

function getActiveVaultetView(){ return _vaultetActiveView; }
function runVaultetView(viewId){
  const list = _vaultetViewRenderers[viewId];
  if(!list) return;
  for(const fn of list){
    try{ fn(); }catch(e){ console.error(e); }
  }
}
function markVaultetViewDirty(viewId){
  if(viewId && viewId in _vaultetViewDirty){ _vaultetViewDirty[viewId] = true; return; }
  Object.keys(_vaultetViewDirty).forEach(k => { _vaultetViewDirty[k] = true; });
}
function flushVaultetView(viewId){
  if(viewId) _vaultetActiveView = viewId;
  if(!(_vaultetActiveView in _vaultetViewDirty) || !_vaultetViewDirty[_vaultetActiveView]) return;
  _vaultetViewDirty[_vaultetActiveView] = false;
  runVaultetView(_vaultetActiveView);
}
function notifyVaultetViewChanged(viewId){
  markVaultetViewDirty(viewId);
  if(_vaultetRenderBooted && _vaultetActiveView === viewId) flushVaultetView(viewId);
}
function registerViewRenderer(viewId, fn){
  if(!_vaultetViewRenderers[viewId]) _vaultetViewRenderers[viewId] = [];
  _vaultetViewRenderers[viewId].push(fn);
  if(viewId in _vaultetViewDirty){
    if(_vaultetRenderBooted && _vaultetActiveView === viewId){
      try{ fn(); }catch(e){ console.error(e); }
    }else{
      _vaultetViewDirty[viewId] = true;
    }
  }
}

function renderListSection(){
  document.getElementById("typeFilter").value = typeFilter;
  const q = searchQuery.trim().toLowerCase();
  const matchQ = e => !q || (e.category || "").toLowerCase().includes(q) || (e.note || "").toLowerCase().includes(q);
  const monthRows = [...getMonthEntries()]
    .filter(e => typeFilter==="all" || e.type===typeFilter)
    .filter(matchQ)
    .concat(typeFilter==="all" ? loanListRows(q, false) : [])
    .sort((a,b) => b.date.localeCompare(a.date));
  const allRows = q
    ? entries.filter(e => (typeFilter==="all" || e.type===typeFilter) && matchQ(e))
        .concat(typeFilter==="all" ? loanListRows(q, true) : [])
        .sort((a,b) => b.date.localeCompare(a.date))
    : monthRows;
  const rows = (q && searchAllMonths) ? allRows : monthRows;
  document.getElementById("countLabel").textContent = rows.length + " รายการ" + (q && searchAllMonths ? " (ทุกเดือน)" : "");
  const ss = document.getElementById("searchSummary"), sumG = {};
  rows.forEach(e => { if(e.type==="transfer"||e.type==="loan") return; const g = sumG[e.type] = sumG[e.type] || {n:0,c:0}; g.n++; g.c += toCents(e.amount); });
  const sumNames = {income:"รายรับ", expense:"รายจ่าย", saving:"ออม"};
  if(q){
    const toggleLbl = searchAllMonths ? "ดูเฉพาะเดือนนี้" : (allRows.length > monthRows.length ? `ดูทุกเดือน (${allRows.length})` : "ดูทุกเดือน");
    const bodyLines = Object.keys(sumG).length
      ? Object.keys(sumG).map(k => `${sumNames[k]} <b>${sumG[k].n}</b> ครั้ง · <b class="mono">฿${fmt(sumG[k].c/100)}</b>`).join("<br>")
      : (rows.length ? `พบ <b>${rows.length}</b> รายการ` : (searchAllMonths ? "ไม่พบรายการในทุกเดือน" : (allRows.length ? `ไม่พบในเดือนนี้ · พบในเดือนอื่น ${allRows.length} รายการ` : "ไม่พบรายการในเดือนนี้หรือเดือนอื่น")));
    ss.innerHTML = "สรุป “" + escapeHtml(searchQuery.trim()) + "” " + (searchAllMonths ? "ทุกเดือน" : "เดือนนี้") + ` · <button type="button" id="sumToggle" style="background:none;border:none;color:var(--saving);font:inherit;padding:0;cursor:pointer">${toggleLbl}</button><br>` + bodyLines;
    ss.style.display = "block";
  }else ss.style.display = "none";
  ss.onclick = ev => { if(ev.target.id === "sumToggle"){ searchAllMonths = !searchAllMonths; txVisibleLimit = 20; renderListOnly(); } };
  const listContainer = document.getElementById("listContainer");
  if(rows.length===0){
    if(q && !searchAllMonths && allRows.length){
      listContainer.innerHTML = `<div class="empty-state">ไม่พบในเดือนนี้ · <button type="button" id="emptyAllMonthsBtn" style="background:none;border:none;color:var(--saving);font:inherit;padding:0;cursor:pointer">ดูทุกเดือน (${allRows.length} รายการ)</button></div>`;
      listContainer.querySelector("#emptyAllMonthsBtn")?.addEventListener("click", () => { searchAllMonths = true; txVisibleLimit = 20; renderListOnly(); });
    }else if(q){
      listContainer.innerHTML = `<div class="empty-state">${searchAllMonths ? "ไม่พบรายการที่ค้นหาในทุกเดือน" : "ไม่พบรายการที่ค้นหา"}</div>`;
    }else{
      listContainer.innerHTML = `<div class="empty-state">ยังไม่มีรายการในเดือนนี้ — กดปุ่ม + เพื่อเริ่มจด</div>`;
    }
  }else{
    listContainer.innerHTML = txListHtml(rows.slice(0, txVisibleLimit)) + (rows.length > txVisibleLimit
      ? `<button type="button" class="v-more-btn" id="loadMoreTxBtn">ดูเพิ่มเติม (เหลืออีก ${rows.length - txVisibleLimit} รายการ)</button>`
      : "");
    const loadMoreTxBtn = document.getElementById("loadMoreTxBtn");
    if(loadMoreTxBtn){
      loadMoreTxBtn.addEventListener("click", () => {
        txVisibleLimit += 20;
        renderListOnly();
      });
    }
    bindTxRows(listContainer);
  }
}
function renderListOnly(){
  _vaultetViewDirty.list = false;
  runVaultetView("list");
}
registerViewRenderer("list", renderListSection);

function render(){
  _vaultetRenderBooted = true;
  refreshBackupBanner();
  renderAccountsSummary._fromRender = true;
  try{ renderAccountsSummary(); }finally{ renderAccountsSummary._fromRender = false; }
  const months = getMonths();
  const monthSelect = document.getElementById("monthSelect");
  monthSelect.innerHTML = months.map(m => `<option value="${m}" ${m===selectedMonth?"selected":""}>${monthLabel(m)}</option>`).join("");
  monthSelect.dispatchEvent(new Event("vaultet-month-sync"));

  const totals = getTotals();
  const nm = new Date(Number(selectedMonth.slice(0,4)), Number(selectedMonth.slice(5,7)), 1);
  const nextMonthStart = `${nm.getFullYear()}-${String(nm.getMonth()+1).padStart(2,"0")}-01`;
  // เดือนก่อนเริ่มใช้งานจริง (ก่อนรายการแรก) ไม่ต้องโชว์ยอดเริ่มต้นบัญชี
  const firstDate = [...entries.map(e => e.date), ...loans.map(l => l.date)].filter(Boolean).sort()[0];
  const beforeStart = !firstDate || nextMonthStart <= firstDate;
  const heroBal = beforeStart ? 0 : getTotalMoneyAllAccounts(nextMonthStart); // เงินจริง ณ สิ้นเดือนที่เลือก (รวมเงินให้ยืมที่ออกไปด้วย)
  const loanOut = loans.filter(l => l.date && monthKey(l.date) === selectedMonth).reduce((a,l) => a + toCents(l.amount), 0) / 100;
  // เดือนปัจจุบันที่มีเงินกันไว้: เลขใหญ่ = ใช้ได้จริง (ในบัญชี − กันไว้) เงินกันไว้เป็นยอด ณ ตอนนี้ จึงไม่หักย้อนหลังในเดือนเก่า
  const reservedNow = getTotalReserved(), showAvail = !beforeStart && reservedNow > 0 && selectedMonth === monthKey(todayISO());
  const heroNum = showAvail ? (toCents(heroBal) - toCents(reservedNow)) / 100 : heroBal;
  document.getElementById("heroLabel").textContent = showAvail ? "ใช้ได้จริง" : "คงเหลือเดือนนี้";
  document.getElementById("balanceNum").textContent = (heroNum<0?"-":"") + "฿" + fmt(Math.abs(heroNum));
  document.getElementById("balanceNum").style.color = heroNum<0 ? "var(--expense)" : "var(--ink)";
  // เงินคืนจากการยืม/ถอนเงินออม = เงินเดิมของเรา ไม่นับเป็น "เข้า" (ตรงกับหน้ารายงาน) แสดงเป็นบรรทัดแยกใต้ยอดแทน
  const monthIn = getMonthEntries().filter(e => e.type === "income");
  const repaidBack = monthIn.filter(e => isLoanRepaymentIncome(e)).reduce((t,e) => t + toCents(e.amount), 0) / 100;
  const withdrawBack = monthIn.filter(e => !isLoanRepaymentIncome(e) && e.category === WITHDRAW_CAT).reduce((t,e) => t + toCents(e.amount), 0) / 100;
  const realIncome = (toCents(totals.income) - toCents(repaidBack) - toCents(withdrawBack)) / 100;
  const sub = [];
  if(loanOut > 0) sub.push("ให้ยืมไป ฿" + fmt(loanOut));
  if(repaidBack > 0) sub.push("รับคืนจากการยืม ฿" + fmt(repaidBack));
  document.getElementById("carryNum").textContent = sub.join(" · ");
  document.getElementById("pillIncome").textContent = "฿"+fmt(realIncome);
  document.getElementById("pillExpense").textContent = "฿"+fmt(totals.expense);
  document.getElementById("pillSaving").textContent = "฿"+fmt(totals.saving);

  runVaultetView("always");
  markVaultetViewDirty();
  flushVaultetView(_vaultetActiveView);
  scheduleGDriveAutoSync();
}

// เลือกเป้าหมายตอนลงรายการออม (แทนการพิมพ์โน้ตเอง): แสดงเฉพาะเมื่อเลือกหมวด "เป้าหมาย"
function renderGoalPick(){
  const wrap = document.getElementById("goalPickWrap"); if(!wrap) return;
  const goals = readGoals().filter(g => g && g.name);
  if(selectedGoalId && !goals.some(g => g.id === selectedGoalId)) selectedGoalId = "";
  wrap.style.display = (formType === "saving" && selectedCategory === GOAL_CAT && goals.length) ? "" : "none";
  if(wrap.style.display === "none") return;
  document.getElementById("goalPickRow").innerHTML = goals.map(g => `<span class="v-chip-wrap ${selectedGoalId===g.id?`is-selected v-t-saving`:""}"><button type="button" class="v-chip" data-goal="${escapeHtml(g.id)}">${escapeHtml(g.name)}</button></span>`).join("");
  document.querySelectorAll("#goalPickRow [data-goal]").forEach(btn => btn.addEventListener("click", () => {
    selectedGoalId = btn.dataset.goal;
    renderCatGrid();
  }));
}
function renderCatGrid(){
  const cats = CATS_BY_TYPE[formType];
  const catGrid = document.getElementById("catGrid");
  // ถ้าหมวดเดิมของรายการที่กำลังแก้ไขถูกลบไปแล้ว ให้แสดงเป็นชิปชั่วคราว (orphan) แทนการเปลี่ยนหมวดให้เงียบๆ
  const showOrphan = orphanCategory && !cats.includes(orphanCategory);
  const chips = showOrphan ? [{ name: orphanCategory, orphan: true }, ...cats.map(c => ({ name: c, orphan: false }))]
                            : cats.map(c => ({ name: c, orphan: false }));
  catGrid.innerHTML = chips.map(({ name: c, orphan }) => {
    const sel = selectedCategory===c ? `is-selected v-t-${formType}` : "";
    const delBtn = orphan
      ? ""
      : `<button type="button" class="v-chip-x cat-chip-del" data-cat="${escapeHtml(c)}" aria-label="ลบหมวด ${escapeHtml(c)}">×</button>`;
    const label = orphan ? `${escapeHtml(c)} (หมวดถูกลบ)` : escapeHtml(c);
    return `<span class="v-chip-wrap ${sel} ${orphan?"is-orphan":""}">
      <button type="button" class="v-chip cat-chip-label" data-cat="${escapeHtml(c)}">${label}</button>
      ${delBtn}
    </span>`;
  }).join("") + `<button type="button" class="v-chip v-chip-add v-manage-only" id="addCatBtn">+ เพิ่มหมวด</button><button type="button" class="v-chip v-chip-add v-manage-only" id="mergeCatBtn">⇄ รวมหมวด</button>`;

  catGrid.querySelectorAll(".cat-chip-label").forEach(btn => {
    btn.addEventListener("click", () => {
      selectedCategory = btn.dataset.cat;
      if(selectedCategory === GOAL_CAT){ if(!selectedGoalId) selectedGoalId = (readGoals()[0]||{}).id || ""; }
      else selectedGoalId = "";
      // เลือกหมวดจริงแล้ว ไม่ต้องเตือนเรื่องหมวดที่ถูกลบอีก
      if(cats.includes(selectedCategory)) orphanCategory = null;
      renderCatGrid();
    });
  });
  catGrid.querySelectorAll(".cat-chip-del").forEach(btn => {
    btn.addEventListener("click", async (ev) => {
      ev.stopPropagation();
      const cat = btn.dataset.cat;
      if(CATS_BY_TYPE[formType].length <= 1){
        showToast("ต้องเหลืออย่างน้อย 1 หมวด");
        return;
      }
      const inUse = entries.some(e => e.type===formType && e.category===cat);
      const msg = inUse
        ? `หมวด "${cat}" มีรายการที่บันทึกไว้อยู่ ลบหมวดนี้ออกจากตัวเลือกใช่ไหม? (รายการเดิมจะไม่หาย)`
        : `ลบหมวด "${cat}" ใช่ไหม?`;
      if(!(await vaultetAsk("ลบ", msg, true))) return;
      CATS_BY_TYPE[formType] = CATS_BY_TYPE[formType].filter(x => x !== cat);
      saveCategories();
      if(selectedCategory === cat){
        orphanCategory = null;
        selectedCategory = CATS_BY_TYPE[formType][0] || "";
      }
      renderCatGrid();
    });
  });
  document.getElementById("addCatBtn").addEventListener("click", async () => {
    const name = await vaultetPrompt("ชื่อหมวด", "", { title: "เพิ่มหมวดใหม่", required: true, placeholder: "เช่น กาแฟ", okText: "เพิ่ม" });
    if(!name) return;
    const trimmed = name.trim();
    if(!trimmed) return;
    orphanCategory = null;
    if(CATS_BY_TYPE[formType].includes(trimmed)){
      selectedCategory = trimmed;
      renderCatGrid();
      return;
    }
    CATS_BY_TYPE[formType].push(trimmed);
    saveCategories();
    selectedCategory = trimmed;
    renderCatGrid();
  });
  renderGoalPick();
}

function populateAccountSelects(){
  const opts = accounts.map(a => `<option value="${a.id}">${escapeHtml(a.name)}</option>`).join("");
  document.getElementById("entryAccount").innerHTML = opts;
  document.getElementById("fromAccount").innerHTML = opts;
  document.getElementById("toAccount").innerHTML = opts;
}

function setFormType(t, isInit, entry){
  formType = t;
  if(t !== "saving") selectedGoalId = "";
  const isTransfer = t === "transfer";
  document.getElementById("categoryFieldGroup").style.display = isTransfer ? "none" : "block";
  document.getElementById("transferFieldGroup").style.display = isTransfer ? "block" : "none";
  document.getElementById("entryAccountWrap").style.display = isTransfer ? "none" : "";
  if(isTransfer){
    if(accounts.length < 2){
      showToast("ต้องมีอย่างน้อย 2 บัญชีก่อนถึงจะโอนเงินได้");
    }
    populateAccountSelects();
    document.getElementById("fromAccount").value = entry ? entry.fromAccountId : (accounts[0]?.id || "");
    document.getElementById("toAccount").value = entry ? entry.toAccountId : (accounts[1]?.id || accounts[0]?.id || "");
    document.querySelectorAll(".type-btn").forEach(b => {
      b.classList.remove("active-expense","active-income","active-saving","active-transfer");
      if(b.dataset.type===t) b.classList.add("active-transfer");
    });
    document.getElementById("submitBtn").style.background = "var(--transfer)";
    renderGoalPick();
    return;
  }
  const cats = CATS_BY_TYPE[t] || [];
  if(!cats.includes(selectedCategory)){
    if(isInit && selectedCategory){
      // กำลังเปิดฟอร์มแก้ไขรายการเดิม และหมวดของรายการนั้นถูกลบไปแล้ว — คงค่าไว้เป็น orphan แทนการสลับเงียบๆ
      orphanCategory = selectedCategory;
    }else{
      // รายการใหม่ หรือผู้ใช้กดสลับประเภทเอง — เลือกหมวดล่าสุดที่เคยใช้กับประเภทนี้ ถ้ามี ไม่งั้นเลือกหมวดแรก
      orphanCategory = null;
      const last = lastUsedCat[t];
      selectedCategory = (last && last !== GOAL_CAT && cats.includes(last)) ? last : (cats.find(c => c !== GOAL_CAT) || "");
    }
  }else{
    orphanCategory = null;
  }
  document.querySelectorAll(".type-btn").forEach(b => {
    b.classList.remove("active-expense","active-income","active-saving","active-transfer");
    if(b.dataset.type===t) b.classList.add("active-"+t);
  });
  document.getElementById("submitBtn").style.background = `var(--${t})`;
  populateAccountSelects();
  document.getElementById("entryAccount").value = entry ? (entry.accountId || UNASSIGNED_ACCOUNT_ID) : (lastUsedAccountId && accounts.some(a=>a.id===lastUsedAccountId) ? lastUsedAccountId : (accounts[0]?.id || ""));
  renderCatGrid();
}

function setFormManaging(on){
  document.querySelector("#overlay .v-sheet").classList.toggle("v-managing", on);
  const b = document.getElementById("vManageBtn");
  b.setAttribute("aria-pressed", on ? "true" : "false");
  b.textContent = on ? "เสร็จ" : "จัดการ";
}
function openForm(entry){
  setFormManaging(false);
  document.getElementById("vDeleteEntryBtn").hidden = !entry;
  editingId = entry ? entry.id : null;
  document.getElementById("modalTitle").textContent = entry ? "แก้ไขรายการ" : "เพิ่มรายการ";
  document.getElementById("overlay").classList.add("open");
  document.getElementById("date").value = entry ? entry.date : todayISO();
  document.getElementById("amount").value = entry ? entry.amount : "";
  document.getElementById("note").value = entry ? (entry.note || "") : "";
  selectedCategory = entry ? entry.category : "";
  selectedGoalId = entry && entry.type === "saving" ? (entry.goalId || "") : "";
  orphanCategory = null;
  setFormType(entry ? entry.type : "expense", true, entry);
  const v = parseFloat(document.getElementById("amount").value);
  document.getElementById("submitBtn").disabled = !v || v<=0;
  fitAmountWidth();
  document.getElementById("amount").focus();
}
function closeForm(){
  document.getElementById("overlay").classList.remove("open");
  editingId = null;
}

document.getElementById("fabBtn").addEventListener("click", () => openForm(null));
document.getElementById("vDeleteEntryBtn").addEventListener("click", async () => {
  if(!editingId || !(await vaultetAsk("ลบ", "ลบรายการนี้ใช่ไหม?", true))) return;
  const id = editingId;
  closeForm();
  deleteEntryById(id);
});
document.getElementById("vManageBtn").addEventListener("click", () => setFormManaging(!document.querySelector("#overlay .v-sheet").classList.contains("v-managing")));
document.getElementById("closeBtn").addEventListener("click", closeForm);
document.getElementById("overlay").addEventListener("click", closeForm);
document.querySelectorAll(".type-btn").forEach(btn => {
  btn.addEventListener("click", () => setFormType(btn.dataset.type));
});
// ให้ช่องจำนวนเงินกว้างพอดีตัวเลข (ตัวเลขกับ ฿ จะอยู่กึ่งกลางเสมอ)
function fitAmountWidth(){
  const el = document.getElementById("amount");
  const s = String(el.value || "0");
  el.style.width = Math.max(1, s.length) + 0.15 + "ch";
}
document.getElementById("amount").addEventListener("input", () => {
  fitAmountWidth();
  const v = parseFloat(document.getElementById("amount").value);
  document.getElementById("submitBtn").disabled = !v || v<=0;
});
document.getElementById("monthSelect").addEventListener("change", (e) => {
  selectedMonth = e.target.value;
  txVisibleLimit = 20;
  render();
});
document.getElementById("typeFilter").addEventListener("change", (e) => {
  typeFilter = e.target.value;
  txVisibleLimit = 20;
  renderListOnly();
});
