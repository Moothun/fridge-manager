# AGENTS.md — Fridge Manager

ไฟล์นี้คือกฎและบริบทที่ AI coding agent ต้องอ่านและทำตามทุกครั้งเมื่อทำงานในโปรเจกต์นี้

## Project overview

แอปเว็บจัดการตู้เย็น (Fridge Manager): เพิ่มของที่ซื้อมา ประเมิน/บันทึกวันหมดอายุ เตือนของใกล้เสีย แนะนำเมนูโดยดันของใกล้หมดอายุขึ้นก่อน และตัดสต๊อกเมื่อทำอาหาร เป้าหมาย: ลดของเหลือทิ้ง/ประหยัดเงิน — กลุ่มเป้าหมายคนทำกับข้าวเองในไทย wedge = ของไทย/ตลาดสดที่ไม่มีบาร์โค้ด

- **เฟส 1 (เสร็จแล้ว):** flow ครบ ใช้ mock (เลือกตะกร้าแทน vision, ประเมินอายุจาก DB, เมนู static 57)
- **เฟส 2 (กำลังทำ):** เอา AI แทน mock + เพิ่ม shopping list — แผนเต็มอยู่ใน `2026-06-11-fridge-manager-phase2-design.md`
- UI ภาษาไทย, ไม่มี backend, persist ด้วย localStorage

## Run & test

- ไม่มี build step ถ้าใช้ ES modules ให้รันผ่าน local server (เช่น Live Server / `npx serve`) เพราะ `file://` จะโดน CORS บล็อก
- ไม่มี test framework — **ทดสอบด้วยมือทุกครั้งหลังแก้:**
  1. เปิดแอป, กด "โหลดคลังตัวอย่างใหม่" เพื่อรีเซ็ต state
  2. ใช้ปุ่ม "จำลองวันนี้ +1" เร่งให้ของใกล้/เลยหมดอายุ → ดูแบนเนอร์เตือน + ลำดับเมนู
  3. เพิ่มของ → ขึ้นแท็บถูกหมวด; ทำเมนู → ตัดสต๊อก FEFO; ✓/🗑️ → สถิติเปลี่ยน; ตัวกรองไม่มีเมนูหลุด
  4. ตรวจ console ต้องไม่มี error และ JS ต้อง parse ได้

## Architecture & file layout

โครงไฟล์ที่ใช้ (แตกจากไฟล์เดียวเดิม): `index.html`, `styles.css`, `js/data.js` (ING/PRICE/ALIAS/STAPLES/MEAT_SET/RECIPES/BASKETS), `js/state.js` (DB, load/save/seed, today/iso), `js/expiry.js`, `js/inventory.js`, `js/intake.js`, `js/recommender.js`, `js/shopping.js` (M2), `js/ai.js` (M1/M3/M4 + API key + fallback), `js/voice.js` (M4), `js/app.js` (nav/init)

## Action layer — ห้ามเปลี่ยน signature

ฟีเจอร์ AI เสียบผ่านฟังก์ชันเหล่านี้ ห้ามเปลี่ยนชื่อ/พารามิเตอร์โดยไม่จำเป็น:

```
canon(s) -> name                         // normalize ชื่อ (M1 ทำให้ฉลาดขึ้น แต่คง contract เดิม)
groupOf(name) -> tabKey                   // คู่กับ TABS[] เสมอ
shelfDays(name,storage) / estimateExpiry(name,storage)
daysLeft(item) / urgency(item)
availableNames() / nearExpiryNames() / lotsOf(name)   // lotsOf เรียง FEFO
analyze() -> {ready, almost}              // recommender (M3 ใส่ Gen AI ตรงนี้)
commitDraft()                             // draft[] -> inventory (ปลายทางการเพิ่ม)
logEvent(name,action) / removeLot(id,action)
monthlyStats()
go(name) / renderInventory() / renderRecipes() / renderAdd()
```

## Data model

```js
DB = { simOffset:0, log:[{name,action:"eaten"|"thrown",dateISO,value}],
       filters:{vegetarian,allergens:[],equipment:[]}, inventory:[InventoryItem] }
InventoryItem = { id, name, category?, storage:"fridge"|"freezer"|"pantry",
       addedISO, expiryISO|null, expirySource:"label"|"estimated",
       measureType:"count"|"weight", amount:{count:n}|{level:"full"|"half"|"low"} }
```
localStorage key = `"fridgeManagerV1"`

## Hard rules (guardrails)

1. **Fallback เสมอ** — ทุกฟีเจอร์ AI (Vision/OCR, normalizer, gen recipe, voice) ต้องทำงานต่อได้เมื่อไม่มี API key / ออฟไลน์ / call ล้ม โดย degrade กลับเป็น flow เฟส 1 (กรอกเอง, ALIAS map, เมนู static)
2. **Human-in-the-loop** — ผล AI (ของที่อ่านได้/วันหมดอายุ/เมนู) ให้ "เติมฟอร์มแล้วผู้ใช้รีวิว/แก้ก่อนกดบันทึก" เสมอ ห้ามบันทึกเองเงียบๆ
3. **การเพิ่มของทุกวิธีจบที่ฟอร์มเดียวกัน** (ชื่อ/หมวด/ที่เก็บ/วันหมดอายุ/ปริมาณ) — OCR/Voice แค่ช่วยเติมฟอร์ม
4. เพิ่มหมวดใหม่ต้องอัปเดต **ทั้ง `groupOf()` และ `TABS[]`** ให้ key ตรงกัน
5. ของ untracked (ซอส/staple) มี `expiryISO=null` — โค้ดคำนวณ daysLeft ต้องกัน null
6. measureType ต่างกันใช้ amount คนละรูป (`{count}` vs `{level}`) — ระวังตอนตัด/แก้สต๊อก
7. ถ้าทำ `canon()`/AI call เป็น async ต้องไล่แก้ caller ให้ await + cache กันยิงซ้ำ
8. API key เก็บใน localStorage (prototype) ห้าม hardcode ลงโค้ด; แจ้ง consent ก่อนส่งรูป/เสียงออกนอกเครื่อง
9. ทำทีละ milestone (ดู `cursor-prompts.md`) อย่ารวบหลาย M ในรอบเดียว

## เครื่องปรุงพื้นฐาน

`STAPLES` 6 ตัว (น้ำมัน เกลือ น้ำตาล พริกไทย ซีอิ๊ว น้ำปลา) = ถือว่ามีเสมอ ไม่ติดตามอายุ ไม่โชว์ในคลัง; ซอส (`cat:"sauce"`) = `untracked:true`

## อ้างอิงเพิ่มเติม

- แผนเฟส 2 ทีละ milestone: `2026-06-11-fridge-manager-phase2-design.md`
- prompt ต่อ milestone: `cursor-prompts.md`
- data model/shelf-life เฟส 1: `2026-06-10-fridge-manager-design.md`
