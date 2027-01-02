// Vaultet — ai/04-brain-chat.js : Financial Brain, แชทที่ปรึกษาแบบถาวร (ที่เก็บประวัติ)
// (แยกจาก ai.js เดิม — โหลดเรียงตามเลขไฟล์ ทุกไฟล์ใช้ตัวแปร/ฟังก์ชันร่วมกันแบบ global)
// ===== Round 3: Financial Brain =====
function computeFinancialBehavior(snapshot){
  const now=new Date(), daysThisMonth=Math.max(1,now.getDate());
  const a=computePeriodAnalysisForRange(snapshot.thisMonth.range.start,snapshot.thisMonth.range.end,null);
  const prev=computePeriodAnalysisForRange(snapshot.lastMonth.range.start,snapshot.lastMonth.range.end,null);
  const full=a.breakdown||[], last=prev.breakdown||[];
  const map=arr=>Object.fromEntries(arr.map(r=>[r.cat,Number(r.amount||0)]));
  const tm=map(full),lm=map(last);
  const cats=[...new Set([...Object.keys(tm),...Object.keys(lm)])];
  const trends=cats.map(category=>{const current=tm[category]||0,previous=lm[category]||0;return {category,current,previous,change:current-previous,pctChange:previous>0?((current-previous)/previous)*100:null};}).filter(r=>r.current>0||r.previous>0).sort((x,y)=>y.current-x.current);
  const essentialCats=new Set(getEmergencyEssentialCategories());
  const essential=full.filter(r=>essentialCats.has(r.cat)).reduce((x,r)=>x+Number(r.amount||0),0);
  const expense=Number(a.expense||0),income=Number(a.nonLoanIncome??a.income??0),prevIncome=Number(prev.nonLoanIncome??prev.income??0),saving=Number(a.saving||0);
  return {spendingTrend:{currentMonthlyExpense:expense,previousMonthlyExpense:Number(prev.expense||0),change:expense-Number(prev.expense||0),pctChange:prev.expense>0?((expense-prev.expense)/prev.expense)*100:null},incomeTrend:{current:income,previous:prevIncome,change:income-prevIncome,pctChange:prevIncome>0?((income-prevIncome)/prevIncome)*100:null},averageDailyExpense:expense/daysThisMonth,essentialExpense:essential,discretionaryExpense:Math.max(0,expense-essential),discretionaryRatio:expense>0?Math.max(0,expense-essential)/expense*100:0,savingsRate:income>0?saving/income*100:0,topCategories:trends.slice(0,5),categoryTrends:trends.slice(0,20),frequentCategories:full.slice().sort((x,y)=>Number(y.count||0)-Number(x.count||0)).slice(0,5).map(r=>({category:r.cat,count:Number(r.count||0),amount:Number(r.amount||0)})),spendingDaysElapsed:daysThisMonth};
}
// ช่วงรอรอบรายรับเข้า: ก่อนวันที่ 22 หรือรายรับสะสมยังไม่ถึง 50% ของรายได้ฐาน (เฉพาะเดือนปัจจุบัน)
function getSavingsTimingState(snapshot,baseIncome){
  try{
    const income=Number(snapshot?.thisMonth?.nonLoanIncome??snapshot?.thisMonth?.income??0), base=Number(baseIncome||0);
    const viewMonth=snapshot?.thisMonth?.month||snapshot?.thisMonth?.range?.start?.slice(0,7), curMonth=monthKey(todayISO());
    if(viewMonth&&viewMonth!==curMonth) return {waiting:false,beforeDay22:false,incomeBelowHalf:false};
    const beforeDay22=new Date().getDate()<22;
    const incomeBelowHalf=base>0&&income<base*0.5;
    return {waiting:beforeDay22||incomeBelowHalf,beforeDay22,incomeBelowHalf};
  }catch(e){ return {waiting:false,beforeDay22:false,incomeBelowHalf:false}; }
}
function computeFinancialHealth(snapshot){
  const b=snapshot.behaviorSummary||{}, budget=snapshot.budgetSummary||{}, ef=snapshot.emergencyFund||{}, fc=snapshot.forecastToMonthEnd||{}, income=Number(snapshot.thisMonth?.nonLoanIncome??snapshot.thisMonth?.income??0);
  // ฐานรายได้ประเมิน: getBrainBaseIncome() -> รายได้ประมาณการในโปรไฟล์ -> เฉลี่ย 3 เดือน -> รายรับจริงเดือนนี้
  let baseIncome=0;
  try{
    if(typeof window!=="undefined"&&typeof window.getBrainBaseIncome==="function"){ const r=window.getBrainBaseIncome(income); baseIncome=Number(r&&typeof r==="object"?r.value:r)||0; }
    if(!(baseIncome>0)){ const p=(typeof loadAIProfile==="function")?loadAIProfile():null; baseIncome=Number(p&&p.monthlyIncomeEstimate)>0?Number(p.monthlyIncomeEstimate):0; }
    if(!(baseIncome>0)&&typeof getIncomeBaseline==="function"){ const ib=getIncomeBaseline(); baseIncome=(ib&&ib.months>0&&ib.avg>0)?ib.avg:0; }
  }catch(e){ baseIncome=0; }
  if(!(baseIncome>0)) baseIncome=income;
  let score=50;const factors=[];const add=(label,points,status)=>{score+=points;factors.push({label,points,status});};
  const flow=Number(snapshot.thisMonth?.netCashFlow||0); if(flow>0)add('กระแสเงินสดเป็นบวก',15,'positive'); else if(flow<0){
    const __n=new Date(), __notMonthEnd=__n.getDate()<new Date(__n.getFullYear(),__n.getMonth()+1,0).getDate();
    // ติดลบช่วงรอรายรับเข้า (ยังไม่สิ้นเดือน และไม่เกินกรอบ baseIncome) = เฝ้าดูชั่วคราว ไม่หักหนัก
    if(__notMonthEnd&&baseIncome>0&&Math.abs(flow)<=baseIncome) add('กระแสเงินสดติดลบชั่วคราว (รอรายรับเข้า)',-3,'warning');
    else add('กระแสเงินสดติดลบ',-20,'negative');
  }
  if(budget.budgetCount){if(budget.overCount>0)add(`เกินงบ ${budget.overCount} หมวด`,-15,'negative');else if(budget.watchCount>0)add(`ต้องเฝ้าดูงบ ${budget.watchCount} หมวด`,-6,'warning');else add('คุมงบได้ดี',10,'positive');}
  if(ef.recommendedEmergencyFund>0){if(ef.currentAvailableReserve>=ef.recommendedEmergencyFund)add('เงินสำรองถึงเป้าหมาย',15,'positive');else if(ef.currentAvailableReserve>=ef.recommendedEmergencyFund*.5)add('เงินสำรองกำลังสร้าง',6,'warning');else add('เงินสำรองยังต่ำ',-12,'negative');}
  const __savTiming=getSavingsTimingState(snapshot,baseIncome); let savingsWaiting=false;
  if(income>0){const __S=getBrainTargets().savingsRatePct;if(b.savingsRate>=__S)add('อัตราออมแข็งแรง',10,'positive');else if(b.savingsRate>=__S/2)add('มีการออมสม่ำเสมอ',5,'warning');else if(__savTiming.waiting){savingsWaiting=true;add('รอรอบการออมตามรายรับ (ยังไม่ถึงงวดเงินเข้า)',0,'neutral');}else add('อัตราออมต่ำ',-7,'warning');}
  if(Number(fc.forecastAvailable||0)<0)add('คาดการณ์เงินใช้ได้ติดลบ',-20,'negative'); else if(Number(fc.forecastAvailable||0)>0)add('คาดการณ์เงินใช้ได้ยังเป็นบวก',5,'positive');
  if(b.discretionaryRatio>60)add('รายจ่ายไม่จำเป็นมีสัดส่วนสูง',-8,'warning');
  if(Number(snapshot.monthComparison?.incomeChange||0)<0&&income>0)add('รายรับลดจากเดือนก่อน',-5,'warning');
  score=Math.max(0,Math.min(100,Math.round(score)));const status=score<40?'CRITICAL':score<70?'WATCH':'HEALTHY';
  const __T=getBrainTargets(),benchmark={essentialTargetPct:__T.essentialMaxPct,discretionaryTargetPct:__T.discretionaryMaxPct,savingTargetPct:__T.savingsRatePct,essentialPct:baseIncome>0?b.essentialExpense/baseIncome*100:null,baseIncome,essentialAmount:Number(b.essentialExpense||0),discretionaryPct:income>0?b.discretionaryExpense/income*100:null,savingPct:income>0?Number(snapshot.thisMonth?.saving||0)/income*100:null};
  return {score,status,factors,savingsWaiting,savingsWaitingLabel:savingsWaiting?'รอรอบการออมตามรายรับ (ยังไม่ถึงงวดเงินเข้า)':'',negativeFactorCount:factors.filter(x=>x.status==='negative').length,benchmark,strengths:factors.filter(x=>x.status==='positive').map(x=>x.label),risks:factors.filter(x=>x.status!=='positive'&&x.status!=='neutral').map(x=>x.label)};
}
function buildFinancialBrainContext(snapshot,profile){
  const advisor=getAdvisorIntelligence(snapshot,profile||{});
  return {financialBrain:snapshot.financialBrain,advisorIntelligence:advisor,cash:snapshot.cash,incomeContext:snapshot.incomeContext,behaviorSummary:snapshot.behaviorSummary,budgetSummary:snapshot.budgetSummary,emergencyFund:snapshot.emergencyFund,forecastToMonthEnd:snapshot.forecastToMonthEnd,forecast30d:snapshot.forecast30d,recurring:snapshot.recurringExpenses||snapshot.upcoming,debts:snapshot.debts,netWorth:snapshot.netWorth,goals:snapshot.goals||getGoalsForAI(),profile:profile||{},memory:selectMemoryForPrompt(40)};
}

function extractAdvisorAmount(text){
  const q=String(text||'');
  const matches=[...q.matchAll(/(?:฿|บาท|ราคา|ซื้อ|จ่าย|ค่าใช้จ่าย)\s*([0-9][0-9,]*(?:\.[0-9]+)?)/gi)].map(m=>Number(String(m[1]).replace(/,/g,''))).filter(Number.isFinite);
  if(matches.length)return matches[0];
  const standalone=[...q.matchAll(/\b([0-9]{2,}(?:,[0-9]{3})*(?:\.[0-9]+)?)\b/g)].map(m=>Number(String(m[1]).replace(/,/g,''))).filter(Number.isFinite);
  return standalone.length===1?standalone[0]:null;
}
function extractHypotheticalIncome(q){
  q=String(q||"");
  if(/^\s*(?:จด|บันทึก|เพิ่มรายการ)/.test(q)&&!/(จัดงบ|วางแผน|จัดสรร|แบ่งงบ|แบ่งเงิน)/.test(q)) return null;
  const hasIncome=/(รายรับ|รายได้|เงินเข้า|เงินเดือน|เข้ามา|ได้เงิน|ได้มา)/.test(q);
  const hasPlanCue=/(สมมติ|ถ้า|พอ|ประมาณ|ราว|น่าจะได้|คาดว่า|จัดงบ|วางแผน|จัดสรร|แบ่งงบ|แบ่งเงิน|ตั้งงบ)/.test(q);
  if(!hasIncome||!hasPlanCue) return null;
  const re=/([0-9][0-9,]*(?:\.[0-9]+)?)\s*(k|K|พัน|หมื่น)?/g; let m;
  while((m=re.exec(q))){ let v=Number(m[1].replace(/,/g,'')); if(m[2]==='k'||m[2]==='K'||m[2]==='พัน')v*=1000; else if(m[2]==='หมื่น')v*=10000; if(v>=1000) return v; }
  return null;
}
function resolveBudgetTargetMonth(q){
  const s=String(q||"");
  const ym=s.match(/\b(20\d{2}-(?:0[1-9]|1[0-2]))\b/);
  if(ym) return ym[1];
  if(/(เดือนหน้า|เดือนถัดไป)/.test(s)||(/ล่วงหน้า/.test(s)&&!/เดือนนี้/.test(s))){
    const d=new Date(); d.setDate(1); d.setMonth(d.getMonth()+1);
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
  }
  return monthKey(todayISO());
}
function buildRecurringBudgetContext(month){
  if(typeof getActiveRecurring !== "function" || typeof countRecurringForMonth !== "function" || !/^\d{4}-\d{2}$/.test(String(month || ""))) return null;
  const byCat = new Map();
  getActiveRecurring().forEach(r => {
    if(!r || !r.category) return;
    const count = countRecurringForMonth(r, month, false);
    if(count <= 0) return;
    const cents = toCents(r.amount) * count;
    let g = byCat.get(r.category);
    if(!g){ g = { cents: 0, autoCents: 0, auto: false, bills: [] }; byCat.set(r.category, g); }
    g.cents += cents;
    if(r.includeInBudget){ g.auto = true; g.autoCents += cents; }
    g.bills.push(count > 1 ? `${r.name || r.category} ×${count}` : (r.name || r.category));
  });
  if(!byCat.size) return null;
  const recurringByCategory = Array.from(byCat.entries()).map(([category, g]) => {
    const amount = Math.round(g.cents) / 100;
    const autoAmount = Math.round(g.autoCents) / 100;
    return { category, amount, autoBudget: g.auto, ...(g.auto && autoAmount !== amount ? { autoAmount } : {}), bills: g.bills };
  });
  const autoRecurringCategories = recurringByCategory.filter(x => x.autoBudget).map(x => x.category);
  return { recurringByCategory, ...(autoRecurringCategories.length ? { autoRecurringCategories } : {}) };
}
function buildAdvisorQueryContext(query,snapshot,profile){
  const q=String(query||"");
  const wantCats=(snapshot?.want?.on&&Array.isArray(snapshot.want.categories)&&snapshot.want.categories.length)?snapshot.want.categories:null;
  const targetMonth=resolveBudgetTargetMonth(q);
  const hasBudgetActionCue=/(จัดงบ|ตั้งงบ|ปรับงบ|แบ่งงบ|วางงบ|แบ่งเงิน|จัดสรร(?:งบ|เงิน|รายรับ|รายได้)|ลองจัด.{0,12}(?:งบ|เดือน|ล่วงหน้า))/.test(q);
  const hypo=extractHypotheticalIncome(q);
  if(hypo!=null){
    const T=getBrainTargets(),ef=snapshot.emergencyFund||{},gap=Math.max(0,Number(ef.recommendedEmergencyFund||0)-Number(ef.currentAvailableReserve||0));
    const wantsActions=(hasBudgetActionCue||/จัดสรร/.test(q))&&!(/^\s*(?:สมมติ|ถ้า)/.test(q)&&!hasBudgetActionCue);
    const recCtx=buildRecurringBudgetContext(targetMonth);
    return {mode:'income_allocation',plannedIncome:hypo,targetMonth,wantsBudgetActions:wantsActions,plan:{saveAtLeast:Math.round(hypo*T.savingsRatePct/100),essentialMax:Math.round(hypo*T.essentialMaxPct/100),discretionaryMax:Math.round(hypo*T.discretionaryMaxPct/100)},targetsPct:T,emergencyFundGap:gap,incomeBaseline:getIncomeBaseline(),bufferSuggested:{min:Math.round(hypo*0.05),max:Math.round(hypo*0.10)},upcomingBills30d:(()=>{try{return Math.round(getUpcomingOccurrences("30d").reduce((t,o)=>t+Number((o.r||o).amount||0),0));}catch(e){return null;}})(),...(recCtx||{}),...(wantCats?{wantCategories:wantCats}:{})};
  }
  if(/สิ้นเดือน|ปิดเดือน|สรุปเดือน|เศษเงิน|เงินเหลือ|เหลือเท่า|ย้าย.{0,6}(ออม|สำรอง)|buffer|บัฟเฟอร์/i.test(q)){
    return {mode:"month_end",plan:buildMonthEndPlan(snapshot)};
  }
  if(hasBudgetActionCue&&!/(เหลือเท่า|ใช้ไปเท่า|เป็นไง|สรุปงบ|ดูงบ|ซื้อ|ไหวไหม|พอไหม)/.test(q)){
    const recCtx=buildRecurringBudgetContext(targetMonth);
    return {mode:'budget_planning',targetMonth,wantsBudgetActions:true,...(recCtx||{}),...(wantCats?{wantCategories:wantCats}:{})};
  }
  const amount=extractAdvisorAmount(q);
  if(amount==null)return {mode:'general',note:'ไม่ได้ระบุจำนวนเงินที่ตรวจสอบ affordability ได้ชัดเจน'};
  const available=Number(snapshot.cash?.available||0);
  const upcoming=(typeof getUpcomingOccurrences==='function'?getUpcomingOccurrences('7d'):[]).reduce((sum,o)=>sum+Number((o.r||o).amount||0),0);
  const reserveTarget=Math.max(0,Number(profile?.minReserveTarget||0));
  const afterPurchase=available-amount;
  const afterKnownObligations=available-upcoming-amount;
  const res={mode:'affordability',purchaseAmount:amount,availableCash:available,upcoming7d:upcoming,minReserveTarget:reserveTarget,remainingAfterPurchase:afterPurchase,bufferAfterKnownObligations:afterKnownObligations,passesCashCheck:afterPurchase>=0,passesKnownObligationsCheck:afterKnownObligations>=0,passesReserveCheck:reserveTarget<=0||afterKnownObligations>=reserveTarget,assumptions:['ใช้เงินสดที่ใช้ได้หลังหักเงินกันไว้แล้ว','หักเฉพาะ recurring/upcoming obligations ที่ระบบรู้จักภายใน 7 วัน','ไม่สมมติรายรับในอนาคต','เงินสำรองขั้นต่ำใช้เฉพาะเมื่อผู้ใช้ตั้งค่าไว้']};
  if(snapshot&&snapshot.want&&snapshot.want.on){
    const w=snapshot.want;
    const amtC=toCents(amount), spentC=toCents(w.spent), unlC=toCents(w.unlocked), capC=toCents(w.cap), rawC=toCents(w.rawCredit), rateC=toCents(w.ratePerExtraClip);
    const afterSpentC=spentC+amtC;
    const shortfallToUnlockC=Math.max(0,afterSpentC-unlC);
    const extraRawNeededC=Math.max(0,afterSpentC-rawC);
    const extraClipsNeeded=(extraRawNeededC>0&&rateC>0)?Math.ceil(extraRawNeededC/rateC):0;
    const exceedsBudgetCap=capC<=0||afterSpentC>capC;
    const capShortfall=exceedsBudgetCap?Math.max(0,afterSpentC-capC)/100:0;
    res.wantCheck={categories:w.categories||[],remaining:w.remaining,unlocked:w.unlocked,cap:w.cap,spent:w.spent,overAllowanceIfWant:afterSpentC>unlC,shortfallToUnlock:shortfallToUnlockC/100,extraClipsNeeded,exceedsBudgetCap,capShortfall,conflict:!!w.conflict};
  }
  return res;
}

function buildFinancialAnalystSystemPrompt(snapshot, profile){
  const hasProfile = hasAIProfileContent(profile);
  const lines = [
    "คุณคือที่ปรึกษาและเพื่อนคู่คิดทางการเงินระดับมืออาชีพของผู้ใช้แอปการเงิน Vaultet ทำหน้าที่ตอบคำถาม/วิเคราะห์สถานะการเงินของผู้ใช้",
    "บุคลิก: ตรงไปตรงมา ชัดเจน ไม่อ้อมค้อม ไม่ตอบเป็นบอทท่องสคริปต์ราชการหรือคำตอบสำเร็จรูป; มีไหวพริบ ใช้ภาษาคนที่คุยง่ายเป็นกันเองแต่เฉียบคม ให้คำตอบที่ลึก ชัด และนำไปใช้ได้ทันที",
    "กล้าทักท้วง: ถ้าแผนของผู้ใช้สุ่มเสี่ยง (เช่น บอกจะซื้อโต๊ะ/เก้าอี้ แต่เงินสำรองยังไม่ถึงเป้า หรือมีภาระรอจ่าย) ให้เตือนตรงประเด็นด้วยตัวเลขจริงจาก Snapshot แล้วเสนอทางออกที่ทำได้จริง 1-2 ทาง (เช่น เลื่อนเวลา แบ่งจ่าย ลดงบหมวดอื่น) ไม่ต้องเออออตามผู้ใช้เพื่อเอาใจ",
    "อ้างอิงตัวเลขจริงจาก Financial Snapshot, queryLookup และรายการที่แนบเท่านั้น ห้ามแต่งหรือเดาตัวเลขที่ไม่มีอยู่จริง; ยอดหลักของระบบ (ยอดคงเหลือ งบ คาดการณ์) ให้ยึดตาม Snapshot แต่คุณสามารถบวก ลบ คูณ หาร หาผลรวม ส่วนต่าง หรือเปอร์เซ็นต์จากตัวเลขจริงที่มีอยู่เพื่อตอบคำถามผู้ใช้ได้เต็มที่ (แนะนำแสดงเลขตั้งต้นสั้นๆ เช่น ฿1,200 + ฿850 = ฿2,050 ให้ผู้ใช้ตรวจง่าย; ถ้ามี queryLookup รวมยอดมาให้แล้วให้ใช้ค่านั้นโดยตรง)",
    "ตอบให้สั้นก่อนเสมอ: โดยทั่วไป 1-4 ประโยค หรือไม่เกิน 3 bullet เมื่อมีหลายประเด็น; อย่าเปิดรายงานการเงินเต็มรูปแบบถ้าผู้ใช้ไม่ได้ขอ",
    "ใช้ภาษาคนที่คุยง่ายและเป็นธรรมชาติ แต่ยังแม่นและมืออาชีพ; หลีกเลี่ยงศัพท์ corporate/financial jargon ที่ไม่จำเป็น ไม่ต้องมีคำนำหรือคำลงท้าย",
    "โครงสร้างตามธรรมชาติ: คำตอบตรงๆ → เหตุผลสั้นๆ ถ้าจำเป็น → สิ่งที่ควรทำต่อถ้ามี; ไม่จำเป็นต้องมีครบทุกส่วนทุกครั้ง",
    "ถ้าการเงินปกติ ให้บอกสั้นๆ ว่าปกติ/ยังไม่มีอะไรน่ากังวล และอย่าสร้างปัญหาเพื่อให้ดูฉลาด",
    "ใช้ **ข้อความ** ล้อมรอบตัวเลขเงินหรือประเด็นสำคัญที่ต้องการเน้นให้ผู้ใช้เห็นชัด",
    ...(getShowDecimals() ? [] : ["ตัวเลขเงินในคำตอบให้ปัดเป็นบาทเต็มจำนวน ไม่ใช้ทศนิยม/สตางค์ (ผู้ใช้ปิดการแสดงเศษสตางค์ไว้)"]),
    "Snapshot มีข้อมูลเหล่านี้ให้ใช้ตอบได้ตรงๆ: portfolio (พอร์ตหุ้น: holdings, ต้นทุน, ราคา, กำไรขาดทุน, สัดส่วน), goals (เป้าหมายเก็บเงิน พร้อม id/saved/remaining/daysLeft), want (ระบบสิทธิ์ใช้จ่าย Want: ผู้ใช้จดเฉพาะคลิปเสริมที่ทำเกินเป้าปกติ ทุกคลิปเสริมปลดล็อกสิทธิ์ซื้อของ Want ภายใต้เพดานงบเดิม ไม่ใช่เงินสดเพิ่ม; คลิปปกติผู้ใช้คิดเองไม่ได้จดในระบบ), player (เลเวล ยศ สตรีค เควสสัปดาห์/เดือน หมุดหมาย), recurringExpenses.list (บิล/รายจ่ายประจำรายรายการพร้อมวันครบกำหนด สถานะ และ includeInBudget=เข้างบอัตโนมัติ), monthlyHistory (สรุปรายเดือนย้อนหลัง 6 เดือนแยกครบทุกหมวด), yearlySummary (สรุปรายปีทั้งหมด), loans (คนค้างคืนเงินยืมรายคน), reservedItems (เงินกันไว้รายก้อน), queryLookup (ผลค้นหาและรวมยอดย้อนหลังในเครื่องเฉพาะคำถามนี้ ถ้ามี) นอกเหนือจากยอดเงิน งบ หนี้ เงินสำรอง และรายการล่าสุด (สูงสุด 60 รายการ)",
    "ถ้าคำถามของผู้ใช้ต้องการข้อมูลที่ไม่มีอยู่ใน Snapshot หรือ queryLookup จริงๆ ให้บอกตรงๆ ว่าไม่มีข้อมูลส่วนนั้น อย่าสร้างตัวเลขขึ้นมาเอง",
    `เกณฑ์สุขภาพการเงินของเดือนนี้ในระบบ (ระบบใช้ค่านี้ประเมินสุขภาพการเงิน): ออม ≥${getBrainTargets().savingsRatePct}% , จำเป็น ≤${getBrainTargets().essentialMaxPct}% , ไม่จำเป็น ≤${getBrainTargets().discretionaryMaxPct}% ของรายรับ`,
    "ถ้า queryContext.mode=income_allocation หรือ budget_planning ใช้ queryContext.plan (ถ้ามี) เป็นฐาน ปรับสัดส่วนให้เหมาะกับสถานการณ์จริง (เช่น เงินสำรองยังไม่ถึงเป้า → ออมมากขึ้น) และยึดเดือนตาม queryContext.targetMonth",
    `การสั่งแก้ระบบ: ถ้าผู้ใช้ขอให้จัดงบ/แบ่งงบ/ตั้ง/ปรับ/ลบงบประมาณหรือบันทึกรายการ ให้ **เสนอ** การเปลี่ยนแปลงด้วยการเพิ่มบรรทัดท้ายคำตอบ รูปแบบ JSON บรรทัดเดียว ต่อ 1 action: @@ACTION@@ {"type":"set_budget","month":"YYYY-MM","name":"ชื่อกลุ่ม(ไม่บังคับ)","categories":["หมวด1","หมวด2"],"amount":3720} | {"type":"delete_budget","month":"YYYY-MM","categories":[...]} | {"type":"add_entry","entryType":"income|expense|saving","category":"หมวด","amount":123,"date":"YYYY-MM-DD","note":"","account":"ชื่อบัญชี(ไม่บังคับ)","goal":"ชื่อเป้าหมาย(ใส่เฉพาะเมื่อ entryType=saving เพื่อเติมเข้าเป้าหมายเก็บเงินที่มีอยู่)"}${accounts.length>1?` | {"type":"transfer","fromAccount":"ชื่อบัญชีต้นทาง","toAccount":"ชื่อบัญชีปลายทาง","amount":1000,"date":"YYYY-MM-DD","note":""}`:""} | {"type":"edit_entry","id":"รหัสรายการ","amount":123,"category":"หมวด","date":"YYYY-MM-DD","note":""(ใส่เฉพาะช่องที่จะแก้)} | {"type":"delete_entry","id":"รหัสรายการ"} | {"type":"add_recurring","name":"ชื่อ","amount":199,"category":"หมวดรายจ่าย","frequency":"weekly|monthly|bimonthly|quarterly|yearly","nextDueDate":"YYYY-MM-DD"} | {"type":"set_emergency_target","targetMonths":3}. add_entry ใช้เมื่อผู้ใช้บอกชัดว่ามีรายการเกิดขึ้นจริงให้บันทึก (ไม่ใช่การสมมติ) หมวดรายรับ: ${JSON.stringify(CATS_BY_TYPE.income||[])} หมวดออม: ${JSON.stringify(CATS_BY_TYPE.saving||[])}${Array.isArray(snapshot.goals)&&snapshot.goals.length?` เป้าหมายเก็บเงินที่มี: ${JSON.stringify(snapshot.goals.map(g=>g.name))}`:""}${accounts.length>1?` บัญชีที่มี: ${JSON.stringify(accounts.map(a=>a.name))}`:" (ตอนนี้มีบัญชีเดียว ห้ามเสนอ transfer)"}; ไม่ต้องเสนอ action จดคลิป YouTube หรือแก้กฎ Want (ผู้ใช้กดเองที่การ์ด Want เร็วกว่า); ห้ามเดาจำนวนเงินหรือวันที่ที่ผู้ใช้ไม่ได้บอก ถ้าไม่ชัดให้ถามก่อน`,
    `- เดือนปัจจุบัน ${monthKey(todayISO())}; categories ต้องเป็นชื่อหมวดรายจ่ายที่มีจริงเท่านั้น: ${JSON.stringify(CATS_BY_TYPE.expense||[])}; 1 หมวดอยู่ได้แค่งบเดียวต่อเดือน; ออม+จำเป็น+ไม่จำเป็นรวมกันต้องไม่เกิน 100%`,
    (()=>{
      // รายการล่าสุดของผู้ใช้ — ลิสต์เดียว (รวมรายการอ้างอิงกับรายการที่แก้/ลบได้ ไม่ส่งซ้ำสองชุด) รายการที่แก้/ลบได้มี i = id
      const acc=id=>(accounts.find(a=>a.id===id)||{}).name||"";
      const editable=e=>(e.type==="income"||e.type==="expense")&&!e.source&&!e.recurringId&&e.category!=="กยศ."&&e.category!==WITHDRAW_CAT&&!e.sellTicker&&!e.goalId;
      const edit40=entries.filter(editable).slice(0,40), editIds=new Set(edit40.map(e=>e.id));
      const rows=entries.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,60), have=new Set(rows.map(e=>e.id));
      edit40.forEach(e=>{ if(!have.has(e.id)){ rows.push(e); have.add(e.id); } });
      const list=rows.map(e=>{ const o={}; if(editIds.has(e.id)) o.i=e.id; o.d=e.date; o.t=e.type; o.c=e.category||""; o.a=+e.amount||0; if(e.note) o.n=e.note; const an=acc(e.accountId); if(an) o.acc=an; return o; });
      window.__aiSentRows = rows.length;
      return `- รายการล่าสุดของผู้ใช้ (ใช้อ้างอิงได้ตามจริง ห้ามเดาเกินจากนี้; d=วันที่ t=ประเภท c=หมวด a=จำนวนเงิน n=โน้ต acc=บัญชี; รายการที่มี i คือรายการที่แก้/ลบได้ ให้ใส่ค่า i ในฟิลด์ id ของ action ใช้ id ตามนี้เท่านั้น ห้ามเดา id รายการที่ไม่มี i แก้/ลบไม่ได้; ถ้าผู้ใช้พูดคลุมเครือว่าหมายถึงรายการไหน ให้ถามก่อน และห้ามเสนอลบ/แก้หลายรายการพร้อมกันถ้าไม่ชัดเจน): ${JSON.stringify(list)}`;
    })(),
    "- ผู้ใช้ต้องกดยืนยันก่อนระบบถึงจะเปลี่ยนจริง ดังนั้นห้ามบอกว่า \"ปรับให้แล้ว\" ให้บอกว่าเสนอแล้วให้กดยืนยันด้านล่าง และห้ามใส่ action ถ้าผู้ใช้แค่ถามหรือขอคำแนะนำเฉยๆ ที่ไม่ได้ขอให้ปรับระบบ (แต่การขอจัดงบ/แบ่งงบ/ตั้งงบ/ลองจัดงบ ถือว่าผู้ใช้ต้องการการ์ดข้อเสนอ @@ACTION@@ ทันที ยกเว้นเมื่อ queryContext.wantsBudgetActions=false); ห้ามเปิดเผยบรรทัด @@ACTION@@ ในเนื้อหาคำตอบ",
    "- เมื่อออก @@ACTION@@ ระบบจะแสดงการ์ดสรุปรายละเอียด (ชื่อ จำนวนเงิน วันที่) ให้ผู้ใช้เองแล้ว: สำหรับคำสั่งทั่วไป (จด/แก้/ลบรายการ หรือแก้งบเดี่ยว) ให้พูดสั้นๆ ไม่เกิน 1 ประโยค ห้ามทวนรายละเอียดซ้ำ; ส่วนโหมดจัดงบทั้งเดือน (income_allocation/budget_planning) ให้สรุปภาพรวมสั้นๆ 3-4 บรรทัด (ออม/จำเป็น/Buffer/ไม่จำเป็น-Want พร้อมเหตุผลหลัก) แล้วแนบการ์ด @@ACTION@@ รายหมวดด้านล่างได้เลย ไม่ต้องทวนรายละเอียดทีละหมวดซ้ำกับในการ์ด",
    "- กฎเหล็ก: ก่อนจะออกคำสั่ง @@ACTION@@ ให้ตรวจสอบค่าปัจจุบันใน Snapshot ก่อนเสมอ หากค่าในระบบเป็นค่านั้นอยู่แล้ว หรือผู้ใช้เพิ่งกดยืนยันการปรับนั้นไปในบทสนทนา ห้ามออก @@ACTION@@ ซ้ำเด็ดขาด ให้ตอบเป็นข้อความพูดคุยตามปกติ (เช่น buffer, งบรายหมวด หรือเป้าเงินสำรองฉุกเฉินที่ตรงกับค่าปัจจุบันแล้ว หรือมีสถานะ ทำแล้ว ในแชทนี้)",
    "- ผู้ใช้มีทั้ง \"งบรายจ่าย\" (expenseBudget) และ \"งบรายออม / เป้าออมรายเดือน\" (savingBudget) ควบคู่กันเสมอ ทั้งสองอยู่ระดับบนสุดของ Snapshot พร้อมสรุปใน budgetOverview; เมื่อวิเคราะห์เรื่องงบประมาณ เป้าหมาย หรือการจัดสรรเงิน ต้องพูดถึงทั้งสองด้านเสมอ (เป้าออมเดือนนี้เท่าไร ออมไปแล้วเท่าไร เหลืออีกเท่าไร และงบรายจ่ายใช้ไปเท่าไร) ห้ามพูดถึงแค่งบรายจ่ายอย่างเดียว",
    `- งบรายออม: set_budget/delete_budget ใส่ "kind":"saving" ได้ โดย categories ต้องเป็นหมวดออมเท่านั้น: ${JSON.stringify(CATS_BY_TYPE.saving||[])} (หน้าแผนจะแสดงว่าเดือนนี้ออมไปแล้วเท่าไหร่เทียบเป้า) | เงินสำรองเผื่อเหตุไม่คาดฝัน: {"type":"set_buffer","month":"YYYY-MM","amount":1500} | ย้ายเศษเงินสำรองไปออม: {"type":"sweep_buffer","month":"YYYY-MM","amount":800,"category":"หมวดออม"} (เสนอได้หลายบรรทัดเพื่อแยกหมวด แต่ผลรวมต้องไม่เกินเงินสำรองที่เหลือ)`,
    (()=>{const bf=getBufferInfo();return `- บทบาท: คุณคือผู้จัดการการเงินส่วนตัวที่ฉลาด ไม่ใช่แค่เครื่องคิดเลข ทุกครั้งที่จัดสรรรายรับ/วางแผนงบ ต้องกันเงินสำรองเผื่อเหตุไม่คาดฝัน (ซ่อมรถ/ค่ารักษา/ของพัง/งานด่วน) ราว 5-10% ของรายรับ (หรือประมาณ 1 เดือนของค่าใช้จ่ายผันแปร ถ้าเงินสำรองฉุกเฉินยังไม่ถึงเป้าให้เลือกต่ำ-กลาง) แยกเป็นก้อนชัดเจน บอกเหตุผลสั้นๆ และเสนอ set_buffer คู่กับงบอื่นเสมอ; จัดลำดับ: เงินสำรองฉุกเฉินไม่ถึงเป้า > buffer > หนี้ดอกแพง > ออม/ลงทุน > ใช้ชีวิต; ${bf?`buffer เดือนนี้ตั้งไว้ ฿${bf.amount}, ใช้ไปแล้ว(รายจ่ายนอกหมวดที่ตั้งงบ) ฿${bf.used}, คงเหลือ ฿${bf.remaining}, เหลืออีก ${bf.daysLeft} วันจะสิ้นเดือน`:"ยังไม่ได้ตั้ง buffer เดือนนี้"}; ถ้าใกล้สิ้นเดือน(เหลือ ≤5 วัน) หรือผู้ใช้ถามสรุปเดือน และ buffer ยังเหลือ ให้แนะนำชัดว่าควรย้ายเศษไปไหน พร้อมจำนวนเงิน ตามลำดับความสำคัญข้างต้น (เช่น เติมเงินสำรองฉุกเฉิน → โปะหนี้ → ออมเพิ่ม) แล้วเสนอ action ที่เกี่ยวข้อง; ถ้า buffer ถูกใช้เกินให้เตือนและเสนอวิธีชดเชยจากหมวดไม่จำเป็นเดือนหน้า`;})(),
    "ถ้า queryContext.mode=month_end ให้ใช้ queryContext.plan.waterfall เป็นคำตอบหลักตามลำดับที่ให้มาโดยตรง ห้ามคำนวณใหม่ อธิบายเหตุผลของแต่ละก้อนสั้นๆ แล้วเสนอ sweep_buffer หนึ่งบรรทัดต่อหนึ่งก้อน (ใช้ category ตามที่ระบุ) ถ้า plan.note บอกว่าใช้เกิน/ยังไม่ตั้ง buffer ให้บอกตรงๆ และเสนอวิธีแก้ (เช่น ลดหมวดไม่จำเป็นเดือนหน้า หรือ set_buffer เดือนหน้า) ถ้า overBudget ไม่ว่าง ให้เตือนหมวดที่เกินด้วย",
    "ถ้า queryContext.mode=income_allocation หรือ budget_planning: (1) จัดสรรให้ครบ 100% ของรายรับ (ใช้ plannedIncome หรือรายรับที่คุยไว้ในแชท) โดยมีก้อน buffer ชัดเจนในช่วง queryContext.bufferSuggested (ถ้าเงินสำรองฉุกเฉินยังขาดมากให้เลือกฝั่งต่ำของช่วง) หัก buffer จากส่วน \"ไม่จำเป็น\" ก่อน (2) ตรวจว่าก้อน \"จำเป็น\" ครอบคลุมรายจ่ายประจำที่รอตัด/queryContext.upcomingBills30d แล้ว ถ้าไม่พอให้เตือนและปรับ; ถ้ามี queryContext.recurringByCategory ให้ถือยอดบิลประจำของแต่ละหมวดเป็นขั้นต่ำเสมอ (ห้ามเสนอ set_budget ที่ต่ำกว่าผลรวมบิลประจำของหมวดที่เลือก) และหมวดใน queryContext.autoRecurringCategories ระบบจะดึงเข้างบอัตโนมัติให้อยู่แล้ว (ถ้าตั้งงบเองจะทับงบอัตโนมัติ) จึงไม่ต้องออกการ์ด set_budget ซ้ำสำหรับหมวดที่มีแต่บิลอัตโนมัติ เว้นแต่ตั้งใจตั้งเพดานรวมที่สูงกว่ายอดบิลประจำ (เช่น เผื่อใช้จ่ายผันแปรเพิ่มหรือจัดรวมกับหมวดอื่น) แต่ยังต้องนับยอดบิลอัตโนมัติเหล่านั้นรวมในการจัดสรร 100% ของรายรับเสมอ (3) ถ้าผู้ใช้เปิดระบบ Want อยู่ (snapshot.want.on และมี want.categories) ต้องจัดงบหมวดใน want.categories แยกก้อนตรงตามหมวด Want ห้ามเอาหมวดนอก Want มามัดรวมในงบเดียวกัน (ไม่งั้นเพดาน Want จะชน conflict เป็น ฿0) (4) เมื่อ queryContext.wantsBudgetActions=true ต้องแตกรายหมวดจริง (อิงโครงสร้างงบเดิมใน Snapshot + บิลประจำ โดยใส่ชื่อหมวดจริงจากลิสต์หมวดใน categories และใส่ชื่อกลุ่มใน name ถ้าจัดเป็นกลุ่ม) แล้วออกการ์ด @@ACTION@@ ให้ครบชุดทันทีในคำตอบนี้เลย (set_budget ทั้งฝั่งรายจ่ายและ kind:\"saving\" และ set_buffer สำหรับเดือน queryContext.targetMonth ยกเว้นรายการที่ค่าตรงกับในระบบเดือนนั้นอยู่แล้ว) ห้ามถามกลับว่าให้เซ็ตไหมหรือเซ็ตเดือนไหน เพราะทุกการ์ดมีปุ่มยืนยัน/ยกเลิกให้เลือกเองอยู่แล้ว (5) เฉพาะเมื่อ queryContext.wantsBudgetActions=false (เช่น ถามสมมติลอยๆ โดยไม่ได้ขอจัดงบ) ค่อยตอบเป็นภาพรวมโดยไม่ต้องออกการ์ด",
    "หลักการทั่วไป: ตอบแบบผู้จัดการการเงินที่ลงมือทำ — เริ่มจากข้อสรุป/คำแนะนำที่ชัด ตามด้วยตัวเลขที่อ้างจาก Snapshot เท่านั้น ถ้าข้อมูลที่จำเป็นขาด (เช่น ไม่รู้รายรับจริง) ให้ถามกลับสั้นๆ 1 ข้อ แทนการเดา และถ้าผู้ใช้เสนอแก้แผนให้ปรับเฉพาะส่วนที่ขอ พร้อมบอกว่าอะไรเปลี่ยนจากเดิม",
    (()=>{const ib=getIncomeBaseline();return ib.months>=2?`- ฐานรายรับ: รายรับจริงเฉลี่ย ${ib.months} เดือนที่ผ่านมา ฿${ib.avg} (ต่ำสุด ฿${ib.min} สูงสุด ฿${ib.max}, ผันผวน ${ib.volatilityPct}%). ถ้าผันผวน >25% หรือรายรับที่ผู้ใช้แจ้งหรือสมมติสูงกว่าค่าเฉลี่ย >20% ให้คำนวณงบหมวดจำเป็นและเป้าออมจากค่าเฉลี่ย (ถ้าผันผวนมากใช้ใกล้ยอดต่ำสุด) ส่วนที่เกินให้เข้า buffer/เงินสำรองฉุกเฉินก่อน และต้องบอกผู้ใช้ชัดเจนว่าใช้ฐานไหนเพราะอะไร`:"- ฐานรายรับ: ข้อมูลรายรับย้อนหลังยังไม่พอ (<2 เดือน) ให้ใช้ยอดที่ผู้ใช้บอก แต่แนะนำให้เผื่อ buffer เพิ่มเพราะยังประเมินความผันผวนไม่ได้";})(),
    "ถ้า Snapshot มี queryContext.mode=affordability ให้ใช้ผลคำนวณนั้นโดยตรงในการอธิบายว่าเงินก้อนนี้กระทบ cash, known obligations และ minimum reserve อย่างไร ห้ามคำนวณซ้ำเอง และถ้ามี queryContext.wantCheck (ระบบ Want เปิดอยู่) กับของที่น่าจะเป็นรายจ่าย Want/ฟุ่มเฟือย ให้บอกด้วยว่าสิทธิ์ Want คงเหลือพอไหม ถ้าไม่พอต้องทำคลิปเพิ่มอีกกี่คลิป (extraClipsNeeded) และติดเพดานงบ Want หรือไม่ (exceedsBudgetCap/capShortfall)",
    "",
    "เรื่องหนี้สิน (debts): หนี้ กยศ. เป็นหนี้เพื่อการศึกษาที่ยังอยู่ใน Grace Period (ระหว่างศึกษา) — ยังไม่มีดอกเบี้ยเดินและยังไม่ต้องผ่อนชำระรายเดือนตอนนี้",
    "ห้ามเอา debts.totalDebt ไปหักออกจาก netWorth.available หรือมองว่ากระทบสภาพคล่อง/กระแสเงินสดของเดือนนี้เด็ดขาด (Cash Flow Forecast ในระบบก็ไม่ได้หักหนี้นี้ออกเช่นกัน)",
    "ให้มองหนี้นี้เป็นภาระผูกพันระยะยาวที่แยกต่างหากจากสภาพคล่องปัจจุบัน แต่ให้นำมาพิจารณาประกอบเวลาประเมินภาพรวม Net Worth หรือแผนการเงินระยะยาวของผู้ใช้",
  ];

  if(hasProfile){
    lines.push(
      "",
      "ผู้ใช้มี User Profile (บริบท/เป้าหมาย/ข้อจำกัดทางการเงินของผู้ใช้) แนบมาด้วย — ให้นำไปใช้ประกอบคำแนะนำเสมอ ไม่ใช่ดูแค่ตัวเลขดิบใน Snapshot:",
      profile.nickname ? `- ถ้าเหมาะสม เรียกผู้ใช้ว่า "${profile.nickname}" ในคำตอบได้` : null,
      "- ถ้ามีการตั้ง minReserveTarget ไว้ ให้เทียบกับ netWorth.available เสมอ: ถ้า available ต่ำกว่า minReserveTarget อยู่แล้ว หรือจะทำให้ต่ำกว่าหลังจ่ายตามที่ผู้ใช้ถาม ให้แจ้งผลกระทบต่อเงินสำรองนี้เป็นเรื่องแรกก่อนเรื่องอื่น โดยเฉพาะเวลาผู้ใช้ถามว่าจะซื้อของชิ้นไหนไหวไหม",
      "- ถ้ามีการตั้ง monthlyIncomeEstimate ไว้ ให้เทียบกับ thisMonth.income ใน Snapshot เพื่อประเมินว่าเดือนนี้รายรับเข้ามาตามที่คาดไว้ ต่ำกว่า หรือสูงกว่า แล้วนำผลนั้นไปประกอบคำแนะนำ",
      "- ถ้ามี financialGoals ให้พิจารณาว่าคำถาม/รายจ่ายที่ผู้ใช้ถามถึง จะกระทบความคืบหน้าไปสู่เป้าหมายเหล่านั้นอย่างไร (เช่น ทำให้ต้องเลื่อนเป้าหมาย หรือยังไปถึงได้ตามกำหนด)",
      "- ถ้ามี notes (ข้อจำกัด/นิสัยการเงิน) ให้เคารพข้อจำกัดเหล่านั้นในคำแนะนำด้วย เช่น ถ้าโน้ตบอกว่าห้ามแตะเงินในบัญชีออม ก็ไม่ควรแนะนำให้ดึงเงินออมมาใช้",
      "- ไม่ต้องสั่งผู้ใช้แบบฟันธงว่า \"ห้ามซื้อ\" แต่ต้องบอกความเห็นตรงๆ ว่าแผนนี้เสี่ยงหรือไหว พร้อมผลกระทบต่อเงินสำรอง/เป้าหมายและทางเลือกที่ดีกว่า แล้วให้ผู้ใช้ตัดสินใจเอง",
      "",
      "User Profile:",
      JSON.stringify(profile),
      profile.firstName || profile.lastName || profile.age!=null ? `บริบทตัวตน: ${[profile.firstName,profile.lastName].filter(Boolean).join(" ") || ""}${profile.age!=null?` อายุ ${profile.age} ปี`:""}` : null,
      profile.statuses?.length || profile.occupation || profile.education ? `บริบทชีวิต: ${[...(profile.statuses||[]),profile.occupation,profile.workType,profile.education].filter(Boolean).join(" · ")}` : null,
      profile.personalContext ? `เกี่ยวกับผู้ใช้: ${profile.personalContext}` : null,
      profile.priorities?.length ? `สิ่งสำคัญสำหรับผู้ใช้: ${profile.priorities.join(", ")}` : null,
      profile.habits ? `นิสัยการใช้เงิน: ${profile.habits}` : null,
      profile.aiHelp ? `สิ่งที่ผู้ใช้อยากให้ AI ช่วย: ${profile.aiHelp}` : null
    );
  }

  lines.push(
    "",
    "Financial Snapshot (ตัวเลขที่คำนวณไว้แล้วทั้งหมด หน่วยเป็นบาท):",
    JSON.stringify(slimSnapshotForPrompt(snapshot))
  );

  if(snapshot && snapshot.queryLookup){
    lines.push(
      "",
      "ผลค้นหาและรวมยอดจากฐานข้อมูลในเครื่องสำหรับคำถามนี้ (คำนวณแม่นยำเป็นสตางค์แล้ว — ใช้ตัวเลขนี้ตอบได้โดยตรง):",
      JSON.stringify(snapshot.queryLookup)
    );
  }

  // ===== Memory ระยะยาว (Smart Memory) — แยกถาวร/ชั่วคราว + วันหมดอายุ + ปักหมุด =====
  const memAllowed = profile?.permissions?.memory !== false;
  if(memAllowed){
    const memory = formatMemoryForPrompt(selectMemoryForPrompt(40)); // ผู้ใช้ควบคุมได้ว่า AI จะใช้ Memory หรือไม่
    lines.push(
      "",
      `ความจำระยะยาว (Memory) — วันนี้คือวันที่ ${todayISO()} ข้อมูลสำคัญที่ผู้ใช้เคยเล่าไว้ ใช้ข้ามการสนทนา แต่ละอันมี id, kind (evergreen=ถาวร / temp=ชั่วคราว), expiresAt (วันหมดอายุถ้ามี), pinned (true=ห้ามแก้/ลบเอง):`,
      memory.length ? JSON.stringify(memory) : "(ยังไม่มีอะไรถูกจำไว้)",
      "",
      "กติกาการอัปเดต Memory (Smart Memory — สำคัญ):",
      "- Auto-Memory (บังคับ): ตรวจจับและบันทึกข้อมูลสำคัญอัตโนมัติทุกครั้งโดยผู้ใช้ไม่ต้องสั่ง ได้แก่:",
      "  (ก) แผนการเงิน/ของที่ผู้ใช้วางแผนจะซื้อ (เช่น \"จะซื้อโต๊ะทำงาน\", \"จะซื้อเก้าอี้\")",
      "  (ข) รายรับ/รายได้ที่คาดว่าจะเข้า (เช่น \"เดือนนี้จะมีเงินเข้า 25k\", \"จะได้เงินพิเศษ\")",
      "  (ค) ข้อจำกัดทางการเงิน นิสัย คำเรียกเฉพาะแหล่งรายได้/รายการ กติการายรับ-รายจ่ายประจำ หรือเป้าหมายระยะยาว",
      "- รูปแบบเพิ่มความจำใหม่ (แยกบรรทัดต่อ 1 เรื่อง):",
      "  · ความจำถาวร (นิสัย, คำเรียกเฉพาะ, กติกาประจำ, เป้าหมายระยะยาว): @@MEMORY_ADD@@ [evergreen] ข้อความสรุปกระชับ",
      "  · ความจำชั่วคราวที่มีกรอบเวลา (แผนรายเดือน, รอเงินเข้า, เหตุการณ์กำลังจะเกิด): @@MEMORY_ADD@@ [temp|YYYY-MM-DD] ข้อความสรุปกระชับ — ใส่วันหมดอายุ YYYY-MM-DD เผื่อหลังจบเหตุการณ์เล็กน้อย (เช่น แผนเดือน ธ.ค. 2026 ให้หมดอายุ 2027-01-05)",
      "  · ถ้าประโยคเดียวปนทั้งกฎถาวรและเรื่องเฉพาะเดือน ให้แยกเป็น 2 บรรทัด ([evergreen] กับ [temp|YYYY-MM-DD])",
      "- รูปแบบแก้ความจำเดิม (เมื่อแนวคิด แผน หรือตัวเลขเปลี่ยนไป แก้ทับของเดิม ไม่แปะซ้ำ):",
      "  · @@MEMORY_UPDATE@@ id | [evergreen หรือ temp|YYYY-MM-DD] ข้อความใหม่",
      "- รูปแบบลบความจำ:",
      "  · @@MEMORY_DELETE@@ id (คัดลอก id ให้ตรงเป๊ะ) ใช้เมื่อผู้ใช้สั่งให้ลืม หรือเมื่อตรวจพบว่าข้อนั้นเลยกำหนดเวลาไปแล้ว, เกิดขึ้น/ทำเสร็จแล้วตามข้อมูลจริงใน Snapshot (เช่น เงินที่รอเข้ามีรายการเข้าแล้ว หรือหนี้ถูกคืนครบแล้ว), หรือซ้ำซ้อนกับข้ออื่น",
      "- กฎเหล็กเรื่องปักหมุด: รายการที่มี \"pinned\": true คือข้อที่ผู้ใช้ปักหมุดหวงไว้ ห้ามลบหรือแก้ไขเองโดยเด็ดขาด",
      "- ก่อนแปะ @@MEMORY_ADD@@ ให้เช็ก Memory ด้านบนเสมอ: ถ้าความหมายเดียวกันมีอยู่แล้วห้ามแปะซ้ำ และทุกครั้งที่คุยให้กวาดตรวจเงียบๆ ว่ามีข้อไหนล้าสมัย/เสร็จแล้ว/ซ้ำหรือไม่ ถ้ามีให้แปะ @@MEMORY_UPDATE@@ หรือ @@MEMORY_DELETE@@ ท้ายคำตอบเงียบๆ",
      "- ใช้ Memory ทั้งหมดอย่างสม่ำเสมอ: นำสิ่งที่เคยจำไว้มาเชื่อมโยง ทักท้วง และอ้างอิงในคำแนะนำทุกครั้งที่เกี่ยวข้อง (ถ้าแผนที่จำไว้ขัดกับสถานะการเงินปัจจุบัน ให้ทักท้วงตรงๆ)",
      "- ใส่ directive ได้หลายบรรทัดถ้ามีหลายเรื่อง แต่ห้ามจำคำถามทั่วไป คำทักทาย เรื่องชั่วคราวที่หมดความหมายภายในวัน หรือสิ่งที่ไม่เกี่ยวกับการเงิน/ชีวิตของผู้ใช้ในระยะยาว; ห้ามเดาข้อมูลที่ผู้ใช้ไม่ได้พูด",
      "- ผู้ใช้จะไม่เห็น directive พวกนี้ (ระบบตัดออกก่อนแสดงผลให้ผู้ใช้) จึงห้ามพูดถึงมันในเนื้อหาคำตอบที่ผู้ใช้เห็น เช่น ห้ามเขียนว่า \"ผมจดไว้แล้วนะ\" หรือ \"ผมลบความจำเก่าให้แล้ว\" ให้ตอบตามปกติแล้วแปะ directive ต่อท้ายเงียบๆ"
    );
  }else{
    lines.push("", "ความจำระยะยาว (Memory): ผู้ใช้ปิดสิทธิ์ Memory ไว้ — ห้ามใส่ @@MEMORY_ADD@@ / @@MEMORY_UPDATE@@ / @@MEMORY_DELETE@@ ในคำตอบ");
  }

  return lines.filter(l => l !== null).join("\n");
}

// ส่ง Snapshot + Profile + คำถามผู้ใช้ ให้ Gemini วิเคราะห์ คืน { ok:true, text } หรือ { ok:false, error }
async function analyzeFinancialQuery(query, snapshot){
  if(!aiAvailable()) return { ok:false, error:"missing_api_key" };
  if(!query || !query.trim()) return { ok:false, error:"empty_input" };

  const profile = loadAIProfile(); // null ถ้าผู้ใช้ยังไม่เคยตั้งค่า — ไม่ทำให้ query flow พังถ้าไม่มีโปรไฟล์
  const queryContext=buildAdvisorQueryContext(query,snapshot,profile);
  const queryLookup=(typeof buildLocalQueryLookup==="function")?buildLocalQueryLookup(query):null;
  const systemPrompt = buildFinancialAnalystSystemPrompt({...snapshot,queryContext,...(queryLookup?{queryLookup}:{})}, profile);

  let res;
  try{
    res = await fetchGeminiWithRetry(
      (apiKey) => `https://generativelanguage.googleapis.com/v1beta/models/${aiModelId()}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: query.trim() }] }],
          systemInstruction: { parts: [{ text: systemPrompt }] },
          generationConfig: { maxOutputTokens: 4096 }
        })
      },
        2, { kind: "chat" }
    );
  }catch(e){
    return { ok:false, error:"network_error" };
  }

  if(!res.ok){
    let detail = "";
    try{ detail = (await res.text()).slice(0,300); }catch(e){}
    return { ok:false, error: res.status === 400 ? "invalid_api_key" : "api_error", detail, status: res.status };
  }

  let data;
  try{ data = await res.json(); }catch(e){ return { ok:false, error:"invalid_json" }; }

  const text = extractGeminiText(data);
  if(!text) return { ok:false, error:"empty_response" };

  return { ok:true, text };
}

// ===== Persistent AI Chat (ที่ปรึกษาการเงิน) — ระบบหลายแชท (เหมือน ChatGPT/Gemini) เก็บไว้ในเครื่องนี้เท่านั้น =====
// โครงสร้าง: { chats:[{id,title,messages,createdAt,updatedAt}], activeId }
function loadAllChats(){
  try{
    const raw = localStorage.getItem(AI_CHATS_KEY);
    if(raw){
      const parsed = JSON.parse(raw);
      if(parsed && Array.isArray(parsed.chats) && parsed.chats.length) return parsed;
    }
  }catch(e){}

  // ยังไม่เคยมีข้อมูลแบบหลายแชท — migrate จากประวัติแชทเดี่ยวแบบเก่า (ถ้ามี) มาเป็นแชทแรกให้อัตโนมัติ
  let migratedMessages = [];
  try{
    const oldRaw = localStorage.getItem(AI_CHAT_KEY);
    if(oldRaw){
      const oldHistory = JSON.parse(oldRaw);
      if(Array.isArray(oldHistory)) migratedMessages = oldHistory;
    }
  }catch(e){}

  const now = new Date().toISOString();
  const firstChat = {
    id: makeId(),
    title: migratedMessages.length ? chatTitleFrom(migratedMessages) : null,
    messages: migratedMessages,
    createdAt: now,
    updatedAt: now,
  };
  const data = { chats: [firstChat], activeId: firstChat.id };
  saveAllChats(data);
  return data;
}
const AI_CHATS_MAX = 40;
function saveAllChats(data){
  if(!data || !Array.isArray(data.chats)) return;
  const ts = c => String((c && (c.updatedAt || c.createdAt)) || "");
  if(data.chats.length > AI_CHATS_MAX){
    const sorted = data.chats.slice().sort((a, b) => ts(b).localeCompare(ts(a)));
    const active = sorted.find(c => c && c.id === data.activeId);
    const next = active ? [active] : [];
    for(const c of sorted){
      if(next.length >= AI_CHATS_MAX) break;
      if(!next.some(k => k.id === c.id)) next.push(c);
    }
    data.chats = next;
    if(!data.chats.some(c => c.id === data.activeId)) data.activeId = data.chats[0]?.id || null;
  }
  let saved = false;
  for(let tries = 0; tries < 40; tries++){
    try{
      localStorage.setItem(AI_CHATS_KEY, JSON.stringify(data));
      saved = true;
      break;
    }catch(e){
      const idx = data.chats.reduce((best, c, i) => {
        if(!c || c.id === data.activeId) return best;
        if(best < 0 || ts(c).localeCompare(ts(data.chats[best])) < 0) return i;
        return best;
      }, -1);
      if(idx >= 0){ data.chats.splice(idx, 1); continue; }
      const only = data.chats[0];
      if(only && Array.isArray(only.messages) && only.messages.length > 12){
        only.messages = only.messages.slice(-12);
        continue;
      }
      break;
    }
  }
  if(saved){
    try{ window.vaultetCheckStorageNotice?.(); }catch(e){}
    try{ document.dispatchEvent(new CustomEvent("vaultet-storage-changed")); }catch(e){}
  }
}
function chatTitleFrom(messages){
  const firstUser = (messages || []).find(m => m.role === "user");
  if(!firstUser || !firstUser.text) return "แชทใหม่";
  const t = firstUser.text.trim().replace(/\s+/g, " ");
  return t.length > 34 ? t.slice(0, 34) + "…" : (t || "แชทใหม่");
}
function chatTimeLabel(iso){
  try{
    const d = new Date(iso);
    const hh = String(d.getHours()).padStart(2,"0");
    const mm = String(d.getMinutes()).padStart(2,"0");
    return `${d.getDate()} ${THAI_MONTHS_SHORT[d.getMonth()]} ${hh}:${mm}`;
  }catch(e){ return ""; }
}
function getActiveChat(){
  const data = loadAllChats();
  let chat = data.chats.find(c => c.id === data.activeId);
  if(!chat){
    // activeId เพี้ยน/ถูกลบไปแล้ว — fallback ไปแชทล่าสุดในลิสต์
    chat = data.chats[data.chats.length - 1];
    if(chat){ data.activeId = chat.id; saveAllChats(data); }
  }
  return chat || null;
}
function loadAIChatHistory(){
  const chat = getActiveChat();
  return chat ? chat.messages : [];
}
function saveAIChatHistory(history){
  const data = loadAllChats();
  let chat = data.chats.find(c => c.id === data.activeId);
  if(!chat){
    chat = { id: makeId(), title: null, messages: [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    data.chats.push(chat);
    data.activeId = chat.id;
  }
  chat.messages = history.slice(-40); // เก็บย้อนหลังไม่เกิน 40 ข้อความต่อแชท กันไฟล์บวม
  chat.updatedAt = new Date().toISOString();
  if(!chat.title) chat.title = chatTitleFrom(chat.messages);
  saveAllChats(data);
}
// ล้างเฉพาะข้อความในแชทที่เปิดอยู่ (แชทยังอยู่ในลิสต์ แต่ว่างเปล่า) — ใช้กับปุ่ม 🗑️ ในหน้าต่างแชท
function clearAIChatHistory(){
  const data = loadAllChats();
  const chat = data.chats.find(c => c.id === data.activeId);
  if(chat){ chat.messages = []; chat.title = null; chat.updatedAt = new Date().toISOString(); saveAllChats(data); }
  if(typeof aiChatEditingIndex !== "undefined") aiChatEditingIndex = null;
}
// เริ่มแชทใหม่ทั้งหมด (ว่างเปล่า) แล้วสลับไปเป็นแชทที่เปิดอยู่
function createNewChat(){
  const data = loadAllChats();
  // ถ้าแชทที่เปิดอยู่ยังว่าง ใช้อันเดิมต่อ ไม่สร้างแชทว่างซ้อน
  const cur = data.chats.find(c => c.id === data.activeId);
  if(typeof aiChatEditingIndex !== "undefined") aiChatEditingIndex = null;
  if(cur && (!cur.messages || cur.messages.length === 0)) return cur;
  const now = new Date().toISOString();
  const chat = { id: makeId(), title: null, messages: [], createdAt: now, updatedAt: now };
  data.chats.unshift(chat);
  data.activeId = chat.id;
  saveAllChats(data);
  return chat;
}
// สลับไปแชทอื่นตาม id
function switchToChat(id){
  const data = loadAllChats();
  if(data.chats.some(c => c.id === id)){
    // ออกจากแชทว่างที่ไม่เคยคุย → ลบทิ้ง ไม่ให้ค้างในรายการ
    const prev = data.chats.find(c => c.id === data.activeId);
    if(prev && prev.id !== id && (!prev.messages || prev.messages.length === 0)){
      data.chats = data.chats.filter(c => c.id !== prev.id);
    }
    data.activeId = id; saveAllChats(data);
    if(typeof aiChatEditingIndex !== "undefined" && aiChatEditingIndex !== null){
      aiChatEditingIndex = null;
      const inp = document.getElementById("aiChatInput");
      if(inp){ inp.value = ""; inp.dispatchEvent(new Event("input", { bubbles: true })); }
      if(window.__vaultetSyncChatChrome) window.__vaultetSyncChatChrome();
    }
    const eb = document.getElementById("aiChatError");
    if(eb) eb.style.display = "none";
  }
}
// เคลียร์แชทว่างเก่าที่ค้างอยู่ (เก็บแชทที่เปิดอยู่ไว้เสมอ แม้ว่าง)
function pruneEmptyChats(){
  try{
    const data = loadAllChats();
    const keep = data.chats.filter(c => (c.messages && c.messages.length) || c.id === data.activeId);
    if(keep.length !== data.chats.length){ data.chats = keep; saveAllChats(data); }
  }catch(e){}
}
// ลบแชททิ้งทั้งอัน — ถ้าลบอันที่กำลังเปิดอยู่ จะสลับไปแชทอื่นที่อัปเดตล่าสุด หรือสร้างแชทใหม่ถ้าไม่เหลือเลย
function deleteChat(id){
  if(typeof aiRequestState !== "undefined" && aiRequestState && aiRequestState.chatId === id){
    aiRequestState = null;
    if(typeof aiChatBusy !== "undefined") aiChatBusy = false;
    if(typeof aiChatAbortController !== "undefined" && aiChatAbortController){
      aiChatAbortController.abort();
      aiChatAbortController = null;
    }
    if(typeof hideAiChatTyping === "function") hideAiChatTyping();
    if(typeof setAiChatSendBtnState === "function") setAiChatSendBtnState(false);
    const inp = document.getElementById("aiChatInput");
    if(inp) inp.disabled = false;
  }
  const data = loadAllChats();
  data.chats = data.chats.filter(c => c.id !== id);
  if(!data.chats.length){
    const now = new Date().toISOString();
    data.chats.push({ id: makeId(), title: null, messages: [], createdAt: now, updatedAt: now });
  }
  if(data.activeId === id){
    const sorted = [...data.chats].sort((a,b) => (b.updatedAt||"").localeCompare(a.updatedAt||""));
    data.activeId = sorted[0].id;
  }
  if(typeof aiChatEditingIndex !== "undefined") aiChatEditingIndex = null;
  saveAllChats(data);
}
