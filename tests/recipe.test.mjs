// ทดสอบ: ตรรกะเมนู (มังสวิรัติ / สารก่อภูมิแพ้)
import test from "node:test";
import assert from "node:assert/strict";
import { recipeVegetarian, recipeAllergens } from "../js/data.js";

test("recipeVegetarian: มีเนื้อ/ทะเล → ไม่ใช่มังสวิรัติ", () => {
  assert.equal(recipeVegetarian({ ingredients: ["ผักบุ้ง", "กระเทียม"] }), true);
  assert.equal(recipeVegetarian({ ingredients: ["ไก่"] }), false);
  assert.equal(recipeVegetarian({ ingredients: ["กุ้ง", "มะนาว"] }), false);
  // ไข่ ไม่นับเป็นเนื้อใน MEAT_SET → ยังถือว่ามังสวิรัติ (ovo)
  assert.equal(recipeVegetarian({ ingredients: ["ไข่"] }), true);
});

test("recipeAllergens: เก็บสารก่อภูมิแพ้จากวัตถุดิบ", () => {
  assert.deepEqual(recipeAllergens({ ingredients: ["กุ้ง"] }), ["seafood"]);
  assert.deepEqual(recipeAllergens({ ingredients: ["นม"] }), ["dairy"]);
  assert.deepEqual(recipeAllergens({ ingredients: ["ไข่"] }), ["egg"]);
  assert.deepEqual(recipeAllergens({ ingredients: ["ผักบุ้ง"] }), []);
});
