// The bench clock. Every number breathes: the hour you're in grows, the others make room. Set a timer and the hours turn
// into minutes, the hands fold away and a wedge of colour runs down. Drag the dial to set it.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { lsGet, lsSet } from './data.js';

export const CLOCK_COLORS = { blue: ['#2450cf', '#fff1dc', '#ffc531', '#ff5c8a'], red: ['#d8262c', '#fff1dc', '#ffc531', '#1b1d22'], green: ['#0f6b4f', '#fff1dc', '#ffc531', '#ff7a5c'], yellow: ['#ffc531', '#1f2f8f', '#e0262d', '#e0262d'], pink: ['#ff6f9f', '#fff6ea', '#fff06a', '#2450cf'] };
const S = 1024, C = S / 2, TAU = Math.PI * 2, F = (px) => `400 ${px}px "Bagel Fat One","Archivo Black",sans-serif`;
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, back = (t) => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const WOB = [0, 7, -6, 4, -8, 6, 0, -7, 5, -5, 8, -6]; // each number leans its own way

export function createClock({ mats, kick, animate, reduced, onDone, onChange }) {
  const group = new THREE.Group(), cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d'); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const R = 0.148, rimMat = new THREE.MeshStandardMaterial({ roughness: 0.38 }), faceMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.52 });
  const prof = [[0, -0.017], [R - 0.006, -0.017], [R + 0.003, -0.012], [R + 0.006, 0], [R + 0.004, 0.011], [R - 0.002, 0.0165], [R - 0.006, 0.0165]].map(([a, b]) => new THREE.Vector2(a, b));
  const head = new THREE.Group(); head.position.set(0, R + 0.026, 0); head.rotation.x = -0.09; group.add(head);
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 72).rotateX(Math.PI / 2), rimMat), face = new THREE.Mesh(new THREE.CircleGeometry(R - 0.004, 72).translate(0, 0, 0.0172), faceMat); body.castShadow = true; body.receiveShadow = face.receiveShadow = true; head.add(body, face);
  const foot = new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.042, 0.082, 3, 0.01), mats.oak); foot.position.set(0, 0.021, 0); foot.castShadow = foot.receiveShadow = true; group.add(foot);
  const T = lsGet('timer', null) || { end: 0, total: 0, label: '' }; let k = T.end > Date.now() ? 1 : 0, preview = null, last = '', look = lsGet('clockColor', 'blue');
  const left = () => (preview !== null ? preview * 60 : Math.max(0, (T.end - Date.now()) / 1000)), running = () => T.end > Date.now();
  function hand(a, len, w, col, tail = 0.14) { x.save(); x.translate(C, C); x.rotate(a); x.lineCap = 'round'; x.lineWidth = w; x.strokeStyle = col; x.beginPath(); x.moveTo(0, len * tail); x.lineTo(0, -len); x.stroke(); x.restore(); }
  function num(txt, a, rad, size, col, rot, sc) { if (sc <= 0.01) return; x.save(); x.translate(C + Math.sin(a) * rad, C - Math.cos(a) * rad); x.rotate(rot * Math.PI / 180); x.scale(sc, sc); x.font = F(size); x.fillStyle = col; const m = x.measureText(txt); x.fillText(txt, -(m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); x.restore(); }
  function paint(sec) {
    const [G, N, H, P] = CLOCK_COLORS[look] || CLOCK_COLORS.blue, d = new Date(), L = left(), min = L / 60, h = (d.getHours() % 12) + d.getMinutes() / 60; x.fillStyle = G; x.fillRect(0, 0, S, S); x.textBaseline = 'alphabetic'; x.textAlign = 'left';
    // the hour you're in stands big; in its last few minutes it hands over to the next, and the neighbours lean away
    const hh = Math.floor(h) % 12, s0 = cl((d.getMinutes() + d.getSeconds() / 60 - 52) / 8), hs = s0 * s0 * (3 - 2 * s0), focus = hh + hs, circ = (i, c) => { let q = i - c; q -= Math.round(q / 12) * 12; return q; };
    const at = (i) => cl(k * 1.9 - i * 0.075); // the change runs round the dial, number by number
    const pie = (w) => { x.beginPath(); x.moveTo(C, C); x.arc(C, C, S, -Math.PI / 2, -Math.PI / 2 + w); x.closePath(); }, wedge = k > 0 ? Math.min(60, min) / 60 * TAU * cl(k * 1.4) : 0; if (wedge > 0.002) { pie(wedge); x.fillStyle = H; x.fill(); } // numbers are cut in two colours where the wedge ends
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU, u = at(i), n = i || 12, q = circ(i, focus), big = i === hh ? 1 - hs : i === (hh + 1) % 12 ? hs : 0, lean = Math.sign(q) * 0.085 * Math.exp(-Math.pow(Math.abs(q) - 1, 2) * 1.6) * (1 - big);
      if (u < 1) num(String(n), a + lean, lerp(404, 344, big), lerp(n > 9 ? 150 : 182, n > 9 ? 268 : 336, big), big > 0.5 ? H : N, WOB[i] * (1 - big), 1 - cl(u * 2));
      if (u > 0) { const near = Math.pow(Math.max(0, 1 - Math.abs(min / 5 - (i === 0 ? (min > 30 ? 12 : 0) : i))), 0.8), put = (col) => num(i === 0 && min <= 30 ? '0' : String(i * 5 || 60), a, lerp(404, 384, near), (i % 3 === 0 ? 146 : 104) * (1 + near * 0.32), col, WOB[i], back(cl(u * 2 - 1))); put(N); if (wedge > 0) { x.save(); pie(wedge); x.clip(); put(G); x.restore(); } }
    }
    const f = 1 - cl(k * 2.4); if (f > 0) { const s = sec ? d.getSeconds() : -1; x.save(); x.shadowColor = 'rgba(0,0,20,.28)'; x.shadowBlur = 16; x.shadowOffsetX = 9; x.shadowOffsetY = 12; hand(h / 12 * TAU, 208 * f, 44, '#16181d'); hand((d.getMinutes() + d.getSeconds() / 60) / 60 * TAU, 318 * f, 30, '#16181d'); if (s >= 0) hand(s / 60 * TAU, 350 * f, 11, P, 0.22); x.restore(); x.beginPath(); x.arc(C, C, 34 * f, 0, TAU); x.fillStyle = P; x.fill(); x.beginPath(); x.arc(C, C, 13 * f, 0, TAU); x.fillStyle = '#16181d'; x.fill(); }
    if (k > 0.35) { const g = back(cl((k - 0.35) / 0.65)), txt = L >= 60 ? String(Math.ceil(min - 0.0001)) : String(Math.ceil(L)); x.save(); x.shadowColor = 'rgba(0,0,20,.25)'; x.shadowBlur = 22; x.shadowOffsetY = 8; x.beginPath(); x.arc(C, C, 176 * g, 0, TAU); x.fillStyle = N; x.fill(); x.restore(); num(txt, 0, 0, txt.length > 2 ? 150 : 212, L < 60 && preview === null ? P : G, 0, g); }
    tex.needsUpdate = true; rimMat.color.set(G).multiplyScalar(0.72); kick();
  }
  function key(sec) { const d = new Date(), L = left(); return [look, k, preview, k < 1 ? d.getHours() * 60 + d.getMinutes() : 0, sec && k < 0.4 ? d.getSeconds() : 0, k > 0 ? (sec || L < 60 ? Math.ceil(L) : Math.ceil(L / 15)) : 0].join(); }
  function tick(sec) { if (T.end && !running() && preview === null) finish(); const q = key(sec); if (q !== last) { last = q; paint(sec); } }
  function morph(to, dur = 900) { const from = k; if (from === to) return paint(true); animate(reduced() ? 1 : dur, (u) => { const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; k = lerp(from, to, e); paint(true); }); }
  function save() { lsSet('timer', T.end ? { ...T } : null); onChange?.(); }
  function set(min, label = '') { const m = cl(Math.round(min), 1, 60); preview = null; Object.assign(T, { end: Date.now() + m * 60000, total: m, label }); save(); morph(1); }
  function stop() { Object.assign(T, { end: 0, total: 0, label: '' }); preview = null; save(); morph(0); }
  function finish() { const was = { ...T }; Object.assign(T, { end: 0, total: 0, label: '' }); save(); if (Date.now() - was.end < 15 * 60000) onDone?.(was); let n = 0; const z = head.rotation.z; animate(reduced() ? 1 : 1500, (u) => { head.rotation.z = z + Math.sin(u * 46) * 0.09 * (1 - u); }, 0, () => { head.rotation.z = 0; morph(0); }); }
  return { group, face, tick, set, stop, running, left, total: () => T.total, label: () => T.label, more: (m) => { if (!running()) return set(m); T.end = Math.min(Date.now() + 3600e3, T.end + m * 60000); T.total = Math.max(T.total, Math.ceil(left() / 60)); save(); paint(true); },
    // while a finger is on the dial: the angle becomes minutes, held at 0 or 60 instead of jumping past the top
    drag(p) { const v = head.worldToLocal(p.clone()); let m = Math.atan2(v.x, v.y) / TAU * 60; if (m < 0) m += 60; const was = preview ?? (running() ? left() / 60 : null); if (was !== null && Math.abs(m - was) > 30) m = was > 30 ? 60 : 0; preview = Math.round(m); if (k < 1) morph(1, 420); else paint(true); return preview; },
    drop() { const m = preview; preview = null; if (!m) { stop(); return 0; } set(m); return m; }, dragging: () => preview !== null, color: (c) => { if (c) { look = c; lsSet('clockColor', c); paint(true); } return look; }, repaint: () => { last = ''; }, glow: (g) => { if (g && !faceMat.emissiveMap) { faceMat.emissiveMap = tex; faceMat.emissive.set(0xffffff); faceMat.needsUpdate = true; } faceMat.emissiveIntensity = g * 0.42; } };
}
let ac = null; // three soft notes when time is up
export function chime() { try { ac = ac || new AudioContext(); ac.resume(); [[0, 659], [0.22, 784], [0.44, 1047], [1.3, 784], [1.52, 1047]].forEach(([d, f]) => { const t = ac.currentTime + d, g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0004, t + 1.1); g.connect(ac.destination); [[1, 1], [2.01, 0.25]].forEach(([m, a]) => { const o = ac.createOscillator(), q = ac.createGain(); o.frequency.value = f * m; q.gain.value = a; o.connect(q); q.connect(g); o.start(t); o.stop(t + 1.2); }); }); } catch (e) { /* no sound here */ } }
export const mmss = (s) => { s = Math.ceil(s); const m = Math.floor(s / 60); return m + ':' + String(s % 60).padStart(2, '0'); };
