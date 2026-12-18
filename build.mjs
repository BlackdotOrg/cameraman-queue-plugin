// Builds plugin.js (the file Buzz loads) from src/ and vendor/. Run: node build.mjs
import { readFileSync, writeFileSync } from "node:fs";
const r = f => readFileSync(new URL(f, import.meta.url), "utf8");
const fonts = JSON.parse(r("vendor/fonts.json"));
const lib = (name, file) => `  (function () { var exports, module, define;\n${r(file)}\n  }).call(globalThis);`;
// The artifact itself: markup, styles and code, from vendor/artifact.html.
const art = r("vendor/artifact.html");
const pick = (re, what) => { const m = art.match(re); if (!m) throw new Error("artifact.html: no " + what); return m[1]; };
const artCss = pick(/<style>([\s\S]*?)<\/style>/, "style")
  .replace(/:root\b/g, ":host").replace(/html,body\{margin:0\}/g, "").replace(/body\.ro\b/g, ".app.ro").replace(/(^|[\s,}])body\{/g, "$1.app{");
const artBody = pick(/<body[^>]*>([\s\S]*?)<script>/, "body");
const artJs = [...art.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join("\n");
const out = `// Freelance Cameraman Queue: Buzz plugin, API v1. Built by build.mjs from src/ — edit src/, then run: node build.mjs
// DATA: every record is one Buzz artifact (kind 45010) in a private channel. Type = "camq.<collection>";
// content = {"v":1,"id":"<record id>","data":{...}}. Who can see or edit is decided by the channels:
// members read, members who may post edit, guests read only, everyone else sees nothing.

export const inject = ["react", "pages", "relay"];
export { createStore, artifactId, COLLECTIONS_ALL, KIND, TYPE_PREFIX, CHANNEL_ID, PRIVATE_CHANNEL_ID, EDITORS };

${r("src/config.js")}
const KIND = 45010;
const TYPE_PREFIX = "camq.";
const COLLECTIONS_ALL = ["shoots", "people", "archive", "contact", "crew", "tpl", "tplpart", "idc", "idcpart", "wht", "whtpart"];
const MAX_CONTENT_BYTES = 256 * 1024; // relay limit for one artifact
const PAGE_SIZE = 100;
const WRITE_TIMEOUT_MS = 30000;
const MAX_WRITE_TRIES = 5;

${r("src/store.js")}

/* The artifact's styles and markup (body styles moved to .app, :root to :host). */
const ART_CSS = ${JSON.stringify(artCss)};
const ART_BODY = ${JSON.stringify(artBody)};
/* The artifact's own code, unchanged. Its page globals are handed in: see mountQueue. */
function runArtifact(document, window, location, scrollTo) {
${artJs}
}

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
