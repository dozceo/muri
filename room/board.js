// The whiteboard that stays where you left it. Draw, write in your own handwriting, stick notes; keep as many boards as you like.
// What you see on the wall in the room is the real board. Every stroke is its own item, so two devices merge cleanly.
import * as THREE from 'three';
import * as kv from './kv.js';
import { ask } from './brain.js';
import { isDark, onDark } from './dark.js';
import { rooms, newId } from './places.js';
import { choose, drawDiagram, pictureFrom, DW, DH, DRAW_RULES } from './diagrams.js';
import { canAsk } from './brain.js';

export const BW = 2600, BH = 1500; const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const INKS = { k: '#23262b', b: '#2255c4', r: '#c8302b', g: '#1f8a55' }; const NOTE = { y: '#ffe27a', p: '#f9b8cc', b: '#bcd8f8', g: '#c9e6b0' };
const CHALK = { k: '#f1f0ea', b: '#8fb4ff', r: '#ff8a80', g: '#7fd6a6' }, NIGHTNOTE = { y: '#d6b750', p: '#cf8ba2', b: '#8fb0d6', g: '#9dc07f' }; // the same pens and notes on a dark board
const HAND = '"Hand", "Caveat", cursive';

/* ---------- boards ---------- */
const FIRST = [{ id: 'desk', name: 'This week', order: 0, t: 1 }, { id: 'college', name: 'College', order: 1, t: 1 }, { id: 'ideas', name: 'Ideas', order: 2, t: 1 }];
export function boards() { const d = kv.get('boards'); const items = { ...Object.fromEntries(FIRST.map((b) => [b.id, b])), ...(d?.items || {}) }; return Object.values(items).filter((b) => !b.x).sort((a, b) => a.order - b.order); }
function saveBoardMeta(b) { const d = kv.get('boards'); const items = { ...Object.fromEntries(FIRST.map((x) => [x.id, x])), ...(d?.items || {}) }; items[b.id] = { ...items[b.id], ...b, t: Date.now() }; kv.set('boards', { items }); }
export function ensureBoard(id, name) { if (!boards().some((b) => b.id === id)) saveBoardMeta({ id, name, order: Date.now() }); return id; }
function starter(id) { // the first board opens with your running rooms on sticky notes
  const out = {}; const add = (o) => { const i = 's' + Object.keys(out).length; out[i] = { id: i, t: 1, ...o }; };
  if (id === 'college') add({ k: 't', x: 110, y: 120, s: 96, c: 'b', v: 'COLLEGE NOTES' }); if (id === 'ideas') add({ k: 't', x: 110, y: 120, s: 96, c: 'r', v: 'IDEAS' }); if (id !== 'desk') return out;
  add({ k: 't', x: 110, y: 110, s: 110, c: 'k', v: 'THIS WEEK' }); const rs = rooms().filter((r) => r.next && (r.state === 'on' || r.state === 'needs_you')).slice(0, 7); rs.forEach((r, i) => add({ k: 'n', x: 130 + (i % 4) * 600, y: 330 + Math.floor(i / 4) * 520, c: r.state === 'needs_you' ? 'p' : 'y', v: r.name.toUpperCase() + '\n' + r.next })); return out;
}

/* ---------- drawing ---------- */
const shapes = new WeakMap();
function decode(p) { const o = [p[0], p[1]]; for (let i = 2; i < p.length; i += 2) o.push(o[i - 2] + p[i], o[i - 1] + p[i + 1]); return o; }
function outline(it) { // marker ink: a filled shape that thins as the hand speeds up
  let s = shapes.get(it); if (s) return s; const a = decode(it.p), n = a.length / 2, path = new Path2D(); const w = it.w || 9;
  if (n < 2) { path.arc(a[0], a[1], w * 0.62, 0, 7); shapes.set(it, path); return path; }
  const W = []; let sm = 1; for (let i = 0; i < n; i++) { const j = Math.max(1, i), d = Math.hypot(a[j * 2] - a[j * 2 - 2], a[j * 2 + 1] - a[j * 2 - 1]); sm += (Math.max(0.62, Math.min(1.12, 1.16 - d / 95)) - sm) * 0.35; W.push((w / 2) * sm); }
  const L = [], R = []; for (let i = 0; i < n; i++) { const i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1); let dx = a[i1 * 2] - a[i0 * 2], dy = a[i1 * 2 + 1] - a[i0 * 2 + 1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; L.push([a[i * 2] - dy * W[i], a[i * 2 + 1] + dx * W[i]]); R.push([a[i * 2] + dy * W[i], a[i * 2 + 1] - dx * W[i]]); }
  const run = (pts) => { for (let i = 1; i < pts.length - 1; i++) path.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); path.lineTo(...pts[pts.length - 1]); };
  path.moveTo(...L[0]); run(L); path.lineTo(...R[n - 1]); run(R.reverse()); path.closePath(); path.moveTo(a[0] + W[0], a[1]); path.arc(a[0], a[1], W[0], 0, 7); path.moveTo(a[n * 2 - 2] + W[n - 1], a[n * 2 - 1]); path.arc(a[n * 2 - 2], a[n * 2 - 1], W[n - 1], 0, 7); shapes.set(it, path); return path;
}
function wrapLines(x, text, max) { const out = []; String(text).split('\n').forEach((par) => { let l = ''; par.split(' ').forEach((w) => { if (l && x.measureText(l + ' ' + w).width > max) { out.push(l); l = w; } else l = l ? l + ' ' + w : w; }); out.push(l); }); return out; }
const NW = 500, NH = 430; let again = () => {}; const shotsOf = new Map(); // pictures on the board, kept once they are read
function shot(u) { let i = shotsOf.get(u); if (!i) { i = new Image(); i.onload = () => again(); i.src = u; shotsOf.set(u, i); } return i.complete && i.naturalWidth ? i : null; }
function paint(x, items, skip) {
  const D = isDark(), ink = (c) => (D ? CHALK[c] : INKS[c]) || (D ? CHALK.k : INKS.k); x.fillStyle = D ? '#22282d' : '#fcfcfa'; x.fillRect(0, 0, BW, BH);
  const list = Object.values(items).filter((i) => !i.gone && i.id !== skip);
  list.filter((i) => i.k === 'p').forEach((q) => { const h = q.w / q.a; if (q.lib) { x.save(); if (D) x.filter = 'invert(.92) hue-rotate(180deg)'; drawDiagram(x, q.lib, q.x, q.y, q.w, h); x.restore(); } else { const i = shot(q.u); if (i) { x.save(); if (!D) x.globalCompositeOperation = 'multiply'; x.drawImage(i, q.x, q.y, q.w, h); x.restore(); } else { x.strokeStyle = '#c9ced3'; x.lineWidth = 4; x.strokeRect(q.x, q.y, q.w, h); } } });
  list.filter((i) => i.k === 'n').forEach((n) => { x.save(); x.translate(n.x + NW / 2, n.y + NH / 2); x.rotate((((n.x * 7 + n.y * 3) % 9) - 4) * 0.007); x.shadowColor = 'rgba(40,40,30,.28)'; x.shadowBlur = 26; x.shadowOffsetY = 12; x.fillStyle = (D ? NIGHTNOTE : NOTE)[n.c] || (D ? NIGHTNOTE : NOTE).y; x.fillRect(-NW / 2, -NH / 2, NW, NH); x.shadowColor = 'transparent'; x.fillStyle = 'rgba(0,0,0,.035)'; x.fillRect(-NW / 2, -NH / 2, NW, 44); x.fillStyle = '#26241f'; let s = 66, ls; do { x.font = `${s}px ${HAND}`; ls = wrapLines(x, n.v, NW - 60); s -= 5; } while (ls.length * (s + 5) * 1.05 > NH - 70 && s > 22); s += 5; ls.forEach((l, i) => x.fillText(l, -NW / 2 + 32, -NH / 2 + 62 + s * 0.66 + i * s * 1.05)); x.restore(); });
  list.filter((i) => i.k === 's').forEach((s) => { x.fillStyle = ink(s.c); x.globalAlpha = 0.93; x.fill(outline(s)); }); x.globalAlpha = 1;
  list.filter((i) => i.k === 't').forEach((t) => { x.fillStyle = ink(t.c); x.font = `${t.s}px ${HAND}`; t.v.split('\n').forEach((l, i) => x.fillText(l, t.x, t.y + t.s * 0.8 + i * t.s * 1.08)); });
}
function textBox(t) { const x = measure; x.font = `${t.s}px ${HAND}`; const ls = t.v.split('\n'); return { w: Math.max(60, ...ls.map((l) => x.measureText(l).width)), h: ls.length * t.s * 1.08 }; }
const measure = document.createElement('canvas').getContext('2d');

export function createBoard({ hooks, narrow }) {
  const el = $('#wboard'), cv = $('#wbcanvas'), tools = $('#wbtools'), edit = $('#wbedit'); const ctx = cv.getContext('2d'); const tc = document.createElement('canvas'); tc.width = 1300; tc.height = 750; const tx = tc.getContext('2d'); const texture = new THREE.CanvasTexture(tc); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8;
  const S = { id: kv.get('boardCur')?.id || 'desk', items: {}, tool: 'pen', c: 'k', w: 9, note: 'y', undo: [], full: false, shown: false, v: { k: 1, x: 0, y: 0 }, menu: false, ask: false }; if (!boards().some((b) => b.id === S.id)) S.id = boards()[0].id;
  const load = () => { const d = kv.get('board-' + S.id); S.items = d?.items ? { ...d.items } : starter(S.id); };
  let saveT = 0; const save = () => { clearTimeout(saveT); saveT = setTimeout(() => kv.set('board-' + S.id, { items: S.items }), 350); texSoon(); };
  onDark(() => { repaintTexture(); draw(); renderTools(); });
  let texT = 0; const texSoon = () => { clearTimeout(texT); texT = setTimeout(repaintTexture, 200); };
  function repaintTexture() { tx.setTransform(0.5, 0, 0, 0.5, 0, 0); paint(tx, S.items); texture.needsUpdate = true; hooks.kick(); }
  const dpr = () => Math.min(2, devicePixelRatio || 1); let drawP = 0; const draw = () => { if (!drawP) drawP = requestAnimationFrame(() => { drawP = 0; if (!S.shown) return; const { k, x, y } = S.v, d = dpr(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = isDark() ? '#14181c' : '#d9dcdc'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.setTransform(k * d, 0, 0, k * d, x * d, y * d); paint(ctx, S.items, S.editing); if (live) { ctx.fillStyle = (isDark() ? CHALK : INKS)[live.c]; ctx.globalAlpha = 0.93; shapes.delete(live); ctx.fill(outline(live)); ctx.globalAlpha = 1; } }); };
  const put = (it, noUndo) => { const old = S.items[it.id]; if (!noUndo) { S.undo.push([it.id, old || null]); if (S.undo.length > 80) S.undo.shift(); } S.items[it.id] = { ...it, t: Date.now() }; save(); draw(); };
  function undo() { const u = S.undo.pop(); if (!u) return; S.items[u[0]] = u[1] ? { ...u[1], t: Date.now() } : { id: u[0], gone: 1, k: 's', p: [0, 0], t: Date.now() }; save(); draw(); }
  function clampView() { const r = el.getBoundingClientRect(); const min = Math.min(r.width / BW, r.height / BH); S.v.k = Math.max(min, Math.min(3, S.v.k)); const w = BW * S.v.k, h = BH * S.v.k; S.v.x = w <= r.width ? (r.width - w) / 2 : Math.min(0, Math.max(r.width - w, S.v.x)); S.v.y = h <= r.height ? (r.height - h) / 2 : Math.min(0, Math.max(r.height - h, S.v.y)); }
  function fit(first) { const r = el.getBoundingClientRect(); S.v.k = S.full && narrow() && r.height > r.width ? Math.max(r.width / BW, Math.min(r.height / BH, 0.42)) : Math.min(r.width / BW, r.height / BH); if (first) { S.v.x = 0; S.v.y = 0; } clampView(); }
  function size() { const r = el.getBoundingClientRect(), d = dpr(); const W = Math.round(r.width * d), H = Math.round(r.height * d); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; return true; } return false; }
  function place(rect, on) { // rect: the board's place on the screen in board view
    if (!on) { if (S.shown) { S.shown = false; commit(); el.classList.remove('on', 'full'); S.full = false; document.body.classList.remove('wbfull'); renderTools(); } return; }
    if (!S.shown) { S.shown = true; el.classList.add('on'); if (narrow()) setFull(true); renderTools(); }
    if (!S.full) Object.assign(el.style, { left: rect.x + 'px', top: rect.y + 'px', width: rect.w + 'px', height: rect.h + 'px' }); if (size()) { fit(true); } draw();
  }
  function setFull(on) { S.full = on; el.classList.toggle('full', on); document.body.classList.toggle('wbfull', on); if (on) Object.assign(el.style, { left: '', top: '', width: '', height: '' }); hooks.kick(); requestAnimationFrame(() => { size(); fit(true); draw(); }); renderTools(); }
  function open(id) { commit(); clearTimeout(saveT); if (saveT) kv.set('board-' + S.id, { items: S.items }); S.id = id; S.undo = []; kv.set('boardCur', { id }); load(); S.menu = false; fit(true); renderTools(); draw(); texSoon(); }

  /* ---- pointer ---- */
  let live = null, drag = null; const pts = new Map(); let pinch = null; const at = (e) => { const r = el.getBoundingClientRect(); return { x: (e.clientX - r.left - S.v.x) / S.v.k, y: (e.clientY - r.top - S.v.y) / S.v.k }; };
  const hit = (p) => Object.values(S.items).filter((i) => !i.gone).reverse().sort((a, b) => (a.k === 'p') - (b.k === 'p') || (b.k === 't') - (a.k === 't')).find((i) => { if (i.k === 'p') return p.x > i.x && p.x < i.x + i.w && p.y > i.y && p.y < i.y + i.w / i.a; if (i.k === 'n') return p.x > i.x && p.x < i.x + NW && p.y > i.y && p.y < i.y + NH; if (i.k === 't') { const b = textBox(i); return p.x > i.x - 12 && p.x < i.x + b.w + 12 && p.y > i.y - 8 && p.y < i.y + b.h + 8; } return false; });
  function erase(p) { const rad = 20 / S.v.k; for (const i of Object.values(S.items)) { if (i.gone || i.k !== 's') continue; const a = decode(i.p); for (let j = 0; j < a.length; j += 2) if (Math.hypot(a[j] - p.x, a[j + 1] - p.y) < rad + (i.w || 9)) { put({ ...i, gone: 1, p: [0, 0] }); S.undo[S.undo.length - 1][1] = i; break; } } }
  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault(); commit(); if (S.pic) { S.pic = ''; renderTools(); } if (S.menu || S.ask) { S.menu = S.ask = false; renderTools(); } try { cv.setPointerCapture(e.pointerId); } catch (x) { /* gone */ } pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) { live = drag = null; const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: { ...S.v } }; draw(); return; } if (pts.size > 1) return; const p = at(e);
    if (e.button === 1 || e.button === 2) { drag = { pan: 1, x: e.clientX, y: e.clientY, v: { ...S.v } }; return; }
    if (S.tool === 'pen') { live = { id: newId('i'), k: 's', c: S.c, w: S.w, p: [Math.round(p.x), Math.round(p.y)], _l: [Math.round(p.x), Math.round(p.y)] }; draw(); }
    else if (S.tool === 'erase') { drag = { erase: 1 }; erase(p); }
    else { const h = hit(p); if (h) drag = { it: h, ox: p.x - h.x, oy: p.y - h.y, x: e.clientX, y: e.clientY }; else if (S.tool === 'note') { const n = { id: newId('i'), k: 'n', x: Math.round(p.x - NW / 2), y: Math.round(p.y - NH / 2), c: S.note, v: '' }; S.items[n.id] = { ...n, t: Date.now() }; S.undo.push([n.id, null]); startEdit(S.items[n.id]); } else if (S.tool === 'text') { const t = { id: newId('i'), k: 't', x: Math.round(p.x), y: Math.round(p.y - 40), s: 76, c: S.c, v: '' }; S.items[t.id] = { ...t, t: Date.now() }; S.undo.push([t.id, null]); startEdit(S.items[t.id]); } else drag = { pan: 1, x: e.clientX, y: e.clientY, v: { ...S.v } }; }
  });
  cv.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) { cv.style.cursor = S.tool === 'pen' || S.tool === 'erase' ? 'crosshair' : hit(at(e)) ? 'move' : S.tool === 'move' ? 'grab' : 'copy'; return; } pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pts.size >= 2) { const [a, b] = [...pts.values()]; const r = el.getBoundingClientRect(); const k = pinch.v.k * (Math.hypot(a.x - b.x, a.y - b.y) / pinch.d), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; const wx = (pinch.x - r.left - pinch.v.x) / pinch.v.k, wy = (pinch.y - r.top - pinch.v.y) / pinch.v.k; S.v.k = k; clampView(); S.v.x = mx - r.left - wx * S.v.k; S.v.y = my - r.top - wy * S.v.k; clampView(); draw(); return; }
    if (live) { (e.getCoalescedEvents?.() || [e]).concat().forEach((q) => { const p = at(q), X = Math.round(p.x), Y = Math.round(p.y), dx = X - live._l[0], dy = Y - live._l[1]; if (Math.hypot(dx, dy) < 2.2 / S.v.k * 0.9) return; live.p.push(dx, dy); live._l = [X, Y]; }); draw(); return; }
    if (!drag) return; if (drag.erase) return erase(at(e)); if (drag.pan) { S.v.x = drag.v.x + e.clientX - drag.x; S.v.y = drag.v.y + e.clientY - drag.y; clampView(); return draw(); }
    if (drag.it) { if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return; if (!drag.moved) { drag.moved = 1; S.undo.push([drag.it.id, drag.it]); } const p = at(e); drag.it = { ...drag.it, x: Math.round(p.x - drag.ox), y: Math.round(p.y - drag.oy) }; S.items[drag.it.id] = drag.it; draw(); }
  });
  const up = (e) => { pts.delete(e.pointerId); if (pinch) { if (pts.size < 2) pinch = null; live = drag = null; return; } if (live) { const s = live; live = null; delete s._l; put(s); } else if (drag?.it) { if (drag.moved) put(drag.it, true); else if (drag.it.k === 'p') { S.pic = drag.it.id; renderTools(); } else startEdit(drag.it); } drag = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('wheel', (e) => { e.preventDefault(); const k = e.deltaMode === 1 ? 33 : 1; if (e.ctrlKey) { const r = el.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, wx = (mx - S.v.x) / S.v.k, wy = (my - S.v.y) / S.v.k; S.v.k *= Math.exp(-e.deltaY * k * 0.01); clampView(); S.v.x = mx - wx * S.v.k; S.v.y = my - wy * S.v.k; clampView(); return draw(); } const r = el.getBoundingClientRect(); if (S.full || BW * S.v.k > r.width + 2) { S.v.x -= e.deltaX * k; S.v.y -= e.deltaY * k; clampView(); draw(); } else hooks.gesture(e.deltaX * k, e.deltaY * k, false); }, { passive: false });

  /* ---- typing on the board ---- */
  function startEdit(it) { S.editing = it.id; draw(); const s = it.k === 'n' ? 56 : it.s; edit.value = it.v; Object.assign(edit.style, { display: 'block', left: S.v.x + it.x * S.v.k + 'px', top: S.v.y + it.y * S.v.k + 'px', width: (it.k === 'n' ? NW : Math.max(700, BW - it.x - 60)) * S.v.k + 'px', height: (it.k === 'n' ? NH : it.s * 3.4) * S.v.k + 'px', fontSize: Math.max(16, s * S.v.k) + 'px', background: it.k === 'n' ? (isDark() ? NIGHTNOTE : NOTE)[it.c] : 'transparent', color: it.k === 'n' ? '#26241f' : (isDark() ? CHALK : INKS)[it.c], padding: it.k === 'n' ? 40 * S.v.k + 'px ' + 28 * S.v.k + 'px' : '0' }); setTimeout(() => edit.focus(), 0); }
  function commit() { const id = S.editing; if (!id) return; S.editing = null; edit.style.display = 'none'; const it = S.items[id], v = edit.value.replace(/\s+$/, ''); if (!it) return; if (!v) S.items[id] = { ...it, gone: 1, t: Date.now() }; else if (v !== it.v) { if (it.v) S.undo.push([id, it]); S.items[id] = { ...it, v, t: Date.now() }; } save(); draw(); }
  edit.addEventListener('blur', commit); edit.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); commit(); } });

  /* ---- tools ---- */
  const I = { pen: '<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 013 3L8 19z"/>', erase: '<path d="M8 20h12M5.5 14.5l8-9a2 2 0 013 0l3 3a2 2 0 010 3L12 20H9l-3.5-3a2 2 0 010-2.500z"/>', note: '<path d="M4 4h16v10l-6 6H4zM14 20v-6h6"/>', text: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>', move: '<path d="M6 3l13 8-6 1.500L10 19z"/>', pic: '<path d="M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01"/>', undo: '<path d="M9 7L4 12l5 5M4 12h10a6 6 0 010 12" transform="translate(0 -4)"/>', full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', small: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>', ask: '<path d="M12 3l1.800 5.200L19 10l-5.200 1.800L12 17l-1.800-5.200L5 10l5.200-1.800zM19 16l.8 2.200L22 19l-2.200.8L19 22l-.8-2.200L16 19l2.200-.8z"/>' };
  const ic = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`; const tb = (k, l) => `<button class="t ${S.tool === k ? 'on' : ''}" data-t="${k}" aria-label="${l}" title="${l}">${ic(k)}</button>`;
  function renderTools() {
    tools.classList.toggle('on', S.shown); if (!S.shown) { tools.innerHTML = ''; return; } const cur = boards().find((b) => b.id === S.id);
    if (S.pic && S.items[S.pic] && !S.items[S.pic].gone) { tools.innerHTML = '<div class="tb"><button class="bn" data-a="p-big">Bigger</button><button class="bn" data-a="p-small">Smaller</button><button class="bn" data-a="p-off">Take it off</button><button class="bn" data-a="p-ok">Done</button></div>'; return; } S.pic = '';
    tools.innerHTML = `${S.menu ? `<div class="wbmenu" role="menu"><p>Boards</p>${boards().map((b) => `<button role="menuitem" class="${b.id === S.id ? 'on' : ''}" data-b="${esc(b.id)}">${esc(b.name)}</button>`).join('')}<form data-f="new"><input id="wb-new" placeholder="New board name" autocomplete="off" aria-label="New board name"><button class="mini">Add</button></form><hr><button role="menuitem" data-a="rename">Rename this board</button><button role="menuitem" data-a="remove">Put this board away</button><hr><button role="menuitem" data-a="decks">Play a deck…</button></div>` : ''}
      ${S.ask ? `<form class="wbmenu ask" data-f="ask"><p>Ask Claude to write on the board</p><textarea id="wb-ask" rows="3" placeholder="Explain Kirchhoff’s laws in five notes"></textarea><button class="mini">Write it</button><span class="dim" id="wb-askst"></span></form>` : ''}
      <div class="tb"><button class="bn" data-a="menu" aria-expanded="${S.menu}">${esc(cur?.name || 'Board')}<i></i></button>${tb('pen', 'Pen')}${tb('erase', 'Eraser')}${tb('note', 'Sticky note')}${tb('text', 'Write text')}${tb('move', 'Move and edit')}<button class="t" data-a="pic" aria-label="Add a diagram or picture" title="Add a diagram or picture">${ic('pic')}</button><span class="inks">${S.tool === 'note' ? Object.entries(isDark() ? NIGHTNOTE : NOTE).map(([k, c]) => `<button data-n="${k}" class="${S.note === k ? 'on' : ''}" style="--c:${c}" aria-label="Note colour"></button>`).join('') : Object.entries(isDark() ? CHALK : INKS).map(([k, c]) => `<button data-c="${k}" class="${S.c === k ? 'on' : ''}" style="--c:${c}" aria-label="Ink colour"></button>`).join('')}</span><button class="t" data-a="undo" aria-label="Undo" title="Undo">${ic('undo')}</button><button class="t" data-a="ask" aria-label="Ask Claude" title="Ask Claude">${ic('ask')}</button><button class="t" data-a="${S.full ? 'small' : 'full'}" aria-label="${S.full ? 'Leave full screen' : 'Full screen'}" title="${S.full ? 'Leave full screen' : 'Full screen'}">${ic(S.full ? 'small' : 'full')}</button></div>`;
  }
  tools.addEventListener('pointerdown', (e) => { if (!e.target.closest('input,textarea')) commit(); });
  tools.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || b.closest('form')) return; const d = b.dataset; if (d.t) { S.tool = d.t; S.menu = S.ask = false; } if (d.c) { S.c = d.c; if (S.tool !== 'text') S.tool = 'pen'; } if (d.n) S.note = d.n; if (d.b) return open(d.b);
    if (d.a === 'menu') { S.menu = !S.menu; S.ask = false; } if (d.a === 'ask') { S.ask = !S.ask; S.menu = false; } if (d.a === 'undo') undo(); if (d.a === 'pic') return pictures(); if (/^p-/.test(d.a || '')) { const q = S.items[S.pic]; if (d.a === 'p-ok' || !q) S.pic = ''; else if (d.a === 'p-off') { put({ ...q, gone: 1, u: '' }); S.undo[S.undo.length - 1][1] = q; S.pic = ''; } else { const w = Math.max(200, Math.min(2400, q.w * (d.a === 'p-big' ? 1.2 : 1 / 1.2))); put({ ...q, w, x: Math.round(q.x - (w - q.w) / 2), y: Math.round(q.y - (w - q.w) / q.a / 2) }); } return renderTools(); } if (d.a === 'full') return setFull(true); if (d.a === 'small') { if (narrow()) return hooks.leave(); return setFull(false); }
    if (d.a === 'decks') { S.menu = false; hooks.decks(); } if (d.a === 'remove') { const all = boards(); if (all.length < 2) { hooks.toast('Keep at least one board'); } else { saveBoardMeta({ id: S.id, x: 1 }); return open(boards()[0].id); } } if (d.a === 'rename') { const cur = boards().find((x) => x.id === S.id); b.outerHTML = `<form data-f="rename"><input id="wb-rn" value="${esc(cur.name)}" aria-label="Board name"><button class="mini">Save</button></form>`; $('#wb-rn').focus(); return; }
    renderTools(); if (S.ask) $('#wb-ask')?.focus();
  });
  tools.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { S.menu = S.ask = false; renderTools(); } });
  tools.addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.target.dataset.f; if (f === 'new') { const v = $('#wb-new').value.trim(); if (!v) return; const id = newId('b'); saveBoardMeta({ id, name: v.slice(0, 40), order: Date.now() }); S.items = {}; open(id); put({ id: newId('i'), k: 't', x: 110, y: 110, s: 100, c: 'k', v: v.slice(0, 40).toUpperCase() }, true); return; }
    if (f === 'rename') { saveBoardMeta({ id: S.id, name: $('#wb-rn').value.trim().slice(0, 40) || 'Board' }); S.menu = false; return renderTools(); }
    if (f === 'ask') { const q = $('#wb-ask').value.trim(); if (!q) return; const st = $('#wb-askst'); st.textContent = 'Thinking…'; try { const words = Object.values(S.items).filter((i) => !i.gone && i.v).map((i) => i.v).join(' | ').slice(0, 3000); const j = await ask(`Write on a whiteboard for this request: ${q}\nAlready on the board: ${words || 'nothing'}\nReturn JSON: {"heading": "at most 5 words", "notes": ["3 to 8 sticky notes, each at most 16 words, plain text"]}. Facts must be right; leave out anything you are unsure of.`, { json: true }); writeNotes(j); S.ask = false; renderTools(); } catch (x) { st.textContent = x.message; } }
  });
  function addPicture(d) { // a ready diagram, or your own picture made small enough to travel between devices
    const a = d.lib ? DW / DH : d.a, used = Object.values(S.items).filter((i) => !i.gone); let best = null, w = 0, h = 0;
    for (const size of a > 1 ? [900, 700, 540] : [620, 480, 380]) { w = size; h = w / a; best = null; for (let y = 160; y <= Math.max(160, BH - h - 40); y += 60) for (let x = 60; x <= BW - w - 40; x += 70) { let o = 0; for (const i of used) { const iw = i.k === 'n' ? NW : i.k === 'p' ? i.w : i.k === 't' ? textBox(i).w : 0, ih = i.k === 'n' ? NH : i.k === 'p' ? i.w / i.a : i.k === 't' ? textBox(i).h : 0, ox = Math.min(x + w, i.x + iw) - Math.max(x, i.x), oy = Math.min(y + h, i.y + ih) - Math.max(y, i.y); if (ox > 0 && oy > 0) o += ox * oy; } if (!best || o < best.o) best = { x, y, o }; } if (!best.o) break; } // the biggest size that finds a free place
    const it = { id: newId('i'), k: 'p', x: best.x, y: best.y, w, a, ...(d.lib ? { lib: d.lib } : { u: d.url }) }; S.tool = 'move'; put(it); S.pic = S.shown ? it.id : ''; renderTools();
  }
  async function pictures() { choose({ title: 'Put a diagram on the board', draw: (await canAsk()) ? (q) => ask(q, { system: DRAW_RULES, tier: 'complex' }) : null, done: async (d) => { if (d.url && d.url.length > 180000) d = await pictureFrom(d.url, { max: 640 }); addPicture(d); } }); }
  again = () => { draw(); texSoon(); };
  function writeNotes(j) { // finds the lowest free band on the board and lays the notes there
    const used = Object.values(S.items).filter((i) => !i.gone); let y = 90; used.forEach((i) => { const b = i.k === 'n' ? i.y + NH : i.k === 't' ? i.y + textBox(i).h : i.k === 'p' ? i.y + i.w / i.a : Math.max(...decode(i.p).filter((_, k) => k % 2)); y = Math.max(y, b + 50); }); const notes = (j.notes || []).slice(0, 8).map(String); const need = 150 + Math.ceil(notes.length / 4) * (NH + 40);
    if (y + need > BH + 60) { const id = newId('b'); saveBoardMeta({ id, name: String(j.heading || 'Notes').slice(0, 40), order: Date.now() }); S.items = {}; open(id); S.items = {}; y = 90; }
    put({ id: newId('i'), k: 't', x: 110, y, s: 84, c: 'b', v: String(j.heading || '').slice(0, 60).toUpperCase() }); notes.forEach((v, i) => put({ id: newId('i') + i, k: 'n', x: 110 + (i % 4) * 610, y: y + 140 + Math.floor(i / 4) * (NH + 40), c: ['y', 'b', 'g', 'p'][i % 4], v: v.slice(0, 220) }));
  }
  kv.on((key, v) => { if (key === 'board-' + S.id && !live && !S.editing) { S.items = { ...v.items }; draw(); texSoon(); } if (key === 'boards') renderTools(); });
  load(); return { texture, place, open, addPicture, repaintTexture, state: S, setFull, refresh: () => { if (!kv.get('board-' + S.id)) { load(); texSoon(); } }, undo, close: () => { S.shown && place(null, false); }, addNote: (v) => { const n = Object.values(S.items).filter((i) => !i.gone && i.k === 'n').length; put({ id: newId('i'), k: 'n', x: 150 + ((n * 560) % 1900), y: 340 + ((n * 230) % 640), c: 'g', v: String(v).slice(0, 220) }); } };
}
