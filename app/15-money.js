// Vaultet — app/15-money.js : หน้า "เงินของฉัน" โฉมใหม่ (รอบ 4, ds52)
// มูลค่าสุทธิ + แถบสัดส่วน (กดดูที่มาของตัวเลข), บัญชี (+เงินกันไว้), ลงทุน (พอร์ตหุ้น), เงินสำรองและเป้าหมาย, หนี้และเงินให้ยืม
// ตัวเลขทั้งหมดมาจากฟังก์ชันเดิม (vaultetAssets, vaultetNetWorth, computeAccountBalance ...) ไม่มีสูตรใหม่
// ปุ่มทางลัดเดิมยังอยู่ในหน้าเว็บ (ซ่อนไว้) แถวใหม่กดแล้วสั่งปุ่มเดิมให้ทำงาน จึงเปิดหน้าต่างเดิมทุกอย่าง
(function(){
  const view = document.getElementById("ux-plan");
  if(!view) return;
  const money = n => (n < 0 ? "-" : "") + "฿" + fmt(Math.abs(n));
  const tap = id => document.getElementById(id)?.click();
  const IC = {
    bank: '<path d="M3 10.2L12 4l9 6.2"/><path d="M5.5 10.2v8.3M9.8 10.2v8.3M14.2 10.2v8.3M18.5 10.2v8.3M3 20.5h18"/>',
    cash: '<rect x="3" y="6.5" width="18" height="11" rx="2.5"/><circle cx="12" cy="12" r="2.6"/><path d="M6.5 12h.01M17.5 12h.01"/>',
    wallet: '<path d="M18.5 7V5.8a1.8 1.8 0 0 0-1.8-1.8H6a2.5 2.5 0 0 0-2.5 2.5V9.5"/><rect x="3.5" y="7" width="17" height="13" rx="2.5"/><circle cx="16.2" cy="13.5" r="1.2" fill="currentColor" stroke="none"/>',
    shield: '<path d="M12 3.2l7.5 3v5.4c0 4.6-3.1 7.8-7.5 9.2-4.4-1.4-7.5-4.6-7.5-9.2V6.2L12 3.2z"/>',
    chart: '<path d="M3.5 17l5.5-5.5 3.8 3.8L20.5 7.5M15.5 7.5h5v5"/>',
    chev: '<path d="M9 6l6 6-6 6"/>'
  };
  const svg = (p, cls) => '<svg class="' + (cls || "v-m-ic") + '" viewBox="0 0 24 24" aria-hidden="true">' + p + "</svg>";
  const accIcon = name => /เงินสด|cash/i.test(name) ? IC.cash : /วอลเล็ท|wallet|truemoney|ทรูมันนี่|เป๋าตัง/i.test(name) ? IC.wallet : IC.bank;

  // ---------- โครงหน้า ----------
  const hero = document.createElement("section");
  hero.className = "v-card v-mhero"; hero.id = "vMoneyHero";
  hero.innerHTML = `<span class="v-mhero-k">มูลค่าสุทธิ</span><span class="v-mhero-v v-sens" id="vMoneyNet"></span>
    <div class="v-mbar" id="vMoneyBar" aria-hidden="true"></div><div class="v-mlegend" id="vMoneyLegend"></div>
    <div class="v-mhero-debt" id="vMoneyDebtNote"></div>`;
  const sec = (id, title, action) => { const s = document.createElement("section"); s.className = "v-msec"; s.id = id;
    s.innerHTML = `<div class="v-msec-head"><h2 class="v-msec-title">${title}</h2>${action ? `<button type="button" class="v-iconbtn" data-act="${action[0]}" aria-label="${action[1]}" title="${action[1]}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/></svg></button>` : ""}</div><div class="v-msec-body"></div>`; return s; };
  const accSec = sec("vMoneyAccounts", "บัญชี", ["accounts", "จัดการ"]);
  const invSec = sec("vMoneyInvest", "ลงทุน");
  const keepSec = sec("vMoneyKeep", "เงินสำรองและเป้าหมาย");
  const owedSec = sec("vMoneyOwed", "หนี้และเงินให้ยืม");

  // ของเดิม: สินทรัพย์รวม (พับได้) ย้ายเข้าการ์ดมูลค่าสุทธิเป็น "ที่มาของตัวเลข" / ทางลัดซ่อน (แถวใหม่แทน)
  const assets = document.getElementById("vAssets");
  const shortcuts = document.getElementById("vShortcuts");
  const cards = view.querySelector(".hero-cards");
  const emergency = document.getElementById("emergencyDashboardCard"), goals = document.getElementById("goalsCard");
  view.insertBefore(hero, cards || view.firstChild);
  if(assets) hero.append(assets);
  if(shortcuts) shortcuts.classList.add("v-native-hidden");
  hero.after(accSec); accSec.after(invSec); invSec.after(keepSec); keepSec.after(owedSec);
  const keepBody = keepSec.querySelector(".v-msec-body");
  if(emergency) keepBody.append(emergency);
  if(goals) keepBody.append(goals);
  accSec.querySelector('[data-act="accounts"]').addEventListener("click", () => tap("manageAccountsBtn"));

  // ---------- วาด ----------
  function draw(){
    const A = vaultetAssets(), net = vaultetNetWorth(), debt = getTotalDebts(), owed = getTotalReceivablesOutstanding(), reserved = getTotalReserved();
    document.getElementById("vMoneyNet").textContent = money(net);
    if(net < 0) document.getElementById("vMoneyNet").style.color = "var(--v-out)"; else document.getElementById("vMoneyNet").style.color = "";
    // แถบสัดส่วน: เฉพาะส่วนที่เป็นบวก
    const single = accounts.length <= 1;
    const parts = [[single ? "เงินพร้อมใช้" : "ในบัญชี", Math.max(0, A.total), "var(--v-accent)"], ["พอร์ตหุ้น", A.stock, "var(--v-xfer)"], ["เป้าหมาย", A.goals, "var(--v-save)"],
      ["เงินสำรอง", A.em, "var(--v-cat-4)"], ["ออม/ลงทุนอื่น", A.rest, "#b39ddb"], ["คนอื่นติดเรา", owed, "var(--v-muted)"]].filter(p => p[1] > 0);
    const sum = parts.reduce((s, p) => s + p[1], 0);
    document.getElementById("vMoneyBar").innerHTML = sum ? parts.map(p => `<i style="flex:${p[1]};background:${p[2]}"></i>`).join("") : "<i></i>";
    document.getElementById("vMoneyLegend").innerHTML = parts.map(p => `<span><i style="background:${p[2]}"></i>${p[0]} ${Math.round(p[1] / sum * 100)}%</span>`).join("");
    document.getElementById("vMoneyDebtNote").textContent = debt > 0 ? "หักหนี้แล้ว " + money(debt) : "";

    // บัญชี + เงินกันไว้
    const accBody = accSec.querySelector(".v-msec-body");
    const titleEl = accSec.querySelector(".v-msec-title"); if(titleEl) titleEl.textContent = single ? "เงินสดและพร้อมใช้" : "บัญชี";
    accBody.innerHTML = `<div class="v-mlist">${accounts.map(a => `<button type="button" class="v-mrow" data-acc="${escapeHtml(a.id)}"><span class="v-mrow-ic">${svg(accIcon(a.name))}</span><span class="v-mrow-main"><span class="v-mrow-t">${escapeHtml(single ? "เงินพร้อมใช้" : a.name)}</span></span><span class="v-mrow-v v-sens">${money(computeAccountBalance(a.id))}</span></button>`).join("")}
      ${reserved > 0 ? `<button type="button" class="v-mrow" id="vMoneyReservedRow"><span class="v-mrow-ic">${svg(IC.shield)}</span><span class="v-mrow-main"><span class="v-mrow-t">เงินกันไว้</span><span class="v-mrow-s">ใช้ได้จริง ${money(A.total - reserved)}</span></span><span class="v-mrow-v v-sens">${money(reserved)}</span></button>` : `<button type="button" class="v-mrow v-mrow-add" id="vMoneyReservedRow"><span class="v-mrow-ic">${svg(IC.shield)}</span><span class="v-mrow-main"><span class="v-mrow-t">เงินกันไว้</span><span class="v-mrow-s">กันเงินไว้จ่ายเรื่องที่รู้ล่วงหน้า</span></span>${svg(IC.chev, "v-mrow-chev")}</button>`}</div>`;
    accBody.querySelectorAll("[data-acc]").forEach(b => b.addEventListener("click", () => tap("manageAccountsBtn")));
    accBody.querySelector("#vMoneyReservedRow").addEventListener("click", () => tap("manageReservedBtn"));

    // ลงทุน
    let pf = { value: 0, cost: 0 }; try{ pf = (window.vaultetPortfolioSummary && window.vaultetPortfolioSummary()) || pf; }catch(e){}
    const pl = pf.value - pf.cost, has = pf.cost > 0 || pf.value > 0;
    invSec.querySelector(".v-msec-body").innerHTML = `<button type="button" class="v-mrow v-mrow-card" id="vMoneyPfRow"><span class="v-mrow-ic v-mrow-ic-pf">${svg(IC.chart)}</span>
      <span class="v-mrow-main"><span class="v-mrow-t">พอร์ตหุ้น</span><span class="v-mrow-s">${has ? "มูลค่าตามราคาล่าสุดที่ดึงได้" : "ยังไม่มีหุ้น · แตะเพื่อเริ่ม"}</span></span>
      ${has ? `<span class="v-mrow-side"><span class="v-mrow-v v-sens">${money(pf.value)}</span>${Math.abs(pl) >= 0.5 ? `<span class="v-mrow-pl v-sens ${pl >= 0 ? "is-up" : "is-down"}">${pl >= 0 ? "+" : "−"}${money(Math.abs(pl)).replace("-", "")} (${pf.cost ? Math.abs(pl / pf.cost * 100).toFixed(1) : "0"}%)</span>` : ""}</span>` : svg(IC.chev, "v-mrow-chev")}</button>`;
    invSec.querySelector("#vMoneyPfRow").addEventListener("click", () => tap("openPortfolioBtn"));

    // หนี้และเงินให้ยืม
    const activeDebts = debts.filter(d => toCents(d.outstandingBalance) > 0);
    const activeLoans = loans.filter(l => toCents(loanOutstanding(l)) > 0);
    const debtSub = !activeDebts.length ? "ไม่มีหนี้ค้าง"
      : activeDebts.length === 1 ? escapeHtml(activeDebts[0].name || "หนี้สิน") + (activeDebts[0].gracePeriod ? " · Grace Period" : "")
      : escapeHtml(activeDebts[0].name || "หนี้สิน") + " และอีก " + (activeDebts.length - 1) + " รายการ";
    const loanSub = !activeLoans.length ? "ไม่มีค้าง"
      : activeLoans.length === 1 ? escapeHtml(activeLoans[0].person || activeLoans[0].name || "1 รายการ")
      : escapeHtml(activeLoans[0].person || activeLoans[0].name || "1 คน") + " และอีก " + (activeLoans.length - 1) + " คน";
    owedSec.querySelector(".v-msec-body").innerHTML = `<div class="v-mtiles">
      <button type="button" class="v-mtile" id="vMoneyDebtTile"><span class="v-mtile-k">ฉันติดคนอื่น</span><span class="v-mtile-v v-sens${debt > 0 ? " is-debt" : ""}">${money(debt)}</span><span class="v-mtile-s">${debtSub}</span></button>
      <button type="button" class="v-mtile" id="vMoneyLoanTile"><span class="v-mtile-k">คนอื่นติดฉัน</span><span class="v-mtile-v v-sens">${money(owed)}</span><span class="v-mtile-s">${loanSub}</span></button></div>`;
    owedSec.querySelector("#vMoneyDebtTile").addEventListener("click", () => tap("manageDebtsBtn"));
    owedSec.querySelector("#vMoneyLoanTile").addEventListener("click", () => tap("manageLoansBtn"));
  }
  const safeDraw = () => { try{ draw(); }catch(e){ console.error(e); } };
  registerViewRenderer("plan", safeDraw);
})();
