// โฉมใหม่ รอบ 5 (ds53): หน้าแชท AI (หน้าว่างมีคำถามแนะนำ, ฟองข้อความเรา/AI, ปุ่มส่งสีของแอป)
// และหน้าตั้งค่า (ไอคอนทุกแถว, สวิตช์เศษสตางค์, แถวล็อกแอปบอกสถานะจริง, ตัวอักษรโปรไฟล์)
const { chromium } = require('playwright');
const http=require('http'),fs=require('fs'),path=require('path');const root=require('path').resolve(__dirname,'..');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'};
const srv=http.createServer((q,s)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';const f=path.join(root,p);fs.readFile(f,(e,d)=>{if(e){s.writeHead(404);s.end();return}s.writeHead(200,{'content-type':types[path.extname(f)]||'text/plain'});s.end(d)})});
const shots=require('os').tmpdir()+'/vaultet-test-shots/'; require('fs').mkdirSync(shots,{recursive:true});
(async()=>{await new Promise(r=>srv.listen(8205,r));
const b=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
const pg=await (await b.newContext({viewport:{width:380,height:820},deviceScaleFactor:2,serviceWorkers:'block'})).newPage();
const errs=[];pg.on('pageerror',e=>errs.push(e.message));pg.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED/.test(m.text()))errs.push(m.text())});
const T=require('./tlib.js');const native=T.watchNative(pg);
let aiCalls=0;
await pg.route(/accounts\.google\.com|fonts\./,r=>r.abort());
await pg.route(/generativelanguage|openrouter/,r=>{aiCalls++;r.abort();});
await pg.addInitScript(()=>{if(localStorage.getItem('__s'))return;localStorage.setItem('__s','1');
 localStorage.setItem('vaultet_user_profile_v1',JSON.stringify({nickname:'ฮัน'}));
 localStorage.setItem('finance_tracker_accounts_v1',JSON.stringify([{id:'a1',name:'กสิกร',initialBalance:2000}]));
 localStorage.setItem('finance_tracker_entries_v1','[]');});
await pg.goto('http://localhost:8205/index.html');await pg.waitForTimeout(1200);
const ok=(n,c)=>console.log((c?'PASS ':'FAIL ')+n);
const vis=s=>pg.isVisible(s);

// ---- แชท ----
await pg.click('.ux-bottom-item[data-page="chat"]'); await pg.waitForTimeout(500);
ok('empty chat (ds56): greeting + 4 suggested rows, left-aligned near the bottom', await vis('.v-chat-empty .v-chat-hello') && (await pg.evaluate(()=>{const e=document.querySelector('.v-chat-empty').getBoundingClientRect(),i=document.querySelector('.ai-chat-input-row').getBoundingClientRect();return i.top-e.bottom<80;})) && (await pg.locator('.v-chat-sug').count())===4);
ok('chat suggestions have Style A tinted SVG icon boxes', await pg.evaluate(()=>{const rows=[...document.querySelectorAll('.v-chat-sug')];return rows.length===4&&rows.every(r=>!!r.querySelector('.v-sug-ic svg'));}));
await pg.screenshot({path:shots+'r5-chat-empty.png'});
const callsBefore=aiCalls;
await pg.click('.v-chat-sug >> nth=0'); await pg.waitForTimeout(400);
ok('tapping a suggestion fills the input (does not send by itself)', (await pg.inputValue('#aiChatInput'))==='สรุปการเงินเดือนนี้ให้หน่อย' && aiCalls===callsBefore && (await pg.locator('.ai-chat-msg').count())===0);
ok('send button shows once there is text, in the app green', await vis('#aiChatSendBtn') && await pg.evaluate(()=>getComputedStyle(document.getElementById('aiChatSendBtn')).backgroundColor.replace(/\s/g,'')==='rgb(29,185,84)'));
await pg.fill('#aiChatInput',''); await pg.waitForTimeout(100);
await pg.evaluate(()=>{ saveAIChatHistory([{role:'user',text:'เดือนนี้ใช้เงินเยอะไปไหม'},{role:'model',text:'ยังไม่เยอะ **฿1,095**'}]); renderAiChatBubbles(); });
await pg.waitForTimeout(300);
ok('my message is a green bubble', await pg.evaluate(()=>getComputedStyle(document.querySelector('.ai-chat-msg.role-user .ai-chat-bubble')).backgroundColor.replace(/\s/g,'')==='rgb(29,185,84)'));
ok('AI message is plain full-width text (no leading icon, ds56)', await pg.evaluate(()=>{const m=document.querySelector('.ai-chat-msg.role-model');return getComputedStyle(m,'::after').content==='none'&&parseFloat(getComputedStyle(m).paddingLeft)===0;}));
ok('suggestions gone once there is a conversation', (await pg.locator('.v-chat-sug').count())===0);
await pg.screenshot({path:shots+'r5-chat.png'});
// ds110: rich Markdown, edit-mode cancel bar, scroll-to-bottom button
await pg.evaluate(()=>{
  saveAIChatHistory([
    {role:'user',text:'เทียบเดือนนี้กับเดือนก่อน'},
    {role:'model',text:'### สรุปสั้นๆ\n**ภาพรวมปกติ**\n- ค่ากิน **฿1,200**\n- ค่ารถ **฿450**\n\n| หมวด | เดือนนี้ |\n|---|---|\n| ค่ากิน | ฿1,200 |\n| ค่ารถ | ฿450 |'}
  ]);
  renderAiChatBubbles();
});
await pg.waitForTimeout(200);
ok('ds110: rich markdown renders heading, bullets, table, bold text & money', await pg.evaluate(()=>!!document.querySelector('.v-md-h') && document.querySelectorAll('.v-md-ul li').length===2 && !!document.querySelector('.v-md-tbl td.is-num') && !!document.querySelector('.v-md-b') && !!document.querySelector('.v-md-num')));
ok('ds112: user bubble has no dangling edit button', (await pg.locator('.ai-chat-msg.role-user .ai-chat-actions').count())===0 && (await pg.locator('.ai-chat-msg.role-user [data-action="edit"]').count())===0);
ok('ds114: AI reply buttons are 34x34 icon-only and speed pill is hidden when idle', await pg.evaluate(()=>{const bs=[...document.querySelectorAll('.ai-chat-msg.role-model .ai-chat-actions button')];const ic=bs.filter(b=>b.dataset.action!=='speed');const ys=ic.map(b=>Math.round(b.getBoundingClientRect().top));const sp=bs.find(b=>b.dataset.action==='speed');return ic.length>=2&&ic.every(b=>Math.round(b.getBoundingClientRect().width)===34&&Math.round(b.getBoundingClientRect().height)===34&&!!b.querySelector('.v-sr'))&&(!sp||(sp.hidden&&getComputedStyle(sp).display==='none'))&&new Set(ys).size===1;}));
const ubox = await pg.locator('.ai-chat-msg.role-user .ai-chat-bubble').boundingBox();
await pg.mouse.move(ubox.x + ubox.width/2, ubox.y + ubox.height/2); await pg.mouse.down(); await pg.waitForTimeout(550); await pg.mouse.up(); await pg.waitForTimeout(200);
ok('ds112: long-press on user bubble opens Edit/Copy popup inside viewport', await pg.evaluate(()=>{const p=document.querySelector('.v-aimenu-pop[data-msg-pop="1"]');if(!p)return false;const r=p.getBoundingClientRect();const ts=[...p.querySelectorAll('.v-aimenu-pop-row')].map(x=>x.textContent.trim());return ts.join(',')==='แก้ไข,คัดลอก'&&r.left>=0&&r.top>=0&&r.right<=380&&r.bottom<=820;}));
await pg.click('.v-aimenu-pop[data-msg-pop="1"] .v-aimenu-pop-row >> nth=0'); await pg.waitForTimeout(150);
ok('ds110: edit button opens edit bar with cancel button', await vis('#aiEditBar') && (await pg.inputValue('#aiChatInput'))==='เทียบเดือนนี้กับเดือนก่อน');
await pg.click('#aiEditCancelBtn'); await pg.waitForTimeout(150);
ok('ds110: cancel edit hides bar, clears input, keeps messages', !(await vis('#aiEditBar')) && (await pg.inputValue('#aiChatInput'))==='' && (await pg.locator('.ai-chat-msg').count())===2);
await pg.locator('.ai-chat-msg.role-user .ai-chat-bubble').click({button:'right'}); await pg.waitForTimeout(150);
const rcOpen = await pg.isVisible('.v-aimenu-pop[data-msg-pop="1"]');
await pg.mouse.click(12, 200); await pg.waitForTimeout(150);
ok('ds112: right-click opens user bubble menu and outside tap closes it', rcOpen && (await pg.locator('.v-aimenu-pop[data-msg-pop="1"]').count())===0);
await pg.evaluate(()=>{
  const h=[];
  for(let i=0;i<10;i++){ h.push({role:'user',text:'คำถามที่ '+i}); h.push({role:'model',text:'คำตอบยาวข้อ '+i+'\n\nบรรทัดที่หนึ่ง\nบรรทัดที่สอง\nบรรทัดที่สาม'}); }
  saveAIChatHistory(h); renderAiChatBubbles();
  const b=document.getElementById('aiAnalystBody'); b.scrollTop=0; b.dispatchEvent(new Event('scroll'));
});
await pg.waitForTimeout(200);
ok('ds110: scrolling up shows scroll-to-bottom button', await vis('#aiScrollBottomBtn'));
await pg.click('#aiScrollBottomBtn');
await pg.waitForFunction(()=>{const b=document.getElementById('aiAnalystBody');return b&&b.scrollHeight-b.scrollTop-b.clientHeight<=10;},null,{timeout:2000});
ok('ds110: clicking scroll-to-bottom returns to bottom and hides button', !(await vis('#aiScrollBottomBtn')) && await pg.evaluate(()=>{const b=document.getElementById('aiAnalystBody');return b.scrollHeight-b.scrollTop-b.clientHeight<=10;}));
// ds110: context-aware suggestion when a budget is over
await pg.evaluate(()=>{
  const mk=monthKey(todayISO()), now=new Date().toISOString();
  budgets.push({id:'bt1',kind:'expense',category:'กิน',categories:['กิน'],name:'กิน',amount:500,period:'monthly',month:mk,enabled:true,createdAt:now,updatedAt:now});
  saveBudgets();
  entries.push({id:'be1',type:'expense',category:'กิน',amount:750,date:todayISO(),accountId:'a1',note:''});
  saveEntries();
  saveAIChatHistory([]); renderAiChatBubbles();
});
await pg.waitForTimeout(200);
ok('suggestions come back for a fresh chat', (await pg.locator('.v-chat-sug').count())===4);
ok('ds110: over-budget category surfaces in suggested prompts while slot 1 stays default', await pg.evaluate(()=>{const tx=[...document.querySelectorAll('.v-chat-sug')].map(x=>x.textContent.trim());return tx[0]==='สรุปการเงินเดือนนี้ให้หน่อย'&&tx.slice(1).some(t=>t.includes('กิน')&&t.includes('เกินแล้ว'));}));

// ---- ตั้งค่า ----
await pg.evaluate(()=>vaultetOpenSettings()); await pg.waitForTimeout(500);
ok('every settings row has an icon', await pg.evaluate(()=>{const r=[...document.querySelectorAll('#ux-more .v-group-box > .v-set-row')];return r.length>=9&&r.every(x=>x.querySelector('.v-set-ic svg'))}));
ok('profile card shows the nickname letter', (await pg.textContent('#ux-more .ux-user-context-avatar')).trim()==='ฮ');
ok('decimals is a switch (not a white checkbox)', await pg.evaluate(()=>{const c=document.getElementById('showDecimalsToggle');return c.classList.contains('v-switch')&&c.getAttribute('role')==='switch'&&getComputedStyle(c).appearance==='none'&&c.getBoundingClientRect().width>=44}));
await pg.click('#showDecimalsToggle'); await pg.waitForTimeout(150);
ok('switch turns decimals on (saved)', (await pg.evaluate(()=>localStorage.getItem('vaultet_show_decimals_v1')))==='1');
await pg.click('#showDecimalsToggle'); await pg.waitForTimeout(150);
ok('lock is a normal row, old card button hidden', await vis('#vSetLock') && !(await vis('#lockSettingsBtn')) && (await pg.textContent('#vSetLock')).includes('ยังไม่ได้ตั้ง'));
await pg.screenshot({path:shots+'r5-settings.png',fullPage:true});
// ตั้งล็อกผ่านแถวใหม่ แล้วสถานะในแถวเปลี่ยนทันที
await pg.click('#vSetLock'); await T.dlgOK(pg,{p:'123456',p2:'123456'});
await pg.waitForSelector('.v-dlg [name="q"]'); await T.dlgOK(pg,{q:'สัตว์เลี้ยง',a:'มะลิ'}); await T.dlgOK(pg); await pg.waitForTimeout(300);
ok('after turning the lock on, the row says เปิดอยู่ with a pill', (await pg.textContent('#vSetLock')).includes('เปิดอยู่') && await vis('#vSetLock .v-set-pill'));
await pg.click('#vSetLock'); await T.dlgChoose(pg,'ปิดล็อก'); await T.dlgOK(pg,{o:'123456'}); await T.dlgOK(pg); await pg.waitForTimeout(300);
ok('after turning it off, the row says ปิดอยู่', (await pg.textContent('#vSetLock')).includes('ปิดอยู่') && !(await vis('#vSetLock .v-set-pill')));

ok('no check marks on chat or settings', !/[✓✔]/.test(await pg.evaluate(()=>document.getElementById('ux-more').innerText+document.getElementById('ux-chat').innerText)));
ok('no native dialogs', native.n===0);
ok('no js errors', errs.length===0); if(errs.length) console.log('- '+errs.join(' | ').slice(0,300));
await b.close(); srv.close();
})();
