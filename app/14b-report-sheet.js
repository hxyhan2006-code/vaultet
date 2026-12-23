// Vaultet — app/14b-report-sheet.js : แผ่นล่างรายละเอียดหมวดของหน้ารายงาน (ds104/ds105)
// แสดงยอดรวม, เทียบช่วงก่อน, กราฟแท่งจิ๋ว 6 ช่วงที่แตะ "แอบดู" แต่ละช่วงเฉพาะในแผ่นได้ (ไม่เปลี่ยนเดือนหน้าหลัก),
// รองรับปัดลงเพื่อปิด, เฟดสลับข้อมูลนุ่มนวล, และเปิดลื่นตั้งแต่ครั้งแรก
(function(){
  const esc = s => escapeHtml(String(s == null ? "" : s));
  let ov = null;
  let curInfo = null;
  let activeSlot = -1;

  function ensureSheet(){
    if(ov) return { el: ov, isNew: false };
    ov = document.createElement("div");
    ov.className = "overlay";
    ov.id = "reportCatOverlay";
    ov.setAttribute("role", "dialog");
    ov.setAttribute("aria-modal", "true");
    ov.setAttribute("aria-labelledby", "vRepSheetTitle");
    ov.innerHTML = `<div class="sheet-modal v-rsheet">
      <div class="v-rsheet-grip" aria-hidden="true"></div>
      <div class="modal-header">
        <div class="v-rsheet-head">
          <span class="v-rcat-ic" id="vRepSheetIcon"></span>
          <div class="v-rsheet-titles">
            <div class="modal-title" id="vRepSheetTitle"></div>
            <div class="v-rsheet-sub" id="vRepSheetSub"></div>
          </div>
        </div>
        <button type="button" class="close-btn" id="closeReportCatBtn" aria-label="ปิด"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      </div>
      <div class="v-rsheet-body" id="vRepSheetBody"></div>
    </div>`;
    const formOv = document.getElementById("overlay");
    if(formOv && formOv.parentElement) formOv.parentElement.insertBefore(ov, formOv);
    else document.body.appendChild(ov);

    ov.addEventListener("click", e => { if(e.target === ov) closeSheet(); });
    ov.querySelector("#closeReportCatBtn")?.addEventListener("click", closeSheet);
    document.addEventListener("keydown", e => {
      if(e.key === "Escape" && ov && ov.classList.contains("open")) closeSheet();
    });

    const bodyEl = ov.querySelector("#vRepSheetBody");
    bodyEl?.addEventListener("click", e => {
      const mbar = e.target.closest("button.v-rsheet-mbar[data-slot]");
      if(mbar && curInfo){
        const idx = Number(mbar.dataset.slot);
        if(curInfo.isOtherMode && activeSlot === idx){
          activeSlot = -1;
        }else if(activeSlot === idx){
          return;
        }else{
          activeSlot = idx;
        }
        if(window.vaultetHaptic) window.vaultetHaptic(8);
        renderSlot(true);
        return;
      }
      const row = e.target.closest("button.v-rsheet-row[data-id]");
      if(!row) return;
      const entry = entries.find(x => x.id === row.dataset.id);
      closeSheet();
      if(entry && typeof openForm === "function") openForm(entry);
    });

    // ปัดลงเพื่อปิดแผ่น (ลากจากขีดจับ/หัวข้อ หรือตอนเลื่อนลิสต์อยู่บนสุด; ไม่จับการแตะแท่งกราฟจิ๋ว)
    const sheet = ov.querySelector(".v-rsheet");
    if(sheet){
      let dragging = false, startX = 0, startY = 0, startT = 0, curDy = 0;
      const canStart = target => {
        if(target.closest("button.v-rsheet-mbar")) return false;
        if(target.closest(".v-rsheet-grip, .modal-header, .v-rsheet-top, .v-rsheet-lhead")) return true;
        const listWrap = ov.querySelector("#vRepSheetListWrap");
        return !listWrap || listWrap.scrollTop <= 0;
      };
      sheet.addEventListener("touchstart", e => {
        if(!ov.classList.contains("open") || e.touches.length !== 1) return;
        if(!canStart(e.target)) return;
        dragging = false;
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        startT = Date.now();
        curDy = 0;
      }, { passive: true });
      sheet.addEventListener("touchmove", e => {
        if(!startT || e.touches.length !== 1) return;
        const dx = e.touches[0].clientX - startX;
        const dy = e.touches[0].clientY - startY;
        if(!dragging){
          if(dy < 14 || Math.abs(dy) < Math.abs(dx) * 1.2) return;
          const listWrap = ov.querySelector("#vRepSheetListWrap");
          if(listWrap && listWrap.scrollTop > 0 && !e.target.closest(".v-rsheet-grip, .modal-header, .v-rsheet-top, .v-rsheet-lhead")){
            startT = 0; return;
          }
          dragging = true;
          sheet.style.transition = "none";
        }
        curDy = Math.max(0, dy);
        sheet.style.transform = `translateY(${curDy}px)`;
      }, { passive: true });
      const endDrag = () => {
        if(!startT) return;
        const dt = Date.now() - startT;
        const moved = curDy;
        const wasDragging = dragging;
        startT = 0; dragging = false; curDy = 0;
        if(wasDragging){
          sheet.style.transition = "";
          sheet.style.transform = "";
          if(moved > 85 || (moved > 40 && dt < 220)){
            if(window.vaultetHaptic) window.vaultetHaptic(8);
            closeSheet();
          }
        }
      };
      sheet.addEventListener("touchend", endDrag, { passive: true });
      sheet.addEventListener("touchcancel", endDrag, { passive: true });
    }

    return { el: ov, isNew: true };
  }

  function closeSheet(){
    if(ov) ov.classList.remove("open");
  }

  let listAnim = null;
  function swapListAnim(el){
    if(!el) return;
    if(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if(typeof el.animate === "function"){
      try{ if(listAnim) listAnim.cancel(); }catch(e){}
      listAnim = el.animate(
        [{ opacity: 0.45, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }],
        { duration: 180, easing: "cubic-bezier(.22, 1, .36, 1)" }
      );
      return;
    }
    el.classList.remove("is-swap");
    requestAnimationFrame(() => el.classList.add("is-swap"));
  }

  function buildCmpHtml(info, amount, prevAmount, prevLabel, moneyFn){
    if(!prevLabel) return "";
    const pv = Number(prevAmount) || 0;
    const cur = Number(amount) || 0;
    if(pv === 0 && cur > 0){
      return `<span class="v-rcmp">${esc(prevLabel)} ไม่มีรายการในหมวดนี้</span>`;
    }
    if(pv > 0){
      const d = Math.round((cur - pv) / pv * 100);
      const up = cur > pv;
      const good = info.type === "expense" ? !up : up;
      const cls = d === 0 ? "v-rcmp" : ("v-rcmp " + (good ? "is-good" : "is-bad"));
      const txt = d === 0
        ? "เท่ากับ " + prevLabel
        : (up ? "มากกว่า " : "น้อยกว่า ") + prevLabel + " " + Math.abs(d) + "% (" + moneyFn(pv) + ")";
      return `<span class="${cls}">${esc(txt)}</span>`;
    }
    return "";
  }

  function renderSlot(animate){
    if(!ov || !curInfo) return;
    const hist = Array.isArray(curInfo.history6) ? curInfo.history6 : [];
    const slot = activeSlot >= 0 && hist[activeSlot] ? hist[activeSlot] : null;
    const moneyFn = curInfo.moneyFn || (n => "฿" + fmt(Math.abs(n)));
    const col = curInfo.color || "var(--v-muted)";

    const amount = slot ? slot.v : curInfo.amount;
    const pct = slot ? slot.pct : curInfo.pct;
    const prevAmount = slot ? slot.prevAmount : curInfo.prevAmount;
    const prevLabel = slot ? slot.prevLabel : curInfo.prevLabel;
    const periodLabel = slot ? slot.periodLabel : curInfo.periodLabel;
    const list = slot ? (Array.isArray(slot.list) ? slot.list : []) : (Array.isArray(curInfo.list) ? curInfo.list : []);

    const subEl = ov.querySelector("#vRepSheetSub");
    if(subEl) subEl.textContent = [periodLabel, curInfo.accLabel, pct + "%"].filter(Boolean).join(" · ");

    const amtEl = ov.querySelector("#vRepSheetAmt");
    if(amtEl){
      amtEl.style.color = curInfo.type === "income" ? "var(--v-in)" : curInfo.type === "saving" ? "var(--v-save)" : "var(--v-fg)";
      amtEl.textContent = moneyFn(amount);
    }
    const cmpEl = ov.querySelector("#vRepSheetCmp");
    if(cmpEl){
      cmpEl.innerHTML = buildCmpHtml(curInfo, amount, prevAmount, prevLabel, moneyFn);
    }

    // อัปเดตแท่งกราฟจิ๋วบน DOM เดิม (ไม่ลบสร้างใหม่ เพื่อให้สี/สถานะไหลสมูท)
    const btns = ov.querySelectorAll("#vRepSheetMini button.v-rsheet-mbar");
    btns.forEach((btn, idx) => {
      const isOn = idx === activeSlot;
      btn.classList.toggle("is-on", isOn);
      btn.setAttribute("aria-pressed", isOn ? "true" : "false");
      const fill = btn.querySelector(".v-rsheet-mcol i");
      if(fill) fill.style.background = isOn ? col : "";
    });

    const lheadEl = ov.querySelector("#vRepSheetLhead");
    if(lheadEl) lheadEl.textContent = `รายการทั้งหมด (${list.length})`;

    const wrapEl = ov.querySelector("#vRepSheetListWrap");
    if(wrapEl){
      const showList = list.slice(0, 60);
      const listHtml = showList.length
        ? showList.map(e => {
            const acc = typeof accountNameForRow === "function" ? accountNameForRow(e.accountId) : "";
            const meta = [e.note ? String(e.note).trim() : "", acc].filter(Boolean).join(" · ");
            return `<button type="button" class="v-rsheet-row" data-id="${esc(e.id)}">
              <span class="v-rsheet-rmain">
                <span class="v-rsheet-rdate">${esc(vaultetDateLabel(e.date))}</span>
                ${meta ? `<span class="v-rsheet-rmeta">${esc(meta)}</span>` : ""}
              </span>
              <span class="v-rsheet-ramt v-sens">${esc(moneyFn(Number(e.amount) || 0))}</span>
            </button>`;
          }).join("")
          + (list.length > 60 ? `<div class="v-rsheet-more">และอีก ${list.length - 60} รายการ</div>` : "")
        : `<div class="v-rempty">ไม่มีรายการในหมวดนี้</div>`;
      wrapEl.scrollTop = 0;
      wrapEl.innerHTML = `<div class="v-rsheet-list" id="vRepSheetList">${listHtml}</div>`;
      if(animate) swapListAnim(wrapEl.querySelector("#vRepSheetList"));
    }
  }

  function openReportCatSheet(info){
    if(!info) return;
    const { el, isNew } = ensureSheet();
    curInfo = info;
    const hist = Array.isArray(info.history6) ? info.history6 : [];
    if(info.isOtherMode){
      activeSlot = -1;
    }else{
      const found = hist.findIndex(h => h.on);
      activeSlot = found >= 0 ? found : (hist.length ? hist.length - 1 : -1);
    }

    const icEl = el.querySelector("#vRepSheetIcon");
    const titleEl = el.querySelector("#vRepSheetTitle");
    const bodyEl = el.querySelector("#vRepSheetBody");
    const moneyFn = info.moneyFn || (n => "฿" + fmt(Math.abs(n)));
    const shortFn = info.shortMoneyFn || (n => n > 0 ? String(Math.round(n)) : "");
    const col = info.color || "var(--v-muted)";

    if(icEl){
      icEl.style.setProperty("--rc", col);
      icEl.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${info.iconPath || ""}</svg>`;
    }
    if(titleEl) titleEl.textContent = info.cat || "-";

    let miniHtml = "";
    if(hist.length){
      const mx = Math.max(1, ...hist.map(h => h.v));
      miniHtml = `<div class="v-rsheet-mini" id="vRepSheetMini">
        <div class="v-rsheet-mhead"><span>แนวโน้ม 6 ช่วงของหมวดนี้</span><span class="v-rsheet-mhint">แตะแท่งเพื่อดู</span></div>
        <div class="v-rsheet-mbars">${hist.map((h, i) => {
          const pctH = h.v > 0 ? Math.max(6, Math.round(h.v / mx * 100)) : 0;
          const label = (h.periodLabel || h.lab) + " " + moneyFn(h.v);
          return `<button type="button" class="v-rsheet-mbar" data-slot="${i}" aria-pressed="false" aria-label="${esc(label)}">
            <span class="v-rsheet-mval v-sens">${esc(shortFn(h.v))}</span>
            <span class="v-rsheet-mcol"><i style="height:${pctH}%"></i></span>
            <span class="v-rsheet-mlab">${esc(h.lab)}</span>
          </button>`;
        }).join("")}</div>
      </div>`;
    }

    if(bodyEl){
      bodyEl.scrollTop = 0;
      bodyEl.innerHTML = `<div class="v-rsheet-top" id="vRepSheetTop"><div class="v-rsheet-amt v-sens" id="vRepSheetAmt"></div><div class="v-rsheet-cmp-slot" id="vRepSheetCmp"></div></div>${miniHtml}<div class="v-rsheet-lhead" id="vRepSheetLhead"></div><div class="v-rsheet-lwrap" id="vRepSheetListWrap"></div>`;
    }
    renderSlot(false);
    // บังคับ layout รอบแรกหลังเพิ่มเข้า DOM เพื่อให้สไลด์ขึ้นนุ่มตั้งแต่แตะครั้งแรก
    if(isNew) void el.offsetHeight;
    el.classList.add("open");
  }

  window.vaultetOpenReportCatSheet = openReportCatSheet;
  window.vaultetCloseReportCatSheet = closeSheet;
})();
