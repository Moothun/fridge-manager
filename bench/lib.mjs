// Harness กลางของ benchmark — ส่วนที่ทุกตัววัดใช้ร่วมกัน
// (เรียก Gemini + retry + แกะ JSON + จัดการ key + ช่วยคำนวณ)
// แต่ละ benchmark เหลือแค่: โหลดชุดทดสอบ + ให้คะแนน + รายงาน

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

export function extractJSON(t) {
  if (!t) return {};
  const m = t.match(/\{[\s\S]*\}/) || t.match(/\[[\s\S]*\]/);
  try { return JSON.parse(m ? m[0] : t); } catch { return {}; }
}

export function requireKey() {
  const k = process.env.GEMINI_API_KEY;
  if (!k) { console.error("ต้องตั้ง GEMINI_API_KEY ก่อน เช่น  GEMINI_API_KEY=xxxx node <script>"); process.exit(1); }
  return k;
}

// messages helpers (ข้อความล้วน / มีรูป)
export const textMsg = (system, user) => [
  { role: "system", content: system },
  { role: "user", content: user },
];
export const visionMsg = (system, user, dataUrl) => [
  { role: "system", content: system },
  { role: "user", content: [
    { type: "text", text: user },
    { type: "image_url", image_url: { url: dataUrl } },
  ] },
];

// เรียก Gemini (OpenAI-compatible) + retry เมื่อโหลดเต็ม (503/429) → คืน JSON ที่แกะแล้ว
export async function callJSON(key, messages, { model, tries = 3 } = {}) {
  for (let i = 0; i < tries; i++) {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, messages }),
    });
    if (res.status === 503 || res.status === 429) { await sleep(1500 * (i + 1)); continue; }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const j = await res.json();
    return extractJSON(j.choices?.[0]?.message?.content || "");
  }
  throw new Error("เซิร์ฟเวอร์ไม่ว่าง (503/429) หลังลองซ้ำ");
}
