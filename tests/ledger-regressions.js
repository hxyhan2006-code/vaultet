const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  try {
    const page = await browser.newPage({ serviceWorkers: 'block', viewport: { width: 380, height: 820 } });
    const origin = 'http://localhost';
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      return route.fulfill({ path: path.join(__dirname, '..', url.pathname) });
    });
    await page.addInitScript(() => {
      const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function(key, value) {
        if (window.failLedgerWrite && key === ENTRIES_KEY) throw new DOMException('Storage full', 'QuotaExceededError');
        return write.call(this, key, value);
      };
    });
    await page.goto(origin + '/index.html');
    await page.evaluate(() => { openForm(null); window.failLedgerWrite = true; });
    await page.fill('#amount', '123');
    await page.click('#vStepNextBtn');
    await page.waitForTimeout(250);
    await page.fill('#note', 'retry fixture');
    await page.click('#submitBtn');
    assert.equal(await page.locator('#overlay').evaluate(el => el.classList.contains('open')), true);
    assert.equal(await page.inputValue('#amount'), '123');
    assert.equal(await page.evaluate(() => entries.some(e => e.note === 'retry fixture')), false);
    const linked = await page.evaluate(() => {
      const before = localStorage.getItem(DEBTS_KEY);
      const memory = JSON.stringify(debts);
      const result = commitEntry({ type:'income', category:'กยศ.', amount:42, date:'2024-02-29' });
      return [result.error, before === localStorage.getItem(DEBTS_KEY), memory === JSON.stringify(debts)];
    });
    assert.deepEqual(linked, ['storage_failed', true, true]);
    await page.evaluate(() => { window.failLedgerWrite = false; });
    await page.click('#submitBtn');
    await page.reload();
    assert.equal(await page.evaluate(() => entries.filter(e => e.note === 'retry fixture').length), 1);
    console.log('PASS failed write keeps form and linked records intact, retry persists once');

    assert.deepEqual(await page.evaluate(() => {
      accounts = [{id:'a', initialBalance:1000}];
      loans = [{accountId:'a', date:'2026-01-01', amount:100, adjustments:[
        {accountId:'a', date:'2026-02-01', amount:50},
        {accountId:'a', date:'2026-03-01', amount:25}
      ]}];
      return ['2026-02-01','2026-02-02',undefined].map(end => computeAccountBalance('a', end));
    }), [900, 850, 825]);
    console.log('PASS loan adjustment respects exclusive cutoff and current balance');

    assert.deepEqual(await page.evaluate(() => {
      const first = {id:'import-fixture', type:'expense', amount:100, category:'กิน', date:'2026-01-01'};
      const data = {entries:[first, {...first, amount:200}]};
      applyImportedBackup(data);
      applyImportedBackup(data);
      return entries.filter(e => e.id === first.id).map(e => e.amount);
    }), [100]);
    console.log('PASS duplicate import preserves first row and retry is idempotent');

    assert.deepEqual(await page.evaluate(() => {
      const next = year => {
        const start = year + '-01-31';
        const feb = computeNextDueDate(start, 'monthly', start);
        return [feb, computeNextDueDate(feb, 'monthly', start)];
      };
      return [...next(2024), ...next(2026), computeNextDueDate('2026-02-28', 'weekly', '2026-01-31')];
    }), ['2024-02-29','2024-03-31','2026-02-28','2026-03-31','2026-03-07']);
    await page.evaluate(() => {
      recurringExpenses = [{
        id:'rent', name:'rent', status:'active', amount:10, category:'กิน', accountId:'a',
        frequency:'monthly', nextDueDate:'2026-02-28', startDate:'2026-01-31'
      }];
      openMarkPaid('rent');
    });
    const projected = await page.evaluate(() => getForecastOccurrences('2026-03-31')[1].date);
    await page.click('#markPaidSubmitBtn');
    assert.equal(projected, '2026-03-31');
    assert.equal(await page.evaluate(() => recurringExpenses[0].nextDueDate), projected);
    console.log('PASS paid and forecast date calculation keeps anchor through short months');

    assert.deepEqual(await page.evaluate(() => {
      const write = (amount, date) => commitEntry({type:'expense',category:'กิน',amount,date});
      const n = entries.length;
      const tiny = write(0.004, '2024-02-29');
      const invalid = write(1, '2026-02-29');
      const valid = write(0.01, '2024-02-29');
      return [tiny.error, invalid.error, valid.entry.amount, entries.length - n];
    }), ['invalid_amount','invalid_date',0.01,1]);
    console.log('PASS rounded zero and impossible date rejected, valid leap day accepted');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
