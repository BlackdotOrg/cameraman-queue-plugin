/* ---------- page ---------- */
/* The Freelance Cameraman Queue artifact, run as it is (vendor/artifact.html: its markup, styles and
 * code), inside a shadow root. Its claude.ai database is replaced by a small bridge (makeDb) onto
 * the stores, so the page looks and works exactly like the artifact:
 *   main channel:    shoots, people, archive (past shoots, one record per year), contact
 *   private channel: crew, tpl, idc, wht and their *part (ID number, address, ID card, receipt files)
 * The artifact keeps one "crew" record per person. The bridge splits it: name, phone and bank go to
 * "contact" in the main channel, so everyone who can read the queue sees them; ID number and address
 * stay in "crew" in the private channel. Reading "crew" joins the two again.
 * Only the bridge, the lock screen and the import button are new. */

const MAIN_COLS = ["shoots", "people", "archive", "contact"];
const SECRET_COLS = ["crew", "tpl", "tplpart", "idc", "idcpart", "wht", "whtpart"];
const CONTACT_FIELDS = ["ti", "th", "en", "phone", "bank", "acct"]; // the rest of a crew record stays private
const splitCrew = d => { const pub = {}, sec = {}; for (const k in d) (CONTACT_FIELDS.includes(k) ? pub : sec)[k] = d[k]; return { pub, sec }; };
const CUT_DAY = "2026-12-10"; // shoots before this are history: packed into archive records on import

function loadFonts() {
  const faces = [];
  if (typeof FontFace === "undefined" || !document.fonts) return () => {};
  for (const [family, weight, unicodeRange, data] of FONTS) {
    try {
      const f = new FontFace(family, Uint8Array.from(atob(data), c => c.charCodeAt(0)).buffer, { weight, unicodeRange });
      document.fonts.add(f); faces.push(f); f.load().catch(e => console.warn("CAMQ font", family, weight, String(e)));
    } catch (e) { console.warn("CAMQ font", family, weight, String(e)); }
  }
  return () => faces.forEach(f => document.fonts.delete(f));
}

/** bech32 npub -> hex, so the editor list can be written either way. */
function toHex(key) {
  const s = String(key || "").trim().toLowerCase();
  if (/^[0-9a-f]{64}$/.test(s)) return s;
  const m = s.match(/^npub1([qpzry9x8gf2tvdw0s3jn54khce6mua7l]+)$/); if (!m) return "";
  const CH = "qpzry9x8gf2tvdw0s3jn54khce6mua7l", data = [...m[1]].map(c => CH.indexOf(c)).slice(0, -6);
  let acc = 0, bits = 0; const out = [];
  for (const v of data) { acc = acc << 5 | v; bits += 5; while (bits >= 8) { bits -= 8; out.push(acc >> bits & 255); } }
  return out.length === 32 ? out.map(b => b.toString(16).padStart(2, "0")).join("") : "";
}

const EXTRA_CSS = `
:host{display:block;height:100%;overflow:auto}
.lock{max-width:560px;margin:80px auto;text-align:center;display:grid;gap:10px;justify-items:center;padding:0 20px}
.lock svg{width:44px;height:44px;fill:#8b41f2}
.lock h2{margin:0;font:500 22px/1.3 Mitr,"IBM Plex Sans Thai",sans-serif}
.lock p{margin:0;color:#6b6290}
#impL{cursor:pointer}`;
const LOCK_HTML = `<div class="lock" id="lockView" hidden><svg viewBox="0 0 24 24"><path d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5zm-3 5a3 3 0 0 1 6 0v3H9z"/></svg><h2>ไม่มีสิทธิ์เข้าถึง</h2><p>ตารางนี้อยู่ในช่องส่วนตัว #Cameraman Queue · ขอให้ Tun เพิ่มคุณเข้าช่องก่อน</p><p>This queue is in the private #Cameraman Queue channel. Ask Tun to add you.</p></div>`;

function mountQueue(host, relay) {
  const dropFonts = loadFonts();
  const SR = host.shadowRoot || host.attachShadow({ mode: "open" });
  SR.innerHTML = `<style>${ART_CSS}${EXTRA_CSS}</style>${LOCK_HTML}<div class="app" id="camqApp">${ART_BODY}</div>`;
  const app = SR.getElementById("camqApp"), lock = SR.getElementById("lockView");
  const pref = { get(k) { try { return localStorage.getItem("camq." + k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem("camq." + k, v); } catch (e) { /* not kept */ } } };
  const editors = EDITORS.map(toHex).filter(Boolean);
  const split = !!PRIVATE_CHANNEL_ID && PRIVATE_CHANNEL_ID !== CHANNEL_ID;
  let dead = false, queued = false;
  const listeners = new Map(); // collection -> Set of snapshot callbacks
  const changed = () => { if (dead || queued) return; queued = true; queueMicrotask(() => { queued = false; if (!dead) publishAll(); }); };
  const main = createStore(relay, changed, { channelId: CHANNEL_ID, collections: split ? MAIN_COLS : MAIN_COLS.concat(SECRET_COLS), editors });
  const sec = split ? createStore(relay, changed, { channelId: PRIVATE_CHANNEL_ID, collections: SECRET_COLS, editors }) : main;
  const storeOf = col => MAIN_COLS.includes(col) ? main : sec;

  /* what the artifact's database held, per collection: {id: data} */
  function current(col) {
    if (col === "crew" && split) { // contact (main) + crew (private); old crew records may still hold contact fields
      const o = {};
      for (const d of main.docs("contact")) { const { id, ...data } = d; o[id] = data; }
      for (const d of sec.docs("crew")) { const { id, ...data } = d, { pub, sec: s } = splitCrew(data); o[id] = { ...pub, ...(o[id] || {}), ...s }; }
      return o;
    }
    const st = storeOf(col), o = {};
    if (col === "shoots") for (const a of st.docs("archive")) if (a.rows && typeof a.rows === "object") for (const id in a.rows) o[id] = a.rows[id];
    for (const d of st.docs(col)) { const { id, ...data } = d; o[id] = data; }
    return o;
  }
  const snapOf = col => { const o = current(col); return { docs: Object.entries(o).map(([id, d]) => ({ id, exists: true, data: () => d })) }; };
  const last = new Map();
  function publishAll() {
    const ms = main.state;
    const blocked = ms.phase === "nochannel" || ms.phase === "restricted";
    lock.hidden = !blocked; app.hidden = blocked;
    for (const [col, set] of listeners) {
      if (!loadedFor(col)) continue;
      const snap = snapOf(col), key = JSON.stringify(snap.docs.map(d => [d.id, d.data()]));
      if (last.get(col) === key) continue; last.set(col, key);
      for (const cb of set) try { cb(snap); } catch (e) { console.error("CAMQ snapshot", col, e); }
    }
  }
  const blockedSt = s => s.phase === "nochannel" || s.phase === "restricted";
  // crew joins two channels: ready when the main one has loaded and the private one has loaded or is shut to this viewer
  const loadedFor = col => col === "crew" && split ? main.state.loaded && (sec.state.loaded || blockedSt(sec.state)) : storeOf(col).state.loaded;
  const wait = (st, ms) => new Promise(ok => { const t0 = Date.now(); const tick = () => { if (dead) return ok(); const s = st.state; if ((s.loaded && (!s.canWrite || s.me || s.editor)) || s.phase === "nochannel" || s.phase === "restricted" || Date.now() - t0 > ms) return ok(); setTimeout(tick, 150); }; tick(); });

  /* the artifact's database, on the stores */
  const db = {
    collection: col => ({
      onSnapshot(cb) { let set = listeners.get(col); if (!set) listeners.set(col, set = new Set()); set.add(cb); last.delete(col); changed(); return () => set.delete(cb); },
      async get() { return snapOf(col); },
    }),
    doc(path) {
      const i = path.indexOf("/"), col = path.slice(0, i), id = path.slice(i + 1), st = storeOf(col);
      return {
        async get() { const d = current(col)[id]; return { exists: !!d, id, data: () => d }; },
        async set(data) {
          const clean = JSON.parse(JSON.stringify(data)), put = (s, c, v) => s.change(c, id, h => h && JSON.stringify(h) === JSON.stringify(v) ? h : v);
          if (col === "crew" && split) { const { pub, sec: s } = splitCrew(clean); await put(main, "contact", pub); await put(sec, "crew", s); return; }
          await put(st, col, clean);
        },
        async delete() {
          if (col === "crew" && split) { await main.remove("contact", id); await sec.remove("crew", id); return; }
          if (col === "shoots" && current("archive")) { const inArchive = main.docs("archive").some(a => a.rows && id in a.rows); if (inArchive) { await st.change(col, id, () => ({ del: true })); return; } }
          await st.remove(col, id);
        },
      };
    },
  };
  const user = { async isOwner() { await wait(main, 15000); const s = main.state; return !!(s.canWrite && s.editor && s.loaded); } };
  const saveFile = async ({ filename, data }) => {
    const blob = data instanceof Blob ? data : new Blob([data]), url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = filename; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  const claude = { use: async k => k === "db" ? db : k === "user" ? user : k === "downloads" ? { save: saveFile } : null };

  /* the page globals the artifact touches, pointed at the shadow root */
  const PDFHOST = "position:fixed;left:-20000px;top:0;background:#fff;color:#000";
  const fakeHead = { appendChild(s) { // the artifact loads its PDF libraries from a CDN: they are bundled here instead
    if (s && s.tagName === "SCRIPT") { setTimeout(() => { try { loadVendor(); s.onload && s.onload(); } catch (e) { s.onerror && s.onerror(e); } }, 0); return s; }
    return document.head.appendChild(s); } };
  const fakeBody = { classList: app.classList, appendChild(n) { if (n && n.className === "pdfhost") n.style.cssText = PDFHOST; return document.body.appendChild(n); } };
  const doc = {
    getElementById: id => SR.getElementById(id), querySelectorAll: s => SR.querySelectorAll(s), querySelector: s => SR.querySelector(s),
    addEventListener: (t, f, o) => SR.addEventListener(t, f, o), removeEventListener: (t, f, o) => SR.removeEventListener(t, f, o),
    createElement: t => document.createElement(t), createElementNS: (n, t) => document.createElementNS(n, t),
    get activeElement() { return SR.activeElement; }, get fonts() { return document.fonts; }, head: fakeHead, body: fakeBody,
  };
  const loc = { get hash() { const h = pref.get("hash"); return h ? "#" + h : ""; }, set hash(v) { pref.set("hash", String(v).replace(/^#/, "")); } };
  const win = { claude, get docx() { return globalThis.docx; }, get html2canvas() { return globalThis.html2canvas; }, get JSZip() { return globalThis.JSZip; }, __LIBS: ["jszip", "docx-preview", "html2canvas"] };
  const scrollTo = (x, y) => host.scrollTo ? host.scrollTo(x || 0, y || 0) : 0;
  runArtifact(doc, win, loc, scrollTo);

  /* import: a backup or an artifact export, for Tun and Jumu. Past shoots go into one record per
   * year: Buzz holds at most 256 unconfirmed sends per device, so a full import is ~60 sends. */
  const expBtn = SR.getElementById("expBtn");
  if (expBtn) {
    const lab = document.createElement("label"); lab.className = expBtn.className; lab.id = "impL"; lab.hidden = true;
    lab.innerHTML = `<span>นำเข้าข้อมูล (JSON)</span><input type="file" accept=".json,application/json" multiple hidden>`;
    const grp = document.createElement("span"); grp.style.cssText = "display:inline-flex;gap:8px;align-items:center;flex-wrap:wrap;margin-left:auto";
    expBtn.replaceWith(grp); grp.append(expBtn, lab);
    const sync = () => { lab.hidden = expBtn.hidden || !(main.state.editor && sec.state.editor); };
    new MutationObserver(sync).observe(expBtn, { attributes: true, attributeFilter: ["hidden"] }); sync();
    const span = lab.querySelector("span"), inp = lab.querySelector("input");
    inp.addEventListener("change", async () => {
      const files = [...inp.files]; inp.value = ""; if (!files.length || lab.dataset.busy) return; lab.dataset.busy = "1";
      try { const r = await importFiles(files, (i, n) => { span.textContent = `กำลังนำเข้า ${i}/${n}…`; }); span.textContent = r.fail ? `นำเข้าไม่สำเร็จ ${r.fail} รายการ · ลองใหม่` : `นำเข้าครบ ${r.n} รายการแล้ว`; }
      catch (e) { console.error("CAMQ import", e); span.textContent = "นำเข้าไม่สำเร็จ · " + String(e.message || e).slice(0, 80); }
      delete lab.dataset.busy; setTimeout(() => { span.textContent = "นำเข้าข้อมูล (JSON)"; }, 8000);
    });
  }
  async function importFiles(files, progress) {
    const merged = {};
    for (const f of files) {
      const o = JSON.parse(await f.text()), src = o && o.collections && typeof o.collections === "object" ? o.collections : o;
      for (const col of MAIN_COLS.concat(SECRET_COLS)) {
        const v = src && src[col]; if (!v) continue; const m = merged[col] ??= {};
        const put = (id, d) => { if (id == null || !d || typeof d !== "object") return; const { id: _x, ...data } = d; m[String(id)] = data; };
        if (Array.isArray(v)) v.forEach(x => x && put(x.id ?? x.key, x.data && typeof x.data === "object" && !Array.isArray(x.data) ? x.data : x));
        else for (const id in v) put(id, v[id] && v[id].data && typeof v[id].data === "object" && Object.keys(v[id]).every(k => ["data", "version", "updatedAt", "id"].includes(k)) ? v[id].data : v[id]);
      }
    }
    const sh = merged.shoots ??= {};
    for (const a of Object.values(merged.archive || {})) if (a && a.rows) for (const id in a.rows) if (!(id in sh)) sh[id] = a.rows[id];
    const ar = merged.archive = {}, live = new Set(main.docs("shoots").map(x => x.id));
    for (const a of main.docs("archive")) if (a.rows) ar[a.id] = { rows: { ...a.rows } }; // keep what is there; the file adds to it
    for (const id of Object.keys(sh)) { const d = sh[id]; if (d.del || !/^\d{4}-/.test(d.d || "") || d.d >= CUT_DAY) continue; (ar["y" + d.d.slice(0, 4)] ??= { rows: {} }).rows[id] = d; if (!live.has(id)) delete sh[id]; }
    const jobs = [];
    for (const col of ["tplpart", "idcpart", "whtpart", "tpl", "idc", "wht", "people", "crew", "archive", "shoots"]) for (const id in merged[col] || {}) jobs.push([col, id, merged[col][id]]);
    let fail = 0, i = 0;
    for (const [col, id, data] of jobs) {
      progress(++i, jobs.length);
      try { const st = storeOf(col); if (col === "shoots" && data.del) await db.doc("shoots/" + id).delete(); else if (col === "crew") await db.doc("crew/" + id).set(data); else await st.change(col, id, h => h && JSON.stringify(h) === JSON.stringify(data) ? h : data); }
      catch (e) { fail++; console.error("CAMQ import", col, id, e); }
    }
    return { n: jobs.length, fail };
  }

  main.start(); if (split) sec.start(); publishAll();
  return () => { dead = true; dropFonts(); main.dispose(); if (split) sec.dispose(); SR.innerHTML = ""; };
}

const ICON = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#8b41f2"/><path d="M12 4.5l2 4.9 5.3.4-4 3.4 1.3 5.2-4.6-2.8-4.6 2.8 1.3-5.2-4-3.4 5.3-.4z" fill="#41FFA7"/></svg>');

export function apply(ctx) {
  const React = ctx.react;
  function QueuePage() {
    const ref = React.useRef(null);
    React.useEffect(() => mountQueue(ref.current, ctx.relay), []);
    return React.createElement("div", { ref, style: { width: "100%", height: "100%", minWidth: 0, minHeight: 0, flex: "1 1 auto" } });
  }
  ctx.pages.register({ id: "queue", title: "Cameraman Queue", primary: true, layout: "workspace", icon: ICON, component: QueuePage });
}
