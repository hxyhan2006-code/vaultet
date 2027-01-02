// Vaultet — app/09-nav-home.js : โครงแท็บ/แถบบน/แถบล่าง, หน้าหลักโฉมใหม่, หน้ารายการทั้งหมด, หน้าแชท, โปรไฟล์
// (แยกจาก app.js เดิม — โหลดเรียงตามเลขไฟล์ ทุกไฟล์ใช้ตัวแปร/ฟังก์ชันร่วมกันแบบ global)
/* ===== Vaultet UX/UI navigation layer — single navigation system ===== */
(function(){
  const page=document.querySelector('.page'); if(!page) return;
  const hero=page.querySelector('.hero-cards'), header=page.querySelector('header');
  const breakdown=page.querySelector('#breakdownSection');
  const analyses=[...page.querySelectorAll('.analysis-section')];
  const list=page.querySelector('.list-section');
  if(!hero||!header||!list) return;

  const cards=[...hero.children];
  const upcoming=page.querySelector('#upcomingCard');
  const proactive=page.querySelector('#aiProactiveCard');
  const budget=page.querySelector('#budgetDashboardCard');
  const emergency=page.querySelector('#emergencyDashboardCard');
  const goalsCard=page.querySelector('#goalsCard'), trendCard=page.querySelector('#trendCard');
  const notify=page.querySelector('#notificationDashboardCard');
  const backup=hero.querySelector('.backup-row');

  const shell=document.createElement('div');
  shell.className='ux-shell';
  // แถบบน: หน้าหลัก = วงกลมโปรไฟล์ + คำทักทาย + ปุ่มเดือน / แท็บอื่น = ชื่อหน้า / หน้าย่อย = ปุ่มย้อนกลับ
  const CHEV_DOWN='<svg class="ux-month-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  shell.innerHTML=`<div class="ux-topbar">
    <button class="ux-back" id="uxBackBtn" type="button" aria-label="ย้อนกลับ"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></button>
    <button class="ux-avatar" id="uxAvatarBtn" type="button" aria-label="โปรไฟล์เกม"></button>
    <div class="ux-brand">
      <div class="ux-brand-name" id="uxGreeting">สวัสดี</div>
      <div class="ux-brand-page" id="uxPageName">หน้าหลัก</div>
      <button class="ux-month-btn" id="uxMonthBtn" type="button" aria-label="เลือกเดือน"><span id="uxMonthLabel"></span>${CHEV_DOWN}</button>
    </div>
    <button class="ux-month-chip" id="uxMonthChip" type="button" aria-label="เลือกเดือน"><span id="uxMonthChipLabel"></span>${CHEV_DOWN}</button>
    <button class="ux-bell" id="uxBellBtn" aria-label="การแจ้งเตือน" aria-expanded="false">${vaultetIcon("🔔")}<i class="ux-bell-dot" id="uxBellDot" style="display:none"></i></button>
  </div>`;
  page.insertBefore(shell,page.firstChild);

  const views={};
  function makeView(id,title,sub){
    const v=document.createElement('section');
    v.className='ux-view'; v.id='ux-'+id;
    v.innerHTML=`<div class="ux-view-title">${title}</div><div class="ux-view-sub">${sub}</div>`;
    page.appendChild(v); views[id]=v; return v;
  }
  const home=makeView('home','ภาพรวม','ทุกสิ่งที่สำคัญสำหรับคุณในตอนนี้');
  const analysisV=makeView('analysis','วิเคราะห์','ดูว่าเงินไปไหน และเทียบแต่ละช่วงเวลา');
  const plan=makeView('plan','เงินของฉัน','บัญชี สินทรัพย์ เงินสำรอง เป้าหมาย และหนี้');
  const more=makeView('more','เพิ่มเติม','ตั้งค่าและเครื่องมือของ Vaultet');
  const chatV=makeView('chat','AI ที่ปรึกษา','คุยแบบอิสระกับ Vaultet ได้เหมือนคุยกับที่ปรึกษาส่วนตัว');
  const listV=makeView('list','รายการทั้งหมด','ค้นหาและกรองรายการของเดือนที่เลือก');
  const gameV=makeView('game','โปรไฟล์เกม','เลเวล เควส และหมุดหมายของคุณ');

  // หน้าหลัก: ยอดหลัก → งบเดือนนี้ → ที่ต้องจ่ายเร็วๆ นี้ → สิ่งที่ควรรู้ → รายการล่าสุด
  home.append(header);
  if(budget) home.append(budget);
  if(upcoming) home.append(upcoming);
  // สิ่งที่ควรรู้: การ์ดเดียวบนหน้าหลัก (ข้อเสนอจากระบบ + สรุปจาก AI ถ้ามี)
  if(notify){
    home.append(notify);
    const kBody=notify.querySelector('#knowCardBody');
    if(proactive) (kBody||notify).append(proactive);
  }
  else if(proactive) home.append(proactive);
  const recent=document.createElement('section');
  recent.className='v-recent'; recent.id='vRecent';
  recent.innerHTML='<div class="v-sec-head"><h2 class="v-sec-title">รายการล่าสุด</h2><button type="button" class="v-btn v-btn-text" id="vSeeAllBtn">ดูทั้งหมด</button></div><div id="vRecentList"></div>';
  home.append(recent);
  // แท็บ "เงินของฉัน": สินทรัพย์รวม → ทางลัด (พอร์ต/เงินสำรอง/หนี้/บัญชี/...) → เงินสำรองฉุกเฉิน → เป้าหมาย
  const assetsBox=hero.querySelector('#vAssets'), scBox=hero.querySelector('#vShortcuts');
  if(assetsBox&&scBox) hero.insertBefore(assetsBox,scBox);
  plan.append(hero);
  if(emergency) plan.append(emergency);
  if(goalsCard) plan.append(goalsCard);
  if(backup) more.append(backup);
  // แท็บ "รายงาน": สรุปตามหมวด + วิเคราะห์ตามช่วงเวลา + เปรียบเทียบ
  if(trendCard) analysisV.append(trendCard);
  if(breakdown) analysisV.append(breakdown);
  analyses.forEach(a=>analysisV.append(a));
  // รายการทั้งหมด (ค้นหา/กรอง) อยู่หน้าย่อยของตัวเอง เปิดจาก "ดูทั้งหมด"
  listV.append(list);

  // Dedicated AI page reuses the existing chat DOM/logic.
  const aiOverlay=document.getElementById('aiAnalystOverlay');
  const aiPanel=aiOverlay ? aiOverlay.querySelector('.sheet-modal') : null;
  if(aiPanel){
    aiPanel.classList.add('ux-chat-panel');
    const note=document.createElement('div');
    note.className='ux-chat-mode-note';
    note.textContent='คุย ถาม วิเคราะห์ และขอคำแนะนำเรื่องการเงินได้โดยตรง';
    const body=aiPanel.querySelector('#aiAnalystBody');
    if(body) aiPanel.insertBefore(note,body);
    chatV.append(aiPanel);
    aiOverlay.innerHTML='';
  }


  const aiSettings=document.getElementById('settingsBtn');
  const moreActions=document.createElement('div'); moreActions.className='ux-section-card';
  moreActions.innerHTML='<h3>ตั้งค่าและข้อมูล</h3><p>AI, สำรองข้อมูล และการตั้งค่าระบบ</p>';
  if(aiSettings) moreActions.append(aiSettings);
  more.append(moreActions);

  // Bottom navigation is the only app navigation. Transactions live at the bottom of Overview.
  const bottom=document.createElement('nav');
  bottom.className='ux-bottom-nav';
  bottom.setAttribute('aria-label','เมนูหลัก');
  bottom.innerHTML=`
    <button class="ux-bottom-item" data-page="home"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path class="v-ico-fill" d="M4 10.5L12 4l8 6.5V19a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8.5z"/><path d="M9.5 21v-5.5a1.5 1.5 0 0 1 1.5-1.5h2a1.5 1.5 0 0 1 1.5 1.5V21"/></svg>หน้าหลัก</button>
    <button class="ux-bottom-item" data-page="analysis"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect class="v-ico-fill" x="3.5" y="12" width="4.2" height="8" rx="1.4"/><rect class="v-ico-fill" x="9.9" y="4.5" width="4.2" height="15.5" rx="1.4"/><rect class="v-ico-fill" x="16.3" y="8.5" width="4.2" height="11.5" rx="1.4"/></svg>รายงาน</button>
    <button class="ux-bottom-add" id="uxAddBtn" type="button" aria-label="เพิ่มรายการ"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>
    <button class="ux-bottom-item" data-page="plan"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M18.5 7V5.8a1.8 1.8 0 0 0-1.8-1.8H6a2.5 2.5 0 0 0-2.5 2.5V9.5"/><rect class="v-ico-fill" x="3.5" y="7" width="17" height="13" rx="2.5"/><circle cx="16.2" cy="13.5" r="1.2" fill="currentColor" stroke="none"/></svg>เงินของฉัน</button>
    <button class="ux-bottom-item" data-page="chat"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path class="v-ico-fill" d="M11 3.2Q11.5 10 18.2 10.5Q11.5 11 11 17.8Q10.5 11 3.8 10.5Q10.5 10 11 3.2Z"/><path class="v-ico-fill" d="M18.5 15.2Q18.7 17.6 21.1 17.8Q18.7 18 18.5 20.4Q18.3 18 15.9 17.8Q18.3 17.6 18.5 15.2Z"/></svg>AI</button>`;
  document.body.append(bottom);

  const names={home:'หน้าหลัก',analysis:'รายงาน',plan:'เงินของฉัน',chat:'ที่ปรึกษา AI',more:'ตั้งค่า',list:'รายการทั้งหมด',game:'โปรไฟล์เกม'};
  // หน้าย่อย (มีปุ่มย้อนกลับ ไม่จำเป็นแท็บล่าสุด)
  const SUB={more:1,list:1,game:1};
  let curPage='home';
  const subStack=[];
  window.vaultetLastTab='home';
  window.vaultetSubDepth=()=>subStack.length;
  window.vaultetSubRoot=()=>subStack[0]||window.vaultetLastTab||'home';
  // รูปโปรไฟล์: เก็บแยกจากข้อมูลโปรไฟล์ (ไม่ส่งให้ AI) ย่อเป็นสี่เหลี่ยมจัตุรัส 256px ก่อนเก็บ
  const PHOTO_KEY='vaultet_profile_photo_v1';
  function photoChanged(){ document.dispatchEvent(new Event('vaultet-avatar-changed')); }
  const isSafePhoto=u=>typeof u==='string'&&/^data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(u);
  window.vaultetProfilePhoto={
    get(){ try{ const u=localStorage.getItem(PHOTO_KEY)||''; return isSafePhoto(u)?u:''; }catch(e){ return ''; } },
    set(url){ if(!isSafePhoto(url)) return false; try{ localStorage.setItem(PHOTO_KEY,url); }catch(e){ return false; } photoChanged(); return true; },
    clear(){ try{ localStorage.removeItem(PHOTO_KEY); }catch(e){} photoChanged(); },
    fromFile(file){ return new Promise((res,rej)=>{
      const fr=new FileReader(); fr.onerror=()=>rej(new Error('read'));
      fr.onload=()=>{ const im=new Image(); im.onerror=()=>rej(new Error('img'));
        im.onload=()=>{ const S=256,c=document.createElement('canvas'); c.width=c.height=S; const m=Math.min(im.width,im.height);
          c.getContext('2d').drawImage(im,(im.width-m)/2,(im.height-m)/2,m,m,0,0,S,S); res(c.toDataURL('image/jpeg',0.85)); };
        im.src=fr.result; };
      fr.readAsDataURL(file); }); }
  };
  function profileInfo(){
    let p={}; try{ p=JSON.parse(localStorage.getItem('vaultet_user_profile_v1')||'{}')||{}; }catch(e){}
    const name=String(p.nickname||p.firstName||'').trim();
    return {name, letter:name?Array.from(name)[0].toUpperCase():''};
  }
  function syncTopbar(){
    const {name,letter}=profileInfo();
    const g=document.getElementById('uxGreeting'); if(g) g.textContent=name?'สวัสดี '+name:'สวัสดี';
    const a=document.getElementById('uxAvatarBtn');
    const photo=window.vaultetProfilePhoto.get();
    if(a && photo){ a.innerHTML='<img class="ux-avatar-img" alt="">'; a.firstChild.src=photo; }
    else if(a) a.innerHTML=letter?'<span class="ux-avatar-letter"></span>':'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c1.500-4 4.500-6 8-6s6.500 2 8 6"/></svg>';
    const l=a&&a.querySelector('.ux-avatar-letter'); if(l) l.textContent=letter;
  }
  document.addEventListener('vaultet-avatar-changed',syncTopbar);
  function go(id,fromBack){
    if(!views[id]) id='home';
    if(!fromBack){
      if(SUB[id]){ if(curPage!==id && subStack[subStack.length-1]!==curPage) subStack.push(curPage); }
      else{ subStack.length=0; window.vaultetLastTab=id; }
    }else if(!SUB[id]){
      subStack.length=0; window.vaultetLastTab=id;
    }
    curPage=id;
    Object.entries(views).forEach(([k,v])=>v.classList.toggle('active',k===id));
    document.body.classList.toggle('ux-home-active',id==='home');
    document.body.classList.toggle('ux-chat-active',id==='chat');
    document.body.classList.toggle('ux-nonhome',id!=='home');
    document.body.classList.toggle('ux-more-active',id==='more');
    document.body.classList.toggle('ux-list-active',id==='list');
    document.body.classList.toggle('ux-sub-active',!!SUB[id]);
    const pageName=document.getElementById('uxPageName');
    if(pageName) pageName.textContent=names[id]||'';
    if(id==='home') syncTopbar();
    const navId=id==='list'?'home':id;
    document.querySelectorAll('.ux-bottom-item[data-page]').forEach(x=>x.classList.toggle('active',x.dataset.page===navId));
    if(typeof flushVaultetView==='function') flushVaultetView(id);
    window.scrollTo({top:0,behavior:'smooth'});
  }

  window.vaultetGo=go;
  document.getElementById('uxAddBtn')?.addEventListener('click',()=>openForm(null));
  document.getElementById('uxBackBtn')?.addEventListener('click',()=>go(subStack.pop()||window.vaultetLastTab||'home',true));
  document.getElementById('uxAvatarBtn')?.addEventListener('click',()=>go('game'));
  document.getElementById('vSeeAllBtn')?.addEventListener('click',()=>go('list'));
  document.querySelectorAll('.ux-bottom-item[data-page]').forEach(x=>x.addEventListener('click',()=>{
    const id=x.dataset.page;
    if(id==='chat' && window.bancheeOpenChatPage){ window.bancheeOpenChatPage(); }
    else go(id);
  }));

  const bell=document.getElementById('uxBellBtn');
  if(bell) bell.addEventListener('click',e=>{
    e.preventDefault(); e.stopPropagation();
    const ov=document.getElementById('notificationOverlay');
    if(ov?.classList.contains('open')) closeVaultetNotificationCenter();
    else openVaultetNotificationCenter();
  });

  const closeChatBtn=document.getElementById('closeAiAnalystBtn');
  if(closeChatBtn) closeChatBtn.addEventListener('click',()=>go('home'));
  window.bancheeOpenChatPage=()=>{
    hideAiCompletionNotification();
    if(typeof renderAiChatBubbles==='function') renderAiChatBubbles();
    clearAiChatUnread();
    go('chat');
    if(aiRequestState?.status==='pending') setAiChatSendBtnState(true);
  };
  window.bancheeOpenChatFromList=()=>{
    document.getElementById('aiChatListOverlay')?.classList.remove('open');
    if(typeof renderAiChatBubbles==='function') renderAiChatBubbles();
    clearAiChatUnread();
    go('chat');
  };

  // ปุ่มเดือน (แทนช่องเลือกของเบราว์เซอร์): กดแล้วเปิดแผ่นเลือกเดือนจากล่าง ค่าจริงยังอยู่ที่ #monthSelect เดิม
  const oldMonth=document.getElementById('monthSelect');
  if(oldMonth){
    const syncMonthLabel=()=>{
      const t=oldMonth.selectedOptions[0]?.textContent||'';
      ['uxMonthLabel','uxMonthChipLabel'].forEach(id=>{ const el=document.getElementById(id); if(el) el.textContent=t; });
    };
    const pickMonth=async()=>{
      if(typeof vaultetPick!=='function') return;
      const v=await vaultetPick({title:'เลือกเดือน',value:oldMonth.value,options:[...oldMonth.options].map(o=>({value:o.value,label:o.textContent}))});
      if(v==null||v===oldMonth.value) return;
      oldMonth.value=v; oldMonth.dispatchEvent(new Event('change',{bubbles:true}));
    };
    document.getElementById('uxMonthBtn')?.addEventListener('click',pickMonth);
    document.getElementById('uxMonthChip')?.addEventListener('click',pickMonth);
    oldMonth.addEventListener('change',syncMonthLabel);
    oldMonth.addEventListener('vaultet-month-sync',syncMonthLabel);
    new MutationObserver(syncMonthLabel).observe(oldMonth,{childList:true,subtree:true,characterData:true});
    syncMonthLabel();
  }

  const nb=document.getElementById('notificationUnreadBadge'), dot=document.getElementById('uxBellDot');
  if(nb&&dot){
    const sync=()=>{dot.style.display=nb.style.display==='none'?'none':'block'};
    sync();
    new MutationObserver(sync).observe(nb,{attributes:true,childList:true,subtree:true});
  }

  // Swipe-to-switch-page removed: change page only via bottom nav.

  const hash=location.hash.slice(1);
  go(views[hash]?hash:'home');
})();
