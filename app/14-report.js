// Vaultet — app/14-report.js : หน้ารายงานโฉมใหม่ v2 (ds104)
// กราฟแท่ง 6 ช่วงนิ่งด้านบน (ไม่กระโดด, แท่งไหลสมูท, สลับมุมมอง 6 ช่วง/รับ-จ่าย), เส้นเฉลี่ยพิกัดจริง,
// แถบสัดส่วนรวม + ลิสต์หมวด (แตะเปิดแผ่นล่าง app/14b-report-sheet.js), กล่องสรุป 2×2 สมดุล + แถวบริบทด้านล่าง
// คำนวณด้วยสูตรเดิม (computePeriodAnalysisForRange ฯลฯ) ไม่มีสูตรใหม่ที่ขัดกับของเดิม
(function(){
  const view = document.getElementById("ux-analysis");
  if(!view) return;
  const TH_SHORT = ["ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."];
  const TH_MONTH = ["มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน","กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"];
  const TYPES = { expense: "รายจ่าย", income: "รายรับ", saving: "ออม" };
  // สีหมวดตามประเภท: รายจ่ายเริ่มที่แดง รายรับเริ่มที่เขียว ออมเริ่มที่ฟ้า (ช่องสุดท้าย = อื่นๆ สีเทา)
  const PAL = { expense: [1,2,3,4,5,6], income: [4,5,3,2,1,6], saving: [5,4,3,2,1,6] };
  let CAT_COLORS = PAL.expense.map(i => "var(--v-cat-" + i + ")");
  const OTHER = [["today","วันนี้"],["3m","3 เดือนล่าสุด"],["6m","6 เดือนล่าสุด"],["all","ทั้งหมด"],["custom","กำหนดเอง"]];
  const CHEV_R = '<svg class="v-rcat-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  const K = "vaultet_ui_report_v1";
  const st = { mode: "month", off: 0, type: "expense", acc: "", other: "3m", cs: "", ce: "", chart: "single" };
  try{
    const s = JSON.parse(localStorage.getItem(K) || "{}");
    if(TYPES[s.type]) st.type = s.type;
    if(["week","month","year","other"].includes(s.mode)) st.mode = s.mode;
    if(s.other) st.other = s.other;
    if(["single","flow"].includes(s.chart)) st.chart = s.chart;
  }catch(e){}
  const save = () => { try{ localStorage.setItem(K, JSON.stringify({ mode: st.mode, type: st.type, other: st.other, chart: st.chart })); }catch(e){} };

  // ขอบขวาของหน้าต่าง 6 ช่วง: กดแท่งที่อยู่ในหน้าต่างจะไม่เลื่อนหนีนิ้ว, เลื่อนเฉพาะตอนกดเกินขอบ
  let winEnd = 0;
  function syncWindow(){
    if(st.mode === "other"){ winEnd = 0; return; }
    if(st.off > winEnd) winEnd = Math.min(0, st.off);
    else if(st.off < winEnd - 5) winEnd = Math.min(0, st.off + 1);
  }

  // ---------- วันที่ ----------
  const pad = n => String(n).padStart(2, "0");
  const isoOf = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const dOf = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d, 12); };
  const by = y => String(y + 543);
  const short = s => { const d = dOf(s); return d.getDate() + " " + TH_SHORT[d.getMonth()]; };
  function weekStart(d){ const x = new Date(d); const k = (x.getDay() + 6) % 7; x.setDate(x.getDate() - k); return x; }
  function rangeFor(mode, off){
    const now = new Date(); now.setHours(12, 0, 0, 0);
    if(mode === "week"){ const s = weekStart(now); s.setDate(s.getDate() + off * 7); const e = new Date(s); e.setDate(e.getDate() + 6); return { start: isoOf(s), end: isoOf(e) }; }
    if(mode === "month"){ const s = new Date(now.getFullYear(), now.getMonth() + off, 1, 12); return monthBoundsISO(s.getFullYear(), s.getMonth()); }
    if(mode === "year"){ const y = now.getFullYear() + off; return { start: y + "-01-01", end: y + "-12-31" }; }
    const t = todayISO();
    switch(st.other){
      case "today": return { start: t, end: t };
      case "3m": return { start: addDaysISO(t, -89), end: t };
      case "6m": return { start: addDaysISO(t, -179), end: t };
      case "custom": return { start: st.cs || t, end: st.ce || t };
      default: return { start: null, end: null };
    }
  }
  function labelFor(mode, off){
    const r = rangeFor(mode, off);
    if(mode === "week"){ const a = dOf(r.start), b = dOf(r.end); return a.getMonth() === b.getMonth() ? a.getDate() + "–" + b.getDate() + " " + TH_SHORT[b.getMonth()] + " " + by(b.getFullYear()).slice(-2) : short(r.start) + " – " + short(r.end); }
    if(mode === "month"){ const a = dOf(r.start); return TH_MONTH[a.getMonth()] + " " + by(a.getFullYear()); }
    if(mode === "year") return by(dOf(r.start).getFullYear());
    if(st.other === "custom") return short(r.start) + " – " + short(r.end) + " " + by(dOf(r.end).getFullYear()).slice(-2);
    return (OTHER.find(o => o[0] === st.other) || ["", "ทั้งหมด"])[1];
  }
  function prevRange(){
    if(st.mode !== "other") return rangeFor(st.mode, st.off - 1);
    const r = rangeFor("other", 0); if(!r.start || !r.end) return null;
    const n = daysBetweenInclusive(r.start, r.end);
    return { start: addDaysISO(r.start, -n), end: addDaysISO(r.start, -1) };
  }
  const prevName = () => st.mode === "week" ? "สัปดาห์ก่อน" : st.mode === "year" ? "ปีก่อน" : st.mode === "month" ? TH_SHORT[dOf(rangeFor("month", st.off - 1).start).getMonth()] : "ช่วงก่อนหน้า";
  function prevLabelFor(unit, off){
    if(unit === "week") return "สัปดาห์ก่อน";
    if(unit === "year") return "ปีก่อน";
    return TH_SHORT[dOf(rangeFor("month", off - 1).start).getMonth()];
  }
  const unitName = u => u === "week" ? "สัปดาห์" : u === "year" ? "ปี" : "เดือน";

  // ---------- ข้อมูล (สูตรเดียวกับของเดิม) ----------
  const inAcc = e => !st.acc || (e.accountId || UNASSIGNED_ACCOUNT_ID) === st.acc;
  const inRange = (e, r) => (!r.start || e.date >= r.start) && (!r.end || e.date <= r.end);
  const counts = (e, type) => e.type === type && !(type === "income" && (isLoanRepaymentIncome(e) || e.category === WITHDRAW_CAT));
  function rows(r, type){ return entries.filter(e => e.date && inAcc(e) && inRange(e, r) && counts(e, type)); }
  function total(r, type){ return rows(r, type).reduce((s, e) => s + toCents(e.amount), 0) / 100; }
  function byCat(r, type){
    const m = {};
    rows(r, type).forEach(e => {
      const k = e.category || "-";
      (m[k] = m[k] || { cat: k, c: 0, list: [] });
      m[k].c += toCents(e.amount);
      m[k].list.push(e);
    });
    const all = Object.values(m).sort((a, b) => b.c - a.c), sum = all.reduce((s, x) => s + x.c, 0);
    return all.map(x => ({ cat: x.cat, amount: x.c / 100, pct: sum ? Math.round(x.c / sum * 100) : 0, list: x.list.sort((a, b) => b.date.localeCompare(a.date)) }));
  }
  const money = n => (n < 0 ? "-" : "") + "฿" + fmt(Math.abs(n));
  function shortMoney(n){
    const v = Math.round(Number(n) || 0);
    if(v <= 0) return "";
    if(v >= 1000000) return (v / 1000000).toFixed(v % 1000000 === 0 ? 0 : 1) + "m";
    if(v >= 1000) return (v / 1000).toFixed(v >= 10000 || v % 1000 === 0 ? 0 : 1) + "k";
    return String(v);
  }

  // ---------- โครงหน้า ----------
  const root = document.createElement("section");
  root.className = "v-report"; root.id = "vReport";
  root.innerHTML = `
    <div class="v-rseg" role="group" aria-label="ช่วงเวลา">
      <button type="button" data-mode="week">สัปดาห์</button><button type="button" data-mode="month">เดือน</button><button type="button" data-mode="year">ปี</button><button type="button" data-mode="other">อื่นๆ</button>
    </div>
    <div class="v-rnav">
      <button type="button" class="v-rnav-btn" id="vRepPrev" aria-label="ช่วงก่อนหน้า"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></button>
      <button type="button" class="v-rnav-label" id="vRepLabel"></button>
      <button type="button" class="v-rnav-btn" id="vRepNext" aria-label="ช่วงถัดไป"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>
      <button type="button" class="ux-month-chip v-racc" id="vRepAccBtn" aria-label="เลือกบัญชี"><span id="vRepAccLabel">ทุกบัญชี</span><svg class="ux-month-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
    </div>
    <div class="v-card v-rhero" id="vRepHero">
      <div class="v-rtabs" role="tablist" aria-label="ประเภท"></div>
      <div class="v-rchart-head">
        <div class="v-rchart-titles">
          <span class="v-rchart-title" id="vRepTrendTitle"></span>
          <span class="v-rtrend-avg" id="vRepTrendAvg"></span>
        </div>
        <div class="v-rview-tog" role="group" aria-label="มุมมองกราฟ">
          <button type="button" data-chart="single">6 ช่วง</button>
          <button type="button" data-chart="flow">รับ-จ่าย</button>
        </div>
      </div>
      <div class="v-rbars-wrap">
        <div class="v-rbar-avgline" id="vRepAvgLine" hidden aria-hidden="true"></div>
        <div class="v-rbars" id="vRepBars"></div>
      </div>
      <div class="v-rcmp" id="vRepCmp"></div>
      <div class="v-hint" id="vRepNote"></div>
    </div>
    <div class="v-card v-rcats" id="vRepCatsCard">
      <div class="v-card-head"><h2 class="v-card-title" id="vRepCatsTitle"></h2><span class="v-rcats-hint" id="vRepCatsHint"></span></div>
      <div class="v-rstack" id="vRepStack" hidden></div>
      <div id="vRepCats"></div>
    </div>
    <div class="v-rfacts-box" id="vRepFacts"></div>
    <details class="v-card v-rmore" id="vRepMore"><summary><span>เทียบสองช่วงเวลาแบบกำหนดเอง</span><svg class="v-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary><div class="v-rmore-body"></div></details>`;
  view.insertBefore(root, view.querySelector(".ux-view-sub") ? view.querySelector(".ux-view-sub").nextSibling : view.firstChild);
  ["trendCard", "breakdownSection"].forEach(id => document.getElementById(id)?.classList.add("v-native-hidden"));
  const oldSections = [...view.querySelectorAll(":scope > .analysis-section")];
  oldSections.forEach(sec => {
    if(sec.querySelector("#compareSection")){ sec.querySelector(".section-label")?.classList.add("v-native-hidden"); root.querySelector(".v-rmore-body").append(sec); }
    else sec.classList.add("v-native-hidden");
  });

  // สร้างแท่งกราฟ 6 ช่องครั้งเดียว (ตอนเปิดแท็บรายงานครั้งแรก) แล้วอัปเดตความสูงทับของเดิมเพื่อให้ไหลสมูท
  function ensureBarSlots(){
    const barsEl = document.getElementById("vRepBars");
    if(!barsEl) return null;
    if(barsEl.children.length !== 6){
      barsEl.innerHTML = Array.from({ length: 6 }, (_, i) =>
        `<button type="button" class="v-rbar" data-slot="${i}"><span class="v-rbar-val v-sens"></span><span class="v-rbar-col"><i class="v-rbar-fill"></i><i class="v-rbar-fill2"></i></span><span class="v-rbar-lab"></span></button>`
      ).join("");
    }
    return barsEl;
  }

  let lastCats = [];
  let lastMeta = null;

  // ---------- วาด ----------
  function draw(){
    syncWindow();
    const r = rangeFor(st.mode, st.off), prev = prevRange();
    const labelStr = labelFor(st.mode, st.off);
    const prevNameStr = prev ? prevName() : "";
    root.querySelectorAll(".v-rseg button").forEach(b => { const on = b.dataset.mode === st.mode; b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
    document.getElementById("vRepLabel").textContent = labelStr;
    const nav = st.mode !== "other";
    document.getElementById("vRepPrev").hidden = !nav;
    const next = document.getElementById("vRepNext"); next.hidden = !nav; next.disabled = nav && st.off >= 0;
    const acc = accounts.find(a => a.id === st.acc);
    if(st.acc && !acc) st.acc = "";
    const accNameStr = acc ? acc.name : "";
    document.getElementById("vRepAccLabel").textContent = acc ? acc.name : "ทุกบัญชี";

    // แถบประเภท
    const totalsByType = { expense: total(r, "expense"), income: total(r, "income"), saving: total(r, "saving") };
    const tabs = root.querySelector(".v-rtabs");
    tabs.innerHTML = Object.entries(TYPES).map(([k, l]) => `<button type="button" role="tab" class="v-rtab${k === st.type ? " is-on" : ""}" data-type="${k}" aria-selected="${k === st.type}"><span class="v-rtab-k">${l}</span><span class="v-rtab-v v-sens">${money(totalsByType[k])}</span></button>`).join("");

    // กราฟแท่ง 6 ช่วง (อัปเดตลงช่องเดิมไม่ลบสร้างใหม่)
    root.querySelectorAll(".v-rview-tog button").forEach(b => {
      const on = b.dataset.chart === st.chart;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    const unit = st.mode === "other" ? "month" : st.mode;
    const baseOff = st.mode === "other" ? 0 : winEnd;
    const barsEl = ensureBarSlots();
    const avgLine = document.getElementById("vRepAvgLine");
    const avgEl = document.getElementById("vRepTrendAvg");
    const titleEl = document.getElementById("vRepTrendTitle");
    if(barsEl){
      barsEl.dataset.type = st.type;
      barsEl.dataset.chart = st.chart;
      const slots = [...barsEl.children];
      if(st.chart === "flow"){
        const bars = [];
        for(let i = 5; i >= 0; i--){
          const o = baseOff - i, rr = rangeFor(unit, o), s = dOf(rr.start);
          const lab = unit === "month" ? TH_SHORT[s.getMonth()] : unit === "year" ? by(s.getFullYear()) : s.getDate() + "/" + (s.getMonth() + 1);
          bars.push({ o, inc: total(rr, "income"), exp: total(rr, "expense"), lab, on: st.mode !== "other" && o === st.off });
        }
        const mx = Math.max(1, ...bars.flatMap(b => [b.inc, b.exp]));
        titleEl.textContent = "รับเทียบจ่าย 6 " + unitName(unit);
        avgEl.innerHTML = '<span class="v-rleg"><i class="v-rleg-in"></i>รับ</span><span class="v-rleg"><i class="v-rleg-out"></i>จ่าย</span>';
        if(avgLine) avgLine.hidden = true;
        bars.forEach((b, i) => {
          const btn = slots[i]; if(!btn) return;
          const net = b.inc - b.exp;
          btn.classList.toggle("is-on", b.on);
          btn.dataset.off = b.o;
          btn.disabled = st.mode === "other";
          btn.setAttribute("aria-label", `${b.lab} รับ ${money(b.inc)} จ่าย ${money(b.exp)}`);
          const valEl = btn.querySelector(".v-rbar-val");
          valEl.textContent = (b.inc || b.exp) ? ((net > 0 ? "+" : net < 0 ? "−" : "") + shortMoney(Math.abs(net))) : "";
          valEl.className = "v-rbar-val v-sens" + (net > 0 ? " is-up" : net < 0 ? " is-dn" : "");
          btn.querySelector(".v-rbar-fill").style.height = (b.inc > 0 ? Math.max(4, Math.round(b.inc / mx * 100)) : 0) + "%";
          btn.querySelector(".v-rbar-fill2").style.height = (b.exp > 0 ? Math.max(4, Math.round(b.exp / mx * 100)) : 0) + "%";
          btn.querySelector(".v-rbar-lab").textContent = b.lab;
        });
      }else{
        const bars = [];
        for(let i = 5; i >= 0; i--){
          const o = baseOff - i, rr = rangeFor(unit, o), s = dOf(rr.start);
          const lab = unit === "month" ? TH_SHORT[s.getMonth()] : unit === "year" ? by(s.getFullYear()) : s.getDate() + "/" + (s.getMonth() + 1);
          bars.push({ o, v: total(rr, st.type), lab, on: st.mode !== "other" && o === st.off });
        }
        const mx = Math.max(1, ...bars.map(b => b.v));
        const nonZero = bars.filter(b => b.v > 0);
        const avg = nonZero.length ? nonZero.reduce((s, b) => s + b.v, 0) / nonZero.length : 0;
        titleEl.textContent = TYPES[st.type] + " 6 " + unitName(unit);
        avgEl.textContent = avg > 0
          ? ("เฉลี่ย " + money(Math.round(avg)) + (nonZero.length < 6 ? " (" + nonZero.length + " " + unitName(unit) + ")" : ""))
          : "";
        if(avgLine){
          avgLine.hidden = avg <= 0;
          if(avg > 0) avgLine.style.setProperty("--avg-px", (24 + Math.round(avg / mx * 116)) + "px");
        }
        bars.forEach((b, i) => {
          const btn = slots[i]; if(!btn) return;
          btn.classList.toggle("is-on", b.on);
          btn.dataset.off = b.o;
          btn.disabled = st.mode === "other";
          btn.setAttribute("aria-label", `${b.lab} ${money(b.v)}`);
          const valEl = btn.querySelector(".v-rbar-val");
          valEl.textContent = shortMoney(b.v);
          valEl.className = "v-rbar-val v-sens";
          btn.querySelector(".v-rbar-fill").style.height = (b.v > 0 ? Math.max(4, Math.round(b.v / mx * 100)) : 0) + "%";
          btn.querySelector(".v-rbar-fill2").style.height = "0%";
          btn.querySelector(".v-rbar-lab").textContent = b.lab;
        });
      }
    }

    // เทียบช่วงก่อน
    const cur = totalsByType[st.type];
    const cmp = document.getElementById("vRepCmp");
    const pv = prev ? total(prev, st.type) : 0;
    cmp.className = "v-rcmp"; cmp.textContent = "";
    if(prev && (pv > 0 || cur > 0)){
      if(pv === 0) cmp.textContent = prevNameStr + " ไม่มี" + TYPES[st.type];
      else {
        const d = Math.round((cur - pv) / pv * 100), up = cur > pv;
        const good = st.type === "expense" ? !up : up;
        cmp.textContent = d === 0 ? "เท่ากับ " + prevNameStr : TYPES[st.type] + (up ? "มากกว่า " : "น้อยกว่า ") + prevNameStr + " " + Math.abs(d) + "% (" + money(pv) + ")";
        if(d !== 0) cmp.classList.add(good ? "is-good" : "is-bad");
      }
    }
    // หมายเหตุรายรับ: บอกยอดที่ไม่ได้นับ (เงินคืนจากการยืม / ถอนเงินออม)
    const note = document.getElementById("vRepNote"); note.textContent = "";
    if(st.type === "income"){
      const skip = entries.filter(e => e.date && inAcc(e) && inRange(e, r) && e.type === "income" && !counts(e, "income")).reduce((s, e) => s + toCents(e.amount), 0) / 100;
      if(skip > 0) note.textContent = "ไม่นับเงินคืนจากการยืม/ถอนเงินออม " + money(skip) + " (เป็นเงินเดิมของเรา ไม่ใช่รายได้ใหม่)";
    }

    // แถบสัดส่วนรวม + รายหมวด (แตะเปิดแผ่นล่าง)
    CAT_COLORS = PAL[st.type].map(i => "var(--v-cat-" + i + ")");
    const cats = byCat(r, st.type);
    const prevCatsMap = {};
    if(prev) byCat(prev, st.type).forEach(x => { prevCatsMap[x.cat] = x.amount; });
    lastCats = cats;
    lastMeta = { prevCatsMap, prevNameStr, labelStr, accNameStr, unit, baseOff };

    document.getElementById("vRepCatsTitle").textContent = TYPES[st.type] + "ตามหมวด";
    const hintEl = document.getElementById("vRepCatsHint");
    if(hintEl) hintEl.textContent = cats.length ? "แตะเพื่อดูรายการ" : "";

    const stackEl = document.getElementById("vRepStack");
    if(stackEl){
      if(!cats.length){ stackEl.hidden = true; stackEl.innerHTML = ""; }
      else{
        const top = cats.slice(0, 5), rest = cats.slice(5).reduce((s, x) => s + x.amount, 0);
        const segs = top.map((x, i) => ({ v: x.amount, c: CAT_COLORS[i] }));
        if(rest > 0) segs.push({ v: rest, c: CAT_COLORS[5] });
        stackEl.hidden = false;
        stackEl.innerHTML = segs.map(s => `<i style="flex-grow:${Math.max(1, Math.round(s.v))};background:${s.c}"></i>`).join("");
      }
    }

    const catBox = document.getElementById("vRepCats");
    const icFn = window.vaultetCatIcon;
    catBox.innerHTML = cats.length ? cats.map((x, i) => {
      const col = CAT_COLORS[Math.min(i, 5)];
      const icHtml = typeof icFn === "function"
        ? `<span class="v-rcat-ic" style="--rc:${col}"><svg viewBox="0 0 24 24" aria-hidden="true">${icFn(x.cat, st.type)}</svg></span>`
        : `<i class="v-rcat-dot" style="background:${col}"></i>`;
      let deltaHtml = "";
      if(prev){
        const pvAmt = prevCatsMap[x.cat] || 0;
        if(pvAmt === 0 && x.amount > 0) deltaHtml = `<span class="v-rcat-delta">· ใหม่ช่วงนี้</span>`;
        else if(pvAmt > 0){
          const d = Math.round((x.amount - pvAmt) / pvAmt * 100);
          if(d !== 0){
            const up = d > 0;
            const good = st.type === "expense" ? !up : up;
            deltaHtml = `<span class="v-rcat-delta ${good ? "is-good" : "is-bad"}">· ${up ? "เพิ่ม " : "ลด "}${Math.abs(d)}%</span>`;
          }
        }
      }
      return `<button type="button" class="v-rcat-btn" data-cat-idx="${i}">
        ${icHtml}
        <span class="v-rcat-main">
          <span class="v-rcat-top"><span class="v-rcat-name">${escapeHtml(x.cat)}</span><span class="v-rcat-amt v-sens">${money(x.amount)}</span><span class="v-rcat-pct">${x.pct}%</span></span>
          <span class="v-rcat-sub">${x.list.length} รายการ ${deltaHtml}</span>
          <span class="v-rcat-bar"><i style="width:${x.pct}%;background:${col}"></i></span>
        </span>
        ${CHEV_R}
      </button>`;
    }).join("")
      : `<div class="v-rempty">ไม่มี${TYPES[st.type]}ในช่วงนี้</div>`;

    // ตัวเลขสรุป 2×2 สมดุล + แถวบริบทด้านล่าง
    const a = computePeriodAnalysisForRange(r.start, r.end, st.acc);
    const carry = r.start ? (st.acc ? computeAccountBalance(st.acc, r.start) : getTotalMoneyAllAccounts(r.start)) : null;
    const loanOut = loans.filter(l => l.date && (!r.start || l.date >= r.start) && (!r.end || l.date <= r.end) && (!st.acc || l.accountId === st.acc)).reduce((t, l) => t + toCents(l.amount), 0) / 100;
    const loanBack = entries.filter(e => e.date && inAcc(e) && inRange(e, r) && isLoanRepaymentIncome(e)).reduce((t, e) => t + toCents(e.amount), 0) / 100;
    const dayMap = {}; rows(r, "expense").forEach(e => { dayMap[e.date] = (dayMap[e.date] || 0) + toCents(e.amount); });
    const peak = Object.entries(dayMap).sort((x, y) => y[1] - x[1])[0];
    const realInc = totalsByType.income;
    const savRate = realInc > 0 ? Math.round(totalsByType.saving / realInc * 100) : null;
    const tToday = todayISO();
    const avgEnd = r.end && r.end > tToday ? tToday : r.end;
    const avgDays = r.start && avgEnd && avgEnd >= r.start ? daysBetweenInclusive(r.start, avgEnd) : 0;
    const tile = (k, v, extra, hint) => `<div class="v-rfact"><span class="v-rfact-k">${k}</span><span class="v-rfact-v v-sens"${extra || ""}>${v}</span>${hint ? `<span class="v-rfact-h">${hint}</span>` : ""}</div>`;
    const stripRows = [
      carry === null ? "" : `<div class="v-row"><span>ยกมาก่อนช่วงนี้</span><span class="v-sens">${money(carry)}</span></div>`,
      loanOut > 0 ? `<div class="v-row"><span>ให้ยืมไป</span><span class="v-sens">${money(loanOut)}</span></div>` : "",
      loanBack > 0 ? `<div class="v-row"><span>ได้คืนมา</span><span class="v-sens">${money(loanBack)}</span></div>` : ""
    ].filter(Boolean).join("");
    document.getElementById("vRepFacts").innerHTML =
      `<div class="v-rfacts-grid">` +
      tile("คงเหลือสุทธิ", money(a.netCashFlow), a.netCashFlow < 0 ? ' style="color:var(--v-out)"' : "", "รับ − จ่าย − ออม") +
      tile("อัตราการออม", savRate !== null ? savRate + "%" : "—", savRate !== null && savRate > 0 ? ' style="color:var(--v-save)"' : "", savRate !== null ? "ออม ÷ รายรับจริง" : "ยังไม่มีรายรับจริง") +
      tile("จ่ายเฉลี่ยต่อวัน", money(Math.round(a.avgExpensePerDay)), "", avgDays > 0 ? `เฉลี่ย ${avgDays} วัน` : "") +
      tile("วันที่จ่ายมากสุด", peak ? money(peak[1] / 100) : "—", "", peak ? escapeHtml(vaultetDateLabel(peak[0])) : "ยังไม่มีรายจ่าย") +
      `</div>` +
      (stripRows ? `<div class="v-card v-rfact-strip">${stripRows}</div>` : "");
  }

  // ---------- การกด ----------
  root.querySelector(".v-rseg").addEventListener("click", async e => {
    const b = e.target.closest("button[data-mode]"); if(!b) return;
    if(b.dataset.mode === "other"){ await pickOther(); return; }
    if(st.mode !== b.dataset.mode){ st.mode = b.dataset.mode; st.off = 0; winEnd = 0; save(); draw(); }
  });
  async function pickOther(){
    const v = await vaultetPick({ title: "เลือกช่วงเวลา", value: st.mode === "other" ? st.other : "", options: OTHER.map(([value, label]) => ({ value, label })) });
    if(v == null) return;
    if(v === "custom"){
      const s = await vaultetPickDate({ title: "เริ่มวันที่", value: st.cs || addDaysISO(todayISO(), -29) }); if(s == null) return;
      const e = await vaultetPickDate({ title: "ถึงวันที่", value: st.ce && st.ce >= s ? st.ce : todayISO() }); if(e == null) return;
      st.cs = s <= e ? s : e; st.ce = s <= e ? e : s;
    }
    st.mode = "other"; st.other = v; st.off = 0; winEnd = 0; save(); draw();
  }
  document.getElementById("vRepLabel").addEventListener("click", () => { if(st.mode === "other") pickOther(); });
  document.getElementById("vRepPrev").addEventListener("click", () => { st.off--; syncWindow(); draw(); });
  document.getElementById("vRepNext").addEventListener("click", () => { if(st.off < 0){ st.off++; syncWindow(); draw(); } });
  document.getElementById("vRepAccBtn").addEventListener("click", async () => {
    const v = await vaultetPick({ title: "ดูเฉพาะบัญชี", value: st.acc, options: [{ value: "", label: "ทุกบัญชี" }, ...accounts.map(a => ({ value: a.id, label: a.name }))] });
    if(v == null || v === st.acc) return;
    st.acc = v; draw();
  });
  root.querySelector(".v-rtabs").addEventListener("click", e => { const b = e.target.closest(".v-rtab"); if(!b || b.dataset.type === st.type) return; st.type = b.dataset.type; save(); draw(); });
  root.querySelector(".v-rview-tog").addEventListener("click", e => { const b = e.target.closest("button[data-chart]"); if(!b || b.dataset.chart === st.chart) return; st.chart = b.dataset.chart; if(window.vaultetHaptic) window.vaultetHaptic(8); save(); draw(); });
  document.getElementById("vRepBars").addEventListener("click", e => { const b = e.target.closest(".v-rbar"); if(!b || b.disabled) return; st.off = Number(b.dataset.off); if(window.vaultetHaptic) window.vaultetHaptic(8); syncWindow(); draw(); });
  document.getElementById("vRepCats").addEventListener("click", e => {
    const btn = e.target.closest("button.v-rcat-btn[data-cat-idx]"); if(!btn || !lastMeta) return;
    const idx = Number(btn.dataset.catIdx);
    const item = lastCats[idx]; if(!item) return;
    if(window.vaultetHaptic) window.vaultetHaptic(8);
    const col = CAT_COLORS[Math.min(idx, 5)];
    const iconPath = typeof window.vaultetCatIcon === "function" ? window.vaultetCatIcon(item.cat, st.type) : "";
    const history6 = [];
    for(let i = 5; i >= 0; i--){
      const o = lastMeta.baseOff - i, rr = rangeFor(lastMeta.unit, o), s = dOf(rr.start);
      const lab = lastMeta.unit === "month" ? TH_SHORT[s.getMonth()] : lastMeta.unit === "year" ? by(s.getFullYear()) : s.getDate() + "/" + (s.getMonth() + 1);
      const catRows = rows(rr, st.type).filter(en => (en.category || "-") === item.cat).sort((a, b) => b.date.localeCompare(a.date));
      const v = catRows.reduce((t, en) => t + toCents(en.amount), 0) / 100;
      const periodSum = total(rr, st.type);
      const prevRR = rangeFor(lastMeta.unit, o - 1);
      const prevAmt = rows(prevRR, st.type).filter(en => (en.category || "-") === item.cat).reduce((t, en) => t + toCents(en.amount), 0) / 100;
      history6.push({
        off: o,
        lab,
        periodLabel: labelFor(lastMeta.unit, o),
        prevLabel: prevLabelFor(lastMeta.unit, o),
        v,
        prevAmount: prevAmt,
        pct: periodSum > 0 ? Math.round(v / periodSum * 100) : 0,
        list: catRows,
        on: st.mode !== "other" && o === st.off
      });
    }
    if(typeof window.vaultetOpenReportCatSheet === "function"){
      window.vaultetOpenReportCatSheet({
        cat: item.cat, type: st.type, color: col, iconPath,
        amount: item.amount, pct: item.pct,
        prevAmount: lastMeta.prevCatsMap[item.cat] || 0,
        prevLabel: lastMeta.prevNameStr,
        periodLabel: lastMeta.labelStr,
        accLabel: lastMeta.accNameStr,
        isOtherMode: st.mode === "other",
        list: item.list,
        history6,
        moneyFn: money,
        shortMoneyFn: shortMoney
      });
    }
  });

  let compareDirty = true;
  const moreDetails = document.getElementById("vRepMore");
  function ensureCompareRendered(){
    if(!compareDirty || typeof renderCompareSection !== "function") return;
    compareDirty = false;
    renderCompareSection();
  }
  document.addEventListener("click", e => {
    if(e.target.closest && e.target.closest("#vRepMore > summary") && moreDetails && (!moreDetails.open || moreDetails._vClosing)){
      ensureCompareRendered();
    }
  }, true);
  if(moreDetails) moreDetails.addEventListener("toggle", () => { if(moreDetails.open) ensureCompareRendered(); });

  registerViewRenderer("analysis", () => {
    draw();
    compareDirty = true;
    if(moreDetails && moreDetails.open) ensureCompareRendered();
  });
  window.vaultetReportState = st;
})();
