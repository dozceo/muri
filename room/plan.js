// A blueprint, unrolled: the roll leaves the crate, lands on the bench, unrolls, and the diagram app runs on the paper.
// Each blueprint keeps its own drawing. Full screen lifts the paper off the bench and back.
import * as THREE from 'three';
import * as kv from './kv.js';
import conf from './config.js';
import { APP, lsGet, lsSet, saveBlueprint, removeBlueprint, store } from './data.js';
import { ask, canAsk, claudeUrl } from './brain.js';

const $ = (s) => document.querySelector(s);
export const SHEET = { L: 1.66, D: 0.76 }; const N = 96;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/* ---------- The diagram app: where the app comes from, and the small changes that let it live on the paper ---------- */
const FILE_DB = 'muri-files';
function idb(mode, fn) { return new Promise((res) => { try { const r = indexedDB.open(FILE_DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onerror = () => res(null); r.onsuccess = () => { const tx = r.result.transaction('f', mode); const q = fn(tx.objectStore('f')); tx.oncomplete = () => res(q?.result ?? true); tx.onerror = () => res(null); }; } catch (e) { res(null); } }); }
let appHtml = null;
export async function flowApp() {
  if (appHtml) return appHtml; let h = null;
  if (APP?.diagrams) h = await APP.diagrams().catch(() => null);
  if (!h && conf.diagrams) h = await fetch('apps/diagrams.html').then((r) => (r.ok ? r.text() : null)).catch(() => null);
  if (!h) h = await idb('readonly', (s) => s.get('diagrams'));
  if (typeof h !== 'string') h = null; // nothing saved here yet: fetch your private copy
  if (!h) { h = await kv.privateFile('diagrams').catch(() => null); if (h) idb('readwrite', (s) => s.put(h, 'diagrams')); }
  return (appHtml = typeof h === 'string' && h ? h : null);
}
export async function setFlowApp(text) { if (!/const EXTERNAL_MODE/.test(text)) throw new Error('That file isn’t a diagram app Muri knows.'); appHtml = text; await idb('readwrite', (s) => s.put(text, 'diagrams')); }
const PAPER = `:root:root{color-scheme:dark;--canvas:#1c4c8a;--grid-dot:rgba(255,255,255,.2);--edge:#bcd3f7;--edge-strong:#fff;--window:#173f74;--surface:#245a9f;--surface-2:#1d4d8c;--label:#fff;--label-2:#cfe0fb;--label-3:#a9c5ee;--label-4:#7fa3d6;--sep:rgba(255,255,255,.2);--sep-strong:rgba(255,255,255,.32);--fill:rgba(255,255,255,.18);--fill-2:rgba(255,255,255,.11);--fill-3:rgba(255,255,255,.07);--accent:#ffd166;--accent-hover:#ffdc8a;--accent-soft:rgba(255,209,102,.2);--accent-ring:rgba(255,209,102,.45);--on-accent:#17365f;--material:rgba(23,63,116,.9);--material-strong:rgba(23,63,116,.96);--block-shadow:0 0 0 1.5px rgba(255,255,255,.75);--block-shadow-hover:0 0 0 2px #fff,0 8px 20px rgba(0,0,0,.25);--pop-shadow:0 0 0 1px rgba(255,255,255,.25),0 14px 40px rgba(0,0,0,.4)}@media (max-width:1480px){.toolbar .tb-btn span.lbl{display:none}.toolbar .search-pill{width:150px}}*,*::before,*::after{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}`;
// The diagram app runs whole: its projects, versions, notes, 3D, AI and exports. In the app it has an address of its own (room://flow);
// on the web it runs in a sealed frame and keeps its files through the room. flow/head.js and flow/link.js connect the two.
const IN_APP = !!APP && location.protocol === 'room:'; let parts = null;
async function compose(html) {
  parts = parts || (await Promise.all(['flow/head.js', 'flow/link.js'].map((u) => fetch(u).then((r) => { if (!r.ok) throw new Error('The diagram app could not start.'); return r.text(); }))));
  const h = html.replace(/<head[^>]*>/i, (m) => m + '<script>window.__muriLS=' + JSON.stringify(lsGet('fb.ls', {})).replace(/</g, '\\u003c') + '<\/script><script>' + parts[0] + '<\/script>'); const i = h.lastIndexOf('</body>'); return h.slice(0, i) + '<script>' + parts[1] + '<\/script>' + h.slice(i);
}
/* projects, versions and notes of the web version */
function files(fn, mode) { return new Promise((res, rej) => { const r = indexedDB.open('muri-flow', 1); r.onupgradeneeded = () => r.result.createObjectStore('r'); r.onerror = () => rej(r.error); r.onsuccess = () => { const tx = r.result.transaction('r', mode), q = fn(tx.objectStore('r')); tx.oncomplete = () => { r.result.close(); res(q?.result); }; tx.onerror = () => rej(tx.error); }; }); }
const fkey = (m) => [m.db, m.store, m.key].join('|');

/* ---------- the drawing on the paper before (or without) the diagram app ---------- */
export function parseMermaid(mm) {
  const nodes = new Map(), edges = []; const node = (tok) => { const m = tok.trim().match(/^([\w-]+)\s*(?:\[\(?"?([^\]\)"]*)"?\)?\]|\(+"?([^)"]*)"?\)+|\{+"?([^}"]*)"?\}+)?/); if (!m) return null; const l = m[2] || m[3] || m[4]; if (!nodes.has(m[1]) || l) nodes.set(m[1], l || nodes.get(m[1]) || m[1]); return m[1]; };
  (mm || '').split('\n').forEach((line) => { if (/^\s*(flowchart|graph|subgraph|end|style|classDef|class|linkStyle|%%|direction|click)\b/.test(line) || !line.trim()) return; const p = line.replace(/\|[^|]*\|/g, '').split(/\s*(?:<?-{2,}>?|-\.+->?|={2,}>?)\s*/).filter(Boolean); let prev = []; p.forEach((part) => { const ids = part.split('&').map(node).filter(Boolean); prev.forEach((a) => ids.forEach((b) => edges.push([a, b]))); prev = ids; }); });
  const depth = new Map([...nodes.keys()].map((k) => [k, 0])); for (let r = 0; r < 24; r++) edges.forEach(([a, b]) => { if (depth.get(b) <= depth.get(a) && depth.get(a) < 12) depth.set(b, depth.get(a) + 1); });
  const cols = []; nodes.forEach((l, id) => { const d = depth.get(id); (cols[d] = cols[d] || []).push(id); }); return { nodes, edges, cols: cols.filter(Boolean) };
}
export function planCanvas(bp) {
  const c = document.createElement('canvas'); c.width = 1660; c.height = 760; const x = c.getContext('2d'); x.fillStyle = '#1c4c8a'; x.fillRect(0, 0, 1660, 760);
  for (let i = 0; i <= 1660; i += 20) { x.fillStyle = i % 100 ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.13)'; x.fillRect(i, 0, 1, 760); } for (let i = 0; i <= 760; i += 20) { x.fillStyle = i % 100 ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.13)'; x.fillRect(0, i, 1660, 1); }
  x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = 3; x.strokeRect(24, 24, 1612, 712); x.strokeRect(1230, 646, 406, 90); x.fillStyle = '#fff'; x.font = '700 30px "Space Grotesk"'; x.fillText((bp.title || '').slice(0, 24), 1250, 688); x.font = '500 20px "Space Grotesk"'; x.fillStyle = '#cfe0fb'; x.fillText((bp.project || '').slice(0, 34), 1250, 718);
  const g = parseMermaid(bp.mermaid); if (!g.nodes.size) { x.font = '500 30px "Space Grotesk"'; x.fillText('Nothing drawn yet.', 90, 120); return c; }
  const pos = new Map(); const cw = 1480 / g.cols.length; g.cols.forEach((ids, i) => ids.forEach((id, j) => pos.set(id, { x: 90 + cw * i + cw / 2, y: 60 + (560 / ids.length) * (j + 0.5) }))); const bw = Math.min(260, cw * 0.72), bh = 74;
  x.strokeStyle = '#dbe8ff'; x.lineWidth = 3; g.edges.forEach(([a, b]) => { const A = pos.get(a), B = pos.get(b); if (!A || !B) return; const x0 = A.x + bw / 2, x1 = B.x - bw / 2 - 12; x.beginPath(); x.moveTo(x0, A.y); x.bezierCurveTo((x0 + x1) / 2, A.y, (x0 + x1) / 2, B.y, x1, B.y); x.stroke(); x.beginPath(); x.moveTo(x1 + 12, B.y); x.lineTo(x1 - 3, B.y - 8); x.lineTo(x1 - 3, B.y + 8); x.fillStyle = '#dbe8ff'; x.fill(); });
  g.nodes.forEach((l, id) => { const p = pos.get(id); if (!p) return; x.fillStyle = '#245a9f'; x.strokeStyle = '#fff'; x.beginPath(); x.roundRect(p.x - bw / 2, p.y - bh / 2, bw, bh, 12); x.fill(); x.stroke(); x.fillStyle = '#fff'; x.textAlign = 'center'; let s = 26; do { x.font = `700 ${s--}px "Space Grotesk"`; } while (x.measureText(l).width > bw - 24 && s > 13); x.fillText(l, p.x, p.y + s * 0.36); x.textAlign = 'left'; }); return c;
}

/* ---------- a rectangle mapped onto four points of the screen ---------- */
function matrix(w, h, p) {
  const [a, b, c, d] = p; const dx1 = b.x - c.x, dx2 = d.x - c.x, dx3 = a.x - b.x + c.x - d.x, dy1 = b.y - c.y, dy2 = d.y - c.y, dy3 = a.y - b.y + c.y - d.y; const den = dx1 * dy2 - dx2 * dy1 || 1e-9; const g = (dx3 * dy2 - dx2 * dy3) / den, i = (dx1 * dy3 - dx3 * dy1) / den;
  const m = [b.x - a.x + g * b.x, d.x - a.x + i * d.x, a.x, b.y - a.y + g * b.y, d.y - a.y + i * d.y, a.y, g, i]; const f = (n) => (Math.abs(n) < 1e-10 ? 0 : n).toFixed(10);
  return `matrix3d(${f(m[0] / w)},${f(m[3] / w)},0,${f(m[6] / w)},${f(m[1] / h)},${f(m[4] / h)},0,${f(m[7] / h)},0,0,1,0,${f(m[2])},${f(m[5])},0,1)`;
}

export function createPlan({ group, at, mats, animate, project, kick, shadows, hooks }) {
  const g = new THREE.Group(); g.visible = false; group.add(g); const geo = new THREE.BufferGeometry(); const P = new Float32Array((N + 1) * 6), Nn = new Float32Array((N + 1) * 6), U = new Float32Array((N + 1) * 4); const I = [];
  for (let i = 0; i <= N; i++) { U.set([i / N, 0, i / N, 1], i * 4); if (i < N) { const a = i * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(U, 2)); geo.setIndex(I);
  const front = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, side: THREE.FrontSide }), back = new THREE.MeshStandardMaterial({ color: 0xc9dbf5, roughness: 0.85, side: THREE.BackSide }); const A = new THREE.Mesh(geo, front), B = new THREE.Mesh(geo, back); A.castShadow = A.receiveShadow = B.receiveShadow = true; A.frustumCulled = B.frustumCulled = false; g.add(A, B);
  const R0 = 0.034;
  function unroll(u) { for (let i = 0; i <= N; i++) { const s = (i / N) * SHEET.L; let x = s, y = 0.0015, nx = 0, ny = 1; if (s > u) { const a = (s - u) / R0; const r = R0 - Math.min(0.012, a * 0.00045); x = u + r * Math.sin(a); y = 0.0015 + R0 - r * Math.cos(a); nx = -Math.sin(a); ny = Math.cos(a); } else if (u >= SHEET.L - 0.001) { const e = Math.max(0, (s - SHEET.L + 0.07) / 0.07); y += e * e * 0.007; } for (const j of [0, 1]) { const o = (i * 2 + j) * 3; P[o] = x; P[o + 1] = y; P[o + 2] = j ? -SHEET.D / 2 : SHEET.D / 2; Nn[o] = nx; Nn[o + 1] = ny; Nn[o + 2] = 0; } } geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true; }
  const weights = new THREE.Group(); g.add(weights); const wt = (x, z) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.023, 0.022, 28), mats.brass); m.position.set(x, 0.012, z); m.castShadow = true; weights.add(m); }; wt(0.03, -SHEET.D / 2 + 0.03); wt(0.03, SHEET.D / 2 - 0.03); wt(SHEET.L - 0.03, -SHEET.D / 2 + 0.03); wt(SHEET.L - 0.03, SHEET.D / 2 - 0.03);
  const frame = $('#flowframe'), bar = $('#planbar'); const S = { bp: null, open: false, ready: false, full: false, busy: false, k: 0, up: false, booted: false, live: false, home: false, pid: null };
  const base = { w: 1440, h: 640 }; const corner = new THREE.Vector3();
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches; const dur = (n) => (reduce() ? 1 : n);
  const io = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

  function corners() { const m = 0.025; return [[m, -SHEET.D / 2 + m], [SHEET.L - m, -SHEET.D / 2 + m], [SHEET.L - m, SHEET.D / 2 - m], [m, SHEET.D / 2 - m]].map(([x, z]) => { corner.set(x, 0.004, z); g.localToWorld(corner); return project(corner); }); }
  const TOP = () => (document.body.classList.contains('narrow') ? 52 : 46);
  // the page is laid out at the size it has on the paper, so text stays sharp
  const small = () => innerWidth < 760;
  function measure() { if (small()) { base.w = innerWidth; base.h = innerHeight - TOP(); return; } const c = corners(), w = (c[1].x - c[0].x + c[2].x - c[3].x) / 2, h = (c[3].y - c[0].y + c[2].y - c[1].y) / 2; if (!(w > 50 && h > 50)) return; base.w = Math.round(Math.max(1200, Math.min(2560, w))); base.h = Math.round((base.w * h) / w); }
  let mt = 0; addEventListener('resize', () => { clearTimeout(mt); mt = setTimeout(() => { if (S.open && S.live && !S.full) { measure(); place(); send({ type: 'fit' }); } }, 260); });
  function place() {
    if (!S.open || !S.live) { frame.classList.remove('on'); return; }
    if (S.k >= 1) { Object.assign(frame.style, { width: innerWidth + 'px', height: innerHeight - TOP() + 'px', transform: `translateY(${TOP()}px)` }); return; }
    const c = corners(), f = [{ x: 0, y: TOP() }, { x: innerWidth, y: TOP() }, { x: innerWidth, y: innerHeight }, { x: 0, y: innerHeight }]; const e = io(S.k); const p = c.map((q, i) => ({ x: q.x + (f[i].x - q.x) * e, y: q.y + (f[i].y - q.y) * e }));
    Object.assign(frame.style, { width: base.w + 'px', height: base.h + 'px', transform: matrix(base.w, base.h, p) });
  }
  function full(on) {
    if (!S.live || S.busy) return; S.busy = true; S.full = on; const a = S.k, b = on ? 1 : 0; if (!on) S.k = 0.9999; document.body.classList.toggle('planfull', on); render();
    animate(dur(620), (k) => { S.k = a + (b - a) * k; if (!on && S.k >= 1) S.k = 0.9999; place(); }, 0, () => { S.k = b; S.busy = false; place(); send({ type: 'fit' }); });
  }
  const send = (m) => frame.contentWindow?.postMessage({ source: 'muri', ...m }, '*');
  const css = () => (lsGet('fb.paper', true) ? PAPER : ''); const bpOf = (pid) => store.blueprints.find((b) => 'bp-' + b.id === pid || kv.get('flow-' + b.id)?.id === pid); const pack = (b) => ({ id: b.id, title: b.title, mermaid: b.mermaid || '', rec: kv.get('flow-' + b.id) || null });
  async function boot() {
    if (S.up) { S.ready = false; if (S.home) send({ type: 'home' }); else send({ type: 'open', b: pack(S.bp) }); return render(); } // already running: just turn to the right project
    const html = await flowApp(); if (!S.open) return; if (!html) { S.live = false; S.need = true; render(); return; }
    if (small()) measure(); else { base.w = Math.max(1200, Math.round(innerWidth * 0.9)); base.h = Math.round(base.w * 0.43); } Object.assign(frame.style, { width: base.w + 'px', height: base.h + 'px' }); // its real size from the start, so its layout is right
    S.need = false; S.up = true; S.ready = false; frame.allow = 'clipboard-read; clipboard-write; fullscreen; publickey-credentials-get; publickey-credentials-create';
    try { const at = 'allow-scripts allow-popups allow-modals allow-downloads allow-forms'; if (IN_APP) { frame.setAttribute('sandbox', at + ' allow-same-origin'); frame.src = 'room://flow/'; } else { const page = await compose(html); frame.setAttribute('sandbox', at); frame.srcdoc = page; } } catch (x) { S.up = false; hooks.toast('The diagram app didn’t open', x.message); } render();
  }
  async function saved(m) { // every project in the diagram app is a roll in the crate
    let b = bpOf(m.pid), fresh = false; if (!b) { if (!m.blocks && m.pid !== S.pid) return; b = { ...(store.live ? {} : { id: 'b' + Date.now() }), title: m.name, project: '', link: '', note: '', mermaid: m.mermaid }; fresh = true; }
    const changed = fresh || b.title !== m.name || b.mermaid !== m.mermaid; const now = { ...b, title: m.name, mermaid: m.mermaid.length < 60000 ? m.mermaid : b.mermaid }; Object.assign(b, now);
    if (changed) { try { await saveBlueprint(b); } catch (x) { /* kept here, tried again on the next save */ } } if (!b.id) return; kv.set('flow-' + b.id, m.rec); if (m.pid === S.pid && !S.home) { S.bp = b; paint(); render(); } if (changed) hooks.changed(b);
  }
  addEventListener('message', async (e) => {
    const m = e.data; if (e.source !== frame.contentWindow || m?.source !== 'flow') return; const back = (data) => send({ id: m.id, data }), no = (x) => send({ id: m.id, error: x?.message || String(x), code: x?.code });
    try {
      if (m.op === 'hello') return back({ ai: await canAsk(), paper: css(), panels: innerWidth < 760 ? 0 : 2, open: S.home ? null : S.bp?.id, all: store.blueprints.map(pack) });
      if (m.op === 'lib') return back(await Promise.all(['flow/three.min.js', 'flow/anime.umd.min.js'].map((u) => fetch(u).then((r) => { if (!r.ok) throw new Error('missing'); return r.text(); }))));
      if (m.op === 'ai') return back(await ask([...(m.history || []).map((h) => `${h.role}: ${h.text}`), m.prompt].join('\n\n'), { system: m.system + (m.json ? '\nReply with JSON only.' : ''), onText: m.json ? undefined : (t) => send({ id: m.id, part: t }) }).then((t) => (m.json ? t.replace(/^\s*```(?:json)?\s*/i, '').replace(/```\s*$/, '') : t)));
      if (m.op === 'db-load') { const out = []; await files((s) => { const r = IDBKeyRange.bound(m.db + '|', m.db + '|\uffff'); s.openCursor(r).onsuccess = (ev) => { const c = ev.target.result; if (!c) return; const [, n, ...k] = String(c.key).split('|'); out.push([n, k.join('|'), c.value]); c.continue(); }; }, 'readonly'); return back(out); }
      if (m.op === 'db-put') return back(await files((s) => { s.put(m.value, fkey(m)); }, 'readwrite')); if (m.op === 'db-del') return back(await files((s) => { s.delete(fkey(m)); }, 'readwrite'));
    } catch (x) { return m.id ? no(x) : undefined; }
    if (m.op === 'ls') lsSet('fb.ls', m.data);
    if (m.op === 'opened') { S.pid = m.pid; S.home = false; const b = bpOf(m.pid); S.bp = b || { id: '', title: m.name, mermaid: '' }; if (!b) send({ type: 'push' }); paint(); render(); hooks.turned(S); if (!S.ready && S.booted) { S.ready = true; show(); } }
    if (m.op === 'home') { S.home = true; S.pid = null; render(); if (!S.ready && S.booted) { S.ready = true; show(); } }
    if (m.op === 'ready') { S.booted = true; S.ready = true; show(); }
    if (m.op === 'saved') saved(m); if (m.op === 'deleted') { const b = bpOf(m.pid); if (b) { await removeBlueprint(b.id); hooks.changed(null); } }
    if (m.op === 'esc') { if (S.busy) return; if (S.full && innerWidth >= 760) full(false); else close(); } if (m.op === 'failed') { console.error('The diagram app:', m.msg); hooks.toast('The diagram app didn’t open', 'Roll the blueprint up and try again.'); S.up = false; }
  });
  function show() { if (!S.open || !S.ready || !S.flat || S.live) return; S.live = true; measure(); place(); frame.classList.add('on'); render(); frame.focus(); setTimeout(() => send({ type: 'fit' }), 160); if (innerWidth < 760) setTimeout(() => S.open && !S.full && full(true), 500); }
  function paint() { front.map?.dispose(); const t = new THREE.CanvasTexture(planCanvas(S.bp)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; front.map = t; front.needsUpdate = true; kick(); }

  function render() {
    bar.classList.toggle('on', S.open); if (!S.open) return; const b = S.home ? { title: 'Diagrams' } : S.bp, more = S.home || !b.id ? '' : '<button class="pb" data-a="details">Details</button>';
    bar.innerHTML = S.full ? `<button class="pb" data-a="bench">Back to the bench</button><b>${esc(b.title)}</b>${more}`
      : `<b>${esc(b.title)}</b>${S.need ? '<label class="pb pri">Add a diagram app<input type="file" accept=".html,text/html" hidden></label>' : `<button class="pb pri" data-a="full" ${S.live ? '' : 'disabled'}>${S.live ? 'Full screen' : 'Opening…'}</button>`}${more}<button class="pb" data-a="close">Roll up</button>`;
  }
  bar.addEventListener('click', (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'full') full(true); if (a === 'bench') full(false); if (a === 'close') close(); if (a === 'details') hooks.details(S.bp); });
  bar.addEventListener('change', async (e) => { const f = e.target.files?.[0]; if (!f) return; try { await setFlowApp(await f.text()); hooks.toast('The diagram app added', 'It opens on every blueprint now.'); boot(); } catch (x) { hooks.toast('Not added', x.message); } });

  function open(bp, from, home = false) { // from: the roll in the crate; home: all projects
    if (S.open) { if (S.live) { if (home) return S.home || send({ type: 'home' }); if (!S.home && S.bp.id === bp.id) return; return send({ type: 'open', b: pack(bp) }); } return close(() => open(bp, from, home)); }
    Object.assign(S, { bp, home, open: true, live: false, full: false, k: 0, flat: false, need: false }); paint(); unroll(0); weights.visible = false; g.visible = true; hooks.clear(true); render(); boot();
    const p1 = new THREE.Vector3(at.x, at.y, at.z); const p0 = p1.clone().add(new THREE.Vector3(1.5, 0.35, 0.1)); if (from) { from.getWorldPosition(p0); p0.y += 0.35; g.parent.worldToLocal(p0); from.visible = false; } S.from = from; S.p0 = p0;
    animate(dur(760), (k) => { const e = io(k); g.position.lerpVectors(p0, p1, e); g.position.y += Math.sin(k * Math.PI) * 0.34; g.rotation.set((1 - e) * Math.PI * 0.5, (1 - e) * 0.5, 0); g.scale.setScalar(0.8 + 0.2 * e); }, dur(140));
    animate(dur(1150), (k) => { const e = 1 - Math.pow(1 - k, 2.6); unroll(e * SHEET.L); }, dur(860), () => { unroll(SHEET.L); weights.visible = true; S.flat = true; shadows(); show(); });
    animate(dur(260), (k) => { weights.scale.setScalar(Math.max(0.01, 1 - Math.pow(1 - k, 3) + Math.sin(k * Math.PI) * 0.15)); }, dur(2010));
    hooks.opened(bp);
  }
  function close(then) {
    if (!S.open) return; send({ type: 'flush' }); S.live = false; S.full = false; S.k = 0; document.body.classList.remove('planfull'); frame.classList.remove('on'); S.open = false; render(); weights.visible = false; const p1 = g.position.clone();
    animate(dur(620), (k) => unroll((1 - io(k)) * SHEET.L), 0); animate(dur(560), (k) => { const e = io(k); g.position.lerpVectors(p1, S.p0, e); g.position.y += Math.sin(k * Math.PI) * 0.25; g.rotation.x = e * Math.PI * 0.5; }, dur(640), () => { g.visible = false; g.rotation.set(0, 0, 0); if (S.from) S.from.visible = true; shadows(); typeof then === 'function' ? then() : hooks.clear(false); });
    if (!then) hooks.closed();
  }
  unroll(0);
  return { open, close, place, full, state: S, repaint: () => S.bp && paint(), reload: () => { S.up = S.booted = false; S.live = S.ready = false; frame.classList.remove('on'); frame.removeAttribute('srcdoc'); frame.src = 'about:blank'; if (S.open) boot(); }, look: () => send({ type: 'paper', css: css() }), rolled: (r) => { S.from = r; if (r && S.open) r.visible = false; } };
}
export { claudeUrl };
