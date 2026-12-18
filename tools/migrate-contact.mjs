// One-time move for the contact split: copies name, phone and bank from each private "crew" record
// into "contact" in #Cameraman Queue, then leaves only ID number and address (and any other private
// fields) in "crew". Run inside Tun's agent (Jumu), whose key is in EDITORS. Prints no personal data.
// Usage: node tools/migrate-contact.mjs [--save]
process.env.TZ = "Asia/Bangkok";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { join } from "node:path";
import { createStore, CHANNEL_ID, PRIVATE_CHANNEL_ID, KIND, TYPE_PREFIX, EDITORS } from "../plugin.js";
const BUZZ = process.env.CAMQ_BUZZ_SRC || "/opt/ghost-protocol/adapters/buzz/src", SAVE = process.argv.includes("--save");
const CONTACT_FIELDS = ["ti", "th", "en", "phone", "bank", "acct"]; // same list as src/app.js
const tagged = (t, n) => t.tags.filter(x => x[0] === n).map(x => x[1]);
const conf = JSON.parse(readFileSync(join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude"), "settings.json"), "utf8"));
const o = conf.pluginConfigs?.["ghost-protocol@ghost-protocol"]?.options || {};
const { RelayClient } = await import(join(BUZZ, "client.mjs")), { parseSecretKey, relaySocketUrl, parseAuthTag, publicKeyOf } = await import(join(BUZZ, "config.mjs"));
const secret = parseSecretKey(spawnSync("/bin/sh", ["-c", o.buzz_key_command], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).stdout.trim());
const { finalizeEvent, verifyEvent } = createRequire(join(BUZZ, "client.mjs"))("nostr-tools/pure");
const client = await new RelayClient({ url: relaySocketUrl(o.buzz_relay_url), secret, authTag: parseAuthTag(process.env, publicKeyOf(secret)), timeoutMs: 120000 }).open();
const GATE = { [CHANNEL_ID]: ["contact"], [PRIVATE_CHANNEL_ID]: ["crew"] };
function relayFor(chId) {
  const allowed = t => { const h = tagged(t, "h"), type = tagged(t, "type"); if (t.kind !== KIND || h.length !== 1 || h[0] !== chId || type.length !== 1 || !GATE[chId].map(c => TYPE_PREFIX + c).includes(type[0])) throw new Error("refused: not a contact/crew record"); };
  let all; const read = async ([{ consistency, limit, offset, ...f }]) => { if (f.artifact !== "current") return (await client.query([{ ...f, limit }])).filter(e => verifyEvent(e)); if (!offset) all = (await client.query([f])).filter(e => verifyEvent(e)); return all.slice(offset, offset + limit); };
  const session = { artifactSync: false, artifacts: {}, snapshotRead: read, viewer: publicKeyOf(secret),
    channels: { list: () => ({ status: "ready", channels: [{ id: chId, name: "x", channelType: "stream", viewerMembership: { joined: true, role: "member" } }] }), subscribeList: () => () => {}, ensureList() {} },
    configArtifactWriter: { sign: async t => { allowed(t); return finalizeEvent(t, secret); }, async publish(t) { allowed(t); if (!SAVE) throw new Error("dry run"); await client.request("publish", t); } } };
  const snap = { status: "ready", session, origin: "camq-migrate" }; return { snapshot: () => snap, subscribe: () => () => {} }; }
const load = (chId, cols) => new Promise((ok, no) => { const s = createStore(relayFor(chId), () => { if (s.state.loaded) ok(s); else if (s.state.phase === "error") no(new Error(s.state.error)); }, { channelId: chId, collections: cols, editors: EDITORS }); s.start(); setTimeout(() => no(new Error("did not load in time")), 45000); });
const main = await load(CHANNEL_ID, ["contact"]), sec = await load(PRIVATE_CHANNEL_ID, ["crew"]);
const rows = [];
for (const c of sec.docs("crew")) {
  const { id, ...d } = c, pub = {}, priv = {};
  for (const k in d) (CONTACT_FIELDS.includes(k) ? pub : priv)[k] = d[k];
  if (!Object.keys(pub).length) { rows.push({ id, action: "already split" }); continue; }
  const row = { id, contactFields: Object.keys(pub), privateFields: Object.keys(priv), action: SAVE ? "moved" : "would move" };
  if (SAVE) try {
    await main.change("contact", id, h => ({ ...(h || {}), ...pub }));
    await sec.change("crew", id, () => priv); // only after contact is safely written
  } catch (e) { row.action = "failed: " + e.message; }
  rows.push(row);
}
console.log(JSON.stringify({ save: SAVE, rows }, null, 1));
main.dispose(); sec.dispose(); client.close(); process.exit(0);
