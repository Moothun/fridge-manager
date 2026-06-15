# Fridge Manager — Cursor Composer Handoff

เอกสารนี้ให้บริบทครบสำหรับทำงานต่อใน Cursor Composer ทันที โดยไม่ต้องอธิบายโปรเจกต์ใหม่
**วิธีใช้:** เปิด `fridge-manager.html` + ไฟล์ spec ค้างไว้ใน context ของ Composer แล้ว copy "Prompt ตั้งต้น" ของ milestone ที่จะทำไปวาง ทำทีละ M

---

## 0. โปรเจกต์คืออะไร (อ่าน 30 วินาที)

แอปเว็บจัดการตู้เย็น (Fridge Manager) — เพิ่มของที่ซื้อมา ประเมิน/บันทึกวันหมดอายุ เตือนของใกล้เสีย แนะนำเมนูโดยดันของใกล้หมดอายุขึ้นก่อน และตัดสต๊อกเมื่อทำอาหาร เป้าหมาย: ลดของเหลือทิ้ง/ประหยัดเงิน wedge = ของไทย/ตลาดสดที่ไม่มีบาร์โค้ด

**เฟส 1 (เสร็จแล้ว):** UX/flow ครบวงจร ใช้ของ mock (เลือกตะกร้าแทน vision, ประเมินอายุจาก DB, เมนู static 57)
**เฟส 2 (จะทำใน Cursor):** เอา AI เข้าแทน mock + เพิ่ม shopping list — ดู spec `2026-06-11-fridge-manager-phase2-design.md`

## 1. ไฟล์ในโปรเจกต์

| ไฟล์ | คืออะไร |
|---|---|
| `fridge-manager.html` | โค้ดทั้งหมด (HTML+CSS+JS ไฟล์เดียว) — ฐานที่จะต่อยอด |
| `2026-06-11-fridge-manager-phase2-design.md` | spec เฟส 2 (แผน M0–M4) |
| `2026-06-10-fridge-manager-design.md` | spec เฟส 1 (data model, shelf-life, ตรรกะเดิม) |

## 2. ข้อจำกัด/คอนเวนชัน (ห้ามพลาด)

- **แยกไฟล์ได้แล้ว** (ไม่ต้องอยู่ไฟล์เดียวอีกต่อไป) — ใน Cursor แนะนำแตกเป็นโมดูลตามโครงข้อ 2.1 เพื่ออ่าน/แก้ง่าย ยังไม่ต้องมี backend
- เก็บข้อมูลใน **localStorage key `"fridgeManagerV1"`** ผ่าน `load()`/`save()`; state อยู่ในตัวแปร `DB`
- ภาษา UI = ไทย, สไตล์ CSS ใช้ตัวแปรใน `:root` (--brand ฯลฯ) — ตามของเดิม
- **ห้ามเปลี่ยน signature ของ "action layer" (ข้อ 4)** เพราะฟีเจอร์ AI เสียบผ่านฟังก์ชันเหล่านี้
- **ทุกฟีเจอร์ AI ต้องมี fallback** กลับเป็น flow เฟส 1 เมื่อไม่มี API key / ออฟไลน์ / เรียกล้ม
- **Human-in-the-loop**: ผล AI (ของที่อ่านได้/วันหมดอายุ/เมนู) เติมลงฟอร์มให้ผู้ใช้ "รีวิว/แก้แล้วกดบันทึก" เสมอ ไม่บันทึกเองเงียบๆ
- เครื่องปรุงพื้นฐาน 6 ตัว (`STAPLES`) = ถือว่ามีเสมอ ไม่ติดตามอายุ ไม่โชว์ในคลัง; ซอส (`cat:"sauce"`) = `untracked:true` (ไม่มีวันหมดอายุ)

### 2.1 โครงไฟล์ที่แนะนำ (เมื่อแยกใน Cursor)

```
index.html           // โครง HTML + nav + mount points
styles.css           // ย้าย <style> เดิมมาที่นี่
js/data.js           // ING, PRICE, ALIAS, STAPLES, MEAT_SET, RECIPES, BASKETS
js/state.js          // DB, load/save/seed, today/iso/addDays, simOffset
js/expiry.js         // shelfDays, estimateExpiry, daysLeft, urgency, badgeFor
js/inventory.js      // groupOf/TABS, renderInventory, removeLot, logEvent, monthlyStats, statsCard
js/intake.js         // ฟอร์มเพิ่มของ, draft, commitDraft, baskets, (M1 OCR)
js/recommender.js    // analyze, passFilters, filters UI, openDetail, cook/deduct, (M3 AI)
js/shopping.js       // (M2) DB.shopping + หน้าลิสต์ซื้อของ
js/ai.js             // (M1/M3/M4) wrapper เรียก LLM/Vision + จัดการ API key + fallback
js/voice.js          // (M4) STT/TTS + intent → action
js/app.js            // go()/nav, init, ผูกทุกโมดูล
```

แนะนำใช้ ES modules (`<script type="module">`) — ถ้าเปิดด้วย `file://` แล้ว module โดน CORS บล็อก ให้รันผ่าน local server (เช่น `npx serve` หรือ Live Server ของ VS Code/Cursor). ถ้าไม่อยากตั้ง server จะคงเป็น `<script>` หลายไฟล์ (global) ก็ได้

## 3. Data model (ปัจจุบัน)

```js
DB = {
  simOffset: 0,                 // ปุ่ม "จำลองวันนี้" เลื่อนวันที่ทดสอบ
  log: [ {name, action:"eaten"|"thrown", dateISO, value} ],  // สถิติของเสีย
  filters: { vegetarian:bool, allergens:[], equipment:["กระทะ","หม้อ","เตาอบ"] },
  inventory: [ InventoryItem ]
}

InventoryItem = {
  id, name,                     // name = canonical (ผ่าน canon())
  storage: "fridge"|"freezer"|"pantry",
  addedISO, expiryISO,          // expiryISO = null ถ้า untracked
  expirySource: "label"|"estimated",
  measureType: "count"|"weight",
  amount: {count:n}  |  {level:"full"|"half"|"low"}
}
```

ฐานข้อมูลคงที่: `ING` (ingredient master: cat/type/อายุเก็บ/allergen/untracked), `PRICE`, `ALIAS`, `STAPLES`, `MEAT_SET`, `RECIPES` (57 เมนู: id/name/emoji/time/cuisine/ingredients/steps/equipment), `BASKETS`

## 4. Action layer — จุดเสียบของฟีเจอร์ AI (อย่าแก้ signature)

```js
canon(s) -> canonicalName                 // normalize ชื่อ (M1 ทำให้ฉลาดขึ้น)
recipeVegetarian(r) / recipeAllergens(r)  // derive tag จาก ingredients
groupOf(name) -> tabKey                    // จัดของเข้าแท็บ (ต้องคู่กับ TABS[])
shelfDays(name,storage) / estimateExpiry(name,storage)  // ประเมินวันหมดอายุ
daysLeft(item) / urgency(item)             // ความด่วนหมดอายุ
availableNames() / nearExpiryNames() / lotsOf(name)     // ของในคลัง (lotsOf เรียง FEFO)
analyze() -> {ready, almost}               // recommender (M3 ใส่ Gen AI ตรงนี้)
commitDraft()                              // draft[] -> inventory (ปลายทางของการเพิ่ม)
logEvent(name,action) / removeLot(id,action)            // ตัด/ลบของ + ลง log
monthlyStats()                             // สถิติของเสีย/เงินที่เสียรายเดือน
go(name) / renderInventory() / renderRecipes() / renderAdd()  // นำทาง+เรนเดอร์
```

การเพิ่มของปัจจุบัน: `BASKETS`→`pickBasket()`/`typeAdd()` สร้าง `draft[]` → `renderConfirm()` (ฟอร์มแก้ ชื่อ/หมวด/ที่เก็บ/ปริมาณ/วันหมดอายุ) → `commitDraft()`

## 5. Milestones + Prompt ตั้งต้น (copy ไปวางใน Composer ทีละอัน)

> ก่อนทุก milestone: บอก Composer ว่า "คง signature ของ action layer ตาม handoff (ข้อ 4), และทุกฟีเจอร์ AI ต้องมี fallback"
> **M0.5 (ทำครั้งเดียวก่อน ถ้าจะแยกไฟล์):** "แยก `fridge-manager.html` เป็นโครงไฟล์ตามข้อ 2.1 โดยไม่เปลี่ยนพฤติกรรม แล้วทดสอบว่าแอปยังทำงานเหมือนเดิม" — ผ่านแล้วค่อยทำ M0 ต่อ

### M0 — รวมการเพิ่มของเป็น "ฟอร์มเดียว"
```
ใน fridge-manager.html: รวมการเพิ่มของให้ทุกวิธี (พิมพ์เพิ่ม / ถ่ายรูป-เลือกตะกร้า) ไปจบที่ฟอร์มยืนยันเดียวกัน
ที่มีฟิลด์: ชื่อ, ประเภท(หมวด: เนื้อสัตว์/ทะเล/ผัก/ผลไม้/นม/ซอส/ของแห้ง), ที่เก็บ(ตู้เย็น/แช่แข็ง/นอกตู้),
ปริมาณ(count=ตัวเลข / weight=เต็ม·ครึ่ง·น้อย), วันหมดอายุ(ไม่มีฉลาก=AI/DB ประเมินให้อัตโนมัติ แก้ได้ /
มีฉลาก=ปุ่ม 'พิมพ์เอง' หรือ placeholder 'สแกน OCR' ที่ยังเป็น mock).
ให้ตะกร้า mock และพิมพ์เพิ่ม สร้าง draft[] เข้าฟอร์มนี้เหมือนกัน ผู้ใช้รีวิว/แก้แล้วกด commitDraft().
เก็บฟิลด์ category ลงใน InventoryItem และให้ groupOf อ่านจาก item.category ถ้ามี.
```
เกณฑ์ผ่าน: เพิ่มของได้จากทั้ง 2 ทางผ่านฟอร์มเดียว, เลือกหมวด/ที่เก็บ/หน่วยได้, ของไปอยู่แท็บถูกต้อง

### M1 — Label OCR + NLP Normalizer (เติมฟอร์มจากภาพ)
```
เพิ่มปุ่ม 'สแกนฉลาก (OCR)' ในฟอร์มเพิ่มของ: ถ่าย/อัปโหลดรูปสติ๊กเกอร์ → ส่งภาพให้ Vision LLM
(เช่น Gemini/GPT-4o vision; ใส่ช่องกรอก API key เก็บใน localStorage) → คืน JSON {name, exp?}
แล้วเติมฟอร์ม (ชื่อ+วันหมดอายุ). ผ่าน normalizeName() ใหม่ที่แทน canon(): รับชื่อมั่วๆ (เช่น 'อกไก่ลอกหนัง')
แล้ว map เป็น base ingredient ('ไก่') + category โดยใช้ LLM, มี cache, และ fallback กลับ ALIAS map เดิมถ้าไม่มี key.
รองรับวันที่ทั้ง พ.ศ./ค.ศ. และ MFG vs EXP. ทุกผลลัพธ์ให้ผู้ใช้รีวิวก่อนบันทึก.
```
เกณฑ์ผ่าน: ถ่ายฉลากแล้วฟอร์มถูกเติมชื่อ+วันหมดอายุ; ไม่มี key → ใช้ ALIAS เดิมได้ปกติ

### M2 — Shopping List
```
เพิ่มโมดูล Shopping List: DB.shopping = [{id,name,qty?,source:"manual"|"recipe"|"auto",checked,addedISO}].
เพิ่มแท็บ/หน้า '🛒 ลิสต์ซื้อของ' ใน bottom nav + badge.
(1) เพิ่มเอง, (2) ปุ่ม 'เพิ่มของที่ขาดเข้าลิสต์' บนการ์ดเมนูกลุ่ม 'ขาดอีกนิดเดียว' (ดึง missing[]),
(3) auto: heuristic จาก DB.log — ของที่เพิ่ง eaten/thrown แล้วตอนนี้ไม่มีในคลัง → แนะนำซื้อซ้ำ.
ติ๊ก 'ซื้อแล้ว' → สร้าง InventoryItem ผ่าน estimateExpiry + ที่เก็บ default แล้วลบออกจากลิสต์.
```
เกณฑ์ผ่าน: ของขาดจากเมนูเข้าลิสต์ได้, ติ๊กซื้อแล้วไหลกลับคลังพร้อมวันหมดอายุ

### M3 — Generative Recipe AI
```
ทำ analyze() ให้มีโหมด AI: รวบของ nearExpiryNames() + ของในคลัง + เครื่องปรุงพื้นฐาน + filters
ส่งให้ LLM สร้างเมนูสด (คืนรูปแบบเดียวกับ RECIPES: name/ingredients/steps/equipment + tag) เคารพ
expiring-first และตัวกรอง (มังสวิรัติ/แพ้/อุปกรณ์). มี loading state, cache ผลต่อ state คลัง,
และ fallback ใช้ RECIPES static 57 เดิมเมื่อ AI ไม่พร้อม. ติดป้ายว่าเป็น 'เมนูจาก AI'.
```
เกณฑ์ผ่าน: ได้เมนูใหม่ที่ใช้ของใกล้เสีย, ปิด AI แล้วยังได้เมนู static

### M4 — Voice Assistant
```
เพิ่มปุ่มไมค์: STT ไทยด้วย Web Speech API → ส่งข้อความให้ LLM ตีความเป็น JSON
{action:"add"|"deduct"|"edit"|"shopping"|"query", item, amount?, level?}.
แมป action เข้ากับ: เพิ่มของ(เติมฟอร์ม/commitDraft), ตัดของ(removeLot), แก้สต๊อก(ปรับ amount/ลบล็อต),
ใส่ลิสต์(DB.shopping), ถามสต๊อก(ตอบ TTS). ตอบกลับด้วย speechSynthesis ภาษาไทย.
fallback: STT/LLM ล้ม → ใช้ฟอร์ม/ปุ่มเดิม.
```
เกณฑ์ผ่าน: พูดสั่งเพิ่ม/ตัด/แก้/ถาม ได้อย่างน้อยอย่างละ 1 เคส + ตอบเสียงกลับ

## 6. การทดสอบ (ทำหลังแต่ละ M)

- เปิดไฟล์ในเบราว์เซอร์, ใช้ปุ่ม **'จำลองวันนี้ +1'** เพื่อเร่งให้ของใกล้/เลยหมดอายุ ดูแบนเนอร์เตือน + การจัดลำดับเมนู
- ปุ่ม **'โหลดคลังตัวอย่างใหม่'** รีเซ็ต state
- เช็ค: เพิ่มของ→ขึ้นแท็บถูก, ทำเมนู→ตัดสต๊อก FEFO, ✓/🗑️→สถิติเปลี่ยน, ตัวกรองไม่มีเมนูหลุด
- ตรวจ JS parse และไม่มี error ใน console

## 7. Gotchas

- เพิ่มหมวดใหม่ ต้องอัปเดต **ทั้ง `groupOf()` และ `TABS[]`** ให้ key ตรงกัน
- ของ untracked (ซอส/staple) มี `expiryISO=null` — โค้ดที่คำนวณ daysLeft ต้องกัน null (มีแล้ว)
- measureType ต่างกันใช้ amount คนละรูป (`{count}` vs `{level}`) — ระวังตอนตัดสต๊อก
- LLM/Vision call เป็น async — ฟังก์ชันที่เคย sync (เช่น canon) ถ้าทำเป็น async ต้องไล่แก้ caller ให้ await และมี cache กันยิงซ้ำ
