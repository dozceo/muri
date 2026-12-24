// Closing time: the bench clears, you write one line about where you stopped and what's next.
// In the morning the same card stands on the bench. Tap it and that project's mat rolls out.
import * as THREE from 'three';
import * as P from './places.js';
import { lsGet, lsSet } from './data.js';
import { std, mesh, box, cyl, put, group, pic, text, hand, wrap, free, card, backOut, smooth, easeOut, SANS, HAND } from './pieces.js';

const $ = (s) => document.querySelector(s); const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const dayKey = (d = new Date()) => { const q = new Date(d - 4 * 3600e3); return q.getFullYear() + '-' + (q.getMonth() + 1) + '-' + q.getDate(); }; // the day turns at four in the morning
export const closeAt = () => lsGet('closeAt', '18:30');

export function createClosing({ bench, M, BX, BZ, Y, animate, kick, shadows, reduced, action, unaction, hooks }) {
  const w = 0.46, h = 0.285, T = (ms) => (reduced() ? 1 : ms); let big = null, small = null, foot = null, pen = null, mode = ''; // mode: '' | 'write' | 'lying' | 'standing'
  const face = (c, blank) => pic(1200, 744, (x, a, b) => {
    x.fillStyle = '#fbf6ea'; x.fillRect(0, 0, a, b); const line = (s, y, room) => { let z = 150; x.font = `${z}px ${HAND}`; while (x.measureText(s).width > a - 170 && z > 74) { z -= 6; x.font = `${z}px ${HAND}`; } const ls = wrap(x, s, a - 170, room); if (ls.length > 1) { z = Math.min(z, 92); x.font = `${z}px ${HAND}`; } wrap(x, s, a - 170, room).forEach((l, i) => hand(x, l, 90, y + i * z * 0.95, z, '#16264a')); };
    const rule = (y) => { x.fillStyle = '#d9cfba'; x.fillRect(90, y, a - 180, 4); }; if (c?.name) { x.font = `700 40px ${SANS}`; text(x, c.name, a - 90, 118, x.font, c.color || '#1a8f7d', 'right'); } text(x, 'Stopped at', 90, 120, `700 52px ${SANS}`, '#8a7f6c'); text(x, 'Next', 90, 440, `700 52px ${SANS}`, '#8a7f6c'); if (blank) { rule(300); rule(620); } else { line(c.stopped || '—', c.stopped?.length > 26 ? 240 : 280, 2); line(c.next || '—', c.next?.length > 26 ? 556 : 600, 2); }
  });
  const made = () => { const c = lsGet('closing', null); if (!c) return null; const r = P.room(c.room); return { ...c, name: r?.name || '', color: r ? P.floorOf(r.floor).color : '' }; };
  const late = () => { const [a, b] = closeAt().split(':').map(Number), d = new Date(), m = d.getHours() * 60 + d.getMinutes(); return closeAt() !== 'off' && (m >= a * 60 + (b || 0) || m < 240); };

  function away(o) { if (!o) return; unaction(o); animate(T(260), (k) => o.scale.setScalar(Math.max(0.001, 1 - k)), 0, () => { free(o); shadows(); }); }
  function clean() { away(big); away(foot); away(pen); big = foot = pen = null; }
  function lie(c, blank) { // flat in the middle of the bench, with a pen
    clean(); big = put(card(w, h, face(c, blank)), BX + 0.02, Y + 0.002, BZ + 0.09, 0, 0.07); big.userData.closing = 1; bench.add(action(big, blank ? 'Write where you stopped' : 'See you tomorrow', '')); pen = group(put(cyl(0.0052, 0.0052, 0.15, std({ color: 0x2450cf, roughness: 0.35 }), 20), 0, 0, 0), put(cyl(0.0052, 0.001, 0.016, M.brass, 20), 0, -0.083, 0), put(cyl(0.0056, 0.0056, 0.03, M.brass, 20), 0, 0.06, 0)); pen.position.set(BX + 0.32, Y + 0.0062, BZ + 0.1); pen.rotation.set(Math.PI / 2, 0, 0.22); bench.add(pen); const b = big; animate(T(520), (k) => { const e = easeOut(k); b.position.z = BZ + 0.09 + (1 - e) * 0.45; b.rotation.y = 0.07 + (1 - e) * 0.4; }, 0, shadows); hooks.zoned(bench);
  }
  function stand(c) { clean(); big = put(card(w, h, face(c), 0.003), BX + 0.02, Y + 0.142, BZ + 0.05, Math.PI / 2 - 0.2, 0, 0); const g = group(big); big.position.set(0, 0.142, 0); big.userData.closing = 1; foot = group(put(box(0.24, 0.022, 0.05, M.walnut, 0.005), 0, 0.011, 0.027)); put(g, BX + 0.02, Y, BZ + 0.05, 0, 0.06); g.add(foot); big = g; foot = null; g.userData.closing = 1; bench.add(action(g, 'Start where you stopped' + (c.name ? ' · ' + c.name : ''), '')); g.scale.setScalar(0.001); animate(T(560), (k) => g.scale.setScalar(Math.max(0.001, backOut(k))), 200, shadows); hooks.zoned(bench); }
  function nudge(on) { // a small blank card by the notebook when it's time
    if (on === !!small) return; if (!on) { away(small); small = null; return; } small = put(card(0.25, 0.155, face(null, true)), BX - 0.98, Y + 0.0215, BZ + 0.22, 0, 0.3); small.userData.closing = 1; bench.add(action(small, 'Closing time · write where you stopped', '')); const s = small; s.scale.setScalar(0.001); animate(T(420), (k) => s.scale.setScalar(Math.max(0.001, backOut(k))), 0, shadows); hooks.zoned(bench);
  }
  function check(first) { // what should be on the bench right now?
    if ($('#writer.on')) return; if (hooks.busy()) { nudge(false); return mode; } const c = made(), today = dayKey(); let want = ''; if (c && c.day !== today && !c.used && Date.now() - c.t < 4 * 864e5) want = 'standing'; else if (c && c.day === today && !c.used) want = 'lying';
    if (want !== mode) { const was = mode; mode = want; if (want === 'standing') { hooks.clear(true); stand(c); } else if (want === 'lying') { hooks.clear(true); lie(c); } else if (was) { clean(); hooks.clear(false); } } nudge(!mode && late() && c?.day !== today && lsGet('closeSkip', '') !== today); return mode;
  }

  /* ---------- writing it ---------- */
  let done = null;
  function write(roomId, title, then) {
    const el = $('#writer'), all = P.works().filter((r) => !r.special && r.state !== 'done' && r.floor !== 'archive'), near = hooks.near(); let id = roomId || near[0] || all[0]?.id || ''; const chips = roomId ? [] : [...new Set([...near, ...all.sort((a, b) => P.lastTouch(b) - P.lastTouch(a)).map((r) => r.id)])].slice(0, 5); done = then; const r0 = P.room(id);
    const fill = () => { const r = P.room(id); el.querySelectorAll('[data-r]').forEach((b) => b.classList.toggle('on', b.dataset.r === id)); $('#w-next').value = r?.next || ''; $('#w-stop').value = roomId ? r?.left || '' : ''; };
    el.innerHTML = `<form><header><b>${esc(title)}</b><button type="button" class="sx" data-w="no" aria-label="Close">×</button></header>${chips.length ? `<div class="wr">${chips.map((c) => `<button type="button" data-r="${esc(c)}">${esc(P.room(c).name)}</button>`).join('')}</div>` : `<p class="wp">${esc(r0?.name || '')}</p>`}<label>Stopped at<input id="w-stop" autocomplete="off" maxlength="90" enterkeyhint="next"></label><label>Next<input id="w-next" autocomplete="off" maxlength="90" enterkeyhint="done"></label><footer>${then === 'day' ? '<button type="button" class="lnk" data-w="skip">Not today</button>' : ''}<button class="btn pri">${then === 'day' ? 'Close the day' : 'Keep it'}</button></footer></form>`; fill(); el.classList.add('on'); setTimeout(() => $('#w-stop').focus(), 30);
    el.onclick = (e) => { const b = e.target.closest('button'); if (e.target === el || b?.dataset.w === 'no') return shut(); if (b?.dataset.w === 'skip') { lsSet('closeSkip', dayKey()); return shut(); } if (b?.dataset.r) { id = b.dataset.r; fill(); $('#w-stop').focus(); } };
    el.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') shut(); if (e.key === 'Enter' && e.target.id === 'w-stop') { e.preventDefault(); $('#w-next').focus(); } };
    $('#writer form').onsubmit = (e) => { e.preventDefault(); const s = $('#w-stop').value.trim(), n = $('#w-next').value.trim(); if (!s && !n) return $('#w-stop').focus(); const how = done; done = null; el.classList.remove('on'); if (id) P.step(id, s || 'Next: ' + n, { left: s, next: n }); if (how === 'day') { lsSet('closing', { day: dayKey(), room: id, stopped: s, next: n, t: Date.now(), used: 0 }); mode = 'lying'; lie(made()); hooks.closed(); } hooks.saved(id); };
  }
  function shut() { $('#writer').classList.remove('on'); const how = done; done = null; if (how === 'day') { mode = 'x'; check(); } }
  function closeDay() { nudge(false); mode = 'write'; hooks.clear(true); lie(null, true); hooks.go('card'); setTimeout(() => write('', 'Closing time', 'day'), reduced() ? 50 : 1150); }
  function tap() { const c = made(); if (small && !mode) return closeDay(); if (!c) return closeDay(); if (mode === 'standing' || c.day !== dayKey()) { lsSet('closing', { ...c, used: 1 }); mode = ''; clean(); hooks.clear(false, !!c.room); return hooks.start(c.room); } lsSet('closing', { ...c, used: 1 }); mode = ''; clean(); hooks.clear(false); hooks.toast('Back to work', 'Your line is kept with ' + (c.name || 'the project') + '.'); }
  return { check, tap, closeDay, write, mode: () => mode, morning: () => { const c = made(); return !!c && c.day !== dayKey() && !c.used && Date.now() - c.t < 4 * 864e5; }, shut };
}
