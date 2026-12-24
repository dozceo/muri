// Focus: start the timer and the room goes dark, except a lamp over one card. A lid goes on the inbox until the time is up.
import * as THREE from 'three';
import { V, std, mesh, box, cyl, put, group, pic, text, fit, wrap, own, free, card, brass, benchLamp, smooth, easeOut, SANS, BLACK } from './pieces.js';

export function createFocus({ scene, camera, renderer, post, bench, tray, M, BX, BZ, Y, phone, flat, animate, kick, shadows, reduced, action, unaction, relight, hooks }) {
  const lamp = put(benchLamp(M), BX - 0.5, Y, BZ - 0.335); lamp.scale.setScalar(0.95); bench.add(action(lamp, 'Bench lamp · focus', ''));
  // the light is only there while you focus, so it costs nothing the rest of the day
  const spot = new THREE.SpotLight(0xffc98a, 0, 3.4, 0.9, 0.75, 1.6); spot.position.set(BX - 0.24, Y + 0.4, BZ - 0.2); spot.target.position.set(BX - 0.13, Y, BZ + 0.02); spot.castShadow = !phone; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0006; spot.shadow.normalBias = 0.01; spot.visible = false; scene.add(spot, spot.target);
  const S = { on: false, k: 0, held: [] }; let ready = false, sheet = null, pencil = null, turn = 0;
  async function warm() { // build its shaders first, so the room doesn't stop for a moment when the lamp comes on
    if (ready || flat) return; ready = true; spot.visible = true; let p; try { renderer.setRenderTarget(post().renderTarget1); p = renderer.compileAsync(scene, camera); } catch (e) { p = null; } renderer.setRenderTarget(null); spot.visible = S.on; await Promise.race([Promise.resolve(p).catch(() => {}), new Promise((r) => setTimeout(r, 1500))]); // if something on the bench changes meanwhile, don't wait for it
  }
  /* the lid */
  const lid = new THREE.Group(); lid.add(put(box(0.69, 0.016, 0.24, M.walnut, 0.005), 0, 0, 0), put(box(0.69, 0.056, 0.014, M.walnut, 0.003), 0, -0.032, 0.1165), put(mesh(new THREE.SphereGeometry(0.013, 24, 16), M.brass), 0, 0.02, 0)); lid.visible = false; tray.add(lid); let plate = null;
  function count(n) { if (plate) free(plate); plate = put(brass(M, n ? n + ' WAITING' : 'CLOSED', 0.2, 0.044), 0, -0.032, 0.1255); lid.add(plate); }
  const lidAt = (k) => { lid.position.set(0, 0.068 + (1 - k) * 0.36, -(1 - k) * 0.12); lid.rotation.x = (1 - k) * -0.5; lid.visible = k > 0.02; };
  /* one task */
  function lay(task) {
    lift(true); const t = pic(1100, 780, (x, a, b) => { x.fillStyle = '#fbf6ea'; x.fillRect(0, 0, a, b); x.fillStyle = task.color || '#1a8f7d'; x.fillRect(0, 0, a, 30); let z = 128; x.font = `${z}px ${BLACK}`; let ls = wrap(x, task.title, a - 150, 5); while ((ls.length > (task.steps.length ? 2 : 4) || ls.some((l) => x.measureText(l).width > a - 150)) && z > 56) { z -= 6; x.font = `${z}px ${BLACK}`; ls = wrap(x, task.title, a - 150, 5); } ls.forEach((l, i) => text(x, l, 76, 110 + z * 0.9 + i * z * 1.06, `${z}px ${BLACK}`, '#14202b')); let y = 170 + z * 0.4 + ls.length * z * 1.06; if (task.of) text(x, task.of, 78, y, `700 40px ${SANS}`, task.color || '#1a8f7d'); y += 76; task.steps.forEach((s, i) => { if (y > b - 40) return; x.lineWidth = 6; x.strokeStyle = '#14202b'; x.strokeRect(80, y - 38, 42, 42); x.font = `700 46px ${SANS}`; text(x, wrap(x, s, a - 240, 1)[0], 150, y, x.font, '#3a4350'); y += 82; }); });
    sheet = put(card(0.42, 0.298, t), BX - 0.09, Y + 0.002, BZ + 0.12, 0, 0.05); action(sheet, 'What you’re on', ''); sheet.userData.focusCard = 1; pencil = put(cyl(0.0045, 0.0045, 0.19, std({ color: 0xe3b23c, roughness: 0.5 }), 10), BX + 0.17, Y + 0.006, BZ + 0.15, Math.PI / 2, 0, 0.35); bench.add(sheet, pencil); const s = sheet, p = pencil; animate(reduced() ? 1 : 520, (k) => { const e = easeOut(k); s.position.z = BZ + 0.12 + (1 - e) * 0.5; s.rotation.y = 0.05 + (1 - e) * 0.5; p.scale.setScalar(Math.max(0.001, e)); }, 300, shadows); hooks.zoned(bench);
  }
  function lift(now) { if (!sheet) return; const s = sheet, p = pencil; sheet = pencil = null; unaction(s); animate(now || reduced() ? 1 : 320, (k) => { s.scale.setScalar(Math.max(0.001, 1 - k)); p.scale.setScalar(Math.max(0.001, 1 - k)); }, 0, () => { free(s); free(p); shadows(); }); }
  async function set(on, task) {
    if (on === S.on) { if (on && task && !hooks.matOut()) lay(task); return; } S.on = on; const me = ++turn; if (on) { await warm(); if (me !== turn) return; spot.visible = !flat; count(hooks.waiting()); if (!hooks.matOut()) { hooks.clear(true); lay(task); } } else { lift(); if (!hooks.matOut()) hooks.clear(false); }
    const a = S.k, b = on ? 1 : 0; animate(reduced() ? 1 : 1300, (k) => { S.k = a + (b - a) * smooth(k); spot.intensity = 1.7 * S.k; lamp.userData.glow(S.k); lidAt(on ? easeOut(Math.min(1, S.k * 1.15)) : S.k); relight(); }, 0, () => { spot.visible = S.k > 0 && !flat; lidAt(b); if (!on) { const n = S.held.splice(0); if (n.length) hooks.toast(n.length === 1 ? n[0].t : n.length + ' things came in while you worked', n.length === 1 ? n[0].s : n.map((x) => x.s || x.t).slice(0, 3).join(', ')); } shadows(); });
  }
  // the room's other lights go down by k
  const dim = (L) => { const k = S.k; if (!k) return; const m = (a, b) => a + (b - a) * k; L.sun.intensity *= 1 - k; L.lampLight.intensity *= 1 - k; L.bulb.emissiveIntensity = m(L.bulb.emissiveIntensity, 0); L.winLight.intensity = m(L.winLight.intensity, 0.42); L.hemi.intensity = m(L.hemi.intensity, 0.05); L.frontFill.intensity = m(L.frontFill.intensity, 0.1); L.scene.environmentIntensity = m(L.scene.environmentIntensity, 0.045); L.outside.material.color.multiplyScalar(1 - 0.82 * k); };
  return { lamp, set, dim, state: S, hold: (t, s) => { if (!S.on) return false; S.held.push({ t, s }); count(hooks.waiting()); return true; }, warm, recount: () => S.on && count(hooks.waiting()) };
}
