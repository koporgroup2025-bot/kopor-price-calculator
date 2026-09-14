# HANDOFF: KoPor Order Price Calculator PWA
Generated: 2026-09-07 | Source session: owner ใช้เครื่องคำนวณนี้ทดสอบเคสจริงแล้วพบว่าสูตร "คละสินค้า" คิดราคาไม่ถูกต้อง → ผ่าน 3 รอบการแก้จนได้อัลกอริทึมที่รัดกุม + เปลี่ยนรหัสผ่านเข้าใช้งาน → deploy ขึ้น production ครบทุกรอบทั้ง PWA นี้และบอท LINE จริง

## 🎯 ภาพรวมงาน (สำหรับคนที่เพิ่งเห็นไฟล์นี้ครั้งแรก)
- เครื่องมือคำนวณราคาออเดอร์สำหรับทีมแอดมิน **KoPor Group** — static site ล้วนๆ ไม่มี backend/API/AI ใดๆ คำนวณฝั่ง client ทั้งหมด
- แอดมินกรอกจำนวนสินค้า 3 รายการ (หมึกกังฟู/หมูหมัดฮุค/กวาบี่กวาบอง) → เห็นราคา+ขั้นตอนราคาทันที → กด copy ข้อความสรุปเอาไปวางตอบลูกค้าในแชทช่องทางอื่น (LINE OA เป็นต้น) เอง
- โปรเจกต์พี่น้องคือ **kopor-line-bot** (path: `C:\Users\LENOVO\1xClaude-Projects\kopor-line-bot`) ซึ่งเป็นบอท LINE OA จริงที่ใช้สูตรราคาเดียวกันเป๊ะ (พอร์ตข้ามมาจากที่นั่น คนละ syntax) — **ทุกครั้งที่แก้สูตรราคาที่นี่ ต้องไปแก้ `Pricecalculator.js` ที่นั่นให้ตรงกันด้วยเสมอ** ดู [HANDOFF ของ kopor-line-bot](../kopor-line-bot/HANDOFF.md)
- session นี้เป็นการต่อยอดจาก session ก่อนหน้า (ที่แก้บั๊กแรกไปแล้ว คือ cold3+หมึก1) — owner ทดสอบเพิ่มด้วยเคสจริงอีก 2 เคส เจอว่าสูตรยังไม่รัดกุมพอ ต้องแก้ต่ออีก 2 รอบ จนครบ 3 รอบรวม
- **งานนี้เสร็จสมบูรณ์และ deploy ใช้งานจริงแล้ว**

## 📋 SPEC ที่ fix แล้ว (ห้ามถามซ้ำ ห้ามเปลี่ยนเอง)

### URL และการเข้าถึง
- **Live URL:** https://koporgroup2025-bot.github.io/kopor-price-calculator/
- **Passcode หน้าแรก:** `250707` (plaintext compare ใน `app.js` — เป็นแค่ด่านกันคนเดินผ่าน ไม่ใช่ระบบความปลอดภัยจริง)
- **ช่องกรอก passcode เด้งคีย์บอร์ดตัวเลขบนมือถือ** (`inputmode="numeric" pattern="[0-9]*"` ใน `index.html`)
- **พฤติกรรม passcode:** ต้องใส่ทุกครั้งที่เปิด/รีโหลดแอป — ตั้งใจไม่ persist ผ่าน localStorage
- **GitHub repo:** https://github.com/koporgroup2025-bot/kopor-price-calculator (public repo, ตั้งใจ)
- **GitHub account ที่ใช้ push:** `koporgroup2025-bot` — เครื่องนี้มี `gh` CLI login ไว้ 2 บัญชี (ตัวนี้ + บัญชีส่วนตัว user) **ก่อน push ทุกครั้งเช็คด้วย `gh auth status` ว่า active account เป็น `koporgroup2025-bot`** ถ้าไม่ใช่ ให้ `gh auth switch --hostname github.com --user koporgroup2025-bot` ก่อน (เคยเจอ push ไปโดนบัญชีส่วนตัวแล้ว denied เพราะ session ก่อนหน้าสลับ active account ไว้)
- **GitHub Pages:** เปิดใช้งานแล้ว serve จาก branch `master` root (`/`)
- **CACHE_NAME ปัจจุบัน: `kopor-price-calc-v11`** (v9→v10 ตอนแก้บั๊กแรก cold3+squid1, v10→v11 ตอนเขียนสูตรใหม่ทั้งหมดรอบล่าสุด)

### สูตรราคาปัจจุบัน (เวอร์ชันล่าสุด 2026-09-07 — ห้ามแก้ตัวเลข/อัลกอริทึมโดยไม่ยืนยันกับ owner ก่อน)
สินค้า 3 รายการ แต่คิดราคาเป็น 2 กลุ่ม: `squidQty` = หมึกกังฟู (199 บาท/กระปุก), `coldQty` = หมูหมัดฮุค(`mooQty`)+กวาบี่กวาบอง(`kwabeeQty`) รวมกัน (149 บาท/กระปุก)

**หมึกอย่างเดียว** — ฐาน 3 กระปุก = 597 บาท (ปลดล็อกส่งฟรี) เกินฐานมาหาชุดผสมบล็อกที่ถูกที่สุดด้วย DP (`bestBlockCombo()`) จาก 2 บล็อก:
- คู่ (2 กระปุก) = 369 บาท
- ชุดซ้ำฐาน (3 กระปุก) = 597-50 = 547 บาท (หักค่าส่งที่ปลดล็อกไปแล้ว)
- เศษ = 199 บาท/กระปุก

**cold อย่างเดียว** — ฐาน 5 กระปุก = 739 บาท (ปลดล็อกส่งฟรี) หลักการเดียวกัน:
- ชุด (3 กระปุก) = 379 บาท
- ชุดฐานซ้ำ (5 กระปุก) = 739-156 = 583 บาท (หักทั้งค่าส่ง 150 + ส่วนลดสินค้า 6 บาทที่ฐานแรกได้ไปแล้ว)
- เศษ = 149 บาท/กระปุก

**คละ (มีทั้งหมึก+cold)** — คำนวณ 3 candidate แล้วเลือกที่ถูกที่สุด:
- **A) merged**: total=coldQty+squidQty → เข้าตาราง cold → grand = coldTable(total).total + squidQty×50 + shipping
- **B) borrow-then-excess** (เฉพาะ coldQty≤5 และ total≥5): จ่ายฐาน 739 ครั้งเดียว + หมึกที่เติมฐาน (`min(squidQty, 5-coldQty)`) คิด+50/กระปุก + หมึกส่วนเกินล้วนๆ กินโปรบล็อกของตัวเอง
- **C) separate** (เฉพาะ total=1,2,4 — ห้ามใช้ตอน total=3 หรือ≥5 เพราะตัดราคาทับโปรฐาน): แยกกินโปรของตัวเองทั้งคู่ + ส่งครั้งเดียว

รายละเอียดเหตุผลของแต่ละเงื่อนไข (ทำไม C ต้องมีเงื่อนไข, ทำไม B ต้องจำกัดแค่ coldQty≤5) อยู่ในคอมเมนต์หัวไฟล์ `price-calculator.js` แบบละเอียด — อ่านตรงนั้นก่อนแก้อะไรเพิ่ม

### ประวัติการแก้สูตร 3 รอบ (สำคัญมาก — อ่านก่อนแก้อะไรเพิ่ม)
1. **รอบที่ 1:** พบจาก cold3+squid1 (total=4) ว่า merged อย่างเดียวแพงเกินจริง (796 vs ควรเป็น 728) → เพิ่ม candidate separate
2. **รอบที่ 2:** owner ทดสอบ cold3+squid2 (total=5, ถึงโปรฐานพอดี) พบว่ากฎ "เลือกถูกสุดเสมอ" ไปตัดราคาทับโปรฐานจริง (748 แทนที่จะเป็น 839) → เพิ่มเงื่อนไข isPromoZone กัน separate ไม่ให้แข่งตอนยอดรวมได้โปรจริง
3. **รอบที่ 3:** owner อธิบายหลักการ "บล็อกที่ถูกที่สุด" (ไม่ใช่หารเลขเดียวตายตัว) + หลักการ "หมึกส่วนเกินล้วนๆ ควรกินโปรของตัวเอง" ให้ฟัง → เขียนใหม่ทั้งหมดด้วย DP + เพิ่ม candidate B

### เคสทดสอบที่ยืนยันแล้วทั้งหมด (16 เคสใน `test/test-price-calculator.js`)
squid2→419, squid3→597, cold3→529, cold5→739, cold2+squid1→579, cold4+squid1→789, cold6+squid3→1417, squid2+kwabee1→629(steps ตรงตัวอักษร LINE OA จริง), squid3+moo2+kwabee4→1417(steps ตรงตัวอักษร LINE OA จริง), cold3+squid1→728, cold3+squid2→839, squid6→1144, squid9→1691, cold10→1322, cold2+squid5→1258, cold5+squid3→1268

### ถ้อยคำ "steps" ในข้อความสรุป — ต้องตรงกับบอท LINE OA จริง (เฉพาะตอน candidate A/merged ชนะ)
- Candidate A มี `.replace('หมู/แตงกวา','สินค้ารวม').replace('โปรฐานหมู/แตงกวา','โปรฐานคละสินค้า').replace('โปรหมู/แตงกวา','โปรคละสินค้า')` — 2 คำสั่งหลังไม่เคย match จริง (คำสั่งแรกกินไปหมดแล้ว) เป็นพฤติกรรมจริงที่ต้อง port ตรงๆ ไม่ใช่ตามที่คอมเมนต์เดิมบอก — ยืนยันด้วยภาพแชทจริง 2 เคส (629, 1417)
- Candidate B/C ไม่มี renaming ใดๆ ใช้ steps จากตารางเดิมตรงๆ (เช่น "โปรหมู/แตงกวา 3 กระปุก", "หมึกกังฟูส่วนเกิน: เพิ่มอีก...") เพราะยังไม่เคยมีบทสนทนาจริงบน LINE ที่ตกเคสเหล่านี้มาก่อน

### ข้อความสรุปฟอร์แมตเต็ม (ยืนยันตรงกับ LINE OA จริงแล้ว — ห้ามเปลี่ยน format)
```
สรุปรายการค่ะ 🧾
- {ชื่อสินค้า} x{qty}   (ตัดบรรทัดที่ qty=0)

รายละเอียดราคา:
- {steps แต่ละบรรทัด}
- ค่าจัดส่ง = {จำนวน} บาท   (หรือ "ค่าจัดส่ง = ฟรี 🎉" ถ้า 0)

ยอดชำระทั้งหมด: {grand} บาท

{ข้อมูลการโอนจากช่องตั้งค่า — default คือเลขบัญชี SCB 414-224975-0 ศุภกร นิธิวรนันท์}

โอนแล้วส่งรูปสลิปกลับมาในแชทนี้ได้เลยนะคะ 🙏
```

### แท็บ "ชุดข้อความ" — 8 กล่อง canned reply (ยืนยันการแบ่งกับ owner แล้ว — ไม่แตะ session นี้)
1. แจ้ง Tracking / 2. ข้อมูลการโอนเงิน / 3. ประกาศแพ็กเกจใหม่ / 4. หมูหมัดฮุค (ไม่รวมวิธีทำ) / 5. หมึกกังฟู / 6. กวาบี่กวาบอง / 7. โปรโมชั่น / 8. วิธีทำหมู
แต่ละกล่องแก้ไขได้ + persist ผ่าน `localStorage` key `kopor.msg.{textarea id}` + ปุ่ม copy แยกทีละกล่อง

## 🔧 สถาปัตยกรรม/Logic

- **Pure pricing logic** อยู่ใน `price-calculator.js` เท่านั้น — ไม่แตะ DOM เลย export ทั้งแบบ CommonJS (ให้ test) และ `window.PriceCalculator` (ให้ browser)
- **`bestBlockCombo(R, blocks, unitPrice)`** — DP หาชุดผสมบล็อกที่ถูกที่สุดสำหรับจำนวนส่วนเกิน R ใดๆ ใช้ร่วมกันทั้งหมึกและ cold (ต่างกันแค่ค่า `blocks` ที่ส่งเข้าไป: `SQUID_BLOCKS` vs `COLD_BLOCKS`)
- **UI glue** อยู่ใน `app.js` — lock screen (`PASSCODE` constant), tab switching, qty inputs, copy-to-clipboard, message-box persistence
- **Service Worker (`service-worker.js`)** — network-first + `cache:'no-store'` — **ต้อง bump `CACHE_NAME` ทุกครั้งที่แก้ไฟล์ใน `PRECACHE_URLS`**
- **วิธีทดสอบสูตรราคาก่อน deploy:** `node test/test-price-calculator.js` ต้องขึ้น "All N test cases passed."
- **วิธี cross-check กับ kopor-line-bot ก่อน deploy (สำคัญเพราะเป็นคนละไฟล์คนละ syntax):** เขียนสคริปต์ Node ที่โหลดทั้ง GAS-style ไฟล์ (ผ่าน `new Module()._compile()`, ไม่ใช่ `eval` หรือ `require` ตรงๆ) และ `require()` ไฟล์ PWA นี้ แล้ววนเทียบทุก combo — ห้ามพิมพ์ absolute path เป็น string ยาวๆ ในสคริปต์ที่สร้างผ่าน bash heredoc (เจอปัญหา escape เพี้ยนมาแล้ว) ให้ใช้ Write tool สร้างไฟล์ + `path.join(__dirname,...)` แทน
- **วิธีทดสอบ UI จริงก่อน deploy:** เปิด dev server ด้วย `node .devserver.js` (พอร์ต 8080) แล้วเปิดเบราว์เซอร์เข้า `http://localhost:8080` — ห้ามเชื่อแค่ผลทดสอบจาก Node ต้องเปิดจริงดูด้วย

## 📁 ไฟล์
Path หลัก: `C:\Users\LENOVO\1xClaude-Projects\kopor-price-calculator\`

| ไฟล์ | หน้าที่ | แก้ session นี้ไหม |
|---|---|---|
| `index.html` | โครงหน้า: lock screen, tab bar, calc panel, messages panel | ไม่แก้ (แก้ session ก่อนหน้า: numeric keypad) |
| `style.css` | mobile-first styling ทั้งหมด | ไม่แก้ |
| `app.js` | DOM logic ทั้งหมด (ไม่มี pricing math) | ไม่แก้ (แก้ session ก่อนหน้า: passcode) |
| `price-calculator.js` | pure pricing functions | ✅ เขียนใหม่ทั้งไฟล์ — เพิ่ม `bestBlockCombo()`, `blockStepLines()`, candidate B ใน `calculateMixedPrice()` |
| `service-worker.js` | offline caching, network-first | ✅ bump `CACHE_NAME` v10→v11 |
| `manifest.json` | PWA manifest | ไม่แก้ |
| `icons/icon-192.png`, `icons/icon-512.png` | ไอคอนสร้างเอง | ไม่แก้ |
| `test/test-price-calculator.js` | `node test/test-price-calculator.js` | ✅ เพิ่ม 5 เคสทดสอบใหม่ (squid6, squid9, cold10, cold2+squid5, cold5+squid3) รวมเป็น 16 เคส |
| `.devserver.js` | static file server สำหรับ dev เท่านั้น | ไม่แก้ |
| `.claude/launch.json` | config ให้ preview_start เปิด dev server ได้ | ไม่แก้ |

## ✅ ทำไปถึงไหน
- ✅ แก้สูตร `calculateMixedPrice()` ครบ 3 รอบตามที่สรุปไว้ในหัวข้อ "ประวัติการแก้สูตร"
- ✅ เขียน `bestBlockCombo()` (DP) แทนสูตร "หารเลขเดียวตายตัว" เดิม — ยืนยันด้วย owner ทีละตัวเลข (squid6=1144, squid9=1691, cold10=1322, cold2+squid5=1258) ก่อนลงมือ
- ✅ ทดสอบผ่านครบ 16/16 เคส
- ✅ Brute-force sanity: ไม่มีเคสไหน (cold/squid 0-20) แพงกว่าแยกสั่ง 2 ออเดอร์
- ✅ Cross-check ด้วย Node ว่าไฟล์นี้กับ `kopor-line-bot` ให้ผลตรงกันทุก combo (cold/squid 0-15)
- ✅ Bump CACHE_NAME v10→v11, commit+push, poll ยืนยันด้วย curl ว่า GitHub Pages เสิร์ฟไฟล์ v11 จริง
- ✅ ทดสอบ UI จริงบนเว็บ live (ไม่ใช่แค่ local) ว่าเคส cold2+squid5 ให้ 1,258 ตรงตามคาด
- ✅ **สูตรเดียวกันนี้แก้และ push ขึ้น production ที่บอท LINE จริง (`kopor-line-bot`) ให้ตรงกันแล้วด้วยทุกรอบ**
- ⏳ ไม่มีงานค้าง

## ▶️ Next Step (ถ้ามีคนกลับมาทำงานนี้ต่อ)
1. ถ้า owner ขอแก้อะไรเพิ่ม: แก้ไฟล์ในเครื่อง → รัน `node test/test-price-calculator.js` ให้ผ่านก่อนเสมอ → cross-check กับ `kopor-line-bot` → เทสด้วยตาจริงในเบราว์เซอร์
2. ถ้าแก้ไฟล์ใน `PRECACHE_URLS` **ต้อง bump `CACHE_NAME`** (ปัจจุบัน v11 → v12 ครั้งถัดไป)
3. **ถ้าแก้สูตรราคาที่นี่ ต้องไปแก้ `Pricecalculator.js` ของ `kopor-line-bot` ให้ตรงกันด้วยเสมอ** — คนละ syntax ต้องแปลด้วยมือ
4. ก่อน `git push` ทุกครั้ง เช็ค `gh auth status` ว่า active account เป็น `koporgroup2025-bot` (ดูหัวข้อ SPEC ด้านบน — เคยเจอ session ก่อนหน้าสลับบัญชีทิ้งไว้)
5. **สำคัญ:** GitHub Pages "build" status ขึ้น `built` ไม่ได้แปลว่า CDN sync ทั่วถึงแล้วทันที ให้ poll ด้วย curl เช็คเนื้อไฟล์จริงก่อนบอก user ว่า deploy เสร็จ
6. ถ้ามีคนถามเรื่องสูตร "คละสินค้า" อีก อ่านหัวข้อ "ประวัติการแก้สูตร 3 รอบ" ก่อน — มีเหตุผลรองรับทุกจุดแล้ว อย่ารื้อใหม่ทั้งหมดโดยไม่เช็คก่อนว่ากรณีที่เจอคืออะไร

## ⚠️ บทเรียน/ข้อผิดพลาดที่เจอมาแล้ว — ห้ามพลาดซ้ำ

1. **CSS `display` ทับ `hidden` attribute ได้เงียบๆ ไม่มี error ใดๆ** — เขียน `.someClass[hidden]{display:none;}` คู่กันเสมอ และ screenshot ดูจริงหลัง toggle ทุกครั้ง
2. **Service Worker cache-first ทำให้ deploy ใหม่ไม่ไปถึงเครื่องเก่า** — ใช้ network-first + `cache:'no-store'`
3. **GitHub Pages CDN propagation ไม่ทันทีหลัง build เสร็จ** — poll เนื้อไฟล์จริงด้วย curl ก่อนสรุปว่า deploy เสร็จ (ทำสำเร็จซ้ำหลายรอบแล้วทั้ง v8-v11)
4. **`crypto.subtle` (Web Crypto API) ใช้ไม่ได้ในบางบริบท** — ใช้ plain string compare สำหรับ passcode แทน (ยอมรับได้เพราะเป็นแค่ด่านกันคนเดินผ่าน)
5. **Mobile keyboard อาจ auto-capitalize หรือเติม whitespace** — `autocapitalize="off" autocorrect="off" spellcheck="false"` + `.trim().toLowerCase()` ก่อนเทียบเสมอ
6. **การเปลี่ยน git push/commit เป็น public action ที่ auto mode classifier อาจ block** — ถามยืนยันก่อนเสมอ
7. **`gh` CLI มีหลายบัญชี login พร้อมกันได้ แต่ active account อาจถูกสลับโดย session อื่น** — เจอ push แล้ว denied เพราะ active account กลายเป็นบัญชีส่วนตัว (`supakornnithi-rgb`) ทั้งที่ควรเป็น `koporgroup2025-bot` — **เช็ค `gh auth status` ก่อน push ทุกครั้ง** ถ้าไม่ตรง ใช้ `gh auth switch --hostname github.com --user koporgroup2025-bot`
8. **ตารางราคาแบบ step function/tiered ไม่ commutative และไม่ monotonic แบบไร้เดียงสา** — "เลือกราคาถูกที่สุดเสมอแบบไม่มีเงื่อนไข" อันตราย (ตัดราคาทับโปรฐานจริงได้ พบใน cold3+squid2), "หารด้วยเลขเดียวตายตัว" ก็ไม่ใช่คำตอบที่ถูกที่สุดเสมอสำหรับจำนวนมากๆ (พบใน squid6, cold10) — ต้องคิดจากหลักการว่าอะไรคือโปรที่ตั้งใจปกป้อง ไม่ใช่แค่หาสูตรที่ match ตัวเลขที่มีอยู่ตอนนั้น อาจมีเคสอื่นที่ยังไม่เจอได้อีกในอนาคต
9. **วิธีเขียนสคริปต์ Node ชั่วคราวเทียบ 2 ไฟล์ (GAS-style กับ CommonJS) ห้ามพิมพ์ absolute path เป็น string ยาวๆ ผ่าน bash heredoc** — เจอปัญหา escape ผิดเพี้ยน (`\\1` กลายเป็น control character) จน path เพี้ยนและ Node native crash ตอน `require()` — ใช้ `Write` tool สร้างไฟล์ `.js` ตรงๆ + `path.join(__dirname,...)` ประกอบ path แทน และใช้ `new Module()._compile(wrappedSrc, path)` แทน `eval()` เปล่าๆ ถ้าต้องการให้ไฟล์ GAS-style มี `module.exports` ได้

## ❓ คำถามค้าง
- ไม่มี — งานปิดสมบูรณ์แล้ว ทั้งสองโปรเจกต์ (PWA นี้ + บอท LINE จริง) sync สูตรราคาตรงกันและ deploy จริงแล้วทั้งคู่ ผ่านการทดสอบ 3 รอบจนรัดกุม
