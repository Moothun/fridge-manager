// Voice intent benchmark — ใช้ harness กลาง bench/lib.mjs
// ใช้: GEMINI_API_KEY=xxxx node bench/voice/run.mjs
// อ่าน cases.json -> เรียก Gemini แปลคำสั่ง -> เทียบเฉลย {action, item, amount}
//
// เมตริก: action% · item% · action+item% (หลัก) · amount% (bonus)
// วัด "AI ดิบ" ตรงกับแอปตอนมี key — เทียบ item ด้วย canon() ตัวเดียวกับแอป

import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { VOICE_CMD_SYSTEM, voiceCmdUser, MODEL } from "../../js/prompts.js";
import { canon } from "../../js/data.js";
import { callJSON, textMsg, requireKey, pct, sleep } from "../lib.mjs";

const DIR = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  const key = requireKey();
  const cases = JSON.parse(await readFile(path.join(DIR, "cases.json"), "utf8"));

  let aOK = 0, iOK = 0, iTot = 0, bOK = 0, amOK = 0, amTot = 0;
  console.log(`\nรัน voice intent benchmark: ${cases.length} เคส (model ${MODEL})\n`);

  for (const c of cases) {
    let got = {};
    try { got = await callJSON(key, textMsg(VOICE_CMD_SYSTEM, voiceCmdUser(c.text)), { model: MODEL }); }
    catch (e) { console.log(`✗ "${c.text}"  ERROR: ${e.message}`); continue; }

    const actionOK = (got.action || "") === c.action;
    const hasItem = !!(c.item && c.item.length);
    const itemOK = canon(String(got.item || "")) === canon(String(c.item || ""));
    if (actionOK) aOK++;
    if (hasItem) { iTot++; if (itemOK) iOK++; }
    const both = actionOK && (hasItem ? itemOK : true);
    if (both) bOK++;
    if (c.amount != null) { amTot++; if (Number(got.amount) === c.amount) amOK++; }
    console.log(`${both ? "✓" : "✗"} "${c.text}"  → action:${got.action ?? "-"}(${c.action})  item:"${got.item ?? ""}"(${c.item || "-"})`);
    await sleep(350);
  }

  console.log(`\n— สรุป —`);
  console.log(`action ถูก:        ${aOK}/${cases.length}  (${pct(aOK, cases.length)}%)`);
  console.log(`item ถูก:          ${iOK}/${iTot}  (${pct(iOK, iTot)}%)   [เฉพาะเคสที่มี item]`);
  console.log(`action+item ถูก:   ${bOK}/${cases.length}  (${pct(bOK, cases.length)}%)   ← ตัวหลัก`);
  console.log(`amount ถูก (bonus): ${amOK}/${amTot}  (${pct(amOK, amTot)}%)\n`);
}

main().catch((e) => { console.error(e); process.exit(1); });
