// Loads an import file straight into the channels over the relay's HTTP API, signed by a key
// listed in EDITORS. Same grouping as the page's import: past shoots packed per year.
// Usage: NODE_USE_ENV_PROXY=1 node tools/load-direct.mjs <relay> <keyfile> <import.json> [--dry-run]
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { createStore, CHANNEL_ID, PRIVATE_CHANNEL_ID, EDITORS } from "../plugin.js";
const req = createRequire(process.env.NOBLE_FROM || "/mnt/project-files/buzz-log/tool/x.js");
const { schnorr } = req("@noble/curves/secp256k1"), { sha256 } = req("@noble/hashes/sha256"), { bytesToHex, hexToBytes, utf8ToBytes } = req("@noble/hashes/utils");
const [relay, keyfile, file] = process.argv.slice(2), dry = process.argv.includes("--dry-run");
const secret = hexToBytes(readFileSync(keyfile, "utf8").trim()), pubkey = bytesToHex(schnorr.getPublicKey(secret));
if (!EDITORS.includes(pubkey)) throw new Error("this key is not in EDITORS: its records would be ignored");
const signEv = t => { const e = { pubkey, created_at: t.created_at || Math.floor(Date.now() / 1000), kind: t.kind, tags: t.tags, content: t.content || "" }; e.id = bytesToHex(sha256(utf8ToBytes(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content])))); e.sig = bytesToHex(schnorr.sign(e.id, secret)); return e; };
async function call(method, path, json) {
  const url = relay + path, body = json === undefined ? undefined : utf8ToBytes(JSON.stringify(json));
  const tags = [["u", url], ["method", method], ["nonce", randomUUID()]]; if (body) tags.push(["payload", bytesToHex(sha256(body))]);
  const r = await fetch(url, { method, body, headers: { "Content-Type": "application/json", "User-Agent": "camq-load/1", Authorization: `Nostr ${Buffer.from(JSON.stringify(signEv({ kind: 27235, tags }))).toString("base64")}` } });
  const t = await r.text(); if (!r.ok) throw new Error(`${method} ${path} -> ${r.status}: ${t.slice(0, 300)}`); return t ? JSON.parse(t) : null;
}
let sent = 0;
function relayFor(channelId, name) {
  const channel = { id: channelId, name, channelType: "stream", viewerMembership: { joined: true, role: "member" } };
  let all;
  const q = async f => { const r = await call("POST", "/query", [f]); return Array.isArray(r) ? r : (r && r.events) || []; };
  const read = async ([{ consistency, limit, offset, ...f }]) => {
    if (f.artifact !== "current") return q({ ...f, limit });
    if (!offset) all = await q(f);
    return all.slice(offset, offset + limit);
  };
  const session = { artifactSync: false, artifacts: {}, snapshotRead: read, viewer: pubkey,
    channels: { list: () => ({ status: "ready", channels: [channel] }), subscribeList: () => () => {}, ensureList() {} },
    configArtifactWriter: { sign: async t => signEv(t), async publish(e) { if (dry) { sent++; return; } const r = await call("POST", "/events", e); if (r && r.accepted === false) throw new Error(String(r.message || "refused")); sent++; } } };
  const snap = { status: "ready", session, origin: "camq-load" };
  return { snapshot: () => snap, subscribe: () => () => {} };
}
const open = async (id, name, cols) => { let ok; const p = new Promise((y, n) => { ok = { y, n }; }); const s = createStore(relayFor(id, name), () => { if (s.state.loaded) ok.y(); else if (s.state.phase === "error" || s.state.phase === "restricted") ok.n(new Error(name + ": " + s.state.phase + " " + s.state.error)); }, { channelId: id, collections: cols, editors: EDITORS }); s.start(); await p; return s; };
const MAIN = ["shoots", "people", "archive"], SEC = ["crew", "tpl", "tplpart", "idc", "idcpart", "wht", "whtpart"], CUT = "2026-12-10";
const main = await open(CHANNEL_ID, "Cameraman Queue", MAIN), sec = await open(PRIVATE_CHANNEL_ID, "Cameraman Queue · Private", SEC);
const src = JSON.parse(readFileSync(file, "utf8")), C = src.collections || src, merged = {};
for (const col of [...MAIN, ...SEC]) { const v = C[col]; if (!v) continue; const m = merged[col] = {}; if (Array.isArray(v)) v.forEach(x => { m[x.id] = x.data || x; }); else for (const id in v) m[id] = v[id] && v[id].data && Object.keys(v[id]).every(k => ["data", "version", "updatedAt", "id"].includes(k)) ? v[id].data : v[id]; for (const id in m) delete m[id].id; }
const sh = merged.shoots ??= {}; for (const a of Object.values(merged.archive || {})) if (a && a.rows) for (const id in a.rows) if (!(id in sh)) sh[id] = a.rows[id];
// what Tun already has stays: an existing shoot record wins over the import for that id
const have = Object.fromEntries(main.docs("shoots").map(x => [x.id, x]));
const ar = merged.archive = {};
for (const id of Object.keys(sh)) { const d = sh[id]; if (d.del || !/^\d{4}-/.test(d.d || "") || d.d >= CUT) continue; (ar["y" + d.d.slice(0, 4)] ??= { rows: {} }).rows[id] = d; delete sh[id]; }
for (const id of Object.keys(sh)) if (have[id]) delete sh[id];
const order = ["tplpart", "idcpart", "whtpart", "tpl", "idc", "wht", "people", "crew", "archive", "shoots"];
let fail = 0, skip = 0, n = 0;
for (const col of order) for (const id in merged[col] || {}) { const st = MAIN.includes(col) ? main : sec, data = merged[col][id]; n++;
  try { if (col === "shoots" && data.del) { await st.remove(col, id); continue; } const r = await st.change(col, id, h => h && JSON.stringify(h) === JSON.stringify(data) ? h : data); if (r && r.rev && r.data === data) {} } catch (e) { fail++; console.error("FAIL", col, id, String(e.message).slice(0, 200)); } }
const counts = { shoots: Object.keys({ ...Object.fromEntries(Object.values(merged.archive).flatMap(a => Object.entries(a.rows))), ...have, ...sh }).length };
console.log(JSON.stringify({ records: n, sent, failed: fail, dryRun: dry, kept_existing_shoot_records: Object.keys(have).length, archive_years: Object.keys(merged.archive), shoots_total: counts.shoots }));
main.dispose(); sec.dispose(); process.exit(fail ? 1 : 0);
