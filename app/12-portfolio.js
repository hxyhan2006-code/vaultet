// Vaultet — app/12-portfolio.js : พอร์ตหุ้น และส่วนเสริมท้ายสุด
// (แยกจาก app.js เดิม — โหลดเรียงตามเลขไฟล์ ทุกไฟล์ใช้ตัวแปร/ฟังก์ชันร่วมกันแบบ global)
(function(){
  const INVEST_CATS=['ลงทุน','ลงทุนหุ้น'];
  const isInvestCat=c=>INVEST_CATS.includes(c);
  function activeInvestCat(){
    const sc=(typeof CATS_BY_TYPE!=='undefined'&&Array.isArray(CATS_BY_TYPE.saving))?CATS_BY_TYPE.saving:[];
    if(sc.includes('ลงทุน')) return 'ลงทุน';
    if(sc.includes('ลงทุนหุ้น')) return 'ลงทุนหุ้น';
    return 'ลงทุน';
  }
  const PF_OPEN_KEY='vaultet_portfolio_open_v1';
  const PF_PRICE_KEY='vaultet_pf_prices_v1';
  const PF_APIKEY_KEY='finance_tracker_twelvedata_key_v1';
  const PF_SELL_KEY='vaultet_portfolio_sells_v1';
  try{ [PF_PRICE_KEY,PF_APIKEY_KEY].forEach(k=>VAULTET_BACKUP_EXCLUDED_KEYS.add(k)); }catch(_){}

  const lsGet=k=>{try{return localStorage.getItem(k);}catch(_){return null;}};
  const lsSet=(k,v)=>{try{localStorage.setItem(k,v);return true;}catch(_){return false;}};
  const esc=s=>escapeHtml(String(s==null?'':s));

  /*PF-PURE-START*/
  function pfNum(v){ const x=parseFloat(v); return Number.isFinite(x)?x:null; }
  function pfParseQuotes(json,tickers){
    const out={}, errs=[];
    if(!json||typeof json!=='object'){ errs.push('ไม่มีข้อมูลตอบกลับ'); return {out,errs}; }
    if(json.status==='error' && !tickers.some(t=>json[t])){ errs.push(json.message||('error '+json.code)); return {out,errs}; }
    const map=(tickers.length===1 && !json[tickers[0]]) ? {[tickers[0]]:json} : json;
    tickers.forEach(t=>{
      const q=map[t];
      if(!q||q.status==='error'||(typeof q.code==='number'&&q.code>=400)){ errs.push(t+': '+((q&&q.message)||'ไม่พบข้อมูล')); return; }
      const price=pfNum(q.close!==undefined?q.close:q.price);
      if(price===null||price<=0){ errs.push(t+': ไม่มีราคา'); return; }
      out[t]={price,prev:pfNum(q.previous_close),pct:pfNum(q.percent_change)};
    });
    return {out,errs};
  }
  function pfComputeHoldings(lots,quotes,fx){
    const rows=[];
    Object.keys(lots).forEach(t=>{
      const L=lots[t];
      const shares=L.reduce((s,l)=>s+l.shares,0), cost=L.reduce((s,l)=>s+l.cost,0);
      const q=(quotes&&quotes[t])||null, price=q?q.price:null;
      const valueUSD=price!==null?shares*price:null;
      const valueTHB=(valueUSD!==null&&fx>0)?valueUSD*fx:null;
      const plTHB=valueTHB!==null?valueTHB-cost:null;
      const plPct=(plTHB!==null&&cost>0)?plTHB/cost*100:null;
      const dayTHB=(q&&q.prev&&fx>0)?shares*(price-q.prev)*fx:null;
      rows.push({ticker:t,shares,cost,avgCost:shares>0?cost/shares:0,price,pct:q?q.pct:null,prev:q?q.prev:null,manual:!!(q&&q.manual),at:q?q.at:null,valueUSD,valueTHB,plTHB,plPct,dayTHB,lots:L});
    });
    const priced=rows.filter(r=>r.valueTHB!==null);
    const sum=(a,f)=>a.reduce((s,r)=>s+f(r),0);
    const value=sum(priced,r=>r.valueTHB), costPriced=sum(priced,r=>r.cost), costAll=sum(rows,r=>r.cost);
    const dayRows=rows.filter(r=>r.dayTHB!==null);
    const dayTHB=sum(dayRows,r=>r.dayTHB), dayBase=sum(dayRows,r=>r.valueTHB-r.dayTHB);
    const total={value,valueUSD:fx>0?value/fx:null,costAll,costPriced,pl:value-costPriced,plPct:costPriced>0?(value-costPriced)/costPriced*100:null,dayTHB:dayRows.length?dayTHB:null,dayPct:dayBase>0?dayTHB/dayBase*100:null,unpriced:rows.filter(r=>r.valueTHB===null).map(r=>r.ticker)};
    rows.forEach(r=>{ r.alloc=(total.value>0&&r.valueTHB!==null)?r.valueTHB/total.value*100:null; });
    return {rows,total};
  }
  function pfFmtMoney(n,d){ if(n===null||n===undefined||!Number.isFinite(n)) return '—'; const dec=d!==undefined?d:(Math.abs(n)<1000?2:0); return n.toLocaleString('en-US',{minimumFractionDigits:dec,maximumFractionDigits:dec}); }
  function pfFmtShares(n){ return (Math.round(n*1e7)/1e7).toString(); }
  function pfSign(n){ return n>0?'+':(n<0?'−':''); }
  /*PF-PURE-END*/

  /* ---------- ข้อมูล ---------- */
  function getOpen(){ try{ const a=JSON.parse(lsGet(PF_OPEN_KEY)||'[]'); return Array.isArray(a)?a:[]; }catch(_){ return []; } }
  function setOpen(a){ lsSet(PF_OPEN_KEY,JSON.stringify(a)); try{ renderAccountsSummary(); }catch(_){} }
  function getSells(){ try{ const a=JSON.parse(lsGet(PF_SELL_KEY)||'[]'); return Array.isArray(a)?a:[]; }catch(_){ return []; } }
  function setSells(a){ lsSet(PF_SELL_KEY,JSON.stringify(a)); }
  function lotsByTicker(){
    const m={}; const add=(t,l)=>{ (m[t]=m[t]||[]).push(l); };
    getOpen().forEach(o=>{ if(o&&o.ticker&&Number(o.shares)>0) add(String(o.ticker).toUpperCase(),{kind:'open',id:o.id,date:o.date||'',shares:Number(o.shares),cost:Number(o.cost)||0}); });
    entries.forEach(e=>{ if(e.type==='saving'&&e.ticker&&Number(e.shares)>0) add(String(e.ticker).toUpperCase(),{kind:'buy',id:e.id,date:e.date,shares:Number(e.shares),cost:Number(e.amount)||0,cat:e.category}); });
    getSells().forEach(x=>{ const t=String(x.ticker||'').toUpperCase(); if(m[t]) m[t].push({kind:'sell',id:x.id,date:x.date||'',shares:-Number(x.shares),cost:-Number(x.cost)||0,proceeds:Number(x.proceeds)||0}); });
    Object.keys(m).forEach(t=>{ if(m[t].reduce((q,l)=>q+l.shares,0)<=1e-7) delete m[t]; });
    return m;
  }
  window.vaultetPortfolioSummary=function(){
    const lots=lotsByTicker(), c=readCache(), fx=c.fx?c.fx.rate:null, r=pfComputeHoldings(lots,c.quotes,fx);
    let entryCost=0;
    r.rows.forEach(row=>{
      const gross=row.lots.filter(l=>l.kind==='buy'||l.kind==='open').reduce((s,l)=>s+Math.max(0,l.cost),0);
      const buyGross=row.lots.filter(l=>l.kind==='buy').reduce((s,l)=>s+Math.max(0,l.cost),0);
      if(gross>0&&row.cost>0) entryCost+=row.cost*(buyGross/gross);
    });
    return {value:r.rows.reduce((q,x)=>q+(x.valueTHB!==null?x.valueTHB:x.cost),0),cost:r.total.costAll,entryCost:Math.round(entryCost*100)/100};
  };
  function realized(){ return getSells().reduce((q,x)=>q+(Number(x.proceeds)||0)-(Number(x.cost)||0),0); }
  // ข้อมูลพอร์ตแบบย่อสำหรับส่งให้ AI (ไม่มีคีย์/ข้อมูลลับ) — ว่างถ้ายังไม่มีหุ้น
  window.vaultetPortfolioForAI=function(){
    const c=readCache(), fx=c.fx?c.fx.rate:null, r=pfComputeHoldings(lotsByTicker(),c.quotes,fx);
    const un=untagged();
    if(!r.rows.length && !un.count) return null;
    const rd=(n,d)=>{ if(n===null||n===undefined||!Number.isFinite(n)) return null; const k=Math.pow(10,d===undefined?2:d); return Math.round(n*k)/k; };
    return {
      note:'priceUSD = ราคาต่อหุ้นเป็นดอลลาร์; costTHB/valueTHB/plTHB เป็นบาท; ต้นทุนมาจากรายการออม/ลงทุนที่ระบุหุ้นและจำนวนหุ้น รวมยอดยกมา; plPct เป็นเปอร์เซ็นต์',
      fxUSDTHB:rd(fx,2),
      pricesUpdatedAt:c.fetchedAt?new Date(c.fetchedAt).toISOString().slice(0,16):null,
      holdings:r.rows.map(x=>({ticker:x.ticker,shares:rd(x.shares,6),costTHB:rd(x.cost,0),avgCostTHB:rd(x.avgCost,2),priceUSD:rd(x.price,2),valueTHB:rd(x.valueTHB,0),plTHB:rd(x.plTHB,0),plPct:rd(x.plPct,1),allocationPct:rd(x.alloc,1)})),
      totals:{valueTHB:rd(r.total.value,0),costTHB:rd(r.total.costAll,0),plTHB:rd(r.total.pl,0),plPct:rd(r.total.plPct,1)},
      realizedPLTHB:rd(realized(),0),
      untaggedInvestments:un.count?{count:un.count,totalTHB:rd(un.total,0)}:null
    };
  };
  function untagged(){
    const list=entries.filter(e=>e.type==='saving'&&isInvestCat(e.category)&&!(e.ticker&&Number(e.shares)>0));
    return {count:list.length,total:list.reduce((s,e)=>s+(Number(e.amount)||0),0)};
  }
  function readCache(){ try{ const c=JSON.parse(lsGet(PF_PRICE_KEY)||'{}'); return {fx:c.fx||null,quotes:c.quotes||{},fetchedAt:c.fetchedAt||0,error:c.error||''}; }catch(_){ return {fx:null,quotes:{},fetchedAt:0,error:''}; } }
  function writeCache(c){ lsSet(PF_PRICE_KEY,JSON.stringify(c)); try{ renderAccountsSummary(); }catch(_){} }
  const fmtTime=ms=>{ try{ return new Date(ms).toLocaleString('th-TH',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}); }catch(_){ return ''; } };

  /* ---------- ดึงราคา ---------- */
  let busy=false;
  async function getJson(url){
    const ctl=typeof AbortController==='function'?new AbortController():null;
    const tm=ctl?setTimeout(()=>ctl.abort(),15000):0;
    try{ const r=await fetch(url,{cache:'no-store',...(ctl?{signal:ctl.signal}:{})}); if(!r.ok) throw new Error('HTTP '+r.status); return await r.json(); }
    finally{ if(tm) clearTimeout(tm); }
  }
  const errMsg=e=>{ const m=String(e&&e.message||e); return /Failed to fetch|NetworkError|Load failed|AbortError/i.test(m)?'เชื่อมต่อไม่ได้ (เน็ตหลุด หรือหมดเวลารอ)':m; };
  async function refreshPrices(){
    const key=lsGet(PF_APIKEY_KEY), tickers=Object.keys(lotsByTicker());
    if(!tickers.length) return {ok:false,reason:'no_holdings'};
    if(!key) return {ok:false,reason:'no_key'};
    if(busy) return {ok:false,reason:'busy'};
    busy=true; spin(true);
    const cache=readCache(), errs=[];
    let gotAny=false;
    try{
      const j=await getJson('https://api.twelvedata.com/quote?symbol='+encodeURIComponent(tickers.join(','))+'&apikey='+encodeURIComponent(key));
      const r=pfParseQuotes(j,tickers);
      const qKeys=Object.keys(r.out);
      if(qKeys.length) gotAny=true;
      qKeys.forEach(t=>{ cache.quotes[t]=Object.assign({},r.out[t],{at:Date.now(),manual:false}); });
      r.errs.forEach(x=>errs.push(x));
    }catch(e){ errs.push('ราคาหุ้น: '+errMsg(e)); }
    try{
      const f=await getJson('https://api.twelvedata.com/exchange_rate?symbol=USD/THB&apikey='+encodeURIComponent(key));
      const rate=pfNum(f&&f.rate); if(rate>0){ cache.fx={rate,at:Date.now()}; gotAny=true; } else throw new Error((f&&f.message)||'no rate');
    }catch(e1){
      try{
        const g=await getJson('https://open.er-api.com/v6/latest/USD'); const rate=pfNum(g&&g.rates&&g.rates.THB);
        if(rate>0){ cache.fx={rate,at:Date.now()}; gotAny=true; } else throw new Error('no rate');
      }catch(e2){ errs.push('เรต USD/THB: '+errMsg(e2)); }
    }
    if(gotAny) cache.fetchedAt=Date.now();
    cache.error=errs.join(' · ');
    writeCache(cache); busy=false; spin(false); render();
    return {ok:!errs.length,errors:errs};
  }

  /* ---------- UI ---------- */
  let sortBy='value'; const expanded=new Set();
  const overlay=document.createElement('div'); overlay.id='pfOverlay';
  overlay.innerHTML=`<div class="pf-top"><button type="button" class="pf-iconbtn" id="pfClose" aria-label="ปิด"><svg class="v-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg></button><div class="pf-title">พอร์ตหุ้น</div><button type="button" class="pf-iconbtn" id="pfRefresh" aria-label="รีเฟรชราคา"><svg class="v-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.7-4L4 9"/><path d="M4 5v4h4"/><path d="M4 13a8 8 0 0 0 14.7 4L20 15"/><path d="M20 19v-4h-4"/></svg></button></div><div class="pf-body" id="pfBody"></div><div class="pf-bottom"><button type="button" id="pfAddOpen">ยอดยกมา</button><button type="button" class="primary" id="pfAddBuy">+ บันทึกการซื้อ</button></div><div id="pfOpenSheet"><div class="box"><h3>ยอดยกมา</h3><p>หุ้นที่ซื้อไว้ก่อนหน้านี้ กรอกครั้งเดียวต่อหุ้น (ถือรวมกี่หุ้น จ่ายไปรวมกี่บาท) ไม่ต้องไล่แก้รายการเก่าทีละอัน</p><label>ชื่อหุ้น/ETF</label><input id="pfOpTicker" type="text" placeholder="เช่น QQQM" autocapitalize="characters" autocomplete="off"><label>จำนวนหุ้นที่ถืออยู่</label><input id="pfOpShares" type="number" inputmode="decimal" step="any" min="0" placeholder="เช่น 0.0295991"><label>ต้นทุนรวมที่จ่ายไป (บาท)</label><input id="pfOpCost" type="number" inputmode="decimal" step="any" min="0" placeholder="เช่น 100"><div class="btns"><button type="button" id="pfOpCancel">ยกเลิก</button><button type="button" class="ok" id="pfOpSave">บันทึก</button></div></div></div>`;
  document.body.appendChild(overlay);
  const body=()=>document.getElementById('pfBody');
  function spin(on){ const b=document.getElementById('pfRefresh'); if(b) b.classList.toggle('spin',!!on); }
  const colorFor=t=>{ let h=0; for(const c of t) h=(h*31+c.charCodeAt(0))%360; return `hsl(${h},48%,38%)`; };
  const cls=n=>n>0?'pos':(n<0?'neg':'mut');

  function render(){
    if(!overlay.classList.contains('open')) return;
    const cache=readCache(), lots=lotsByTicker(), fx=cache.fx?cache.fx.rate:null;
    const {rows,total}=pfComputeHoldings(lots,cache.quotes,fx);
    const key=lsGet(PF_APIKEY_KEY), un=untagged(), sells=getSells(), openTickers=new Set(rows.map(r=>r.ticker));
    const closedSells=sells.filter(s=>!openTickers.has(String(s.ticker||'').toUpperCase()));
    let h='';
    if(!rows.length){
      h+=`<div class="pf-empty">ยังไม่มีหุ้นที่ถืออยู่ในพอร์ต<br>1) กด <b>+ บันทึกการซื้อ</b> เลือกหมวด “${esc(activeInvestCat())}” แล้วใส่ชื่อหุ้นกับจำนวนหุ้น<br>2) หุ้นที่ซื้อไว้ก่อนหน้า กด <b>ยอดยกมา</b> กรอกครั้งเดียวพอ</div>`;
      if(sells.length){
        const rz=realized();
        h+=`<div class="pf-sum"><div class="pf-sum-line"><span class="mut">กำไร/ขาดทุนที่ขายแล้ว</span><b class="${cls(rz)}">${pfSign(rz)}฿${pfFmtMoney(Math.abs(rz))}</b></div></div>`;
      }
    }else{
      const upd=cache.fetchedAt?('อัปเดต '+fmtTime(cache.fetchedAt)):'ยังไม่เคยดึงราคา';
      h+=`<div class="pf-sum"><div class="pf-sum-label">มูลค่าพอร์ตทั้งหมด (${esc(upd)})</div><div class="pf-sum-big">${fx?'฿'+pfFmtMoney(total.value):'—'}</div>`;
      h+=`<div class="pf-sum-sub">${total.valueUSD!==null?'≈ $'+pfFmtMoney(total.valueUSD,2)+' USD':'ยังไม่มีเรต USD/THB'}${fx?' · 1 USD = '+pfFmtMoney(fx,2)+' THB':''}</div>`;
      h+=`<div class="pf-sum-line"><span class="mut">ต้นทุนรวม</span><b>฿${pfFmtMoney(total.costAll)}</b></div>`;
      h+=`<div class="pf-sum-line"><span class="mut">% เปลี่ยนแปลงจากวันก่อน</span><b class="${cls(total.dayPct)}">${total.dayPct!==null?pfSign(total.dayPct)+pfFmtMoney(Math.abs(total.dayPct),2)+'%':'—'}</b></div>`;
      h+=`<div class="pf-sum-line"><span class="mut">กำไร/ขาดทุนที่ยังไม่ขาย</span><b class="${cls(total.pl)}">${total.plPct!==null?pfSign(total.pl)+pfFmtMoney(Math.abs(total.plPct),2)+'% ('+pfSign(total.pl)+'฿'+pfFmtMoney(Math.abs(total.pl))+')':'—'}</b></div>`;
      if(sells.length){ const rz=realized(); h+=`<div class="pf-sum-line"><span class="mut">กำไร/ขาดทุนที่ขายแล้ว</span><b class="${cls(rz)}">${pfSign(rz)}฿${pfFmtMoney(Math.abs(rz))}</b></div>`; }
      h+=`</div>`;
      if(total.unpriced.length) h+=`<div class="pf-warn">ยังไม่มีราคาของ ${esc(total.unpriced.join(', '))} ${key?'· กด ↻ ดึงราคาใหม่ หรือแตะหุ้นแล้วใส่ราคาเอง':'· ใส่ API key ด้านล่างเพื่อให้ดึงราคาอัตโนมัติ'}</div>`;
      const sorted=[...rows].sort((a,b)=>{
        if(sortBy==='plpct') return (b.plPct??-1e9)-(a.plPct??-1e9);
        if(sortBy==='ticker') return a.ticker.localeCompare(b.ticker);
        return (b.valueTHB??-1)-(a.valueTHB??-1);
      });
      h+=`<div class="pf-tools"><span>${rows.length} สินทรัพย์</span><label>เรียงตาม <select id="pfSort"><option value="value"${sortBy==='value'?' selected':''}>มูลค่า</option><option value="plpct"${sortBy==='plpct'?' selected':''}>กำไร %</option><option value="ticker"${sortBy==='ticker'?' selected':''}>ชื่อ</option></select></label></div>`;
      sorted.forEach(r=>{
        const open=expanded.has(r.ticker);
        h+=`<div class="pf-row" data-t="${esc(r.ticker)}"><div class="pf-badge${r.ticker.length>=4?' is-4':''}" style="background:${colorFor(r.ticker)}">${esc(r.ticker.slice(0,4))}</div><div><div class="pf-t">${esc(r.ticker)}</div><div class="pf-alloc">${r.alloc!==null?'สัดส่วน '+pfFmtMoney(r.alloc,2)+'%':'ยังไม่มีราคา'}</div></div><div class="pf-r"><div class="pf-v">${r.valueTHB!==null?'฿'+pfFmtMoney(r.valueTHB):'—'}</div><div class="pf-vs">${r.valueUSD!==null?'≈ $'+pfFmtMoney(r.valueUSD,2):''}</div>${r.plPct!==null?`<div class="pf-vs ${cls(r.plTHB)}">${pfSign(r.plTHB)}${pfFmtMoney(Math.abs(r.plPct),2)}% (${pfSign(r.plTHB)}฿${pfFmtMoney(Math.abs(r.plTHB))})</div>`:''}</div></div>`;
        h+=`<div class="pf-detail${open?' open':''}" data-d="${esc(r.ticker)}"><div class="pf-grid"><div><div class="pf-k">จำนวนหุ้นคงเหลือ</div><div class="pf-kv">${pfFmtShares(r.shares)}</div></div><div><div class="pf-k">ราคา (USD)${r.manual?' · ใส่เอง':''}</div><div class="pf-kv">${r.price!==null?pfFmtMoney(r.price,2):'—'}</div>${r.pct!==null?`<div class="${cls(r.pct)}" style="font-size:13px">${pfSign(r.pct)}${pfFmtMoney(Math.abs(r.pct),2)}% วันนี้</div>`:''}</div><div><div class="pf-k">ต้นทุนเฉลี่ยต่อหุ้น (฿)</div><div class="pf-kv">${pfFmtMoney(r.avgCost,2)}</div></div><div><div class="pf-k">ต้นทุนรวม (฿)</div><div class="pf-kv">${pfFmtMoney(r.cost)}</div></div></div>`;
        h+=`<div class="pf-lots"><div class="pf-k" style="margin-bottom:2px">ประวัติการซื้อ</div>${[...r.lots].sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(l=>`<div class="pf-lot"><span>${esc(l.date||'—')} · ${l.kind==='open'?'ยอดยกมา':(l.kind==='sell'?'ขาย':'ซื้อ')}</span><span>${pfFmtShares(l.shares)} หุ้น · ฿${pfFmtMoney(l.cost)}</span><button type="button" data-lot="${l.kind}" data-id="${esc(l.id)}">${l.kind==='open'?'ลบ':(l.kind==='sell'?'ลบ':'แก้ไข')}</button></div>`).join('')}</div>`;
        h+=`<div class="pf-actions"><button type="button" data-manual="${esc(r.ticker)}">ใส่ราคาเอง</button><button type="button" data-sell="${esc(r.ticker)}">ขาย</button><button type="button" data-buy="${esc(r.ticker)}">+ ซื้อเพิ่ม</button></div></div>`;
      });
    }
    if(closedSells.length){
      h+=`<div class="pf-lots" style="margin-top:10px"><div class="pf-k" style="margin-bottom:4px">ประวัติขายหมดแล้ว</div>${[...closedSells].sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(s=>`<div class="pf-lot"><span>${esc(s.date||'—')} · ขาย ${esc(s.ticker)}</span><span>${pfFmtShares(s.shares)} หุ้น · ฿${pfFmtMoney(s.proceeds)}</span><button type="button" data-lot="sell" data-id="${esc(s.id)}">ลบ</button></div>`).join('')}</div>`;
    }
    if(un.count>0) h+=`<div class="pf-note">มีรายการหมวด “ลงทุน” ที่ยังไม่ระบุหุ้น ${un.count} รายการ (รวม ฿${pfFmtMoney(un.total)}) ยังไม่นับในพอร์ต ใช้ปุ่ม <b>ยอดยกมา</b> ใส่ทีเดียวแทนการแก้ทีละรายการ ถ้าใส่แล้วยอดเงินออมในหน้าแรกไม่เปลี่ยน เพราะพอร์ตนี้เป็นมุมมองแยก</div>`;
    h+=`<div class="pf-note">ราคามาจาก Twelve Data (ฟรี) อาจดีเลย์ 1–15 นาที ไม่ใช่เรียลไทม์ · ตัวเลขอาจคลาดจากแอปโบรกเกอร์เล็กน้อยเพราะค่าธรรมเนียมและเรต</div>`;
    if(cache.error) h+=`<div class="pf-warn">ดึงราคาไม่สำเร็จบางส่วน: ${esc(cache.error)}</div>`;
    if(!key) h+=`<div class="pf-note">ใส่ Twelve Data API key ได้ที่ ตั้งค่า → ราคาหุ้น เพื่อให้ดึงราคาอัตโนมัติ</div>`;
    body().innerHTML=h;
  }

  function openPf(){
    overlay.classList.add('open'); render();
    const c=readCache(); if(lsGet(PF_APIKEY_KEY) && Object.keys(lotsByTicker()).length && Date.now()-c.fetchedAt>20*60*1000) refreshPrices();
  }
  function closePf(){ overlay.classList.remove('open'); }

  overlay.addEventListener('click',async e=>{
    const t=e.target;
    if(t.closest('#pfClose')) return closePf();
    if(t.closest('#pfRefresh')){ refreshPrices().then(r=>{ if(r&&r.reason==='no_key') showToast('ใส่ API key ด้านล่างก่อน'); else if(r&&r.reason==='no_holdings') showToast('ยังไม่มีหุ้นในพอร์ต'); else if(r&&r.ok) showToast('อัปเดตราคาแล้ว'); }); return; }
    if(t.closest('#pfAddBuy')) return startBuy('');
    if(t.closest('#pfAddOpen')){ document.getElementById('pfOpenSheet').classList.add('open'); return; }
    if(t.closest('#pfOpCancel')){ document.getElementById('pfOpenSheet').classList.remove('open'); return; }
    if(t.closest('#pfOpSave')){
      const tk=(document.getElementById('pfOpTicker').value||'').trim().toUpperCase().replace(/[^A-Z0-9.\-]/g,'');
      const sh=pfNum(document.getElementById('pfOpShares').value), co=pfNum(document.getElementById('pfOpCost').value);
      if(!tk||!(sh>0)||co===null||co<0){ showToast('กรอกชื่อหุ้น จำนวนหุ้น และต้นทุนให้ครบ'); return; }
      const a=getOpen(); a.push({id:makeId(),ticker:tk,shares:sh,cost:co,date:todayISO()}); setOpen(a);
      ['pfOpTicker','pfOpShares','pfOpCost'].forEach(id=>document.getElementById(id).value='');
      document.getElementById('pfOpenSheet').classList.remove('open'); render();
      if(lsGet(PF_APIKEY_KEY)) refreshPrices(); return;
    }
    if(t.closest('#pfKeySave')){
      const v=(document.getElementById('pfKeyInput').value||'').trim();
      if(!v){ showToast('วาง API key ก่อน'); return; }
      lsSet(PF_APIKEY_KEY,v); showToast('บันทึก key แล้ว'); render(); refreshPrices(); return;
    }
    const manual=t.closest('[data-manual]');
    if(manual){
      const tk=manual.dataset.manual, c=readCache(), cur=c.quotes[tk]?c.quotes[tk].price:'';
      const v=await vaultetPrompt('ราคาต่อหุ้น (USD)',cur,{title:'ราคาของ '+tk,type:'number',required:true,positive:true,okText:'บันทึกราคา'});
      const p=v===null?0:pfNum(String(v)); if(p>0){ c.quotes[tk]={price:p,prev:null,pct:null,at:Date.now(),manual:true}; writeCache(c); render(); }
      return;
    }
    const buy=t.closest('[data-buy]'); if(buy) return startBuy(buy.dataset.buy);
    const lot=t.closest('[data-lot]');
    if(lot){
      if(lot.dataset.lot==='sell'){ delSell(lot.dataset.id); } else if(lot.dataset.lot==='open'){ if((await vaultetAsk("ลบ", 'ลบยอดยกมานี้ใช่ไหม?', true))){ setOpen(getOpen().filter(o=>o.id!==lot.dataset.id)); render(); } }
      else{ const en=entries.find(x=>x.id===lot.dataset.id); if(en) openForm(en); }
      return;
    }
    const row=t.closest('.pf-row');
    if(row){ const tk=row.dataset.t; if(expanded.has(tk)) expanded.delete(tk); else expanded.add(tk); render(); }
  });
  overlay.addEventListener('change',e=>{ if(e.target&&e.target.id==='pfSort'){ sortBy=e.target.value; render(); } });

  const keyIn=document.getElementById('pfKeyInput2'), keySt=document.getElementById('pfKeyStatus2');
  const updKeySt=()=>{ if(!keySt) return; const has=!!lsGet(PF_APIKEY_KEY); keySt.textContent=has?'ตั้งค่าแล้ว':'ยังไม่ได้ตั้งค่า'; keySt.style.color=has?'var(--v-in)':'var(--v-muted)'; }; updKeySt();
  document.getElementById('pfKeySave2')?.addEventListener('click',()=>{ const v=(keyIn.value||'').trim(); if(!v){ showToast('วาง API key ก่อน'); return; } lsSet(PF_APIKEY_KEY,v); keyIn.value=''; updKeySt(); showToast('บันทึก key แล้ว'); if(Object.keys(lotsByTicker()).length) refreshPrices(); });
  document.getElementById('pfKeyDel2')?.addEventListener('click',()=>{ try{ localStorage.removeItem(PF_APIKEY_KEY); }catch(_){} updKeySt(); showToast('ลบ key แล้ว'); });
  /* ---- ขายหุ้น ---- */
  const sell=document.createElement('div'); sell.id='pfSellSheet';
  sell.innerHTML='<div class="pf-sell-card"><div class="pf-sell-h" id="pfSellH">ขายหุ้น</div><label>จำนวนหุ้นที่ขาย</label><input id="pfSellSh" type="number" inputmode="decimal" step="any"><label>เงินบาทที่ได้รับ</label><input id="pfSellAmt" type="number" inputmode="decimal" step="any"><label>เข้าบัญชี</label><select id="pfSellAcc"></select><div class="pf-sell-act"><button type="button" id="pfSellCancel">ยกเลิก</button><button type="button" id="pfSellOk">บันทึกขาย</button></div></div>';
  overlay.appendChild(sell); let sellT='';
  function openSell(t){ const L=lotsByTicker()[t]; if(!L) return; sellT=t; const sh=L.reduce((q,l)=>q+l.shares,0);
    document.getElementById('pfSellH').textContent='ขาย '+t+' (ถืออยู่ '+pfFmtShares(sh)+' หุ้น)';
    document.getElementById('pfSellSh').value=''; document.getElementById('pfSellAmt').value='';
    document.getElementById('pfSellAcc').innerHTML=accounts.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.name)+'</option>').join('');
    sell.classList.add('open'); }
  async function delSell(id){ if(!(await vaultetAsk("ลบ", 'ลบรายการขายนี้? รายรับที่เกี่ยวข้องจะถูกลบด้วย', true))) return; const a=getSells(), x=a.find(q=>q.id===id); setSells(a.filter(q=>q.id!==id));
    if(x&&x.entryId){ const i=entries.findIndex(e=>e.id===x.entryId); if(i>-1){ entries.splice(i,1); saveEntries(); } }
    render(); try{ if(typeof window.render==='function') window.render(); else renderAccountsSummary(); }catch(_){} }
  overlay.addEventListener('click',e=>{
    const b=e.target.closest('[data-sell]'); if(b) return openSell(b.dataset.sell);
    if(e.target.closest('#pfSellCancel')) return sell.classList.remove('open');
    if(!e.target.closest('#pfSellOk')) return;
    const L=lotsByTicker()[sellT]; if(!L) return; const sh=L.reduce((q,l)=>q+l.shares,0), cost=L.reduce((q,l)=>q+l.cost,0);
    const n=pfNum(document.getElementById('pfSellSh').value), amt=pfNum(document.getElementById('pfSellAmt').value), acc=document.getElementById('pfSellAcc').value;
    if(!(n>0)||n>sh+1e-9||!(amt>0)||!acc){ showToast('กรอกจำนวนหุ้น (ไม่เกินที่ถือ) เงินที่ได้ และบัญชีให้ครบ'); return; }
    const red=Math.round(cost*Math.min(1,n/sh)*100)/100;
    const buyLot=L.find(l=>l.kind==='buy'&&l.cat);
    const fromCat=(buyLot&&buyLot.cat)||activeInvestCat();
    const res=commitEntry({type:'income',category:WITHDRAW_CAT,amount:amt,date:todayISO(),note:'ขายหุ้น '+sellT,accountId:acc});
    if(!res||!res.ok){ showToast('บันทึกไม่สำเร็จ: '+((res&&res.error)||'')); return; }
    res.entry.fromCat=fromCat; res.entry.costBasis=red; res.entry.sellTicker=sellT; saveEntries();
    const a=getSells(); a.push({id:makeId(),ticker:sellT,date:todayISO(),shares:n,proceeds:amt,cost:red,entryId:res.entry.id}); setSells(a);
    sell.classList.remove('open'); render(); try{ if(typeof window.render==='function') window.render(); else renderAccountsSummary(); }catch(_){} showToast('บันทึกการขายแล้ว');
  });
  function startBuy(ticker){
    openForm(null);
    try{ setFormType('saving'); selectedCategory=activeInvestCat(); if(typeof selectedGoalId!=='undefined') selectedGoalId=''; orphanCategory=null; renderCatGrid(); }catch(_){}
    const tk=document.getElementById('investTicker'); if(tk) tk.value=ticker||'';
    syncInvestFields();
  }

  /* ---------- ฟอร์มบันทึก: ช่องหุ้นเมื่อเลือกหมวดลงทุน ---------- */
  const block=document.createElement('div'); block.id='investFields'; block.style.display='none';
  block.innerHTML=`<label class="field-label">หุ้น/ETF ที่ซื้อ</label><input id="investTicker" type="text" placeholder="เช่น QQQM" autocapitalize="characters" autocomplete="off"><label class="field-label">จำนวนหุ้นที่ได้ (ดูจากแอปโบรกเกอร์)</label><input id="investShares" type="number" inputmode="decimal" step="any" min="0" placeholder="เช่น 0.0295991"><div class="invest-hint">ไม่ใส่ก็ได้ แต่รายการนี้จะไม่นับในพอร์ต · ช่อง “จำนวนเงิน” ด้านบนคือเงินบาทที่จ่ายจริง</div>`;
  const grid=document.getElementById('catGrid'); if(grid) grid.insertAdjacentElement('afterend',block);
  function syncInvestFields(){ block.style.display=(formType==='saving'&&isInvestCat(selectedCategory))?'block':'none'; }
  const _rcg=renderCatGrid; renderCatGrid=function(){ _rcg.apply(this,arguments); syncInvestFields(); };
  const _of=openForm; openForm=function(entry){
    _of.apply(this,arguments);
    const tk=document.getElementById('investTicker'), sh=document.getElementById('investShares');
    if(tk) tk.value=(entry&&entry.ticker)?entry.ticker:''; if(sh) sh.value=(entry&&entry.shares)?entry.shares:'';
    syncInvestFields();
  };
  const _cf=closeForm; closeForm=function(){ _cf.apply(this,arguments); setTimeout(render,0); };
  const sb=document.getElementById('submitBtn');
  if(sb) sb.addEventListener('click',function(e){
    window.__vaultetInvestExtra=null;
    if(!(formType==='saving'&&isInvestCat(selectedCategory))) return;
    const tk=(document.getElementById('investTicker').value||'').trim().toUpperCase().replace(/[^A-Z0-9.\-]/g,'');
    const raw=(document.getElementById('investShares').value||'').trim(), sh=pfNum(raw);
    if(!tk&&!raw){ window.__vaultetInvestExtra={ticker:'',shares:null}; return; }
    if(!tk||!(sh>0)){ e.stopImmediatePropagation(); e.preventDefault(); showToast('ใส่ชื่อหุ้นกับจำนวนหุ้นให้ครบ หรือเว้นว่างทั้งสองช่อง'); return; }
    window.__vaultetInvestExtra={ticker:tk,shares:sh};
  },true);
  const _ce=commitEntry; commitEntry=function(payload){
    const extra=window.__vaultetInvestExtra; window.__vaultetInvestExtra=null;
    if(payload.type === 'saving'){
      if(!isInvestCat(payload.category) || extra){
        payload = {...payload, investment:isInvestCat(payload.category) ? extra : null};
      }
    }
    return _ce.call(this, payload);
  };

  /* ---------- ปุ่มหน้าแรก: งบ → พอร์ตหุ้น ---------- */
  document.getElementById('openPortfolioBtn')?.addEventListener('click',openPf);

  /* ---------- ดึงราคาเองตอนเปิดแอป (ถ้าราคาล่าสุดเก่าเกิน 20 นาที) ---------- */
  setTimeout(()=>{
    try{
      const c=readCache();
      if(lsGet(PF_APIKEY_KEY) && Object.keys(lotsByTicker()).length && Date.now()-c.fetchedAt>20*60*1000) refreshPrices();
    }catch(_){}
  },2500);
})();
