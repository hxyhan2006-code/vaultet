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

  // ---------- แป้นตัวเลข (ฝังในหน้า 1 แบบตู้ ATM) ----------
  const foot = sheet.querySelector(".v-sheet-foot");
  let pad = document.getElementById("vKeypad");
  if(!pad){
    pad = document.createElement("div");
    pad.className = "v-keypad"; pad.id = "vKeypad";
    pad.setAttribute("role", "group"); pad.setAttribute("aria-label", "แป้นตัวเลข");
    foot.insertBefore(pad, foot.firstChild);
  }
  const KEYS = ["1","2","3","4","5","6","7","8","9",".","0","del"];
  pad.innerHTML = KEYS.map(k => k === "del"
    ? '<button type="button" class="v-key v-key-del" data-k="del" aria-label="ลบตัวเลข"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h11v14H9l-6-7z"/><path d="M12 9l6 6M18 9l-6 6"/></svg></button>'
    : '<button type="button" class="v-key" data-k="' + k + '">' + k + "</button>").join("");
  function press(k){
    let s = amount.value || "";
    if(k === "del") s = s.slice(0, -1);
    else if(k === ".") s = s.includes(".") ? s : (s || "0") + ".";
    else s = s + k;
    amount.value = clean(s);
    amount.dispatchEvent(new Event("input", { bubbles: true }));
    if(typeof vaultetHaptic === "function") vaultetHaptic(4);
  }
  pad.addEventListener("click", e => { const b = e.target.closest(".v-key"); if(b) press(b.dataset.k); });
  // กดค้างปุ่มลบ = ล้างทั้งหมด
  let holdT = 0;
  const del = pad.querySelector(".v-key-del");
  del.addEventListener("pointerdown", () => { holdT = setTimeout(() => { amount.value = ""; amount.dispatchEvent(new Event("input", { bubbles: true })); holdT = -1; }, 550); });
  ["pointerup", "pointerleave", "pointercancel"].forEach(ev => del.addEventListener(ev, () => { if(holdT > 0) clearTimeout(holdT); }));
  del.addEventListener("click", e => { if(holdT === -1){ e.stopPropagation(); holdT = 0; } }, true);

  // ---------- คุมสไลด์ 2 ขั้นตอน ----------
  const stage = document.getElementById("vFormStage");
  const pane1 = stage && stage.querySelector(".v-pane-1");
  const pane2 = stage && stage.querySelector(".v-pane-2");
  const pane2Body = pane2 && pane2.querySelector(".v-pane-body");
  const backBtn = document.getElementById("vStepBackBtn");
  const nextBtn = document.getElementById("vStepNextBtn");
  const nextText = nextBtn && nextBtn.querySelector(".v-step-next-t");
  const tab1 = document.getElementById("vStepTab1");
  const tab2 = document.getElementById("vStepTab2");
  const tab2Text = document.getElementById("vStepTab2Text");
  const sumBtn = document.getElementById("vFormSummary");
  const sumBadge = document.getElementById("vSumBadge");
  const sumAmt = document.getElementById("vSumAmt");
  const sumMeta = document.getElementById("vSumMeta");
  const amtWrap = sheet.querySelector(".v-amount");
  const qaManageBtn = document.getElementById("vQaManageBtn");
  const TYPE_INFO = {
    expense: { label: "รายจ่าย", tone: "v-tone-out" },
    income: { label: "รายรับ", tone: "v-tone-in" },
    saving: { label: "ออม/ลงทุน", tone: "v-tone-save" },
    transfer: { label: "โอนเงิน", tone: "v-tone-xfer" }
  };

  let curStep = 1;
  window.vaultetFormStep = () => curStep;

  function syncAmountScale(){
    if(!amtWrap) return;
    const len = String(amount.value || "").length;
    amtWrap.classList.toggle("is-long", len >= 7 && len < 10);
    amtWrap.classList.toggle("is-xlong", len >= 10);
  }

  function accLabel(sel){ return sel && sel.selectedOptions[0] ? sel.selectedOptions[0].textContent : "เลือกบัญชี"; }

  function syncSummary(){
    if(!sumBadge || !sumAmt || !sumMeta) return;
    const v = parseFloat(amount.value);
    const info = TYPE_INFO[formType] || TYPE_INFO.expense;
    sumBadge.className = "v-form-sum-badge " + info.tone;
    sumBadge.textContent = info.label;
    sumAmt.textContent = v > 0 ? "฿" + fmt(v) : "฿0";
    const dateEl = document.getElementById("date");
    const dateTxt = vaultetDateLabel((dateEl && dateEl.value) || todayISO());
    if(formType === "transfer"){
      sumMeta.textContent = accLabel(document.getElementById("fromAccount")) + " → " + accLabel(document.getElementById("toAccount")) + " · " + dateTxt;
    }else if(!document.body.classList.contains("v-single-account") && accounts.length > 1){
      sumMeta.textContent = dateTxt + " · " + accLabel(document.getElementById("entryAccount"));
    }else{
      sumMeta.textContent = dateTxt;
    }
  }

  function syncFormUI(){
    syncAmountScale();
    const v = parseFloat(amount.value);
    submit.textContent = v > 0 ? "บันทึก ฿" + fmt(v) : "ใส่จำนวนเงิน";
    if(nextBtn){
      nextBtn.disabled = !(v > 0);
      if(nextText) nextText.textContent = v > 0 ? "ถัดไป · ฿" + fmt(v) : "ใส่จำนวนเงิน";
      nextBtn.style.background = v > 0 ? ("var(--v-t-" + formType + ")") : "";
    }
    if(tab2Text) tab2Text.textContent = formType === "transfer" ? "โน้ตและยืนยัน" : "หมวดและโน้ต";
    syncSummary();
  }
  amount.addEventListener("input", syncFormUI);

  window.vaultetFormGo = function(step, opts){
    const s = step === 2 ? 2 : 1;
    curStep = s;
    const instant = !!(opts && opts.instant);
    if(stage && instant) stage.classList.add("is-instant");
    if(pane1){ pane1.classList.toggle("is-active", s === 1); pane1.setAttribute("aria-hidden", s === 1 ? "false" : "true"); }
    if(pane2){ pane2.classList.toggle("is-active", s === 2); pane2.setAttribute("aria-hidden", s === 2 ? "false" : "true"); }
    if(stage && instant){ void stage.offsetWidth; stage.classList.remove("is-instant"); }
    if(backBtn) backBtn.hidden = (s !== 2);
    if(tab1){ tab1.classList.toggle("is-on", s === 1); tab1.setAttribute("aria-selected", s === 1 ? "true" : "false"); }
    if(tab2){ tab2.classList.toggle("is-on", s === 2); tab2.setAttribute("aria-selected", s === 2 ? "true" : "false"); }
    const active = document.activeElement;
    if(s === 2){
      if(active === amount) amount.blur();
      if(pane2Body) pane2Body.scrollTop = 0;
      syncSummary();
    }else{
      const noteEl = document.getElementById("note");
      if(active === noteEl) noteEl.blur();
      requestAnimationFrame(syncType);
    }
  };

  if(nextBtn) nextBtn.addEventListener("click", () => { if(parseFloat(amount.value) > 0) window.vaultetFormGo(2); });
  if(backBtn) backBtn.addEventListener("click", () => window.vaultetFormGo(1));
  if(sumBtn) sumBtn.addEventListener("click", () => window.vaultetFormGo(1));
  if(tab1) tab1.addEventListener("click", () => window.vaultetFormGo(1));
  if(tab2) tab2.addEventListener("click", () => window.vaultetFormGo(2));
  amount.addEventListener("keydown", e => {
    if(e.key === "Enter" && curStep === 1 && parseFloat(amount.value) > 0){
      e.preventDefault();
      window.vaultetFormGo(2);
    }
  });
  if(qaManageBtn) qaManageBtn.addEventListener("click", () => setFormManaging(!sheet.classList.contains("v-managing")));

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
    const sync = () => { b.querySelector(".v-fbtn-t").textContent = accLabel(sel); syncSummary(); };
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
  if(tg){
    tg.querySelectorAll(":scope > .v-label").forEach(l => l.classList.add("v-native-hidden"));
    const arrow = tg.querySelector(".transfer-arrow");
    if(arrow){ arrow.textContent = ""; arrow.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'; }
  }
  enhanceSelect(document.getElementById("fromAccount"), "vFromBtn", "จาก", "โอนจากบัญชี");
  enhanceSelect(document.getElementById("toAccount"), "vToBtn", "ไป", "โอนไปบัญชี");
  const date = document.getElementById("date");
  if(date){
    const b = fieldBtn("vDateBtn", "วันที่");
    date.classList.add("v-native-hidden"); date.tabIndex = -1; date.setAttribute("aria-hidden", "true");
    const lab = date.parentElement.querySelector('label[for="date"]'); if(lab) lab.classList.add("v-native-hidden");
    date.after(b);
    const sync = () => { b.querySelector(".v-fbtn-t").textContent = vaultetDateLabel(date.value || todayISO()); syncSummary(); };
    b.addEventListener("click", async () => {
      const v = await vaultetPickDate({ value: date.value || todayISO() });
      if(v == null) return;
      date.value = v; date.dispatchEvent(new Event("change", { bubbles: true })); sync();
    });
    date.addEventListener("change", sync); date.addEventListener("input", sync);
    enhanced.push(sync); sync();
  }
  const syncFields = () => enhanced.forEach(f => f());

  // ---------- ไอคอนหมวดแบบ Style A (กล่องสีจางตามประเภท + ขอบบาง) ----------
  function decorateCats(){
    const fn = window.vaultetCatIcon;
    if(typeof fn !== "function") return;
    const tone = (TYPE_INFO[formType] || TYPE_INFO.expense).tone;
    document.querySelectorAll("#catGrid .cat-chip-label").forEach(b => {
      const old = b.querySelector(".v-cat-ic");
      if(old){ old.className = "v-cat-ic " + tone; return; }
      b.insertAdjacentHTML("afterbegin", '<span class="v-cat-ic ' + tone + '" aria-hidden="true"><svg viewBox="0 0 24 24">' + fn(b.dataset.cat || "", formType) + "</svg></span>");
    });
  }

  // ---------- ผูกกับฟังก์ชันเดิม ----------
  const _sfm = setFormManaging;
  setFormManaging = function(on){
    const r = _sfm.apply(this, arguments);
    if(qaManageBtn){ qaManageBtn.classList.toggle("is-on", !!on); qaManageBtn.setAttribute("aria-pressed", on ? "true" : "false"); }
    return r;
  };
  const _rcg = renderCatGrid;
  renderCatGrid = function(){ _rcg.apply(this, arguments); decorateCats(); };
  const _sft = setFormType;
  setFormType = function(t, isInit){
    // สลับประเภทเอง (ไม่ใช่ตอนเปิดฟอร์ม) → คงบัญชีที่เลือกไว้ ไม่เด้งกลับบัญชีเริ่มต้น
    const accSel = document.getElementById("entryAccount"), keep = isInit ? null : accSel && accSel.value;
    const r = _sft.apply(this, arguments);
    if(keep && accSel && [...accSel.options].some(o => o.value === keep)) accSel.value = keep;
    syncFields(); syncFormUI(); requestAnimationFrame(syncType); return r;
  };
  const _of = openForm;
  openForm = function(entry){
    _of.apply(this, arguments);
    syncFields(); syncFormUI(); decorateCats();
    if(entry){
      window.vaultetFormGo(2, { instant: true });
    }else{
      window.vaultetFormGo(1, { instant: true });
      requestAnimationFrame(syncType);
    }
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
