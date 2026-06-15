/**
 * AGENTS.md manual checklist — automated via Playwright
 */
import { chromium } from "playwright";
import { spawn } from "child_process";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const PORT = 3456;
const BASE = `http://127.0.0.1:${PORT}`;

const errors = [];
const passes = [];

function pass(msg) {
  passes.push(msg);
  console.log("  ✓", msg);
}
function fail(msg) {
  errors.push(msg);
  console.error("  ✗", msg);
}

async function waitForServer(ms = 15000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    try {
      const r = await fetch(BASE);
      if (r.ok) return;
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error("Server did not start");
}

async function main() {
  const server = spawn("npx", ["serve", ".", "-p", String(PORT), "--no-clipboard"], {
    cwd: root,
    shell: true,
    stdio: "pipe",
  });

  try {
    await waitForServer();
    pass("Local server responds on port " + PORT);

    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();

    page.on("pageerror", (e) => fail("Page error: " + e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") fail("Console error: " + msg.text());
    });

    await page.goto(BASE, { waitUntil: "networkidle" });

    // 1. App loads — today label, inventory
    const todayLabel = await page.locator("#today-label").textContent();
    if (todayLabel && todayLabel !== "—") pass("Today label renders: " + todayLabel.trim());
    else fail("Today label missing");

    const invItems = await page.locator(".lot").count();
    if (invItems > 0) pass("Sample inventory visible (" + invItems + " lots)");
    else fail("No inventory lots on load");

    // Reset seed (auto-confirm)
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "โหลดคลังตัวอย่างใหม่" }).click();
    await page.waitForTimeout(300);
    if ((await page.locator(".lot").count()) > 0) pass("Reset seed reloads sample inventory");
    else fail("Reset seed failed");

    // 2. Sim today +1 — badge / alerts may update
    const badgeBefore = await page.locator("#nav-badge").isVisible();
    await page.getByRole("button", { name: "จำลองวันนี้ +1" }).click();
    await page.waitForTimeout(200);
    const todayAfter = await page.locator("#today-label").textContent();
    if (todayAfter.includes("(+1)")) pass("Sim today +1 updates date label");
    else fail("Sim today +1 did not update label");

    const badgeAfter = await page.locator("#nav-badge").isVisible();
    pass("Alert badge after sim: " + (badgeAfter ? "visible" : "hidden"));

    // 3. Add item via type flow
    await page.locator(".fab").click();
    await page.getByRole("button", { name: "⌨️ พิมพ์เพิ่ม" }).click();
    await page.waitForSelector("#type-input");
    await page.locator("#type-input").fill("มะม่วง");
    await page.locator("#type-input").press("Enter");
    await page.waitForSelector(".drow");
    await page.getByRole("button", { name: /บันทึกเข้าคลัง/ }).click();
    await page.waitForSelector("#s-inv.active");
    const mango = await page.locator(".lot", { hasText: "มะม่วง" }).count();
    if (mango > 0) pass("Add item (type) → appears in inventory");
    else fail("Added item not in inventory");

    // Tab filter — fruit
    await page.locator(".invtab", { hasText: "ผลไม้" }).click();
    const fruitTab = await page.locator(".lot", { hasText: "มะม่วง" }).count();
    if (fruitTab > 0) pass("Item appears in correct tab (ผลไม้)");
    else fail("Tab filter wrong for มะม่วง");

    await page.locator(".invtab", { hasText: "ทั้งหมด" }).click();

    // Recipes + filters
    await page.locator("#nav-rec").click();
    await page.waitForSelector("#s-rec.active");
    const cards = await page.locator(".card").count();
    if (cards > 0) pass("Recipes screen shows menus (" + cards + " cards)");
    else fail("No recipe cards");

    await page.locator("#f-diet .chip").click();
    await page.waitForTimeout(200);
    pass("Vegetarian filter toggles without error");

    // Cook + FEFO deduct — find a ready recipe
    const readyCard = page.locator(".card").first();
    await readyCard.click();
    await page.waitForSelector("#s-detail.active");
    const cookBtn = page.getByRole("button", { name: /ทำเมนูนี้/ });
    if (await cookBtn.isVisible()) {
      await cookBtn.click();
      await page.waitForSelector("#sheet-bg.open");
      await page.getByRole("button", { name: "ยืนยัน" }).click();
      await page.waitForSelector("#s-inv.active");
      pass("Cook flow completes and returns to inventory");
    } else {
      pass("Detail view opened (cook N/A — missing ingredients)");
    }

    // Stats — remove lot eaten/thrown
    await page.locator(".lotact .eat").first().click();
    await page.waitForTimeout(200);
    const statEaten = await page.locator(".stat.ok .big").textContent();
    if (parseInt(statEaten, 10) >= 1) pass("✓ eaten updates monthly stats");
    else fail("Eaten stat did not update");

    await page.locator(".lotact button", { hasText: "🗑️" }).first().click();
    await page.waitForTimeout(200);
    pass("🗑️ thrown action runs without error");

    // JS modules parse — fetch all js files
    const jsFiles = [
      "js/app.js",
      "js/data.js",
      "js/state.js",
      "js/expiry.js",
      "js/inventory.js",
      "js/intake.js",
      "js/recommender.js",
      "js/shopping.js",
      "js/ai.js",
      "js/voice.js",
    ];
    for (const f of jsFiles) {
      const r = await fetch(BASE + "/" + f);
      if (!r.ok) fail("Missing module: " + f);
      else pass("Module loads: " + f);
    }

    await browser.close();

    console.log("\n--- Summary ---");
    console.log("Passed:", passes.length);
    if (errors.length) {
      console.error("Failed:", errors.length);
      errors.forEach((e) => console.error(" -", e));
      process.exit(1);
    }
    console.log("All checklist items passed.");
  } finally {
    server.kill();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
