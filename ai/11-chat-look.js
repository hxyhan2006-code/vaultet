// Vaultet — ai/11-chat-look.js : หน้าแชท AI โฉมใหม่ (รอบ 5, ds53)
// หน้าว่าง = คำทักทายชิดซ้ายล่าง + คำถามแนะนำเป็นแถว (สไตล์ ChatGPT; ds56) (แตะแล้วใส่ในช่องพิมพ์ ยังไม่ส่งเอง — กดส่งเองทุกครั้ง)
// หน้าตาข้อความ/ปุ่มส่งปรับด้วย CSS อย่างเดียว ไม่แตะการเรียก AI
(function(){
  // คำถามแนะนำ + ไอคอนเส้น (SVG)
  const IC = {
    sum: '<rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M9 8.5h6M9 12.5h6M9 16.5h3.5"/>',
    pie: '<path d="M20.5 12.5A8.5 8.5 0 1 1 11.5 3.5"/><path d="M20.5 10A7.5 7.5 0 0 0 14 3.5V10h6.5z"/>',
    save: '<circle cx="9.5" cy="9.5" r="5.5"/><path d="M17.2 10.6a5.5 5.5 0 1 1-6.6 6.6"/><path d="M9.5 7.5v4"/>',
    plan: '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M8.5 3v4M15.5 3v4"/><circle cx="12" cy="14.8" r="1.15" fill="currentColor" stroke="none"/>'
  };
  const DEFAULTS = [
    { t: "หมวดไหนใช้เงินเยอะเกินไป", i: "pie" },
    { t: "ควรออมเดือนละเท่าไหร่ดี", i: "save" },
    { t: "ช่วยวางแผนใช้เงินเดือนหน้า", i: "plan" }
  ];
  function getSuggestions(){
    const out = [{ t: "สรุปการเงินเดือนนี้ให้หน่อย", i: "sum" }];
    const push = (t, i) => { if(out.length < 4 && !out.some(x => x.t === t)) out.push({ t, i }); };
    try{
      if(typeof computeBudgetSummary === "function" && typeof monthKey === "function" && typeof todayISO === "function"){
        const bs = computeBudgetSummary(monthKey(todayISO()), "expense");
        const list = Array.isArray(bs?.items) ? bs.items : Array.isArray(bs?.rows) ? bs.rows : Array.isArray(bs?.budgets) ? bs.budgets : [];
        const hot = list.map(b => {
          const amt = Number(b.amount ?? b.budget ?? b.limit ?? 0), sp = Number(b.spent ?? b.actual ?? b.used ?? 0);
          return { name: String(b.name || b.category || "").trim(), pct: amt > 0 ? sp / amt : 0 };
        }).filter(x => x.name && x.pct >= 0.8).sort((a, b) => b.pct - a.pct)[0];
        if(hot) push("งบ" + hot.name + (hot.pct >= 1 ? "เกินแล้ว ควรปรับเดือนนี้ยังไงดี" : "ใกล้เต็มแล้ว เหลือใช้ได้วันละเท่าไหร่"), "pie");
      }
    }catch(e){}
    try{
      if(typeof wantWallet === "function" && typeof monthKey === "function" && typeof todayISO === "function"){
        const w = wantWallet(monthKey(todayISO()));
        if(w && w.on){
          if(w.spent > w.unlocked) push("สิทธิ์ Want เดือนนี้เกินแล้ว ควรปรับแผนยังไงดี", "pie");
          else push("เช็กสิทธิ์ Want เดือนนี้กับงบที่เหลือให้หน่อย", "sum");
        }
      }
    }catch(e){}
    try{
      if(typeof getUpcomingOccurrences === "function"){
        const up = getUpcomingOccurrences("7d");
        const nm = up && up.length ? String((up[0].r || up[0]).name || "").trim() : "";
        if(nm) push("บิล" + nm + "ใกล้ครบกำหนด เงินพอจ่ายไหม", "plan");
      }
    }catch(e){}
    try{
      const now = new Date(), lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      if(lastDay - now.getDate() <= 4 && !out.some(x => x.i === "plan")) push("ใกล้สิ้นเดือนแล้ว ช่วยสรุปและปิดเดือนให้หน่อย", "plan");
    }catch(e){}
    try{
      if(typeof loans !== "undefined" && Array.isArray(loans) && typeof loanOutstanding === "function" && loans.some(l => loanOutstanding(l) > 0)){
        push("เช็กเงินที่ให้ยืมค้างคืนและสภาพคล่องตอนนี้หน่อย", "save");
      }
    }catch(e){}
    DEFAULTS.forEach(d => { if(out.length < 4 && !out.some(x => x.i === d.i)) push(d.t, d.i); });
    DEFAULTS.forEach(d => push(d.t, d.i));
    return out.slice(0, 4);
  }
  function greeting(){
    let n = ""; try{ const p = JSON.parse(localStorage.getItem("vaultet_user_profile_v1") || "{}") || {}; n = String(p.nickname || p.firstName || "").trim(); }catch(e){}
    return n ? "สวัสดี " + n : "สวัสดี";
  }
  function decorateEmpty(){
    const body = document.getElementById("aiAnalystBody");
    const empty = body && body.querySelector(".ai-chat-empty");
    if(!empty || empty.querySelector(".v-chat-sugs")) return;
    empty.classList.add("v-chat-empty");
    empty.innerHTML = '<div class="v-chat-hello"></div><div class="v-chat-sugs" role="group" aria-label="คำถามแนะนำ"></div>';
    empty.querySelector(".v-chat-hello").textContent = greeting();
    const box = empty.querySelector(".v-chat-sugs");
    getSuggestions().forEach(q => {
      const b = document.createElement("button"); b.type = "button"; b.className = "v-chat-sug";
      b.innerHTML = '<span class="v-sug-ic v-sug-' + q.i + '" aria-hidden="true"><svg viewBox="0 0 24 24">' + IC[q.i] + '</svg></span><span></span>';
      b.querySelector("span:last-child").textContent = q.t;
      b.addEventListener("click", () => {
        const input = document.getElementById("aiChatInput"); if(!input) return;
        input.value = q.t; input.dispatchEvent(new Event("input", { bubbles: true })); input.focus();
      });
      box.append(b);
    });
  }
  if(typeof renderAiChatBubbles === "function"){
    const _r = renderAiChatBubbles;
    renderAiChatBubbles = function(){ const out = _r.apply(this, arguments); try{ decorateEmpty(); }catch(e){ console.error(e); } return out; };
  }
  // หน้าแชทถูกวาดตอนเปิดแท็บ: ตามดูการเปลี่ยนในกล่องข้อความ เผื่อมีโค้ดอื่นวาดหน้าว่างเอง
  const body = document.getElementById("aiAnalystBody");
  if(body) new MutationObserver(() => decorateEmpty()).observe(body, { childList: true });
  decorateEmpty();
})();
