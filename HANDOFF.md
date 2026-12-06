# HANDOFF: KoPor Order Price Calculator PWA
Generated: 2026-12-06 16:22 | Source session: D14 phase (ดู `docs/audit/DEEPCHECK-2026-12-04.md` + `docs/relay/D14-PLAN.md` + `docs/relay/D14-OUTPUT.md`) — ปิดช่องโหว่ D14 (แนวทางที่ 1) ต่อจากรอบ `DEEPCHECK-FIX` (`8d2d59c`, `v16`) และ `DEEPCHECK-FIX2` (`63e666a`, `v17`): ใน Candidate A ของออเดอร์คละ (`calculateMixedPrice`), `repeat` bucket (`size 5/7`) ที่ข้างในเป็นหมึกล้วน (0 cold units) ให้คิดผ่าน `squidTailBuckets()` (`889` แทน `833`) ทั้งใน PWA (`price-calculator.js`) และ `kopor-line-bot` (`Pricecalculator.js`) เพื่อกันราคาถูกลงเมื่อเพิ่มหมู/แตงกวา 1 กระปุก → test suite ผ่าน 3,435 assertions (รวม sweep `0..20×0..20` ทั้งจัดส่งและรับเอง), regression 0/441 mismatch, crosscheck 0 mismatch → cache bump `v17→v18` → Deploy ขึ้น Production ทั้งคู่แล้ว (PWA `master` `v18` และ `kopor-line-bot` GAS Deployment `@20`)

## 🎯 ภาพรวมงาน (สำหรับคนที่เพิ่งเห็นไฟล์นี้ครั้งแรก)
- เครื่องมือคำนวณราคาออเดอร์สำหรับทีมแอดมิน **KoPor Group** — static site ล้วนๆ ไม่มี backend/API/AI ใดๆ คำนวณฝั่ง client ทั้งหมด
- แอดมินกรอกจำนวนสินค้า 3 รายการ (หมึกกังฟู/หมูหมัดฮุค/กวาบี่กวาบอง) → เลือกโหมดรับสินค้า (🚚 จัดส่ง หรือ 🏪 รับเองที่ร้าน) → เห็นราคา+ขั้นตอนราคาทันที → กด copy ข้อความสรุปเอาไปวางตอบลูกค้าในแชทช่องทางอื่น (LINE OA เป็นต้น) เอง
- ทุกบรรทัดราคาในสรุปตอนนี้บอก**สินค้าที่นับรวมในโปรนั้นๆ** (เช่น "หมูหมัดฮุค 2 + กวาบี่กวาบอง 3") พร้อมป้ายประเภทส่ง `[ส่งเย็น]` (หมู/แตงกวา) หรือ `[ส่งปกติ]` (หมึก) ต่อท้ายชื่อโปร — ดูตัวอย่างเต็มในหัวข้อ "ข้อความสรุปฟอร์แมตเต็ม" ด้านล่าง (รายละเอียดขั้นตอนราคาเหมือนกันทุกประการทั้งสองโหมด มีแค่บรรทัดค่าส่ง/ยอดสุทธิท้ายสุดที่ต่างกัน — ดูหัวข้อ "โหมดรับเองที่ร้าน")
- มีแท็บที่สองคือ "ชุดข้อความ" — คลังข้อความสำเร็จรูปตอบลูกค้า (tracking, โปรโมชั่น, วิธีทำอาหาร ฯลฯ) ที่แอดมิน**เพิ่ม/ลบ/แก้ไข/เลื่อนลำดับเองได้อิสระ**ในหน้าเว็บเลย พร้อมระบบ **ล็อกกันกดผิดโดยอัตโนมัติ** (ต้องกดปุ่ม `✏️ แก้ไขชุดข้อความ` ก่อนจึงจะแก้/เลื่อนลำดับ/ลบ/เพิ่มได้ แล้วกด `🔒 บันทึกและล็อก` เมื่อเสร็จ — ระบบบันทึกอัตโนมัติทันทีที่พิมพ์ และมีปุ่มคืนค่าเริ่มต้น 9 ชุดหากลบออกหมด)
- โปรเจกต์พี่น้องคือ **kopor-line-bot** (path: `C:\Users\LENOVO\1xClaude-Projects\kopor-line-bot`) ซึ่งเป็นบอท LINE OA จริงที่ใช้สูตรราคา**และข้อความสรุปโหมดจัดส่ง**เดียวกันเป๊ะ (พอร์ตข้ามมาจากที่นั่น คนละ syntax — ES5/Apps Script ที่นั่น, modern JS/CommonJS ที่นี่) — **ทุกครั้งที่แก้สูตรราคาหรือ formatter ข้อความ "โหมดจัดส่ง" ที่นี่ ต้องไปแก้ `Pricecalculator.js`/`Code.js`/`Sheetservice.js` ที่นั่นให้ตรงกันด้วยเสมอ แล้ว crosscheck ด้วย `docs/relay/crosscheck.js`** (โหมด "รับเองที่ร้าน" เป็น PWA-only ไม่ต้องพอร์ตไปบอท) ดู [HANDOFF ของ kopor-line-bot](../kopor-line-bot/HANDOFF.md)
- **สถานะ:** Live PWA = `master` (`cache v18`, Deploy ขึ้น GitHub Pages แล้ว), Live LINE OA Bot = GAS Deployment `@20` (Deploy และตรวจตรงกันแล้ว)
- **Workflow ปัจจุบัน:** งานลักษณะนี้ทำผ่าน `plan-relay-auto` — ไฟล์แผน/output/รายงาน audit/สคริปต์ยืนยันอยู่ใน `docs/` (เก็บในเครื่องเท่านั้น ไม่ commit)

## 📋 SPEC ที่ fix แล้ว (ห้ามถามซ้ำ ห้ามเปลี่ยนเอง)

### URL และการเข้าถึง
- **Live URL:** https://koporgroup2025-bot.github.io/kopor-price-calculator/
- **Passcode หน้าแรก:** `250707` (plaintext compare ใน `app.js` — เป็นแค่ด่านกันคนเดินผ่าน ไม่ใช่ระบบความปลอดภัยจริง)
- **ช่องกรอก passcode เด้งคีย์บอร์ดตัวเลขบนมือถือและรองรับเว้นวรรคที่ติดมา** (`inputmode="numeric"` บน `#passcodeInput` โดยไม่มี `pattern="[0-9]*"` และใส่ `novalidate` บน `#lockForm` ใน `index.html` เพื่อให้ `.trim()` ทำงานก่อนเทียบ)
- **พฤติกรรม passcode:** ต้องใส่ทุกครั้งที่เปิด/รีโหลดแอป — ตั้งใจไม่ persist ผ่าน localStorage
- **GitHub repo:** https://github.com/koporgroup2025-bot/kopor-price-calculator (public repo, ตั้งใจ)
- **GitHub account ที่ใช้ push:** `koporgroup2025-bot` — เครื่องนี้มี `gh` CLI login ไว้หลายบัญชี **ก่อน push ทุกครั้งเช็คด้วย `gh auth status` ว่า active account เป็น `koporgroup2025-bot`** ถ้าไม่ใช่ ให้ `gh auth switch --hostname github.com --user koporgroup2025-bot` ก่อน — เจอ active account สลับเองมาแล้วหลายรอบข้ามหลาย session อย่าข้ามการเช็คนี้เด็ดขาด
- **GitHub Pages:** เปิดใช้งานแล้ว serve จาก branch `master` root (`/`)
- **CACHE_NAME:** ปัจจุบัน = `kopor-price-calc-v18` (Live บน GitHub Pages) — ครั้งถัดไปที่แก้ไฟล์ใน `PRECACHE_URLS` ให้ bump เป็น `v19`. ประวัติ: v11→v12 (ชุดข้อความ dynamic) → v12→v13 (STEPTEXT ข้อความสรุปละเอียด) → v13→v14 (โหมดรับเองที่ร้าน) → v14→v15 (PROMO1000 โปรใหม่ 939/979 + ล็อกและเลื่อนลำดับชุดข้อความ) → v15→v16 (Deepcheck fixes D1–D13) → v16→v17 (Deepcheck fixes D15–D16) → v17→v18 (D14 pure-squid repeat pricing fix)

### โหมด "🏪 รับเองที่ร้าน" (PWA-only — owner อนุมัติแล้ว)
- ปุ่ม toggle "🚚 จัดส่ง | 🏪 รับเองที่ร้าน" อยู่บนสุดของแท็บเครื่องคำนวณ (เหนือช่องกรอกจำนวนสินค้า) — ค่าเริ่มต้นเสมอคือ "🚚 จัดส่ง" ทุกครั้งที่เปิด/รีโหลดแอป **หรือกดปุ่มรีเซ็ต** (ตั้งใจไม่ persist ผ่าน localStorage เหมือน passcode)
- **กติกาคิดราคา** (คำนวณใน `calculatePickupQuote(mooQty, kwabeeQty, squidQty)` ที่ `price-calculator.js`): คิดราคาเหมือนโหมดจัดส่งทุกประการ (โปร/ขั้นตอนราคาเดียวกันเป๊ะ — `steps` ของสองโหมดเหมือนกันเสมอ) ต่างกันแค่ค่าจัดส่ง:
  - ถ้าโหมดจัดส่งมีค่าส่ง (`shipping > 0`, คือยังไม่ถึงโปรส่งฟรี) → โหมดรับเองไม่มีค่าส่งเลย (`grand = total`), ขึ้นบรรทัด "รับเองที่ร้าน: ไม่มีค่าจัดส่ง"
  - ถ้าโหมดจัดส่งค่าส่ง = 0 (ถึงโปรส่งฟรีแล้ว) → หักค่าส่งที่ซ่อนอยู่ในโปรออกครั้งเดียวเป็นส่วนลด: **-150 บาท** ถ้าออเดอร์มีหมูหมัดฮุคหรือกวาบี่กวาบอง (`mooQty+kwabeeQty > 0`, ขึ้นบรรทัด "รับเองที่ร้าน: คืนค่าส่งเย็นที่รวมในโปร = -150 บาท"), มิฉะนั้น **-50 บาท** (ขึ้นบรรทัด "รับเองที่ร้าน: คืนค่าส่งปกติที่รวมในโปร = -50 บาท")
  - ออเดอร์ว่าง (ทุกช่อง = 0) → grand = 0, ไม่มีบรรทัดค่าส่ง
- ใน UI: `#shippingLine` แสดงบรรทัดค่าส่ง (โหมดจัดส่ง) หรือบรรทัด "รับเองที่ร้าน: ..." (โหมดรับเองที่ร้าน) แล้วแต่โหมด, ใส่ class `.free` (สีเขียว) เมื่อค่าส่ง=0 (โหมดจัดส่ง) หรือเมื่อมีส่วนลด (โหมดรับเองที่ร้าน)
- ข้อความสรุปที่ copy ก็เปลี่ยนบรรทัดค่าส่ง+ยอดสุทธิตามโหมดเดียวกัน (ดูหัวข้อ "ข้อความสรุปฟอร์แมตเต็ม")
- **บอท LINE ไม่มีโหมดนี้และจะไม่มี — บอทคิดราคาแบบจัดส่งเสมอ** (ดู [HANDOFF ของ kopor-line-bot](../kopor-line-bot/HANDOFF.md))

### ฟีเจอร์แท็บ "ชุดข้อความ" แบบ dynamic + ปุ่มล็อก/บันทึก & เลื่อนลำดับ (อัปเดตล่าสุด 2026-12-04)
เปลี่ยนจากเดิมที่มี 8 กล่อง `<textarea>` ตายตัวใน HTML → เป็นระบบ data-driven เก็บทุกชุดไว้ใน `localStorage` key เดียว พร้อมโหมดล็อกกันกดผิด:

- **Storage key:** `kopor.messageSets` — เก็บเป็น JSON array ของ `{id, title, text}` (อ่าน/เขียนผ่าน `safeGetStorage`/`safeSetStorage` ที่มี `try/catch` ป้องกันแอปค้างเมื่อเบราว์เซอร์บล็อก storage)
- **Default 9 ชุด** นิยามไว้ใน `app.js` ตัวแปร `DEFAULT_MESSAGE_SETS`: แจ้ง Tracking, ข้อมูลการโอนเงิน, ประกาศแพ็กเกจใหม่, หมูหมัดฮุค (สินค้า), หมึกกังฟู (สินค้า), กวาบี่กวาบอง (สินค้า), โปรโมชั่น (2 สินค้า), วิธีทำหมู, ไม่มีเก็บเงินปลายทาง (COD)
- **ระบบล็อกกันกดผิด (`isMessagesUnlocked`, default = `false` ไม่ persist):**
  - เปิดแอปมาทุกครั้ง แท็บชุดข้อความจะอยู่ในสถานะ **ล็อก** (`readOnly = true` ทั้งชื่อและเนื้อหา, ซ่อนแถบ `.msg-edit-actions` (`▲`, `▼`, `🗑`) และปุ่ม `+ เพิ่มชุดข้อความใหม่`) กดได้เฉพาะปุ่ม **"คัดลอก"**
  - เมื่อกดปุ่ม `#toggleEditMessagesBtn` (`✏️ แก้ไขชุดข้อความ`) → ปลดล็อกให้แก้ไขชื่อ/ข้อความ, แสดงแถบ `.msg-edit-actions` (ปุ่ม `▲` / `▼` ฝั่งซ้าย และ `🗑` แยกอยู่ฝั่งขวา) และปุ่ม `+ เพิ่มชุดข้อความใหม่` โดยข้อความ hint แจ้งว่าบันทึกอัตโนมัติทันที และปุ่มบนสุดจะเปลี่ยนเป็น `🔒 บันทึกและล็อก`
  - หากลบการ์ดออกหมด (`messageSets.length === 0`) จะแสดงหน้า `.messages-empty` พร้อมปุ่มคืนค่าชุดข้อความเริ่มต้น 9 ชุด
- **Migration อัตโนมัติแบบครั้งเดียว (`kopor.promoMigratedV15`):** ใน `loadMessageSets()` จะตรวจสอบอัปเดตข้อความชุด `id === 'promo'` ให้มีโปร `979 บาท` / `939 บาท` **เฉพาะครั้งแรกที่ยังไม่มี flag `kopor.promoMigratedV15 = '1'`** เท่านั้น เพื่อไม่เขียนทับการแก้ไขของผู้ใช้ในภายหลัง
- **ซิงก์ข้อมูลการโอนเงิน (`#syncPaymentMsgBtn`):** ในเมนูตั้งค่าเลขบัญชีมีปุ่ม `อัปเดตไปที่การ์ด "ข้อมูลการโอนเงิน" ด้วย` สำหรับอัปเดตข้อความจาก `#paymentInfo` ลงการ์ด `id: 'payment'` ได้ทันที

### สูตรราคาปัจจุบัน (โหมดจัดส่ง — อัปเดตล่าสุด 2026-12-06, ห้ามแก้ตัวเลข/อัลกอริทึมโดยไม่ยืนยันกับ owner ก่อน)
สินค้า 3 รายการ แต่คิดราคาเป็น 2 กลุ่ม: `squidQty` = หมึกกังฟู (199 บาท/กระปุก), `coldQty` = หมูหมัดฮุค(`mooQty`)+กวาบี่กวาบอง(`kwabeeQty`) รวมกัน (149 บาท/กระปุก)

**หมึกอย่างเดียว** — ปลดล็อกส่งฟรีตั้งแต่ 3 กระปุกขึ้นไป มี 2 ฐานส่งฟรี (เลือกฐานที่ทำให้ราคารวมถูกที่สุดเสมอ):
- **ฐาน 3 กระปุก** = 597 บาท (ส่งฟรี)
- **ฐาน 5 กระปุก** = 939 บาท (ส่งฟรี) — สำหรับ `qty >= 5` ระบบเทียบระหว่างเริ่มด้วยฐาน 5 (`939 + tail(qty-5)`) กับฐาน 3 (`597 + tail(qty-3)`) แล้วเลือกทางที่ถูกที่สุด (`total5 <= total3`)
- บล็อกส่วนเกิน (`SQUID_BLOCKS` ใน `bestBlockCombo()`):
  - คู่ (2 กระปุก) = 369 บาท
  - ชุดซ้ำฐาน 3 (3 กระปุก) = 547 บาท (597-50)
  - ชุดซ้ำฐาน 5 (5 กระปุก) = 889 บาท (939-50)
  - เศษ = 199 บาท/กระปุก

**cold อย่างเดียว** — ปลดล็อกส่งฟรีตั้งแต่ 5 กระปุกขึ้นไป มี 2 ฐานส่งฟรี (เลือกฐานที่ทำให้ราคารวมถูกที่สุดเสมอ):
- **ฐาน 5 กระปุก** = 739 บาท (ส่งฟรี)
- **ฐาน 7 กระปุก** = 979 บาท (ส่งฟรี) — สำหรับ `qty >= 7` ระบบเทียบระหว่างเริ่มด้วยฐาน 7 (`979 + tail(qty-7)`) กับฐาน 5 (`739 + tail(qty-5)`) แล้วเลือกทางที่ถูกที่สุด (`total7 <= total5`) เช่น 7 กระปุก = 979, 8 กระปุก = 1,118 (ฐาน 5 + ชุด 3), 9 กระปุก = 1,267, 10 กระปุก = 1,322 (ฐาน 5 + ซ้ำฐาน 5), 12 กระปุก = 1,562 (ฐาน 7 + ซ้ำฐาน 5), 14 กระปุก = 1,808 (ฐาน 7 + ซ้ำฐาน 7)
- บล็อกส่วนเกิน (`COLD_BLOCKS` ใน `bestBlockCombo()`):
  - ชุด (3 กระปุก) = 379 บาท
  - ชุดฐานซ้ำ 5 (5 กระปุก) = 583 บาท (739-156)
  - ชุดฐานซ้ำ 7 (7 กระปุก) = 829 บาท (979-150)
  - เศษ = 149 บาท/กระปุก

**คละ (มีทั้งหมึก+cold)** — คำนวณ 3 candidate แล้วเลือกที่ถูกที่สุด (A=merged เข้าตาราง cold + หมึกคละกระปุกละ 50 บาท ยกเว้น `repeat` bucket `size 5/7` ที่ข้างในเป็นหมึกล้วน 0 cold ส่งต่อไปคิดผ่าน `squidTailBuckets()` เพื่อกันราคาถูกลงเมื่อเพิ่ม cold 1 กระปุก, B=borrow-then-excess เฉพาะ coldQty≤5 และ total≥5, C=separate เฉพาะ total ไม่ได้ส่วนลดจริงจากตาราง cold)

**เคสทดสอบยืนยันแล้ว (ราคา/anchor หลักที่ทุกสูตรต้องรีโปรดิวซ์ได้เป๊ะ):** squid2→419, squid3→597, squid5→939, squid6→1138, squid7→1308, squid8→1486, squid9→1677, squid10→1828, squid15→2717, cold3→529, cold5→739, cold7→979, cold10→1322, cold2+squid1→579, cold4+squid1→789, cold6+squid3→1417, squid2+kwabee1→629, squid3+moo2+kwabee4→1417, cold3+squid1→728, cold3+squid2→839, cold2+squid5→1229, cold5+squid3→1268, cold6+squid1→1029, cold5+squid2→1079, cold5+squid5→1628, cold1+squid9→1828, cold1+squid19→3606 — ทั้งหมดอยู่ใน `test/test-price-calculator.js` รวม **3,435 assertions ผ่านหมดทั้งไฟล์**

### ข้อความสรุปฟอร์แมตเต็ม (ยืนยันตรงกับ LINE OA จริงแล้วสำหรับโหมดจัดส่ง — ห้ามเปลี่ยน format โหมดจัดส่งเอง)
โหมดจัดส่ง:
```
สรุปรายการค่ะ 🧾
- {ชื่อสินค้า} x{qty}   (ตัดบรรทัดที่ qty=0)

รายละเอียดราคา:
{steps แต่ละบรรทัด — แต่ละบรรทัดขึ้นต้นด้วยเลขข้อเอง เช่น "1) โปรหมู/แตงกวา ..." ไม่มี "- " นำหน้าเพิ่ม}
- ค่าจัดส่ง = {จำนวน} บาท   (หรือ "ค่าจัดส่ง = ฟรี 🎉" ถ้า 0)

ยอดชำระทั้งหมด: {grand} บาท

{ข้อมูลการโอนจากช่องตั้งค่า — default คือเลขบัญชี SCB 414-224975-0 ศุภกร นิธิวรนันท์}

โอนแล้วส่งรูปสลิปกลับมาในแชทนี้ได้เลยนะคะ 🙏
```
โหมดรับเองที่ร้าน: เหมือนข้างบนทุกบรรทัดยกเว้นบรรทัดค่าจัดส่งเปลี่ยนเป็น `- {pickupLine}` (เช่น `- รับเองที่ร้าน: คืนค่าส่งเย็นที่รวมในโปร = -150 บาท`) และ `ยอดชำระทั้งหมด` ใช้ `pickup.grand` แทน

## 🔧 สถาปัตยกรรม/Logic

- **Pure pricing logic** อยู่ใน `price-calculator.js` เท่านั้น — ไม่แตะ DOM เลย export ทั้งแบบ CommonJS (ให้ test) และ `window.PriceCalculator` (ให้ browser) รวมถึง `calculatePickupQuote()`
- **`bestBlockCombo(R, blocks, unitPrice)`** — DP หาชุดผสมบล็อกที่ถูกที่สุดสำหรับจำนวนส่วนเกิน R ใดๆ (ใช้เฉพาะโหมดจัดส่ง, โหมดรับเองที่ร้านเรียกโหมดจัดส่งแล้วหักค่าส่งทีหลัง ไม่มีตารางแยก)
- **UI glue** อยู่ใน `app.js` — `safeGetStorage`/`safeSetStorage`, lock screen, tab switching, **fulfillment mode toggle (`.mode-btn`, ตัวแปร `fulfillment`, ไม่ persist)**, qty inputs (`MAX_QTY = 999`, select-on-focus), verified copy-to-clipboard (`copyToClipboard()` คืน boolean + `flashCopied()`), message-sets rendering (`renderMessageSets()`, `saveMessageSets()`, `loadMessageSets()`, one-time `kopor.promoMigratedV15`, empty state + restore defaults), payment sync button (`#syncPaymentMsgBtn`)
- **Service Worker (`service-worker.js`)** — network-first + `cache:'no-store'` + `{ ignoreSearch: true }` ใน fallback — **ต้อง bump `CACHE_NAME` ทุกครั้งที่แก้ไฟล์ใน `PRECACHE_URLS`** (ปัจจุบัน `kopor-price-calc-v18`)
- **วิธีทดสอบสูตรราคาก่อน deploy:** `node test/test-price-calculator.js` ต้องขึ้น "All N test cases passed."
- **วิธี cross-check กับ kopor-line-bot ก่อน deploy สูตรราคา (โหมดจัดส่งเท่านั้น):** `node docs/relay/crosscheck.js`
- **วิธี regression กันสูตรโหมดจัดส่งเพี้ยนโดยไม่ตั้งใจ:** `node docs/relay/regression.js` เทียบกับ `docs/relay/baseline-grand.json` (441 combo, ต้อง 0 mismatch เสมอ)
- **วิธีทดสอบ UI จริงก่อน deploy:** เปิด dev server ด้วย `node .devserver.js` (พอร์ต 8080) แล้วเปิดเบราว์เซอร์เข้า `http://localhost:8080` — ห้ามเชื่อแค่ผลทดสอบจาก Node ต้อง screenshot/เช็คจริงด้วย โดยเฉพาะหลัง toggle `hidden`/สลับโหมด

## 📁 ไฟล์
Path หลัก: `C:\Users\LENOVO\1xClaude-Projects\kopor-price-calculator\`

| ไฟล์ | หน้าที่ | แก้ session ล่าสุด (`D14`) ไหม |
|---|---|---|
| `index.html` | โครงหน้า: lock screen, tab bar, calc panel, messages panel | ไม่แก้ในรอบ D14 (แก้ในรอบ D1–D16 ก่อนหน้า) |
| `style.css` | mobile-first styling ทั้งหมด | ไม่แก้ในรอบ D14 (แก้ในรอบ D1–D16 ก่อนหน้า) |
| `app.js` | DOM logic ทั้งหมด (ไม่มี pricing math) | ไม่แก้ในรอบ D14 (แก้ในรอบ D1–D16 ก่อนหน้า) |
| `price-calculator.js` | pure pricing functions | ✅ ปิดช่องโหว่ D14 (Approach 1): Candidate A ส่ง `repeat` bucket หมึกล้วนไปคิดผ่าน `squidTailBuckets()` (ตรง `kopor-line-bot` 100%) |
| `service-worker.js` | offline caching, network-first | ✅ bump `CACHE_NAME` เป็น `kopor-price-calc-v18` |
| `manifest.json` | PWA manifest | ไม่แก้ |
| `icons/icon-192.png`, `icons/icon-512.png` | ไอคอนสร้างเอง | ไม่แก้ |
| `test/test-price-calculator.js` | `node test/test-price-calculator.js` | ✅ เพิ่มเคส D14 (จัดส่ง + รับเอง) และ sweep `0..20×0..20` รวม **3,435 assertions** ผ่านทั้งหมด |
| `.devserver.js` | static file server สำหรับ dev เท่านั้น | ไม่แก้ |
| `.claude/launch.json` | config ให้ preview_start เปิด dev server ได้ | ไม่แก้ |
| `docs/audit/DEEPCHECK-2026-12-04.md` | รายงาน Deepcheck + สถานะแก้ D1–D16 | ✅ อัปเดตครบ 16/16 ข้อแล้ว (local only) |
| `docs/relay/D14-PLAN.md`, `D14-OUTPUT.md`, `baseline-grand.json` | แผน/ผลลัพธ์รอบ D14 และ baseline 441 keys ใหม่ | ใหม่/อัปเดต session นี้ (local only) |

**โปรเจกต์พี่น้อง:** `C:\Users\LENOVO\1xClaude-Projects\kopor-line-bot` — แก้ `Pricecalculator.js` (ES5) + `HANDOFF.md` และ deploy ขึ้นเป็น **`@20`** แล้ว

## ✅ ทำไปถึงไหน (session นี้ — `D14` phase, ปิด Deepcheck 16/16 ครบแล้ว)
- ✅ ปิดครบทั้ง 16 ข้อจาก `/deepcheck` (`D1–D13` ใน `8d2d59c` `v16`, `D15–D16` ใน `63e666a` `v17`, และ `D14` ในรอบนี้ `v18`)
- ✅ แก้ไข D14 (Approach 1) ใน `price-calculator.js` (PWA) และ `kopor-line-bot/Pricecalculator.js` (ES5) ตรงกันทุกประการ
- ✅ รัน `node test/test-price-calculator.js` (**3,435 assertions passed** รวม monotonicity & bucket-order sweep `0..20×0..20`), `node docs/relay/regression.js` (0/441 mismatch), `node docs/relay/crosscheck.js` (0 mismatch), `node --check` ผ่านทั้งคู่
- ✅ bump `CACHE_NAME` `v17→v18` และอัปเดตสถานะใน `docs/audit/DEEPCHECK-2026-12-04.md` ครบ 16/16 ข้อ
- ✅ Deploy ขึ้น Production ทั้ง 2 ระบบ: PWA GitHub Pages (`v18`) และ `kopor-line-bot` GAS Deployment **`@20`** (GET `/exec` HTTP 200)

## 🔁 Plan-relay state
- Skill ที่ใช้: `plan-relay-auto`
- สถานะ relay: `complete` (2026-12-06 16:22) — Phase `D14` ตรวจผ่านครบ AC1–AC6 และ deploy ขึ้น Production ทั้ง PWA (`v18`) และ LINE Bot (`@20`) แล้ว
- ไฟล์แผน: `C:\Users\LENOVO\1xClaude-Projects\kopor-price-calculator\docs\relay\D14-PLAN.md`
- OUTPUT ล่าสุด: `C:\Users\LENOVO\1xClaude-Projects\kopor-price-calculator\docs\relay\D14-OUTPUT.md`
- FIX LIST ที่ค้าง: ไม่มี
- Phase ปัจจุบัน: `D14` (1/1 เสร็จสมบูรณ์)
- AC ที่ผ่านแล้ว: AC1, AC2, AC3, AC4, AC5, AC6 / AC ที่ยังไม่ผ่าน: ไม่มี
- Fix round ที่ใช้ไป: 0/3

## ▶️ Next Step ทันทีที่รับงานต่อ
1. ใช้สกิล `plan-relay-auto` ทำต่อ อ่านแผนจาก `C:\Users\LENOVO\1xClaude-Projects\kopor-price-calculator\docs\relay\D14-PLAN.md` และ OUTPUT ล่าสุด (`C:\Users\LENOVO\1xClaude-Projects\kopor-price-calculator\docs\relay\D14-OUTPUT.md`) ก่อน ห้ามเขียนแผนใหม่ ขณะนี้ปิดรอบ `/deepcheck` ครบทั้ง **16/16 ข้อ** และ Live อยู่บน PWA `v18` + `kopor-line-bot` `@20` แล้ว — รอรับโจทย์ใหม่จาก owner ได้เลย
2. หากแก้ไฟล์ใน `PRECACHE_URLS` อีก **ต้อง bump `CACHE_NAME`** (ปัจจุบัน `v18` → `v19` ครั้งถัดไป)
3. ก่อน `git push` ทุกครั้ง เช็ค `gh auth status` ก่อนเสมอว่า active account เป็น `koporgroup2025-bot` (`gh auth switch --hostname github.com --user koporgroup2025-bot`)
4. **สำคัญ:** GitHub Pages "build" status ขึ้น `built` ไม่ได้แปลว่า CDN sync ทั่วถึงแล้วทันที ให้เช็คเนื้อไฟล์ `service-worker.js` บน live URL ก่อนสรุปว่า deploy เสร็จ

## ⚠️ บทเรียน/ข้อผิดพลาดที่เจอมาแล้ว — ห้ามพลาดซ้ำ

1. **CSS `display` ทับ `hidden` attribute ได้เงียบๆ ไม่มี error ใดๆ** — เขียน `.someClass[hidden]{display:none !important;}` คู่กันเสมอ และ screenshot ดูจริงหลัง toggle ทุกครั้ง (เจอใน `.lock-screen`, `.tab-panel`, `.msg-edit-actions`)
2. **Service Worker cache-first ทำให้ deploy ใหม่ไม่ไปถึงเครื่องเก่า** — ใช้ network-first + `cache:'no-store'`
3. **GitHub Pages CDN propagation ไม่ทันทีหลัง build เสร็จ** — poll เนื้อไฟล์จริงด้วย HTTP request ก่อนสรุปว่า deploy เสร็จ
4. **`crypto.subtle` (Web Crypto API) ใช้ไม่ได้ในบางบริบท** — ใช้ plain string compare สำหรับ passcode แทน
5. **Mobile keyboard อาจ auto-capitalize หรือเติม whitespace** — `autocapitalize="off" autocorrect="off" spellcheck="false"` + `.trim().toLowerCase()` ก่อนเทียบเสมอ
6. **การ git push/commit เป็น public action** — ห้าม commit/push/deploy เองโดยไม่มีคำสั่งชัดเจนจาก owner
7. **`gh` CLI active account ถูกสลับโดย session/งานอื่นได้เอง** — **เช็ค `gh auth status` ก่อน push ทุกครั้งโดยไม่มีข้อยกเว้น** ถ้าไม่ตรง ใช้ `gh auth switch --hostname github.com --user koporgroup2025-bot`
8. **ตารางราคาแบบ step function/tiered ไม่ commutative และไม่ monotonic แบบไร้เดียงสา** — คิดจากหลักการว่าอะไรคือโปรที่ตั้งใจปกป้อง ไม่ใช่แค่หาสูตรที่ match ตัวเลขที่มีอยู่ตอนนั้น
9. **วิธีเขียนสคริปต์ Node ชั่วคราวเทียบ 2 ไฟล์ (GAS-style กับ CommonJS)** — ใช้ `Write` tool สร้างไฟล์ `.js` ตรงๆ + `path.join(__dirname,...)` และ `new Module()._compile()` แทน `eval()` เปล่าๆ
10. **แก้ไฟล์นอกโปรเจกต์หลักของ session (เช่น `kopor-line-bot`)** — ต้องขอยืนยันจาก user ก่อนเสมอ
11. **`clasp push` ไม่เท่ากับ deploy ขึ้น production** — LINE webhook ผูกกับ deployment id เฉพาะ (`clasp deploy -i <id>`) ต้องตรวจสอบด้วย `clasp deploy` + verify ด้วย GET ที่ /exec URL เสมอ
12. **ห้ามเขียน full GAS Deployment IDs หรือ secret webhook IDs ลงใน `HANDOFF.md` เด็ดขาด** — GitHub repository นี้เป็น public repo หากต้องการอ้างอิงในเอกสารให้ระบุเพียงหมายเลข deployment (เช่น `@19`) เท่านั้น เพื่อป้องกันการเปิดเผย endpoint ID ต่อสาธารณะ
13. **HTML5 `pattern` และ `localStorage` ในเบราว์เซอร์จำกัดสิทธิ์** — ห้ามใส่ `pattern="[0-9]*"` คู่กับ `.trim()` เพราะเบราว์เซอร์จะบล็อก submit ก่อน JS ได้ trim และต้องครอบ `localStorage` ด้วย `try/catch` เสมอเพื่อไม่ให้แอปพังทั้งหน้าใน in-app browser

## ❓ คำถามค้าง
- ไม่มี — ปิดครบทั้ง 16/16 ข้อจาก `/deepcheck` และ deploy ขึ้น Production ทั้ง PWA (`v18`) และ `kopor-line-bot` (`@20`) เรียบร้อยแล้ว
