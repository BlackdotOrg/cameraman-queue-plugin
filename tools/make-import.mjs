// Makes one import file for the plugin's "นำเข้าข้อมูล" button from:
//   - the history seed text of the original artifact (lines "2566-01-05|Per เทป …|บาส,ฟัน|remark"), and/or
//   - the original artifact's database export (JSON: {collections:{shoots:[{id,data}],…}}).
// The export wins over the seed for the same shoot id. Files are re-split so every record fits the relay.
// Usage: node tools/make-import.mjs --out import.json [--seed seed.txt] [--db export.json]
import { readFileSync, writeFileSync } from "node:fs";
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const out = arg("--out"); if (!out) { console.error("--out is required"); process.exit(2); }
const PART = 180000, CUT = "2026-12-10";
const DEFCAM = ["บาส", "ฟัน", "แบงค์", "ป่าน", "โบ๊ท", "นัท", "แบงค์นอก"];
const cols = {};
const put = (c, id, d) => { (cols[c] ??= {})[id] = d; };

if (arg("--seed")) { // the same parsing the artifact did on its built-in history
  let k = 0;
  for (const l of readFileSync(arg("--seed"), "utf8").split("\n")) {
    const s = l.trim(); if (!s || s[0] == "#") continue;
    const p = s.split("|"), m = p[0].match(/^(\d{4})-(\d\d)-(\d\d)(?:\.\.(\d\d))?$/); if (!m) continue;
    const y = +m[1] - 543, d = `${y}-${m[2]}-${m[3]}`, e = m[4] ? `${y}-${m[2]}-${m[4]}` : "";
    let t = (p[1] || "").trim(), pg = "etc";
    if (/^per\b/i.test(t)) { pg = "per"; t = t.replace(/^per\.?\s*(\+\s*)?(เทป\s*)?/i, ""); }
    else if (/^(trip\s+)?(yin|ยินดี)/i.test(t)) { const tr = /^trip/i.test(t); pg = "yin"; t = t.replace(/^(trip\s+)?(yin|ยินดีที่ได้รู้จัก|ยินดี)\s*(เทป|ตอน)?\s*:?\s*/i, ""); if (tr) t = "ทริป · " + t; }
    let n = (p[3] || "").trim(), x = false; if (n.startsWith("ยกเลิก")) { x = true; n = n.slice(6).replace(/^[\s·]+/, ""); }
    const cam = [], ast = []; (p[2] || "").split(",").filter(Boolean).forEach(v => (DEFCAM.includes(v) ? cam : ast).push(v));
    put("shoots", "s" + (k++), { d, e, p: pg, t: t || p[1] || "", j: "", cam, ast, r: n, x, ok: !x && d < CUT });
  }
}

if (arg("--db")) {
  const o = JSON.parse(readFileSync(arg("--db"), "utf8")), src = o.collections || o;
  for (const c in src) {
    const v = src[c];
    const each = Array.isArray(v) ? v.map(x => [x.id, x.data && typeof x.data == "object" ? x.data : x]) : Object.entries(v || {});
    for (const [id, d] of each) { if (id == null || !d) continue; const { id: _i, ...data } = d; put(c, String(id), data); }
  }
  // shoots: the artifact stored changes over the built-in history; a delete is kept as del:true
  // (legacy c/n shoots are kept as they are: the page reads them the way the artifact did)
  // files: join each file's parts and split them again at a size every relay record can hold
  for (const c of ["tpl", "idc", "wht"]) {
    const parts = cols[c + "part"] || {}, fresh = {};
    for (const key in cols[c] || {}) {
      const m = cols[c][key]; let b64 = "";
      for (let i = 0; i < m.parts; i++) { const p = parts[`${key}-${m.ver}-${i}`]; if (!p) { console.error(`missing part ${i} of ${c}/${key}: skipped`); b64 = null; break; } b64 += p.d; }
      if (b64 === null) { delete cols[c][key]; continue; }
      if (Array.from({ length: m.parts }, (_, i) => parts[`${key}-${m.ver}-${i}`].d.length).every(n => n <= 240000)) { for (let i = 0; i < m.parts; i++) fresh[`${key}-${m.ver}-${i}`] = parts[`${key}-${m.ver}-${i}`]; continue; } // fits: ids unchanged
      const n = Math.max(1, Math.ceil(b64.length / PART));
      for (let i = 0; i < n; i++) fresh[`${key}-${m.ver}-${i}`] = { d: b64.slice(i * PART, (i + 1) * PART) };
      m.parts = n;
    }
    if (cols[c]) cols[c + "part"] = fresh;
  }
}
writeFileSync(out, JSON.stringify({ madeAt: new Date().toISOString(), collections: cols }));
console.log(Object.entries(cols).map(([c, v]) => `${c}: ${Object.keys(v).length}`).join(", "));
