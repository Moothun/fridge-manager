// ทดสอบ: ระบบหน่วย — แปลงมวลเป็นกรัม
import test from "node:test";
import assert from "node:assert/strict";
import { toGrams, isMassUnit, MASS_PER_G } from "../js/units.js";

test("toGrams: หน่วยมวล → กรัม", () => {
  assert.equal(toGrams(1, "กก."), 1000);
  assert.equal(toGrams(2, "ขีด"), 200);
  assert.equal(toGrams(500, "กรัม"), 500);
  assert.equal(toGrams("1.5", "กก."), 1500);
});

test("toGrams: หน่วยนับชิ้น/ไม่ถูกต้อง → null", () => {
  assert.equal(toGrams(1, "ฟอง"), null);
  assert.equal(toGrams(2, "กล่อง"), null);
  assert.equal(toGrams("abc", "กก."), null);
});

test("isMassUnit", () => {
  assert.equal(isMassUnit("กก."), true);
  assert.equal(isMassUnit("ขีด"), true);
  assert.equal(isMassUnit("ฟอง"), false);
  assert.equal(isMassUnit("ชิ้น"), false);
});

test("MASS_PER_G: ค่าตัวคูณถูกต้อง", () => {
  assert.equal(MASS_PER_G["กก."], 1000);
  assert.equal(MASS_PER_G["ขีด"], 100);
  assert.equal(MASS_PER_G["กรัม"], 1);
});
