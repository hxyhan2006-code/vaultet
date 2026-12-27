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
ok('no native browser dialogs ('+native.msgs.join(' | ')+')', native.n===0);
console.log(errs.join('\n')||'no js errors');
await b.close();srv.close()})();
