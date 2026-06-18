/** AI wrapper — Gemini ผ่าน OpenAI-compatible endpoint, key ใน localStorage, ทุก call มี fallback ที่ caller จัดการ
 *  ออกแบบให้ route per-task ได้: ตอนนี้ทุกงานชี้ Gemini Flash; อนาคตสลับ ocr→Typhoon, voice→Groq ได้ที่ MODELS */
const KEY_LS = "fm_ai_key";
const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
// map งาน → โมเดล (เปลี่ยนทีหลังเพื่อ best-of-breed)
const MODELS = { ocr: "gemini-2.5-flash", voice: "gemini-2.5-flash", recipe: "gemini-2.5-flash", default: "gemini-2.5-flash" };
function modelFor(task){ return MODELS[task] || MODELS.default; }

export function getKey() { return localStorage.getItem(KEY_LS) || ""; }
export function setKey(k) { if (k) localStorage.setItem(KEY_LS, k); else localStorage.removeItem(KEY_LS); }
export function hasKey() { return !!getKey(); }

function extractJSON(text) {
  if (!text) return null;
  // ดึงบล็อก JSON แรกออกมา (เผื่อ AI ห่อด้วย ```json)
  const m = text.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
  try { return JSON.parse(m ? m[0] : text); } catch (e) { return null; }
}

async function call(model, msgs) {
  if (!hasKey()) throw new Error("no-key");
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + getKey() },
    body: JSON.stringify({ model, messages: msgs, temperature: 0.3 }),
  });
  if (!res.ok) throw new Error("ai-http-" + res.status);
  const data = await res.json();
  return data.choices?.[0]?.message?.content || "";
}

// คืน object/array จาก LLM (โยน error ให้ caller fallback) — task: voice|recipe|default
export async function chatJSON(system, user, task = "default") {
  const text = await call(modelFor(task), [{ role: "system", content: system }, { role: "user", content: user }]);
  const j = extractJSON(text);
  if (j == null) throw new Error("ai-parse");
  return j;
}

// อ่านภาพ (dataURL) ด้วย vision model — task: ocr
export async function visionJSON(system, prompt, imageDataUrl, task = "ocr") {
  const text = await call(modelFor(task), [
    { role: "system", content: system },
    { role: "user", content: [
      { type: "text", text: prompt },
      { type: "image_url", image_url: { url: imageDataUrl } },
    ] },
  ]);
  const j = extractJSON(text);
  if (j == null) throw new Error("ai-parse");
  return j;
}

// อ่านหลายภาพในคำขอเดียว → คืน array — task: ocr
export async function visionJSONMulti(system, prompt, imageDataUrls, task = "ocr") {
  const content = [{ type: "text", text: prompt }, ...imageDataUrls.map((u) => ({ type: "image_url", image_url: { url: u } }))];
  const text = await call(modelFor(task), [
    { role: "system", content: system },
    { role: "user", content },
  ]);
  const j = extractJSON(text);
  if (j == null) throw new Error("ai-parse");
  return j;
}
