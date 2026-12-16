// An in-memory stand-in for Buzz's relay API, as the plugin uses it, for tests in a browser.
// Enforces what the real relay does for this plugin: only members read a private channel,
// guests read but can't write, a revision must name the current head in `prev`.
export function mockRelay({ me, channels, events = [] }) {
  const subs = new Set(), follows = new Set();
  const tag = (e, n) => (e.tags.find(t => t[0] === n) || [])[1];
  const member = id => channels.find(c => c.id === id && c.role);
  let n = 0;
  const heads = () => { const m = new Map(); for (const e of events) m.set(tag(e, "d"), e); return m; };
  const session = {
    artifactSync: false,
    channels: {
      list: () => ({ status: "ready", channels: channels.filter(c => c.role).map(c => ({ id: c.id, name: c.name, viewerMembership: { joined: true, role: c.role } })) }),
      get: id => session.channels.list().channels.find(c => c.id === id),
      subscribeList: fn => { subs.add(fn); return () => subs.delete(fn); },
      ensureList() {}, resolve: async () => {},
    },
    async snapshotRead([f]) {
      const h = (f["#h"] || [])[0];
      if (!member(h)) throw new Error("restricted: not a member");
      if (f["#d"]) return events.filter(e => f["#d"].includes(tag(e, "d"))).slice(-1);
      let list = [...heads().values()].filter(e => tag(e, "h") === h && tag(e, "op") !== "delete" && (!f["#type"] || f["#type"].includes(tag(e, "type"))));
      list.sort((a, b) => tag(a, "d") < tag(b, "d") ? -1 : 1);
      return list.slice(f.offset || 0, (f.offset || 0) + (f.limit || 1e9));
    },
    configArtifactWriter: {
      sign: async t => ({ ...t, pubkey: me, id: "ev" + (++n) + "-" + Math.random().toString(36).slice(2), sig: "x" }),
      async publish(e) {
        const h = tag(e, "h"), c = member(h);
        if (!c || c.role === "guest") throw new Error("restricted: only members can post in this channel");
        const cur = heads().get(tag(e, "d")), prev = tag(e, "prev") || null;
        if ((cur ? cur.id : null) !== prev) throw new Error("conflict");
        if (new TextEncoder().encode(e.content).length > 256 * 1024) throw new Error("too large");
        events.push(e); follows.forEach(f => f.chs.includes(h) && setTimeout(() => f.cb([e]), 0));
      },
    },
    artifacts: { follow: (chs, cb) => { const f = { chs, cb }; follows.add(f); return () => follows.delete(f); } },
  };
  return { events, snapshot: () => ({ status: "ready", session, origin: "test" }), subscribe: fn => { subs.add(fn); return () => subs.delete(fn); } };
}
export function fakeReact() {
  const effects = [];
  return { effects, useRef: () => ({ current: null }), useEffect: fn => effects.push(fn), createElement: (type, props) => ({ type, props }) };
}
