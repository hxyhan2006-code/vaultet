const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, s) => {
  let p = q.url.split('?')[0];
  if (p === '/') p = '/index.html';
  fs.readFile(path.join(root, p), (e, d) => {
    if (e) { s.writeHead(404); s.end(); return; }
    s.writeHead(200, { 'content-type': types[path.extname(p)] || 'text/plain' });
    s.end(d);
  });
});
const ok = (n, c) => console.log((c ? 'PASS ' : 'FAIL ') + n);

(async () => {
  await new Promise(r => srv.listen(8168, r));
  const b = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 380, height: 820 }, serviceWorkers: 'block' });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on('pageerror', e => errs.push(e.message));
  pg.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errs.push(m.text()); });
  await pg.route(/accounts\.google\.com|fonts\./, r => r.abort());
  await pg.addInitScript(() => {
    if (localStorage.getItem('__s')) return;
    localStorage.setItem('__s', '1');
    const today = new Date().toISOString().slice(0, 10);
    const old = '2026-01-10';
    localStorage.setItem('vaultet_twin_snapshot_v1', JSON.stringify({ v: 1, at: Date.now(), data: { stale: true } }));
    localStorage.setItem('finance_tracker_accounts_v1', JSON.stringify([
      { id: 'a1', name: 'กสิกร', initialBalance: 10000 },
      { id: 'a2', name: 'เงินสด', initialBalance: 1500 }
    ]));
    localStorage.setItem('finance_tracker_entries_v1', JSON.stringify([
      { id: 'e1', type: 'income', category: 'เงินแม่', amount: 5000, note: 'งวด', date: today, accountId: 'a1' },
      { id: 'e2', type: 'expense', category: 'กิน', amount: 120, note: 'ข้าวเช้า', date: today, accountId: 'a2' },
      { id: 'e3', type: 'expense', category: 'คาเฟ่', amount: 85, note: 'กาแฟเย็น', date: today, accountId: 'a1' },
      { id: 'e4', type: 'transfer', fromAccountId: 'a1', toAccountId: 'a2', amount: 500, note: 'กดเงิน', date: today },
      { id: 'e5', type: 'saving', category: 'เงินสำรองฉุกเฉิน', amount: 1000, note: '', date: old, accountId: 'a1' },
      { id: 'e6', type: 'expense', category: 'กิน', amount: 60, note: 'ข้าวเก่า', date: old, accountId: 'a1' }
    ]));
    localStorage.setItem('finance_tracker_loans_v1', JSON.stringify([
      { id: 'l1', person: 'เพื่อน', amount: 400, date: today, accountId: 'a1', repayments: [], adjustments: [{ id: 'adj1', amount: 100, date: today, accountId: 'a2' }] }
    ]));
    localStorage.setItem('finance_tracker_debts_v1', JSON.stringify([
      { id: 'd1', name: 'กยศ.', type: 'student_loan', outstandingBalance: 3000, gracePeriod: true, history: [] }
    ]));
    localStorage.setItem('vaultet_goals_v1', JSON.stringify([
      { id: 'g1', name: 'หูฟัง', target: 4000, saved: 500, deadline: '' }
    ]));
  });

  await pg.goto('http://localhost:8168/index.html');
  await pg.waitForTimeout(800);

  // 1) Twin snapshot purged & removed
  const twin = await pg.evaluate(() => ({
    stored: localStorage.getItem('vaultet_twin_snapshot_v1'),
    hasFn: typeof window.buildTwinSnapshot !== 'undefined',
    inBackup: 'vaultet_twin_snapshot_v1' in collectVaultetLocalStorage(),
    excludedKey: VAULTET_BACKUP_EXCLUDED_KEYS.has('vaultet_twin_snapshot_v1'),
  }));
  ok('Twin key purged on boot and removed from code', twin.stored === null && !twin.hasFn && !twin.inBackup && twin.excludedKey);

  // 2) Deferred render on boot
  const bootDom = await pg.evaluate(() => ({
    homeBal: document.getElementById('balanceNum').textContent.trim(),
    repBars: document.getElementById('vRepBars').innerHTML.trim(),
    moneyNet: document.getElementById('vMoneyNet').textContent.trim(),
    list: document.getElementById('listContainer').innerHTML.trim(),
    compare: document.getElementById('compareSection').innerHTML.trim(),
  }));
  ok('boot on home defers hidden analysis, plan, list, and compare', bootDom.homeBal.includes('฿') && bootDom.repBars === '' && bootDom.moneyNet === '' && bootDom.list === '' && bootDom.compare === '');

  // 3) Switching to plan populates immediately and matches exact net worth
  await pg.click('.ux-bottom-item[data-page="plan"]');
  await pg.waitForTimeout(150);
  const planCheck = await pg.evaluate(() => ({
    net: document.getElementById('vMoneyNet').textContent.trim(),
    expected: (() => { const n = vaultetNetWorth(); return (n < 0 ? '-' : '') + '฿' + fmt(Math.abs(n)); })(),
    goals: document.querySelectorAll('#goalsCard .v-goal').length,
  }));
  ok('switching to plan renders money hero and goals immediately', planCheck.net === planCheck.expected && planCheck.goals === 1);

  // 4) Switching to analysis renders report immediately, keeps compare lazy until opened
  await pg.click('.ux-bottom-item[data-page="analysis"]');
  await pg.waitForTimeout(150);
  const analysisBefore = await pg.evaluate(() => ({
    repBars: document.getElementById('vRepBars').innerHTML.trim().length > 0,
    compareEmpty: document.getElementById('compareSection').innerHTML.trim() === '',
  }));
  ok('switching to analysis renders report while keeping compare lazy', analysisBefore.repBars && analysisBefore.compareEmpty);

  await pg.click('#vRepMore > summary');
  await pg.waitForTimeout(300);
  const analysisAfter = await pg.evaluate(() => ({
    open: document.getElementById('vRepMore').open,
    compareFilled: document.getElementById('compareSection').innerHTML.trim().length > 0,
  }));
  ok('opening #vRepMore renders compare lazily', analysisAfter.open && analysisAfter.compareFilled);

  // 5) Mutate while on home: hidden plan/analysis/list stay untouched until visited
  await pg.click('.ux-bottom-item[data-page="home"]');
  await pg.waitForTimeout(150);
  await pg.evaluate(() => {
    window.__oldMoney = document.getElementById('vMoneyNet').textContent;
    window.__oldTab = document.querySelector('#vReport .v-rtab[data-type="expense"] .v-rtab-v').textContent;
    entries.unshift({ id: 'e_new', type: 'expense', category: 'กิน', amount: 300, note: 'ชาบู', date: todayISO(), accountId: 'a1' });
    saveEntries();
    render();
  });
  const hiddenStale = await pg.evaluate(() => ({
    moneyUnchanged: document.getElementById('vMoneyNet').textContent === window.__oldMoney,
    reportUnchanged: document.querySelector('#vReport .v-rtab[data-type="expense"] .v-rtab-v').textContent === window.__oldTab,
    recentUpdated: document.getElementById('vRecentList').innerText.includes('ชาบู'),
  }));
  ok('mutating on home updates home without redrawing hidden tabs', hiddenStale.moneyUnchanged && hiddenStale.reportUnchanged && hiddenStale.recentUpdated);

  await pg.click('.ux-bottom-item[data-page="plan"]');
  await pg.waitForTimeout(100);
  const planUpdated = await pg.evaluate(() => document.getElementById('vMoneyNet').textContent !== window.__oldMoney);
  await pg.click('.ux-bottom-item[data-page="analysis"]');
  await pg.waitForTimeout(100);
  const reportUpdated = await pg.evaluate(() => {
    const tabNow = document.querySelector('#vReport .v-rtab[data-type="expense"] .v-rtab-v').textContent;
    const cmpText = document.getElementById('compareSection').innerText;
    return tabNow !== window.__oldTab && cmpText.includes('505');
  });
  ok('revisiting plan and open analysis/compare reflects updated entry', planUpdated && reportUpdated);

  // 6) Debounced list-only search does not trigger renderAccountsSummary
  await pg.click('.ux-bottom-item[data-page="home"]');
  await pg.click('#vSeeAllBtn');
  await pg.waitForTimeout(150);
  const searchCheck = await pg.evaluate(async () => {
    let rasCalls = 0;
    const origRas = renderAccountsSummary;
    renderAccountsSummary = function() { rasCalls++; return origRas.apply(this, arguments); };
    const input = document.getElementById('searchInput');
    const before = document.querySelectorAll('#listContainer .v-tx').length;
    input.value = 'กาแฟ';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const immediate = document.querySelectorAll('#listContainer .v-tx').length;
    await new Promise(r => setTimeout(r, 220));
    const afterDebounce = document.querySelectorAll('#listContainer .v-tx').length;
    input.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const afterClearImmediate = document.querySelectorAll('#listContainer .v-tx').length;
    renderAccountsSummary = origRas;
    return { before, immediate, afterDebounce, afterClearImmediate, rasCalls };
  });
  ok('search debounces non-empty input, clears immediately, and skips renderAccountsSummary',
    searchCheck.before >= 4 && searchCheck.immediate === searchCheck.before && searchCheck.afterDebounce === 1 && searchCheck.afterClearImmediate === searchCheck.before && searchCheck.rasCalls === 0);

  // 7) Single-pass computeAllAccountBalances parity with computeAccountBalance + assets/net worth
  const balCheck = await pg.evaluate(() => {
    const today = todayISO();
    const cutoffs = [undefined, today, '2026-01-11', '2026-01-01'];
    const allMatch = cutoffs.every(c => {
      const m = computeAllAccountBalances(c);
      return accounts.every(a => m.get(a.id) === computeAccountBalance(a.id, c));
    });
    const mNow = computeAllAccountBalances();
    const a1 = vaultetAssets();
    const a2 = vaultetAssets(mNow);
    const nw1 = vaultetNetWorth();
    const nw2 = vaultetNetWorth(a2);
    return { allMatch, assetsSame: JSON.stringify(a1) === JSON.stringify(a2), nwSame: nw1 === nw2 };
  });
  ok('computeAllAccountBalances matches per-account calc across cutoffs and assets/netWorth', balCheck.allMatch && balCheck.assetsSame && balCheck.nwSame);

  // 8) Snapshot still builds cleanly without duplicate advisorContext work
  const snapCheck = await pg.evaluate(() => {
    const s = buildFinancialSnapshot();
    return !!(s && s.advisorContext && s.behaviorSummary && s.financialBrain && s.netWorth);
  });
  ok('buildFinancialSnapshot returns valid advisorContext, behaviorSummary, financialBrain', snapCheck);

  // 9) No render monkey-patch wrappers remain
  const noWrappers = await pg.evaluate(() => typeof registerViewRenderer === 'function' && typeof flushVaultetView === 'function' && typeof renderListOnly === 'function');
  ok('view-scoped renderer APIs are available globally', noWrappers);

  ok('no js errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''), errs.length === 0);
  await b.close();
  srv.close();
})().catch(e => { console.log('FAIL exception ' + e.message); process.exit(1); });
