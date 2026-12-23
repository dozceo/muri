// Your open windows, pegged on a line above the bench. The one in front is bigger, with yellow pegs.
// Tap one to go to it. Pull one off the line to close it.
import * as THREE from 'three';
import { V, std, mesh, put, group, pic, text, round, clip, fit, own, free, rope, peg, backOut, easeOut, SANS, BLACK } from './pieces.js';

const W = 640, H = 400, B = 20, F = 74, RATIO = (H + B + F) / (W + B * 2), Z = -2.12, X0 = -1.3, X1 = 1.5, MAX = 7;
const sag = (x) => -0.06 * (1 - Math.pow((x - (X0 + X1) / 2) / ((X1 - X0) / 2), 2));
export const sheet = new THREE.PlaneGeometry(1, RATIO, 12, 8).translate(0, -RATIO / 2, 0); // hangs from its top edge, with a little curl
{ const p = sheet.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.015 * Math.sin(p.getX(i) * 2.2 + 0.4) + 0.05 * Math.pow(p.getY(i) / RATIO + 0.5, 2)); sheet.computeVertexNormals(); }

export function createLine({ parent, M, animate, kick, shadows, reduced, hooks }) {
  const root = new THREE.Group(), line = new THREE.Group(); parent.add(root); root.add(line); root.position.y = 1.7;
  const cord = std({ color: 0xf6f1e6, roughness: 0.9 }), yellow = std({ color: 0xffc531, roughness: 0.45 });
  line.add(rope(Array.from({ length: 25 }, (_, i) => { const x = X0 - 0.06 + ((X1 - X0 + 0.12) * i) / 24; return V(x, sag(x), Z); }), 0.0034, cord, 100)); root.visible = false;
  const prints = new Map(); let wins = [], held = null, shown = false, more = null;

  /* ---------- one window as a photo print ---------- */
  const img = (u, f) => { const i = new Image(); i.onload = () => f(i); i.src = u; };
  function paint(p) {
    const w = p.win; if (p.mat.map) p.mat.map.dispose();
    p.mat.map = pic(W + B * 2, H + B + F, (x) => {
      x.fillStyle = '#fbf8f1'; x.fillRect(0, 0, W + B * 2, H + B + F); x.save(); x.beginPath(); x.rect(B, B, W, H); x.clip();
      if (p.shot) { const s = Math.max(W / p.shot.width, H / p.shot.height), a = p.shot.width * s, b = p.shot.height * s; x.fillStyle = '#20242b'; x.fillRect(B, B, W, H); x.drawImage(p.shot, B + (W - a) / 2, B, a, b); if (w.min) { x.fillStyle = 'rgba(251,248,241,.28)'; x.fillRect(B, B, W, H); } }
      else { x.fillStyle = '#dfe6ec'; x.fillRect(B, B, W, H); if (p.icon) { x.imageSmoothingQuality = 'high'; x.drawImage(p.icon, B + W / 2 - 60, B + 110, 120, 120); } else text(x, (w.app[0] || '?').toUpperCase(), B + W / 2, B + 240, `150px ${BLACK}`, '#9fb0bf', 'center'); x.font = `700 30px ${SANS}`; text(x, clip(x, w.title || w.app, W - 80), B + W / 2, B + 300, x.font, '#5d6b78', 'center'); }
      x.restore(); const y = H + B + 48; if (p.icon) x.drawImage(p.icon, B, H + B + 22, 34, 34); x.font = `700 32px ${SANS}`; const a = clip(x, w.app, 300); text(x, a, B + (p.icon ? 46 : 0), y, x.font, '#1b1f24'); const m = x.measureText(a).width + (p.icon ? 46 : 0) + 16, room = W - m - (w.front ? 118 : 0); x.font = `500 28px ${SANS}`; if (w.title && room > 60) text(x, clip(x, w.title, room), B + m, y, x.font, '#6b6f75');
      if (w.front) { round(x, W + B - 102, H + B + 18, 102, 40, 20, '#ffc531'); text(x, 'front', W + B - 51, H + B + 46, `700 24px ${SANS}`, '#1b1f24', 'center'); }
    }); p.mat.needsUpdate = true; kick();
  }
  function make(w) {
    const mat = own(std({ color: 0xdedede, roughness: 0.5, side: THREE.DoubleSide })), sh = mesh(sheet, mat), pegs = [peg(M.oakLight), peg(M.oakLight)], g = group(sh, ...pegs); line.add(g);
    const p = { g, sh, mat, pegs, win: w, shot: null, icon: null, x: 0, w: 0.4, seed: ((w.h * 7919) % 100) / 100 - 0.5 }; g.userData.window = w.h; prints.set(w.h, p); if (w.icon) img(w.icon, (i) => { p.icon = i; paint(p); }); return p;
  }
  // width and place of every print; each hangs from two pegs
  function pose(p, x, w, z, dy = 0, swing = 0) { p.x = x; p.w = w; p.z = z; const s = p.seed; p.g.position.set(x, sag(x) + dy, Z + z); p.sh.scale.setScalar(w); p.sh.position.y = 0.014; p.sh.rotation.set(0.035 + swing, s * 0.12, s * 0.035); p.pegs.forEach((q, i) => { const d = (i ? 1 : -1) * w * 0.4; q.position.set(d, sag(x + d) - sag(x) + 0.004, 0.004); q.rotation.z = s * 0.14; }); }
  function layout(fresh) {
    const list = wins.slice(0, MAX), n = list.length, big = 1.24, gap = 0.035; const w = Math.min(0.42, (X1 - X0 - 0.1 - gap * n) / (n + (list.some((q) => q.front) ? big - 1 : 0) || 1)); const sizes = list.map((q) => (q.front ? w * big : w)), total = sizes.reduce((a, b) => a + b, 0) + gap * (n - 1); let x = (X0 + X1) / 2 - total / 2;
    list.forEach((q, i) => {
      const p = prints.get(q.h), to = { x: x + sizes[i] / 2, w: sizes[i], z: q.front ? 0.045 : 0.004 }; x += sizes[i] + gap; p.pegs.forEach((k) => { k.material = q.front ? yellow : M.oakLight; });
      if (fresh.has(q.h) && shown && !reduced()) animate(620, (k) => { const e = backOut(k); pose(p, to.x, to.w, to.z, (1 - e) * 0.5, Math.sin(k * 11) * 0.16 * (1 - k)); }, i * 40);
      else if (!p.w0 || !shown || reduced()) pose(p, to.x, to.w, to.z); else if (Math.abs(p.x - to.x) + Math.abs(p.w - to.w) + Math.abs(p.z - to.z) > 0.002) { const a = { x: p.x, w: p.w, z: p.z }; animate(420, (k) => { const e = easeOut(k); pose(p, a.x + (to.x - a.x) * e, a.w + (to.w - a.w) * e, a.z + (to.z - a.z) * e, 0, Math.sin(k * 9) * 0.05 * (1 - k)); }); }
      p.w0 = 1;
    });
    if (more) { free(more); more = null; } const rest = wins.length - MAX; if (rest > 0) { const t = pic(300, 160, (c, a, b) => { c.fillStyle = '#ffe07a'; c.fillRect(0, 0, a, b); text(c, '+' + rest, a / 2, 112, `92px ${BLACK}`, '#1b1f24', 'center'); }); more = put(mesh(new THREE.PlaneGeometry(0.13, 0.07), own(std({ map: t, roughness: 0.9, side: THREE.DoubleSide })), true), X1 - 0.02, sag(X1) - 0.045, Z + 0.004, 0, 0, 0.05); more.userData.window = 'more'; line.add(more); }
  }
  function drop(p, flung) { prints.delete(p.win.h); const y = p.g.position.y, z = p.g.position.z, r = flung ? 0.9 : 0.5; p.pegs.forEach((q) => { q.visible = false; }); animate(reduced() ? 1 : 520, (k) => { p.g.position.y = y - k * k * 1.7; p.g.position.z = z + k * 0.25; p.g.rotation.x = -k * r; p.g.rotation.z = k * p.seed * 2; }, 0, () => { free(p.sh); p.g.removeFromParent(); kick(); }); }

  /* ---------- from the laptop ---------- */
  function set(list) {
    const old = wins; const at = (h) => { const i = old.findIndex((w) => w.h === h); return i < 0 ? 1e9 : i; }; wins = list.map((w, i) => ({ ...w, i })).sort((a, b) => at(a.h) - at(b.h) || b.i - a.i); // everything keeps its place on the line; new ones join at the end
    if (wins.length > MAX) { const f = wins.findIndex((w) => w.front); if (f >= MAX) wins.splice(MAX - 1, 0, ...wins.splice(f, 1)); }
    const seen = new Set(wins.slice(0, MAX).map((w) => w.h)), fresh = new Set(); for (const [h, p] of prints) if (!seen.has(h) && p !== held) drop(p, p.closing);
    wins.slice(0, MAX).forEach((w) => { let p = prints.get(w.h); if (!p) { p = make(w); if (shots.has(w.h)) p.shot = shots.get(w.h); paint(p); fresh.add(w.h); } else { const q = p.win; p.win = w; if (q.title !== w.title || q.front !== w.front || q.min !== w.min) paint(p); } });
    layout(fresh); visible(); shadows();
  }
  const shots = new Map(); // the last picture of each window, for this session only
  function pics(o) { for (const h in o) img(o[h], (i) => { shots.set(Number(h), i); const p = prints.get(Number(h)); if (p) { p.shot = i; paint(p); } }); for (const h of shots.keys()) if (!wins.some((w) => w.h === h)) shots.delete(h); }
  const LIFT = { room: 1.7, bench: 1.53, card: 1.53, radio: 1.53, letter: 1.53 }; let y = 1.7, hidden = false;
  function visible() { root.visible = shown = wins.length > 0 && y < 2.8; }
  function place(view, off) { // it hangs lower while you're at the bench, and goes up out of the way everywhere else
    hidden = !!off; const to = hidden ? 3.05 : LIFT[view] || 3.05; if (to === y) return; const a = y; y = to; if (wins.length) root.visible = true; animate(reduced() ? 1 : 900, (k) => { root.position.y = a + (to - a) * (1 - Math.pow(1 - k, 3)); }, 0, () => { visible(); shadows(); });
  }
  /* ---------- by hand ---------- */
  const of = (o) => { while (o) { if (o.userData.window) return o.userData.window === 'more' ? 'more' : prints.get(o.userData.window); o = o.parent; } return null; };
  const tip = (p) => (p === 'more' ? 'More windows' : p.win.app + (p.win.title ? ' · ' + p.win.title.slice(0, 60) : ''));
  async function tap(p) { if (p === 'more') return hooks.more(wins.slice(MAX)); const g = p.g, z = g.position.z; animate(reduced() ? 1 : 260, (k) => { g.position.z = z + Math.sin(k * Math.PI) * 0.09; }); const r = await hooks.act('front', p.win.h); if (!r.ok) hooks.toast(r.error); }
  function grab(p) { if (p === 'more') return; held = p; p.y0 = p.g.position.y; p.x0 = p.g.position.x; }
  const near = new THREE.Plane(V(0, 0, 1), 1.42), inHand = V(0, 0, 0); // once it's off the line it comes over the bench, towards you
  function drag(dx, dy, ray) { if (!held) return; const pull = Math.max(0, -dy), p = held; p.off = pull > 0.13; const h = p.off && ray.intersectPlane(near, inHand); p.g.position.set(h ? h.x : p.x0 + dx * 0.2, h ? h.y - root.position.y + p.w * 0.2 : p.y0 - pull * 0.45, h ? h.z : Z + p.z); p.sh.rotation.x = 0.035 - Math.min(0.5, pull); p.pegs.forEach((q) => { q.visible = !p.off; }); kick(); shadows(); return p.off; }
  async function release() {
    const p = held; held = null; if (!p) return; if (!p.off) { const a = p.g.position.y, b = p.g.position.x; return animate(reduced() ? 1 : 420, (k) => { const e = backOut(k); p.g.position.y = a + (p.y0 - a) * e; p.g.position.x = b + (p.x0 - b) * e; p.g.position.z = Z + p.z; p.sh.rotation.x = 0.035 + Math.sin(k * 10) * 0.12 * (1 - k); }, 0, shadows); }
    p.off = false; p.closing = true; const r = await hooks.act('close', p.win.h); if (r.ok && !r.asks) { if (prints.has(p.win.h)) { wins = wins.filter((w) => w.h !== p.win.h); drop(p, true); layout(new Set()); } return hooks.toast('Closed ' + p.win.app); }
    p.closing = false; p.pegs.forEach((q) => { q.visible = true; }); const a = p.g.position.clone(); animate(500, (k) => { const e = backOut(k); p.g.position.set(a.x + (p.x0 - a.x) * e, a.y + (p.y0 - a.y) * e, a.z + (Z + p.z - a.z) * e); p.sh.rotation.x = 0.035; }, 0, shadows); hooks.toast(r.ok ? p.win.app + ' wants to ask you something first' : 'Not closed', r.ok ? '' : r.error);
  }
  return { root, set, pics, place, of, tip, tap, grab, drag, release, held: () => !!held, list: () => wins, shot: (h) => shots.get(h), z: Z, repaint: () => prints.forEach(paint), sheet, matOf: (h) => prints.get(h)?.mat };
}
