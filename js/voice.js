/** Voice assistant (M4) — STT (Web Speech) → intent (LLM/rule) → action + TTS */
import { ING, canon } from "./data.js";
import { DB, save, uid, today, iso } from "./state.js";
import { groupOf, lotsOf, removeLot, nearExpiryNames } from "./inventory.js";
import { estimateExpiry } from "./expiry.js";
import { defaultStore } from "./intake.js";
import { addToShopping, renderShopping } from "./shopping.js";
import { hasKey, chatJSON } from "./ai.js";
import { aiBusy, aiDone } from "./toast.js";
import { renderAll } from "./app.js";

function status(t) { const el = document.getElementById("voice-status"); if (el) el.textContent = t; }
export function speak(t) { try { const u = new SpeechSynthesisUtterance(t); u.lang = "th-TH"; speechSynthesis.speak(u); } catch (e) {} }
function reply(t) { status(t); speak(t); }

export function startVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { alert("เบราว์เซอร์นี้ไม่รองรับสั่งงานด้วยเสียง (ลอง Chrome)"); return; }
  const rec = new SR();
  rec.lang = "th-TH"; rec.interimResults = false; rec.maxAlternatives = 1;
  const bar = document.getElementById("voice-status");
  if (bar) bar.classList.add("listening");
  status("🎤 กำลังฟัง...");
  const stop = () => { if (bar) bar.classList.remove("listening"); };
  rec.onresult = (e) => { stop(); const text = e.results[0][0].transcript; status("ได้ยิน: " + text); handleTranscript(text); };
  rec.onerror = (e) => { stop(); status("เสียงผิดพลาด: " + e.error); };
  rec.onend = stop;
  rec.start();
}

export async function handleTranscript(text) {
  let intent;
  if (hasKey()) {
    aiBusy("✨ กำลังแปลคำสั่ง...");
    try {
      intent = await chatJSON(
        "แปลงคำสั่งภาษาไทยเป็น JSON action สำหรับแอปจัดการตู้เย็น ตอบ JSON เท่านั้น",
        `คำสั่ง: "${text}". คืน {"action":"add|deduct|edit|shopping|query","item":ชื่อของ,"amount":ตัวเลข,"level":"full|half|low"}`);
    } catch (e) { intent = ruleParse(text); }
    finally { aiDone(); }
  } else intent = ruleParse(text);
  dispatch(intent);
}

function cleanItem(t) { return canon(t.replace(/เพิ่ม|ใช้|หมด|เอาออก|ทิ้ง|ตัด|ใส่ตู้|ซื้อมา|ไป|\d+|ฟอง|ชิ้น|กิโล|อัน|ใส่ลิสต์/g, "").trim()); }
function ruleParse(t) {
  t = t.trim();
  if (/ใส่ลิสต์|ลิสต์ซื้อ|ต้องซื้อ/.test(t)) return { action: "shopping", item: cleanItem(t) };
  if (/ใกล้หมด|จะเสีย|มีอะไร|กี่/.test(t)) return { action: "query", item: cleanItem(t) };
  if (/ใช้|หมด|เอาออก|ทิ้ง|ตัด/.test(t)) return { action: "deduct", item: cleanItem(t) };
  if (/เพิ่ม|ซื้อมา|ใส่ตู้/.test(t)) return { action: "add", item: cleanItem(t) };
  return { action: "query" };
}

const LV = { full: "เต็ม", half: "ครึ่ง", low: "น้อย" };
function dispatch(intent) {
  if (!intent) { reply("ไม่เข้าใจคำสั่งค่ะ"); return; }
  const item = canon(intent.item || "");
  if (intent.action === "add" && item) {
    const e = ING[item] || { type: "weight" };
    const storage = defaultStore(item);
    DB.inventory.push({ id: uid(), name: item, category: groupOf(item), storage, addedISO: iso(today()),
      expiryISO: e.untracked ? null : estimateExpiry(item, storage), expirySource: "estimated",
      measureType: e.type, amount: e.type === "count" ? { count: Number(intent.amount) || 1 } : { level: "full" } });
    save(); renderAll(); reply("เพิ่ม " + item + " เข้าตู้แล้วค่ะ");
  } else if (intent.action === "deduct" && item) {
    const lots = lotsOf(item);
    if (!lots.length) { reply("ไม่มี " + item + " ในตู้ค่ะ"); return; }
    removeLot(lots[0].id, "eaten"); reply("ตัด " + item + " ออกแล้วค่ะ");
  } else if (intent.action === "edit" && item) {
    const lots = lotsOf(item);
    if (!lots.length) { reply("ไม่มี " + item + " ค่ะ"); return; }
    const it = DB.inventory.find((x) => x.id === lots[0].id);
    if (intent.level && it && it.measureType === "weight") { it.amount = { level: intent.level }; save(); renderAll(); reply(item + " เหลือ " + (LV[intent.level] || "") + "ค่ะ"); return; }
    removeLot(lots[0].id, "eaten"); reply("อัปเดต " + item + " แล้วค่ะ");
  } else if (intent.action === "shopping" && item) {
    addToShopping(item, "manual"); renderShopping(); reply("ใส่ " + item + " ในลิสต์ซื้อของแล้วค่ะ");
  } else if (intent.action === "query") {
    if (item) { const lots = lotsOf(item); reply(lots.length ? ("มี " + item + " " + lots.length + " รายการค่ะ") : ("ไม่มี " + item + " ค่ะ")); }
    else { const near = [...nearExpiryNames()]; reply(near.length ? ("ของใกล้หมดอายุ: " + near.join(", ")) : "ยังไม่มีของใกล้หมดอายุค่ะ"); }
  } else reply("ไม่เข้าใจคำสั่งค่ะ");
}
