// ชุดทดสอบ ds155 (รอบที่ 3): ฟอร์มงบ, บิลประจำ endDate/startDate, toCents, selectedGoalId, mergeCategories/Want, รายงาน, เควสออม, เสียง, ตั้งค่า/โปรไฟล์, FINANCE_KEYS และ CSS
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, s) => {
  let p = (q.url || '/').split('?')[0]; if (p === '/') p = '/index.html';
  const f = path.join(root, p);
  fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); s.end(d); });
});
const ok = (n, c) => console.log((c ? 'PASS ' : 'FAIL ') + n);

(async () => {
  await new Promise(r => srv.listen(8195, r));
  const b = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), args: ['--no-sandbox'] });
  const url = 'http://localhost:8195/index.html';
  const T = require('./tlib.js');

  const ctx = await b.newContext({ viewport: { width: 380, height: 820 }, serviceWorkers: 'block' });
  await ctx.route(/accounts\.google\.com|fonts\.|generativelanguage\.googleapis\.com|openrouter\.ai|api\.twelvedata\.com|open\.er-api\.com/, r => r.abort());
  await ctx.addInitScript(() => {
    if (localStorage.getItem('__s')) return;
    localStorage.setItem('__s', '1');
    localStorage.setItem('finance_tracker_accounts_v1', JSON.stringify([{ id: 'a1', name: 'กสิกร', initialBalance: 5000 }]));
    localStorage.setItem('finance_tracker_ai_apikeys_v1', JSON.stringify(['AIza-test-key']));
    localStorage.setItem('vaultet_goals_v1', JSON.stringify([{ id: 'g1', name: 'ซื้อคอม', target: 10000, saved: 0 }]));
    localStorage.setItem('vaultet_user_profile_v1', JSON.stringify({ nickname: 'Han' }));
    // Mock MediaRecorder / getUserMedia / speechSynthesis for voice concurrency tests
    let gumCount = 0, stoppedTracks = 0;
    window.__voiceStats = () => ({ gumCount, stoppedTracks });
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: () => new Promise(res => {
          gumCount++;
          setTimeout(() => res({ getTracks: () => [{ stop: () => { stoppedTracks++; } }] }), 60);
        })
      }
    });
    window.MediaRecorder = class {
      constructor() { this.state = 'inactive'; this._l = {}; }
      static isTypeSupported() { return true; }
      addEventListener(k, fn) { (this._l[k] = this._l[k] || []).push(fn); }
      start() { this.state = 'recording'; }
      stop() { this.state = 'inactive'; (this._l.stop || []).forEach(fn => fn()); }
    };
    let speakCalls = 0, cancelCalls = 0;
    window.__ttsStats = () => ({ speakCalls, cancelCalls });
    window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => [{ lang: 'th-TH', name: 'Thai' }],
        speak: () => { speakCalls++; },
        cancel: () => { cancelCalls++; }
      }
    });
  });

  const pg = await ctx.newPage();
  const errs = [];
  pg.on('pageerror', e => errs.push(e.message));
  const native = T.watchNative(pg);
  await pg.goto(url);
  await pg.waitForTimeout(900);

  // 1) Budget form: blank != 0, edit duplicate clash blocked, deleting other preserves editing, buffer-only dashboard
  const r1 = await pg.evaluate(() => {
    const mk = monthKey(todayISO());
    budgets = [
      normalizeBudget({ id: 'b1', kind: 'expense', category: 'กิน', categories: ['กิน'], amount: 3000, month: mk }),
      normalizeBudget({ id: 'b2', kind: 'expense', category: 'เดินทาง', categories: ['เดินทาง'], amount: 1500, month: mk })
    ];
    saveBudgets();
    openBudgetManager();

    // 1a) Blank amount must not create a ฿0 budget
    document.getElementById('openBudgetFormBtn').click();
    const cbOther = document.querySelector('#budgetCategoryInput input[value="อื่นๆ"]') || document.querySelector('#budgetCategoryInput input:not([value="กิน"]):not([value="เดินทาง"])');
    if (cbOther) cbOther.checked = true;
    document.getElementById('budgetAmountInput').value = '';
    document.getElementById('saveBudgetBtn').click();
    const blankRejected = budgets.length === 2;

    // 1b) Editing b1 and changing its category to เดินทาง (same key as b2) must clash & not duplicate
    document.querySelector('.budget-edit-btn[data-id="b1"]').click();
    document.querySelectorAll('#budgetCategoryInput input').forEach(x => { x.checked = x.value === 'เดินทาง'; });
    document.getElementById('budgetAmountInput').value = '2000';
    document.getElementById('saveBudgetBtn').click();
    const clashBlocked = budgets.length === 2 && budgets.find(x => x.id === 'b1').categories[0] === 'กิน';

    // 1c) Buffer-only dashboard shows buffer remaining, not "ออมแล้ว ฿0"
    budgets = []; saveBudgets();
    localStorage.setItem('vaultet_buffer_v1', JSON.stringify({ months: { [mk]: 2000 }, swept: {} }));
    renderBudgetDashboard();
    const remTxt = document.getElementById('budgetDashboardRemaining').textContent;
    const subTxt = document.getElementById('budgetDashboardSub').textContent;
    const bufOk = remTxt.includes('2,000') && subTxt.includes('ใช้ไปนอกงบ') && !subTxt.includes('ออมแล้ว');
    localStorage.removeItem('vaultet_buffer_v1');
    document.getElementById('closeBudgetBtn').click();
    return { blankRejected, clashBlocked, bufOk };
  });
  ok('งบประมาณกันช่องว่างเป็น ฿0 กันแก้ทับหมวดซ้ำ และแสดงการ์ดเงินสำรองอย่างเดียวถูกต้อง', r1.blankRejected && r1.clashBlocked && r1.bufOk);

  // 2) Recurring endDate enforcement in active/upcoming/forecast
  const r2 = await pg.evaluate(() => {
    const td = todayISO();
    const pastEnd = addDaysISO(td, -5);
    const soonEnd = addDaysISO(td, 10);
    recurringExpenses = [
      { id: 'rec-ended', name: 'คอร์สจบแล้ว', amount: 500, category: 'กิน', accountId: 'a1', frequency: 'monthly', startDate: pastEnd, nextDueDate: addDaysISO(td, 2), endDate: pastEnd, status: 'active' },
      { id: 'rec-cap', name: 'ผ่อน 2 งวด', amount: 400, category: 'กิน', accountId: 'a1', frequency: 'weekly', startDate: td, nextDueDate: addDaysISO(td, 1), endDate: soonEnd, status: 'active' }
    ];
    saveRecurring();
    const activeIds = getActiveRecurring().map(r => r.id);
    const fc = getForecastOccurrences(addDaysISO(td, 60)).filter(o => o.recurringId === 'rec-cap');
    recurringExpenses = []; saveRecurring();
    return {
      endedExcluded: !activeIds.includes('rec-ended') && activeIds.includes('rec-cap'),
      forecastCapped: fc.length === 2 && fc.every(o => o.date <= soonEnd)
    };
  });
  ok('ค่าใช้จ่ายประจำที่เลย endDate ไม่โผล่ใน active/upcoming และ forecast หยุดตาม endDate', r2.endedExcluded && r2.forecastCapped);

  // 3) toCents precision + buffer/budget cent math
  const r3 = await pg.evaluate(() => {
    const c1 = toCents(1.005);
    const c2 = toCents(NaN);
    const mk = monthKey(todayISO());
    localStorage.setItem('vaultet_buffer_v1', JSON.stringify({ months: { [mk]: 100.3 }, swept: { [mk]: 0.2 } }));
    const bf = getBufferInfo(mk);
    localStorage.removeItem('vaultet_buffer_v1');
    return { c1, c2, rem: bf.remaining };
  });
  ok('toCents ปัด 1.005 แม่น กัน NaN และยอดคงเหลือ buffer ไม่มีเศษ floating point', r3.c1 === 101 && r3.c2 === 0 && r3.rem === 100.1);

  // 4) Stale selectedGoalId cleared on template/freq chips + mergeCategories kind scope + Want ids != []
  const r4 = await pg.evaluate(() => {
    const td = todayISO(), mk = monthKey(td);
    entries = [
      { id: 'f1', type: 'saving', category: 'เงินออม', amount: 500, date: td, accountId: 'a1', note: 'ออมประจำ' },
      { id: 'f2', type: 'saving', category: 'เงินออม', amount: 500, date: addDaysISO(td, -1), accountId: 'a1', note: 'ออมประจำ' }
    ];
    openForm(null);
    setFormType('saving');
    selectedCategory = GOAL_CAT;
    selectedGoalId = 'g1';
    const freqBtn = document.querySelector('#freqRow [data-freq-i]');
    if (freqBtn) freqBtn.click();
    const freqCleared = selectedGoalId === '';

    localStorage.setItem('vaultet_templates_v1', JSON.stringify([{ id: 't1', name: 'ออมเร็ว', type: 'saving', category: 'เงินออม', amount: 300, note: '' }]));
    setFormType('saving');
    selectedCategory = GOAL_CAT;
    selectedGoalId = 'g1';
    const tplBtn = document.querySelector('#tplRow [data-use]');
    if (tplBtn) tplBtn.click();
    const tplCleared = selectedGoalId === '';
    closeForm();

    // Want mergeWantCategory must turn empty ids into null instead of []
    budgets = [normalizeBudget({ id: 'b-keep', kind: 'expense', category: 'ช้อปปิ้ง', categories: ['ช้อปปิ้ง'], amount: 2000, month: mk })];
    saveBudgets();
    localStorage.setItem('vaultet_want_rules_v1', JSON.stringify([{ id: mk, on: true, rate: 10000, cats: ['ของเล่น'], ids: ['b-deleted'] }]));
    window.mergeWantCategory('ของเล่น', 'ช้อปปิ้ง');
    const rules = JSON.parse(localStorage.getItem('vaultet_want_rules_v1') || '[]');
    const wantOk = rules[0].ids === null && wantWallet(mk).cap === 200000;
    localStorage.removeItem('vaultet_want_rules_v1');
    localStorage.removeItem('vaultet_templates_v1');
    return { freqCleared, tplCleared, wantOk };
  });
  ok('ชิปจดบ่อยและเทมเพลตล้าง selectedGoalId ค้าง และ mergeWantCategory ไม่ทำให้ cap เป็น 0', r4.freqCleared && r4.tplCleared && r4.wantOk);

  // 5) Report net cashflow subtitle + Saving quest active-vs-closed alignment
  const r5 = await pg.evaluate(() => {
    const td = todayISO(), mk = monthKey(td);
    entries = [
      { id: 'e1', type: 'income', category: 'เงินเดือน', amount: 10000, date: td, accountId: 'a1' },
      { id: 'e2', type: 'income', category: WITHDRAW_CAT, amount: 500, date: td, accountId: 'a1' },
      { id: 's1', type: 'saving', category: 'เงินออม', amount: 1500, date: td, accountId: 'a1' }
    ];
    budgets = [
      normalizeBudget({ id: 'sv1', kind: 'saving', category: 'เงินออม', categories: ['เงินออม'], amount: 1000, month: mk }),
      normalizeBudget({ id: 'sv2', kind: 'saving', category: 'เงินสำรองฉุกเฉิน', categories: ['เงินสำรองฉุกเฉิน'], amount: 500, month: mk })
    ];
    saveBudgets();
    vaultetGo('analysis');
    const facts = document.getElementById('vRepFacts')?.textContent || '';
    const subOk = facts.includes('รับรวม − จ่าย − ออม');
    const rhythm = computeVaultetRhythm();
    const svQuest = rhythm.monthly.find(q => q.id.endsWith(':save'));
    // Total spent is 1500 >= 1500, but sv2 has 0/500 so active quest must NOT be done (matching closed month rule)
    const questAligned = !!svQuest && svQuest.done === false;
    return { subOk, questAligned };
  });
  ok('หน้ารายงานบอก "รับรวม − จ่าย − ออม" เมื่อมีถอนออม/คืนยืม และเควสออมตรวจครบทุกเป้าตรงกับรอบปิดเดือน', r5.subOk && r5.questAligned);

  // 6) Voice mic double-tap guard + TTS stopSpeak before restart
  const r6 = await pg.evaluate(async () => {
    vaultetGo('chat');
    const mic = document.getElementById('aiChatMicBtn');
    mic.click();
    mic.click();
    await new Promise(r => setTimeout(r, 100));
    const st = window.__voiceStats();
    document.querySelector('.v-voice-cancel')?.click();
    await new Promise(r => setTimeout(r, 40));

    saveAIChatHistory([
      { role: 'user', text: 'สวัสดี' },
      { role: 'model', text: 'คำตอบแรกสำหรับทดสอบอ่านออกเสียง' },
      { role: 'model', text: 'คำตอบที่สองสำหรับทดสอบอ่านออกเสียง' }
    ]);
    renderAiChatBubbles();
    const btns = document.querySelectorAll('.ai-chat-actions [data-action="speak"]');
    btns[0]?.click();
    btns[1]?.click();
    const tts = window.__ttsStats();
    btns[1]?.click(); // stop
    return { singleGum: st.gumCount === 1, ttsCancelledBeforeSecond: tts.cancelCalls >= 2 && tts.speakCalls >= 2 };
  });
  ok('ไมค์กันกดซ้ำไม่เปิด MediaStream ซ้อน และปุ่มอ่านหยุดตัวเก่าก่อนเริ่มอ่านใหม่', r6.singleGum && r6.ttsCancelledBeforeSecond);

  // 7) Settings refresh, avatar initial clear, FINANCE_KEYS, HTML/CSS fixes
  const r7 = await pg.evaluate(async () => {
    localStorage.setItem('vaultet_buffer_v1', JSON.stringify({ months: { '2027-01': 1000 } }));
    localStorage.setItem('vaultet_portfolio_open_v1', JSON.stringify([{ ticker: 'AAPL', shares: 1, cost: 5000 }]));
    const st1 = window.vaultetStorage.stats();
    const hasFinBytes = st1.financeBytes > 0;

    vaultetGo('more');
    await new Promise(r => setTimeout(r, 40));
    const avBefore = document.querySelector('#ux-more .ux-user-context-avatar');
    const hadH = avBefore && avBefore.textContent.trim() === 'H';
    localStorage.removeItem('vaultet_user_profile_v1');
    document.dispatchEvent(new Event('vaultet-avatar-changed'));
    const avAfter = document.querySelector('#ux-more .ux-user-context-avatar');
    const clearedToSvg = avAfter && !avAfter.classList.contains('has-letter') && !!avAfter.querySelector('svg');

    const backupBtn = document.getElementById('vSetBackupNow');
    const noPrimaryClass = !!backupBtn && !backupBtn.classList.contains('v-set-primary') && backupBtn.classList.contains('v-set-backup');

    const meta = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
    const iosOk = meta && meta.getAttribute('content') === 'black-translucent';
    const ariaTarget = !!document.getElementById('notificationSettingsTitle');

    // Chat tab modal hides bottom nav
    vaultetGo('chat');
    document.getElementById('settingsOverlay').classList.add('open');
    const navHiddenOnModal = getComputedStyle(document.querySelector('.ux-bottom-nav')).display === 'none';
    document.getElementById('settingsOverlay').classList.remove('open');

    // #vaultRestoreBar z-index is 9200 (below dialog/lock)
    const bar = document.createElement('div'); bar.id = 'vaultRestoreBar'; document.body.append(bar);
    const barZ = Number(getComputedStyle(bar).zIndex);
    bar.remove();

    return { hasFinBytes, hadH, clearedToSvg, noPrimaryClass, iosOk, ariaTarget, navHiddenOnModal, barZ };
  });
  ok('ตั้งค่าล้างตัวอักษรโปรไฟล์กลับเป็นไอคอน, FINANCE_KEYS ตรง, ไม่มี class primary รั่ว, แถบล่างซ่อนหลัง modal แชท และ HTML/z-index ถูกต้อง',
    r7.hasFinBytes && r7.hadH && r7.clearedToSvg && r7.noPrimaryClass && r7.iosOk && r7.ariaTarget && r7.navHiddenOnModal && r7.barZ === 9200);

  ok('ไม่มี error หรือ native dialog', errs.length === 0 && native.n === 0);

  await ctx.close();
  console.log('no js errors');
  await b.close();
  srv.close();
})().catch(e => { console.log('FAIL exception ' + e.message); process.exit(1); });
