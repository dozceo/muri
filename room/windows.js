// Your open windows live in a small card box on the bench. Shut, it only shows the tops of the cards and how many there are.
// Tap it and they come up big, however many you have. Tap one to go to it, or its cross to close it.
import * as THREE from 'three';
import { std, mesh, box, put, group, pic, text, round, clip, own, brass, free, easeOut, SANS, BLACK } from './pieces.js';

const W = 640, H = 400, B = 20, F = 74, RATIO = (H + B + F) / (W + B * 2), PEEK = 6, CW = 0.236;
export const sheet = new THREE.PlaneGeometry(1, RATIO, 12, 8).translate(0, -RATIO / 2, 0); // a window as a photo print, with a little curl
{ const p = sheet.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.015 * Math.sin(p.getX(i) * 2.2 + 0.4) + 0.05 * Math.pow(p.getY(i) / RATIO + 0.5, 2)); sheet.computeVertexNormals(); }
const flat = new THREE.PlaneGeometry(1, RATIO).translate(0, RATIO / 2, 0);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function createWindows({ M, BX, BZ, Y, bench, animate, kick, shadows, reduced, action, hooks }) {
  const cards = new Map(), shots = new Map(); let wins = [], on = false, plate = null, had = '', sel = 0;
  const img = (u, f) => { const i = new Image(); i.onload = () => f(i); i.src = u; };

  /* ---------- the box ---------- */
  const red = std({ color: 0xe0262d, roughness: 0.42 }), inner = group(put(box(0.268, 0.012, 0.128, M.oakLight, 0.003), 0, 0.006, 0), put(box(0.268, 0.07, 0.01, red, 0.004), 0, 0.035, 0.062), put(box(0.268, 0.112, 0.01, red, 0.004), 0, 0.056, -0.062), put(box(0.01, 0.07, 0.124, red, 0.004), -0.132, 0.035, 0), put(box(0.01, 0.07, 0.124, red, 0.004), 0.132, 0.035, 0)), root = put(group(inner), BX + 0.99, Y, BZ + 0.2, 0, -0.14);
  bench.add(action(root, 'Open windows', '')); inner.visible = false;
  function label() { const s = wins.length ? wins.length + ' OPEN' : 'EMPTY'; if (s === had) return; had = s; if (plate) free(plate); plate = put(brass(M, s, 0.112, 0.032), 0, 0.037, 0.0685); inner.add(plate); }
  function paint(p) {
    const w = p.win; if (p.mat.map) p.mat.map.dispose();
    p.mat.map = pic(W + B * 2, H + B + F, (x) => {
      x.fillStyle = '#fbf8f1'; x.fillRect(0, 0, W + B * 2, H + B + F); x.save(); x.beginPath(); x.rect(B, B, W, H); x.clip();
      if (p.shot) { const s = Math.max(W / p.shot.width, H / p.shot.height), a = p.shot.width * s, b = p.shot.height * s; x.fillStyle = '#20242b'; x.fillRect(B, B, W, H); x.drawImage(p.shot, B + (W - a) / 2, B, a, b); }
      else { x.fillStyle = '#dfe6ec'; x.fillRect(B, B, W, H); if (p.icon) { x.imageSmoothingQuality = 'high'; x.drawImage(p.icon, B + W / 2 - 60, B + 110, 120, 120); } else text(x, (w.app[0] || '?').toUpperCase(), B + W / 2, B + 240, `150px ${BLACK}`, '#9fb0bf', 'center'); x.font = `700 30px ${SANS}`; text(x, clip(x, w.title || w.app, W - 80), B + W / 2, B + 300, x.font, '#5d6b78', 'center'); }
      x.restore(); const y = H + B + 48; if (p.icon) x.drawImage(p.icon, B, H + B + 22, 34, 34); x.font = `700 32px ${SANS}`; const a = clip(x, w.app, 300); text(x, a, B + (p.icon ? 46 : 0), y, x.font, '#1b1f24'); const m = x.measureText(a).width + (p.icon ? 46 : 0) + 16, room = W - m; x.font = `500 28px ${SANS}`; if (w.title && room > 60) text(x, clip(x, w.title, room), B + m, y, x.font, '#6b6f75');
    }); p.mat.needsUpdate = true; kick();
  }
  function make(w) { const p = { win: w, mat: own(std({ color: 0xdedede, roughness: 0.5, side: THREE.DoubleSide })), shot: shots.get(w.h) || null, icon: null, o: null }; cards.set(w.h, p); if (w.icon) img(w.icon, (i) => { p.icon = i; paint(p); }); paint(p); return p; }
  const slot = (i) => [0, 0.013, 0.046 - i * 0.0172];
  function stack() { // only the first few stand in the box, the one in front first
    const top = order().slice(0, PEEK).map((w) => w.h); for (const [h, p] of cards) if (p.o && !top.includes(h)) { p.o.removeFromParent(); p.o = null; }
    top.forEach((h, i) => { const p = cards.get(h), to = slot(i); if (!p.o) { p.o = mesh(flat, p.mat); p.o.scale.setScalar(CW * 0.62); p.o.scale.x = CW; inner.add(p.o); put(p.o, to[0], to[1] + (reduced() ? 0 : 0.12), to[2], -0.16); animate(reduced() ? 1 : 420, (k) => { if (p.o) p.o.position.y = to[1] + 0.12 * (1 - easeOut(k)); }, i * 40, shadows); } else p.o.position.set(...to); });
  }
  const order = () => [...wins].sort((a, b) => (b.front ? 1 : 0) - (a.front ? 1 : 0) || a.i - b.i);

  /* ---------- from the laptop ---------- */
  function set(list) {
    wins = list.map((w, i) => ({ ...w, i })); inner.visible = true; const live = new Set(wins.map((w) => w.h));
    for (const [h, p] of cards) if (!live.has(h)) { p.o?.removeFromParent(); p.mat.map?.dispose(); p.mat.dispose(); cards.delete(h); shots.delete(h); }
    wins.forEach((w) => { const p = cards.get(w.h); if (!p) return make(w); const q = p.win; p.win = w; if (q.title !== w.title || q.app !== w.app) paint(p); });
    label(); stack(); shadows(); kick(); if (on) wins.length ? render() : close();
  }
  function pics(o) { for (const h in o) img(o[h], (i) => { shots.set(Number(h), i); const p = cards.get(Number(h)); if (p) { p.shot = i; p.url = o[h]; paint(p); if (on) { const e = el.querySelector(`[data-h="${h}"] .im`); if (e) e.innerHTML = `<img src="${o[h]}" alt="">`; } } }); }

  /* ---------- open: every window, big enough to read ---------- */
  const el = document.createElement('div'); el.id = 'wins'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Open windows'); document.body.append(el);
  let shown = [];
  function render(fly) {
    shown = [...wins]; const n = shown.length, wide = innerWidth / innerHeight; let c = 1; while (c < n && c / Math.ceil(n / c) < wide * 0.62) c++; if (innerWidth < 640) c = Math.min(2, n); sel = Math.min(sel, n - 1);
    el.style.setProperty('--c', c); el.style.setProperty('--r', Math.ceil(n / c));
    el.innerHTML = `<div class="wg">${shown.map((w, i) => { const p = cards.get(w.h); return `<div class="wc${w.front ? ' f' : ''}${w.min ? ' m' : ''}" data-h="${w.h}"><button class="go" title="${esc(w.title || w.app)}"><span class="im">${p?.url ? `<img src="${p.url}" alt="">` : w.icon ? `<img class="ic" src="${w.icon}" alt="">` : `<b>${esc((w.app[0] || '?').toUpperCase())}</b>`}</span><span class="nm">${i < 9 ? `<kbd>${i + 1}</kbd>` : ''}<b>${esc(w.app)}</b><i>${esc(w.title)}</i></span></button><button class="x" aria-label="Close ${esc(w.app)}">×</button></div>`; }).join('')}</div>`;
    if (!fly || reduced()) return; const from = hooks.spot(root); el.querySelectorAll('.wc').forEach((e, i) => { const b = e.getBoundingClientRect(); e.animate([{ transform: `translate(${from.x - b.x - b.width / 2}px,${from.y - b.y - b.height / 2}px) scale(.12) rotate(${(i % 3 - 1) * 8}deg)`, opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: Math.min(i, 12) * 22, easing: 'cubic-bezier(.2,.9,.25,1.05)', fill: 'backwards' }); });
  }
  function open() { if (on || !inner.visible) return; if (!wins.length) return hooks.toast('No open windows', 'Open a program and it lands in this box.'); on = true; sel = Math.max(0, wins.findIndex((w) => w.front)); el.className = 'on'; render(true); el.querySelectorAll('.go')[sel]?.focus({ preventScroll: true }); }
  function close() { if (!on) return; on = false; const end = () => { if (!on) { el.className = ''; el.innerHTML = ''; } }; if (reduced()) return end(); el.classList.add('off'); setTimeout(end, 170); }
  async function go(h) { close(); const r = await hooks.act('front', h); if (!r.ok) hooks.toast(r.error); }
  async function shut(h) { const w = wins.find((q) => q.h === h); if (!w) return; const r = await hooks.act('close', h); if (!r.ok) return hooks.toast('Not closed', r.error); if (r.asks) { close(); return hooks.toast(w.app + ' wants to ask you something first'); } set(wins.filter((q) => q.h !== h)); hooks.changed(); }
  el.addEventListener('click', (e) => { const c = e.target.closest('.wc'); if (!c) return close(); const h = shown.find((w) => String(w.h) === c.dataset.h)?.h; if (e.target.closest('.x')) return shut(h); go(h); });
  el.addEventListener('contextmenu', (e) => { const c = e.target.closest('.wc'); if (!c || !hooks.menu) return; e.preventDefault(); e.stopPropagation(); hooks.menu(shown.find((w) => String(w.h) === c.dataset.h)?.h); });
  addEventListener('keydown', (e) => {
    if (!on || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key, c = Number(el.style.getPropertyValue('--c')) || 1, d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: c, ArrowUp: -c }[k]; const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (d) { stop(); const at = [...el.querySelectorAll('.wc')].indexOf(document.activeElement?.closest?.('.wc')); sel = Math.max(0, Math.min(shown.length - 1, (at < 0 ? sel : at) + d)); return el.querySelectorAll('.go')[sel].focus(); }
    if (k === 'Escape' || k.toLowerCase() === 'w') { stop(); return close(); } if (/^[1-9]$/.test(k) && shown[k - 1]) { stop(); return go(shown[k - 1].h); } if (k === 'Delete') { stop(); const c2 = document.activeElement?.closest?.('.wc'); if (c2) shut(shown.find((w) => String(w.h) === c2.dataset.h)?.h); return; } if (!['Tab', 'Enter', ' '].includes(k)) stop();
  }, true);
  return { root, ready: () => inner.visible, set, pics, open, close, isOpen: () => on, toggle: () => (on ? close() : open()), list: () => wins, repaint: () => cards.forEach(paint), sheet, matOf: (h) => cards.get(h)?.mat };
}
