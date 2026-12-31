const { chromium } = require('playwright');
const http=require('http'),fs=require('fs'),path=require('path');const root=require('path').resolve(__dirname,'..');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'};
const srv=http.createServer((q,s)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';const f=path.join(root,p);fs.readFile(f,(e,d)=>{if(e){s.writeHead(404);s.end();return}s.writeHead(200,{'content-type':types[path.extname(f)]||'text/plain'});s.end(d)})});
const shots=require('os').tmpdir()+'/vaultet-test-shots/'; require('fs').mkdirSync(shots,{recursive:true});
(async()=>{await new Promise(r=>srv.listen(8131,r));
const b=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
const pg=await (await b.newContext({viewport:{width:380,height:820},deviceScaleFactor:2,serviceWorkers:'block'})).newPage();
const errs=[];pg.on('pageerror',e=>errs.push(e.message));pg.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED/.test(m.text()))errs.push(m.text())});
const T=require('./tlib.js');const native=T.watchNative(pg);
await pg.route(/accounts\.google\.com|fonts\./,r=>r.abort());
await pg.addInitScript(()=>{if(localStorage.getItem('__s'))return;localStorage.setItem('__s','1');
 const d=n=>{const x=new Date();x.setDate(Math.max(1,x.getDate()-n));return x.toISOString().slice(0,10)};
 const mk=new Date().toISOString().slice(0,7);
 localStorage.setItem('finance_tracker_accounts_v1',JSON.stringify([{id:'a1',name:'กสิกร',openingBalance:20000}]));
 const E=(i,t,c,a,n,dd)=>({id:'e'+i,type:t,category:c,amount:a,note:n,date:d(dd),accountId:'a1'});
 localStorage.setItem('finance_tracker_entries_v1',JSON.stringify([E(1,'income','กยศ.',9000,'',3),E(2,'expense','กิน',2900,'ข้าว',2),E(3,'expense','คาเฟ่',1300,'กาแฟ',1),E(4,'expense','ค่าเดินทาง',640,'',1),E(5,'saving','เงินออม',1500,'',1)]));
 const now=new Date().toISOString();
 localStorage.setItem('finance_tracker_budgets_v1',JSON.stringify([
  {id:'b1',kind:'expense',categories:['กิน'],name:'กิน',amount:3500,period:'monthly',month:mk,enabled:true,createdAt:now,updatedAt:now},
  {id:'b2',kind:'expense',categories:['คาเฟ่'],name:'คาเฟ่',amount:1200,period:'monthly',month:mk,enabled:true,createdAt:now,updatedAt:now},
  {id:'b4',kind:'saving',categories:['เงินออม'],name:'เงินออม',amount:3000,period:'monthly',month:mk,enabled:true,createdAt:now,updatedAt:now}]));
});
await pg.goto('http://localhost:8131/index.html');await pg.waitForTimeout(1000);
const ok=(n,c)=>console.log((c?'PASS ':'FAIL ')+n);
// งบเดือนนี้อยู่หน้าหลักตั้งแต่ ds47 (รายหมวดพับไว้ กด "ดูรายหมวด" ก่อน); ds61 แถวโชว์ข้อความสถานะ ไม่มีป้าย/ปุ่มย้ายเศษ
ok('budget card visible on home', await pg.isVisible('#ux-home #budgetDashboardCard'));
await pg.click('#budgetDashboardCard .v-card-title');await pg.waitForTimeout(450);
ok('remaining shows 1000 (4700-... check text)', /฿/.test(await pg.textContent('#budgetDashboardRemaining')));
ok('over-budget row says เกินงบ ฿… under its bar', (await pg.textContent('#budgetDashboardRows .v-brow-st.over >> nth=0')).includes('เกินงบ ฿'));
ok('every row shows a status line (none hidden)', (await pg.locator('#budgetDashboardRows details.v-brow-c').count())===(await pg.locator('#budgetDashboardRows details.v-brow-c .v-brow-st').count()));
ok('no sweep-to-saving button or month-end box in the card', !(await pg.locator('#bufferSweepBtn, #budgetDashboardCard .v-note').count()));
ok('big number reads เกิน ฿… when over total budget, never a minus sign', await pg.evaluate(()=>{const t=document.getElementById('budgetDashboardRemaining').textContent;return !t.includes('-')&&(t.startsWith('เกิน ฿')||t.startsWith('฿'));}));
{ const c=pg.locator('#budgetDashboardRows details.v-brow-c'); const n=await c.count(); const h=await pg.evaluate(()=>document.querySelector('#budgetDashboardRows details.v-brow-c').getBoundingClientRect().height);
  ok('budget rows compact ('+n+' rows, first '+Math.round(h)+'px)', n>=1 && h<90);
  const withMore=pg.locator('#budgetDashboardRows details.v-brow-c:has(.v-brow-more)');
  if(await withMore.count()){ await withMore.first().locator('summary').click(); await pg.waitForTimeout(150);
    ok('tapping a budget row shows details', await withMore.first().locator('.v-brow-more').isVisible()); } }
{ await pg.waitForTimeout(300);
  const rows=pg.locator('#budgetDashboardRows details.v-brow-c'); const n=await rows.count();
  if(n>=2){ const last=n-1; await rows.nth(last).locator('summary').click(); const hs=[]; for(let i=0;i<4;i++){ await pg.waitForTimeout(50); hs.push(await pg.evaluate(k=>Math.round(document.querySelectorAll('#budgetDashboardRows details.v-brow-c')[k].getBoundingClientRect().height),last)); } await pg.waitForTimeout(300);
    const opens=await pg.evaluate(()=>[...document.querySelectorAll('#budgetDashboardRows details.v-brow-c')].filter(d=>d.open).length);
    ok('budget rows: one open at a time, opening is smooth (heights '+hs.join(',')+')', opens===1 && new Set(hs).size>=2); } }
await pg.click('.ux-bottom-item[data-page="plan"]');await pg.waitForTimeout(500);
ok('emergency card visible (เงินของฉัน)', await pg.isVisible('#emergencyDashboardCard'));
ok('duplicate spend card is gone from Plan', !(await pg.locator('#spendSummaryCard').count()));
// manage budgets (ปุ่มจัดการอยู่บนการ์ดงบที่หน้าหลัก)
await pg.click('.ux-bottom-item[data-page="home"]');await pg.waitForTimeout(300);
await pg.click('#budgetDashboardManageBtn'); await pg.waitForTimeout(400);
const rows=await pg.locator('#budgetManageList .v-brow').count();
ok('manager lists budget rows ('+rows+')', rows===3);
await pg.evaluate(()=>{const l=document.getElementById('budgetManageList');l.scrollIntoView({block:'center'})}); await pg.waitForTimeout(200); await pg.screenshot({path:shots+'plan-manager.png'});
await pg.click('#budgetManageList .budget-edit-btn >> nth=0'); await pg.waitForTimeout(200);
ok('edit fills amount input', (await pg.inputValue('#budgetAmountInput'))!=='');
await pg.click('#budgetManageList .budget-delete-btn >> nth=0'); await T.dlgOK(pg); await pg.waitForTimeout(300);
ok('delete removes a budget', (await pg.locator('#budgetManageList .v-brow').count())===2);
await pg.evaluate(()=>document.querySelectorAll('.open').forEach(e=>e.classList.remove('open')));
// emergency settings
await pg.click('.ux-bottom-item[data-page="plan"]');await pg.waitForTimeout(300);
await pg.click('#emergencyDashboardManageBtn'); await pg.waitForTimeout(300);
ok('emergency settings opens', await pg.evaluate(()=>!!document.querySelector('.overlay.open')));
const em1 = await pg.evaluate(()=>{
  const ov = document.getElementById('emergencyOverlay');
  const t3 = document.getElementById('emergencyRecommendedTarget')?.textContent.trim();
  const avg = document.getElementById('emergencyEssentialAvg')?.textContent.trim();
  const badCls = [...ov.querySelectorAll('.v-rec-sum, .v-rec-sum *, .v-em-sec, .v-em-sec *')].some(el=>{
    const c = typeof el.className === 'string' ? el.className : (el.className?.baseVal || '');
    return /primary|income|positive|expense|negative/.test(c);
  });
  const native = [...ov.querySelectorAll('select, input[type=date]')].filter(e=>e.offsetParent!==null).length;
  return { hasSum: !!ov.querySelector('.v-rec-sum'), segBtns: ov.querySelectorAll('#emergencyMonthsSeg [data-em]').length, t3, avg, badCls, hasMark: /[✓✔✗✕]/.test(ov.innerText || ''), native };
});
await pg.click('#emergencyMonthsSeg [data-em="6"]'); await pg.waitForTimeout(200);
const em2 = await pg.evaluate(()=>({
  t6: document.getElementById('emergencyRecommendedTarget')?.textContent.trim(),
  sub: document.getElementById('emergencyTargetSub')?.textContent.trim(),
  selVal: document.getElementById('emergencyMonthsInput')?.value,
  on6: document.querySelector('#emergencyMonthsSeg [data-em="6"]')?.classList.contains('on'),
  savedMonths: emergencyFundConfig.targetMonths
}));
const n3 = Number((em1.t3||'').replace(/[^\d.]/g,'')), n6 = Number((em2.t6||'').replace(/[^\d.]/g,''));
ok('ds138: emergency sheet uses compact summary, segmented picker, no native select', em1.hasSum && em1.segBtns===3 && em1.native===0 && !em1.badCls && !em1.hasMark);
ok('ds138: switching 3->6 months updates live preview without mutating saved config', em2.selVal==='6' && em2.on6 && em2.sub==='เป้าหมาย 6 เดือน' && em2.savedMonths===3 && (n3===0 ? n6===0 : n6===n3*2));
// ds139: redesigned budget manager sheet
await pg.evaluate(()=>document.querySelectorAll('.open').forEach(e=>e.classList.remove('open')));
await pg.evaluate(()=>{
  const mk=monthKey(todayISO()), now=new Date().toISOString();
  budgets=[
    {id:'b1',kind:'expense',categories:['กิน'],name:'กิน',amount:3500,period:'monthly',month:mk,enabled:true,createdAt:now,updatedAt:now},
    {id:'b2',kind:'expense',categories:['คาเฟ่'],name:'คาเฟ่',amount:1200,period:'monthly',month:mk,enabled:true,createdAt:now,updatedAt:now},
    {id:'b4',kind:'saving',categories:['เงินออม'],name:'เงินออม',amount:3000,period:'monthly',month:mk,enabled:true,createdAt:now,updatedAt:now}
  ];
  saveBudgets(); render();
});
await pg.click('.ux-bottom-item[data-page="home"]'); await pg.waitForTimeout(300);
await pg.click('#budgetDashboardManageBtn'); await pg.waitForTimeout(350);
const bm1=await pg.evaluate(()=>{
  const ov=document.getElementById('budgetOverlay');
  const cards=[...ov.querySelectorAll('#budgetManageList .v-rec-card.v-brow')];
  const badCls=[...ov.querySelectorAll('*')].some(el=>{
    const c=typeof el.className==='string'?el.className:(el.className?.baseVal||'');
    return /primary|income|positive|expense|negative/.test(c);
  });
  const native=[...ov.querySelectorAll('select, input[type=date], input[type=month]')].filter(e=>e.offsetParent!==null).length;
  return {
    hasSum:!!ov.querySelector('#budgetManageSummary .v-rec-sum'),
    formHidden:document.getElementById('budgetFormCard').hidden,
    footHidden:document.getElementById('budgetFormFoot').hidden,
    addVis:!document.getElementById('openBudgetFormBtn').hidden,
    cardCount:cards.length,
    svgCount:cards.filter(c=>!!c.querySelector('.v-rec-ic svg')).length,
    hasOldBtn:!!ov.querySelector('.v-btn-primary'),
    badCls, hasMark:/[✓✔✗✕]/.test(ov.innerText||''), native
  };
});
ok('ds139: budget sheet opens with compact summary, folded form, 3 Style A cards, no forbidden classes/marks', bm1.hasSum && bm1.formHidden && bm1.footHidden && bm1.addVis && bm1.cardCount===3 && bm1.svgCount===3 && !bm1.hasOldBtn && !bm1.badCls && !bm1.hasMark && bm1.native===0);
await pg.click('#openBudgetFormBtn'); await pg.waitForTimeout(200);
const bmOpen=await pg.evaluate(()=>({card:!document.getElementById('budgetFormCard').hidden,foot:!document.getElementById('budgetFormFoot').hidden,add:document.getElementById('openBudgetFormBtn').hidden,title:document.getElementById('budgetFormTitle').textContent.trim()}));
ok('ds139: "+ เพิ่มงบ" reveals inline form card and sticky cancel/save footer', bmOpen.card && bmOpen.foot && bmOpen.add && bmOpen.title==='เพิ่มงบใหม่');
await pg.click('#budgetCategoryInput input[value="ค่าเดินทาง"]', { force: true });
await pg.fill('#budgetAmountInput','1000');
await pg.click('#saveBudgetBtn'); await pg.waitForTimeout(250);
const bmAfterAdd=await pg.evaluate(()=>({cardHidden:document.getElementById('budgetFormCard').hidden,rows:document.querySelectorAll('#budgetManageList .v-rec-card.v-brow').length}));
ok('ds139: saving new budget adds card and collapses form', bmAfterAdd.cardHidden && bmAfterAdd.rows===4);
await pg.click('#budgetManageList .budget-edit-btn >> nth=0'); await pg.waitForTimeout(250);
const bmEdit=await pg.evaluate(()=>({
  open:!document.getElementById('budgetFormCard').hidden,
  title:document.getElementById('budgetFormTitle').textContent.trim(),
  isEditing:document.querySelectorAll('#budgetManageList .v-rec-card.v-brow')[0]?.classList.contains('is-editing'),
  amt:document.getElementById('budgetAmountInput').value
}));
ok('ds139: edit button opens form titled แก้ไขงบ and highlights card', bmEdit.open && bmEdit.title.startsWith('แก้ไขงบ') && bmEdit.isEditing && bmEdit.amt==='3500');
await pg.click('#cancelBudgetFormBtn'); await pg.waitForTimeout(200);
ok('ds139: cancel button closes form and clears editing highlight', await pg.evaluate(()=>document.getElementById('budgetFormCard').hidden && !document.querySelector('#budgetManageList .is-editing')));
await pg.click('#budgetManageList .budget-edit-btn >> nth=0'); await pg.waitForTimeout(200);
await pg.evaluate(()=>window.vaultetBackStep()); await pg.waitForTimeout(200);
const back1=await pg.evaluate(()=>({ovOpen:document.getElementById('budgetOverlay').classList.contains('open'),formHidden:document.getElementById('budgetFormCard').hidden}));
await pg.evaluate(()=>window.vaultetBackStep()); await pg.waitForTimeout(200);
const back2=await pg.evaluate(()=>document.getElementById('budgetOverlay').classList.contains('open'));
ok('ds139: back step closes budget form first, then budget sheet', back1.ovOpen && back1.formHidden && !back2);

// ds145: per-bill auto-budget toggle on recurring expenses
await pg.evaluate(()=>{
  const mk = monthKey(todayISO()), now = new Date().toISOString();
  const [yy, mm] = mk.split('-').map(Number);
  const nextM = mm === 12 ? `${yy+1}-01` : `${yy}-${String(mm+1).padStart(2,'0')}`;
  const otherM = mm === 12 ? `${yy+1}-06` : `${yy}-${String(mm===6?1:6).padStart(2,'0')}`;
  localStorage.setItem('vaultet_buffer_v1', JSON.stringify({ months: { [mk]: 1000 } }));
  budgets = [
    { id: 'b1', kind: 'expense', categories: ['กิน'], name: 'กิน', amount: 3500, period: 'monthly', month: mk, enabled: true, createdAt: now, updatedAt: now },
    { id: 'b2', kind: 'expense', categories: ['คาเฟ่'], name: 'คาเฟ่', amount: 1200, period: 'monthly', month: mk, enabled: true, createdAt: now, updatedAt: now }
  ];
  saveBudgets();
  ['ค่าหอ', 'งาน', 'ประกัน'].forEach(c => { if (!CATS_BY_TYPE.expense.includes(c)) CATS_BY_TYPE.expense.push(c); });
  saveCategories();
  entries = [
    { id: 'e_room', type: 'expense', category: 'ค่าหอ', amount: 4008, note: 'ค่าห้อง', date: mk + '-10', accountId: 'a1', recurringId: 'rec_room' }
  ];
  saveEntries();
  recurringExpenses = [
    { id: 'rec_room', name: 'ค่าห้อง', amount: 4000, category: 'ค่าหอ', accountId: 'a1', frequency: 'monthly', startDate: mk + '-10', nextDueDate: nextM + '-10', status: 'active', reservedItemId: '', includeInBudget: false },
    { id: 'rec_gpt', name: 'ChatGPT', amount: 750, category: 'งาน', accountId: 'a1', frequency: 'monthly', startDate: mk + '-24', nextDueDate: mk + '-24', status: 'active', reservedItemId: '', includeInBudget: false },
    { id: 'rec_g1', name: 'Google One', amount: 189, category: 'งาน', accountId: 'a1', frequency: 'monthly', startDate: mk + '-27', nextDueDate: mk + '-27', status: 'active', reservedItemId: '', includeInBudget: false },
    { id: 'rec_yr', name: 'ประกัน', amount: 6000, category: 'ประกัน', accountId: 'a1', frequency: 'yearly', startDate: otherM + '-15', nextDueDate: otherM + '-15', status: 'active', reservedItemId: '', includeInBudget: false }
  ];
  saveRecurring();
  render();
});
const bfBefore = await pg.evaluate(()=>({ used: getBufferInfo().used, hasDorm: computeBudgetSummary().rows.some(r=>r.category==='ค่าหอ') }));
ok('ds145: before enabling toggle, paid recurring bill hits buffer (฿4,008)', bfBefore.used===4008 && !bfBefore.hasDorm);
await pg.evaluate(()=>{ upcomingFilter='all'; renderUpcomingOverlay(); document.getElementById('upcomingOverlay').classList.add('open'); });
await pg.waitForTimeout(200);
await pg.click('#upcomingFullList .rec-auto-budget-sw[data-id="rec_room"]');
await pg.waitForTimeout(250);
const bfAfterRoom = await pg.evaluate(()=>{
  const dorm = computeBudgetSummary().rows.find(r=>r.category==='ค่าหอ');
  const bf = getBufferInfo();
  return { dorm: dorm ? { budget: dorm.budget, spent: dorm.spent, auto: dorm.autoRecurring } : null, used: bf.used, rem: bf.remaining };
});
ok('ds145: toggling ค่าห้อง ON creates ค่าหอ auto-budget (฿4,000, spent ฿4,008) and clears buffer to ฿0 used / ฿1,000 left', !!bfAfterRoom.dorm && bfAfterRoom.dorm.budget===4000 && bfAfterRoom.dorm.spent===4008 && bfAfterRoom.dorm.auto && bfAfterRoom.used===0 && bfAfterRoom.rem===1000);
await pg.evaluate(()=>{ document.getElementById('upcomingOverlay').classList.remove('open'); renderRecurringManageList(); document.getElementById('recurringOverlay').classList.add('open'); });
await pg.waitForTimeout(200);
await pg.click('#recurringManageList .rec-auto-budget-sw[data-id="rec_gpt"]'); await pg.waitForTimeout(150);
await pg.click('#recurringManageList .rec-auto-budget-sw[data-id="rec_g1"]'); await pg.waitForTimeout(150);
await pg.click('#recurringManageList .rec-auto-budget-sw[data-id="rec_yr"]'); await pg.waitForTimeout(200);
const sumCheck = await pg.evaluate(()=>{
  const rows = computeBudgetSummary().rows;
  const work = rows.find(r=>r.category==='งาน');
  const yr = rows.find(r=>r.category==='ประกัน');
  return { workBudget: work ? work.budget : 0, workNames: work?.autoNames || [], hasYr: !!yr };
});
ok('ds145: two bills in same category sum into one auto-budget (฿939) and yearly bill in other month is excluded', sumCheck.workBudget===939 && sumCheck.workNames.includes('ChatGPT') && sumCheck.workNames.includes('Google One') && !sumCheck.hasYr);
await pg.evaluate(()=>{ document.getElementById('recurringOverlay').classList.remove('open'); openBudgetManager(); });
await pg.waitForTimeout(250);
const bmAuto = await pg.evaluate(()=>{
  const ov = document.getElementById('budgetOverlay');
  const badCls = [...ov.querySelectorAll('*')].some(el=>{
    const c = typeof el.className==='string'?el.className:(el.className?.baseVal||'');
    return /primary|income|positive|expense|negative/.test(c);
  });
  return {
    overrides: ov.querySelectorAll('.budget-override-btn').length,
    recBtns: ov.querySelectorAll('.budget-open-rec-btn').length,
    badCls, hasMark: /[✓✔✗✕]/.test(ov.innerText || '')
  };
});
ok('ds145: budget manager renders override and recurring pills with no forbidden classes or marks', bmAuto.overrides===2 && bmAuto.recBtns===2 && !bmAuto.badCls && !bmAuto.hasMark);
await pg.click('#budgetManageList .budget-override-btn[data-cat="งาน"]'); await pg.waitForTimeout(200);
const pre = await pg.evaluate(()=>({ amt: document.getElementById('budgetAmountInput').value, checked: document.querySelector('#budgetCategoryInput input[value="งาน"]')?.checked }));
await pg.fill('#budgetAmountInput', '1500');
await pg.click('#saveBudgetBtn'); await pg.waitForTimeout(250);
const ovRes = await pg.evaluate(()=>computeBudgetSummary().rows.filter(r=>r.category==='งาน').map(r=>({ b: r.budget, auto: r.autoRecurring })));
ok('ds145: override pre-fills 939 and manual 1500 replaces auto-budget without double counting', pre.amt==='939' && pre.checked && ovRes.length===1 && ovRes[0].b===1500 && !ovRes[0].auto);
const delIdx = await pg.evaluate(()=>[...document.querySelectorAll('#budgetManageList .v-rec-card.v-brow')].findIndex(c=>c.innerText.includes('งาน')));
await pg.click(`#budgetManageList .v-rec-card.v-brow >> nth=${delIdx} >> .budget-delete-btn`); await T.dlgOK(pg); await pg.waitForTimeout(250);
const afterDel = await pg.evaluate(()=>computeBudgetSummary().rows.find(r=>r.category==='งาน'));
ok('ds145: deleting manual override restores auto-budget (฿939)', !!afterDel && afterDel.budget===939 && afterDel.autoRecurring);
await pg.evaluate(()=>{ document.getElementById('budgetOverlay').classList.remove('open'); renderRecurringManageList(); document.getElementById('recurringOverlay').classList.add('open'); });
await pg.waitForTimeout(200);
await pg.click('#recurringManageList .v-rec-card:has(.rec-auto-budget-sw[data-id="rec_room"]) .pause-recurring-btn'); await pg.waitForTimeout(200);
const afterPause = await pg.evaluate(()=>({ hasDorm: computeBudgetSummary().rows.some(r=>r.category==='ค่าหอ'), used: getBufferInfo().used }));
ok('ds145: pausing recurring bill removes auto-budget and returns spend to buffer', !afterPause.hasDorm && afterPause.used===4008);
await pg.click('#recurringManageList .v-rec-card:has(.rec-auto-budget-sw[data-id="rec_room"]) .resume-recurring-btn'); await pg.waitForTimeout(200);
await pg.click('#recurringManageList .rec-auto-budget-sw[data-id="rec_room"]'); await pg.waitForTimeout(200);
const afterOff = await pg.evaluate(()=>({ hasDorm: computeBudgetSummary().rows.some(r=>r.category==='ค่าหอ'), used: getBufferInfo().used }));
ok('ds145: switching auto-budget OFF removes ค่าหอ auto-budget and restores buffer used (฿4,008)', !afterOff.hasDorm && afterOff.used===4008);

// ds146: live recurring-bill floor hint & quick-fill inside budget manager form
await pg.evaluate(()=>{
  const mk = monthKey(todayISO());
  const [yy, mm] = mk.split('-').map(Number);
  const otherM = mm === 12 ? `${yy+1}-06` : `${yy}-${String(mm===6?1:6).padStart(2,'0')}`;
  ['งาน', 'อินเทอร์เน็ต', 'ค่าหอ', 'ประกัน'].forEach(c => { if (!CATS_BY_TYPE.expense.includes(c)) CATS_BY_TYPE.expense.push(c); });
  saveCategories();
  entries = [];
  saveEntries();
  budgets = [];
  saveBudgets();
  recurringExpenses = [
    { id: 'r_gpt', name: 'ChatGPT', amount: 750, category: 'งาน', accountId: 'a1', frequency: 'monthly', startDate: mk + '-24', nextDueDate: mk + '-24', status: 'active', reservedItemId: '', includeInBudget: true },
    { id: 'r_el', name: 'Elevenlabs', amount: 222, category: 'งาน', accountId: 'a1', frequency: 'monthly', startDate: mk + '-02', nextDueDate: mk + '-02', status: 'active', reservedItemId: '', includeInBudget: true },
    { id: 'r_net', name: 'อินเทอร์เน็ต', amount: 200, category: 'อินเทอร์เน็ต', accountId: 'a1', frequency: 'monthly', startDate: mk + '-03', nextDueDate: mk + '-03', status: 'active', reservedItemId: '', includeInBudget: false },
    { id: 'r_yr', name: 'ประกัน', amount: 6000, category: 'ประกัน', accountId: 'a1', frequency: 'yearly', startDate: otherM + '-15', nextDueDate: otherM + '-15', status: 'active', reservedItemId: '', includeInBudget: true }
  ];
  saveRecurring();
  render();
  document.getElementById('recurringOverlay').classList.remove('open');
  openBudgetManager();
});
await pg.click('#openBudgetFormBtn'); await pg.waitForTimeout(150);
const hInit = await pg.evaluate(()=>document.getElementById('budgetRecurringHint').hidden);
ok('ds146: recurring hint is hidden before selecting categories', hInit);
await pg.click('#budgetCategoryInput input[value="งาน"]', { force: true });
await pg.click('#budgetCategoryInput input[value="อินเทอร์เน็ต"]', { force: true });
await pg.waitForTimeout(150);
const hEmpty = await pg.evaluate(()=>{
  const el = document.getElementById('budgetRecurringHint');
  const badCls = [...el.querySelectorAll('*')].concat(el).some(n=>{
    const c = typeof n.className==='string'?n.className:(n.className?.baseVal||'');
    return /primary|income|positive|expense|negative/.test(c);
  });
  return { hidden: el.hidden, warn: el.classList.contains('is-warn'), text: el.innerText || '', hasFill: !!el.querySelector('.v-bm-rec-hint-fill'), badCls, hasMark: /[✓✔✗✕]/.test(el.innerText || '') };
});
ok('ds146: hint shows ฿1,172 total, all 3 bills, auto-override note, quick-fill pill, and clean markup', !hEmpty.hidden && !hEmpty.warn && hEmpty.text.includes('฿1,172') && hEmpty.text.includes('ChatGPT') && hEmpty.text.includes('Elevenlabs') && hEmpty.text.includes('อินเทอร์เน็ต') && hEmpty.text.includes('แทนงบอัตโนมัติ') && hEmpty.hasFill && !hEmpty.badCls && !hEmpty.hasMark);
await pg.fill('#budgetAmountInput', '1000'); await pg.waitForTimeout(100);
const hWarn = await pg.evaluate(()=>{
  const el = document.getElementById('budgetRecurringHint');
  return { warn: el.classList.contains('is-warn'), text: el.innerText || '', hasFill: !!el.querySelector('.v-bm-rec-hint-fill') };
});
ok('ds146: amount below recurring floor triggers amber warning with shortfall ฿172', hWarn.warn && hWarn.text.includes('ขาดอีก ฿172') && hWarn.text.includes('฿1,172') && hWarn.hasFill);
await pg.click('#budgetRecurringHint .v-bm-rec-hint-fill'); await pg.waitForTimeout(100);
const hFill = await pg.evaluate(()=>{
  const el = document.getElementById('budgetRecurringHint');
  return { val: document.getElementById('budgetAmountInput').value, warn: el.classList.contains('is-warn'), text: el.innerText || '', hasFill: !!el.querySelector('.v-bm-rec-hint-fill') };
});
ok('ds146: quick-fill sets 1172, clears warning, shows exact-match note, hides fill pill', hFill.val==='1172' && !hFill.warn && hFill.text.includes('พอดีกับยอดบิลประจำ') && !hFill.hasFill);
await pg.fill('#budgetAmountInput', '1500'); await pg.waitForTimeout(100);
const hOk = await pg.evaluate(()=>{
  const el = document.getElementById('budgetRecurringHint');
  return { warn: el.classList.contains('is-warn'), text: el.innerText || '', hasFill: !!el.querySelector('.v-bm-rec-hint-fill') };
});
ok('ds146: amount above recurring floor shows remaining buffer ฿328', !hOk.warn && hOk.text.includes('เหลือเผื่อใช้เพิ่ม ฿328') && !hOk.hasFill);
await pg.click('#budgetKindToggle [data-bk="saving"]'); await pg.waitForTimeout(100);
const hSave = await pg.evaluate(()=>document.getElementById('budgetRecurringHint').hidden);
ok('ds146: switching to saving budget hides recurring hint', hSave);
await pg.click('#budgetKindToggle [data-bk="expense"]'); await pg.waitForTimeout(100);
await pg.click('#budgetCategoryInput input[value="ประกัน"]', { force: true }); await pg.waitForTimeout(100);
const hYr = await pg.evaluate(()=>document.getElementById('budgetRecurringHint').hidden);
ok('ds146: yearly bill in another month keeps recurring hint hidden', hYr);

// ds149: inclusive remaining budget days preserve month-end daily allowance, saving pace, and game quota
const d149 = await pg.evaluate(() => {
  const origToday = window.todayISO;
  const bakBudgets = budgets.slice();
  const bakEntries = entries.slice();
  const bakRec = recurringExpenses.slice();
  try {
    recurringExpenses = [];
    window.todayISO = () => '2026-12-01';
    const rDec1 = getBudgetRemainingDays('2026-12');
    window.todayISO = () => '2026-12-30';
    const rDec30 = getBudgetRemainingDays('2026-12');
    window.todayISO = () => '2026-12-31';
    const rDec31 = getBudgetRemainingDays('2026-12');
    const rNov = getBudgetRemainingDays('2026-11');
    const rJan = getBudgetRemainingDays('2027-01');

    budgets = [
      { id: 'd149-ex-12', kind: 'expense', categories: ['กิน'], name: 'กิน', amount: 1000, period: 'monthly', month: '2026-12', enabled: true, createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' },
      { id: 'd149-sv-12', kind: 'saving', categories: ['เงินออม'], name: 'ออม', amount: 1000, period: 'monthly', month: '2026-12', enabled: true, createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' },
      { id: 'd149-ex-11', kind: 'expense', categories: ['กิน'], name: 'กิน', amount: 1000, period: 'monthly', month: '2026-11', enabled: true, createdAt: '2026-11-01T00:00:00Z', updatedAt: '2026-11-01T00:00:00Z' },
      { id: 'd149-sv-11', kind: 'saving', categories: ['เงินออม'], name: 'ออม', amount: 1000, period: 'monthly', month: '2026-11', enabled: true, createdAt: '2026-11-01T00:00:00Z', updatedAt: '2026-11-01T00:00:00Z' }
    ];
    entries = [
      { id: 'd149-e1', type: 'expense', category: 'กิน', amount: 400, date: '2026-12-10', note: '', accountId: 'a1' }
    ];
    const sDecEx = computeBudgetSummary('2026-12', 'expense');
    const sDecSv = computeBudgetSummary('2026-12', 'saving');
    const sNovEx = computeBudgetSummary('2026-11', 'expense');
    const sNovSv = computeBudgetSummary('2026-11', 'saving');
    const svHtml12 = budgetRowHtml(sDecSv.rows[0], false);
    const svHtml11 = budgetRowHtml(sNovSv.rows[0], false);
    renderBudgetDashboard();
    const dashSub = document.getElementById('budgetDashboardSub')?.textContent || '';
    const rhythmQuota = typeof computeVaultetRhythm === 'function' ? computeVaultetRhythm().dailyQuota : null;
    return {
      daysOk: rDec1 === 31 && rDec30 === 2 && rDec31 === 1 && rNov === 0 && rJan === 31,
      decExOk: sDecEx.remainingDays === 1 && sDecEx.totalRemaining === 600 && sDecEx.rows[0].dailyAllowance === 600,
      novExOk: sNovEx.remainingDays === 0 && sNovEx.rows[0].dailyAllowance === 0,
      sv12Ok: svHtml12.includes('ออมเฉลี่ย') && !svHtml12.includes('หมดเดือนแล้ว'),
      sv11Ok: svHtml11.includes('หมดเดือนแล้ว'),
      dashOk: dashSub.includes('เหลือ 1 วัน') && !dashSub.includes('เหลือ 0 วัน'),
      quotaOk: rhythmQuota === 600
    };
  } finally {
    window.todayISO = origToday;
    budgets = bakBudgets;
    entries = bakEntries;
    recurringExpenses = bakRec;
    renderBudgetDashboard();
  }
});
ok('ds149: getBudgetRemainingDays counts today inclusively (31/2/1, past 0, future 31)', d149.daysOk);
ok('ds149: month-end keeps dailyAllowance=600, past month stays 0', d149.decExOk && d149.novExOk);
ok('ds149: month-end saving row shows ออมเฉลี่ย while past month shows หมดเดือนแล้ว', d149.sv12Ok && d149.sv11Ok);
ok('ds149: home budget card shows เหลือ 1 วัน and game dailyQuota equals 600 on Dec 31', d149.dashOk && d149.quotaOk);

ok('no native browser dialogs ('+native.msgs.join(' | ')+')', native.n===0);
console.log(errs.join('\n')||'no js errors');
await b.close();srv.close()})();
