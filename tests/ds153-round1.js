// ชุดทดสอบ ds153 (รอบที่ 1): ความปลอดภัยข้อมูล/Drive/Restore, เพดาน OpenRouter, บัค ** ของ AI, ความถูกต้องทางบัญชี, escapeHtml และหน้าล็อก PIN
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const srv = http.createServer((q, s) => {
  let p = q.url.split('?')[0]; if (p === '/') p = '/index.html';
  const f = path.join(root, p);
  fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); s.end(d); });
});
const ok = (n, c) => console.log((c ? 'PASS ' : 'FAIL ') + n);

(async () => {
  await new Promise(r => srv.listen(8193, r));
  const b = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), args: ['--no-sandbox'] });
  const url = 'http://localhost:8193/index.html';
  const T = require('./tlib.js');

  // === ชุดที่ 1: ความปลอดภัย, บัญชี, พอร์ต, AI, OpenRouter, Drive/Restore ===
  {
    const ctx = await b.newContext({ viewport: { width: 380, height: 820 }, serviceWorkers: 'block' });
    await ctx.route(/accounts\.google\.com|fonts\.|generativelanguage\.googleapis\.com|openrouter\.ai|api\.twelvedata\.com|open\.er-api\.com/, r => r.abort());
    await ctx.addInitScript(() => {
      if (localStorage.getItem('__s')) return;
      localStorage.setItem('__s', '1');
      localStorage.setItem('finance_tracker_accounts_v1', JSON.stringify([
        { id: 'a1', name: 'กสิกร', initialBalance: 1000 },
        { id: 'a2', name: 'กรุงไทย', initialBalance: 500 }
      ]));
    });
    const pg = await ctx.newPage();
    const errs = [];
    pg.on('pageerror', e => errs.push(e.message));
    const native = T.watchNative(pg);
    await pg.goto(url);
    await pg.waitForTimeout(900);

    // 1) escapeHtml & profile photo validation
    const r1 = await pg.evaluate(() => {
      const esc = escapeHtml('a" onclick=\'x\' <b&>');
      const badPhoto = vaultetProfilePhoto.set('x" onerror="alert(1)');
      localStorage.setItem('vaultet_profile_photo_v1', 'javascript:alert(1)');
      const gotBad = vaultetProfilePhoto.get();
      localStorage.removeItem('vaultet_profile_photo_v1');
      return { esc, badPhoto, gotBad };
    });
    ok('escapeHtml กันเครื่องหมายคำพูดคู่/เดี่ยว และรูปโปรไฟล์กันค่าแปลกปลอม', r1.esc === 'a&quot; onclick=&#39;x&#39; &lt;b&amp;&gt;' && !r1.badPhoto && r1.gotBad === '');

    // 2) Real calendar date validation
    const r2 = await pg.evaluate(() => ({
      badIso: isValidISODate('2026-02-31'),
      goodIso: isValidISODate('2026-02-28'),
      badLbl: vaultetDateLabel('2026-02-31')
    }));
    ok('isValidISODate และ vaultetDateLabel ปฏิเสธวันที่ไม่มีจริง (2026-02-31)', r2.badIso === false && r2.goodIso === true && r2.badLbl === '');

    // 3) AI bold markdown reply check
    const r3 = await pg.evaluate(() => ({
      validBold: isUsableAiChatReply('ตอนนี้คุณเหลือเงินใช้ได้อีก **฿4,500**', null),
      oddBold: isUsableAiChatReply('ตอนนี้คุณเหลือเงินใช้ได้อีก **', null),
      openParen: isUsableAiChatReply('ตอนนี้คุณเหลือเงิน (', null)
    }));
    ok('isUsableAiChatReply รับคำตอบที่ลงท้ายด้วย **...** แต่ยังกัน ** ค้าง/วงเล็บเปิด', r3.validBold === true && r3.oddBold === false && r3.openParen === false);

    // 4) OpenRouter fail-closed cap & single call per fetchGeminiWithRetry
    const r4 = await pg.evaluate(async () => {
      const realFetch = window.fetch.bind(window);
      let orChatCalls = 0;
      window.fetch = (u, opts) => {
        const s = String(u);
        if (s.includes('openrouter.ai/api/v1/key')) return Promise.resolve(new Response('err', { status: 500 }));
        if (s.includes('openrouter.ai/api/v1/chat/completions')) { orChatCalls++; return Promise.resolve(new Response('err', { status: 500 })); }
        return realFetch(u, opts);
      };
      try {
        vaultetOR.setKey('sk-or-test');
        vaultetOR.setModel('openai/gpt-mini');
        localStorage.removeItem('vaultet_or_usage_v1');
        vaultetOR.setCaps(5, 0);
        const blockedRes = await vaultetOR.call('{"contents":[{"role":"user","parts":[{"text":"hi"}]}]}', { kind: 'chat', stream: false });
        const blockedByCap = blockedRes === null && orChatCalls === 0;

        vaultetOR.setCaps(0, 0);
        orChatCalls = 0;
        geminiCooldownUntil = Date.now() + 60000;
        localStorage.setItem('finance_tracker_ai_apikeys_v1', JSON.stringify([]));
        await fetchGeminiWithRetry(k => 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=' + k, { method: 'POST', body: '{"contents":[{"role":"user","parts":[{"text":"hi"}]}]}' }, 0, { kind: 'chat' });
        const singleTry = orChatCalls === 1;
        return { blockedByCap, singleTry, orChatCalls };
      } finally {
        window.fetch = realFetch;
        vaultetOR.setKey(''); vaultetOR.setModel(''); vaultetOR.setCaps(0, 0); geminiCooldownUntil = 0;
      }
    });
    ok('OpenRouter ปิดการใช้เมื่อเช็กเพดานไม่ผ่าน และไม่ยิงซ้ำเกิน 1 ครั้งต่อคำขอ', r4.blockedByCap && r4.singleTry);

    // 5) AI Action sanitize + กยศ. undo
    const r5 = await pg.evaluate(() => {
      debts = []; saveDebts();
      const badRec = sanitizeAiAction({ type: 'add_recurring', name: 'x', amount: 100, category: 'กิน', nextDueDate: '2026-02-31' });
      const sellEntry = { id: 'esell1', type: 'income', category: WITHDRAW_CAT, amount: 500, date: todayISO(), accountId: 'a1', sellTicker: 'QQQM' };
      entries.push(sellEntry);
      const badDelSell = sanitizeAiAction({ type: 'delete_entry', id: 'esell1' });
      entries = entries.filter(e => e.id !== 'esell1');

      const addAct = sanitizeAiAction({ type: 'add_entry', entryType: 'income', category: 'กยศ.', amount: 3000, date: todayISO() });
      const exec = executeAiAction(addAct);
      const debtAfterAdd = findStudentLoanDebt()?.outstandingBalance || 0;
      undoAiAction(exec.undo);
      const debtAfterUndo = findStudentLoanDebt()?.outstandingBalance || 0;
      return { badRec: badRec === null, badDelSell: badDelSell === null, execOk: exec.ok, debtAfterAdd, debtAfterUndo };
    });
    ok('AI action กันวันที่หลอก/ขายหุ้น และย้อนกลับ กยศ. ลดหนี้คืนถูกต้อง', r5.badRec && r5.badDelSell && r5.execOk && r5.debtAfterAdd === 3000 && r5.debtAfterUndo === 0);

    // 6) Student loan note edit after repayment + debt over-repayment clamp + set debt to 0
    const r6 = await pg.evaluate(() => {
      debts = []; saveDebts();
      const c1 = commitEntry({ type: 'income', category: 'กยศ.', amount: 3000, date: todayISO(), accountId: 'a1', note: 'งวด 1' });
      const d = findStudentLoanDebt();
      addDebtHistory(d.id, 'repayment', 2000, 'คืนบางส่วน');
      const beforeNoteEdit = findStudentLoanDebt().outstandingBalance;
      commitEntry({ type: 'income', category: 'กยศ.', amount: 3000, date: todayISO(), accountId: 'a1', note: 'แก้โน้ตเฉยๆ', editingId: c1.entry.id });
      const afterNoteEdit = findStudentLoanDebt().outstandingBalance;

      // Over-repayment clamps recorded history amount to actual balance (1000)
      addDebtHistory(d.id, 'repayment', 9999, 'จ่ายเกิน');
      const clampedHistAmt = findStudentLoanDebt().history[0].amount;
      const balAfterOver = findStudentLoanDebt().outstandingBalance;

      // Setting debt balance to 0 via UI button
      setDebtBalance(d.id, 500, 'ตั้งยอด');
      renderDebtsManageList();
      document.getElementById('debtActionSelect').value = d.id;
      document.getElementById('debtActionType').value = 'set';
      document.getElementById('debtActionAmount').value = '0';
      document.getElementById('debtActionNote').value = 'ปิดหนี้';
      document.getElementById('debtActionSubmitBtn').click();
      const balAfterSetZero = findStudentLoanDebt().outstandingBalance;
      return { beforeNoteEdit, afterNoteEdit, clampedHistAmt, balAfterOver, balAfterSetZero };
    });
    ok('แก้โน้ต กยศ. ไม่ทำหนี้เด้ง, จ่ายหนี้เกินจำยอดจริง, และแก้ยอดหนี้เป็น 0 ได้', r6.beforeNoteEdit === 1000 && r6.afterNoteEdit === 1000 && r6.clampedHistAmt === 1000 && r6.balAfterOver === 0 && r6.balAfterSetZero === 0);

    // 7) Loan edit remaining balance to 0
    const r7 = await pg.evaluate(() => {
      loans = []; saveLoans();
      const l = commitLoan({ person: 'บีม', amount: 500, accountId: 'a1' });
      const edited = commitLoan({ person: 'บีม', amount: 0, accountId: 'a1', editingId: l.loan.id });
      return { ok: edited.ok, out: loanOutstanding(edited.loan) };
    });
    ok('แก้ไขยอดคงเหลือเงินให้ยืมเป็น 0 ได้สำเร็จ', r7.ok === true && r7.out === 0);

    // 8) Account deletion preserves initialBalance, migrates adjustments & recurring, drops self-transfer
    const r8 = await pg.evaluate(() => {
      accounts = [{ id: 'a1', name: 'กสิกร', initialBalance: 1000 }, { id: 'a2', name: 'กรุงไทย', initialBalance: 500 }];
      saveAccounts();
      entries = [{ id: 'tr1', type: 'transfer', fromAccountId: 'a2', toAccountId: 'a1', amount: 300, date: todayISO(), note: 'โอน' }];
      saveEntries();
      loans = [{ id: 'l1', person: 'ก้อง', amount: 200, date: todayISO(), accountId: 'a2', repayments: [], adjustments: [{ id: 'adj1', amount: 50, date: todayISO(), accountId: 'a2', note: '' }] }];
      saveLoans();
      recurringExpenses = [{ id: 'rec1', name: 'เน็ต', amount: 300, category: 'กิน', accountId: 'a2', frequency: 'monthly', nextDueDate: todayISO(), startDate: todayISO(), status: 'active' }];
      saveRecurring();
      renderAccountsManageList();
      document.getElementById('accountsOverlay').classList.add('open');
      return getTotalMoneyAllAccounts();
    });
    await pg.click('#accountsManageList .delete-acc-btn[data-id="a2"]');
    await T.dlgOK(pg);
    await pg.waitForTimeout(250);
    const r8After = await pg.evaluate(() => ({
      totalBefore: null,
      totalAfter: getTotalMoneyAllAccounts(),
      initA1: accounts[0].initialBalance,
      selfTransferCount: entries.filter(e => e.type === 'transfer' && e.fromAccountId === e.toAccountId).length,
      adjAcc: loans[0].adjustments[0].accountId,
      recAcc: recurringExpenses[0].accountId
    }));
    ok('ลบบัญชีโอนยอดตั้งต้น ย้าย adjustments/บิลประจำ และไม่ทิ้งรายการโอนเข้าตัวเอง', r8After.totalAfter === r8 && r8After.initA1 === 1500 && r8After.selfTransferCount === 0 && r8After.adjAcc === 'a1' && r8After.recAcc === 'a1');
    await pg.evaluate(() => document.getElementById('accountsOverlay').classList.remove('open'));

    // 9) getSavedByCategory(through) & goal withdrawal doesn't drain Emergency Fund
    const r9 = await pg.evaluate(() => {
      entries = [
        { id: 's1', type: 'saving', category: 'เงินสำรองฉุกเฉิน', amount: 10000, date: todayISO(), accountId: 'a1' },
        { id: 's2', type: 'saving', category: 'เป้าหมาย', amount: 4000, date: todayISO(), accountId: 'a1', goalId: 'g1' },
        { id: 'w1', type: 'income', category: WITHDRAW_CAT, amount: 2000, date: todayISO(), accountId: 'a1', goalId: 'g1' },
        { id: 's3', type: 'saving', category: 'เงินสำรองฉุกเฉิน', amount: 5000, date: addDaysISO(todayISO(), 10), accountId: 'a1' }
      ];
      saveEntries();
      const todayMap = getSavedByCategory(todayISO());
      const allMap = getSavedByCategory();
      return { emToday: todayMap['เงินสำรองฉุกเฉิน'], goalToday: todayMap['เป้าหมาย'], emAll: allMap['เงินสำรองฉุกเฉิน'] };
    });
    ok('getSavedByCategory กรองวันที่อนาคต และถอนเป้าหมายไม่ไปหักเงินสำรองฉุกเฉิน', r9.emToday === 10000 && r9.goalToday === 2000 && r9.emAll === 15000);

    // 10) Portfolio opening balance doesn't subtract from goals & supports ลงทุนหุ้น
    const r10 = await pg.evaluate(() => {
      entries = [{ id: 'gs1', type: 'saving', category: 'เป้าหมาย', amount: 3000, date: todayISO(), accountId: 'a1', goalId: 'g1' }];
      saveEntries();
      localStorage.setItem('vaultet_goals_v1', JSON.stringify([{ id: 'g1', name: 'ทริป', target: 5000, saved: 0 }]));
      localStorage.setItem('vaultet_portfolio_open_v1', JSON.stringify([{ id: 'op1', ticker: 'QQQM', shares: 1, cost: 5000, date: todayISO() }]));
      localStorage.removeItem('vaultet_portfolio_sells_v1');
      const pf = vaultetPortfolioSummary();
      const assets = vaultetAssets();
      openForm(null);
      setFormType('saving');
      selectedCategory = 'ลงทุนหุ้น';
      renderCatGrid();
      const investShown = document.getElementById('investFields').style.display === 'block';
      closeForm();
      localStorage.removeItem('vaultet_portfolio_open_v1');
      return { pfCost: pf.cost, pfEntryCost: pf.entryCost, goalsHeld: assets.goals, investShown };
    });
    ok('พอร์ตหุ้นรองรับหมวด "ลงทุนหุ้น" และยอดยกมาไม่หักเงินเป้าหมายในสินทรัพย์รวม', r10.pfCost === 5000 && r10.pfEntryCost === 0 && r10.goalsHeld === 3000 && r10.investShown);

    // 11) rsReplace blocks empty localStorage: {} & Drive first connect on non-empty device asks before overwriting
    const r11 = await pg.evaluate(() => {
      promptRestore({ exportedAt: new Date().toISOString(), entries: [], appState: { localStorage: {} } }, 'ว่าง');
      const disabled = document.getElementById('rsReplace').disabled;
      document.getElementById('rsCancel').click();
      return { disabled };
    });
    ok('โหมดแทนที่ทั้งหมดปิดปุ่มเมื่อไฟล์มี appState.localStorage ว่างเปล่า', r11.disabled === true);

    const driveChoicePromise = await pg.evaluate(() => {
      window.__r11RealFetch = window.fetch.bind(window);
      window.__r11RealGoogle = window.google;
      window.__r11Uploads = 0;
      window.google = { accounts: { oauth2: { initTokenClient: (cfg) => {
        const cli = { callback: cfg.callback, requestAccessToken: () => setTimeout(() => cli.callback({ access_token: 'tok_r11', expires_in: 3600 }), 10) };
        return cli;
      } } } };
      window.fetch = (u, opts) => {
        const s = String(u);
        if (s.includes('drive/v3/files?q=')) return Promise.resolve(new Response(JSON.stringify({ files: [{ id: 'f_exist', modifiedTime: '2026-12-31T10:00:00Z', size: '5000' }] }), { status: 200, headers: { 'content-type': 'application/json' } }));
        if (s.includes('upload/drive/v3/files')) { window.__r11Uploads++; return Promise.resolve(new Response(JSON.stringify({ id: 'f_exist' }), { status: 200 })); }
        return window.__r11RealFetch(u, opts);
      };
      localStorage.setItem(GDRIVE_CLIENT_ID_KEY, 'cid_r11');
      localStorage.removeItem(GDRIVE_FILE_ID_KEY);
      gdriveTokenClient = null; gdriveAccessToken = null; gdriveAccessTokenExpiry = 0;
      entries = [{ id: 'loc1', type: 'expense', category: 'กิน', amount: 50, date: todayISO(), accountId: 'a1' }];
      saveEntries();
      refreshGDriveStatus();
      document.getElementById('gdriveConnectBtn').click();
      return true;
    });
    await pg.waitForSelector('.v-dlg', { timeout: 4000 });
    const r11Drive = await pg.evaluate(() => {
      const txt = document.querySelector('.v-dlg')?.innerText || '';
      const uploads = window.__r11Uploads;
      return { asked: txt.includes('พบไฟล์สำรองเดิมบน Google Drive') && uploads === 0 };
    });
    await T.dlgCancel(pg);
    await pg.evaluate(() => {
      if (window.__r11RealFetch) window.fetch = window.__r11RealFetch;
      if (window.__r11RealGoogle) window.google = window.__r11RealGoogle;
    });
    ok('เชื่อม Drive ครั้งแรกจากเครื่องที่มีข้อมูลไม่ทับไฟล์เดิมเงียบๆ แต่ถามก่อน', driveChoicePromise && r11Drive.asked);
    ok('ไม่มี native dialog และไม่มี JS error ในชุดที่ 1', native.n === 0 && errs.length === 0);
    await ctx.close();
  }

  // === ชุดที่ 2: PIN Lock — scroll unlock, Forgot-PIN visible under vBootLock, z-index & back guard ===
  {
    const ctx = await b.newContext({ viewport: { width: 380, height: 820 }, serviceWorkers: 'block' });
    await ctx.route(/accounts\.google\.com|fonts\./, r => r.abort());
    await ctx.addInitScript(() => {
      if (localStorage.getItem('__s')) return;
      localStorage.setItem('__s', '1');
      const H = (s, salt) => {
        let a = 0xdeadbeef, b = 0x41c6ce57; const t = salt + '|' + s;
        for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
        a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
        b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
        return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
      };
      localStorage.setItem('vlock_v1', JSON.stringify({ on: true, salt: 's1', pin: H('123456', 's1'), q: 'สีที่ชอบ', a: H('green', 's1') }));
    });
    const pg = await ctx.newPage();
    const errs = [];
    pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(url);
    await pg.waitForTimeout(500);

    // Back button while locked must NOT close a background modal
    await pg.evaluate(() => document.getElementById('accountsOverlay').classList.add('open'));
    const backBlocked = await pg.evaluate(() => {
      const res = window.vaultetBackStep();
      const stillOpen = document.getElementById('accountsOverlay').classList.contains('open');
      document.getElementById('accountsOverlay').classList.remove('open');
      return !res && stillOpen;
    });
    ok('ปุ่มย้อนกลับขณะล็อก PIN ไม่แอบปิดหน้าต่างด้านหลัง', backBlocked);

    // Forgot-PIN within first 8s (#vBootLock active) shows visible dialog ABOVE lock overlay
    await pg.click('#lockForgot');
    await pg.waitForSelector('.v-dlg-back', { timeout: 3000 });
    const forgotState = await pg.evaluate(() => {
      const d = document.querySelector('.v-dlg-back');
      const cs = getComputedStyle(d);
      const lockZ = Number(getComputedStyle(document.getElementById('vLockOverlay')).zIndex);
      return { vis: cs.visibility, dlgZ: Number(cs.zIndex), lockZ, hasBoot: !!document.getElementById('vBootLock') };
    });
    await T.dlgCancel(pg);
    await pg.waitForTimeout(200);
    ok('กด "ลืมรหัส?" ระหว่างล็อกตอนเปิดแอป กล่องกู้รหัสมองเห็นได้และอยู่เหนือหน้าล็อก', forgotState.vis === 'visible' && forgotState.dlgZ > forgotState.lockZ);

    // Unlock via PIN must clear body.v-scroll-locked
    await pg.fill('#lockPin', '123456');
    await pg.waitForTimeout(300);
    const unlocked = await pg.evaluate(() => ({
      lockHidden: getComputedStyle(document.getElementById('vLockOverlay')).display === 'none',
      scrollUnlocked: !document.body.classList.contains('v-scroll-locked'),
      dlgZBelowLock: (() => {
        const tmp = document.createElement('div'); tmp.className = 'v-dlg-back'; document.body.appendChild(tmp);
        const z = Number(getComputedStyle(tmp).zIndex); tmp.remove(); return z < 99999;
      })(),
      toastZBelowLock: Number(getComputedStyle(document.getElementById('toast')).zIndex) < 99999
    }));
    ok('ปลดล็อก PIN แล้วปลด v-scroll-locked ทันที และกล่องปกติ/toast อยู่ใต้หน้าล็อก', unlocked.lockHidden && unlocked.scrollUnlocked && unlocked.dlgZBelowLock && unlocked.toastZBelowLock && errs.length === 0);
    await ctx.close();
  }

  console.log('no js errors');
  await b.close();
  srv.close();
})().catch(e => { console.log('FAIL exception ' + e.message); process.exit(1); });
