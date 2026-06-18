// ทดสอบ: normalize ชื่อ + แยกชื่อจากเสียง + หมวด/ที่เก็บ
import test from "node:test";
import assert from "node:assert/strict";
import { canon } from "../js/data.js";
import { cleanVoiceNames, defaultStore } from "../js/intake.js";
import { groupOf } from "../js/inventory.js";

test("canon: ชื่อพ้อง → ชื่อมาตรฐาน", () => {
  assert.equal(canon("หมูบด"), "หมูสับ");
  assert.equal(canon("ข้าวสวย"), "ข้าว");
  assert.equal(canon("มาม่า"), "บะหมี่กึ่งสำเร็จรูป");
  assert.equal(canon("อกไก่"), "ไก่");
});

test("canon: ตัดช่องว่างหัวท้าย + ชื่อไม่รู้จักคงเดิม", () => {
  assert.equal(canon("  หมูสับ  "), "หมูสับ");
  assert.equal(canon("ของแปลกๆ"), "ของแปลกๆ");
});

test("cleanVoiceNames: ตัดกริยา/จำนวน/หน่วย (ล็อกบั๊ก 3 การ์ด)", () => {
  assert.deepEqual(cleanVoiceNames("เพิ่มหมูสับ 1 กิโลกรัม"), ["หมูสับ"]);
});

test("cleanVoiceNames: แยกหลายชื่อด้วย และ/กับ", () => {
  assert.deepEqual(cleanVoiceNames("เพิ่มนมและไข่"), ["นม", "ไข่"]);
});

test("cleanVoiceNames: หน่วย/จำนวนหลายแบบ", () => {
  assert.deepEqual(cleanVoiceNames("เพิ่มไข่ 10 ฟอง"), ["ไข่"]);
});

test("cleanVoiceNames: ไม่แตกวัตถุดิบประสม", () => {
  assert.deepEqual(cleanVoiceNames("หมูสับ"), ["หมูสับ"]);
  assert.deepEqual(cleanVoiceNames("เพิ่มหมูสับ"), ["หมูสับ"]);
});

test("defaultStore: ของแห้ง→นอกตู้, อื่นๆ→ตู้เย็น", () => {
  assert.equal(defaultStore("ข้าว"), "pantry");
  assert.equal(defaultStore("หมูสับ"), "fridge");
  assert.equal(defaultStore("ของแปลก"), "fridge");
});

test("groupOf: จับหมวดจากชื่อ", () => {
  assert.equal(groupOf("หมูสับ"), "meat");
  assert.equal(groupOf("กุ้ง"), "seafood");
  assert.equal(groupOf("ส้ม"), "fruit");
  assert.equal(groupOf("นม"), "dairy");
  assert.equal(groupOf("ข้าว"), "dry");
  assert.equal(groupOf("ผักบุ้ง"), "veg");
  assert.equal(groupOf("เต้าหู้"), "veg");
  assert.equal(groupOf("ของแปลก"), "veg");
});
