// ds123: กล่องหน้าหลักพับ/กาง (งบ กำลังจะต้องจ่าย สิ่งที่ควรรู้) ต้องลื่น ไม่มีความสูงกระโดด 1 จังหวะตอนเริ่ม/จบ
const { chromium } = require('playwright');
const http=require('http'),fs=require('fs'),path=require('path');const root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'};
const srv=http.createServer((q,s)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';const f=path.join(root,p);fs.readFile(f,(e,d)=>{if(e){s.writeHead(404);s.end();return}s.writeHead(200,{'content-type':types[path.extname(f)]||'text/plain'});s.end(d)})});
(async()=>{await new Promise(r=>srv.listen(8310,r));
const b=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
const ok=(n,c)=>console.log((c?'PASS ':'FAIL ')+n);
const pg=await (await b.newContext({hasTouch:true,viewport:{width:380,height:820},serviceWorkers:'block'})).newPage();
const native=require('./tlib').watchNative(pg);
const errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.route(/accounts\.google\.com|fonts\./,r=>r.abort());
await pg.addInitScript(()=>{
  window.fetch=async()=>new Response('{}');
  if(localStorage.vaultet_rhythm_v1)return;
  localStorage.vaultet_rhythm_v1=JSON.stringify({seenLevel:6,seenQuests:['w:2024-01-01:rhythm']});
  localStorage.finance_tracker_accounts_v1=JSON.stringify([{id:'a',name:'ทดสอบ',initialBalance:5000}]);
});
await pg.goto('http://localhost:8310/index.html');
await pg.waitForTimeout(800);
await pg.evaluate(()=>{
  budgets=[normalizeBudget({id:'a',category:'คาเฟ่',amount:2000})];
  saveBudgets();
});
const shot=async name=>{
  if(process.env.SHOTS) await pg.screenshot({path:'../'+name+'.png'});
};
await pg.click('#uxAvatarBtn');await pg.waitForTimeout(350);
ok('opt in only',!await pg.isVisible('#wpPlus'));
await shot('off');
await pg.click('#wpOpenCfg');
await pg.waitForTimeout(250);
ok('cfg sheet opens pre-enabled with switch and no fieldset',await pg.evaluate(()=>{
  const ov=document.getElementById('wantCfgOverlay');
  const sw=document.getElementById('wpOn');
  return ov?.classList.contains('open')&&sw?.checked&&sw.classList.contains('v-switch')&&!ov.querySelector('fieldset');
}));
await pg.locator('#wantCfgOverlay .wp-bchip').first().click();
await pg.waitForTimeout(150);
await pg.click('#wpSave');
await pg.waitForTimeout(250);
await pg.click('#wpPlus');
await pg.waitForFunction(n=>JSON.parse(localStorage.vaultet_want_clips_v1||"[]")[0]?.n===n,1);
const balance=()=>pg.evaluate(()=>wantWallet(monthKey(todayISO())).left);
ok('first extra clip unlocks 100 immediately without slash',await balance()===10000&&(await pg.innerText('#wantPanel .wp-count')).trim()==='1');
await pg.click('#wpPlus');
await pg.waitForFunction(n=>JSON.parse(localStorage.vaultet_want_clips_v1||"[]")[0]?.n===n,2);
ok('second extra clip unlocks 200',await balance()===20000&&(await pg.innerText('#wantPanel .wp-count')).trim()==='2');
ok('credit note hidden when not capped',!await pg.isVisible('#wantPanel .wp-credit'));
await pg.evaluate(()=>scrollTo(0,0));
for(const width of [360,393,430]){
  await pg.setViewportSize({width,height:Math.round(width*2.17)});
  await pg.emulateMedia({colorScheme:width===430?'light':'dark'});
  await pg.waitForTimeout(250);
  ok('fits '+width,await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await shot('player'+width);
}
await pg.click('#uxBackBtn');await pg.waitForTimeout(300);pg.setDefaultTimeout(7000);
await pg.click('#uxAddBtn');for(const k of '300')await pg.click('.v-key[data-k="'+k+'"]');
await pg.click('#vStepNextBtn');await pg.click('.v-chip[data-cat="คาเฟ่"]');
ok('warn before save',await pg.isVisible('#wantHint')&&(await pg.innerText('#wantHint')).includes('เกินสิทธิ์'));
await shot('warning');
await pg.click('#submitBtn');await pg.waitForTimeout(500);
ok('real save allowed',await pg.evaluate(()=>entries.some(e=>e.amount===300)&&wantWallet(monthKey(todayISO())).spent===30000));
await pg.click('#uxAvatarBtn');await pg.waitForTimeout(3000);await shot('over');
const checks=await pg.evaluate(()=>{
  const out={},today=todayISO(),m=monthKey(today),w=()=>wantWallet(m);
  const set=n=>localStorage.vaultet_want_clips_v1=JSON.stringify([{id:today,n}]);
  set(8);out.example=w().left===50000;
  set(25);out.cap=w().unlocked===200000;
  budgets[0].amount=2500;out.raise=w().unlocked===250000;
  budgets[0].amount=200;out.lower=w().left===0&&w().raw===250000;
  budgets[0].enabled=false;out.disabled=w().cap===0;
  budgets[0].enabled=true;
  const rule=JSON.parse(localStorage.vaultet_want_rules_v1)[0];
  delete rule.ids;
  rule.cats.push('custom');
  localStorage.vaultet_want_rules_v1=JSON.stringify([rule]);
  budgets.push(normalizeBudget({id:'b',category:'custom',amount:100.25}));
  out.multi=w().cap===30025;
  budgets.push({...budgets[1],id:'c'});out.ambiguous=w().cap===0;budgets.pop();
  const e=entries.find(e=>e.amount===300);
  e.amount=1;out.edit=w().spent===100;
  e.date='2020-01-01';out.backdate=w().spent===0;
  e.date=today;e.category='other';out.other=w().spent===0;
  e.category='คาเฟ่';entries.splice(entries.indexOf(e),1);out.deleted=w().spent===0;
  entries.push(e);out.undo=w().spent===100;
  const rhythm=()=>computeVaultetRhythm();
  const old=rhythm();out.migration=old.level>=6&&rhythm().totalExp===old.totalExp;
  localStorage.vaultet_goals_v1=JSON.stringify([{id:'g',name:'goal',target:50,saved:50}]);
  const achieved=rhythm();localStorage.vaultet_goals_v1='[]';
  out.history=rhythm().totalExp===achieved.totalExp&&rhythm().milestones.some(q=>q.status.includes('เคยผ่าน'));
  const bk=collectVaultetLocalStorage();
  out.backup=!!bk.vaultet_awards_v1&&!!bk.vaultet_want_clips_v1;
  applyImportedBackup({entries:[],appState:{localStorage:bk}});
  out.merge=rhythm().totalExp===achieved.totalExp&&w().raw===250000;
  const real=todayISO;
  todayISO=()=>addDaysISO(m+'-01',40);
  out.rollover=wantWallet(monthKey(todayISO())).raw===0&&rhythm().totalExp>=achieved.totalExp;
  const start=monthKey(todayISO())+"-01";
  const base=rhythm().totalExp;
  entries.push({id:"future",date:addDaysISO(todayISO(),2),type:"saving",amount:1});
  out.future=rhythm().totalExp===base;
  localStorage.vaultet_want_clips_v1=JSON.stringify([{id:start,n:0},{id:addDaysISO(start,1),n:3}]);
  out.daily=wantWallet(monthKey(start)).raw===30000;
  const dec='2025-12-01';
  todayISO=()=>addDaysISO(dec,5);
  for(let i=0;i<5;i++) entries.push({id:'test'+i,date:addDaysISO(dec,i),type:'income',amount:10});
  const week=rhythm();
  out.income=week.weekly[0].done&&!week.weekly[1].done;
  todayISO=()=>addDaysISO(dec,8);
  out.week=rhythm().totalExp===week.totalExp&&!rhythm().weekly[0].done;
  entries.push({id:'small',date:todayISO(),type:'saving',amount:1});
  out.small=rhythm().totalExp-week.totalExp===10;
  entries.splice(-6);
  todayISO=()=>addDaysISO(m+'-01',40);
  const restored=collectVaultetLocalStorage();
  localStorage.removeItem("vaultet_want_clips_v1");
  applyImportedBackup({entries:[],appState:{localStorage:restored}});
  out.restore=wantWallet(monthKey(start)).raw===30000;
  mergeWantCategory("custom","ใหม่");
  out.rename=wantWallet(monthKey(start)).cats.has("ใหม่");
  localStorage.vaultet_want_clips_v1=bk.vaultet_want_clips_v1;
  todayISO=real;
  localStorage.vaultet_want_rules_v1=JSON.stringify([{...rule,cats:["คาเฟ่"]}]);
  budgets[0].amount=2000;e.amount=300;
  renderWant();
  return out;
});
for(const [name,value] of Object.entries(checks))ok(name,value);
await shot('full');
ok('cap notice', (await pg.innerText('.wp-next')).includes('เต็มเพดาน'));
ok('credit note shown when capped',await pg.isVisible('#wantPanel .wp-credit'));
await pg.evaluate(()=>{budgets[0].enabled=false;renderWant();});
await shot('none');
ok('no budget notice',(await pg.innerText('.wp-next')).includes('ยังไม่ปลดล็อก'));
await pg.evaluate(()=>{
  const m=monthKey(todayISO());
  CATS_BY_TYPE.expense.push('งานอดิเรก');
  budgets=[normalizeBudget({id:'a',category:'คาเฟ่',amount:150}),normalizeBudget({id:'h',category:'งานอดิเรก',amount:75})];
  localStorage.vaultet_want_clips_v1=JSON.stringify([{id:todayISO(),n:1}]);
  localStorage.vaultet_want_rules_v1=JSON.stringify([{id:m,cats:['คาเฟ่'],rate:10000,on:true}]);
  refreshPlayer();
});
ok('partial delta',(await pg.innerText('.wp-next')).includes('+฿50'));
const scrollShot=async(sel,name)=>{
  await pg.locator(sel).first().evaluate(el=>el.scrollIntoView({block:'center'}));
  await pg.waitForTimeout(400);await shot(name);
};
await scrollShot('.v-g-sec:nth-of-type(3)','quests');
await pg.click('#gameBody > details:first-of-type summary');
await scrollShot('#gameBody > details:first-of-type','achievements');
await pg.click('#gameBody > details:last-of-type summary');
await scrollShot('.wp-log','history');
await pg.click('#wpOpenCfg');
await pg.waitForTimeout(250);
ok('wpMin removed from cfg sheet',await pg.evaluate(()=>!document.getElementById('wpMin')));
await pg.fill('#wpRate','75.25');
ok('live example updates on input',await pg.evaluate(()=>{const t=document.getElementById('wpExample')?.textContent||'';return t.includes('ทำคลิปเสริม 3 คลิป')&&t.includes('+฿225.75');}));
await scrollShot('#wpRate','rules');
await pg.locator('#wantCfgOverlay .wp-bchip').nth(1).click();
await pg.waitForTimeout(100);
await scrollShot('#wpSave','settings');
await pg.click('#wpSave');
await pg.waitForTimeout(250);
ok('custom and multi via UI',await pg.evaluate(()=>{
  const w=wantWallet(monthKey(todayISO()));
  return !document.getElementById('wantCfgOverlay').classList.contains('open')&&w.cats.size===2&&w.cats.has('งานอดิเรก')&&w.selected.length===2&&w.cap===22500&&w.raw===7525&&w.rate===7525;
}));
await pg.click('#wpOpenHist');
await pg.waitForTimeout(250);
const yesterday=await pg.evaluate(()=>addDaysISO(todayISO(),-1));
await pg.evaluate(d=>{const el=document.querySelector('#wpDay');el.value=d;el.dispatchEvent(new Event('change'));},yesterday);
await pg.waitForTimeout(200);
ok('date change',await pg.isVisible('#wpToday')&&await pg.isVisible('#wpHistToday'));
await pg.click('#wpHistToday');
await pg.waitForTimeout(200);
await pg.click('#closeWantHistBtn');
await pg.waitForTimeout(200);
const other=await pg.context().newPage();
await other.route(/accounts\.google|fonts\./,r=>r.abort());
await other.addInitScript(()=>{window.fetch=async()=>new Response('{}')});
await other.goto('http://localhost:8310/index.html');await other.waitForTimeout(800);
if(!await other.isVisible('#wpPlus'))await other.evaluate(()=>vaultetGo('game'));
await other.waitForSelector('#wpPlus',{timeout:5000});
await Promise.all([pg,other].map(p=>p.evaluate(()=>document.querySelector('#wpPlus').click())));
await pg.waitForTimeout(500);
ok('concurrent click across tabs',await pg.evaluate(()=>JSON.parse(localStorage.vaultet_want_clips_v1)[0].n===3));
await other.close();
const more=await pg.evaluate(()=>{
  const result={},day=todayISO(),month=monthKey(day);
  const incoming=[{id:day,n:99},{id:addDaysISO(day,-1),n:3}];
  const data={entries:[],appState:{localStorage:{vaultet_want_clips_v1:JSON.stringify(incoming)}}};
  applyImportedBackup(data);applyImportedBackup(data);
  const rows=JSON.parse(localStorage.vaultet_want_clips_v1);
  result.union=rows.length===2&&rows.find(r=>r.id===day).n===3;
  const g={id:'z',name:'test',saved:30,target:100};
  const future=addDaysISO(day,1);
  entries.push(...['saving','income','transfer','saving'].map((type,i)=>({id:'goal'+i,type,category:WITHDRAW_CAT,goalId:g.id,amount:[60,10,20,50][i],date:i===3?future:day})));
  result.goal=goalSaved(g,day)===80&&goalSaved(g)===130;
  const at=addDaysISO(month+"-01",1),later=addDaysISO(at,1);
  entries.push({id:"planned",type:"expense",category:"งานอดิเรก",date:later,amount:500});
  result.futureExpense=computeBudgetSummary(month,"expense",at).rows.find(r=>r.id==="h").spent===0;
  entries.pop();
  const reserve=computeEmergencyFund(day).cashAvailable;
  loans.push({id:'late',amount:50,accountId:'a',date:future});
  result.loan=computeEmergencyFund(day).cashAvailable===reserve;
  budgets.push(normalizeBudget({id:'prior',category:'ไม่มีรายการ',month:'2020-02',amount:200}));
  entries.push({id:'other',type:'expense',category:'อื่น',amount:100,date:'2020-02-03'});
  result.uncovered=!computeVaultetRhythm().awards.some(a=>a.id==='m:2020-02:budget');
  const entry={id:'edit',type:'expense',category:'คาเฟ่',amount:50,accountId:'a',date:day};
  entries=[entry];reservedItems=[{id:'r',amount:4990}];
  localStorage.vaultet_want_clips_v1=JSON.stringify([{id:day,n:2}]);
  openForm(entry);
  return result;
});
for(const [name,value] of Object.entries(more))ok(name,value);
await pg.waitForTimeout(400);
const msg=await pg.innerText('#wantHint');
ok('edit original and reserved cash '+msg.replace(/\s+/g,' '),msg.includes('ก่อนแก้ ฿100.5')&&msg.includes('หลังแก้ ฿100.5')&&msg.includes('หักเงินกันไว้'));
await shot('editing');
await pg.evaluate(()=>{document.getElementById("amount").value="120";document.getElementById("amount").dispatchEvent(new Event("input",{bubbles:true}));});
ok("edited amount excludes old expense exactly once",(await pg.innerText("#wantHint")).includes("หลังแก้ ฿30.5"));
ok('wantHint warns when reserved cash is insufficient',await pg.evaluate(()=>{const h=document.getElementById('wantHint');return h.classList.contains('is-warn')&&!h.classList.contains('is-ok');}));
await pg.evaluate(()=>{reservedItems=[];document.getElementById('amount').value='50';document.getElementById('amount').dispatchEvent(new Event('input',{bubbles:true}));});
await pg.waitForTimeout(200);
ok('wantHint uses calm ok state within allowance',await pg.evaluate(()=>{const h=document.getElementById('wantHint');return h.classList.contains('is-ok')&&!h.classList.contains('is-warn');}));
await pg.evaluate(()=>{closeForm();vaultetGo('game');});
await pg.waitForTimeout(300);

// ds127: history sheet, calendar min/max, mini stepper, vaultetBackStep, and 1-tap grouped budget
await pg.click('#wpOpenHist');
await pg.waitForTimeout(250);
await pg.click('.v-fbtn-auto[data-for="wpDay"]');
await pg.waitForTimeout(250);
const calCheck=await pg.evaluate(()=>{
  const d=new Date(),p=n=>String(n).padStart(2,'0');
  const today=`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`;
  const hasClear=[...document.querySelectorAll('.v-date-quick button')].some(b=>b.textContent.includes('ไม่ระบุวัน'));
  const futureBtns=[...document.querySelectorAll('.v-date-day')].filter(b=>b.dataset.date>today);
  const futureBlocked=futureBtns.every(b=>b.disabled);
  const nextDisabled=!!document.querySelector('.v-date-nav[aria-label="เดือนถัดไป"]')?.disabled;
  return {hasClear,futureBlocked,nextDisabled};
});
ok('wpDay calendar hides clear button and blocks future dates',!calCheck.hasClear&&calCheck.futureBlocked&&calCheck.nextDisabled);
await pg.keyboard.press('Escape');
await pg.waitForTimeout(200);
await pg.locator('#wantHistOverlay .wp-hist-row').first().click();
await pg.waitForTimeout(200);
ok('selecting history row keeps wantHistOverlay open',await pg.evaluate(()=>document.getElementById('wantHistOverlay').classList.contains('open')));
const prevClip=await pg.evaluate(()=>JSON.parse(localStorage.vaultet_want_clips_v1||'[]')[0]?.n||0);
await pg.click('#wantHistOverlay button[data-hstep="1"]');
await pg.waitForTimeout(250);
ok('hist mini stepper updates clip and stays open without slash',await pg.evaluate(p=>{
  const ov=document.getElementById('wantHistOverlay');
  const txt=ov.querySelector('.wp-count')?.textContent?.trim()||'';
  return ov.classList.contains('open')&&(JSON.parse(localStorage.vaultet_want_clips_v1||'[]')[0]?.n||0)===p+1&&txt===String(p+1);
},prevClip));
const closedByBack=await pg.evaluate(()=>{const ok=vaultetBackStep();return ok&&!document.getElementById('wantHistOverlay').classList.contains('open');});
ok('vaultetBackStep closes wantHistOverlay in 1 step',closedByBack);

// ds127: 1-tap grouped budget chip auto-selects all its categories (prevents cap=0 trap)
await pg.evaluate(()=>{
  const m=monthKey(todayISO());
  CATS_BY_TYPE.expense.push('ฟุ่มเฟือย','อื่นๆ');
  budgets=[normalizeBudget({id:'grp',name:'ฟุ่มเฟือยและอื่นๆ',categories:['ฟุ่มเฟือย','อื่นๆ'],amount:500,month:m})];
  localStorage.vaultet_want_rules_v1=JSON.stringify([{id:m,on:true,rate:10000,cats:['ฟุ่มเฟือย']}]);
  refreshPlayer();
});
await pg.click('#wpOpenCfg');
await pg.waitForTimeout(250);
ok('partial grouped budget shows hint in cfg sheet',await pg.evaluate(()=>{const h=document.getElementById('wpCfgHint');return h&&!h.hidden&&h.textContent.includes('ฟุ่มเฟือยและอื่นๆ');}));
await pg.locator('#wantCfgOverlay .wp-bchip').first().click();
await pg.waitForTimeout(100);
await pg.click('#wpSave');
await pg.waitForTimeout(250);
ok('1-tap grouped budget yields full 500 cap',await pg.evaluate(()=>{
  const w=wantWallet(monthKey(todayISO()));
  return !w.conflict&&w.cap===50000&&w.cats.has('ฟุ่มเฟือย')&&w.cats.has('อื่นๆ');
}));
ok('no details markers inside wantPanel and game uses v-g-det chevrons',await pg.evaluate(()=>{
  const dets=[...document.querySelectorAll('#gameBody > details.v-g-det')];
  const expEl=document.querySelector('#gameHero .v-g-exp');
  return !document.querySelector('#wantPanel details')&&dets.length===2&&dets.every(d=>d.querySelector('summary .v-chev'))&&(!expEl||expEl.getBoundingClientRect().height<=24);
}));

// ds126: decrementing clips to 0 removes record so backup merge can restore it
const zeroMerge=await pg.evaluate(async()=>{
  const d=todayISO();
  localStorage.vaultet_want_clips_v1=JSON.stringify([{id:d,n:1}]);
  renderWant();
  document.getElementById('wpMinus').click();
  await new Promise(r=>setTimeout(r,200));
  const afterZero=JSON.parse(localStorage.vaultet_want_clips_v1||'[]').find(x=>x.id===d);
  applyImportedBackup({entries:[],appState:{localStorage:{vaultet_want_clips_v1:JSON.stringify([{id:d,n:3}])}}});
  const afterMerge=JSON.parse(localStorage.vaultet_want_clips_v1||'[]').find(x=>x.id===d);
  return {removed:!afterZero,restored:afterMerge?.n===3};
});
ok('decrementing clip to 0 deletes row and allows backup merge restore',zeroMerge.removed&&zeroMerge.restored);

// ds126: #wpOpenBudget appears when cap is 0 and opens budgetOverlay on the active month
await pg.evaluate(()=>{budgets.forEach(b=>b.enabled=false);refreshPlayer();});
await pg.waitForTimeout(200);
ok('wpOpenBudget visible when cap is 0',await pg.isVisible('#wpOpenBudget'));
await pg.click('#wpOpenBudget');
await pg.waitForTimeout(250);
const bdgOk=await pg.evaluate(()=>document.getElementById('budgetOverlay').classList.contains('open')&&document.getElementById('budgetMonthInput').value===monthKey(todayISO()));
ok('wpOpenBudget opens budgetOverlay on matching month',bdgOk);
await pg.click('#closeBudgetBtn');
await pg.waitForTimeout(200);

// ds129: extra-clip quests (3/week, 10/month), saving budget quest, goal quest, closed-month Want & bills quests, grouped EXP log
const questChecks=await pg.evaluate(()=>{
  const out={};
  const realToday=todayISO;
  const d='2026-06-15';
  todayISO=()=>d;
  localStorage.removeItem('vaultet_awards_v1');
  localStorage.setItem('vaultet_rhythm_v1',JSON.stringify({noSpendDays:[]}));
  localStorage.setItem('vaultet_want_rules_v1',JSON.stringify([{id:'2026-05',on:true,rate:10000,cats:['คาเฟ่']}]));
  localStorage.setItem('vaultet_want_clips_v1',JSON.stringify([
    {id:'2026-05-10',n:1},
    {id:'2026-06-02',n:7},
    {id:'2026-06-08',n:1},{id:'2026-06-09',n:2}
  ]));
  budgets=[
    normalizeBudget({id:'be1',category:'คาเฟ่',month:'2026-05',amount:500}),
    normalizeBudget({id:'be2',category:'คาเฟ่',month:'2026-06',amount:500}),
    normalizeBudget({id:'bs1',kind:'saving',category:'เงินออม',month:'2026-06',amount:1000})
  ];
  recurringExpenses=[{id:'rec1',name:'เน็ต',amount:500,category:'บิล',accountId:'a',frequency:'monthly',startDate:'2026-05-01',nextDueDate:'2026-06-20',status:'active'}];
  localStorage.setItem('vaultet_goals_v1',JSON.stringify([{id:'g1',name:'หูฟัง',target:500,saved:0}]));
  entries=[
    {id:'may-w',type:'expense',category:'คาเฟ่',amount:80,date:'2026-05-12',accountId:'a'},
    {id:'may-r',type:'expense',category:'บิล',amount:500,date:'2026-05-15',accountId:'a',recurringId:'rec1'},
    {id:'jun-d1',type:'expense',category:'กิน',amount:50,date:'2026-06-08',accountId:'a'},
    {id:'jun-d2',type:'expense',category:'กิน',amount:50,date:'2026-06-09',accountId:'a'},
    {id:'jun-s1',type:'saving',category:'เงินออม',amount:1000,date:'2026-06-10',accountId:'a'},
    {id:'jun-g1',type:'saving',category:'เป้าหมายเก็บเงิน',amount:100,date:'2026-06-11',accountId:'a',goalId:'g1'}
  ];
  const r=computeVaultetRhythm();
  const ids=new Set(r.awards.map(a=>a.id));
  out.weeklyClips=ids.has('w:2026-06-08:clips')&&r.awards.find(a=>a.id==='w:2026-06-08:clips').exp===50;
  out.monthlyClips=ids.has('m:2026-06:clips')&&r.awards.find(a=>a.id==='m:2026-06:clips').exp===100;
  out.savingQuest=ids.has('m:2026-06:save')&&r.awards.find(a=>a.id==='m:2026-06:save').exp===100;
  out.goalQuest=ids.has('m:2026-06:goal')&&r.awards.find(a=>a.id==='m:2026-06:goal').exp===60;
  out.closedWant=ids.has('m:2026-05:want')&&!ids.has('m:2026-06:want');
  out.closedBills=ids.has('m:2026-05:bills')&&!ids.has('m:2026-06:bills');
  out.billsProvisional=r.monthly.some(q=>q.id==='m:2026-06:bills'&&q.exp===0&&!q.done);
  out.wantProvisional=r.monthly.some(q=>q.id==='m:2026-06:want'&&q.exp===0&&!q.done);
  refreshPlayer();
  const logRows=[...document.querySelectorAll('.wp-log .wp-line')].map(el=>el.textContent);
  const junDayRows=logRows.filter(t=>t.includes('บันทึกหรือปิดวัน')&&t.includes('มิถุนายน'));
  out.groupedLog=junDayRows.length===1&&junDayRows[0].includes('(4 วัน)')&&junDayRows[0].includes('+40');
  out.clipLabel=logRows.some(t=>t.includes('ทำคลิปเสริม 3 คลิป'))&&logRows.some(t=>t.includes('ทำคลิปเสริม 10 คลิป'));
  const badCls=[...document.querySelectorAll('#wantPanel *, #wantHint, #gameBody *, #wantCfgOverlay *, #wantHistOverlay *')].some(el=>{
    const c=typeof el.className==='string'?el.className:(el.className?.baseVal||'');
    return /primary|income|positive|expense|negative/.test(c);
  });
  const hasMark=/[✓✔✗✕]/.test((document.getElementById('gameBody')?.innerText||'')+(document.getElementById('wantHint')?.innerText||'')+(document.getElementById('wantCfgOverlay')?.textContent||'')+(document.getElementById('wantHistOverlay')?.textContent||''));
  out.hygiene=!badCls&&!hasMark;
  todayISO=realToday;
  return out;
});
for(const [name,value] of Object.entries(questChecks))ok(name,value);
// ds130: in-place Want card mount, Style A ripple/float/bar FX, rapid double tap settle, and minus settle
await pg.evaluate(()=>{
  const m=monthKey(todayISO()),d=todayISO();
  budgets=[normalizeBudget({id:'b_anim',category:'คาเฟ่',month:m,amount:500})];
  entries=[{id:'e_anim',type:'expense',category:'คาเฟ่',amount:90,date:d,accountId:'a'}];
  localStorage.setItem('vaultet_want_rules_v1',JSON.stringify([{id:m,on:true,rate:10000,cats:['คาเฟ่']}]));
  localStorage.setItem('vaultet_want_clips_v1','[]');
  todayISO=todayISO;
  refreshPlayer();
});
await pg.waitForTimeout(200);
const ds130Start=await pg.evaluate(()=>{
  window.__wpNode=document.querySelector('#wantPanel .wp[data-live="1"]');
  return !!window.__wpNode;
});
await pg.click('#wpPlus');
await pg.waitForTimeout(60);
const ds130Mid=await pg.evaluate(()=>{
  const cur=document.querySelector('#wantPanel .wp[data-live="1"]');
  const fillW=cur?.querySelector('.wp-fill')?.style.width||'';
  const hasFx=!!(cur?.querySelector('.wp-ring')||cur?.querySelector('.wp-float'));
  const hasAnimCls=!!(cur?.querySelector('#wpPlus.is-bump')||cur?.querySelector('.wp-wallet.is-pulse'));
  return {sameNode:cur===window.__wpNode,fillW,hasFx,hasAnimCls};
});
await pg.waitForTimeout(450);
const ds130Settled1=await pg.evaluate(()=>({
  bal:document.querySelector('#wantPanel .wp-bal')?.textContent?.trim(),
  unl:document.querySelector('#wantPanel .wp-sum-unl')?.textContent?.trim()
}));
await pg.evaluate(()=>{document.getElementById('wpPlus').click();setTimeout(()=>document.getElementById('wpPlus').click(),40);});
await pg.waitForTimeout(550);
const ds130Rapid=await pg.evaluate(()=>({
  bal:document.querySelector('#wantPanel .wp-bal')?.textContent?.trim(),
  unl:document.querySelector('#wantPanel .wp-sum-unl')?.textContent?.trim(),
  cnt:document.querySelector('#wantPanel .wp-count')?.textContent?.trim()
}));
await pg.click('#wpMinus');
await pg.waitForTimeout(400);
const ds130Minus=await pg.evaluate(()=>({
  bal:document.querySelector('#wantPanel .wp-bal')?.textContent?.trim(),
  unl:document.querySelector('#wantPanel .wp-sum-unl')?.textContent?.trim(),
  cnt:document.querySelector('#wantPanel .wp-count')?.textContent?.trim()
}));
ok('ds130: Want card stays mounted in place and triggers Style A FX',ds130Start&&ds130Mid.sameNode&&ds130Mid.hasFx&&ds130Mid.hasAnimCls&&parseFloat(ds130Mid.fillW)>0);
ok('ds130: balance and unlocked settle to exact values after +',ds130Settled1.bal==='฿10'&&ds130Settled1.unl==='฿100');
ok('ds130: rapid double tap settles cleanly to 3 clips / ฿210',ds130Rapid.cnt==='3'&&ds130Rapid.bal==='฿210'&&ds130Rapid.unl==='฿300');
ok('ds130: minus button animates back cleanly to 2 clips / ฿110',ds130Minus.cnt==='2'&&ds130Minus.bal==='฿110'&&ds130Minus.unl==='฿200');
ok('no errors '+errs.join(','),!errs.length&&!native.n);
await b.close();srv.close();
})().catch(e=>{console.log('FAIL '+e.message);process.exit(1)});
