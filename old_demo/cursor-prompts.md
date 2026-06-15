# Cursor Composer — Prompts ต่อ Milestone

ทุก prompt ทำตาม `AGENTS.md` (Cursor อ่านอัตโนมัติ) — prompt จึงสั้น เน้นเฉพาะงานของ milestone นั้น
**ทำทีละอัน ผ่านเกณฑ์แล้วค่อยไปตัวถัดไป** เปิด `index.html`/ไฟล์ที่เกี่ยว + spec ไว้ใน context

> เคล็ดลับ: ขึ้นต้นทุก prompt ด้วย "ทำตาม AGENTS.md โดยเฉพาะ Hard rules และ Action layer แล้ว..." และปิดท้ายด้วย "เสร็จแล้วบอกว่าทดสอบยังไงตาม checklist ใน AGENTS.md"

---

## M0.5 — แยกไฟล์ (ทำครั้งเดียว ถ้ายังเป็นไฟล์เดียว)
```
ทำตาม AGENTS.md: แยก fridge-manager.html เป็นโครงไฟล์ตามหัวข้อ "Architecture & file layout"
(index.html + styles.css + js/*.js) โดย "ไม่เปลี่ยนพฤติกรรมใดๆ" ของแอป ใช้ ES modules
และตั้ง local server ให้รันได้ จากนั้นรัน checklist ทดสอบให้ผ่านครบก่อนจบงานนี้
```

## M0 — รวมการเพิ่มของเป็นฟอร์มเดียว
```
ทำตาม AGENTS.md: รวมการเพิ่มของให้ทุกวิธี (พิมพ์เพิ่ม / ถ่ายรูป-เลือกตะกร้า mock) ไปจบที่ฟอร์มยืนยันเดียว
ฟิลด์: ชื่อ, ประเภท(หมวด), ที่เก็บ, ปริมาณ(count=ตัวเลข / weight=เต็ม·ครึ่ง·น้อย),
วันหมดอายุ(ไม่มีฉลาก=estimateExpiry เติมให้อัตโนมัติ แก้ได้ / มีฉลาก=พิมพ์เอง + ปุ่ม 'สแกน OCR' mock).
เก็บ category ลง InventoryItem และให้ groupOf อ่าน item.category ก่อน fallback ไป ING.
เกณฑ์ผ่าน: เพิ่มได้จาก 2 ทางผ่านฟอร์มเดียว, เลือกหมวด/ที่เก็บ/หน่วยได้, ของไปอยู่แท็บถูก.
```

## M1 — Label OCR + NLP Normalizer (เติมฟอร์มจากภาพ)
```
ทำตาม AGENTS.md: 1) สร้าง js/ai.js ที่มี callVision(image) และ normalizeName(text) เรียก LLM
(ช่องกรอก API key เก็บ localStorage) พร้อม fallback: normalizeName ใช้ ALIAS เดิมถ้าไม่มี key.
2) ในฟอร์มเพิ่มของ ปุ่ม 'สแกนฉลาก' → callVision คืน {name, exp?} → normalizeName → เติมฟอร์ม
(ชื่อ+วันหมดอายุ, expirySource:"label"; หมวด/หน่วยเดาจาก normalizer). รองรับวันที่ พ.ศ./ค.ศ. และ MFG vs EXP.
human-in-the-loop: ผู้ใช้รีวิวก่อนบันทึก.
เกณฑ์ผ่าน: ถ่ายฉลากแล้วฟอร์มถูกเติม; ไม่มี key → กรอกเอง/ALIAS ทำงานปกติ.
```

## M2 — Shopping List
```
ทำตาม AGENTS.md: สร้าง js/shopping.js — DB.shopping=[{id,name,qty?,source:"manual"|"recipe"|"auto",checked,addedISO}].
เพิ่มหน้า/แท็บ '🛒 ลิสต์ซื้อของ' + badge. เข้าลิสต์ 3 ทาง: (1) พิมพ์เอง (2) ปุ่ม 'เพิ่มของที่ขาด'
บนการ์ดเมนูกลุ่ม 'ขาดอีกนิดเดียว' (ดึง missing[]) (3) auto: heuristic จาก DB.log — ของที่เพิ่ง
eaten/thrown แล้วตอนนี้ไม่มีในคลัง. ติ๊ก 'ซื้อแล้ว' → สร้าง InventoryItem ผ่าน estimateExpiry + ที่เก็บ default แล้วลบจากลิสต์.
เกณฑ์ผ่าน: ของขาดจากเมนูเข้าลิสต์ได้, ติ๊กซื้อแล้วไหลกลับคลังพร้อมวันหมดอายุ.
```

## M3 — Generative Recipe AI
```
ทำตาม AGENTS.md: ให้ analyze() มีโหมด AI ใน js/ai.js — generateRecipes({near, inventory, filters})
รวบ nearExpiryNames() + ของในคลัง + เครื่องปรุงพื้นฐาน ส่ง LLM คืนเมนูรูปแบบเดียวกับ RECIPES
(name/ingredients/steps/equipment + tag) เคารพ expiring-first และตัวกรอง. มี loading state, cache ตามสถานะคลัง,
ติดป้าย 'เมนูจาก AI', และ fallback ใช้ RECIPES static 57 เมื่อ AI ไม่พร้อม.
เกณฑ์ผ่าน: ได้เมนูใหม่จากของใกล้เสีย; ปิด AI แล้วยังได้เมนู static.
```

## M4 — Voice Assistant
```
ทำตาม AGENTS.md: สร้าง js/voice.js + ปุ่มไมค์ — STT ไทย (Web Speech API) → ส่งข้อความให้ LLM ตีความเป็น
JSON {action:"add"|"deduct"|"edit"|"shopping"|"query", item, amount?, level?} แล้วแมปเข้า action layer:
add→เติมฟอร์ม/commitDraft, deduct→removeLot, edit→ปรับ amount/ลบล็อต, shopping→DB.shopping, query→ตอบ TTS.
ตอบกลับด้วย speechSynthesis ไทย. fallback: ล้ม → ใช้ฟอร์ม/ปุ่มเดิม.
เกณฑ์ผ่าน: พูดสั่ง เพิ่ม/ตัด/แก้/ถาม ได้อย่างละ 1 เคส + ตอบเสียงกลับ.
```
