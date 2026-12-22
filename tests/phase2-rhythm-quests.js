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
  await new Promise(r => srv.listen(8169, r));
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
    const pad = n => String(n).padStart(2, '0');
    const iso = off => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
    const mk = iso(0).slice(0, 7);
    const prevMonth = (() => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(1); d.setMonth(d.getMonth() - 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; })();
    const prevMonth2 = (() => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(1); d.setMonth(d.getMonth() - 2); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; })();
    localStorage.setItem('finance_tracker_accounts_v1', JSON.stringify([{ id: 'a1', name: 'กสิกร', initialBalance: 15000 }]));
    // History from prior days & months (NO expense today so we can test no-spend toggle!)
    const rows = [
      { id: 'e1', type: 'saving', category: 'เงินสำรองฉุกเฉิน', amount: 2000, note: '', date: prevMonth2 + '-10', accountId: 'a1' },
      { id: 'e2', type: 'saving', category: 'เงินออม', amount: 1500, note: '', date: prevMonth + '-10', accountId: 'a1' },
      { id: 'e3', type: 'expense', category: 'กิน', amount: 60, note: 'ข้าวมันไก่', date: iso(-1), accountId: 'a1' },
      { id: 'e4', type: 'expense', category: 'กิน', amount: 60, note: 'ข้าวมันไก่', date: iso(-2), accountId: 'a1' },
      { id: 'e5', type: 'expense', category: 'กิน', amount: 60, note: 'ข้าวมันไก่', date: iso(-3), accountId: 'a1' },
      { id: 'e6', type: 'expense', category: 'คาเฟ่', amount: 55, note: 'อเมริกาโน่', date: iso(-4), accountId: 'a1' },
      { id: 'e7', type: 'expense', category: 'คาเฟ่', amount: 55, note: 'อเมริกาโน่', date: iso(-5), accountId: 'a1' },
      { id: 'e8', type: 'expense', category: 'กิน', amount: 80, note: '', date: iso(-6), accountId: 'a1' },
      { id: 'e9', type: 'saving', category: 'เงินออม', amount: 500, note: '', date: iso(-1), accountId: 'a1' },
      { id: 'e10', type: 'income', category: 'เงินเดือน', amount: 9000, note: '', date: mk + '-01', accountId: 'a1' }
    ];
    localStorage.setItem('finance_tracker_entries_v1', JSON.stringify(rows));
    localStorage.setItem('finance_tracker_budgets_v1', JSON.stringify([
      { id: 'b1', kind: 'expense', categories: ['กิน', 'คาเฟ่'], name: 'กิน+คาเฟ่', amount: 5000, period: 'monthly', month: mk, enabled: true, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'b2', kind: 'saving', categories: ['เงินออม'], name: 'ออม', amount: 1000, period: 'monthly', month: mk, enabled: true, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
    ]));
    localStorage.setItem('finance_tracker_recurring_v1', JSON.stringify([
      { id: 'r1', name: 'Netflix', amount: 169, category: 'ของชอบ', accountId: 'a1', frequency: 'monthly', nextDueDate: iso(-5), startDate: iso(-35), status: 'active' },
      { id: 'r2', name: 'ค่าห้อง', amount: 4000, category: 'ค่าหอ (น้ำ/ไฟ)', accountId: 'a1', frequency: 'monthly', nextDueDate: iso(5), startDate: iso(-25), status: 'active' }
    ]));
    localStorage.setItem('vaultet_goals_v1', JSON.stringify([
      { id: 'g1', name: 'หูฟัง', target: 3000, saved: 500, deadline: '' }
    ]));
  });

  await pg.goto('http://localhost:8169/index.html');
  await pg.waitForTimeout(900);

  // 1) Placement & initial level from real history
  const init = await pg.evaluate(() => {
    const budget = document.getElementById('budgetDashboardCard');
    const quest = document.getElementById('questCard');
    const upcoming = document.getElementById('upcomingCard');
    const r = computeVaultetRhythm();
    return {
      orderOk: budget && quest && upcoming && budget.nextElementSibling === quest && quest.nextElementSibling === upcoming,
      level: r.level, totalExp: r.totalExp,
      lvText: document.querySelector('#questCard .v-q-lv')?.textContent || '',
      folded: quest.classList.contains('is-collapsed'),
      bodyHidden: getComputedStyle(document.getElementById('questCardBody')).display === 'none',
      hasQuota: (document.querySelector('#questCard .v-q-tinfo')?.textContent || '').includes('โควตา'),
      weekDots: document.querySelectorAll('#questCard .v-q-day').length
    };
  });
  ok('quest card sits right below budget card and above upcoming card', init.orderOk);
  ok('level is computed from real history (not empty Lv.1 zero)', init.level >= 2 && init.totalExp > 200 && init.lvText === 'Lv.' + init.level);
  ok('quest card starts folded with daily quota and 7 day dots', init.folded && init.bodyHidden && init.hasQuota && init.weekDots === 7);

  // 2) Fold/unfold + persistence + weekly/monthly/milestone quests
  await pg.click('#questCard .v-q-lv');
  await pg.waitForTimeout(350);
  const expanded = await pg.evaluate(() => {
    const c = document.getElementById('questCard');
    const txt = c.innerText;
    return !c.classList.contains('is-collapsed') && txt.includes('เควสสัปดาห์นี้') && txt.includes('เควสเดือนนี้') && txt.includes('หมุดหมายถัดไป') && txt.includes('ค้างจ่าย ฿169');
  });
  ok('tapping quest card unfolds weekly, monthly, and milestone sections', expanded);
  await pg.reload();
  await pg.waitForTimeout(800);
  ok('quest card open state persists after reload', await pg.evaluate(() => !document.getElementById('questCard').classList.contains('is-collapsed')));

  // 3) No-spend toggle + backup inclusion
  await pg.click('#vNoSpendBtn');
  await pg.waitForTimeout(250);
  const ns1 = await pg.evaluate(() => {
    const r = computeVaultetRhythm();
    const bk = collectVaultetLocalStorage();
    return {
      btnText: document.getElementById('vNoSpendBtn')?.textContent.trim(),
      noSpendToday: r.noSpendToday,
      inBackup: 'vaultet_rhythm_v1' in bk,
      snack: document.getElementById('vSnack')?.textContent || ''
    };
  });
  ok('ไม่เสียเงินวันนี้ marks day, updates button, shows snack, and is backed up', ns1.noSpendToday && ns1.btnText === 'ปิดวันแล้ว' && ns1.inBackup && ns1.snack.includes('ปิดวันไม่เสียเงินแล้ว'));

  // 4) Collapsible #upcomingCard + overdue summary + 3-dot manage button
  const up = await pg.evaluate(() => {
    const c = document.getElementById('upcomingCard');
    const sub = document.getElementById('upcomingSummarySub')?.innerText || '';
    const listVis = getComputedStyle(document.getElementById('upcomingPreviewList')).display !== 'none';
    return { collapsed: c.classList.contains('is-collapsed'), listVis, sub };
  });
  ok('upcoming card starts folded with overdue summary visible', up.collapsed && !up.listVis && up.sub.includes('ค้างจ่าย ฿169'));
  await pg.click('#upcomingCard .networth-label');
  await pg.waitForTimeout(350);
  ok('tapping upcoming card unfolds its rows', await pg.evaluate(() => !document.getElementById('upcomingCard').classList.contains('is-collapsed') && getComputedStyle(document.getElementById('upcomingPreviewList')).display !== 'none'));
  await pg.click('#upcomingManageBtn');
  await pg.waitForTimeout(300);
  ok('3-dot button on upcoming card opens upcomingOverlay without folding', await pg.evaluate(() => document.getElementById('upcomingOverlay').classList.contains('open') && !document.getElementById('upcomingCard').classList.contains('is-collapsed')));
  await pg.click('#closeUpcomingBtn');
  await pg.waitForTimeout(300);

  // 5) Frequent-entry chips fill form + hidden in transfer/edit + adding expense auto-clears no-spend day
  await pg.click('#uxAddBtn');
  await pg.waitForTimeout(300);
  const freq1 = await pg.evaluate(() => {
    const chips = [...document.querySelectorAll('#freqRow .v-freq-chip')].map(x => x.textContent.trim());
    return { shown: !document.getElementById('freqRow').hidden, chips };
  });
  ok('frequent-entry chips show repeated entries (ข้าวมันไก่ first, อเมริกาโน่ second)', freq1.shown && freq1.chips.length === 2 && freq1.chips[0].includes('ข้าวมันไก่') && freq1.chips[1].includes('อเมริกาโน่'));
  await pg.click('#freqRow .v-freq-chip >> nth=0');
  await pg.waitForTimeout(150);
  const filled = await pg.evaluate(() => ({
    amt: document.getElementById('amount').value,
    note: document.getElementById('note').value,
    cat: selectedCategory
  }));
  ok('tapping a frequent chip fills amount, note, and category', filled.amt === '60' && filled.note === 'ข้าวมันไก่' && filled.cat === 'กิน');
  await pg.click('#submitBtn');
  await pg.waitForTimeout(350);
  const afterSave = await pg.evaluate(() => ({
    noSpendToday: computeVaultetRhythm().noSpendToday,
    hasNoSpendBtn: !!document.getElementById('vNoSpendBtn'),
    snack: document.querySelector('#vSnack .v-snack-msg')?.textContent || '',
    hasUndo: !!document.querySelector('#vSnack .v-snack-act')
  }));
  ok('saving an expense auto-clears no-spend today and hides the button', !afterSave.noSpendToday && !afterSave.hasNoSpendBtn);
  ok('save snack keeps บันทึกแล้ว prefix, progress suffix, and ย้อน button', afterSave.snack.includes('บันทึกแล้ว · กิน ฿60') && afterSave.hasUndo);

  // Verify hidden in edit mode
  await pg.evaluate(() => openForm(entries[0]));
  await pg.waitForTimeout(200);
  ok('frequent chips hidden when editing an existing entry', await pg.evaluate(() => document.getElementById('freqRow').hidden));
  await pg.evaluate(() => closeForm());
  await pg.waitForTimeout(200);

  // 6) Clearing overdue bill completes the monthly bills quest
  const billAfter = await pg.evaluate(() => {
    recurringExpenses[0].nextDueDate = addDaysISO(todayISO(), 20);
    saveRecurring();
    render();
    const r = computeVaultetRhythm();
    const bq = r.monthly.find(q => q.id.endsWith(':bills'));
    return bq && bq.done && bq.status === 'ผ่านแล้ว';
  });
  ok('clearing overdue bill marks monthly bills quest as ผ่านแล้ว', billAfter);

  // 7) Settings switch hides/shows quest card and persists
  await pg.evaluate(() => vaultetOpenSettings());
  await pg.waitForTimeout(350);
  ok('settings has #showQuestCardToggle switch with icon', await pg.evaluate(() => {
    const t = document.getElementById('showQuestCardToggle');
    const row = t?.closest('.v-set-row');
    return !!t && t.checked && !!row?.querySelector('.v-set-ic svg');
  }));
  await pg.click('#showQuestCardToggle');
  await pg.waitForTimeout(200);
  await pg.click('.ux-bottom-item[data-page="home"]');
  await pg.waitForTimeout(250);
  ok('toggling quest switch off hides #questCard', await pg.evaluate(() => document.getElementById('questCard').hidden));
  await pg.reload();
  await pg.waitForTimeout(700);
  ok('hidden quest card state persists across reload', await pg.evaluate(() => document.getElementById('questCard').hidden));

  // 8) Design hygiene checks (no forbidden class names, no check marks)
  const hygiene = await pg.evaluate(() => {
    const badCls = [...document.querySelectorAll('#questCard, #questCard *, #upcomingCard *, #freqRow *')].some(el => {
      const c = typeof el.className === 'string' ? el.className : (el.className?.baseVal || '');
      return /primary|income|positive|expense|negative/.test(c);
    });
    const txt = (document.getElementById('questCard')?.innerText || '') + (document.getElementById('upcomingCard')?.innerText || '');
    return { badCls, hasMark: /[✓✔✗✕]/.test(txt) };
  });
  ok('no forbidden class names or check/cross marks on new UI', !hygiene.badCls && !hygiene.hasMark);
  ok('no js errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''), errs.length === 0);

  await b.close();
  srv.close();
})().catch(e => { console.log('FAIL exception ' + e.message); process.exit(1); });
