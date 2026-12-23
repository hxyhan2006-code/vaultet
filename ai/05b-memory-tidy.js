// Vaultet — ai/05b-memory-tidy.js : ปุ่ม "จัดระเบียบด้วย AI" ตรวจความจำเก่า/ซ้ำ/หมดเวลา พร้อมสถานะในหน้า เตือนเมื่อถึงรอบ และยืนยันก่อนแก้จริง
(function(){
  let tidyBusy = false;
  const AI_MEMORY_TIDY_AT_KEY = "vaultet_ai_memory_tidy_at_v1";
  const CHK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12.5l4.2 4.2L18.5 7.5"/></svg>';
  const ARROW_SVG = '<svg class="v-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  function getLastMemoryTidyAt(){ try{ return localStorage.getItem(AI_MEMORY_TIDY_AT_KEY) || ""; }catch(e){ return ""; } }
  function markMemoryTidiedNow(){ try{ localStorage.setItem(AI_MEMORY_TIDY_AT_KEY, new Date().toISOString()); }catch(e){} }
  function getMemoryTidyState(mem){
    const list = Array.isArray(mem) ? mem : (typeof loadAIMemory === "function" ? loadAIMemory() : []);
    const lastAt = getLastMemoryTidyAt();
    const unpinned = list.filter(m => !m.pinned).length;
    const lastMs = lastAt ? Date.parse(lastAt) : NaN;
    const daysSince = Number.isFinite(lastMs) ? Math.floor((Date.now() - lastMs) / 86400000) : Infinity;
    let dueReason = "";
    if(list.length >= 4 && unpinned >= 1){
      if(!lastAt && list.length >= 6) dueReason = "ยังไม่เคยจัดระเบียบ — กดครั้งแรกเพื่อแยกถาวรและวันหมดอายุของเดิม";
      else if(daysSince >= 30) dueReason = "จัดระเบียบล่าสุดเกิน 30 วันแล้ว — แนะนำกดตรวจอีกครั้ง";
      else if(unpinned >= 15) dueReason = `มีความจำที่ยังไม่ปักหมุดสะสม ${unpinned} ข้อ — แนะนำกดจัดระเบียบ`;
    }
    return { lastAt, unpinned, daysSince, due: !!dueReason, dueReason };
  }
  function setTidyStatus(kind, message){
    const el = document.getElementById("aiMemoryTidyStatus");
    if(!el) return;
    if(!message){ el.hidden = true; el.className = "v-mem-note"; el.innerHTML = ""; return; }
    el.hidden = false;
    el.className = "v-mem-note" + (kind ? " is-" + kind : "");
    if(kind === "busy"){
      el.innerHTML = '<span class="v-mem-spin" aria-hidden="true"></span><span></span>';
      el.querySelector("span:last-child").textContent = message;
    }else{
      el.textContent = message;
    }
  }
  function syncMemoryTidyHint(mem){
    const st = getMemoryTidyState(mem);
    const btn = document.getElementById("tidyAiMemoryBtn");
    if(btn) btn.classList.toggle("is-due", st.due);
    if(tidyBusy) return st;
    if(st.due) setTidyStatus("hint", st.dueReason);
    else setTidyStatus("", "");
    return st;
  }

  function fmtMemDate(iso){
    if(typeof memoryExpiryLabel === "function") return memoryExpiryLabel(iso);
    if(!isValidMemDate(iso)) return "";
    const [y, m, d] = iso.split("-").map(Number);
    const ms = typeof THAI_MONTHS_SHORT !== "undefined" ? THAI_MONTHS_SHORT[m - 1] : m + "";
    return `${d} ${ms}` + (y !== new Date().getFullYear() ? " " + String(y + 543).slice(-2) : "");
  }

  function buildMemoryTidyContext(){
    let facts = {};
    try{
      const snap = typeof buildFinancialSnapshot === "function" ? buildFinancialSnapshot() : null;
      if(snap){
        facts = {
          thisMonth: snap.thisMonth ? { month: snap.thisMonth.month, income: snap.thisMonth.income, expense: snap.thisMonth.expense, saving: snap.thisMonth.saving } : null,
          lastMonth: snap.lastMonth ? { month: snap.lastMonth.month, income: snap.lastMonth.income, expense: snap.lastMonth.expense, saving: snap.lastMonth.saving } : null,
          loans: Array.isArray(snap.loans) ? snap.loans : [],
          goals: Array.isArray(snap.goals) ? snap.goals.map(g => ({ name: g.name, target: g.target, saved: g.saved })) : []
        };
      }
      facts.recentEntries = (typeof entries !== "undefined" && Array.isArray(entries) ? entries : [])
        .slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 30)
        .map(e => ({ date: e.date, type: e.type, category: e.category || "", amount: +e.amount || 0, ...(e.note ? { note: String(e.note).slice(0, 50) } : {}) }));
    }catch(e){}
    return { today: todayISO(), memories: formatMemoryForPrompt(loadAIMemory()), facts };
  }

  function collectTidyText(data){
    const parts = data?.candidates?.[0]?.content?.parts;
    if(!Array.isArray(parts)) return "";
    const main = parts.filter(p => typeof p?.text === "string" && !p.thought);
    const chosen = main.length ? main : parts.filter(p => typeof p?.text === "string");
    return chosen.map(p => p.text).join("\n").trim();
  }

  function parseTidyJson(rawText){
    const s = String(rawText || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    if(!s) return null;
    try{ const whole = JSON.parse(s); if(whole && typeof whole === "object") return whole; }catch(e){}
    const start = s.indexOf("{"), end = s.lastIndexOf("}");
    if(start >= 0 && end > start){
      try{ const sliced = JSON.parse(s.slice(start, end + 1)); if(sliced && typeof sliced === "object") return sliced; }catch(e){}
    }
    // ถอดก้อน JSON ที่สมดุลจากท้ายข้อความ (กันกรณีมีปีกกาหลงมาก่อนหน้า)
    const cands = [];
    for(let i = 0; i < s.length; i++){
      if(s[i] !== "{") continue;
      let depth = 0, inStr = false, esc = false;
      for(let j = i; j < s.length; j++){
        const ch = s[j];
        if(inStr){ if(esc) esc = false; else if(ch === "\\") esc = true; else if(ch === '"') inStr = false; continue; }
        if(ch === '"'){ inStr = true; continue; }
        if(ch === "{") depth++;
        else if(ch === "}"){ depth--; if(depth === 0){ cands.push(s.slice(i, j + 1)); break; } }
      }
    }
    let fallback = null;
    for(let i = cands.length - 1; i >= 0; i--){
      try{
        const obj = JSON.parse(cands[i]);
        if(obj && typeof obj === "object"){
          if(Array.isArray(obj.changes)) return obj;
          if(!fallback) fallback = obj;
        }
      }catch(e){}
    }
    return fallback;
  }

  function sanitizeTidyChanges(rawChanges, currentMem){
    if(!Array.isArray(rawChanges)) return [];
    const today = todayISO();
    const byId = new Map((Array.isArray(currentMem) ? currentMem : []).map(m => [m.id, m]));
    const seenIds = new Set();
    const out = [];
    for(const c of rawChanges){
      if(!c || typeof c !== "object") continue;
      const op = String(c.op || "").trim().toLowerCase();
      if(op !== "delete" && op !== "update" && op !== "add") continue;
      const reason = String(c.reason || "").trim().slice(0, 140);
      if(op === "delete" || op === "update"){
        const id = String(c.id || "").trim();
        const target = byId.get(id);
        if(!target || target.pinned || seenIds.has(id)) continue; // ป้องกันข้อที่ปักหมุดทุกกรณี
        if(op === "delete"){
          seenIds.add(id);
          out.push({ op: "delete", id, oldText: target.text, reason });
          continue;
        }
        const text = String(c.text || "").trim().slice(0, 300);
        if(!text) continue;
        const kind = c.kind === "temp" ? "temp" : "evergreen";
        const expiresAt = (kind === "temp" && isValidMemDate(c.expiresAt)) ? String(c.expiresAt) : null;
        if(text === target.text && kind === target.kind && (expiresAt || null) === (target.expiresAt || null)) continue;
        seenIds.add(id);
        out.push({ op: "update", id, oldText: target.text, text, kind, expiresAt, reason });
      }else{
        const text = String(c.text || "").trim().slice(0, 300);
        if(!text) continue;
        const kind = c.kind === "temp" ? "temp" : "evergreen";
        const expiresAt = (kind === "temp" && isValidMemDate(c.expiresAt)) ? String(c.expiresAt) : null;
        if(kind === "temp" && expiresAt && today > expiresAt) continue;
        out.push({ op: "add", text, kind, expiresAt, reason });
      }
      if(out.length >= 30) break;
    }
    return out;
  }

  function applyTidyChanges(selectedChanges){
    if(!Array.isArray(selectedChanges) || !selectedChanges.length) return;
    let mem = loadAIMemory();
    const now = new Date().toISOString();
    selectedChanges.forEach(c => {
      if(c.op === "update"){
        const target = mem.find(m => m.id === c.id);
        if(!target || target.pinned) return;
        target.text = c.text;
        target.kind = c.kind === "temp" ? "temp" : "evergreen";
        target.expiresAt = target.kind === "temp" ? (isValidMemDate(c.expiresAt) ? c.expiresAt : null) : null;
        target.updatedAt = now;
      }else if(c.op === "delete"){
        mem = mem.filter(m => m.pinned || m.id !== c.id);
      }else if(c.op === "add"){
        const key = normalizeMemoryKey(c.text);
        if(mem.some(m => normalizeMemoryKey(m.text) === key)) return;
        const kind = c.kind === "temp" ? "temp" : "evergreen";
        mem.push({
          id: makeId(), text: c.text, createdAt: now, kind,
          expiresAt: kind === "temp" ? (isValidMemDate(c.expiresAt) ? c.expiresAt : null) : null,
          pinned: false
        });
      }
    });
    saveAIMemory(mem);
    if(typeof renderAIMemoryList === "function") renderAIMemoryList();
  }

  function showTidyPreviewDialog(summary, changes){
    return window.__vaultetShow(ctx => {
      ctx.cancelValue = null;
      const box = ctx.box;
      box.classList.add("v-tidy-dlg");
      const title = document.createElement("h2");
      title.className = "v-dlg-title";
      title.textContent = "ข้อเสนอจัดระเบียบความจำ";
      box.append(title);
      if(summary){
        const p = document.createElement("p");
        p.className = "v-dlg-msg";
        p.textContent = summary;
        box.append(p);
      }
      const list = document.createElement("div");
      list.className = "v-tidy-list";
      const picked = changes.map(() => true);
      const okBtn = document.createElement("button");
      const syncBtn = () => {
        const n = picked.filter(Boolean).length;
        okBtn.textContent = `ใช้ที่เลือก (${n} ข้อ)`;
        okBtn.disabled = n === 0;
      };
      changes.forEach((c, idx) => {
        const item = document.createElement("button");
        item.type = "button";
        item.className = "v-tidy-item is-on";
        item.setAttribute("aria-pressed", "true");
        const chk = document.createElement("span");
        chk.className = "v-tidy-chk";
        chk.innerHTML = CHK_SVG;
        const body = document.createElement("div");
        body.className = "v-tidy-body";
        const top = document.createElement("div");
        top.className = "v-tidy-top";
        const badge = document.createElement("span");
        badge.className = "v-tidy-badge " + (c.op === "delete" ? "is-del" : c.op === "update" ? "is-upd" : "is-add");
        badge.textContent = c.op === "delete" ? "ลบ" : c.op === "update" ? "ปรับปรุง" : "แยกเพิ่ม";
        top.append(badge);
        if(c.op !== "delete"){
          const tag = document.createElement("span");
          tag.className = "v-mem-tag" + (c.kind === "temp" ? " is-temp" : "");
          tag.textContent = c.kind === "temp" ? ("ชั่วคราว" + (c.expiresAt ? " · หมด " + fmtMemDate(c.expiresAt) : "")) : "ถาวร";
          top.append(tag);
        }
        body.append(top);
        if(c.op === "delete"){
          const old = document.createElement("div");
          old.className = "v-tidy-old";
          old.textContent = c.oldText;
          body.append(old);
        }else if(c.op === "update"){
          const old = document.createElement("div");
          old.className = "v-tidy-old";
          old.textContent = c.oldText;
          const nw = document.createElement("div");
          nw.className = "v-tidy-new";
          nw.innerHTML = ARROW_SVG + "<span></span>";
          nw.querySelector("span").textContent = c.text;
          body.append(old, nw);
        }else{
          const nw = document.createElement("div");
          nw.className = "v-tidy-new";
          nw.textContent = c.text;
          body.append(nw);
        }
        if(c.reason){
          const why = document.createElement("div");
          why.className = "v-tidy-why";
          why.textContent = c.reason;
          body.append(why);
        }
        item.append(chk, body);
        item.addEventListener("click", () => {
          picked[idx] = !picked[idx];
          item.classList.toggle("is-on", picked[idx]);
          item.setAttribute("aria-pressed", picked[idx] ? "true" : "false");
          syncBtn();
        });
        list.append(item);
      });
      box.append(list);
      const actions = document.createElement("div");
      actions.className = "v-dlg-actions";
      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = "v-dlg-cancel";
      cancelBtn.textContent = "ยกเลิก";
      cancelBtn.addEventListener("click", () => ctx.close(null));
      okBtn.type = "button";
      okBtn.className = "v-dlg-ok";
      okBtn.addEventListener("click", () => ctx.close(changes.filter((_, i) => picked[i])));
      syncBtn();
      actions.append(cancelBtn, okBtn);
      box.append(actions);
    });
  }

  async function requestTidyOnce(prompt, useJsonMode){
    const gc = useJsonMode
      ? { temperature: 0.1, maxOutputTokens: 4096, responseMimeType: "application/json" }
      : { temperature: 0.1, maxOutputTokens: 4096 };
    let res;
    try{
      res = await fetchGeminiWithRetry(
        apiKey => `https://generativelanguage.googleapis.com/v1beta/models/${aiModelId()}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: gc
          })
        },
        1, { kind: "small" }
      );
    }catch(e){ return { ok: false, status: 0, parsed: null, errKind: "network" }; }
    if(!res || !res.ok) return { ok: false, status: (res && res.status) || 0, parsed: null, errKind: "http" };
    let data = null;
    try{ data = await res.json(); }catch(e){ return { ok: false, status: res.status || 0, parsed: null, errKind: "parse" }; }
    const raw = collectTidyText(data);
    const parsed = parseTidyJson(raw);
    if(!parsed) return { ok: false, status: res.status || 0, parsed: null, errKind: "parse" };
    return { ok: true, status: res.status || 200, parsed, errKind: "" };
  }

  async function runAiMemoryTidy(triggerBtn){
    if(tidyBusy) return;
    const pruned = pruneExpiredAIMemory();
    if(pruned.removed > 0 && typeof renderAIMemoryList === "function") renderAIMemoryList();
    const mem = loadAIMemory();
    if(!mem.length){
      const msg = pruned.removed ? `ล้างความจำหมดอายุออกแล้ว ${pruned.removed} ข้อ` : "ยังไม่มีความจำให้จัดระเบียบ";
      setTidyStatus("ok", msg);
      showToast(msg);
      return;
    }
    if(typeof aiAvailable !== "function" || !aiAvailable()){
      setTidyStatus("err", "ยังไม่ได้ตั้งค่าคีย์ AI — ไปตั้งค่าที่ ตั้งค่า → Gemini API Key หรือ OpenRouter");
      showToast("ยังไม่ได้ตั้งค่าคีย์ AI");
      return;
    }
    tidyBusy = true;
    const btn = triggerBtn || document.getElementById("tidyAiMemoryBtn");
    const span = btn ? btn.querySelector("span") : null;
    const oldLabel = span ? span.textContent : "";
    if(btn){ btn.disabled = true; btn.classList.add("is-busy"); btn.classList.remove("is-due"); }
    if(span) span.textContent = "กำลังตรวจ...";
    setTidyStatus("busy", `กำลังให้ AI ตรวจความจำทั้ง ${mem.length} ข้อ...`);
    let out = { ok: false, status: 0, parsed: null, errKind: "network" };
    try{
      const ctxData = buildMemoryTidyContext();
      const prompt = [
        "คุณคือผู้ช่วยจัดระเบียบความจำระยะยาว (Memory) ของแอปการเงิน Vaultet",
        "ตรวจรายการ memories เทียบกับ today และ facts (ข้อมูลการเงินจริง) แล้วเสนอเฉพาะรายการที่ควรปรับปรุง:",
        "1) ลบข้อที่เลยกำหนดเวลาไปแล้ว ทำเสร็จแล้วตาม facts หรือซ้ำซ้อนกับข้ออื่น",
        "2) รวม/ปรับปรุงข้อที่ทับซ้อนหรือยังไม่ได้แยกประเภท ให้ติด kind = \"evergreen\" (ถาวร เช่น นิสัย คำเรียกเฉพาะ กติกาประจำ เป้าหมายยาว) หรือ \"temp\" พร้อม expiresAt (YYYY-MM-DD เผื่อหลังจบเหตุการณ์เล็กน้อย เช่น แผนเดือน ธ.ค. 2026 ให้หมด 2027-01-05)",
        "3) ถ้าข้อเดียวปนทั้งกฎถาวรและเรื่องเฉพาะเดือน สามารถ update ให้เหลือส่วนหลักและ add แยกอีกข้อได้",
        "4) กฎเหล็ก: รายการที่ pinned: true ห้ามเสนอ delete หรือ update โดยเด็ดขาด",
        "5) ห้ามแต่งตัวเลขหรือข้อมูลที่ไม่มีใน memories/facts และถ้าข้อไหนยังดีอยู่แล้วไม่ต้องส่งมา",
        "ตอบเป็น JSON ล้วนรูปแบบ: {\"summary\":\"สรุปสั้น 1 ประโยคภาษาไทย\",\"changes\":[{\"op\":\"delete|update|add\",\"id\":\"idเดิม(เฉพาะdelete/update)\",\"text\":\"ข้อความใหม่(เฉพาะupdate/add)\",\"kind\":\"evergreen|temp\",\"expiresAt\":\"YYYY-MM-DD หรือ null\",\"reason\":\"เหตุผลสั้นๆ ภาษาไทย\"}]}",
        "",
        JSON.stringify(ctxData)
      ].join("\n");
      out = await requestTidyOnce(prompt, true);
      if(!out.ok && out.errKind !== "network"){
        const out2 = await requestTidyOnce(prompt, false);
        if(out2.ok || !out.status) out = out2;
      }
    }catch(e){ out = { ok: false, status: 0, parsed: null, errKind: "network" }; }
    finally{
      tidyBusy = false;
      if(btn){ btn.disabled = !loadAIMemory().length; btn.classList.remove("is-busy"); }
      if(span && oldLabel) span.textContent = oldLabel;
    }
    if(!out.ok){
      let errMsg = "ตรวจความจำไม่สำเร็จ" + (out.status ? ` (รหัส ${out.status})` : "") + " ลองใหม่อีกครั้ง";
      if(out.errKind === "network") errMsg = "เชื่อมต่อ AI ไม่ได้ เช็กอินเทอร์เน็ตแล้วลองใหม่";
      else if(out.status === 400 || out.status === 401 || out.status === 403) errMsg = `คีย์ AI ใช้ไม่ได้หรือถูกปฏิเสธ (รหัส ${out.status})`;
      else if(out.status === 429 || out.status === 503) errMsg = `โควต้า AI เต็มหรือระบบยุ่งชั่วคราว (รหัส ${out.status}) ลองใหม่ภายหลัง`;
      else if(out.errKind === "parse") errMsg = "AI ตอบกลับไม่ครบหรือผิดรูปแบบ ลองกดอีกครั้ง";
      setTidyStatus("err", errMsg);
      showToast(errMsg);
      return;
    }
    const changes = sanitizeTidyChanges(out.parsed.changes, mem);
    if(!changes.length){
      markMemoryTidiedNow();
      if(typeof renderAIMemoryList === "function") renderAIMemoryList();
      const msg = pruned.removed ? `ล้างหมดอายุแล้ว ${pruned.removed} ข้อ · ที่เหลือเรียบร้อยดี` : "ตรวจแล้ว ความจำเรียบร้อยดี ไม่มีรายการที่ต้องแก้";
      setTidyStatus("ok", msg);
      showToast(msg);
      return;
    }
    setTidyStatus("", "");
    const picked = await showTidyPreviewDialog(String(out.parsed.summary || "").trim().slice(0, 180), changes);
    if(picked && picked.length){
      markMemoryTidiedNow();
      applyTidyChanges(picked);
      const msg = `จัดระเบียบความจำแล้ว ${picked.length} รายการ`;
      setTidyStatus("ok", msg);
      showToast(msg);
    }else{
      syncMemoryTidyHint(loadAIMemory());
    }
  }

  window.getMemoryTidyState = getMemoryTidyState;
  window.syncMemoryTidyHint = syncMemoryTidyHint;
  window.runAiMemoryTidy = runAiMemoryTidy;
  window.sanitizeTidyChanges = sanitizeTidyChanges;
  window.applyTidyChanges = applyTidyChanges;
})();
