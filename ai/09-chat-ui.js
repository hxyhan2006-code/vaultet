// Vaultet — ai/09-chat-ui.js : รายการแชททั้งหมด และหน้าจอแชท
// (แยกจาก ai.js เดิม — โหลดเรียงตามเลขไฟล์ ทุกไฟล์ใช้ตัวแปร/ฟังก์ชันร่วมกันแบบ global)
// ===== รายการแชททั้งหมด (หลายแชทแบบ ChatGPT/Gemini) =====
function renderAiChatList(){
  const el = document.getElementById("aiChatListBody");
  const data = loadAllChats();
  const sorted = [...data.chats].sort((a,b) => (b.updatedAt||"").localeCompare(a.updatedAt||""));
  el.innerHTML = sorted.map(c => {
    const title = c.title || chatTitleFrom(c.messages) || "แชทใหม่";
    const isActive = c.id === data.activeId;
    return `
    <div class="ai-chat-list-row${isActive ? " active" : ""}" data-id="${c.id}">
      <div class="ai-chat-list-info">
        <span class="ai-chat-list-title">${escapeHtml(title)}</span>
        <span class="ai-chat-list-meta">${c.messages.length} ข้อความ · ${chatTimeLabel(c.updatedAt)}</span>
      </div>
      <button class="icon-btn ai-icon-btn delete-ai-chat-btn" data-id="${c.id}" aria-label="ลบแชทนี้">${ICON_TRASH}</button>
    </div>`;
  }).join("");

  el.querySelectorAll(".ai-chat-list-row").forEach(row => {
    row.addEventListener("click", (e) => {
      if(e.target.closest(".delete-ai-chat-btn")) return;
      switchToChat(row.dataset.id);
      renderAiChatBubbles();
      document.getElementById("aiChatListOverlay").classList.remove("open");
      document.getElementById("aiAnalystOverlay").classList.add("open");
      clearAiChatUnread();
    });
  });
  el.querySelectorAll(".delete-ai-chat-btn").forEach(btn => {
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      if(!(await vaultetAsk("ลบ", "ลบแชทนี้ทั้งหมดใช่ไหม? กู้คืนไม่ได้", true))) return;
      deleteChat(btn.dataset.id);
      renderAiChatList();
      renderAiChatBubbles();
      showToast("ลบแชทแล้ว");
    });
  });
}
document.getElementById("aiChatHistoryBtn").addEventListener("click", (e) => {
  e.stopPropagation();
  renderAiChatList();
  document.getElementById("aiChatListOverlay").classList.add("open");
});
document.getElementById("closeAiChatListBtn").addEventListener("click", () => {
  document.getElementById("aiChatListOverlay").classList.remove("open");
});
document.getElementById("aiChatListOverlay").addEventListener("click", () => {
  document.getElementById("aiChatListOverlay").classList.remove("open");
});
document.getElementById("newAiChatBtn").addEventListener("click", () => {
  aiRequestState = null; aiChatBusy = false;
  if(aiChatAbortController){ aiChatAbortController.abort(); aiChatAbortController = null; }
  if(typeof hideAiChatTyping === "function") hideAiChatTyping();
  if(typeof setAiChatSendBtnState === "function") setAiChatSendBtnState(false);
  const inp = document.getElementById("aiChatInput"); if(inp) inp.disabled = false;
  aiChatEditingIndex = null;
  if(window.__vaultetSyncChatChrome) window.__vaultetSyncChatChrome();
  createNewChat();
  renderAiChatBubbles();
  document.getElementById("aiChatListOverlay").classList.remove("open");
  document.getElementById("aiAnalystOverlay").classList.add("open");
  clearAiChatUnread();
  document.getElementById("aiChatError").style.display = "none";
});

function startEditMessage(idx){
  const msg = loadAIChatHistory()[idx];
  if(!msg) return;
  const inp = document.getElementById("aiChatInput");
  inp.value = msg.text;
  inp.dispatchEvent(new Event("input", { bubbles: true }));
  aiChatEditingIndex = idx; // ตอนกดส่ง จะตัดประวัติตั้งแต่ข้อความนี้ (รวมคำตอบเดิมหลังจากนี้) ออกก่อนส่งใหม่
  if(window.__vaultetSyncChatChrome) window.__vaultetSyncChatChrome();
  inp.focus();
}
function copyMessageText(text, btn){
  const done = () => {
    if(btn){ btn.classList.add("is-copied"); clearTimeout(btn._copyT); btn._copyT = setTimeout(() => btn.classList.remove("is-copied"), 1200); }
    showToast("คัดลอกแล้ว");
  };
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(done).catch(() => {});
  }
}
function openUserMsgMenu(bubble, idx){
  const msg = loadAIChatHistory()[idx];
  if(!msg) return;
  document.querySelectorAll(".v-aimenu-pop-back").forEach(x => x.remove());
  const back = document.createElement("div"); back.className = "v-aimenu-pop-back";
  const pop = document.createElement("div"); pop.className = "v-aimenu-pop"; pop.dataset.msgPop = "1"; pop.setAttribute("role", "menu");
  const onEsc = e => { if(e.key === "Escape") closePop(); };
  const closePop = () => { document.removeEventListener("keydown", onEsc); back.remove(); };
  const svgIc = p => '<svg class="v-ic" viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>';
  const IC_ED = '<path d="M4.5 19.5h3.8L18.8 9a1.8 1.8 0 0 0 0-2.6l-1.2-1.2a1.8 1.8 0 0 0-2.6 0L4.5 15.7z"/><path d="M13.5 6.8l3.7 3.7"/>';
  const IC_CP = '<rect x="8.5" y="8.5" width="11" height="11" rx="2.4"/><path d="M15.5 8.5V6.6a2.1 2.1 0 0 0-2.1-2.1H6.6a2.1 2.1 0 0 0-2.1 2.1v6.8a2.1 2.1 0 0 0 2.1 2.1h1.9"/>';
  const mk = (icon, label, fn) => {
    const x = document.createElement("button"); x.type = "button"; x.className = "v-aimenu-pop-row"; x.setAttribute("role", "menuitem");
    x.innerHTML = svgIc(icon) + "<span></span>"; x.querySelector("span").textContent = label;
    x.addEventListener("click", () => { closePop(); fn(); });
    return x;
  };
  pop.append(
    mk(IC_ED, "แก้ไข", () => startEditMessage(idx)),
    mk(IC_CP, "คัดลอก", () => copyMessageText(msg.text))
  );
  back.append(pop); document.body.append(back);
  back.addEventListener("click", closePop);
  back.addEventListener("contextmenu", e => e.preventDefault());
  document.addEventListener("keydown", onEsc);
  try{ const sel = window.getSelection && window.getSelection(); if(sel) sel.removeAllRanges(); }catch(e){}
  const r = bubble.getBoundingClientRect(), w = pop.offsetWidth || 220, h = pop.offsetHeight || 110;
  const topBelow = r.bottom + 8, topAbove = r.top - h - 8;
  const top = topBelow + h <= window.innerHeight - 12 ? topBelow : Math.max(12, topAbove);
  pop.style.left = Math.max(12, Math.min(r.right - w, window.innerWidth - w - 12)) + "px";
  pop.style.top = Math.max(12, Math.min(top, window.innerHeight - h - 12)) + "px";
  if(navigator.vibrate) try{ navigator.vibrate(12); }catch(e){}
}

// คลิกปุ่ม แก้ไข/คัดลอก/ตอบใหม่ บนแต่ละข้อความ (event delegation — ปุ่มถูกสร้างใหม่ทุกครั้งที่ render)
document.getElementById("aiAnalystBody").addEventListener("click", (e) => {
  const actionBtn = e.target.closest("[data-action]");
  if(!actionBtn) return;
  const idx = parseInt(actionBtn.dataset.idx, 10);
  const action = actionBtn.dataset.action;
  const history = loadAIChatHistory();
  const msg = history[idx];
  if(!msg) return;

  if(action === "copy"){ copyMessageText(msg.text, actionBtn); return; }
  if(action === "edit"){ startEditMessage(idx); return; }
  if(action === "regenerate"){
    if(aiChatBusy){ showToast("AI กำลังตอบอยู่ รอสักครู่หรือกดหยุดก่อน", { tone: "info" }); return; }
    if(idx < 1) return;
    const beforeThisReply = history.slice(0, idx); // ตัดคำตอบเดิม (idx) ออก เหลือแค่ก่อนหน้า
    const lastUserMsg = beforeThisReply[beforeThisReply.length - 1];
    if(!lastUserMsg || lastUserMsg.role !== "user") return;
    regenerateLastReply(beforeThisReply.slice(0, -1), lastUserMsg.text);
    return;
  }
});

// กดค้าง / คลิกขวา ที่ฟองข้อความฝั่งเรา → เมนู แก้ไข / คัดลอก
(()=>{
  const body = document.getElementById("aiAnalystBody");
  if(!body) return;
  let timer = 0, sx = 0, sy = 0;
  const cancel = () => { clearTimeout(timer); timer = 0; };
  const findUserBubble = t => t && t.closest ? t.closest(".ai-chat-msg.role-user .ai-chat-bubble") : null;
  body.addEventListener("pointerdown", e => {
    if(e.pointerType === "mouse" && e.button !== 0) return;
    const bubble = findUserBubble(e.target); if(!bubble) return;
    const msgEl = bubble.closest(".ai-chat-msg"), idx = parseInt(msgEl && msgEl.dataset.idx, 10);
    if(!Number.isFinite(idx)) return;
    sx = e.clientX; sy = e.clientY; cancel();
    timer = setTimeout(() => { timer = 0; openUserMsgMenu(bubble, idx); }, 450);
  });
  body.addEventListener("pointermove", e => { if(timer && Math.hypot(e.clientX - sx, e.clientY - sy) > 8) cancel(); });
  ["pointerup", "pointercancel", "pointerleave"].forEach(ev => body.addEventListener(ev, cancel));
  body.addEventListener("contextmenu", e => {
    const bubble = findUserBubble(e.target); if(!bubble) return;
    const msgEl = bubble.closest(".ai-chat-msg"), idx = parseInt(msgEl && msgEl.dataset.idx, 10);
    if(!Number.isFinite(idx)) return;
    e.preventDefault(); cancel();
    if(!document.querySelector(".v-aimenu-pop")) openUserMsgMenu(bubble, idx);
  });
})();

function renderAiInstructions(){
  const list = document.getElementById("aiInsList"); if(!list) return;
  const o = loadAIInstructions();
  const on = document.getElementById("aiInsOn"); if(on) on.checked = o.on;
  const wrap = document.getElementById("aiAdvisorSettingsPanel"); if(wrap) wrap.classList.toggle("v-ins-off", !o.on);
  document.getElementById("aiInsClear")?.toggleAttribute("disabled", !o.items.length);
  document.getElementById("aiInsAdd")?.toggleAttribute("disabled", o.items.length >= AI_INSTR_MAX);
  list.innerHTML = o.items.length
    ? o.items.map(x => `<div class="v-ins-item" data-id="${escapeHtml(x.id)}"><div class="v-ins-text">${escapeHtml(x.text)}</div><button type="button" class="v-ins-more" aria-label="ตัวเลือก"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/></svg></button></div>`).join("")
    : '<div class="v-ins-empty">ยังไม่มีคำสั่ง — AI จะตอบตามรูปแบบมาตรฐาน กด “เพิ่ม” เพื่อเริ่ม</div>';
}
const aiAdvisorSettingsBtn = document.getElementById("aiAdvisorSettingsBtn");
const aiAdvisorSettingsPanel = document.getElementById("aiAdvisorSettingsPanel");
renderAiInstructions();
aiAdvisorSettingsBtn?.addEventListener("click", () => {
  aiAdvisorSettingsPanel?.classList.toggle("is-open");
  if(aiAdvisorSettingsPanel?.classList.contains("is-open")) renderAiInstructions();
});
async function aiInsEdit(id){
  const o = loadAIInstructions(), it = id ? o.items.find(x => x.id === id) : null;
  if(!id && o.items.length >= AI_INSTR_MAX) return;
  const v = await vaultetPrompt("คำสั่ง", it ? it.text : "", { title: it ? "แก้คำสั่ง" : "เพิ่มคำสั่ง", type: "textarea", required: true, okText: "บันทึก", placeholder: "เช่น เริ่มคำตอบด้วยสรุปสั้นๆ", maxlen: AI_INSTR_LEN });
  if(v == null) return;
  const t = String(v).trim().slice(0, AI_INSTR_LEN); if(!t) return;
  if(it) it.text = t; else o.items.push({ id: makeId(), text: t });
  saveAIInstructions(o); renderAiInstructions();
}
document.getElementById("aiInsAdd")?.addEventListener("click", () => aiInsEdit(null));
document.getElementById("aiInsOn")?.addEventListener("change", e => { const o = loadAIInstructions(); o.on = !!e.target.checked; saveAIInstructions(o); renderAiInstructions(); });
document.getElementById("aiInsClear")?.addEventListener("click", async () => {
  const o = loadAIInstructions(); if(!o.items.length) return;
  if(!(await vaultetAsk("ลบทั้งหมด", "ลบคำสั่งทั้งหมด " + o.items.length + " ข้อใช่ไหม?", true))) return;
  o.items = []; saveAIInstructions(o); renderAiInstructions();
});
document.getElementById("aiInsList")?.addEventListener("click", async e => {
  const row = e.target.closest(".v-ins-item"); if(!row) return;
  const id = row.dataset.id;
  const x = await vaultetChoice({ title: "คำสั่งนี้", options: [{ value: "edit", label: "แก้ไข" }, { value: "del", label: "ลบ", danger: true }] });
  if(x === "edit") aiInsEdit(id);
  else if(x === "del"){ const o = loadAIInstructions(); o.items = o.items.filter(i => i.id !== id); saveAIInstructions(o); renderAiInstructions(); }
});
