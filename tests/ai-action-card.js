// ทดสอบคำตอบ AI แบบสตรีม: ใช้ fetch จำลอง (ไม่เรียก Gemini จริง ไม่มีค่าใช้จ่าย)
const { chromium } = require('playwright');
const http=require('http'),fs=require('fs'),path=require('path');const root=require('path').resolve(__dirname,'..');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'};
const srv=http.createServer((q,s)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';const f=path.join(root,p);fs.readFile(f,(e,d)=>{if(e){s.writeHead(404);s.end();return}s.writeHead(200,{'content-type':types[path.extname(f)]||'text/plain'});s.end(d)})});
(async()=>{await new Promise(r=>srv.listen(8196,r));
const b=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
const pg=await (await b.newContext({viewport:{width:380,height:820},serviceWorkers:'block'})).newPage();
const errs=[];pg.on('pageerror',e=>errs.push(e.message));pg.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED|Failed to load resource/.test(m.text()))errs.push(m.text())});
await pg.route(/accounts\.google\.com|fonts\./,r=>r.abort());
await pg.addInitScript(()=>{
  if(localStorage.getItem('__s'))return;localStorage.setItem('__s','1');
  localStorage.setItem('finance_tracker_ai_apikeys_v1',JSON.stringify(['KEY-TEST']));
  localStorage.setItem('finance_tracker_accounts_v1',JSON.stringify([{id:'a1',name:'กสิกร',openingBalance:20000}]));
  const real=window.fetch.bind(window);
  window.__mock={mode:'ok',calls:[],parts:[],delay:200,first:0,full:''};
  window.fetch=(url,opts)=>{
    const u=String(url);
    if(!/generativelanguage/.test(u)) return real(url,opts);
    const M=window.__mock; M.calls.push(u.replace(/key=[^&]*/,'key=K'));
    const isStream=/streamGenerateContent/.test(u);
    if(M.mode==='stream500' && isStream) return Promise.resolve(new Response('boom',{status:500}));
    if(isStream){
      const parts=M.parts, enc=new TextEncoder(); let i=0;
      const stream=new ReadableStream({start(c){
        const sig=opts&&opts.signal; let dead=false;
        const kill=()=>{ if(dead) return; dead=true; try{c.error(new DOMException('Aborted','AbortError'))}catch(e){} };
        if(sig) sig.addEventListener('abort',kill);
        const tick=()=>{ if(dead) return; if(i<parts.length){ const last=i===parts.length-1; const j={candidates:[{content:{parts:[{text:parts[i]}]},...(last?{finishReason:'STOP'}:{})}]}; c.enqueue(enc.encode('data: '+JSON.stringify(j)+'\r\n\r\n')); i++; setTimeout(tick,M.delay); } else { dead=true; c.close(); } };
        setTimeout(tick,M.first);
      }});
      return Promise.resolve(new Response(stream,{status:200,headers:{'content-type':'text/event-stream'}}));
    }
    return Promise.resolve(new Response(JSON.stringify({candidates:[{content:{parts:[{text:M.full}]},finishReason:'STOP'}]}),{status:200}));
  };
});
const T=require('./tlib.js');const native=T.watchNative(pg);
await pg.goto('http://localhost:8196/index.html');await pg.waitForTimeout(1000);
const ok=(n,c)=>console.log((c?'PASS ':'FAIL ')+n);
const lastModel=()=>pg.evaluate(()=>{const h=loadAIChatHistory();const m=[...h].reverse().find(x=>x.role==='model');return m?m.text:null});
const send=async t=>{ await pg.fill('#aiChatInput',t); await pg.click('#aiChatSendBtn'); };
await pg.evaluate(()=>vaultetGo('chat')); await pg.waitForTimeout(400);


await pg.evaluate(()=>{
  entries.push({id:'e1',type:'expense',category:'ค่ากิน',amount:40,date:'2026-10-15',note:'',accountId:'a1'});
  entries.push({id:'e2',type:'expense',category:'ค่าเดินทาง',amount:100,date:'2026-10-14',note:'',accountId:'a1'});
  const mk=(typeof curMonthKey==='function')?curMonthKey():'2026-10';
  const h=loadAIChatHistory(); h.push({role:'user',text:'x'});
  h.push({role:'model',text:'ได้ครับ',actions:[
    {type:'delete_entry',id:'e1',status:'pending'},
    {type:'edit_entry',id:'e2',changes:{amount:120},status:'pending'},
    {type:'add_entry',entryType:'expense',category:'ค่ากิน',amount:55,date:'2026-10-16',status:'pending'},
    {type:'set_budget',month:'2026-10',categories:['ค่ากิน'],name:'ค่ากิน',amount:3000,status:'pending'},
    {type:'delete_budget',month:'2026-10',categories:['ค่ากิน'],name:'ค่ากิน',status:'pending'}]});
  saveAIChatHistoryForChat(loadAllChats().activeId,h); renderAiChatBubbles();
});
const txt=()=>pg.evaluate(()=>document.querySelector('.v-act-list').innerText);
const c0=await txt();
ok('ไม่มีหัวข้อเก่า',!/สิ่งที่ AI เสนอให้ปรับ/.test(c0));
ok('แสดงชื่อรายการ+วันที่แบบสั้น',/ลบรายการ/.test(c0)&&/ค่ากิน ฿40 · 15 ต\.ค\./.test(c0));
ok('ไม่มีติ๊ก',!/[✓✔✗✕]/.test(c0));
ok('ปุ่มลบสีแดง+ยกเลิก+เสนอแก้',await pg.evaluate(()=>{const c=document.querySelector('.v-act-card');return !!c.querySelector('.v-act-btn.danger')&&c.querySelector('.v-act-btn.danger').textContent==='ลบ'&&/ยกเลิก/.test(c.innerText)&&/เสนอแก้/.test(c.innerText)}));
ok('ปุ่มเพิ่มเป็นยืนยัน',await pg.evaluate(()=>document.querySelectorAll('.v-act-card')[2].querySelector('.v-act-btn.primary').textContent==='ยืนยัน'));
const click=(i,op)=>pg.evaluate(([i,op])=>document.querySelectorAll('.v-act-card')[i].querySelector('[data-aiact="'+op+'"]').click(),[i,op]);
// ลบ
await click(0,'ok'); await pg.waitForTimeout(200);
ok('ลบรายการจริง',await pg.evaluate(()=>!entries.some(e=>e.id==='e1')));
ok('สถานะ ลบแล้ว (ตัวอักษรล้วน)',await pg.evaluate(()=>{const t=document.querySelectorAll('.v-act-card')[0].innerText;return /ลบแล้ว/.test(t)&&!/[✓✔✗]/.test(t)}));
await click(0,'undo'); await pg.waitForTimeout(200);
ok('ย้อนกลับคืนรายการ',await pg.evaluate(()=>entries.some(e=>e.id==='e1')));
// แก้
await click(1,'ok'); await pg.waitForTimeout(200);
ok('แก้ยอดจริง',await pg.evaluate(()=>entries.find(e=>e.id==='e2').amount===120));
// เพิ่ม
const n0=await pg.evaluate(()=>entries.length);
await click(2,'ok'); await pg.waitForTimeout(200);
ok('เพิ่มรายการจริง+สถานะ เพิ่มแล้ว',await pg.evaluate(n=>entries.length===n+1&&/เพิ่มแล้ว/.test(document.querySelectorAll('.v-act-card')[2].innerText),n0));
// ตั้งงบ / ลบงบ
await click(3,'ok'); await pg.waitForTimeout(200);
ok('ตั้งงบจริง',await pg.evaluate(()=>budgets.some(b=>b.amount===3000)));
await click(4,'ok'); await pg.waitForTimeout(200);
ok('ลบงบจริง',await pg.evaluate(()=>!budgets.some(b=>b.enabled!==false&&b.amount===3000)));
// ยกเลิก / เสนอแก้
await pg.evaluate(()=>{const h=loadAIChatHistory();h.push({role:'model',text:'อีกอัน',actions:[{type:'delete_entry',id:'e2',status:'pending'},{type:'delete_entry',id:'e2',status:'pending'}]});saveAIChatHistoryForChat(loadAllChats().activeId,h);renderAiChatBubbles();});
const cards=await pg.evaluate(()=>document.querySelectorAll('.v-act-card').length);
await click(cards-2,'no'); await pg.waitForTimeout(150);
ok('ยกเลิกไม่ลบ+แสดง ยกเลิกแล้ว',await pg.evaluate(n=>entries.some(e=>e.id==='e2')&&/ยกเลิกแล้ว/.test(document.querySelectorAll('.v-act-card')[n-2].innerText),cards));
await click(cards-1,'rev'); await pg.waitForTimeout(150);
ok('เสนอแก้เติมช่องพิมพ์',await pg.evaluate(()=>/ขอปรับข้อเสนอนี้/.test(document.getElementById('aiChatInput').value)));
// ds111: saving entry + transfer between 2 accounts (confirm + undo) + reject same-account transfer
const ds111 = await pg.evaluate(() => {
  accounts.push({ id: 'a2', name: 'เงินสด', initialBalance: 1000 });
  saveAccounts();
  const badSame = sanitizeAiAction({ type: 'transfer', fromAccount: 'กสิกร', toAccount: 'กสิกร', amount: 500, date: todayISO() });
  const badUnknown = sanitizeAiAction({ type: 'transfer', fromAccount: 'กสิกร', toAccount: 'ไม่มีจริง', amount: 500, date: todayISO() });
  const savCat = (CATS_BY_TYPE.saving && CATS_BY_TYPE.saving[0]) || 'เงินออม';
  const savAct = sanitizeAiAction({ type: 'add_entry', entryType: 'saving', category: savCat, amount: 1500, date: todayISO(), note: 'ออมทดสอบ' });
  const trAct = sanitizeAiAction({ type: 'transfer', fromAccount: 'กสิกร', toAccount: 'เงินสด', amount: 600, date: todayISO(), note: 'กดเงิน' });
  const balBefore1 = computeAccountBalance('a1'), balBefore2 = computeAccountBalance('a2');
  const h = loadAIChatHistory();
  h.push({ role: 'model', text: 'เสนอให้ครับ', actions: [savAct, trAct] });
  saveAIChatHistoryForChat(loadAllChats().activeId, h);
  renderAiChatBubbles();
  return { badSame, badUnknown, savTitle: aiActionParts(savAct).title, trTitle: aiActionParts(trAct).title, balBefore1, balBefore2, nCards: document.querySelectorAll('.v-act-card').length };
});
ok('ds111: invalid transfers rejected by sanitizeAiAction', ds111.badSame === null && ds111.badUnknown === null);
ok('ds111: saving & transfer card titles rendered cleanly', ds111.savTitle === 'เพิ่มเงินออม' && ds111.trTitle === 'โอนเงินข้ามบัญชี');
const savIdx = ds111.nCards - 2, trIdx = ds111.nCards - 1;
await click(savIdx, 'ok'); await pg.waitForTimeout(150);
ok('ds111: saving action commits saving entry', await pg.evaluate(() => entries.some(e => e.type === 'saving' && e.amount === 1500)));
await click(savIdx, 'undo'); await pg.waitForTimeout(150);
ok('ds111: saving action undo removes entry', await pg.evaluate(() => !entries.some(e => e.type === 'saving' && e.amount === 1500)));
await click(trIdx, 'ok'); await pg.waitForTimeout(150);
const afterTr = await pg.evaluate(() => ({ b1: computeAccountBalance('a1'), b2: computeAccountBalance('a2') }));
ok('ds111: transfer updates both account balances', afterTr.b1 === ds111.balBefore1 - 600 && afterTr.b2 === ds111.balBefore2 + 600);
await click(trIdx, 'undo'); await pg.waitForTimeout(150);
const afterUndo = await pg.evaluate(() => ({ b1: computeAccountBalance('a1'), b2: computeAccountBalance('a2') }));
ok('ds111: transfer undo restores both account balances', afterUndo.b1 === ds111.balBefore1 && afterUndo.b2 === ds111.balBefore2);
// ds128: saving entry linked to a specific Savings Goal (reject unknown, confirm + undo)
const ds128 = await pg.evaluate(() => {
  localStorage.setItem('vaultet_goals_v1', JSON.stringify([{ id: 'g_nb', name: 'โน้ตบุ๊ก', target: 30000, saved: 5000, deadline: '' }]));
  const badGoal = sanitizeAiAction({ type: 'add_entry', entryType: 'saving', category: 'เงินออม', goal: 'ไม่มีจริง', amount: 1000, date: todayISO() });
  const goodGoal = sanitizeAiAction({ type: 'add_entry', entryType: 'saving', category: 'เงินออม', goal: 'โน้ตบุ๊ก', amount: 2500, date: todayISO() });
  const h = loadAIChatHistory();
  h.push({ role: 'model', text: 'เสนอเติมเป้าหมายให้ครับ', actions: [goodGoal] });
  saveAIChatHistoryForChat(loadAllChats().activeId, h);
  renderAiChatBubbles();
  const cards = document.querySelectorAll('.v-act-card');
  const cardText = cards[cards.length - 1] ? cards[cards.length - 1].innerText : '';
  return { badGoal, goodGoal, cardText, nCards: cards.length, goalCat: GOAL_CAT };
});
ok('ds128: unknown goal rejected by sanitizeAiAction', ds128.badGoal === null);
ok('ds128: valid goal matched with goalId, goalName, and GOAL_CAT', !!(ds128.goodGoal && ds128.goodGoal.goalId === 'g_nb' && ds128.goodGoal.goalName === 'โน้ตบุ๊ก' && ds128.goodGoal.category === ds128.goalCat));
ok('ds128: goal saving card renders goal name without checkmarks', /เป้าหมาย "โน้ตบุ๊ก"/.test(ds128.cardText) && !/[✓✔✗✕]/.test(ds128.cardText));
const gIdx = ds128.nCards - 1;
await click(gIdx, 'ok'); await pg.waitForTimeout(150);
const afterGoal = await pg.evaluate(() => ({
  hasEntry: entries.some(e => e.type === 'saving' && e.goalId === 'g_nb' && e.category === GOAL_CAT && e.amount === 2500),
  saved: goalSaved(readGoals()[0])
}));
ok('ds128: goal saving action commits entry and updates goalSaved to 7500', afterGoal.hasEntry && afterGoal.saved === 7500);
await click(gIdx, 'undo'); await pg.waitForTimeout(150);
const afterGoalUndo = await pg.evaluate(() => ({
  hasEntry: entries.some(e => e.type === 'saving' && e.goalId === 'g_nb' && e.amount === 2500),
  saved: goalSaved(readGoals()[0])
}));
ok('ds128: goal saving undo removes entry and restores goalSaved to 5000', !afterGoalUndo.hasEntry && afterGoalUndo.saved === 5000);
// ds131: action proposal cap raised from 6 to 12
const capRes = await pg.evaluate(() => {
  const cat = (CATS_BY_TYPE.expense && CATS_BY_TYPE.expense[0]) || 'กิน';
  const lines = Array.from({ length: 14 }, (_, i) => '@@ACTION@@ ' + JSON.stringify({ type: 'add_entry', entryType: 'expense', category: cat, amount: i + 1, date: '2026-10-16', note: 'cap' + (i + 1) }));
  processAiReplyForMemory('จัดงบให้ครับ\n' + lines.join('\n'), []);
  return takePendingActions().length;
});
ok('ds131: processAiReplyForMemory keeps up to 12 distinct action proposals (got ' + capRes + ')', capRes === 12);
// ds132: indented/bulleted @@ACTION@@ parsing + aiStreamDisplayText + group-name & singular category fallbacks
const ds132 = await pg.evaluate(() => {
  const exp = CATS_BY_TYPE.expense || [];
  const c1 = exp[0] || 'กิน', c2 = exp[1] || c1;
  const raw = 'สรุปให้ครับ\n  - @@ACTION@@ ' + JSON.stringify({ type: 'add_entry', entryType: 'expense', category: c1, amount: 77, date: '2026-10-16', note: 'bulleted' });
  const hidden = aiStreamDisplayText(raw);
  const cleaned = processAiReplyForMemory(raw, []);
  const acts = takePendingActions();
  budgets.push({ id: 'b_grp_test', kind: 'expense', name: 'กลุ่มทดสอบ', category: 'กลุ่มทดสอบ', categories: [c1, c2], amount: 2500, period: 'monthly', month: '2026-11', enabled: true });
  saveBudgets();
  const byGroup = sanitizeAiAction({ type: 'set_budget', month: '2026-12', categories: ['กลุ่มทดสอบ'], amount: 3000 });
  const bySingular = sanitizeAiAction({ type: 'set_budget', month: '2026-12', category: c1, amount: 1200 });
  const badCat = sanitizeAiAction({ type: 'set_budget', month: '2026-12', categories: ['ไม่มีจริง'], amount: 500 });
  return {
    c1, c2,
    hiddenClean: hidden === 'สรุปให้ครับ',
    cleanedOk: !cleaned.includes('@@ACTION@@') && cleaned.includes('สรุปให้ครับ'),
    parsedCount: acts.length,
    parsedAmt: acts[0] && acts[0].amount,
    byGroupCats: byGroup && byGroup.categories,
    bySingularCats: bySingular && bySingular.categories,
    badCat
  };
});
ok('ds132: indented/bulleted @@ACTION@@ parsed and stripped during streaming', ds132.hiddenClean && ds132.cleanedOk && ds132.parsedCount === 1 && ds132.parsedAmt === 77);
ok('ds132: set_budget expands known group name and singular category while rejecting unknown', Array.isArray(ds132.byGroupCats) && ds132.byGroupCats.includes(ds132.c1) && ds132.byGroupCats.includes(ds132.c2) && Array.isArray(ds132.bySingularCats) && ds132.bySingularCats[0] === ds132.c1 && ds132.badCat === null);
// ds133: clicking action card buttons (cancel/confirm/undo) preserves #aiAnalystBody scroll position
const sc0 = await pg.evaluate(() => {
  const cat = (CATS_BY_TYPE.expense && CATS_BY_TYPE.expense[0]) || 'กิน';
  const acts = Array.from({ length: 8 }, (_, i) => ({ type: 'set_budget', kind: 'expense', month: '2027-01', name: 'งบ' + (i + 1), categories: [cat], amount: 1000 + i * 100, status: 'pending' }));
  const h = loadAIChatHistory();
  h.push({ role: 'model', text: 'แผนเดือนหน้า', actions: acts });
  saveAIChatHistoryForChat(loadAllChats().activeId, h);
  renderAiChatBubbles();
  const body = document.getElementById('aiAnalystBody');
  const startIdx = document.querySelectorAll('.v-act-card').length - 8;
  body.scrollTop = 120;
  return { startIdx, overflow: body.scrollHeight - body.clientHeight, top: body.scrollTop };
});
ok('ds133: chat overflows enough to test scroll preservation', sc0.overflow > 300 && sc0.top === 120);
await click(sc0.startIdx, 'no'); await pg.waitForTimeout(150);
const scNo = await pg.evaluate(() => { const b = document.getElementById('aiAnalystBody'); return { top: b.scrollTop, max: Math.max(0, b.scrollHeight - b.clientHeight) }; });
ok('ds133: cancel preserves scroll position (got ' + Math.round(scNo.top) + '/' + Math.round(scNo.max) + ')', Math.abs(scNo.top - 120) <= 40 && scNo.max - scNo.top > 120);
await click(sc0.startIdx + 1, 'ok'); await pg.waitForTimeout(150);
const scOk = await pg.evaluate(() => { const b = document.getElementById('aiAnalystBody'); return { top: b.scrollTop, max: Math.max(0, b.scrollHeight - b.clientHeight) }; });
ok('ds133: confirm preserves scroll position (got ' + Math.round(scOk.top) + '/' + Math.round(scOk.max) + ')', Math.abs(scOk.top - 120) <= 40 && scOk.max - scOk.top > 120);
await click(sc0.startIdx + 1, 'undo'); await pg.waitForTimeout(150);
const scUndo = await pg.evaluate(() => { const b = document.getElementById('aiAnalystBody'); return { top: b.scrollTop, max: Math.max(0, b.scrollHeight - b.clientHeight) }; });
ok('ds133: undo preserves scroll position (got ' + Math.round(scUndo.top) + '/' + Math.round(scUndo.max) + ')', Math.abs(scUndo.top - 120) <= 40 && scUndo.max - scUndo.top > 120);
const scDefault = await pg.evaluate(() => { renderAiChatBubbles(); const b = document.getElementById('aiAnalystBody'); return b.scrollHeight - b.scrollTop - b.clientHeight; });
ok('ds133: default renderAiChatBubbles() still scrolls to bottom (gap ' + Math.round(scDefault) + ')', scDefault <= 5);
ok('toast ไม่มีติ๊ก',native.msgs.every(m=>!/[✓✔]/.test(m)));
ok('ไม่มี error',errs.length===0);
await b.close();srv.close();
})();
