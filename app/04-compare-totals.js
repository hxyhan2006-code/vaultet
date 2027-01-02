// Vaultet — app/04-compare-totals.js : เทียบช่วงเวลา, ยอดบัญชี/เงินออม/เป้าหมาย, ยอดรวมเดือน, แถวรายการ
// (แยกจาก app.js เดิม — โหลดเรียงตามเลขไฟล์ ทุกไฟล์ใช้ตัวแปร/ฟังก์ชันร่วมกันแบบ global)
// ===== Phase 3: Compare Period =====
// คืนค่า label สำหรับช่วงเวลาแบบ custom (ใช้ตอนไม่มี start/end ให้แสดง "ทั้งหมด")
function compareRangeLabel(range){
  if(range.start && range.end) return `${dayLabel(range.start)} – ${dayLabel(range.end)}`;
  if(range.start) return `จาก ${dayLabel(range.start)}`;
  if(range.end) return `ถึง ${dayLabel(range.end)}`;
  return "ทั้งหมด";
}
// คืนค่า { A, B, labelA, labelB } โดย A คือช่วงปัจจุบัน/ใหม่กว่า, B คือช่วงก่อนหน้าที่จะเทียบด้วย
function getComparePeriods(){
  const today = todayISO();
  const now = new Date();
  switch(comparePreset){
    case "thisMonthVsLastMonth": {
      const A = monthBoundsISO(now.getFullYear(), now.getMonth());
      const m = now.getMonth()===0 ? 11 : now.getMonth()-1;
      const y = now.getMonth()===0 ? now.getFullYear()-1 : now.getFullYear();
      const B = monthBoundsISO(y, m);
      return { A, B, labelA: "เดือนนี้", labelB: "เดือนที่แล้ว" };
    }
    case "7dVsPrev7d": {
      const A = { start: addDaysISO(today, -6), end: today };
      const B = { start: addDaysISO(today, -13), end: addDaysISO(today, -7) };
      return { A, B, labelA: "7 วันล่าสุด", labelB: "7 วันก่อนหน้า" };
    }
    case "3mVsPrev3m": {
      const A = { start: addDaysISO(today, -89), end: today };
      const B = { start: addDaysISO(today, -179), end: addDaysISO(today, -90) };
      return { A, B, labelA: "3 เดือนล่าสุด", labelB: "3 เดือนก่อนหน้า" };
    }
    case "yearVsLastYear": {
      const A = { start: `${now.getFullYear()}-01-01`, end: `${now.getFullYear()}-12-31` };
      const B = { start: `${now.getFullYear()-1}-01-01`, end: `${now.getFullYear()-1}-12-31` };
      return { A, B, labelA: "ปีนี้", labelB: "ปีที่แล้ว" };
    }
    case "custom":
    default: {
      const A = { start: compareAStart || null, end: compareAEnd || null };
      const B = { start: compareBStart || null, end: compareBEnd || null };
      return { A, B, labelA: compareRangeLabel(A), labelB: compareRangeLabel(B) };
    }
  }
}
// เปรียบเทียบค่า current vs previous แบบปลอดภัย (ไม่มี NaN/Infinity)
// isMoney=true ใช้หน่วยสตางค์ (toCents) เหมือนส่วนอื่นของระบบ, isMoney=false ใช้จำนวนเต็มตรงๆ (เช่น จำนวนรายการ)
function computeChangeGeneric(current, previous, isMoney){
  const curUnits = isMoney ? toCents(current) : Math.round(current || 0);
  const prevUnits = isMoney ? toCents(previous) : Math.round(previous || 0);
  const diffUnits = curUnits - prevUnits;
  const diff = isMoney ? diffUnits/100 : diffUnits;
  const dir = diffUnits>0 ? "up" : diffUnits<0 ? "down" : "flat";
  const fmtAbs = v => isMoney ? ("฿"+fmt(Math.abs(v))) : fmt(Math.abs(v));
  if(curUnits===0 && prevUnits===0){
    return { diff:0, dir:"flat", diffLabel: fmtAbs(0), pctLabel:"—", hasBase:false, noData:true };
  }
  const sign = diffUnits>0 ? "+" : diffUnits<0 ? "-" : "";
  const diffLabel = sign + fmtAbs(diff);
  if(prevUnits===0){
    // ไม่มีฐานสำหรับคำนวณ % (previous = 0) — แสดงจำนวนเงินที่เปลี่ยนได้ แต่ไม่แสดง % เพื่อกัน Infinity
    return { diff, dir, diffLabel, pctLabel:"—", hasBase:false, noData:false };
  }
  const pct = (diffUnits/prevUnits)*100;
  const pctSign = pct>0 ? "+" : pct<0 ? "-" : "";
  const pctLabel = pctSign + fmt(Math.abs(pct)) + "%";
  return { diff, dir, diffLabel, pctLabel, hasBase:true, noData:false };
}
// รวมข้อมูลเปรียบเทียบทั้งหมด: เรียก computePeriodAnalysisForRange() ของ Phase 2 สำหรับทั้งสองช่วง
// เพื่อให้ Accounting Logic (transfer/money lent/loan repayment ไม่นับ, ไม่ double count) ตรงกับ Period Analysis เป๊ะๆ
function computeCompareAnalysis(){
  const { A, B, labelA, labelB } = getComparePeriods();
  const analysisA = computePeriodAnalysisForRange(A.start, A.end, compareAccountFilter);
  const analysisB = computePeriodAnalysisForRange(B.start, B.end, compareAccountFilter);

  const METRICS = [
    { key:"income", label:"รายรับ", isMoney:true },
    { key:"expense", label:"รายจ่าย", isMoney:true },
    { key:"saving", label:"ออม/ลงทุน", isMoney:true },
    { key:"netCashFlow", label:"Net Cash Flow", isMoney:true },
    { key:"count", label:"จำนวนรายการ", isMoney:false },
    { key:"avgExpensePerTxn", label:"รายจ่ายเฉลี่ย/รายการ", isMoney:true },
    { key:"avgIncomePerDay", label:"รายรับเฉลี่ย/วัน", isMoney:true },
    { key:"avgExpensePerDay", label:"รายจ่ายเฉลี่ย/วัน", isMoney:true },
  ];
  const rows = METRICS.map(m => ({
    ...m,
    curVal: analysisA[m.key],
    prevVal: analysisB[m.key],
    change: computeChangeGeneric(analysisA[m.key], analysisB[m.key], m.isMoney),
  }));

  // รวมหมวดหมู่จากทั้งสองช่วงเข้าด้วยกัน (union) เพื่อไม่ให้หมวดที่มีเฉพาะช่วงใดช่วงหนึ่งหายไป
  const catSet = new Set([...analysisA.breakdown.map(r=>r.cat), ...analysisB.breakdown.map(r=>r.cat)]);
  let catRows = Array.from(catSet).map(cat => {
    const aAmt = analysisA.breakdown.find(r=>r.cat===cat)?.amount || 0;
    const bAmt = analysisB.breakdown.find(r=>r.cat===cat)?.amount || 0;
    const change = computeChangeGeneric(aAmt, bAmt, true);
    return { cat, aAmt, bAmt, change };
  });
  switch(compareCategorySort){
    case "increase": catRows.sort((x,y) => y.change.diff - x.change.diff); break;
    case "decrease": catRows.sort((x,y) => x.change.diff - y.change.diff); break;
    case "total": catRows.sort((x,y) => Math.max(y.aAmt,y.bAmt) - Math.max(x.aAmt,x.bAmt)); break;
    default: catRows.sort((x,y) => Math.abs(y.change.diff) - Math.abs(x.change.diff));
  }

  return { analysisA, analysisB, labelA, labelB, rows, catRows };
}
// สร้าง insight จากข้อมูลจริงล้วนๆ (ไม่ใช้ AI) — ถ้าฐานข้อมูลไม่พอ (previous=0 หรือไม่เปลี่ยนแปลง) จะไม่พูดถึง metric นั้น
function buildCompareInsights(compare){
  const lines = [];
  const byKey = k => compare.rows.find(r => r.key===k);
  const dirWord = dir => dir==="up" ? "เพิ่มขึ้น" : dir==="down" ? "ลดลง" : "";
  [["income","รายรับ"], ["expense","รายจ่าย"], ["saving","เงินออม/ลงทุน"]].forEach(([key,label]) => {
    const r = byKey(key);
    if(r && r.change.hasBase && r.change.dir !== "flat"){
      lines.push(`${label}${dirWord(r.change.dir)} ${r.change.pctLabel.replace(/^[+-]/,"")}`);
    }
  });
  const changedCats = compare.catRows.filter(r => r.change.diff !== 0);
  if(changedCats.length){
    const top = changedCats.reduce((best,r) => Math.abs(r.change.diff) > Math.abs(best.change.diff) ? r : best, changedCats[0]);
    lines.push(`หมวด${top.cat}เป็นหมวดที่ใช้เงิน${dirWord(top.change.dir)}มากที่สุด (${top.change.diffLabel})`);
  }
  return lines;
}
function renderCompareSection(){
  const accSelect = document.getElementById("compareAccountFilter");
  const accOptsHtml = `<option value="">ทุกบัญชี</option>` + accounts.map(a => `<option value="${a.id}">${escapeHtml(a.name)}</option>`).join("");
  if(accSelect.innerHTML !== accOptsHtml) accSelect.innerHTML = accOptsHtml;
  accSelect.value = compareAccountFilter;
  document.getElementById("compareCustomARow").style.display = comparePreset === "custom" ? "flex" : "none";
  document.getElementById("compareCustomBRow").style.display = comparePreset === "custom" ? "flex" : "none";

  const compare = computeCompareAnalysis();
  const container = document.getElementById("compareSection");
  const money = n => (n<0?"-":"") + "฿" + fmt(Math.abs(n));
  const arrowGlyph = dir => dir==="up" ? "↑" : dir==="down" ? "↓" : "→";
  const arrowColor = dir => dir==="up" ? "var(--income)" : dir==="down" ? "var(--expense)" : "var(--faint)";

  const headlineKeys = ["income","expense","saving"];
  const headlineRows = compare.rows.filter(r => headlineKeys.includes(r.key));
  const otherRows = compare.rows.filter(r => !headlineKeys.includes(r.key));

  const insights = buildCompareInsights(compare);

  const noDataAtAll = compare.analysisA.count===0 && compare.analysisB.count===0;

  container.innerHTML = `
    <div class="compare-vs-row">
      <div class="compare-period-pill">${escapeHtml(compare.labelA)}</div>
      <div class="compare-vs-label">VS</div>
      <div class="compare-period-pill">${escapeHtml(compare.labelB)}</div>
    </div>
    ${noDataAtAll ? `<div class="empty-state">ไม่มีข้อมูลในทั้งสองช่วงเวลานี้</div>` : `
      <div class="compare-headline-grid">
        ${headlineRows.map(r => `
          <div class="compare-headline-row">
            <span class="compare-headline-label">${escapeHtml(r.label)}</span>
            <span class="compare-headline-val mono">${money(r.curVal)}</span>
            <span class="compare-headline-change mono" style="color:${arrowColor(r.change.dir)}">${arrowGlyph(r.change.dir)} ${r.change.noData ? "—" : r.change.pctLabel}</span>
          </div>
        `).join("")}
      </div>
      ${insights.length ? `<div class="insight-box">${insights.map(l => `<div>${escapeHtml(l)}</div>`).join("")}</div>` : ""}
      <button class="breakdown-toggle" id="compareDetailToggle" style="margin-bottom:10px;">${compareDetailExpanded ? "ซ่อนรายละเอียด" : "+ ดูรายละเอียดเพิ่มเติม"}</button>
      ${compareDetailExpanded ? `
        <div style="margin-bottom:16px;">
          ${otherRows.map(r => `
            <div class="compare-detail-row">
              <span style="flex:1.4">${escapeHtml(r.label)}</span>
              <span class="compare-detail-col mono">${r.isMoney ? money(r.curVal) : fmt(r.curVal)}</span>
              <span class="compare-detail-col mono" style="color:var(--faint)">${r.isMoney ? money(r.prevVal) : fmt(r.prevVal)}</span>
              <span class="compare-detail-col mono" style="color:${arrowColor(r.change.dir)}">${r.change.diffLabel}</span>
            </div>
          `).join("")}
        </div>
        <div style="margin-bottom:8px;">
          <div style="display:flex; justify-content:space-between; align-items:baseline; margin-bottom:8px;">
            <span class="section-label">รายจ่ายตามหมวด (เปรียบเทียบ)</span>
            <select id="compareCategorySort" style="font-size:12px;">
              <option value="changed">เปลี่ยนแปลงมากที่สุด</option>
              <option value="increase">เพิ่มขึ้นมากที่สุด</option>
              <option value="decrease">ลดลงมากที่สุด</option>
              <option value="total">ยอดรวมสูงสุด</option>
            </select>
          </div>
          ${compare.catRows.length===0 ? `<div class="empty-state">ไม่มีรายจ่ายในทั้งสองช่วงเวลานี้</div>` :
            compare.catRows.map(r => `
              <div class="compare-cat-row">
                <div class="compare-cat-top"><span>${escapeHtml(r.cat)}</span><span class="mono" style="color:${arrowColor(r.change.dir)}">${r.change.diffLabel}${r.change.hasBase ? ` (${r.change.pctLabel})` : ""}</span></div>
                <div class="compare-cat-sub"><span>${escapeHtml(compare.labelA)}: ฿${fmt(r.aAmt)}</span><span>${escapeHtml(compare.labelB)}: ฿${fmt(r.bAmt)}</span></div>
              </div>
            `).join("")}
        </div>
      ` : ""}
    `}
  `;

  const toggleBtn = document.getElementById("compareDetailToggle");
  if(toggleBtn){
    toggleBtn.addEventListener("click", () => {
      compareDetailExpanded = !compareDetailExpanded;
      renderCompareSection();
    });
  }
  const catSortSelect = document.getElementById("compareCategorySort");
  if(catSortSelect){
    catSortSelect.value = compareCategorySort;
    catSortSelect.addEventListener("change", (e) => {
      compareCategorySort = e.target.value;
      renderCompareSection();
    });
  }
}
document.getElementById("comparePreset").addEventListener("change", (e) => {
  comparePreset = e.target.value;
  if(comparePreset === "custom" && !compareAStart && !compareAEnd && !compareBStart && !compareBEnd){
    compareAStart = todayISO();
    compareAEnd = todayISO();
    compareBStart = todayISO();
    compareBEnd = todayISO();
    document.getElementById("compareAStartInput").value = compareAStart;
    document.getElementById("compareAEndInput").value = compareAEnd;
    document.getElementById("compareBStartInput").value = compareBStart;
    document.getElementById("compareBEndInput").value = compareBEnd;
  }
  renderCompareSection();
});
document.getElementById("compareAccountFilter").addEventListener("change", (e) => {
  compareAccountFilter = e.target.value;
  renderCompareSection();
});
document.getElementById("compareAStartInput").addEventListener("change", (e) => { compareAStart = e.target.value; renderCompareSection(); });
document.getElementById("compareAEndInput").addEventListener("change", (e) => { compareAEnd = e.target.value; renderCompareSection(); });
document.getElementById("compareBStartInput").addEventListener("change", (e) => { compareBStart = e.target.value; renderCompareSection(); });
document.getElementById("compareBEndInput").addEventListener("change", (e) => { compareBEnd = e.target.value; renderCompareSection(); });

// ยอดคงเหลือของบัญชี = ยอดเริ่มต้น + รายรับ - รายจ่าย - ออม/ลงทุน + โอนเข้า - โอนออก (คำนวณจากรายการทั้งหมดตลอดเวลา ไม่ใช่แค่เดือนที่เลือก)
function computeAccountBalance(accountId, beforeDate){
  let cents = toCents(accounts.find(a => a.id===accountId)?.initialBalance || 0);
  entries.forEach(e => {
    if(beforeDate && e.date >= beforeDate) return;
    const acc = e.accountId || UNASSIGNED_ACCOUNT_ID;
    if(e.type === "transfer"){
      if(e.fromAccountId === accountId) cents -= toCents(e.amount);
      if(e.toAccountId === accountId) cents += toCents(e.amount);
    }else if(acc === accountId){
      if(e.type === "income") cents += toCents(e.amount);
      else if(e.type === "expense" || e.type === "saving") cents -= toCents(e.amount);
    }
  });
  loans.forEach(l => {
    if(beforeDate && l.date && l.date >= beforeDate) return;
    if(l.accountId === accountId) cents -= toCents(l.amount); // เงินต้นออกจากบัญชี
    // Repayment cash is represented by a canonical income entry (source=loan_repayment).
    // Do NOT add repayments here again, otherwise the same cash inflow would be double-counted.
    // syncLoanRepaymentEntries() migrates legacy repayments to entries on load.
    // adjustment เป็นการแก้ยอดคงเหลือ: บวก = เพิ่มเงินที่ถูกให้ยืมออก, ลบ = เงินที่ควรได้คืนเข้าบัญชี
    (l.adjustments || []).forEach(a => { if(a.accountId === accountId && !(beforeDate && a.date >= beforeDate)) cents -= toCents(a.amount); });
  });
  return cents / 100;
}
function computeAllAccountBalances(beforeDate){
  const map = new Map();
  accounts.forEach(a => map.set(a.id, toCents(a.initialBalance || 0)));
  entries.forEach(e => {
    if(beforeDate && e.date >= beforeDate) return;
    const amt = toCents(e.amount);
    if(e.type === "transfer"){
      if(map.has(e.fromAccountId)) map.set(e.fromAccountId, map.get(e.fromAccountId) - amt);
      if(map.has(e.toAccountId)) map.set(e.toAccountId, map.get(e.toAccountId) + amt);
    }else{
      const acc = e.accountId || UNASSIGNED_ACCOUNT_ID;
      if(!map.has(acc)) return;
      if(e.type === "income") map.set(acc, map.get(acc) + amt);
      else if(e.type === "expense" || e.type === "saving") map.set(acc, map.get(acc) - amt);
    }
  });
  loans.forEach(l => {
    if(beforeDate && l.date && l.date >= beforeDate) return;
    if(map.has(l.accountId)) map.set(l.accountId, map.get(l.accountId) - toCents(l.amount));
    (l.adjustments || []).forEach(a => {
      if(map.has(a.accountId) && !(beforeDate && a.date >= beforeDate)){
        map.set(a.accountId, map.get(a.accountId) - toCents(a.amount));
      }
    });
  });
  map.forEach((cents, id) => map.set(id, cents / 100));
  return map;
}
function getTotalMoneyAllAccounts(beforeDate){
  const balances = computeAllAccountBalances(beforeDate);
  return accounts.reduce((s,a) => s + toCents(balances.get(a.id) || 0), 0) / 100;
}
// เงินออม/ลงทุนสะสม (ออกจากบัญชีแล้วแต่ยังเป็นสินทรัพย์ของเรา) แยกตามหมวด
function getSavedByCategory(through){
  const m = {};
  let w = 0; // ยอดถอนเงินออมสะสม (หักจากหมวดสำรองก่อน แล้วค่อยหมวดอื่น)
  entries.forEach(e => {
    if(through && e.date>through) return;
    if(e.type === "saving"){ const c = e.category || "อื่นๆ"; m[c] = (m[c] || 0) + toCents(e.amount); }
    else if(e.type === "income" && e.category === WITHDRAW_CAT) w += toCents(e.amount);
  });
  Object.keys(m).sort((a,b) => (b.includes("สำรอง")?1:0) - (a.includes("สำรอง")?1:0)).forEach(k => { const d = Math.min(m[k], w); m[k] -= d; w -= d; });
  Object.keys(m).forEach(k => m[k] /= 100);
  return m;
}
function getTotalSaved(){ return Object.values(getSavedByCategory()).reduce((s,v) => s + toCents(v), 0) / 100; }
function getEmergencySaved(through){ return Object.entries(getSavedByCategory(through)).filter(([c]) => c.includes("สำรอง")).reduce((s,[,v]) => s + toCents(v), 0) / 100; }
// เป้าหมายเก็บเงิน: ปุ่ม "+ เงิน" สร้างรายการออมจริง (มี goalId) เงินจึงออกจากบัญชี/ใช้ได้จริง แต่ยังนับเป็นสินทรัพย์
// ยอดเก็บแล้ว = ยอดตั้งต้นที่จดเอง (g.saved) + รายการที่ผูกกับเป้าหมาย (ลบรายการ = ยอดคืนเอง)
function readGoals(){ try{ const g=JSON.parse(localStorage.getItem("vaultet_goals_v1")||"[]"); return Array.isArray(g)?g:[]; }catch(e){ return []; } }
function goalLinkedSaved(goalId,through){
  let c = 0;
  entries.forEach(e => { if((through && e.date>through) || !goalId || e.goalId !== goalId) return; if(e.type === "saving") c += toCents(e.amount); else if(e.type === "income" && e.category === WITHDRAW_CAT) c -= toCents(e.amount); });
  return Math.max(0, c) / 100;
}
function goalSaved(g,through){ return (toCents(Number(g.saved)||0) + toCents(goalLinkedSaved(g.id,through))) / 100; }
function getGoalsHeld(){ return readGoals().reduce((s,g) => s + toCents(goalLinkedSaved(g.id)), 0) / 100; }
function goalSavingCategory(){ if(!(CATS_BY_TYPE.saving||[]).includes(GOAL_CAT)){ CATS_BY_TYPE.saving.push(GOAL_CAT); try{ saveCategories(); }catch(e){} } return GOAL_CAT; }
function getLastBackup(){
  try{ return localStorage.getItem(BACKUP_KEY) || ""; }catch(e){ return ""; }
}
function setLastBackup(iso){
  try{ localStorage.setItem(BACKUP_KEY, iso); }catch(e){}
}
function refreshBackupBanner(){
  const banner = document.getElementById("backupBanner");
  if(!entries.length){ banner.classList.remove("show"); return; }
  const lastBackup = getLastBackup();
  let driveLast=""; try{ driveLast=localStorage.getItem(GDRIVE_LAST_SYNC_KEY)||""; }catch(_){}
  const lastAny=[lastBackup,driveLast].filter(Boolean).sort().pop();
  const staleBackup = !lastAny || (Date.now()-new Date(lastAny).getTime())>7*86400000;
  const dismissedThisMonth = sessionStorage.getItem("backupDismissedMonth") === monthKey(todayISO());
  banner.classList.toggle("show", staleBackup && !dismissedThisMonth);
}

function getMonths(){
  const set = new Set(entries.map(e => monthKey(e.date)));
  const now = new Date();
  for(let i=0; i<12; i++){
    const y = now.getFullYear();
    const m = now.getMonth() - i;
    const d2 = new Date(y, m, 1);
    const mk = `${d2.getFullYear()}-${String(d2.getMonth()+1).padStart(2,"0")}`;
    set.add(mk);
  }
  return Array.from(set).sort().reverse();
}
function getMonthEntries(){
  return entries.filter(e => monthKey(e.date) === selectedMonth);
}
function getTotals(){
  const me = getMonthEntries();
  const sumOf = t => me.filter(e => e.type === t).reduce((s,e) => s + toCents(e.amount), 0) / 100;
  const income = sumOf("income"), expense = sumOf("expense"), saving = sumOf("saving");
  return { income, expense, saving, balance: income - expense - saving };
}
function getByCategory(type, totals){
  const cats = CATS_BY_TYPE[type];
  const me = getMonthEntries();
  const totalForType = totals[type];
  return cats.map(cat => ({
    cat,
    amount: me.filter(e => e.type === type && e.category === cat).reduce((s,e) => s + toCents(e.amount), 0) / 100
  })).filter(c => c.amount > 0)
    .sort((a,b) => b.amount - a.amount)
    .map(c => ({ ...c, pct: totalForType ? Math.round((c.amount/totalForType)*100) : 0 }));
}

function vaultetAssets(preBalances){
  const total=preBalances ? accounts.reduce((s,a)=>s+toCents(preBalances.get(a.id)||0),0)/100 : getTotalMoneyAllAccounts();
  const savedMap=getSavedByCategory();
  let emCents=0, totalSavedCents=0;
  Object.entries(savedMap).forEach(([c,v])=>{ const cv=toCents(v); totalSavedCents+=cv; if(c.includes("สำรอง")) emCents+=cv; });
  const em=emCents/100, other=Math.max(0,(totalSavedCents-emCents)/100);
  let pf={value:0,cost:0,entryCost:0}; try{ pf=(window.vaultetPortfolioSummary&&window.vaultetPortfolioSummary())||pf; }catch(e){}
  const pfDeduct = pf.entryCost != null ? pf.entryCost : pf.cost;
  const goals=Math.min(getGoalsHeld(),Math.max(0,other-pfDeduct)), rest=Math.max(0,other-pfDeduct-goals);
  return {total,em,stock:pf.value,goals,rest,assets:total+em+goals+rest+pf.value};
}
  // มูลค่าสุทธิที่แท้จริง = เงินรวมทุกบัญชี (นับรวมเงินออม/เงินลงทุนที่อยู่ในบัญชีอยู่แล้ว) + เงินที่คนอื่นติดค้างเรา − หนี้สินรวม (Milestone 5)
  // ไม่ใช่รายรับลบรายจ่ายของเดือนนี้ ซึ่งเป็นคนละความหมายกัน (นั่นคือกระแสเงินสดของเดือน ไม่ใช่มูลค่าสุทธิสะสม)
function vaultetNetWorth(preAssets){ const A=preAssets||vaultetAssets(); return A.assets + getTotalReceivablesOutstanding() - getTotalDebts(); }
function renderAccountsSummary(){
  // มีบัญชีเดียว → ซ่อนช่องเลือกบัญชี/โอนเงิน/แยกตามบัญชี (เพิ่มบัญชีที่สองเมื่อไหร่ก็กลับมาเอง)
  document.body.classList.toggle("v-single-account", accounts.length <= 1);
  const balances = computeAllAccountBalances();
  const A = vaultetAssets(balances);
  const total = A.total;
  const reserved = getTotalReserved();
  const vis=(id,on)=>{ const el=document.getElementById(id); const r=el&&(el.classList.contains("v-row")?el:el.parentElement); if(r) r.style.display=on?"":"none"; };
  const rc = getTotalReceivablesOutstanding(), db = getTotalDebts();
  document.getElementById("totalMoneyNum").textContent = "฿" + fmt(A.assets + rc);
  // อยู่ที่นี่ (ไม่ใช่ใน render) เพื่อให้รีเฟรชพร้อมสินทรัพย์รวมทุกครั้งที่ราคาหุ้น/พอร์ตเปลี่ยน
  const netWorth = A.assets + rc - db;
  document.getElementById("netWorthNum").textContent = (netWorth<0?"-":"") + "฿" + fmt(Math.abs(netWorth));
  document.getElementById("inAccountsNum").textContent = "฿" + fmt(total);
  // มีบัญชีเดียว = เรียกว่า "เงินพร้อมใช้" ก้อนเดียว (ไม่พูดถึงคำว่าบัญชี)
  document.getElementById("inAccLabel").textContent = accounts.length <= 1 ? "เงินพร้อมใช้" : (reserved > 0 ? "ในบัญชี" : "ในบัญชี (ใช้ได้จริง)");
  document.getElementById("reservedNum").textContent = "฿" + fmt(reserved);
  document.getElementById("availableNum").textContent = "฿" + fmt(total - reserved);
  vis("reservedRow", reserved > 0); vis("availRow", reserved > 0);
  document.getElementById("emergencySavedNum").textContent = "฿" + fmt(A.em); vis("emergencySavedNum", A.em > 0);
  document.getElementById("stockNum").textContent = "฿" + fmt(A.stock); vis("stockRow", A.stock > 0);
  document.getElementById("goalsHeldNum").textContent = "฿" + fmt(A.goals); vis("goalsHeldRow", A.goals > 0);
  document.getElementById("otherSavedNum").textContent = "฿" + fmt(A.rest); vis("otherSavedRow", A.rest > 0);
  document.getElementById("receivablesNum").textContent = "฿" + fmt(rc); vis("receivablesNum", rc > 0);
  document.getElementById("totalDebtsNum").textContent = "฿" + fmt(db); vis("totalDebtsNum", db > 0);
  const listEl = document.getElementById("accountsList");
  listEl.innerHTML = accounts.map(a => `
    <div class="account-row"><span class="acc-name">${escapeHtml(a.name)}</span><span class="mono">฿${fmt(balances.get(a.id) || 0)}</span></div>
  `).join("");
  if(!renderAccountsSummary._fromRender && typeof notifyVaultetViewChanged === "function"){
    notifyVaultetViewChanged("plan");
  }
}

// แถวรายการ (ใช้ทั้งหน้าหลักและแท็บ "รายการ") — แตะแถวเพื่อแก้ไข/ลบ
// ชื่อบัญชีที่ควรโชว์ในแถว: ไม่โชว์เมื่อมีบัญชีเดียว หรือเป็น "ไม่ระบุบัญชี" (ไม่ได้ให้ข้อมูลอะไร)
function accountNameForRow(accountId){
  if(accounts.length <= 1 || !accountId || accountId === UNASSIGNED_ACCOUNT_ID) return "";
  return accounts.find(a=>a.id===accountId)?.name || "";
}
// เงินให้ยืม (เก็บแยกจากรายการ) ดึงมาแสดงในหน้ารายการเท่านั้น ไม่นับเป็นรายจ่าย/ไม่อยู่ในข้อมูลรายการจริง
function loanListRows(q, allMonths){
  return loans.filter(l => l.date && (allMonths || monthKey(l.date) === selectedMonth) && (!q || (l.person||"").toLowerCase().includes(q) || (l.note||"").toLowerCase().includes(q)))
    .map(l => ({ id:"loan:"+l.id, type:"loan", date:l.date, amount:l.amount, category:"ให้ยืม "+(l.person||""), note:l.note||"", accountId:l.accountId }));
}
// ชุดไอคอนหมวดและประเภทรายการ (Style A, ds102) — ใช้ร่วมกันระหว่างรายการและฟอร์มเพิ่มรายการ
const VAULTET_CAT_IC = {
  food: '<path d="M7 3v7a2.2 2.2 0 004 0V3M9 10v11M16.5 3c-2 1.2-3 3.4-3 6.2V13h3M16.5 3v18"/>',
  cafe: '<path d="M4 9h12v4a5 5 0 01-5 5H9a5 5 0 01-5-5zM16 10h2a2 2 0 010 4h-2M8 3v3M12 3v3"/>',
  home: '<path d="M3 11l9-7 9 7v9H3zM10 20v-5h4v5"/>',
  bus: '<path d="M5 17V6a3 3 0 013-3h8a3 3 0 013 3v11zM5 11h14M8 20v-3M16 20v-3"/>',
  box: '<path d="M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10"/>',
  work: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 012-2h4a2 2 0 012 2v2M3 12h18"/>',
  spark: '<path d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9z"/><path d="M18.5 3.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
  care: '<path d="M12 20c4.5-2.6 7-6.2 7-10.5a4.2 4.2 0 00-7-3.1A4.2 4.2 0 005 9.5C5 13.8 7.5 17.4 12 20z"/><path d="M12 9.5v4.5M9.8 11.7h4.4"/>',
  heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.5-7 10-7 10z"/>',
  bag: '<path d="M5 8h14l-1 13H6zM9 8V6a3 3 0 016 0v2"/>',
  book: '<path d="M3 8l9-4 9 4-9 4zM7 10v5c3 2 7 2 10 0v-5"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
  gift: '<path d="M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-2-4-6-3-5 0M12 7c2-4 6-3 5 0"/>',
  game: '<path d="M6 9h12a3 3 0 013 3v2a3 3 0 01-5 2l-1-1H9l-1 1a3 3 0 01-5-2v-2a3 3 0 013-3zM8 11v3M6.5 12.5h3"/>',
  shield: '<path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z"/><path d="M12 8.5l2.2 3-2.2 3-2.2-3 2.2-3z"/>',
  treasure: '<circle cx="11" cy="13" r="6"/><path d="M11 10v6M8.8 11.7h3.2a1.3 1.3 0 010 2.6H9.6a1.3 1.3 0 000 2.6h3.2M18 4v3.5M16.25 5.75h3.5"/>',
  refund: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a5 5 0 010 10h-3"/>',
  withdraw: '<path d="M12 4v11M8 11l4 4 4-4"/><path d="M5 17v2a2 2 0 002 2h10a2 2 0 002-2v-2"/>',
  money: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  save: '<path d="M12 3l7 9-7 9-7-9z"/>',
  chart: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
  repeat: '<path d="M17 4l3 3-3 3"/><path d="M4 11V9a2 2 0 012-2h14"/><path d="M7 20l-3-3 3-3"/><path d="M20 13v2a2 2 0 01-2 2H4"/>',
  swap: '<path d="M7 10h13l-3.5-3.5M17 14H4l3.5 3.5"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  other: '<path d="M20.5 13.5l-7 7a2 2 0 01-2.8 0L3 12.8V4h8.8l8.7 8.7a2 2 0 010 2.8z"/><circle cx="7.5" cy="8.5" r="1.2"/>'
};
const VAULTET_CAT_RULES = [
  [/สมบัติ|ดันเจี้ยน|รางวัล|โชค/, "treasure"],
  [/สำรอง|ฉุกเฉิน/, "shield"],
  [/เงินคืน|คืนเงิน|ยืม/, "refund"],
  [/ถอนเงิน|ถอนออม/, "withdraw"],
  [/กิน|อาหาร|ข้าว|ขนม|ของกิน|มื้อ/, "food"],
  [/คาเฟ่|กาแฟ|ชา|เครื่องดื่ม|น้ำดื่ม/, "cafe"],
  [/หอ|บ้าน|เช่า|น้ำ|ไฟ|ค่าห้อง/, "home"],
  [/เดินทาง|รถ|น้ำมัน|bts|mrt|แท็กซี่|วิน/i, "bus"],
  [/จำเป็น|ของใช้|ซักผ้า/, "box"],
  [/งาน|ออฟฟิศ|โปรเจกต์|ฟรีแลนซ์/, "work"],
  [/ฟุ่มเฟือย|ของเล่น|พิเศษ/, "spark"],
  [/ดูแลตัวเอง|ตัดผม|สกินแคร์|เสริมสวย|บำรุง/, "care"],
  [/สุขภาพ|ยา|หมอ|โรงพยาบาล|ฟิตเนส/, "heart"],
  [/ช้อป|เสื้อ|ของชอบ|แต่งตัว|เครื่องสำอาง/, "bag"],
  [/เรียน|หนังสือ|คอร์ส|ค่าเทอม|การศึกษา/, "book"],
  [/โทรศัพท์|เน็ต|มือถือ|ค่าโทร|wifi/i, "phone"],
  [/ของขวัญ|ทำบุญ|บริจาค/, "gift"],
  [/เกม|หนัง|บันเทิง|เที่ยว|สตรีม/, "game"],
  [/เป้าหมาย/, "target"],
  [/ลงทุน|หุ้น|กองทุน/, "chart"]
];
function vaultetCatIcon(name, type){
  const n = String(name || "");
  for(const [re, k] of VAULTET_CAT_RULES) if(re.test(n)) return VAULTET_CAT_IC[k];
  if(type === "income") return /เงินเดือน|ค่าจ้าง|กยศ|ทุน|โบนัส|ขาย/.test(n) ? VAULTET_CAT_IC.money : VAULTET_CAT_IC.up;
  if(type === "saving") return VAULTET_CAT_IC.save;
  return VAULTET_CAT_IC.other;
}
window.vaultetCatIcon = vaultetCatIcon;

function txListHtml(list){
  const svgIcon = path => `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
  const txRow = (e, path, icTone, amtTone, title, sub, amount) => `<li class="v-tx" data-id="${e.id}">
      <span class="v-tx-ic ${icTone}">${svgIcon(path)}</span>
      <div class="v-tx-main"><div class="v-tx-t">${title}</div>${sub?`<div class="v-tx-s">${sub}</div>`:""}</div>
      <span class="v-tx-a v-sens v-tone-${amtTone}">${amount}</span>
    </li>`;
  const rows = [];
  let lastDate = null;
  list.forEach(e => {
    if(e.date !== lastDate){ lastDate = e.date; rows.push(`<li class="v-day">${dayHeading(e.date)}</li>`); }
    const note = e.note ? escapeHtml(e.note) : "";
    if(e.type === "loan"){
      const accName = accountNameForRow(e.accountId);
      const sub = [accName ? escapeHtml(accName) : "", note].filter(Boolean).join(" · ");
      rows.push(txRow(e, VAULTET_CAT_IC.arrowRight, "v-tone-xfer", "xfer", escapeHtml(e.category) + ' <span class="v-tx-tag">ไม่นับเป็นรายจ่าย</span>', sub, "฿"+fmt(e.amount)));
    }else if(e.type === "transfer"){
      const fromName = accounts.find(a=>a.id===e.fromAccountId)?.name || "บัญชีที่ถูกลบ";
      const toName = accounts.find(a=>a.id===e.toAccountId)?.name || "บัญชีที่ถูกลบ";
      rows.push(txRow(e, VAULTET_CAT_IC.swap, "v-tone-xfer", "xfer", "โอนเงิน", `${escapeHtml(fromName)} → ${escapeHtml(toName)}${note ? " · "+note : ""}`, "฿"+fmt(e.amount)));
    }else{
      const tone = e.type==="income" ? "in" : e.type==="saving" ? "save" : "out";
      const sign = e.type==="income" ? "+" : e.type==="saving" ? "" : "−";
      const iconPath = e.recurringId ? VAULTET_CAT_IC.repeat : vaultetCatIcon(e.category || "", e.type);
      const icTone = e.recurringId ? "v-ic-rec" : `v-tone-${tone}`;
      const accName = accountNameForRow(e.accountId);
      const sub = [accName ? escapeHtml(accName) : "", note].filter(Boolean).join(" · ");
      const noCount = isLoanRepaymentIncome(e) ? ' <span class="v-tx-tag">ไม่นับเป็นรายรับ</span>' : "";
      rows.push(txRow(e, iconPath, icTone, tone, escapeHtml(e.category) + noCount, sub, `${sign}฿${fmt(e.amount)}`));
    }
  });
  return `<ul class="v-txlist">${rows.join("")}</ul>`;
}
function bindTxRows(container){
  container.querySelectorAll(".v-tx").forEach(li => {
    li.addEventListener("click", () => {
      if(String(li.dataset.id).startsWith("loan:")){ document.getElementById("manageLoansBtn")?.click(); return; }
      const entry = entries.find(e => e.id === li.dataset.id);
      if(entry) openForm(entry);
    });
  });
}
// ลบรายการ (เรียกจากปุ่ม "ลบรายการนี้" ในหน้าแก้ไข)
async function deleteEntryById(id){
  const target = entries.find(e => e.id === id);
  if(!target) return;
  if(target.source === "loan_repayment"){
    const result = await deleteLoanRepayment(target.loanId, target.repaymentId);
    if(!result.ok && result.error !== "cancelled") showToast("ลบเงินคืนไม่สำเร็จ");
    return;
  }
  // รายการ "ขายหุ้น": ลบรายการแล้วต้องลบบันทึกการขายในพอร์ตด้วย ไม่งั้นพอร์ตยังนับว่าขายไปแล้ว
  try{
    const sells = JSON.parse(localStorage.getItem("vaultet_portfolio_sells_v1") || "[]");
    if(Array.isArray(sells) && sells.some(x => x.entryId === id)) localStorage.setItem("vaultet_portfolio_sells_v1", JSON.stringify(sells.filter(x => x.entryId !== id)));
  }catch(e){}
  syncStudentLoanEntry(target, {...target, type:"__deleted__", category:""});
  entries = entries.filter(e => e.id !== id);
  saveEntries();
  render();
}
