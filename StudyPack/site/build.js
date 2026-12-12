// Builds StudyPack/site/index.html: src/app.html + content.json embedded as a JS constant.
// Run: node StudyPack/site/build.js
const fs = require("fs");
const path = require("path");

const SITE_URL = process.env.SITE_URL || "https://terminology-med-revision.vercel.app"; // live Vercel URL (CLAUDE.md)
const here = __dirname;
const content = JSON.parse(fs.readFileSync(path.join(here, "..", "content", "content.json"), "utf8"));
const tpl = fs.readFileSync(path.join(here, "src", "app.html"), "utf8");

// "</" must not appear inside an inline <script>; U+2028/2029 are escaped for old JS engines
const json = JSON.stringify(content)
  .split("</").join("<\\/")
  .split(" ").join("\\u2028")
  .split(" ").join("\\u2029");
if (!tpl.includes("/*__CONTENT__*/null") || !tpl.includes("/*__SITE_URL__*/") || !tpl.includes("/*__LEC_RANGE__*/")) throw new Error("placeholders missing in src/app.html");
// "L1–L12": title, description and header follow meta.lectures, so a new lecture updates them
const ns = content.meta.lectures.map(l => l.n), LEC_RANGE = `L${Math.min(...ns)}–L${Math.max(...ns)}`;
const out = tpl.replace("/*__CONTENT__*/null", () => json).replace("/*__SITE_URL__*/", () => SITE_URL).split("/*__LEC_RANGE__*/").join(LEC_RANGE);
// fail the build on a JS syntax error instead of shipping a blank page
for (const m of out.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(m[1]);
fs.writeFileSync(path.join(here, "index.html"), out);
// the "Download PDF" button (PDF_HREF in src/app.html) links next to index.html; Vercel serves this folder only
const PDF_HREF = /const PDF_HREF = "\.\/([^"]+)"/.exec(tpl)[1];
const PDF_SRC = path.join(here, "..", "pdf", "MedTerm-Study-Pack.pdf");
fs.copyFileSync(PDF_SRC, path.join(here, PDF_HREF));
// identical copy at the pre-L6 name, so links students already saved keep working
fs.copyFileSync(PDF_SRC, path.join(here, "MedTerm_L1-L5_StudyPack.pdf"));
console.log(`index.html written: ${(out.length / 1024).toFixed(0)} KB, ${content.questions.length} questions`);
