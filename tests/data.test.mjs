// ทดสอบ: ข้อมูลนิ่ง (ราคา + ความถูกต้องของ ING/STAPLES)
import test from "node:test";
import assert from "node:assert/strict";
import { priceOf, ING, STAPLES } from "../js/data.js";

test("priceOf: รู้ราคา → ค่าจริง, ไม่รู้ → 10", () => {
  assert.equal(priceOf("ไข่"), 4);
  assert.equal(priceOf("ของแปลก"), 10);
});

test("ING: หมวดของวัตถุดิบถูกต้อง", () => {
  assert.equal(ING["หมูสับ"].cat, "meat");
  assert.equal(ING["ข้าว"].cat, "dry");
  assert.equal(ING["นม"].cat, "dairy");
  assert.equal(ING["น้ำมันหอย"].untracked, true);
});

test("STAPLES: มีของพื้นฐานหลัก", () => {
  assert.ok(STAPLES.has("น้ำปลา"));
  assert.ok(STAPLES.has("น้ำมัน"));
});
