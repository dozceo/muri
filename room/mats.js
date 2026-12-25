// A mat for each project. Three live rolled up in the drawers under the bench; pull one and it rolls out with
// the project's windows, its newest files, its folder and the line you wrote when you stopped.
import * as THREE from 'three';
import * as P from './places.js';
import * as TH from './thoughts.js';
import { lsGet, lsSet, APP, bpById } from './data.js';
import { sheet as windowSheet } from './windows.js';
import { fillKind } from './matkinds.js';
import { V, std, mesh, box, cyl, put, group, pic, text, hand, round, fit, clip, wrap, own, free, face, card, brass, backOut, smooth, easeOut, SANS, BLACK, HAND } from './pieces.js';

const COLORS = ['#1a8f7d', '#f0a51e', '#d8464a', '#2450cf', '#7a5bd0', '#d9567a']; const INK = (c) => (c === '#f0a51e' ? '#2b1c00' : '#ffffff');
const W = 1.62, D = 0.65, LEFT = -W / 2; // the mat

export function createMats({ bench, M, BX, BZ, Y, BTOP, animate, kick, shadows, reduced, action, unaction, wins, hooks }) {
  /* ---------- the drawers ---------- */
  const N = lsGet('drawerCount', 3) === 4 ? 4 : 3, step = 2.1 / N, w = step - 0.02, h = 0.2, top = BTOP - 0.075, fz = BZ + 0.372, fronts = []; const T = (ms) => (reduced() ? 1 : ms);
  const cabinet = put(box(2.09, h + 0.03, 0.52, M.walnut, 0.004), BX, top - (h + 0.03) / 2, fz - 0.275); bench.add(cabinet);
  for (let i = 0; i < N; i++) {
    const strip = std({ color: COLORS[i], roughness: 0.5 }); const g = group(box(w, h, 0.022, M.oakLight, 0.004), put(box(0.2, 0.014, 0.016, M.brass, 0.005), 0, -0.052, 0.028), put(box(w - 0.004, 0.02, 0.0235, strip, 0.002), 0, -h / 2 + 0.012, 0), put(box(w - 0.03, 0.012, 0.34, M.oak), 0, -h / 2 + 0.02, -0.18), ...[-1, 1].map((s) => put(box(0.014, h - 0.03, 0.34, M.oak), s * (w / 2 - 0.022), 0, -0.18)));
    put(g, BX + (i - (N - 1) / 2) * step, top - h / 2 - 0.012, fz); g.userData.drawer = i; g.userData.strip = strip; bench.add(action(g, 'Drawer', '')); fronts.push(g);
  }
  let ids = [];
  function choose() { // the three you keep there, then the ones you worked on last
    const all = P.works().filter((r) => !r.special && !(r.side && !lsGet('drawers', []).includes(r.id)) && r.floor !== 'archive' && r.state !== 'done'), kept = lsGet('drawers', []).map((id) => all.find((r) => r.id === id)).filter(Boolean); const rank = { on: 0, needs_you: 1, off: 2 };
    const rest = all.filter((r) => !kept.includes(r)).sort((a, b) => P.lastTouch(b) - P.lastTouch(a) || rank[a.state] - rank[b.state]); return [...kept, ...rest].slice(0, N).map((r) => r.id);
  }
  const home = (id) => { const i = ids.indexOf(id); return i >= 0 ? i : Math.max(0, ids.findIndex((x) => (P.room(x)?.mat?.parts || []).includes(id))); }; // a part lives in its company's drawer
  const colorOf = (id) => COLORS[home(id) % COLORS.length];
  function refresh() {
    ids = choose(); fronts.forEach((g, i) => { const r = P.room(ids[i]); if (g.userData.plate) free(g.userData.plate); g.userData.plate = put(brass(M, (r?.name || 'EMPTY').toUpperCase().slice(0, 18), Math.min(0.27, w * 0.52), 0.058), 0, 0.012, 0.0125); g.add(g.userData.plate); g.userData.action.title = r ? 'Roll out ' + r.name : 'Empty drawer'; g.traverse((o) => { o.userData.zone = 'bench'; }); }); kick();
  }
  function keep(id) { if (ids.includes(id)) return ids.indexOf(id); if (lsGet('drawersPinned', false)) return Math.max(0, ids.findIndex((x) => (P.room(x)?.mat?.parts || []).includes(id))); const used = lsGet('drawerUse', {}); const i = ids.map((x, k) => [used[x] || 0, k]).sort((a, b) => a[0] - b[0])[0]?.[1] ?? 0; ids[i] = id; lsSet('drawers', ids); refresh(); return i; } // the one you use least makes room

  /* ---------- the mat ---------- */
  const mat = put(new THREE.Group(), BX - 0.02, Y, BZ + 0.062, 0, -0.012), rub = std({ roughness: 0.8 }), topM = std({ roughness: 0.78, color: 0xe4e4e4 }), slab = mesh(new THREE.BoxGeometry(1, 0.004, D).translate(0.5, 0.002, 0), [rub, rub, topM, rub, rub, rub]); slab.position.x = LEFT;
  const roll = mesh(new THREE.CylinderGeometry(1, 1, 1, 32).rotateX(Math.PI / 2), rub), bands = [-0.22, 0.22].map((z) => put(mesh(new THREE.TorusGeometry(1.05, 0.09, 8, 40), M.kraft), 0, 0, z)); roll.add(...bands); mat.add(slab, roll); bench.add(mat); mat.visible = false; action(slab, 'Project', ''); action(roll, 'Roll it up', '');
  const S = { id: '', busy: false, items: [] }; let job = 0; const ours = new Map(); let adopt = null; // windows that opened when you started a project belong to it
  const girth = (r) => { roll.scale.set(r, r, D); bands.forEach((b) => b.scale.set(1, 1, 1 / D * r)); };
  girth(0.045); // never a metre across, whatever shows it first
  function paintMat(r, col) { const ink = INK(col); rub.color.set(col).multiplyScalar(0.8); topM.map?.dispose(); topM.map = pic(1700, (1700 * D) / W, (x, a, b) => { x.fillStyle = col; x.fillRect(0, 0, a, b); x.strokeStyle = ink; x.globalAlpha = 0.2; x.lineWidth = 1.6; for (let i = 46; i < a - 40; i += 40) { x.beginPath(); x.moveTo(i, 46); x.lineTo(i, b - 46); x.stroke(); } for (let i = 46; i < b - 40; i += 40) { x.beginPath(); x.moveTo(46, i); x.lineTo(a - 46, i); x.stroke(); } x.globalAlpha = 0.8; x.lineWidth = 4; x.strokeRect(46, 46, a - 92, b - 92); x.globalAlpha = 1; const s = fit(x, r.name.toUpperCase(), '$px ' + BLACK, 138, 760, 50); text(x, r.name.toUpperCase(), 80, b - 84, `${s}px ${BLACK}`, ink); }); topM.needsUpdate = true; }
  function show(k) { slab.scale.x = Math.max(0.0001, W * k); if (topM.map) topM.map.repeat.set(k, 1); const r = 0.045 - 0.023 * k; girth(r); roll.position.set(LEFT + W * k + r * 0.7, r, 0); roll.rotation.z = -k * 18; }

  /* ---------- what lies on it ---------- */
  function item(o, x, z, ry, title, tap, extra = {}) { const g = put(group(o), x, 0.005, z, 0, ry); Object.assign(g.userData, extra, { matTap: tap }); g.scale.setScalar(0.0001); mat.add(action(g, title, '')); S.items.push(g); return g; }
  const flat = (m) => { m.rotation.x = -Math.PI / 2; m.position.y = 0.007; return m; };
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  function windowsOf(r) { const keys = [norm(r.name), norm((r.dir || '').split(/[\\/]/).filter(Boolean).pop())].filter((k) => k.length > 3); return wins.list().filter((q) => ours.get(q.h) === r.id || keys.some((k) => norm(q.title).includes(k))).slice(0, 3); }
  function page(f, look) { // a file as a sheet of paper, with the start of what's in it
    return pic(620, 830, (x, a, b) => {
      x.fillStyle = '#fdfbf5'; x.fillRect(0, 0, a, b); const s = fit(x, f.name, '$px ' + BLACK, 44, a - 90, 24); x.font = `${s}px ${BLACK}`; const put2 = () => { text(x, clip(x, f.name, a - 90), 46, 84, `${s}px ${BLACK}`, '#16202b'); };
      if (look?.kind === 'text') { put2(); x.font = `500 21px ${look.code ? '"JetBrains Mono",monospace' : SANS}`; x.fillStyle = '#4b5560'; let y = 134; for (const l of look.text.split('\n').slice(0, 60)) { for (const q of look.code ? [l.replace(/\t/g, '  ').slice(0, 44)] : wrap(x, l, a - 92, 4)) { if (y > b - 40) break; x.fillText(q, 46, y); y += 28; } } }
      else if (look?.kind === 'table') { put2(); x.font = `500 19px ${SANS}`; const n = Math.min(4, Math.max(...look.rows.map((r) => r.length))), cw = (a - 92) / n; look.rows.slice(0, 17).forEach((r, i) => { const y = 120 + i * 40; x.strokeStyle = '#dbe1e6'; for (let c = 0; c < n; c++) { x.strokeRect(46 + c * cw, y, cw, 40); x.fillStyle = i ? '#4b5560' : '#16202b'; x.fillText(clip(x, String(r[c] ?? ''), cw - 14), 53 + c * cw, y + 26); } }); }
      else { put2(); round(x, 46, 122, a - 92, b - 200, 16, '#e6ecf1'); x.font = `400 92px ${BLACK}`; text(x, (f.name.split('.').pop() || '').toUpperCase().slice(0, 5), a / 2, b / 2 + 30, x.font, '#9fb0bf', 'center'); }
    });
  }
  function paintImage(m, url) { const i = new Image(); i.onload = () => { const a = 620, b = 830, t = pic(a, b, (x) => { x.fillStyle = '#fdfbf5'; x.fillRect(0, 0, a, b); const s = Math.min((a - 40) / i.width, (b - 40) / i.height); x.drawImage(i, (a - i.width * s) / 2, (b - i.height * s) / 2, i.width * s, i.height * s); }); m.userData.top.map.dispose(); m.userData.top.map = t; kick(); }; i.src = url; }
  const label = (s, col, ink) => pic(600, 200, (x, a, b) => { x.fillStyle = col; x.fillRect(0, 0, a, b); const z = fit(x, s, '$px ' + BLACK, 92, a - 60, 40); text(x, s, a / 2, b / 2 + z * 0.36, `${z}px ${BLACK}`, ink, 'center'); });
  const keycap = (s, col, ink) => { const side = own(std({ color: col, roughness: 0.45 })); side.color.multiplyScalar(0.82); const m = mesh(new THREE.BoxGeometry(0.2, 0.034, 0.075), [side, side, own(std({ map: label(s, col, ink), roughness: 0.42 })), side, side, side]); m.position.y = 0.017; return m; };
  async function fill(r, me) {
    const col = colorOf(r.id), slots = [[-0.555, -0.155, 0.4, 0.05], [-0.105, -0.16, 0.4, -0.035], [0.32, -0.165, 0.34, 0.05]]; let n = 0; const next = () => slots[n++];
    const own2 = fillKind({ r, item, M, hooks: { edit: hooks.edit, part: hooks.part, stage: hooks.stage, launch: hooks.launch, diagram: hooks.diagram, flip: hooks.flip } }); if (own2) n = 3; // a company, your studies or research lay out their own things
    if (!own2) for (const q of windowsOf(r)) { const s = next(); if (!s) break; const m = wins.matOf(q.h); if (!m) { n--; continue; } const o = mesh(windowSheet, m); o.scale.setScalar(s[2]); const g = item(flat(o), s[0], s[1] - s[2] * 0.33, s[3], q.app + (q.title ? ' · ' + q.title : ''), () => hooks.act('front', q.h)); g.userData.shared = 1; }
    const files = r.dir && APP?.newest ? await APP.newest(r.dir, 4).catch(() => []) : []; if (me !== job) return; const looks = n < 3 && files.length ? await Promise.all(files.slice(0, 3 - n).map((f) => APP.peek(f.path).catch(() => null))) : []; if (me !== job) return;
    files.slice(0, 3 - n).forEach((f, i) => { const s = next(); const m = card(0.2, 0.268, page(f, looks[i])); if (looks[i]?.kind === 'image') paintImage(m, looks[i].url); item(m, s[0] + (n - 2) * 0.05, s[1] + 0.015, s[3] * 1.4, f.name + ' · hold to look inside', () => hooks.open(f.path), { peek: f.path }); });
    const bp = bpById(r.bp); if (bp && n < 3) { const s = next(); item(card(0.36, 0.25, pic(900, 625, (x, a, b) => { x.fillStyle = '#1b4f9c'; x.fillRect(0, 0, a, b); x.strokeStyle = 'rgba(255,255,255,.16)'; for (let i = 0; i < a; i += 36) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, b); x.moveTo(0, i); x.lineTo(a, i); x.stroke(); } x.strokeStyle = '#e4eeff'; x.lineWidth = 6; [[90, 330], [360, 240], [360, 420], [630, 330]].forEach(([p, q]) => x.strokeRect(p, q, 180, 84)); x.beginPath(); for (const [p, q, c, d] of [[270, 372, 360, 282], [270, 372, 360, 462], [540, 282, 630, 372], [540, 462, 630, 372]]) { x.moveTo(p, q); x.lineTo(c, d); } x.stroke(); const z = fit(x, bp.title, '$px ' + BLACK, 76, 760, 34); text(x, bp.title, 72, 150, `${z}px ${BLACK}`, '#fff'); })), s[0], s[1], s[3], 'Blueprint · ' + bp.title, () => hooks.plan(bp.id)); }
    (r.links || []).slice(0, 3 - n).forEach((l) => { const s = next(); item(card(0.3, 0.12, label(l.label, '#fbf6ea', '#16202b')), s[0], s[1] + 0.02, s[3], l.label, () => hooks.launch(l.target)); });
    // the note you left: where you stopped, or what's next
    const th = TH.forRoom(r.id)[0], say = r.left ? ['Stopped at', r.left] : r.next ? ['Next', r.next] : th ? ['Thought', th.text] : ['', 'Write one line when you stop']; const note = card(0.2, 0.2, pic(620, 620, (x, a) => { x.fillStyle = '#ffd94f'; x.fillRect(0, 0, a, a); text(x, say[0], 46, 92, `700 44px ${SANS}`, '#6d5a10'); x.font = `96px ${HAND}`; let z = 96, ls = wrap(x, say[1], a - 90, 6); while (ls.length * z * 0.98 > a - 150 && z > 46) { z -= 6; x.font = `${z}px ${HAND}`; ls = wrap(x, say[1], a - 90, 9); } ls.forEach((l, i) => hand(x, l, 46, 130 + z * 0.8 + i * z * 0.98, z, '#1a1a1a')); }), 0.002, 0xffd94f); item(note, 0.665, -0.17, -0.09, 'Write where you stopped', () => hooks.write(r.id));
    if (APP) { const kr = own(std({ color: 0xcda673, roughness: 0.88 })), name = r.dir ? r.dir.split(/[\\/]/).filter(Boolean).pop() : 'Choose folder'; const fo = group(put(box(0.34, 0.006, 0.22, kr, 0.003), 0, 0.003, 0), put(box(0.31, 0.004, 0.2, M.paper), 0.006, 0.0085, 0.004), put(box(0.34, 0.003, 0.22, kr, 0.0015), 0, 0.013, 0.003, 0.02), put(box(0.12, 0.003, 0.03, kr, 0.0015), -0.1, 0.0045, -0.12), put(face(0.2, 0.06, pic(800, 240, (x, a, b) => { x.fillStyle = '#fbf6ea'; x.fillRect(0, 0, a, b); const z = fit(x, name, '700 $px ' + SANS, 96, a - 80, 40); text(x, name, 40, b / 2 + z * 0.34, `700 ${z}px ${SANS}`, '#1b1f24'); })), -0.03, 0.0185, 0.02, -Math.PI / 2 + 0.02)); item(fo, 0.61, 0.14, 0.07, r.dir ? 'Open ' + r.dir : 'Which folder is this project in?', () => hooks.folder(r.id)); }
    item(keycap(APP ? 'OPEN ALL' : 'OPEN', '#d8262c', '#fff'), 0.27, 0.105, 0.02, APP ? 'Open everything it needs' : 'Open it', () => hooks.start(r.id), { key: 1 }); item(keycap('FOCUS', '#ffc531', '#1b1f24'), 0.27, 0.205, -0.02, '50 minutes on this', () => hooks.focus(r.id), { key: 1 });
    S.items.forEach((g, i) => animate(T(360), (k) => g.scale.setScalar(Math.max(0.0001, backOut(k))), reduced() ? 0 : i * 55, i === S.items.length - 1 ? shadows : null)); hooks.zoned(mat);
  }
  function sweep(now) { const list = S.items.splice(0); list.forEach((g, i) => { unaction(g); const s = g.scale.x; animate(now ? 1 : T(200), (k) => g.scale.setScalar(Math.max(0.0001, s * (1 - k * k))), now ? 0 : i * 18, () => { if (!g.userData.shared) free(g); g.removeFromParent(); }); }); return list.length * 18 + 200; }

  /* ---------- rolling ---------- */
  async function open(id) {
    const r = P.room(id); if (!r || S.busy) return; if (S.id === id) return; if (S.id) await close(true); S.busy = true; S.id = id; const me = ++job, i = keep(id), g = fronts[i], col = colorOf(id); lsSet('drawerUse', { ...lsGet('drawerUse', {}), [id]: Date.now() }); paintMat(r, col); slab.userData.action.title = 'More about ' + r.name; hooks.clear(true);
    const from = V(g.position.x - mat.position.x, g.position.y - Y, fz + 0.18 - mat.position.z), rest = V(LEFT + 0.03, 0.045, 0); show(0); slab.visible = false; roll.position.copy(from); roll.rotation.set(0, Math.PI / 2, 0);
    await run(300, (k) => { g.position.z = fz + 0.3 * easeOut(k); if (k > 0.3) mat.visible = true; }); await run(480, (k) => { const e = smooth(k); roll.position.lerpVectors(from, rest, e); roll.position.y += Math.sin(e * Math.PI) * 0.2; roll.rotation.y = (1 - e) * Math.PI / 2; }); roll.rotation.y = 0; slab.visible = true; run(260, (k) => { g.position.z = fz + 0.3 * (1 - k * k); });
    await run(640, (k) => show(smooth(k))); S.busy = false; if (me === job) await fill(r, me); shadows();
  }
  async function close(swap) {
    if (!S.id || S.busy) return; S.busy = true; job++; const g = fronts[home(S.id)]; const wait = sweep(); await run(wait, () => {}); run(300, (k) => { g.position.z = fz + 0.3 * easeOut(k); });
    await run(460, (k) => show(smooth(1 - k))); slab.visible = false; const from = roll.position.clone(), to = V(g.position.x - mat.position.x, g.position.y - Y, fz + 0.18 - mat.position.z); await run(420, (k) => { const e = smooth(k); roll.position.lerpVectors(from, to, e); roll.position.y += Math.sin(e * Math.PI) * 0.16; roll.rotation.set(0, e * Math.PI / 2, 0); }); mat.visible = false; await run(220, (k) => { g.position.z = fz + 0.3 * (1 - k); }); S.id = ''; S.busy = false; if (!swap) hooks.clear(false); shadows();
  }
  const run = (ms, f) => new Promise((ok) => animate(T(ms), f, 0, ok));
  let redoT = 0; function redo() { if (!S.id || S.busy) return; clearTimeout(redoT); redoT = setTimeout(async () => { if (!S.id || S.busy) return; const r = P.room(S.id), me = ++job; sweep(true); await run(20, () => {}); if (r && me === job) fill(r, me); }, 250); }
  let had = ''; function windows() { // called whenever your windows change
    if (adopt && Date.now() < adopt.until) wins.list().forEach((q) => { if (!adopt.had.has(q.h)) ours.set(q.h, adopt.id); }); if (!S.id) return; const k = windowsOf(P.room(S.id) || {}).map((q) => q.h).join(); if (k !== had) { had = k; redo(); }
  }
  const starting = (id) => { adopt = { id, until: Date.now() + 25000, had: new Set(wins.list().map((q) => q.h)) }; };
  return { cabinet, open, close, refresh, redo, windows, starting, state: S, ids: () => ids, fronts, slab, roll, colorOf, group: mat };
}
