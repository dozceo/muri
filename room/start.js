// The first five minutes. Three piles of paper on an empty bench: how much is on your plate?
// Muri then sets out only what that much work needs, asks for the names of what you're on, and shows a few things to try.
import * as THREE from 'three';
import conf from './config.js';
import * as P from './places.js';
import { lsGet, lsSet, store, MODES, APP } from './data.js';
import { std, mesh, box, cyl, put, group, pic, text, own, free, backOut, smooth, easeOut, BLACK } from './pieces.js';

const $ = (s) => document.querySelector(s); const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const LEVELS = { 1: ['A few things', 'One task, your windows, a timer and notes'], 2: ['A fair amount', 'Adds a mat for each project, the inbox and closing time'], 3: ['A lot', 'Adds four modes with three blocks each, and blueprints'] };
export const level = () => lsGet('level', 0) || 3; export const chosen = () => !!lsGet('level', 0);

export function createStart({ bench, M, BX, BZ, Y, animate, kick, shadows, reduced, action, unaction, hooks }) {
  let piles = [], on = false; const T = (ms) => (reduced() ? 1 : ms), tints = [0xfbf6ea, 0xf3ecdc, 0xeef8ee, 0xfbf6ea, 0xffe07a, 0xf7f1e4, 0xe9f1fd, 0xfbf6ea, 0xf6dfe4], sheets = tints.map((c) => std({ color: c, roughness: 0.92 })), geo = new THREE.BoxGeometry(0.21, 0.0042, 0.148);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function pile(n, mess) { const g = new THREE.Group(); let lean = 0; for (let i = 0; i < n; i++) { lean += (rnd() - 0.42) * mess * 0.0035; g.add(put(mesh(geo, sheets[Math.floor(rnd() * sheets.length)]), lean + (rnd() - 0.5) * 0.012 * mess, 0.0024 + i * 0.0048, (rnd() - 0.5) * 0.014 * mess, 0, (rnd() - 0.5) * 0.16 * mess)); } return g; }
  const tent = (s) => { const t = pic(760, 230, (x, a, b) => { x.fillStyle = '#fbf6ea'; x.fillRect(0, 0, a, b); text(x, s, a / 2, 150, `86px ${BLACK}`, '#16202b', 'center'); }); const m = own(std({ map: t, color: 0xdedede, roughness: 0.88, side: THREE.DoubleSide })), side = std({ color: 0xf1ead9, roughness: 0.9, side: THREE.DoubleSide }); const h = 0.078, w = h * 760 / 230; return group(put(mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), m), 0, 0, 0.024, -0.3), put(mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), side), 0, 0, -0.024, 0.3)); };
  function set() {
    seed = 7; const what = [[1, 0.3], [9, 0.9], [44, 1.5]]; piles = what.map(([n, m], i) => { const g = group(put(pile(n, m), 0, 0, 0), put(tent(LEVELS[i + 1][0]), 0, 0, 0.165)); if (i === 0) g.add(put(cyl(0.0045, 0.0045, 0.17, std({ color: 0xe3b23c, roughness: 0.5 }), 10), 0.03, 0.0095, 0.01, Math.PI / 2, 0, 1.1)); if (i === 2) g.add(put(cyl(0.036, 0.034, 0.08, std({ color: 0xd8262c, roughness: 0.3 })), 0.19, 0.04, -0.02)); put(g, BX - 0.47 + i * 0.47, Y, BZ + 0.06, 0, (1 - i) * 0.12); g.userData.level = i + 1; bench.add(action(g, LEVELS[i + 1][1], '')); g.scale.setScalar(0.001); animate(T(560), (k) => g.scale.setScalar(Math.max(0.001, backOut(k))), i * 160 + 200, i === 2 ? shadows : null); return g; }); hooks.zoned(bench);
  }
  const say = (h, p, extra = '') => { const e = $('#ask'); e.innerHTML = h ? `<h1>${esc(h)}</h1>${p ? `<p>${esc(p)}</p>` : ''}${extra}` : ''; e.classList.toggle('on', !!h); };
  function open(first) { on = true; document.body.classList.add('starting'); hooks.clear(true); hooks.go('card'); set(); say('How much is on your plate?', 'Muri sets out only what you need. You can change it any time.', first ? '' : '<button class="btn" data-s="keep">Keep it as it is</button>'); }
  function close() { piles.forEach((g) => { unaction(g); animate(T(260), (k) => g.scale.setScalar(Math.max(0.001, 1 - k)), 0, () => free(g)); }); piles = []; say(''); }

  // the pile you picked opens up: its sheets fly to where they belong, and the things for that much work come up out of the bench
  function pick(n) {
    const g = piles[n - 1]; if (!g || !on) return; const was = chosen(); lsSet('level', n); say(''); const list = g.children[0].children.slice(), k0 = list.map((s) => s.position.clone()), to = list.map((s, i) => new THREE.Vector3(Math.sin(i * 2.4) * 0.7, 0.22 + (i % 5) * 0.05, -0.2 + Math.cos(i * 1.9) * 0.25)); piles.forEach((q) => { unaction(q); if (q !== g) animate(T(260), (k) => q.scale.setScalar(Math.max(0.001, 1 - k)), 0, () => free(q)); });
    g.children.slice(1).forEach((c) => animate(T(220), (k) => c.scale.setScalar(Math.max(0.001, 1 - k)))); animate(T(1050), (k) => list.forEach((s, i) => { const q = Math.max(0, Math.min(1, k * 1.5 - (list.length - i) / list.length * 0.5)), e = easeOut(q); s.position.lerpVectors(k0[i], to[i], e); s.position.y += Math.sin(q * Math.PI) * 0.16; s.rotation.set(q * 3 * Math.sin(i), s.rotation.y + 0.05 * q, q * 3 * Math.cos(i * 1.3)); s.scale.setScalar(Math.max(0.001, 1 - smooth(Math.max(0, q * 2 - 1)))); }), 120, () => { free(g); piles = []; });
    setTimeout(() => { hooks.level(n); hooks.clear(false); setTimeout(() => (was && !conf.samples ? end(n) : names(n)), T(900)); }, T(700));
  }

  /* ---------- what are you on? ---------- */
  function names(n) {
    const el = $('#writer'), had = conf.samples ? [] : P.rooms().filter((r) => !r.special && r.floor !== 'archive' && r.state !== 'done').map((r) => r.name), now = conf.samples ? [] : hooks.drawers().map((id) => P.room(id)?.name).filter(Boolean);
    el.innerHTML = n === 1 ? `<form><header><b>What’s the one thing?</b><button type="button" class="sx" data-w="no" aria-label="Skip">×</button></header><p class="wp">It stands on the bench until it’s done.</p><label>I want to finish<input id="s-0" autocomplete="off" maxlength="60" value="${esc(lsGet('oneThing', ''))}"></label><footer><button type="button" class="lnk" data-w="no">Later</button><button class="btn pri">Put it on the bench</button></footer></form>`
      : `<form><header><b>Name your drawers</b><button type="button" class="sx" data-w="no" aria-label="Skip">×</button></header><p class="wp">Three projects live under the bench. Which ones do you open most?</p>${[0, 1, 2].map((i) => `<label>${['First', 'Second', 'Third'][i]}<input id="s-${i}" list="s-had" autocomplete="off" maxlength="30" value="${esc(now[i] || '')}" enterkeyhint="${i < 2 ? 'next' : 'done'}"></label>`).join('')}<datalist id="s-had">${had.map((h) => `<option value="${esc(h)}">`).join('')}</datalist><footer><button type="button" class="lnk" data-w="no">Later</button><button class="btn pri">Put them in</button></footer></form>`;
    el.classList.add('on'); setTimeout(() => { const f = $('#s-0'); f?.focus(); f?.select(); }, 40); const done = () => { el.classList.remove('on'); el.onclick = el.onkeydown = null; end(n); };
    el.onclick = (e) => { if (e.target.closest('[data-w=no]')) done(); }; el.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') done(); if (e.key === 'Enter' && /^s-[01]$/.test(e.target.id) && n > 1) { e.preventDefault(); $('#s-' + (Number(e.target.id[2]) + 1)).focus(); } };
    $('#writer form').onsubmit = (e) => { e.preventDefault(); const v = [0, 1, 2].map((i) => $('#s-' + i)?.value.trim() || ''); if (n === 1) { if (v[0]) lsSet('oneThing', v[0]); } else if (v.some(Boolean)) keep(v.filter(Boolean)); hooks.named(); done(); };
  }
  function keep(list) { // names you know open that project, new names make one; the sample projects go away once you have your own
    if (conf.samples && !lsGet('own', false)) { P.rooms().filter((r) => !r.special).forEach((r) => P.dropRoom(r.id)); lsSet('own', true); const blank = {}; MODES.forEach((m) => [1, 2, 3].forEach((s) => { const t = m === 'build' && list[s - 1]; blank[m + s] = { mode: m, slot: s, org: t ? 'PROJECT' : '', title: t || 'Empty slot', next_action: t ? 'Write the next step' : 'Drag an inbox item here', state: 'idle', progress: 0, detail: '', opens: [] }; })); lsSet('blocks', blank); }
    const ids = list.map((name, i) => { const r = P.byName(name) || P.saveRoom({ id: P.newId('r'), floor: 'build', name, state: 'on', next: '', left: '', trail: [], links: [], bp: '', order: i }); return r.id; }); lsSet('drawers', ids);
  }

  /* ---------- a few things to try ---------- */
  let step = -1, list = [];
  function end(n) { on = false; document.body.classList.remove('starting'); hooks.go('room'); tour(n); }
  function tour(n) {
    const t = hooks.things(); list = [APP ? { v: 'room', o: t.box, s: 'Your open windows are in this box. Tap it, or press W, and they all come up.' } : { v: 'room', o: t.stand, s: 'This is your room. Tap anything to walk up to it.' }, { v: 'bench', o: t.stand, s: 'Today: up to three things. Tap the stand to walk up to it, and tick them off with the peg.' }, { v: 'bench', o: t.lamp, s: 'Tap the lamp for 50 minutes on one thing. The room goes dark around it.' }, n > 1 && { v: 'bench', o: t.drawer, s: 'Pull a drawer. The project rolls out with its files and the line you wrote last time.' }, n > 1 && { v: 'bench', o: t.tray, s: 'Messages land here as letters. A higher pile means more is waiting.' }, n > 2 && { v: 'bench', o: t.keys, s: 'These four keys swap the three blocks. Tap the lit one again to write what you’re doing in it.' }, n > 2 && { v: 'bench', o: t.crate, s: 'Blueprints stand in the crate. Tap a roll and it opens on the bench.' }, APP ? { v: 'room', o: null, s: 'Win+D brings you here from anywhere. Ctrl+Alt+N writes a note over any program.' } : { v: 'room', o: null, s: 'Press N to write a note, and Ctrl+K to find anything.' }].filter(Boolean); step = -1; next();
  }
  function next() {
    step++; const e = $('#coach'), q = list[step]; if (!q) { e.classList.remove('on'); document.body.classList.remove('coached'); list = []; return hooks.done(); } hooks.go(q.v); document.body.classList.add('coached'); e.innerHTML = `<i>${list.map((_, i) => `<u class="${i === step ? 'on' : ''}"></u>`).join('')}</i><p>${esc(q.s)}</p><button class="pb" data-s="skip">Skip</button><button class="pb pri" data-s="next">${step === list.length - 1 ? 'Start' : 'Next'}</button>`; e.classList.add('on'); const o = q.o; if (!o || reduced()) return; const y = o.position.y; [900, 2100].forEach((d) => animate(620, (k) => { o.position.y = y + Math.abs(Math.sin(k * Math.PI * 2)) * 0.045 * (1 - k * 0.5); if (k >= 1) o.position.y = y; }, d));
  }
  addEventListener('click', (e) => { const b = e.target.closest?.('[data-s]')?.dataset.s; if (b === 'next') next(); if (b === 'skip') { step = 99; next(); } if (b === 'keep') { close(); on = false; document.body.classList.remove('starting'); hooks.clear(false); hooks.go('room'); } });
  return { open, pick, tour, busy: () => on, touring: () => list.length > 0, close, piles: () => piles };
}
