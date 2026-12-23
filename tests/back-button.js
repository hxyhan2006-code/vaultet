const { chromium } = require('playwright');
const http=require('http'),fs=require('fs'),path=require('path');const root=require('path').resolve(__dirname,'..');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'};
const srv=http.createServer((q,s)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';const f=path.join(root,p);fs.readFile(f,(e,d)=>{if(e){s.writeHead(404);s.end();return}s.writeHead(200,{'content-type':types[path.extname(f)]||'text/plain'});s.end(d)})});
const T=require('./tlib.js');
const ok=(n,c)=>console.log((c?'PASS ':'FAIL ')+n);
(async()=>{await new Promise(r=>srv.listen(8161,r));
const b=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
const pg=await (await b.newContext({viewport:{width:380,height:820},serviceWorkers:'block'})).newPage();
const errs=[];pg.on('pageerror',e=>errs.push(e.message));pg.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED/.test(m.text()))errs.push(m.text())});
const native=T.watchNative(pg);
await pg.route(/accounts\.google\.com|fonts\./,r=>r.abort());
await pg.addInitScript(()=>{try{localStorage.getItem('__s');}catch(e){return;} if(localStorage.getItem('__s'))return;localStorage.setItem('__s','1');const d=new Date().toISOString().slice(0,10);
 localStorage.setItem('finance_tracker_accounts_v1',JSON.stringify([{id:'a1',name:'x',initialBalance:5000}]));
 localStorage.setItem('finance_tracker_entries_v1',JSON.stringify([{id:'e1',type:'expense',category:'กิน',amount:60,note:'',date:d,accountId:'a1'}]));});
await pg.goto('about:blank');
await pg.goto('http://localhost:8161/index.html');await pg.waitForTimeout(1000);
const back=async(wait=380)=>{await pg.goBack({waitUntil:'commit'}).catch(()=>pg.evaluate(()=>history.back()));await pg.waitForTimeout(wait);};
const q=(f)=>pg.evaluate(f);

// 1) ฟอร์มเพิ่มรายการ 2 ขั้นตอน (แตะจริงเพื่อผ่าน Chrome history intervention)
await pg.click('#uxAddBtn'); await pg.waitForTimeout(350);
ok('form open on step 1 with keypad visible', await q(()=>document.getElementById('overlay').classList.contains('open') && vaultetFormStep()===1) && await pg.isVisible('#vKeypad'));
await pg.click('.v-key[data-k="5"]'); await pg.click('.v-key[data-k="0"]'); await pg.click('#vStepNextBtn'); await pg.waitForTimeout(380);
ok('step 2 open, back button visible and keypad hidden', await q(()=>vaultetFormStep()===2) && await pg.isVisible('#vStepBackBtn') && !(await pg.isVisible('#vKeypad')));
await back();
ok('back #1: returns to step 1, form stays open', await q(()=>document.getElementById('overlay').classList.contains('open') && vaultetFormStep()===1) && await pg.isVisible('#vKeypad') && !(await pg.isVisible('#vStepBackBtn')));
ok('still inside the app', pg.url().includes('localhost:8161'));
await back(); await pg.waitForTimeout(450);
ok('back #2: form closes and settles at home', !(await q(()=>document.getElementById('overlay').classList.contains('open'))) && await q(()=>document.body.classList.contains('ux-home-active')));
ok('still inside the app after closing the form', pg.url().includes('localhost:8161'));

// 2) รอบที่ 2 หลังย้อนครั้งแรกแล้ว (จับบั๊ก Chrome Android เด้งออกแอป): รายงาน -> แผ่นหมวด -> ย้อนทีละชั้น
await pg.click('.ux-bottom-item[data-page="analysis"]'); await pg.waitForTimeout(380);
await pg.click('#vRepCats .v-rcat-btn >> nth=0'); await pg.waitForTimeout(380);
ok('report category sheet opened', await q(()=>!!document.getElementById('reportCatOverlay')?.classList.contains('open')));
await back();
ok('back closes report sheet and stays on analysis tab', await q(()=>!document.getElementById('reportCatOverlay')?.classList.contains('open') && document.body.classList.contains('ux-analysis-active') || !document.getElementById('reportCatOverlay')?.classList.contains('open') && document.getElementById('ux-analysis')?.classList.contains('active')));
await back(); await pg.waitForTimeout(450);
ok('back from analysis tab returns to home (stays in app)', pg.url().includes('localhost:8161') && await q(()=>document.body.classList.contains('ux-home-active')));

// 3) สแตกหน้าย่อย: home -> game -> more -> ย้อนกลับมา game -> ย้อนกลับมา home
await pg.click('#uxAvatarBtn'); await pg.waitForTimeout(380);
ok('game subpage opened from avatar', await q(()=>document.getElementById('ux-game').classList.contains('active')));
await pg.click('#gameSettingsBtn'); await pg.waitForTimeout(380);
ok('settings subpage opened from game', await q(()=>document.body.classList.contains('ux-more-active')));
await back();
ok('back from settings returns to game subpage (not home)', await q(()=>document.getElementById('ux-game').classList.contains('active')));
await back(); await pg.waitForTimeout(450);
ok('back from game returns to home', await q(()=>document.body.classList.contains('ux-home-active')));

// 4) เมนู AI + แผงที่เคยหลุด (aiAdvisorSettingsPanel & weeklyAuditOverlay)
await pg.click('.ux-bottom-item[data-page="chat"]'); await pg.waitForTimeout(380);
await pg.click('#uxChatMenuBtn'); await pg.waitForTimeout(380);
await pg.click('#aiMenu .v-aimenu-row >> nth=2'); await pg.waitForTimeout(450);
ok('AI instruction panel opened from menu', await q(()=>!!document.getElementById('aiAdvisorSettingsPanel')?.classList.contains('is-open')));
await back(480);
ok('back closes AI instruction panel and returns to AI menu', await q(()=>!document.getElementById('aiAdvisorSettingsPanel')?.classList.contains('is-open') && document.getElementById('aiMenuBack')?.classList.contains('is-open')));
await pg.click('#aiMenu .v-aimenu-row >> nth=3'); await pg.waitForTimeout(450);
ok('weekly audit opened from menu', await q(()=>!!document.getElementById('weeklyAuditOverlay')?.classList.contains('open')));
await back(480);
ok('back closes weekly audit and returns to AI menu', await q(()=>!document.getElementById('weeklyAuditOverlay')?.classList.contains('open') && document.getElementById('aiMenuBack')?.classList.contains('is-open')));
await back();
ok('back closes AI menu and stays on chat tab', await q(()=>!document.getElementById('aiMenuBack')?.classList.contains('is-open') && document.body.classList.contains('ux-chat-active')));
await back(); await pg.waitForTimeout(450);
ok('back from chat tab returns to home', await q(()=>document.body.classList.contains('ux-home-active')));

// 5) ศูนย์แจ้งเตือน 2 ชั้น: ตั้งค่า -> ลิสต์ -> ปิด
await pg.click('#uxBellBtn'); await pg.waitForTimeout(350);
await pg.click('#notificationSettingsGear'); await pg.waitForTimeout(350);
ok('notification settings panel opened', await q(()=>document.getElementById('notificationOverlay').classList.contains('open') && !document.getElementById('notificationSettingsPanel').hidden));
await back();
ok('back #1 returns to notification list (overlay stays open)', await q(()=>document.getElementById('notificationOverlay').classList.contains('open') && document.getElementById('notificationSettingsPanel').hidden));
await back(); await pg.waitForTimeout(450);
ok('back #2 closes notification overlay', await q(()=>!document.getElementById('notificationOverlay').classList.contains('open')));

// 6) แก้ไขรายการเดิม (เปิดตรงหน้า 2): ปัดย้อน 1 ครั้งปิดฟอร์มทันที
await pg.click('#vRecentList .v-tx >> nth=0'); await pg.waitForTimeout(350);
ok('edit form opened directly on step 2', await q(()=>document.getElementById('overlay').classList.contains('open') && vaultetFormStep()===2));
await back(); await pg.waitForTimeout(450);
ok('back #1 closes edit form immediately without detouring to step 1', await q(()=>!document.getElementById('overlay').classList.contains('open')));

// 7) กล่องข้อความของแอป + ความนุ่มของแผ่นล่าง
const asked=pg.evaluate(()=>vaultetConfirm('ทดสอบ?').then(v=>{window.__ans=v;return v;}));
await pg.waitForTimeout(300);
ok('dialog is open', (await pg.locator('.v-dlg-back').count())===1);
await pg.evaluate(()=>vaultetBackStep()); await pg.waitForTimeout(350);
ok('back closes the dialog as "cancel"', (await pg.locator('.v-dlg-back').count())===0 && (await q(()=>window.__ans))===false);
{ const pr=pg.evaluate(()=>vaultetConfirm('นุ่มไหม?')); await pg.waitForTimeout(300);
  await pg.click('.v-dlg-back:not(.is-out) .v-dlg-ok'); await pg.waitForTimeout(60);
  ok('dialog fades out (still in the page, marked is-out) before it is removed', await pg.evaluate(()=>{const b=document.querySelector('.v-dlg-back');return !!b&&b.classList.contains('is-out');}));
  await pg.waitForTimeout(400); await pr;
  ok('...and is removed after the fade', (await pg.locator('.v-dlg-back').count())===0);
  await pg.evaluate(()=>document.getElementById('budgetOverlay').classList.add('open')); await pg.waitForTimeout(40);
  const mid=await pg.evaluate(()=>{const o=document.getElementById('budgetOverlay');return {op:parseFloat(getComputedStyle(o).opacity),vis:getComputedStyle(o).visibility};});
  await pg.waitForTimeout(350);
  ok('bottom sheet fades in (opacity '+mid.op.toFixed(2)+' mid-way, then fully visible)', mid.vis==='visible' && mid.op<1 && (await pg.evaluate(()=>getComputedStyle(document.getElementById('budgetOverlay')).opacity))==='1');
  await pg.evaluate(()=>document.getElementById('budgetOverlay').classList.remove('open')); await pg.waitForTimeout(80);
  const out=await pg.evaluate(()=>{const o=document.getElementById('budgetOverlay');return {op:parseFloat(getComputedStyle(o).opacity),vis:getComputedStyle(o).visibility};});
  await pg.waitForTimeout(450);
  ok('bottom sheet fades out then is hidden (opacity '+out.op.toFixed(2)+' mid-way)', out.vis==='visible' && out.op>0 && out.op<1 && (await pg.evaluate(()=>getComputedStyle(document.getElementById('budgetOverlay')).visibility))==='hidden'); }

// 8) หน้าหลักไม่มีอะไรเปิด → ปัดย้อนอีกครั้งออกจากแอป (about:blank)
await pg.waitForTimeout(450);
await back(400);
ok('at home with nothing open, back leaves the app', pg.url()==='about:blank');
ok('no native dialogs, no js errors: '+(errs.join(' ')||'none'), native.n===0 && errs.length===0);
await b.close();srv.close()})();
