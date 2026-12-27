const { chromium } = require('playwright');
const http=require('http'),fs=require('fs'),path=require('path');const root=require('path').resolve(__dirname,'..');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'};
const srv=http.createServer((q,s)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';const f=path.join(root,p);fs.readFile(f,(e,d)=>{if(e){s.writeHead(404);s.end();return}s.writeHead(200,{'content-type':types[path.extname(f)]||'text/plain'});s.end(d)})});
(async()=>{await new Promise(r=>srv.listen(8140,r));
const b=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
const pg=await (await b.newContext({viewport:{width:380,height:820},serviceWorkers:'block'})).newPage();
const errs=[];pg.on('pageerror',e=>errs.push(e.message));
const T=require('./tlib.js');const native=T.watchNative(pg);
await pg.route(/accounts\.google\.com|fonts\./,r=>r.abort());
await pg.addInitScript(()=>{if(localStorage.getItem('__s'))return;localStorage.setItem('__s','1');const now=new Date().toISOString();const d=new Date().toISOString().slice(0,10);
 localStorage.setItem('finance_tracker_accounts_v1',JSON.stringify([{id:'a1',name:'กสิกร',initialBalance:1000},{id:'a2',name:'เงินสด',initialBalance:0}]));
 localStorage.setItem('finance_tracker_reserved_v1',JSON.stringify([{id:'r1',name:'ค่าหอ',amount:3000,dueDate:'',createdAt:now}]));
 localStorage.setItem('finance_tracker_loans_v1',JSON.stringify([{id:'l1',person:'เพื่อน A',amount:500,date:d,repayments:[],accountId:'a1'}]));});
await pg.goto('http://localhost:8140/index.html#plan');  // ทางลัดอยู่แท็บ "เงินของฉัน" ตั้งแต่ ds47
await pg.waitForTimeout(1000);
const ok=(n,c)=>console.log((c?'PASS ':'FAIL ')+n);
const get=k=>pg.evaluate(k=>JSON.parse(localStorage.getItem(k)),k);
const closeAll=()=>pg.evaluate(()=>document.querySelectorAll('.open').forEach(e=>e.classList.remove('open')));
// accounts: rename, delete
await pg.click('#vMoneyAccounts [data-act="accounts"]'); await pg.waitForTimeout(300);
ok('accounts: edit+delete icons rendered as svg', (await pg.locator('#accountsManageList .rename-acc-btn svg').count())===2 && (await pg.locator('#accountsManageList .delete-acc-btn svg').count())===2);
const accBtnStyle = await pg.evaluate(()=>{
  const ed = getComputedStyle(document.querySelector('#accountsManageList .rename-acc-btn'));
  const dl = getComputedStyle(document.querySelector('#accountsManageList .delete-acc-btn'));
  const closes = [...document.querySelectorAll('.close-btn')];
  const rawX = closes.filter(b => b.textContent.includes('✕')).length;
  const closeIds = ['closeAccountsBtn','closeReservedBtn','closeLoansBtn'];
  const allSvg = closeIds.every(id => !!document.querySelector('#'+id+' svg'));
  return { edRad: ed.borderRadius, edBw: ed.borderTopWidth, dlCol: dl.color, dlBw: dl.borderTopWidth, rawX, allSvg };
});
ok('ds109: account icon buttons are Style A bordered', accBtnStyle.edRad==='10px' && parseFloat(accBtnStyle.edBw)>=1 && parseFloat(accBtnStyle.dlBw)>=1 && accBtnStyle.dlCol!=='' && accBtnStyle.dlCol!=='rgb(245, 245, 245)');
ok('ds109: close buttons use SVG with no raw ✕', accBtnStyle.allSvg && accBtnStyle.rawX===0);
await pg.click('.rename-acc-btn >> nth=0'); await T.dlgOK(pg,{name:'กสิกรไทย'}); await pg.waitForTimeout(200);
ok('accounts: rename works', (await get('finance_tracker_accounts_v1'))[0].name==='กสิกรไทย');
await pg.click('.delete-acc-btn >> nth=1'); await T.dlgOK(pg); await pg.waitForTimeout(200);
ok('accounts: delete works', (await get('finance_tracker_accounts_v1')).length===1);
await closeAll();
// reserved
await pg.click('#vMoneyReservedRow'); await pg.waitForTimeout(300);
const resPill = await pg.evaluate(()=>{
  const s = getComputedStyle(document.querySelector('.pay-reserved-btn'));
  return { rad: parseFloat(s.borderRadius), bw: parseFloat(s.borderTopWidth), bg: s.backgroundColor };
});
ok('ds109: pay-reserved-btn is emerald bordered pill', resPill.rad>=99 && resPill.bw>=1 && /rgba?\(29,\s*185,\s*84/.test(resPill.bg));
await pg.click('.edit-reserved-btn'); await T.dlgOK(pg,{name:'ค่าเน็ต',amt:'800'}); await pg.waitForTimeout(200);
const r=await get('finance_tracker_reserved_v1'); ok('reserved: edit works', r[0].name==='ค่าเน็ต'&&r[0].amount===800);
// reserved: จ่ายแล้ว -> สร้างรายจ่ายจริง + เอาเงินกันไว้ออก
const entBefore=((await get('finance_tracker_entries_v1'))||[]).length;
await pg.click('.pay-reserved-btn'); await T.dlgOK(pg,{amt:'750',acc:'a1'}); await pg.waitForTimeout(300);
const entAfter=(await get('finance_tracker_entries_v1'))||[];
ok('reserved: จ่ายแล้ว creates expense with paid amount', entAfter.length===entBefore+1 && entAfter[0].type==='expense' && entAfter[0].amount===750 && entAfter[0].accountId==='a1');
ok('reserved: จ่ายแล้ว removes the reserved item', (await get('finance_tracker_reserved_v1')).length===0);
await pg.evaluate(()=>{const k='finance_tracker_reserved_v1';localStorage.setItem(k,JSON.stringify([{id:'r9',name:'ค่าหอ',amount:3000,dueDate:''}]));});
await pg.reload(); await pg.waitForTimeout(800);
await pg.click('#vMoneyReservedRow'); await pg.waitForTimeout(300);
await pg.click('.delete-reserved-btn'); await T.dlgOK(pg); await pg.waitForTimeout(200);
ok('reserved: delete works', (await get('finance_tracker_reserved_v1')).length===0);
await closeAll();
// loans
await pg.click('#vMoneyLoanTile'); await pg.waitForTimeout(300);
ok('loans: รับคืน button is text, edit/delete are icons', (await pg.textContent('.repay-loan-btn')).includes('รับคืน') && (await pg.locator('.edit-loan-btn svg').count())===1);
const loanPill = await pg.evaluate(()=>{
  const s = getComputedStyle(document.querySelector('.repay-loan-btn'));
  return { rad: parseFloat(s.borderRadius), bw: parseFloat(s.borderTopWidth), bg: s.backgroundColor };
});
ok('ds109: repay-loan-btn is emerald bordered pill', loanPill.rad>=99 && loanPill.bw>=1 && /rgba?\(29,\s*185,\s*84/.test(loanPill.bg));
await pg.click('.repay-loan-btn'); await T.dlgOK(pg,{amt:'200'}); await pg.waitForTimeout(300);
const l=await get('finance_tracker_loans_v1'); ok('loans: repayment recorded', (l[0].repayments||[]).length===1 && l[0].repayments[0].amount===200);
await pg.click('.delete-loan-btn'); await T.dlgOK(pg); await pg.waitForTimeout(200);
ok('loans: delete works', (await get('finance_tracker_loans_v1')).length===0);

// ds137: modern card layout, summary totals, Thai dates, and hygiene checks
await pg.evaluate(()=>{
  const t = todayISO();
  entries = [];
  accounts = [{id:'a1',name:'กสิกร',initialBalance:10000},{id:'a2',name:'เงินสด',initialBalance:500}];
  reservedItems = [{id:'r1',name:'ค่าหอ',amount:3000,dueDate:addDaysISO(t,5)}];
  loans = [{id:'l1',person:'เพื่อน A',amount:500,date:t,dueDate:addDaysISO(t,-2),repayments:[{id:'rep1',amount:200,date:'2026-10-10',accountId:'a1'}],accountId:'a1'}];
  renderAccountsManageList(); renderReservedManageList(); renderLoansManageList();
});
const ds137 = await pg.evaluate(()=>{
  const bad = sel => [...document.querySelectorAll(sel)].some(el=>{
    const c = typeof el.className === 'string' ? el.className : (el.className?.baseVal || '');
    return /primary|income|positive|expense|negative/.test(c);
  });
  const accTxt = document.getElementById('accountsOverlay')?.innerText || '';
  const resTxt = document.getElementById('reservedOverlay')?.innerText || '';
  const loanTxt = document.getElementById('loansOverlay')?.innerText || '';
  return {
    accTot: document.getElementById('accountsTotalNum')?.textContent.trim(),
    accCards: document.querySelectorAll('#accountsManageList .v-rec-card').length,
    resTot: document.getElementById('reservedTotalNum')?.textContent.trim(),
    resCards: document.querySelectorAll('#reservedManageList .v-rec-card').length,
    resHasIso: /\b\d{4}-\d{2}-\d{2}\b/.test(document.getElementById('reservedManageList')?.innerText || ''),
    loanTot: document.getElementById('loansTotalNum')?.textContent.trim(),
    loanCards: document.querySelectorAll('#loansManageList .v-rec-card').length,
    loanRepHasIso: /\b\d{4}-\d{2}-\d{2}\b/.test(document.getElementById('loansManageList')?.innerHTML || ''),
    loanRepTxt: document.querySelector('#loansManageList .v-loan-rep .mono')?.textContent.trim() || '',
    badCls: bad('#accountsOverlay .v-rec-card, #accountsOverlay .v-rec-card *, #reservedOverlay .v-rec-card, #reservedOverlay .v-rec-card *, #loansOverlay .v-rec-card, #loansOverlay .v-rec-card *'),
    hasMark: /[✓✔✗✕]/.test(accTxt + resTxt + loanTxt)
  };
});
ok('ds137: accounts, reserved, and loans show summary totals and modern cards ('+JSON.stringify({accTot:ds137.accTot,resTot:ds137.resTot,loanTot:ds137.loanTot})+')', ds137.accCards===2 && ds137.accTot==='฿10,000' && ds137.resCards===1 && ds137.resTot==='฿3,000' && ds137.loanCards===1 && ds137.loanTot==='฿300');
ok('ds137: reserved due date and loan repayment history use Thai dates (no raw ISO)', !ds137.resHasIso && ds137.loanRepTxt.includes('ต.ค.'));
ok('ds137: money sheets have no forbidden class names or check/cross marks', !ds137.badCls && !ds137.hasMark);

ok('no native browser dialogs ('+native.msgs.join(' | ')+')', native.n===0);
console.log(errs.join('\n')||'no js errors');
await b.close();srv.close()})();
