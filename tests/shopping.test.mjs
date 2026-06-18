// ทดสอบ: data ops ของลิสต์ซื้อของ (ต้องมี localStorage stub เพราะเรียก save())
import "./_setup.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { addToShopping, shopCount, autoSuggest } from "../js/shopping.js";
import { DB, iso, today } from "../js/state.js";

test("addToShopping: เพิ่มของ + กันซ้ำ + canon ชื่อพ้อง", () => {
  DB.shopping = [];
  addToShopping("นม");
  assert.equal(shopCount(), 1);
  addToShopping("นม");           // ซ้ำ → ไม่เพิ่ม
  assert.equal(shopCount(), 1);
  addToShopping("ไข่");
  assert.equal(shopCount(), 2);
  addToShopping("หมูบด");        // canon → "หมูสับ"
  assert.ok(DB.shopping.some((s) => s.name === "หมูสับ"));
});

test("autoSuggest: แนะนำของที่เคยใช้/ทิ้งแต่ตอนนี้ไม่มี", () => {
  DB.inventory = [];
  DB.shopping = [];
  DB.log = [{ name: "แครอท", action: "thrown", dateISO: iso(today()) }];
  const sug = autoSuggest();
  assert.ok(sug.includes("แครอท"));
});
