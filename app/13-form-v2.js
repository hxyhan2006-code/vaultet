// Vaultet — app/13-form-v2.js : หน้าเพิ่ม/แก้รายการโฉมใหม่ (รอบ 2, ds50)
// แป้นตัวเลขของแอปเอง, แท็บประเภทแบบสไลด์, ไอคอนหมวด, ปุ่มเลือกบัญชี/วันที่ (แผ่นจากล่าง),
// ปุ่มบันทึกบอกยอด, แจ้ง "บันทึกแล้ว" พร้อมปุ่มย้อน
// ค่าจริงยังอยู่ในช่องเดิม (#amount #date #entryAccount #fromAccount #toAccount) โค้ดเดิมจึงทำงานเหมือนเดิม
(function(){
  const overlay = document.getElementById("overlay");
  const sheet = overlay && overlay.querySelector(".v-sheet");
  const amount = document.getElementById("amount");
  const submit = document.getElementById("submitBtn");
  if(!sheet || !amount || !submit) return;
  const touch = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
  const CHEV = '<svg class="v-fbtn-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

  // ---------- จำนวนเงิน: ช่องข้อความ (รับ "12." ระหว่างพิมพ์ได้) ไม่เด้งคีย์บอร์ดมือถือ ----------
  amount.type = "text";
  amount.setAttribute("inputmode", touch ? "none" : "decimal");
  if(touch) amount.readOnly = true;
  amount.setAttribute("autocomplete", "off");
  // พิมพ์จากคีย์บอร์ดคอม: เก็บเฉพาะตัวเลขกับจุดเดียว ทศนิยมไม่เกิน 2 ตำแหน่ง
  const clean = s => {
    s = String(s || "").replace(/[^\d.]/g, "");
    const i = s.indexOf(".");
    if(i >= 0) s = s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, "").slice(0, 2);
    const [a, b] = s.split(".");
    let int = (a || "").replace(/^0+(?=\d)/, "").slice(0, 9);
    if(b !== undefined && int === "") int = "0";
    return b !== undefined ? int + "." + b : int;
  };
  overlay.addEventListener("input", e => {
    if(e.target !== amount) return;
    const c = clean(amount.value);
    if(c !== amount.value) amount.value = c;
  }, true);

  // ---------- แป้นตัวเลข ----------
  const foot = sheet.querySelector(".v-sheet-foot");
  const pad = document.createElement("div");
  pad.className = "v-keypad"; pad.id = "vKeypad"; pad.setAttribute("role", "group"); pad.setAttribute("aria-label", "แป้นตัวเลข");
  const KEYS = ["1","2","3","4","5","6","7","8","9",".","0","del"];
  pad.innerHTML = KEYS.map(k => k === "del"
    ? '<button type="button" class="v-key v-key-del" data-k="del" aria-label="ลบตัวเลข"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h11v14H9l-6-7z"/><path d="M12 9l6 6M18 9l-6 6"/></svg></button>'
    : '<button type="button" class="v-key" data-k="' + k + '">' + k + "</button>").join("");
  foot.insertBefore(pad, foot.firstChild);
  function press(k){
    let s = amount.value || "";
    if(k === "del") s = s.slice(0, -1);
    else if(k === ".") s = s.includes(".") ? s : (s || "0") + ".";
    else s = s + k;
    amount.value = clean(s);
    amount.dispatchEvent(new Event("input", { bubbles: true }));
  }
  pad.addEventListener("click", e => { const b = e.target.closest(".v-key"); if(b) press(b.dataset.k); });
  // กดค้างปุ่มลบ = ล้างทั้งหมด
  let holdT = 0;
  const del = pad.querySelector(".v-key-del");
  del.addEventListener("pointerdown", () => { holdT = setTimeout(() => { amount.value = ""; amount.dispatchEvent(new Event("input", { bubbles: true })); holdT = -1; }, 550); });
  ["pointerup", "pointerleave", "pointercancel"].forEach(ev => del.addEventListener(ev, () => { if(holdT > 0) clearTimeout(holdT); }));
  del.addEventListener("click", e => { if(holdT === -1){ e.stopPropagation(); holdT = 0; } }, true);
  // พิมพ์โน้ต (คีย์บอร์ดมือถือขึ้น) → ซ่อนแป้นชั่วคราว
  sheet.addEventListener("focusin", e => { if(e.target.matches("input, textarea") && e.target !== amount) sheet.classList.add("v-kp-off"); });
  sheet.addEventListener("focusout", e => { if(e.target.matches("input, textarea") && e.target !== amount) sheet.classList.remove("v-kp-off"); });

  // ---------- ปุ่มบันทึกบอกยอด ----------
  function syncSave(){
    const v = parseFloat(amount.value);
    submit.textContent = v > 0 ? "บันทึก ฿" + fmt(v) : "ใส่จำนวนเงิน";
  }
  amount.addEventListener("input", syncSave);

  // ---------- แท็บประเภท: แถบสีเลื่อนตาม ----------
  const toggle = document.getElementById("typeToggle");
  const ind = document.createElement("span"); ind.className = "v-seg-ind"; ind.setAttribute("aria-hidden", "true");
  if(toggle) toggle.insertBefore(ind, toggle.firstChild);
  function syncType(){
    if(!toggle) return;
    const on = toggle.querySelector(".type-btn[class*='active-']");
    toggle.querySelectorAll(".type-btn").forEach(b => b.setAttribute("aria-pressed", b === on ? "true" : "false"));
    if(!on || !on.offsetWidth){ ind.style.opacity = "0"; return; }
    ind.style.opacity = "1";
    ind.style.transform = "translateX(" + on.offsetLeft + "px)";
    ind.style.width = on.offsetWidth + "px";
    ind.style.background = "var(--v-t-" + on.dataset.type + ")";
  }
  window.addEventListener("resize", syncType);

  // ---------- ปุ่มแทนช่องเลือกบัญชี / วันที่ ----------
  function fieldBtn(id, label){
    const b = document.createElement("button");
    b.type = "button"; b.className = "v-fbtn"; b.id = id;
    b.innerHTML = '<small class="v-fbtn-k"></small><span class="v-fbtn-v"><span class="v-fbtn-t"></span>' + CHEV + "</span>";
    b.querySelector(".v-fbtn-k").textContent = label;
    return b;
  }
  function accLabel(sel){ return sel.selectedOptions[0]?.textContent || "เลือกบัญชี"; }
  function accOptions(sel){
    return [...sel.options].map(o => {
      let sub = "";
      try{ if(typeof computeAccountBalance === "function" && accounts.some(a => a.id === o.value)) sub = "คงเหลือ ฿" + fmt(computeAccountBalance(o.value)); }catch(e){}
      return { value: o.value, label: o.textContent, sub };
    });
  }
  const enhanced = [];
  function enhanceSelect(sel, id, label, title){
    if(!sel) return;
    const b = fieldBtn(id, label);
    sel.classList.add("v-native-hidden"); sel.tabIndex = -1; sel.setAttribute("aria-hidden", "true");
    const lab = sel.id && sel.parentElement.querySelector('label[for="' + sel.id + '"]'); if(lab) lab.classList.add("v-native-hidden");
    sel.after(b);
    const sync = () => { b.querySelector(".v-fbtn-t").textContent = accLabel(sel); };
    b.addEventListener("click", async () => {
      const v = await vaultetPick({ title, value: sel.value, options: accOptions(sel) });
      if(v == null || v === sel.value) return;
      sel.value = v; sel.dispatchEvent(new Event("change", { bubbles: true })); sync();
    });
    sel.addEventListener("change", sync);
    enhanced.push(sync); sync();
  }
  enhanceSelect(document.getElementById("entryAccount"), "vAccBtn", "บัญชี", "เลือกบัญชี");
  // โอนเงิน: ปุ่ม "จาก" → "ไป" (ป้ายในปุ่มแทนหัวข้อเดิม)
  const tg = document.getElementById("transferFieldGroup");
  if(tg){ tg.querySelectorAll(":scope > .v-label").forEach(l => l.classList.add("v-native-hidden")); }
  enhanceSelect(document.getElementById("fromAccount"), "vFromBtn", "จากบัญชี", "โอนจากบัญชี");
  enhanceSelect(document.getElementById("toAccount"), "vToBtn", "ไปบัญชี", "โอนไปบัญชี");
  const date = document.getElementById("date");
  if(date){
    const b = fieldBtn("vDateBtn", "วันที่");
    date.classList.add("v-native-hidden"); date.tabIndex = -1; date.setAttribute("aria-hidden", "true");
    const lab = date.parentElement.querySelector('label[for="date"]'); if(lab) lab.classList.add("v-native-hidden");
    date.after(b);
    const sync = () => { b.querySelector(".v-fbtn-t").textContent = vaultetDateLabel(date.value || todayISO()); };
    b.addEventListener("click", async () => {
      const v = await vaultetPickDate({ value: date.value || todayISO() });
      if(v == null) return;
      date.value = v; date.dispatchEvent(new Event("change", { bubbles: true })); sync();
    });
    date.addEventListener("change", sync); date.addEventListener("input", sync);
    enhanced.push(sync); sync();
  }
  const syncFields = () => enhanced.forEach(f => f());
  // จัดลำดับใหม่: จำนวนเงิน → ปุ่มลัด → (โอน: จาก→ไป) → บัญชี/วันที่ → เทมเพลต → หมวด → โน้ต
  const qa = document.getElementById("quickAmountRow"), two = sheet.querySelector(".v-two");
  if(qa && two){ qa.after(two); if(tg){ two.before(tg); const arrow = tg.querySelector(".transfer-arrow"); if(arrow){ arrow.textContent = ""; arrow.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'; } } }

  // ---------- ไอคอนหมวด (ใช้ชุดเดียวกับหน้ารายการจาก app/04-compare-totals.js) ----------
  function decorateCats(){
    const fn = window.vaultetCatIcon;
    if(typeof fn !== "function") return;
    document.querySelectorAll("#catGrid .cat-chip-label").forEach(b => {
      if(b.querySelector(".v-cat-ic")) return;
      b.insertAdjacentHTML("afterbegin", '<span class="v-cat-ic" aria-hidden="true"><svg viewBox="0 0 24 24">' + fn(b.dataset.cat || "", formType) + "</svg></span>");
    });
  }

  // ---------- ผูกกับฟังก์ชันเดิม ----------
  const _rcg = renderCatGrid;
  renderCatGrid = function(){ _rcg.apply(this, arguments); decorateCats(); };
  const _sft = setFormType;
  setFormType = function(t, isInit){
    // สลับประเภทเอง (ไม่ใช่ตอนเปิดฟอร์ม) → คงบัญชีที่เลือกไว้ ไม่เด้งกลับบัญชีเริ่มต้น
    const accSel = document.getElementById("entryAccount"), keep = isInit ? null : accSel && accSel.value;
    const r = _sft.apply(this, arguments);
    if(keep && accSel && [...accSel.options].some(o => o.value === keep)) accSel.value = keep;
    syncFields(); requestAnimationFrame(syncType); return r;
  };
  const _of = openForm;
  openForm = function(entry){
    _of.apply(this, arguments);
    sheet.classList.remove("v-kp-off");
    syncFields(); syncSave(); decorateCats();
    requestAnimationFrame(syncType);
  };

  // ---------- บันทึกรายการใหม่แล้ว: แจ้งผลพร้อมปุ่ม "ย้อน" ----------
  let added = null;
  const _ce = commitEntry;
  commitEntry = function(payload){
    const res = _ce.apply(this, arguments);
    if(res && res.ok && res.entry && payload && !payload.editingId) added = res.entry;
    return res;
  };
  submit.addEventListener("click", () => { added = null; }, true);
  submit.addEventListener("click", () => {
    const en = added; added = null;
    if(!en || overlay.classList.contains("open")) return;
    if(typeof vaultetHaptic === "function") vaultetHaptic(12);
    const prog = typeof vaultetCheckQuestProgress === "function" ? vaultetCheckQuestProgress() : null;
    const suffix = prog && prog.levelUp
      ? " · อัปเป็น Lv." + prog.levelUp
      : prog && prog.newQuest
        ? " · ผ่านเควส " + prog.newQuest
        : (prog && prog.streak >= 2 ? " · ต่อเนื่อง " + prog.streak + " วัน" : "");
    const what = en.type === "transfer" ? "โอนเงิน" : (en.category || "");
    vaultetSnack("บันทึกแล้ว · " + what + " ฿" + fmt(en.amount) + suffix, {
      action: "ย้อน",
      onAction: async () => {
        if(!entries.some(e => e.id === en.id)) return;
        await deleteEntryById(en.id);
        vaultetSnack("ย้อนแล้ว ลบรายการที่เพิ่งบันทึก", { duration: 2500 });
      }
    });
  });
})();
