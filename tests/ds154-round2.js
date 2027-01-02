// ชุดทดสอบ ds154 (รอบที่ 2): กรอง thought:true, fast-path, Smart Memory, แชทสตรีม concurrency, แจ้งเตือน/เวลาเงียบ, Advisor, lookup, พอร์ต AI และ sw.js
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let swFailAsset = false;
let swServeNewHtml = false;
const srv = http.createServer((q, s) => {
  const rawUrl = q.url || '/';
  const p = rawUrl.split('?')[0] === '/' ? '/index.html' : rawUrl.split('?')[0];
  if (rawUrl.includes('v=ds999') && swFailAsset) {
    s.writeHead(404); s.end('missing'); return;
  }
  if (p === '/index.html' && swServeNewHtml) {
    s.writeHead(200, { 'content-type': 'text/html' });
    s.end('<!doctype html><html><head><script src="./bad-asset.js?v=ds999"></script></head><body>NEW-BROKEN-HTML</body></html>');
    return;
  }
  const f = path.join(root, p);
  fs.readFile(f, (e, d) => {
    if (e) { s.writeHead(404); s.end(); return; }
    s.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' });
    s.end(d);
  });
});
const ok = (n, c) => console.log((c ? 'PASS ' : 'FAIL ') + n);

(async () => {
  await new Promise(r => srv.listen(8194, r));
  const b = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), args: ['--no-sandbox'] });
  const url = 'http://localhost:8194/index.html';
  const T = require('./tlib.js');

  // === ชุดที่ 1: thought filtering, memory, tidy, fast-path, notifications, advisor, lookup, portfolio ===
  {
    const ctx = await b.newContext({ viewport: { width: 380, height: 820 }, serviceWorkers: 'block' });
    await ctx.route(/accounts\.google\.com|fonts\.|generativelanguage\.googleapis\.com|openrouter\.ai|api\.twelvedata\.com|open\.er-api\.com/, r => r.abort());
    await ctx.addInitScript(() => {
      if (localStorage.getItem('__s')) return;
      localStorage.setItem('__s', '1');
      localStorage.setItem('finance_tracker_accounts_v1', JSON.stringify([{ id: 'a1', name: 'กสิกร', initialBalance: 5000 }]));
      localStorage.setItem('finance_tracker_ai_apikeys_v1', JSON.stringify(['AIza-test-key']));
      localStorage.setItem('vaultet_ai_chat_gemini_local', '1');
    });
    const pg = await ctx.newPage();
    const errs = [];
    pg.on('pageerror', e => errs.push(e.message));
    const native = T.watchNative(pg);
    await pg.goto(url);
    await pg.waitForTimeout(900);

    // 1) thought: true filtered across Gemini helpers & SSE streaming
    const r1 = await pg.evaluate(async () => {
      const realFetch = window.fetch.bind(window);
      const sseBody = (chunks) => {
        const enc = new TextEncoder();
        return new ReadableStream({
          start(ctrl) {
            chunks.forEach(c => ctrl.enqueue(enc.encode(c)));
            ctrl.close();
          }
        });
      };
      try {
        const collected = collectGeminiText({
          candidates: [{ content: { parts: [{ thought: true, text: 'INTERNAL-THOUGHT' }, { text: 'ANSWER-ONLY' }] } }]
        });
        window.fetch = async (u, opts) => {
          const s = String(u);
          if (s.includes('streamGenerateContent')) {
            return new Response(sseBody([
              'data: {"candidates":[{"content":{"parts":[{"thought":true,"text":"SECRET-STREAM-THOUGHT"}]}}]}\n\n',
              'data: {"candidates":[{"content":{"parts":[{"text":"คำตอบจริงจากระบบที่ยาวพอสำหรับแสดงผลให้ผู้ใช้เห็นครบถ้วนในแชท"}]}}]}\n\n',
              'data: {"candidates":[{"finishReason":"STOP","content":{"parts":[{"text":" ครับ"}]}}]}'
            ]), { status: 200, headers: { 'content-type': 'text/event-stream' } });
          }
          return realFetch(u, opts);
        };
        const streamRes = await generateChatReply([], 'สรุปให้หน่อย', buildFinancialSnapshot(), loadAIProfile(), undefined, () => {});
        window.fetch = async () => new Response(JSON.stringify({
          candidates: [{ content: { parts: [
            { thought: true, text: '{"type":"expense","amount":9999}' },
            { text: '{"type":"expense","amount":120,"category":"เดินทาง","note":"แท็กซี่"}' }
          ] } }]
        }), { status: 200, headers: { 'content-type': 'application/json' } });
        const parseRes = await parseNaturalLanguageEntry('ช่วยลงรายการนั่งแท็กซี่ไปสนามบินเมื่อวันศุกร์ที่แล้ว 120 บาทด้วยบัตร');

        window.fetch = async () => new Response(JSON.stringify({
          candidates: [{ content: { parts: [
            { thought: true, text: '{"intent":"record"}' },
            { text: '{"intent":"query"}' }
          ] } }]
        }), { status: 200, headers: { 'content-type': 'application/json' } });
        const clsRes = await classifyIntent('ซื้อของไหวไหม');

        window.fetch = async () => new Response(JSON.stringify({
          candidates: [{ content: { parts: [
            { thought: true, text: 'SECRET-ANALYZE' },
            { text: 'วิเคราะห์สุทธิ' }
          ] } }]
        }), { status: 200, headers: { 'content-type': 'application/json' } });
        const anaRes = await analyzeFinancialQuery('ดูเงินให้หน่อย', buildFinancialSnapshot());

        window.fetch = async () => new Response(JSON.stringify({
          candidates: [{ content: { parts: [
            { thought: true, text: 'SECRET-PROACTIVE' },
            { text: 'ข้อแนะนำสุทธิ' }
          ] } }]
        }), { status: 200, headers: { 'content-type': 'application/json' } });
        const proRes = await generateProactiveInsight({ findings: [{ id: 'D', severity: 'critical', data: { forecastAvailable: -100 } }] }, buildFinancialSnapshot(), loadAIProfile());

        return {
          collected,
          streamOk: streamRes.ok && streamRes.text.includes('คำตอบจริง') && streamRes.text.includes('ครับ') && !streamRes.text.includes('SECRET-STREAM-THOUGHT'),
          parseOk: parseRes.ok && !parseRes.fast && parseRes.payload?.amount === 120,
          clsOk: clsRes.ok && clsRes.intent === 'query',
          anaOk: anaRes.ok && anaRes.text === 'วิเคราะห์สุทธิ',
          proOk: proRes.ok && proRes.text === 'ข้อแนะนำสุทธิ',
          dbg: { collected, streamRes: streamRes.ok ? streamRes.text.slice(0, 40) : streamRes.error, parseRes, clsRes, anaRes, proRes }
        };
      } finally {
        window.fetch = realFetch;
      }
    });
    ok('กรอง thought:true ครบทุกจุด (collect/SSE/parse/classify/analyze/proactive) และไม่ทิ้งบรรทัดท้าย SSE' + (r1.collected === 'ANSWER-ONLY' && r1.streamOk && r1.parseOk && r1.clsOk && r1.anaOk && r1.proOk ? '' : ' ' + JSON.stringify(r1.dbg)), r1.collected === 'ANSWER-ONLY' && r1.streamOk && r1.parseOk && r1.clsOk && r1.anaOk && r1.proOk);

    // 2) Smart Memory bullet regex + memory permission gate
    const r2 = await pg.evaluate(() => {
      const ext = extractMemoryDirectives('สรุปแล้ว\n- @@MEMORY_ADD@@ [evergreen] ชอบกาแฟดำ\n· @@MEMORY_UPDATE@@ m1 | [temp|2027-06-01] งบเที่ยวเดือนหน้า\n- @@MEMORY_DELETE@@ m2');
      saveAIMemory([{ id: 'm-keep', text: 'ข้อมูลส่วนตัวทดสอบ', kind: 'evergreen', createdAt: new Date().toISOString() }]);
      const baseP = loadAIProfile() || {};
      const pOff = { ...baseP, permissions: { ...(baseP.permissions || {}), memory: false } };
      saveAIProfile(pOff);
      const sysOff = buildFinancialAnalystSystemPrompt(buildFinancialSnapshot(), pOff);
      const replyOff = processAiReplyForMemory('รับทราบ\n- @@MEMORY_ADD@@ [evergreen] ห้ามบันทึก', []);
      const memAfter = loadAIMemory();
      saveAIProfile({ ...pOff, permissions: { ...(pOff.permissions || {}), memory: true } });
      return {
        extOk: ext.adds.length === 1 && ext.updates.length === 1 && ext.dels.length === 1 && !ext.cleaned.includes('@@MEMORY_'),
        hasSecretInPrompt: sysOff.includes('ข้อมูลส่วนตัวทดสอบ'),
        blockedDirective: !memAfter.some(m => m.text === 'ห้ามบันทึก') && !replyOff.includes('@@MEMORY_ADD@@')
      };
    });
    ok('Smart Memory รองรับ bullet - / · และเคารพสิทธิ์ปิดความจำทั้ง prompt และบันทึกอัตโนมัติ', r2.extOk && !r2.hasSecretInPrompt && r2.blockedDirective);

    // 3) Tidy stale-edit guard + real month & targetAmount in context
    const r3 = await pg.evaluate(async () => {
      const realFetch = window.fetch.bind(window);
      saveAIMemory([
        { id: 'mt1', text: 'ข้อความใหม่ที่ผู้ใช้แก้แล้ว', kind: 'evergreen', createdAt: new Date().toISOString() },
        { id: 'mt2', text: 'ข้อความเดิมตรงกัน', kind: 'evergreen', createdAt: new Date().toISOString() }
      ]);
      applyTidyChanges([
        { op: 'update', id: 'mt1', oldText: 'ข้อความเก่า', text: 'ห้ามทับ', kind: 'evergreen' },
        { op: 'delete', id: 'mt1', oldText: 'ข้อความเก่า' },
        { op: 'update', id: 'mt2', oldText: 'ข้อความเดิมตรงกัน', text: 'อัปเดตสำเร็จ', kind: 'evergreen' }
      ]);
      const memNow = loadAIMemory();
      const guardOk = memNow.some(m => m.id === 'mt1' && m.text === 'ข้อความใหม่ที่ผู้ใช้แก้แล้ว')
        && memNow.some(m => m.id === 'mt2' && m.text === 'อัปเดตสำเร็จ');

      localStorage.setItem('vaultet_goals_v1', JSON.stringify([{ id: 'g1', name: 'ซื้อคอม', target: 25000, current: 5000 }]));
      let capturedBody = '';
      window.fetch = async (u, opts) => {
        capturedBody = String(opts?.body || '');
        return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"summary":"ok","changes":[]}' }] } }] }), { status: 200, headers: { 'content-type': 'application/json' } });
      };
      try {
        await runAiMemoryTidy();
      } finally {
        window.fetch = realFetch;
      }
      const reqJson = capturedBody ? JSON.parse(capturedBody) : null;
      const userText = reqJson?.contents?.[0]?.parts?.[0]?.text || '';
      const hasMonth = /"month"\s*:\s*"\d{4}-\d{2}"/.test(userText);
      const hasTarget = /"name"\s*:\s*"ซื้อคอม"[^}]*"target"\s*:\s*25000/.test(userText);
      return { guardOk, hasMonth, hasTarget };
    });
    ok('Tidy กันทับรายการที่ผู้ใช้เพิ่งแก้ และส่ง month/target จริงในบริบท', r3.guardOk && r3.hasMonth && r3.hasTarget);

    // 4) Fast-path hardening
    const r4 = await pg.evaluate(() => ({
      querySkipped: parseSpokenTransactionFast('ซื้อของ 5000 ไหวไหม') === null,
      taxiNoFood: (() => {
        const x = parseSpokenTransactionFast('แท็กซี่ 120');
        return x && x.amount === 120 && x.category !== 'กิน' && x.category !== 'อาหาร';
      })()
    }));
    ok('parseSpokenTransactionFast ข้ามคำถามและไม่ยัดแท็กซี่เข้าหมวดอาหาร', r4.querySkipped && r4.taxiNoFood);

    // 5) Quiet hours deferral (23:30 -> 07:00 -> 07:05 dedupe)
    const r5 = await pg.evaluate(() => {
      const RealDate = Date;
      let fakeNow = new RealDate('2027-01-02T23:30:00');
      window.Date = class extends RealDate {
        constructor(...args) { return args.length ? new RealDate(...args) : new RealDate(fakeNow.getTime()); }
        static now() { return fakeNow.getTime(); }
      };
      try {
        saveVaultetNotifications([]);
        saveVaultetNotifSettings({ enabled: true, forecast: true, quiet: true });
        const finding = { id: 'D', severity: 'critical', data: { forecastAvailable: -1200, upcoming: 2000 } };
        const states = {};
        const at2330 = addVaultetNotification(finding, states);
        const count2330 = loadVaultetNotifications().length;

        fakeNow = new RealDate('2027-01-03T07:00:00');
        const at0700 = addVaultetNotification(finding, states);
        const count0700 = loadVaultetNotifications().length;

        fakeNow = new RealDate('2027-01-03T07:05:00');
        const at0705 = addVaultetNotification(finding, states);
        const count0705 = loadVaultetNotifications().length;
        return { at2330, count2330, at0700, count0700, at0705, count0705 };
      } finally {
        window.Date = RealDate;
      }
    });
    ok('เวลาเงียบเลื่อนแจ้งเตือนตอน 23:30 มาส่งจริงตอน 07:00 และไม่ซ้ำตอน 07:05', !r5.at2330 && r5.count2330 === 0 && r5.at0700 && r5.count0700 === 1 && !r5.at0705 && r5.count0705 === 1);

    // 6) Advisor priorityScore + LIQUIDITY_FORECAST data + notificationFromFinding D/B
    const r6 = await pg.evaluate(() => {
      const f = advisorFinding('TEST', 'critical', 4, 4, 0.9, [], 'act', 'k');
      const snap = {
        ...buildFinancialSnapshot(),
        forecastToMonthEnd: { forecastAvailable: -950, upcomingPayments: 1800 },
        cash: { available: 100 }
      };
      const found = buildAdvisorFindings(snap, {});
      const liq = found.find(x => x.id === 'LIQUIDITY_FORECAST');
      const nD = notificationFromFinding({ id: 'D', severity: 'critical', data: { forecastAvailable: -950 } });
      const nB = notificationFromFinding({ id: 'B', severity: 'warning', data: { category: 'กิน', currentExpense: 3000, baseline: 1500 } });
      return {
        scoreNum: Number.isFinite(f.priorityScore) && f.priorityScore > 0,
        liqOk: !!liq && liq.data?.upcoming === 1800 && liq.data?.forecastAvailable === -950,
        nDOk: nD.body.includes('-฿950'),
        nBOk: nB.body.includes('฿3,000') && nB.body.includes('฿1,500')
      };
    });
    ok('Advisor priorityScore เป็นตัวเลขจริง LIQUIDITY_FORECAST ส่งยอดถูก และข้อความ D/B ตรงจริง', r6.scoreNum && r6.liqOk && r6.nDOk && r6.nBOk);

    // 7) Local lookup: baht amount != year, manual loan repayment excluded, mixed-type totals split
    const r7 = await pg.evaluate(() => {
      const td = todayISO();
      entries = [
        { id: 'l1', date: td, type: 'income', category: 'เงินคืนจากการยืม', amount: 1000, accountId: 'a1' },
        { id: 'l2', date: td, type: 'expense', category: 'ทดสอบผสม', amount: 300, accountId: 'a1' },
        { id: 'l3', date: td, type: 'income', category: 'ทดสอบผสม', amount: 700, accountId: 'a1' }
      ];
      const yrQ = JSON.stringify(buildLocalQueryLookup('ซื้อของ 2560 บาทไหวไหม') || '');
      const lrQ = JSON.stringify(buildLocalQueryLookup('เงินคืนจากการยืม เดือนนี้เท่าไหร่') || '');
      const mixQ = JSON.stringify(buildLocalQueryLookup('ทดสอบผสม เดือนนี้เท่าไหร่') || '');
      const yrNot2017 = !yrQ.includes('2017');
      const lrExcluded = !lrQ.includes('"total":1000');
      const mixSplit = mixQ.includes('"combinedTotal":null') && mixQ.includes('"totalsByType"');
      return { yrNot2017, lrExcluded, mixSplit };
    });
    ok('lookup ไม่เข้าใจจำนวนเงิน 2560 บาทเป็นปี ตัดคืนยืมที่จดเอง และแยกยอดเมื่อหมวดมีหลายประเภท', r7.yrNot2017 && r7.lrExcluded && r7.mixSplit);

    // 8) Portfolio unrealizedPLTHB null when holdings are unpriced
    const r8 = await pg.evaluate(() => {
      localStorage.setItem('vaultet_portfolio_open_v1', JSON.stringify([{ ticker: 'NVDA', shares: 2, cost: 8000 }]));
      localStorage.removeItem('vaultet_pf_prices_v1');
      entries = [];
      const prompt = buildFinancialAnalystSystemPrompt(buildFinancialSnapshot(), loadAIProfile());
      const okNull = prompt.includes('"unrealizedPLTHB":null');
      localStorage.removeItem('vaultet_portfolio_open_v1');
      return { okNull };
    });
    ok('พอร์ตใน prompt ส่ง unrealizedPLTHB เป็น null เมื่อหุ้นยังไม่มีราคา (ไม่ติดลบปลอม)', r8.okNull);

    // 9) Chat concurrency: clear while streaming, delete while streaming, regen blocked while busy, switchToChat, quick-input @@ACTION@@
    const r9 = await pg.evaluate(async () => {
      const realFetch = window.fetch.bind(window);
      const mkPendingStream = () => {
        let ctrlRef = null;
        let aborted = false;
        const stream = new ReadableStream({
          start(c) { ctrlRef = c; }
        });
        const enc = new TextEncoder();
        return {
          stream,
          push(txt) { try { ctrlRef.enqueue(enc.encode(txt)); } catch (_) {} },
          close() { try { ctrlRef.close(); } catch (_) {} },
          markAborted() { aborted = true; },
          get aborted() { return aborted; }
        };
      };

      // 9a) Clear while streaming doesn't resurrect partial text
      const s1 = mkPendingStream();
      window.fetch = async (u, opts) => {
        if (opts?.signal) opts.signal.addEventListener('abort', () => s1.markAborted());
        return new Response(s1.stream, { status: 200, headers: { 'content-type': 'text/event-stream' } });
      };
      createNewChat('แชทล้าง');
      const inp = document.getElementById('aiChatInput');
      inp.value = 'คำถามทดสอบล้าง';
      inp.dispatchEvent(new Event('input'));
      document.getElementById('aiChatSendBtn').click();
      await new Promise(r => setTimeout(r, 40));
      s1.push('data: {"candidates":[{"content":{"parts":[{"text":"ข้อความค้างระหว่างสตรีม"}]}}]}\n\n');
      await new Promise(r => setTimeout(r, 40));
      document.getElementById('clearAiChatBtn').click();
      await new Promise(r => setTimeout(r, 80));
      const clearedEmpty = loadAIChatHistory().length === 0 && !inp.disabled && !aiChatBusy;

      // 9b) Delete streaming chat aborts and unlocks input
      const s2 = mkPendingStream();
      window.fetch = async (u, opts) => {
        if (opts?.signal) opts.signal.addEventListener('abort', () => s2.markAborted());
        return new Response(s2.stream, { status: 200, headers: { 'content-type': 'text/event-stream' } });
      };
      const delChat = createNewChat('แชทลบ');
      inp.value = 'คำถามทดสอบลบ';
      inp.dispatchEvent(new Event('input'));
      document.getElementById('aiChatSendBtn').click();
      await new Promise(r => setTimeout(r, 40));
      // regen blocked while busy
      const histBeforeRegen = loadAIChatHistory().length;
      await regenerateLastReply([], 'ห้ามรันซ้อน');
      const regenBlocked = loadAIChatHistory().length === histBeforeRegen;
      deleteChat(delChat.id);
      await new Promise(r => setTimeout(r, 60));
      const deletedOk = s2.aborted && !aiChatBusy && !inp.disabled;

      // 9c) switchToChat clears editing input + background completion marks unread/notice
      const chatA = createNewChat('แชทเอ');
      saveAIChatHistory([{ role: 'user', text: 'ข้อความตั้งต้น A' }]);
      const chatB = createNewChat('แชทบี');
      saveAIChatHistory([{ role: 'user', text: 'ข้อความตั้งต้น B' }]);
      switchToChat(chatA.id);
      aiChatEditingIndex = 0;
      inp.value = 'ข้อความค้างแก้';
      document.getElementById('aiChatError').style.display = 'block';
      switchToChat(chatB.id);
      const switchCleared = aiChatEditingIndex === null && inp.value === '' && document.getElementById('aiChatError').style.display === 'none';

      const s3 = mkPendingStream();
      window.fetch = async () => new Response(s3.stream, { status: 200, headers: { 'content-type': 'text/event-stream' } });
      switchToChat(chatA.id);
      inp.value = 'ถามพื้นหลัง';
      inp.dispatchEvent(new Event('input'));
      document.getElementById('aiChatSendBtn').click();
      await new Promise(r => setTimeout(r, 40));
      switchToChat(chatB.id);
      s3.push('data: {"candidates":[{"finishReason":"STOP","content":{"parts":[{"text":"คำตอบที่เสร็จขณะอยู่ห้องอื่นยาวพอที่จะแสดงผลได้อย่างครบถ้วนและปลอดภัย"}]}}]}\n\n');
      s3.close();
      await new Promise(r => setTimeout(r, 150));
      const bgDone = !aiChatBusy && loadAllChats().activeId === chatB.id && !!document.getElementById('aiCompletionNotice')?.classList.contains('show');

      // 9d) Quick-input query attaches @@ACTION@@ card
      window.fetch = async (u, opts) => {
        const body = String(opts?.body || '');
        if (body.includes('ตัวจัดประเภทข้อความ')) {
          return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"intent":"query"}' }] } }] }), { status: 200, headers: { 'content-type': 'application/json' } });
        }
        return new Response(JSON.stringify({
          candidates: [{ content: { parts: [{ text: 'จัดให้ครับ\n@@ACTION@@ {"type":"add_entry","entryType":"expense","category":"กิน","amount":55,"date":"' + todayISO() + '","note":"ข้าว"}' }] } }]
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      };
      const qInp = document.getElementById('aiInputText');
      qInp.value = 'จดข้าว 55 บาท แล้ววิเคราะห์ให้ที';
      document.getElementById('aiProcessBtn').click();
      await new Promise(r => setTimeout(r, 150));
      const histQuick = loadAIChatHistory();
      const lastMsg = histQuick[histQuick.length - 1];
      const quickHasAction = !!lastMsg && Array.isArray(lastMsg.actions) && lastMsg.actions.length === 1;
      window.fetch = realFetch;
      return { clearedEmpty, regenBlocked, deletedOk, switchCleared, bgDone, quickHasAction };
    });
    ok('ล้าง/ลบแชทระหว่างสตรีมไม่ค้าง กัน regen ซ้อน switchToChat เคลียร์ช่อง แจ้งเตือนเบื้องหลัง และ quick-input ออกการ์ดได้', r9.clearedEmpty && r9.regenBlocked && r9.deletedOk && r9.switchCleared && r9.bgDone && r9.quickHasAction);

    ok('ไม่มี error หรือ native dialog', errs.length === 0 && native.n === 0);
    await ctx.close();
  }

  // === ชุดที่ 2: Service Worker atomic update (vaultet-shell-v9) ===
  {
    const ctx = await b.newContext({ viewport: { width: 380, height: 820 }, serviceWorkers: 'allow' });
    const pg = await ctx.newPage();
    await pg.goto(url);
    await pg.waitForFunction(() => navigator.serviceWorker.controller || false, null, { timeout: 8000 }).catch(async () => { await pg.reload(); });
    await pg.waitForTimeout(1500);
    const before = await pg.evaluate(async () => {
      const ks = await caches.keys();
      const c = await caches.open('vaultet-shell-v9');
      const keys = (await c.keys()).map(x => new URL(x.url).pathname);
      const html = await (await c.match('./index.html')).text();
      return { hasV9: ks.includes('vaultet-shell-v9'), has180: keys.includes('/icon-d-180.png'), isDs154: html.includes('?v=ds154') };
    });
    // จำลอง HTML ใหม่โหลดผ่านแต่ไฟล์ ?v=ds999 พัง -> index.html เก่าใน cache ต้องไม่ถูกเขียนทับ
    swServeNewHtml = true;
    swFailAsset = true;
    await pg.goto(url).catch(() => {});
    await pg.waitForTimeout(700);
    swServeNewHtml = false;
    swFailAsset = false;
    const after = await pg.evaluate(async () => {
      const c = await caches.open('vaultet-shell-v9');
      const html = await (await c.match('./index.html')).text();
      return { stillDs154: html.includes('?v=ds154'), hasBroken: html.includes('NEW-BROKEN-HTML') };
    });
    ok('sw.js vaultet-shell-v9 แคช icon-d-180 และไม่ทับ index.html เมื่อไฟล์ใหม่โหลดไม่ครบ', before.hasV9 && before.has180 && before.isDs154 && after.stillDs154 && !after.hasBroken);
    await ctx.close();
  }

  console.log('no js errors');
  await b.close();
  srv.close();
})().catch(e => { console.log('FAIL exception ' + e.message); process.exit(1); });
