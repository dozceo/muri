// The inbox as real letters: Reply, Do, Read. The higher the pile, the more is waiting. Tap a pile and its top letter comes up to you.
import * as THREE from 'three';
import { store, SOURCES, timeAgo, setItem, openTarget } from './data.js';
import { std, mesh, box, put, group, own, free, brass, paperOf, letterFace, easeOut, smooth, backOut } from './pieces.js';

const KINDS = ['reply', 'do', 'read'], LW = 0.198, LD = 0.139; const $ = (s) => document.querySelector(s); const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function createLetters({ bench, camera, M, BX, BZ, Y, animate, kick, shadows, reduced, action, hooks }) {
  const w = 0.66, d = 0.2, tray = put(group(put(box(w, 0.012, d, M.oak, 0.004), 0, 0.006, 0)), BX - 0.8, Y, BZ - 0.05, 0, 0.05); for (const [x, z, a, b] of [[0, -d / 2, w, 0.012], [0, d / 2, w, 0.012], [-w / 2, 0, 0.012, d], [w / 2, 0, 0.012, d], [-w / 6, 0, 0.008, d], [w / 6, 0, 0.008, d]]) tray.add(put(box(a, 0.056, b, M.oak, 0.002), x, 0.028, z));
  KINDS.forEach((k, i) => tray.add(put(brass(M, k.toUpperCase(), 0.1, 0.03), (i - 1) * 0.22, 0.029, d / 2 + 0.0065))); bench.add(action(tray, 'Inbox', ''));
  const piles = KINDS.map((k, i) => { const g = new THREE.Group(); g.position.set((i - 1) * 0.22, 0.014, 0); tray.add(g); return g; }); const geo = new THREE.BoxGeometry(LW, 0.0034, LD), papers = {}, tops = new Map(); const paper = (src) => (papers[src] = papers[src] || std({ color: paperOf(src), roughness: 0.92 }));
  const S = { kind: '', it: null, big: null }; let order = {};
  const sorted = (k, mode) => store.items.filter((it) => it.kind === k).sort((a, b) => (b.mode === mode) - (a.mode === mode) || b.priority - a.priority || Date.parse(b.received_at) - Date.parse(a.received_at));
  function update(mode) {
    const alive = new Set(); KINDS.forEach((k, i) => {
      const its = (order[k] = sorted(k, mode)), pile = piles[i]; pile.clear(); const n = Math.min(its.length, 24), out = S.it && its[0]?.id === S.it.id ? 1 : 0; for (let j = 0; j < n - out; j++) {
        const it = its[n - 1 - j], top = j === n - 1 - out; let m; if (top) { const key = it.id + it.title; alive.add(key); let q = tops.get(key); if (!q) { const s = paper(it.source); q = [s, s, own(std({ map: letterFace(it, false, SOURCES[it.source]?.label), color: 0xdcdcdc, roughness: 0.86 })), s, s, s]; tops.set(key, q); } m = mesh(geo, q); } else m = mesh(geo, paper(it.source)); put(m, Math.sin(j * 7.1) * 0.003, 0.002 + j * 0.0042, Math.cos(j * 3.3) * 0.004, 0, Math.sin(j * 5.3) * 0.045); pile.add(m); }
    }); for (const [k, q] of tops) if (!alive.has(k)) { q[2].map.dispose(); q[2].dispose(); tops.delete(k); }
    const c = KINDS.map((k) => order[k].length); tray.userData.action.title = store.items.length ? `Inbox · ${c[0]} to reply, ${c[1]} to do, ${c[2]} to read` : 'Inbox · nothing waiting'; shadows();
  }
  const kindAt = (p) => { const q = tray.worldToLocal(p.clone()); return KINDS[Math.max(0, Math.min(2, Math.floor((q.x + w / 2) / (w / 3))))]; };

  /* ---------- one letter, up close ---------- */
  function read(kind) {
    let k = kind && order[kind]?.length ? kind : KINDS.find((q) => order[q]?.length); if (!k) return hooks.toast('Nothing waiting', 'Your inbox is empty.'); lift(k); hooks.view(); bar();
  }
  function lift(k, it = order[k][0]) {
    drop(false); S.kind = k; S.it = it; update(hooks.mode()); const i = KINDS.indexOf(k), s = own(std({ color: paperOf(it.source), roughness: 0.9 })); const page = letterFace(it, true, SOURCES[it.source]?.label, timeAgo(it.received_at)), top = own(std({ map: page, emissiveMap: page, color: 0x6e6e6e, emissive: 0x8c8c8c, roughness: 0.9 })); s.color.multiplyScalar(0.6); // held up to read: it stays readable in the sun and at night
    const m = mesh(new THREE.BoxGeometry(0.42, 0.0024, 0.294), [s, s, top, s, s, s]); S.big = m; bench.add(m);
    const from = tray.localToWorld(new THREE.Vector3((i - 1) * 0.22, 0.03 + Math.min(24, order[k].length) * 0.004, 0)), to = new THREE.Vector3(BX - 0.76, Y + 0.235, BZ + 0.09), a = 0.47, q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.05, 0)), q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(1.02, 0.02, -0.02)); m.position.copy(from); m.scale.setScalar(a);
    animate(reduced() ? 1 : 620, (u) => { const e = easeOut(u); m.position.lerpVectors(from, to, e); m.position.y += Math.sin(e * Math.PI) * 0.05; m.quaternion.slerpQuaternions(q0, q1, e); m.scale.setScalar(a + (1 - a) * e); }, 0, shadows); hooks.zoned(bench);
  }
  function drop(away) { // back on the pile, or off the bench when it's dealt with
    const m = S.big; if (!m) return; S.big = null; const p = m.position.clone(), q = m.quaternion.clone(), i = KINDS.indexOf(S.kind), to = away ? p.clone().add(new THREE.Vector3(-0.75, 0.12, -0.25)) : tray.localToWorld(new THREE.Vector3((i - 1) * 0.22, 0.04, 0)), q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(away ? 0.6 : 0, 0.05, away ? 1.1 : 0)); animate(reduced() ? 1 : away ? 420 : 380, (u) => { const e = away ? u * u : smooth(u); m.position.lerpVectors(p, to, e); m.quaternion.slerpQuaternions(q, q1, e); m.scale.setScalar(away ? 1 - 0.55 * u : 1 - 0.53 * e); }, 0, () => { free(m); shadows(); });
  }
  function close() { if (!S.it) return bar(true); drop(false); S.it = null; S.kind = ''; bar(true); setTimeout(() => update(hooks.mode()), reduced() ? 10 : 330); }
  const target = (it) => (it.source === 'muri' ? '' : it.url) || { whatsapp: 'https://web.whatsapp.com', gmail: 'https://mail.google.com', zoho: 'https://mail.zoho.in', github: 'https://github.com/notifications' }[it.source] || '';
  function bar(off) { const b = $('#lbar'), it = S.it; b.classList.toggle('on', !off && !!it); if (off || !it) return; const more = order[S.kind].length; if (it.sug) { b.innerHTML = `<b>${more > 1 ? more + ' in this pile' : 'A suggestion'}</b><button class="pb pri" data-a="yes">${esc(it.yes)}</button><button class="pb" data-a="no">No</button><button class="pb" data-a="notnow">Not now</button>${more > 1 ? '<button class="pb" data-a="next">Next</button>' : ''}`; return; } b.innerHTML = `<b>${more > 1 ? more + ' in this pile' : 'Last one'}</b>${target(it) ? `<button class="pb pri" data-a="open">${it.kind === 'reply' ? 'Reply' : 'Open'}</button>` : ''}<button class="pb${target(it) ? '' : ' pri'}" data-a="done">Done</button><button class="pb" data-a="later">Tomorrow</button>${more > 1 ? '<button class="pb" data-a="next">Next</button>' : ''}<button class="pb" data-a="all">See all</button>`; }
  async function act(a) {
    const it = S.it; if (!it) return; if (a === 'all') { hooks.all(); return; } if (a === 'open') { const r = await openTarget(target(it)); if (!r.ok) hooks.toast('Not opened', r.msg); return; }
    const k = S.kind, list = order[k]; if (a === 'next') { const at = list.findIndex((x) => x.id === it.id); order[k] = [...list.slice(at + 1), ...list.slice(0, at + 1)]; const n = order[k][0]; drop(false); setTimeout(() => { lift(k, n); bar(); }, reduced() ? 5 : 200); return; }
    if (it.sug) hooks.suggest(it.id, a === 'notnow' ? 'later' : a); else try { const t = new Date(); t.setDate(t.getDate() + 1); t.setHours(9, 0, 0, 0); await setItem(it.id, a === 'done' ? { status: 'done' } : { status: 'snoozed', snooze_until: t.toISOString() }); } catch (e) { return hooks.toast('Could not update', String(e.message || e)); }
    drop(true); S.it = null; hooks.changed(); update(hooks.mode()); const nk = order[k].length ? k : KINDS.find((q) => order[q].length); if (!nk) { bar(true); if (!it.sug) hooks.toast('That’s everything', 'The inbox is empty.'); return hooks.back(); } setTimeout(() => { lift(nk); bar(); }, reduced() ? 5 : 240);
  }
  $('#lbar').addEventListener('click', (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a) act(a); });
  return { tray, piles, update, read, close, kindAt, state: S, waiting: () => store.items.filter((i) => i.kind !== 'read').length };
}
