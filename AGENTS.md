# Vaultet — Agent Rules

แอปบันทึกรายรับรายจ่ายส่วนตัวแบบ PWA ของ Han (ใช้เองคนเดียว) เขียนด้วย HTML/CSS/JS ล้วน ไม่มี build step ไม่มีเซิร์ฟเวอร์ ข้อมูลทั้งหมดอยู่ใน `localStorage` บนเครื่อง โฮสต์บน GitHub Pages (`main`)

## วิธีสื่อสารกับ Han และหลักรายงานความจริง
- ตอบเป็น **ภาษาไทย** สั้น เป็นกันเอง เลี่ยงศัพท์เทคนิค (ยกเว้นโค้ด ชื่อไฟล์ ชื่อเทคนิค) · ใช้สรรพนาม `they/them` หากพูดถึงบุคคลที่ไม่ทราบเพศ
- ถ้า Han ถามความเห็นหรือขอคำแนะนำ → **ตอบก่อน ห้ามแก้โค้ด** จนกว่าจะบอกว่า "ทำเลย / เริ่มเลย / แก้เลย" · เสนอทางเดียวที่แนะนำพร้อมข้อเสีย
- รายงานความจริงเสมอ: แยกให้ชัดว่าอะไร **ทดสอบแล้ว** (ด้วยข้อมูลจำลอง/fetch จำลอง) และอะไร **ยังไม่ได้ทดสอบ** (เช่น API จริงหรือมือถือจริง) · เชื่อผลที่ Han เจอบนมือถือจริงเสมอ
- **ห้ามแต่งข้อความ/สถานะ/ตัวเลขหลอกตา** (เช่น ข้อความกำลังประมวลผลที่ไม่ได้เกิดขึ้นจริง) · เรื่องที่ใช้เงินจริงต้องถามก่อนและห้ามเดาราคา
- เตือนเมื่อไฟล์ JS/CSS เกิน ~600 บรรทัด (ปัจจุบัน `app/17-rhythm.js` ~584 บรรทัด, `app/09-nav-home.js` ~575 บรรทัด, `dialog.js` ~561 บรรทัด, `css/17-ds-features.css` ~555 บรรทัด, `app/04-compare-totals.js` ~552 บรรทัด, `css/16-ds-redesign.css` ~528 บรรทัด, `app/14-report.js` ~459 บรรทัด, `app/17a-want.js` ~395 บรรทัด — ใกล้เกณฑ์เตือนถ้าจะเพิ่มต่อให้แยกไฟล์; `index.html` 866 บรรทัดแยกไม่ได้เพราะไม่มี build)
- แนะนำโมเดลสั้นๆ 1 บรรทัด **เฉพาะตอนเริ่มงานใหม่หรือเมื่อขนาดงานเปลี่ยนชัด** (ไม่ต้องทักทุกข้อความ และห้ามขวางงานที่ Han สั่งให้ทำแล้ว): งานเล็ก/แก้จุดเดียว/ข้อความ/CSS นิดหน่อย → `Gemini Helium` · งานฟีเจอร์ทั่วไป/วางแผนแล้วทำหลายไฟล์ → `Orchestrator (Neon)` หรือ `Orchestrator (Carbon)` · งานออกแบบซับซ้อน/รื้อโครงสร้างใหญ่/บั๊กยาก → `Gemini Neon` เดี่ยว หรือ `Claude Opus 5.5` (และ `Claude Sonnet 5.5` ถ้าอยากได้มุม UX/UI หรือโค้ดอีกแนว)

## Tech Stack และโครงสร้างไฟล์สำคัญ
- **Stack**: Vanilla HTML/CSS/ES6+ JS บน global scope เดียวกัน ไม่มี bundler · Google Fonts (`IBM Plex Sans Thai`, `IBM Plex Mono`) · Google Identity Services (`drive.file`) สำหรับสำรอง Drive · Gemini API + OpenRouter fallback · Twelve Data + `open.er-api.com` สำหรับราคาหุ้น/อัตราแลกเปลี่ยน · `package.json` ใช้เฉพาะรันเทสต์ Playwright
- **ไฟล์ราก**:
  - `index.html` (866 บรรทัด) — โครงหน้าทั้งหมด, สคริปต์กันแวบตอนเปิดแอปเมื่อเปิดล็อก (`vlock_v1`), แท็ก `<link>` 19 ตัว + `<script>` 40 ตัว = 59 แท็กแบบ `?v=dsN` (ปัจจุบัน `ds127`)
  - `dialog.js` — กล่องโต้ตอบในแอป (`vaultetConfirm/Ask/Alert/Form/Prompt/Choice`), แผ่นล่าง (`vaultetPick`/`vaultetPickDate`/`vaultetCalendar` รองรับ `min`/`max`/`vaultetSnack`), `vaultetDateLabel`, `vaultetIcon`, และ `vaultetEnhanceField`
  - `openrouter.js` (`window.vaultetOR`) — ตัวสำรอง OpenRouter, แปลงฟอร์แมต, เพดานค่าใช้จ่าย, เลือกโมเดล
  - `ui.js` — `UI_VERSION` (`"ds127"`), หน้าตั้งค่า (`#ux-more`; ไม่มีสวิตช์เควสแล้ว), เมนู AI (`#aiMenu` + ประวัติแชท `#aiMenuHist`), ศูนย์แจ้งเตือน, ล็อกการเลื่อนหน้า, แถบเช็กรุ่นใหม่ (`index.html?chk=...`)
  - `sw.js` — Service Worker (`CACHE = 'vaultet-shell-v8'`, `HTML_WAIT = 1200`): ไฟล์ `?v=dsN` ใช้ cache-first, `index.html` แข่งเน็ตไม่เกิน 1.2 วิแล้วถอยใช้ cache, ข้าม `?chk=`, ติดตั้งแล้วแคชไฟล์ `?v=dsN` ทุกตัวที่อยู่ใน `index.html`
  - `manifest.webmanifest`, `icon-d-{180,192,512}.png`, `_config.yml` (รายการ exclude ของ GitHub Pages)
- **ลำดับโหลดสคริปต์ใน `index.html` (สำคัญ ห้ามสลับ)**:
  1. `dialog.js`
  2. `app/01..17-*.js` (`07b` หลัง `07`, `09b` หลัง `09`, `14b` หลัง `14`, `17a` ก่อน `17b`, รวม 22 ไฟล์):
     - `01-base.js` (ลบคีย์ `vaultet_twin_snapshot_v1` เก่า, SW, backup schema v3, `VAULTET_BACKUP_EXCLUDED_KEYS`, Drive sync), `02-state.js` (state, `toCents()`, localStorage CRUD), `03-calc.js` (recurring, forecast, period analysis), `04-compare-totals.js` (ยอดบัญชีแบบรอบเดียว `computeAllAccountBalances`, net worth, โหมดบัญชีเดียว, `deleteEntryById`, ไอคอนหมวด Style A `vaultetCatIcon`/`txListHtml`), `05-render-form.js` (view-scoped renderer `registerViewRenderer`/`flushVaultetView`/`renderListOnly`, `render()`, ฟอร์ม), `06-backup-ui.js` (`commitEntry()` + rollback, debounce ช่องค้นหา, import/export), `07-boot-money.js` (**รัน `render()` ทันทีตอนโหลด** + บัญชี/เงินกันไว้/หนี้/สรุปกำลังจะต้องจ่าย), `07b-loans.js` (**รัน `syncLoanRepaymentEntries()` ทันทีตอนโหลด** + เงินให้ยืม), `08-plans-ui.js` (จ่ายประจำ/เงินสำรอง/งบ), `09-nav-home.js` (แถบล่าง 4 แท็บ `home`/`analysis`/`plan`/`chat` + `more`/`list`, `vaultetGo`, สแตกหน้าย่อย `vaultetSubDepth`/`vaultetSubRoot`, พับ/กาง `#upcomingCard` และ `#notificationDashboardCard` แบบฉลาด `vaultet_ui_know_state_v1`), `09b-profile.js` (โปรไฟล์ `vaultet_user_profile_v1`, ย้ายเป้าหมาย), `10-ai-ui-lock.js` (จัดปุ่มหัวแชท, ล็อก PIN 6 หลัก `vlock_v1`), `11-tools.js` (เทมเพลต, เป้าหมาย `vaultet_goals_v1`, Advisor Preview, แชทใหม่ตอนเปิดแอป), `12-portfolio.js` (พอร์ตหุ้น + แถบเตือน Drive), `13-form-v2.js` (ฟอร์ม 2 ขั้นตอนแบบ A `vaultetFormGo`/`vaultetFormStep`/`vaultetFormCanBackToStep1` + แป้นตัวเลขวงกลมด้านฝังหน้า 1 + แคปซูลวันที่/บัญชี + การ์ดสรุปแตะแก้ + ไอคอนหมวดวงกลม Style A + `vaultetPick`), `14-report.js` (หน้ารายงาน v2 `vaultet_ui_report_v1` — กราฟ 6 ช่วงนิ่งด้านบน, สลับ 6 ช่วง/รับ-จ่าย, แถบสัดส่วนรวม, สรุป 2×2 + เทียบช่วงแบบ lazy), `14b-report-sheet.js` (แผ่นล่างรายละเอียดหมวด `#reportCatOverlay` + กราฟจิ๋ว 6 ช่วงแตะแอบดูเฉพาะในแผ่น + ปัดลงปิด + แตะแก้รายการ), `15-money.js` (หน้าเงินของฉัน), `16-polish.js` (เตือนสำรองในกระดิ่ง `backup-YYYY-MM`, ปุ่ม/ปัดย้อนมือถือ 1 ชั้นกัน Chrome intervention `vaultetBackStep`, `<details>` ลื่นรวม `.v-g-det`), `17-rhythm.js` (ตรรกะเลเวล สมุดรางวัลถาวร `vaultet_awards_v1` เควสสัปดาห์/เดือนรวมเควสคลิป+Want หมุดหมาย จังหวะ 7 วัน ปิดวันไม่เสียเงิน `vaultet_rhythm_v1`, ชิปจดบ่อย `#freqRow`, `vaultetHaptic`), `17a-want.js` (การ์ด Want แบบกระชับในหน้าเกม `#wantPanel` + แผ่นล่างตั้งค่า `#wantCfgOverlay` และประวัติ `#wantHistOverlay`, `vaultet_want_rules_v1`/`vaultet_want_clips_v1`, แถบแจ้งสิทธิ์ `#wantHint` ในฟอร์ม), `17b-game.js` (หน้าเกมแยก `#ux-game` เปิดจากรูปโปรไฟล์หน้าหลัก `#uxAvatarBtn` ซึ่งมีวงแหวน EXP + ป้าย `Lv.N` ผ่าน `data-lv`/`--exp`; กล่องพับลูกศร SVG `.v-g-det`; ประวัติ EXP รวมรายวันเป็นรายเดือน; ปุ่มฟันเฟือง `#gameSettingsBtn` ไปตั้งค่า)
  3. `openrouter.js`
  4. `ai/01..12-*.js` (`04b` หลัง `04`, `05b` หลัง `05`, `07b` หลัง `07`, รวม 15 ไฟล์):
     - `01-settings.js` (คีย์ Gemini ≤10 อัน, สวิตช์ปิดคีย์รายตัว `vaultet_ai_keyoff_local`, สวิตช์ใช้ Gemini กับแชท `vaultet_ai_chat_gemini_local`, หน้า UI Smart Memory ปักหมุด/ป้ายถาวร-ชั่วคราว-หมดอายุ), `02-gemini.js` (`gemini-3.8-flash` → `gemini-3.6-flash` เมื่อ 404, หมุนคีย์ 429/503, `fetchGeminiWithRetry` สลับไป OpenRouter เงียบๆ), `03-snapshot.js` (snapshot การเงิน, `buildYearlySummary`, เงินให้ยืม/เงินกันไว้รายรายการ, หมวดรายเดือนครบ, Advisor Intelligence — ลบ Twin snapshot แล้วใน `ds98`), `04-brain-chat.js` (prompt: snapshot + ~60 รายการ + Smart Memory ≤40 + ประวัติแชท ≤16 + ปลดล็อกการบวกลบเทียบเลข), `04b-lookup.js` (ค้นข้อมูลย้อนหลังข้ามปีและรวมยอดในเครื่องด้วย `toCents()` สำหรับคำถามนั้น), `05-memory-status.js` (`@@ACTION@@` รวม `saving`/`transfer` + Smart Memory `@@MEMORY_ADD@@`/`@@MEMORY_UPDATE@@`/`@@MEMORY_DELETE@@` แยก `evergreen`/`temp`/`expiresAt`/`pinned` + ล้างหมดอายุ, การ์ดยืนยัน `renderAiActionCard`/`executeAiAction`/`undoAiAction`, `vaultet_ai_keystate_local`, คำสั่งปรับแต่งรายข้อ `vaultet_ai_instructions_v1`), `05b-memory-tidy.js` (ปุ่มจัดระเบียบความจำด้วย AI + กล่องยืนยันก่อนแก้จริง), `06-stream-proactive.js` (SSE stream, `maxOutputTokens: 8192`, `acceptOrKeep()` เก็บคำตอบถูกตัด ≥40 ตัวอักษร, `aiRoundMoneyText`, proactive rules), `07-weekly.js` + `07b-weekly-ui.js` (สรุปรายสัปดาห์), `08-notify-chat.js` (ศูนย์แจ้งเตือน `vaultet_notifications_v1`, ช่วงเงียบ 23:00–07:00, proactive card แคชวันละครั้ง), `09-chat-ui.js`, `10-confirm-boot.js` (แผ่นยืนยัน + บูต AI + ล้างความจำหมดอายุ + รัน `window.__vaultetAiPatches`), `11-chat-look.js` (หน้าแชทว่าง + 4 คำถามแนะนำ), `12-voice.js` (ไมค์ `#aiChatMicBtn` → Gemini ถอดข้อความ, ปุ่มอ่าน `speechSynthesis` + สลับความเร็ว 4 ระดับ `vaultet_ai_speak_rate_local` เริ่มที่ `×1.25`)
  5. `ui.js`
- **CSS (`css/`, 19 ไฟล์ เรียงลำดับใน `index.html`)**: `01..12-old-*.css` (ของเก่า ~5.0k บรรทัดหลังล้างรอบแรก) → `13..19-ds-*.css` (ดีไซน์ใหม่โหลดทับทีหลัง; แยก `17-ds-features.css` ใน `ds98`, `18-ds-ai-chat.css` ใน `ds110`, `19-player.css` ใน `ds125`)

## กฎเหล็ก สไตล์โค้ด และข้อห้าม
### สถาปัตยกรรมและ CSS
- **ไม่ hoist ข้ามไฟล์**: โค้ดที่รันตอนโหลด (`render()` ใน `app/07`, `syncLoanRepaymentEntries()` ใน `app/07b`) เรียกฟังก์ชันในไฟล์หลังกว่าไม่ได้ · ใช้ `registerViewRenderer(viewId, fn)` จาก `app/05-render-form.js` แทนการห่อ `render = function()` · โค้ดใน `app/*` ที่ต้อง patch ฟังก์ชันใน `ai/*` ต้องลงทะเบียนผ่าน `window.__vaultetAiPatches`
- **เพิ่มไฟล์ใหม่ใน `app/`, `ai/`, หรือ `css/`**: ต้องใส่แท็ก `<script>`/`<link>` พร้อม `?v=dsN` ใน `index.html` เสมอเพื่อให้โหลดและถูก `sw.js` แคช
- **ลำดับ CSS ห้ามสลับ**: กฎใหม่ให้เพิ่มท้าย `css/17-ds-features.css` (หรือแยก `css/18-...` ถ้าเกิน ~600 บรรทัด) ใช้โทเค็น `--v-*` และ `html body #id ...` + `!important` เมื่อต้องทับของเก่า
- **กับดัก CSS เก่า**:
  - ห้ามตั้ง `display` ตรงๆ บน `#ux-*` (สลับหน้าผ่าน class `.active` เท่านั้น)
  - หลีกเลี่ยงชื่อ class ที่มีคำว่า `primary`, `income`, `positive`, `expense`, `negative` (`css/05-old-themes.css` บังคับสีทับด้วย `[class*="..."] !important`) และระวังกฎ `:has()` ใน CSS เก่า
  - คง `.backup-banner.show` ไว้ (ยังใช้กับแถบเตือน Drive) · หากจะล้าง CSS เก่าเพิ่มต้องทดสอบเทียบสไตล์ทุกสถานะ/หลายความกว้างจอเหมือนรอบ `ds94`

### UI และของที่ห้ามนำกลับ
- ธีมมืดแบบแอปธนาคาร เรียบ นิ่ง ไม่กระโดด ออกแบบสำหรับจอกว้าง ~380px จัดกึ่งกลาง · ไอคอนแอปตัว V สีเขียวบนพื้นดำสนิท
- **ห้ามใช้ `alert`/`confirm`/`prompt` ของเบราว์เซอร์** ใช้ API ใน `dialog.js` เท่านั้น (`vaultetEnhanceField` เปลี่ยน `<select>`/`input[type=date|month]` ที่ไม่มี `data-native` เป็นปุ่ม `.v-fbtn-auto` อัตโนมัติ)
- **ห้ามใช้เครื่องหมาย `✓` / `✗` บน UI** (ใช้คำไทยธรรมดา เช่น "ลบแล้ว" "ยืนยัน") · **ห้ามใช้อีโมจิเป็นไอคอน** (ใช้ SVG / `window.vaultetIcon`)
- ประวัติแชทอยู่ในเมนู AI (`#aiMenuHist`: แตะเปิด กดค้างเปลี่ยนชื่อ/ลบ ไม่มีปุ่มกากบาทต่อแถว) · **ห้ามนำของที่เคยตัดออกกลับมา**: ปุ่มประวัติแชทแยกบนหัวแชท (`#aiChatHistoryBtn`), ปุ่มเทียบโมเดล, ระบบลากจัดเรียงทางลัด, ตัวนับการใช้งานจำลอง, การ์ดคะแนน Financial Brain, หน้า Forecast, ปุ่มลูกตาซ่อนตัวเลข (`#vEyeBtn`), ปุ่มลอย FAB, แท็บตั้งค่าที่แถบล่าง, แถบเพิ่มยอดหนี้ กยศ., ฟอร์มเป้าหมายซ้ำในหน้าโปรไฟล์, โค้ดสรุป Twin snapshot (`vaultet_twin_snapshot_v1`), ปุ่มพิมพ์ด้วย AI ในฟอร์ม (`#vAiEntryBtn`), แถวปุ่มลัดจำนวนเงิน (`#quickAmountRow`), และแถบแจ้งบันทึกแบบยาวพร้อมปุ่มย้อนหลังบันทึกรายการ (ใช้เฉพาะ toast สั้นๆ แบบปัดปิดได้ "บันทึกเรียบร้อยแล้ว" ไม่มีปุ่มย้อน)

### ความปลอดภัย การเงิน และ AI
- **ห้ามใส่คีย์ API/ความลับในโค้ด ไฟล์สำรอง หรือ commit**: `collectVaultetLocalStorage()` (`app/01-base.js`) สำรองทุกคีย์ที่ขึ้นต้น `finance_tracker_` หรือ `vaultet_` อัตโนมัติ → **ถ้าเพิ่มคีย์ความลับหรือคีย์เฉพาะเครื่องต้องเพิ่มใน `VAULTET_BACKUP_EXCLUDED_KEYS` เสมอ** (กำหนดใน `app/01-base.js`, `openrouter.js`, `app/12-portfolio.js`)
- **ความถูกต้องทางบัญชี**: คำนวณเงินเป็นสตางค์จำนวนเต็ม (`toCents()`) · `commitEntry()` ต้องคง atomic rollback เมื่อ `localStorage` เต็ม · เงินให้ยืมหักเงินสดแต่ไม่นับเป็นรายจ่าย, เงินคืน (`source: "loan_repayment"`) และ "ถอนเงินออม" (`WITHDRAW_CAT`) ไม่นับเป็นรายรับจริง · หนี้ กยศ. รวมใน net worth แต่ไม่หักเงินพร้อมใช้/forecast · `deleteEntryById` ลบรายการขายหุ้นที่ผูกไว้ด้วย · โหมดบัญชีเดียว (`body.v-single-account`) ซ่อนโอนเงินและตัวเลือกบัญชี · `computeNextDueDate` ยึดวันจาก `startDate`
- **AI & เสียง**:
  - `@@ACTION@@` ต้องผ่านการ์ดยืนยัน (`renderAiActionCard`) ทุกครั้ง ห้ามแก้ข้อมูลเองโดยผู้ใช้ไม่กดยืนยัน
  - เสียงในแชท (`ai/12-voice.js`) ใช้คีย์ Gemini ฟรีเท่านั้น **ห้ามผ่าน `fetchGeminiWithRetry` หรือสลับไป OpenRouter** (กันเสียเงิน) · ผลถอดเสียงและคำถามแนะนำใส่แค่ในช่องพิมพ์ ห้ามส่งเอง · ปุ่ม "อ่าน" ใช้ `speechSynthesis` ของเครื่องไม่เรียก AI
  - คง `"vaultet_twin_snapshot_v1"` ไว้ใน `VAULTET_BACKUP_EXCLUDED_KEYS` เพื่อกันคีย์เก่าจากไฟล์สำรองเดิม
  - ไม่ลดระดับการคิดของโมเดล AI (Han ไม่ต้องการให้ฉลาดน้อยลง แม้คำตอบอาจช้า)

## วิธีรัน ทดสอบ และ Workflow การปล่อยงาน
- **รันในเครื่อง**: ไม่มี build เปิดผ่าน static server จากราก repo ได้เลย
- **ติดตั้งและรันเทสต์ (44 ไฟล์ Playwright ที่ 380px)**:
  - `npm install && npx playwright install chromium` (CI ใช้ `--with-deps`)
  - `npm test` (= `node tests/run-all.js`, ใช้เวลาหลายนาที ควรตั้ง timeout สูง; รองรับ `CHROMIUM_PATH`) · รันไฟล์เดียว: `node tests/<file>.js`
  - **กฎการเขียนเทสต์**: จำลองข้อมูลด้วย `addInitScript` + mock `window.fetch` (ไม่เรียก API จริง), ใช้ `tests/tlib.js`, พิมพ์ผลผ่าน `ok(...)` เท่านั้น (`run-all.js` จะให้ตกถ้ามี `console.log` แปลกปลอม), เพิ่มไฟล์เทสต์ใหม่ต้องใส่ใน `FILES` ของ `tests/run-all.js`, คลิกแท็บ AI จริงแทนการเรียก `vaultetGo('chat')` อย่างเดียว, ใช้ `T.dlgOK` กับช่องที่ถูกซ่อนโดย `vaultetEnhanceField`
- **ขั้นตอนปล่อยเวอร์ชันเมื่อแก้โค้ดเว็บ (`dsN`)**:
  1. แก้โค้ด (ถ้าเพิ่มไฟล์ใหม่ให้ใส่ใน `index.html` ด้วย `?v=dsN`)
  2. เพิ่มเลข `dsN` ให้ตรงกัน **ครบทั้ง 3 จุด**: (ก) แท็ก `?v=dsN` ทุกตัวใน `index.html` (59 แท็ก) (ข) `UI_VERSION` ใน `ui.js` (ค) regex เช็กเลขรุ่นใน `tests/audit-fixes.js` (บรรทัด 79) · *(แก้เฉพาะเอกสาร/`_config.yml` ไม่ต้องเพิ่ม `dsN`; แก้ `CACHE` ใน `sw.js` เฉพาะเมื่อเปลี่ยนตรรกะแคชและอัปเดต `tests/audit-fixes.js` ด้วย)*
  3. ปรับ/เพิ่มเทสต์และรัน `npm test` ให้ผ่านทั้งหมด
  4. Commit และ push ขึ้น `main` (GitHub Pages เผยแพร่จาก `main` และ CI `.github/workflows/test.yml` ชื่อ `tests` รันอัตโนมัติ) · ไม่สร้าง PR ถ้าไม่ได้ขอ
  5. รายงาน Han: เลข `dsN`, สิ่งที่เปลี่ยน, สิ่งที่ให้ลองบนมือถือ, ส่วนที่ทดสอบแล้ว/ยังไม่ได้ทดสอบ, และเตือนว่าย้อนได้ด้วยคำว่า "ย้อน" (`git revert` commit ล่าสุดแล้ว push เข้า `main`, ห้าม force push/reset)
- **สร้าง APK ทดลอง (ถ้าต้องการ)**: GitHub Actions → `build-apk` (`.github/workflows/apk.yml`) → Run workflow (`workflow_dispatch`) → ดาวน์โหลด artifact `vaultet-apk`
