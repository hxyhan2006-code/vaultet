// Vaultet — app/17-rhythm.js : ตรรกะเลเวล เควสสัปดาห์/เดือน หมุดหมาย จังหวะรายวัน แรงสั่น และชิป "จดบ่อย" (เฟส 2, ds99)
// คำนวณทุกอย่างจากข้อมูลจริงในเครื่อง ไม่มีตัวเลขหรือคะแนนปลอม · หน้าตาของหน้าเกมอยู่ที่ app/17b-game.js (ds100)
(function(){
  const RHYTHM_KEY = "vaultet_rhythm_v1";
  const TPL_KEY = "vaultet_templates_v1";
  const DAY_MS = 86400000;
  const WEEK_LABELS = ["จ","อ","พ","พฤ","ศ","ส","อา"];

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
    return lv<=2?"เริ่มเดินทาง":lv<=4?"นักสำรวจ":lv<=7?"นักเดินทาง":lv<=11?"นักบุกเบิก":"ดาวนำทาง";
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
      if(!e || !isIso(e.date)||e.date>today) continue;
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
    for(const l of loans){ if(l && l.date<=today && isIso(l.date)) caredDays.add(l.date); }

    const cleanedNoSpend = st.noSpendDays.filter(d => !expenseDays.has(d));
    if(cleanedNoSpend.length !== st.noSpendDays.length){
      st.noSpendDays = cleanedNoSpend;
      writeRhythm(st);
    }
    const noSpendSet = new Set(st.noSpendDays);
    for(const d of st.noSpendDays) if(d<=today) caredDays.add(d);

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
    const goalNow=g=>Number(g.saved||0)+Math.max(0,entries.reduce((sum,e)=>{
      if(e.date>today||!g.id||e.goalId!==g.id)return sum;
      return sum+(e.type==="saving"?1:e.type==="income"&&e.category===WITHDRAW_CAT?-1:0)*toCents(e.amount);
    },0))/100;
    const goalDoneCount = goalsList.filter(g => Number(g.target) > 0 && goalNow(g) >= Number(g.target)).length;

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
        pct: goalDoneCount >= 1 ? 100 : (goalsList.length ? Math.min(99, Math.max(...goalsList.map(g => Number(g.target) > 0 ? Math.round(goalNow(g) / Number(g.target) * 100) : 0))) : 0),
        done: goalDoneCount >= 1, exp: 150,
        status: goalDoneCount >= 1 ? "ผ่านแล้ว" : (goalsList.length ? `${goalDoneCount}/1 เป้า` : "ยังไม่มีเป้าหมาย")
      }
    ];

    const legacyQuests=weekly.filter(q=>q.done).length*40+monthly.filter(q=>q.done).length*100;
    const review=weekly[1];
    const days=weekDays.filter(w=>w.done&&!w.isFuture&&(noSpendSet.has(w.iso)||entriesByDay.get(w.iso)?.some(e=>e.type==="expense"))).length;
    Object.assign(review,{id:"w:"+weekMon+":log",title:"ติดตามรายจ่าย 3 วัน",sub:"จดตามจริง หรือปิดวันเมื่อไม่มีรายจ่าย",cur:Math.min(3,days),pct:Math.min(100,Math.round(days*100/3)),done:days>=3,status:days>=3?"ผ่านแล้ว":days+"/3 วัน"});
    for(const q of monthly){
      q.exp=0;
      if(q.id.endsWith(":budget")||q.id.endsWith(":bills")){
        if(q.done) q.status="อยู่ในเกณฑ์ · ยังไม่จบรอบ";
        q.done=false;
        q.sub=q.id.endsWith(":budget")?"สรุปหลังสิ้นเดือน · 100 EXP เมื่ออยู่ในงบ":"สถานะปัจจุบัน · ตรวจบิลก่อนสิ้นเดือน";
      }
    }
    const logged=[...caredDays].filter(d=>monthKey(d)===mk).length;
    monthly.unshift({id:"m:"+mk+":log",title:"จดตามจริง 12 วัน",sub:"ไม่ต้องติดกัน",pct:Math.min(100,Math.round(logged*100/12)),done:logged>=12,exp:100,status:logged+"/12 วัน"});
    const pastSavingMonths = sortedSavMonths.filter(m => m < mk).length;
    const weeklyDone = weekly.filter(q => q.done).length;
    const monthlyDone = monthly.filter(q => q.exp && q.done).length;
    // รางวัลครั้งเดียวต่อรหัส เก็บแยกจากความคืบหน้าปัจจุบัน
    const key="vaultet_awards_v1";
    let rows=[];
    try{ rows=JSON.parse(localStorage.getItem(key)||"[]"); }catch{}
    const awards=new Map((Array.isArray(rows)?rows:[]).filter(x=>x&&typeof x.id==="string"&&Number.isSafeInteger(x.exp)&&x.exp>=0&&x.exp<=100000000).map(x=>[x.id,x]));
    const initial=awards.size;
    const earn=(id,exp)=>{ if(!awards.has(id)) awards.set(id,{id,exp,recorded:today}); };
    if(!initial&&st.seenLevel==null) earn("legacy",0);
    const weeks=new Map(),months=new Map();
    for(const d of caredDays){
      const wk=weekStartISO(d),month=monthKey(d);
      const group=weeks.get(wk)||{logged:0,expenses:0};
      group.logged++;
      if(noSpendSet.has(d)||entriesByDay.get(d)?.some(e=>e.type==="expense"))group.expenses++;
      weeks.set(wk,group);
      months.set(month,(months.get(month)||0)+1);
    }
    for(const [wk,g] of weeks){
      if(g.logged>=5)earn("w:"+wk+":rhythm",40);
      if(g.expenses>=3)earn("w:"+wk+":log",40);
    }
    for(const [month,n] of months) if(n>=12)earn("m:"+month+":log",100);
    for(const day of caredDays) earn("day:"+day,10);
    const legacy=st.seenLevel!=null&&!initial;
    for(const q of [...weekly,...monthly,...milestones]){
      if(q.done&&q.exp&&!(q.id.startsWith("ms:ef")&&entries.some(e=>e.date>today))) earn(q.id,q.exp);
      if(q.id.startsWith("ms:")&&awards.has(q.id)&&!q.done){
        q.status="เคยผ่าน · ตอนนี้ "+q.status;
        q.done=true;
      }
    }
    // ตรวจงบเฉพาะรอบที่ปิดแล้ว และมีรายจ่ายจริง
    for(const m of new Set(budgets.map(b=>b.month).filter(m=>m<mk))){
      const closed=computeBudgetSummary(m,"expense");
      if(closed.totalSpent>0&&!closed.overCount) earn("m:"+m+":budget",100);
    }
    const sum=()=>Array.from(awards.values()).reduce((s,a)=>s+a.exp,0);
    if(legacy){
      for(const id of st.seenQuests||[]){
        if(/^(ms:|w:|m:)/.test(id)) earn(id,id.startsWith("ms:")?150:id.startsWith("w:")?40:100);
      }
      const n=Math.max(0,Math.min(100000,st.seenLevel-1));
      const floor=n<5?n*(n+1)*100:2000+(n-4)*1000;
      const prior=caredDays.size*10+pastSavingMonths*60+legacyQuests+milestones.filter(q=>q.done).length*150;
      earn("legacy",Math.max(0,Math.max(floor,prior)-sum()));
    }
    if(initial!==awards.size){
      try{ localStorage.setItem(key,JSON.stringify([...awards.values()])); }catch{}
    }
    const milestonesDone=milestones.filter(q=>q.done).length;
    const totalExp=sum();
    const lv = levelFromExp(totalExp);
    const activeQuests = [...weekly, ...monthly.filter(q=>q.exp)];
    const doneQuestIds = [...activeQuests, ...milestones].filter(q => q.done).map(q => q.id);

    return {
      today, mk, hidden: st.hidden, open: st.open,
      hasExpenseToday, noSpendToday: noSpendSet.has(today),
      todaySpent: todaySpentCents / 100, dailyQuota,
      streak, bestStreak, weekDays,
      weekly, monthly, milestones, awards:[...awards.values()].filter(x=>x.exp),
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
    const allItems = [...r.weekly, ...r.monthly.filter(q=>q.exp), ...r.milestones];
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

  ensureBaseline();

  // ---------- ชิป "จดบ่อย" ในหน้าเพิ่มรายการ (ขั้นที่ 1) ----------
  function ensureFreqHost(){
    const hostWrap = document.getElementById("vFreqHost");
    let head = document.getElementById("freqHead");
    let row = document.getElementById("freqRow");
    if(head && row) return { hostWrap, head, row };
    head = document.createElement("div");
    head.className = "v-section-head"; head.id = "freqHead"; head.hidden = true;
    head.innerHTML = '<span class="v-label">จดบ่อย</span>';
    row = document.createElement("div");
    row.className = "v-chips"; row.id = "freqRow"; row.hidden = true;
    if(hostWrap){
      hostWrap.append(head, row);
    }else{
      const tplHead = document.getElementById("tplHead");
      if(!tplHead || !tplHead.parentElement) return null;
      tplHead.before(head, row);
    }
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
      if(typeof window.vaultetFormGo === "function") window.vaultetFormGo(2);
    });
    return { hostWrap, head, row };
  }

  function renderFreqChips(){
    const host = ensureFreqHost();
    if(!host) return;
    if(editingId || formType === "transfer"){
      if(host.hostWrap) host.hostWrap.hidden = true;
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
    const ranked = [...map.values()]
      .filter(x => x.count >= 2)
      .sort((a, b) => (b.count - a.count) || b.date.localeCompare(a.date));
    const perCat = new Map(), items = [];
    for(const x of ranked){
      const n = perCat.get(x.category) || 0;
      if(n >= 2) continue;
      perCat.set(x.category, n + 1);
      items.push(x);
      if(items.length >= 4) break;
    }

    host.row._items = items;
    if(!items.length){
      if(host.hostWrap) host.hostWrap.hidden = true;
      host.head.hidden = true; host.row.hidden = true; host.row.innerHTML = "";
      return;
    }
    if(host.hostWrap) host.hostWrap.hidden = false;
    host.head.hidden = false;
    host.row.hidden = false;
    host.row.innerHTML = items.map((x, i) => `<button type="button" class="v-chip v-freq-chip" data-freq-i="${i}">${esc(x.note || x.category)} <span class="v-freq-amt">฿${fmt(x.amount)}</span></button>`).join("");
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
