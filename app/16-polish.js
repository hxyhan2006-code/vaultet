// Vaultet — app/16-polish.js : งานเก็บตกหลังปรับโฉม (ds54)
// 1) แถบเตือน "ยังไม่ได้สำรองข้อมูล" ย้ายจากหน้าหลักไปอยู่ในกระดิ่งแจ้งเตือน (แตะแล้วไปหน้าสำรองข้อมูล)
// 2) สวิตช์สำรองขึ้น Drive อัตโนมัติ เป็นสวิตช์เลื่อนแบบเดียวกับหน้าตั้งค่า
(function(){
  const g = document.getElementById("gdriveAutoSyncToggle");
  if(g){ g.removeAttribute("style"); g.classList.add("v-switch"); g.setAttribute("role", "switch"); }

  // ใช้เงื่อนไขเดิมของแถบเตือน (refreshBackupBanner: มีรายการ และไม่ได้สำรองเกิน 7 วัน) แต่แสดงในกระดิ่งแทน
  function syncBackupNotice(){
    if(typeof loadVaultetNotifications !== "function" || typeof saveVaultetNotifications !== "function") return;
    const banner = document.getElementById("backupBanner"); if(!banner) return;
    const due = banner.classList.contains("show");
    const id = "backup-" + monthKey(todayISO());
    const list = loadVaultetNotifications(), has = list.find(n => n.id === id);
    let changed = false;
    if(due && !has){
      list.unshift({ id, icon: "⚠️", title: "ยังไม่ได้สำรองข้อมูล", body: "ไม่ได้สำรองมาเกิน 7 วัน หรือยังไม่เคยสำรอง แตะเพื่อไปหน้าสำรองข้อมูล", read: false, day: todayISO(), createdAt: new Date().toISOString() });
      changed = true;
    }else if(!due && has && !has.read){ has.read = true; changed = true; }
    if(changed){ saveVaultetNotifications(list); if(typeof renderVaultetNotifications === "function") renderVaultetNotifications(); }
  }
  const _rb = refreshBackupBanner;
  refreshBackupBanner = function(){ _rb.apply(this, arguments); try{ syncBackupNotice(); }catch(e){ console.error(e); } };
  // ระบบแจ้งเตือนโหลดทีหลัง (ai/) → เช็กอีกครั้งเมื่อหน้าโหลดครบ
  const late = () => { try{ refreshBackupBanner(); }catch(e){ console.error(e); } };
  if(document.readyState === "complete") setTimeout(late, 0); else window.addEventListener("load", late);
  // แตะการแจ้งเตือนเรื่องสำรองข้อมูล → ไปหน้าตั้งค่า (มีปุ่มสำรองขึ้น Drive / สำรองเป็นไฟล์)
  document.addEventListener("click", e => {
    if(!e.target.closest || !e.target.closest('[data-notif-id^="backup-"]')) return;
    setTimeout(() => {
      if(typeof closeVaultetNotificationCenter === "function") closeVaultetNotificationCenter();
      if(window.vaultetOpenSettings) window.vaultetOpenSettings();
    }, 0);
  });
})();

// ===== ปุ่ม/ปัดย้อนกลับของมือถือ (ds69 + ds121) =====
// ปัด/กดย้อนกลับ 1 ครั้ง = ปิดชั้นบนสุดที่เปิดอยู่ 1 ชั้นเสมอ (ไม่กระโดดข้ามหน้า ไม่เด้งออกแอปก่อนถึงหน้าหลัก)
// แก้ปัญหา Chrome Android ข้าม history entry ที่ pushState จากใน popstate โดยสร้าง/ตัด entry ตามความลึกจริงจาก gesture ของผู้ใช้
(function(){
  const $ = s => document.querySelector(s);
  const lastOf = s => { const l = document.querySelectorAll(s); return l.length ? l[l.length - 1] : null; };

  // จำลำดับการเปิด .overlay เพื่อปิดตัวที่เปิดล่าสุดก่อนเสมอ
  let openSeq = 0;
  try{
    new MutationObserver(muts => {
      for(const m of muts){
        const t = m.target;
        if(t && t.classList && t.classList.contains("overlay") && t.classList.contains("open")){
          if(!t.dataset.vWasOpen){ t.dataset.vWasOpen = "1"; t.dataset.vOpenSeq = String(++openSeq); }
        }else if(t && t.dataset && t.dataset.vWasOpen){
          delete t.dataset.vWasOpen;
        }
      }
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class"] });
  }catch(e){}

  function topOverlay(){
    const list = [...document.querySelectorAll(".overlay.open")].filter(o => o.id !== "overlay" && o.id !== "notificationOverlay");
    if(!list.length) return null;
    list.sort((a, b) => (Number(a.dataset.vOpenSeq || 0) - Number(b.dataset.vOpenSeq || 0)));
    return list[list.length - 1];
  }

  const steps = [
    // กล่องข้อความ/แผ่นเลือกของแอป (dialog.js) — เหมือนแตะพื้นหลัง = ยกเลิก
    () => { const d = lastOf(".v-dlg-back:not(.is-out)"); if(!d) return false; d.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })); return true; },
    () => { const p = $(".v-aimenu-pop-back"); if(!p) return false; p.click(); return true; },
    () => { const s = $("#pfSellSheet.open"); if(!s) return false; s.classList.remove("open"); return true; },
    () => { const s = $("#pfOpenSheet.open"); if(!s) return false; s.classList.remove("open"); return true; },
    () => { const a = $("#advDetailOverlay:not(.is-out)"); if(!a) return false; a.click(); return true; },
    () => { const p = $("#aiAdvisorSettingsPanel.is-open"); if(!p) return false; const c = $("#aiAdvisorCloseBtn"); if(c) c.click(); else p.classList.remove("is-open"); return true; },
    () => { const w = $("#weeklyAuditOverlay.open"); if(!w) return false; if(typeof closeWeeklyAuditModal === "function") closeWeeklyAuditModal(); else w.classList.remove("open"); return true; },
    () => { const p = $("#vaultetProfileOverlay.open"); if(!p) return false; p.classList.remove("open"); return true; },
    // ฟอร์มเพิ่ม/แก้ไขรายการ: หน้าใหม่ (ไปหน้า 2 จากหน้า 1) ย้อนกลับหน้า 1 ก่อน, แก้ไขที่เปิดตรงหน้า 2 ปิดทันที
    () => {
      const o = $("#overlay.open"); if(!o) return false;
      if(typeof window.vaultetFormCanBackToStep1 === "function" && window.vaultetFormCanBackToStep1()){
        window.vaultetFormGo(1);
        return true;
      }
      if(typeof closeForm === "function") closeForm(); else o.classList.remove("open");
      return true;
    },
    () => { const p = $("#pfOverlay.open"); if(!p) return false; const b = p.querySelector("#pfClose"); if(b) b.click(); else p.classList.remove("open"); return true; },
    // ศูนย์แจ้งเตือน 2 ชั้น: หน้าตั้งค่าการแจ้งเตือน → ลิสต์การแจ้งเตือน → ปิด
    () => {
      const n = $("#notificationOverlay.open"); if(!n) return false;
      const p = $("#notificationSettingsPanel");
      if(p && !p.hidden){
        if(typeof toggleNotificationSettings === "function") toggleNotificationSettings();
        else p.hidden = true;
        return true;
      }
      if(typeof closeVaultetNotificationCenter === "function") closeVaultetNotificationCenter();
      else n.classList.remove("open");
      return true;
    },
    // แผ่นล่าง/หน้าต่างอื่นๆ ที่เปิดล่าสุด
    () => {
      const o = topOverlay(); if(!o) return false;
      if(o.id === "budgetOverlay"){
        const bf = $("#budgetFormCard");
        if(bf && !bf.hidden && typeof window.vaultetCloseBudgetForm === "function"){
          window.vaultetCloseBudgetForm();
          return true;
        }
      }
      const c = o.querySelector(".close-btn, [id^='close']");
      if(c) c.click(); else o.click();
      return true;
    },
    // เมนู AI (ปิดหลังจากแผ่นย่อยที่เปิดจากเมนูถูกปิดแล้ว)
    () => { const m = $("#aiMenuBack.is-open"); if(!m) return false; m.click(); return true; },
    // หน้าย่อย (ตั้งค่า/รายการทั้งหมด/เกม) → ย้อนตามลำดับที่เข้ามา
    () => { if(!document.body.classList.contains("ux-sub-active")) return false; $("#uxBackBtn")?.click(); return true; },
    // แท็บอื่น → หน้าหลัก
    () => { if(document.body.classList.contains("ux-home-active") || typeof vaultetGo !== "function") return false; vaultetGo("home"); return true; },
  ];

  function closeTop(){
    const lk = $("#vLockOverlay");
    if(lk && getComputedStyle(lk).display !== "none"){
      if(document.body.classList.contains("v-lock-recovery")) return steps[0]();
      return false;
    }
    for(const s of steps){ try{ if(s()) return true; }catch(e){ console.error(e); } }
    return false;
  }
  window.vaultetBackStep = closeTop;

  function closableDepth(){
    let d = 0;
    if(document.body.classList.contains("ux-sub-active")){
      d += (typeof window.vaultetSubDepth === "function" ? window.vaultetSubDepth() : 1);
      if(typeof window.vaultetSubRoot === "function" && window.vaultetSubRoot() !== "home") d += 1;
    }else if(!document.body.classList.contains("ux-home-active")){
      d += 1;
    }
    d += document.querySelectorAll(".v-dlg-back:not(.is-out)").length;
    d += document.querySelectorAll(".v-aimenu-pop-back").length;
    if($("#pfSellSheet.open")) d += 1;
    if($("#pfOpenSheet.open")) d += 1;
    if($("#advDetailOverlay:not(.is-out)")) d += 1;
    if($("#aiAdvisorSettingsPanel.is-open")) d += 1;
    if($("#weeklyAuditOverlay.open")) d += 1;
    if($("#vaultetProfileOverlay.open")) d += 1;
    if($("#pfOverlay.open")) d += 1;
    if($("#aiMenuBack.is-open") || document.body.dataset.vAimenuReturn === "1") d += 1;
    d += document.querySelectorAll(".overlay.open").length;
    if($("#overlay.open") && typeof window.vaultetFormCanBackToStep1 === "function" && window.vaultetFormCanBackToStep1()) d += 1;
    const np = $("#notificationSettingsPanel");
    if($("#notificationOverlay.open") && np && !np.hidden) d += 1;
    const bf = $("#budgetFormCard");
    if($("#budgetOverlay.open") && bf && !bf.hidden) d += 1;
    return d;
  }

  try{
    if(!history.state || typeof history.state.vg !== "number"){
      history.replaceState({ vg: 0 }, "", location.href);
    }
  }catch(e){}
  const curVg = () => (history.state && typeof history.state.vg === "number") ? history.state.vg : 0;
  let pushedThisGesture = false, trimTimer = 0, trimming = false;

  function scheduleTrim(){
    clearTimeout(trimTimer);
    trimTimer = setTimeout(() => {
      if(closableDepth() === 0 && curVg() > 0){
        trimming = true;
        try{ history.go(-curVg()); }catch(e){ trimming = false; }
      }
    }, 360);
  }
  function syncGuard(){
    clearTimeout(trimTimer);
    const need = Math.min(8, closableDepth()), cur = curVg();
    if(need > cur){
      if(!pushedThisGesture){
        pushedThisGesture = true;
        try{ history.pushState({ vg: cur + 1 }, "", location.href); }catch(e){}
      }
    }else if(need === 0 && cur > 0){
      scheduleTrim();
    }
  }

  ["pointerdown", "keydown"].forEach(ev => window.addEventListener(ev, () => {
    pushedThisGesture = false;
    clearTimeout(trimTimer);
  }, { capture: true, passive: true }));
  ["click", "keydown"].forEach(ev => window.addEventListener(ev, () => {
    queueMicrotask(syncGuard);
    setTimeout(syncGuard, 280);
  }, { capture: true, passive: true }));

  window.addEventListener("popstate", () => {
    clearTimeout(trimTimer);
    if(trimming){ trimming = false; return; }
    if(closeTop()){
      if(closableDepth() === 0 && curVg() > 0) scheduleTrim();
      return;
    }
    const rem = curVg();
    try{ history.go(-(rem + 1)); }catch(e){}
  });

  // ===== รีเซ็ตกลับสู่สภาพเปิดแอปครั้งแรกเมื่อพักแอปไว้ ≥5 นาที หรือคืนหน้าจาก bfcache (ds134) =====
  const FRESH_IDLE_MS = 5 * 60 * 1000;
  function resetToFreshStart(force){
    if(!force){
      const aiBusy = (typeof aiRequestState !== "undefined" && aiRequestState && aiRequestState.status === "pending");
      const formTyping = !!($("#overlay.open") && ($("#amount")?.value || "").trim());
      const chatTyping = !!(document.body.classList.contains("ux-chat-active") && ($("#aiChatInput")?.value || "").trim());
      if(aiBusy || formTyping || chatTyping) return false;
    }
    for(let i = 0; i < 16; i++){ if(!closeTop()) break; }
    document.querySelectorAll(".overlay.open, #pfOverlay.open, #pfSellSheet.open, #pfOpenSheet.open, #weeklyAuditOverlay.open, #vaultetProfileOverlay.open").forEach(el => el.classList.remove("open"));
    document.querySelectorAll("#aiMenuBack.is-open, #aiAdvisorSettingsPanel.is-open").forEach(el => el.classList.remove("is-open"));
    delete document.body.dataset.vAimenuReturn;
    $("#advDetailOverlay")?.remove();
    try{ window.vaultetResetHomeFolds?.(); }catch(e){}
    document.querySelectorAll("details#vAssets, details#vRepMore, details.v-g-det, details.v-debt-more, details.v-loan-hist, details.v-loan-done").forEach(d => {
      if(d._vAnim){ d._vAnim.cancel(); d._vAnim = null; }
      d._vClosing = false; d.style.overflow = ""; d.open = false;
    });
    document.querySelectorAll('#goalsCard .v-goal[aria-expanded="true"]').forEach(r => r.setAttribute("aria-expanded", "false"));
    try{
      searchQuery = ""; searchAllMonths = false; typeFilter = "all"; txVisibleLimit = 20;
      selectedMonth = monthKey(todayISO());
      const si = $("#searchInput"); if(si) si.value = "";
      const tf = $("#typeFilter"); if(tf) tf.value = "all";
    }catch(e){}
    try{ window.vaultetResetReportState?.(); }catch(e){}
    try{
      const cur = typeof getActiveChat === "function" ? getActiveChat() : null;
      if(cur && cur.messages && cur.messages.length && typeof createNewChat === "function"){
        createNewChat();
        if(typeof renderAiChatBubbles === "function") renderAiChatBubbles();
      }
    }catch(e){}
    try{ if(typeof vaultetGo === "function") vaultetGo("home"); }catch(e){}
    try{ if(typeof render === "function") render(); }catch(e){}
    try{ window.scrollTo(0, 0); }catch(e){}
    try{ syncGuard(); }catch(e){}
    return true;
  }
  window.vaultetResetToFreshStart = resetToFreshStart;
  let hiddenAt = 0;
  document.addEventListener("visibilitychange", () => {
    if(document.hidden){ hiddenAt = Date.now(); return; }
    if(hiddenAt && Date.now() - hiddenAt >= FRESH_IDLE_MS){
      hiddenAt = 0;
      resetToFreshStart(false);
    }else{
      hiddenAt = 0;
    }
  });
  window.addEventListener("pageshow", e => { if(e.persisted) resetToFreshStart(false); });
})();

// ===== แถวที่แตะแล้วกาง (details) ในการ์ดงบและหน้ารายงาน: กาง/พับแบบนุ่ม เปิดได้ทีละแถว (ds81) =====
(function(){
  const ROWS = "details.v-brow-c, details.v-rcat";   // เปิดได้ทีละแถวในกลุ่มเดียวกัน
  const SIMPLE = "details.v-assets, details.v-loan-hist, details.v-loan-done, details.v-debt-more, details.v-rmore, details.v-g-det";   // กางพับนุ่ม ไม่ปิดอันอื่น
  const calm = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function closedHeight(d){ d.open = false; const h = d.offsetHeight; d.open = true; return h; }
  function animate(d, toOpen){
    const from = d.getBoundingClientRect().height;
    if(d._vAnim){ d._vAnim.cancel(); d._vAnim = null; }
    d._vClosing = false;
    if(calm()){ d.open = toOpen; return; }
    let to;
    if(toOpen){ d.open = true; to = d.offsetHeight; }
    else{ if(!d.open) return; to = closedHeight(d); }
    if(Math.abs(from - to) < 1){ d.open = toOpen; return; }
    d.style.overflow = "hidden";
    d._vClosing = !toOpen;
    const a = d.animate([{ height: from + "px" }, { height: to + "px" }], { duration: 250, easing: "ease" });
    d._vAnim = a;
    a.onfinish = () => { d._vAnim = null; d._vClosing = false; d.style.overflow = ""; if(!toOpen) d.open = false; };
    a.oncancel = () => { d.style.overflow = ""; };
  }
  document.addEventListener("click", e => {
    const sum = e.target.closest && e.target.closest("summary"); if(!sum) return;
    const d = sum.parentElement; if(!d || !(d.matches(ROWS) || d.matches(SIMPLE))) return;
    e.preventDefault();
    const willOpen = !d.open || d._vClosing;
    const group = d.parentElement;
    if(willOpen && group && d.matches(ROWS)) group.querySelectorAll(":scope > details[open]").forEach(o => { if(o !== d && o.matches(ROWS)) animate(o, false); });
    animate(d, willOpen);
  }, true);
})();

// ===== ตัวดูแลพื้นที่ localStorage + ล้างแชทเก่า (ds140) =====
(function(){
  const LIMIT_BYTES = 5 * 1024 * 1024;
  const CHAT_KEYS = new Set(["finance_tracker_ai_chats_v1", "finance_tracker_ai_chat_v1"]);
  const FINANCE_KEYS = new Set([
    "finance_tracker_entries_v1", "finance_tracker_accounts_v1", "finance_tracker_budgets_v1",
    "finance_tracker_recurring_v1", "finance_tracker_reserved_v1", "finance_tracker_loans_v1",
    "finance_tracker_debts_v1", "finance_tracker_categories_v1", "finance_tracker_emergency_fund_v1",
    "vaultet_buffer_v1", "finance_tracker_last_cat_v1", "finance_tracker_last_account_v1",
    "vaultet_goals_v1", "vaultet_portfolio_open_v1", "vaultet_portfolio_sells_v1",
    "vaultet_rhythm_v1", "vaultet_awards_v1", "vaultet_want_rules_v1", "vaultet_want_clips_v1",
    "vaultet_templates_v1"
  ]);
  function fmtSize(bytes){
    const b = Math.max(0, Number(bytes) || 0);
    if(b === 0) return "0 KB";
    if(b < 1024) return "< 1 KB";
    if(b < 1024 * 1024) return Math.round(b / 1024) + " KB";
    return (b / (1024 * 1024)).toFixed(2) + " MB";
  }
  function stats(){
    let financeBytes = 0, chatBytes = 0, otherBytes = 0, totalBytes = 0;
    try{
      for(let i = 0; i < localStorage.length; i++){
        const k = localStorage.key(i);
        if(k == null) continue;
        const v = localStorage.getItem(k) || "";
        const sz = (k.length + v.length) * 2;
        totalBytes += sz;
        if(CHAT_KEYS.has(k)) chatBytes += sz;
        else if(FINANCE_KEYS.has(k)) financeBytes += sz;
        else otherBytes += sz;
      }
    }catch(e){}
    let chatCount = 0, chatMsgCount = 0;
    try{
      const parsed = JSON.parse(localStorage.getItem("finance_tracker_ai_chats_v1") || "null");
      if(parsed && Array.isArray(parsed.chats)){
        chatCount = parsed.chats.length;
        chatMsgCount = parsed.chats.reduce((s, c) => s + (Array.isArray(c?.messages) ? c.messages.length : 0), 0);
      }
    }catch(e){}
    return {
      totalBytes, financeBytes, chatBytes, otherBytes,
      limitBytes: LIMIT_BYTES,
      pct: Math.min(100, (totalBytes / LIMIT_BYTES) * 100),
      chatCount, chatMsgCount, fmtSize
    };
  }
  function checkNotice(overridePct){
    if(typeof loadVaultetNotifications !== "function" || typeof saveVaultetNotifications !== "function") return;
    const pct = overridePct != null ? Number(overridePct) : stats().pct;
    const id = "storage-" + monthKey(todayISO());
    const list = loadVaultetNotifications();
    const existing = list.find(n => n.id === id);
    let changed = false;
    if(pct >= 80 && !existing){
      list.unshift({
        id, icon: "⚠️",
        title: "พื้นที่จัดเก็บใกล้เต็ม",
        body: "ใช้พื้นที่เบราว์เซอร์ไปแล้ว " + Math.round(pct) + "% แตะเพื่อไปล้างแชทเก่าในตั้งค่า",
        read: false, day: todayISO(), createdAt: new Date().toISOString()
      });
      changed = true;
    }else if(pct < 75 && existing && !existing.read){
      existing.read = true;
      changed = true;
    }
    if(changed){
      saveVaultetNotifications(list);
      if(typeof renderVaultetNotifications === "function") renderVaultetNotifications();
    }
  }
  function pruneChats(keepCount){
    const beforeBytes = stats().totalBytes;
    const now = new Date().toISOString();
    let data = null;
    try{
      data = typeof loadAllChats === "function" ? loadAllChats() : JSON.parse(localStorage.getItem("finance_tracker_ai_chats_v1") || "null");
    }catch(e){}
    if(!data || !Array.isArray(data.chats)) return { removed: 0, freedBytes: 0 };
    const origLen = data.chats.length;
    const ts = c => String((c && (c.updatedAt || c.createdAt)) || "");
    const sorted = data.chats.slice().sort((a, b) => ts(b).localeCompare(ts(a)));
    if(keepCount <= 0){
      const fresh = { id: typeof makeId === "function" ? makeId() : ("c-" + Date.now()), title: null, messages: [], createdAt: now, updatedAt: now };
      data.chats = [fresh];
      data.activeId = fresh.id;
    }else{
      const keep = [];
      const active = sorted.find(c => c && c.id === data.activeId);
      if(active && ((Array.isArray(active.messages) && active.messages.length > 0) || sorted[0]?.id === active.id)){
        keep.push(active);
      }
      for(const c of sorted){
        if(keep.length >= keepCount) break;
        if(!keep.some(k => k.id === c.id)) keep.push(c);
      }
      data.chats = keep.length ? keep : sorted.slice(0, 1);
      if(!data.chats.some(c => c.id === data.activeId)) data.activeId = data.chats[0]?.id || null;
    }
    try{ localStorage.removeItem("finance_tracker_ai_chat_v1"); }catch(e){}
    if(typeof saveAllChats === "function") saveAllChats(data);
    else { try{ localStorage.setItem("finance_tracker_ai_chats_v1", JSON.stringify(data)); }catch(e){} }
    try{ if(typeof renderAiChatBubbles === "function") renderAiChatBubbles(); }catch(e){}
    const removed = Math.max(0, origLen - data.chats.length);
    const freedBytes = Math.max(0, beforeBytes - stats().totalBytes);
    try{ checkNotice(); }catch(e){}
    try{ document.dispatchEvent(new CustomEvent("vaultet-storage-changed")); }catch(e){}
    return { removed, freedBytes };
  }
  async function openCleanup(){
    const before = stats();
    if(before.chatCount <= 1 && before.chatMsgCount === 0){
      showToast("พื้นที่ยังเหลือเฟือ (" + fmtSize(before.totalBytes) + " / ~5 MB) · ยังไม่มีแชทเก่าให้ล้าง");
      return;
    }
    const opts = [];
    if(before.chatCount > 10) opts.push({ value: "keep10", label: "เก็บเฉพาะ 10 แชทล่าสุด (ลบ " + (before.chatCount - 10) + " ห้อง)" });
    if(before.chatCount > 1) opts.push({ value: "keep1", label: "เก็บเฉพาะแชทล่าสุด 1 ห้อง (ลบ " + (before.chatCount - 1) + " ห้อง)" });
    opts.push({ value: "clearAll", label: "ล้างประวัติแชท AI ทั้งหมด", danger: true });
    const pick = await vaultetChoice({
      title: "จัดการพื้นที่จัดเก็บ",
      message: "ข้อมูลเงิน " + fmtSize(before.financeBytes) + " · แชท AI " + fmtSize(before.chatBytes) + " (" + before.chatCount + " ห้อง) · อื่นๆ " + fmtSize(before.otherBytes),
      options: opts
    });
    if(!pick) return;
    const plan = pick === "keep10"
      ? { keep: 10, ask: "เก็บเฉพาะ 10 แชทล่าสุด และลบแชทเก่ากว่านั้น " + (before.chatCount - 10) + " ห้องใช่ไหม? (ข้อมูลเงินไม่หาย)" }
      : pick === "keep1"
        ? { keep: 1, ask: "เก็บเฉพาะแชทล่าสุด 1 ห้อง และลบแชทเก่า " + (before.chatCount - 1) + " ห้องใช่ไหม? (ข้อมูลเงินไม่หาย)" }
        : { keep: 0, ask: "ล้างประวัติแชท AI ทั้งหมด " + before.chatCount + " ห้องใช่ไหม? กู้คืนไม่ได้ (ข้อมูลเงินและ Memory ไม่หาย)" };
    if(!(await vaultetAsk("ล้างแชทเก่า", plan.ask, true))) return;
    const res = pruneChats(plan.keep);
    showToast("ล้างแชทเก่าแล้ว" + (res.freedBytes > 0 ? " (คืนพื้นที่ " + fmtSize(res.freedBytes) + ")" : ""));
  }
  document.addEventListener("click", e => {
    if(!e.target.closest || !e.target.closest('[data-notif-id^="storage-"]')) return;
    setTimeout(() => {
      if(typeof closeVaultetNotificationCenter === "function") closeVaultetNotificationCenter();
      if(window.vaultetOpenSettings) window.vaultetOpenSettings();
      setTimeout(() => document.getElementById("vSetStorage")?.scrollIntoView({ block: "center", behavior: "smooth" }), 120);
    }, 0);
  });
  const late = () => { try{ checkNotice(); }catch(e){} };
  if(document.readyState === "complete") setTimeout(late, 0); else window.addEventListener("load", late);
  window.vaultetStorage = { stats, fmtSize, pruneChats, openCleanup, checkNotice };
  window.vaultetCheckStorageNotice = checkNotice;
})();
