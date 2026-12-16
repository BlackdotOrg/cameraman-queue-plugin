// Builds plugin.js (the file Buzz loads) from src/ and vendor/. Run: node build.mjs
import { readFileSync, writeFileSync } from "node:fs";
const r = f => readFileSync(new URL(f, import.meta.url), "utf8");
const fonts = JSON.parse(r("vendor/fonts.json"));
const lib = (name, file) => `  (function () { var exports, module, define;\n${r(file)}\n  }).call(globalThis);`;
const out = `// Freelance Cameraman Queue: Buzz plugin, API v1. Built by build.mjs from src/ — edit src/, then run: node build.mjs
// DATA: every record is one Buzz artifact (kind 45010) in a private channel. Type = "camq.<collection>";
// content = {"v":1,"id":"<record id>","data":{...}}. Who can see or edit is decided by the channels:
// members read, members who may post edit, guests read only, everyone else sees nothing.

export const inject = ["react", "pages", "relay"];
export { createStore, artifactId, COLLECTIONS_ALL, KIND, TYPE_PREFIX, CHANNEL_ID, PRIVATE_CHANNEL_ID, EDITORS };

${r("src/config.js")}
const KIND = 45010;
const TYPE_PREFIX = "camq.";
const COLLECTIONS_ALL = ["shoots", "people", "archive", "crew", "tpl", "tplpart", "idc", "idcpart", "wht", "whtpart"];
const MAX_CONTENT_BYTES = 256 * 1024; // relay limit for one artifact
const PAGE_SIZE = 100;
const WRITE_TIMEOUT_MS = 30000;
const MAX_WRITE_TRIES = 5;

${r("src/store.js")}

${r("src/css.js")}

/* Fonts: Mitr (Google Fonts, SIL OFL 1.1) and IBM Plex Sans Thai (Copyright IBM Corp., SIL OFL 1.1),
 * [family, weight, characters, woff2 in base64]. Loaded from memory: Buzz pages can't fetch fonts. */
const FONTS = ${JSON.stringify(fonts)};

/* Libraries for Word -> PDF, run only when a receipt is printed:
 * JSZip 3.10.1 (MIT), docx-preview 0.3.7 (Apache-2.0), html2canvas 1.4.1 (MIT). */
let VENDOR = null;
function loadVendor() {
  if (VENDOR) return VENDOR;
${lib("jszip", "vendor/jszip.min.js")}
${lib("docx", "vendor/docx-preview.min.js")}
${lib("html2canvas", "vendor/html2canvas.min.js")}
  VENDOR = { docx: globalThis.docx, html2canvas: globalThis.html2canvas };
  if (!VENDOR.docx || !VENDOR.html2canvas) throw new Error("โหลดตัวสร้าง PDF ไม่ได้");
  return VENDOR;
}

${r("src/app.js")}
`;
writeFileSync(new URL("plugin.js", import.meta.url), out);
console.log("plugin.js", (out.length / 1024).toFixed(0) + " KB");
