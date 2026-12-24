// ds123: กล่องหน้าหลักพับ/กาง (งบ กำลังจะต้องจ่าย สิ่งที่ควรรู้) ต้องลื่น ไม่มีความสูงกระโดด 1 จังหวะตอนเริ่ม/จบ
const { chromium } = require('playwright');
const http=require('http'),fs=require('fs'),path=require('path');const root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'};
const srv=http.createServer((q,s)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';const f=path.join(root,p);fs.readFile(f,(e,d)=>{if(e){s.writeHead(404);s.end();return}s.writeHead(200,{'content-type':types[path.extname(f)]||'text/plain'});s.end(d)})});
(async()=>{await new Promise(r=>srv.listen(8203,r));
const b=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
const ok=(n,c)=>console.log((c?'PASS ':'FAIL ')+n);
const pg=await (await b.newContext({hasTouch:true,viewport:{width:380,height:820},serviceWorkers:'block'})).newPage();
const native=require('./tlib').watchNative(pg);
const errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.route(/accounts\.google\.com|fonts\./,r=>r.abort());
await pg.addInitScript(()=>{ window.fetch=async()=>new Response('{}'); if(localStorage.getItem('__s'))return; localStorage.setItem('__s','1');
  const t=new Date().toISOString().slice(0,10), ym=t.slice(0,7);
  localStorage.setItem('finance_tracker_accounts_v1',JSON.stringify([{id:'a1',name:'กสิกร',openingBalance:25000}]));
  localStorage.setItem('finance_tracker_entries_v1',JSON.stringify([{id:'e1',type:'expense',category:'กิน',amount:1200,date:t,accountId:'a1',note:'ข้าว'},{id:'e2',type:'expense',category:'เดินทาง',amount:500,date:t,accountId:'a1',note:''}]));
  localStorage.setItem('finance_tracker_budgets_v1',JSON.stringify({[ym]:{total:10000,categories:{'กิน':4000,'เดินทาง':2000}}}));
  localStorage.setItem('finance_tracker_recurring_v1',JSON.stringify([{id:'r1',name:'Netflix',amount:169,category:'บันเทิง',accountId:'a1',frequency:'monthly',startDate:t,nextDueDate:t,status:'active'},{id:'r2',name:'ค่าเน็ต',amount:599,category:'บิล',accountId:'a1',frequency:'monthly',startDate:t,nextDueDate:t,status:'active'}]));
  localStorage.setItem('vaultet_ui_budget_open_v1','0'); localStorage.setItem('vaultet_ui_upcoming_open_v1','0');
});
await pg.goto('http://localhost:8203/index.html');await pg.waitForTimeout(1500);
// วัดความสูงการ์ดทุกเฟรมระหว่างกดสลับ: ขั้นต่อเฟรมต้องไม่กระโดด และตอนจบต้องไม่ต่างจากเฟรมสุดท้ายของอนิเมชัน
const run=(sel)=>pg.evaluate(async sel=>{const c=document.querySelector(sel);if(!c||c.offsetHeight===0)return null;const h0=c.getBoundingClientRect().height;const hs=[];c.click();
  await new Promise(res=>{const t0=performance.now();(function st(){hs.push([performance.now()-t0,c.getBoundingClientRect().height]);if(performance.now()-t0<420)requestAnimationFrame(st);else res();})();});
  const end=hs[hs.length-1][1];const late=hs.filter(x=>x[0]<=272).pop()[1];
  return {startJump:Math.round(Math.abs(hs[0][1]-h0)*10)/10,endJump:Math.round(Math.abs(end-late)*10)/10,travel:Math.round(Math.abs(end-h0))};},sel);
for(const [name,sel] of [['upcoming','#upcomingCard'],['know','#notificationDashboardCard']]){  // (กล่องงบไม่ใส่ในเทสต์นี้: ข้อมูลจำลองยังไม่ทำให้มีรายหมวดให้พับ)
  for(const phase of ['open','close']){
    const r=await run(sel);
    if(!r){ok(name+' card present',false);break;}
    ok(name+' '+phase+': no jump at start ('+r.startJump+'px) or end ('+r.endJump+'px) of '+r.travel+'px travel', r.travel>20&&r.startJump<=1.5&&r.endJump<=1.5);
    await pg.waitForTimeout(100);
  }
}
const title=pg.locator('#upcomingCard .v-card-title');
await title.scrollIntoViewIfNeeded();
for(const delay of [0,50,125,200]){
  for(const opening of [true,false]){
    const r=await pg.evaluate(async ({delay,opening})=>{
      const card=document.querySelector('#upcomingCard'), head=card.querySelector('.v-card-title');
      const below=document.querySelector('#notificationDashboardCard');
      const list=document.querySelector('#upcomingPreviewList');
      const read=()=>[card.getBoundingClientRect().height,below.getBoundingClientRect().top-card.getBoundingClientRect().top];
      const start=read(), frame=()=>new Promise(requestAnimationFrame);
      let jump=0,back=0,drift=0,frames=0,dir=opening?1:-1,prev=start;
      function tap(){
        const before=read();
        head.click();
        prev=read();
        jump=Math.max(jump,...prev.map((x,i)=>Math.abs(x-before[i])));
      }
      await frame();
      tap();
      const t=performance.now();
      let reversed=false;
      while(performance.now()-t<delay+380){
        await frame();
        const now=read();
        drift=Math.max(drift,Math.abs(now[0]-start[0]-(now[1]-start[1])));
        back=Math.max(back,...now.map((x,i)=>dir*(prev[i]-x)));
        if(Math.abs(now[0]-prev[0])>.1) frames++;
        prev=now;
        if(delay&&!reversed&&performance.now()-t>=delay){
          reversed=true;
          dir=-dir;
          tap();
        }
      }
      const target=delay?!opening:opening;
      return {jump,back,drift,frames,travel:prev[0]-start[0],follow:prev[1]-start[1],
        clean:!list.style.height&&!list.style.marginTop&&!list.style.transition&&
          card.getAttribute('aria-expanded')===String(target)&&
          localStorage.vaultet_ui_upcoming_open_v1===String(+target)&&
          card.classList.contains('is-collapsed')!==target};
    },{delay,opening});
    ok('upcoming '+(opening?'open':'close')+' reverse '+delay+'ms '+JSON.stringify(r),
      r.jump<1&&r.back<1&&r.drift<1&&r.frames>=2&&r.clean&&Math.abs(r.travel-r.follow)<1&&
      (delay?Math.abs(r.travel)<1:Math.abs(r.travel)>20));
    if(delay){await title.tap();await pg.waitForTimeout(350);}
  }
}
await title.tap();
await pg.waitForTimeout(70);
await pg.setViewportSize({width:320,height:820});
await pg.waitForTimeout(320);
ok('touch and resize leave all rows visible',await pg.evaluate(()=>{
  const list=document.querySelector('#upcomingPreviewList');
  return list.children.length>=2 && list.lastElementChild.getBoundingClientRect().bottom<=
    list.parentElement.getBoundingClientRect().bottom+1;
}));
await pg.reload();
await title.waitFor();
const card=pg.locator('#upcomingCard');
ok('reload restores open card',await card.getAttribute('aria-expanded')==='true'&&await pg.locator('#upcomingPreviewList').isVisible());
await pg.emulateMedia({reducedMotion:'reduce'});
for(const key of ['Enter','Space']){
  await card.press(key);
  const expanded=key==='Space';
  ok('reduced motion '+key+' applies immediately',await card.evaluate((c,expanded)=>
    c.getAttribute('aria-expanded')===String(expanded)&&
    c.classList.contains('is-collapsed')!==expanded&&
    !c.querySelector('.v-up-fold').getAnimations().length,expanded));
}
await pg.locator('#upcomingManageBtn').tap();
ok('manage opens sheet without folding',await pg.locator('#upcomingOverlay.open').count()===1&&await card.getAttribute('aria-expanded')==='true');
ok('no native dialogs',native.n===0);
ok('no js errors',errs.length===0);
await b.close();srv.close();})().catch(e=>{console.log('FAIL exception '+e.message);process.exit(1)});
