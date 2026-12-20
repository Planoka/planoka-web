import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const FR_PATH = path.join(ROOT, "messages/fr.json");
const EN_PATH = path.join(ROOT, "messages/en.json");

function flattenKeys(obj, prefix = "") {
  const keys = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...flattenKeys(v, full));
    } else {
      keys.push(full);
    }
  }
  return keys;
}

const fr = JSON.parse(fs.readFileSync(FR_PATH, "utf8"));
const en = JSON.parse(fs.readFileSync(EN_PATH, "utf8"));

const frKeys = new Set(flattenKeys(fr));
const enKeys = new Set(flattenKeys(en));

const missingInEn = [...frKeys].filter((k) => !enKeys.has(k));
const missingInFr = [...enKeys].filter((k) => !frKeys.has(k));

let hasError = false;

if (missingInEn.length > 0) {
  console.error("Keys missing in messages/en.json:", missingInEn);
  hasError = true;
}

if (missingInFr.length > 0) {
  console.error("Keys missing in messages/fr.json:", missingInFr);
  hasError = true;
}

// Check for direct toast.* calls outside lib/notify.ts and components/ui/sonner.tsx
const TARGET_DIRS = ["app", "components", "hooks", "lib"];
const HARDCODED_TOAST_REGEX = /\btoast\.(success|error|info|warning|loading|promise)\(/g;

function walk(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walk(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

for (const dir of TARGET_DIRS) {
  const fullDir = path.join(ROOT, dir);
  if (!fs.existsSync(fullDir)) continue;
  for (const file of walk(fullDir)) {
    const rel = path.relative(ROOT, file).replace(/\\/g, "/");
    if (rel === "lib/notify.ts" || rel === "components/ui/sonner.tsx") continue;
    const content = fs.readFileSync(file, "utf8");
    const matches = content.match(HARDCODED_TOAST_REGEX);
    if (matches) {
      console.error(`Direct toast call found in ${rel}: ${matches.join(", ")}`);
      hasError = true;
    }
  }
}

if (hasError) {
  process.exit(1);
}

console.log(`i18n check passed: ${frKeys.size} keys match between fr.json and en.json, and 0 direct toast calls.`);
