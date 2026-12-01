import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SLIDES_DIR = path.join(ROOT, "src", "data", "slides");
const PUBLIC_DIR = path.join(ROOT, "public");

const MODULE_ORDER = ["intro", "ata31", "ata23", "ata34", "ata22", "cierre"];
const ALLOWED_LAYOUTS = new Set([
  "cover",
  "bio",
  "best-practices",
  "section-cover",
  "split-image",
  "two-column",
  "grid-cards",
  "bite-procedure",
  "wiring-diagram",
]);

let errors = 0;
let totalHours = 0;
let totalSlides = 0;

for (const modId of MODULE_ORDER) {
  const filePath = path.join(SLIDES_DIR, `${modId}.json`);
  if (!fs.existsSync(filePath)) {
    console.error(`[ERROR] Missing module JSON: ${filePath}`);
    errors++;
    continue;
  }
  let data;
  try {
    data = JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (err) {
    console.error(`[ERROR] Invalid JSON in ${filePath}: ${err.message}`);
    errors++;
    continue;
  }
  if (data.moduleId !== modId) {
    console.error(`[ERROR] ${filePath}: moduleId "${data.moduleId}" !== "${modId}"`);
    errors++;
  }
  if (typeof data.hours !== "number" || data.hours <= 0) {
    console.error(`[ERROR] ${filePath}: invalid hours (${data.hours})`);
    errors++;
  } else {
    totalHours += data.hours;
  }
  if (!Array.isArray(data.slides) || data.slides.length === 0) {
    console.error(`[ERROR] ${filePath}: slides must be a non-empty array`);
    errors++;
    continue;
  }

  for (const slide of data.slides) {
    totalSlides++;
    if (!slide.id || !slide.title) {
      console.error(`[ERROR] ${modId}: slide missing id or title`);
      errors++;
    }
    if (!ALLOWED_LAYOUTS.has(slide.layout)) {
      console.error(`[ERROR] ${modId}/${slide.id}: unknown layout "${slide.layout}"`);
      errors++;
    }
    for (const imgField of ["image", "secondaryImage"]) {
      const img = slide[imgField];
      if (img && img.src) {
        const cleanRel = img.src.replace(/^\/+/, "");
        const diskPath = path.join(PUBLIC_DIR, cleanRel);
        if (!fs.existsSync(diskPath)) {
          console.error(`[ERROR] ${modId}/${slide.id}: missing image on disk -> ${diskPath}`);
          errors++;
        }
      }
    }
  }
  console.log(`[OK] ${modId}: ${data.slides.length} slides, ${data.hours}h`);
}

if (totalHours !== 40) {
  console.error(`[ERROR] Total course hours = ${totalHours}h (expected exactly 40h)`);
  errors++;
}

console.log(`Summary: ${totalSlides} total slides, ${totalHours} total hours, ${errors} errors.`);
process.exit(errors > 0 ? 1 : 0);
