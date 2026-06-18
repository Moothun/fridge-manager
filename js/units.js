// ระบบหน่วยปริมาณ — แยกเป็นโมดูล leaf (ไม่พึ่ง DOM/state) เพื่อทดสอบง่าย
// ใช้ตอน "เพิ่มของ" เพื่อเก็บปริมาณที่ซื้อให้เป็นโครงสร้าง + แปลงมวลเป็นกรัม (ไว้ใช้อนาคต)

// หน่วยมวล → กรัม (แปลงได้)
export const MASS_PER_G = { "กก.": 1000, "ขีด": 100, "กรัม": 1 };

// ตัวเลือกหน่วยตอนเพิ่มของ
export const WEIGHT_UNITS = ["กก.", "ขีด", "กรัม", "กำ", "มัด", "หัว", "ต้น", "ถุง"];
export const COUNT_UNITS = ["ฟอง", "แผง", "กล่อง", "ขวด", "ก้อน", "แพ็ก", "ลูก", "หวี", "ถุง", "ซอง", "แถว", "มัด", "กำ", "หัว", "ชิ้น"];

export function isMassUnit(unit) { return Object.prototype.hasOwnProperty.call(MASS_PER_G, unit); }

// แปลงเป็นกรัม — คืน null ถ้าไม่ใช่หน่วยมวลหรือจำนวนไม่ถูกต้อง
export function toGrams(qty, unit) {
  const per = MASS_PER_G[unit];
  if (per == null) return null;
  const n = Number(qty);
  return Number.isFinite(n) ? n * per : null;
}
