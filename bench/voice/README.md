# Voice Intent Benchmark

วัดว่า AI แปลคำสั่งเสียง (ข้อความที่ถอดมาแล้ว) → `{action, item, amount, level}` ได้แม่นแค่ไหน
ใช้ prompt ตัวเดียวกับแอป (`VOICE_CMD_*` ใน `js/prompts.js`)

## โครงไฟล์
```
bench/voice/
  cases.json   ประโยคทดสอบ + เฉลย
  run.mjs      เรียก Gemini + วัด accuracy
```

## รูปแบบเฉลย (cases.json)
```json
{ "text": "ใช้ไข่ไป 2 ฟอง", "action": "deduct", "item": "ไข่", "amount": 2 }
```
- `action` ∈ `add | deduct | edit | shopping | query`
- `item` = ชื่อมาตรฐานของของ (ใส่ `""` ถ้าคำสั่งไม่มีของ เช่น "มีอะไรใกล้หมด")
- `amount` / `level` = ใส่เมื่อมี (เป็น bonus)

## วิธีรัน (Node 18+)
```bash
GEMINI_API_KEY=xxxx node bench/voice/run.mjs
```

## เมตริก
- **action ถูก %** — เข้าใจว่าจะทำอะไร
- **item ถูก %** — จับของถูกตัว (เทียบด้วย `canon()` ตัวเดียวกับแอป)
- **action+item ถูก %** ← ตัวหลัก "เข้าใจคำสั่งจริงไหม"
- **amount ถูก %** (bonus)

## หมายเหตุ
- วัด "AI ดิบ" (ข้อความ → Gemini) = ตรงกับแอปตอนมี key
- คำสั่งหลายของในประโยคเดียว ("เพิ่มไข่กับนม") เป็นงานของ **voice extraction benchmark** (อีกตัว) ไม่ใช่ตัวนี้ — ตัวนี้คือ 1 คำสั่ง 1 เจตนา
- loop ปรับปรุง: รัน → baseline → แก้ `voiceCmdUser`/`VOICE_CMD_SYSTEM` ใน `js/prompts.js` → รันซ้ำ เทียบตัวเลข
