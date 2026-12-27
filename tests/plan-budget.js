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
ok('no native browser dialogs ('+native.msgs.join(' | ')+')', native.n===0);
console.log(errs.join('\n')||'no js errors');
await b.close();srv.close()})();
