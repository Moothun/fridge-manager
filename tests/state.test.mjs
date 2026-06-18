// ทดสอบ: date utils + uid + seed/emptyState + export/import (เคสปฏิเสธ)
import test from "node:test";
import assert from "node:assert/strict";
import { iso, addDays, parseISO, uid, seed, emptyState, exportJSON, importJSON } from "../js/state.js";

test("date utils: parseISO/iso/addDays สอดคล้องกัน", () => {
  assert.equal(iso(parseISO("2026-06-20")), "2026-06-20");
  assert.equal(iso(addDays(parseISO("2026-06-20"), 5)), "2026-06-25");
  assert.equal(iso(addDays(parseISO("2026-06-30"), 1)), "2026-07-01");
});

test("uid: คืนสตริง และไม่ซ้ำกัน", () => {
  const a = uid(), b = uid();
  assert.equal(typeof a, "string");
  assert.ok(a.length > 0);
  assert.notEqual(a, b);
});

test("seed: มี inventory/log/shopping/filters ครบ", () => {
  const s = seed();
  assert.ok(Array.isArray(s.inventory) && s.inventory.length > 0);
  assert.ok(Array.isArray(s.log) && s.log.length > 0);
  assert.ok(Array.isArray(s.shopping) && s.shopping.length > 0);
  assert.equal(s.simOffset, 0);
});

test("emptyState: คลังว่างเปล่า", () => {
  const e = emptyState();
  assert.equal(e.inventory.length, 0);
  assert.equal(e.log.length, 0);
  assert.equal(e.shopping.length, 0);
});

test("exportJSON: คืน JSON ที่มี inventory", () => {
  const d = JSON.parse(exportJSON());
  assert.ok(Array.isArray(d.inventory));
});

test("importJSON: ปฏิเสธข้อมูลผิดรูปแบบ", () => {
  assert.equal(importJSON("ไม่ใช่ json"), false);
  assert.equal(importJSON('{"foo":1}'), false); // ไม่มี inventory array
});
