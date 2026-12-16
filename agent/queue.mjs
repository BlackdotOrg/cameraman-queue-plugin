#!/usr/bin/env node
// Freelance Cameraman Queue command for a Buzz agent. `node queue.mjs help` lists what it does.
//
// It runs the plugin's own data code (camq.mjs is a copy of the plugin's plugin.js) and signs
// with the agent's own Buzz key, taken the way the agent's Buzz tools take it: the configured
// key command, read into memory. The key is never printed, logged or stored.
// Reads: shoots and people in #Cameraman Queue. Writes: only shoots and people records in that
// one channel. The relay decides who may write (Tun and Jumu); everyone else gets "denied".
// Bank, ID card and receipt data in #Cameraman Queue · Private are never read or written here.
process.env.TZ = "Asia/Bangkok";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { join } from "node:path";
import { createStore, CHANNEL_ID, KIND, TYPE_PREFIX, EDITORS } from "./camq.mjs";

const BUZZ = process.env.CAMQ_BUZZ_SRC || "/opt/ghost-protocol/adapters/buzz/src";
const COLS = ["shoots", "people", "archive"], WRITE_COLS = ["shoots", "people"];
const HELP = `Freelance Cameraman Queue. Every command prints JSON.

READ
  list [--from day] [--to day] [--find text] [--open]
                                  shoots, newest first. --open: not Confirmed or Canceled yet
  get <shootId>
  people                          cameramen (cam), assistants (ast), make-up (mu), vans (van)
  who <name> [--from day] [--to day]   shoots one person is on

CHANGE  (only Tun and Jumu; others get "denied")
  add '<json>'                    new shoot, e.g. {"d":"2027-01-05","p":"per","t":"คุณ... กทม."}
  update <shootId> '<json>'       only the fields you pass change
  assign <shootId> cam|ast <slot 1-3> <name|"">   put a person in a slot, "" to empty it
  confirm <shootId> | cancel <shootId> | reopen <shootId>
  delete <shootId>

Shoot fields: d day, e last day (multi-day), p per|yin|etc (Perspective, ยินดี, อื่น ๆ),
t title, j Job Code, cam [names], ast [names], r Remark, ok Confirmed, x Canceled.
Confirmed or Canceled shoots are locked: reopen first. --dry-run shows a change without saving it.
Days are YYYY-MM-DD (CE: 2570 is 2027). Exit codes: 0 done, 1 could not connect or save, 2 wrong use.`;

const DEFP = [["บาส","cam"],["ฟัน","cam"],["แบงค์","cam"],["ป่าน","cam"],["โบ๊ท","cam"],["นัท","cam"],["แบงค์นอก","cam","แบงค์ (นอก)"],["ก็อต","ast"],["บิ๊ก","ast"],["เบส","ast"],["บอส","ast"],["ซุป","ast"]];
const DK = {"บาส":"bas","ฟัน":"fun","แบงค์":"bank","ป่าน":"parn","โบ๊ท":"boat","นัท":"nat","แบงค์นอก":"bankx","ก็อต":"got","บิ๊ก":"big","เบส":"best","บอส":"boss","ซุป":"soup"};
const KD = Object.fromEntries(Object.entries(DK).map(([a, b]) => [b, a])), fk = k => KD[k] || k;
const DEFCAM = DEFP.filter(p => p[1] === "cam").map(p => p[0]), CUT = "2026-12-10";

console.error = () => {};
class Use extends Error {}
class Fail extends Error { constructor(code, m) { super(m); this.code = code; } }
const argv = process.argv.slice(2), opt = {}, pos = [];
const FLAGS = new Set(["open", "dry-run"]), VALUES = new Set(["from", "to", "find"]);
try {
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]; if (!a.startsWith("--")) { pos.push(a); continue; } const k = a.slice(2);
    if (FLAGS.has(k)) opt[k] = true; else if (VALUES.has(k) && argv[i + 1] !== undefined) opt[k] = argv[++i]; else throw new Use("unknown or incomplete option " + a);
  }
} catch (e) { fail(e); }
const [cmd, ...A] = pos;
const print = v => process.stdout.write(JSON.stringify(v, null, 1) + "\n");
function fail(e) {
  const use = e instanceof Use || e.code === "invalid";
  process.stderr.write(JSON.stringify({ error: e.code || (use ? "usage" : "failed"), message: String(e.message).slice(0, 1500) }) + "\n"); process.exit(use ? 2 : 1);
}
const need = (v, what) => { if (v === undefined) throw new Use("missing " + what + "; see: help"); return v; };
const json = t => { let v; try { v = JSON.parse(need(t, "JSON") === "-" ? readFileSync(0, "utf8") : t); } catch { throw new Use("that is not valid JSON"); } if (!v || typeof v !== "object" || Array.isArray(v)) throw new Use("the JSON must be an object"); return v; };
const isDay = v => /^\d{4}-\d\d-\d\d$/.test(v) && new Date(v).toISOString().slice(0, 10) === v;
const day = (v, what) => { if (!isDay(v)) throw new Use(what + " must be a day like 2027-01-31"); return v; };

async function connect() {
  const conf = JSON.parse(readFileSync(join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude"), "settings.json"), "utf8"));
  const o = conf.pluginConfigs?.["ghost-protocol@ghost-protocol"]?.options || {};
  if (!o.buzz_relay_url || !o.buzz_key_command) throw new Error("the agent's Buzz relay or key command is not set up the way this command expects");
  const { RelayClient } = await import(join(BUZZ, "client.mjs")), { parseSecretKey, relaySocketUrl, parseAuthTag, publicKeyOf } = await import(join(BUZZ, "config.mjs"));
  const run = spawnSync("/bin/sh", ["-c", o.buzz_key_command], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 30000 });
  if (run.status !== 0) throw new Error("the agent's key command failed");
  let secret; try { secret = parseSecretKey(run.stdout.trim()); } catch { throw new Error("the agent's key command gave no usable key"); }
  const { finalizeEvent, verifyEvent } = createRequire(join(BUZZ, "client.mjs"))("nostr-tools/pure");
  const client = await new RelayClient({ url: relaySocketUrl(o.buzz_relay_url), secret, authTag: parseAuthTag(process.env, publicKeyOf(secret)), timeoutMs: 120000 }).open();
  client.genuine = e => verifyEvent(e);
  client.pubkey = publicKeyOf(secret);
  client.sign = t => { allowed(t); return finalizeEvent(t, secret); };
  return client;
}
const tagged = (t, n) => t.tags.filter(x => x[0] === n).map(x => x[1]);
/** The one gate every write passes. */
function allowed(t) {
  const h = tagged(t, "h"), type = tagged(t, "type");
  if (t.kind !== KIND || h.length !== 1 || h[0] !== CHANNEL_ID || type.length !== 1 || !type[0].startsWith(TYPE_PREFIX) || !WRITE_COLS.includes(type[0].slice(TYPE_PREFIX.length))) throw new Error("refused: not a queue record for #Cameraman Queue");
}
const wrote = [];
function relayFor(client) {
  const channel = { id: CHANNEL_ID, name: "Cameraman Queue", channelType: "stream", viewerMembership: { joined: true, role: "member" } };
  let all;
  const read = async ([{ consistency, limit, offset, ...f }]) => {
    if (f.artifact !== "current") return (await client.query([{ ...f, limit }])).filter(client.genuine);
    if (!offset) { all = (await client.query([f])).filter(client.genuine); if (all.length >= 4096) throw new Error("the queue has reached the relay's limit of 4096 records for one read"); }
    return all.slice(offset, offset + limit);
  };
  const session = {
    artifactSync: false, artifacts: {}, snapshotRead: read, viewer: client.pubkey,
    channels: { list: () => ({ status: "ready", channels: [channel] }), subscribeList: () => () => {}, ensureList() {} },
    configArtifactWriter: {
      sign: async t => client.sign(t),
      async publish(t) {
        allowed(t);
        const line = { op: tagged(t, "op")[0], collection: tagged(t, "type")[0].slice(TYPE_PREFIX.length), id: t.content ? JSON.parse(t.content).id : undefined };
        if (opt["dry-run"]) { wrote.push({ ...line, data: t.content ? JSON.parse(t.content).data : undefined }); return; }
        try { await client.request("publish", t); } catch (e) { throw new Fail(/restricted|permission|denied|not allowed|guest/i.test(String(e.message)) ? "denied" : "failed", /restricted|permission|denied|not allowed|guest/i.test(String(e.message)) ? "the relay refused: only Tun and Jumu can change the queue" : String(e.message)); }
        wrote.push(line);
      },
    },
  };
  const snap = { status: "ready", session, origin: "camq-agent" };
  return { snapshot: () => snap, subscribe: () => () => {} };
}

if (!cmd || cmd === "help") { console.log(HELP); process.exit(cmd ? 0 : 2); }
const client = await connect().catch(fail);
let loaded; const ready = new Promise((ok, no) => { loaded = { ok, no }; });
const store = createStore(relayFor(client), () => { const s = store.state; if (s.loaded) loaded.ok(); else if (s.phase === "error") loaded.no(new Error("could not read the queue: " + s.error)); }, { channelId: CHANNEL_ID, collections: COLS, editors: EDITORS });

const people = () => {
  const P = {}; DEFP.forEach(([id, role, name], i) => { P[id] = { id, name: name || id, role, ord: i }; });
  for (const d of store.docs("people")) { const id = fk(d.id); if (d.del) { delete P[id]; continue; } P[id] = { ...(P[id] || { ord: 1e3 }), id, name: d.name || (P[id] && P[id].name) || id, role: d.role || (P[id] && P[id].role) || "cam" }; }
  return P;
};
const norm = o => {
  const sl = o.cam || o.ast ? { cam: [...(o.cam || [])], ast: [...(o.ast || [])] } : (() => { const cam = [], ast = []; (o.c || []).forEach(n => (DEFCAM.includes(n) ? cam : ast).push(n)); return { cam, ast }; })();
  const x = !!o.x; return { id: o.id, d: o.d || "", e: o.e || "", p: ["per", "yin", "etc"].includes(o.p) ? o.p : "etc", t: o.t || "", j: o.j || "", cam: sl.cam, ast: sl.ast, r: o.r ?? o.n ?? "", x, ok: !x && (o.ok ?? ((o.d || "") < CUT)) };
};
const archived = () => { const o = {}; for (const a of store.docs("archive")) if (a.rows && typeof a.rows === "object") for (const id in a.rows) o[id] = { ...a.rows[id], id }; return o; };
const shoots = () => Object.values({ ...archived(), ...Object.fromEntries(store.docs("shoots").map(o => [o.id, o])) }).filter(o => !o.del).map(norm).filter(r => isDay(r.d)).sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0);
const shoot = id => { const r = shoots().find(x => x.id === need(id, "shoot id")); if (!r) throw new Fail("gone", "no shoot with id " + id); return r; };
const show = r => ({ ...r, status: r.x ? "Canceled" : r.ok ? "Confirmed" : "Open", pax: [...r.cam, ...r.ast].filter(Boolean).length });
const range = L => L.filter(r => (!opt.from || r.d >= day(opt.from, "--from")) && (!opt.to || r.d <= day(opt.to, "--to")));
const nameOf = v => { const P = people(), k = Object.values(P).find(p => p.id === v || p.name === v); if (!k) throw new Use("no person called " + v + "; see: people"); return k.id; };
const FIELDS = { d: "day", e: "day", p: "kind", t: "text", j: "text", r: "text", cam: "names", ast: "names", ok: "bool", x: "bool" };
function clean(v, base) {
  const o = { ...base };
  for (const [k, val] of Object.entries(v)) {
    const f = FIELDS[k]; if (!f) throw new Use("unknown field " + k + "; fields: " + Object.keys(FIELDS).join(", "));
    if (f === "day") { if (val === "" && k === "e") o.e = ""; else o[k] = day(val, k); }
    else if (f === "kind") { if (!["per", "yin", "etc"].includes(val)) throw new Use("p is per, yin or etc"); o.p = val; }
    else if (f === "text") o[k] = String(val).trim().slice(0, 300);
    else if (f === "names") { if (!Array.isArray(val) || val.length > 3) throw new Use(k + " is a list of up to 3 names"); o[k] = val.map(n => n === "" ? "" : nameOf(n)); }
    else o[k] = !!val;
  }
  if (o.x) o.ok = false;
  if (!o.d || !o.t) throw new Use("a shoot needs d (day) and t (title)");
  return o;
}
const put = async (r, label) => { const { id, ...data } = r; await store.change("shoots", id, () => data); print({ saved: label, id, dryRun: !!opt["dry-run"], shoot: show(norm({ id, ...data })), wrote }); };
const open = r => { if (r.ok || r.x) throw new Fail("invalid", "this shoot is " + (r.x ? "Canceled" : "Confirmed") + " and locked; reopen it first"); };
const base = r => ({ id: r.id, d: r.d, e: r.e, p: r.p, t: r.t, j: r.j, cam: r.cam, ast: r.ast, r: r.r, x: r.x, ok: r.ok });

const COMMANDS = {
  async list() { let L = range(shoots()); if (opt.open) L = L.filter(r => !r.ok && !r.x); if (opt.find) { const q = opt.find.toLowerCase(); L = L.filter(r => (r.t + " " + r.j + " " + r.r).toLowerCase().includes(q)); } print({ count: L.length, shoots: L.map(show) }); },
  async get() { print(show(shoot(A[0]))); },
  async people() { print(Object.values(people()).sort((a, b) => a.ord - b.ord).map(({ id, name, role }) => ({ id, name, role }))); },
  async who() { const id = nameOf(need(A[0], "name")); const L = range(shoots()).filter(r => r.cam.includes(id) || r.ast.includes(id)); print({ person: id, count: L.length, shoots: L.map(show) }); },
  async add() { const id = "a" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); await put({ id, ...clean(json(A[0]), { e: "", p: "etc", j: "", cam: [], ast: [], r: "", x: false, ok: false }) }, "added"); },
  async update() { const r = shoot(A[0]), v = json(A[1]); if (Object.keys(v).some(k => !["ok", "x", "r"].includes(k))) open(r); await put({ id: r.id, ...clean(v, base(r)) }, "updated"); },
  async assign() { const r = shoot(A[0]); open(r); const k = need(A[1], "cam or ast"), i = Number(A[2]) - 1; if (!["cam", "ast"].includes(k)) throw new Use("slot kind is cam or ast"); if (!(i >= 0 && i < 3)) throw new Use("slot is 1, 2 or 3");
    const who = need(A[3], "name") === "" ? "" : nameOf(A[3]); if (who && [...r.cam, ...r.ast].includes(who)) throw new Fail("invalid", who + " is already on this shoot");
    const arr = [...r[k]]; while (arr.length < i) arr.push(""); arr[i] = who; while (arr.length && !arr[arr.length - 1]) arr.pop(); await put({ ...base(r), [k]: arr }, "assigned"); },
  async confirm() { const r = shoot(A[0]); await put({ ...base(r), ok: true, x: false }, "confirmed"); },
  async cancel() { const r = shoot(A[0]); await put({ ...base(r), ok: false, x: true }, "canceled"); },
  async reopen() { const r = shoot(A[0]); await put({ ...base(r), ok: false, x: false }, "reopened"); },
  async delete() { const r = shoot(A[0]); if (archived()[r.id]) await store.change("shoots", r.id, () => ({ del: true })); else await store.remove("shoots", r.id); print({ saved: "deleted", id: r.id, dryRun: !!opt["dry-run"], wrote }); },
};
try {
  if (!Object.hasOwn(COMMANDS, cmd)) throw new Use("unknown command " + cmd + "; see: help");
  store.start(); await Promise.race([ready, new Promise((_, no) => setTimeout(() => no(new Error("the queue did not load in time; is this agent a member of #Cameraman Queue?")), 45000))]);
  await COMMANDS[cmd]();
} catch (e) { store.dispose(); client.close(); fail(e); }
store.dispose(); client.close(); process.stdout.write("", () => process.exit(0));
