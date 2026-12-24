// The sales ledger: a thick book on the side of the bench. Left, everything you sell. Right, one of them: the price,
// who it's for, how you say it, what to improve, and the money that came in. Pages you haven't touched for a month get a red corner.
import * as THREE from 'three';
import { lsGet, lsSet } from './data.js';
import { std, mesh, box, put, group, pic, text, hand, fit, wrap, clip, own, brass, SANS, BLACK, HAND, smooth, easeOut } from './pieces.js';

const W = 0.215, H = 0.3, PW = 1080, PH = Math.round(PW * H / W), INK = '#16264a', RED = '#c8302b'; const MONTH = 30 * 864e5;
/* ---------- what's written in it ---------- */
export const read = () => { const l = lsGet('ledger', null) || {}; return { name: l.name || 'What we sell', cur: l.cur || '', money: l.money || '₹', items: Array.isArray(l.items) ? l.items : [] }; };
const write = (l) => lsSet('ledger', l);
export const weak = (it) => [!it.p && 'no price', !it.w && 'nobody to sell it to', !it.s && 'nothing to say', it.t && Date.now() - it.t > MONTH && 'not touched for a month'].filter(Boolean);
export const total = (it) => (it.in || []).reduce((a, x) => a + (Number(x.a) || 0), 0);
export function save(it) { const l = read(), i = l.items.findIndex((x) => x.id === it.id), n = { ...(l.items[i] || {}), ...it, t: Date.now() }; if (i >= 0) l.items[i] = n; else l.items.push(n); write(l); return n; }
export function drop(id) { const l = read(); l.items = l.items.filter((x) => x.id !== id); write(l); }
export function money(id, a, d, note) { const it = read().items.find((x) => x.id === id); if (it) save({ id, in: [...(it.in || []), { a: Number(a), d, n: note }].slice(-200) }); }
const num = (n) => Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 });
export const priceOf = (it, l = read()) => (!it.p ? '' : /^[\d\s,.]+$/.test(it.p) ? l.money + num(String(it.p).replace(/[^\d.]/g, '')) : it.p);

/* ---------- the pages ---------- */
const ROW = 118,  TOP = 300, FIT = Math.floor((PH - TOP - 140) / ROW);
const sheetOf = (fn) => pic(PW, PH, (x, a, b) => { x.fillStyle = '#fbf6e9'; x.fillRect(0, 0, a, b); x.fillStyle = 'rgba(70,110,180,.17)'; for (let y = TOP; y < b - 70; y += 59) x.fillRect(0, y, a, 3); fn(x, a, b); });
function leftPage(l, at, from) { return sheetOf((x, a, b) => {
  const z = fit(x, l.name, '$px ' + BLACK, 104, a - 190, 50); text(x, l.name, 84, 168, `${z}px ${BLACK}`, INK); x.fillStyle = 'rgba(200,48,43,.5)'; x.fillRect(0, 214, a, 5);
  if (!l.items.length) { hand(x, 'Tap here to write the first thing you sell', 84, 390, 74, '#7d8088'); return; }
  l.items.slice(from, from + FIT).forEach((it, i) => { const y = TOP + i * ROW, on = from + i === at, bad = weak(it).length; if (on) { x.fillStyle = '#ffe48a'; x.fillRect(40, y + 6, a - 80, ROW - 6); } x.fillStyle = bad ? RED : '#1f9a5f'; x.beginPath(); x.arc(98, y + 66, 15, 0, 7); x.fill(); const pr = priceOf(it, l); x.font = `700 44px ${SANS}`; const pw = pr ? x.measureText(pr).width : 0; if (pr) text(x, pr, a - 84, y + 84, `700 44px ${SANS}`, INK, 'right'); let q = 92; do { q -= 4; x.font = `${q}px ${HAND}`; } while (x.measureText(it.n).width > a - 300 - pw && q > 50); hand(x, clip(x, it.n, a - 250 - pw), 144, y + 90, q, '#16202b'); });
  const n = l.items.length, bad = l.items.filter((q) => weak(q).length).length; text(x, `${n} thing${n > 1 ? 's' : ''}${bad ? `, ${bad} need${bad > 1 ? '' : 's'} work` : ', all in good shape'}${n > FIT ? `. Page ${Math.floor(from / FIT) + 1} of ${Math.ceil(n / FIT)}` : ''}`, 84, b - 62, `700 42px ${SANS}`, '#7b766a');
}); }
function rightPage(l, it) { return sheetOf((x, a, b) => {
  if (!it) { hand(x, 'Price, who it is for, and how you say it', 84, 390, 70, '#7d8088'); return; } const L = 96, R = a - 84, bad = weak(it);
  if (bad.length) { x.fillStyle = RED; x.beginPath(); x.moveTo(a, 0); x.lineTo(a, 128); x.lineTo(a - 128, 0); x.fill(); }
  const z = fit(x, it.n, '$px ' + BLACK, 92, a - 260, 46); text(x, it.n, L, 164, `${z}px ${BLACK}`, INK); x.fillStyle = 'rgba(200,48,43,.5)'; x.fillRect(0, 214, a, 5);
  let y = 292; const part = (t, s, size, max, empty) => { text(x, t, L, y, `700 46px ${SANS}`, '#7b766a'); x.font = `${size}px ${HAND}`; const ls = wrap(x, s || empty, R - L, max); ls.forEach((q, i) => hand(x, q, L, y + size * 0.94 + i * size * 0.94, size, s ? '#16202b' : '#a49c8a')); y += 62 + Math.max(1, ls.length) * size * 0.94 + 26; };
  part('Price', priceOf(it, l), 116, 1, 'Not decided'); part('Who it’s for', it.w, 84, 2, 'Write who buys it'); part('How I say it', it.s, 84, 3, 'One line that sells it'); part('To improve', it.f, 76, 2, 'Nothing noted');
  const got = total(it), last = (it.in || []).at(-1); x.fillStyle = '#e8f3ea'; x.fillRect(L - 30, b - 250, R - L + 60, 118); text(x, 'Money in', L, b - 178, `700 40px ${SANS}`, '#2f6b4f'); text(x, l.money + num(got), R, b - 170, `64px ${BLACK}`, '#1f7a4c', 'right'); text(x, bad.length ? 'Needs work: ' + bad[0] : last ? 'Last sale ' + new Date(last.d + 'T12:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : 'Touched ' + new Date(it.t || Date.now()).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }), L, b - 62, `700 42px ${SANS}`, bad.length ? RED : '#7b766a');
}); }

/* ---------- the book ---------- */
export function createLedger({ bench, M, BX, BZ, Y, animate, kick, shadows, reduced, action, hooks }) {
  const cloth = std({ color: 0x1f5a43, roughness: 0.7 }), dark = std({ color: 0x174534, roughness: 0.75 }), paper = std({ color: 0xf4ecd9, roughness: 0.95 }), T = (ms) => (reduced() ? 1 : ms);
  const root = new THREE.Group(), book = new THREE.Group(); root.add(book); bench.add(root); const rest = { x: BX - 1.0, y: Y, z: BZ + 0.22, r: 0.18 }, up = { x: BX - 0.02, y: Y + 0.004, z: BZ + 0.09, r: 0 }; put(root, rest.x, rest.y, rest.z, 0, rest.r);
  // the back half stays; the front half (cover and the pages under it) turns over the spine
  const T0 = 0.013, back = group(put(box(W, 0.004, H, cloth, 0.0015), W / 2, 0.002, 0), put(box(W - 0.008, T0, H - 0.012, paper), W / 2 - 0.003, 0.004 + T0 / 2, 0)), front = new THREE.Group(); const half = group(put(box(W - 0.008, T0, H - 0.012, paper), W / 2 - 0.003, -T0 / 2, 0), put(box(W, 0.004, H, cloth, 0.0015), W / 2, 0.002, 0)); front.add(half); front.position.y = 0.004 + T0 * 2; book.add(back, front);
  const spine = put(box(0.008, 0.034, H, dark, 0.003), -0.003, 0.017, 0); book.add(spine); book.position.x = -W / 2;
  let plate = null; const R = own(std({ roughness: 0.92, color: 0xe9e9e9 })), L = own(std({ roughness: 0.92, color: 0xe9e9e9 })); const rp = put(mesh(new THREE.PlaneGeometry(W - 0.012, H - 0.016), R, false), W / 2 - 0.002, 0.004 + T0 + 0.0006, 0, -Math.PI / 2), lp = put(mesh(new THREE.PlaneGeometry(W - 0.012, H - 0.016), L, false), W / 2 - 0.002, -T0 - 0.0006, 0, Math.PI / 2, 0, Math.PI); back.add(rp); half.add(lp); const leafM = own(std({ color: 0xf7efdd, roughness: 0.95, side: THREE.DoubleSide })), leaf = new THREE.Group(); leaf.add(put(mesh(new THREE.PlaneGeometry(W - 0.012, H - 0.016), leafM), W / 2, 0, 0, -Math.PI / 2)); leaf.position.y = 0.004 + T0 + 0.004; leaf.visible = false; book.add(leaf);
  const red = std({ color: 0xd8262c, roughness: 0.7 }), mark = put(box(0.007, 0.0012, 0.05, red), W * 0.72, 0.017, H / 2 + 0.018); book.add(mark); action(root, 'What we sell', '');
  const S = { open: false, k: 0, busy: false, at: 0, from: 0 }; let had = '';
  const list = () => read().items; const sync = () => { const l = read(); S.at = Math.max(0, l.items.findIndex((x) => x.id === l.cur)); S.from = Math.floor(S.at / FIT) * FIT; };
  function paint(force) { const l = read(), key = JSON.stringify([l, S.at, S.from]); if (key === had && !force) return; had = key; const n = l.name.toUpperCase(); if (plate?.userData.n !== n) { plate?.removeFromParent(); plate = put(brass(M, n, 0.15, 0.036), W / 2 + 0.002, 0.0046, -0.055, -Math.PI / 2); plate.userData.n = n; half.add(plate); plate.traverse((o) => { o.userData.zone = 'bench'; }); } root.userData.action.title = l.name; const bad = l.items.some((x) => weak(x).length); mark.material = bad ? red : M.brass; if (!S.open) return kick(); for (const [m, t] of [[L, leftPage(l, S.at, S.from)], [R, rightPage(l, l.items[S.at])]]) { m.map?.dispose(); m.map = t; m.needsUpdate = true; } kick(); }
  function pose(k) { S.k = k; const e = smooth(Math.min(1, k * 1.5)), o = smooth(Math.max(0, (k - 0.35) / 0.65)); root.position.set(rest.x + (up.x - rest.x) * e, rest.y + (up.y - rest.y) * e + Math.sin(e * Math.PI) * 0.12, rest.z + (up.z - rest.z) * e); root.rotation.y = rest.r * (1 - e); root.scale.setScalar(1 + 0.62 * e); book.position.x = -W / 2 * (1 - o); front.rotation.z = Math.PI * o; front.position.y = 0.004 + T0 * 2 * (1 - o); front.position.x = -0.0015 * o; mark.visible = o < 0.5; spine.scale.y = 1 - 0.48 * o; spine.position.y = 0.017 * (1 - 0.48 * o); kick(); }
  function open() { if (S.open || S.busy) return; S.open = S.busy = true; sync(); paint(true); hooks.clear(true); const a = S.k; animate(T(1150), (k) => pose(a + (1 - a) * k), reduced() ? 0 : 160, () => { S.busy = false; shadows(); hooks.changed(); }); }
  function close() { if (!S.open) return; S.open = false; const a = S.k; animate(T(780), (k) => pose(a * (1 - k)), 0, () => { S.busy = false; paint(true); shadows(); }); hooks.clear(false); hooks.changed(); }
  function turn(i) { const n = list().length; if (!n) return; i = (i + n) % n; if (i === S.at) return; const d = i > S.at ? 1 : -1; S.at = i; const l = read(); write({ ...l, cur: l.items[i].id }); const swap = Math.floor(i / FIT) * FIT !== S.from; S.from = Math.floor(i / FIT) * FIT; leaf.visible = true; let done = false; animate(T(swap ? 520 : 440), (k) => { leaf.rotation.z = Math.PI * (d > 0 ? easeOut(k) : 1 - easeOut(k)); if (!done && k > 0.42) { done = true; paint(); } }, 0, () => { leaf.visible = false; if (!done) paint(); shadows(); }); hooks.changed(); }
  function tap(point) { // the left page picks, the right page is for writing
    const p = book.worldToLocal(point.clone()); if (p.x > 0) return 'edit'; const y = ((p.z / (H - 0.016)) + 0.5) * PH, i = Math.floor((y - TOP) / ROW) + S.from; if (!list().length) return 'new'; if (y < TOP) return 'name'; if (i >= S.from && i < Math.min(list().length, S.from + FIT)) turn(i); return ''; }
  paint(true); return { root, state: S, open, close, turn, tap, paint, step: (d) => turn(S.at + d), current: () => list()[S.at] || null, saved: (it) => { const l = read(); write({ ...l, cur: it?.id || l.items[0]?.id || '' }); sync(); had = ''; paint(true); hooks.changed(); } };
}
