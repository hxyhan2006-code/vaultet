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
        const nextIds=Array.isArray(r.ids)?r.ids.filter(id=>budgets.some(b=>b.id===id)):null;
        save(rules,{...r,cats:[...new Set(r.cats.map(c=>c===src?dst:c))],ids:nextIds&&nextIds.length?nextIds:null});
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
    const extra=[...new Map(read(clips).map(x=>[x.id,x])).values()].filter(x=>isValidISODate(x.id)&&monthKey(x.id)===month&&x.id<=todayISO()&&Number.isInteger(x.n)&&x.n>=0&&x.n<=9999)
      .reduce((s,x)=>s+x.n,0);
    const raw=extra*rate;
    const spent=entries.reduce((s,e)=>e.type==='expense'&&e.id!==skip&&e.date<=todayISO()&&monthKey(e.date)===month&&cats.has(e.category)?s+toCents(e.amount):s,0);
    const unlocked=Math.min(raw,cap);
    return {on:!!rule.on,cats,rate,rows,selected,conflict,cap,raw,spent,unlocked,left:Math.max(0,unlocked-spent)};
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
  let shownLeft=null,shownUnl=null,balRaf=0,unlRaf=0,pulseTimer=0,flashTimer=0,pendingFx=null;
  const reducedMotion=()=>!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const cancelAnim=()=>{
    if(balRaf){cancelAnimationFrame(balRaf);balRaf=0;}
    if(unlRaf){cancelAnimationFrame(unlRaf);unlRaf=0;}
    clearTimeout(pulseTimer);clearTimeout(flashTimer);
  };
  const restartCls=(el,cls)=>{if(!el)return;el.classList.remove(cls);void el.offsetWidth;el.classList.add(cls);};
  function tweenCents(from,to,dur,getRaf,setRaf,onTick){
    const prev=getRaf();if(prev){cancelAnimationFrame(prev);setRaf(0);}
    if(reducedMotion()||dur<=0||from==null||from===to){onTick(to);return;}
    const t0=performance.now(),whole=(from%100===0&&to%100===0);
    const tick=now=>{
      const p=Math.min(1,(now-t0)/dur);
      const v=from+(to-from)*(1-Math.pow(1-p,3));
      onTick(p<1?(whole?Math.round(v/100)*100:Math.round(v)):to);
      if(p<1)setRaf(requestAnimationFrame(tick));
      else setRaf(0);
    };
    setRaf(requestAnimationFrame(tick));
  }
  function spawnRing(card,fxLayer,btn){
    if(!card||!fxLayer||!btn)return;
    const cr=card.getBoundingClientRect();if(!cr.width)return;
    const r=btn.getBoundingClientRect();
    const ring=document.createElement('span');
    ring.className='wp-ring';
    ring.style.left=(r.left-cr.left+r.width/2)+'px';
    ring.style.top=(r.top-cr.top+r.height/2)+'px';
    ring.style.width=r.width+'px';
    ring.style.height=r.height+'px';
    fxLayer.appendChild(ring);
    const kill=()=>ring.remove();
    ring.addEventListener('animationend',kill,{once:true});
    setTimeout(kill,600);
  }
  function spawnFloat(card,fxLayer,anchor,text,isMuted){
    if(!card||!fxLayer||!anchor)return;
    const cr=card.getBoundingClientRect();if(!cr.width)return;
    const ar=anchor.getBoundingClientRect();
    const el=document.createElement('span');
    el.className='wp-float'+(isMuted?' is-muted':'');
    el.textContent=text;
    el.style.left=(ar.left-cr.left+12)+'px';
    el.style.top=(ar.top-cr.top-10)+'px';
    fxLayer.appendChild(el);
    const kill=()=>el.remove();
    el.addEventListener('animationend',kill,{once:true});
    setTimeout(kill,850);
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
    pendingFx={day:targetDay,step,beforeLeft:beforeW.left,beforeUnlocked:beforeW.unlocked,beforeRaw:beforeW.raw,beforeCap:beforeW.cap};
    window.vaultetHaptic?.(step>0?10:6);
    window.refreshPlayer?.();
    if(document.getElementById('wantHistOverlay')?.classList.contains('open'))renderWantHist();
    if(focusSel)document.querySelector(focusSel)?.focus({preventScroll:true});
    if(step>0){
      const prog=window.vaultetCheckQuestProgress?.();
      const afterW=wallet(month);
      const tip=prog?.levelUp?'อัปเป็น Lv.'+prog.levelUp
        :prog?.newQuest?'ผ่านเควส '+prog.newQuest
        :(afterW.unlocked===beforeW.unlocked&&afterW.raw>beforeW.raw)?'เก็บเครดิต +'+cash(afterW.raw-beforeW.raw)+' (รอเพิ่มงบ)'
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
        <div class="wp-sw-row"><div><strong>เปิดใช้ระบบ Want</strong><small>กด + เฉพาะคลิปเสริมที่ทำเกินเป้าปกติ</small></div><input type="checkbox" id="wpOn" class="v-switch" ${(w.on||preEnable)?'checked':''}></div>
        <div class="wp-rate-field"><label class="field-label" for="wpRate">คลิปเสริมละ (บาท)</label><input required id="wpRate" class="text-input" type="number" inputmode="decimal" min="0.01" step=".01" max="1000000" value="${w.rate/100}"></div>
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
      const r=toCents(modal.querySelector('#wpRate').value||0);
      exEl.textContent=r>0?`ทำคลิปเสริม 3 คลิป → ปลดล็อก +${cash(r*3)}`:'กรอกจำนวนบาทต่อคลิปเสริมเพื่อดูตัวอย่าง';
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
    modal.oninput=e=>{if(e.target.id==='wpRate')updateExample();};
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
        const rate=toCents(modal.querySelector('#wpRate').value);
        if(!rate||modal.querySelector(':invalid')||(on&&!cats.length))return showToast('ตรวจจำนวนบาทต่อคลิปและเลือกงบหรือหมวด Want');
        if(on&&ids.length){
          const matched=new Set();
          for(const b of w.rows.filter(row=>ids.includes(row.id))){
            if(b.categories.some(c=>!cats.includes(c)||matched.has(c)))return showToast('เลือกทุกหมวดของงบและไม่เลือกงบซ้อน');
            b.categories.forEach(c=>matched.add(c));
          }
        }
        if(!save(rules,{id:month,on,rate,cats,ids:ids.length?ids:null}))return;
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
    modal.innerHTML=`<div class="modal-header"><span class="modal-title">ประวัติคลิปเสริม</span><button class="close-btn" id="closeWantHistBtn" type="button" aria-label="ปิด">${IC_CLOSE}</button></div>
      <div class="wp-sheet-body">
        <div class="wp-hist-edit">
          <div class="wp-head"><label class="field-label" for="wpDay">วันที่ที่เลือก</label>${date?'<button type="button" id="wpHistToday" class="wp-today-btn">กลับวันนี้</button>':''}</div>
          <input type="date" required aria-label="วันที่คลิป" max="${today}" value="${day}" id="wpDay">
          ${w.on?`<div class="wp-hist-step"><span>คลิปเสริม · ${esc(thDay(day))}</span><div class="wp-stepper"><button type="button" data-hstep="-1" aria-label="ลดคลิปเสริม" ${!n?'disabled':''}>−</button><strong class="wp-count" aria-live="polite">${n}</strong><button type="button" data-hstep="1" aria-label="เพิ่มคลิปเสริม">+</button></div></div>`:''}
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
    const fx=pendingFx;pendingFx=null;
    if(!w.on){
      cancelAnim();shownLeft=null;shownUnl=null;
      root.innerHTML=`<section class="v-card wp wp-off">
        <div class="wp-head"><strong>สิทธิ์ Want</strong><button type="button" id="wpOpenCfg" class="wp-start-btn" data-enable="1">เปิดใช้งาน</button></div>
        <p class="wp-intro">จดเฉพาะคลิปเสริมที่ทำเกินเป้าปกติ เพื่อปลดล็อกสิทธิ์ซื้อของจากงบเดิม</p>
      </section>`;
      root.onclick=e=>{if(e.target.closest('#wpOpenCfg'))openWantCfg(true);};
      return;
    }
    let card=root.querySelector('.wp[data-live="1"]');
    if(!card){
      root.innerHTML=`<section class="v-card wp" data-live="1">
        <div class="wp-fx" aria-hidden="true"></div>
        <div class="wp-head">
          <div class="wp-head-l"><strong>สิทธิ์ Want</strong><span class="wp-month"></span><button type="button" id="wpToday" class="wp-today-btn" hidden>กลับวันนี้</button></div>
          <div class="wp-tools">
            <button type="button" id="wpOpenHist" class="wp-icbtn" aria-label="ประวัติคลิปและแก้ไขวันที่" title="ประวัติคลิป">${IC_HIST}</button>
            <button type="button" id="wpOpenCfg" class="wp-icbtn" aria-label="ตั้งค่า Want" title="ตั้งค่า Want">${IC_CFG}</button>
          </div>
        </div>
        <div class="wp-wallet">
          <div class="wp-wbg" aria-hidden="true"><div class="wp-wglow"></div></div>
          <div class="wp-wtop"><span class="wp-wlabel">เหลือใช้ได้</span><span class="wp-pill" hidden></span></div>
          <div class="wp-bal-row"><b class="wp-bal"></b><span class="wp-fx-anchor" aria-hidden="true"></span></div>
          <div class="wp-bar" role="progressbar" aria-label="ปลดล็อกเทียบงบ" aria-valuemin="0"><div class="wp-fill"><i class="wp-fill-sheen" aria-hidden="true"></i></div></div>
          <div class="wp-summary">ใช้ไป <strong class="wp-sum-spent"></strong> · ปลดล็อก <strong class="wp-sum-unl"></strong> / งบ <strong class="wp-sum-cap"></strong></div>
          <div class="wp-credit" hidden></div>
          <div class="wp-warns" hidden></div>
        </div>
        <div class="wp-clip-bar">
          <div class="wp-clip-info">
            <div class="wp-clip-day"></div>
            <div class="wp-next"></div>
          </div>
          <div class="wp-stepper">
            <button type="button" id="wpMinus" aria-label="ลดคลิปเสริม">−</button>
            <span class="wp-count-box"><strong class="wp-count" aria-live="polite"></strong></span>
            <button type="button" id="wpPlus" aria-label="เพิ่มคลิปเสริม">+</button>
          </div>
        </div>
      </section>`;
      card=root.querySelector('.wp[data-live="1"]');
      root.onclick=async e=>{
        const btn=e.target.closest('button');
        if(!btn||!root.contains(btn))return;
        const id=btn.id,curDay=date||todayISO(),curMonth=monthKey(curDay);
        if(id==='wpOpenCfg'||id==='wpFixCfg'){openWantCfg(false);return;}
        if(id==='wpOpenHist'){openWantHist();return;}
        if(id==='wpOpenBudget'){openBudgetFor(curMonth);return;}
        if(id==='wpToday'){date='';renderWant();return;}
        if(id==='wpPlus'||id==='wpMinus'){await stepClip(curDay,id==='wpPlus'?1:-1,'#'+id);}
      };
    }
    const delta=Math.min(w.rate,w.cap-w.unlocked);
    const next=!w.cap?'คลิปเสริมเก็บเป็นเครดิต · ยังไม่ปลดล็อก'
      :!delta?'เต็มเพดานแล้ว · คลิปเสริมเก็บเป็นเครดิต'
      :`คลิปเสริมถัดไป +${cash(delta)}`;
    const overAllow=w.spent>w.unlocked?w.spent-w.unlocked:0;
    const overCap=w.cap&&w.spent>w.cap?w.spent-w.cap:0;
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
    const fxLayer=card.querySelector('.wp-fx');
    const walletEl=card.querySelector('.wp-wallet');
    const pillEl=card.querySelector('.wp-pill');
    const balEl=card.querySelector('.wp-bal');
    const anchorEl=card.querySelector('.wp-fx-anchor');
    const barEl=card.querySelector('.wp-bar');
    const fillEl=card.querySelector('.wp-fill');
    const spentEl=card.querySelector('.wp-sum-spent');
    const unlEl=card.querySelector('.wp-sum-unl');
    const capEl=card.querySelector('.wp-sum-cap');
    const creditEl=card.querySelector('.wp-credit');
    const warnsEl=card.querySelector('.wp-warns');
    const nextEl=card.querySelector('.wp-next');
    const minusBtn=card.querySelector('#wpMinus');
    const plusBtn=card.querySelector('#wpPlus');
    const countEl=card.querySelector('.wp-count');

    card.querySelector('.wp-month').textContent=thMonth(month);
    card.querySelector('#wpToday').hidden=!date;
    const prevPill=pillEl.textContent,wasPillHidden=pillEl.hidden;
    if(overAllow){
      pillEl.textContent='เกินสิทธิ์ '+cash(overAllow);
      pillEl.className='wp-pill is-warn';pillEl.hidden=false;
    }else if(w.cap&&w.unlocked>=w.cap){
      pillEl.textContent='เต็มเพดานงบ';
      pillEl.className='wp-pill is-ok';pillEl.hidden=false;
    }else{
      pillEl.textContent='';pillEl.hidden=true;
    }
    balEl.classList.toggle('is-warn',overAllow>0);
    barEl.setAttribute('aria-valuemax',String(w.cap||1));
    barEl.setAttribute('aria-valuenow',String(w.unlocked));
    fillEl.style.width=(w.cap>0?Math.min(100,w.unlocked/w.cap*100):0)+'%';
    spentEl.textContent=cash(w.spent);
    capEl.textContent=cash(w.cap);
    if(w.raw>w.cap){
      creditEl.textContent=`เครดิตจากคลิป ${cash(w.raw)} · เพิ่มงบเพื่อปลดล็อกเพิ่ม`;
      creditEl.hidden=false;
    }else creditEl.hidden=true;
    const warnsHtml=warns.map(x=>`<p class="wp-warn">${esc(x)}</p>`).join('')+actionBtn;
    if(warnsEl.dataset.h!==warnsHtml){warnsEl.innerHTML=warnsHtml;warnsEl.dataset.h=warnsHtml;}
    warnsEl.hidden=!warnsHtml;
    card.querySelector('.wp-clip-day').textContent=`${thDay(day)} · คลิปเสริม`;
    nextEl.textContent=next;
    nextEl.classList.toggle('is-cap',!w.cap||!delta);
    minusBtn.disabled=!n;
    countEl.textContent=String(n);

    if(fx&&fx.day===day&&!reducedMotion()){
      tweenCents(shownLeft??fx.beforeLeft,w.left,fx.step>0?340:260,()=>balRaf,id=>{balRaf=id;},c=>{shownLeft=c;balEl.textContent=cash(c);});
      tweenCents(shownUnl??fx.beforeUnlocked,w.unlocked,fx.step>0?300:240,()=>unlRaf,id=>{unlRaf=id;},c=>{shownUnl=c;unlEl.textContent=cash(c);});
      if(!pillEl.hidden&&(wasPillHidden||pillEl.textContent!==prevPill)&&fx.step>0&&w.cap&&w.unlocked>=w.cap&&fx.beforeUnlocked<w.cap)restartCls(pillEl,'is-pop');
      walletEl.classList.remove('is-pulse','is-pulse-dn');
      if(fx.step>0){
        restartCls(plusBtn,'is-bump');
        restartCls(balEl,'is-pop');
        restartCls(countEl,'is-up');
        restartCls(walletEl,'is-pulse');
        clearTimeout(pulseTimer);pulseTimer=setTimeout(()=>walletEl.classList.remove('is-pulse'),480);
        if(w.unlocked>fx.beforeUnlocked){
          restartCls(fillEl,'is-sheen');
          restartCls(unlEl,'is-flash');
          clearTimeout(flashTimer);flashTimer=setTimeout(()=>unlEl.classList.remove('is-flash'),340);
          spawnFloat(card,fxLayer,anchorEl,'+'+cash(w.unlocked-fx.beforeUnlocked),false);
        }else if(w.raw>fx.beforeRaw){
          spawnFloat(card,fxLayer,anchorEl,'เครดิต +'+cash(w.raw-fx.beforeRaw),true);
        }
        spawnRing(card,fxLayer,plusBtn);
      }else if(fx.step<0){
        restartCls(balEl,'is-pop-dn');
        restartCls(countEl,'is-dn');
        restartCls(walletEl,'is-pulse-dn');
        clearTimeout(pulseTimer);pulseTimer=setTimeout(()=>walletEl.classList.remove('is-pulse-dn'),300);
      }
    }else{
      cancelAnim();shownLeft=w.left;shownUnl=w.unlocked;
      balEl.textContent=cash(w.left);
      unlEl.textContent=cash(w.unlocked);
    }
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
