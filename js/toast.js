/** Toast แจ้งผล + AI loading overlay (ไม่มี dependency) */
let timer;
// toast(msg) หรือ toast(msg, {label, fn}) สำหรับปุ่ม undo
export function toast(msg, action) {
  let el = document.getElementById("toast");
  if (!el) { el = document.createElement("div"); el.id = "toast"; document.body.appendChild(el); }
  el.innerHTML = "";
  const s = document.createElement("span"); s.textContent = msg; el.appendChild(s);
  if (action) {
    const b = document.createElement("button"); b.className = "toast-act"; b.textContent = action.label;
    b.onclick = () => { el.classList.remove("show"); action.fn(); };
    el.appendChild(b);
  }
  el.classList.add("show");
  clearTimeout(timer);
  timer = setTimeout(() => el.classList.remove("show"), action ? 4500 : 1900);
}

// overlay "AI กำลังคิด" ใช้ครอบ async ของ OCR/voice/อื่นๆ
export function aiBusy(msg) {
  let el = document.getElementById("ai-busy");
  if (!el) {
    el = document.createElement("div");
    el.id = "ai-busy";
    el.innerHTML = '<div class="ai-busy-box"><div class="spin"></div><span></span></div>';
    document.body.appendChild(el);
  }
  el.querySelector("span").textContent = msg || "✨ AI กำลังคิด...";
  el.classList.add("show");
}
export function aiDone() {
  const el = document.getElementById("ai-busy");
  if (el) el.classList.remove("show");
}
