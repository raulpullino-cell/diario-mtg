// Sincronização opcional via Firebase (login Google + Firestore Lite). Empacotado em sync.js por _build/build-sync.sh.
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup, reauthenticateWithPopup, signOut, deleteUser, onAuthStateChanged } from "firebase/auth";
import { getFirestore, collection, doc, getDocs, query, where, writeBatch } from "firebase/firestore/lite";

const SK = "mtg-sync-v1";
const COLS = ["matches", "lists", "imported"];
const MARGIN = 10 * 60 * 1000; // folga para relógios diferentes entre aparelhos
const keyOf = (c, id) => c + "|" + id;
const docId = k => encodeURIComponent(k).replace(/%/g, "~").replace(/^\.+$/, "_");

export const readState = () => { try { return Object.assign({ uid: "", meta: {}, tomb: {}, lastPull: 0, pushed: 0 }, JSON.parse(localStorage.getItem(SK) || "{}")); } catch { return { uid: "", meta: {}, tomb: {}, lastPull: 0, pushed: 0 }; } };
const writeState = s => { try { localStorage.setItem(SK, JSON.stringify(s)); } catch {} };

// Núcleo puro (testado em node): decide o que baixar e o que enviar, por registro, "último a escrever vence".
// local: Map chave -> registro; st: estado; remote: Map chave -> {u, del, data}; full: se baixou tudo.
export function plan(local, st, remote, full) {
  const apply = [], push = [], conflicts = [];
  const stampOf = k => st.meta[k] ?? (local.has(k) ? 1 : 0);
  for (const [k, rec] of local) {
    const lu = stampOf(k), r = remote.get(k);
    if (!r) { if (full || lu > st.pushed) push.push({ k, u: lu, rec }); continue; }
    if (lu > r.u) push.push({ k, u: lu, rec });
    else if (r.u > lu) { if (r.del) apply.push({ k, del: true, u: r.u }); else apply.push({ k, rec: r.data, u: r.u }); if (lu > st.pushed && lu > 1) conflicts.push(k); }
  }
  for (const [k, tu] of Object.entries(st.tomb)) {
    if (local.has(k)) continue;
    const r = remote.get(k);
    if (!r) { if (!full && tu > st.pushed) push.push({ k, u: tu, del: true }); continue; }
    if (tu > r.u) push.push({ k, u: tu, del: true });
    else if (r.u > tu && !r.del) apply.push({ k, rec: r.data, u: r.u });
  }
  for (const [k, r] of remote) {
    if (local.has(k) || st.tomb[k] != null) continue;
    if (!r.del) apply.push({ k, rec: r.data, u: r.u });
  }
  return { apply, push, conflicts };
}

let app, auth, fs, cfg, listeners = new Set(), running = false, again = false, timer = null;
let bridge; // window.DiarioMTG

function setup() {
  cfg = window.MTG_FIREBASE;
  if (!cfg) throw new Error("not-configured");
  if (!app) { app = initializeApp(cfg); auth = getAuth(app); fs = getFirestore(app); }
}
const emit = o => listeners.forEach(f => { try { f(o); } catch {} });
const recs = uid => collection(fs, "users", uid, "records");

function snapshotLocal() {
  const d = bridge.data(), m = new Map();
  for (const c of COLS) for (const x of d[c]) m.set(keyOf(c, x.id), { col: c, ...x });
  m.set(keyOf("meta", "profile"), { col: "meta", id: "profile", name: d.profile?.name || "" });
  return m;
}
const strip = ({ col, ...rest }) => rest;

export async function syncNow() {
  if (running) { again = true; return; }
  const user = auth?.currentUser; if (!user) return;
  running = true; emit({ state: "syncing" });
  const start = Date.now();
  try {
    const st = readState(), full = st.uid !== user.uid || !st.lastPull;
    if (full) { st.lastPull = 0; st.pushed = 0; }
    const q = full ? recs(user.uid) : query(recs(user.uid), where("u", ">", Math.max(0, st.lastPull - MARGIN)));
    const snap = await getDocs(q);
    const remote = new Map();
    snap.forEach(s => { const x = s.data(); try { remote.set(keyOf(x.col, x.rid), { u: x.u, del: !!x.del, data: x.del ? null : JSON.parse(x.data) }); } catch {} });
    const local = snapshotLocal();
    const { apply, push, conflicts } = plan(local, st, remote, full);
    if (apply.length) bridge.applyRemote(apply.map(a => { const [col, ...r] = a.k.split("|"); return a.del ? { col, id: r.join("|"), del: true } : { col, id: r.join("|"), rec: strip(a.rec) }; }));
    for (const a of apply) { if (a.del) { delete st.meta[a.k]; st.tomb[a.k] = a.u; } else { st.meta[a.k] = a.u; delete st.tomb[a.k]; } }
    for (let i = 0; i < push.length; i += 400) {
      const b = writeBatch(fs);
      for (const p of push.slice(i, i + 400)) {
        const [col, ...r] = p.k.split("|");
        b.set(doc(recs(user.uid), docId(p.k)), { col, rid: r.join("|"), u: p.u, del: !!p.del, data: p.del ? "" : JSON.stringify(strip(p.rec)) });
        if (!p.del) st.meta[p.k] = p.u;
      }
      await b.commit();
    }
    for (const k of local.keys()) if (st.meta[k] == null) st.meta[k] = remote.get(k)?.u ?? 1;
    const cur = readState(); // mudanças feitas durante a sincronização continuam "sujas"
    for (const [k, v] of Object.entries(cur.meta)) if (v > start) st.meta[k] = v;
    for (const [k, v] of Object.entries(cur.tomb)) if (v > start) st.tomb[k] = v;
    st.uid = user.uid; st.lastPull = start; st.pushed = start;
    writeState(st);
    emit({ state: "ok", at: Date.now(), down: apply.length, up: push.length, conflicts: conflicts.length });
  } catch (e) {
    emit({ state: "error", error: e?.code || e?.message || String(e) });
  } finally { running = false; if (again) { again = false; schedule(1500); } }
}
export function schedule(ms = 4000) { if (!auth?.currentUser) return; clearTimeout(timer); timer = setTimeout(() => { if (navigator.onLine) syncNow(); else emit({ state: "offline" }); }, ms); }

export function onStatus(f) { listeners.add(f); return () => listeners.delete(f); }
export function currentUser() { return auth?.currentUser ? { email: auth.currentUser.email, name: auth.currentUser.displayName } : null; }

export async function start(b) {
  bridge = b; setup();
  window.addEventListener("online", () => schedule(500));
  document.addEventListener("visibilitychange", () => { if (!document.hidden) schedule(1000); });
  window.addEventListener("mtg-changed", () => schedule());
  await new Promise(res => { const un = onAuthStateChanged(auth, u => { un(); res(u); }); });
  emit({ state: auth.currentUser ? "in" : "out", user: currentUser() });
  if (auth.currentUser) schedule(300);
}

export async function login() {
  setup();
  const cred = await signInWithPopup(auth, new GoogleAuthProvider());
  const st = readState();
  if (st.uid && st.uid !== cred.user.uid && bridge.hasData()) {
    const merge = window.confirm("Este aparelho tem dados de outra conta.\n\nOK: juntar esses dados à conta que você acabou de entrar.\nCancelar: apagar os dados deste aparelho e usar só os da conta nova.");
    if (!merge) { bridge.clearLocal(); st.meta = {}; st.tomb = {}; }
  }
  st.uid = cred.user.uid; st.lastPull = 0; st.pushed = 0; writeState(st);
  emit({ state: "in", user: currentUser() });
  await syncNow();
}
export async function logout() {
  await signOut(auth);
  const st = readState(); st.uid = ""; st.lastPull = 0; st.pushed = 0; writeState(st);
  emit({ state: "out" });
}
// Apaga tudo da nuvem e a conta. Os dados deste aparelho permanecem.
export async function eraseAccount() {
  const user = auth.currentUser; if (!user) return;
  const wipe = async () => {
    const snap = await getDocs(recs(user.uid)); const ds = []; snap.forEach(s => ds.push(s.ref));
    for (let i = 0; i < ds.length; i += 400) { const b = writeBatch(fs); ds.slice(i, i + 400).forEach(r => b.delete(r)); await b.commit(); }
  };
  await wipe();
  try { await deleteUser(user); }
  catch (e) { if (e?.code === "auth/requires-recent-login") { await reauthenticateWithPopup(user, new GoogleAuthProvider()); await deleteUser(auth.currentUser); } else throw e; }
  await wipe().catch(() => {}); // por segurança, caso algo tenha sido gravado no meio
  const st = readState(); st.uid = ""; st.lastPull = 0; st.pushed = 0; writeState(st);
  emit({ state: "out", erased: true });
}
