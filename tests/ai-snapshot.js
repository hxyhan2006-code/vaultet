const { chromium } = require('playwright');
const http=require('http'),fs=require('fs'),path=require('path');const root=require('path').resolve(__dirname,'..');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css'};
const srv=http.createServer((q,s)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';const f=path.join(root,p);fs.readFile(f,(e,d)=>{if(e){s.writeHead(404);s.end();return}s.writeHead(200,{'content-type':types[path.extname(f)]||'text/plain'});s.end(d)})});
(async()=>{await new Promise(r=>srv.listen(8146,r));
const b=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
const pg=await (await b.newContext({viewport:{width:380,height:820},serviceWorkers:'block'})).newPage();
const errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.route(/accounts\.google\.com|fonts\./,r=>r.abort());
await pg.addInitScript(()=>{const now=Date.now();const cats=['กิน','คาเฟ่','ค่าเดินทาง'];
 const es=[];for(let i=0;i<150;i++){const d=new Date();d.setDate(d.getDate()-i);es.push({id:'e'+i,type:'expense',category:cats[i%3],amount:50+i%40,note:'x'+i,date:d.toISOString().slice(0,10),accountId:'a1'});}
 const d0=new Date().toISOString().slice(0,10);
 es.push({id:'sys1',type:'income',category:'เงินคืนจากการยืม',amount:100,note:'ระบบสร้าง',date:new Date().toISOString().slice(0,10),accountId:'a1',source:'loan_repayment'});
 es.push({id:'inv1',type:'saving',category:'ลงทุน',amount:3500,note:'ซื้อ QQQM',date:d0,accountId:'a1',ticker:'QQQM',shares:0.5});
 localStorage.setItem('finance_tracker_accounts_v1',JSON.stringify([{id:'a1',name:'บัญชีหลัก',initialBalance:20000}]));
 localStorage.setItem('finance_tracker_entries_v1',JSON.stringify(es));
 localStorage.setItem('vaultet_portfolio_open_v1',JSON.stringify([{id:'o1',ticker:'VOO',shares:2,cost:30000,date:'2026-01-01'}]));
 localStorage.setItem('vaultet_pf_prices_v1',JSON.stringify({fx:{rate:35,at:now},quotes:{QQQM:{price:200,prev:198,pct:1,at:now},VOO:{price:500,prev:495,pct:1,at:now}},fetchedAt:now}));
 localStorage.setItem('vaultet_goals_v1',JSON.stringify([{id:'g1',name:'โน้ตบุ๊ก',target:30000,saved:7500,deadline:'2027-06-01'}]));});
await pg.goto('http://localhost:8146/index.html');await pg.waitForTimeout(1200);
const ok=(n,c)=>console.log((c?'PASS ':'FAIL ')+n);
const r=await pg.evaluate(()=>{const s=buildFinancialSnapshot();return {portfolio:s.portfolio,goals:s.goals,hist:s.monthlyHistory,size:JSON.stringify(s).length,sizeBase:JSON.stringify({...s,portfolio:undefined,goals:undefined,monthlyHistory:undefined}).length,prompt:buildFinancialAnalystSystemPrompt(s,{}).includes('portfolio (พอร์ตหุ้น')}});
console.log('snapshot chars with new data:',r.size,'| without the 3 new fields:',r.sizeBase,'| added:',r.size-r.sizeBase);
const pf=r.portfolio; ok('portfolio present with both holdings', pf&&pf.holdings.length===2);
const q=pf.holdings.find(h=>h.ticker==='QQQM'), v=pf.holdings.find(h=>h.ticker==='VOO');
ok('QQQM: 0.5 sh @ $200 x 35 = 3,500 THB value, cost 3,500, P/L 0', q&&q.valueTHB===3500&&q.costTHB===3500&&q.plTHB===0);
ok('VOO: 2 sh @ $500 x 35 = 35,000 THB value, cost 30,000, P/L +5,000 (+16.7%)', v&&v.valueTHB===35000&&v.costTHB===30000&&v.plTHB===5000&&v.plPct===16.7);
ok('portfolio totals are correct (38,500 value / 33,500 cost)', pf.totals.valueTHB===38500&&pf.totals.costTHB===33500&&pf.totals.plTHB===5000);
ok('goals now reach the AI with saved/remaining', r.goals.length===1&&r.goals[0].saved===7500&&r.goals[0].remaining===22500&&r.goals[0].progressPct===25);
ok('monthlyHistory has completed months with category breakdown ('+r.hist.length+' months)', r.hist.length>=3 && r.hist[0].expenseByCategory && Object.keys(r.hist[0].expenseByCategory).length>=1);
ok('system prompt tells the model about the new fields', r.prompt);
const pr=await pg.evaluate(()=>{const s=buildFinancialSnapshot(),p=loadAIProfile();const sys=buildAIChatSystemPrompt(s,p);const slim=JSON.parse(JSON.stringify(slimSnapshotForPrompt(s)));
  const m=sys.match(/ห้ามเดาเกินจากนี้; d=วันที่[^:]*\): (\[.*\])/);const list=m?JSON.parse(m[1]):[];
  return {len:sys.length,list,hasOld40:sys.includes('รายการที่แก้/ลบได้ (ล่าสุด'),hasOld60:sys.includes('รายการล่าสุด 60 รายการ'),topBrain:'financialBrain' in slim,ctxBrain:!!(slim.advisorContext&&slim.advisorContext.financialBrain),lmFull:!!(slim.lastMonth&&slim.lastMonth.expenseBreakdownFull),hist:slim.monthlyHistory.length};});
ok('one merged recent-entries list (the old 40-list and 60-list labels are gone)', pr.list.length>=60 && !pr.hasOld40 && !pr.hasOld60);
ok('editable entries carry their id (i) so the AI can still edit/delete: '+pr.list.filter(x=>x.i).length+' of '+pr.list.length, pr.list.filter(x=>x.i).length>=30 && pr.list.filter(x=>x.i).length<=40);
ok('system-generated entries (loan repayment) have no id, so they cannot be edited by the AI', !(pr.list.find(x=>x.c==='เงินคืนจากการยืม'&&x.i)));
ok('account name still included', pr.list.some(x=>x.acc==='บัญชีหลัก'));
ok('lastMonth full breakdown removed from the prompt (same figures stay in monthlyHistory); health block (financialBrain) kept', !pr.lmFull && pr.hist>=3 && pr.topBrain);
ok('prompt size with the merged list ('+pr.len+' chars, includes this test data)', pr.len>0);
ok('no api keys in the portfolio payload', !JSON.stringify(pf).toLowerCase().includes('apikey'));
// ds111: full categories (>8), yearlySummary, loans, reservedItems, buildLocalQueryLookup, unlocked arithmetic
const p4 = await pg.evaluate(() => {
  const now = new Date();
  const lm = new Date(now.getFullYear(), now.getMonth() - 1, 10);
  const lmIso = d => lm.getFullYear() + '-' + String(lm.getMonth() + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  const lyDate = (now.getFullYear() - 1) + '-05-15';
  const extraCats = ['หมวด4','หมวด5','หมวด6','หมวด7','หมวด8','หมวด9','หมวด10'];
  extraCats.forEach((c, idx) => { entries.push({ id: 'xc' + idx, type: 'expense', category: c, amount: 100 + idx * 10, note: '', date: lmIso(11 + idx), accountId: 'a1' }); });
  entries.push({ id: 'old_car', type: 'expense', category: 'กิน', amount: 1450.5, note: 'ซ่อมรถเบรก', date: lyDate, accountId: 'a1' });
  entries.push({ id: 'old_car2', type: 'expense', category: 'กิน', amount: 300, note: 'ซ่อมรถยาง', date: (now.getFullYear() - 1) + '-08-01', accountId: 'a1' });
  saveEntries();
  loans = [
    { id: 'ln1', person: 'ต้น', amount: 1000, date: todayISO(), accountId: 'a1', repayments: [{ id: 'rp1', amount: 400, date: todayISO(), accountId: 'a1' }] },
    { id: 'ln2', person: 'เมย์', amount: 500, date: todayISO(), accountId: 'a1', repayments: [{ id: 'rp2', amount: 500, date: todayISO(), accountId: 'a1' }] }
  ];
  reservedItems = [{ id: 'rv1', name: 'ค่าหอ', amount: 4000, dueDate: '' }];
  const s = buildFinancialSnapshot();
  const lmKey = lmIso(1).slice(0, 7);
  const lmHist = s.monthlyHistory.find(h => h.month === lmKey) || { expenseByCategory: {} };
  const exactSum = Math.round(((lmHist.expenseByCategory['กิน'] || 0) + (lmHist.expenseByCategory['คาเฟ่'] || 0)) * 100) / 100;
  const qCats = buildLocalQueryLookup('เดือนที่แล้ว กิน กับ คาเฟ่ รวมกันเท่าไหร่');
  const qCar = buildLocalQueryLookup('เคยซ่อมรถไปเท่าไหร่');
  const qYear = buildLocalQueryLookup('ปีที่แล้วใช้จ่ายเท่าไหร่');
  const qCasual = buildLocalQueryLookup('สวัสดี');
  const sysCar = buildAIChatSystemPrompt(s, {}, 'เคยซ่อมรถไปเท่าไหร่');
  return {
    lmCatCount: Object.keys(lmHist.expenseByCategory).length,
    hasYears: Array.isArray(s.yearlySummary) && s.yearlySummary.some(y => y.year === now.getFullYear() - 1),
    activeLoans: s.loans,
    reserved: s.reservedItems,
    exactSum,
    qCatsTotal: qCats && qCats.matchedCategories ? qCats.matchedCategories.combinedTotal : null,
    qCar,
    qYear,
    qCasual,
    hasLookupInPrompt: sysCar.includes('ผลค้นหาและรวมยอดจากฐานข้อมูลในเครื่อง') && sysCar.includes('1750.5'),
    noOldBan: !sysCar.includes('ห้ามคำนวณตัวเลขเอง'),
    slimDropsLookup: !('queryLookup' in slimSnapshotForPrompt({ ...s, queryLookup: qCar }))
  };
});
ok('ds111: monthlyHistory keeps all categories (>8): ' + p4.lmCatCount, p4.lmCatCount >= 10);
ok('ds111: yearlySummary, active-only loans, and reservedItems included', p4.hasYears && p4.activeLoans.length === 1 && p4.activeLoans[0].person === 'ต้น' && p4.activeLoans[0].outstanding === 600 && p4.reserved.length === 1 && p4.reserved[0].name === 'ค่าหอ');
ok('ds111: multi-category lookup sums last month exactly (' + p4.qCatsTotal + ' vs ' + p4.exactSum + ')', p4.qCatsTotal === p4.exactSum && p4.exactSum > 0);
ok('ds111: historical note keyword lookup finds last-year entries', !!(p4.qCar && p4.qCar.keywordMatches && p4.qCar.keywordMatches.matchCount === 2 && p4.qCar.keywordMatches.totalExpense === 1750.5));
ok('ds111: yearly lookup returns periodSummary with byMonth', !!(p4.qYear && p4.qYear.periodSummary && Array.isArray(p4.qYear.periodSummary.byMonth) && p4.qYear.periodSummary.byMonth.length >= 2));
ok('ds111: casual greeting returns null lookup (no prompt bloat)', p4.qCasual === null);
ok('ds111: prompt unlocks arithmetic, injects queryLookup once, and strips duplicate from snapshot', p4.hasLookupInPrompt && p4.noOldBan && p4.slimDropsLookup);
// ds128: want, player, recurringExpenses.list, goal id + brain goals fix, live queryContext + wantCheck, deduped proactive prompt
const p5 = await pg.evaluate(() => {
  const mk = monthKey(todayISO());
  localStorage.setItem('vaultet_want_rules_v1', JSON.stringify([{ id: mk, on: true, min: 1, rate: 10000, cats: ['คาเฟ่'] }]));
  localStorage.setItem('vaultet_want_clips_v1', JSON.stringify([{ id: todayISO(), n: 3 }]));
  budgets.push({ id: 'bw1', kind: 'expense', category: 'คาเฟ่', categories: ['คาเฟ่'], name: 'คาเฟ่', amount: 1000, period: 'monthly', month: mk, enabled: true });
  saveBudgets();
  recurringExpenses.push({ id: 'rec1', name: 'ค่าเน็ต', amount: 599, category: 'กิน', accountId: 'a1', frequency: 'monthly', nextDueDate: addDaysISO(todayISO(), 3), startDate: todayISO(), status: 'active', reservedItemId: '' });
  saveRecurring();
  const s = buildFinancialSnapshot();
  const brain = buildFinancialBrainContext(s, {});
  const qcAff = buildAdvisorQueryContext('ซื้อหูฟัง 500 ไหวไหม', s, {});
  const sysAff = buildAIChatSystemPrompt(s, {}, 'ซื้อหูฟัง 500 ไหวไหม');
  const sysAlloc = buildAIChatSystemPrompt(s, {}, 'สมมติเดือนนี้มีเงินเข้า 25000');
  const sysCasual = buildAIChatSystemPrompt(s, {}, 'สวัสดี');
  const proPrompt = buildProactiveSystemPrompt(evaluateProactiveRules(s, {}), s, {});
  const expClips = Math.ceil(Math.max(0, Math.round((s.want.spent + 500 - s.want.rawCredit) * 100)) / Math.round(s.want.ratePerExtraClip * 100));
  const expExceedsCap = (s.want.spent + 500) > s.want.cap;
  return {
    want: s.want,
    player: s.player,
    recBill: (s.recurringExpenses && s.recurringExpenses.list || []).find(r => r.name === 'ค่าเน็ต') || null,
    goalId: s.goals[0] && s.goals[0].id,
    brainGoals: brain.goals,
    qcAff,
    expClips,
    expExceedsCap,
    affHasCtx: sysAff.includes('"mode":"affordability"') && sysAff.includes('"wantCheck"'),
    allocHasCtx: sysAlloc.includes('"mode":"income_allocation"'),
    casualNoCtx: !sysCasual.includes('"queryContext"'),
    promptClean: !sysCasual.includes('set_brain_targets') && sysCasual.includes('want (ระบบสิทธิ์ใช้จ่าย Want') && sysCasual.includes('player (เลเวล') && sysCasual.includes('recurringExpenses.list') && sysCasual.includes('"goal":"ชื่อเป้าหมาย'),
    proNoDup: !proPrompt.includes('Financial Brain Context:') && proPrompt.includes('Financial Snapshot:') && (proPrompt.split('"netWorth":{').length - 1 === 1)
  };
});
ok('ds128: snapshot includes want summary (unlocked 300 / cap 1000 / 3 extra clips today)', !!(p5.want && p5.want.on === true && p5.want.todayExtraClips === 3 && p5.want.monthExtraClips === 3 && p5.want.minClipsPerDay === undefined && p5.want.unlocked === 300 && p5.want.cap === 1000 && p5.want.categories.includes('คาเฟ่')));
ok('ds128: snapshot includes compact player summary with quests', !!(p5.player && p5.player.level >= 1 && typeof p5.player.rank === 'string' && Array.isArray(p5.player.weeklyQuests) && Array.isArray(p5.player.monthlyQuests)));
ok('ds128: snapshot includes itemized active recurring bill', !!(p5.recBill && p5.recBill.amount === 599 && p5.recBill.daysUntil === 3 && p5.recBill.status === 'upcoming'));
ok('ds128: goals expose id and buildFinancialBrainContext carries real goals', p5.goalId === 'g1' && Array.isArray(p5.brainGoals) && p5.brainGoals.length === 1 && p5.brainGoals[0].name === 'โน้ตบุ๊ก');
ok('ds128: live chat prompt wires queryContext + wantCheck (and omits on casual greeting)', p5.affHasCtx && p5.allocHasCtx && p5.casualNoCtx && p5.qcAff.wantCheck && p5.qcAff.wantCheck.extraClipsNeeded === p5.expClips && p5.qcAff.wantCheck.exceedsBudgetCap === p5.expExceedsCap);
ok('ds128: system prompt drops set_brain_targets and documents want/player/recurring/goal', p5.promptClean);
ok('ds128: proactive prompt removes duplicate Financial Brain Context snapshot dump', p5.proNoDup);
// ds131 + ds132: natural monthly income planning phrases, plannedIncome/targetMonth/wantsBudgetActions, budget_planning follow-up, Want-safe prompt rule
const p6 = await pg.evaluate(() => {
  const s = buildFinancialSnapshot();
  const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + 1);
  const nextMk = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  const thisMk = monthKey(todayISO());
  const qc1 = buildAdvisorQueryContext('เดือนนี้รายรับ 20,000 จัดงบให้หน่อย', s, {});
  const qc2 = buildAdvisorQueryContext('เดือนนี้ได้เงินประมาณ 15k แบ่งเงินหน่อย', s, {});
  const qcNoSp = buildAdvisorQueryContext('เดือนนี้รายรับ20k จัดงบให้หน่อย', s, {});
  const qcNext = buildAdvisorQueryContext('ลองจัดของเดือนหน้าล่วงหน้า', s, {});
  const qcHypo = buildAdvisorQueryContext('สมมติเดือนนี้มีเงินเข้า 25000', s, {});
  const qcLog = buildAdvisorQueryContext('จดรายรับ 5000 เงินเดือน', s, {});
  const sys = buildAIChatSystemPrompt(s, {}, 'เดือนนี้รายรับ20k จัดงบให้หน่อย');
  return {
    nextMk, thisMk, qc1, qc2, qcNoSp, qcNext, qcHypo, qcLog,
    hasWantRule: sys.includes('ห้ามเอาหมวดนอก Want มามัดรวม') && sys.includes('queryContext.mode=income_allocation หรือ budget_planning'),
    hasPromptPlan: sys.includes('"plannedIncome":20000') && sys.includes('"wantsBudgetActions":true') && sys.includes('ออกการ์ด @@ACTION@@ ให้ครบชุดทันที') && sys.includes('โหมดจัดงบทั้งเดือน')
  };
});
ok('ds131: natural monthly income planning phrases trigger income_allocation with wantCategories', p6.qc1.mode === 'income_allocation' && p6.qc1.plannedIncome === 20000 && Array.isArray(p6.qc1.wantCategories) && p6.qc1.wantCategories.includes('คาเฟ่') && p6.qc2.mode === 'income_allocation' && p6.qc2.plannedIncome === 15000 && Array.isArray(p6.qc2.wantCategories) && p6.qc2.wantCategories.includes('คาเฟ่'));
ok('ds131: plain income logging phrase does not trigger income_allocation', p6.qcLog.mode !== 'income_allocation');
ok('ds131: system prompt protects Want categories from being mixed with non-Want budgets', p6.hasWantRule);
ok('ds132: no-space income planning sets plannedIncome, targetMonth, wantsBudgetActions', p6.qcNoSp.mode === 'income_allocation' && p6.qcNoSp.plannedIncome === 20000 && p6.qcNoSp.targetMonth === p6.thisMk && p6.qcNoSp.wantsBudgetActions === true && Array.isArray(p6.qcNoSp.wantCategories) && p6.qcNoSp.wantCategories.includes('คาเฟ่'));
ok('ds132: follow-up next-month planning triggers budget_planning with next targetMonth', p6.qcNext.mode === 'budget_planning' && p6.qcNext.targetMonth === p6.nextMk && p6.qcNext.wantsBudgetActions === true && Array.isArray(p6.qcNext.wantCategories) && p6.qcNext.wantCategories.includes('คาเฟ่'));
ok('ds132: hypothetical income without budget request sets wantsBudgetActions false', p6.qcHypo.mode === 'income_allocation' && p6.qcHypo.plannedIncome === 25000 && p6.qcHypo.wantsBudgetActions === false);
ok('ds132: live system prompt instructs immediate action cards and allows 3-4 line summary', p6.hasPromptPlan);
// ds146: AI budget planning sees recurringByCategory floors and autoRecurringCategories
const p7 = await pg.evaluate(() => {
  const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + 1);
  const nextMk = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  const otherD = new Date(); otherD.setDate(1); otherD.setMonth(otherD.getMonth() + 6);
  const otherMk = otherD.getFullYear() + '-' + String(otherD.getMonth() + 1).padStart(2, '0');
  recurringExpenses = [
    { id: 'r_room', name: 'ค่าห้อง', amount: 4000, category: 'ค่าหอ', accountId: 'a1', frequency: 'monthly', startDate: nextMk + '-27', nextDueDate: nextMk + '-27', status: 'active', reservedItemId: '', includeInBudget: true },
    { id: 'r_net', name: 'อินเทอร์เน็ต', amount: 200, category: 'อินเทอร์เน็ต', accountId: 'a1', frequency: 'monthly', startDate: nextMk + '-03', nextDueDate: nextMk + '-03', status: 'active', reservedItemId: '', includeInBudget: false },
    { id: 'r_yr', name: 'ประกัน', amount: 6000, category: 'ประกัน', accountId: 'a1', frequency: 'yearly', startDate: otherMk + '-15', nextDueDate: otherMk + '-15', status: 'active', reservedItemId: '', includeInBudget: true }
  ];
  saveRecurring();
  const s = buildFinancialSnapshot();
  const qcAlloc = buildAdvisorQueryContext('เดือนหน้ารายรับ 18k จัดงบให้หน่อย', s, {});
  const qcPlan = buildAdvisorQueryContext('ลองจัดของเดือนหน้าล่วงหน้า', s, {});
  const sys = buildAIChatSystemPrompt(s, {}, 'เดือนหน้ารายรับ 18k จัดงบให้หน่อย');
  return {
    qcAlloc, qcPlan,
    hasCtxInPrompt: sys.includes('autoRecurringCategories') && sys.includes('recurringByCategory') && sys.includes('includeInBudget=เข้างบอัตโนมัติ'),
    hasRules: sys.includes('เป็นขั้นต่ำเสมอ') && sys.includes('ไม่ต้องออกการ์ด set_budget ซ้ำสำหรับหมวดที่มีแต่บิลอัตโนมัติ')
  };
});
const hasValidRec = qc => Array.isArray(qc.recurringByCategory)
  && qc.recurringByCategory.some(x => x.category === 'ค่าหอ' && x.amount === 4000 && x.autoBudget === true)
  && qc.recurringByCategory.some(x => x.category === 'อินเทอร์เน็ต' && x.amount === 200 && x.autoBudget === false)
  && !qc.recurringByCategory.some(x => x.category === 'ประกัน')
  && Array.isArray(qc.autoRecurringCategories)
  && qc.autoRecurringCategories.includes('ค่าหอ')
  && !qc.autoRecurringCategories.includes('อินเทอร์เน็ต')
  && !qc.autoRecurringCategories.includes('ประกัน');
ok('ds146: income_allocation and budget_planning attach recurringByCategory and autoRecurringCategories accurately', p7.qcAlloc.mode === 'income_allocation' && p7.qcPlan.mode === 'budget_planning' && hasValidRec(p7.qcAlloc) && hasValidRec(p7.qcPlan));
ok('ds146: system prompt documents includeInBudget, recurring floors, and skipping duplicate auto-budget cards', p7.hasCtxInPrompt && p7.hasRules);
console.log(errs.join('\n')||'no js errors');
await b.close();srv.close()})();
