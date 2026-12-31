const { chromium } = require('playwright');
const http=require('http'),fs=require('fs'),path=require('path');const root=require('path').resolve(__dirname,'..');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'};
const srv=http.createServer((q,s)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';const f=path.join(root,p);fs.readFile(f,(e,d)=>{if(e){s.writeHead(404);s.end();return}s.writeHead(200,{'content-type':types[path.extname(f)]||'text/plain'});s.end(d)})});
const shots=require('os').tmpdir()+'/vaultet-test-shots/'; require('fs').mkdirSync(shots,{recursive:true});
async function gotoPage(pg,p){ if(p==='more'){ await pg.evaluate(()=>vaultetGo('more')); } else { await pg.click('.ux-bottom-item[data-page="'+p+'"]'); } }
(async()=>{await new Promise(r=>srv.listen(8136,r));
const b=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
const ctx=await b.newContext({viewport:{width:380,height:820},deviceScaleFactor:2,serviceWorkers:'block',acceptDownloads:true});
const pg=await ctx.newPage();
const errs=[];pg.on('pageerror',e=>errs.push(e.message));pg.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED/.test(m.text()))errs.push(m.text())});
const T=require('./tlib.js');const native=T.watchNative(pg);
await pg.route(/accounts\.google\.com|fonts\./,r=>r.abort());
await pg.addInitScript(()=>{if(localStorage.getItem('__s'))return;localStorage.setItem('__s','1');
 const d=new Date().toISOString().slice(0,10);
 localStorage.setItem('finance_tracker_accounts_v1',JSON.stringify([{id:'a1',name:'กสิกร',openingBalance:2000}]));
 localStorage.setItem('finance_tracker_entries_v1',JSON.stringify([{id:'e1',type:'expense',category:'กิน',amount:60,note:'ข้าว',date:d,accountId:'a1'}]));});
await pg.goto('http://localhost:8136/index.html');await pg.waitForTimeout(1200);
const ok=(n,c)=>console.log((c?'PASS ':'FAIL ')+n);
const closeAll=()=>pg.evaluate(()=>document.querySelectorAll('.overlay.open,.open').forEach(e=>e.classList.remove('open')));
await gotoPage(pg,'more');await pg.waitForTimeout(400);
ok('settings has 5 groups', (await pg.locator('#ux-more .v-group').count())===5);
ok('old backup buttons hidden', !(await pg.isVisible('#exportBtn')) && !(await pg.isVisible('#importBtn')));
ok('old "ตั้งค่าและข้อมูล" card hidden', !(await pg.isVisible('#settingsBtn')));
// notifications row
await pg.click('#vSetNotif'); await pg.waitForTimeout(300);
ok('notification row opens notification center', await pg.evaluate(()=>document.getElementById('notificationOverlay').classList.contains('open')));
await closeAll();
// export row -> file download
const dl=pg.waitForEvent('download',{timeout:5000}).catch(()=>null);
await pg.click('#vSetExport'); const d=await dl;
ok('export row triggers a file download', !!d);
if(d){const f=await d.path(); const j=JSON.parse(fs.readFileSync(f,'utf8')); ok('backup file has entries', Array.isArray(j.entries)&&j.entries.length>=1); ok('backup file has NO api keys', !JSON.stringify(j).toLowerCase().includes('apikey'));}
await pg.waitForTimeout(900);
ok('export row subtitle now says file backed up today', (await pg.textContent('#vSetExport')).includes('วันนี้'));
// import row opens file chooser
const fc=pg.waitForEvent('filechooser',{timeout:3000}).catch(()=>null);
await pg.click('#vSetImport'); ok('import row opens the file chooser', !!(await fc));
// drive row opens settings overlay
await pg.click('#vSetDrive'); await pg.waitForTimeout(400);
ok('Drive row opens settings sheet showing Drive status', await pg.isVisible('#gdriveConnStatus'));
await pg.screenshot({path:shots+'drive-sheet.png'});
await closeAll();
// decimals switch moved & works
const dec=pg.locator('#ux-more #showDecimalsToggle'); ok('decimals switch is on the settings page', (await dec.count())===1);
await dec.check(); await pg.waitForTimeout(200);
await pg.click('.ux-bottom-item[data-page="home"]'); await pg.waitForTimeout(300);
ok('decimals switch is saved and changes fmt()', (await pg.evaluate(()=>localStorage.getItem('vaultet_show_decimals_v1')))==='1' && (await pg.evaluate(()=>fmt(1.5)))==='1.5');
// lock card still there
await gotoPage(pg,'more');
ok('lock row present (ds53: row instead of card button)', await pg.isVisible('#vSetLock') && !(await pg.isVisible('#lockSettingsBtn')));
// banners: only one at a time, only on home
await pg.evaluate(()=>{document.getElementById('backupBanner').classList.add('show');document.getElementById('driveDirtyBanner').classList.add('show')});
await pg.click('.ux-bottom-item[data-page="home"]'); await pg.waitForTimeout(200);
const vis=await pg.evaluate(()=>['backupBanner','driveDirtyBanner'].filter(i=>getComputedStyle(document.getElementById(i)).display!=='none'));
ok('backup banner never shows on home (moved into the bell, ds54) → only the Drive banner (got '+vis.join(',')+')', vis.length===1&&vis[0]==='driveDirtyBanner');
const vis2=await pg.evaluate(()=>['backupBanner','driveDirtyBanner'].filter(i=>getComputedStyle(document.getElementById(i)).display!=='none'));
ok('backup banner never shows on home (moved into the bell, ds54) → Drive banner next (got '+vis2.join(',')+')', vis2.length===1&&vis2[0]==='driveDirtyBanner');
await pg.evaluate(()=>document.getElementById('backupBanner').classList.remove('show'));
const vis3=await pg.evaluate(()=>['backupBanner','driveDirtyBanner'].filter(i=>getComputedStyle(document.getElementById(i)).display!=='none'));
ok('then only the Drive banner (got '+vis3.join(',')+')', vis3.length===1&&vis3[0]==='driveDirtyBanner');
await pg.click('.ux-bottom-item[data-page="plan"]'); await pg.waitForTimeout(200);
const vis4=await pg.evaluate(()=>['backupBanner','driveDirtyBanner'].filter(i=>getComputedStyle(document.getElementById(i)).display!=='none'));
ok('banners hidden on other tabs', vis4.length===0);
// ds131: Drive dirty hash includes goals/want/awards/rhythm and shows dot on #gameSettingsBtn + pill on #vSetBackupNow
const dd1 = await pg.evaluate(async () => {
  const realFetch = window.fetch.bind(window);
  window.__ddRealFetch = realFetch;
  let stored = '';
  window.fetch = (url, opts) => {
    const u = String(url);
    if (u.includes('upload/drive/v3/files')) {
      const parts = String((opts && opts.body) || '').split('--finance_tracker_backup_boundary');
      const payloadPart = parts[2] || '';
      const idx = payloadPart.indexOf('\r\n\r\n');
      stored = idx >= 0 ? payloadPart.slice(idx + 4).trim() : '{}';
      return Promise.resolve(new Response(JSON.stringify({ id: 'f_test' }), { status: 200, headers: { 'content-type': 'application/json' } }));
    }
    if (u.includes('drive/v3/files/f_test?alt=media')) {
      return Promise.resolve(new Response(stored, { status: 200, headers: { 'content-type': 'application/json' } }));
    }
    return realFetch(url, opts);
  };
  localStorage.setItem(GDRIVE_CLIENT_ID_KEY, 'cid_test');
  localStorage.setItem(GDRIVE_FILE_ID_KEY, 'f_test');
  localStorage.setItem(GDRIVE_AUTOSYNC_KEY, '0');
  gdriveAccessToken = 'tok_test';
  gdriveAccessTokenExpiry = Date.now() + 600000;
  await gdriveUploadBackup();
  const cleanAfterUpload = !window.vaultetIsDriveDirty();
  localStorage.setItem('vaultet_want_clips_v1', JSON.stringify([{ id: todayISO(), n: 2 }]));
  const dirtyAfterWant = window.vaultetIsDriveDirty();
  vaultetGo('game');
  const dOn = document.querySelector('#gameSettingsBtn .dirty-dot');
  const gameDotOn = !!(dOn && getComputedStyle(dOn).display !== 'none');
  vaultetGo('more');
  return { cleanAfterUpload, dirtyAfterWant, gameDotOn };
});
await pg.waitForTimeout(150);
const dd2 = await pg.evaluate(async () => {
  try {
    const pillText = (document.querySelector('#vSetBackupNow .v-set-side') || {}).textContent || '';
    await gdriveUploadBackup();
    const cleanAfterWantUpload = !window.vaultetIsDriveDirty();
    vaultetGo('game');
    const dOff = document.querySelector('#gameSettingsBtn .dirty-dot');
    const gameDotOff = !dOff || getComputedStyle(dOff).display === 'none';
    const mk = monthKey(todayISO());
    localStorage.setItem('vaultet_goals_v1', JSON.stringify([{ id: 'g1', name: 'ทริป', target: 5000, saved: 0 }]));
    const dirtyAfterGoal = window.vaultetIsDriveDirty();
    await gdriveUploadBackup();
    localStorage.setItem('vaultet_awards_v1', JSON.stringify({ q: { [mk]: ['a1'] } }));
    const dirtyAfterAwards = window.vaultetIsDriveDirty();
    await gdriveUploadBackup();
    localStorage.setItem('vaultet_rhythm_v1', JSON.stringify({ noSpend: [todayISO()] }));
    const dirtyAfterRhythm = window.vaultetIsDriveDirty();
    return { pillText, cleanAfterWantUpload, gameDotOff, dirtyAfterGoal, dirtyAfterAwards, dirtyAfterRhythm };
  } finally {
    if (window.__ddRealFetch) window.fetch = window.__ddRealFetch;
  }
});
ok('ds131: Drive dirty tracks want/goals/awards/rhythm and marks #gameSettingsBtn & #vSetBackupNow', dd1.cleanAfterUpload && dd1.dirtyAfterWant && dd1.gameDotOn && dd2.pillText === 'ค้างสำรอง' && !/[✓✔✗✕]/.test(dd2.pillText) && dd2.cleanAfterWantUpload && dd2.gameDotOff && dd2.dirtyAfterGoal && dd2.dirtyAfterAwards && dd2.dirtyAfterRhythm);
// ds140: localStorage space monitor, 40-chat auto-cap, manual cleanup, and 80% bell warning
await gotoPage(pg,'more'); await pg.waitForTimeout(250);
const st1 = await pg.evaluate(() => ({
  groups: document.querySelectorAll('#ux-more .v-group').length,
  hasRow: !!document.getElementById('vSetStorage'),
  hasIcon: !!document.querySelector('#vSetStorage .v-set-ic svg'),
  hasBar: !!document.querySelector('#vSetStorageBar .v-sbar-track'),
  noMarks: !/[✓✔✗✕]/.test(document.getElementById('vSetStorage').innerText + document.getElementById('vSetStorageBar').innerText)
}));
ok('ds140: storage row and segmented bar live in group 5 with icon', st1.groups === 5 && st1.hasRow && st1.hasIcon && st1.hasBar && st1.noMarks);
const capRes = await pg.evaluate(() => {
  const chats = [];
  for (let i = 0; i < 45; i++) {
    const iso = new Date(Date.now() - (45 - i) * 60000).toISOString();
    chats.push({ id: 'c' + i, title: 'แชท ' + i, messages: [{ role: 'user', text: 'ถามข้อ ' + i }], createdAt: iso, updatedAt: iso });
  }
  saveAllChats({ chats, activeId: 'c0' });
  const after = loadAllChats();
  return { len: after.chats.length, hasActive: after.chats.some(c => c.id === 'c0'), sub: document.querySelector('#vSetStorage .v-set-sub')?.textContent || '' };
});
ok('ds140: saveAllChats caps at 40 rooms and keeps active chat', capRes.len === 40 && capRes.hasActive && capRes.sub.includes('40 ห้อง'));
await pg.click('#vSetStorage');
await T.dlgChoose(pg, '10 แชทล่าสุด');
await T.dlgOK(pg); await pg.waitForTimeout(300);
const pruneRes = await pg.evaluate(() => ({
  len: loadAllChats().chats.length,
  sub: document.querySelector('#vSetStorage .v-set-sub')?.textContent || ''
}));
ok('ds140: manual cleanup keeps 10 newest chats and updates meter', pruneRes.len === 10 && pruneRes.sub.includes('10 ห้อง'));
const noticeRes = await pg.evaluate(() => {
  window.vaultetStorage.checkNotice(85);
  window.vaultetStorage.checkNotice(90);
  const hits = loadVaultetNotifications().filter(n => n.id === 'storage-' + monthKey(todayISO()));
  return { count: hits.length, unread: hits[0]?.read === false, title: hits[0]?.title || '' };
});
ok('ds140: storage >=80% adds single unread bell warning', noticeRes.count === 1 && noticeRes.unread && noticeRes.title.includes('ใกล้เต็ม'));
// ds142: Google Drive resilient backup & restore (auto-consent, 404 recreate, 401 retry, error_callback, interactive restore)
const d142Setup = await pg.evaluate(() => {
  window.__d142RealFetch = window.fetch.bind(window);
  window.__d142RealGoogle = window.google;
  window.__d142State = { prompts: [], requests: [], stored: '', fileId: 'f_old', mode: 'ok' };
  const st = window.__d142State;
  window.google = { accounts: { oauth2: { initTokenClient: (cfg) => {
    const cli = {
      callback: cfg.callback,
      requestAccessToken: ({ prompt }) => {
        st.prompts.push(prompt);
        setTimeout(() => {
          if (st.mode === 'silent_fail_then_consent' && prompt === '') {
            return cli.callback({ error: 'interaction_required' });
          }
          if (st.mode === 'popup_closed') {
            return cfg.error_callback({ type: 'popup_closed' });
          }
          if (st.mode === 'popup_blocked') {
            return cfg.error_callback({ type: 'popup_failed_to_open' });
          }
          cli.callback({ access_token: 'tok_' + prompt + '_' + st.prompts.length, expires_in: 3600 });
        }, 15);
      }
    };
    return cli;
  } } } };
  window.fetch = (url, opts) => {
    const u = String(url);
    const m = (opts && opts.method) || 'GET';
    if (u.includes('upload/drive/v3/files') || u.includes('drive/v3/files/')) {
      st.requests.push({ method: m, url: u, auth: (opts && opts.headers && opts.headers.Authorization) || '' });
      if (st.mode === 'patch_404' && m === 'PATCH') {
        st.mode = 'ok';
        return Promise.resolve(new Response('{}', { status: 404, headers: { 'content-type': 'application/json' } }));
      }
      if (st.mode === 'patch_401' && m === 'PATCH') {
        st.mode = 'ok';
        return Promise.resolve(new Response('{}', { status: 401, headers: { 'content-type': 'application/json' } }));
      }
      if (u.includes('upload/drive/v3/files')) {
        const parts = String((opts && opts.body) || '').split('--finance_tracker_backup_boundary');
        const payloadPart = parts[2] || '';
        const idx = payloadPart.indexOf('\r\n\r\n');
        st.stored = idx >= 0 ? payloadPart.slice(idx + 4).trim() : '{}';
        if (m === 'POST') st.fileId = 'f_new_142';
        return Promise.resolve(new Response(JSON.stringify({ id: st.fileId }), { status: 200, headers: { 'content-type': 'application/json' } }));
      }
      if (u.includes('alt=media')) {
        return Promise.resolve(new Response(st.stored, { status: 200, headers: { 'content-type': 'application/json' } }));
      }
    }
    return window.__d142RealFetch(url, opts);
  };
  gdriveTokenClient = null;
  gdriveAccessToken = null;
  gdriveAccessTokenExpiry = 0;
  gdriveNeedsConsent = false;
  gdriveLastAutoError = '';
  localStorage.setItem(GDRIVE_CLIENT_ID_KEY, 'cid_142');
  localStorage.setItem(GDRIVE_FILE_ID_KEY, 'f_old');
  localStorage.removeItem(GDRIVE_LAST_SYNC_KEY);
  st.mode = 'silent_fail_then_consent';
  return true;
});
// 1) Manual tap on #vSetBackupNow falls back from silent failure to consent
await pg.click('#vSetBackupNow');
await pg.waitForFunction(() => !!localStorage.getItem(GDRIVE_LAST_SYNC_KEY) && !document.getElementById('vSetBackupNow').classList.contains('is-busy'), null, { timeout: 5000 });
const d142_1 = await pg.evaluate(() => ({
  prompts: window.__d142State.prompts.slice(),
  tone: document.getElementById('toast').dataset.tone,
  toast: document.getElementById('toast').textContent,
  rowText: document.getElementById('vSetBackupNow').textContent,
  hasYear: new RegExp(String(new Date().getFullYear() + 543)).test(document.getElementById('vSetBackupNow').textContent)
}));
ok('ds142: manual #vSetBackupNow falls back to consent, uploads, updates row & ok toast', d142Setup && d142_1.prompts.join(',') === ',consent' && d142_1.tone === 'ok' && d142_1.hasYear && !d142_1.rowText.includes('ยังไม่เคย'));
// 2..6) background guard, 404 recreate, 401 retry, popup_closed/blocked, interactive restore
const d142_rest = await pg.evaluate(async () => {
  const st = window.__d142State;
  try {
    // 2) Background sync without token makes zero OAuth calls
    st.prompts = []; st.requests = [];
    gdriveAccessToken = null; gdriveAccessTokenExpiry = 0; gdriveNeedsConsent = false;
    const bgRes = await runGDriveSync(true);
    const bgOk = bgRes === false && st.prompts.length === 0 && st.requests.length === 0;

    // 3) Stale fileId 404 recreates file via POST and saves new fileId
    st.prompts = []; st.requests = []; st.mode = 'patch_404';
    gdriveAccessToken = 'tok_valid'; gdriveAccessTokenExpiry = Date.now() + 600000;
    localStorage.setItem(GDRIVE_FILE_ID_KEY, 'f_old');
    const r404 = await runGDriveSync(false);
    const methods404 = st.requests.map(r => r.method).join(',');
    const newIdSaved = localStorage.getItem(GDRIVE_FILE_ID_KEY);
    const ok404 = r404 === true && methods404 === 'PATCH,POST,GET' && newIdSaved === 'f_new_142';

    // 4) Cached token 401 clears token, prompts consent, retries upload to success
    st.prompts = []; st.requests = []; st.mode = 'patch_401';
    gdriveAccessToken = 'tok_stale'; gdriveAccessTokenExpiry = Date.now() + 600000;
    const r401 = await runGDriveSync(false);
    const methods401 = st.requests.map(r => r.method).join(',');
    const ok401 = r401 === true && st.prompts.join(',') === 'consent' && methods401 === 'PATCH,PATCH,GET';

    // 5) popup_closed -> info toast, no second popup, not busy; popup_failed_to_open -> warn toast + next tap goes straight to consent
    st.prompts = []; st.mode = 'popup_closed';
    gdriveAccessToken = null; gdriveAccessTokenExpiry = 0; gdriveNeedsConsent = false;
    gdriveLastAutoError = 'prev_err';
    const rClosed = await runGDriveSync(false);
    const closedTone = document.getElementById('toast').dataset.tone;
    const closedTxt = document.getElementById('toast').textContent;
    const closedOk = rClosed === false && !gdriveSyncBusy && st.prompts.join(',') === '' && st.prompts.length === 1 && closedTone === 'info' && closedTxt.includes('ยกเลิก') && gdriveLastAutoError === 'prev_err';

    st.prompts = []; st.mode = 'popup_blocked';
    const rBlocked = await runGDriveSync(false);
    const blockedTone = document.getElementById('toast').dataset.tone;
    const blockedTxt = document.getElementById('toast').textContent;
    const blockedNeed = gdriveNeedsConsent === true;
    st.prompts = []; st.mode = 'ok';
    const rAfterBlocked = await runGDriveSync(false);
    const blockedOk = rBlocked === false && blockedTone === 'warn' && blockedTxt.includes('บล็อก') && blockedNeed && rAfterBlocked === true && st.prompts[0] === 'consent';

    // 6) Interactive restore falls back from silent failure to consent and returns backup JSON
    st.prompts = []; st.mode = 'silent_fail_then_consent';
    gdriveAccessToken = null; gdriveAccessTokenExpiry = 0; gdriveNeedsConsent = false;
    const dl = await gdriveDownloadBackup({ interactive: true });
    const restoreOk = st.prompts.join(',') === ',consent' && dl && Array.isArray(dl.entries) && dl.entries.length >= 1;

    return { bgOk, ok404, ok401, closedOk, blockedOk, restoreOk, debug: { methods404, newIdSaved, methods401, closedTone, closedTxt, blockedTone, blockedTxt } };
  } finally {
    window.fetch = window.__d142RealFetch;
    window.google = window.__d142RealGoogle;
    gdriveTokenClient = null; gdriveAccessToken = null; gdriveAccessTokenExpiry = 0; gdriveNeedsConsent = false; gdriveLastAutoError = '';
  }
});
ok('ds142: background auto-sync makes zero OAuth calls without valid token', d142_rest.bgOk);
ok('ds142: stale fileId 404 recreates backup file via POST and saves new id', d142_rest.ok404);
ok('ds142: expired token 401 clears token, prompts consent, and retries upload', d142_rest.ok401);
ok('ds142: popup_closed shows info toast without retry; popup_blocked warns & forces next consent', d142_rest.closedOk && d142_rest.blockedOk);
ok('ds142: interactive restore falls back to consent and returns backup JSON', d142_rest.restoreOk);
// ds148: cross-device Drive auto-discovery, modifiedTime ordering, 404 fallback, upload reuse, empty-device guard & connect restore
const d148 = await pg.evaluate(async () => {
  const realFetch = window.fetch.bind(window);
  const realGoogle = window.google;
  const bakEntries = entries.slice(), bakAccounts = accounts.slice();
  const bakBudgets = budgets.slice(), bakDebts = debts.slice(), bakLoans = loans.slice(), bakRec = recurringExpenses.slice(), bakRes = reservedItems.slice();
  const bakGoals = localStorage.getItem('vaultet_goals_v1');
  const bakCid = localStorage.getItem(GDRIVE_CLIENT_ID_KEY), bakFid = localStorage.getItem(GDRIVE_FILE_ID_KEY), bakLast = localStorage.getItem(GDRIVE_LAST_SYNC_KEY);
  const st = { uploads: [], lists: 0, stored: '', prompts: [] };
  const remoteBackup = {
    backupSchemaVersion: 3, app: 'Vaultet', exportedAt: '2026-12-31T10:00:00Z',
    entries: [{ id: 'e_drive', type: 'expense', amount: 120, category: 'กิน', note: 'จาก Drive', date: todayISO(), accountId: 'a1' }],
    accounts: [{ id: 'a1', name: 'กสิกร', initialBalance: 2000 }],
    reservedItems: [], loans: [], recurringExpenses: [], debts: [], budgets: []
  };
  window.google = { accounts: { oauth2: { initTokenClient: (cfg) => {
    const cli = {
      callback: cfg.callback,
      requestAccessToken: ({ prompt }) => {
        st.prompts.push(prompt);
        setTimeout(() => cli.callback({ access_token: 'tok_148', expires_in: 3600 }), 10);
      }
    };
    return cli;
  } } } };
  window.fetch = (url, opts) => {
    const u = String(url);
    const m = (opts && opts.method) || 'GET';
    if (u.includes('drive/v3/files?q=')) {
      st.lists++;
      return Promise.resolve(new Response(JSON.stringify({
        files: [
          { id: 'f_older_big', modifiedTime: '2026-12-20T10:00:00Z', size: '99999' },
          { id: 'f_newest_small', modifiedTime: '2026-12-31T10:00:00Z', size: '5000' }
        ]
      }), { status: 200, headers: { 'content-type': 'application/json' } }));
    }
    if (u.includes('drive/v3/files/f_gone?alt=media')) {
      return Promise.resolve(new Response('{}', { status: 404, headers: { 'content-type': 'application/json' } }));
    }
    if (u.includes('upload/drive/v3/files')) {
      st.uploads.push({ method: m, url: u });
      const parts = String((opts && opts.body) || '').split('--finance_tracker_backup_boundary');
      const payloadPart = parts[2] || '';
      const idx = payloadPart.indexOf('\r\n\r\n');
      st.stored = idx >= 0 ? payloadPart.slice(idx + 4).trim() : '{}';
      return Promise.resolve(new Response(JSON.stringify({ id: 'f_newest_small' }), { status: 200, headers: { 'content-type': 'application/json' } }));
    }
    if (u.includes('drive/v3/files/f_newest_small?alt=media')) {
      const body = st.stored || JSON.stringify(remoteBackup);
      return Promise.resolve(new Response(body, { status: 200, headers: { 'content-type': 'application/json' } }));
    }
    return realFetch(url, opts);
  };
  try {
    gdriveTokenClient = null; gdriveAccessToken = 'tok_148'; gdriveAccessTokenExpiry = Date.now() + 600000; gdriveNeedsConsent = false;
    localStorage.setItem(GDRIVE_CLIENT_ID_KEY, 'cid_148');
    localStorage.removeItem(GDRIVE_FILE_ID_KEY);
    refreshGDriveStatus();
    // (a) restore button enabled with Client ID alone
    const aOk = !document.getElementById('gdriveRestoreBtn').disabled;

    // (b) download without fileId discovers newest backup by modifiedTime (not largest)
    st.lists = 0; st.uploads = []; st.stored = '';
    const dl1 = await gdriveDownloadBackup({ interactive: true });
    const bOk = st.lists === 1 && localStorage.getItem(GDRIVE_FILE_ID_KEY) === 'f_newest_small' && dl1.entries?.[0]?.id === 'e_drive';

    // (c) download with stale 404 fileId falls back to search and updates fileId
    st.lists = 0; st.stored = '';
    localStorage.setItem(GDRIVE_FILE_ID_KEY, 'f_gone');
    const dl2 = await gdriveDownloadBackup({ interactive: true });
    const cOk = st.lists === 1 && localStorage.getItem(GDRIVE_FILE_ID_KEY) === 'f_newest_small' && dl2.entries?.[0]?.id === 'e_drive';

    // (d) upload without fileId on device with real data reuses existing file via PATCH (no POST duplicate)
    st.lists = 0; st.uploads = []; st.stored = '';
    localStorage.removeItem(GDRIVE_FILE_ID_KEY);
    await gdriveUploadBackup({ interactive: true });
    const dOk = st.lists === 1 && st.uploads.length === 1 && st.uploads[0].method === 'PATCH' && st.uploads[0].url.includes('/f_newest_small?') && localStorage.getItem(GDRIVE_FILE_ID_KEY) === 'f_newest_small';

    // (e) empty device (with default ไม่ระบุบัญชี account) without fileId discovers backup and throws empty_state_guard without uploading
    entries = []; accounts = [{ id: UNASSIGNED_ACCOUNT_ID, name: 'ไม่ระบุบัญชี', initialBalance: 0 }];
    budgets = []; debts = []; loans = []; recurringExpenses = []; reservedItems = [];
    localStorage.removeItem('vaultet_goals_v1');
    localStorage.removeItem(GDRIVE_FILE_ID_KEY);
    st.lists = 0; st.uploads = []; st.stored = '';
    let guardErr = '';
    try { await gdriveUploadBackup({ interactive: true }); } catch (e) { guardErr = gdriveErrorCode(e); }
    const eOk = guardErr === 'empty_state_guard' && st.lists === 1 && st.uploads.length === 0 && localStorage.getItem(GDRIVE_FILE_ID_KEY) === 'f_newest_small';

    // (f) clicking #gdriveConnectBtn on empty device without fileId finds backup and opens restore modal instead of uploading
    localStorage.removeItem(GDRIVE_FILE_ID_KEY);
    gdriveAccessToken = null; gdriveAccessTokenExpiry = 0;
    st.lists = 0; st.uploads = []; st.stored = ''; st.prompts = [];
    window.__d148Cleanup = () => {
      window.fetch = realFetch; window.google = realGoogle;
      entries = bakEntries; accounts = bakAccounts;
      budgets = bakBudgets; debts = bakDebts; loans = bakLoans; recurringExpenses = bakRec; reservedItems = bakRes;
      if (bakGoals === null) localStorage.removeItem('vaultet_goals_v1'); else localStorage.setItem('vaultet_goals_v1', bakGoals);
      if (bakCid === null) localStorage.removeItem(GDRIVE_CLIENT_ID_KEY); else localStorage.setItem(GDRIVE_CLIENT_ID_KEY, bakCid);
      if (bakFid === null) localStorage.removeItem(GDRIVE_FILE_ID_KEY); else localStorage.setItem(GDRIVE_FILE_ID_KEY, bakFid);
      if (bakLast === null) localStorage.removeItem(GDRIVE_LAST_SYNC_KEY); else localStorage.setItem(GDRIVE_LAST_SYNC_KEY, bakLast);
      gdriveTokenClient = null; gdriveAccessToken = null; gdriveAccessTokenExpiry = 0; gdriveNeedsConsent = false; gdriveLastAutoError = '';
      refreshGDriveStatus();
    };
    window.__d148State = st;
    document.getElementById('vSetDrive').click();
    document.getElementById('gdriveConnectBtn').click();
    return { aOk, bOk, cOk, dOk, eOk };
  } catch (err) {
    window.fetch = realFetch; window.google = realGoogle;
    entries = bakEntries; accounts = bakAccounts;
    budgets = bakBudgets; debts = bakDebts; loans = bakLoans; recurringExpenses = bakRec; reservedItems = bakRes;
    if (bakGoals === null) localStorage.removeItem('vaultet_goals_v1'); else localStorage.setItem('vaultet_goals_v1', bakGoals);
    if (bakCid === null) localStorage.removeItem(GDRIVE_CLIENT_ID_KEY); else localStorage.setItem(GDRIVE_CLIENT_ID_KEY, bakCid);
    if (bakFid === null) localStorage.removeItem(GDRIVE_FILE_ID_KEY); else localStorage.setItem(GDRIVE_FILE_ID_KEY, bakFid);
    if (bakLast === null) localStorage.removeItem(GDRIVE_LAST_SYNC_KEY); else localStorage.setItem(GDRIVE_LAST_SYNC_KEY, bakLast);
    gdriveTokenClient = null; gdriveAccessToken = null; gdriveAccessTokenExpiry = 0; gdriveNeedsConsent = false; gdriveLastAutoError = '';
    return { aOk: false, bOk: false, cOk: false, dOk: false, eOk: false, err: String(err && err.message || err) };
  }
});
await pg.waitForSelector('#rsCancel', { timeout: 5000 }).catch(() => null);
const d148_f = await pg.evaluate(() => {
  const btn = document.getElementById('rsCancel');
  const txt = btn ? (btn.parentElement?.textContent || '') : '';
  const st = window.__d148State || { uploads: [], prompts: [] };
  const fid = localStorage.getItem(GDRIVE_FILE_ID_KEY);
  const fOk = !!btn && txt.includes('กู้คืนข้อมูลจาก Google Drive') && st.uploads.length === 0 && st.prompts.includes('consent') && fid === 'f_newest_small';
  if (btn) btn.click();
  if (window.__d148Cleanup) window.__d148Cleanup();
  delete window.__d148Cleanup;
  delete window.__d148State;
  return fOk;
});
await closeAll();
ok('ds148: #gdriveRestoreBtn enabled whenever Client ID is set', d148.aOk);
ok('ds148: download without fileId discovers newest Drive backup by modifiedTime', d148.bOk);
ok('ds148: download with 404 stale fileId falls back to search and updates id', d148.cOk);
ok('ds148: upload without fileId reuses existing backup via PATCH (no duplicate POST)', d148.dOk);
ok('ds148: empty device with default account triggers empty_state_guard without upload', d148.eOk);
ok('ds148: connecting on empty device opens restore modal without creating empty file', d148_f);
ok('no native browser dialogs ('+native.msgs.join(' | ')+')', native.n===0);
console.log(errs.join('\n')||'no js errors');
await b.close();srv.close()})();
