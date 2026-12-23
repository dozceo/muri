// The radio: turn the knob for volume, the needle is your battery, and the aerial is up while you're online.
import * as THREE from 'three';
import { std, mesh, box, cyl, put, group, canvas, texture, text, own, backOut, BLACK } from './pieces.js';

export function createRadio({ M, animate, kick, shadows, reduced, hooks }) {
  const w = 0.4, h = 0.22, d = 0.12, g = group(put(box(w, h, d, M.walnut, 0.018), 0, h / 2 + 0.012, 0), ...[-0.15, 0.15].map((x) => put(box(0.04, 0.014, 0.08, M.black, 0.004), x, 0.007, 0)));
  const c = canvas(1200, 624), x = c.getContext('2d'), t = texture(c), panel = put(mesh(new THREE.PlaneGeometry(w - 0.03, h - 0.03), own(std({ map: t, roughness: 0.5 })), false), 0, h / 2 + 0.012, d / 2 + 0.0006); g.add(panel);
  const S = { v: 0.6, m: false, b: 1, plug: true, net: navigator.onLine !== false }; let needle = S.b;
  function paint() {
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#f4ecdb'; x.fillRect(0, 0, 1200, 624); x.scale(0.8, 0.8); for (let r = 0; r < 15; r++) for (let q = 0; q < 15; q++) { if (Math.hypot(q - 7, r - 7) > 7.6) continue; x.beginPath(); x.arc(80 + q * 43, 84 + r * 43, 12.5, 0, 7); x.fillStyle = '#2a2622'; x.fill(); }
    const X = 1110, A = 246, R = 214, at = (k) => Math.PI * (1.08 + 0.84 * k); x.lineCap = 'butt'; x.lineWidth = 30; for (const [a, b, k] of [[0, 0.2, '#d8262c'], [0.2, 1, '#1f9d61']]) { x.beginPath(); x.arc(X, A, R - 34, at(a), at(b)); x.strokeStyle = k; x.stroke(); }
    text(x, S.plug ? 'CHARGING' : 'BATTERY', X, A + 58, `38px ${BLACK}`, '#2a2622', 'center'); const n = at(needle); x.lineCap = 'round'; x.lineWidth = 11; x.strokeStyle = '#16181d'; x.beginPath(); x.moveTo(X, A); x.lineTo(X + Math.cos(n) * (R - 26), A + Math.sin(n) * (R - 26)); x.stroke(); x.beginPath(); x.arc(X, A, 20, 0, 7); x.fillStyle = '#16181d'; x.fill();
    const v = S.m ? 0 : S.v; for (let i = 0; i <= 10; i++) { const a = Math.PI * (0.8 + (i / 10) * 1.4); x.beginPath(); x.arc(X + Math.cos(a) * 158, 528 + Math.sin(a) * 158, i % 5 ? 5 : 9, 0, 7); x.fillStyle = i / 10 <= v + 0.02 && v > 0 ? '#2450cf' : '#b9ae98'; x.fill(); } text(x, S.m ? 'MUTED' : 'VOLUME', X, 752, `38px ${BLACK}`, S.m ? '#d8262c' : '#2a2622', 'center'); t.needsUpdate = true; kick();
  }
  const knob = group(mesh(new THREE.CylinderGeometry(0.0255, 0.028, 0.022, 48).rotateX(Math.PI / 2), std({ color: 0x2450cf, roughness: 0.35 })), put(box(0.005, 0.018, 0.002, std({ color: 0xfff1dc })), 0, 0.014, 0.0115)); put(knob, -0.185 + (1110 / 1500) * 0.37, h / 2 + 0.012 + 0.095 - (528 / 780) * 0.19, d / 2 + 0.013); g.add(knob);
  const turn = () => { knob.rotation.z = -(Math.PI * (0.8 + (S.m ? 0 : S.v) * 1.4) + Math.PI / 2); };
  const ant = new THREE.Group(), rods = []; [[0.13, 0.0042], [0.12, 0.0032], [0.11, 0.0024]].forEach(([l, r]) => { const o = cyl(r, r, l, M.alu, 12); ant.add(o); rods.push([o, l]); }); const tipB = mesh(new THREE.SphereGeometry(0.006, 16, 12), M.alu); ant.add(tipB); put(ant, 0.165, h + 0.014, -0.03); g.add(ant, put(cyl(0.008, 0.008, 0.016, M.alu, 16), 0.165, h + 0.014, -0.03)); let up = S.net ? 1 : 0;
  function aerial(k) { let y = 0; rods.forEach(([o, l], i) => { o.position.y = (i ? y - l * (1 - k) * 0.96 : 0) + l / 2; y = i ? y + l * k : l; }); tipB.position.y = y; ant.rotation.z = 1.52 - 1.84 * Math.max(0, Math.min(1, k * 1.2)); ant.position.y = h + 0.014 + 0.006 * (1 - k); } aerial(up);
  function set(o) {
    const net0 = S.net, b0 = S.b; Object.assign(S, o); S.b = Math.max(0, Math.min(1, S.b)); turn();
    if (S.net !== net0) { const a = up, b = S.net ? 1 : 0; animate(reduced() ? 1 : 900, (k) => { up = a + (b - a) * (b ? Math.min(1.02, backOut(k)) : k * k); aerial(Math.max(0, up)); }, 0, () => { up = b; aerial(b); shadows(); }); }
    if (S.b !== b0) { const a = needle; animate(reduced() ? 1 : 700, (k) => { needle = a + (S.b - a) * backOut(k); paint(); }); } else paint();
  }
  // the knob in your hand: the angle becomes the volume, and it stops at both ends
  let sentAt = 0, later = 0; const send = () => { sentAt = Date.now(); hooks.volume(S.v); }; const change = (v) => { S.v = Math.max(0, Math.min(1, v)); S.m = false; turn(); paint(); clearTimeout(later); if (Date.now() - sentAt > 90) send(); else later = setTimeout(send, 90); };
  function drag(p) { const q = g.worldToLocal(p.clone()); let a = Math.atan2(-(q.y - knob.position.y), q.x - knob.position.x) / Math.PI; if (a < 0.5) a += 2; const v = (a - 0.8) / 1.4; if (v < -0.25 || v > 1.25 || Math.abs(v - S.v) > 0.55) return; change(v); }
  addEventListener('online', () => set({ net: true })); addEventListener('offline', () => set({ net: false }));
  return { group: g, panel, knob, ant, set, state: S, change, drag, paint: () => { needle = S.b; turn(); paint(); }, say: () => (S.net ? 'Online' : 'Offline') + ', battery ' + Math.round(S.b * 100) + '%' + (S.plug ? ' and charging' : '') };
}
