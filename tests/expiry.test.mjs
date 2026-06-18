// ทดสอบ: การเดาอายุ + นับวัน + ฟอร์แมตวันไทย + ป้ายปริมาณ
import test from "node:test";
import assert from "node:assert/strict";
import {
  shelfDays, catDefaultDays, estimateDays, estimateExpiry, estimateISO,
  fmtBE, expMeta, daysLeft, urgency, amountLabel, badgeFor, getLearned,
} from "../js/expiry.js";
import { today, addDays, iso } from "../js/state.js";

test("shelfDays: จากตาราง ING ตามที่เก็บ", () => {
  assert.equal(shelfDays("หมูสับ", "fridge"), 2);
  assert.equal(shelfDays("หมูสับ", "freezer"), 100);
  assert.equal(shelfDays("ข้าว", "pantry"), 365);
  assert.equal(shelfDays("ของไม่รู้จัก", "fridge"), null);
});

test("catDefaultDays: ค่าตามหมวด + ปรับตามที่เก็บ", () => {
  assert.equal(catDefaultDays("meat", "fridge"), 3);
  assert.equal(catDefaultDays("veg", "freezer"), 90);
  assert.equal(catDefaultDays("veg", "pantry"), 14);
  assert.equal(catDefaultDays("meat", "pantry"), 3);
});

test("estimateDays: รู้จัก→ตาราง, ไม่รู้จัก→ค่าหมวด", () => {
  assert.equal(estimateDays("หมูสับ", "fridge"), 2);
  assert.equal(estimateDays("ทุเรียนพิเศษ", "fridge", "fruit"), 7);
});

test("fmtBE: ISO → วัน/เดือน/พ.ศ.", () => {
  assert.equal(fmtBE("2026-06-20"), "20/06/2569");
  assert.equal(fmtBE("2026-01-05"), "05/01/2569");
});

test("daysLeft: นับวันถึงหมดอายุ", () => {
  assert.equal(daysLeft({ expiryISO: iso(addDays(today(), 5)) }), 5);
  assert.equal(daysLeft({ expiryISO: null }), null);
});

test("urgency: แบ่งระดับความด่วน", () => {
  assert.equal(urgency({ expiryISO: iso(addDays(today(), 5)) }), "ok");
  assert.equal(urgency({ expiryISO: iso(addDays(today(), 2)) }), "soon");
  assert.equal(urgency({ expiryISO: iso(addDays(today(), 0)) }), "urgent");
  assert.equal(urgency({ expiryISO: iso(addDays(today(), -1)) }), "exp");
  assert.equal(urgency({ expiryISO: null }), "untracked");
});

test("expMeta: ข้อความ + คลาสสีตามวัน", () => {
  const soon = expMeta(iso(addDays(today(), 2)));
  assert.equal(soon.cls, "warn");
  assert.ok(soon.text.includes("อีก 2 วัน"));
  assert.equal(expMeta(iso(addDays(today(), 10))).cls, "");
  const exp = expMeta(iso(addDays(today(), -1)));
  assert.equal(exp.cls, "danger");
  assert.ok(exp.text.includes("หมดอายุแล้ว 1 วัน"));
  assert.deepEqual(expMeta(""), { text: "—", cls: "" });
});

test("amountLabel: นับชิ้น vs ชั่งน้ำหนัก", () => {
  assert.equal(amountLabel({ measureType: "count", amount: { count: 3 } }), "×3");
  assert.equal(amountLabel({ measureType: "weight", amount: { level: "full", bought: "1 กก." } }), "1 กก.");
  assert.equal(amountLabel({ measureType: "weight", amount: { level: "low" } }), "เหลือน้อย");
});

test("estimateExpiry / estimateISO: คืนวันจากวันนี้ + ค่าหมวดเมื่อไม่รู้จัก", () => {
  assert.equal(estimateExpiry("หมูสับ", "fridge"), iso(addDays(today(), 2)));
  assert.equal(estimateISO("หมูสับ", "fridge"), iso(addDays(today(), 2)));
  assert.equal(estimateISO("ทุเรียนพิเศษ", "fridge", "fruit"), iso(addDays(today(), 7)));
});

test("badgeFor: ข้อความป้ายตามสถานะ", () => {
  assert.ok(badgeFor({ expiryISO: null }).includes("ไม่ติดตามอายุ"));
  assert.ok(badgeFor({ expiryISO: iso(addDays(today(), 5)) }).includes("เหลือ 5 วัน"));
  assert.ok(badgeFor({ expiryISO: iso(addDays(today(), -2)) }).includes("หมดอายุแล้ว 2 วัน"));
});

test("getLearned: ไม่มีข้อมูลเรียนรู้ → ออบเจ็กต์ว่าง", () => {
  assert.deepEqual(getLearned(), {});
});
