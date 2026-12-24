// The aspirations board: pictures, diagrams and words pinned to the cork. Drag to move, tap to pick one up, make it bigger, turn it or take it down.
import * as THREE from 'three';
import { std, mesh, box, put, pic, own, free, hand, wrap, backOut, HAND } from './pieces.js';
import { lsGet, lsSet } from './data.js';
import { choose, find, drawDiagram, pictureFrom, DW, DH, DRAW_RULES } from './diagrams.js';
import { ask, canAsk } from './brain.js';

const IMG = 'muri.photo.'; const PAPER = ['#ffe27a', '#f9b8cc', '#bcd8f8', '#c9e6b0', '#fbf6ea'];
const F = (id, src, x, y, w, h) => ({ id, k: 'frame', src, x, y, w, a: w / h, r: 0 }), P = (id, src, x, y, w, h, r) => ({ id, k: 'photo', src, x, y, w, a: w / h, r }), N = (id, src, x, y, w, h, r) => ({ id, k: 'note', src, x, y, w, a: w / h, r });
const FIRST = [F('f0', 'portrait0.jpg', -0.88, 0.28, 0.28, 0.36), F('f1', 'portrait1.jpg', -0.5, 0.31, 0.28, 0.36), F('f2', 'portrait2.jpg', -0.1, 0.17, 0.28, 0.36), N('n0', 'note0.jpg', -0.86, -0.25, 0.34, 0.255, 0.04), P('p3', 'photo0.jpg', -0.48, -0.24, 0.28, 0.2, -0.05), N('n1', 'note1.jpg', -0.1, -0.31, 0.3, 0.225, -0.03), P('p4', 'photo1.jpg', 0.28, 0.4, 0.26, 0.19, 0.06), P('p5', 'photo2.jpg', 0.6, 0.42, 0.26, 0.19, -0.04), P('p6', 'photo3.jpg', 0.93, 0.38, 0.22, 0.17, 0.05), N('n2', 'note2.jpg', 0.3, 0.02, 0.32, 0.24, -0.03), N('n3', 'note3.jpg', 0.72, 0.03, 0.34, 0.255, 0.035), P('p7', 'photo4.jpg', 0.3, -0.36, 0.26, 0.19, 0.04), N('n4', 'note4.jpg', 0.68, -0.36, 0.32, 0.24, -0.04), P('p8', 'photo5.jpg', 0.98, -0.3, 0.2, 0.15, -0.06)];

export function createWall({ cork, CW, CH, M, T, flat, animate, kick, shadows, reduced, aim, phone, hooks }) {
  let items = lsGet('wall', null) || FIRST.map((i) => ({ ...i })); const group = new THREE.Group(); cork.add(group); const made = new Map(), pins = [std({ color: 0xc8392f, roughness: 0.35 }), std({ color: 0x2b5fd9, roughness: 0.35 }), M.gold], pinG = new THREE.SphereGeometry(0.011, 12, 8), ring = new THREE.MeshBasicMaterial({ color: 0x2450cf });
  let sel = '', undo = null, ate = false; const stored = (id) => { try { return localStorage.getItem(IMG + id); } catch (e) { return null; } }, store = (id, u) => { try { localStorage.setItem(IMG + id, u); return true; } catch (e) { return false; } }, drop = (id) => { try { localStorage.removeItem(IMG + id); } catch (e) { /* no storage */ } };
  const keep = () => lsSet('wall', items), at = (id) => items.find((i) => i.id === id), PX = () => 900, defs = flat ? { defines: { PHOTO: '' } } : {};
  const files = new Map(), file = (n) => { if (!files.has(n)) files.set(n, T(n)); return files.get(n); }; // read once, kept
  const paper = (o) => own(std({ roughness: 0.62, ...defs, ...o }));
  function picture(it, g, w, h, rough) { // the picture itself: a file from the room, your own, or a ready diagram
    const m = paper({ color: 0xffffff, roughness: rough }), o = put(mesh(new THREE.PlaneGeometry(w, h), m, false), 0, 0, 0.0018); g.add(o); const u = stored(it.id);
    if (it.lib && find(it.lib)) m.map = pic(PX(), PX() / (w / h), (x, a, b) => { x.fillStyle = '#fffdf7'; x.fillRect(0, 0, a, b); drawDiagram(x, it.lib, a * 0.03, b * 0.03, a * 0.94, b * 0.94); });
    else if (u) { const i = new Image(); i.onload = () => { if (!made.has(it.id)) return; m.map = pic(PX(), PX() / (w / h), (x, a, b) => { let sw = i.width, sh = i.height; const r = a / b; if (sw / sh > r) sw = sh * r; else sh = sw / r; x.drawImage(i, (i.width - sw) / 2, (i.height - sh) / 2, sw, sh, 0, 0, a, b); }); m.needsUpdate = true; kick(); }; i.src = u; }
    else if (it.src) m.map = file(it.src);
    return o;
  }
  function build(it, z) {
    const g = new THREE.Group(), w = it.w, h = it.w / (it.a || 1.4); let top = h / 2 + 0.012;
    if (it.k === 'frame') { g.add(put(box(w + 0.05, h + 0.05, 0.022, M.walnut, 0.004), 0, 0, 0)); g.add(put(mesh(new THREE.PlaneGeometry(w + 0.01, h + 0.01), M.paper, false), 0, 0, 0.0115)); const p = picture(it, g, w - 0.03, h - 0.03, 0.6); p.position.z = 0.0122; top = 0; }
    else if (it.k === 'photo') { g.add(put(box(w + 0.03, h + 0.07, 0.003, M.paper), 0, -0.018, 0)); picture(it, g, w, h, 0.55); }
    else if (it.k === 'draw') { g.add(put(box(w + 0.012, h + 0.012, 0.003, M.paper), 0, 0, 0)); picture(it, g, w, h, 0.8); top = h / 2 - 0.012; }
    else if (it.k === 'words') { const c = PAPER[it.c || 0]; g.add(put(mesh(new THREE.PlaneGeometry(w, h), paper({ roughness: 0.92, side: THREE.DoubleSide, map: pic(800, 800 / it.a, (x, a, b) => { x.fillStyle = c; x.fillRect(0, 0, a, b); let s = 170, ls; do { s -= 6; x.font = `${s}px ${HAND}`; ls = wrap(x, it.v, a - 110, 12); } while ((ls.length * s * 1.02 > b - 120 || Math.max(...it.v.split(/\s+/).map((q) => x.measureText(q).width)) > a - 110) && s > 34); const y = (b - ls.length * s * 1.02) / 2 + s * 0.8; ls.forEach((l, i) => hand(x, l, 55, y + i * s * 1.02, s, '#1d2330')); }) })), 0, 0, 0)); top = h / 2 - 0.02; }
    else { const m = paper({ roughness: 0.92, map: file(it.src) }); g.add(mesh(new THREE.PlaneGeometry(w, h), m, false)); top = h / 2 - 0.02; }
    if (top) g.add(put(mesh(pinG, pins[Math.abs(it.id.charCodeAt(it.id.length - 1)) % 3], true, false), 0, top, 0.009));
    if (sel === it.id) { const e = 0.012, W = w + (it.k === 'frame' ? 0.05 : 0.03) + e, H = h + (it.k === 'photo' ? 0.07 : it.k === 'frame' ? 0.05 : 0.012) + e; g.add(put(mesh(new THREE.PlaneGeometry(W, H), ring, false, false), 0, it.k === 'photo' ? -0.018 : 0, -0.013)); }
    put(g, it.x, it.y, (it.k === 'frame' ? 0.03 : 0.024) + z * 0.0009 + (sel === it.id ? 0.03 : 0), 0, 0, it.r || 0); g.userData.wall = it.id; g.traverse((o) => { o.userData.zone = 'wall'; o.userData.keepTex = 1; }); group.add(g); made.set(it.id, g); return g;
  }
  function clear(id) { const g = made.get(id); if (!g) return; made.delete(id); g.traverse((o) => { if (o.isMesh && o.geometry !== pinG) o.geometry.dispose(); if (o.isMesh && o.material.userData.own) { if (o.material.map?.isCanvasTexture) o.material.map.dispose(); o.material.dispose(); } }); g.removeFromParent(); }
  function redo(id) { const i = items.findIndex((q) => q.id === id); clear(id); if (i >= 0) build(items[i], i); shadows(); }
  const all = () => { [...made.keys()].forEach(clear); items.forEach(build); shadows(); };
  const half = (it) => ({ x: Math.max(0, CW / 2 - it.w / 2 - 0.02), y: Math.max(0, CH / 2 - it.w / it.a / 2 - 0.02) }), hold = (it) => { const h = half(it); it.x = Math.max(-h.x, Math.min(h.x, it.x)); it.y = Math.max(-h.y, Math.min(h.y, it.y)); };
  function pickUp(id) { if (sel === id) return; const was = sel; sel = id; if (was) redo(was); if (id) redo(id); hooks.changed(); }
  function space(w, a) { // the emptiest place for something new
    let best = null; for (let y = 0.36; y >= -0.37; y -= 0.06) for (let x = -0.92; x <= 0.93; x += 0.06) { let over = 0; for (const i of items) { const ox = Math.min(x + w / 2, i.x + i.w / 2) - Math.max(x - w / 2, i.x - i.w / 2), oy = Math.min(y + w / a / 2, i.y + i.w / i.a / 2) - Math.max(y - w / a / 2, i.y - i.w / i.a / 2); if (ox > 0 && oy > 0) over += ox * oy; } if (!best || over < best.o - 0.0004) best = { x, y, o: over }; } return best;
  }
  function add(it, where) { const w = it.w || 0.34, p = where || space(w, it.a), n = { id: 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), r: (Math.random() - 0.5) * 0.09, w, ...it, x: p.x, y: p.y }; const u = n.url; delete n.url; if (u && !store(n.id, u)) return hooks.toast('No room left for pictures', 'Take one down first.'); hold(n); items.push(n); keep(); sel && pickUp(''); const g = build(n, items.length - 1); animate(reduced() ? 1 : 420, (k) => g.scale.setScalar(Math.max(0.01, backOut(k))), 0, shadows); hooks.changed(); return n; }
  const addPicture = async (src, where) => { try { const p = await pictureFrom(src); return add({ k: 'photo', url: p.url, a: p.a, w: p.a > 1 ? 0.32 : 0.24 }, where); } catch (e) { hooks.toast('Not added', e.message); } };
  const picker = async (done) => choose({ title: 'Put a diagram on the board', done, draw: (await canAsk()) ? (q) => ask(q, { system: DRAW_RULES, tier: 'complex' }) : null });
  function words(it) { // write it, choose its paper
    const el = document.querySelector('#writer'); let c = it?.c ?? 0; el.innerHTML = `<form><header><b>${it ? 'Change the words' : 'Words for the board'}</b><button type="button" class="sx" data-w="no" aria-label="Close">×</button></header><label>It says<input id="w-say" maxlength="120" autocomplete="off"></label><div class="wr">${PAPER.map((p, i) => `<button type="button" data-c="${i}" aria-label="Paper colour" class="${i === c ? 'on' : ''}" style="background:${p};width:44px;${i === c ? 'outline:3px solid #2450cf' : ''}"></button>`).join('')}</div><footer><button class="btn pri">${it ? 'Change it' : 'Pin it up'}</button></footer></form>`;
    const f = el.querySelector('#w-say'); f.value = it?.v || ''; el.classList.add('on'); setTimeout(() => f.focus(), 30); const shut = () => { el.classList.remove('on'); el.onclick = el.onkeydown = null; };
    el.onclick = (e) => { const b = e.target.closest('[data-c]'); if (b) { c = Number(b.dataset.c); el.querySelectorAll('[data-c]').forEach((q) => { q.style.outline = q === b ? '3px solid #2450cf' : ''; }); } if (e.target === el || e.target.closest('[data-w=no]')) shut(); }; el.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') shut(); };
    el.querySelector('form').onsubmit = (e) => { e.preventDefault(); const v = f.value.trim(); if (!v) return; shut(); if (it) { Object.assign(it, { v, c }); keep(); redo(it.id); } else add({ k: 'words', v, c, a: 1.25, w: 0.32 }); };
  }
  const askFile = (f) => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*,.svg'; i.onchange = () => i.files[0] && f(i.files[0]); i.click(); };
  async function act(a) {
    const it = at(sel); if (a === 'w-pic') return askFile(async (f) => { const { readFile } = await import('./diagrams.js'); try { addPicture(await readFile(f)); } catch (e) { hooks.toast('Not added', e.message); } });
    if (a === 'w-dia') return picker((d) => add(d.lib ? { k: 'draw', lib: d.lib, a: DW / DH, w: 0.38 } : { k: 'draw', url: d.url, a: d.a, w: d.a > 1 ? 0.42 : 0.3 })); if (a === 'w-say') return words(null);
    if (a === 'w-undo' && undo) { const u = undo; undo = null; if (u.img) store(u.it.id, u.img); items.splice(Math.min(u.i, items.length), 0, u.it); keep(); all(); return hooks.changed(); }
    if (!it) return; if (a === 'w-big' || a === 'w-small') { it.w = Math.max(0.12, Math.min(1.1, it.w * (a === 'w-big' ? 1.18 : 1 / 1.18), (CH - 0.06) * it.a)); hold(it); } if (a === 'w-turn') it.r = Math.abs(it.r || 0) > 0.14 ? 0 : (it.r || 0) + 0.06;
    if (a === 'w-front') { items = [...items.filter((q) => q !== it), it]; keep(); return all(); } if (a === 'w-words') return words(it); if (a === 'w-done') return pickUp('');
    if (a === 'w-change') { const put2 = (p) => { delete it.lib; delete it.src; if (p.lib) { it.lib = p.lib; it.src = ''; drop(it.id); if (it.k !== 'frame') it.a = DW / DH; } else { if (!store(it.id, p.url)) return hooks.toast('No room left for pictures', 'Take one down first.'); if (it.k !== 'frame') it.a = p.a; } if (it.k === 'note') it.k = 'draw'; hold(it); keep(); redo(it.id); }; return picker(put2); }
    if (a === 'w-down') { const g = made.get(it.id), i = items.indexOf(it); undo = { it: { ...it }, i, img: stored(it.id) }; items.splice(i, 1); sel = ''; keep(); drop(it.id); made.delete(it.id); hooks.changed(); const y = g.position.y; animate(reduced() ? 1 : 420, (k) => { g.position.y = y - k * k * 0.9; g.rotation.z += 0.02; g.scale.setScalar(Math.max(0.01, 1 - k)); }, 0, () => { g.removeFromParent(); shadows(); }); return; }
    keep(); redo(it.id);
  }
  const bar = (B) => { const it = at(sel); if (!it) return '<b>Your board</b>' + B('w-pic', 'Add a picture') + B('w-dia', 'Add a diagram', 1) + B('w-say', 'Add words') + (undo ? B('w-undo', 'Put it back') : ''); return B('w-big', 'Bigger') + B('w-small', 'Smaller') + B('w-turn', 'Turn') + B('w-front', 'To the front') + (it.k === 'words' ? B('w-words', 'Change words') : B('w-change', 'Change picture')) + B('w-down', 'Take it down') + B('w-done', 'Done', 1); };

  /* ---------- dragging ---------- */
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3(), O = new THREE.Vector3(); let drag = null;
  const idOf = (o) => { while (o && !o.userData.wall) o = o.parent; return o?.userData.wall || ''; };
  const under = (e) => { const h = aim(e.clientX, e.clientY).intersectObjects(group.children, true)[0]; return h ? idOf(h.object) : ''; };
  const where = (e) => { cork.getWorldPosition(O); plane.constant = -(O.z + 0.03); return aim(e.clientX, e.clientY).ray.intersectPlane(plane, hit) ? { x: hit.x - O.x, y: hit.y - O.y } : null; };
  function down(e) { const id = under(e); ate = !!id || !!sel; if (!id) { if (sel) pickUp(''); return false; } const p = where(e), it = at(id); if (!p) return false; drag = { id, dx: p.x - it.x, dy: p.y - it.y, x: e.clientX, y: e.clientY, moved: false }; return true; }
  function move(e) { if (!drag) return false; if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < (phone ? 12 : 5)) return true; if (!drag.moved) { drag.moved = true; if (sel && sel !== drag.id) pickUp(''); } const p = where(e), it = at(drag.id), g = made.get(drag.id); if (!p || !g) return true; it.x = p.x - drag.dx; it.y = p.y - drag.dy; hold(it); g.position.x = it.x; g.position.y = it.y; g.position.z = 0.075; shadows(); return true; }
  function up() { if (!drag) return false; const d = drag; drag = null; if (d.moved) { const it = at(d.id); items = [...items.filter((q) => q !== it), it]; keep(); all(); } else pickUp(sel === d.id ? '' : d.id); return true; }
  all();
  return { group, act, bar, down, move, up, under, dragging: () => !!drag, ate: () => { const a = ate; ate = false; return a; }, selected: () => sel, leave: () => { undo = null; if (sel) pickUp(''); }, addPicture, where, onto: (id, url) => { const it = at(id); if (!it || it.k === 'words') return addPicture(url); return pictureFrom(url).then((p) => { delete it.lib; if (!store(it.id, p.url)) return hooks.toast('No room left for pictures', 'Take one down first.'); if (it.k !== 'frame') it.a = p.a; if (it.k === 'note') it.k = 'draw'; hold(it); keep(); redo(it.id); }).catch((e) => hooks.toast('Not added', e.message)); }, reload: () => { items = lsGet('wall', null) || items; all(); }, count: () => items.length, items: () => items };
}
