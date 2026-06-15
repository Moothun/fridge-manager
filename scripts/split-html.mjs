import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "fridge-manager.html"), "utf8");

const cssMatch = html.match(/<style>([\s\S]*?)<\/style>/);
const css = cssMatch[1].trim();

const bodyStart = html.indexOf("<body>");
const scriptStart = html.indexOf("<script>", bodyStart);
const bodyHtml = html.slice(bodyStart, scriptStart).trim();

const jsMatch = html.match(/<script>([\s\S]*?)<\/script>/);
const js = jsMatch[1];

const markers = [
  ["DATA", /\/\* =+ DATA =+ \*\//],
  ["DERIVED", /\/\* =+ derived tags =+ \*\//],
  ["STATE", /\/\* =+ STATE =+ \*\//],
  ["EXPIRY", /\/\* =+ expiry \/ urgency =+ \*\//],
  ["AVAIL", /\/\* =+ availability \/ near-expiry =+ \*\//],
  ["NAV", /\/\* =+ NAV =+ \*\//],
  ["TODAY", /\/\* =+ TODAY control =+ \*\//],
  ["INVENTORY", /\/\* =+ INVENTORY =+ \*\//],
  ["ADD", /\/\* =+ ADD \/ INTAKE =+ \*\//],
  ["RECIPES", /\/\* =+ RECIPES =+ \*\//],
  ["DETAIL", /\/\* =+ DETAIL =+ \*\//],
  ["COOK", /\/\* =+ COOK \+ DEDUCT \(FEFO\) =+ \*\//],
  ["INIT", /\/\* =+ INIT =+ \*\//],
];

const indices = markers
  .map(([name, re]) => {
    const m = js.match(re);
    return { name, idx: m ? m.index : -1 };
  })
  .filter((x) => x.idx >= 0)
  .sort((a, b) => a.idx - b.idx);

const sections = {};
for (let i = 0; i < indices.length; i++) {
  const start = indices[i].idx;
  const end = i + 1 < indices.length ? indices[i + 1].idx : js.length;
  sections[indices[i].name] = js.slice(start, end).trim();
}

fs.mkdirSync(path.join(root, "js"), { recursive: true });
fs.writeFileSync(path.join(root, "styles.css"), css);

for (const [k, v] of Object.entries(sections)) {
  fs.writeFileSync(path.join(root, "scripts", `section-${k}.txt`), v);
}

console.log("Sections:", Object.keys(sections).join(", "));
