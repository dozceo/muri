// The House: an architect's section model of your work. Floors are areas, rooms are projects,
// a lit room is running, a dark one is where you left it. Built from your rooms, so it changes as they do.
import * as THREE from 'three';
import { FLOORS, roomsOn } from './places.js';

export const FH = 1.5; const SLAB = 0.12, D = 2.2, ZB = -D / 2, ZF = D / 2, CORE = 0.64, SHAFT = 0.84;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const backOut = (k) => 1 + 2.1 * Math.pow(k - 1, 3) + 1.1 * Math.pow(k - 1, 2);

/* ---------- geometry batches: everything still on a floor becomes two draw calls ---------- */
const col = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e3 = new THREE.Euler(), v3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
class Batch {
  constructor() { this.parts = { card: [], ply: [] }; }
  push(g, c, x, y, z, rx = 0, ry = 0, rz = 0, mat = 'card') {
    m4.compose(v3.set(x, y, z), q.setFromEuler(e3.set(rx, ry, rz)), one); g.applyMatrix4(m4); this.parts[mat].push([g, col.set(c).clone()]); return this;
  }
  box(c, w, h, d, x, y, z, ry = 0, rx = 0, rz = 0) { return this.push(new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz); }
  ply(w, h, d, x, y, z, c = '#ffffff', ry = 0) { return this.push(new THREE.BoxGeometry(w, h, d), c, x, y, z, 0, ry, 0, 'ply'); }
  cyl(c, rt, rb, h, x, y, z, rx = 0, rz = 0, seg = 18) { return this.push(new THREE.CylinderGeometry(rt, rb, h, seg), c, x, y, z, rx, 0, rz); }
  ball(c, r, x, y, z, sy = 1) { return this.push(new THREE.SphereGeometry(r, 18, 12).scale(1, sy, 1), c, x, y, z); }
  build(mats) {
    const out = [];
    for (const k in this.parts) {
      const ps = this.parts[k]; if (!ps.length) continue; let nv = 0, ni = 0; ps.forEach(([g]) => { nv += g.attributes.position.count; ni += g.index.count; });
      const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), C = new Float32Array(nv * 3), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let o = 0, i = 0;
      ps.forEach(([g, c]) => {
        const p = g.attributes.position.array, n = g.attributes.normal.array, cnt = p.length / 3; P.set(p, o * 3); N.set(n, o * 3);
        for (let j = 0; j < cnt; j++) { const a = Math.abs(n[j * 3]), b = Math.abs(n[j * 3 + 1]), X = p[j * 3], Y = p[j * 3 + 1], Z = p[j * 3 + 2]; U[(o + j) * 2] = (a > 0.6 ? Z : X) * 0.42; U[(o + j) * 2 + 1] = (b > 0.6 ? Z : Y) * 0.42; C.set([c.r, c.g, c.b], (o + j) * 3); }
        const ix = g.index.array; for (let j = 0; j < ix.length; j++) I[i++] = ix[j] + o; o += cnt; g.dispose();
      });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
      const m = new THREE.Mesh(g, mats[k]); m.castShadow = m.receiveShadow = true; out.push(m);
    }
    return out;
  }
}

/* ---------- what stands in a room ---------- */
const INK = '#23262b', WHITE = '#f6f4ef', RED = '#d7262b';
function peg(b, c, x, y, z, s = 1) { b.cyl(c, 0.035 * s, 0.075 * s, 0.26 * s, x, y + 0.13 * s, z); b.ball('#e9c9a4', 0.055 * s, x, y + 0.3 * s, z); }
function desk(b, x, y, z, w = 0.85) { b.ply(w, 0.04, 0.4, x, y + 0.45, z); for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(INK, 0.03, 0.44, 0.03, x + sx * (w / 2 - 0.04), y + 0.22, z + sz * 0.16); }
function chair(b, c, x, y, z, ry = 0) { b.box(c, 0.24, 0.035, 0.24, x, y + 0.27, z, ry); b.box(c, 0.24, 0.26, 0.03, x + Math.sin(ry) * 0.12, y + 0.42, z + Math.cos(ry) * 0.12, ry); b.cyl(INK, 0.014, 0.014, 0.26, x, y + 0.13, z); b.cyl(INK, 0.1, 0.11, 0.018, x, y + 0.012, z); }
function plant(b, x, y, z, s = 1) { b.cyl('#b8735a', 0.075 * s, 0.055 * s, 0.13 * s, x, y + 0.065 * s, z); for (let i = 0; i < 6; i++) { const a = i * 1.05; b.ball(i % 2 ? '#3f7a4a' : '#5a9a5f', 0.075 * s, x + Math.cos(a) * 0.055 * s, y + (0.2 + (i % 3) * 0.075) * s, z + Math.sin(a) * 0.05 * s, 1.35); } }
function books(b, x, y, z, n, seed = 0) { const cs = ['#c8392f', '#2b5fd9', '#e3b23c', '#2f7f6d', '#7a4a3a', '#f0ece2']; for (let i = 0; i < n; i++) b.box(cs[(i + seed) % 6], 0.034, 0.15 + ((i * 7 + seed) % 4) * 0.018, 0.12, x + i * 0.037, y + 0.085, z); }
const KITS = {
  build(b, x, y, z, w, c, i) {
    desk(b, x, y, -0.38, 0.9); b.box(INK, 0.42, 0.27, 0.022, x - 0.12, y + 0.66, -0.47); b.box('#9fe5da', 0.38, 0.23, 0.006, x - 0.12, y + 0.66, -0.456); b.box(INK, 0.04, 0.08, 0.04, x - 0.12, y + 0.5, -0.47); b.box(WHITE, 0.26, 0.012, 0.09, x - 0.12, y + 0.477, -0.3);
    chair(b, c, x - 0.1, y, 0.02);
    const rx = x + w / 2 - 0.24; b.box(INK, 0.26, 0.84, 0.3, rx, y + 0.42, -0.72); for (let k = 0; k < 6; k++) { b.box('#3a3f46', 0.22, 0.09, 0.01, rx, y + 0.12 + k * 0.13, -0.565); b.box(k % 2 ? '#5df2c0' : '#ffd166', 0.02, 0.02, 0.012, rx - 0.08, y + 0.12 + k * 0.13, -0.56); }
    if (i % 2 === 0) plant(b, x - w / 2 + 0.17, y, 0.45); else { for (let k = 0; k < 4; k++) b.cyl('#2b62b8', 0.026, 0.026, 0.5, x - w / 2 + 0.16 + k * 0.05, y + 0.25, -0.1 + (k % 2) * 0.05, 0.05, 0.06 * (k - 1.5)); }
  },
  create(b, x, y, z, w, c, i) {
    b.box('#f7dfe5', 0.8, 1.0, 0.02, x - 0.1, y + 0.62, -0.85); b.box('#f7dfe5', 0.8, 0.012, 0.75, x - 0.1, y + 0.012, -0.46); b.cyl(INK, 0.018, 0.018, 0.9, x - 0.1, y + 1.13, -0.83, 0, Math.PI / 2);
    b.cyl('#c8895a', 0.13, 0.12, 0.04, x - 0.1, y + 0.36, -0.45); b.cyl(INK, 0.016, 0.02, 0.34, x - 0.1, y + 0.18, -0.45);
    const cx = x + w * 0.24; for (let k = 0; k < 3; k++) { const a = k * 2.1 + 0.3; b.cyl(INK, 0.01, 0.01, 0.62, cx + Math.cos(a) * 0.09, y + 0.3, 0.25 + Math.sin(a) * 0.09, Math.sin(a) * 0.3, -Math.cos(a) * 0.3, 8); }
    b.box(INK, 0.14, 0.1, 0.17, cx, y + 0.66, 0.25, 0.5); b.cyl('#4a4d52', 0.035, 0.04, 0.1, cx - 0.06, y + 0.66, 0.13, Math.PI / 2 - 0.05, 0.4);
    const sx = x - w / 2 + 0.24; b.cyl(INK, 0.012, 0.012, 0.95, sx, y + 0.48, -0.1); b.box(WHITE, 0.3, 0.3, 0.05, sx + 0.04, y + 0.98, -0.12, 0.7, 0.35); if (i % 2) plant(b, x + w / 2 - 0.17, y, -0.7, 1.2);
  },
  sell(b, x, y, z, w, c, i) {
    b.ply(0.03, 0.4, 0.03, x - 0.08, y + 0.2, -0.05); b.push(new THREE.CylinderGeometry(0.29, 0.29, 0.035, 28), '#ffffff', x - 0.08, y + 0.42, -0.05, 0, 0, 0, 'ply'); chair(b, c, x - 0.5, y, -0.05, -Math.PI / 2); chair(b, c, x + 0.34, y, -0.05, Math.PI / 2);
    b.box(INK, 0.06, 0.012, 0.12, x - 0.02, y + 0.445, 0.02, 0.4); b.cyl(WHITE, 0.03, 0.026, 0.06, x - 0.2, y + 0.47, -0.1);
    const ex = x + w / 2 - 0.3; b.box(WHITE, 0.42, 0.5, 0.02, ex, y + 0.68, -0.72, -0.15, -0.1); [0.1, 0.17, 0.14, 0.27].forEach((h, k) => b.box(k === 3 ? RED : c, 0.05, h, 0.012, ex - 0.13 + k * 0.085, y + 0.5 + h / 2, -0.7 + k * 0.012, -0.15, -0.1)); for (const s of [-1, 1]) b.cyl('#a5774b', 0.012, 0.012, 0.95, ex + s * 0.15, y + 0.46, -0.72, -0.1, s * -0.06, 8);
    if (i % 2 === 0) plant(b, x - w / 2 + 0.18, y, -0.68, 1.35);
  },
  study(b, x, y, z, w, c, i) {
    const n = Math.max(1, Math.floor((w - 1.1) / 0.62)); for (let k = 0; k <= n; k++) { const sx = x + w / 2 - 0.36 - k * 0.62; if (k && sx < x + 0.55) break; for (const h of [0.06, 0.42, 0.78]) { b.ply(0.56, 0.028, 0.24, sx, y + h, -0.82); if (h > 0.05) books(b, sx - 0.24, y + h, -0.82, 10 + (k % 3), k + Math.round(h * 5)); } for (const s of [-1, 1]) b.box(INK, 0.022, 1.02, 0.24, sx + s * 0.28, y + 0.51, -0.82); }
    desk(b, x - w * 0.18, y, -0.1, 0.95); chair(b, c, x - w * 0.18, y, 0.28); b.box(WHITE, 0.26, 0.012, 0.18, x - w * 0.18, y + 0.478, -0.06, 0.1); books(b, x - w * 0.18 + 0.24, y + 0.47, -0.2, 4, 2); b.cyl(INK, 0.045, 0.05, 0.015, x - w * 0.18 - 0.34, y + 0.48, -0.2); b.cyl(INK, 0.007, 0.007, 0.26, x - w * 0.18 - 0.32, y + 0.6, -0.2, 0, -0.2, 8); b.cyl('#e3b23c', 0.03, 0.06, 0.06, x - w * 0.18 - 0.27, y + 0.72, -0.18, 0, 0.5);
  },
  ops(b, x, y, z, w, c, i) {
    for (let k = 0; k < 2; k++) { const fx = x + w / 2 - 0.2 - k * 0.31; b.box(k ? '#d9d4c8' : c, 0.28, 0.72, 0.34, fx, y + 0.36, -0.78); for (let d = 0; d < 3; d++) { b.box(k ? '#c7c1b3' : '#a67d27', 0.24, 0.2, 0.012, fx, y + 0.13 + d * 0.23, -0.6); b.box(INK, 0.07, 0.014, 0.02, fx, y + 0.17 + d * 0.23, -0.59); } }
    desk(b, x - w * 0.14, y, -0.25, 0.85); chair(b, INK, x - w * 0.14, y, 0.14); for (let k = 0; k < 3; k++) b.box(WHITE, 0.2, 0.01, 0.26, x - w * 0.14 - 0.22, y + 0.478 + k * 0.012, -0.25, k * 0.12); b.box(c, 0.16, 0.05, 0.12, x - w * 0.14 + 0.2, y + 0.5, -0.27); plant(b, x - w / 2 + 0.15, y, -0.72, 1.1);
  },
  mail(b, x, y, z, w, c, i, r) {
    const cw = Math.min(1.15, w - 0.4), cx = x; b.ply(cw, 0.95, 0.26, cx, y + 0.5, -0.85, '#e8cfa6'); const nx = Math.round(cw / 0.2); let n = r.count || 0;
    for (let k = 0; k < nx; k++) for (let j = 0; j < 4; j++) { const px = cx - cw / 2 + (k + 0.5) * (cw / nx), py = y + 0.17 + j * 0.22; b.box('#6d4f30', cw / nx - 0.03, 0.18, 0.012, px, py, -0.716); if (n > 0 && (k * 7 + j * 3) % 4 !== 1) { n--; b.box(n % 3 ? WHITE : '#ffd9d2', cw / nx - 0.06, 0.09, 0.05, px, py - 0.03, -0.7, 0, 0, 0.12); } }
    b.ply(cw, 0.04, 0.3, cx, y + 0.4, 0.05); b.box(c, cw - 0.06, 0.38, 0.04, cx, y + 0.2, 0.16);
  },
  archive(b, x, y, z, w, c, i) {
    const sw = Math.min(1.25, w - 0.3); for (const h of [0.08, 0.46, 0.84]) { b.ply(sw, 0.03, 0.34, x, y + h, -0.75, '#d6c2a0'); const n = Math.floor(sw / 0.3); for (let k = 0; k < n; k++) if ((k + i + Math.round(h * 9)) % 4) { b.box('#c6a47c', 0.25, 0.22, 0.27, x - sw / 2 + 0.17 + k * 0.3, y + h + 0.125, -0.75, ((k * 13) % 5 - 2) * 0.03); b.box(WHITE, 0.12, 0.06, 0.006, x - sw / 2 + 0.17 + k * 0.3, y + h + 0.13, -0.608); } }
    for (const s of [-1, 1]) b.box(INK, 0.03, 1.1, 0.32, x + s * (sw / 2), y + 0.55, -0.75);
    const dx = x + (i % 2 ? -1 : 1) * w * 0.2; b.ball('#e9e5dc', 0.24, dx, y + 0.2, 0.12, 0.95); b.box('#e9e5dc', 0.5, 0.26, 0.4, dx, y + 0.13, 0.12, 0.3);
  },
  lava(b, x, y, z, w, c) {
    b.ply(0.95, 0.4, 0.34, x, y + 0.2, -0.72); for (const s of [-1, 1]) { b.box(INK, 0.24, 0.5, 0.22, x + s * 0.34, y + 0.65, -0.74); b.cyl('#55585e', 0.075, 0.075, 0.02, x + s * 0.34, y + 0.58, -0.62, Math.PI / 2); b.cyl('#55585e', 0.035, 0.035, 0.02, x + s * 0.34, y + 0.77, -0.62, Math.PI / 2); }
    b.cyl('#c9ccd1', 0.045, 0.07, 0.12, x, y + 0.46, -0.7); b.cyl('#ff7a2f', 0.035, 0.06, 0.32, x, y + 0.68, -0.7); b.ball('#ffd166', 0.04, x + 0.01, y + 0.66, -0.655, 1.5); b.cyl('#c9ccd1', 0.02, 0.036, 0.07, x, y + 0.87, -0.7);
    b.ball(c, 0.27, x - 0.05, y + 0.16, 0.2, 0.68);
  },
  kick(b, x, y, z, w) {
    b.box('#5aa05f', w - 0.12, 0.015, D - 0.25, x, y + 0.01, 0); b.box('#eef6ea', 0.02, 0.004, D - 0.4, x, y + 0.02, 0); const g = Math.min(0.62, w / 2 - 0.12);
    for (const s of [-1, 1]) { b.cyl(WHITE, 0.02, 0.02, 0.72, x + s * g, y + 0.36, -0.7); b.cyl(WHITE, 0.01, 0.01, 0.78, x + s * g, y + 0.36, -0.86, 0.42); } b.cyl(WHITE, 0.02, 0.02, g * 2, x, y + 0.72, -0.7, 0, Math.PI / 2);
    for (let k = 1; k < 8; k++) b.box('#dfe5e0', 0.004, 0.7, 0.004, x - g + (k * g) / 4, y + 0.36, -0.86, 0, 0.42); for (let k = 1; k < 5; k++) b.box('#dfe5e0', g * 2, 0.004, 0.004, x, y + k * 0.14, -1.0 + k * 0.06);
    b.ball(WHITE, 0.085, x + 0.12, y + 0.1, 0.25); for (let k = 0; k < 5; k++) b.ball(INK, 0.03, x + 0.12 + Math.cos(k * 1.26) * 0.06, y + 0.1 + Math.sin(k * 1.26) * 0.06, 0.25 + 0.035);
  },
  shelf(b, x, y, z, w, c) {
    b.box(INK, 0.72, 0.42, 0.03, x - 0.12, y + 0.72, -0.86); b.box('#8fd3ff', 0.67, 0.37, 0.006, x - 0.12, y + 0.72, -0.842); b.box('#ff7fa8', 0.67, 0.13, 0.007, x - 0.12, y + 0.6, -0.841); b.box('#ffd166', 0.09, 0.09, 0.008, x + 0.02, y + 0.74, -0.84); b.ply(0.95, 0.22, 0.3, x - 0.12, y + 0.12, -0.78); b.box(WHITE, 0.09, 0.22, 0.2, x + 0.22, y + 0.34, -0.78);
    const ax = x + w / 2 - 0.24; b.box(RED, 0.3, 0.95, 0.34, ax, y + 0.48, -0.5, -0.35); b.box(INK, 0.24, 0.2, 0.02, ax - 0.06, y + 0.74, -0.33, -0.35, -0.2); b.box('#ffd166', 0.28, 0.1, 0.02, ax - 0.06, y + 0.92, -0.33, -0.35); b.ball(c, 0.25, x - 0.15, y + 0.15, 0.2, 0.68);
  },
};

/* ---------- painted walls ---------- */
function fit(ctx, text, maxW, size, font) { do { ctx.font = font.replace('$', size); size -= 3; } while (ctx.measureText(text).width > maxW && size > 14); return size + 3; }
const mix = (a, b, k) => '#' + col.set(a).lerp(new THREE.Color(b), k).getHexString();
function wallCanvas(r, f, w, h, drop) {
  const S = 270, c = document.createElement('canvas'); c.width = Math.round(w * S); c.height = Math.round(h * S); const x = c.getContext('2d'); const W = c.width, H = c.height;
  const dim = r.state === 'off' || r.state === 'done'; const base = r.special === 'kick' ? '#8fc4e8' : dim ? mix(f.color, '#8b8a86', 0.42) : f.color;
  x.fillStyle = base; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(255,255,255,.10)'; x.fillRect(0, H * 0.72, W, H); x.fillStyle = 'rgba(0,0,0,.10)'; x.fillRect(0, H * 0.72 - 3, W, 4);
  const words = r.name.split(/\s+/); let lines = [r.name]; if (words.length > 1 && r.name.length > 8) { const half = Math.ceil(words.length / 2); lines = [words.slice(0, half).join(' '), words.slice(half).join(' ')]; }
  const max = W * 0.88; let size = 200; lines.forEach((l) => { size = Math.min(size, fit(x, l, max, lines.length > 1 ? H * 0.2 : H * 0.27, '400 $px "Archivo Black"')); }); x.font = `400 ${size}px "Archivo Black"`; x.fillStyle = dim ? 'rgba(255,255,255,.72)' : '#fff';
  let y = H * (0.07 + drop) + size * 0.82; lines.forEach((l) => { x.fillText(l, W * 0.06, y); y += size * 0.95; });
  const sub = r.count != null ? (r.count ? r.count + ' waiting' : 'Empty') : r.state === 'done' ? 'Finished' : r.next || ''; if (sub) { x.font = `700 ${Math.round(H * 0.062)}px "Space Grotesk"`; x.fillStyle = r.state === 'needs_you' ? '#fff2c4' : 'rgba(255,255,255,.88)'; const wds = sub.split(' '); let line = '', n = 0; y -= size * 0.5 - H * 0.045; for (const wd of wds) { if (x.measureText(line + wd).width > max && line) { x.fillText(line, W * 0.062, y); y += H * 0.075; line = ''; if (++n >= 2) break; } line += wd + ' '; } if (n < 2) x.fillText(line, W * 0.062, y); }
  if (r.state === 'needs_you') { x.fillStyle = '#ffb02e'; x.beginPath(); x.arc(W * 0.93, H * (0.12 + drop), H * 0.036, 0, 7); x.fill(); }
  return c;
}
function studioCanvas(custom, w, h) {
  const S = 220, c = document.createElement('canvas'); c.width = w * S; c.height = h * S; const x = c.getContext('2d'); const W = c.width, H = c.height; x.fillStyle = '#f1efea'; x.fillRect(0, 0, W, H);
  const cc = custom.corner; if (cc.on) { x.fillStyle = cc.color; x.beginPath(); x.moveTo(0, 0); x.lineTo(W * 0.27, 0); x.lineTo(W * 0.27, H * 0.62); x.quadraticCurveTo(W * 0.21, H * 0.7, W * 0.19, H); x.lineTo(0, H); x.fill(); x.fillStyle = cc.ink; let y = H * 0.2; cc.lines.forEach((l) => { const s = fit(x, l, W * 0.22, H * 0.17, '400 $px "Archivo Black"'); x.fillText(l, W * 0.022, y); y += Math.max(s, H * 0.12) * 1.02; }); }
  x.fillStyle = '#c69a62'; x.fillRect(W * 0.35, H * 0.14, W * 0.27, H * 0.42); x.strokeStyle = custom.quote.color; x.lineWidth = H * 0.018; x.strokeRect(W * 0.335, H * 0.08, W * 0.3, H * 0.54); ['#fff', '#ffe08a', '#f6c0cf', '#bcd7f5', '#fff', '#dfeccc', '#fff'].forEach((k, i) => { x.fillStyle = k; x.fillRect(W * (0.365 + (i % 4) * 0.062), H * (0.19 + Math.floor(i / 4) * 0.17), W * 0.048, H * 0.12); });
  if (custom.words.on) { x.fillStyle = custom.words.ink; custom.words.lines.slice(0, 4).forEach((l, i) => { x.font = `400 ${H * 0.12}px "Archivo Black"`; x.fillText(l + '.', W * (0.675 + (i % 2) * 0.012), H * (0.2 + i * 0.125)); }); }
  return c;
}
function coreCanvas(f, n, h) { const c = document.createElement('canvas'); c.width = 170; c.height = Math.round((170 * h) / CORE); const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); x.fillStyle = '#fff'; x.save(); x.translate(c.width * 0.72, c.height * 0.94); x.rotate(-Math.PI / 2); fit(x, f.name.toUpperCase(), c.height * 0.72, 104, '400 $px "Archivo Black"'); x.fillText(f.name.toUpperCase(), 0, 0); x.restore(); x.font = '700 44px "JetBrains Mono"'; x.textAlign = 'center'; x.fillText(n, c.width / 2, 56); return c; }
function boardCanvas(custom) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 330; const x = c.getContext('2d'); const k = custom.quote; x.fillStyle = k.color; x.fillRect(0, 0, 1024, 330); x.fillStyle = '#fff'; const ws = (k.text || '').split(' '); const lines = []; let l = ''; x.font = '400 92px "Archivo Black"'; ws.forEach((w) => { if (x.measureText(l + w).width > 900 && l) { lines.push(l.trim()); l = ''; } l += w + ' '; }); lines.push(l.trim());
  const L = lines.slice(0, 3), s = Math.min(92, 236 / L.length); L.forEach((t, i) => { fit(x, t, 900, s, '400 $px "Archivo Black"'); x.fillText(t, 56, 40 + s * 0.86 + i * s * 1.02); }); x.font = '700 28px "Space Grotesk"'; x.fillText(k.by ? '— ' + k.by : '', 58, 304); return c;
}
const tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const g = x.createRadialGradient(64, 40, 4, 64, 58, 66); g.addColorStop(0, 'rgba(255,226,170,1)'); g.addColorStop(0.45, 'rgba(255,196,120,.42)'); g.addColorStop(1, 'rgba(255,170,90,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return tex(c); });

export function createHouse({ mats, env, phone, getCustom, mailCount }) {
  const scene = new THREE.Scene(); scene.environment = env; const camera = new THREE.PerspectiveCamera(16, 1, 2, 240);
  const M = {
    card: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }),
    ply: new THREE.MeshStandardMaterial({ map: mats.maple.map, vertexColors: true, roughness: 0.6 }),
    ground: new THREE.MeshStandardMaterial({ color: 0xcdd6c2, roughness: 1 }),
  };
  const hemi = new THREE.HemisphereLight(0xeaf2fa, 0x9a8468, 0.9); const sun = new THREE.DirectionalLight(0xffeccc, 3.4); sun.position.set(-9, 15, 13); sun.target.position.set(0, 4, 0); sun.castShadow = true; sun.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 50 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(hemi, sun, sun.target);
  const lamps = Array.from({ length: phone ? 4 : 8 }, () => { const l = new THREE.PointLight(0xffcf94, 0, 2.9, 1.6); scene.add(l); return l; });
  const world = new THREE.Group(); scene.add(world); const floors = {}; const cells = []; const glow = glowTex();
  let fogAt = 50, W = 9, day = 1, intro = null, cabin = null, liftY = 0, liftGoal = 0, focus = null;
  const idx = (id) => FLOORS.findIndex((f) => f.id === id); const ground = idx('ops');
  const yOf = (id) => (ground - idx(id)) * FH; const top = () => yOf('play') + FH;

  function shell() { // ground, earth, neighbours, trees, roof, shaft
    if (floors._shell) { world.remove(floors._shell); floors._shell.traverse((o) => { o.geometry?.dispose(); }); }
    const g = new THREE.Group(); floors._shell = g; world.add(g); const b = new Batch(); const L = -W / 2 - CORE, Rr = W / 2 + SHAFT, by = -FH - SLAB;
    const gp = new THREE.Mesh(new THREE.PlaneGeometry(120, 60).rotateX(-Math.PI / 2).translate(0, 0, -30 + ZF + 0.12), M.ground); gp.receiveShadow = true; g.add(gp);
    for (const [y0, y1, c] of [[0, -0.16, '#8fa07a'], [-0.16, -0.62, '#b6966d'], [-0.62, -1.62, '#a08058'], [-1.62, -7, '#866846']]) for (const s of [-1, 1]) { const x0 = s < 0 ? -46 : Rr + 0.1, x1 = s < 0 ? L - 0.1 : 46; b.box(c, x1 - x0, y0 - y1, 2, (x0 + x1) / 2, (y0 + y1) / 2, ZF - 0.89); }
    b.box('#77593a', Rr - L + 0.4, 6, 2, (L + Rr) / 2, by - 3.02, ZF - 0.89); for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1; b.ball(i % 3 ? '#c9b28d' : '#6f5438', 0.05 + (i % 4) * 0.025, s * (Math.abs(s < 0 ? L : Rr) + 0.5 + ((i * 1.7) % 9)), -0.4 - ((i * 0.83) % 3.2), ZF + 0.1, 0.7); }
    const hs = [3.2, 5.4, 4.1, 6.6, 2.8, 4.9, 3.6, 5.8]; hs.forEach((h, i) => { const s = i % 2 ? 1 : -1; const x = s * (W / 2 + 3.2 + Math.floor(i / 2) * 3.3), z = -5 - (i % 3) * 2.2; b.box(i % 3 ? '#e4e2dc' : '#d8d6d0', 2.5, h, 2.2, x, h / 2, z); for (let r = 0; r < Math.floor(h / 0.75); r++) for (let k = 0; k < 4; k++) b.box((i + r * 3 + k * 5) % 7 ? '#c4cad0' : '#f3dca4', 0.3, 0.36, 0.02, x - 0.85 + k * 0.56, 0.6 + r * 0.72, z + 1.11); });
    const tree = (x, z, s) => { b.cyl('#8a6a4a', 0.04 * s, 0.055 * s, 0.7 * s, x, 0.35 * s, z); b.ball('#6f9a62', 0.42 * s, x, 1.0 * s, z, 1.12); b.ball('#84ad72', 0.29 * s, x + 0.2 * s, 0.86 * s, z + 0.14); };
    for (const [x, z, s] of [[L - 1.1, 0.1, 1], [L - 2.9, -1.4, 1.35], [L - 4.9, -0.3, 1.1], [Rr + 1.2, -0.4, 1.2], [Rr + 3.1, 0.2, 0.95], [Rr + 5, -1.6, 1.4]]) tree(x, z, s);
    b.box(INK, 0.05, 0.7, 0.05, L - 0.5, 0.35, 0.75); b.box(RED, 0.2, 0.16, 0.32, L - 0.5, 0.74, 0.75); b.box('#ffd166', 0.02, mailCount() ? 0.2 : 0.02, 0.06, L - 0.385, mailCount() ? 0.86 : 0.74, 0.7);
    // roof terrace: your goal on a billboard
    const ty = top(); b.ply(W + CORE + SHAFT + 0.24, SLAB, D + 0.24, (Rr + L) / 2, ty + SLAB / 2, 0); for (const s of [-1, 1]) b.box(WHITE, 0.08, 0.24, D + 0.2, s < 0 ? L : Rr, ty + 0.24, 0); b.box(WHITE, Rr - L, 0.24, 0.08, (Rr + L) / 2, ty + 0.24, ZB);
    const bw = Math.min(W * 0.62, 5), bh = (bw * 330) / 1024; for (const s of [-1, 0, 1]) b.box(INK, 0.05, bh + 0.5, 0.05, s * bw * 0.4, ty + (bh + 0.5) / 2 + SLAB, -0.55); b.box(INK, bw + 0.1, bh + 0.1, 0.05, 0, ty + 0.55 + bh / 2, -0.5);
    const bill = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshStandardMaterial({ map: tex(boardCanvas(getCustom())), roughness: 0.7, emissive: 0xffffff, emissiveIntensity: 0 })); bill.material.emissiveMap = bill.material.map; bill.position.set(0, ty + 0.55 + bh / 2, -0.47); g.add(bill); g.userData.bill = bill;
    plant(b, -W / 2 + 0.4, ty + SLAB, 0.4, 2.1); plant(b, W / 2 - 0.2, ty + SLAB, 0.5, 1.7); b.ply(0.9, 0.05, 0.28, -W * 0.22, ty + 0.36, 0.45); for (const s of [-1, 1]) b.box(INK, 0.04, 0.24, 0.24, -W * 0.22 + s * 0.36, ty + 0.24, 0.45);
    const tx = Math.min(W * 0.4, W / 2 - 0.75); b.cyl(INK, 0.02, 0.03, 0.4, tx, ty + 0.32, 0.45); b.cyl(WHITE, 0.045, 0.06, 0.5, tx, ty + 0.58, 0.45, 0.2, -0.85); b.cyl(INK, 0.03, 0.03, 0.9, Rr - 0.2, ty + 0.5, -0.4); b.ball(RED, 0.05, Rr - 0.2, ty + 0.97, -0.4);
    // lift shaft
    const sh = ty - by; b.box('#d9d5cc', SHAFT, sh, 0.06, W / 2 + SHAFT / 2, by + sh / 2, ZB + 0.03); b.box(WHITE, 0.07, sh, D, Rr - 0.035, by + sh / 2, 0); for (const s of [-1, 1]) b.cyl('#8b9096', 0.014, 0.014, sh, W / 2 + SHAFT / 2 + s * 0.3, by + sh / 2, -0.35, 0, 0, 8);
    b.cyl(INK, 0.01, 0.01, sh, W / 2 + SHAFT / 2, by + sh / 2, -0.2, 0, 0, 6);
    b.build(M).forEach((m) => g.add(m));
    if (cabin) world.remove(cabin); const cb = new Batch(); const cw = SHAFT - 0.24; cb.ply(cw, 0.05, 0.9, 0, 0.025, 0); cb.ply(cw, 0.05, 0.9, 0, 1.12, 0); cb.box(RED, cw, 1.1, 0.03, 0, 0.56, -0.44); cb.box(INK, 0.03, 1.1, 0.03, -cw / 2 + 0.015, 0.56, 0.43); cb.box(INK, 0.03, 1.1, 0.03, cw / 2 - 0.015, 0.56, 0.43); peg(cb, RED, 0, 0.05, 0.08, 1.25);
    cabin = new THREE.Group(); cb.build(M).forEach((m) => cabin.add(m)); cabin.position.set(W / 2 + SHAFT / 2, liftY + SLAB / 2, 0.1); world.add(cabin);
  }
  function floor(f) {
    const old = floors[f.id]; if (old) { world.remove(old); old.traverse((o) => { o.geometry?.dispose(); if (o.userData.own) { o.material.map?.dispose(); o.material.dispose(); } }); for (let i = cells.length - 1; i >= 0; i--) if (cells[i].floor === f.id) cells.splice(i, 1); }
    const g = new THREE.Group(); floors[f.id] = g; world.add(g); const b = new Batch(); const y = yOf(f.id), L = -W / 2 - CORE, Rr = W / 2 + SHAFT, base = y + SLAB / 2; const under = f.id === 'archive';
    b.ply(W + CORE + SHAFT + 0.12, SLAB, D + 0.12, (L + Rr) / 2, y, 0); b.box(RED, CORE, FH - SLAB, D, -W / 2 - CORE / 2, y + FH / 2, 0); b.box(under ? '#cfc6b6' : WHITE, W, FH - SLAB, 0.06, 0, y + FH / 2, ZB - 0.03);
    const num = ground - idx(f.id); const core = new THREE.Mesh(new THREE.PlaneGeometry(CORE, FH - SLAB), new THREE.MeshStandardMaterial({ map: tex(coreCanvas(f, num === 0 ? 'G' : num < 0 ? 'B' : String(num), FH - SLAB)), transparent: true, roughness: 0.8 })); core.userData.own = 1; core.position.set(-W / 2 - CORE / 2, y + FH / 2, ZF + 0.004); g.add(core);
    let list = f.id === 'studio' ? [{ id: '_studio', name: 'Room', special: 'room', state: 'on' }] : roomsOn(f.id); if (f.id === 'ops') list = [{ id: '_mail', name: 'Mail', special: 'inbox', state: mailCount() ? 'needs_you' : 'on', count: mailCount() }, ...list];
    const max = Math.max(2, Math.floor(W / 1.62)); let more = 0; if (list.length > max) { more = list.length - (max - 1); list = list.slice(0, max - 1); }
    if (f.id !== 'studio') { if (more) list = [...list, { id: '_more-' + f.id, name: '+' + more, special: 'more', state: 'off' }]; else if (list.length < max) list = [...list, { id: '_new-' + f.id, name: '+', special: 'new', state: 'off' }]; }
    const small = list.filter((r) => r.special === 'new').length; const nw = small ? Math.min(0.72, W / (list.length + 0.4)) : 0; const rw = (W - nw) / Math.max(1, list.length - small); let x0 = -W / 2;
    list.forEach((r, i) => {
      const w = r.special === 'new' ? nw : rw, cx = x0 + w / 2, h = FH - SLAB; const c = { r, id: r.id, floor: f.id, x0, x1: x0 + w, y0: y, y1: y + FH, lit: 0, want: r.state === 'on' ? 1 : r.state === 'needs_you' ? 0.8 : 0, box: new THREE.Box3(new THREE.Vector3(x0, y, ZB), new THREE.Vector3(x0 + w, y + FH, ZF)) };
      const prev = keepLit[r.id]; if (prev != null) c.lit = prev; if (r.special === 'more' || r.special === 'new') c.want = 0;
      if (i) b.box(under ? '#cfc6b6' : WHITE, 0.055, h, D - 0.12, x0, y + FH / 2, -0.06);
      const wc = f.id === 'studio' ? studioCanvas(getCustom(), w, h) : r.special === 'new' ? newCanvas(w, h) : wallCanvas(r, f, w - 0.05, h, Math.max(0, idx(f.id) - 3) * 0.034); const wm = new THREE.MeshStandardMaterial({ map: tex(wc), roughness: 0.86, emissive: 0xffffff, emissiveIntensity: 0 }); wm.emissiveMap = wm.map; const wall = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.05, h), wm); wall.userData.own = 1; wall.receiveShadow = true; wall.position.set(cx, y + FH / 2, ZB + 0.006); g.add(wall); c.wall = wall;
      if (r.special !== 'new') {
        const gm = new THREE.MeshBasicMaterial({ map: glow, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }); const gl = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.08, h), gm); gl.userData.own = 0; gl.position.set(cx, y + FH / 2, ZB + 0.02); const gf = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, D * 0.95), gm); gf.rotation.x = -Math.PI / 2; gf.position.set(cx, base + 0.03, 0); g.add(gl, gf); c.glow = gm;
        b.cyl(INK, 0.006, 0.006, 0.2, cx, y + FH - SLAB / 2 - 0.1, 0.12, 0, 0, 6); b.cyl(f.id === 'studio' ? INK : RED, 0.035, 0.12, 0.1, cx, y + FH - SLAB / 2 - 0.23, 0.12); c.bulb = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8), new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffd59a, emissiveIntensity: 0 })); c.bulb.position.set(cx, y + FH - SLAB / 2 - 0.29, 0.12); g.add(c.bulb);
      }
      if (f.id === 'studio') { const s = Math.min(1, W / 7); desk(b, 0, base, -0.15, 1.9 * s + 0.3); for (let k = 0; k < 3; k++) b.ply(0.15, 0.05, 0.15, -0.2 + k * 0.2, base + 0.5, -0.15); b.box(RED, 0.2, 0.22, 0.02, 0.62 * s, base + 0.58, -0.2, -0.3, -0.25); b.cyl('#c8895a', 0.13, 0.12, 0.035, 0.1, base + 0.36, 0.42); b.cyl(INK, 0.012, 0.016, 0.34, 0.1, base + 0.18, 0.42);
        const sx = -W / 2 + 0.24; for (const k of [0.12, 0.46, 0.8]) { b.ply(0.34, 0.03, 1.1, sx, base + k, -0.4); for (let j = 0; j < 4; j++) b.box(['#c6a47c', '#2b5fd9', '#3c785a', INK][(j + Math.round(k * 7)) % 4], 0.2, 0.16, 0.18, sx, base + k + 0.095, -0.78 + j * 0.25); } for (const k of [-0.93, 0.13]) b.box(INK, 0.3, 0.95, 0.025, sx, base + 0.47, k);
        b.box('#fbfbf8', 0.03, 0.72, 1.45, W / 2 - 0.05, base + 0.72, -0.1); b.box('#b9bec4', 0.05, 0.03, 1.5, W / 2 - 0.05, base + 0.35, -0.1); plant(b, W / 2 - 0.4, base, -0.78, 1.9); peg(b, WHITE, -0.5, base, 0.35, 1.2); for (let k = 0; k < 4; k++) b.cyl('#2b62b8', 0.025, 0.025, 0.5, 1.25 * s + 0.35 + (k % 2) * 0.07, base + 0.27, -0.2 + Math.floor(k / 2) * 0.07, 0.06, 0.06 * (k - 1.5)); }
      else if (r.special !== 'new' && r.special !== 'more') { b.box(mix(f.color, '#ffffff', 0.62), w * 0.72, 0.012, 1.15, cx, base + 0.008, 0.12); const k = r.special === 'inbox' ? 'mail' : r.special || f.id; (KITS[k] || KITS.build)(b, cx, base, 0, w, f.color, i, r); if (r.state === 'on') peg(b, i % 2 ? '#2b5fd9' : '#e3b23c', cx + (k === 'create' ? 0.12 : -0.34), base, 0.5, 1.15); if (r.state === 'needs_you' && k !== 'mail') { peg(b, '#ff9f1c', cx + w * 0.16, base, 0.82, 1.3); } }
      cells.push(c); x0 += w;
    });
    b.box(WHITE, 0.055, FH - SLAB, D - 0.12, W / 2, y + FH / 2, -0.06); b.build(M).forEach((m) => g.add(m)); return g;
  }
  function newCanvas(w, h) { const S = 200, c = document.createElement('canvas'); c.width = w * S; c.height = h * S; const x = c.getContext('2d'); x.fillStyle = '#e9e6df'; x.fillRect(0, 0, c.width, c.height); x.strokeStyle = '#b3aea2'; x.lineWidth = 5; x.setLineDash([16, 12]); x.strokeRect(18, 18, c.width - 36, c.height - 36); x.setLineDash([]); x.fillStyle = '#8d887b'; const s = Math.min(c.width, c.height) * 0.16; x.fillRect(c.width / 2 - s, c.height / 2 - 5, s * 2, 10); x.fillRect(c.width / 2 - 5, c.height / 2 - s, 10, s * 2); return c; }

  const keepLit = {};
  const H = {
    scene, camera, cells, FLOORS,
    layout() { const a = innerWidth / innerHeight; const w = a < 0.8 ? 4.9 : a < 1.25 ? 7 : 9.6; if (w === W && floors._shell) return false; W = w; H.rebuild(); return true; },
    rebuild(only) { cells.forEach((c) => { keepLit[c.id] = c.lit; }); if (!only || !floors._shell) { shell(); FLOORS.forEach(floor); } else [].concat(only).forEach((id) => floor(FLOORS[idx(id)])); H.shadow = true; H.changed = true; },
    setDay(d, h) { // d: 0 night … 1 day
      day = d; const dusk = clamp(1 - Math.abs(d - 0.45) / 0.45, 0, 1); hemi.intensity = 0.16 + 0.6 * d; hemi.color.set(0x7d92c8).lerp(new THREE.Color(0xeaf2fa), d); sun.intensity = 0.22 + 3.9 * d; sun.color.set(0x9db4f0).lerp(new THREE.Color(dusk > 0.3 ? 0xffb27a : 0xffeccc), Math.min(1, d * 1.6)); scene.environmentIntensity = 0.07 + 0.22 * d;
      const T0 = mixHex(0x0d1428, 0x9cc3e6, d), T1 = mixHex(0x2b3355, 0xf2efe6, d), T2 = dusk > 0.05 ? mixHex(T1, 0xffb98a, dusk * 0.7) : T1; const c = document.createElement('canvas'); c.width = 512; c.height = 512; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, T0); g.addColorStop(0.72, T2); g.addColorStop(1, T2); x.fillStyle = g; x.fillRect(0, 0, 512, 512);
      if (d < 0.35) { for (let i = 0; i < 130; i++) { x.fillStyle = `rgba(255,255,255,${(0.35 - d) * (0.6 + ((i * 37) % 10) / 6)})`; const s = i % 9 ? 1 : 1.8; x.fillRect((i * 97.3) % 512, (i * 53.7) % 330, s, s); } }
      if (scene.background?.dispose) scene.background.dispose(); scene.background = tex(c); scene.fog = new THREE.Fog(new THREE.Color(T2), fogAt + 3, fogAt + 40); M.ground.color.set(mixHex(0x39455a, 0xcdd6c2, d)); if (floors._shell) floors._shell.userData.bill.material.emissiveIntensity = 0.75 * (1 - d); H.changed = true;
    },
    intro() { intro = performance.now(); cells.forEach((c) => { c.lit = 0; }); H.changed = true; },
    liftTo(id, jump) { liftGoal = yOf(id); if (jump) liftY = liftGoal; H.changed = true; },
    cell: (id) => cells.find((c) => c.id === id),
    pick(ray) { let best = null, bd = 1e9; const p = new THREE.Vector3(); for (const c of cells) { if (ray.intersectBox(c.box, p)) { const d = p.distanceTo(ray.origin); if (d < bd) { bd = d; best = c; } } } return best; },
    // camera for a piece of the building placed inside a rectangle of the screen
    frame(id, rect) {
      const c = id && H.cell(id); let b; const L = -W / 2 - CORE, Rr = W / 2 + SHAFT; if (c) { const pad = 0.1; b = { x0: c.x0 - pad, x1: c.x1 + pad, y0: c.y0 - pad, y1: c.y1 + pad, z: ZF * 0.4 }; } else b = { x0: L - 0.25, x1: Rr + 0.25, y0: -FH - 0.45, y1: top() + 2.35, z: ZF };
      if (!c) { const d0 = Math.max((b.x1 - b.x0) / rect.w, (b.y1 - b.y0) / rect.h) * innerHeight / (2 * Math.tan((camera.fov * Math.PI) / 360)); if (scene.fog) { scene.fog.near = d0 + 3; scene.fog.far = d0 + 42; } fogAt = d0; } const t = Math.tan((camera.fov * Math.PI) / 360); const upp = Math.max((b.x1 - b.x0) / rect.w, (b.y1 - b.y0) / rect.h); const d = (upp * innerHeight) / (2 * t); const cx = (b.x0 + b.x1) / 2 - (rect.x + rect.w / 2 - innerWidth / 2) * upp, cy = (b.y0 + b.y1) / 2 + (rect.y + rect.h / 2 - innerHeight / 2) * upp;
      return { pos: [cx + d * (c ? 0.06 : 0.075), cy + d * (c ? 0.05 : 0.012), b.z + d], at: [cx, cy, b.z], fov: camera.fov };
    },
    focus(id) { focus = id; H.changed = true; },
    update(now) { // returns true while something moves
      let busy = H.changed; H.changed = false; const night = 1 - day;
      if (intro) { let left = false; FLOORS.slice().reverse().forEach((f, i) => { const k = clamp((now - intro - i * 95) / 620, 0, 1); floors[f.id].position.y = (1 - backOut(k)) * 2.6; floors[f.id].visible = k > 0; if (k < 1) left = true; }); const k = clamp((now - intro - 760) / 620, 0, 1); floors._shell.userData.bill.scale.setScalar(Math.max(0.001, backOut(k))); if (k < 1) left = true; if (!left) intro = null; busy = true; H.shadow = true; }
      if (Math.abs(liftGoal - liftY) > 0.004) { const s = liftGoal - liftY; liftY += Math.sign(s) * Math.min(Math.abs(s), Math.max(0.012, Math.min(0.16, Math.abs(s) * 0.085))); busy = true; H.lifting = true; } else H.lifting = false; if (cabin) cabin.position.y = liftY + SLAB / 2;
      const hold = intro ? 1 : 0; cells.forEach((c) => { const w = hold ? 0 : c.want; if (Math.abs(w - c.lit) > 0.01) { c.lit += (w - c.lit) * 0.1; busy = true; } else c.lit = w; const amber = c.r.state === 'needs_you'; if (c.glow) { c.glow.opacity = c.lit * (0.16 + 0.5 * night); c.glow.color.set(amber ? 0xffb060 : 0xffe2b8); } if (c.bulb) c.bulb.material.emissiveIntensity = c.lit * 5; const lab = c.r.special === 'new' ? 0.1 * night : 0.14 * night; c.wall.material.emissiveIntensity = lab + c.lit * (0.1 + 0.42 * night); });
      const lit = cells.filter((c) => c.lit > 0.05 && c.glow).sort((a, b) => (b.id === focus) - (a.id === focus)); lamps.forEach((l, i) => { const c = lit[i]; if (!c) { l.intensity = 0; return; } l.position.set((c.x0 + c.x1) / 2, c.y0 + FH - 0.42, 0.25); l.color.set(c.r.state === 'needs_you' ? 0xffa648 : 0xffd6a0); l.intensity = c.lit * (0.7 + 2.6 * night); });
      return busy || !!intro;
    },
  };
  return H;
}
const mixHex = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
