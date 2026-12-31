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

  // 1) Game page separate from home, level from real history
  const init = await pg.evaluate(() => {
    const r = computeVaultetRhythm();
    const a = document.getElementById('uxAvatarBtn');
    return {
      noCardOnHome: !document.getElementById('questCard'),
      level: r.level, totalExp: r.totalExp,
      avaLv: a.dataset.lv, avaExp: a.style.getPropertyValue('--exp'),
      hasView: !!document.getElementById('ux-game')
    };
  });
  ok('home no longer has the quest card; game view exists', init.noCardOnHome && init.hasView);
  ok('level is computed from real history (not empty Lv.1 zero)', init.level >= 2 && init.totalExp > 200);
  ok('avatar carries Lv badge + EXP ring from real level', init.avaLv === 'Lv.' + init.level && init.avaExp !== '');

  // 2) Avatar opens the game page with all sections
  await pg.click('#uxAvatarBtn');
  await pg.waitForTimeout(400);
  const gp = await pg.evaluate(() => {
    const g = document.getElementById('ux-game');
    const r = computeVaultetRhythm();
    const txt = g.innerText;
    return {
      active: g.classList.contains('active'),
      lv: document.querySelector('#gameHero .v-g-lv')?.textContent || '',
      quota: r.dailyQuota != null ? txt.includes('โควตา') : txt.includes('วันนี้ใช้'),
      weekDots: g.querySelectorAll('.v-q-day').length,
      secs: txt.includes('เควสสัปดาห์นี้') && txt.includes('เควสเดือนนี้') && txt.includes('หมุดหมาย') && txt.includes('ค้างจ่าย ฿169'),
      back: getComputedStyle(document.getElementById('uxBackBtn')).display !== 'none'
    };
  });
  ok('avatar opens game page with back button', gp.active && gp.back);
  ok('game page shows Lv, quota, 7 day dots, weekly/monthly/milestones', gp.lv === 'Lv.' + init.level && gp.quota && gp.weekDots === 7 && gp.secs);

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

  await pg.click('#uxBackBtn');
  await pg.waitForTimeout(300);

  // 4) Collapsible #upcomingCard + overdue summary + 3-dot manage button
  const up = await pg.evaluate(() => {
    const c = document.getElementById('upcomingCard');
    const sub = document.getElementById('upcomingSummarySub')?.innerText || '';
    const listVis = getComputedStyle(document.getElementById('upcomingPreviewList')).display !== 'none';
    return { collapsed: c.classList.contains('is-collapsed'), listVis, sub };
  });
  ok('upcoming card starts folded with overdue summary visible', up.collapsed && !up.listVis && up.sub.includes('ค้างจ่าย ฿169'));
  await pg.click('#upcomingCard .v-card-title');
  await pg.waitForTimeout(350);
  ok('tapping upcoming card unfolds its rows', await pg.evaluate(() => !document.getElementById('upcomingCard').classList.contains('is-collapsed') && getComputedStyle(document.getElementById('upcomingPreviewList')).display !== 'none'));
  await pg.click('#upcomingManageBtn');
  await pg.waitForTimeout(300);
  ok('3-dot button on upcoming card opens upcomingOverlay without folding', await pg.evaluate(() => document.getElementById('upcomingOverlay').classList.contains('open') && !document.getElementById('upcomingCard').classList.contains('is-collapsed')));
  await pg.click('#closeUpcomingBtn');
  await pg.waitForTimeout(300);

  const upFix = await pg.evaluate(() => {
    const bak = JSON.stringify(recurringExpenses);
    const today = todayISO();
    const mk = (id, name, amount, offset) => ({ id, name, amount, category: 'อื่นๆ', frequency: 'monthly', nextDueDate: addDaysISO(today, offset), startDate: addDaysISO(today, offset), status: 'active', accountId: 'a1' });
    try {
      recurringExpenses = [mk('r1', 'Netflix', 169, -2), mk('r2', 'เน็ต', 200, 5), mk('r3', 'ค่าห้อง', 4000, 31)];
      renderUpcomingWidget();
      const case1 = {
        total: document.getElementById('upcomingTotalNum')?.textContent.trim(),
        sub: document.getElementById('upcomingSummarySub')?.innerText || ''
      };

      recurringExpenses = [mk('r3', 'ค่าห้อง', 4000, 31)];
      renderUpcomingWidget();
      const case2 = {
        total: document.getElementById('upcomingTotalNum')?.textContent.trim(),
        sub: document.getElementById('upcomingSummarySub')?.textContent.trim() || ''
      };

      recurringExpenses = [100, 110, 120, 130, 140, 150].map((amt, i) => mk('m' + i, 'บิล' + (i + 1), amt, i + 1));
      renderUpcomingWidget();
      const rows = [...document.querySelectorAll('#upcomingPreviewList .networth-sub')].map(el => el.textContent.trim());
      const case3 = {
        total: document.getElementById('upcomingTotalNum')?.textContent.trim(),
        sub: document.getElementById('upcomingSummarySub')?.textContent.trim() || '',
        rowCount: rows.length,
        lastRow: rows[rows.length - 1] || ''
      };
      return { case1, case2, case3 };
    } finally {
      recurringExpenses = JSON.parse(bak);
      renderUpcomingWidget();
    }
  });
  ok('upcoming total matches overdue + within-30d bills only (excludes >30d bill)', upFix.case1.total === '฿369' && upFix.case1.sub.includes('2 รายการ'));
  ok('upcoming total shows ฿0 when all active bills are >30d away', upFix.case2.total === '฿0' && upFix.case2.sub === 'ไม่มีรายการใน 30 วันข้างหน้า');
  ok('upcoming card sums all >5 bills in 30d and shows overflow count', upFix.case3.total === '฿750' && upFix.case3.sub.includes('6 รายการ') && upFix.case3.rowCount === 6 && upFix.case3.lastRow === 'และอีก 1 รายการ');

  // 5) Frequent-entry chips fill form + hidden in transfer/edit + adding expense auto-clears no-spend day
  await pg.click('#uxAddBtn');
  await pg.waitForTimeout(300);
  const freq1 = await pg.evaluate(() => {
    const chips = [...document.querySelectorAll('#freqRow .v-freq-chip')].map(x => x.textContent.trim());
    return { shown: !document.getElementById('freqRow').hidden, chips };
  });
  ok('frequent-entry chips show repeated entries (ข้าวมันไก่ first, อเมริกาโน่ second)', freq1.shown && freq1.chips.length === 2 && freq1.chips[0].includes('ข้าวมันไก่') && freq1.chips[1].includes('อเมริกาโน่'));
  await pg.click('#freqRow .v-freq-chip >> nth=0');
  await pg.waitForTimeout(350);
  const filled = await pg.evaluate(() => ({
    amt: document.getElementById('amount').value,
    note: document.getElementById('note').value,
    cat: selectedCategory,
    step: vaultetFormStep()
  }));
  ok('tapping a frequent chip fills amount, note, and category and jumps to step 2', filled.amt === '60' && filled.note === 'ข้าวมันไก่' && filled.cat === 'กิน' && filled.step === 2);
  await pg.click('#submitBtn');
  await pg.waitForTimeout(350);
  const saveToast = await pg.evaluate(() => {
    const el = document.getElementById('vSnack');
    if(!el) return null;
    const r = el.getBoundingClientRect();
    const act = el.querySelector('.v-snack-act');
    return { on: el.classList.contains('is-on'), compact: el.classList.contains('is-compact'), txt: el.querySelector('.v-snack-msg')?.textContent.trim() || '', actHidden: !!(act && act.hidden), cx: r.left + r.width/2, cy: r.top + r.height/2 };
  });
  if(saveToast && saveToast.on){
    await pg.mouse.move(saveToast.cx, saveToast.cy);
    await pg.mouse.down();
    await pg.mouse.move(saveToast.cx, saveToast.cy + 50, { steps: 6 });
    await pg.mouse.up();
    await pg.waitForTimeout(250);
  }
  const toastGone = await pg.evaluate(() => !document.querySelector('#vSnack.is-on'));
  await pg.evaluate(() => vaultetGo('game'));
  await pg.waitForTimeout(250);
  const afterSave = await pg.evaluate(() => ({
    noSpendToday: computeVaultetRhythm().noSpendToday,
    hasNoSpendBtn: !!document.getElementById('vNoSpendBtn'),
  }));
  ok('saving an expense auto-clears no-spend today and hides the button', !afterSave.noSpendToday && !afterSave.hasNoSpendBtn);
  ok('saving an expense shows compact toast without undo and swipes down to dismiss', !!saveToast && saveToast.on && saveToast.compact && saveToast.txt === 'บันทึกเรียบร้อยแล้ว' && saveToast.actHidden && toastGone);

  // Verify hidden in edit mode
  await pg.evaluate(() => openForm(entries[0]));
  await pg.waitForTimeout(200);
  ok('frequent chips hidden when editing an existing entry', await pg.evaluate(() => document.getElementById('freqRow').hidden));
  await pg.evaluate(() => closeForm());
  await pg.waitForTimeout(200);

  // Per-category cap: max 2 chips per category (4 total)
  const capRes = await pg.evaluate(() => {
    const bak = JSON.stringify(entries);
    const d = todayISO();
    const extra = [
      { id: 'c1', type: 'expense', category: 'กิน', amount: 60, note: 'กิน 60', date: d, accountId: 'a1' },
      { id: 'c2', type: 'expense', category: 'กิน', amount: 60, note: 'กิน 60', date: d, accountId: 'a1' },
      { id: 'c3', type: 'expense', category: 'กิน', amount: 60, note: 'กิน 60', date: d, accountId: 'a1' },
      { id: 'c4', type: 'expense', category: 'กิน', amount: 60, note: 'กิน 60', date: d, accountId: 'a1' },
      { id: 'c5', type: 'expense', category: 'กิน', amount: 40, note: 'กิน 40', date: d, accountId: 'a1' },
      { id: 'c6', type: 'expense', category: 'กิน', amount: 40, note: 'กิน 40', date: d, accountId: 'a1' },
      { id: 'c7', type: 'expense', category: 'กิน', amount: 40, note: 'กิน 40', date: d, accountId: 'a1' },
      { id: 'c8', type: 'expense', category: 'กิน', amount: 30, note: 'กิน 30', date: d, accountId: 'a1' },
      { id: 'c9', type: 'expense', category: 'กิน', amount: 30, note: 'กิน 30', date: d, accountId: 'a1' },
      { id: 'c10', type: 'expense', category: 'คาเฟ่', amount: 75, note: 'ลาเต้', date: d, accountId: 'a1' },
      { id: 'c11', type: 'expense', category: 'คาเฟ่', amount: 75, note: 'ลาเต้', date: d, accountId: 'a1' }
    ];
    entries = extra;
    openForm(null);
    const chips = [...document.querySelectorAll('#freqRow .v-freq-chip')].map(x => x.textContent.trim());
    closeForm();
    entries = JSON.parse(bak);
    return chips;
  });
  ok('frequent chips cap at max 2 per category and still surface other categories', capRes.length === 3 && capRes.filter(t => t.startsWith('กิน ')).length === 2 && capRes.some(t => t.includes('กิน 60')) && capRes.some(t => t.includes('กิน 40')) && !capRes.some(t => t.includes('กิน 30')) && capRes.some(t => t.includes('ลาเต้')));

  // 6) Clearing overdue bill completes the monthly bills quest
  const billAfter = await pg.evaluate(() => {
    recurringExpenses[0].nextDueDate = addDaysISO(todayISO(), 20);
    saveRecurring();
    render();
    const r = computeVaultetRhythm();
    const bq = r.monthly.find(q => q.id.endsWith(':bills'));
    return bq && !bq.done && bq.status.includes('ยังไม่จบรอบ');
  });
  ok('clearing overdue bill leaves bills provisional', billAfter);

  // 7) Settings no longer has the quest switch; gear on game page reaches settings
  await pg.evaluate(() => vaultetGo('game'));
  await pg.waitForTimeout(250);
  await pg.click('#gameSettingsBtn');
  await pg.waitForTimeout(350);
  ok('game page gear opens settings, which has no quest switch', await pg.evaluate(() => document.getElementById('ux-more').classList.contains('active') && !document.getElementById('showQuestCardToggle')));
  await pg.evaluate(() => vaultetGo('game'));
  await pg.waitForTimeout(250);

  // 8) Design hygiene checks (no forbidden class names, no check marks)
  const hygiene = await pg.evaluate(() => {
    const badCls = [...document.querySelectorAll('#ux-game *, #upcomingCard *, #notificationDashboardCard *, #freqRow *')].some(el => {
      const c = typeof el.className === 'string' ? el.className : (el.className?.baseVal || '');
      return /primary|income|positive|expense|negative/.test(c);
    });
    const txt = (document.getElementById('ux-game')?.innerText || '') + (document.getElementById('upcomingCard')?.innerText || '') + (document.getElementById('notificationDashboardCard')?.innerText || '');
    return { badCls, hasMark: /[✓✔✗✕]/.test(txt) };
  });
  ok('no forbidden class names or check/cross marks on new UI', !hygiene.badCls && !hygiene.hasMark);
  ok('no js errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''), errs.length === 0);

  await b.close();
  srv.close();
})().catch(e => { console.log('FAIL exception ' + e.message); process.exit(1); });
