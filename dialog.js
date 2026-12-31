// Vaultet — dialog.js: กล่องข้อความในแอป แทน prompt() / confirm() / alert() ของเบราว์เซอร์
// ใช้แบบ await ได้ทั้งหมด:
//   const ok  = await vaultetConfirm("ลบรายการนี้ใช่ไหม?", { okText:"ลบ", danger:true });
//   const v   = await vaultetForm({ title:"เพิ่มบัญชี", fields:[{ key:"name", label:"ชื่อบัญชี", required:true }, { key:"bal", label:"ยอดเริ่มต้น", type:"number", value:0 }] });  // null = ยกเลิก
//   const s   = await vaultetPrompt("ชื่อหมวดใหม่", "", { title:"เพิ่มหมวด" });                                            // null = ยกเลิก
//   await vaultetAlert("ต้องเป็นตัวเลข 6 หลัก");
// ฟิลด์: type = text | number | date | select | password | textarea ; required, value, placeholder, hint, options:[{value,label}], min, max, maxlength, inputmode
// ไม่แตะข้อมูลหรือโลจิกการเงิน
(function(){
  let queue = Promise.resolve();
  let uid = 0;

  function el(tag, cls, text){
    const n = document.createElement(tag);
    if(cls) n.className = cls;
    if(text != null) n.textContent = text;
    return n;
  }

  function show(build){
    // ทีละกล่อง ไม่ซ้อนกัน
    const run = () => new Promise(resolve => {
      const prevFocus = document.activeElement;
      const back = el("div", "v-dlg-back");
      const box = el("div", "v-dlg");
      box.setAttribute("role", "dialog");
      box.setAttribute("aria-modal", "true");
      back.append(box);
      let closed = false;
      const close = value => {
        if(closed) return; closed = true;
        document.removeEventListener("keydown", onKey, true);
        // ปิดแบบจางหาย/เลื่อนลง (ถ้าเครื่องตั้งลดการเคลื่อนไหวก็ลบทันที) แล้วค่อยลบออกจากหน้า
        if(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) back.remove();
        else{ back.classList.add("is-out"); setTimeout(() => back.remove(), 200); }
        try{ prevFocus && prevFocus.focus && prevFocus.focus({ preventScroll:true }); }catch(e){}
        resolve(value);
      };
      const ctx = { box, close, cancelValue: null };
      const onKey = e => {
        if(e.key === "Escape"){ e.stopPropagation(); e.preventDefault(); close(ctx.cancelValue); }
        else if(e.key === "Tab"){ // เก็บ focus ไว้ในกล่อง
          const f = [...box.querySelectorAll("input,select,textarea,button")].filter(x => !x.disabled && x.offsetParent !== null);
          if(!f.length) return;
          const first = f[0], last = f[f.length - 1];
          if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
          else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
        }
      };
      document.addEventListener("keydown", onKey, true);
      back.addEventListener("mousedown", e => { if(e.target === back) close(ctx.cancelValue); });
      build(ctx);
      document.body.append(back);
      const focusTarget = box.querySelector("[data-autofocus]") || box.querySelector("input,select,textarea") || box.querySelector("button.v-dlg-ok");
      // โฟกัสช่องแรกให้อัตโนมัติ — แต่ถ้าผู้ใช้เริ่มแตะ/โฟกัสช่องอื่นไปแล้ว ไม่ไปแย่งโฟกัสกลับ
      if(focusTarget) setTimeout(() => {
        try{
          if(box.contains(document.activeElement)) return;
          focusTarget.focus();
          if(focusTarget.select && focusTarget.type !== "date") focusTarget.select();
        }catch(e){}
      }, 30);
    });
    const p = queue.then(run, run);
    queue = p.catch(() => {});
    return p;
  }

  window.__vaultetShow = show;
  function header(box, title, message){
    const id = "vdlg" + (++uid);
    box.setAttribute("aria-labelledby", id);
    if(title){ const h = el("h2", "v-dlg-title", title); h.id = id; box.append(h); }
    else { box.removeAttribute("aria-labelledby"); }
    if(message){ box.append(el("p", "v-dlg-msg", message)); }
  }

  function buttons(box, o, onOk, onCancel, showCancel){
    const row = el("div", "v-dlg-actions");
    if(showCancel){
      const c = el("button", "v-dlg-cancel", o.cancelText || "ยกเลิก"); c.type = "button"; c.addEventListener("click", onCancel); row.append(c);
    }
    const ok = el("button", "v-dlg-ok" + (o.danger ? " v-dlg-danger" : ""), o.okText || "ตกลง"); ok.type = "button"; ok.addEventListener("click", onOk);
    row.append(ok);
    box.append(row);
    return ok;
  }

  // ---------- confirm ----------
  window.vaultetConfirm = function(message, opts){
    const o = typeof message === "object" ? message : Object.assign({ message }, opts || {});
    return show(ctx => {
      ctx.cancelValue = false;
      header(ctx.box, o.title, o.message);
      const ok = buttons(ctx.box, Object.assign({ okText: "ตกลง" }, o), () => ctx.close(true), () => ctx.close(false), true);
      ok.setAttribute("data-autofocus", "");
    });
  };

  // ---------- alert ----------
  window.vaultetAlert = function(message, opts){
    const o = typeof message === "object" ? message : Object.assign({ message }, opts || {});
    return show(ctx => {
      ctx.cancelValue = undefined;
      header(ctx.box, o.title, o.message);
      const ok = buttons(ctx.box, Object.assign({ okText: "ตกลง" }, o), () => ctx.close(undefined), null, false);
      ok.setAttribute("data-autofocus", "");
    });
  };

  // ---------- form ----------
  window.vaultetForm = function(opts){
    const o = opts || {};
    const fields = o.fields || [];
    return show(ctx => {
      ctx.cancelValue = null;
      header(ctx.box, o.title, o.message);
      const form = el("form", "v-dlg-form");
      form.noValidate = true;
      const inputs = {};
      fields.forEach(f => {
        const wrap = el("div", "v-dlg-field");
        const id = "vdf" + (++uid);
        if(f.label){ const l = el("label", "v-dlg-label", f.label); l.htmlFor = id; wrap.append(l); }
        let input;
        if(f.type === "select"){
          input = el("select", "v-field");
          (f.options || []).forEach(op => { const x = el("option", null, op.label); x.value = String(op.value); input.append(x); });
          if(f.value != null) input.value = String(f.value);
        }else if(f.type === "textarea"){
          input = el("textarea", "v-field"); input.rows = f.rows || 3;
          if(f.value != null) input.value = String(f.value);
        }else{
          input = el("input", "v-field");
          const t = f.type === "number" ? "number" : f.type === "date" ? "date" : f.type === "password" ? "password" : "text";
          input.type = t;
          if(t === "number"){ input.step = "any"; input.inputMode = "decimal"; if(f.min != null) input.min = f.min; if(f.max != null) input.max = f.max; }
          if(f.inputmode) input.inputMode = f.inputmode;
          if(f.maxlength) input.maxLength = f.maxlength;
          if(f.value != null && f.value !== "") input.value = String(f.value);
          input.autocomplete = "off";
        }
        input.id = id; input.name = f.key;
        if(f.required) input.required = true; // ให้ตัวเลือกวันที่รู้ว่าห้ามเว้นว่าง (ฟอร์มนี้ตรวจเอง ไม่ใช้ตัวตรวจของเบราว์เซอร์)
        if(f.noQuick) input.dataset.noQuick = "1";
        if(f.placeholder) input.placeholder = f.placeholder;
        wrap.append(input);
        if(f.hint) wrap.append(el("div", "v-dlg-hint", f.hint));
        const err = el("div", "v-dlg-err"); err.hidden = true; err.setAttribute("role", "alert"); wrap.append(err);
        input.addEventListener("input", () => { err.hidden = true; input.removeAttribute("aria-invalid"); });
        inputs[f.key] = { f, input, err };
        form.append(wrap);
      });
      ctx.box.append(form);

      const submit = () => {
        const out = {};
        let firstBad = null;
        for(const f of fields){
          const { input, err } = inputs[f.key];
          let raw = input.value;
          let val = typeof raw === "string" ? raw.trim() : raw;
          let msg = "";
          if(f.type === "number"){
            if(val === ""){ val = null; if(f.required) msg = "ใส่จำนวนเงิน"; }
            else{
              const n = Number(val);
              if(!isFinite(n)) msg = "ต้องเป็นตัวเลข";
              else if(f.min != null && n < Number(f.min)) msg = "ต้องไม่น้อยกว่า " + f.min;
              else if(f.max != null && n > Number(f.max)) msg = "ต้องไม่เกิน " + f.max;
              else if(f.positive && n <= 0) msg = "ต้องมากกว่า 0";
              else val = n;
            }
          }else if(f.required && val === ""){ msg = "ต้องกรอกช่องนี้"; }
          else if(f.pattern && val !== "" && !new RegExp(f.pattern).test(val)) msg = f.patternMessage || "รูปแบบไม่ถูกต้อง";
          if(!msg && typeof f.validate === "function"){ msg = f.validate(val, out) || ""; }
          if(msg){ err.textContent = msg; err.hidden = false; input.setAttribute("aria-invalid", "true"); if(!firstBad) firstBad = input; }
          out[f.key] = val;
        }
        if(firstBad){ firstBad.focus(); return; }
        ctx.close(out);
      };
      form.addEventListener("submit", e => { e.preventDefault(); submit(); });
      const ok = buttons(ctx.box, Object.assign({ okText: "บันทึก" }, o), submit, () => ctx.close(null), true);
      // Enter ในช่องกรอกส่งฟอร์ม (ไม่รวม textarea)
      form.addEventListener("keydown", e => { if(e.key === "Enter" && e.target.tagName !== "TEXTAREA"){ e.preventDefault(); submit(); } });
    });
  };

  // ---------- prompt (ช่องเดียว) ----------
  window.vaultetPrompt = function(label, value, opts){
    const o = opts || {};
    return window.vaultetForm({
      title: o.title || label, message: o.message,
      okText: o.okText || "ตกลง", cancelText: o.cancelText, danger: o.danger,
      fields: [{ key: "v", label: o.title ? label : "", type: o.type || "text", value: value == null ? "" : value, placeholder: o.placeholder, required: !!o.required, hint: o.hint, min: o.min, positive: o.positive, pattern: o.pattern, patternMessage: o.patternMessage, maxlength: o.maxlength, inputmode: o.inputmode }]
    }).then(r => r ? r.v : null);
  };
})();

// ถามยืนยันแบบกำหนดปุ่ม: await vaultetAsk("ลบ", "ลบรายการนี้ใช่ไหม?", true)  → true/false
window.vaultetAsk = function(okText, message, danger){
  return window.vaultetConfirm(message, { okText, danger: !!danger });
};

// ---------- เลือก 1 ข้อจากรายการปุ่ม (แทนเมนูที่ให้พิมพ์เลข) ----------
// const x = await vaultetChoice({ title:"ล็อกแอป", options:[{ value:"1", label:"ปิดล็อก" }, { value:"4", label:"ลบทั้งหมด", danger:true }] })  // null = ยกเลิก
window.vaultetChoice = function(opts){
  const o = opts || {};
  return (function(){
    // ใช้กล่องเดียวกัน: ปุ่มเรียงลง + ปุ่มยกเลิก
    return window.__vaultetShow(ctx => {
      ctx.cancelValue = null;
      const box = ctx.box;
      const id = "vdlgc" + Date.now();
      box.setAttribute("aria-labelledby", id);
      if(o.title){ const h = document.createElement("h2"); h.className = "v-dlg-title"; h.id = id; h.textContent = o.title; box.append(h); }
      if(o.message){ const p = document.createElement("p"); p.className = "v-dlg-msg"; p.textContent = o.message; box.append(p); }
      const list = document.createElement("div"); list.className = "v-dlg-choices";
      (o.options || []).forEach((op, i) => {
        const b = document.createElement("button"); b.type = "button"; b.className = "v-dlg-choice" + (op.danger ? " v-dlg-choice-danger" : "");
        b.textContent = op.label; if(i === 0) b.setAttribute("data-autofocus", "");
        b.addEventListener("click", () => ctx.close(op.value)); list.append(b);
      });
      box.append(list);
      const row = document.createElement("div"); row.className = "v-dlg-actions";
      const c = document.createElement("button"); c.type = "button"; c.className = "v-dlg-cancel"; c.textContent = o.cancelText || "ยกเลิก"; c.addEventListener("click", () => ctx.close(null));
      row.append(c); box.append(row);
    });
  })();
};

// ---------- เลือก 1 ข้อแบบแผ่นเลื่อนขึ้นจากล่าง (แทนช่องตัวเลือก <select> ของเบราว์เซอร์) ----------
// const v = await vaultetPick({ title:"เลือกเดือน", value:"2026-10", options:[{ value:"2026-10", label:"ตุลาคม 2569", sub:"7 รายการ", color:"#ff6b60" }] })  // null = ปิดไปเฉยๆ
window.vaultetPick = function(opts){
  const o = opts || {};
  return window.__vaultetShow(ctx => {
    ctx.cancelValue = null;
    const box = ctx.box;
    box.classList.add("v-dlg-sheet");
    if(box.parentElement) box.parentElement.classList.add("v-dlg-back-sheet");
    const grip = document.createElement("div"); grip.className = "v-pick-grip"; grip.setAttribute("aria-hidden", "true"); box.append(grip);
    const id = "vdlgp" + Date.now();
    if(o.title){ const h = document.createElement("h2"); h.className = "v-dlg-title"; h.id = id; h.textContent = o.title; box.append(h); box.setAttribute("aria-labelledby", id); }
    const list = document.createElement("div"); list.className = "v-pick-list"; list.setAttribute("role", "listbox");
    (o.options || []).forEach(op => {
      const on = String(op.value) === String(o.value);
      const b = document.createElement("button"); b.type = "button"; b.className = "v-pick-row" + (on ? " is-on" : "");
      b.setAttribute("role", "option"); b.setAttribute("aria-selected", on ? "true" : "false"); b.dataset.value = op.value;
      if(op.color){ const d = document.createElement("i"); d.className = "v-pick-dot"; d.style.background = op.color; b.append(d); }
      const main = document.createElement("span"); main.className = "v-pick-main";
      const t = document.createElement("span"); t.className = "v-pick-label"; t.textContent = op.label; main.append(t);
      if(op.sub){ const s = document.createElement("span"); s.className = "v-pick-sub"; s.textContent = op.sub; main.append(s); }
      const radio = document.createElement("span"); radio.className = "v-pick-radio"; radio.setAttribute("aria-hidden", "true");
      b.append(main, radio);
      if(on) b.setAttribute("data-autofocus", "");
      b.addEventListener("click", () => ctx.close(op.value));
      list.append(b);
    });
    box.append(list);
  });
};

// ---------- เลือกวันที่แบบปฏิทินไทย ----------
// const iso = await vaultetPickDate({ value:"2026-10-28", title:"เลือกวันที่", clearable:true })  // null = ปิดไปเฉยๆ, "" = ไม่ระบุวัน
// vaultetCalendar(กล่อง, { value, clearable, onPick(iso) }) = ปฏิทินแบบฝังในกล่องที่มีอยู่ (ใช้ในกล่องข้อความ)
(function(){
  const TH_MONTH = ["มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน","กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"];
  const TH_SHORT = ["ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."];
  const WK = ["อา","จ","อ","พ","พฤ","ศ","ส"];
  const pad = n => String(n).padStart(2, "0");
  const iso = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const parse = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ""); return m ? new Date(+m[1], +m[2] - 1, +m[3], 12) : null; };
  const today = () => { const d = new Date(); d.setHours(12, 0, 0, 0); return d; };
  const shift = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  // ป้ายสั้นสำหรับปุ่ม: วันนี้ / เมื่อวาน / 26 ต.ค. 69
  window.vaultetDateLabel = function(s){
    const d = parse(s); if(!d) return "";
    const t = iso(today());
    if(s === t) return "วันนี้";
    if(s === iso(shift(today(), -1))) return "เมื่อวาน";
    if(s === iso(shift(today(), 1))) return "พรุ่งนี้";
    return d.getDate() + " " + TH_SHORT[d.getMonth()] + " " + String(d.getFullYear() + 543).slice(-2);
  };
  window.vaultetCalendar = function(host, o){
    o = o || {};
    const sel = parse(o.value);
    const minIso = parse(o.min) ? o.min : "", maxIso = parse(o.max) ? o.max : "";
    const blocked = v => !!v && ((minIso && v < minIso) || (maxIso && v > maxIso));
    let view = sel ? new Date(sel.getFullYear(), sel.getMonth(), 1, 12) : new Date(today().getFullYear(), today().getMonth(), 1, 12);
    const chips = o.noQuick ? [] : [["วันนี้", 0], ["เมื่อวาน", -1], ["2 วันก่อน", -2]].map(([label, n]) => [label, iso(shift(today(), n))]).filter(([, v]) => !blocked(v));
    if(o.clearable) chips.push(["ไม่ระบุวัน", ""]);
    let quick = null;
    if(chips.length){
      quick = document.createElement("div"); quick.className = "v-date-quick";
      chips.forEach(([label, v]) => {
        const b = document.createElement("button"); b.type = "button"; b.className = "v-fchip" + ((sel ? iso(sel) : "") === v && (v || o.clearable) ? " is-on" : ""); b.textContent = label; b.dataset.date = v;
        b.addEventListener("click", () => o.onPick && o.onPick(v)); quick.append(b);
      });
    }
    const head = document.createElement("div"); head.className = "v-date-head";
    const prev = document.createElement("button"); prev.type = "button"; prev.className = "v-date-nav"; prev.setAttribute("aria-label", "เดือนก่อน"); prev.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';
    const next = document.createElement("button"); next.type = "button"; next.className = "v-date-nav"; next.setAttribute("aria-label", "เดือนถัดไป"); next.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
    const title = document.createElement("span"); title.className = "v-date-title"; title.setAttribute("aria-live", "polite");
    head.append(prev, title, next);
    const grid = document.createElement("div"); grid.className = "v-date-grid"; grid.setAttribute("role", "grid");
    if(quick) host.append(quick);
    host.append(head, grid);
    const draw = () => {
      title.textContent = TH_MONTH[view.getMonth()] + " " + (view.getFullYear() + 543);
      prev.disabled = !!(minIso && iso(new Date(view.getFullYear(), view.getMonth(), 0, 12)) < minIso);
      next.disabled = !!(maxIso && iso(new Date(view.getFullYear(), view.getMonth() + 1, 1, 12)) > maxIso);
      grid.innerHTML = WK.map(w => '<span class="v-date-wk">' + w + "</span>").join("");
      for(let i = 0; i < view.getDay(); i++) grid.insertAdjacentHTML("beforeend", "<span></span>");
      const days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
      const t = iso(today()), s = sel ? iso(sel) : "";
      for(let d = 1; d <= days; d++){
        const v = view.getFullYear() + "-" + pad(view.getMonth() + 1) + "-" + pad(d);
        const dis = blocked(v);
        const b = document.createElement("button"); b.type = "button"; b.className = "v-date-day" + (v === s ? " is-on" : "") + (v === t ? " is-today" : "");
        b.textContent = d; b.dataset.date = v; b.setAttribute("aria-label", d + " " + TH_MONTH[view.getMonth()] + " " + (view.getFullYear() + 543));
        if(dis){ b.disabled = true; b.setAttribute("aria-disabled", "true"); }
        else {
          if(v === s) b.setAttribute("data-autofocus", "");
          b.addEventListener("click", () => o.onPick && o.onPick(v));
        }
        grid.append(b);
      }
    };
    prev.addEventListener("click", () => { if(prev.disabled) return; view = new Date(view.getFullYear(), view.getMonth() - 1, 1, 12); draw(); });
    next.addEventListener("click", () => { if(next.disabled) return; view = new Date(view.getFullYear(), view.getMonth() + 1, 1, 12); draw(); });
    draw();
  };
  window.vaultetPickDate = function(opts){
    const o = opts || {};
    return window.__vaultetShow(ctx => {
      ctx.cancelValue = null;
      const box = ctx.box;
      box.classList.add("v-dlg-sheet", "v-date-sheet");
      if(box.parentElement) box.parentElement.classList.add("v-dlg-back-sheet");
      box.insertAdjacentHTML("beforeend", '<div class="v-pick-grip" aria-hidden="true"></div>');
      const h = document.createElement("h2"); h.className = "v-dlg-title"; h.id = "vdlgd" + Date.now(); h.textContent = o.title || "เลือกวันที่"; box.append(h); box.setAttribute("aria-labelledby", h.id);
      window.vaultetCalendar(box, { value: o.value, clearable: o.clearable, min: o.min, max: o.max, noQuick: !!o.noQuick, onPick: v => ctx.close(v) });
    });
  };
})();

// ---------- เปลี่ยนช่องเลือก <select> / ช่องวันที่ของเบราว์เซอร์ที่เหลือทั้งแอป เป็นปุ่มแบบใหม่ ----------
// ช่องเดิมยังอยู่ (ซ่อนไว้) และเป็นตัวเก็บค่าจริง โค้ดเดิมอ่าน/ตั้งค่าได้เหมือนเดิม ปุ่มอัปเดตตามเองเมื่อค่าเปลี่ยน
// นอกกล่องข้อความ = เปิดแผ่นเลือกจากล่าง / ในกล่องข้อความ = กางรายการ/ปฏิทินในกล่องเดิม (เปิดกล่องซ้อนไม่ได้)
// ไม่ต้องการให้เปลี่ยน: ใส่ data-native ที่ช่องนั้น
(function(){
  // ค่าเปลี่ยนจากโค้ด (el.value = ...) ไม่มี event → ดักที่ตัวตั้งค่าแล้วบอกปุ่มให้อัปเดต
  const hook = (proto, prop) => {
    const d = Object.getOwnPropertyDescriptor(proto, prop); if(!d || !d.set) return;
    Object.defineProperty(proto, prop, { configurable: true, enumerable: d.enumerable, get(){ return d.get.call(this); }, set(v){ d.set.call(this, v); if(this.__vSync) this.__vSync(); } });
  };
  hook(HTMLSelectElement.prototype, "value"); hook(HTMLSelectElement.prototype, "selectedIndex"); hook(HTMLInputElement.prototype, "value");
  const CHEV = '<svg class="v-fbtn-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  const SKIP = new Set(["monthSelect", "typeFilter"]);
  const TH_MONTH = ["มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน","กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"];
  const monthLabel = v => { const m = /^(\d{4})-(\d{2})$/.exec(v || ""); return m ? TH_MONTH[+m[2] - 1] + " " + (+m[1] + 543) : ""; };
  // เดือน: ย้อนหลัง 24 เดือน ถึงล่วงหน้า 12 เดือน (เดือนล่าสุดอยู่บน) + เดือนที่เลือกอยู่ถ้าอยู่นอกช่วง
  function monthOptions(cur){
    const n = new Date(), out = [];
    for(let i = 12; i >= -24; i--){ const d = new Date(n.getFullYear(), n.getMonth() + i, 1); const v = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); out.push({ value: v, label: monthLabel(v) + (i === 0 ? " (เดือนนี้)" : "") }); }
    if(cur && !out.some(o => o.value === cur)) out.unshift({ value: cur, label: monthLabel(cur) });
    return out;
  }
  function titleOf(el){
    const lab = (el.id && document.querySelector('label[for="' + el.id + '"]')) || el.closest("label");
    let t = lab ? lab.textContent.trim() : "";
    if(!t) t = el.getAttribute("aria-label") || el.getAttribute("title") || "";
    return t.replace(/\s+/g, " ").slice(0, 40) || (el.tagName === "SELECT" ? "เลือก" : "เลือกวันที่");
  }
  function fire(el){ el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); }
  window.vaultetEnhanceField = function(el){
    if(!el || el.__vEnh || el.hasAttribute("data-native") || SKIP.has(el.id) || el.classList.contains("v-native-hidden")) return;
    const isDate = el.tagName === "INPUT" && el.type === "date", isMonth = el.tagName === "INPUT" && el.type === "month";
    if(el.tagName === "INPUT" && !isDate && !isMonth) return;
    el.__vEnh = true;
    const b = document.createElement("button");
    b.type = "button"; b.className = "v-fbtn v-fbtn-auto";
    b.innerHTML = '<span class="v-fbtn-v"><span class="v-fbtn-t"></span>' + CHEV + "</span>";
    if(el.id) b.dataset.for = el.id;
    if(el.name) b.dataset.name = el.name;
    el.classList.add("v-native-hidden"); el.setAttribute("aria-hidden", "true"); el.tabIndex = -1;
    el.after(b);
    let panel = null;
    const sync = () => {
      const t = b.querySelector(".v-fbtn-t");
      if(isDate) t.textContent = el.value ? vaultetDateLabel(el.value) : (el.placeholder || "ไม่ระบุวัน");
      else if(isMonth) t.textContent = el.value ? monthLabel(el.value) : "เลือกเดือน";
      else t.textContent = el.selectedOptions[0]?.textContent || "เลือก";
      b.classList.toggle("is-empty", (isDate || isMonth) ? !el.value : !el.value && !el.selectedOptions[0]?.textContent);
      b.disabled = el.disabled;
    };
    el.__vSync = sync;
    el.addEventListener("change", sync); el.addEventListener("input", sync);
    if(el.tagName === "SELECT") new MutationObserver(sync).observe(el, { childList: true, subtree: true, attributes: true, characterData: true });
    const set = v => { el.value = v; fire(el); sync(); };
    b.addEventListener("click", async () => {
      const noQuick = el.hasAttribute("data-no-quick");
      const inDialog = !!b.closest(".v-dlg");
      if(inDialog){
        if(panel){ panel.remove(); panel = null; b.setAttribute("aria-expanded", "false"); return; }
        panel = document.createElement("div"); panel.className = "v-fpanel" + (isDate ? " is-cal" : "");
        const close = () => { if(panel){ panel.remove(); panel = null; b.setAttribute("aria-expanded", "false"); b.focus(); } };
        if(isMonth) monthOptions(el.value).forEach(o => {
          const r = document.createElement("button"); r.type = "button"; r.className = "v-pick-row" + (o.value === el.value ? " is-on" : ""); r.dataset.value = o.value;
          r.innerHTML = '<span class="v-pick-main"><span class="v-pick-label"></span></span><span class="v-pick-radio" aria-hidden="true"></span>';
          r.querySelector(".v-pick-label").textContent = o.label; r.addEventListener("click", () => { set(o.value); close(); }); panel.append(r);
        });
        else if(isDate) vaultetCalendar(panel, { value: el.value, clearable: !el.required, min: el.min || "", max: el.max || "", noQuick, onPick: v => { set(v); close(); } });
        else [...el.options].forEach(o => {
          const r = document.createElement("button"); r.type = "button"; r.className = "v-pick-row" + (o.value === el.value ? " is-on" : ""); r.dataset.value = o.value;
          r.innerHTML = '<span class="v-pick-main"><span class="v-pick-label"></span></span><span class="v-pick-radio" aria-hidden="true"></span>';
          r.querySelector(".v-pick-label").textContent = o.textContent;
          r.disabled = o.disabled;
          r.addEventListener("click", () => { set(o.value); close(); });
          panel.append(r);
        });
        b.after(panel); b.setAttribute("aria-expanded", "true");
        return;
      }
      if(isMonth){
        const v = await vaultetPick({ title: titleOf(el), value: el.value, options: monthOptions(el.value) });
        if(v != null && v !== el.value) set(v);
      }else if(isDate){
        const v = await vaultetPickDate({ title: titleOf(el), value: el.value, clearable: !el.required, min: el.min || "", max: el.max || "", noQuick });
        if(v != null && v !== el.value) set(v);
      }else{
        const v = await vaultetPick({ title: titleOf(el), value: el.value, options: [...el.options].filter(o => !o.disabled).map(o => ({ value: o.value, label: o.textContent })) });
        if(v != null && v !== el.value) set(v);
      }
    });
    sync();
  };
  const SEL = "select, input[type=date], input[type=month]";
  const scan = root => { if(!root || !root.querySelectorAll) return; if(root.matches && root.matches(SEL)) vaultetEnhanceField(root); root.querySelectorAll(SEL).forEach(vaultetEnhanceField); };
  let queued = [];
  const flush = () => { const q = queued; queued = []; q.forEach(scan); };
  const start = () => {
    scan(document.body);
    new MutationObserver(ms => { ms.forEach(m => m.addedNodes.forEach(n => { if(n.nodeType === 1){ if(!queued.length) queueMicrotask(flush); queued.push(n); } })); }).observe(document.body, { childList: true, subtree: true });
  };
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();

// ---------- แจ้งผลลอยล่างจอ (รองรับ toast สั้นแบบปัด/แตะปิดได้ และปุ่มทำต่อ) ----------
// vaultetSnack("บันทึกเรียบร้อยแล้ว", { duration:2200, compact:true, dot:true })
window.vaultetSnack = function(message, opts){
  const o = opts || {};
  let el = document.getElementById("vSnack");
  if(!el){
    el = document.createElement("div"); el.id = "vSnack"; el.className = "v-snack"; el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite");
    el.innerHTML = '<span class="v-snack-dot" aria-hidden="true" hidden></span><span class="v-snack-msg"></span><button type="button" class="v-snack-act"></button>';
    document.body.append(el);
  }
  const compact = o.compact != null ? !!o.compact : !o.action;
  const dot = el.querySelector(".v-snack-dot");
  const msg = el.querySelector(".v-snack-msg"), act = el.querySelector(".v-snack-act");
  el.classList.toggle("is-compact", compact);
  if(dot) dot.hidden = !o.dot;
  msg.textContent = message;
  act.hidden = !o.action; act.textContent = o.action || "";
  act.onclick = () => { hide(); if(o.onAction) o.onAction(); };
  function hide(dir){
    clearTimeout(window.vaultetSnack._t);
    clearTimeout(window.vaultetSnack._ct);
    el.classList.remove("is-dragging");
    if(dir === "left" || dir === "right" || dir === "down"){
      el.style.transition = "transform .18s ease-out, opacity .18s ease-out";
      el.style.transform = dir === "down" ? "translate3d(0, 56px, 0)" : (dir === "right" ? "translate3d(160px, 0, 0)" : "translate3d(-160px, 0, 0)");
      el.style.opacity = "0";
      el.classList.remove("is-on");
      window.vaultetSnack._ct = setTimeout(() => {
        if(!el.classList.contains("is-on")){ el.style.transform = ""; el.style.opacity = ""; el.style.transition = ""; }
      }, 220);
    }else{
      el.style.transform = ""; el.style.opacity = ""; el.style.transition = "";
      el.classList.remove("is-on");
    }
  }
  if(!el._vSwipeBound){
    el._vSwipeBound = true;
    let active = false, pid = null, sx = 0, sy = 0, dx = 0, dy = 0, st = 0, axis = null, moved = false;
    el.addEventListener("pointerdown", e => {
      if(!el.classList.contains("is-on") || e.button > 0 || e.target.closest(".v-snack-act")) return;
      active = true; pid = e.pointerId; sx = e.clientX; sy = e.clientY; dx = 0; dy = 0; st = Date.now(); axis = null; moved = false;
      clearTimeout(window.vaultetSnack._t);
      try{ el.setPointerCapture(pid); }catch(err){}
    });
    window.addEventListener("pointermove", e => {
      if(!active || e.pointerId !== pid) return;
      dx = e.clientX - sx; dy = e.clientY - sy;
      if(!axis && Math.hypot(dx, dy) >= 7){
        axis = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
        moved = true;
        el.classList.add("is-dragging");
      }
      if(!axis) return;
      if(axis === "x"){
        const p = Math.min(1, Math.abs(dx) / 110);
        el.style.transform = `translate3d(${dx}px, 0, 0)`;
        el.style.opacity = String(Math.max(0.15, 1 - p * 0.85));
      }else{
        const ty = dy > 0 ? dy : dy * 0.18;
        const p = Math.min(1, Math.max(0, dy) / 56);
        el.style.transform = `translate3d(0, ${ty}px, 0)`;
        el.style.opacity = String(Math.max(0.15, 1 - p * 0.85));
      }
    });
    const finish = e => {
      if(!active || e.pointerId !== pid) return;
      active = false;
      try{ el.releasePointerCapture(pid); }catch(err){}
      const dt = Math.max(1, Date.now() - st);
      if(e.type !== "pointercancel"){
        if(axis === "x" && (Math.abs(dx) >= 44 || (Math.abs(dx) >= 20 && Math.abs(dx) / dt > 0.3))){
          if(el._vHide) el._vHide(dx >= 0 ? "right" : "left");
          return;
        }
        if(axis === "y" && (dy >= 26 || (dy >= 12 && dy / dt > 0.22))){
          if(el._vHide) el._vHide("down");
          return;
        }
        if(!moved && Math.hypot(dx, dy) < 8 && el.classList.contains("is-compact")){
          if(el._vHide) el._vHide();
          return;
        }
      }
      el.classList.remove("is-dragging");
      el.style.transform = ""; el.style.opacity = ""; el.style.transition = "";
      window.vaultetSnack._t = setTimeout(() => { if(el._vHide) el._vHide(); }, Math.min(el._vDur || 2200, 2000));
    };
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
  }
  clearTimeout(window.vaultetSnack._t);
  clearTimeout(window.vaultetSnack._ct);
  el.style.transform = ""; el.style.opacity = ""; el.style.transition = "";
  el.classList.remove("is-dragging", "is-on"); void el.offsetWidth; el.classList.add("is-on");
  el._vHide = hide;
  el._vDur = o.duration || (compact ? 2400 : 5000);
  window.vaultetSnack._t = setTimeout(hide, el._vDur);
  return hide;
};

// ---------- ไอคอนแทนอีโมจิ (เส้นเดียวกับไอคอนอื่นในแอป) ----------
(function(){
  const P = {
    alert:'<circle cx="12" cy="12" r="8.8"/><path d="M12 7.8v4.8"/><circle cx="12" cy="15.8" r=".95" fill="currentColor" stroke="none"/>',
    warn:'<path d="M10.4 4.3L3.1 17a1.8 1.8 0 0 0 1.6 2.7h14.6A1.8 1.8 0 0 0 20.9 17L13.6 4.3a1.8 1.8 0 0 0-3.2 0z"/><path d="M12 9.5v4"/><circle cx="12" cy="16.4" r=".95" fill="currentColor" stroke="none"/>',
    info:'<circle cx="12" cy="12" r="8.8"/><path d="M12 11.2v4.8"/><circle cx="12" cy="8.2" r=".95" fill="currentColor" stroke="none"/>',
    check:'<circle cx="12" cy="12" r="8.8"/><path d="M8.5 12.2l2.4 2.4 4.8-5"/>',
    cal:'<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M8.5 3v4M15.5 3v4"/>',
    bell:'<path d="M6.5 15.5V10.5a5.5 5.5 0 0 1 11 0v5l1.5 2H5l1.5-2z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    gear:'<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 0 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 0 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 0 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 .9-1.5V3a2 2 0 0 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 0 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5.9H21a2 2 0 0 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>',
    chart:'<rect x="4" y="12.5" width="3.8" height="7.5" rx="1.2"/><rect x="10.1" y="5" width="3.8" height="15" rx="1.2"/><rect x="16.2" y="9" width="3.8" height="11" rx="1.2"/>'
  };
  const MAP = { "🚨":"alert","⚠️":"warn","⚠":"warn","💡":"info","✅":"check","🎉":"check","🗓":"cal","📅":"cal","🔔":"bell","⚙️":"gear","⚙":"gear","📊":"chart" };
  window.vaultetIcon = function(e){
    const k = P[MAP[String(e||"").trim()] || "bell"];
    return '<svg class="v-ic" viewBox="0 0 24 24" aria-hidden="true">' + k + '</svg>';
  };
})();
