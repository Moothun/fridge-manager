import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const scripts = path.join(__dirname);

function readSection(name) {
  return fs.readFileSync(path.join(scripts, `section-${name}.txt`), "utf8");
}

function stripHeader(code, header) {
  return code.replace(new RegExp(`^\\/\\* =+ ${header} =+ \\*\\/\\s*`), "");
}

// --- data.js ---
const dataBody = [
  stripHeader(readSection("DATA"), "DATA"),
  stripHeader(readSection("DERIVED"), "derived tags"),
]
  .join("\n\n")
  .replace(/^const (STAPLES|ING|MEAT_SET|ALLERGEN_LABEL|PRICE|ALIAS|RECIPES) /gm, "export const $1 ")
  .replace(/^function (priceOf|canon|recipeAllergens|recipeVegetarian)/gm, "export function $1");

fs.writeFileSync(
  path.join(root, "js", "data.js"),
  `${dataBody}\n`
);

// --- state.js ---
let stateBody = stripHeader(readSection("STATE"), "STATE")
  .replace(/^const LSKEY/, "export const LSKEY")
  .replace(/^let DB/, "export let DB")
  .replace(/^function (load|save|uid|todayBase|today|iso|addDays|parseISO|seed)/gm, "export function $1");

const todayBody = stripHeader(readSection("TODAY"), "TODAY control")
  .replace(/^function (renderToday|simToday|resetToday)/gm, "export function $1");

stateBody = `import { ING } from "./data.js";
import { renderAll, go } from "./app.js";

${stateBody}

${todayBody}
`;

fs.writeFileSync(path.join(root, "js", "state.js"), stateBody);

// --- expiry.js ---
let expiryBody = stripHeader(readSection("EXPIRY"), "expiry / urgency")
  .replace(/^function (shelfDays|estimateExpiry|daysLeft|urgency|badgeFor|amountLabel)/gm, "export function $1")
  .replace(/^const (URG_RANK|STORE_ICON|STORE_LABEL)/gm, "export const $1");

expiryBody = `import { ING } from "./data.js";
import { DB, today, addDays, iso, parseISO } from "./state.js";

${expiryBody}
`;

fs.writeFileSync(path.join(root, "js", "expiry.js"), expiryBody);

// --- inventory.js ---
let availBody = stripHeader(readSection("AVAIL"), "availability / near-expiry")
  .replace(/^function (availableNames|nearExpiryNames|lotsOf)/gm, "export function $1");

let invBody = stripHeader(readSection("INVENTORY"), "INVENTORY")
  .replace(/^function (groupOf|setTab|renderInventory|logEvent|removeLot|monthlyStats|statsCard)/gm, "export function $1")
  .replace(/^const TABS/, "export const TABS")
  .replace(/^let invTab/, "let invTab");

invBody = `import { STAPLES, ING, priceOf } from "./data.js";
import { DB, save, today, iso, parseISO } from "./state.js";
import {
  urgency, daysLeft, URG_RANK, badgeFor, STORE_ICON, STORE_LABEL, amountLabel,
} from "./expiry.js";

${availBody}

${invBody}
`;

fs.writeFileSync(path.join(root, "js", "inventory.js"), invBody);

// --- intake.js ---
let intakeBody = stripHeader(readSection("ADD"), "ADD / INTAKE")
  .replace(/^const BASKETS/, "export const BASKETS")
  .replace(/^function (toggleAddMenu|closeAddMenu|startPhoto|startType|openCamera|onCapture|renderAdd|typeAdd|pickBasket|defaultStore|renderConfirm|draftEdit|draftRemove|draftAdd|commitDraft)/gm, "export function $1")
  .replace(/^let (draft|draftPhoto|addMode)/gm, "let $1");

intakeBody = `import { BASKETS as _B, ING, canon } from "./data.js";
import { DB, save, uid, today, iso } from "./state.js";
import { estimateExpiry, STORE_ICON, STORE_LABEL } from "./expiry.js";
import { go } from "./app.js";

${intakeBody.replace(/^export const BASKETS/, "const BASKETS").replace(/^const BASKETS/, "const BASKETS")}

export { BASKETS };
`;

// Fix duplicate - intake already has BASKETS in body
intakeBody = `import { ING, canon } from "./data.js";
import { DB, save, uid, today, iso } from "./state.js";
import { estimateExpiry, STORE_ICON, STORE_LABEL } from "./expiry.js";
import { go } from "./app.js";

${stripHeader(readSection("ADD"), "ADD / INTAKE")
  .replace(/^function (toggleAddMenu|closeAddMenu|startPhoto|startType|openCamera|onCapture|renderAdd|typeAdd|pickBasket|defaultStore|renderConfirm|draftEdit|draftRemove|draftAdd|commitDraft)/gm, "export function $1")
  .replace(/^let (draft|draftPhoto|addMode)/gm, "let $1")
  .replace(/^const BASKETS/, "export const BASKETS")}
`;

fs.writeFileSync(path.join(root, "js", "intake.js"), intakeBody);

// --- recommender.js ---
let recipesBody = stripHeader(readSection("RECIPES"), "RECIPES")
  .replace(/^const (ALL_ALG|ALL_EQ)/gm, "const $1")
  .replace(/^function (renderFilters|toggleVeg|toggleAlg|toggleEq|passFilters|analyze|renderRecipes|card)/gm, "export function $1");

let detailBody = stripHeader(readSection("DETAIL"), "DETAIL")
  .replace(/^function openDetail/, "export function openDetail");

let cookBody = stripHeader(readSection("COOK"), "COOK \\+ DEDUCT \\(FEFO\\)")
  .replace(/^function (openCook|cookSet|cookSeg|confirmCook|closeSheet)/gm, "export function $1")
  .replace(/^let cookCtx/, "let cookCtx");

const recommenderBody = `import {
  STAPLES, ING, ALLERGEN_LABEL, RECIPES, recipeVegetarian, recipeAllergens,
} from "./data.js";
import { DB, save } from "./state.js";
import { renderToday } from "./state.js";
import { availableNames, nearExpiryNames, lotsOf, logEvent } from "./inventory.js";
import { go } from "./app.js";

${recipesBody}

${detailBody}

${cookBody}
`;

// Fix ALLERGEN_LABEL - it's in data.js, RECIPES too. ALL_ALG ALL_EQ stay local in recipes section.

fs.writeFileSync(path.join(root, "js", "recommender.js"), recommenderBody);

// --- placeholders ---
fs.writeFileSync(
  path.join(root, "js", "shopping.js"),
  `/** Shopping list module — implemented in M2 */\nexport {};\n`
);
fs.writeFileSync(
  path.join(root, "js", "ai.js"),
  `/** AI wrapper (Vision/LLM + API key + fallback) — implemented in M1/M3/M4 */\nexport {};\n`
);
fs.writeFileSync(
  path.join(root, "js", "voice.js"),
  `/** Voice assistant (STT/TTS) — implemented in M4 */\nexport {};\n`
);

// --- app.js ---
const appJs = `import {
  renderToday, simToday, resetToday, resetSeed,
} from "./state.js";
import {
  renderInventory, removeLot, setTab,
} from "./inventory.js";
import {
  closeAddMenu, startPhoto, startType, onCapture, toggleAddMenu,
  typeAdd, pickBasket, draftEdit, draftRemove, draftAdd, commitDraft,
} from "./intake.js";
import {
  renderRecipes, toggleVeg, toggleAlg, toggleEq,
  openDetail, openCook, cookSet, cookSeg, confirmCook, closeSheet,
} from "./recommender.js";

export function go(name) {
  closeAddMenu();
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  document.getElementById("s-" + name).classList.add("active");
  ["inv", "rec"].forEach((n) => {
    const b = document.getElementById("nav-" + n);
    if (b) b.classList.toggle("on", n === name);
  });
  if (name === "inv") renderInventory();
  if (name === "add") import("./intake.js").then((m) => m.renderAdd());
  if (name === "rec") renderRecipes();
  window.scrollTo({ top: 0 });
}

export function renderAll() {
  renderToday();
  renderInventory();
}

function bindGlobals() {
  Object.assign(window, {
    go,
    simToday,
    resetToday,
    resetSeed,
    onCapture,
    startPhoto,
    startType,
    toggleAddMenu,
    removeLot,
    setTab,
    typeAdd,
    pickBasket,
    draftEdit,
    draftRemove,
    draftAdd,
    commitDraft,
    toggleVeg,
    toggleAlg,
    toggleEq,
    openDetail,
    openCook,
    cookSet,
    cookSeg,
    confirmCook,
    closeSheet,
  });
}

function init() {
  bindGlobals();
  document.getElementById("sheet-bg").addEventListener("click", (e) => {
    if (e.target.id === "sheet-bg") closeSheet();
  });
  renderAll();
  go("inv");
}

init();
`;

// Fix go('add') - original calls renderAdd directly, not dynamic import. Use static import.
const appJsFixed = appJs
  .replace(
    `  if (name === "add") import("./intake.js").then((m) => m.renderAdd());`,
    `  if (name === "add") renderAdd();`
  )
  .replace(
    `import {
  closeAddMenu, startPhoto, startType, onCapture, toggleAddMenu,
  typeAdd, pickBasket, draftEdit, draftRemove, draftAdd, commitDraft,
} from "./intake.js";`,
    `import {
  closeAddMenu, startPhoto, startType, onCapture, toggleAddMenu, renderAdd,
  typeAdd, pickBasket, draftEdit, draftRemove, draftAdd, commitDraft,
} from "./intake.js";`
  );

fs.writeFileSync(path.join(root, "js", "app.js"), appJsFixed);

// --- index.html ---
const html = fs.readFileSync(path.join(root, "fridge-manager.html"), "utf8");
const headMatch = html.match(/<head>[\s\S]*?<\/head>/);
let head = headMatch[0]
  .replace(/<style>[\s\S]*?<\/style>/, '<link rel="stylesheet" href="styles.css">');

const bodyStart = html.indexOf("<body>");
const scriptStart = html.indexOf("<script>", bodyStart);
const bodyHtml = html.slice(bodyStart, scriptStart).trim();

const indexHtml = `<!DOCTYPE html>
<html lang="th">
${head}
${bodyHtml}
<script type="module" src="js/app.js"></script>
</body>
</html>
`;

fs.writeFileSync(path.join(root, "index.html"), indexHtml);

console.log("Built: index.html, styles.css, js/*.js");
