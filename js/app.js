import {
  renderToday, simToday, resetToday, resetSeed, startDemo, clearAll, exportJSON, importJSON,
} from "./state.js";
import {
  renderInventory, removeLot, setTab, setSearch, renderStats, setChartRange,
  openLotEdit, saveLotEdit, lotAction, lotExpChange, closeLotSheetBtn,
} from "./inventory.js";
import {
  renderAdd, startAdd, addName, rowRemove, rowSet, rowExp, commitAll,
  startOcr, ocrCapture, formVoice,
} from "./intake.js";
import {
  renderRecipes, toggleVeg, toggleAlg, toggleEq,
  openDetail, openCook, cookSet, cookSeg, cookCnt, confirmCook, closeSheet, generateRecipes,
} from "./recommender.js";
import {
  renderShopping, addManual, addToShopping, addMissingToShopping,
  toggleCart, incQty, removeShop, updateShopBadge,
  openCartReview, reviewSet, reviewExp, confirmCart,
} from "./shopping.js";
import { startVoice } from "./voice.js";
import { getKey, setKey, hasKey } from "./ai.js";

export function aiSettings() {
  const has = hasKey();
  document.getElementById("sheet").innerHTML = `
    <div class="le-head"><div class="le-title"><i class="ti ti-settings"></i> <span>ตั้งค่า</span></div>
      <button class="le-x" onclick="closeSettings()" aria-label="ปิด"><i class="ti ti-x"></i></button></div>
    <div class="set-sec">
      <div class="set-lbl"><i class="ti ti-sparkles"></i> AI API key</div>
      <div class="sub" style="margin-bottom:8px">${has ? "ใส่ key แล้ว — เปิดใช้สแกนฉลาก / AI เมนู / พูดเพิ่ม" : "ยังไม่ใส่ key — แอปใช้ได้ครบโดยไม่ต้องมี key (AI เป็นตัวเสริม)"}</div>
      <button class="btn btn-ghost btn-block" onclick="settingsKey()">${has ? "เปลี่ยน / ลบ key" : "ใส่ Gemini key"}</button>
    </div>
    <div class="set-sec">
      <div class="set-lbl"><i class="ti ti-database"></i> ข้อมูลของฉัน</div>
      <div class="sub" style="margin-bottom:8px">ข้อมูลเก็บในเครื่องนี้เท่านั้น — สำรองไฟล์ไว้กันหายตอนล้าง cache/เปลี่ยนเครื่อง</div>
      <div style="display:flex;gap:8px">
        <button class="btn btn-ghost" style="flex:1" onclick="importData()"><i class="ti ti-download"></i> นำเข้าไฟล์</button>
        <button class="btn btn-ghost" style="flex:1" onclick="exportData()"><i class="ti ti-upload"></i> ส่งออกไฟล์</button>
      </div>
    </div>`;
  document.getElementById("sheet-bg").classList.add("open");
}
export function closeSettings() { document.getElementById("sheet-bg").classList.remove("open"); }
export function settingsKey() {
  const k = prompt(hasKey() ? "วาง key ใหม่เพื่อเปลี่ยน หรือพิมพ์ 'ลบ' เพื่อเอาออก:" : "วาง Gemini API key (ฟรีจาก Google AI Studio):", "");
  if (k === null) return;
  const v = k.trim();
  if (v === "ลบ") { setKey(""); alert("ลบ key แล้ว — กลับไปใช้โหมด fallback"); }
  else if (v) { setKey(v); alert("บันทึก key แล้ว ✓"); }
  aiSettings();
}
export function exportData() {
  const blob = new Blob([exportJSON()], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `fridge-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
  URL.revokeObjectURL(url);
}
export function importData() { const el = document.getElementById("import-input"); if (el) el.click(); }
export function importFile(e) {
  const f = e.target.files && e.target.files[0]; e.target.value = "";
  if (!f) return;
  const rd = new FileReader();
  rd.onload = (ev) => { if (importJSON(ev.target.result)) { closeSettings(); alert("นำเข้าข้อมูลแล้ว ✓"); } else alert("ไฟล์ไม่ถูกต้อง — ต้องเป็นไฟล์สำรองจากแอปนี้"); };
  rd.readAsText(f);
}

export function go(name) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  document.getElementById("s-" + name).classList.add("active");
  ["inv", "shop", "rec", "stats"].forEach((n) => {
    const b = document.getElementById("nav-" + n);
    if (b) b.classList.toggle("on", n === name);
  });
  if (name === "inv") renderInventory();
  if (name === "add") renderAdd();
  if (name === "rec") renderRecipes();
  if (name === "shop") renderShopping();
  if (name === "stats") renderStats();
  window.scrollTo({ top: 0 });
}

export function renderAll() {
  renderToday();
  renderInventory();
  updateShopBadge();
}

export function closeOnboard() {
  localStorage.setItem("fm_onboarded", "1");
  const el = document.getElementById("onboard");
  if (el) el.style.display = "none";
}

function bindGlobals() {
  Object.assign(window, {
    go, simToday, resetToday, resetSeed, startDemo, clearAll, removeLot, setTab, setSearch, setChartRange,
    openLotEdit, saveLotEdit, lotAction, lotExpChange, closeLotSheetBtn,
    // add form (multi)
    startAdd, addName, rowRemove, rowSet, rowExp, commitAll, startOcr, ocrCapture, formVoice,
    // recipes
    toggleVeg, toggleAlg, toggleEq, openDetail, openCook, cookSet, cookSeg, cookCnt, confirmCook, closeSheet, generateRecipes,
    // shopping
    renderShopping, addManual, addToShopping, addMissingToShopping, toggleCart, incQty, removeShop, openCartReview, reviewSet, reviewExp, confirmCart,
    // voice + settings
    startVoice, aiSettings, closeSettings, settingsKey, exportData, importData, importFile, closeOnboard,
  });
}

function init() {
  bindGlobals();
  document.getElementById("sheet-bg").addEventListener("click", (e) => {
    if (e.target.id === "sheet-bg") closeSheet();
  });
  renderAll();
  go("inv");
  if (!localStorage.getItem("fm_onboarded")) {
    const el = document.getElementById("onboard");
    if (el) el.style.display = "flex";
  }
}

init();
