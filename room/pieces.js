// Small makers for the things on the bench: painted cards, brass plates, letters, the lamp and the radio's face.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const SANS = '"Space Grotesk",sans-serif', BLACK = '"Archivo Black",sans-serif', HAND = '"Hand",cursive';
export const V = (...a) => new THREE.Vector3(...a);
export const std = (o) => new THREE.MeshStandardMaterial(o);
export const mesh = (g, m, cast = true, recv = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; return o; };
export const box = (w, h, d, m, r = 0) => mesh(r ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d), m);
export const cyl = (a, b, h, m, s = 32) => mesh(new THREE.CylinderGeometry(a, b, h, s), m);
export const put = (o, x, y, z, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
export const group = (...k) => { const g = new THREE.Group(); k.forEach((o) => o && g.add(o)); return g; };
export const backOut = (k) => 1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2);
// Shaders get ready in the background. Something may be taken away meanwhile, so it only waits for what is still there.
export async function warm(renderer, scene, camera) { const left = renderer.compile(scene, camera); for (let i = 0; left.size && i < 400; i++) { left.forEach((m) => { const p = renderer.properties.get(m).currentProgram; if (!p || p.isReady()) left.delete(m); }); if (left.size) await new Promise((r) => setTimeout(r, 10)); } }
export const smooth = (k) => k * k * (3 - 2 * k);
export const easeOut = (k) => 1 - Math.pow(1 - k, 3);

/* ---------- painting ---------- */
export function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; }
export function texture(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
export function pic(w, h, fn) { const c = canvas(w, h), x = c.getContext('2d'); fn(x, c.width, c.height); return texture(c); }
export const text = (x, s, px, py, font, col, al = 'left') => { x.font = font; x.fillStyle = col; x.textAlign = al; x.textBaseline = 'alphabetic'; x.fillText(s, px, py); };
export function hand(x, s, px, py, size, col, fat = 0.035) { text(x, s, px, py, `${size}px ${HAND}`, col); x.lineWidth = size * fat; x.strokeStyle = col; x.lineJoin = 'round'; x.strokeText(s, px, py); }
export const round = (x, a, b, w, h, r, f) => { x.beginPath(); x.roundRect(a, b, w, h, r); x.fillStyle = f; x.fill(); };
export function fit(x, s, font, size, max, min = 14) { do { x.font = font.replace('$', size); if (x.measureText(s).width <= max) break; size -= 2; } while (size > min); return size; }
export function clip(x, s, max) { if (x.measureText(s).width <= max) return s; while (s.length > 1 && x.measureText(s + '…').width > max) s = s.slice(0, -1); return s.trimEnd() + '…'; }
export function wrap(x, s, max, lines = 9) { const out = []; let l = ''; for (const w of String(s).split(/\s+/)) { if (l && x.measureText(l + ' ' + w).width > max) { out.push(l); l = w; } else l = l ? l + ' ' + w : w; } if (l) out.push(l); if (out.length > lines) { out.length = lines; out[lines - 1] = clip(x, out[lines - 1] + ' …', max); } return out.map((q) => clip(x, q, max)); }
export function free(o) { o.traverse((m) => { if (!m.isMesh) return; m.geometry.dispose(); [].concat(m.material).forEach((k) => { if (k.userData.own) { k.map?.dispose(); k.dispose(); } }); }); o.removeFromParent(); } // only what was made for this one thing
export const own = (m) => { m.userData.own = 1; return m; };

/* ---------- things ---------- */
export const face = (w, h, t, o = {}) => mesh(new THREE.PlaneGeometry(w, h), own(std({ map: t, roughness: 0.82, ...o })), false, true);
export const rope = (pts, r, m, seg = 60) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, 8), m);
// a flat card with its picture on top; it lies on the bench until you stand it up
export function card(w, h, tex, thick = 0.002, edge = 0xfbf6ea) { const s = own(std({ color: edge, roughness: 0.9 })), top = own(std({ map: tex, color: 0xdedede, roughness: 0.88 })); const m = mesh(new THREE.BoxGeometry(w, thick, h), [s, s, top, s, s, s]); m.userData.top = top; return m; }
export function brass(M, s, w = 0.15, h = 0.045) {
  const t = pic(w * 3600, h * 3600, (x, W, H) => { const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#f0d694'); g.addColorStop(0.5, '#d2a94f'); g.addColorStop(1, '#e8c676'); x.fillStyle = g; x.fillRect(0, 0, W, H); const z = fit(x, s, '$px ' + BLACK, H * 0.52, W * 0.8); text(x, s, W / 2, H / 2 + z * 0.36, `${z}px ${BLACK}`, '#35240a', 'center'); for (const a of [0.045, 0.955]) { x.beginPath(); x.arc(W * a, H / 2, H * 0.07, 0, 7); x.fillStyle = '#6d4f1b'; x.fill(); } });
  return group(box(w, h, 0.003, M.brass, 0.001), put(face(w - 0.002, h - 0.002, t, { roughness: 0.4, metalness: 0.35 }), 0, 0, 0.0018));
}
export function benchLamp(M) { // the arm bends from the base to `head`; the shade and bulb hang there
  const yellow = std({ color: 0xffc531, roughness: 0.32, metalness: 0.1 }), g = group(put(cyl(0.075, 0.08, 0.022, yellow, 48), 0, 0.011, 0)); const a = V(0, 0.022, 0), b = V(-0.12, 0.34, -0.02), c = V(0.24, 0.4, 0.1);
  for (const [p, q] of [[a, b], [b, c]]) for (const s of [-1, 1]) { const d = q.clone().sub(p), r = cyl(0.0042, 0.0042, d.length(), M.steel, 10); r.position.copy(p).add(q).multiplyScalar(0.5); r.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); r.position.z += s * 0.008; g.add(r); }
  for (const p of [a, b, c]) g.add(put(cyl(0.013, 0.013, 0.03, M.steel, 20), p.x, p.y, p.z, Math.PI / 2));
  const pts = [[0.086, -0.02], [0.082, -0.012], [0.05, 0.035], [0.036, 0.07], [0.03, 0.098], [0.018, 0.1]].map(([x, y]) => new THREE.Vector2(x, y)); const inner = std({ color: 0xfff3d8, roughness: 0.6, side: THREE.BackSide, emissive: 0xffd08a, emissiveIntensity: 0 }), bulb = std({ color: 0xffffff, emissive: 0xffdca0, emissiveIntensity: 0 });
  const shade = group(mesh(new THREE.LatheGeometry(pts, 48), std({ color: 0xffc531, roughness: 0.32, metalness: 0.1, side: THREE.DoubleSide })), mesh(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p.x * 0.97, p.y - 0.001)), 48), inner, false), put(mesh(new THREE.SphereGeometry(0.026, 24, 16), bulb, false), 0, 0.01, 0)); shade.position.copy(c).add(V(0.02, -0.05, 0.01)); shade.rotation.set(0.12, 0, 0.2); g.add(shade);
  g.userData.glow = (k) => { inner.emissiveIntensity = 1.2 * k; bulb.emissiveIntensity = 9 * k; }; g.userData.head = shade; return g;
}

/* ---------- letters: what each kind of message looks like ---------- */
const LOOK = { whatsapp: ['wa', '#eef8ee', '#1f9d61'], gmail: ['mail', '#f7f1e4', '#d8262c'], zoho: ['mail', '#f7f1e4', '#e08a1e'], github: ['slip', '#eceef1', '#3c3f45'], deploy: ['slip', '#f0ebfa', '#7a57c8'], app: ['slip', '#e9f1fd', '#2b6fd9'], calls: ['slip', '#e6f5f3', '#1f8f86'], file: ['slip', '#e2c9a2', '#8c6b3c'], thought: ['note', '#ffe07a', '#6d5a10'], muri: ['note', '#fff6df', '#d8262c'], tool: ['slip', '#efe9fd', '#6b3fd4'], other: ['slip', '#f1f1ee', '#8a8f96'] };
export const paperOf = (src) => (LOOK[src] || LOOK.other)[1];
export function letterFace(it, big, label = '', when = '') { // big: the letter opened in front of you
  const [kind, paper, ink] = LOOK[it.source] || LOOK.other, W = big ? 1300 : 720, H = Math.round(W * 0.7);
  return pic(W, H, (x) => {
    x.fillStyle = paper; x.fillRect(0, 0, W, H); const u = W / 900; x.save(); x.scale(u, u); const h = H / u;
    if (kind === 'mail') { for (let i = 0; i < 24; i++) { x.fillStyle = i % 2 ? '#d8262c' : '#2450cf'; for (const y of [0, h - 18]) { x.beginPath(); x.moveTo(i * 40, y); x.lineTo(i * 40 + 22, y); x.lineTo(i * 40 + 14, y + 18); x.lineTo(i * 40 - 8, y + 18); x.fill(); } } round(x, 768, 46, 88, 104, 6, ink); text(x, '@', 812, 120, `60px ${BLACK}`, '#fff', 'center'); }
    else { x.fillStyle = ink; if (kind === 'note') { x.globalAlpha = 0.12; x.fillRect(0, 0, 900, 54); x.globalAlpha = 1; } else x.fillRect(0, 0, 26, h); if (kind === 'wa') { x.beginPath(); x.arc(812, 96, 40, 0, 7); x.fill(); round(x, 788, 80, 48, 10, 5, '#fff'); round(x, 788, 100, 32, 10, 5, '#fff'); } }
    const L = 74, R = kind === 'mail' || kind === 'wa' ? 660 : 760, who = it.source === 'thought' ? it.sender || 'You wrote' : it.sender || label, title = it.meta?.short || it.title || ''; x.font = `700 ${big ? 34 : 44}px ${SANS}`; text(x, clip(x, who, R), L, 98, x.font, ink); if (big) { x.font = `500 25px ${SANS}`; text(x, [label, when && when + ' ago'].filter(Boolean).join(', '), L, 138, x.font, '#6b6f75'); }
    if (big) { x.font = `62px ${HAND}`; const ls = wrap(x, title, 760, 4); ls.forEach((l, i) => hand(x, l, L, 224 + i * 62, 62, '#14171b', 0.045)); let y = 224 + ls.length * 62 + 4; if (it.body) { x.font = `500 27px ${SANS}`; String(it.body).split('\n').flatMap((q) => wrap(x, q, 760, 9)).slice(0, Math.max(1, Math.floor((h - 56 - y) / 37))).forEach((l, i) => text(x, l, L, y + i * 37, x.font, '#363b43')); } }
    else { x.font = `92px ${HAND}`; wrap(x, title, 770, 4).forEach((l, i) => hand(x, l, L, 218 + i * 96, 92, '#14171b', 0.045)); }
    x.restore();
  });
}
