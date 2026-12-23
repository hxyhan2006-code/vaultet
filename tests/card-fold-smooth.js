// ds123: กล่องหน้าหลักพับ/กาง (งบ กำลังจะต้องจ่าย สิ่งที่ควรรู้) ต้องลื่น ไม่มีความสูงกระโดด 1 จังหวะตอนเริ่ม/จบ
const { chromium } = require('playwright');
const http=require('http'),fs=require('fs'),path=require('path');const root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'};
const srv=http.createServer((q,s)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';const f=path.join(root,p);fs.readFile(f,(e,d)=>{if(e){s.writeHead(404);s.end();return}s.writeHead(200,{'content-type':types[path.extname(f)]||'text/plain'});s.end(d)})});
(async()=>{await new Promise(r=>srv.listen(8203,r));
const b=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
const ok=(n,c)=>console.log((c?'PASS ':'FAIL ')+n);
const pg=await (await b.newContext({viewport:{width:380,height:820},serviceWorkers:'block'})).newPage();
const errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.route(/accounts\.google\.com|fonts\./,r=>r.abort());
await pg.addInitScript(()=>{ if(localStorage.getItem('__s'))return; localStorage.setItem('__s','1');
  const t=new Date().toISOString().slice(0,10), ym=t.slice(0,7);
  localStorage.setItem('finance_tracker_accounts_v1',JSON.stringify([{id:'a1',name:'กสิกร',openingBalance:25000}]));
  localStorage.setItem('finance_tracker_entries_v1',JSON.stringify([{id:'e1',type:'expense',category:'กิน',amount:1200,date:t,accountId:'a1',note:'ข้าว'},{id:'e2',type:'expense',category:'เดินทาง',amount:500,date:t,accountId:'a1',note:''}]));
  localStorage.setItem('finance_tracker_budgets_v1',JSON.stringify({[ym]:{total:10000,categories:{'กิน':4000,'เดินทาง':2000}}}));
  localStorage.setItem('finance_tracker_recurring_v1',JSON.stringify([{id:'r1',name:'Netflix',amount:169,category:'บันเทิง',accountId:'a1',frequency:'monthly',startDate:t,nextDueDate:t,active:true},{id:'r2',name:'ค่าเน็ต',amount:599,category:'บิล',accountId:'a1',frequency:'monthly',startDate:t,nextDueDate:t,active:true}]));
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
ok('no js errors',errs.length===0);
await b.close();srv.close();})().catch(e=>{console.log('FAIL exception '+e.message);process.exit(1)});
