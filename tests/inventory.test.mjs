// ทดสอบ: ฟังก์ชันชั้นข้อมูลของคลัง (อ่าน DB, ไม่แตะ DOM)
import test from "node:test";
import assert from "node:assert/strict";
import { itemGroup, availableNames, nearExpiryNames, monthlyStats } from "../js/inventory.js";
import { DB, iso, today, addDays } from "../js/state.js";

test("itemGroup: ใช้ category ถ้ามี ไม่งั้นเดาจากชื่อ", () => {
  assert.equal(itemGroup({ category: "meat", name: "อะไรก็ตาม" }), "meat");
  assert.equal(itemGroup({ name: "กุ้ง" }), "seafood");
});

test("availableNames: รวมของในคลัง + ของพื้นฐาน", () => {
  DB.inventory = [{ name: "หมูสับ" }, { name: "ไก่" }];
  const s = availableNames();
  assert.ok(s.has("หมูสับ"));
  assert.ok(s.has("ไก่"));
  assert.ok(s.has("น้ำปลา")); // staple
});

test("nearExpiryNames: เฉพาะของที่เหลือ <= 3 วัน", () => {
  DB.inventory = [
    { name: "ไก่", expiryISO: iso(addDays(today(), 1)) },
    { name: "ข้าว", expiryISO: iso(addDays(today(), 30)) },
  ];
  const near = nearExpiryNames();
  assert.ok(near.has("ไก่"));
  assert.ok(!near.has("ข้าว"));
});

test("monthlyStats: นับใช้ทัน/ทิ้งของเดือนนี้", () => {
  const t = iso(today());
  DB.log = [
    { action: "eaten", dateISO: t },
    { action: "eaten", dateISO: t },
    { action: "thrown", dateISO: t },
  ];
  assert.deepEqual(monthlyStats(), { eaten: 2, thrown: 1 });
});
