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
      else if(unpinned >= 15 && daysSince >= 7) dueReason = `มีความจำที่ยังไม่ปักหมุดสะสม ${unpinned} ข้อ — แนะนำกดจัดระเบียบ`;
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

  function buildMemoryTidyContext(memList){
    const list = Array.isArray(memList) ? memList : loadAIMemory();
    const memories = list.map((m, idx) => {
      const o = { n: idx + 1, text: m.text, kind: m.kind };
      if(m.pinned) o.pinned = true;
      if(m.expiresAt) o.expiresAt = m.expiresAt;
      o.date = String(m.updatedAt || m.createdAt || "").slice(0, 10);
      return o;
    });
    let facts = {};
    try{
      const snap = typeof buildFinancialSnapshot === "function" ? buildFinancialSnapshot() : null;
      if(snap){
        facts = {
          thisMonth: snap.thisMonth ? { month: snap.thisMonth.month || (snap.thisMonth.range && snap.thisMonth.range.start ? snap.thisMonth.range.start.slice(0, 7) : null), income: snap.thisMonth.income, expense: snap.thisMonth.expense, saving: snap.thisMonth.saving } : null,
          lastMonth: snap.lastMonth ? { month: snap.lastMonth.month || (snap.lastMonth.range && snap.lastMonth.range.start ? snap.lastMonth.range.start.slice(0, 7) : null), income: snap.lastMonth.income, expense: snap.lastMonth.expense, saving: snap.lastMonth.saving } : null,
          loans: Array.isArray(snap.loans) ? snap.loans : [],
          goals: Array.isArray(snap.goals) ? snap.goals.map(g => ({ name: g.name, target: g.targetAmount ?? g.target ?? 0, saved: g.saved })) : []
        };
      }
      facts.recentEntries = (typeof entries !== "undefined" && Array.isArray(entries) ? entries : [])
        .slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 30)
        .map(e => ({ date: e.date, type: e.type, category: e.category || "", amount: +e.amount || 0, ...(e.note ? { note: String(e.note).slice(0, 50) } : {}) }));
    }catch(e){}
    return { today: todayISO(), memories, facts };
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
          if(Array.isArray(obj.changes) || Array.isArray(obj.actions) || Array.isArray(obj.updates)) return obj;
          if(!fallback) fallback = obj;
        }
      }catch(e){}
    }
    return fallback;
  }

  function normalizeTidyOp(raw){
    const v = String(raw || "").trim().toLowerCase();
    if(v === "delete" || v === "remove") return "delete";
    if(v === "update" || v === "edit" || v === "modify" || v === "merge") return "update";
    if(v === "add" || v === "create") return "add";
    return "";
  }

  function resolveTidyTarget(c, list, byId){
    const rawNum = c.n != null ? c.n : (c.index != null ? c.index : c.num);
    if(rawNum != null && rawNum !== ""){
      const num = parseInt(String(rawNum).replace(/^#/, "").trim(), 10);
      if(Number.isInteger(num) && num >= 1 && num <= list.length) return list[num - 1];
    }
    const rawId = String(c.id != null ? c.id : (c.memoryId != null ? c.memoryId : (c.memory_id != null ? c.memory_id : ""))).trim();
    if(!rawId) return null;
    const direct = byId.get(rawId);
    if(direct) return direct;
    const numMatch = rawId.match(/^#?(\d+)$/);
    if(numMatch){
      const num = parseInt(numMatch[1], 10);
      if(Number.isInteger(num) && num >= 1 && num <= list.length) return list[num - 1];
    }
    return null;
  }

  function resolveTidyKind(c, op, target){
    const k = String(c.kind || "").trim().toLowerCase();
    const exp = isValidMemDate(c.expiresAt) ? String(c.expiresAt) : null;
    if(k === "evergreen") return { kind: "evergreen", expiresAt: null };
    if(k === "temp" || exp) return { kind: "temp", expiresAt: exp };
    if(op === "update" && target) return { kind: target.kind === "temp" ? "temp" : "evergreen", expiresAt: target.kind === "temp" ? (target.expiresAt || null) : null };
    return { kind: "evergreen", expiresAt: null };
  }

  function inspectTidyOutcome(rawChanges, currentMem){
    if(!Array.isArray(rawChanges)) return { changes: [], invalidCount: 0 };
    const list = Array.isArray(currentMem) ? currentMem : [];
    const today = todayISO();
    const byId = new Map(list.map(m => [m.id, m]));
    const seenIds = new Set();
    const out = [];
    let invalidCount = 0;
    for(const c of rawChanges){
      if(!c || typeof c !== "object"){ invalidCount++; continue; }
      const op = normalizeTidyOp(c.op || c.action || c.type);
      if(!op){ invalidCount++; continue; }
      const reason = String(c.reason || "").trim().slice(0, 140);
      if(op === "delete" || op === "update"){
        const target = resolveTidyTarget(c, list, byId);
        if(!target){ invalidCount++; continue; }
        if(target.pinned || seenIds.has(target.id)) continue; // ป้องกันข้อที่ปักหมุดทุกกรณี
        if(op === "delete"){
          seenIds.add(target.id);
          out.push({ op: "delete", id: target.id, oldText: target.text, reason });
          continue;
        }
        const rawText = String(c.text != null ? c.text : (c.newText != null ? c.newText : "")).trim();
        const text = (rawText || target.text).slice(0, 300);
        const { kind, expiresAt } = resolveTidyKind(c, "update", target);
        if(text === target.text && kind === target.kind && (expiresAt || null) === (target.expiresAt || null)) continue;
        seenIds.add(target.id);
        out.push({ op: "update", id: target.id, oldText: target.text, text, kind, expiresAt, reason });
      }else{
        const text = String(c.text != null ? c.text : (c.newText != null ? c.newText : "")).trim().slice(0, 300);
        if(!text){ invalidCount++; continue; }
        const { kind, expiresAt } = resolveTidyKind(c, "add", null);
        if(kind === "temp" && expiresAt && today > expiresAt) continue;
        out.push({ op: "add", text, kind, expiresAt, reason });
      }
      if(out.length >= 30) break;
    }
    return { changes: out, invalidCount };
  }

  function sanitizeTidyChanges(rawChanges, currentMem){
    return inspectTidyOutcome(rawChanges, currentMem).changes;
  }

  function applyTidyChanges(selectedChanges){
    if(!Array.isArray(selectedChanges) || !selectedChanges.length) return;
    let mem = loadAIMemory();
    const now = new Date().toISOString();
    selectedChanges.forEach(c => {
      if(c.op === "update"){
        const target = mem.find(m => m.id === c.id);
        if(!target || target.pinned || (c.oldText && target.text !== c.oldText)) return;
        target.text = c.text;
        target.kind = c.kind === "temp" ? "temp" : "evergreen";
        target.expiresAt = target.kind === "temp" ? (isValidMemDate(c.expiresAt) ? c.expiresAt : null) : null;
        target.updatedAt = now;
      }else if(c.op === "delete"){
        mem = mem.filter(m => m.pinned || m.id !== c.id || (c.oldText && m.text !== c.oldText));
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
          if(c.text === c.oldText){
            const nw = document.createElement("div");
            nw.className = "v-tidy-new";
            nw.textContent = c.text;
            body.append(nw);
          }else{
            const old = document.createElement("div");
            old.className = "v-tidy-old";
            old.textContent = c.oldText;
            const nw = document.createElement("div");
            nw.className = "v-tidy-new";
            nw.innerHTML = ARROW_SVG + "<span></span>";
            nw.querySelector("span").textContent = c.text;
            body.append(old, nw);
          }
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
      ? { temperature: 0.1, maxOutputTokens: 8192, responseMimeType: "application/json" }
      : { temperature: 0.1, maxOutputTokens: 8192 };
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
        1, { kind: "chat" }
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
      const ctxData = buildMemoryTidyContext(mem);
      const prompt = [
        "คุณคือผู้ช่วยจัดระเบียบความจำระยะยาว (Memory) ของแอปการเงิน Vaultet",
        "หมายเหตุสำคัญ: ความจำเดิมทั้งหมดถูกตั้งค่าเริ่มต้นเป็น \"kind\":\"evergreen\" โดยยังไม่เคยคัดแยกประเภทมาก่อน ให้ไล่ตรวจทุกข้อจริงจังเทียบกับ today และ facts ตามเกณฑ์ 4 ข้อนี้:",
        "1) เลยเวลาหรือทำเสร็จแล้ว → op=\"delete\": ข้อที่อ้างเดือนก่อนหรือใช้คำว่า \"ในเดือนนี้\" จากเดือนที่เก่ากว่า today, หรือเงินเข้า/ทำเสร็จแล้วตาม facts",
        "2) ซ้ำซ้อนหรือทับกัน → op=\"delete\" ข้อเก่าที่เนื้อหาถูกข้อใหม่กว่าครอบคลุมแล้ว (หรือ update รวมเข้าข้อหลัก)",
        "3) เรื่องรายเดือนหรือชั่วคราวที่ยังเป็น evergreen → op=\"update\" เปลี่ยนเป็น kind=\"temp\" พร้อม expiresAt=\"YYYY-MM-DD\" (เช่น แผนรายเดือน, รอเงินเข้า, เหตุการณ์ที่มีกำหนดเวลา โดยเผื่อวันหมดอายุหลังจบเหตุการณ์ ~5-10 วัน เช่น เดือน ธ.ค. 2026 ให้หมด 2027-01-05)",
        "4) ข้อเดียวปนกฎถาวรกับเรื่องเฉพาะเดือน → op=\"update\" เหลือเฉพาะกฎถาวร (kind=\"evergreen\") และ op=\"add\" ส่วนเฉพาะเดือนเป็น kind=\"temp\" ถ้ายังจำเป็นต้องจำ",
        "กฎเหล็ก: รายการที่ pinned: true ห้ามเสนอ delete หรือ update โดยเด็ดขาด · ห้ามแต่งตัวเลขที่ไม่มีใน memories/facts · ข้อที่เป็นกฎถาวรชัดเจนและไม่ซ้ำไม่ต้องส่งมา",
        "ตอบเป็น JSON ล้วนโดยใช้เลขข้อ \"n\" (1-based ตามข้อมูล memories) รูปแบบ:",
        "{\"summary\":\"สรุปสั้น 1 ประโยคภาษาไทย\",\"changes\":[{\"op\":\"delete|update|add\",\"n\":1,\"text\":\"ข้อความ(ใส่เฉพาะถ้าแก้หรือเพิ่ม)\",\"kind\":\"evergreen|temp\",\"expiresAt\":\"YYYY-MM-DD หรือ null\",\"reason\":\"เหตุผลสั้นๆ ภาษาไทย\"}]}",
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
    const rawList = Array.isArray(out.parsed.changes) ? out.parsed.changes
      : (Array.isArray(out.parsed.actions) ? out.parsed.actions
      : (Array.isArray(out.parsed.updates) ? out.parsed.updates : []));
    const { changes, invalidCount } = inspectTidyOutcome(rawList, mem);
    if(!changes.length){
      if(invalidCount > 0){
        const msg = `AI เสนอแก้ ${rawList.length} ข้อ แต่รูปแบบคำตอบไม่ตรง ลองกดอีกครั้ง`;
        setTidyStatus("err", msg);
        showToast(msg);
        return;
      }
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
