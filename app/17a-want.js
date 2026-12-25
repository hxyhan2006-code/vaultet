// สิทธิ์ใช้จ่ายจากคลิปที่จดเอง ไม่เขียนข้อมูลบัญชี
(()=>{
  const rules='vaultet_want_rules_v1', clips='vaultet_want_clips_v1';
  const read=k=>{
    try{
      const rows=JSON.parse(localStorage.getItem(k)||'[]');
      return Array.isArray(rows)?rows.filter(r=>typeof r?.id==='string'):[];
    }catch{return [];}
  };
  function save(k,row){
    try{localStorage.setItem(k,JSON.stringify([...read(k).filter(r=>r.id!==row.id),row]));return true;}
    catch{showToast('บันทึกไม่ได้ โปรดตรวจพื้นที่ว่าง');return false;}
  }
  function saveClip(d,n){
    try{
      const next=read(clips).filter(r=>r.id!==d);
      if(n>0)next.push({id:d,n});
      localStorage.setItem(clips,JSON.stringify(next));
      return true;
    }catch{showToast('บันทึกไม่ได้ โปรดตรวจพื้นที่ว่าง');return false;}
  }
  window.mergeWantCategory=(src,dst)=>{
    for(const r of read(rules)){
      if(Array.isArray(r.cats)&&r.cats.includes(src)){
        save(rules,{...r,cats:[...new Set(r.cats.map(c=>c===src?dst:c))],ids:r.ids?.filter(id=>budgets.some(b=>b.id===id))||null});
      }
    }
  };
  const cash=n=>'฿'+(n/100).toLocaleString('th-TH',{maximumFractionDigits:2});
  const thDay=d=>(typeof vaultetDateLabel==='function'?vaultetDateLabel(d):d)||d;
  const thMonth=m=>(typeof monthLabel==='function'?monthLabel(m):m)||m;
  const count=d=>{const n=read(clips).find(x=>x.id===d)?.n;return Number.isInteger(n)&&n>=0&&n<=9999?n:0;};
  const readyCash=()=>toCents(getTotalMoneyAllAccounts(addDaysISO(todayISO(),1)))-toCents(getTotalReserved());
  function wallet(month,skip=null){
    const rule=read(rules).filter(r=>r.id<=month).sort((a,b)=>b.id.localeCompare(a.id))[0]||{};
    const cats=new Set(Array.isArray(rule.cats)?rule.cats.filter(c=>typeof c==="string"):[]);
    const min=Number.isInteger(rule.min)&&rule.min>=1&&rule.min<=9999?rule.min:1;
    const rate=Number.isInteger(rule.rate)&&rule.rate>0&&rule.rate<=100000000?rule.rate:10000;
    const rows=computeBudgetSummary(month,'expense').rows;
    const linked=rows.filter(b=>b.categories.some(c=>cats.has(c)));
    const selected=rule.id===month&&Array.isArray(rule.ids)?rule.ids:null;
    const used=new Set();
    let cap=0,conflict=false;
    for(const b of linked){
      if(selected&&!selected.includes(b.id))continue;
      if(b.categories.some(c=>!cats.has(c)||used.has(c))){conflict=true;break;}
      b.categories.forEach(c=>used.add(c));
      cap+=toCents(b.budget);
    }
    if(conflict)cap=0;
    const extra=[...new Map(read(clips).map(x=>[x.id,x])).values()].filter(x=>isValidISODate(x.id)&&monthKey(x.id)===month&&x.id<=todayISO()&&Number.isInteger(x.n)&&x.n<=9999)
      .reduce((s,x)=>s+Math.max(0,x.n-min),0);
    const raw=extra*rate;
    const spent=entries.reduce((s,e)=>e.type==='expense'&&e.id!==skip&&e.date<=todayISO()&&monthKey(e.date)===month&&cats.has(e.category)?s+toCents(e.amount):s,0);
    const unlocked=Math.min(raw,cap);
    return {on:!!rule.on,cats,min,rate,rows,selected,conflict,cap,raw,spent,unlocked,left:Math.max(0,unlocked-spent)};
  }
  window.wantWallet=wallet;
  let date='',histOpen=false,cfgOpen=false,lastDay=todayISO();
  setInterval(()=>{
    if(todayISO()===lastDay)return;
    lastDay=todayISO();
    if(document.querySelector('#ux-game.active'))window.refreshPlayer?.();
  },30000);
  window.renderWant=()=>{
    const root=document.getElementById('wantPanel');
    if(!root)return;
    if(!root.dataset.wpBound){
      root.dataset.wpBound='1';
      root.addEventListener('toggle',e=>{
        if(!e.target.isConnected)return;
        if(e.target.id==='wpHistDet')histOpen=e.target.open;
        if(e.target.id==='wpCfgDet')cfgOpen=e.target.open;
      },true);
    }
    const today=todayISO();
    const day=date||today,month=monthKey(day),w=wallet(month),n=count(day);
    const esc=escapeHtml;
    const names=[...new Set([...CATS_BY_TYPE.expense,...w.cats])];
    const delta=Math.min(w.rate,w.cap-w.unlocked);
    const next=!w.cap?"คลิปเกินเก็บเป็นเครดิต · ยังไม่ปลดล็อก":
      !delta?"เต็มเพดานแล้ว · คลิปเกินเก็บเป็นเครดิต เพิ่มสิทธิ์เมื่อเพิ่มงบ":
      n<w.min?"อีก "+(w.min-n)+" คลิปถึงเป้า · หลังจากนั้น +"+cash(delta):
      "คลิปถัดไปปลดล็อก +"+cash(delta);
    const overAllow=w.spent>w.unlocked?w.spent-w.unlocked:0;
    const overCap=w.cap&&w.spent>w.cap?w.spent-w.cap:0;
    const overMsg=overAllow&&overCap
      ?'เกินสิทธิ์ '+cash(overAllow)+' · เกินงบ '+cash(overCap)
      :overAllow?'เกินสิทธิ์ '+cash(overAllow)
      :overCap?'เกินงบ '+cash(overCap):'';
    const warnings=[
      w.conflict?'งบที่ผูกมีหมวดอื่นปนหรือเลือกงบซ้อน · ปรับในตั้งค่า Want หรือหน้าจัดการงบ'
        :!w.cap?'ยังไม่มีงบหมวด Want ในเดือนนี้ · จดคลิปเก็บเครดิตไว้ก่อนได้':'',
      overMsg,
      w.left>Math.max(0,readyCash())?'เงินพร้อมใช้หลังหักเงินกันไว้ต่ำกว่าสิทธิ์':'',
      [...w.cats].some(c=>!CATS_BY_TYPE.expense.includes(c))?'หมวดเดิมหายไป โปรดเลือกหมวดใหม่':''
    ].filter(Boolean);
    const needBudgetBtn=w.on&&(!w.cap||w.conflict)
      ?'<button type="button" id="wpOpenBudget" class="wp-link-btn">ไปตั้ง/แก้งบเดือนนี้</button>':'';
    const histRows=read(clips)
      .filter(x=>/^\d{4}-\d\d-\d\d$/.test(x.id)&&x.id<=today&&x.n>0)
      .sort((a,b)=>b.id.localeCompare(a.id))
      .map(x=>`<button type="button" data-day="${x.id}">${esc(thDay(x.id))} · ${Number(x.n)} คลิป</button>`).join('');
    root.innerHTML=`<section class="v-card wp">
      <div class="wp-line"><strong>${esc(thDay(day))} · YouTube</strong>${date?'<button type="button" id="wpToday">วันนี้</button>':'<small>จดจำนวนคลิป</small>'}</div>
      ${w.on?`<div class="wp-line wp-counter"><button type="button" id="wpMinus" aria-label="ลดคลิป" ${!n?'disabled':''}>−</button>
      <strong aria-live="polite">${n} / ${w.min} คลิป</strong><button type="button" id="wpPlus" aria-label="เพิ่มคลิป">+</button></div>
      <small class="wp-next">${next}</small>
      <div class="wp-wallet"><div class="wp-line"><span>สิทธิ์ Want คงเหลือ</span><small>${esc(thMonth(month))}</small></div><b>${cash(w.left)}</b>
      <progress max="${w.cap||1}" value="${w.unlocked}" aria-label="ปลดล็อกเทียบงบ"></progress>
      <div class="wp-metrics">${[['ปลดล็อก',w.unlocked],['เพดาน',w.cap],['ใช้ไป',w.spent]].map(([label,v])=>`<div><small>${label}</small><strong>${cash(v)}</strong></div>`).join('')}</div>
      <small>เครดิตจากคลิป ${cash(w.raw)}</small>
      ${warnings.map(x=>'<p>'+esc(x)+'</p>').join('')}
      ${needBudgetBtn}</div>`:'<p class="wp-intro">ตั้งเป้าคลิปแล้วปลดล็อกสิทธิ์ Want ในงบที่มีอยู่</p>'}
      <small class="wp-note">จดเอง · สิทธิ์ไม่ใช่เงินสด · ไม่ทบเดือน</small>
      <details id="wpHistDet"${histOpen?' open':''}><summary>ประวัติและแก้ไขวันที่</summary>
      <input type="date" required aria-label="วันที่คลิป" max="${today}" value="${day}" id="wpDay">
      ${histRows||'<small class="wp-empty">ยังไม่มีประวัติการจดคลิป</small>'}</details>
      <details id="wpCfgDet"${cfgOpen?' open':''}><summary>${w.on?'ตั้งค่า':'เปิดใช้'} Want</summary>
      <small>คำนวณใหม่ทั้งเดือนที่เลือก ใช้ต่อถึงเดือนที่ตั้งกฎใหม่ จำนวนคลิปเดิมยังอยู่</small>
      <label><input type="checkbox" id="wpOn" ${w.on?'checked':''}> เปิดใช้</label>
      <label>เป้าต่อวัน<input required id="wpMin" type="number" min="1" max="9999" value="${w.min}"></label>
      <label>บาทต่อคลิปเกิน<input required id="wpRate" type="number" min="0.01" step=".01" max="1000000" value="${w.rate/100}"></label>
      <fieldset><legend>หมวดรายจ่าย Want</legend>${names.map((c,i)=>`<label><input type="checkbox" name="wpCat" value="${i}" ${w.cats.has(c)?'checked':''}>${esc(c)}</label>`).join('')}</fieldset>
      <fieldset><legend>งบรายเดือนเดิม</legend><small>ไม่เลือก = จับคู่อัตโนมัติ · งบร่วมต้องเลือกครบทุกหมวด ห้ามซ้อนกัน</small>
      ${w.rows.map((b,i)=>`<label><input type="checkbox" name="wpBudget" value="${i}" ${w.selected?.includes(b.id)?'checked':''}>${esc(b.categories.join(' + '))} · ${cash(toCents(b.budget))}</label>`).join('')}</fieldset>
      <button type="button" id="wpSave">บันทึกกฎ</button></details></section>`;
    const syncOpen=()=>{
      const hd=root.querySelector('#wpHistDet'),cd=root.querySelector('#wpCfgDet');
      if(hd)histOpen=hd.open;
      if(cd)cfgOpen=cd.open;
    };
    root.onclick=async e=>{
      const btn=e.target.closest('button');
      if(!btn||!root.contains(btn))return;
      const id=btn.id;
      syncOpen();
      if(id==='wpOpenBudget'){
        if(typeof openBudgetManager==='function'){
          openBudgetManager();
          const mi=document.getElementById('budgetMonthInput');
          if(mi){mi.value=month;mi.dispatchEvent(new Event('change',{bubbles:true}));}
          if(typeof renderBudgetManager==='function')renderBudgetManager();
        }
        return;
      }
      if(id==='wpToday'||btn.dataset.day){
        date=btn.dataset.day||'';
        renderWant();
        document.getElementById(id)?.focus({preventScroll:true});
        return;
      }
      if(id==='wpPlus'||id==='wpMinus'){
        const beforeW=wallet(month);
        let nextVal=0;
        const update=()=>{
          nextVal=count(day)+(id==='wpPlus'?1:-1);
          return nextVal>=0&&nextVal<=9999&&saveClip(day,nextVal);
        };
        if(!(navigator.locks?await navigator.locks.request(clips,update):update()))return;
        window.vaultetHaptic?.(id==='wpPlus'?10:6);
        window.refreshPlayer?.();
        document.getElementById(id)?.focus({preventScroll:true});
        if(id==='wpPlus'){
          const prog=window.vaultetCheckQuestProgress?.();
          const afterW=wallet(month);
          const tip=prog?.levelUp?'อัปเป็น Lv.'+prog.levelUp
            :prog?.newQuest?'ผ่านเควส '+prog.newQuest
            :nextVal===beforeW.min?'ครบเป้าวันนี้แล้ว · คลิปต่อไปเริ่มปลดล็อกสิทธิ์'
            :afterW.unlocked>beforeW.unlocked?'ปลดล็อกสิทธิ์ Want +'+cash(afterW.unlocked-beforeW.unlocked)
            :nextVal>beforeW.min&&afterW.raw>beforeW.raw?'เก็บเครดิต +'+cash(afterW.raw-beforeW.raw)+' (รอเพิ่มงบ)'
            :'';
          if(tip&&typeof vaultetSnack==='function')vaultetSnack(tip,{duration:2200,compact:true,dot:true});
        }
        return;
      }
      if(id==='wpSave'){
        const checked=name=>[...root.querySelectorAll('[name='+name+']:checked')].map(x=>+x.value);
        const cats=checked('wpCat').map(i=>names[i]),ids=checked('wpBudget').map(i=>w.rows[i].id);
        const on=root.querySelector('#wpOn').checked;
        const min=+root.querySelector('#wpMin').value,rate=toCents(root.querySelector('#wpRate').value);
        if(!min||!rate||root.querySelector(':invalid')||(on&&!cats.length))return showToast('ตรวจเป้า อัตรา และเลือกหมวด Want');
        if(on&&ids.length){
          const matched=new Set();
          for(const b of w.rows.filter(row=>ids.includes(row.id))){
            if(b.categories.some(c=>!cats.includes(c)||matched.has(c)))return showToast('เลือกทุกหมวดของงบและไม่เลือกงบซ้อน');
            b.categories.forEach(c=>matched.add(c));
          }
        }
        if(!save(rules,{id:month,on,min,rate,cats,ids:ids.length?ids:null}))return;
        cfgOpen=false;
        window.vaultetHaptic?.(10);
        window.refreshPlayer?.();
        window.vaultetSnack?.('บันทึกกฎ Want แล้ว',{duration:2000,compact:true,dot:true});
      }
    };
    const dayInput=root.querySelector('#wpDay');
    if(dayInput)dayInput.onchange=e=>{
      if(e.target.value&&e.target.value<=today&&e.target.validity.valid){
        syncOpen();
        date=e.target.value;
        renderWant();
      }
    };
  };
  const hint=document.createElement('div');
  hint.id='wantHint';hint.setAttribute('role','status');hint.hidden=true;
  document.querySelector('#catGrid').after(hint);
  new MutationObserver(preview).observe(document.querySelector('#catGrid'),{childList:true});
  function preview(){
    hint.hidden=true;
    if(!document.querySelector('#overlay.open')||formType!=='expense'||!localStorage.getItem(rules))return;
    const day=document.querySelector('#date').value||todayISO();
    const month=monthKey(day),before=wallet(month);
    if(!before.on||!before.cats.has(selectedCategory))return;
    const w=editingId?wallet(month,editingId):before;
    const amount=toCents(document.querySelector('#amount').value||0);
    const account=document.querySelector('#entryAccount').value;
    const old=entries.find(e=>e.id===editingId&&e.type==='expense'&&e.date<=todayISO());
    const restored=toCents(old?.amount);
    const short=amount>toCents(computeAccountBalance(account,addDaysISO(todayISO(),1)))+(old?.accountId===account?restored:0);
    const over=w.spent+amount-w.unlocked;
    const main='Want · '+(editingId?'ก่อนแก้ ':'เหลือ ')+cash(before.left)+
      (day>todayISO()?' · คาดการณ์เมื่อถึงวัน ':editingId?' · หลังแก้ ':' · หลังบันทึก ')+cash(Math.max(0,-over));
    const warns=[
      over>0?'เกินสิทธิ์ '+cash(over)+' ยังบันทึกได้':'',
      !w.cap?'ยังไม่มีงบที่ตรงกัน':(w.spent+amount>w.cap?'เกินงบเดือนนี้':''),
      short?'เงินในบัญชีไม่พอ':'',
      amount>readyCash()+restored?'เกินเงินพร้อมใช้หลังหักเงินกันไว้':''
    ].filter(Boolean);
    const hasWarn=warns.length>0;
    hint.classList.toggle('is-warn',hasWarn);
    hint.classList.toggle('is-ok',!hasWarn);
    hint.innerHTML=`<div class="wp-hint-main">${escapeHtml(main)}</div>`+
      (hasWarn?`<div class="wp-hint-warn">${escapeHtml(warns.join(' · '))}</div>`:'');
    hint.hidden=false;
  }
  const ov=document.getElementById('overlay');
  if(ov){
    for(const event of ['click','input','change'])ov.addEventListener(event,()=>queueMicrotask(preview));
  }
  window.addEventListener('storage',e=>{
    queueMicrotask(preview);
    if([rules,clips].includes(e.key)&&document.querySelector('#ux-game.active'))window.refreshPlayer?.();
  });
})();
