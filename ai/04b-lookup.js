// Vaultet — ai/04b-lookup.js : ตัวค้นข้อมูลย้อนหลังและรวมยอดในเครื่องก่อนส่งให้ AI (ds111, เฟส 4)
// คำนวณยอดด้วยสตางค์จำนวนเต็ม (toCents) และตรรกะบัญชีกลาง (computePeriodAnalysisForRange) ไม่แก้ข้อมูล ไม่เรียก API
(function(){
  const FULL_MONTHS = ["มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน","กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"];
  const SHORT_MONTHS = ["ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."];
  const ALIASES = [
    ["กาแฟ", ["คาเฟ่", "กาแฟ"]],
    ["อาหาร", ["กิน", "ค่ากิน", "อาหาร"]],
    ["ข้าว", ["กิน", "ค่ากิน", "อาหาร"]],
    ["เดินทาง", ["ค่าเดินทาง", "เดินทาง"]],
    ["ค่ารถ", ["ค่าเดินทาง", "เดินทาง"]],
    ["ค่าเช่า", ["ค่าหอ", "ค่าหอ (น้ำ/ไฟ)", "ที่พัก"]],
    ["ค่าหอ", ["ค่าหอ", "ค่าหอ (น้ำ/ไฟ)", "ที่พัก"]],
    ["หอ", ["ค่าหอ", "ค่าหอ (น้ำ/ไฟ)", "ที่พัก"]],
    ["มือถือ", ["โทรศัพท์/เน็ต", "ค่าเน็ต", "อินเทอร์เน็ต"]],
    ["เน็ต", ["โทรศัพท์/เน็ต", "ค่าเน็ต", "อินเทอร์เน็ต"]]
  ];
  const STOP_RE = /เท่าไหร่|เท่าไร|เท่าใด|กี่บาท|กี่ครั้ง|รวมกัน|ทั้งหมด|เดือนที่แล้ว|เดือนก่อน|เดือนนี้|ปีที่แล้ว|ปีก่อน|ปีนี้|ทั้งปี|ตั้งแต่เริ่ม|ทุกปี|ประมาณ|ล่าสุด|วางแผน|ช่วย|หน่อย|เช็ก|สรุป|เทียบ|บวก|ลบ|เคย|ซื้อ|จ่าย|ค่า|กับ|และ|ของ|ที่|ใน|ไป|ได้|ไหม|มั้ย|ดู|เหลือ|เป็น|อะไร|บ้าง|ยังไง|ให้|ด้วย|นะ|ครับ|ค่ะ|เงิน|บาท|หมวด|รายการ|เดือน|ปี|วัน|มา|แล้ว|อยู่|ดี|รวม|ไม่|นี้|นั้น|อัน|มี|จะ|ขอ|ต้อง|ควร|เท่า|ไห/g;
  const cents = v => (typeof toCents === "function" ? toCents(v) : Math.round((Number(v) || 0) * 100));
  const roundAmt = c => Math.round(c) / 100;
  const pad2 = n => String(n).padStart(2, "0");
  const accName = id => (typeof accounts !== "undefined" && accounts.find(a => a.id === id) || {}).name || "";
  const compactRow = e => {
    const o = { d: e.date, t: e.type, c: e.category || "", a: +e.amount || 0 };
    if(e.note) o.n = String(e.note).slice(0, 60);
    const an = accName(e.accountId);
    if(an) o.acc = an;
    return o;
  };
  const sortNewest = list => list.slice().sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  const isLoanRepay = e => (typeof isLoanRepaymentIncome === "function" ? isLoanRepaymentIncome(e) : e.source === "loan_repayment");

  function findExplicitYear(q){
    const matches = [...q.matchAll(/\b(20[23]\d|25[678]\d)\b/g)];
    for(const m of matches){
      const num = Number(m[1]), idx = m.index || 0;
      const before = q.slice(Math.max(0, idx - 12), idx);
      const after = q.slice(idx + m[0].length, idx + m[0].length + 12);
      const hasYearCue = /(?:ปี|พ\.ศ\.|ค\.ศ\.)\s*$/.test(before) || FULL_MONTHS.some(mn => q.includes(mn)) || SHORT_MONTHS.some(mn => q.includes(mn));
      const isMoney = /^\s*(?:บาท|฿|บ\.)/.test(after) || /(?:ซื้อ|จ่าย|ราคา|฿|งบ|ประมาณ|ออม|โอน|รับ|ได้|เหลือ|ยืม|คืน)\s*$/.test(before);
      if(isMoney && !hasYearCue) continue;
      return { year: num >= 2500 ? num - 543 : num, token: m[1] };
    }
    return null;
  }

  function detectPeriod(q){
    const now = new Date(), cy = now.getFullYear(), cm = now.getMonth(), today = (typeof todayISO === "function" ? todayISO() : now.toISOString().slice(0, 10));
    let explicitYear = null, yearToken = "";
    const yrMatch = findExplicitYear(q);
    if(yrMatch){ explicitYear = yrMatch.year; yearToken = yrMatch.token; }
    else if(/ปีที่แล้ว|ปีก่อน/.test(q)){ explicitYear = cy - 1; yearToken = "ปีที่แล้ว"; }
    else if(/ปีนี้|ทั้งปี/.test(q)){ explicitYear = cy; yearToken = "ปีนี้"; }

    // ตรวจเดือนภาษาไทยเต็ม/ย่อ และแบบสัมพัทธ์
    let monthIdx = null, monthToken = "";
    for(let i = 0; i < 12; i++){
      if(q.includes(FULL_MONTHS[i])){ monthIdx = i; monthToken = FULL_MONTHS[i]; break; }
      if(q.includes(SHORT_MONTHS[i])){ monthIdx = i; monthToken = SHORT_MONTHS[i]; break; }
    }
    const nMonthsAgo = /(\d+)\s*เดือน(?:ที่)?ก่อน/.exec(q);
    if(monthIdx === null){
      if(/เดือนที่แล้ว|เดือนก่อน/.test(q)){
        const d = new Date(cy, cm - 1, 1);
        const b = monthBoundsISO(d.getFullYear(), d.getMonth());
        return { kind: "lastMonth", label: "เดือนที่แล้ว (" + b.start.slice(0, 7) + ")", start: b.start, end: b.end, explicit: true, includeSummary: /รวม|บวก|เท่าไหร่|เท่าไร|สรุป|ทั้งหมด|หมดไป/.test(q), tokens: ["เดือนที่แล้ว", "เดือนก่อน"] };
      }
      if(nMonthsAgo){
        const k = Math.max(1, Math.min(60, Number(nMonthsAgo[1])));
        const d = new Date(cy, cm - k, 1);
        const b = monthBoundsISO(d.getFullYear(), d.getMonth());
        return { kind: "month", label: k + " เดือนก่อน (" + b.start.slice(0, 7) + ")", start: b.start, end: b.end, explicit: true, includeSummary: true, tokens: [nMonthsAgo[0]] };
      }
      if(/เดือนนี้/.test(q)){
        const b = monthBoundsISO(cy, cm);
        return { kind: "thisMonth", label: "เดือนนี้ (" + b.start.slice(0, 7) + ")", start: b.start, end: b.end, explicit: true, includeSummary: false, tokens: ["เดือนนี้"] };
      }
    }
    if(monthIdx !== null){
      let y = explicitYear !== null ? explicitYear : cy;
      if(explicitYear === null && monthIdx > cm) y = cy - 1;
      const b = monthBoundsISO(y, monthIdx);
      return { kind: "month", label: FULL_MONTHS[monthIdx] + " " + (y + 543), start: b.start, end: b.end, explicit: true, includeSummary: true, tokens: [monthToken, yearToken].filter(Boolean) };
    }
    if(/12\s*เดือน|1\s*ปี/.test(q)){
      const d = new Date(cy, cm - 11, 1);
      const start = d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-01";
      return { kind: "last12m", label: "12 เดือนล่าสุด (" + start + " ถึง " + today + ")", start, end: today, explicit: true, includeSummary: true, wantByMonth: true, tokens: ["12 เดือน", "1 ปี"] };
    }
    if(explicitYear !== null){
      return { kind: "year", label: "ปี " + (explicitYear + 543) + " (" + explicitYear + ")", start: explicitYear + "-01-01", end: explicitYear + "-12-31", explicit: true, includeSummary: true, wantByMonth: true, tokens: [yearToken].filter(Boolean) };
    }
    if(/ตั้งแต่เริ่ม|ทุกปี/.test(q)){
      const dates = (entries || []).map(e => String(e && e.date || "")).filter(Boolean).sort();
      if(dates.length) return { kind: "all", label: "ตั้งแต่เริ่มบันทึก (" + dates[0] + " ถึง " + dates[dates.length - 1] + ")", start: dates[0], end: dates[dates.length - 1], explicit: true, includeSummary: true, wantByMonth: false, tokens: ["ตั้งแต่เริ่ม", "ทุกปี"] };
    }
    return null;
  }

  function buildPeriodSummary(period){
    try{
      const a = computePeriodAnalysisForRange(period.start, period.end, null);
      const exp = {}, inc = {}, sav = {};
      (a.breakdown || []).forEach(r => { exp[r.cat] = r.amount; });
      (entries || []).forEach(e => {
        if(!e || !e.date || e.date < period.start || e.date > period.end) return;
        if(e.type === "income" && !isLoanRepay(e) && e.category !== WITHDRAW_CAT){
          inc[e.category] = roundAmt(cents(inc[e.category] || 0) + cents(e.amount));
        }else if(e.type === "saving"){
          sav[e.category] = roundAmt(cents(sav[e.category] || 0) + cents(e.amount));
        }
      });
      const out = { label: period.label, range: { start: period.start, end: period.end }, income: a.income, nonLoanIncome: a.nonLoanIncome, expense: a.expense, saving: a.saving, netCashFlow: a.netCashFlow, count: a.count, expenseByCategory: exp };
      if(Object.keys(inc).length) out.incomeByCategory = inc;
      if(Object.keys(sav).length) out.savingByCategory = sav;
      if(period.wantByMonth){
        const byM = [];
        const sy = Number(period.start.slice(0, 4)), sm = Number(period.start.slice(5, 7)) - 1;
        const ey = Number(period.end.slice(0, 4)), em = Number(period.end.slice(5, 7)) - 1;
        let cur = new Date(sy, sm, 1);
        while(cur.getFullYear() < ey || (cur.getFullYear() === ey && cur.getMonth() <= em)){
          const b = monthBoundsISO(cur.getFullYear(), cur.getMonth());
          const ma = computePeriodAnalysisForRange(b.start, b.end, null);
          if(ma.count) byM.push({ month: b.start.slice(0, 7), income: ma.income, expense: ma.expense, saving: ma.saving });
          cur = new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
        }
        if(byM.length) out.byMonth = byM;
      }
      return out;
    }catch(e){ return null; }
  }

  function allKnownCategories(){
    const set = new Set();
    if(typeof CATS_BY_TYPE === "object" && CATS_BY_TYPE){
      ["expense", "income", "saving"].forEach(t => (CATS_BY_TYPE[t] || []).forEach(c => { if(c) set.add(String(c)); }));
    }
    (entries || []).forEach(e => { if(e && e.category) set.add(String(e.category)); });
    return [...set];
  }

  function matchCategories(qLower, cats){
    const matched = [], matchedTokens = [];
    const sorted = cats.slice().sort((a, b) => b.length - a.length);
    sorted.forEach(c => {
      const cl = c.toLowerCase();
      if(cl.length >= 2 && qLower.includes(cl) && !matched.includes(c)){
        matched.push(c);
        matchedTokens.push(c);
      }
    });
    ALIASES.forEach(([alias, targets]) => {
      if(!qLower.includes(alias)) return;
      const found = targets.find(t => cats.includes(t));
      if(found){
        if(!matched.includes(found)) matched.push(found);
        matchedTokens.push(alias);
      }
    });
    return { matched, matchedTokens };
  }

  window.buildLocalQueryLookup = function(query){
    try{
      const q = String(query || "").trim();
      if(!q || typeof entries === "undefined" || !Array.isArray(entries)) return null;
      const qLower = q.toLowerCase();
      const period = detectPeriod(q);
      const cats = allKnownCategories();
      const { matched: matchedCats, matchedTokens: catTokens } = matchCategories(qLower, cats);
      const result = {};
      let hasData = false;

      if(period && period.includeSummary){
        const ps = buildPeriodSummary(period);
        if(ps){ result.periodSummary = ps; hasData = true; }
      }

      // รวมยอดหมวดที่พูดถึง (รองรับหลายหมวดบวกกัน)
      if(matchedCats.length){
        const bCur = monthBoundsISO(new Date().getFullYear(), new Date().getMonth());
        const usePeriod = period ? { start: period.start, end: period.end, label: period.label } : { start: bCur.start, end: bCur.end, label: "เดือนนี้ (" + bCur.start.slice(0, 7) + ")" };
        const inRange = (e, rg) => e && e.category && matchedCats.includes(String(e.category)) && (!rg || (e.date >= rg.start && e.date <= rg.end)) && e.type !== "transfer" && !isLoanRepay(e) && e.category !== WITHDRAW_CAT;
        let hits = entries.filter(e => inRange(e, usePeriod));
        let scopeLabel = usePeriod.label;
        if(!hits.length && !period){
          hits = entries.filter(e => inRange(e, null));
          scopeLabel = "ทุกช่วงเวลา";
        }
        if(hits.length || period){
          const byCatMap = {};
          const typeTotalsC = { expense: 0, income: 0, saving: 0 };
          const types = new Set();
          let totalCents = 0;
          hits.forEach(e => {
            const k = e.type + "|" + e.category;
            if(!byCatMap[k]) byCatMap[k] = { category: e.category, type: e.type, cents: 0, count: 0 };
            const c = cents(e.amount);
            byCatMap[k].cents += c;
            byCatMap[k].count++;
            totalCents += c;
            if(e.type in typeTotalsC) typeTotalsC[e.type] += c;
            types.add(e.type);
          });
          result.matchedCategories = {
            scope: scopeLabel,
            categories: matchedCats,
            byCategory: Object.values(byCatMap).map(x => ({ category: x.category, type: x.type, total: roundAmt(x.cents), count: x.count })),
            combinedTotal: types.size > 1 ? null : roundAmt(totalCents),
            ...(types.size > 1 ? { totalsByType: { expense: roundAmt(typeTotalsC.expense), income: roundAmt(typeTotalsC.income), saving: roundAmt(typeTotalsC.saving) } } : {}),
            totalCount: hits.length,
            samples: sortNewest(hits).slice(0, 15).map(compactRow)
          };
          hasData = true;
        }
      }

      // ค้นคำในโน้ต/หมวดจากรายการย้อนหลังทั้งหมด (หรือช่วงเวลาที่ระบุ)
      let stripped = qLower;
      if(period) period.tokens.forEach(t => { if(t) stripped = stripped.split(t.toLowerCase()).join(" "); });
      catTokens.forEach(t => { if(t) stripped = stripped.split(t.toLowerCase()).join(" "); });
      stripped = stripped.replace(/\b20\d{2}\b|\b25\d{2}\b|\d+\s*เดือน(?:ที่)?ก่อน/g, " ").replace(STOP_RE, " ");
      const kwTokens = [...new Set(stripped.split(/[\s,./?!()"'“”‘’]+/).map(t => t.trim()).filter(t => t.length >= 2 && !/^\d+$/.test(t)))];
      if(kwTokens.length){
        const scope = period ? { start: period.start, end: period.end, label: period.label } : null;
        const kwHits = entries.filter(e => {
          if(!e || e.type === "transfer") return false;
          if(scope && (e.date < scope.start || e.date > scope.end)) return false;
          const hay = (String(e.note || "") + " " + String(e.category || "")).toLowerCase();
          return kwTokens.some(tk => hay.includes(tk));
        });
        if(kwHits.length){
          let expC = 0, incC = 0, savC = 0;
          kwHits.forEach(e => {
            const c = cents(e.amount);
            if(e.type === "expense") expC += c;
            else if(e.type === "income" && !isLoanRepay(e) && e.category !== WITHDRAW_CAT) incC += c;
            else if(e.type === "saving") savC += c;
          });
          result.keywordMatches = {
            keywords: kwTokens,
            scope: scope ? scope.label : "ทุกช่วงเวลา",
            matchCount: kwHits.length,
            totalExpense: roundAmt(expC),
            totalIncome: roundAmt(incC),
            totalSaving: roundAmt(savC),
            totalAmount: roundAmt(expC + incC + savC),
            samples: sortNewest(kwHits).slice(0, 20).map(compactRow)
          };
          hasData = true;
        }
      }

      // ค้นชื่อคนในเงินให้ยืม และชื่อรายการเงินกันไว้
      if(typeof loans !== "undefined" && Array.isArray(loans) && typeof loanOutstanding === "function"){
        const ml = loans.filter(l => l && l.person && String(l.person).trim().length >= 1 && qLower.includes(String(l.person).trim().toLowerCase()))
          .map(l => ({ person: l.person, original: +l.amount || 0, outstanding: loanOutstanding(l), dueDate: l.dueDate || null, note: l.note || "" }));
        if(ml.length){ result.matchedLoans = ml; hasData = true; }
      }
      if(typeof reservedItems !== "undefined" && Array.isArray(reservedItems)){
        const mr = reservedItems.filter(r => r && r.name && String(r.name).trim().length >= 2 && qLower.includes(String(r.name).trim().toLowerCase()))
          .map(r => ({ name: r.name, amount: +r.amount || 0, dueDate: r.dueDate || null }));
        if(mr.length){ result.matchedReserved = mr; hasData = true; }
      }

      return hasData ? result : null;
    }catch(e){ return null; }
  };
})();
