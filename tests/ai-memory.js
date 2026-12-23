// ทดสอบ Smart Memory (ds115): แยกถาวร/ชั่วคราว, ล้างหมดอายุอัตโนมัติ, จัดลำดับส่ง AI, ปักหมุดกันลบ, @@MEMORY_UPDATE@@, และปุ่มจัดระเบียบด้วย AI
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const root = path.resolve(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, s) => {
  let p = q.url.split('?')[0]; if (p === '/') p = '/index.html';
  const f = path.join(root, p);
  fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); s.end(d); });
});
const shots = os.tmpdir() + '/vaultet-test-shots/';
fs.mkdirSync(shots, { recursive: true });
const ok = (name, cond) => console.log((cond ? 'PASS ' : 'FAIL ') + name);

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 380, height: 820 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on('pageerror', e => errs.push(e.message));
  pg.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errs.push(m.text()); });
  const T = require('./tlib.js');
  const native = T.watchNative(pg);
  await pg.route(/accounts\.google\.com|fonts\./, r => r.abort());

  await pg.addInitScript(() => {
    window.__memMock = { calls: 0, reply: null, plan: [], delayMs: 0 };
    const realFetch = window.fetch.bind(window);
    window.fetch = async (u, o) => {
      u = String(u);
      if (!/generativelanguage/.test(u)) return realFetch(u, o);
      window.__memMock.calls++;
      let body = {}; try { body = JSON.parse(o.body); } catch (e) {}
      window.__memMock.lastBody = body;
      if (window.__memMock.delayMs > 0) await new Promise(r => setTimeout(r, window.__memMock.delayMs));
      const planned = window.__memMock.plan.shift();
      if (planned) {
        if (planned.status && planned.status !== 200) {
          return new Response(planned.body || '{}', { status: planned.status, headers: { 'content-type': 'application/json' } });
        }
        const parts = planned.parts || [{ text: JSON.stringify(planned.reply || { summary: 'เรียบร้อย', changes: [] }) }];
        return new Response(JSON.stringify({ candidates: [{ content: { role: 'model', parts }, finishReason: 'STOP' }] }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      const text = JSON.stringify(window.__memMock.reply || { summary: 'เรียบร้อย', changes: [] });
      return new Response(JSON.stringify({
        candidates: [{ content: { role: 'model', parts: [{ text }] }, finishReason: 'STOP' }]
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    };
    const now = new Date().toISOString();
    localStorage.setItem('finance_tracker_ai_apikeys_v1', JSON.stringify(['KEY-MEMTEST1']));
    localStorage.setItem('finance_tracker_ai_memory_v1', JSON.stringify([
      { id: 'legacy1', text: 'สมบัติจากดันเจี้ยน หมายถึงรายได้จาก YouTube', createdAt: '2026-09-03T10:00:00.000Z' },
      { id: 'pin1', text: 'กยศ. เข้าทุกวันที่ 12 จำนวน 3,000 บาท', createdAt: '2026-09-03T09:00:00.000Z', kind: 'evergreen', expiresAt: null, pinned: true },
      { id: 'expOld', text: 'แผนเดือนพฤศจิกายน ซื้อโต๊ะทำงานเข้าหอ', createdAt: '2026-11-01T09:00:00.000Z', kind: 'temp', expiresAt: '2020-01-01', pinned: false },
      { id: 'tmpFut', text: 'รอเงิน YouTube เดือนนี้เข้าประมาณ 11,000 บาท', createdAt: now, kind: 'temp', expiresAt: '2099-12-31', pinned: false },
      { id: 'pinExp', text: 'ข้อปักหมุดที่มีวันหมดอายุเก่าต้องไม่หาย', createdAt: now, kind: 'temp', expiresAt: '2020-01-01', pinned: true },
      { id: 'oldDup', text: 'แผนซื้อคอม 30,000 บาท', createdAt: '2026-10-21T09:00:00.000Z', kind: 'evergreen', expiresAt: null, pinned: false }
    ]));
  });

  await pg.goto(url, { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(700);

  // 1) Boot pruning + legacy compatibility
  const afterBoot = await pg.evaluate(() => loadAIMemory());
  ok('legacy memory loads cleanly as evergreen', afterBoot.some(m => m.id === 'legacy1' && m.kind === 'evergreen' && m.expiresAt === null && m.pinned === false));
  ok('expired unpinned temp memory is pruned automatically on boot', !afterBoot.some(m => m.id === 'expOld'));
  ok('future temp memory stays after boot', afterBoot.some(m => m.id === 'tmpFut' && m.kind === 'temp' && m.expiresAt === '2099-12-31'));
  ok('pinned memory survives even with an old expiresAt date', afterBoot.some(m => m.id === 'pinExp' && m.pinned === true && m.kind === 'evergreen' && m.expiresAt === null));

  // 2) No redundant localStorage.setItem when nothing is expired
  const noWrite = await pg.evaluate(() => {
    let writes = 0;
    const orig = localStorage.setItem.bind(localStorage);
    localStorage.setItem = (k, v) => { if (k === AI_MEMORY_KEY) writes++; return orig(k, v); };
    const r = pruneExpiredAIMemory();
    localStorage.setItem = orig;
    return { writes, removed: r.removed };
  });
  ok('pruneExpiredAIMemory does not write storage when nothing is expired', noWrite.removed === 0 && noWrite.writes === 0);

  // 3) Priority ordering: pinned + evergreen NEVER evicted by 45 temp items
  const prio = await pg.evaluate(() => {
    const saved = localStorage.getItem(AI_MEMORY_KEY);
    const items = [
      { id: 'p1', text: 'ปักหมุด 1', createdAt: '2020-01-01T00:00:00.000Z', pinned: true },
      { id: 'p2', text: 'ปักหมุด 2', createdAt: '2020-01-02T00:00:00.000Z', pinned: true }
    ];
    for (let i = 0; i < 5; i++) items.push({ id: 'e' + i, text: 'ถาวร ' + i, createdAt: '2021-01-0' + (i + 1) + 'T00:00:00.000Z', kind: 'evergreen' });
    for (let i = 0; i < 45; i++) items.push({ id: 't' + i, text: 'ชั่วคราว ' + i, createdAt: '2026-12-01T00:00:00.000Z', kind: 'temp', expiresAt: '2099-05-01' });
    saveAIMemory(items);
    const sel = selectMemoryForPrompt(40);
    const sys = buildAIChatSystemPrompt(buildFinancialSnapshot(), loadAIProfile(), 'สรุปหน่อย');
    localStorage.setItem(AI_MEMORY_KEY, saved);
    return {
      len: sel.length,
      hasPins: ['p1', 'p2'].every(id => sel.some(x => x.id === id)),
      hasEver: ['e0', 'e1', 'e2', 'e3', 'e4'].every(id => sel.some(x => x.id === id)),
      hasToday: sys.includes(todayISO()),
      hasUpdRule: sys.includes('@@MEMORY_UPDATE@@'),
      hasPinRule: sys.includes('"pinned":true') || sys.includes('pinned')
    };
  });
  ok('selectMemoryForPrompt keeps all pinned and evergreen items ahead of 45 temp items', prio.len === 40 && prio.hasPins && prio.hasEver);
  ok('system prompt includes today date, @@MEMORY_UPDATE@@ and pinned rules', prio.hasToday && prio.hasUpdRule && prio.hasPinRule);

  // 4) Directives: ADD temp/evergreen/legacy/dup/expired, UPDATE, DELETE, pin protection, streaming hide
  const dir = await pg.evaluate(() => {
    const streamClean = aiStreamDisplayText('ตอบปกติ\n@@MEMORY_UPDATE@@ abc | [evergreen] แอบโชว์\n@@MEMORY_ADD@@ [temp|2099-01-01] ห้ามโผล่');
    const cleaned = processAiReplyForMemory([
      'โอเคครับ',
      '@@MEMORY_ADD@@ [temp|2099-03-01] แผนทดสอบชั่วคราว',
      '@@MEMORY_ADD@@ [evergreen] กฎถาวรทดสอบ',
      '@@MEMORY_ADD@@ ข้อความแบบเดิม',
      '@@MEMORY_ADD@@ [evergreen] กฎถาวรทดสอบ',
      '@@MEMORY_ADD@@ [temp|2020-01-01] ของหมดอายุแล้วห้ามเข้า',
      '@@MEMORY_UPDATE@@ tmpFut | [temp|2099-04-01] รอเงิน YouTube ปรับเป็น 12,000 บาท',
      '@@MEMORY_DELETE@@ oldDup',
      '@@MEMORY_DELETE@@ pin1',
      '@@MEMORY_UPDATE@@ pin1 | [evergreen] ห้ามแก้ข้อปักหมุด'
    ].join('\n'), []);
    const mem = loadAIMemory();
    return { streamClean, cleaned, mem };
  });
  ok('aiStreamDisplayText strips @@MEMORY_UPDATE@@ and @@MEMORY_ADD@@ lines', !dir.streamClean.includes('@@') && dir.streamClean.trim() === 'ตอบปกติ');
  ok('cleaned reply removes all memory directives', dir.cleaned === 'โอเคครับ');
  ok('@@MEMORY_ADD@@ [temp|YYYY-MM-DD] saves temp with expiresAt', dir.mem.some(m => m.text === 'แผนทดสอบชั่วคราว' && m.kind === 'temp' && m.expiresAt === '2099-03-01'));
  ok('@@MEMORY_ADD@@ [evergreen] saves evergreen without duplicate', dir.mem.filter(m => m.text === 'กฎถาวรทดสอบ').length === 1 && dir.mem.find(m => m.text === 'กฎถาวรทดสอบ').kind === 'evergreen');
  ok('legacy plain @@MEMORY_ADD@@ saves as evergreen', dir.mem.some(m => m.text === 'ข้อความแบบเดิม' && m.kind === 'evergreen' && m.expiresAt === null));
  ok('already-expired temp @@MEMORY_ADD@@ is ignored', !dir.mem.some(m => m.text === 'ของหมดอายุแล้วห้ามเข้า'));
  ok('@@MEMORY_UPDATE@@ modifies item in place with updatedAt', dir.mem.some(m => m.id === 'tmpFut' && m.text === 'รอเงิน YouTube ปรับเป็น 12,000 บาท' && m.expiresAt === '2099-04-01' && !!m.updatedAt));
  ok('@@MEMORY_DELETE@@ deletes unpinned item', !dir.mem.some(m => m.id === 'oldDup'));
  ok('pinned item resists both @@MEMORY_DELETE@@ and @@MEMORY_UPDATE@@', dir.mem.some(m => m.id === 'pin1' && m.pinned === true && m.text === 'กยศ. เข้าทุกวันที่ 12 จำนวน 3,000 บาท'));

  // 5) Open Memory UI via real clicks (chat tab -> menu -> Memory row)
  await pg.click('.ux-bottom-item[data-page="chat"]');
  await pg.waitForTimeout(300);
  await pg.click('#uxChatMenuBtn');
  await pg.waitForTimeout(250);
  await pg.click('#aiMenu .v-aimenu-row >> nth=1');
  await pg.waitForTimeout(650);

  const uiCheck = await pg.evaluate(() => {
    const stat = (document.getElementById('aiMemoryStat') || {}).textContent || '';
    const tags = [...document.querySelectorAll('#aiMemoryList .v-mem-tag')].map(x => x.textContent.trim());
    const cardTxt = document.querySelector('#settingsOverlay .settings-card:has(#aiMemoryList)')?.innerText || '';
    return { stat, tags, hasBadMarks: /[✓✔✗]/.test(cardTxt), count: document.querySelectorAll('#aiMemoryList .memory-row').length };
  });
  ok('Memory UI shows stats bar and evergreen/temp/pinned badges', /\d+ ข้อ/.test(uiCheck.stat) && uiCheck.tags.includes('ปักหมุดถาวร') && uiCheck.tags.includes('ถาวร') && uiCheck.tags.some(t => /ชั่วคราว · หมด/.test(t)));
  ok('Memory UI has no check/cross marks', !uiCheck.hasBadMarks);
  await pg.screenshot({ path: shots + 'memory-list.png' });

  // 6) Pin toggle via UI (pin legacy1, then unpin)
  await pg.click('.pin-ai-memory-btn[data-id="legacy1"]');
  await pg.waitForTimeout(200);
  const pinnedTop = await pg.evaluate(() => ({
    mem: loadAIMemory().find(m => m.id === 'legacy1'),
    firstId: document.querySelector('#aiMemoryList .pin-ai-memory-btn')?.dataset.id
  }));
  ok('clicking pin marks item pinned and moves it to the top group', pinnedTop.mem.pinned === true && pinnedTop.mem.expiresAt === null);
  await pg.click('.pin-ai-memory-btn[data-id="legacy1"]');
  await pg.waitForTimeout(200);
  ok('clicking pin again unpins the item', (await pg.evaluate(() => loadAIMemory().find(m => m.id === 'legacy1').pinned)) === false);

  // 7) Edit form updates text, kind=temp, expiresAt
  await pg.click('.edit-ai-memory-btn[data-id="legacy1"]');
  await T.dlgOK(pg, { text: 'สมบัติจากดันเจี้ยน = รายได้ YouTube', kind: 'temp', expiresAt: '2099-06-15' });
  await pg.waitForTimeout(250);
  const edited = await pg.evaluate(() => loadAIMemory().find(m => m.id === 'legacy1'));
  ok('edit dialog saves text, kind=temp, and expiresAt', edited.text === 'สมบัติจากดันเจี้ยน = รายได้ YouTube' && edited.kind === 'temp' && edited.expiresAt === '2099-06-15' && !!edited.updatedAt);

  // 8) AI Organizer ("จัดระเบียบด้วย AI") with toast layering, due hint, busy state, confirmation preview & pin filtering
  const layersAndHint = await pg.evaluate(() => {
    const tz = parseInt(getComputedStyle(document.getElementById('toast')).zIndex || '0', 10);
    const oz = parseInt(getComputedStyle(document.getElementById('settingsOverlay')).zIndex || '0', 10);
    const note = document.getElementById('aiMemoryTidyStatus');
    const due = document.getElementById('tidyAiMemoryBtn').classList.contains('is-due');
    return { tz, oz, noteVis: !!note && !note.hidden, noteTxt: note ? note.textContent.trim() : '', due };
  });
  ok('ds116: #toast z-index sits above #settingsOverlay', layersAndHint.tz > layersAndHint.oz);
  ok('ds116: due reminder appears locally for untidied list >= 6 items', layersAndHint.due && layersAndHint.noteVis && /ยังไม่เคยจัดระเบียบ/.test(layersAndHint.noteTxt));

  await pg.evaluate(() => {
    window.__memMock.calls = 0;
    window.__memMock.delayMs = 500;
    window.__memMock.plan = [];
    window.__memMock.reply = {
      summary: 'พบ 3 รายการที่ควรปรับให้เป็นปัจจุบัน',
      changes: [
        { op: 'delete', id: 'pin1', reason: 'ต้องโดนกรองออกเพราะปักหมุดไว้' },
        { op: 'delete', id: 'ข้อความแบบเดิม', reason: 'id ไม่ตรง ต้องโดนกรอง' },
        { op: 'update', id: 'legacy1', text: 'คำว่า "สมบัติจากดันเจี้ยน" คือรายได้ YouTube', kind: 'evergreen', expiresAt: null, reason: 'เป็นกฎถาวร ไม่ควรตั้งวันหมดอายุ' },
        { op: 'delete', id: 'tmpFut', reason: 'เงินเข้าแล้วตามรายการล่าสุด' },
        { op: 'add', text: 'จ่ายค่าหอล่วงหน้าช่วงปลายเดือนทุกเดือน', kind: 'evergreen', expiresAt: null, reason: 'แยกกติกาประจำออกมาเป็นความจำถาวร' }
      ]
    };
  });
  await pg.click('#tidyAiMemoryBtn');
  await pg.waitForTimeout(150);
  const busy = await pg.evaluate(() => {
    const b = document.getElementById('tidyAiMemoryBtn');
    const n = document.getElementById('aiMemoryTidyStatus');
    return { dis: b.disabled, busyCls: b.classList.contains('is-busy'), txt: b.textContent.trim(), noteCls: n.className, noteTxt: n.textContent.trim() };
  });
  ok('ds116: clicking tidy immediately shows inline busy spinner and disables button', busy.dis && busy.busyCls && /กำลังตรวจ/.test(busy.txt) && /is-busy/.test(busy.noteCls) && /กำลังให้ AI ตรวจ/.test(busy.noteTxt));
  await pg.screenshot({ path: shots + 'memory-tidy-busy.png' });
  await pg.evaluate(() => { window.__memMock.delayMs = 0; });
  await pg.waitForSelector('.v-tidy-dlg', { timeout: 5000 });
  const preview = await pg.evaluate(() => {
    const dlg = document.querySelector('.v-tidy-dlg');
    const items = [...dlg.querySelectorAll('.v-tidy-item')];
    const badges = items.map(x => x.querySelector('.v-tidy-badge')?.textContent.trim());
    const txt = dlg.innerText;
    const reqBody = window.__memMock.lastBody || {};
    const promptTxt = reqBody?.contents?.[0]?.parts?.[0]?.text || '';
    const maxTok = reqBody?.generationConfig?.maxOutputTokens || 0;
    return { calls: window.__memMock.calls, n: items.length, badges, txt, okTxt: dlg.querySelector('.v-dlg-ok')?.textContent.trim(), hasBadMarks: /[✓✔✗]/.test(txt), hasIdx: /"n":1\b/.test(promptTxt), maxTok };
  });
  ok('ds117: tidy prompt uses 1-based n indices and maxOutputTokens 8192', preview.hasIdx && preview.maxTok === 8192);
  ok('tidy calls AI once and filters out pinned/invalid changes', preview.calls === 1 && preview.n === 3 && preview.badges.join(',') === 'ปรับปรุง,ลบ,แยกเพิ่ม' && !/ต้องโดนกรองออกเพราะปักหมุดไว้/.test(preview.txt));
  ok('tidy preview dialog has no check/cross marks and shows count', !preview.hasBadMarks && preview.okTxt === 'ใช้ที่เลือก (3 ข้อ)');

  // Uncheck the middle item (delete tmpFut), then confirm
  await pg.click('.v-tidy-dlg .v-tidy-item >> nth=1');
  await pg.waitForTimeout(100);
  ok('unchecking an item updates confirm count to 2', (await pg.textContent('.v-tidy-dlg .v-dlg-ok')).trim() === 'ใช้ที่เลือก (2 ข้อ)');
  await pg.click('.v-tidy-dlg .v-dlg-ok');
  await pg.waitForTimeout(300);

  const afterTidy = await pg.evaluate(() => ({
    mem: loadAIMemory(),
    at: localStorage.getItem('vaultet_ai_memory_tidy_at_v1') || '',
    statTxt: document.getElementById('aiMemoryStat')?.textContent || '',
    due: document.getElementById('tidyAiMemoryBtn').classList.contains('is-due')
  }));
  ok('confirmed tidy updates selected items, skips unchecked item, and protects pinned', (
    afterTidy.mem.some(m => m.id === 'legacy1' && m.kind === 'evergreen' && m.expiresAt === null && /คำว่า/.test(m.text)) &&
    afterTidy.mem.some(m => m.id === 'tmpFut') &&
    afterTidy.mem.some(m => m.text === 'จ่ายค่าหอล่วงหน้าช่วงปลายเดือนทุกเดือน' && m.kind === 'evergreen') &&
    afterTidy.mem.some(m => m.id === 'pin1' && m.pinned === true)
  ));
  ok('ds116: records last-tidied time and clears due dot', !!afterTidy.at && /จัดระเบียบล่าสุด/.test(afterTidy.statTxt) && !afterTidy.due);

  // 8b) ds117: metadata-only update via 1-based n (no text field) + no duplicate strikethrough + 15-item due cooldown
  await pg.evaluate(() => {
    const idx = loadAIMemory().findIndex(m => m.id === 'legacy1') + 1;
    window.__memMock.calls = 0;
    window.__memMock.plan = [{
      status: 200,
      reply: {
        summary: 'เปลี่ยนประเภทเป็นชั่วคราว 1 ข้อ',
        changes: [
          { op: 'update', n: idx, kind: 'temp', expiresAt: '2099-01-05', reason: 'เป็นรายการเฉพาะช่วงเวลา' }
        ]
      }
    }];
  });
  await pg.click('#tidyAiMemoryBtn');
  await pg.waitForSelector('.v-tidy-dlg', { timeout: 5000 });
  const metaPrev = await pg.evaluate(() => {
    const dlg = document.querySelector('.v-tidy-dlg');
    const item = dlg.querySelector('.v-tidy-item');
    return {
      n: dlg.querySelectorAll('.v-tidy-item').length,
      hasOld: !!item.querySelector('.v-tidy-old'),
      hasArrow: !!item.querySelector('.v-tidy-new svg'),
      tag: item.querySelector('.v-mem-tag')?.textContent.trim() || '',
      newTxt: item.querySelector('.v-tidy-new')?.textContent.trim() || ''
    };
  });
  ok('ds117: metadata-only update via n keeps text and skips duplicate strikethrough', metaPrev.n === 1 && !metaPrev.hasOld && !metaPrev.hasArrow && /ชั่วคราว/.test(metaPrev.tag) && /สมบัติจากดันเจี้ยน/.test(metaPrev.newTxt));
  await pg.screenshot({ path: shots + 'memory-tidy-preview.png' });
  await pg.click('.v-tidy-dlg .v-dlg-cancel');
  await pg.waitForTimeout(250);

  // 8c) ds117: invalid non-empty AI response shows honest error instead of saying เรียบร้อยดี
  await pg.evaluate(() => {
    window.__memMock.calls = 0;
    window.__memMock.plan = [
      { status: 200, reply: { summary: 'ผิดรูปแบบ', changes: [{ op: 'bogus', n: 999 }] } },
      { status: 200, reply: { summary: 'ผิดรูปแบบ', changes: [{ op: 'delete', n: 999 }] } }
    ];
  });
  await pg.click('#tidyAiMemoryBtn');
  await pg.waitForFunction(() => /is-err/.test(document.getElementById('aiMemoryTidyStatus')?.className || ''), null, { timeout: 5000 });
  const invNote = await pg.evaluate(() => document.getElementById('aiMemoryTidyStatus')?.textContent.trim() || '');
  ok('ds117: invalid non-empty AI proposals show honest error instead of false ok', /รูปแบบคำตอบไม่ตรง/.test(invNote));

  // 8d) ds117: 15 unpinned memories right after tidying do NOT trigger stuck green dot
  const cooldownDue = await pg.evaluate(() => {
    const items = Array.from({ length: 15 }, (_, i) => ({ id: 'c' + i, text: 'ข้อ ' + i, kind: 'evergreen', expiresAt: null, pinned: false }));
    return getMemoryTidyState(items).due;
  });
  ok('ds117: 15 unpinned items just after tidying do not re-trigger due dot', cooldownDue === false);

  // 9) Resilience: HTTP 400 on strict JSON mode retries without responseMimeType and filters thought parts
  await pg.evaluate(() => {
    window.__memMock.calls = 0;
    window.__memMock.plan = [
      { status: 400, body: '{"error":"unsupported responseMimeType"}' },
      { status: 200, parts: [
        { thought: true, text: 'ขอคิดก่อน {broken json' },
        { text: 'นี่คือผลลัพธ์\n```json\n{"summary":"ตรวจเสร็จ","changes":[]}\n```' }
      ] }
    ];
  });
  await pg.click('#tidyAiMemoryBtn');
  await pg.waitForTimeout(350);
  const retryRes = await pg.evaluate(() => ({
    calls: window.__memMock.calls,
    noMime: !window.__memMock.lastBody?.generationConfig?.responseMimeType,
    noteCls: document.getElementById('aiMemoryTidyStatus')?.className || '',
    noteTxt: document.getElementById('aiMemoryTidyStatus')?.textContent.trim() || ''
  }));
  ok('ds116: retries without responseMimeType on 400 and filters Gemini thought parts', retryRes.calls === 2 && retryRes.noMime && /is-ok/.test(retryRes.noteCls) && /เรียบร้อยดี/.test(retryRes.noteTxt));

  // 10) Honest inline error when AI quota is full (429)
  await pg.evaluate(() => {
    window.__memMock.calls = 0;
    window.__memMock.plan = [{ status: 429 }, { status: 429 }, { status: 429 }, { status: 429 }];
  });
  await pg.click('#tidyAiMemoryBtn');
  await pg.waitForFunction(() => /is-err/.test(document.getElementById('aiMemoryTidyStatus')?.className || ''), null, { timeout: 8000 });
  const errNote = await pg.evaluate(() => document.getElementById('aiMemoryTidyStatus')?.textContent.trim() || '');
  ok('ds116: shows honest inline 429 error inside Memory sheet', /429/.test(errNote) && /โควต้า/.test(errNote));

  ok('no native dialogs', native.n === 0);
  ok('no js errors', errs.length === 0);
  if (errs.length) console.log('- ' + errs.join(' | ').slice(0, 300));
  await b.close(); srv.close();
})().catch(e => { console.log('FAIL exception ' + e.message); process.exit(1); });
