// OCR benchmark — ใช้ harness กลาง bench/lib.mjs
// ใช้: GEMINI_API_KEY=xxxx node bench/ocr/run.mjs
// อ่าน labels.json -> เรียก Gemini อ่านรูปใน images/ -> เทียบเฉลย -> สรุป accuracy (ชื่อ/วัน)

import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { OCR_SYSTEM, OCR_USER, OCR_MODEL } from "./prompt.mjs";
import { callJSON, visionMsg, requireKey, pct, sleep } from "../lib.mjs";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const IMG_DIR = path.join(DIR, "images");
const norm = (s) => (s || "").trim().replace(/\s+/g, "");
const mimeOf = (f) => ({ ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" }[path.extname(f).toLowerCase()] || "image/jpeg");

async function main() {
  const key = requireKey();
  const labels = JSON.parse(await readFile(path.join(DIR, "labels.json"), "utf8"));

  let present = [];
  try { const files = await readdir(IMG_DIR); present = labels.filter((l) => files.includes(l.file)); }
  catch { console.error("ไม่พบโฟลเดอร์ images/ — สร้างแล้ววางรูปฉลากตาม labels.json"); process.exit(1); }

  const missing = labels.filter((l) => !present.includes(l));
  if (missing.length) console.warn(`ข้าม ${missing.length} รายการที่ยังไม่มีรูป: ${missing.map((m) => m.file).join(", ")}`);
  if (!present.length) { console.error("ยังไม่มีรูปให้ทดสอบ — วางรูปใน bench/ocr/images/ แล้วแก้ labels.json"); process.exit(1); }

  let nameOK = 0, dateOK = 0, dateTotal = 0;
  console.log(`\nรัน OCR benchmark: ${present.length} รูป (model ${OCR_MODEL})\n`);
  for (const l of present) {
    const buf = await readFile(path.join(IMG_DIR, l.file));
    const dataUrl = `data:${mimeOf(l.file)};base64,${buf.toString("base64")}`;
    let got = {};
    try { got = await callJSON(key, visionMsg(OCR_SYSTEM, OCR_USER, dataUrl), { model: OCR_MODEL }); }
    catch (e) { console.log(`✗ ${l.file}  ERROR: ${e.message}`); continue; }

    const nOK = norm(got.name) === norm(l.name);
    if (nOK) nameOK++;
    let dMark = "—";
    if (l.exp) { dateTotal++; const dOK = (got.exp || "").trim() === l.exp.trim(); if (dOK) dateOK++; dMark = dOK ? "✓" : "✗"; }
    console.log(`${nOK ? "✓" : "✗"} ${l.file}  ชื่อ: "${got.name ?? ""}" (เฉลย "${l.name}")   วัน[${dMark}]: "${got.exp ?? ""}" (เฉลย "${l.exp}")`);
    await sleep(400);
  }

  console.log(`\n— สรุป —`);
  console.log(`ชื่อถูก:  ${nameOK}/${present.length}  (${pct(nameOK, present.length)}%)`);
  console.log(`วันถูก:  ${dateOK}/${dateTotal}  (${pct(dateOK, dateTotal)}%)  [เฉพาะรายการที่มีวันหมดอายุ]\n`);
}

main().catch((e) => { console.error(e); process.exit(1); });
