# Unit tests (node:test)

ทดสอบ "ฟังก์ชัน logic" ของแอป — ออฟไลน์ ไม่ต้องใช้ API key/เน็ต ใช้ test runner ที่มากับ Node (ไม่ต้องลง npm)

## วิธีรัน (Node 18+)
```bash
node --test tests/*.test.mjs
```
(หมายเหตุ: ใส่ glob `tests/*.test.mjs` — บางเวอร์ชัน `node --test tests/` จะ error)

## ครอบอะไรบ้าง
- **normalize.test.mjs** — `canon` (ชื่อพ้อง), `cleanVoiceNames` (ตัดกริยา/จำนวน/หน่วย — ล็อกบั๊ก "เพิ่มหมูสับ 1 กก. → 3 การ์ด"), `defaultStore`, `groupOf`
- **expiry.test.mjs** — `shelfDays`, `catDefaultDays`, `estimateDays`, `fmtBE` (วันไทย พ.ศ.), `daysLeft`, `urgency`, `expMeta`, `amountLabel`
- **recipe.test.mjs** — `recipeVegetarian`, `recipeAllergens`

## หมายเหตุการออกแบบ
- ทดสอบได้เพราะ `app.js` ใส่ guard ให้ `init()` รันเฉพาะในเบราว์เซอร์ (มี `document` + `#sheet-bg`) → import โมดูลมาทดสอบใน Node ได้โดยไม่รันทั้งแอป
- เทสต์ที่อิง "วันนี้" (daysLeft/urgency/expMeta) สร้าง input จาก `today()`/`addDays` ของแอปเอง → ผลคงที่ไม่ว่ารันวันไหน
