// Vaultet — app/17c-freq.js : ชิป "จดบ่อย" ในหน้าเพิ่มรายการ (แยกจาก app/17-rhythm.js ใน ds150)
(function(){
  const TPL_KEY = "vaultet_templates_v1";
  const isIso = s => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
  const esc = s => escapeHtml(String(s == null ? "" : s));
  // ---------- ชิป "จดบ่อย" ในหน้าเพิ่มรายการ (ขั้นที่ 1) ----------
  function ensureFreqHost(){
    const hostWrap = document.getElementById("vFreqHost");
    let head = document.getElementById("freqHead");
    let row = document.getElementById("freqRow");
    if(head && row) return { hostWrap, head, row };
    head = document.createElement("div");
    head.className = "v-section-head"; head.id = "freqHead"; head.hidden = true;
    head.innerHTML = '<span class="v-label">จดบ่อย</span>';
    row = document.createElement("div");
    row.className = "v-chips"; row.id = "freqRow"; row.hidden = true;
    if(hostWrap){
      hostWrap.append(head, row);
    }else{
      const tplHead = document.getElementById("tplHead");
      if(!tplHead || !tplHead.parentElement) return null;
      tplHead.before(head, row);
    }
    row.addEventListener("click", e => {
      const b = e.target.closest("[data-freq-i]");
      if(!b) return;
      const item = (row._items || [])[Number(b.dataset.freqI)];
      if(!item) return;
      selectedCategory = item.category;
      selectedGoalId = (formType === "saving" && item.category === GOAL_CAT) ? ((readGoals()[0] || {}).id || "") : "";
      orphanCategory = null;
      const amtEl = document.getElementById("amount");
      if(amtEl){ amtEl.value = String(item.amount); amtEl.dispatchEvent(new Event("input", { bubbles: true })); }
      const noteEl = document.getElementById("note");
      if(noteEl) noteEl.value = item.note || "";
      const accEl = document.getElementById("entryAccount");
      if(accEl && item.accountId && [...accEl.options].some(o => o.value === item.accountId)){
        accEl.value = item.accountId;
        accEl.dispatchEvent(new Event("change", { bubbles: true }));
      }
      renderCatGrid();
      window.vaultetHaptic(8);
      if(typeof window.vaultetFormGo === "function") window.vaultetFormGo(2);
    });
    return { hostWrap, head, row };
  }

  function renderFreqChips(){
    const host = ensureFreqHost();
    if(!host) return;
    if(editingId || formType === "transfer"){
      if(host.hostWrap) host.hostWrap.hidden = true;
      host.head.hidden = true; host.row.hidden = true; host.row._items = [];
      return;
    }
    const cutoff = addDaysISO(todayISO(), -30);
    const cats = new Set(CATS_BY_TYPE[formType] || []);
    let tpls = [];
    try{ const raw = JSON.parse(localStorage.getItem(TPL_KEY) || "[]"); if(Array.isArray(raw)) tpls = raw; }catch(e){}
    const tplSet = new Set(tpls.filter(t => t && t.type === formType).map(t => `${t.category}|${toCents(t.amount)}`));

    const map = new Map();
    for(const e of entries){
      if(!e || e.type !== formType || e.source || e.recurringId) continue;
      if(!isIso(e.date) || e.date < cutoff) continue;
      if(e.category === GOAL_CAT || e.category === WITHDRAW_CAT || !cats.has(e.category)) continue;
      const cents = toCents(e.amount);
      if(cents <= 0 || tplSet.has(`${e.category}|${cents}`)) continue;
      const note = String(e.note || "").trim();
      const k = `${e.category}|${cents}|${note.toLowerCase()}`;
      const prev = map.get(k);
      if(prev){
        prev.count++;
        if(e.date >= prev.date){ prev.date = e.date; prev.accountId = e.accountId || prev.accountId; }
      }else{
        map.set(k, { category: e.category, amount: cents / 100, note, accountId: e.accountId || "", count: 1, date: e.date });
      }
    }
    const ranked = [...map.values()]
      .filter(x => x.count >= 2)
      .sort((a, b) => (b.count - a.count) || b.date.localeCompare(a.date));
    const perCat = new Map(), items = [];
    for(const x of ranked){
      const n = perCat.get(x.category) || 0;
      if(n >= 2) continue;
      perCat.set(x.category, n + 1);
      items.push(x);
      if(items.length >= 4) break;
    }

    host.row._items = items;
    if(!items.length){
      if(host.hostWrap) host.hostWrap.hidden = true;
      host.head.hidden = true; host.row.hidden = true; host.row.innerHTML = "";
      return;
    }
    if(host.hostWrap) host.hostWrap.hidden = false;
    host.head.hidden = false;
    host.row.hidden = false;
    host.row.innerHTML = items.map((x, i) => `<button type="button" class="v-chip v-freq-chip" data-freq-i="${i}">${esc(x.note || x.category)} <span class="v-freq-amt">฿${fmt(x.amount)}</span></button>`).join("");
  }

  const _openForm = openForm;
  openForm = function(){
    const r = _openForm.apply(this, arguments);
    try{ renderFreqChips(); }catch(e){ console.error(e); }
    return r;
  };
  const _setFormType = setFormType;
  setFormType = function(){
    const r = _setFormType.apply(this, arguments);
    try{ renderFreqChips(); }catch(e){ console.error(e); }
    return r;
  };
})();
