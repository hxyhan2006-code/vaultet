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
  if(aiChatAbortController) aiChatAbortController.abort();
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

let _aiNoticeTimer = 0;
function hideAiCompletionNotification(dir){
  const el = document.getElementById('aiCompletionNotice');
  if(!el) return;
  clearTimeout(_aiNoticeTimer);
  el.classList.remove('is-dragging');
  if(dir === 'left' || dir === 'right' || dir === 'up'){
    const tf = dir === 'left' ? 'translate3d(calc(-50% - 120vw), 0, 0)'
      : dir === 'right' ? 'translate3d(calc(-50% + 120vw), 0, 0)'
      : 'translate3d(-50%, -90px, 0)';
    el.style.transition = 'transform .22s ease, opacity .2s ease';
    el.style.transform = tf;
    el.style.opacity = '0';
    el.classList.remove('show');
    _aiNoticeTimer = setTimeout(() => {
      if(!el.classList.contains('show')){
        el.style.transform = '';
        el.style.opacity = '';
        el.style.transition = '';
      }
    }, 240);
  }else{
    el.style.transform = '';
    el.style.opacity = '';
    el.style.transition = '';
    el.classList.remove('show');
  }
}
function bindAiCompletionSwipe(el){
  if(!el || el._vSwipeBound) return;
  el._vSwipeBound = true;
  let active = false, pid = null, sx = 0, sy = 0, dx = 0, dy = 0, st = 0, axis = null, moved = false;
  el.addEventListener('pointerdown', e => {
    if(!el.classList.contains('show') || (e.pointerType === 'mouse' && e.button !== 0)) return;
    active = true; pid = e.pointerId; sx = e.clientX; sy = e.clientY; dx = 0; dy = 0; st = Date.now(); axis = null; moved = false;
    clearTimeout(_aiNoticeTimer);
  });
  window.addEventListener('pointermove', e => {
    if(!active || e.pointerId !== pid) return;
    dx = e.clientX - sx; dy = e.clientY - sy;
    if(!axis && Math.hypot(dx, dy) >= 7){
      axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      moved = true;
      el.classList.add('is-dragging');
      try{ el.setPointerCapture(pid); }catch(err){}
    }
    if(!axis) return;
    if(axis === 'x'){
      const p = Math.min(1, Math.abs(dx) / 120);
      el.style.transform = `translate3d(calc(-50% + ${dx}px), 0, 0)`;
      el.style.opacity = String(Math.max(0.15, 1 - p * 0.85));
    }else{
      const ty = dy < 0 ? dy : dy * 0.22;
      const p = Math.min(1, Math.max(0, -dy) / 56);
      el.style.transform = `translate3d(-50%, ${ty}px, 0)`;
      el.style.opacity = String(Math.max(0.15, 1 - p * 0.85));
    }
  });
  const finish = e => {
    if(!active || e.pointerId !== pid) return;
    active = false;
    if(moved){ try{ el.releasePointerCapture(pid); }catch(err){} }
    const dt = Math.max(1, Date.now() - st);
    if(moved){
      el._vSuppressClick = true;
      setTimeout(() => { el._vSuppressClick = false; }, 320);
    }
    if(e.type !== 'pointercancel'){
      if(axis === 'x' && (Math.abs(dx) >= 44 || (Math.abs(dx) >= 20 && Math.abs(dx) / dt > 0.3))){
        hideAiCompletionNotification(dx >= 0 ? 'right' : 'left');
        return;
      }
      if(axis === 'y' && (dy <= -22 || (dy <= -10 && -dy / dt > 0.2))){
        hideAiCompletionNotification('up');
        return;
      }
    }
    el.classList.remove('is-dragging');
    if(moved){
      el.style.transition = 'transform .2s cubic-bezier(.22, 1, .36, 1), opacity .18s ease';
      el.style.transform = 'translate3d(-50%, 0, 0)';
      el.style.opacity = '1';
      _aiNoticeTimer = setTimeout(() => {
        if(el.classList.contains('show') && !active){
          el.style.transform = '';
          el.style.opacity = '';
          el.style.transition = '';
        }
      }, 220);
    }else{
      el.style.transform = '';
      el.style.opacity = '';
      el.style.transition = '';
    }
  };
  window.addEventListener('pointerup', finish);
  window.addEventListener('pointercancel', finish);
}
function showAiCompletionNotification(chatId){
  if(isAdvisorPageActive()) return;
  const el = document.getElementById('aiCompletionNotice');
  if(!el) return;
  bindAiCompletionSwipe(el);
  clearTimeout(_aiNoticeTimer);
  el._vSuppressClick = false;
  el.dataset.chatId = chatId || '';
  el.classList.remove('is-dragging');
  el.style.transform = '';
  el.style.opacity = '';
  el.style.transition = '';
  void el.offsetWidth;
  el.classList.add('show');
}
function openAiCompletionChat(){
  const el = document.getElementById('aiCompletionNotice');
  if(el && el._vSuppressClick){ el._vSuppressClick = false; return; }
  const chatId = el?.dataset.chatId;
  if(chatId && getChatById(chatId)){ switchToChat(chatId); }
  hideAiCompletionNotification();
  window.bancheeOpenChatPage?.();
}
bindAiCompletionSwipe(document.getElementById('aiCompletionNotice'));
document.getElementById('aiCompletionOpenBtn')?.addEventListener('click', openAiCompletionChat);

// ส่งข้อความต่อเนื่องในหน้าต่างแชท (ไม่ผ่านการคัดกรองแบบหน้าพิมพ์รายการ — คุยได้อิสระเต็มที่)
document.getElementById("aiChatSendBtn").addEventListener("click", async () => {
  // ถ้ากำลังรอ AI ตอบอยู่ ปุ่มนี้ทำหน้าที่เป็นปุ่ม "หยุด" แทน
  if(aiChatBusy){
    if(aiChatAbortController) aiChatAbortController.abort();
    return;
  }

  const input = document.getElementById("aiChatInput");
  const text = input.value.trim();
  const errBox = document.getElementById("aiChatError");
  errBox.style.display = "none";
  if(!text) return;

  if(!aiAvailable()){
    errBox.textContent = AI_ERROR_MESSAGES.missing_api_key;
    errBox.style.display = "block";
    return;
  }

  let priorHistory = loadAIChatHistory();
  if(aiChatEditingIndex !== null){
    priorHistory = priorHistory.slice(0, aiChatEditingIndex); // ตัดตั้งแต่ข้อความที่แก้ไข (รวมคำตอบเดิม) ออกทั้งหมด
    aiChatEditingIndex = null;
    if(window.__vaultetSyncChatChrome) window.__vaultetSyncChatChrome();
  }

  const historyWithUserMsg = priorHistory.concat([{ role:"user", text }]);
  saveAIChatHistory(historyWithUserMsg);
  renderAiChatBubbles();
  input.value = "";

  const requestId=makeId();
  const requestChatId=loadAllChats().activeId;
  aiRequestState={id:requestId,chatId:requestChatId,status:'pending',startedAt:Date.now(),userText:text};
  aiChatBusy = true;
  setAiChatSendBtnState(true);
  input.disabled = true;
  showAiChatTyping();

  const snapshot = buildFinancialSnapshot();
  const profile = loadAIProfile();
  aiChatAbortController = new AbortController();
  const aiRequestStartedAt = performance.now();
  const streamUI = createAiStreamUI(requestChatId);
  aiRunStart(); aiRunPaint();
  const result = await generateChatReply(priorHistory, text, snapshot, profile, aiChatAbortController.signal, t => { if(aiRun && !aiRun.first && t) aiRun.first = performance.now(); streamUI.push(t); });
  if(aiRun) aiRun.end = performance.now();
  if(result.ok) await streamUI.drain();
  streamUI.remove();
  const aiElapsedMs = Math.round(performance.now() - aiRequestStartedAt);
  aiChatAbortController = null;

  if(!isAiRequestCurrent(requestId)) return;
  aiRequestState.status=result.ok?'completed':(result.error==='aborted'?'cancelled':'error');
  aiChatBusy = false;
  hideAiChatTyping();
  setAiChatSendBtnState(false);
  input.disabled = false;

  if(!result.ok){
    if(result.error === "aborted"){ const pt = aiStreamDisplayText(result.partialText || "").trim(); if(pt) saveAIChatHistoryForChat(requestChatId, historyWithUserMsg.concat([{ role:"model", text: pt }])); aiRequestState=null; renderAiChatBubbles(); return; }
    const label = aiErrorLabel(result);
    const codeLine = result.error ? ` (โค้ด: ${result.error}${result.status ? " HTTP " + result.status : ""})` : "";
    errBox.textContent = label + codeLine + " — ข้อความที่พิมพ์ไว้ยังอยู่ ลองกดส่งใหม่ได้เลย";
    errBox.style.display = "block";
    aiRequestState=null;
    renderAiChatBubbles();
    return;
  }

  const historyWithReply = historyWithUserMsg.concat([{ role:"model", text: processAiReplyForMemory(result.text, historyWithUserMsg), actions: takePendingActions(), timing: aiRunSummary() || ("ตอบใน " + (aiElapsedMs/1000).toFixed(1) + " วินาที") }]);
  saveAIChatHistoryForChat(requestChatId, historyWithReply);
  aiRequestState=null;
  renderAiChatBubbles();

  // แจ้งเฉพาะเมื่อผู้ใช้ไม่ได้อยู่หน้า Advisor ตอนคำตอบเสร็จ และแจ้งครั้งเดียวต่อ request
  if(!isAdvisorPageActive()){
    markAiChatUnread();
    showAiCompletionNotification(requestChatId);
  }
});
document.getElementById("aiChatInput").addEventListener("input", () => {
  syncAiChatSendBtnVisibility();
});
document.getElementById("aiChatInput").addEventListener("keydown", (e) => {
  if(e.key === "Enter"){
    const touchDevice = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    if(touchDevice || e.shiftKey || e.isComposing) return; // มือถือ: Enter = ขึ้นบรรทัดใหม่ ส่งด้วยปุ่มลูกศร
    e.preventDefault();
    document.getElementById("aiChatSendBtn").click();
  }
});
syncAiChatSendBtnVisibility();

function syncAiEditBar(){
  const bar = document.getElementById("aiEditBar"), txt = document.getElementById("aiEditBarTxt");
  if(!bar) return;
  const active = typeof aiChatEditingIndex !== "undefined" && aiChatEditingIndex !== null;
  bar.hidden = !active;
  if(active && txt){
    const msg = loadAIChatHistory()[aiChatEditingIndex];
    const snip = String((msg && msg.text) || "").replace(/\s+/g, " ").trim();
    txt.textContent = snip ? "กำลังแก้ไข: " + (snip.length > 36 ? snip.slice(0, 36) + "…" : snip) : "กำลังแก้ไขข้อความก่อนหน้า";
  }
}
function syncAiScrollBtn(){
  const btn = document.getElementById("aiScrollBottomBtn"), body = document.getElementById("aiAnalystBody");
  if(!btn || !body) return;
  const empty = !!body.querySelector(".ai-chat-empty");
  btn.hidden = empty || (body.scrollHeight - body.scrollTop - body.clientHeight <= 120);
}
window.__vaultetSyncChatChrome = () => { syncAiEditBar(); syncAiScrollBtn(); };
document.getElementById("aiEditCancelBtn")?.addEventListener("click", () => {
  aiChatEditingIndex = null;
  const inp = document.getElementById("aiChatInput");
  if(inp){ inp.value = ""; inp.dispatchEvent(new Event("input", { bubbles: true })); }
  syncAiEditBar();
});
document.getElementById("aiAnalystBody")?.addEventListener("scroll", syncAiScrollBtn, { passive: true });
document.getElementById("aiScrollBottomBtn")?.addEventListener("click", () => {
  const body = document.getElementById("aiAnalystBody");
  if(!body) return;
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  body.scrollTo({ top: body.scrollHeight, behavior: reduce ? "auto" : "smooth" });
  setTimeout(syncAiScrollBtn, reduce ? 0 : 250);
});
window.__vaultetSyncChatChrome();

// ใช้ตอนกด "ตอบใหม่" — ตัดคำตอบ AI อันเดิมทิ้ง แล้วยิงคำถามเดิมซ้ำ
async function regenerateLastReply(priorHistory, userText){
  const errBox = document.getElementById("aiChatError");
  errBox.style.display = "none";

  saveAIChatHistory(priorHistory.concat([{ role:"user", text: userText }]));
  renderAiChatBubbles();

  const requestId=makeId();
  const requestChatId=loadAllChats().activeId;
  aiRequestState={id:requestId,chatId:requestChatId,status:'pending',startedAt:Date.now(),userText:userText};
  aiChatBusy = true;
  setAiChatSendBtnState(true);
  document.getElementById("aiChatInput").disabled = true;
  showAiChatTyping();

  const snapshot = buildFinancialSnapshot();
  const profile = loadAIProfile();
  aiChatAbortController = new AbortController();
  const streamUI = createAiStreamUI(requestChatId);
  aiRunStart(); aiRunPaint();
  const result = await generateChatReply(priorHistory, userText, snapshot, profile, aiChatAbortController.signal, t => { if(aiRun && !aiRun.first && t) aiRun.first = performance.now(); streamUI.push(t); });
  if(aiRun) aiRun.end = performance.now();
  if(result.ok) await streamUI.drain();
  streamUI.remove();
  aiChatAbortController = null;

  if(!isAiRequestCurrent(requestId)) return;
  aiRequestState.status=result.ok?'completed':(result.error==='aborted'?'cancelled':'error');
  hideAiChatTyping();
  aiChatBusy = false;
  setAiChatSendBtnState(false);
  document.getElementById("aiChatInput").disabled = false;

  if(!result.ok){
    if(result.error === "aborted"){ const pt = aiStreamDisplayText(result.partialText || "").trim(); if(pt) saveAIChatHistoryForChat(requestChatId, priorHistory.concat([{ role:"user", text: userText }, { role:"model", text: pt }])); aiRequestState=null; renderAiChatBubbles(); return; }
    const label = aiErrorLabel(result);
    errBox.textContent = label + " — ลองตอบใหม่อีกครั้ง";
    errBox.style.display = "block";
    aiRequestState=null; renderAiChatBubbles(); return;
  }

  saveAIChatHistoryForChat(requestChatId,priorHistory.concat([{ role:"user", text: userText }, { role:"model", text: processAiReplyForMemory(result.text, priorHistory), actions: takePendingActions(), timing: aiRunSummary() }]));
  aiRequestState=null;
  renderAiChatBubbles();

  if(!isAdvisorPageActive()){
    markAiChatUnread();
    showAiCompletionNotification(requestChatId);
  }
}

document.getElementById("aiProcessBtn").addEventListener("click", async () => {
  const text = document.getElementById("aiInputText").value.trim();
  const errBox = document.getElementById("aiInputError");
  errBox.style.display = "none";
  if(!text) return;

  const btn = document.getElementById("aiProcessBtn");
  const originalLabel = btn.textContent;
  btn.disabled = true;
  btn.textContent = "กำลังคัดกรอง...";

  // ด่านแรกเสมอ: ตัดสินว่าข้อความนี้คือ "บันทึกรายการ" หรือ "คำถาม/ขอวิเคราะห์"
  const intentResult = await classifyIntent(text);

  if(!intentResult.ok){
    btn.disabled = false;
    btn.textContent = originalLabel;
    errBox.textContent = aiErrorLabel(intentResult);
    errBox.style.display = "block";
    return;
  }

  if(intentResult.intent === "query"){
    // Flow วิเคราะห์การเงิน — ไม่แตะ Flow บันทึกรายการเดิมเลย
    btn.textContent = "กำลังวิเคราะห์ข้อมูลการเงิน...";
    const snapshot = buildFinancialSnapshot();
    const analysisResult = await analyzeFinancialQuery(text, snapshot);

    btn.disabled = false;
    btn.textContent = originalLabel;

    if(!analysisResult.ok){
      errBox.textContent = aiErrorLabel(analysisResult);
      errBox.style.display = "block";
      return;
    }

    closeAiInputSheet();
    openAiAnalystSheet(text, processAiReplyForMemory(analysisResult.text));
    return;
  }

  // Flow บันทึกรายการเดิม (ห้ามแตะต้อง) — เดิมเรียก parseNaturalLanguageEntry() ตรงๆ ทันที
  btn.textContent = "กำลังตีความรายการ...";
  const result = await parseNaturalLanguageEntry(text);

  btn.disabled = false;
  btn.textContent = originalLabel;

  if(!result.ok){
    errBox.textContent = aiErrorLabel(result);
    errBox.style.display = "block";
    return;
  }

  closeAiInputSheet();
  handleAiParseResult(result.payload, text);
});
