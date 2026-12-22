// Vaultet — app/14b-report-sheet.js : แผ่นล่างรายละเอียดหมวดของหน้ารายงาน (ds104)
// แสดงยอดรวม, เทียบช่วงก่อน, กราฟแท่งจิ๋ว 6 ช่วงเฉพาะหมวดนั้น, และรายการทั้งหมดที่แตะแก้ไขได้
(function(){
  const esc = s => escapeHtml(String(s == null ? "" : s));
  let ov = null;

  function ensureSheet(){
    if(ov) return ov;
    ov = document.createElement("div");
    ov.className = "overlay";
    ov.id = "reportCatOverlay";
    ov.setAttribute("role", "dialog");
    ov.setAttribute("aria-modal", "true");
    ov.setAttribute("aria-labelledby", "vRepSheetTitle");
    ov.innerHTML = `<div class="sheet-modal v-rsheet">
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
    ov.querySelector("#vRepSheetBody")?.addEventListener("click", e => {
      const row = e.target.closest("button.v-rsheet-row[data-id]");
      if(!row) return;
      const entry = entries.find(x => x.id === row.dataset.id);
      closeSheet();
      if(entry && typeof openForm === "function") openForm(entry);
    });
    return ov;
  }

  function closeSheet(){
    if(ov) ov.classList.remove("open");
  }

  function openReportCatSheet(info){
    if(!info) return;
    const el = ensureSheet();
    const icEl = el.querySelector("#vRepSheetIcon");
    const titleEl = el.querySelector("#vRepSheetTitle");
    const subEl = el.querySelector("#vRepSheetSub");
    const bodyEl = el.querySelector("#vRepSheetBody");
    const moneyFn = info.moneyFn || (n => "฿" + fmt(Math.abs(n)));
    const shortFn = info.shortMoneyFn || (n => n > 0 ? String(Math.round(n)) : "");
    const col = info.color || "var(--v-muted)";

    if(icEl){
      icEl.style.setProperty("--rc", col);
      icEl.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${info.iconPath || ""}</svg>`;
    }
    if(titleEl) titleEl.textContent = info.cat || "-";
    if(subEl) subEl.textContent = [info.periodLabel, info.accLabel, info.pct + "%"].filter(Boolean).join(" · ");

    // เทียบช่วงก่อนเฉพาะหมวดนี้
    let cmpHtml = "";
    if(info.prevLabel){
      const pv = Number(info.prevAmount) || 0;
      const cur = Number(info.amount) || 0;
      if(pv === 0 && cur > 0){
        cmpHtml = `<span class="v-rcmp">${esc(info.prevLabel)} ไม่มีรายการในหมวดนี้</span>`;
      }else if(pv > 0){
        const d = Math.round((cur - pv) / pv * 100);
        const up = cur > pv;
        const good = info.type === "expense" ? !up : up;
        const cls = d === 0 ? "v-rcmp" : ("v-rcmp " + (good ? "is-good" : "is-bad"));
        const txt = d === 0
          ? "เท่ากับ " + info.prevLabel
          : (up ? "มากกว่า " : "น้อยกว่า ") + info.prevLabel + " " + Math.abs(d) + "% (" + moneyFn(pv) + ")";
        cmpHtml = `<span class="${cls}">${esc(txt)}</span>`;
      }
    }

    // กราฟแท่งจิ๋ว 6 ช่วงเฉพาะหมวดนี้
    const hist = Array.isArray(info.history6) ? info.history6 : [];
    let miniHtml = "";
    if(hist.length){
      const mx = Math.max(1, ...hist.map(h => h.v));
      miniHtml = `<div class="v-rsheet-mini">
        <div class="v-rsheet-mhead">แนวโน้ม 6 ช่วงของหมวดนี้</div>
        <div class="v-rsheet-mbars">${hist.map(h => {
          const pct = h.v > 0 ? Math.max(6, Math.round(h.v / mx * 100)) : 0;
          return `<div class="v-rsheet-mbar${h.on ? " is-on" : ""}">
            <span class="v-rsheet-mval v-sens">${esc(shortFn(h.v))}</span>
            <span class="v-rsheet-mcol"><i style="height:${pct}%;${h.on ? "background:" + col : ""}"></i></span>
            <span class="v-rsheet-mlab">${esc(h.lab)}</span>
          </div>`;
        }).join("")}</div>
      </div>`;
    }

    // รายการทั้งหมดของหมวดนี้ (แตะเพื่อแก้ไข)
    const list = Array.isArray(info.list) ? info.list : [];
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

    if(bodyEl){
      bodyEl.innerHTML = `<div class="v-rsheet-top">
          <div class="v-rsheet-amt v-sens" style="color:${info.type === "income" ? "var(--v-in)" : info.type === "saving" ? "var(--v-save)" : "var(--v-fg)"}">${esc(moneyFn(info.amount))}</div>
          ${cmpHtml}
        </div>
        ${miniHtml}
        <div class="v-rsheet-lhead">รายการทั้งหมด (${list.length})</div>
        <div class="v-rsheet-list">${listHtml}</div>`;
    }
    el.classList.add("open");
  }

  window.vaultetOpenReportCatSheet = openReportCatSheet;
  window.vaultetCloseReportCatSheet = closeSheet;
})();
