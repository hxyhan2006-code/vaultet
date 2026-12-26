const { chromium } = require('playwright');
const http=require('http'),fs=require('fs'),path=require('path');const root=require('path').resolve(__dirname,'..');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'};
const srv=http.createServer((q,s)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';const f=path.join(root,p);fs.readFile(f,(e,d)=>{if(e){s.writeHead(404);s.end();return}s.writeHead(200,{'content-type':types[path.extname(f)]||'text/plain'});s.end(d)})});
const shots=require('os').tmpdir()+'/vaultet-test-shots/'; require('fs').mkdirSync(shots,{recursive:true});
async function gotoPage(pg,p){ if(p==='more'){ await pg.evaluate(()=>vaultetGo('more')); } else { await pg.click('.ux-bottom-item[data-page="'+p+'"]'); } }
(async()=>{await new Promise(r=>srv.listen(8125,r));
const b=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
const ctx=await b.newContext({viewport:{width:380,height:820},deviceScaleFactor:2,serviceWorkers:'block'});
const pg=await ctx.newPage(); const errs=[];
pg.on('pageerror',e=>errs.push('PAGEERR '+e.message));
pg.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED/.test(m.text()))errs.push('CONSOLE '+m.text())});
const T=require('./tlib.js');const native=T.watchNative(pg);
await pg.route(/accounts\.google\.com|fonts\./,r=>r.abort());
await pg.addInitScript(()=>{ if(localStorage.getItem('__seeded'))return; localStorage.setItem('__seeded','1');
 const d=n=>{const x=new Date();x.setDate(x.getDate()-n);return x.toISOString().slice(0,10)};
 localStorage.setItem('finance_tracker_accounts_v1',JSON.stringify([{id:'a1',name:'กสิกร',openingBalance:2000},{id:'a2',name:'เงินสด',openingBalance:500}]));
 const E=(i,t,c,a,n,ac,dd)=>({id:'e'+i,type:t,category:c,amount:a,note:n,date:d(dd||0),accountId:ac});
 localStorage.setItem('finance_tracker_entries_v1',JSON.stringify([E(1,'income','กยศ.',6000,'','a1',0),E(2,'expense','กิน',60,'ข้าวมันไก่','a2',0),E(3,'expense','คาเฟ่',145,'กาแฟ','a1',1),E(4,'saving','เงินออม',1000,'','a1',1),E(5,'expense','ค่าเดินทาง',80,'','a2',2)]));
});
await pg.goto('http://localhost:8125/index.html');await pg.waitForTimeout(1200);
const ok=(n,c)=>console.log((c?'PASS ':'FAIL ')+n);
// ds65: ไม่มีลูกตาแล้ว และตัวเลขไม่ถูกซ่อนแม้เคยตั้งไว้
ok('no eye button on home', (await pg.locator('#vEyeBtn').count())===0);
await pg.evaluate(()=>localStorage.setItem('vaultet_ui_hide_numbers_v1','1')); await pg.reload(); await pg.waitForTimeout(800);
ok('old hide-numbers setting is cleared on open', await pg.evaluate(()=>!document.body.classList.contains('v-hide-numbers') && localStorage.getItem('vaultet_ui_hide_numbers_v1')==='0'));
// more (ทางลัด/สินทรัพย์รวมย้ายไปแท็บ "เงินของฉัน" ตั้งแต่ ds47)
await pg.click('.ux-bottom-item[data-page="plan"]'); await pg.waitForTimeout(300);
ok('old shortcut grid hidden, money rows shown (ds52)', !(await pg.isVisible('#vShortcuts')) && await pg.isVisible('#vMoneyHero') && await pg.isVisible('#vMoneyAccounts'));
// assets
await pg.click('#vAssets summary'); ok('assets opens', await pg.evaluate(()=>document.getElementById('vAssets').open));
await pg.screenshot({path:shots+'assets-open.png'});
await pg.reload(); await pg.waitForTimeout(800);
ok('reload lands on home without hash', await pg.evaluate(()=>document.getElementById('ux-home').classList.contains('active') && !location.hash));
await pg.click('.ux-bottom-item[data-page="plan"]'); await pg.waitForTimeout(300); ok('assets resets closed on open', await pg.evaluate(()=>!document.getElementById('vAssets').open));
// แถวในหน้าเงินของฉันเปิดหน้าต่างเดิม (แทนทางลัด)
for (const [sel,name,ov] of [['#vMoneyPfRow','portfolio',null],['#vMoneyDebtTile','debts','debtsOverlay'],['#vMoneyAccounts [data-act="accounts"]','accounts','accountsOverlay'],['#vMoneyReservedRow','reserved','reservedOverlay'],['#vMoneyLoanTile','loans','loansOverlay']]) {
  await pg.click(sel); await pg.waitForTimeout(400);
  ok('money row '+name+' opens its sheet', await pg.evaluate(ov=>ov?document.getElementById(ov)?.classList.contains('open'):!!document.querySelector('.open'),ov));
  await pg.screenshot({path:shots+'money-'+name+'.png'});
  await pg.evaluate(()=>{document.querySelectorAll('.open').forEach(e=>e.classList.remove('open'));}); await pg.waitForTimeout(150);
}
// tx row tap -> edit form
await pg.click('.ux-bottom-item[data-page="home"]'); await pg.waitForTimeout(300);
await pg.click('#vRecentList .v-tx >> nth=0'); await pg.waitForTimeout(300);
ok('row tap opens edit form', await pg.evaluate(()=>document.getElementById('overlay').classList.contains('open')));
await pg.screenshot({path:shots+'edit.png'});
await pg.click('#closeBtn');
// delete (รายการเต็มอยู่หน้า "รายการทั้งหมด" เปิดจาก "ดูทั้งหมด")
await pg.click('.ux-bottom-item[data-page="home"]'); await pg.waitForTimeout(300);
await pg.click('#vSeeAllBtn'); await pg.waitForTimeout(300);
const before=await pg.locator('#listContainer .v-tx').count();
await pg.click('#listContainer .v-tx >> nth=0'); await pg.waitForTimeout(300);
ok('delete link visible when editing', await pg.isVisible('#vDeleteEntryBtn'));
await pg.click('#vDeleteEntryBtn'); await T.dlgOK(pg); await pg.waitForTimeout(400);
ok('delete removes row', (await pg.locator('#listContainer .v-tx').count())===before-1);
await pg.evaluate(()=>openForm(null)); ok('delete link hidden for new entry', !(await pg.isVisible('#vDeleteEntryBtn'))); await pg.evaluate(()=>closeForm());
ok('full list lives on its own page (search box in #ux-list)', (await pg.locator('#ux-list #searchInput').count())===1 && (await pg.locator('#ux-home #searchInput').count())===0);
await pg.click('.ux-bottom-item[data-page="analysis"]'); await pg.waitForTimeout(300);
ok('analysis tab shows the new report (custom compare folded at the bottom)', (await pg.isVisible('#vReport'))&&(await pg.isVisible('#vRepMore'))&&!(await pg.isVisible('#compareSection')));
ok('analysis tab has no transaction list', (await pg.locator('#ux-analysis #listContainer').count())===0);
const top=await pg.evaluate(()=>{const tb=document.querySelector('.ux-topbar').getBoundingClientRect().bottom;const first=document.querySelector('#ux-analysis > :not(.ux-view-title):not(.ux-view-sub)').getBoundingClientRect().top;return first-tb});
ok('analysis content starts >=12px below the top bar (gap='+Math.round(top)+')', top>=12);
await pg.screenshot({path:shots+'analysis-tab.png'});
await pg.click('.ux-bottom-item[data-page="home"]');
// nav pages
for (const p of ['analysis','plan','chat','more','home']) { await gotoPage(pg,p); await pg.waitForTimeout(400); await pg.screenshot({path:shots+'page-'+p+'.png'}); }
ok('version label', await pg.evaluate(()=>!!document.querySelector('.v-version')));
ok('no native browser dialogs ('+native.msgs.join(' | ')+')', native.n===0);
// ds65: การ์ด "สิ่งที่ควรรู้" แบบกลาง ๆ — เรื่องที่มีตัวเลขเป้าได้แท่ง เรื่องอื่นเป็นข้อความสั้น ไม่มี "เงินสำรอง" ตายตัว
await pg.evaluate(()=>{ window.vaultetRenderAdvisorPreview([
  {type:'MIN_BUFFER',severity:'critical',data:{available:16705,target:30000},evidence:[],action:'เน้นรักษาเงินกันชน'},
  {type:'CATEGORY_SPIKE',severity:'warning',data:{category:'งาน',monthToDate:2093,projectedMonthEnd:2500,baseline:500},evidence:[],action:'ลดหมวดนี้'}]); });
ok('know card: first item with target numbers gets a meter', (await pg.locator('#notificationPreviewList .v-know-main .v-know-meter').count())===1);
ok('know card: numbers are one muted line, thin 4px bar (same recipe as the budget card)', await pg.evaluate(()=>{const m=document.querySelector('#notificationPreviewList .v-know-meter'),l=document.querySelector('#notificationPreviewList .v-know-line');return !!m&&!!l&&m.offsetHeight<=4&&l.textContent.includes('จาก')&&l.textContent.includes('ขาดอีก')&&!document.querySelector('#notificationPreviewList .v-know-nums');}));
{ await pg.evaluate(()=>{ localStorage.setItem('vaultet_advisor_ack_v1',JSON.stringify({'MIN_BUFFER|':Date.now()})); window.vaultetRenderAdvisorPreview([{type:'MIN_BUFFER',severity:'critical',data:{available:16705,target:30000},evidence:[],action:''},{type:'CATEGORY_SPIKE',severity:'warning',data:{category:'งาน',monthToDate:2093,projectedMonthEnd:2500,baseline:500},evidence:[],action:''}]); });
  const lt=await pg.textContent('#notificationPreviewList .v-know-main .v-know-line');
  ok('"รับทราบแล้ว" label is green (stands out from the grey text)', await pg.evaluate(()=>{const e=document.querySelector('#notificationPreviewList .v-know-main .v-know-ack');if(!e)return false;const c=getComputedStyle(e).color.match(/\d+/g).map(Number);return c[1]>c[0]+40&&c[1]>c[2]+40;}));
  ok('acknowledged item is grey and says "รับทราบแล้ว"', lt.includes('รับทราบแล้ว') && (await pg.locator('#notificationPreviewList .v-know-main.is-acked').count())===1);
  await pg.evaluate(()=>{ localStorage.removeItem('vaultet_advisor_ack_v1'); window.vaultetRenderAdvisorPreview([{type:'MIN_BUFFER',severity:'critical',data:{available:16705,target:30000},evidence:[],action:''},{type:'CATEGORY_SPIKE',severity:'warning',data:{category:'งาน',monthToDate:2093,projectedMonthEnd:2500,baseline:500},evidence:[],action:''}]); }); }
ok('know card: second item is a compact row (no meter)', (await pg.locator('#notificationPreviewList .v-know-item:not(.v-know-main) .v-know-meter').count())===0 && (await pg.locator('#notificationPreviewList .v-know-item').count())===2);
await pg.evaluate(()=>{ const c=document.getElementById('aiProactiveCard'); c.style.display='block'; document.getElementById('aiProactiveBody').innerHTML='<p>ตอนนี้เงินสำรองของ Han อยู่ที่ 16,704.56 บาท ซึ่งยังต่ำกว่าเป้าหมายขั้นต่ำที่ตั้งไว้ 30,000 บาท ช่วงนี้แนะนำให้เน้นรักษาเงินกันชนไว้ และเลื่อนรายจ่ายที่ไม่จำเป็นออกไปก่อนครับ</p>'; });
ok('AI advice shows in full (not clamped to 2 lines)', await pg.evaluate(()=>{const b=document.getElementById('aiProactiveBody');return getComputedStyle(b).overflow!=='hidden' && b.scrollHeight<=b.clientHeight+1;}));
await pg.evaluate(()=>{ window.vaultetRenderAdvisorPreview([{type:'SPENDING_ABOVE_BASELINE',severity:'warning',data:{monthToDate:5000,projectedMonthEnd:9000,baseline:6000},evidence:[],action:'ชะลอรายจ่าย'}]); });
ok('know card: a finding without target numbers shows plain text, no meter', (await pg.locator('#notificationPreviewList .v-know-meter').count())===0 && (await pg.locator('#notificationPreviewList .v-know-sum').count())===1);
ok('know card: tapping an item still opens the detail sheet', await (async()=>{ await pg.click('#notificationPreviewList .v-know-main'); await pg.waitForTimeout(200); const o=await pg.locator('#advDetailOverlay').count()===1; await pg.evaluate(()=>document.getElementById('advDetailOverlay')?.remove()); return o; })());
// ds101: หัวการ์ด 3 กล่องเท่ากัน + สิ่งที่ควรรู้พับ/กางฉลาดตามสถานะรับทราบ
ok('home cards: budget, upcoming, and know titles share 15px bold style', await pg.evaluate(()=>{
  const up=document.getElementById('upcomingCard'); if(up) up.style.display='block';
  const els=[document.querySelector('#budgetDashboardCard .v-card-title'),document.querySelector('#upcomingCard .v-card-title'),document.querySelector('#notificationDashboardCard .notification-title')];
  return els.every(Boolean) && els.every(e=>{ const s=getComputedStyle(e); return s.fontSize==='15px' && Number(s.fontWeight)>=600; });
}));
await pg.evaluate(()=>{
  localStorage.removeItem('vaultet_advisor_ack_v1');
  localStorage.removeItem('vaultet_ui_know_state_v1');
  const ai=document.getElementById('aiProactiveCard'); if(ai) ai.style.display='none';
  window.vaultetRenderAdvisorPreview([{type:'MIN_BUFFER',severity:'critical',data:{available:16705,target:30000},evidence:[],action:''}]);
});
await pg.waitForTimeout(150);
ok('know card: unacked item starts expanded, tapping title folds and unfolds', await (async()=>{
  const startOpen=await pg.evaluate(()=>{ const c=document.getElementById('notificationDashboardCard'); return !c.classList.contains('is-collapsed') && c.getAttribute('aria-expanded')==='true'; });
  await pg.click('#notificationDashboardCard .notification-title'); await pg.waitForTimeout(350);
  const folded=await pg.evaluate(()=>{ const c=document.getElementById('notificationDashboardCard'), s=document.getElementById('knowSummarySub'); return c.classList.contains('is-collapsed') && c.getAttribute('aria-expanded')==='false' && getComputedStyle(s).display!=='none' && s.textContent.trim().length>0; });
  await pg.click('#notificationDashboardCard .notification-title'); await pg.waitForTimeout(350);
  const reopened=await pg.evaluate(()=>{ const c=document.getElementById('notificationDashboardCard'); return !c.classList.contains('is-collapsed') && c.getAttribute('aria-expanded')==='true'; });
  return startOpen && folded && reopened;
})());
await pg.evaluate(()=>{
  localStorage.removeItem('vaultet_ui_know_state_v1');
  localStorage.setItem('vaultet_advisor_ack_v1',JSON.stringify({'MIN_BUFFER|':Date.now()}));
  const ai=document.getElementById('aiProactiveCard'); if(ai){ ai.style.display='block'; document.getElementById('aiProactiveBody').innerHTML='<p>คำแนะนำทดสอบจาก AI</p>'; }
  window.vaultetRenderAdvisorPreview([{type:'MIN_BUFFER',severity:'critical',data:{available:16705,target:30000},evidence:[],action:''}]);
});
await pg.waitForTimeout(150);
ok('know card: all acked with AI advice auto-collapses with clear summary and unfolds on tap', await (async()=>{
  const autoFold=await pg.evaluate(()=>{ const c=document.getElementById('notificationDashboardCard'), s=document.getElementById('knowSummarySub'); return c.classList.contains('is-collapsed') && c.getAttribute('aria-expanded')==='false' && s.textContent.includes('รับทราบแล้วทั้งหมด · มีคำแนะนำจาก AI'); });
  await pg.click('#notificationDashboardCard .notification-title'); await pg.waitForTimeout(350);
  const opened=await pg.evaluate(()=>{ const c=document.getElementById('notificationDashboardCard'), b=document.getElementById('aiProactiveBody'), item=document.querySelector('#notificationPreviewList .v-know-main'); return !c.classList.contains('is-collapsed') && !!item && getComputedStyle(b).display!=='none' && item.getBoundingClientRect().height>0 && b.getBoundingClientRect().height>0; });
  await pg.evaluate(()=>{ localStorage.removeItem('vaultet_advisor_ack_v1'); localStorage.removeItem('vaultet_ui_know_state_v1'); });
  return autoFold && opened;
})());
// ds134 (1): cold launch cleans legacy UI state keys and always opens home folded
await pg.evaluate(()=>{
  localStorage.setItem('vaultet_ui_budget_open_v1','1');
  localStorage.setItem('vaultet_ui_upcoming_open_v1','1');
  localStorage.setItem('vaultet_ui_know_state_v1',JSON.stringify({sig:'a:1',open:true}));
  localStorage.setItem('vaultet_ui_assets_open_v1','1');
  localStorage.setItem('vaultet_ui_report_v1',JSON.stringify({mode:'year',type:'saving'}));
  vaultetGo('more');
});
await pg.reload(); await pg.waitForTimeout(800);
ok('ds134: cold launch clears legacy UI keys and opens home with cards folded', await pg.evaluate(()=>{
  const keys=['vaultet_ui_budget_open_v1','vaultet_ui_upcoming_open_v1','vaultet_ui_know_state_v1','vaultet_ui_assets_open_v1','vaultet_ui_report_v1'];
  const gone=keys.every(k=>localStorage.getItem(k)===null);
  const home=document.getElementById('ux-home').classList.contains('active') && !location.hash;
  const bCol=document.getElementById('budgetDashboardCard').classList.contains('is-collapsed');
  const uCol=document.getElementById('upcomingCard').classList.contains('is-collapsed');
  return gone && home && bCol && uCol;
}));
// ds134 (2): warm resume reset closes overlays, folds cards, clears search/month, returns home
await pg.evaluate(()=>{
  const up=document.getElementById('upcomingCard'), ul=document.getElementById('upcomingPreviewList');
  if(up&&ul){ up.style.display='block'; ul.innerHTML='<div class="networth-sub"><span>Netflix</span><span>฿169</span></div>'; up.classList.remove('is-collapsed'); up.setAttribute('aria-expanded','true'); }
  document.getElementById('vAssets').open=true;
  document.getElementById('accountsOverlay').classList.add('open');
  selectedMonth='2026-10';
  searchQuery='Open'; searchAllMonths=true;
  document.getElementById('searchInput').value='Open';
  vaultetGo('list');
});
await pg.waitForTimeout(150);
ok('ds134: warm resume resets overlays, folds, search, month, and navigates home', await pg.evaluate(()=>{
  const did=window.vaultetResetToFreshStart();
  return did &&
    document.getElementById('ux-home').classList.contains('active') &&
    !document.getElementById('accountsOverlay').classList.contains('open') &&
    document.getElementById('upcomingCard').classList.contains('is-collapsed') &&
    !document.getElementById('vAssets').open &&
    searchQuery==='' && document.getElementById('searchInput').value==='' && searchAllMonths===false &&
    selectedMonth===monthKey(todayISO());
}));
// ds134 (3): safety guard skips warm resume while typing an amount in the add form
ok('ds134: warm resume skips reset when user is typing in add form', await pg.evaluate(()=>{
  openForm(null);
  document.getElementById('amount').value='250';
  const did=window.vaultetResetToFreshStart();
  const stillOpen=document.getElementById('overlay').classList.contains('open');
  closeForm();
  return did===false && stillOpen;
}));
// ds134 (4): cross-month search allows "ดูทุกเดือน" even when current month has 0 matches
await pg.evaluate(()=>{
  entries.push({id:'old_or',type:'expense',category:'งาน',amount:372,note:'ค่า OpenRouter Api',date:'2026-10-19',accountId:'a1'});
  saveEntries();
  selectedMonth=monthKey(todayISO());
  render();
  vaultetGo('list');
});
await pg.fill('#searchInput','Open');
await pg.waitForTimeout(250);
const sr0=await pg.evaluate(()=>({
  sumVis:getComputedStyle(document.getElementById('searchSummary')).display!=='none',
  toggleTxt:document.getElementById('sumToggle')?.textContent||'',
  emptyBtnTxt:document.getElementById('emptyAllMonthsBtn')?.textContent||''
}));
ok('ds134: 0 matches in current month still shows searchSummary and all-months buttons', sr0.sumVis && sr0.toggleTxt==='ดูทุกเดือน (1)' && sr0.emptyBtnTxt.includes('ดูทุกเดือน (1 รายการ)'));
await pg.click('#sumToggle');
await pg.waitForTimeout(200);
const sr1=await pg.evaluate(()=>({
  allFlag:searchAllMonths,
  cnt:document.getElementById('countLabel').textContent,
  sumTxt:document.getElementById('searchSummary').textContent,
  listTxt:document.getElementById('listContainer').textContent
}));
ok('ds134: toggling ดูทุกเดือน lists cross-month match and exact total', sr1.allFlag===true && sr1.cnt.includes('1 รายการ (ทุกเดือน)') && sr1.sumTxt.includes('฿372') && sr1.sumTxt.includes('ดูเฉพาะเดือนนี้') && sr1.listTxt.includes('OpenRouter Api'));
await pg.fill('#searchInput','');
await pg.waitForTimeout(150);
ok('ds134: clearing search resets searchAllMonths and hides summary', await pg.evaluate(()=>searchAllMonths===false && getComputedStyle(document.getElementById('searchSummary')).display==='none'));
console.log(errs.join('\n')||'no js errors');
await b.close();srv.close()})();
