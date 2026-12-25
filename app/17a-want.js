// สิทธิ์ใช้จ่ายจากคลิปที่จดเอง ไม่เขียนข้อมูลบัญชี (ds127: การ์ดกระชับ + แผ่นล่างตั้งค่าและประวัติ)
(()=>{
  const rules='vaultet_want_rules_v1', clips='vaultet_want_clips_v1';
  const IC_HIST='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18M8 14h4"/></svg>';
  const IC_CFG='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>';
  const IC_CLOSE='<svg class="v-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>';
  const IC_CHEV='<svg class="v-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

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

  let date='',lastDay=todayISO();
  setInterval(()=>{
    if(todayISO()===lastDay)return;
    lastDay=todayISO();
    if(document.querySelector('#ux-game.active'))window.refreshPlayer?.();
  },30000);

  function ensureOverlay(id){
    let ov=document.getElementById(id);
    if(!ov){
      ov=document.createElement('div');
      ov.className='overlay';ov.id=id;
      ov.innerHTML='<div class="sheet-modal"></div>';
      ov.addEventListener('click',()=>ov.classList.remove('open'));
      ov.querySelector('.sheet-modal').addEventListener('click',e=>e.stopPropagation());
      document.body.appendChild(ov);
    }
    return ov;
  }
  function openBudgetFor(month){
    if(typeof openBudgetManager!=='function')return;
    openBudgetManager();
    const mi=document.getElementById('budgetMonthInput');
    if(mi){mi.value=month;mi.dispatchEvent(new Event('change',{bubbles:true}));}
    if(typeof renderBudgetManager==='function')renderBudgetManager();
  }
  async function stepClip(targetDay,step,focusSel){
    const month=monthKey(targetDay);
    const beforeW=wallet(month);
    let nextVal=0;
    const update=()=>{
      nextVal=count(targetDay)+step;
      return nextVal>=0&&nextVal<=9999&&saveClip(targetDay,nextVal);
    };
    if(!(navigator.locks?await navigator.locks.request(clips,update):update()))return;
    window.vaultetHaptic?.(step>0?10:6);
    window.refreshPlayer?.();
    if(document.getElementById('wantHistOverlay')?.classList.contains('open'))renderWantHist();
    if(focusSel)document.querySelector(focusSel)?.focus({preventScroll:true});
    if(step>0){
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
  }

  function openWantCfg(preEnable=false){
    const ov=ensureOverlay('wantCfgOverlay');
    const modal=ov.querySelector('.sheet-modal');
    const today=todayISO(),day=date||today,month=monthKey(day),w=wallet(month);
    const esc=escapeHtml;
    const names=[...new Set([...CATS_BY_TYPE.expense,...w.cats])];
    const isBdgOn=b=>w.selected?w.selected.includes(b.id):(!w.conflict&&b.categories.length>0&&b.categories.every(c=>w.cats.has(c)));
    const bdgHtml=w.rows.length
      ? w.rows.map((b,i)=>{
          const sub=(b.categories.length>1||b.category!==b.categories[0])?`<small>${esc(b.categories.join(' · '))}</small>`:'';
          return `<label class="wp-bchip"><input type="checkbox" name="wpBudget" value="${i}" ${isBdgOn(b)?'checked':''}><span class="wp-bchip-box"><span class="wp-bchip-top"><b>${esc(b.category)}</b><em>${cash(toCents(b.budget))}</em></span>${sub}</span></label>`;
        }).join('')
      : `<div class="wp-cfg-empty"><small>ยังไม่ได้ตั้งงบรายจ่ายเดือนนี้</small><button type="button" id="wpCfgOpenBudget" class="wp-link-btn">ไปตั้งงบเดือนนี้</button></div>`;
    modal.innerHTML=`<div class="modal-header"><span class="modal-title">ตั้งค่า Want</span><button class="close-btn" id="closeWantCfgBtn" type="button" aria-label="ปิด">${IC_CLOSE}</button></div>
      <div class="wp-sheet-body">
        <div class="wp-sw-row"><div><strong>เปิดใช้ระบบ Want</strong><small>ปลดล็อกสิทธิ์ใช้จ่ายจากคลิป YouTube</small></div><input type="checkbox" id="wpOn" class="v-switch" ${(w.on||preEnable)?'checked':''}></div>
        <div class="wp-grid-2">
          <div><label class="field-label" for="wpMin">เป้าปกติ / วัน (คลิป)</label><input required id="wpMin" class="text-input" type="number" inputmode="numeric" min="1" max="9999" value="${w.min}"></div>
          <div><label class="field-label" for="wpRate">คลิปเกินได้ (บาท)</label><input required id="wpRate" class="text-input" type="number" inputmode="decimal" min="0.01" step=".01" max="1000000" value="${w.rate/100}"></div>
        </div>
        <div id="wpExample" class="wp-example"></div>
        <div class="wp-cfg-sec">
          <div class="field-label">เลือกงบ Want (${esc(thMonth(month))})</div>
          <small class="wp-cfg-sub">แตะเลือกงบที่มีอยู่ ระบบจะเลือกหมวดในงบนั้นให้ครบอัตโนมัติ</small>
          <div class="wp-bdg-list">${bdgHtml}</div>
          <div id="wpCfgHint" class="wp-cfg-hint" hidden></div>
        </div>
        <details class="v-g-det wp-cat-det" id="wpCatDet"${w.rows.length===0?' open':''}>
          <summary><span class="v-g-sum-t">ปรับหมวดรายจ่ายเอง (<span id="wpCatCnt">${w.cats.size}</span> หมวด)</span>${IC_CHEV}</summary>
          <div class="v-g-det-body"><div class="wp-cat-chips">${names.map((c,i)=>`<label class="v-check"><input type="checkbox" name="wpCat" value="${i}" ${w.cats.has(c)?'checked':''}><span>${esc(c)}</span></label>`).join('')}</div></div>
        </details>
        <small class="wp-cfg-note">สิทธิ์ไม่ใช่เงินสด · ไม่ทบข้ามเดือน · คลิปเดิมยังอยู่</small>
      </div>
      <div class="wp-sheet-foot"><button type="button" id="wpSave" class="wp-save-btn">บันทึกการตั้งค่า</button></div>`;

    const catInputs=[...modal.querySelectorAll('[name=wpCat]')];
    const bdgInputs=[...modal.querySelectorAll('[name=wpBudget]')];
    const catCnt=modal.querySelector('#wpCatCnt');
    const cfgHint=modal.querySelector('#wpCfgHint');
    const exEl=modal.querySelector('#wpExample');
    const updateExample=()=>{
      const m=Math.max(0,parseInt(modal.querySelector('#wpMin').value,10)||0);
      const r=toCents(modal.querySelector('#wpRate').value||0);
      exEl.textContent=m>0&&r>0?`ทำ ${m+2} คลิปวันนี้ → +${cash(r*2)} (เกินเป้า 2)`:'กรอกเป้าปกติและบาทต่อคลิปเกินเพื่อดูตัวอย่าง';
    };
    const updateCatState=()=>{
      const picked=new Set(catInputs.filter(x=>x.checked).map(x=>names[+x.value]));
      catCnt.textContent=String(picked.size);
      const partial=w.rows.find(b=>b.categories.length>1&&b.categories.some(c=>picked.has(c))&&!b.categories.every(c=>picked.has(c)));
      if(partial){
        cfgHint.textContent=`หมวดนี้รวมอยู่ในงบ “${partial.category}” — แตะเลือกงบด้านบนเพื่อให้เพดาน ${cash(toCents(partial.budget))} ทำงาน`;
        cfgHint.hidden=false;
      }else{
        cfgHint.hidden=true;
      }
    };
    modal.oninput=e=>{if(e.target.id==='wpMin'||e.target.id==='wpRate')updateExample();};
    modal.onchange=e=>{
      if(e.target.name==='wpBudget'){
        const bi=+e.target.value,b=w.rows[bi];
        if(!b)return;
        if(e.target.checked){
          b.categories.forEach(c=>{const ci=names.indexOf(c);if(ci>=0&&catInputs[ci])catInputs[ci].checked=true;});
        }else{
          const keep=new Set();
          bdgInputs.filter(x=>x.checked).forEach(x=>w.rows[+x.value]?.categories.forEach(c=>keep.add(c)));
          b.categories.forEach(c=>{if(!keep.has(c)){const ci=names.indexOf(c);if(ci>=0&&catInputs[ci])catInputs[ci].checked=false;}});
        }
        updateCatState();
      }else if(e.target.name==='wpCat'){
        const picked=new Set(catInputs.filter(x=>x.checked).map(x=>names[+x.value]));
        const claimed=new Set();
        bdgInputs.forEach(x=>{
          const b=w.rows[+x.value];
          const ok=!!b&&b.categories.length>0&&b.categories.every(c=>picked.has(c)&&!claimed.has(c));
          x.checked=ok;
          if(ok)b.categories.forEach(c=>claimed.add(c));
        });
        updateCatState();
      }
    };
    modal.onclick=e=>{
      const btn=e.target.closest('button');
      if(!btn)return;
      if(btn.id==='closeWantCfgBtn'){ov.classList.remove('open');return;}
      if(btn.id==='wpCfgOpenBudget'){ov.classList.remove('open');openBudgetFor(month);return;}
      if(btn.id==='wpSave'){
        const cats=catInputs.filter(x=>x.checked).map(x=>names[+x.value]);
        const ids=bdgInputs.filter(x=>x.checked).map(x=>w.rows[+x.value].id);
        const on=modal.querySelector('#wpOn').checked;
        const min=+modal.querySelector('#wpMin').value,rate=toCents(modal.querySelector('#wpRate').value);
        if(!min||!rate||modal.querySelector(':invalid')||(on&&!cats.length))return showToast('ตรวจเป้า อัตรา และเลือกงบหรือหมวด Want');
        if(on&&ids.length){
          const matched=new Set();
          for(const b of w.rows.filter(row=>ids.includes(row.id))){
            if(b.categories.some(c=>!cats.includes(c)||matched.has(c)))return showToast('เลือกทุกหมวดของงบและไม่เลือกงบซ้อน');
            b.categories.forEach(c=>matched.add(c));
          }
        }
        if(!save(rules,{id:month,on,min,rate,cats,ids:ids.length?ids:null}))return;
        ov.classList.remove('open');
        window.vaultetHaptic?.(10);
        window.refreshPlayer?.();
        window.vaultetSnack?.('บันทึกการตั้งค่า Want แล้ว',{duration:2000,compact:true,dot:true});
      }
    };
    updateExample();
    updateCatState();
    ov.classList.add('open');
  }

  function renderWantHist(){
    const ov=ensureOverlay('wantHistOverlay');
    const modal=ov.querySelector('.sheet-modal');
    const today=todayISO(),day=date||today,month=monthKey(day),w=wallet(month),n=count(day);
    const esc=escapeHtml;
    const histRows=read(clips)
      .filter(x=>/^\d{4}-\d\d-\d\d$/.test(x.id)&&x.id<=today&&x.n>0)
      .sort((a,b)=>b.id.localeCompare(a.id))
      .map(x=>`<button type="button" class="wp-hist-row${x.id===day?' is-on':''}" data-day="${x.id}"><span>${esc(thDay(x.id))}</span><strong>${Number(x.n)} คลิป</strong></button>`).join('');
    modal.innerHTML=`<div class="modal-header"><span class="modal-title">ประวัติคลิป YouTube</span><button class="close-btn" id="closeWantHistBtn" type="button" aria-label="ปิด">${IC_CLOSE}</button></div>
      <div class="wp-sheet-body">
        <div class="wp-hist-edit">
          <div class="wp-head"><label class="field-label" for="wpDay">วันที่ที่เลือก</label>${date?'<button type="button" id="wpHistToday" class="wp-today-btn">กลับวันนี้</button>':''}</div>
          <input type="date" required aria-label="วันที่คลิป" max="${today}" value="${day}" id="wpDay">
          ${w.on?`<div class="wp-hist-step"><span>จำนวนคลิป · ${esc(thDay(day))}</span><div class="wp-stepper"><button type="button" data-hstep="-1" aria-label="ลดคลิป" ${!n?'disabled':''}>−</button><strong class="wp-count" aria-live="polite">${n}/${w.min}</strong><button type="button" data-hstep="1" aria-label="เพิ่มคลิป">+</button></div></div>`:''}
        </div>
        <div class="wp-hist-list">${histRows||'<small class="wp-empty">ยังไม่มีประวัติการจดคลิป</small>'}</div>
      </div>`;
    const dayInput=modal.querySelector('#wpDay');
    if(dayInput)dayInput.onchange=e=>{
      if(e.target.value&&e.target.value<=today&&e.target.validity.valid){
        date=e.target.value===today?'':e.target.value;
        renderWantHist();renderWant();
      }
    };
    modal.onclick=async e=>{
      const btn=e.target.closest('button');
      if(!btn)return;
      if(btn.id==='closeWantHistBtn'){ov.classList.remove('open');return;}
      if(btn.id==='wpHistToday'){date='';renderWantHist();renderWant();return;}
      if(btn.dataset.day){date=btn.dataset.day===today?'':btn.dataset.day;renderWantHist();renderWant();return;}
      if(btn.dataset.hstep){
        const st=Number(btn.dataset.hstep);
        await stepClip(day,st,`#wantHistOverlay button[data-hstep="${st}"]`);
      }
    };
  }
  function openWantHist(){
    const ov=ensureOverlay('wantHistOverlay');
    renderWantHist();
    ov.classList.add('open');
  }

  window.renderWant=()=>{
    const root=document.getElementById('wantPanel');
    if(!root)return;
    const today=todayISO(),day=date||today,month=monthKey(day),w=wallet(month),n=count(day);
    const esc=escapeHtml;
    if(!w.on){
      root.innerHTML=`<section class="v-card wp wp-off">
        <div class="wp-head"><strong>สิทธิ์ Want</strong><button type="button" id="wpOpenCfg" class="wp-start-btn" data-enable="1">เปิดใช้งาน</button></div>
        <p class="wp-intro">ทำคลิปเกินเป้าประจำวัน เพื่อปลดล็อกสิทธิ์ซื้อของจากงบเดิม</p>
      </section>`;
      root.onclick=e=>{if(e.target.closest('#wpOpenCfg'))openWantCfg(true);};
      return;
    }
    const delta=Math.min(w.rate,w.cap-w.unlocked);
    const next=!w.cap?'คลิปเกินเก็บเป็นเครดิต · ยังไม่ปลดล็อก'
      :!delta?'เต็มเพดานแล้ว · คลิปเกินเก็บเป็นเครดิต'
      :n<w.min?`อีก ${w.min-n} คลิปถึงเป้า · ถัดไป +${cash(delta)}`
      :`คลิปถัดไปปลดล็อก +${cash(delta)}`;
    const overAllow=w.spent>w.unlocked?w.spent-w.unlocked:0;
    const overCap=w.cap&&w.spent>w.cap?w.spent-w.cap:0;
    const pillHtml=overAllow?`<span class="wp-pill is-warn">เกินสิทธิ์ ${cash(overAllow)}</span>`
      :(w.cap&&w.unlocked>=w.cap?'<span class="wp-pill is-ok">เต็มเพดานงบ</span>':'');
    const missingCat=[...w.cats].some(c=>!CATS_BY_TYPE.expense.includes(c));
    const warns=[];
    let actionBtn='';
    if(w.conflict){
      warns.push('งบที่ผูกมีหมวดอื่นปนหรือเลือกงบซ้อน');
      actionBtn='<button type="button" id="wpFixCfg" class="wp-link-btn">เลือกงบ Want ใหม่</button>';
    }else if(!w.cap){
      warns.push('ยังไม่มีงบหมวด Want ในเดือนนี้ · จดคลิปเก็บเครดิตไว้ก่อนได้');
      actionBtn='<button type="button" id="wpOpenBudget" class="wp-link-btn">ไปตั้ง/แก้งบเดือนนี้</button>';
    }else{
      if(overCap)warns.push('เกินงบเดือนนี้ '+cash(overCap));
      if(w.left>Math.max(0,readyCash()))warns.push('เงินพร้อมใช้หลังหักเงินกันไว้ต่ำกว่าสิทธิ์');
      if(missingCat){
        warns.push('หมวดเดิมหายไป โปรดเลือกใหม่');
        actionBtn='<button type="button" id="wpFixCfg" class="wp-link-btn">เลือกงบ Want ใหม่</button>';
      }
    }
    const creditHtml=w.raw>w.cap?`<div class="wp-credit">เครดิตจากคลิป ${cash(w.raw)} · เพิ่มงบเพื่อปลดล็อกเพิ่ม</div>`:'';
    root.innerHTML=`<section class="v-card wp">
      <div class="wp-head">
        <div class="wp-head-l"><strong>สิทธิ์ Want</strong><span class="wp-month">${esc(thMonth(month))}</span>${date?'<button type="button" id="wpToday" class="wp-today-btn">กลับวันนี้</button>':''}</div>
        <div class="wp-tools">
          <button type="button" id="wpOpenHist" class="wp-icbtn" aria-label="ประวัติคลิปและแก้ไขวันที่" title="ประวัติคลิป">${IC_HIST}</button>
          <button type="button" id="wpOpenCfg" class="wp-icbtn" aria-label="ตั้งค่า Want" title="ตั้งค่า Want">${IC_CFG}</button>
        </div>
      </div>
      <div class="wp-wallet">
        <div class="wp-wtop"><span class="wp-wlabel">เหลือใช้ได้</span>${pillHtml}</div>
        <b class="wp-bal${overAllow?' is-warn':''}">${cash(w.left)}</b>
        <progress max="${w.cap||1}" value="${w.unlocked}" aria-label="ปลดล็อกเทียบงบ"></progress>
        <div class="wp-summary">ใช้ไป <strong>${cash(w.spent)}</strong> · ปลดล็อก <strong>${cash(w.unlocked)}</strong> / งบ <strong>${cash(w.cap)}</strong></div>
        ${creditHtml}
        ${warns.map(x=>`<p class="wp-warn">${esc(x)}</p>`).join('')}
        ${actionBtn}
      </div>
      <div class="wp-clip-bar">
        <div class="wp-clip-info">
          <div class="wp-clip-day">${esc(thDay(day))} · YouTube</div>
          <div class="wp-next">${next}</div>
        </div>
        <div class="wp-stepper">
          <button type="button" id="wpMinus" aria-label="ลดคลิป" ${!n?'disabled':''}>−</button>
          <strong class="wp-count" aria-live="polite">${n}/${w.min}</strong>
          <button type="button" id="wpPlus" aria-label="เพิ่มคลิป">+</button>
        </div>
      </div>
    </section>`;
    root.onclick=async e=>{
      const btn=e.target.closest('button');
      if(!btn||!root.contains(btn))return;
      const id=btn.id;
      if(id==='wpOpenCfg'||id==='wpFixCfg'){openWantCfg(false);return;}
      if(id==='wpOpenHist'){openWantHist();return;}
      if(id==='wpOpenBudget'){openBudgetFor(month);return;}
      if(id==='wpToday'){date='';renderWant();return;}
      if(id==='wpPlus'||id==='wpMinus'){await stepClip(day,id==='wpPlus'?1:-1,'#'+id);}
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
    if([rules,clips].includes(e.key)){
      if(document.querySelector('#ux-game.active'))window.refreshPlayer?.();
      if(document.getElementById('wantHistOverlay')?.classList.contains('open'))renderWantHist();
    }
  });
})();
