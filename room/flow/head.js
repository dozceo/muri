// Runs before the diagram app when it lives on the desk. Talks to the room, and where the page has no storage of its own
// (the web version keeps it in a sealed frame), keeps its projects, versions and notes through the room.
(() => {
  const P = window.parent; let own = false; try { own = location.origin !== 'null' && /^room:/.test(location.protocol) && !!localStorage; } catch (e) { own = false; }
  let seq = 0; const wait = new Map();
  const say = (op, data) => P.postMessage({ source: 'flow', op, ...data }, '*');
  const rpc = (op, data, onPart) => new Promise((res, rej) => { const id = ++seq; wait.set(id, { res, rej, onPart }); say(op, { id, ...data }); });
  const M = (window.__muri = { rpc, say, own, on: null });
  addEventListener('message', (e) => {
    const m = e.data; if (e.source !== P || !m || m.source !== 'muri') return;
    if (!m.id) return M.on?.(m); const w = wait.get(m.id); if (!w) return; if (m.part !== undefined) return w.onPart?.(m.part);
    wait.delete(m.id); if (m.error) w.rej(Object.assign(new Error(m.error), { code: m.code })); else w.res(m.data);
  });
  if (own) return;
  /* small settings, chat history: read at once, saved a moment later */
  const box = (o, save) => ({ getItem: (k) => (Object.hasOwn(o, k) ? o[k] : null), setItem: (k, v) => { o[k] = String(v); save?.(); }, removeItem: (k) => { delete o[k]; save?.(); }, clear: () => { for (const k in o) delete o[k]; save?.(); }, key: (i) => Object.keys(o)[i] ?? null, get length() { return Object.keys(o).length; } });
  const ls = window.__muriLS || {}; let t = 0; const L = box(ls, () => { clearTimeout(t); t = setTimeout(() => { const c = {}; for (const k in ls) if (!/geminiKey|token|secret/i.test(k)) c[k] = ls[k]; say('ls', { data: c }); }, 400); });
  const names = new Proxy(L, { ownKeys: () => Object.keys(ls), getOwnPropertyDescriptor: (_, k) => (Object.hasOwn(ls, k) ? { value: ls[k], enumerable: true, configurable: true, writable: true } : undefined) }); // Object.keys(localStorage) works too
  for (const [n, v] of [['localStorage', names], ['sessionStorage', box({})]]) try { Object.defineProperty(window, n, { value: v, configurable: true }); } catch (e) { /* the browser's own stays */ }
  /* the part of IndexedDB that the diagram app uses */
  const later = (fn) => setTimeout(fn, 0);
  function open(name) {
    const req = { result: null, error: null }; const defs = {}, data = {};
    const db = { name, objectStoreNames: { contains: (n) => n in defs }, close() {}, createObjectStore(n, o) { defs[n] = { key: o.keyPath, idx: {} }; data[n] = new Map(); return { createIndex: (i, p) => { defs[n].idx[i] = p; } }; },
      transaction(list, mode) {
        const tx = { error: null }; let open_ = 0, done = false; const end = () => { if (!open_ && !done) { done = true; tx.oncomplete?.({ target: tx }); } };
        const run = (fn) => { const r = { result: undefined, error: null }; open_++; later(() => { try { r.result = fn(); } catch (e) { r.error = tx.error = e; } if (r.error) r.onerror?.({ target: r }); else r.onsuccess?.({ target: r }); open_--; later(end); }); return r; };
        const copy = (v) => (v === undefined ? v : structuredClone(v)); const all = (n, f) => [...data[n].values()].filter(f || (() => true)).map(copy);
        tx.objectStore = (n) => ({ get: (k) => run(() => copy(data[n].get(k))), getAll: () => run(() => all(n)), put: (v) => { const c = structuredClone(v), k = c[defs[n].key]; return run(() => { data[n].set(k, c); rpc('db-put', { db: name, store: n, key: String(k), value: c }).catch(() => {}); return k; }); }, delete: (k) => run(() => { data[n].delete(k); rpc('db-del', { db: name, store: n, key: String(k) }).catch(() => {}); }), clear: () => run(() => { for (const k of data[n].keys()) rpc('db-del', { db: name, store: n, key: String(k) }).catch(() => {}); data[n].clear(); }), index: (i) => ({ getAll: (q) => run(() => all(n, (v) => v[defs[n].idx[i]] === q)) }) });
        later(() => later(end)); return tx;
      } };
    later(async () => { req.result = db; req.onupgradeneeded?.({ target: req }); try { const had = await rpc('db-load', { db: name }); for (const [n, k, v] of had || []) if (data[n]) data[n].set(v[defs[n].key] ?? k, v); } catch (e) { /* starts empty */ } req.onsuccess?.({ target: req }); });
    return req;
  }
  try { Object.defineProperty(window, 'indexedDB', { value: { open }, configurable: true }); } catch (e) { /* the browser's own stays */ }
})();
