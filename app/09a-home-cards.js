// Vaultet — app/09a-home-cards.js : การ์ดหน้าหลัก (รายการล่าสุด, พับ/กางกล่อง) และหน้ารายการทั้งหมด (ชิปกรอง, ช่องค้นหา) (แยกจาก app/09-nav-home.js ใน ds150)
/* ===== ds47: หน้าหลัก (รายการล่าสุด, งบพับได้) + หน้ารายการทั้งหมด (ชิปกรอง, ช่องค้นหา) ===== */
(function(){
  const RECENT_LIMIT=5;
  const EMPTY_IC='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l3 3v15H6z"/><path d="M9 10h6M9 14h6M9 18h3"/></svg>';
  const recentBox=document.getElementById('vRecentList');
  function renderRecent(){
    if(!recentBox) return;
    const me=[...getMonthEntries()].sort((a,b)=>b.date.localeCompare(a.date));
    const all=document.getElementById('vSeeAllBtn'); if(all) all.hidden=!me.length;
    if(!me.length){
      recentBox.innerHTML=`<div class="v-empty"><div class="v-empty-ic">${EMPTY_IC}</div><div class="v-empty-t">ยังไม่มีรายการในเดือนนี้</div><div class="v-empty-s">จดรายการแรกได้เลย ใช้เวลาไม่กี่วินาที</div><button type="button" class="v-btn v-btn-go" id="vRecentAddBtn">เพิ่มรายการ</button></div>`;
      recentBox.querySelector('#vRecentAddBtn').addEventListener('click',()=>openForm(null));
      return;
    }
    recentBox.innerHTML=txListHtml(me.slice(0,RECENT_LIMIT));
    bindTxRows(recentBox);
  }

  // หน้ารายการทั้งหมด: ชิปกรองประเภท (แทนช่องเลือกเดิม ซึ่งยังซ่อนอยู่และเป็นตัวเก็บค่าจริง)
  const sel=document.getElementById('typeFilter');
  const section=document.querySelector('#ux-list .list-section');
  const FILTERS=[['all','ทั้งหมด'],['expense','รายจ่าย'],['income','รายรับ'],['saving','ออม/ลงทุน'],['transfer','โอนเงิน']];
  let chips=null;
  if(sel&&section){
    chips=document.createElement('div');
    chips.className='v-fchips'; chips.id='vTypeChips'; chips.setAttribute('role','group'); chips.setAttribute('aria-label','กรองตามประเภท');
    chips.innerHTML=FILTERS.map(([k,l])=>`<button type="button" class="v-fchip" data-f="${k}" aria-pressed="false">${l}</button>`).join('');
    section.insertBefore(chips,section.firstChild);
    chips.addEventListener('click',e=>{
      const b=e.target.closest('.v-fchip'); if(!b||b.dataset.f===sel.value) return;
      sel.value=b.dataset.f; sel.dispatchEvent(new Event('change',{bubbles:true}));
    });
    // ช่องค้นหา: ใส่ไอคอนแว่นขยาย และให้ขอบเขียวตอนพิมพ์
    const row=section.querySelector('.search-row');
    if(row){ row.classList.add('v-search'); row.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.500"/><path d="M16 16l4 4"/></svg>'); }
    const input=document.getElementById('searchInput'); if(input) input.setAttribute('aria-label','ค้นหาหมวดหรือโน้ต');
    // ลำดับใหม่: ชิป → ค้นหา → จำนวนรายการ → รายการ
    const head=section.querySelector('.list-header-row');
    if(head&&row){ section.insertBefore(head,row.nextSibling); head.insertAdjacentHTML('beforeend','<span class="v-list-hint">แตะรายการเพื่อแก้ไข</span>'); }
  }
  function syncChips(){
    if(!chips||!sel) return;
    chips.querySelectorAll('.v-fchip').forEach(b=>{ const on=b.dataset.f===sel.value; b.classList.toggle('is-on',on); b.setAttribute('aria-pressed',on?'true':'false'); });
  }

  // งบเดือนนี้บนหน้าหลัก: แตะที่การ์ดเพื่อกาง/พับรายหมวด (ไม่มีปุ่ม) เริ่มพับไว้ทุกครั้งที่เปิดแอป
  let resetBudget = () => {}, resetUpcoming = () => {}, resetKnow = () => {};
  try{ localStorage.removeItem('vaultet_ui_budget_open_v1'); }catch(e){}
  const bCard=document.getElementById('budgetDashboardCard'), bRows=document.getElementById('budgetDashboardRows');
  if(bCard&&bRows){
    const calm=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
    let open=false;
    let timer=0;
    const finish=()=>{ clearTimeout(timer); bRows.classList.remove('is-anim'); bRows.style.height=''; bRows.style.transition=''; bCard.classList.toggle('is-collapsed',!open); };
    const apply=(o,animate)=>{
      open=o; bCard.setAttribute('aria-expanded',o?'true':'false');
      if(!animate||calm){ finish(); return; }
      const from=o?0:bRows.offsetHeight;
      bCard.classList.remove('is-collapsed');
      const to=o?bRows.scrollHeight:0;
      bRows.classList.add('is-anim'); bRows.style.transition='none'; bRows.style.height=from+'px'; void bRows.offsetHeight;
      bRows.style.transition='height .25s ease'; bRows.style.height=to+'px';
      clearTimeout(timer); timer=setTimeout(finish,280);
    };
    bCard.tabIndex=0; bCard.setAttribute('role','group');
    apply(false,false);
    resetBudget=()=>apply(false,false);
    const toggle=()=>{ if(!bRows.innerHTML.trim()){ if(typeof openBudgetManager==='function') openBudgetManager(); return; } apply(!open,true); };
    bCard.addEventListener('click',e=>{
      if(e.target.closest('#budgetDashboardManageBtn, .v-brow, a, button, input, select')) return;
      toggle();
    });
    bCard.addEventListener('keydown',e=>{ if(e.target===bCard&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); toggle(); } });
  }
  // การ์ดกำลังจะต้องจ่าย: แตะที่การ์ดเพื่อกาง/พับรายการย่อย เริ่มพับไว้ทุกครั้งที่เปิดแอป · ปุ่มจุดสามจุดเปิดหน้าจัดการ/กดจ่าย
  try{ localStorage.removeItem('vaultet_ui_upcoming_open_v1'); }catch(e){}
  const uCard=document.getElementById('upcomingCard'), uList=document.getElementById('upcomingPreviewList');
  if(uCard){
    const openUp=()=>{ renderUpcomingOverlay(); document.getElementById('upcomingOverlay').classList.add('open'); };
    document.getElementById('upcomingManageBtn')?.addEventListener('click',e=>{ e.stopPropagation(); openUp(); });
    if(uList){
      const fold=uCard.querySelector('.v-up-fold');
      let closing;
      let open=false;
      const apply=(o,animate)=>{
        open=o;
        closing=null;
        if(animate) fold.classList.add('is-anim');
        // ให้ grid เริ่มจากขนาดปัจจุบันเมื่อแตะซ้ำ และปรับตามเนื้อหาเมื่อจอเปลี่ยน
        if(o){
          uCard.classList.remove('is-collapsed');
          if(animate) void fold.offsetHeight;
          uCard.setAttribute('aria-expanded','true');
          return;
        }
        uCard.setAttribute('aria-expanded','false');
        const hide=()=>{ if(!open && closing===motion) uCard.classList.add('is-collapsed'); };
        const motion=animate && fold.getAnimations().find(a=>a.transitionProperty==='grid-template-rows');
        closing=motion;
        if(motion) motion.finished.then(hide,hide);
        else hide();
      };
      uCard.tabIndex=0; uCard.setAttribute('role','group');
      apply(false,false);
      resetUpcoming=()=>apply(false,false);
      const toggle=()=>{ if(!uList.innerHTML.trim()){ openUp(); return; } apply(!open,true); };
      uCard.addEventListener('click',e=>{ if(e.target.closest('#upcomingManageBtn, a, button, input, select')) return; toggle(); });
      uCard.addEventListener('keydown',e=>{ if(e.target===uCard&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); toggle(); } });
    }
  }
  // การ์ดสิ่งที่ควรรู้: พับ/กางได้เหมือน 2 กล่องบน · กางเองเมื่อมีเรื่องใหม่ยังไม่รับทราบ, พับเองเมื่อรับทราบครบแล้ว (จำเฉพาะระหว่างใช้งาน ไม่ค้างข้ามการเปิดแอปใหม่)
  try{ localStorage.removeItem('vaultet_ui_know_state_v1'); }catch(e){}
  const nCard=document.getElementById('notificationDashboardCard'), nBody=document.getElementById('knowCardBody');
  const nList=document.getElementById('notificationPreviewList'), nSub=document.getElementById('knowSummarySub'), nAi=document.getElementById('aiProactiveCard');
  if(nCard&&nBody){
    const calm=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
    let open=true, currentSig='empty', timer=0, savedKnow=null;
    const clearSub=()=>{ if(nSub){ nSub.style.height=''; nSub.style.marginTop=''; nSub.style.opacity=''; nSub.style.transition=''; nSub.style.overflow=''; } nCard.classList.remove('is-anim'); };
    const finish=()=>{ clearTimeout(timer); nBody.classList.remove('is-anim'); nBody.style.height=''; nBody.style.marginTop=''; nBody.style.transition=''; clearSub(); nCard.classList.toggle('is-collapsed',!open); };
    const apply=(o,animate)=>{
      open=o; nCard.setAttribute('aria-expanded',o?'true':'false');
      if(!animate||calm){ finish(); return; }
      const from=o?0:nBody.offsetHeight;
      nCard.dataset.vWasCol=nCard.classList.contains('is-collapsed')?'1':'0';
      nCard.classList.remove('is-collapsed');
      const to=o?nBody.scrollHeight:0;
      const bm=parseFloat(getComputedStyle(nBody).marginTop)||0;   // ช่องว่างบนของเนื้อหาก็ต้องหด/ขยายพร้อมกัน
      nBody.classList.add('is-anim'); nBody.style.transition='none'; nBody.style.height=from+'px'; nBody.style.marginTop=(o&&nCard.dataset.vWasCol==='1'?0:bm)+'px';
      if(nSub&&nSub.textContent.trim()){   // บรรทัดสรุปตอนพับ: ต้องหด/ขยายไปพร้อมเนื้อหา ไม่ให้โผล่ทันทีแล้วกล่องกระโดด
        nCard.classList.add('is-anim');
        const sH=nSub.getBoundingClientRect().height, sM=parseFloat(getComputedStyle(nSub).marginTop)||0;
        nSub.style.transition='none'; nSub.style.overflow='hidden';
        nSub.style.height=(o?sH:0)+'px'; nSub.style.marginTop=(o?sM:0)+'px'; nSub.style.opacity=o?'1':'0';
        void nSub.offsetHeight;
        nSub.style.transition='height .25s ease, margin-top .25s ease, opacity .25s ease';
        nSub.style.height=(o?0:sH)+'px'; nSub.style.marginTop=(o?0:sM)+'px'; nSub.style.opacity=o?'0':'1';
      }
      void nBody.offsetHeight;
      nBody.style.transition='height .25s ease, margin-top .25s ease'; nBody.style.height=to+'px'; nBody.style.marginTop=(o?bm:0)+'px';
      clearTimeout(timer); timer=setTimeout(finish,280);
    };
    const syncKnowCard=animate=>{
      const allItems=nList?[...nList.querySelectorAll('.v-know-item')]:[];
      const unacked=allItems.filter(el=>!el.classList.contains('is-acked'));
      const aiVis=!!(nAi&&nAi.style.display==='block');
      let summary='', sig='empty', defaultOpen=false;
      if(unacked.length>0){
        const t0=unacked[0].querySelector('.v-know-title')?.textContent?.trim()||'';
        summary=unacked.length>1?`${t0} · +${unacked.length-1} เรื่อง`:t0;
        sig='u:'+unacked.map(el=>el.querySelector('.v-know-title')?.textContent?.trim()||'').join('|');
        defaultOpen=true;
      }else if(allItems.length>0){
        summary=aiVis?'รับทราบแล้วทั้งหมด · มีคำแนะนำจาก AI':`รับทราบแล้วทั้งหมด (${allItems.length} เรื่อง)`;
        sig='a:'+allItems.length;
        defaultOpen=false;
      }else if(aiVis){
        summary='มีคำแนะนำจาก AI · แตะเพื่ออ่าน';
        sig='ai';
        defaultOpen=false;
      }
      if(nSub) nSub.textContent=summary;
      let wantOpen=defaultOpen;
      if(savedKnow&&savedKnow.sig===sig&&typeof savedKnow.open==='boolean'){
        wantOpen=savedKnow.open;
      }else if(savedKnow&&savedKnow.sig!==sig&&sig!=='empty'){
        savedKnow=null;
      }
      currentSig=sig;
      apply(wantOpen,!!animate);
    };
    nCard.tabIndex=0; nCard.setAttribute('role','group');
    const toggle=()=>{
      apply(!open,true);
      savedKnow={sig:currentSig,open};
    };
    nCard.addEventListener('click',e=>{
      if(e.target.closest('[data-adv-idx], #aiProactiveRefreshBtn, a, button, input, select')) return;
      toggle();
    });
    nCard.addEventListener('keydown',e=>{ if(e.target===nCard&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); toggle(); } });
    resetKnow=()=>{ savedKnow=null; syncKnowCard(false); };
    window.vaultetSyncKnowCard=syncKnowCard;
    syncKnowCard(false);
  }
  window.vaultetResetHomeFolds=()=>{ resetBudget(); resetUpcoming(); resetKnow(); };

  registerViewRenderer('always', renderRecent);
  registerViewRenderer('list', syncChips);
  renderRecent();
})();

/* ===== Round 6: AI chat page bridge ===== */
(function(){
  function openChatPage(){
    if(window.bancheeOpenChatPage){ window.bancheeOpenChatPage(); return; }
    document.getElementById('aiAnalystOverlay')?.classList.remove('open');
  }
  // Redirect the free-chat link from the transaction AI sheet to the dedicated page.
  // "+ แชทใหม่" should also return to the dedicated page, not the legacy bottom sheet.
  const newChat=document.getElementById('newAiChatBtn');
  if(newChat) newChat.addEventListener('click',(e)=>{
    e.stopImmediatePropagation();
    aiRequestState=null; aiChatBusy=false;
    if(aiChatAbortController){ aiChatAbortController.abort(); aiChatAbortController=null; }
    if(typeof hideAiChatTyping==='function') hideAiChatTyping();
    if(typeof setAiChatSendBtnState==='function') setAiChatSendBtnState(false);
    const inp=document.getElementById('aiChatInput'); if(inp) inp.disabled=false;
    aiChatEditingIndex=null;
    createNewChat();
    renderAiChatBubbles();
    document.getElementById('aiChatListOverlay')?.classList.remove('open');
    openChatPage();
    document.getElementById('aiChatError').style.display='none';
  },true);

  // Redirect the original async analysis result into the dedicated chat page.
  (window.__vaultetAiPatches=window.__vaultetAiPatches||[]).push(function(){
  const originalOpen=window.openAiAnalystSheet;
  if(typeof originalOpen==='function'){
    window.openAiAnalystSheet=function(query,analysisText,actions){
      const history=loadAIChatHistory();
      history.push({role:'user',text:query});
      history.push({role:'model',text:analysisText,...(Array.isArray(actions)&&actions.length?{actions}:{})});
      saveAIChatHistory(history);
      renderAiChatBubbles();
      openChatPage();
    };
  }
  });

  // Existing chat-list row handlers were created by the original function. Capture first so selection opens the page.
  const list=document.getElementById('aiChatListBody');
  if(list) list.addEventListener('click',(e)=>{
    const row=e.target.closest('.ai-chat-list-row');
    if(!row || e.target.closest('.delete-ai-chat-btn')) return;
    e.preventDefault(); e.stopPropagation();
    switchToChat(row.dataset.id);
    renderAiChatBubbles();
    document.getElementById('aiChatListOverlay')?.classList.remove('open');
    openChatPage();
  },true);

})();

(function(){
  const anchor=document.querySelector('.page-anchor');
  const nav=document.querySelector('.ux-bottom-nav');

  function syncFabVisibility(){
    if(!anchor) return;
    const active=document.querySelector('.ux-view.active');
    const pageId=active ? active.id.replace(/^ux-/,'') : 'home';
    anchor.classList.toggle('fab-hidden', pageId !== 'home');
  }

  if(nav) nav.addEventListener('click',()=>setTimeout(syncFabVisibility,0),true);

  const observer=new MutationObserver(syncFabVisibility);
  document.querySelectorAll('.ux-view').forEach(v=>{
    observer.observe(v,{attributes:true,attributeFilter:['class']});
  });
  syncFabVisibility();

  // หน้าหลัก: ซ่อนปุ่มลอยตอนรายการอยู่ในจอ จะได้ไม่บังแถวรายการ
  const listSection=document.querySelector('#ux-home .list-section');
  if(anchor && listSection && 'IntersectionObserver' in window){
    const listObserver=new IntersectionObserver(entries=>{
      const visible=entries.some(x=>x.isIntersecting);
      const active=document.querySelector('.ux-view.active')?.id==='ux-home';
      anchor.classList.toggle('fab-hidden', active && visible);
    },{threshold:0.08});
    listObserver.observe(listSection);
  }

  const bell=document.getElementById('uxBellBtn');
  const overlay=document.getElementById('notificationOverlay');
  if(bell && overlay){
    bell.setAttribute('aria-expanded','false');
    const stateObserver=new MutationObserver(()=>{
      bell.setAttribute('aria-expanded',overlay.classList.contains('open')?'true':'false');
    });
    stateObserver.observe(overlay,{attributes:true,attributeFilter:['class']});
  }
})();

(function(){
  const body=document.body;
  const nav=document.querySelector('.ux-bottom-nav');
  const page= document.querySelector('.page');

  // Keep the 5-tab navigation visible on AI, but hide it only while the mobile keyboard is open.
  function syncViewportMetrics(){
    const shell=document.querySelector('.ux-shell');
    if(shell){ document.documentElement.style.setProperty('--ux-topbar-space', Math.max(64, Math.ceil(shell.getBoundingClientRect().height))+'px'); }
  }

  function syncKeyboardState(){
    const vv=window.visualViewport;
    if(!vv) return;
    const keyboardOpen=(window.innerHeight-vv.height)>140;
    body.classList.toggle('ux-keyboard-open', keyboardOpen);
  }
  syncViewportMetrics();
  if(window.visualViewport){
    visualViewport.addEventListener('resize',()=>{syncViewportMetrics();syncKeyboardState()},{passive:true});
    visualViewport.addEventListener('scroll',syncKeyboardState,{passive:true});
  }
  window.addEventListener('resize',()=>{syncViewportMetrics();syncKeyboardState()},{passive:true});
  const aiInput=document.getElementById('aiChatInput');
  if(aiInput){
    aiInput.addEventListener('focus',()=>document.body.classList.add('ux-keyboard-open'));
    aiInput.addEventListener('blur',()=>setTimeout(()=>{ if(!window.visualViewport || (window.innerHeight-window.visualViewport.height)<=140) document.body.classList.remove('ux-keyboard-open'); },120));
  }
  syncViewportMetrics();
  syncKeyboardState();

  // Make notification state explicit in DOM as well as the checkbox itself.
  window.syncVaultetNotifStateUI=function(){
    const map={enabled:'notifEnabledInput',positive:'notifPositiveInput',budget:'notifBudgetInput',emergency:'notifEmergencyInput',forecast:'notifForecastInput',obligation:'notifObligationInput',behavior:'notifBehaviorInput',quiet:'notifQuietInput'};
    Object.values(map).forEach(id=>{
      const input=document.getElementById(id);
      const card=input?.closest('.notification-setting');
      if(!input||!card) return;
      card.dataset.state=input.checked?'on':'off';
      card.setAttribute('aria-checked',input.checked?'true':'false');
    });
  };
  document.addEventListener('change',e=>{
    if(e.target.matches('#notificationOverlay input[type="checkbox"]')) window.syncVaultetNotifStateUI();
  });
  const notifPanel=document.getElementById('notificationSettingsPanel');
  if(notifPanel){
    new MutationObserver(()=>window.syncVaultetNotifStateUI()).observe(notifPanel,{childList:true,subtree:true});
  }
  window.syncVaultetNotifStateUI();
})();
