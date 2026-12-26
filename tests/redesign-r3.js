// โฉมใหม่ รอบ 3 + ds104 (หน้ารายงาน v2): กราฟ 6 ช่วงนิ่งด้านบน (ไม่กระโดด, แท่งไหลสมูท, สลับ 6 ช่วง/รับ-จ่าย),
// เส้นเฉลี่ยพิกัดจริง, แถบสัดส่วนรวม + แผ่นล่างรายละเอียดหมวด (เปิด/ปิด/กดแก้ได้), กล่องสรุป 2×2 สมดุล + แถวบริบท
const { chromium } = require('playwright');
const http=require('http'),fs=require('fs'),path=require('path');const root=require('path').resolve(__dirname,'..');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'};
const srv=http.createServer((q,s)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';const f=path.join(root,p);fs.readFile(f,(e,d)=>{if(e){s.writeHead(404);s.end();return}s.writeHead(200,{'content-type':types[path.extname(f)]||'text/plain'});s.end(d)})});
const shots=require('os').tmpdir()+'/vaultet-test-shots/'; require('fs').mkdirSync(shots,{recursive:true});
(async()=>{await new Promise(r=>srv.listen(8203,r));
const b=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
const pg=await (await b.newContext({viewport:{width:380,height:820},deviceScaleFactor:2,serviceWorkers:'block'})).newPage();
const errs=[];pg.on('pageerror',e=>errs.push(e.message));pg.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED/.test(m.text()))errs.push(m.text())});
const T=require('./tlib.js');const native=T.watchNative(pg);
await pg.route(/accounts\.google\.com|fonts\./,r=>r.abort());
await pg.addInitScript(()=>{if(localStorage.getItem('__s'))return;localStorage.setItem('__s','1');
 const now=new Date(), ym=(o,day)=>{const d=new Date(now.getFullYear(),now.getMonth()+o,day,12);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
 localStorage.setItem('finance_tracker_accounts_v1',JSON.stringify([{id:'a1',name:'กสิกร',initialBalance:10000},{id:'a2',name:'เงินสด',initialBalance:500}]));
 const E=(i,t,c,a,date,ac,extra)=>Object.assign({id:'e'+i,type:t,category:c,amount:a,note:'n'+i,date,accountId:ac||'a1'},extra||{});
 localStorage.setItem('finance_tracker_entries_v1',JSON.stringify([
  // เดือนนี้ (วันที่ 1-2 กันวันในอนาคต)
  E(1,'expense','กิน',300,ym(0,1)),E(2,'expense','กิน',200,ym(0,1),'a2'),E(3,'expense','คาเฟ่',100,ym(0,2)),
  E(4,'income','เงินเดือน',5000,ym(0,1)),E(5,'income','ถอนเงินออม',400,ym(0,2)),E(6,'saving','เงินออม',700,ym(0,2)),
  // เดือนก่อน: รายจ่าย 1,000
  E(7,'expense','กิน',1000,ym(-1,10)),
  // 2 เดือนก่อน
  E(8,'expense','ช้อปปิ้ง',250,ym(-2,5))]));
});
await pg.goto('http://localhost:8203/index.html');await pg.waitForTimeout(1200);
const ok=(n,c)=>console.log((c?'PASS ':'FAIL ')+n);
const vis=s=>pg.isVisible(s);
const tx=s=>pg.textContent(s);
await pg.click('.ux-bottom-item[data-page="analysis"]'); await pg.waitForTimeout(400);

ok('report shows, month mode by default, next arrow disabled on current month', await vis('#vReport') && await pg.evaluate(()=>document.querySelector('.v-rseg [data-mode="month"]').classList.contains('is-on')) && await pg.isDisabled('#vRepNext'));
ok('old duplicate sections hidden (trend, breakdown, period stats)', !(await vis('#trendCard')) && !(await vis('#breakdownSection')) && !(await vis('#periodAnalysisSection')));
const tabs=await pg.locator('.v-rtab').allTextContents();
ok('type tabs show this month totals: จ่าย 600 / รับจริง 5,000 (ไม่นับเงินคืน) / ออม 700', tabs[0].includes('฿600') && tabs[1].includes('฿5,000') && tabs[2].includes('฿700'));
ok('hero card has 6-period trend chart at top (no donut chart)', await pg.evaluate(()=>!!document.querySelector('#vRepHero #vRepBars') && !document.getElementById('vRepDonut') && document.querySelectorAll('#vRepBars .v-rbar').length===6));
ok('average dashed line sits inside bar column (valid px, active-period avg)', await pg.evaluate(()=>{
  const avg=document.getElementById('vRepAvgLine');
  const bars=document.getElementById('vRepBars');
  const bVal=parseFloat(getComputedStyle(avg).bottom);
  const txt=document.getElementById('vRepTrendAvg').textContent||'';
  return !!avg && !avg.hidden && bVal>=24 && bVal<=140 && bars.dataset.type==='expense' && txt.includes('3 เดือน');
}));
ok('compare pill: 40% less than last month (green)', /รายจ่ายน้อยกว่า .+ 40% \(฿1,000\)/.test(await tx('#vRepCmp')) && await pg.evaluate(()=>document.getElementById('vRepCmp').classList.contains('is-good')));

// สลับมุมมองกราฟ 6 ช่วง <-> รับ-จ่าย
await pg.click('.v-rview-tog [data-chart="flow"]'); await pg.waitForTimeout(250);
ok('flow view shows dual bars (รับ-จ่าย) and hides average dashed line', await pg.evaluate(()=>{
  const bars=document.getElementById('vRepBars');
  const avg=document.getElementById('vRepAvgLine');
  const f1=bars.querySelector('.v-rbar:last-child .v-rbar-fill').getBoundingClientRect().width;
  const f2=bars.querySelector('.v-rbar:last-child .v-rbar-fill2').getBoundingClientRect().width;
  return bars.dataset.chart==='flow' && avg.hidden && f1>0 && f2>0;
}));
await pg.click('.v-rview-tog [data-chart="single"]'); await pg.waitForTimeout(250);
ok('switching back to single restores average line and single bar', await pg.evaluate(()=>{
  const bars=document.getElementById('vRepBars');
  const avg=document.getElementById('vRepAvgLine');
  return bars.dataset.chart==='single' && !avg.hidden;
}));

// แถบสัดส่วนรวม + รายหมวด Style A + delta เทียบเดือนก่อน
ok('stacked proportion bar and category rows with Style A SVG icons + delta', await pg.evaluate(()=>{
  const stack=document.getElementById('vRepStack');
  const rows=[...document.querySelectorAll('#vRepCats .v-rcat-btn')];
  return !!stack && !stack.hidden && stack.children.length===2 && rows.length===2 && rows.every(r=>!!r.querySelector('.v-rcat-ic svg')) && rows[0].textContent.includes('฿500') && rows[0].textContent.includes('ลด 50%');
}));

// แตะหมวด -> เปิดแผ่นล่างรายละเอียดหมวด + กราฟจิ๋ว 6 ช่วง + แตะแก้รายการ + ปิดได้สะอาด
await pg.click('#vRepCats .v-rcat-btn >> nth=0'); await pg.waitForTimeout(300);
ok('tapping category opens bottom sheet with full name, mini chart, and 2 entries', await pg.evaluate(()=>{
  const ov=document.getElementById('reportCatOverlay');
  const mbars=[...ov.querySelectorAll('button.v-rsheet-mbar')];
  const sh=ov.querySelector('.v-rsheet').getBoundingClientRect();
  const mini=ov.querySelector('#vRepSheetMini').getBoundingClientRect();
  window.__rsheetGeo={ h: Math.round(sh.height), miniTop: Math.round(mini.top) };
  return !!ov && ov.classList.contains('open')
    && document.getElementById('vRepSheetTitle').textContent==='กิน'
    && ov.innerText.includes('฿500')
    && mbars.length===6 && mbars[5].classList.contains('is-on')
    && ov.querySelectorAll('button.v-rsheet-row').length===2;
}));
await pg.click('#reportCatOverlay button.v-rsheet-mbar[data-slot="4"]'); await pg.waitForTimeout(220);
ok('peeking last month mini bar updates only sheet (฿1,000, 1 entry), leaving main report at ฿600', await pg.evaluate(()=>{
  const ov=document.getElementById('reportCatOverlay');
  return ov.querySelector('button.v-rsheet-mbar[data-slot="4"]').classList.contains('is-on')
    && document.getElementById('vRepSheetTop').textContent.includes('฿1,000')
    && ov.querySelectorAll('button.v-rsheet-row').length===1
    && document.querySelector('#vReport .v-rtab[data-type="expense"]').textContent.includes('฿600')
    && document.getElementById('vRepNext').disabled;
}));
await pg.click('#reportCatOverlay button.v-rsheet-mbar[data-slot="0"]'); await pg.waitForTimeout(220);
ok('peeking an empty month mini bar shows ฿0, empty message, and keeps sheet/chart position fixed', await pg.evaluate(()=>{
  const ov=document.getElementById('reportCatOverlay');
  const sh=ov.querySelector('.v-rsheet').getBoundingClientRect();
  const mini=ov.querySelector('#vRepSheetMini').getBoundingClientRect();
  const g=window.__rsheetGeo||{h:0,miniTop:0};
  return document.getElementById('vRepSheetTop').textContent.includes('฿0')
    && ov.querySelectorAll('button.v-rsheet-row').length===0
    && ov.innerText.includes('ไม่มีรายการในหมวดนี้')
    && Math.abs(Math.round(sh.height)-g.h)<=1
    && Math.abs(Math.round(mini.top)-g.miniTop)<=1;
}));
await pg.click('#reportCatOverlay button.v-rsheet-mbar[data-slot="5"]'); await pg.waitForTimeout(220);
await pg.click('#reportCatOverlay button.v-rsheet-row >> nth=0'); await pg.waitForTimeout(250);
ok('tapping an entry inside the sheet closes sheet and opens edit form', await pg.evaluate(()=>{
  return !document.getElementById('reportCatOverlay').classList.contains('open')
    && document.getElementById('overlay').classList.contains('open');
}));
await pg.evaluate(()=>closeForm()); await pg.waitForTimeout(150);
await pg.click('#vRepCats .v-rcat-btn >> nth=1'); await pg.waitForTimeout(250);
await pg.click('#closeReportCatBtn'); await pg.waitForTimeout(300);
ok('close button closes category sheet cleanly', await pg.evaluate(()=>!document.getElementById('reportCatOverlay').classList.contains('open')));
await pg.click('#vRepCats .v-rcat-btn >> nth=0'); await pg.waitForTimeout(250);
await pg.evaluate(()=>vaultetBackStep()); await pg.waitForTimeout(250);
ok('Android back step closes category sheet', await pg.evaluate(()=>!document.getElementById('reportCatOverlay').classList.contains('open')));

// กล่องสรุป 2×2 สมดุล + แถวบริบทด้านล่าง
const facts=await tx('#vRepFacts');
ok('facts: balanced 2x2 grid (4 core tiles incl. saving rate 14%) + carry-over strip ฿9,250', await pg.evaluate(()=>{
  const grid=document.querySelector('#vRepFacts .v-rfacts-grid');
  const strip=document.querySelector('#vRepFacts .v-rfact-strip');
  return !!grid && grid.querySelectorAll('.v-rfact').length===4 && !!strip && /ยกมาก่อนช่วงนี้/.test(strip.textContent);
}) && /฿9,250/.test(facts) && facts.includes('คงเหลือสุทธิ') && facts.includes('อัตราการออม') && facts.includes('14%') && facts.includes('จ่ายเฉลี่ยต่อวัน'));
await pg.screenshot({path:shots+'r3-report.png',fullPage:true});

// รายรับ: บอกยอดที่ไม่ได้นับ
await pg.click('.v-rtab[data-type="income"]'); await pg.waitForTimeout(200);
ok('income tab: note about withdrawn savings not counted (฿400)', (await tx('#vRepNote')).includes('฿400') && await pg.evaluate(()=>document.querySelector('.v-rtab[data-type="income"]').classList.contains('is-on')));
ok('income tab: category title follows type', (await tx('#vRepCatsTitle')).trim()==='รายรับตามหมวด');
await pg.click('.v-rtab[data-type="expense"]'); await pg.waitForTimeout(150);

// แตะแท่งกราฟ -> ไม่กระโดด & reuse DOM เดิม
const beforeTap=await pg.evaluate(()=>{
  const bars=document.getElementById('vRepBars');
  window.__barRef=bars.children[4];
  return { y: Math.round(bars.getBoundingClientRect().top) };
});
await pg.click('#vRepBars .v-rbar >> nth=4'); await pg.waitForTimeout(250);
const afterTap=await pg.evaluate(()=>{
  const bars=document.getElementById('vRepBars');
  return { y: Math.round(bars.getBoundingClientRect().top), sameNode: bars.children[4]===window.__barRef };
});
ok('tapping bar keeps DOM node (smooth transition) and does not jump scroll', afterTap.sameNode && Math.abs(afterTap.y-beforeTap.y)<=2);
ok('prev month bar (-1): shows จ่าย 1,000, next enabled, selected is 5th of 6', (await tx('.v-rtab >> nth=0')).includes('฿1,000') && !(await pg.isDisabled('#vRepNext')) && await pg.evaluate(()=>{const b=[...document.querySelectorAll('#vRepBars .v-rbar')];return b.length===6&&b.findIndex(x=>x.classList.contains('is-on'))===4;}));
// แตะแท่ง 2 เดือนก่อน (slot 3) -> แท่งยังคงอยู่ที่เดิมในหน้าต่าง
await pg.click('#vRepBars .v-rbar >> nth=3'); await pg.waitForTimeout(200);
ok('tapping the 2-months-ago bar jumps there in place (ช้อปปิ้ง ฿250)', (await tx('.v-rtab >> nth=0')).includes('฿250') && (await tx('#vRepCats')).includes('ช้อปปิ้ง') && await pg.evaluate(()=>[...document.querySelectorAll('#vRepBars .v-rbar')].findIndex(x=>x.classList.contains('is-on'))===3));
await pg.click('#vRepNext'); await pg.click('#vRepNext'); await pg.waitForTimeout(200);
ok('trend: viewing this month the chart stays flush right (selected is the 6th, no empty slot)', await pg.evaluate(()=>{const b=[...document.querySelectorAll('#vRepBars .v-rbar')];return b.findIndex(x=>x.classList.contains('is-on'))===5;}));
ok('summary tile label is one line; formula is a small hint', await pg.evaluate(()=>{const f=[...document.querySelectorAll('#vRepFacts .v-rfact')].find(x=>x.textContent.includes('คงเหลือสุทธิ'));return !!f&&f.querySelector('.v-rfact-k').textContent==='คงเหลือสุทธิ'&&!!f.querySelector('.v-rfact-h');}));
ok('next arrow twice returns to this month', await pg.isDisabled('#vRepNext') && (await tx('.v-rtab >> nth=0')).includes('฿600'));

// บัญชี
await pg.click('#vRepAccBtn'); await pg.waitForTimeout(250);
ok('account sheet offers ทุกบัญชี + 2 accounts', (await pg.locator('.v-dlg-sheet .v-pick-row').count())===3);
await pg.click('.v-dlg-sheet .v-pick-row[data-value="a2"]'); await pg.waitForTimeout(200);
ok('filter เงินสด: expense 200 only', (await tx('.v-rtab >> nth=0')).includes('฿200') && (await tx('#vRepAccLabel')).trim()==='เงินสด');
await pg.click('#vRepAccBtn'); await pg.waitForTimeout(200); await pg.click('.v-dlg-sheet .v-pick-row[data-value=""]'); await pg.waitForTimeout(200);

// ปี / สัปดาห์
await pg.click('.v-rseg [data-mode="year"]'); await pg.waitForTimeout(200);
const yr=await tx('#vRepLabel');
ok('year mode: Buddhist year label ('+yr.trim()+')', /^25\d\d$/.test(yr.trim()));
await pg.click('.v-rseg [data-mode="week"]'); await pg.waitForTimeout(200);
ok('week mode: label is a date range and bars are weekly', /–/.test(await tx('#vRepLabel')) && (await tx('#vRepTrendTitle')).includes('สัปดาห์'));

// อื่นๆ: ทั้งหมด / กำหนดเอง
await pg.click('.v-rseg [data-mode="other"]'); await pg.waitForTimeout(250);
ok('"อื่นๆ" opens a sheet of ranges', (await pg.locator('.v-dlg-sheet .v-pick-row').count())===5);
await pg.click('.v-dlg-sheet .v-pick-row[data-value="all"]'); await pg.waitForTimeout(250);
ok('ทั้งหมด: expense 1,850, arrows hidden, no carry row', (await tx('.v-rtab >> nth=0')).includes('฿1,850') && !(await vis('#vRepPrev')) && !(await tx('#vRepFacts')).includes('ยกมา'));
await pg.click('.v-rseg [data-mode="other"]'); await pg.waitForTimeout(250);
await pg.click('.v-dlg-sheet .v-pick-row[data-value="custom"]'); await pg.waitForTimeout(250);
ok('custom: asks start date with the Thai calendar', (await tx('.v-date-sheet .v-dlg-title')).includes('เริ่ม'));
const lastMonthTitle=await pg.evaluate(()=>{const M=["มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน","กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"];const n=new Date();const d=new Date(n.getFullYear(),n.getMonth()-1,1);return M[d.getMonth()]+' '+(d.getFullYear()+543)});
const goLast=async()=>{ for(let i=0;i<3;i++){ const t=(await tx('.v-date-sheet .v-date-title')).trim(); if(t===lastMonthTitle) return; await pg.click('.v-date-sheet .v-date-nav >> nth=0'); await pg.waitForTimeout(80);} };
await goLast();
await pg.click('.v-date-sheet .v-date-day >> text="1"'); await pg.waitForTimeout(300);
ok('custom: then asks end date', (await tx('.v-date-sheet .v-dlg-title')).includes('ถึง'));
await goLast();
await pg.click('.v-date-sheet .v-date-day >> text="28"'); await pg.waitForTimeout(300);
ok('custom range = whole last month (จ่าย 1,000)', (await tx('.v-rtab >> nth=0')).includes('฿1,000') && /–/.test(await tx('#vRepLabel')));

// เปิดแอปใหม่จะเริ่มที่ค่าเริ่มต้น (เดือนนี้ + รายจ่าย) เสมอ
await pg.click('.v-rseg [data-mode="year"]'); await pg.waitForTimeout(150); await pg.click('.v-rtab[data-type="saving"]'); await pg.waitForTimeout(150);
await pg.reload(); await pg.waitForTimeout(900); await pg.click('.ux-bottom-item[data-page="analysis"]'); await pg.waitForTimeout(300);
ok('reload resets report to default month + expense', await pg.evaluate(()=>document.querySelector('.v-rseg [data-mode="month"]').classList.contains('is-on') && document.querySelector('.v-rtab[data-type="expense"]').classList.contains('is-on')));

// เทียบแบบกำหนดเอง (ของเดิม) ยังใช้ได้ในส่วนพับ
await pg.click('#vRepMore summary'); await pg.waitForTimeout(200);
ok('custom compare (old tool) is inside the folded section and works', await vis('#compareSection') && await vis('.v-fbtn[data-for="comparePreset"]'));

// เพิ่มรายการแล้วรายงานอัปเดตเอง
await pg.click('#vRepMore summary'); await pg.click('.v-rseg [data-mode="month"]'); await pg.click('.v-rtab[data-type="expense"]'); await pg.waitForTimeout(150);
await pg.evaluate(()=>{ entries.unshift({id:'z1',type:'expense',category:'คาเฟ่',amount:50,note:'',date:todayISO(),accountId:'a1'}); saveEntries(); render(); });
await pg.waitForTimeout(200);
ok('new entry updates the report immediately (650)', (await tx('.v-rtab >> nth=0')).includes('฿650'));

// สุขอนามัยคลาสและเครื่องหมาย (ครอบคลุมทั้ง #vReport และ #reportCatOverlay)
ok('no forbidden words in report or sheet class names', await pg.evaluate(()=>![...document.querySelectorAll('#vReport *, #reportCatOverlay *')].some(e=>/income|positive|primary|expense|negative/.test(e.className.baseVal!==undefined?e.className.baseVal:e.className))));
ok('no check/cross marks', !/[✓✔✗✕]/.test(await pg.evaluate(()=>(document.getElementById('vReport')?.innerText||'')+(document.getElementById('reportCatOverlay')?.innerText||''))));
ok('no native dialogs', native.n===0);

// ds71: รายการที่พิมพ์เองในหมวด "เงินคืนจากการยืม" (ไม่มี source) ก็ไม่นับเป็นรายรับ
{ const r=await pg.evaluate(()=>{
    const d='2026-10-08', before=computePeriodAnalysisForRange('2026-10-01','2026-10-31');
    entries.push({id:'t_hand',type:'income',category:'เงินคืนจากการยืม',amount:180,note:'ปัง',date:d,accountId:UNASSIGNED_ACCOUNT_ID});
    entries.push({id:'t_auto',type:'income',category:'เงินคืนจากการยืม',amount:250,note:'รับคืนเงินจาก ลี',date:d,accountId:UNASSIGNED_ACCOUNT_ID,source:'loan_repayment',loanId:'x',repaymentId:'y'});
    const after=computePeriodAnalysisForRange('2026-10-01','2026-10-31');
    entries=entries.filter(e=>!e.id.startsWith('t_'));
    return {dNon:after.nonLoanIncome-before.nonLoanIncome, dLoan:after.loanRepaymentIncome-before.loanRepaymentIncome, isFn:isLoanRepaymentIncome({type:'income',category:'เงินคืนจากการยืม'})};
  });
  ok('hand-typed "เงินคืนจากการยืม" is treated as a repayment, not new income', r.dNon===0 && Math.round(r.dLoan)===430 && r.isFn); }
// ds72: แถว "ได้คืนมา" ในแถบสรุปเมื่อมีเงินคืนในช่วงนั้น
{ await pg.evaluate(()=>{ entries.push({id:'t_back',type:'income',category:'เงินคืนจากการยืม',amount:180,note:'ปัง',date:todayISO(),accountId:UNASSIGNED_ACCOUNT_ID}); render(); });
  await pg.evaluate(()=>vaultetGo('analysis')); await pg.waitForTimeout(400);
  const txt=await pg.evaluate(()=>document.getElementById('vRepFacts').innerText);
  await pg.evaluate(()=>{ entries=entries.filter(e=>e.id!=='t_back'); render(); });
  ok('report summary shows "ได้คืนมา" when money was paid back', txt.includes('ได้คืนมา') && txt.includes('180')); }
ok('no js errors', errs.length===0); if(errs.length) console.log('- '+errs.join(' | ').slice(0,300));
await b.close(); srv.close();
})();
