// Vaultet — app/17-rhythm.js : ระบบเลเวล เควสสัปดาห์/เดือน หมุดหมาย จังหวะรายวัน แรงสั่น และชิป "จดบ่อย" (เฟส 2, ds99)
// คำนวณทุกอย่างจากข้อมูลจริงในเครื่อง ไม่มีตัวเลขหรือคะแนนปลอม · ปิดซ่อนได้ในหน้าตั้งค่า
(function(){
  const RHYTHM_KEY = "vaultet_rhythm_v1";
  const TPL_KEY = "vaultet_templates_v1";
  const DAY_MS = 86400000;
  const WEEK_LABELS = ["จ","อ","พ","พฤ","ศ","ส","อา"];
  const CHEV_SVG = '<svg class="v-q-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

  // แรงสั่นเบาๆ บนมือถือที่รองรับ (Android) — เงียบๆ ถ้าเครื่องไม่รองรับหรือปิดสั่นไว้
  window.vaultetHaptic = ms => { try{ if(navigator.vibrate) navigator.vibrate(ms || 12); }catch(e){} };

  const isIso = s => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
  const esc = s => escapeHtml(String(s == null ? "" : s));
  function readRhythm(){
    try{
      const raw = JSON.parse(localStorage.getItem(RHYTHM_KEY) || "null");
      const o = raw && typeof raw === "object" ? raw : {};
      return {
        noSpendDays: Array.isArray(o.noSpendDays) ? [...new Set(o.noSpendDays.filter(isIso))].sort() : [],
        hidden: !!o.hidden,
        open: !!o.open,
        seenQuests: Array.isArray(o.seenQuests) ? o.seenQuests.filter(x => typeof x === "string") : null,
        seenLevel: Number.isFinite(Number(o.seenLevel)) && o.seenLevel != null ? Number(o.seenLevel) : null
      };
    }catch(e){
      return { noSpendDays: [], hidden: false, open: false, seenQuests: null, seenLevel: null };
    }
  }
  function writeRhythm(st){
    try{ localStorage.setItem(RHYTHM_KEY, JSON.stringify(st)); }catch(e){}
  }

  function rankTitle(lv){
    if(lv <= 2) return "เริ่มต้นวางระบบ";
    if(lv <= 4) return "รักษาวินัยได้ดี";
    if(lv <= 7) return "คุมเกมการเงิน";
    if(lv <= 11) return "วางรากฐานมั่นคง";
    return "เชี่ยวชาญการเงิน";
  }

  function levelFromExp(totalExp){
    let level = 1, rem = Math.max(0, Math.floor(totalExp));
    while(true){
      const need = Math.min(1000, level * 200);
      if(rem < need) return { level, expInLevel: rem, expForNext: need, expPct: Math.round(rem / need * 100), totalExp: Math.max(0, Math.floor(totalExp)) };
      rem -= need;
      level++;
    }
  }

  function weekStartISO(iso){
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(y, m - 1, d, 12);
    const off = (dt.getDay() + 6) % 7;
    dt.setDate(dt.getDate() - off);
    const p = n => String(n).padStart(2, "0");
    return `${dt.getFullYear()}-${p(dt.getMonth() + 1)}-${p(dt.getDate())}`;
  }

  function dayDiff(a, b){
    const [y1, m1, d1] = a.split("-").map(Number);
    const [y2, m2, d2] = b.split("-").map(Number);
    return Math.round((new Date(y2, m2 - 1, d2, 12) - new Date(y1, m1 - 1, d1, 12)) / DAY_MS);
  }

  function monthDiff(a, b){
    const [y1, m1] = a.split("-").map(Number);
    const [y2, m2] = b.split("-").map(Number);
    return (y2 - y1) * 12 + (m2 - m1);
  }

  function computeBestRun(sortedList, diffFn){
    let best = 0, cur = 0, prev = null;
    for(const item of sortedList){
      if(prev !== null && diffFn(prev, item) === 1) cur++;
      else cur = 1;
      if(cur > best) best = cur;
      prev = item;
    }
    return best;
  }

  function computeVaultetRhythm(){
    const st = readRhythm();
    const today = todayISO();
    const mk = monthKey(today);

    // ถ้าวันไหนมีจดรายจ่ายแล้ว ให้เอาสถานะ "ไม่เสียเงิน" ของวันนั้นออกเองตามความจริง
    const expenseDays = new Set();
    const entriesByDay = new Map();
    const savingMonths = new Set();
    const caredDays = new Set();
    let monthSavingCents = 0, todaySpentCents = 0, hasExpenseToday = false, hasGoalContributionThisMonth = false;

    for(const e of entries){
      if(!e || !isIso(e.date)) continue;
      caredDays.add(e.date);
      if(!entriesByDay.has(e.date)) entriesByDay.set(e.date, []);
      entriesByDay.get(e.date).push(e);
      if(e.type === "expense"){
        expenseDays.add(e.date);
        if(e.date === today){ hasExpenseToday = true; todaySpentCents += toCents(e.amount); }
      }else if(e.type === "saving" && toCents(e.amount) > 0){
        savingMonths.add(monthKey(e.date));
        if(monthKey(e.date) === mk){
          monthSavingCents += toCents(e.amount);
          if(e.goalId) hasGoalContributionThisMonth = true;
        }
      }
    }
    for(const l of loans){ if(l && isIso(l.date)) caredDays.add(l.date); }

    const cleanedNoSpend = st.noSpendDays.filter(d => !expenseDays.has(d));
    if(cleanedNoSpend.length !== st.noSpendDays.length){
      st.noSpendDays = cleanedNoSpend;
      writeRhythm(st);
    }
    const noSpendSet = new Set(st.noSpendDays);
    for(const d of st.noSpendDays) caredDays.add(d);

    const sortedDays = [...caredDays].sort();
    const bestStreak = computeBestRun(sortedDays, dayDiff);
    let streak = 0;
    let cursor = caredDays.has(today) ? today : addDaysISO(today, -1);
    while(caredDays.has(cursor)){ streak++; cursor = addDaysISO(cursor, -1); }

    const weekMon = weekStartISO(today);
    const weekDays = WEEK_LABELS.map((label, i) => {
      const iso = addDaysISO(weekMon, i);
      return { iso, label, done: caredDays.has(iso), isToday: iso === today, isFuture: iso > today };
    });
    const caredThisWeek = weekDays.filter(w => !w.isFuture && w.done).length;

    const essSet = new Set(typeof getEmergencyEssentialCategories === "function" ? getEmergencyEssentialCategories() : []);
    let controlledThisWeek = 0;
    for(const w of weekDays){
      if(w.isFuture || !w.done) continue;
      if(noSpendSet.has(w.iso)){ controlledThisWeek++; continue; }
      const exps = (entriesByDay.get(w.iso) || []).filter(e => e.type === "expense");
      if(!exps.length || exps.every(e => essSet.has(e.category))) controlledThisWeek++;
    }

    const bs = computeBudgetSummary(mk, "expense");
    const sv = computeBudgetSummary(mk, "saving");
    const dailyQuota = (bs.budgetCount > 0 && bs.remainingDays > 0 && bs.totalRemaining > 0)
      ? Math.round(bs.totalRemaining / bs.remainingDays)
      : null;

    const weekly = [
      {
        id: `w:${weekMon}:rhythm`, title: "ดูแลการเงิน 5 วัน",
        sub: "จดรายการหรือปิดวันไม่เสียเงิน",
        cur: Math.min(5, caredThisWeek), target: 5,
        pct: Math.min(100, Math.round(caredThisWeek / 5 * 100)),
        done: caredThisWeek >= 5, exp: 40,
        status: caredThisWeek >= 5 ? "ผ่านแล้ว" : `${caredThisWeek}/5 วัน`
      },
      {
        id: `w:${weekMon}:control`, title: "วันคุมจ่าย 3 วัน",
        sub: "ไม่เสียเงิน หรือใช้เฉพาะหมวดจำเป็น",
        cur: Math.min(3, controlledThisWeek), target: 3,
        pct: Math.min(100, Math.round(controlledThisWeek / 3 * 100)),
        done: controlledThisWeek >= 3, exp: 40,
        status: controlledThisWeek >= 3 ? "ผ่านแล้ว" : `${controlledThisWeek}/3 วัน`
      }
    ];

    const monthly = [];
    if(sv.budgetCount > 0){
      const done = sv.totalSpent >= sv.totalBudget;
      monthly.push({
        id: `m:${mk}:save`, title: "ออมครบเป้าเดือนนี้",
        sub: "ตามเป้าออมที่ตั้งไว้ในงบเดือนนี้",
        pct: Math.min(100, Math.round(sv.totalSpent / Math.max(1, sv.totalBudget) * 100)),
        done, exp: 100,
        status: done ? "ผ่านแล้ว" : `฿${fmt(sv.totalSpent)} / ฿${fmt(sv.totalBudget)}`
      });
    }else{
      const done = monthSavingCents > 0;
      monthly.push({
        id: `m:${mk}:save`, title: "ออมหรือลงทุนเดือนนี้",
        sub: "มีรายการออมหรือลงทุนอย่างน้อย 1 ครั้ง",
        pct: done ? 100 : 0, done, exp: 100,
        status: done ? "ผ่านแล้ว" : "ยังไม่มีรายการออม"
      });
    }

    const goalsList = (typeof readGoals === "function" ? readGoals() : []).filter(g => g && g.name);
    if(goalsList.length > 0){
      monthly.push({
        id: `m:${mk}:goal`, title: "เติมเงินเข้าเป้าหมาย",
        sub: "เติมเป้าหมายที่ตั้งไว้อย่างน้อย 1 ครั้ง",
        pct: hasGoalContributionThisMonth ? 100 : 0,
        done: hasGoalContributionThisMonth, exp: 100,
        status: hasGoalContributionThisMonth ? "ผ่านแล้ว" : "0/1 ครั้ง"
      });
    }

    if(recurringExpenses.some(r => r.status === "active")){
      const ov = getUpcomingSummary().overdue;
      const done = ov === 0;
      monthly.push({
        id: `m:${mk}:bills`, title: "ไม่มียอดค้างจ่าย",
        sub: "เคลียร์รายการจ่ายประจำให้ทันกำหนด",
        pct: done ? 100 : 0, done, exp: 100,
        status: done ? "ผ่านแล้ว" : `ค้างจ่าย ฿${fmt(ov)}`
      });
    }

    if(bs.budgetCount > 0){
      const safeCount = Math.max(0, bs.budgetCount - bs.overCount);
      const done = bs.overCount === 0 && bs.totalSpent > 0;
      monthly.push({
        id: `m:${mk}:budget`, title: "คุมงบรายจ่ายในกรอบ",
        sub: "ไม่เกินงบในทุกหมวดที่ตั้งไว้",
        pct: done ? 100 : Math.round(safeCount / bs.budgetCount * 100),
        done, exp: 100,
        status: done ? "ผ่านแล้ว" : (bs.overCount > 0 ? `เกินงบ ${bs.overCount} หมวด` : "รอบันทึกรายจ่าย")
      });
    }

    const ef = computeEmergencyFund();
    const emMonths = Math.max(0, Number(ef.reserveCoverageMonths) || 0);
    const sortedSavMonths = [...savingMonths].sort();
    const bestSavMonths = computeBestRun(sortedSavMonths, monthDiff);
    const goalDoneCount = goalsList.filter(g => Number(g.target) > 0 && goalSaved(g) >= Number(g.target)).length;

    const milestones = [
      ...[7, 30, 90].map(t => ({
        id: `ms:streak:${t}`, title: `ดูแลการเงินต่อเนื่อง ${t} วัน`,
        pct: Math.min(100, Math.round(bestStreak / t * 100)),
        done: bestStreak >= t, exp: 150,
        status: bestStreak >= t ? "ผ่านแล้ว" : `${bestStreak}/${t} วัน`
      })),
      ...[1, 3, 6].map(t => ({
        id: `ms:ef:${t}`, title: `เงินสำรองครบ ${t} เดือน`,
        pct: Math.min(100, Math.round(emMonths / t * 100)),
        done: emMonths >= t, exp: 150,
        status: emMonths >= t ? "ผ่านแล้ว" : `${emMonths.toFixed(1)}/${t} เดือน`
      })),
      ...[3, 6, 12].map(t => ({
        id: `ms:savm:${t}`, title: `ออมต่อเนื่อง ${t} เดือนติด`,
        pct: Math.min(100, Math.round(bestSavMonths / t * 100)),
        done: bestSavMonths >= t, exp: 150,
        status: bestSavMonths >= t ? "ผ่านแล้ว" : `${bestSavMonths}/${t} เดือน`
      })),
      {
        id: "ms:goal:1", title: "เก็บครบเป้าหมายแรก",
        pct: goalDoneCount >= 1 ? 100 : (goalsList.length ? Math.min(99, Math.max(...goalsList.map(g => Number(g.target) > 0 ? Math.round(goalSaved(g) / Number(g.target) * 100) : 0))) : 0),
        done: goalDoneCount >= 1, exp: 150,
        status: goalDoneCount >= 1 ? "ผ่านแล้ว" : (goalsList.length ? `${goalDoneCount}/1 เป้า` : "ยังไม่มีเป้าหมาย")
      }
    ];

    const pastSavingMonths = sortedSavMonths.filter(m => m < mk).length;
    const weeklyDone = weekly.filter(q => q.done).length;
    const monthlyDone = monthly.filter(q => q.done).length;
    const milestonesDone = milestones.filter(q => q.done).length;
    const totalExp = caredDays.size * 10 + pastSavingMonths * 60 + weeklyDone * 40 + monthlyDone * 100 + milestonesDone * 150;
    const lv = levelFromExp(totalExp);
    const activeQuests = [...weekly, ...monthly];
    const doneQuestIds = [...activeQuests, ...milestones].filter(q => q.done).map(q => q.id);

    return {
      today, mk, hidden: st.hidden, open: st.open,
      hasExpenseToday, noSpendToday: noSpendSet.has(today),
      todaySpent: todaySpentCents / 100, dailyQuota,
      streak, bestStreak, weekDays,
      weekly, monthly, milestones,
      nextMilestones: milestones.filter(m => !m.done).sort((a, b) => b.pct - a.pct).slice(0, 2),
      doneQ: weeklyDone + monthlyDone, totalQ: activeQuests.length,
      milestonesDone, milestonesTotal: milestones.length,
      doneQuestIds, rank: rankTitle(lv.level),
      ...lv
    };
  }
  window.computeVaultetRhythm = computeVaultetRhythm;

  function ensureBaseline(){
    const st = readRhythm();
    if(st.seenQuests !== null && st.seenLevel !== null) return;
    const r = computeVaultetRhythm();
    st.seenQuests = r.doneQuestIds;
    st.seenLevel = r.level;
    writeRhythm(st);
  }

  window.vaultetCheckQuestProgress = function(){
    const st = readRhythm();
    const r = computeVaultetRhythm();
    if(st.seenQuests === null || st.seenLevel === null){
      st.seenQuests = r.doneQuestIds;
      st.seenLevel = r.level;
      writeRhythm(st);
      return { levelUp: null, newQuest: null, streak: r.streak };
    }
    const prevSet = new Set(st.seenQuests);
    const allItems = [...r.weekly, ...r.monthly, ...r.milestones];
    const newlyDone = allItems.find(q => q.done && !prevSet.has(q.id));
    const levelUp = r.level > st.seenLevel ? r.level : null;
    if(newlyDone || levelUp || r.doneQuestIds.some(id => !prevSet.has(id))){
      st.seenQuests = [...new Set([...st.seenQuests, ...r.doneQuestIds])];
      st.seenLevel = Math.max(st.seenLevel, r.level);
      writeRhythm(st);
    }
    if(levelUp) window.vaultetHaptic(24);
    else if(newlyDone) window.vaultetHaptic(18);
    return { levelUp, newQuest: newlyDone ? newlyDone.title : null, streak: r.streak };
  };

  window.vaultetRhythmPrefs = {
    isShown: () => !readRhythm().hidden,
    setShown: on => {
      const st = readRhythm();
      st.hidden = !on;
      writeRhythm(st);
      renderQuestCard();
    }
  };

  // ---------- วางการ์ด #questCard ใต้การ์ดงบเดือนนี้ ----------
  function ensureCard(){
    let card = document.getElementById("questCard");
    if(card) return card;
    const budget = document.getElementById("budgetDashboardCard");
    const home = document.getElementById("ux-home");
    if(!home) return null;
    card = document.createElement("section");
    card.className = "v-card v-q-card is-collapsed";
    card.id = "questCard";
    card.tabIndex = 0;
    card.setAttribute("role", "group");
    if(budget && budget.parentElement) budget.after(card);
    else home.append(card);

    let timer = 0;
    const calm = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const applyFold = (open, animate) => {
      const body = document.getElementById("questCardBody");
      card.setAttribute("aria-expanded", open ? "true" : "false");
      if(!body || !animate || calm()){
        clearTimeout(timer);
        if(body){ body.classList.remove("is-anim"); body.style.height = ""; body.style.transition = ""; }
        card.classList.toggle("is-collapsed", !open);
        return;
      }
      const from = open ? 0 : body.offsetHeight;
      card.classList.remove("is-collapsed");
      const to = open ? body.scrollHeight : 0;
      body.classList.add("is-anim");
      body.style.transition = "none";
      body.style.height = from + "px";
      void body.offsetHeight;
      body.style.transition = "height .25s ease";
      body.style.height = to + "px";
      clearTimeout(timer);
      timer = setTimeout(() => {
        body.classList.remove("is-anim");
        body.style.height = "";
        body.style.transition = "";
        card.classList.toggle("is-collapsed", !open);
      }, 280);
    };
    const toggleFold = () => {
      const st = readRhythm();
      st.open = !st.open;
      writeRhythm(st);
      applyFold(st.open, true);
    };
    card.addEventListener("click", e => {
      const ns = e.target.closest("#vNoSpendBtn");
      if(ns){
        e.stopPropagation();
        toggleNoSpendToday();
        return;
      }
      if(e.target.closest("a, button, input, select")) return;
      toggleFold();
    });
    card.addEventListener("keydown", e => {
      if(e.target === card && (e.key === "Enter" || e.key === " ")){ e.preventDefault(); toggleFold(); }
    });
    return card;
  }

  function toggleNoSpendToday(){
    const today = todayISO();
    if(entries.some(e => e.type === "expense" && e.date === today)) return;
    const st = readRhythm();
    const had = st.noSpendDays.includes(today);
    st.noSpendDays = had ? st.noSpendDays.filter(d => d !== today) : [...st.noSpendDays, today].sort();
    writeRhythm(st);
    window.vaultetHaptic(12);
    renderQuestCard();
    if(typeof vaultetSnack !== "function") return;
    if(had){
      vaultetSnack("ยกเลิกสถานะไม่เสียเงินวันนี้แล้ว", { duration: 2200 });
      return;
    }
    const prog = window.vaultetCheckQuestProgress();
    const msg = prog.levelUp
      ? `ปิดวันไม่เสียเงินแล้ว · อัปเป็น Lv.${prog.levelUp}`
      : prog.newQuest
        ? `ปิดวันไม่เสียเงินแล้ว · ผ่านเควส ${prog.newQuest}`
        : `ปิดวันไม่เสียเงินแล้ว · ต่อเนื่อง ${prog.streak} วัน`;
    vaultetSnack(msg, { duration: 2800 });
  }

  function questRowHtml(q){
    return `<div class="v-q-row${q.done ? " is-done" : ""}">
      <div class="v-q-rtop">
        <span class="v-q-title">${esc(q.title)}</span>
        <span class="v-q-st">${esc(q.status)}</span>
      </div>
      <div class="v-bar v-bar-xs"><i style="width:${q.pct}%;background:${q.done ? "var(--v-accent)" : "var(--v-save)"}"></i></div>
      ${q.sub ? `<div class="v-q-sub">${esc(q.sub)} <span class="v-q-exp">+${q.exp} EXP</span></div>` : `<div class="v-q-sub"><span class="v-q-exp">+${q.exp} EXP</span></div>`}
    </div>`;
  }

  function renderQuestCard(){
    const card = ensureCard();
    if(!card) return;
    const r = computeVaultetRhythm();
    if(r.hidden){ card.hidden = true; return; }
    card.hidden = false;
    card.classList.toggle("is-collapsed", !r.open);
    card.setAttribute("aria-expanded", r.open ? "true" : "false");
    const todayLine = r.dailyQuota != null
      ? `วันนี้ใช้ ฿${fmt(r.todaySpent)} · โควตา ฿${fmt(r.dailyQuota)}/วัน`
      : `วันนี้ใช้ ฿${fmt(r.todaySpent)}`;
    const noSpendBtn = !r.hasExpenseToday
      ? `<button type="button" class="v-q-ns${r.noSpendToday ? " is-on" : ""}" id="vNoSpendBtn" aria-pressed="${r.noSpendToday ? "true" : "false"}">${r.noSpendToday ? "ปิดวันแล้ว" : "ไม่เสียเงินวันนี้"}</button>`
      : "";
    const weekHtml = r.weekDays.map(w => `<span class="v-q-day${w.done ? " is-done" : ""}${w.isToday ? " is-today" : ""}${w.isFuture ? " is-fut" : ""}" aria-label="${w.label}${w.done ? " ดูแลแล้ว" : ""}">${w.label}</span>`).join("");
    const msHtml = r.nextMilestones.length
      ? r.nextMilestones.map(questRowHtml).join("")
      : `<div class="v-q-sub">ผ่านหมุดหมายครบทุกด่านแล้ว</div>`;

    card.innerHTML = `
      <div class="v-q-top">
        <div class="v-q-headl">
          <span class="v-q-lv">Lv.${r.level}</span>
          <span class="v-q-rank">${esc(r.rank)}</span>
          <span class="v-q-streak">ต่อเนื่อง ${r.streak} วัน</span>
        </div>
        <div class="v-q-headr">
          <span class="v-q-cnt">เควส ${r.doneQ}/${r.totalQ}</span>
          ${CHEV_SVG}
        </div>
      </div>
      <div class="v-bar v-q-bar"><i style="width:${r.expPct}%;background:var(--v-accent)"></i></div>
      <div class="v-q-today">
        <span class="v-q-tinfo">${todayLine}</span>
        ${noSpendBtn}
      </div>
      <div class="v-q-week" aria-label="จังหวะสัปดาห์นี้">${weekHtml}</div>
      <div class="v-q-body" id="questCardBody">
        <div class="v-q-group">
          <div class="v-q-ghead">เควสสัปดาห์นี้</div>
          ${r.weekly.map(questRowHtml).join("")}
        </div>
        <div class="v-q-group">
          <div class="v-q-ghead">เควสเดือนนี้</div>
          ${r.monthly.map(questRowHtml).join("")}
        </div>
        <div class="v-q-group">
          <div class="v-q-ghead"><span>หมุดหมายถัดไป</span><span class="v-q-gcnt">ผ่านแล้ว ${r.milestonesDone}/${r.milestonesTotal}</span></div>
          ${msHtml}
        </div>
        <div class="v-q-foot">EXP ${fmt(r.expInLevel)} / ${fmt(r.expForNext)} สู่อีกระดับ</div>
      </div>`;
  }
  window.renderQuestCard = renderQuestCard;
  ensureBaseline();
  registerViewRenderer("home", renderQuestCard);

  // ---------- ชิป "จดบ่อย" ในหน้าเพิ่มรายการ ----------
  function ensureFreqHost(){
    let head = document.getElementById("freqHead");
    let row = document.getElementById("freqRow");
    if(head && row) return { head, row };
    const tplHead = document.getElementById("tplHead");
    if(!tplHead || !tplHead.parentElement) return null;
    head = document.createElement("div");
    head.className = "v-section-head"; head.id = "freqHead"; head.hidden = true;
    head.innerHTML = '<span class="v-label">จดบ่อย</span>';
    row = document.createElement("div");
    row.className = "v-chips"; row.id = "freqRow"; row.hidden = true;
    tplHead.before(head, row);
    row.addEventListener("click", e => {
      const b = e.target.closest("[data-freq-i]");
      if(!b) return;
      const item = (row._items || [])[Number(b.dataset.freqI)];
      if(!item) return;
      selectedCategory = item.category;
      orphanCategory = null;
      const amtEl = document.getElementById("amount");
      if(amtEl){ amtEl.value = String(item.amount); amtEl.dispatchEvent(new Event("input", { bubbles: true })); }
      const noteEl = document.getElementById("note");
      if(noteEl) noteEl.value = item.note || "";
      const accEl = document.getElementById("entryAccount");
      if(accEl && item.accountId && [...accEl.options].some(o => o.value === item.accountId)){
        accEl.value = item.accountId;
        accEl.dispatchEvent(new Event("change", { bubbles: true }));
      }
      renderCatGrid();
      window.vaultetHaptic(8);
    });
    return { head, row };
  }

  function renderFreqChips(){
    const host = ensureFreqHost();
    if(!host) return;
    if(editingId || formType === "transfer"){
      host.head.hidden = true; host.row.hidden = true; host.row._items = [];
      return;
    }
    const cutoff = addDaysISO(todayISO(), -30);
    const cats = new Set(CATS_BY_TYPE[formType] || []);
    let tpls = [];
    try{ const raw = JSON.parse(localStorage.getItem(TPL_KEY) || "[]"); if(Array.isArray(raw)) tpls = raw; }catch(e){}
    const tplSet = new Set(tpls.filter(t => t && t.type === formType).map(t => `${t.category}|${toCents(t.amount)}`));

    const map = new Map();
    for(const e of entries){
      if(!e || e.type !== formType || e.source || e.recurringId) continue;
      if(!isIso(e.date) || e.date < cutoff) continue;
      if(e.category === GOAL_CAT || e.category === WITHDRAW_CAT || !cats.has(e.category)) continue;
      const cents = toCents(e.amount);
      if(cents <= 0 || tplSet.has(`${e.category}|${cents}`)) continue;
      const note = String(e.note || "").trim();
      const k = `${e.category}|${cents}|${note.toLowerCase()}`;
      const prev = map.get(k);
      if(prev){
        prev.count++;
        if(e.date >= prev.date){ prev.date = e.date; prev.accountId = e.accountId || prev.accountId; }
      }else{
        map.set(k, { category: e.category, amount: cents / 100, note, accountId: e.accountId || "", count: 1, date: e.date });
      }
    }
    const items = [...map.values()]
      .filter(x => x.count >= 2)
      .sort((a, b) => (b.count - a.count) || b.date.localeCompare(a.date))
      .slice(0, 4);

    host.row._items = items;
    if(!items.length){
      host.head.hidden = true; host.row.hidden = true; host.row.innerHTML = "";
      return;
    }
    host.head.hidden = false;
    host.row.hidden = false;
    host.row.innerHTML = items.map((x, i) => `<button type="button" class="v-chip v-freq-chip" data-freq-i="${i}">${esc(x.note || x.category)} ฿${fmt(x.amount)}</button>`).join("");
  }

  const _openForm = openForm;
  openForm = function(){
    const r = _openForm.apply(this, arguments);
    try{ renderFreqChips(); }catch(e){ console.error(e); }
    return r;
  };
  const _setFormType = setFormType;
  setFormType = function(){
    const r = _setFormType.apply(this, arguments);
    try{ renderFreqChips(); }catch(e){ console.error(e); }
    return r;
  };
})();
