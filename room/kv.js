// Documents that follow you between devices: rooms, whiteboards, blueprints, things on the shelf, settings.
// Always saved in this browser first. Then synced through one of:
//   claude    the page on claude.ai: your private space in this page's database
//   supabase  the hosted website and the Windows app: signed in with your own account
import conf from './config.js';

const LS = 'muri.doc.';
const cache = new Map(); const subs = [];
const now = () => Date.now();
function read(key) {
  if (cache.has(key)) return cache.get(key);
  let d = null; try { d = JSON.parse(localStorage.getItem(LS + key) || 'null'); } catch (e) { /* no storage */ }
  cache.set(key, d); return d;
}
function write(key, d) { cache.set(key, d); try { localStorage.setItem(LS + key, JSON.stringify(d)); return true; } catch (e) { return false; } }
export function get(key, def = null) { const d = read(key); return d ? d.v : def; }
export function fresh() { cache.clear(); } // another window of the app may have written since
export function stamp(key) { const d = read(key); return d ? d.t : 0; }
export function set(key, v) { const d = { v, t: now() }; const ok = write(key, d); queue(key); return ok; }
export function on(fn) { subs.push(fn); return () => subs.splice(subs.indexOf(fn), 1); }
export function keys(prefix = '') { const out = new Set([...cache.keys()].filter((k) => cache.get(k))); try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(LS)) out.add(k.slice(LS.length)); } } catch (e) { /* no storage */ } return [...out].filter((k) => k.startsWith(prefix)); }

// Lists edited on two devices merge item by item ({items:{id:{...,t}}}); everything else: newest wins.
export function mergeDocs(a, b) {
  if (!a) return b; if (!b) return a;
  const [o, n] = a.t <= b.t ? [a, b] : [b, a];
  if (!o.v?.items || !n.v?.items) return n;
  const items = { ...o.v.items };
  for (const id in n.v.items) if (!items[id] || (n.v.items[id].t || 0) >= (items[id].t || 0)) items[id] = n.v.items[id];
  return { v: { ...o.v, ...n.v, items }, t: n.t };
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function incoming(key, d) { // a newer copy from another device
  const mine = read(key); const m = mergeDocs(mine, d);
  const changed = !mine || !same(mine.v, m.v);
  if (changed) { write(key, m); subs.forEach((f) => { try { f(key, m.v); } catch (e) { console.error(e); } }); }
  if (!same(d.v, m.v)) queue(key);
}

/* ---------------- sync ---------------- */
let remote = null; const dirty = new Set(); let timer = 0, busy = false;
export const status = { kind: 'local', state: 'off', msg: '', at: 0 };
const statusSubs = []; export function onStatus(fn) { statusSubs.push(fn); }
function setStatus(p) { Object.assign(status, p); statusSubs.forEach((f) => f(status)); }
function queue(key) { dirty.add(key); clearTimeout(timer); timer = setTimeout(flush, 900); }
async function flush() {
  if (!remote || busy || !dirty.size) return;
  busy = true; setStatus({ state: 'saving' });
  const list = [...dirty]; dirty.clear();
  for (const k of list) {
    const d = read(k); if (!d) continue;
    try { await remote.put(k, d); setStatus({ state: 'ok', msg: '', at: now() }); }
    catch (e) {
      const code = e?.code || ''; const retry = !['invalid_argument', 'quota_exceeded', 'too_big'].includes(code);
      if (retry) dirty.add(k);
      setStatus({ state: 'error', msg: code === 'too_big' || code === 'quota_exceeded' ? 'One board is too full to sync. Start a new one.' : String(e?.message || e) });
    }
  }
  busy = false;
  if (dirty.size) { clearTimeout(timer); timer = setTimeout(flush, status.state === 'error' ? 15000 : 900); }
}
function start(r, kind) {
  remote = r; setStatus({ kind, state: 'ok', msg: '', at: now() });
  r.watch((key, d) => incoming(key, d), () => { // first full read has arrived: send up what only this device has
    keys().forEach((k) => { if (!r.seen.has(k)) dirty.add(k); }); clearTimeout(timer); timer = setTimeout(flush, 600);
  });
}

/* ---- claude.ai ---- */
async function connectClaude() {
  if (!window.claude?.use) return false;
  const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
  if (!db || !user) return false;
  const uid = await user.id(); if (!uid) return false;
  const col = db.collection('data/users/' + uid); const seen = new Set();
  const id = (k) => k.replace(/[^A-Za-z0-9_.~:@+-]/g, '_');
  start({
    seen,
    put: async (k, d) => { const s = JSON.stringify(d.v); if (s.length > 235000) throw { code: 'too_big' }; seen.add(k); await col.doc(id(k)).set({ k, v: s, t: d.t }); },
    watch: (cb, first) => {
      let done = false;
      col.onSnapshot((snap) => {
        snap.docChanges().forEach((c) => { if (c.type === 'removed') return; const x = c.doc.data(); if (!x || typeof x.k !== 'string' || typeof x.v !== 'string') return; seen.add(x.k); try { cb(x.k, { v: JSON.parse(x.v), t: Number(x.t) || 0 }); } catch (e) { /* not ours */ } });
        if (!snap.metadata.fromCache && !done) { done = true; first(); }
      }, (e) => setStatus({ state: 'error', msg: 'Sync stopped (' + (e?.code || 'unknown') + '). Your changes stay on this device.' }));
    },
  }, 'claude');
  return true;
}
// A file kept in your private space (The diagram app), saved there in gzip pieces.
export async function privateFile(name) {
  if (!window.claude?.use) return null;
  const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); if (!db || !user) return null;
  const uid = await user.id(); if (!uid) return null;
  const base = db.collection('data/users/' + uid + '/files/' + name);
  const snap = await base.orderBy('n').get(); if (snap.empty) return null;
  const b64 = snap.docs.map((d) => d.data().b).join(''); const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
}

/* ---- Supabase (hosted website, Windows app) ---- */
const SESS = 'muri.session'; let sess = null;
try { sess = JSON.parse(localStorage.getItem(SESS) || 'null'); } catch (e) { /* no storage */ }
export const canSignIn = !!(conf.supabaseUrl && conf.publishableKey);
export const signedIn = () => (sess ? sess.email : '');
function keep(j) { sess = j ? { a: j.access_token, r: j.refresh_token, exp: now() + (j.expires_in - 60) * 1000, email: j.user?.email || sess?.email || '' } : null; try { if (sess) localStorage.setItem(SESS, JSON.stringify(sess)); else localStorage.removeItem(SESS); } catch (e) { /* no storage */ } }
async function auth(grant, body) {
  const r = await fetch(conf.supabaseUrl + '/auth/v1/token?grant_type=' + grant, { method: 'POST', headers: { apikey: conf.publishableKey, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => { throw Object.assign(new Error('Can’t reach the server. Check your internet and try again.'), { status: 0 }); });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.msg || j.error_description || 'Sign-in failed'), { status: r.status }); keep(j); return j;
}
let refreshing = null;
export async function token() {
  if (!sess) return ''; if (sess.exp > now()) return sess.a;
  refreshing = refreshing || auth('refresh_token', { refresh_token: sess.r }).catch((e) => { if (e.status === 400 || e.status === 401) { keep(null); setStatus({ kind: 'local', state: 'off', msg: 'Sign in again to keep syncing.' }); } }).finally(() => { refreshing = null; });
  await refreshing; return sess ? sess.a : '';
}
export async function signIn(email, password) { await auth('password', { email, password }); try { await connectSupabase(true); } catch (e) { keep(null); throw e; } }
export function signOut() { keep(null); remote = null; setStatus({ kind: 'local', state: 'off', msg: '' }); }
async function call(path, opt = {}) {
  const r = await fetch(conf.supabaseUrl + '/functions/v1/bench-api' + path, { ...opt, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (await token()), ...(opt.headers || {}) } });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status); return j;
}
async function connectSupabase(strict) {
  if (!canSignIn || !sess) return false;
  const seen = new Set(); let since = 0, cb = null;
  const pull = async () => { const rows = await call('/state?since=' + Math.max(0, since - 2000)); rows.forEach((x) => { seen.add(x.key); since = Math.max(since, Number(x.s) || 0); cb && cb(x.key, { v: x.value, t: Number(x.t) }); }); };
  if (strict) await call('/state?since=' + now());
  start({ seen, put: async (k, d) => { seen.add(k); await call('/state', { method: 'PUT', body: JSON.stringify([{ key: k, value: d.v, t: d.t }]) }); },
    watch: async (fn, first) => {
      cb = fn; const safe = () => pull().then(() => { if (status.state === 'error') setStatus({ state: 'ok', msg: '' }); }).catch((e) => setStatus({ state: 'error', msg: String(e.message || e) }));
      await safe(); first(); setInterval(() => { if (!document.hidden && remote) safe(); }, 20000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden && remote) safe(); });
    } }, 'supabase');
  return true;
}
export async function connect() {
  try { if (await connectClaude()) return; } catch (e) { console.warn('claude sync', e); }
  try { await connectSupabase(false); } catch (e) { setStatus({ state: 'error', msg: String(e.message || e) }); }
}
addEventListener('pagehide', () => { flush(); });
