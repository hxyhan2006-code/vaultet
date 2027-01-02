// Vaultet — app/12b-drive-banners.js : แจ้งเตือนค้างสำรอง Drive, ส่วนเสริมพอร์ต/AI/DCA และแถบกู้คืนจาก Drive (แยกจาก app/12-portfolio.js ใน ds150)
(function(){
  const PF_OPEN_KEY='vaultet_portfolio_open_v1';
  const PF_SELL_KEY='vaultet_portfolio_sells_v1';
  const DIRTY_DAY_KEY='vaultet_dirty_notice_day_v1';
  const SYNCED_HASH_KEY='vaultet_drive_synced_hash_v1';
  const DIRTY_DISMISSED_KEY='vaultet_dirty_dismissed_date';
  try{ [DIRTY_DAY_KEY,SYNCED_HASH_KEY,DIRTY_DISMISSED_KEY].forEach(k=>VAULTET_BACKUP_EXCLUDED_KEYS.add(k)); }catch(_){}
  const lsGet=k=>{try{return localStorage.getItem(k);}catch(_){return null;}};
  const lsSet=(k,v)=>{try{localStorage.setItem(k,v);return true;}catch(_){return false;}};

  /* ---------- เตือนเมื่อมีข้อมูลที่ยังไม่ได้สำรองขึ้น Drive ---------- */
  function coreHash(){
    const o={entries,categories:CATS_BY_TYPE,accounts,reservedItems,loans,recurringExpenses,debts,budgets,emergencyFundConfig,pf:(lsGet(PF_OPEN_KEY)||'')+(lsGet(PF_SELL_KEY)||''),goals:lsGet('vaultet_goals_v1')||'',want:(lsGet('vaultet_want_rules_v1')||'')+'|'+(lsGet('vaultet_want_clips_v1')||''),awards:lsGet('vaultet_awards_v1')||'',rhythm:lsGet('vaultet_rhythm_v1')||''};
    return vaultetSha256(JSON.stringify(o));
  }
  const _up=gdriveUploadBackup;
  gdriveUploadBackup=async function(){
    let h=null; try{ h=coreHash(); }catch(_){}
    const r=await _up.apply(this,arguments);
    if(h) lsSet(SYNCED_HASH_KEY,h);
    try{ renderDirty(); }catch(_){}
    return r;
  };
  const bn=document.createElement('div'); bn.className='backup-banner dd'; bn.id='driveDirtyBanner';
  const anchor=document.getElementById('backupBanner'); if(anchor) anchor.insertAdjacentElement('afterend',bn);
  /* สถานะข้อมูลค้างซิงก์: ไม่เด้งแบนเนอร์หลังบันทึกแบบเรียลไทม์อีกต่อไป
     - ระหว่างวัน: แสดงจุดไฟเล็กๆ ที่ปุ่มตั้งค่า (#gameSettingsBtn และ #settingsBtn เดิม) + ป้าย "ค้างสำรอง" ในแถวสำรองตอนนี้แทน
     - แบนเนอร์: แสดงได้สูงสุดวันละครั้ง ตอนเปิดแอปครั้งแรกของวัน และถ้ากด ✕ จะไม่แสดงอีกทั้งวัน */
  function isDirty(){
    try{
      const clientId=lsGet(GDRIVE_CLIENT_ID_KEY), fileId=lsGet(GDRIVE_FILE_ID_KEY);
      if(!(clientId&&fileId)) return false;
      const tokenOk=!!(gdriveAccessToken&&Date.now()<gdriveAccessTokenExpiry), auto=lsGet(GDRIVE_AUTOSYNC_KEY)==='1';
      if(tokenOk&&auto) return false;
      return lsGet(SYNCED_HASH_KEY)!==coreHash();
    }catch(_){ return false; }
  }
  function updateDirtyDot(dirty){
    ['gameSettingsBtn','settingsBtn'].forEach(id=>{
      const btn=document.getElementById(id); if(!btn) return;
      let dot=btn.querySelector('.dirty-dot');
      if(dirty&&!dot){
        try{ if(getComputedStyle(btn).position==='static') btn.style.position='relative'; }catch(_){}
        dot=document.createElement('i'); dot.className='dirty-dot'; dot.setAttribute('aria-hidden','true');
        dot.style.cssText='position:absolute;top:5px;right:5px;width:8px;height:8px;border-radius:50%;background:var(--v-xfer,#f2c94c);box-shadow:0 0 0 2px var(--v-surface,#131518);pointer-events:none;display:block';
        btn.appendChild(dot);
      }
      if(dot) dot.style.display=dirty?'block':'none';
      if(dirty) btn.setAttribute('title','มีข้อมูลที่ยังไม่ได้สำรองขึ้น Google Drive'); else btn.removeAttribute('title');
    });
    const side=document.querySelector('#vSetBackupNow .v-set-side');
    if(side) side.innerHTML=dirty?'<span class="v-set-pill">ค้างสำรอง</span>':'';
  }
  function renderDirty(){
    const dirty=isDirty();
    updateDirtyDot(dirty);
    if(!dirty) bn.classList.remove('show');
  }
  window.vaultetIsDriveDirty=isDirty;
  window.vaultetSyncDriveDirty=renderDirty;
  function renderDirtyBannerBody(){
    bn.innerHTML=`<span class="v-bn-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7.5 18a4.5 4.5 0 0 1-.6-9 5.5 5.5 0 0 1 10.6-1.2A4 4 0 0 1 17 18"/><path d="M12 11.5v7M9.2 14.3L12 11.5l2.8 2.8"/></svg></span>`
      +`<span class="v-bn-copy"><b>มีข้อมูลค้างสำรองขึ้น Drive</b><small>แตะสำรองเลย · ปัดเพื่อปิด</small></span>`
      +`<button type="button" id="ddNow">สำรองเลย</button>`;
  }
  function maybeShowDirtyBanner(){
    const today=todayISO();
    if(lsGet(DIRTY_DAY_KEY)===today) return; // เช็กไปแล้ววันนี้ = ไม่ใช่การเปิดแอปครั้งแรกของวัน
    lsSet(DIRTY_DAY_KEY,today);
    if(lsGet(DIRTY_DISMISSED_KEY)===today) return;
    if(!isDirty()) return;
    bn.style.transform=''; bn.style.opacity=''; bn.style.transition=''; bn.classList.remove('is-dragging');
    renderDirtyBannerBody();
    bn.classList.add('show','first');
  }
  bn.addEventListener('click',e=>{
    if(e.target.closest('#ddNow')){ Promise.resolve(runGDriveSync(false)).then(()=>renderDirty()).catch(()=>{}); }
  });
  (function bindDirtySwipe(){
    let active=false, pid=null, sx=0, sy=0, dx=0, dy=0, axis=null, moved=false;
    bn.addEventListener('pointerdown',e=>{
      if(!bn.classList.contains('show')||e.target.closest('#ddNow')||(e.pointerType==='mouse'&&e.button!==0)) return;
      active=true; pid=e.pointerId; sx=e.clientX; sy=e.clientY; dx=0; dy=0; axis=null; moved=false;
    });
    window.addEventListener('pointermove',e=>{
      if(!active||e.pointerId!==pid) return;
      dx=e.clientX-sx; dy=e.clientY-sy;
      if(!axis&&Math.hypot(dx,dy)>=8){
        if(Math.abs(dx)<=Math.abs(dy)){ active=false; return; }
        axis='x'; moved=true; bn.classList.add('is-dragging');
        try{ bn.setPointerCapture(pid); }catch(_){}
      }
      if(axis!=='x') return;
      const p=Math.min(1,Math.abs(dx)/130);
      bn.style.transform=`translate3d(${dx}px, 0, 0)`;
      bn.style.opacity=String(Math.max(0.15,1-p*0.85));
    });
    const end=e=>{
      if(!active||e.pointerId!==pid) return;
      active=false;
      if(moved){ try{ bn.releasePointerCapture(pid); }catch(_){} }
      bn.classList.remove('is-dragging');
      if(e.type!=='pointercancel'&&axis==='x'&&Math.abs(dx)>=54){
        lsSet(DIRTY_DISMISSED_KEY,todayISO());
        bn.style.transition='transform .2s ease, opacity .18s ease';
        bn.style.transform=`translate3d(${dx>=0?'110vw':'-110vw'}, 0, 0)`;
        bn.style.opacity='0';
        setTimeout(()=>{ bn.classList.remove('show'); bn.style.transform=''; bn.style.opacity=''; bn.style.transition=''; },220);
        return;
      }
      if(moved){
        bn.style.transition='transform .2s cubic-bezier(.22, 1, .36, 1), opacity .18s ease';
        bn.style.transform=''; bn.style.opacity='';
        setTimeout(()=>{ bn.style.transition=''; },220);
      }
    };
    window.addEventListener('pointerup',end);
    window.addEventListener('pointercancel',end);
  })();
  let dt=null; const later=ms=>{ clearTimeout(dt); dt=setTimeout(()=>{ try{renderDirty();}catch(_){} },ms); };
  try{
    const _si=localStorage.setItem.bind(localStorage), _ri=localStorage.removeItem.bind(localStorage);
    localStorage.setItem=function(k,v){ const r=_si(k,v); try{ if(shouldBackupLocalStorageKey(String(k))) later(6000); }catch(_){} return r; };
    localStorage.removeItem=function(k){ const r=_ri(k); try{ if(shouldBackupLocalStorageKey(String(k))) later(6000); }catch(_){} return r; };
  }catch(_){}
  document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible'){ later(1500); setTimeout(()=>{ try{maybeShowDirtyBanner();}catch(_){} },1600); } });
  setTimeout(()=>{ try{ renderDirty(); maybeShowDirtyBanner(); }catch(_){} },2500);
})();

(function(){
  const cb=document.getElementById('pfClose');
  if(cb) cb.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const b=document.getElementById('pfRefresh');
  if(b) b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>';
  /* การขายหุ้นหักจากหมวดลงทุนด้วยต้นทุน และถอนเป้าหมายหักจากหมวดเป้าหมาย ไม่ไปหักเงินสำรองฉุกเฉิน */
  getSavedByCategory=function(through){
    const m={}, tg={}; let w=0;
    const goalCat=(typeof GOAL_CAT!=='undefined'&&GOAL_CAT)?GOAL_CAT:'เป้าหมาย';
    entries.forEach(e=>{
      if(through && e.date>through) return;
      if(e.type==='saving'){ const c=e.category||'อื่นๆ'; m[c]=(m[c]||0)+toCents(e.amount); }
      else if(e.type==='income'&&e.category===WITHDRAW_CAT){
        if(e.fromCat&&e.costBasis!=null) tg[e.fromCat]=(tg[e.fromCat]||0)+toCents(e.costBasis);
        else if(e.goalId) tg[goalCat]=(tg[goalCat]||0)+toCents(e.amount);
        else w+=toCents(e.amount);
      }
    });
    Object.keys(tg).forEach(k=>{
      const targetKey = m[k]!=null ? k : ((k==='ลงทุน'||k==='ลงทุนหุ้น') ? (m['ลงทุนหุ้น']!=null?'ลงทุนหุ้น':(m['ลงทุน']!=null?'ลงทุน':null)) : null);
      if(targetKey!=null) m[targetKey]=Math.max(0,m[targetKey]-tg[k]);
    });
    Object.keys(m).sort((a,b)=>(b.includes('สำรอง')?1:0)-(a.includes('สำรอง')?1:0)).forEach(k=>{ const d=Math.min(m[k],w); m[k]-=d; w-=d; });
    Object.keys(m).forEach(k=>m[k]/=100);
    return m;
  };
  try{ renderAccountsSummary(); }catch(_){}
})();

(function(){
  const J=(k,d)=>{try{const x=JSON.parse(localStorage.getItem(k)||'');return x==null?d:x;}catch(_){return d;}};
  const r2=n=>Math.round((Number(n)||0)*100)/100;
  const ym=d=>String(d||'').slice(0,7);
  function pfData(){
    const lots={}, add=(t,sh,c)=>{const l=lots[t]=lots[t]||{shares:0,cost:0};l.shares+=sh;l.cost+=c;};
    J('vaultet_portfolio_open_v1',[]).forEach(o=>{if(o&&o.ticker&&+o.shares>0)add(String(o.ticker).toUpperCase(),+o.shares,+o.cost||0);});
    const buys=entries.filter(e=>e.type==='saving'&&e.ticker&&+e.shares>0);
    buys.forEach(e=>add(String(e.ticker).toUpperCase(),+e.shares,+e.amount||0));
    let realized=0;
    J('vaultet_portfolio_sells_v1',[]).forEach(x=>{const t=String(x.ticker||'').toUpperCase(); if(lots[t]){lots[t].shares-=+x.shares;lots[t].cost-=+x.cost||0;} realized+=(+x.proceeds||0)-(+x.cost||0);});
    const pc=J('vaultet_pf_prices_v1',{}), fx=pc.fx&&pc.fx.rate>0?pc.fx.rate:null, q=pc.quotes||{};
    const hs=[]; let val=0,cost=0,costPriced=0;
    Object.keys(lots).forEach(t=>{const L=lots[t]; if(L.shares<=1e-7)return; const p=q[t]&&q[t].price; const v=(p&&fx)?L.shares*p*fx:null;
      hs.push({ticker:t,shares:r2(L.shares*1e4)/1e4,costTHB:r2(L.cost),avgCostTHB:r2(L.cost/L.shares),priceUSD:p||null,valueTHB:v==null?null:r2(v),plTHB:v==null?null:r2(v-L.cost),plPct:(v!=null&&L.cost>0)?r2((v-L.cost)/L.cost*100):null}); cost+=L.cost; if(v!=null){val+=v; costPriced+=L.cost;}});
    hs.forEach(h=>{h.allocPct=(val>0&&h.valueTHB!=null)?r2(h.valueTHB/val*100):null;});
    const m={}; buys.forEach(e=>{const k=ym(e.date); m[k]=m[k]||{month:k,count:0,amountTHB:0}; m[k].count++; m[k].amountTHB+=+e.amount||0;});
    const months=Object.values(m).sort((a,b)=>a.month<b.month?1:-1).slice(0,6);
    const nowM=ym(todayISO());
    return {hs,val,cost,costPriced,realized,fx,asOf:pc.fetchedAt?new Date(pc.fetchedAt).toISOString().slice(0,16).replace('T',' '):null,months,thisMonth:m[nowM]||{month:nowM,count:0,amountTHB:0}};
  }
  /* ---------- AI: ใส่พอร์ต + รายการล่าสุดเข้า context ---------- */
  (window.__vaultetAiPatches=window.__vaultetAiPatches||[]).push(function(){
  const origPrompt=buildFinancialAnalystSystemPrompt;
  buildFinancialAnalystSystemPrompt=function(snapshot,profile){
    let base=origPrompt(snapshot,profile), extra='';
    try{
      const d=pfData();
      extra='\n\nข้อมูลเพิ่มเติมจากแอป (ใช้อ้างอิงได้ตามจริง ห้ามเดาเกินจากนี้):\n'
       +'พอร์ตหุ้น (หน่วยบาท ต้นทุนคือเงินบาทที่จ่ายจริงตามที่ผู้ใช้บันทึก ราคาเป็น USD): '+JSON.stringify({fxUSDTHB:d.fx,priceAsOf:d.asOf,holdings:d.hs,totalValueTHB:r2(d.val),totalCostTHB:r2(d.cost),unrealizedPLTHB:d.costPriced>0?r2(d.val-d.costPriced):null,realizedPLTHB:r2(d.realized),dcaThisMonth:d.thisMonth,dcaLast6Months:d.months})+'\n'
       +'แนวทางเมื่อคุยเรื่องหุ้น/การลงทุน: ใช้ตัวเลขพอร์ตจริงของผู้ใช้ คุยเรื่องวินัย DCA การกระจายความเสี่ยง (เช่น สัดส่วนหุ้นตัวเดียว ความผันผวน) ผลของค่าเงินบาท/ดอลลาร์ และเทียบกับเงินสำรองฉุกเฉิน หนี้ และกระแสเงินสดของผู้ใช้ ห้ามทำนายราคา ห้ามฟันธงให้ซื้อหรือขายหุ้นตัวใดตัวหนึ่ง ไม่มีข่าวหรือราคาเรียลไทม์ ถ้าราคาในข้อมูลเก่าให้บอกวันที่ และตัวเลขกำไรอาจคลาดจากแอปโบรกเกอร์เล็กน้อย ถ้าอ้างความรู้ทั่วไปเกี่ยวกับตัวหุ้น/กองทุน ให้บอกว่าเป็นความรู้ทั่วไป อาจไม่เป็นปัจจุบัน';
    }catch(e){}
    return base+extra;
  };
  });
  /* ---------- DCA เดือนนี้ ในหน้าพอร์ต ---------- */
  function injectDca(){
    const body=document.getElementById('pfBody'); if(!body||body.querySelector('.pf-dca'))return;
    const tools=body.querySelector('.pf-tools'); if(!tools)return;
    const pf=pfData(), t=pf.thisMonth, prev=pf.months.find(x=>x.month!==t.month);
    const d=document.createElement('div'); d.className='pf-dca';
    d.innerHTML='<span>DCA เดือนนี้</span><span><b>'+t.count+' ครั้ง · ฿'+Math.round(t.amountTHB).toLocaleString('en-US')+'</b>'+(prev?' <span class="mut">(เดือนก่อน '+prev.count+' ครั้ง · ฿'+Math.round(prev.amountTHB).toLocaleString('en-US')+')</span>':'')+'</span>';
    tools.parentNode.insertBefore(d,tools);
  }
  const pfBodyEl=document.getElementById('pfBody');
  if(pfBodyEl) new MutationObserver(()=>injectDca()).observe(pfBodyEl,{childList:true});
  /* ---------- กู้ข้อมูลจาก Drive ตอนแอปว่าง ---------- */
  function showRestoreBar(){
    if(document.getElementById('vaultRestoreBar'))return;
    const b=document.createElement('div'); b.id='vaultRestoreBar';
    b.innerHTML='<span class="v-bn-ic is-ok" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7.5 18a4.5 4.5 0 0 1-.6-9 5.5 5.5 0 0 1 10.6-1.2A4 4 0 0 1 17 18"/><path d="M12 11.5v7M9.2 15.8l2.8 2.8 2.8-2.8"/></svg></span>'
      +'<span class="v-bn-copy"><b>พบไฟล์สำรองบน Drive</b><small>กู้คืนไหม · ปัดเพื่อปิด</small></span>'
      +'<button class="go" type="button">กู้คืน</button>';
    const dismiss=dir=>{
      try{sessionStorage.setItem('vaultet_restore_bar_x','1');}catch(_){}
      b.classList.remove('is-dragging');
      b.style.transition='transform .22s ease, opacity .2s ease';
      b.style.transform=dir==='left'?'translate3d(calc(-50% - 120vw), 0, 0)':dir==='right'?'translate3d(calc(-50% + 120vw), 0, 0)':'translate3d(-50%, -90px, 0)';
      b.style.opacity='0';
      setTimeout(()=>b.remove(),230);
    };
    b.querySelector('.go').onclick=async()=>{
      try{
        const data=await gdriveDownloadBackup({interactive:true});
        b.remove();
        promptRestore(data,'Google Drive');
      }catch(e){showToast(gdriveErrorText(e,'restore'),{tone:gdriveErrorCode(e)==='popup_closed'?'info':'err'});}
    };
    let active=false, pid=null, sx=0, sy=0, dx=0, dy=0, axis=null, moved=false;
    b.addEventListener('pointerdown',e=>{
      if(e.target.closest('.go')||(e.pointerType==='mouse'&&e.button!==0)) return;
      active=true; pid=e.pointerId; sx=e.clientX; sy=e.clientY; dx=0; dy=0; axis=null; moved=false;
    });
    window.addEventListener('pointermove',e=>{
      if(!active||e.pointerId!==pid) return;
      dx=e.clientX-sx; dy=e.clientY-sy;
      if(!axis&&Math.hypot(dx,dy)>=7){
        axis=Math.abs(dx)>=Math.abs(dy)?'x':'y'; moved=true; b.classList.add('is-dragging');
        try{ b.setPointerCapture(pid); }catch(_){}
      }
      if(!axis) return;
      if(axis==='x'){
        const p=Math.min(1,Math.abs(dx)/120);
        b.style.transform=`translate3d(calc(-50% + ${dx}px), 0, 0)`;
        b.style.opacity=String(Math.max(0.15,1-p*0.85));
      }else{
        const ty=dy<0?dy:dy*0.2;
        const p=Math.min(1,Math.max(0,-dy)/56);
        b.style.transform=`translate3d(-50%, ${ty}px, 0)`;
        b.style.opacity=String(Math.max(0.15,1-p*0.85));
      }
    });
    const end=e=>{
      if(!active||e.pointerId!==pid) return;
      active=false;
      if(moved){ try{ b.releasePointerCapture(pid); }catch(_){} }
      if(e.type!=='pointercancel'){
        if(axis==='x'&&Math.abs(dx)>=44){ dismiss(dx>=0?'right':'left'); return; }
        if(axis==='y'&&dy<=-22){ dismiss('up'); return; }
      }
      b.classList.remove('is-dragging');
      if(moved){
        b.style.transition='transform .2s cubic-bezier(.22, 1, .36, 1), opacity .18s ease';
        b.style.transform='translate3d(-50%, 0, 0)'; b.style.opacity='1';
        setTimeout(()=>{ b.style.transition=''; },220);
      }
    };
    window.addEventListener('pointerup',end);
    window.addEventListener('pointercancel',end);
    document.body.appendChild(b);
  }
  setTimeout(()=>{try{
    if(sessionStorage.getItem('vaultet_restore_bar_x'))return;
    if((typeof isVaultetPayloadEmpty==='function'?isVaultetPayloadEmpty(buildBackupPayload()):(entries.length===0&&accounts.filter(a=>a.name!=='ไม่ระบุบัญชี').length===0))&&localStorage.getItem(GDRIVE_CLIENT_ID_KEY))showRestoreBar();
  }catch(_){}},1600);
})();
