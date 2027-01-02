// Vaultet — ui.js: พฤติกรรมเล็กๆ ของ UI ใหม่ (ซ่อนตัวเลข, ปุ่มเพิ่มเติม, พับ/กางสินทรัพย์, เลขเวอร์ชัน)
// ไม่แตะข้อมูลหรือโลจิกการเงิน — อ่าน/เขียนเฉพาะ localStorage ที่ขึ้นต้นด้วย vaultet_ui_
(function(){
  const UI_VERSION = "ds153";
  const K_HIDE = "vaultet_ui_hide_numbers_v1", K_ASSETS = "vaultet_ui_assets_open_v1";
  const get = k => { try{ return localStorage.getItem(k); }catch(e){ return null; } };
  const set = (k,v) => { try{ localStorage.setItem(k,v); }catch(e){} };

  // ซ่อน/แสดงตัวเลข (จำค่าไว้ข้ามการเปิดแอป)
  const eye = document.getElementById("vEyeBtn");
  function applyHide(on){
    document.body.classList.toggle("v-hide-numbers", on);
    if(eye){ eye.setAttribute("aria-pressed", on ? "true" : "false"); eye.setAttribute("aria-label", on ? "แสดงตัวเลข" : "ซ่อนตัวเลข"); }
  }
  // ds82: เอาปุ่มลูกตาออกแล้ว — ปลดการซ่อนตัวเลขที่เคยค้างไว้ทุกครั้งที่เปิดแอป
  applyHide(false); if(get(K_HIDE) === "1") set(K_HIDE, "0");

  // ---------- ล็อกการเลื่อนหน้าด้านหลังตอนมีหน้าต่าง/แผ่น/เมนูเปิดอยู่ ----------
  (function(){
    let locked = false, savedY = 0, raf = 0;
    const isOpenLayer = () => {
      if(document.querySelector(".v-dlg-back, #advDetailOverlay")) return true;
      for(const el of document.body.children){   // ชั้นที่สร้างด้วย inline style เต็มจอ (หน้าล็อกแอป, ตัวเลือกกู้คืน)
        if(el.style && el.style.position === "fixed" && /inset:\s*0|top:\s*0/.test(el.style.cssText) && getComputedStyle(el).display !== "none") return true;
      }
      for(const el of document.querySelectorAll(".open, .is-open, .show")){
        const cs = getComputedStyle(el);
        if(cs.position === "fixed" && cs.display !== "none" && cs.visibility !== "hidden" && el.getBoundingClientRect().height > 40 && !/toast|notice|bell|ux-bottom|ux-month/.test(el.className + el.id)) return true;
      }
      return false;
    };
    const apply = () => {
      raf = 0;
      const want = isOpenLayer();
      if(want === locked) return;
      locked = want;
      if(want){
        savedY = window.scrollY || document.documentElement.scrollTop || 0;
        document.body.style.top = (-savedY) + "px";
        document.body.classList.add("v-scroll-locked");
      }else{
        document.body.classList.remove("v-scroll-locked");
        document.body.style.top = "";
        window.scrollTo(0, savedY);
      }
    };
    const kick = () => { if(!raf) raf = requestAnimationFrame(apply); };
    new MutationObserver(kick).observe(document.body, { attributes: true, attributeFilter: ["class"], subtree: true, childList: true });
    window.vaultetRefreshScrollLock = kick;
  })();

  // สินทรัพย์รวม: เริ่มพับไว้ทุกครั้งที่เปิดแอป (ล้างค่าเก่าที่เคยจำไว้)
  const assets = document.getElementById("vAssets");
  try{ localStorage.removeItem(K_ASSETS); }catch(e){}
  if(assets){
    assets.open = false;
  }

  // ปุ่ม "เงินสำรอง" บนหน้าหลัก → ไปดูสถานะที่การ์ดเงินสำรองฉุกเฉินในแท็บแผน
  const emg = document.getElementById("vEmergencyBtn");
  if(emg) emg.addEventListener("click", () => {
    if(window.vaultetGo) window.vaultetGo("plan");
    setTimeout(() => document.getElementById("emergencyDashboardCard")?.scrollIntoView({ block: "start", behavior: "smooth" }), 120);
  });

  // ---------- หน้าต่างตั้งค่าเดิม (#settingsOverlay) แยกเป็น 3 มุมมอง: AI / Google Drive / ราคาหุ้น ----------
  // ใช้การ์ดเดิมทั้งหมด (id เดิม ตัวจัดการเดิม) แค่เลือกว่าจะโชว์การ์ดไหน ตามจุดที่เปิดมา
  const sov = document.getElementById("settingsOverlay");
  const sheet = sov && sov.querySelector(".sheet-modal");
  const TOPICS = {
    ai:    { title: "ตั้งค่า AI",     test: /Gemini|โปรไฟล์การเงิน|เป้าหมายทางการเงิน|Memory/ },
    drive: { title: "Google Drive",   test: /Drive/ },
    stock: { title: "ราคาหุ้น",        test: /Twelve|ราคาหุ้น/ },
    memory:{ title: "Memory ที่ AI จำได้", test: /Memory/ },
    aikey: { title: "Gemini API Key", test: /Gemini/ },
    or:    { title: "OpenRouter", test: /OpenRouter/ }
  };
  function openSettingsSheet(topic){
    const btn = document.getElementById("settingsBtn");
    if(!sov || !sheet || !btn || !TOPICS[topic]) return;
    btn.click(); // เปิดด้วยตัวเดิม (อัปเดตสถานะต่างๆ ให้ครบ)
    sheet.querySelectorAll(":scope > .settings-card").forEach(c => {
      const t = c.querySelector(".settings-card-title")?.textContent || "";
      c.classList.toggle("v-hide", !TOPICS[topic].test.test(t));
    });
    const title = sheet.querySelector(".modal-title"); if(title) title.textContent = TOPICS[topic].title;
    sov.dataset.topic = topic;
  }
  window.vaultetOpenAiSettings = () => openSettingsSheet("ai");
  // ปิดแล้วคืนค่าปกติ (กันกรณีมีโค้ดอื่นเปิดหน้าต่างนี้ตรงๆ)
  if(sov) new MutationObserver(() => {
    if(!sov.classList.contains("open") && sov.dataset.topic){
      delete sov.dataset.topic;
      sheet.querySelectorAll(".v-hide").forEach(c => c.classList.remove("v-hide"));
    }
  }).observe(sov, { attributes: true, attributeFilter: ["class"] });

  // ---------- หน้า "ตั้งค่า" (เปิดจากรูปโปรไฟล์มุมขวาบน) ----------
  const CHEV = '<svg class="v-row-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  // ไอคอนหน้าแถว (ds107: เส้นมนมาตรฐานเดียวกัน + สีจาง Style A ตามกลุ่ม)
  const SI = {
    key: '<circle cx="8" cy="15" r="4"/><path d="M10.8 12.2L19 4m-2.5 2.5L19 9m-4.5-1.5L17 10"/>',
    pulse: '<path d="M3 12h4l2.8-6.5L14.2 18.5L17 12h4"/>',
    up: '<path d="M7.5 18a4.5 4.5 0 0 1-.6-9 5.5 5.5 0 0 1 10.6-1.2A4 4 0 0 1 17 18"/><path d="M12 11.5v7M9.2 14.3L12 11.5l2.8 2.8"/>',
    fileDown: '<path d="M6.5 3.5h7.5L18.5 8v12a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 20V5a1.5 1.5 0 0 1 1-1.5z"/><path d="M13.5 3.5V8h5M12 11.5v6M9.5 15l2.5 2.5 2.5-2.5"/>',
    fileUp: '<path d="M6.5 3.5h7.5L18.5 8v12a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 20V5a1.5 1.5 0 0 1 1-1.5z"/><path d="M13.5 3.5V8h5M12 17.5v-6M9.5 14L12 11.5 14.5 14"/>',
    cloud: '<path d="M7.5 18.5h9.5a4 4 0 0 0 .5-7.95A5.5 5.5 0 0 0 6.9 9.05 4.5 4.5 0 0 0 7.5 18.5z"/>',
    bell: '<path d="M6.5 15.5V10.5a5.5 5.5 0 0 1 11 0v5l1.5 2H5l1.5-2z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    lock: '<rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.2" r="1.1" fill="currentColor" stroke="none"/>',
    cents: '<path d="M5.5 18.5L18.5 5.5"/><circle cx="7.5" cy="7.5" r="2.2"/><circle cx="16.5" cy="16.5" r="2.2"/>',
    chart: '<path d="M3.5 17l5.5-5.5 3.8 3.8L20.5 7.5M15.5 7.5h5v5"/>',
    storage: '<ellipse cx="12" cy="6.5" rx="7" ry="3"/><path d="M5 6.5v11c0 1.66 3.13 3 7 3s7-1.34 7-3v-11"/><path d="M5 12c0 1.66 3.13 3 7 3s7-1.34 7-3"/>',
    quest: '<path d="M5 21V4m0 1h11l-2.5 4.5L16 14H5"/>'
  };
  const SI_TONE = { key: "ai", pulse: "ai", up: "drive", fileDown: "drive", fileUp: "drive", cloud: "drive", bell: "alert", lock: "sec", cents: "disp", chart: "disp", storage: "disp" };
  const sic = k => SI[k] ? '<span class="v-set-ic" data-tone="' + (SI_TONE[k] || "") + '" aria-hidden="true"><svg viewBox="0 0 24 24">' + SI[k] + "</svg></span>" : "";
  function rowBtn(id, title, sub, onClick, icon){
    const b = document.createElement("button");
    b.type = "button"; b.className = "v-set-row"; if(id) b.id = id;
    b.innerHTML = sic(icon) + '<span class="v-set-main"><span class="v-set-title"></span><span class="v-set-sub"></span></span><span class="v-set-side"></span>' + CHEV;
    b.querySelector(".v-set-title").textContent = title;
    b.querySelector(".v-set-sub").textContent = sub || "";
    b.addEventListener("click", onClick);
    return b;
  }
  function group(title, ...children){
    const g = document.createElement("section"); g.className = "v-group";
    if(title){ const h = document.createElement("h3"); h.className = "v-group-title"; h.textContent = title; g.append(h); }
    const box = document.createElement("div"); box.className = "v-group-box"; box.append(...children); g.append(box);
    return g;
  }
  function timeAgo(iso){
    const d = iso ? new Date(iso) : null; if(!d || isNaN(d)) return "";
    const days = Math.floor((Date.now() - d.getTime()) / 86400000);
    return days <= 0 ? "วันนี้" : days + " วันที่แล้ว";
  }
  function fileBackupIso(){ try{ return localStorage.getItem(typeof BACKUP_KEY !== "undefined" ? BACKUP_KEY : "") || ""; }catch(e){ return ""; } }
  function unreadCount(){ try{ return loadVaultetNotifications().filter(n => !n.read).length; }catch(e){ return 0; } }

  function buildSettings(){
    const more = document.getElementById("ux-more");
    if(!more || more.querySelector(".v-group")) return true;
    const exportBtn = document.getElementById("exportBtn"), importBtn = document.getElementById("importBtn"), settingsBtn = document.getElementById("settingsBtn");
    if(!exportBtn || !importBtn || !settingsBtn) return false;

    // ซ่อนของเดิมที่ย้ายมาเป็นแถวใหม่ (ยังอยู่ใน DOM เพราะโค้ดเดิมอ้างด้วย id)
    more.querySelectorAll(".backup-row").forEach(el => el.hidden = true);
    const oldCard = settingsBtn.closest(".ux-section-card"); if(oldCard) oldCard.hidden = true;
    const lockCard = document.getElementById("lockSettingsBtn")?.closest(".ux-section-card");

    const backupNow = rowBtn("vSetBackupNow", "สำรองขึ้น Google Drive ตอนนี้", "", async () => {
      const hasFile = !!localStorage.getItem(typeof GDRIVE_FILE_ID_KEY !== "undefined" ? GDRIVE_FILE_ID_KEY : "");
      if(!hasFile){ openSettingsSheet("drive"); return; }
      const b = document.getElementById("vSetBackupNow");
      if(b.classList.contains("is-busy")) return;
      b.classList.add("is-busy");
      try{
        if(typeof runGDriveSync === "function") await runGDriveSync(false);
        else document.getElementById("gdriveSyncNowBtn")?.click();
      }catch(e){}
      finally{ b.classList.remove("is-busy"); refreshSettings(); }
    }, "up");
    backupNow.classList.add("v-set-primary");
    const exp = rowBtn("vSetExport", "สำรองเป็นไฟล์", "", () => { exportBtn.click(); setTimeout(refreshSettings, 600); }, "fileDown");
    const imp = rowBtn("vSetImport", "กู้คืนจากไฟล์", "เลือกไฟล์สำรองที่เคยบันทึกไว้", () => importBtn.click(), "fileUp");
    const drive = rowBtn("vSetDrive", "Google Drive", "", () => openSettingsSheet("drive"), "cloud");
    const notif = rowBtn("vSetNotif", "การแจ้งเตือน", "ประวัติและเลือกว่าจะให้เตือนเรื่องอะไร", () => { if(typeof openVaultetNotificationCenter === "function") openVaultetNotificationCenter(); }, "bell");
    const aikey = rowBtn("vSetAiKey", "Gemini API Key", "", () => openSettingsSheet("aikey"), "key");
    // ค่า AI วันนี้/เดือนนี้ แสดงบนหน้านี้เลย ไม่ต้องกดเข้าไปดู (เฉพาะดูอย่างเดียว)
    const costBox = document.createElement("div"); costBox.id = "vSetAiCost"; costBox.className = "v-set-cost"; costBox.hidden = true;
    const orRow = rowBtn("vSetOR", "OpenRouter · AI หลายค่าย", "", () => openSettingsSheet("or"), "pulse");
    const stock = rowBtn("vSetStock", "ราคาหุ้น (Twelve Data)", "", () => openSettingsSheet("stock"), "chart");
    const storageRow = rowBtn("vSetStorage", "พื้นที่จัดเก็บข้อมูล", "", () => window.vaultetStorage && window.vaultetStorage.openCleanup(), "storage");
    const storageBar = document.createElement("div"); storageBar.id = "vSetStorageBar"; storageBar.className = "v-set-sbar";

    // แสดงเศษสตางค์: ย้ายสวิตช์เดิมมาไว้หน้านี้ (id เดิม ตัวจัดการเดิมยังทำงาน) แล้วลบการ์ดเก่าที่ว่างแล้วออก
    const dec = document.getElementById("showDecimalsToggle");
    let decRow = null;
    if(dec){
      const decCard = dec.closest(".settings-card");
      decRow = document.createElement("label"); decRow.className = "v-set-row v-set-switch";
      decRow.innerHTML = sic("cents") + '<span class="v-set-main"><span class="v-set-title">แสดงเศษสตางค์</span><span class="v-set-sub">โชว์ทศนิยมในตัวเลขเงินทุกที่</span></span>';
      dec.removeAttribute("style"); dec.classList.add("v-switch"); dec.setAttribute("role", "switch"); decRow.append(dec);
      decCard?.remove();
    }

    let lockRow = null;
    if(lockCard){
      lockCard.hidden = true;
      lockRow = rowBtn("vSetLock", "ล็อกแอปด้วย PIN", "", () => document.getElementById("lockSettingsBtn")?.click(), "lock");
    }
    const groups = [
      group("AI", costBox, aikey, orRow),
      group("สำรองข้อมูล", backupNow, exp, imp, drive),
      group("การแจ้งเตือน", notif),
      lockCard ? group("ความปลอดภัย", lockRow, lockCard) : null,
      group("การแสดงผลและข้อมูล", ...[decRow, stock, storageRow, storageBar].filter(Boolean))
    ].filter(Boolean);
    const anchor = more.querySelector(".v-version");
    groups.forEach(g => anchor ? more.insertBefore(g, anchor) : more.append(g));
    refreshSettings();
    return true;
  }
  function renderAiCost(){
    const box = document.getElementById("vSetAiCost"), R = window.vaultetOR;
    if(!box) return;
    if(!R || !R.hasKey()){ box.hidden = true; return; }
    const u = R.usageCache(), cap = R.caps(), fx = R.fxRate();
    const usd = n => "$" + (Number(n) || 0).toFixed(2);
    const pill = (v, c) => '<b class="v-or-pill' + (c > 0 && v >= c ? " is-over" : "") + '">' + usd(v) + (c > 0 ? " / " + usd(c) : "") + "</b>";
    box.hidden = false;
    if(!u || u.error){ box.innerHTML = '<div class="v-or-urow"><span>ค่า AI</span><span class="v-set-cost-note">' + (u && u.error ? "ดึงยอดไม่ได้ (เช็กคีย์)" : "กำลังดึงยอดใช้…") + "</span></div>"; return; }
    box.innerHTML = '<div class="v-or-urow"><span>ค่า AI วันนี้</span>' + pill(u.day, cap.day) + '</div>'
      + '<div class="v-or-urow"><span>ค่า AI เดือนนี้' + (fx ? '<small> ≈ ' + Math.round(u.month * fx).toLocaleString("en-US") + " บาท</small>" : "") + "</span>" + pill(u.month, cap.month) + "</div>"
      + '<div class="v-set-cost-note v-set-cost-foot">"วันนี้" นับตามเวลา UTC (รีเซ็ต 07:00 น.)</div>';
  }
  function renderStorageMeter(){
    const row = document.getElementById("vSetStorage");
    const bar = document.getElementById("vSetStorageBar");
    if(!row || !bar) return;
    const api = window.vaultetStorage;
    if(!api || typeof api.stats !== "function"){ bar.hidden = true; return; }
    const st = api.stats(), f = api.fmtSize;
    const pctLbl = st.totalBytes === 0 ? "0%" : (st.pct < 1 ? "<1%" : Math.round(st.pct) + "%");
    const sub = row.querySelector(".v-set-sub");
    if(sub) sub.innerHTML = '<span style="white-space:nowrap">ข้อมูลเงิน ' + f(st.financeBytes) + '</span> · <span style="white-space:nowrap">แชท AI ' + f(st.chatBytes) + " (" + st.chatCount + " ห้อง)</span>";
    const side = row.querySelector(".v-set-side");
    if(side) side.innerHTML = '<span class="v-set-pill' + (st.pct >= 80 ? " is-over" : st.pct >= 65 ? " is-warn" : "") + '">' + pctLbl + "</span>";
    const lim = st.limitBytes || (5 * 1024 * 1024);
    const seg = b => b > 0 ? Math.max(1.5, (b / lim) * 100) : 0;
    let wFin = seg(st.financeBytes), wChat = seg(st.chatBytes), wOth = seg(st.otherBytes);
    const sum = wFin + wChat + wOth;
    if(sum > 100){ const k = 100 / sum; wFin *= k; wChat *= k; wOth *= k; }
    bar.hidden = false;
    const hint = (st.chatCount > 1 || st.chatMsgCount > 0) ? '<span class="v-sbar-hint">แตะด้านบนเพื่อล้างแชทเก่า</span>' : "";
    bar.innerHTML =
      '<div class="v-sbar-top"><span>ใช้ไปแล้ว <b>' + f(st.totalBytes) + '</b></span><span class="v-sbar-cap">จาก ~5 MB</span></div>'
      + '<div class="v-sbar-track" aria-hidden="true">'
      + (wFin ? '<i class="v-sbar-fin" style="width:' + wFin.toFixed(2) + '%"></i>' : "")
      + (wChat ? '<i class="v-sbar-chat" style="width:' + wChat.toFixed(2) + '%"></i>' : "")
      + (wOth ? '<i class="v-sbar-oth" style="width:' + wOth.toFixed(2) + '%"></i>' : "")
      + '</div>'
      + '<div class="v-sbar-leg">'
      + '<span class="v-sbar-item"><i class="v-sbar-dot is-fin"></i>ข้อมูลเงิน</span>'
      + '<span class="v-sbar-item"><i class="v-sbar-dot is-chat"></i>แชท AI</span>'
      + '<span class="v-sbar-item"><i class="v-sbar-dot is-oth"></i>อื่นๆ</span>'
      + hint
      + '</div>';
  }
  document.addEventListener("vaultet-or-usage", renderAiCost);
  document.addEventListener("vaultet-storage-changed", renderStorageMeter);
  document.addEventListener("vaultet-gdrive-status", refreshSettings);
  new MutationObserver(() => { if(document.body.classList.contains("ux-more-active")){ renderAiCost(); renderStorageMeter(); if(window.vaultetOR && window.vaultetOR.hasKey()) window.vaultetOR.refreshUsage(false); } }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  function refreshSettings(){
    const set = (id, text, side) => { const el = document.getElementById(id); if(!el) return; const s = el.querySelector(".v-set-sub"); if(s && text != null) s.textContent = text; const sd = el.querySelector(".v-set-side"); if(sd && side != null) sd.innerHTML = side; };
    const n = unreadCount();
    set("vSetNotif", null, n ? '<span class="v-set-badge">' + n + '</span>' : "");
    const f = timeAgo(fileBackupIso());
    const hasDrive = !!localStorage.getItem(typeof GDRIVE_FILE_ID_KEY !== "undefined" ? GDRIVE_FILE_ID_KEY : "");
    const driveDirty = typeof window.vaultetIsDriveDirty === "function" && window.vaultetIsDriveDirty();
    set("vSetBackupNow", hasDrive ? "ล่าสุด: " + (document.getElementById("gdriveLastSyncStatus")?.textContent || "ยังไม่เคย") : "ยังไม่ได้เชื่อม Drive — แตะเพื่อตั้งค่า", driveDirty ? '<span class="v-set-pill">ค้างสำรอง</span>' : "");
    set("vSetExport", f ? "สำรองเป็นไฟล์ล่าสุด: " + f : "ยังไม่เคยสำรองเป็นไฟล์");
    const conn = document.getElementById("gdriveConnStatus")?.textContent || "ยังไม่ได้เชื่อมต่อ";
    const last = document.getElementById("gdriveLastSyncStatus")?.textContent || "";
    set("vSetDrive", last && !/ยังไม่เคย/.test(last) ? conn + " · สำรองขึ้น Drive ล่าสุด " + last : conn);
    set("vSetStock", document.getElementById("pfKeyStatus2")?.textContent || "");
    renderStorageMeter();
    renderAiCost();
    set("vSetAiKey", typeof aiGeminiSummary === "function" ? aiGeminiSummary() : (document.getElementById("apiKeyStatus")?.textContent || ""));
    set("vSetOR", typeof aiORSummary === "function" ? aiORSummary() : "");
    let lk = null; try{ lk = JSON.parse(localStorage.getItem("vlock_v1") || "null"); }catch(e){}
    set("vSetLock", lk && lk.on ? "เปิดอยู่ · ถามรหัส 6 หลักทุกครั้งที่เปิดแอป" : (lk ? "ปิดอยู่ · แตะเพื่อเปิดหรือเปลี่ยนรหัส" : "ยังไม่ได้ตั้ง · แตะเพื่อตั้งรหัส 6 หลัก"), lk && lk.on ? '<span class="v-set-pill">เปิดอยู่</span>' : "");
    // วงกลมโปรไฟล์: ตัวอักษรแรกของชื่อเล่น (เหมือนแถบบนหน้าหลัก)
    let nm = ""; try{ const pf = JSON.parse(localStorage.getItem("vaultet_user_profile_v1") || "{}") || {}; nm = String(pf.nickname || pf.firstName || "").trim(); }catch(e){}
    const av = document.querySelector("#ux-more .ux-user-context-avatar");
    const photo = window.vaultetProfilePhoto && window.vaultetProfilePhoto.get();
    if(av && photo){
      av.classList.remove("has-letter"); av.classList.add("has-photo");
      if(!av.querySelector("img")) av.innerHTML = '<img alt="">';
      if(av.firstChild.src !== photo) av.firstChild.src = photo;
    }else if(av){
      av.classList.remove("has-photo");
      if(nm){ av.textContent = Array.from(nm)[0].toUpperCase(); av.classList.add("has-letter"); }
      else if(av.querySelector("img")){ av.classList.remove("has-letter"); av.innerHTML = '<svg class="v-ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>'; }
    }
  }
  document.addEventListener("vaultet-avatar-changed", refreshSettings);
  // กล่องข้อความปิด (เช่น ตั้ง/ปิดล็อกเสร็จ) ขณะอยู่หน้าตั้งค่า → อัปเดตสถานะแถวทันที
  new MutationObserver(ms => {
    if(!document.body.classList.contains("ux-more-active")) return;
    if(ms.some(m => [...m.removedNodes].some(n => n.classList && n.classList.contains("v-dlg-back")))) refreshSettings();
  }).observe(document.body, { childList: true });
  // หน้าตั้งค่าสร้างหลังโค้ดเดิมโหลดครบ (บางส่วนถูกสร้างด้วย timer) — ลองใหม่สั้นๆ จนกว่าจะพร้อม
  let tries = 0;
  (function wait(){ if(buildSettings() || ++tries > 20) return; setTimeout(wait, 150); })();
  // เข้า "ตั้งค่า" ได้จากแถวโปรไฟล์ล่างสุดของเมนู AI และปุ่มฟันเฟืองในหน้าเกม (รูปโปรไฟล์หน้าหลักเปิดหน้าเกม)
  window.vaultetOpenSettings = () => { buildSettings(); refreshSettings(); if(window.vaultetGo) window.vaultetGo("more"); };


  // ---------- เมนูหน้า AI (จุดสามจุดมุมขวาบน) — หน้าตาแบบเมนูข้างของ Claude/Gemini ----------
  const I = {
    mem: '<path d="M12 3.5a6 6 0 0 0-4 10.5v2.2a1.3 1.3 0 0 0 1.3 1.3h5.4a1.3 1.3 0 0 0 1.3-1.3V14a6 6 0 0 0-4-10.5z"/><path d="M9.5 20.5h5"/>',
    tune: '<path d="M4 7.5h9M17.5 7.5H20M4 16.5h2.5M11 16.5h9"/><circle cx="15.2" cy="7.5" r="2.2"/><circle cx="8.8" cy="16.5" r="2.2"/>',
    user: '<circle cx="12" cy="8" r="3.8"/><path d="M4.8 19.5c1.5-3.6 4.1-5.3 7.2-5.3s5.7 1.7 7.2 5.3"/>',
    chart: '<rect x="4" y="12.5" width="3.8" height="7.5" rx="1.2"/><rect x="10.1" y="5" width="3.8" height="15" rx="1.2"/><rect x="16.2" y="9" width="3.8" height="11" rx="1.2"/>',
    trash: '<path d="M4.5 7h15M9.5 7V5a1.2 1.2 0 0 1 1.2-1.2h2.6A1.2 1.2 0 0 1 14.5 5v2M10 11v6M14 11v6M6.5 7l.9 12a1.8 1.8 0 0 0 1.8 1.6h5.6a1.8 1.8 0 0 0 1.8-1.6l.9-12"/>',
    dots: '<circle cx="12" cy="5" r="1.300"/><circle cx="12" cy="12" r="1.300"/><circle cx="12" cy="19" r="1.300"/>',
    newchat: '<path d="M12 4.5H7.2a2.7 2.7 0 0 0-2.7 2.7v9.6a2.7 2.7 0 0 0 2.7 2.7h9.6a2.7 2.7 0 0 0 2.7-2.7V12"/><path d="M17.2 4.2a1.85 1.85 0 0 1 2.6 2.6L12.6 14l-3.4.9.9-3.4 7.1-7.3z"/>',
    menu: '<path d="M4.5 8.5h15M9.5 15.5h10"/>',
    edit: '<path d="M4.5 19.5h3.8L18.8 9a1.8 1.8 0 0 0 0-2.6l-1.2-1.2a1.8 1.8 0 0 0-2.6 0L4.5 15.7z"/><path d="M13.5 6.8l3.7 3.7"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>',
    x: '<path d="M18 6L6 18M6 6l12 12"/>',
    chat: '<path d="M5 6h14a1 1 0 011 1v9a1 1 0 01-1 1h-7l-4 3v-3H5a1 1 0 01-1-1V7a1 1 0 011-1z"/>'
  };
  const svg = p => '<svg class="v-ic" viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>';
  function profileName(){
    try{ const p = JSON.parse(localStorage.getItem("vaultet_user_profile_v1") || "{}") || {}; return p.nickname || [p.firstName, p.lastName].filter(Boolean).join(" ") || ""; }catch(e){ return ""; }
  }
  const chatsData = () => { try{ return typeof loadAllChats === "function" ? loadAllChats() : { chats: [], activeId: null }; }catch(e){ return { chats: [], activeId: null }; } };
  function buildAiMenu(){
    const host = document.getElementById("uxChatTopActions");
    if(!host || document.getElementById("uxChatMenuBtn")) return !!host;
    const newBtn = document.createElement("button");
    newBtn.type = "button"; newBtn.id = "uxChatNewBtn"; newBtn.className = "v-top-btn"; newBtn.setAttribute("aria-label", "แชทใหม่"); newBtn.innerHTML = svg(I.newchat);
    const menuBtn = document.createElement("button");
    menuBtn.type = "button"; menuBtn.id = "uxChatMenuBtn"; menuBtn.className = "v-top-btn"; menuBtn.setAttribute("aria-label", "เมนู AI"); menuBtn.innerHTML = svg(I.menu);
    host.append(newBtn, menuBtn);

    const back = document.createElement("div"); back.className = "v-aimenu-back"; back.id = "aiMenuBack";
    const panel = document.createElement("aside"); panel.className = "v-aimenu"; panel.id = "aiMenu"; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "เมนู AI");
    const head = document.createElement("div"); head.className = "v-aimenu-head";
    head.innerHTML = '<span class="v-aimenu-title">ที่ปรึกษา AI</span><button type="button" class="v-aimenu-search-btn" id="aiMenuSearchBtn" aria-label="ค้นหาแชท">' + svg(I.search) + '</button>';
    const searchWrap = document.createElement("div"); searchWrap.className = "v-aimenu-search"; searchWrap.hidden = true;
    searchWrap.innerHTML = svg(I.search) + '<input type="search" id="aiMenuSearch" placeholder="ค้นหาแชท" autocomplete="off" enterkeyhint="search">';
    const list = document.createElement("div"); list.className = "v-aimenu-list";
    const hist = document.createElement("div"); hist.className = "v-aimenu-hist"; hist.id = "aiMenuHist";
    const histLabel = document.createElement("div"); histLabel.className = "v-aimenu-label"; histLabel.textContent = "ประวัติแชท";
    const prof = document.createElement("button"); prof.type = "button"; prof.className = "v-aimenu-profile"; prof.id = "aiMenuProfile";
    prof.innerHTML = '<span class="v-aimenu-avatar"></span><span class="v-aimenu-pinfo"><span class="v-aimenu-name"></span><span class="v-aimenu-sub">ตั้งค่า</span></span>';

    let closeTimer = 0;
    const close = () => { panel.classList.remove("is-open"); back.classList.remove("is-open"); document.body.classList.remove("v-aimenu-open"); };
    const chatActive = () => document.body.classList.contains("ux-chat-active");
    const isOpenEl = el => el.classList.contains("open") || el.classList.contains("is-open");
    // เปิดหน้าย่อยจากเมนูแล้วปิดออก → กลับมาที่เมนูเดิม (ไม่ใช่หลุดไปหน้าแชทเลย)
    function armReturn(){
      document.body.dataset.vAimenuReturn = "1";
      const els = ["vaultetProfileOverlay", "settingsOverlay", "weeklyAuditOverlay", "aiAdvisorSettingsPanel"].map(id => document.getElementById(id)).filter(Boolean);
      let armed = null; const t0 = Date.now();
      const iv = setInterval(() => {
        if(!armed){ armed = els.find(isOpenEl) || null; if(!armed && Date.now() - t0 > 1500){ clearInterval(iv); delete document.body.dataset.vAimenuReturn; } return; }
        if(!isOpenEl(armed)){ clearInterval(iv); setTimeout(() => { delete document.body.dataset.vAimenuReturn; if(chatActive()) open(); }, 140); }
      }, 120);
    }
    const after = (fn, ret) => { close(); setTimeout(() => { fn(); if(ret) armReturn(); }, 230); };   // รอเมนูเลื่อนออกก่อนค่อยเปิดอย่างอื่น ไม่ให้กระตุก
    let fromMenu = false;
    // เมนูย่อยของแชท (กดค้างที่แถว): เปลี่ยนชื่อ / ลบ
    function chatPop(row, c, title, refresh){
      document.querySelectorAll(".v-aimenu-pop-back").forEach(x => x.remove());
      const back = document.createElement("div"); back.className = "v-aimenu-pop-back";
      const pop = document.createElement("div"); pop.className = "v-aimenu-pop"; pop.setAttribute("role", "menu");
      const closePop = () => back.remove();
      const mk = (icon, label, fn, danger) => {
        const x = document.createElement("button"); x.type = "button"; x.className = "v-aimenu-pop-row" + (danger ? " is-danger" : ""); x.setAttribute("role", "menuitem");
        x.innerHTML = svg(icon) + "<span></span>"; x.querySelector("span").textContent = label;
        x.addEventListener("click", () => { closePop(); fn(); });
        return x;
      };
      pop.append(
        mk(I.edit, "เปลี่ยนชื่อ", async () => {
          const v = await vaultetPrompt("ชื่อแชท", title, { title: "เปลี่ยนชื่อแชท", required: true, okText: "บันทึก" });
          if(v == null) return; const t = String(v).trim(); if(!t) return;
          const d = chatsData(), ch = (d.chats || []).find(z => z.id === c.id); if(!ch) return;
          ch.title = t.slice(0, 80); if(typeof saveAllChats === "function") saveAllChats(d); refresh();
        }),
        mk(I.trash, "ลบ", async () => {
          if(!(await vaultetAsk("ลบ", "ลบแชทนี้ทั้งหมดใช่ไหม? กู้คืนไม่ได้", true))) return;
          if(typeof deleteChat === "function") deleteChat(c.id);
          if(typeof renderAiChatBubbles === "function") renderAiChatBubbles();
          refresh();
        }, true)
      );
      back.append(pop); document.body.append(back);
      back.addEventListener("click", closePop);
      back.addEventListener("contextmenu", e => e.preventDefault());
      try{ const sel = window.getSelection && window.getSelection(); if(sel) sel.removeAllRanges(); }catch(e){}
      const r = row.getBoundingClientRect(), w = pop.offsetWidth || 220, h = pop.offsetHeight || 110;
      pop.style.left = Math.max(12, Math.min(r.left + 24, window.innerWidth - w - 12)) + "px";
      pop.style.top = Math.max(12, Math.min(r.bottom - 6, window.innerHeight - h - 12)) + "px";
      if(navigator.vibrate) try{ navigator.vibrate(12); }catch(e){}
    }
    const shortChatTime = iso => {
      if(!iso) return "";
      const d = new Date(iso); if(!isFinite(d.getTime())) return "";
      const now = new Date(), dayStart = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
      const diff = Math.round((dayStart(now) - dayStart(d)) / 86400000);
      if(diff === 0) return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
      if(diff === 1) return "เมื่อวาน";
      const mo = (typeof THAI_MONTHS_SHORT !== "undefined" && THAI_MONTHS_SHORT[d.getMonth()]) || (d.getMonth() + 1) + "";
      return d.getFullYear() === now.getFullYear() ? d.getDate() + " " + mo : d.getDate() + " " + mo + " " + String(d.getFullYear() + 543).slice(-2);
    };
    const renderHist = () => {
      const q = (document.getElementById("aiMenuSearch").value || "").trim().toLowerCase();
      const data = chatsData();
      const rows = [...(data.chats || [])].sort((x, y) => (y.updatedAt || "").localeCompare(x.updatedAt || ""))
        .map(c => ({ c, title: c.title || (typeof chatTitleFrom === "function" ? chatTitleFrom(c.messages) : "") || "แชทใหม่" }))
        .filter(r => !q || r.title.toLowerCase().includes(q) || (r.c.messages || []).some(m => String(m.text || "").toLowerCase().includes(q)));
      hist.innerHTML = "";
      if(!rows.length){ const e = document.createElement("div"); e.className = "v-aimenu-empty"; e.textContent = q ? "ไม่พบแชทที่ค้นหา" : "ยังไม่มีแชท"; hist.append(e); return; }
      rows.forEach(({ c, title }) => {
        const b = document.createElement("div"); b.className = "v-aimenu-chat" + (c.id === data.activeId ? " is-active" : "");
        const tm = shortChatTime(c.updatedAt);
        b.innerHTML = '<button type="button" class="v-aimenu-chat-main"><span class="v-aimenu-chat-t"></span>' + (tm ? '<span class="v-aimenu-chat-m"></span>' : "") + '</button>';
        b.querySelector(".v-aimenu-chat-t").textContent = title;
        if(tm) b.querySelector(".v-aimenu-chat-m").textContent = tm;
        const main = b.querySelector(".v-aimenu-chat-main");
        let held = false;
        main.addEventListener("click", () => {
          if(held){ held = false; return; }   // กดค้างเพิ่งเปิดเมนูย่อย → ไม่นับเป็นการแตะเปิดแชท
          after(() => {
            if(typeof switchToChat === "function") switchToChat(c.id);
            if(typeof renderAiChatBubbles === "function") renderAiChatBubbles();
            if(typeof clearAiChatUnread === "function") clearAiChatUnread();
          });
        });
        // กดค้าง (หรือคลิกขวา) = เมนูย่อย เปลี่ยนชื่อ / ลบ แบบ ChatGPT
        const pop = () => { held = true; chatPop(b, c, title, renderHist); };
        let timer = 0, sx = 0, sy = 0;
        const cancel = () => { clearTimeout(timer); timer = 0; };
        main.addEventListener("pointerdown", e => { if(e.pointerType === "mouse" && e.button !== 0) return; held = false; sx = e.clientX; sy = e.clientY; cancel(); timer = setTimeout(pop, 450); });
        main.addEventListener("pointermove", e => { if(timer && Math.hypot(e.clientX - sx, e.clientY - sy) > 8) cancel(); });
        ["pointerup", "pointercancel", "pointerleave"].forEach(ev => main.addEventListener(ev, cancel));
        main.addEventListener("contextmenu", e => { e.preventDefault(); cancel(); if(!document.querySelector(".v-aimenu-pop")) pop(); });
        hist.append(b);
      });
    };
    const open = () => {
      const n = profileName();
      prof.querySelector(".v-aimenu-name").textContent = n || "โปรไฟล์ของคุณ";
      const av = prof.querySelector(".v-aimenu-avatar");
      const photo = window.vaultetProfilePhoto && window.vaultetProfilePhoto.get();
      av.classList.toggle("has-photo", !!photo);
      if(photo){ av.innerHTML = '<img alt="">'; av.firstChild.src = photo; }
      else{
        av.textContent = n ? Array.from(n)[0].toUpperCase() : "";
        if(!n) av.innerHTML = svg(I.user);
      }
      searchWrap.hidden = true; document.getElementById("aiMenuSearch").value = "";
      renderHist();
      back.classList.add("is-open"); panel.classList.add("is-open"); document.body.classList.add("v-aimenu-open");
    };
    const item = (icon, label, fn, danger, ret) => {
      const b = document.createElement("button"); b.type = "button"; b.className = "v-aimenu-row" + (danger ? " is-danger" : "");
      b.innerHTML = '<span class="v-aimenu-ic" aria-hidden="true">' + svg(icon) + "</span><span></span>"; b.querySelector("span:last-child").textContent = label;
      b.addEventListener("click", () => after(fn, ret));
      return b;
    };
    const click = id => () => document.getElementById(id)?.click();
    list.append(
      item(I.user, "ข้อมูลของฉันที่ AI ใช้", () => window.vaultetOpenProfile && window.vaultetOpenProfile(), false, true),
      item(I.mem, "Memory ที่ AI จำได้", () => openSettingsSheet("memory"), false, true),
      item(I.tune, "นิสัยและคำสั่งของ AI", () => { const p = document.getElementById("aiAdvisorSettingsPanel"); if(!p || !p.classList.contains("is-open")) click("aiAdvisorSettingsBtn")(); }, false, true),
      item(I.chart, "รายงานรายสัปดาห์", () => { if(typeof openWeeklyAuditModal === "function") openWeeklyAuditModal(); }, false, true),
      item(I.trash, "ล้างข้อความในแชทนี้", async () => { if(await vaultetAsk("ล้าง", "ล้างข้อความทั้งหมดในแชทนี้ใช่ไหม?", true)) click("clearAiChatBtn")(); }, true)
    );
    panel.append(head, searchWrap, list, histLabel, hist, prof);
    document.body.append(back, panel);
    back.addEventListener("click", close);
    document.addEventListener("keydown", e => { if(e.key === "Escape" && panel.classList.contains("is-open")) close(); });
    menuBtn.addEventListener("click", open);
    newBtn.addEventListener("click", () => document.getElementById("newAiChatBtn")?.click());
    prof.addEventListener("click", () => { fromMenu = true; document.body.dataset.vAimenuReturn = "1"; after(() => window.vaultetOpenSettings && window.vaultetOpenSettings()); });
    // กดย้อนกลับจากหน้าตั้งค่า (ที่เปิดมาจากเมนู AI) → กลับมาที่เมนู
    document.getElementById("uxBackBtn")?.addEventListener("click", () => { if(!fromMenu) return; fromMenu = false; delete document.body.dataset.vAimenuReturn; setTimeout(() => { if(chatActive()) open(); }, 280); });
    document.querySelectorAll(".ux-bottom-item, #uxAddBtn").forEach(b => b.addEventListener("click", () => { fromMenu = false; delete document.body.dataset.vAimenuReturn; }));
    // ปุ่ม ✕ + ฉากหลังของแผง "ปรับแต่ง AI"
    const adv = document.getElementById("aiAdvisorSettingsPanel");
    if(adv){
      const advBack = document.createElement("div"); advBack.className = "v-sheet-back"; advBack.id = "aiAdvBack"; document.body.append(advBack);
      const advClose = () => adv.classList.remove("is-open");
      advBack.addEventListener("click", advClose);
      document.getElementById("aiAdvisorCloseBtn")?.addEventListener("click", advClose);
      const sync = () => advBack.classList.toggle("is-open", adv.classList.contains("is-open"));
      new MutationObserver(sync).observe(adv, { attributes: true, attributeFilter: ["class"] }); sync();
      document.addEventListener("keydown", e => { if(e.key === "Escape" && adv.classList.contains("is-open")) advClose(); });
    }
    document.getElementById("aiMenuSearchBtn").addEventListener("click", () => {
      searchWrap.hidden = !searchWrap.hidden;
      if(!searchWrap.hidden) document.getElementById("aiMenuSearch").focus(); else { document.getElementById("aiMenuSearch").value = ""; renderHist(); }
    });
    document.getElementById("aiMenuSearch").addEventListener("input", renderHist);
    return true;
  }
  let mtries = 0;
  (function waitMenu(){ if(buildAiMenu() || ++mtries > 30) return; setTimeout(waitMenu, 150); })();

  // ---------- ศูนย์แจ้งเตือน: ลิสต์เป็นหลัก ตั้งค่าอยู่ในหน้าแยก (กดเฟือง) ----------
  (function(){
    const sheet = document.querySelector("#notificationOverlay .notification-sheet");
    const panel = document.getElementById("notificationSettingsPanel");
    const title = document.getElementById("notificationModalTitle");
    const gear = document.getElementById("notificationSettingsGear");
    if(!sheet || !panel || !gear || !title) return;
    const sync = () => {
      const on = !panel.hidden;
      sheet.classList.toggle("is-settings", on);
      title.textContent = on ? "ตั้งค่าการแจ้งเตือน" : "การแจ้งเตือน";
      gear.setAttribute("aria-label", on ? "กลับไปรายการแจ้งเตือน" : "ตั้งค่าการแจ้งเตือน");
    };
    new MutationObserver(sync).observe(panel, { attributes: true, attributeFilter: ["hidden"] });
    gear.addEventListener("click", () => { if(typeof toggleNotificationSettings === "function") toggleNotificationSettings(); });
    // เปิดศูนย์แจ้งเตือนครั้งใหม่ → เริ่มที่รายการเสมอ
    new MutationObserver(() => { if(!document.getElementById("notificationOverlay").classList.contains("open") && !panel.hidden){ panel.hidden = true; } }).observe(document.getElementById("notificationOverlay"), { attributes: true, attributeFilter: ["class"] });
    sync();
  })();

  // จุดแดงที่แท็บ AI เมื่อมีคำตอบใหม่ที่ยังไม่ได้อ่าน (เดิมอยู่ที่ปุ่มประกายลอย ซึ่งเอาออกแล้ว)
  const fab = document.getElementById("aiFabBtn"), chatTab = document.querySelector('.ux-bottom-item[data-page="chat"]');
  if(fab && chatTab){
    const sync = () => chatTab.classList.toggle("has-unread", fab.classList.contains("has-unread"));
    sync(); new MutationObserver(sync).observe(fab, { attributes: true, attributeFilter: ["class"] });
  }

  // เลขเวอร์ชันไว้เช็กว่าเห็นรุ่นล่าสุดหรือยัง (หน้า "อื่นๆ")
  const moreView = document.getElementById("ux-more");
  if(moreView){
    const v = document.createElement("div");
    v.className = "v-version"; v.textContent = "Vaultet UI " + UI_VERSION;
    moreView.append(v);
    // เวลาเปิดแอปจริงของเครื่องนี้ (วัดจริงจากเบราว์เซอร์ ไม่ใช่ตัวเลขสมมติ)
    const showLoad = () => { try{ const n = performance.getEntriesByType("navigation")[0]; if(n && n.loadEventEnd > 0) v.textContent = "Vaultet UI " + UI_VERSION + " · เปิดแอป " + (n.loadEventEnd / 1000).toFixed(1) + " วินาที"; }catch(e){} };
    if(document.readyState === "complete") setTimeout(showLoad, 0); else window.addEventListener("load", () => setTimeout(showLoad, 0));
    // เช็กรุ่นใหม่เงียบๆ หลังเปิดแอป (ตัวแอปใช้ไฟล์ในเครื่อง จึงบอกให้โหลดรุ่นใหม่เมื่อมี)
    setTimeout(async () => {
      try{
        const t = await (await fetch("index.html?chk=" + Date.now(), { cache: "no-store" })).text();
        const m = t.match(/\?v=(ds\d+)/);
        if(m && m[1] !== UI_VERSION && typeof vaultetSnack === "function") vaultetSnack("มีรุ่นใหม่ " + m[1], { action: "โหลดรุ่นใหม่", duration: 12000, onAction: () => location.reload() });
      }catch(e){}
    }, 6000);
  }
})();
