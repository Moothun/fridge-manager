/** Shopping list — ติ๊กซื้อแล้ว → "เข้าคลังทั้งตะกร้า" (batch review) + แนะนำซื้อซ้ำ */
import { ING, canon, STAPLES, RECIPES } from "./data.js";
import { DB, save, uid, today, iso } from "./state.js";
import { estimateISO, getLearned, expMeta, STORE_LABEL } from "./expiry.js";
import { availableNames, groupOf, CATS } from "./inventory.js";
import { genRecipeById } from "./recommender.js";
import { defaultStore, aiEstimateShelf, cleanVoiceNames } from "./intake.js";
import { toast, aiBusy, aiDone } from "./toast.js";
import { hasKey, chatJSON } from "./ai.js";
import { VOICE_ADD_SYSTEM, voiceAddUser } from "./prompts.js";
import { go } from "./app.js";

// ---------- data ops ----------
export function addToShopping(name, source = "manual", qty = 1) {
  const n = canon(name);
  if (!n) return;
  if (DB.shopping.some((s) => s.name === n)) return;
  DB.shopping.push({ id: uid(), name: n, qty, source, inCart: false, addedISO: iso(today()) });
  save();
}
export function addManual() {
  const el = document.getElementById("shop-input");
  if (!el) return;
  const v = canon(el.value.trim());
  addToShopping(el.value, "manual");
  el.value = ""; el.focus();
  if (v) toast("ใส่ลิสต์: " + v);
  renderShopping();
}
export function addMissingToShopping(recipeId) {
  const r = RECIPES.find((x) => x.id === recipeId) || genRecipeById(recipeId);
  if (!r) return;
  const have = availableNames();
  const before = DB.shopping.length;
  r.ingredients.filter((i) => !have.has(i) && !STAPLES.has(i)).forEach((i) => addToShopping(i, "recipe"));
  toast(`ใส่ลิสต์ ${DB.shopping.length - before} อย่าง`);
  renderShopping(); go("shop");
}
export function toggleCart(id) { const s = DB.shopping.find((x) => x.id === id); if (s) s.inCart = !s.inCart; save(); renderShopping(); }
export function incQty(id, d) { const s = DB.shopping.find((x) => x.id === id); if (s) { s.qty = Math.max(1, (Number(s.qty) || 1) + d); save(); renderShopping(); } }
export function removeShop(id) { DB.shopping = DB.shopping.filter((x) => x.id !== id); save(); renderShopping(); }

// พูดเพิ่มลงลิสต์ (ไมค์ของแท็บลิสต์)
export function shopVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { alert("เบราว์เซอร์นี้ไม่รองรับเสียง (ลอง Chrome)"); return; }
  const rec = new SR(); rec.lang = "th-TH"; rec.interimResults = false;
  aiBusy("🎤 กำลังฟัง...");
  rec.onresult = async (e) => {
    const text = e.results[0][0].transcript;
    aiBusy("✨ กำลังแปล...");
    let names = [];
    try {
      if (hasKey()) {
        try { const out = await chatJSON(VOICE_ADD_SYSTEM, voiceAddUser(text), "voice"); names = Array.isArray(out) ? out : (out.items || []); }
        catch (err) { names = [text]; }
      } else names = [text];
      const cleaned = [...new Set(names.flatMap(cleanVoiceNames))];
      cleaned.forEach((n) => addToShopping(n, "manual"));
      renderShopping();
      if (cleaned.length) toast(`ใส่ลิสต์ ${cleaned.length} อย่าง`);
    } finally { aiDone(); }
  };
  rec.onerror = () => aiDone();
  rec.onend = () => aiDone();
  rec.start();
}

export function autoSuggest() {
  const have = availableNames();
  const seen = new Set(); const out = [];
  DB.log.forEach((e) => {
    if (!have.has(e.name) && !STAPLES.has(e.name) && !seen.has(e.name) && !DB.shopping.some((s) => s.name === e.name)) {
      seen.add(e.name); out.push(e.name);
    }
  });
  return out;
}
export function shopCount() { return DB.shopping.length; }
export function updateShopBadge() {
  const b = document.getElementById("shop-badge"); if (!b) return;
  const n = shopCount();
  if (n > 0) { b.style.display = ""; b.textContent = n; } else b.style.display = "none";
}

// ---------- render: list ----------
export function renderShopping() {
  const host = document.getElementById("shop-host");
  const items = [...DB.shopping].sort((a, b) => (a.inCart - b.inCart));
  const SRC = { manual: "พิมพ์เอง", recipe: "จากเมนู", auto: "ซื้อซ้ำ" };
  const inCart = DB.shopping.filter((s) => s.inCart).length;
  let html = `<div class="panel">
    <h2><i class="ti ti-shopping-cart"></i> ลิสต์ซื้อของ</h2>
    <div class="addrow"><input id="shop-input" type="text" placeholder="พิมพ์ของที่จะซื้อ" autocomplete="off"><button onclick="addManual()">เพิ่ม</button></div>`;
  if (items.length === 0) {
    html += `<div class="sub" style="padding:8px 0">ยังไม่มีของในลิสต์ — พิมพ์เพิ่ม หรือกด "ใส่ลิสต์ซื้อของ" จากการ์ดเมนูกลุ่มขาดอีกนิดเดียว</div>`;
  } else {
    items.forEach((s) => {
      html += `<div class="shoprow ${s.inCart ? "incart" : ""}">
        <button class="tick ${s.inCart ? "on" : ""}" onclick="toggleCart('${s.id}')" title="ซื้อแล้ว/ใส่ตะกร้า" aria-label="ใส่ตะกร้า">${s.inCart ? '<i class="ti ti-check"></i>' : ""}</button>
        <div class="info"><div class="t">${s.name}</div><div class="s">${SRC[s.source] || ""}</div></div>
        <div class="qty"><button onclick="incQty('${s.id}',-1)">−</button><span>${s.qty ?? 1}</span><button onclick="incQty('${s.id}',1)">+</button></div>
        <button class="del" onclick="removeShop('${s.id}')" title="ลบ">✕</button></div>`;
    });
  }
  html += `</div>`;

  if (inCart > 0) {
    html += `<button class="btn btn-primary btn-block" style="margin-top:12px" onclick="openCartReview()"><i class="ti ti-fridge"></i> เข้าคลังทั้งตะกร้า (${inCart})</button>`;
  }

  const sug = autoSuggest();
  if (sug.length) {
    html += `<div class="panel"><h2><i class="ti ti-bulb"></i> แนะนำให้ซื้อซ้ำ</h2>
      <div class="sub" style="margin-bottom:8px">ของที่เคยใช้/ทิ้งแล้วตอนนี้ไม่มีในคลัง</div>
      <div class="chips">${sug.map((n) => `<span class="chip" onclick="addToShopping('${n}','auto');renderShopping()">+ ${n}</span>`).join("")}</div></div>`;
  }
  host.innerHTML = html;
  updateShopBadge();
}

// ---------- batch review → stock ----------
let review = []; // [{srcId, name, category, storage, measureType, qty, untracked, expISO, expTouched}]
export function openCartReview() {
  const cart = DB.shopping.filter((s) => s.inCart);
  if (!cart.length) { alert("ยังไม่มีของในตะกร้า — ติ๊กของที่ซื้อแล้วก่อน"); return; }
  review = cart.map((s) => {
    const e = ING[s.name] || { type: "weight" };
    const category = groupOf(s.name), storage = defaultStore(s.name), untracked = !!e.untracked;
    return { srcId: s.id, name: s.name, category, storage,
      measureType: e.type, qty: s.qty ?? 1, untracked,
      expISO: untracked ? "" : estimateISO(s.name, storage, category), expTouched: false };
  });
  renderReview();
}
export function reviewSet(i, k, v) {
  review[i][k] = v; const r = review[i];
  if (!r.expTouched && (k === "storage" || k === "category")) r.expISO = r.untracked ? "" : estimateISO(r.name, r.storage, r.category);
  renderReview();
}
export function reviewExp(i, v) { review[i].expISO = v; review[i].expTouched = true; renderReview(); }
function renderReview() {
  const host = document.getElementById("shop-host");
  let html = `<button class="back" onclick="renderShopping()">← กลับลิสต์</button>
    <div class="panel"><h2><i class="ti ti-fridge"></i> เข้าคลังทั้งตะกร้า (${review.length})</h2>
    <div class="sub" style="margin-bottom:6px">ตรวจ หมวด · ที่เก็บ · ปริมาณ · วันหมดอายุ ก่อนเข้าคลัง</div>`;
  review.forEach((r, i) => {
    const e = ING[r.name] || {};
    const cats = CATS.map(([k, l]) => `<option value="${k}" ${r.category === k ? "selected" : ""}>${l}</option>`).join("");
    const stores = ["fridge", "freezer", "pantry"].map((s) => `<option value="${s}" ${r.storage === s ? "selected" : ""}>${STORE_LABEL[s]}</option>`).join("");
    const qty = r.measureType === "count"
      ? `<input type="number" min="1" value="${r.qty}" onchange="reviewSet(${i},'qty',this.value)">`
      : `<select onchange="reviewSet(${i},'level',this.value)">${[["full","เต็ม"],["half","ครึ่ง"],["low","เหลือน้อย"]].map(([v,l])=>`<option value="${v}" ${(r.level||"full")===v?"selected":""}>${l}</option>`).join("")}</select>`;
    let exp;
    if (r.untracked) exp = `<div class="le-ro">ไม่ติดตามอายุ</div>`;
    else {
      const m = expMeta(r.expISO);
      exp = `<div class="le-exp${m.cls ? " " + m.cls : ""}"><span>${m.text}</span><i class="ti ti-calendar" aria-hidden="true"></i><input type="date" value="${r.expISO || ""}" onchange="reviewExp(${i},this.value)" onclick="this.showPicker&&this.showPicker()"></div>`;
      if (!ING[r.name] && !r.expTouched) exp += `<div class="mini" style="color:var(--brand-dk);margin-top:4px"><i class="ti ti-sparkles"></i> AI จะปรับให้แม่นตอนเข้าคลัง</div>`;
    }
    html += `<div class="drow"><div class="top"><b style="flex:1">${r.name}</b></div>
      <div class="grid2" style="margin-top:8px">
        <div><label class="fl">หมวด</label><select onchange="reviewSet(${i},'category',this.value)">${cats}</select></div>
        <div><label class="fl">ที่เก็บ</label><select onchange="reviewSet(${i},'storage',this.value)">${stores}</select></div>
      </div>
      <div class="grid2" style="margin-top:6px">
        <div><label class="fl">ปริมาณ</label>${qty}</div>
        <div><label class="fl">วันหมดอายุ</label>${exp}</div>
      </div></div>`;
  });
  html += `<button class="btn btn-primary btn-block" style="margin-top:12px" onclick="confirmCart()">ยืนยันเข้าคลัง (${review.length})</button></div>`;
  host.innerHTML = html;
}
export async function confirmCart() {
  const need = review.filter((r) => !ING[r.name] && !r.expTouched && !r.untracked).map((r) => r.name);
  if (need.length && hasKey()) {
    aiBusy("✨ กำลังประเมินอายุ...");
    try { await aiEstimateShelf(need); } catch (e) {} finally { aiDone(); }
    const learned = getLearned();
    review.forEach((r) => { if (!ING[r.name] && !r.expTouched) { const L = learned[r.name]; if (L) { if (L.cat) r.category = L.cat; r.expISO = estimateISO(r.name, r.storage, r.category); } } });
  }
  const ids = new Set(review.map((r) => r.srcId));
  review.forEach((r) => {
    const exp = r.untracked ? null : (r.expISO || null);
    const src = r.untracked ? null : (r.expTouched ? "user" : "estimated");
    DB.inventory.push({ id: uid(), name: r.name, category: r.category, storage: r.storage,
      addedISO: iso(today()), expiryISO: exp, expirySource: src,
      measureType: r.measureType, amount: r.measureType === "count" ? { count: Number(r.qty) || 1 } : { level: r.level || "full" } });
  });
  DB.shopping = DB.shopping.filter((s) => !ids.has(s.id)); // เอาออกจากลิสต์
  const n = ids.size; review = []; save(); toast(`เข้าคลัง ${n} อย่าง ✓`); go("inv");
}
