// Voice extraction benchmark — ใช้ harness กลาง bench/lib.mjs
// ใช้: GEMINI_API_KEY=xxxx node bench/voice-extract/run.mjs
// วัดว่า AI ดึง "ชื่อวัตถุดิบ" จากคำพูดได้ถูกไหม (รวมแตกชื่อเมนู → วัตถุดิบหลัก)
//
// เมตริก:
//   - เคสปกติ (มี expect): exact set match (เทียบด้วย canon)
//   - เคสเมนู (มี require): recall ของ "วัตถุดิบหลัก" (loose match — ของเกินที่สมเหตุผลไม่ถูกหัก)

import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { VOICE_ADD_SYSTEM, voiceAddUser, MODEL } from "../../js/prompts.js";
import { canon } from "../../js/data.js";
import { callJSON, textMsg, requireKey, pct, sleep } from "../lib.mjs";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const norm = (s) => canon(String(s || "").trim());
const setEq = (a, b) => { const A = new Set(a), B = new Set(b); return A.size === B.size && [...A].every((x) => B.has(x)); };
const looseHas = (out, req) => out.some((o) => o === req || o.includes(req) || req.includes(o));

async function main() {
  const key = requireKey();
  const cases = JSON.parse(await readFile(path.join(DIR, "cases.json"), "utf8"));
  let exP = 0, exN = 0, rFound = 0, rTot = 0;
  console.log(`\nรัน voice extraction benchmark: ${cases.length} เคส (model ${MODEL})\n`);

  for (const c of cases) {
    let out = [];
    try {
      const o = await callJSON(key, textMsg(VOICE_ADD_SYSTEM, voiceAddUser(c.text)), { model: MODEL });
      const arr = Array.isArray(o) ? o : (o.items || []);
      out = arr.map(norm).filter(Boolean);
    } catch (e) { console.log(`✗ "${c.text}"  ERROR: ${e.message}`); continue; }

    if (c.expect) {
      exN++;
      const ok = setEq(out, c.expect.map(norm));
      if (ok) exP++;
      console.log(`${ok ? "✓" : "✗"} [set]    "${c.text}" → [${out.join(", ")}]  (เฉลย [${c.expect.join(", ")}])`);
    } else if (c.require) {
      const reqs = c.require.map(norm);
      const found = reqs.filter((r) => looseHas(out, r));
      rFound += found.length; rTot += reqs.length;
      console.log(`${found.length === reqs.length ? "✓" : "~"} [recall] "${c.text}" → [${out.join(", ")}]  พบหลัก ${found.length}/${reqs.length}`);
    }
    await sleep(350);
  }

  console.log(`\n— สรุป —`);
  console.log(`เคสปกติ (exact set):           ${exP}/${exN}  (${pct(exP, exN)}%)`);
  console.log(`เคสเมนู (recall วัตถุดิบหลัก):  ${rFound}/${rTot}  (${pct(rFound, rTot)}%)\n`);
}

main().catch((e) => { console.error(e); process.exit(1); });
