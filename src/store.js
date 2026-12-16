/* ---------- small helpers ---------- */
const utf8 = new TextEncoder();
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const clone = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
const tagOf = (event, name) => (event.tags.find(t => t[0] === name) || [])[1];
/** A real calendar day as YYYY-MM-DD. */
const isDay = v => /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;

function sha256(text) {
  const K = sha256.K || (sha256.K = (() => {
    const out = []; let n = 2;
    while (out.length < 64) { let p = true; for (let i = 2; i * i <= n; i++) if (n % i === 0) { p = false; break; } if (p) out.push((Math.cbrt(n) % 1) * 4294967296 | 0); n++; }
    return out;
  })());
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const msg = utf8.encode(text), len = msg.length;
  const buf = new Uint8Array(((len + 8 >> 6) + 1) * 64); buf.set(msg); buf[len] = 0x80;
  const view = new DataView(buf.buffer); view.setUint32(buf.length - 4, len * 8);
  const w = new Int32Array(64), r = (x, n) => x >>> n | x << 32 - n;
  for (let o = 0; o < buf.length; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getInt32(o + i * 4);
    for (let i = 16; i < 64; i++) { const a = w[i - 15], b = w[i - 2]; w[i] = w[i - 16] + (r(a, 7) ^ r(a, 18) ^ a >>> 3) + w[i - 7] + (r(b, 17) ^ r(b, 19) ^ b >>> 10) | 0; }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + (e & f ^ ~e & g) + K[i] + w[i] | 0;
      const t2 = (r(a, 2) ^ r(a, 13) ^ r(a, 22)) + (a & b ^ a & c ^ b & c) | 0;
      h = g; g = f; f = e; e = d + t1 | 0; d = c; c = b; b = a; a = t1 + t2 | 0;
    }
    [a, b, c, d, e, f, g, h].forEach((v, i) => { H[i] = H[i] + v | 0; });
  }
  const out = new Uint8Array(32), dv = new DataView(out.buffer); H.forEach((v, i) => dv.setInt32(i * 4, v)); return out;
}

/** NIP-AR standard derivation: the same channel + type + doc id always names the same
 * artifact, so two people creating e.g. settings/holidays at once can't make two copies. */
function artifactId(channelId, type, docId) {
  const b = sha256("nip-ar-artifact\0" + channelId + "\0" + type + "\0" + docId).slice(0, 16);
  b[6] = b[6] & 0x0f | 0x80; b[8] = b[8] & 0x3f | 0x80;
  const h = Array.from(b, x => x.toString(16).padStart(2, "0")).join("");
  return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
}

function cutBytes(text, max) {
  let out = String(text);
  while (utf8.encode(out).length > max) out = Array.from(out).slice(0, -1).join("");
  return out;
}

class BoardError extends Error { constructor(code, message, extra) { super(message); this.code = code; Object.assign(this, extra); } }

/* ---------- shared live data ---------- */
/** Follows one channel and keeps every record of `cfg.collections` in it
 * current. `listener` runs after any change; read `state` and `docs(col)`. */
function createStore(relay, listener, cfg) {
  const CHANNEL_ID = cfg.channelId, COLLECTIONS = cfg.collections, TYPES = COLLECTIONS.map(c => TYPE_PREFIX + c);
  const EDITORS = (cfg.editors || []).map(x => String(x).toLowerCase());
  const life = new AbortController();
  const state = { phase: "connecting", channel: null, canWrite: false, loaded: false, mode: "", error: "", me: "", editor: !(cfg.editors || []).length };
  let session = null, scope = null, bound = null; // bound = live subscription for one session + channel
  let heads = new Map();      // artifact id -> parsed head, as the relay last reported
  const mine = new Map();     // artifact id -> { head, before }: accepted here, not yet reported back
  const parsed = new WeakMap();
  let looking = false, looked = false, disposed = false, retry = 0;

  const emit = () => { if (!disposed) listener(); };
  const set = patch => { Object.assign(state, patch); emit(); };

  function parse(event) {
    if (parsed.has(event)) return parsed.get(event);
    let head = null;
    const type = tagOf(event, "type"), d = tagOf(event, "d"), h = tagOf(event, "h");
    // Only records signed by an editor count, when an editor list is set: a second lock behind the relay's own.
    // Others' records are kept as "foreign" heads: never shown, only named in `prev` so an editor can write over them.
    const foreign = EDITORS.length > 0 && !EDITORS.includes(String(event.pubkey || "").toLowerCase());
    if (event.kind === KIND && d && h && TYPES.includes(type)) {
      const col = type.slice(TYPE_PREFIX.length);
      if (tagOf(event, "op") === "delete") head = { d, h, col, rev: event.id, deleted: true };
      else try {
        const c = JSON.parse(event.content);
        // Ignore anything that isn't a board record, or that claims another record's id.
        if (c && c.v === 1 && typeof c.id === "string" && isObj(c.data) && artifactId(h, type, c.id) === d)
          head = { d, h, col, id: c.id, data: c.data, rev: event.id, deleted: false };
      } catch (e) { /* not ours */ }
      if (foreign) head = head ? { ...head, data: null, foreign: true } : { d, h, col, rev: event.id, deleted: false, foreign: true };
    }
    parsed.set(event, head); return head;
  }

  function accept(events) {
    const next = new Map();
    for (const event of events) { const x = parse(event); if (x && !x.deleted && x.h === state.channel.id) next.set(x.d, x); }
    heads = next;
    // Drop a local save once the relay reports anything other than what came before it.
    for (const [d, own] of mine) { const now = next.get(d); if ((now ? now.rev : null) !== own.before) mine.delete(d); }
    set({ loaded: true, phase: "live", error: "" });
  }
  const headOf = d => { const own = mine.get(d); if (own) return own.head; return heads.get(d) || null; };

  function unbind() { if (bound) { const b = bound; bound = null; b.stop(); } }

  const guard = signal => AbortSignal.any([life.signal, signal || AbortSignal.timeout(WRITE_TIMEOUT_MS)]);

  /** Live set from the relay; falls back to reads + follow where the relay has no sync. */
  function bind() {
    unbind();
    const s = session, channelId = state.channel.id, stops = [];
    let on = true, reads = false;
    bound = { session: s, channelId, stop() { on = false; stops.splice(0).forEach(f => { try { f(); } catch (e) { console.error(e); } }); } };
    const filter = { artifact: "current", kinds: [KIND], "#h": [channelId], "#type": TYPES };

    const viaReads = () => {
      if (!on || reads) return; reads = true; state.mode = "reads";
      let running = false, again = false, timer = 0, delay = 2000;
      const load = async () => {
        if (!on) return;
        if (running) { again = true; return; }
        running = true; again = false;
        try {
          const all = new Map();
          for (let offset = 0; ; offset += PAGE_SIZE) {
            const page = await s.snapshotRead([{ ...filter, limit: PAGE_SIZE, offset }], { signal: guard() });
            page.forEach(e => all.set(tagOf(e, "d"), e));
            if (page.length < PAGE_SIZE) break;
          }
          if (on && !again) { delay = 2000; accept([...all.values()]); }
        } catch (e) {
          if (on) { console.error("CAMQ read failed", e); set({ phase: state.loaded ? "stale" : "error", error: String(e && e.message || e) }); timer = setTimeout(load, delay); delay = Math.min(delay * 2, 60000); }
        } finally { running = false; if (on && again) soon(); }
      };
      const soon = () => { clearTimeout(timer); timer = setTimeout(load, 250); };
      if (s.artifacts && s.artifacts.follow) stops.push(s.artifacts.follow([channelId], events => { if (events.some(e => e.kind === KIND && TYPES.includes(tagOf(e, "type")))) soon(); }));
      const poll = setInterval(load, 60000); // covers changes missed while disconnected
      stops.push(() => { clearTimeout(timer); clearInterval(poll); });
      load();
    };

    if (!s.artifactSync || !s.artifacts || !s.artifacts.sync) return viaReads();
    let view;
    try { view = s.artifacts.sync(filter); } catch (e) { console.error("CAMQ sync unavailable", e); return viaReads(); }
    state.mode = "sync";
    const take = () => {
      if (!on || reads) return;
      const snap = view.snapshot();
      if (snap.status === "live") accept(snap.events);
      else if (snap.status === "unsupported" || snap.status === "error") { view.dispose(); viaReads(); }
      else if (snap.status === "restricted") { heads = new Map(); mine.clear(); set({ phase: "restricted", loaded: false, error: snap.error || "" }); }
      else set({ phase: state.loaded ? "stale" : "connecting" }); // keep showing the last full set
    };
    stops.push(view.subscribe(take), () => view.dispose());
    take();
  }

  /** Which identity this viewer signs with. The plugin API names no viewer key, so it is read from
   * the session if offered, or else from one throwaway signature (signed, never published). */
  let asking = null;
  function whoAmI(s) {
    if (asking || state.me) return;
    const offered = [s.viewer, s.pubkey, s.viewerPubkey, s.identity && s.identity.pubkey].find(x => typeof x === "string" && /^[0-9a-f]{64}$/i.test(x));
    asking = (offered ? Promise.resolve(offered) : Promise.resolve(s.configArtifactWriter.sign({ kind: KIND, content: JSON.stringify({ v: 1, id: "whoami", data: {} }), tags: [["ar", "1"], ["d", artifactId(CHANNEL_ID, TYPES[0], "whoami")], ["h", CHANNEL_ID], ["type", TYPES[0]], ["op", "create"], ["title", "whoami"]], created_at: Math.floor(Date.now() / 1000) }, AbortSignal.timeout(WRITE_TIMEOUT_MS))).then(e => e && e.pubkey))
      .then(pk => { if (disposed || session !== s || !pk) return; state.me = String(pk).toLowerCase(); state.editor = EDITORS.includes(state.me); emit(); })
      .catch(() => { // no way to tell: let the relay decide, readers still ignore non-editors' records
        if (!disposed && session === s && !state.editor) { state.editor = true; emit(); } }).finally(() => { asking = null; });
  }

  function pickChannel() {
    if (!session || disposed) return;
    const q = session.channels;
    const usable = c => c && !c.archived && !c.cached && !c.metadataPending;
    const c = [q.list().channels.find(x => x.id === CHANNEL_ID), q.get && q.get(CHANNEL_ID)].find(usable);
    if (c) {
      state.channel = c;
      const vm = c.viewerMembership || {}, role = String(vm.role || c.viewerRole || c.role || "").toLowerCase();
      state.canWrite = !!session.configArtifactWriter && !c.readOnly && !!vm.joined && role !== "guest" && role !== "writer";
      if (state.canWrite && !state.editor) whoAmI(session);
      if (!bound || bound.session !== session || bound.channelId !== c.id) bind(); else emit();
      return;
    }
    if (q.list().status !== "ready") return set({ phase: state.loaded ? "stale" : "connecting" });
    if (!looked && q.resolve) { // an open channel this person hasn't joined: view only
      if (looking) return;
      looking = true; const s = session;
      q.resolve([CHANNEL_ID], { signal: life.signal })
        .then(() => { if (session === s) looked = true; }, e => {
          console.error("CAMQ channel lookup failed", e);
          if (!disposed && session === s) { set({ phase: state.loaded ? "stale" : "error", error: String(e && e.message || e) }); retry = setTimeout(pickChannel, 5000); }
          return "failed";
        })
        .then(r => { looking = false; if (r !== "failed" || session !== s) pickChannel(); });
      return;
    }
    unbind(); heads = new Map(); mine.clear();
    set({ phase: "nochannel", channel: null, canWrite: false, loaded: false });
  }

  let offList = null;
  function onRelay() {
    const snap = relay.snapshot();
    if (snap.origin && scope && snap.origin !== scope) { // another community: never mix data
      unbind(); heads = new Map(); mine.clear(); session = null; state.channel = null; state.loaded = false; state.canWrite = false;
    }
    if (snap.status !== "ready" || snap.cached) {
      session = null; state.canWrite = false; unbind(); if (offList) { offList(); offList = null; }
      return set({ phase: snap.status === "disconnected" && !state.loaded ? "offline" : state.loaded ? "stale" : "connecting", error: snap.error || "" });
    }
    if (snap.session === session) return;
    unbind(); if (offList) offList();
    session = snap.session; scope = snap.origin || scope; looked = false; clearTimeout(retry);
    offList = session.channels.subscribeList(pickChannel, { traffic: false });
    session.channels.ensureList();
    pickChannel();
  }

  async function readHead(d, type) {
    // A lookup that names `d` also returns a deletion, which "current" lists leave out.
    const [event] = await session.snapshotRead([{ kinds: [KIND], "#h": [state.channel.id], "#d": [d], limit: 1, consistency: "strong" }], { signal: guard() });
    if (!event) return null;
    const x = parse(event);
    if (!x) throw new BoardError("unsupported", "record format not supported: " + type);
    return x;
  }

  /** One safe write. `change(head)` returns the new data, `undefined` to delete, or the same
   * object for "nothing to do". The relay refuses a save made from an old version, so on a
   * conflict this reloads the newest version and applies the same change to that. */
  async function write(col, id, change) {
    if (!COLLECTIONS.includes(col)) throw new Error("Unknown collection " + col);
    if (!session || !state.channel || !session.configArtifactWriter) throw new BoardError("offline", "not connected");
    if (!state.canWrite || !state.editor) throw new BoardError("denied", "read only");
    const s = session, channelId = state.channel.id, type = TYPE_PREFIX + col, d = artifactId(channelId, type, id);
    const still = () => { if (disposed || session !== s || !state.channel || state.channel.id !== channelId) throw new BoardError("offline", "connection changed"); };
    let head = headOf(d);
    for (let attempt = 1; ; attempt++) {
      const live = head && !head.deleted && !head.foreign ? head : null;
      const data = change(live ? live.data : null, !!(head && head.deleted));
      if (live && data === live.data) return live;
      if (data === undefined && !live) return null;
      if (data === undefined && head && head.foreign) return null; // nothing of ours to delete
      const op = data === undefined ? "delete" : live || (head && !head.deleted) ? "update" : head ? "restore" : "create";
      const content = op === "delete" ? "" : JSON.stringify({ v: 1, id, data });
      if (utf8.encode(content).length > MAX_CONTENT_BYTES) throw new BoardError("too_large", "record is over 256 KB");
      const tags = [["ar", "1"], ["d", d], ["h", channelId], ["type", type], ["op", op]];
      if (head) tags.push(["prev", head.rev]);
      if (op !== "delete") tags.push(["title", cutBytes(String(data.name || data.title || "").trim() || col + " " + id, 512)]);
      const signal = guard();
      const event = await s.configArtifactWriter.sign({ kind: KIND, content, tags, created_at: Math.floor(Date.now() / 1000) }, signal);
      still();
      const before = (heads.get(d) || {}).rev || null;
      const done = op === "delete" ? { d, h: channelId, col, rev: event.id, deleted: true } : { d, h: channelId, col, id, data: clone(data), rev: event.id, deleted: false };
      try { await s.configArtifactWriter.publish(event, signal); }
      catch (error) {
        still();
        // The save may have landed even though the answer was lost: ask before deciding.
        let now; try { now = await readHead(d, type); } catch (e) { throw error; }
        still();
        if (!now || now.rev !== event.id) {
          if ((now ? now.rev : null) === (head ? head.rev : null) || attempt >= MAX_WRITE_TRIES) throw error;
          head = now; continue;
        }
      }
      still();
      // The live feed can report this save, or a newer one, before publish() returns.
      if (((heads.get(d) || {}).rev || null) === before) mine.set(d, { head: done, before });
      emit();
      return done;
    }
  }

  const off = relay.subscribe(onRelay);
  return {
    state, start: onRelay,
    docs(col) {
      const out = [];
      for (const [d, x] of heads) if (x.col === col && !x.foreign && !mine.has(d)) out.push(x);
      for (const own of mine.values()) if (own.head.col === col && !own.head.deleted) out.push(own.head);
      return out.map(x => ({ ...clone(x.data), id: x.id }));
    },
    /** Save a form without undoing other people's work. `base` = the record the person started
     * from (null = new), `initial` = what the untouched form would save. A field someone else
     * changed meanwhile stays theirs unless this person changed it too; then: BoardError
     * "conflict" with `fields`, or ours with `force`. Objects merge field by field. */
    save(col, id, body, { base = null, initial, force } = {}) {
      const clean = o => { const r = clone(o) || {}; delete r.id; delete r.updatedAt; return r; };
      const next = clean(body), old = base ? clean(base) : null, start = initial ? clean(initial) : null, stamp = new Date().toISOString();
      return write(col, id, head => {
        if (old && !head) throw new BoardError("gone", "deleted by someone else");
        if (!head) return { ...next, updatedAt: stamp };
        const clash = [], blank = x => x === "" || x === undefined || x === null; let touched = false;
        const merge = (h, b, i, n, path) => {
          const out = { ...h };
          for (const k in n) {
            const at = path ? path + "." + k : k, was = b ? b[k] : undefined, first = i && k in i ? i[k] : was;
            if (same(h[k], n[k])) continue;
            if (isObj(n[k]) && (isObj(h[k]) || h[k] === undefined)) { out[k] = merge(h[k] || {}, isObj(was) ? was : null, isObj(first) ? first : null, n[k], at); continue; }
            if (!same(h[k], was) && !(blank(h[k]) && blank(was))) { if (same(n[k], first)) continue; clash.push(at); }
            out[k] = n[k]; touched = true;
          }
          return out;
        };
        const out = merge(head, old, start, next, "");
        if (clash.length && !force) throw new BoardError("conflict", "changed by someone else: " + clash.join(", "), { fields: clash });
        return touched ? { ...out, updatedAt: stamp } : head;
      });
    },
    /** Merge a partial change (nested objects merge too), like the original db's update(). */
    update(col, id, patch) {
      const merge = (a, b) => { const o = { ...a }; for (const k in b) { if (b[k] === undefined) continue; o[k] = isObj(b[k]) && isObj(o[k]) ? merge(o[k], b[k]) : clone(b[k]); } return o; };
      return write(col, id, head => { if (!head) throw new BoardError("gone", "not found"); return merge(head, patch); });
    },
    /** `fn(newest data or null)` returns the new data, or the same object for "no change". */
    change: (col, id, fn) => write(col, id, fn),
    remove: (col, id) => write(col, id, () => undefined),
    async upload(file) {
      if (!session || !state.canWrite || !state.editor || !session.attachments) throw new BoardError("denied", "uploads are not available");
      const r = await session.attachments.upload(file, state.channel.id, guard(AbortSignal.timeout(120000)));
      if (!r || typeof r.url !== "string") throw new Error("upload gave no address"); return r.url;
    },
    media: url => (session && session.media ? session.media(url) : undefined),
    dispose() { disposed = true; clearTimeout(retry); off(); if (offList) offList(); unbind(); life.abort(); },
  };
}
