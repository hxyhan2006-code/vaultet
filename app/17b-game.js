// Vaultet — app/17b-game.js : หน้าเกมแยก (#ux-game) เปิดจากรูปโปรไฟล์หน้าหลัก + วงแหวน EXP/ป้าย Lv บนรูป (ds100)
// ใช้ตรรกะจาก app/17-rhythm.js (computeVaultetRhythm) · ตั้งค่า/หลังบ้านอยู่ที่เมนู AI และปุ่มฟันเฟืองในหน้านี้
(function(){
  const esc = s => escapeHtml(String(s == null ? "" : s));
  const GEAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 0 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 0 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 0 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 .9-1.5V3a2 2 0 0 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 0 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5.9H21a2 2 0 0 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/></svg>';
  const CHEV = '<svg class="v-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

  function ensureView(){
    const v = document.getElementById("ux-game");
    if(!v) return null;
    let box = document.getElementById("gameBody");
    if(!box){
      box = document.createElement("div");
      box.id = "gameBody";
      v.append(box);
      box.addEventListener("click", e => {
        if(e.target.closest("#vNoSpendBtn")){ toggleNoSpendToday(); return; }
        if(e.target.closest("#gameSettingsBtn")){ if(window.vaultetOpenSettings) window.vaultetOpenSettings(); }
      });
    }
    return box;
  }

  function toggleNoSpendToday(){
    const today = todayISO();
    if(entries.some(e => e.type === "expense" && e.date === today)) return;
    const raw = (() => { try{ return JSON.parse(localStorage.getItem("vaultet_rhythm_v1") || "{}") || {}; }catch(e){ return {}; } })();
    const days = Array.isArray(raw.noSpendDays) ? raw.noSpendDays.filter(d => typeof d === "string") : [];
    const had = days.includes(today);
    raw.noSpendDays = had ? days.filter(d => d !== today) : [...days, today].sort();
    try{ localStorage.setItem("vaultet_rhythm_v1", JSON.stringify(raw)); }catch(e){ return; }
    window.vaultetHaptic(12);
    renderGame(); syncAvatar();
    if(typeof vaultetSnack !== "function") return;
    if(had){ vaultetSnack("ยกเลิกสถานะไม่เสียเงินวันนี้แล้ว", { duration: 2200 }); return; }
    const prog = window.vaultetCheckQuestProgress();
    const msg = prog.levelUp ? `ปิดวันไม่เสียเงินแล้ว · อัปเป็น Lv.${prog.levelUp}`
      : prog.newQuest ? `ปิดวันไม่เสียเงินแล้ว · ผ่านเควส ${prog.newQuest}`
      : `ปิดวันไม่เสียเงินแล้ว · ต่อเนื่อง ${prog.streak} วัน`;
    vaultetSnack(msg, { duration: 2800 });
  }

  function questRowHtml(q){
    return `<div class="v-q-row${q.done ? " is-done" : ""}">
      <div class="v-q-rtop"><span class="v-q-title">${esc(q.title)}</span><span class="v-q-st">${esc(q.status)}</span></div>
      <div class="v-bar v-bar-xs"><i style="width:${q.pct}%;background:${q.done ? "var(--v-accent)" : "var(--v-save)"}"></i></div>
      <div class="v-q-sub">${q.sub ? esc(q.sub) + " " : ""}${q.exp ? `<span class="v-q-exp">+${q.exp} EXP</span>` : ""}</div>
    </div>`;
  }

  function profileName(){
    try{ const p = JSON.parse(localStorage.getItem("vaultet_user_profile_v1") || "{}") || {}; return String(p.nickname || p.firstName || "").trim(); }catch(e){ return ""; }
  }
  function playerAvatar(){
    const photo = window.vaultetProfilePhoto && window.vaultetProfilePhoto.get();
    if(photo) return '<img class="ux-avatar-img" alt="" src="' + esc(photo) + '">';
    const n = profileName();
    return n ? '<span class="ux-avatar-letter">' + esc(Array.from(n)[0].toUpperCase()) + "</span>" : '<span class="ux-avatar-letter">V</span>';
  }

  const TASK_LABEL = {
    rhythm: "ดูแลการเงิน 5 วัน",
    control: "คุมรายจ่าย",
    budget: "ปิดเดือนในงบ",
    save: "ออมครบเป้าเดือนนี้",
    goal: "เติมเงินเข้าเป้าหมาย",
    bills: "ปิดเดือนไม่ค้างบิล",
    want: "ปิดเดือนในสิทธิ์ Want"
  };
  function fmtPeriod(p){
    if(/^\d{4}-\d{2}$/.test(p || "")) return typeof monthLabel === "function" ? monthLabel(p) : p;
    if(/^\d{4}-\d{2}-\d{2}$/.test(p || "")) return typeof vaultetDateLabel === "function" ? vaultetDateLabel(p) : p;
    return p || "เดิม";
  }
  function buildAwardLogHtml(r){
    const dayGroups = new Map();
    const items = [];
    for(const a of r.awards){
      if(a.id.startsWith("day:")){
        const d = a.id.slice(4);
        const ym = d.slice(0, 7);
        const g = dayGroups.get(ym) || { count: 0, exp: 0 };
        g.count++; g.exp += a.exp;
        dayGroups.set(ym, g);
        continue;
      }
      const [kind, period, task] = a.id.split(":");
      let label = "เควสเดิม";
      if(kind === "ms") label = r.milestones.find(m => m.id === a.id)?.title || "หมุดหมายเดิม";
      else if(kind === "legacy") label = "รักษาระดับเดิม";
      else if(task === "log") label = kind === "w" ? "ติดตามรายจ่าย 3 วัน" : "จดตามจริง 12 วัน";
      else if(task === "clips") label = kind === "w" ? "ทำคลิปเสริม 3 คลิป" : "ทำคลิปเสริม 10 คลิป";
      else if(TASK_LABEL[task]) label = TASK_LABEL[task];
      const when = (kind === "ms" || kind === "legacy") ? (a.recorded || "") : (period || "");
      const sortKey = /^\d{4}-\d{2}-\d{2}$/.test(when) ? when
        : /^\d{4}-\d{2}$/.test(when) ? when + "-32"
        : (a.recorded || "0000-00-00");
      items.push({ text: `${label} · ${fmtPeriod(when)}`, exp: a.exp, sortKey });
    }
    for(const [ym, g] of dayGroups){
      items.push({ text: `บันทึกหรือปิดวัน · ${fmtPeriod(ym)} (${g.count} วัน)`, exp: g.exp, sortKey: ym + "-99" });
    }
    if(!items.length) return '<small class="wp-empty">ยังไม่มีประวัติ EXP</small>';
    items.sort((a, b) => b.sortKey.localeCompare(a.sortKey));
    return items.map(x => `<div class="wp-line"><span>${esc(x.text)}</span><b>+${fmt(x.exp)}</b></div>`).join("");
  }

  function applyAvatar(r){
    const a = document.getElementById("uxAvatarBtn");
    if(!a) return;
    a.dataset.lv = "Lv." + r.level;
    a.style.setProperty("--exp", r.expPct);
    a.setAttribute("aria-label", "โปรไฟล์เกม Lv." + r.level);
  }

  function renderGame(){
    const box = ensureView();
    if(!box) return;
    const r = computeVaultetRhythm();
    applyAvatar(r);
    const todayLine = r.dailyQuota != null
      ? `วันนี้ใช้ ฿${fmt(r.todaySpent)} · โควตา ฿${fmt(r.dailyQuota)}/วัน`
      : `วันนี้ใช้ ฿${fmt(r.todaySpent)}`;
    const noSpendBtn = !r.hasExpenseToday
      ? `<button type="button" class="v-q-ns${r.noSpendToday ? " is-on" : ""}" id="vNoSpendBtn" aria-pressed="${r.noSpendToday ? "true" : "false"}">${r.noSpendToday ? "ปิดวันแล้ว" : "ไม่เสียเงินวันนี้"}</button>`
      : "";
    const weekHtml = r.weekDays.map(w => `<span class="v-q-day${w.done ? " is-done" : ""}${w.isToday ? " is-today" : ""}${w.isFuture ? " is-fut" : ""}" aria-label="${w.label}${w.done ? " ดูแลแล้ว" : ""}">${w.label}</span>`).join("");
    const allMs = [...r.milestones].sort((a, b) => (a.done - b.done) || (b.pct - a.pct));
    const statusQuests = r.monthly.filter(q => !q.exp);
    const statusSec = statusQuests.length
      ? `<section class="v-card v-g-sec"><div class="v-q-ghead"><span>สถานะการเงินเดือนนี้</span></div>${statusQuests.map(questRowHtml).join("")}</section>`
      : "";
    const heroHtml = `
      <section class="v-card v-g-hero" id="gameHero">
        <div class="v-g-ava" style="--exp:${r.expPct}">${playerAvatar()}<span class="v-g-lv">Lv.${r.level}</span></div>
        <div class="v-g-main">
          <div class="v-g-name">${esc(profileName() || "ผู้เล่น")}</div>
          <div class="v-g-rank">${esc(r.rank)}</div>
          <div class="v-bar v-q-bar"><i style="width:${r.expPct}%;background:var(--v-accent)"></i></div>
          <div class="v-g-exp">${fmt(r.totalExp)} EXP · ${fmt(r.expInLevel)}/${fmt(r.expForNext)} ถัดไป</div>
        </div>
        <button type="button" class="v-iconbtn" id="gameSettingsBtn" aria-label="ตั้งค่า">${GEAR}</button>
      </section>`;
    const restHtml = `
      <div class="v-g-stats">
        <div><b>${r.streak}</b><span>ต่อเนื่อง (วัน)</span></div>
        <div><b>${r.bestStreak}</b><span>ดีที่สุด (วัน)</span></div>
        <div><b>${r.doneQ}/${r.totalQ}</b><span>เควสผ่าน</span></div>
      </div>
      <section class="v-card v-g-sec">
        <div class="v-q-ghead"><span>จังหวะวันนี้</span></div>
        <div class="v-q-today"><span class="v-q-tinfo">${todayLine}</span>${noSpendBtn}</div>
        <div class="v-q-week" aria-label="จังหวะสัปดาห์นี้">${weekHtml}</div>
      </section>
      <section class="v-card v-g-sec">
        <div class="v-q-ghead"><span>เควสสัปดาห์นี้</span></div>${r.weekly.map(questRowHtml).join("")}
      </section>
      <section class="v-card v-g-sec">
        <div class="v-q-ghead"><span>เควสเดือนนี้</span></div>${r.monthly.filter(q => q.exp).map(questRowHtml).join("")}
      </section>
      ${statusSec}
      <details class="v-card v-g-sec v-g-det">
        <summary><span class="v-g-sum-t">หมุดหมาย · <span class="v-q-gcnt">ผ่านแล้ว ${r.milestonesDone}/${r.milestonesTotal}</span></span>${CHEV}</summary>
        <div class="v-g-det-body">${allMs.map(questRowHtml).join("")}</div>
      </details>
      <details class="v-card v-g-sec v-g-det">
        <summary><span class="v-g-sum-t">ประวัติ EXP · ${fmt(r.totalExp)}</span>${CHEV}</summary>
        <div class="v-g-det-body">
          <small>เลเวลสะท้อนกิจกรรม · เมื่อแก้รายการจะปรับความคืบหน้า แต่รางวัลเดิมยังอยู่</small>
          <div class="wp-log">${buildAwardLogHtml(r)}</div>
        </div>
      </details>`;
    const wp = box.querySelector("#wantPanel");
    if(!wp){
      box.innerHTML = heroHtml + '<div id="wantPanel"></div>' + restHtml;
    }else{
      while(wp.previousSibling) wp.previousSibling.remove();
      while(wp.nextSibling) wp.nextSibling.remove();
      wp.insertAdjacentHTML("beforebegin", heroHtml);
      wp.insertAdjacentHTML("afterend", restHtml);
    }
    window.renderWant();
    window.vaultetSyncDriveDirty?.();
  }

  // วงแหวน EXP + ป้าย Lv บนรูปโปรไฟล์หน้าหลัก (ผ่าน data-attribute + CSS จึงไม่ถูก syncTopbar ล้าง)
  function syncAvatar(){
    applyAvatar(computeVaultetRhythm());
  }

  window.renderGamePage = renderGame;
  window.refreshPlayer=renderGame;
  registerViewRenderer("game", renderGame);
  registerViewRenderer("home", syncAvatar);
  document.addEventListener("vaultet-avatar-changed", () => { syncAvatar(); if(document.getElementById("ux-game")?.classList.contains("active")) renderGame(); });
  syncAvatar();
})();
