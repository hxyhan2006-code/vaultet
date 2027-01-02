// Vaultet — ai/09b-chat-chrome.js : แจ้งเตือนคำตอบ AI, แถบแก้ไข/เลื่อนล่าง และตัวรับคำสั่งหน้าแชท (แยกจาก ai/09-chat-ui.js ใน ds150)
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
  if(isAdvisorPageActive() && (!chatId || loadAllChats().activeId === chatId)) return;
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
    if(loadAllChats().activeId === requestChatId){
      const label = aiErrorLabel(result);
      const codeLine = result.error ? ` (โค้ด: ${result.error}${result.status ? " HTTP " + result.status : ""})` : "";
      if(!input.value.trim()){ input.value = text; syncAiChatSendBtnVisibility(); }
      errBox.textContent = label + codeLine + " — ข้อความที่พิมพ์ไว้ยังอยู่ ลองกดส่งใหม่ได้เลย";
      errBox.style.display = "block";
    }
    aiRequestState=null;
    renderAiChatBubbles();
    return;
  }

  const historyWithReply = historyWithUserMsg.concat([{ role:"model", text: processAiReplyForMemory(result.text, historyWithUserMsg), actions: takePendingActions(), timing: aiRunSummary() || ("ตอบใน " + (aiElapsedMs/1000).toFixed(1) + " วินาที") }]);
  saveAIChatHistoryForChat(requestChatId, historyWithReply);
  aiRequestState=null;
  renderAiChatBubbles();

  // แจ้งเฉพาะเมื่อผู้ใช้ไม่ได้อยู่หน้า Advisor หรือสลับไปห้องอื่นตอนคำตอบเสร็จ และแจ้งครั้งเดียวต่อ request
  if(!isAdvisorPageActive() || loadAllChats().activeId !== requestChatId){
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
  if(aiChatBusy){ showToast("AI กำลังตอบอยู่ รอสักครู่หรือกดหยุดก่อน", { tone: "info" }); return; }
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
    if(loadAllChats().activeId === requestChatId){
      const label = aiErrorLabel(result);
      errBox.textContent = label + " — ลองตอบใหม่อีกครั้ง";
      errBox.style.display = "block";
    }
    aiRequestState=null; renderAiChatBubbles(); return;
  }

  saveAIChatHistoryForChat(requestChatId,priorHistory.concat([{ role:"user", text: userText }, { role:"model", text: processAiReplyForMemory(result.text, priorHistory), actions: takePendingActions(), timing: aiRunSummary() }]));
  aiRequestState=null;
  renderAiChatBubbles();

  if(!isAdvisorPageActive() || loadAllChats().activeId !== requestChatId){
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
    const cleanReply = processAiReplyForMemory(analysisResult.text);
    openAiAnalystSheet(text, cleanReply, takePendingActions());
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
