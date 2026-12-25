// Moving by touchpad or finger. The camera is tied to your fingers: it moves as far as they do, at once, passes one place after another,
// keeps the speed it had when you let go, and settles softly on the nearest place.
import * as THREE from 'three';

const damp = (r, dt) => 1 - Math.exp(-r * dt), soft = (t) => t + (t * t * (3 - 2 * t) - t) * 0.55;
export function createGlide({ cur, pose, next, commit, kick, speed, reduced }) {
  const S = { on: false, axis: '', dir: 1, a: '', b: null, t: 0, x: 0, v: 0, goal: null, last: 0, passed: 0, hush: false, d: 0, ax: 0, ay: 0 };
  const rest = { pos: new THREE.Vector3(), at: new THREE.Vector3(), fov: 0 }, A = { pos: new THREE.Vector3(), at: new THREE.Vector3(), fov: 50 }, B = { pos: new THREE.Vector3(), at: new THREE.Vector3(), fov: 50 }, f = new THREE.Vector3(), r = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const load = (o, name) => { const g = pose(name); o.pos.copy(g.pos); o.at.copy(g.at); o.fov = g.fov; };
  const face = (dir) => { S.dir = dir; S.b = next(S.a, S.axis, dir); if (S.b) load(B, S.b); };
  function begin(axis, dir, view) { S.on = true; S.axis = axis; S.a = view; S.t = S.x = S.v = 0; S.goal = null; S.passed = 0; load(A, view); face(dir); rest.pos.copy(cur.pos).sub(A.pos); rest.at.copy(cur.at).sub(A.at); rest.fov = cur.fov - A.fov; document.body.classList.add('gliding'); }
  // units: 1 is the way from one place to the next
  function move(u, axis, view) {
    if (!u) return; if (!S.on) begin(axis, Math.sign(u), view); else if (axis !== S.axis) { if (S.goal === null || S.x > 0.12) return; stop(); begin(axis, Math.sign(u), S.a); }
    if (S.goal !== null) { S.goal = null; S.t = S.x; S.passed = 0; } const s = u * S.dir * Math.pow(0.7, S.passed); S.t += S.b ? s : s * 0.55 / (1 + Math.abs(S.t) * 5); S.last = performance.now(); kick();
  }
  function wheel(dx, dy, view) { // px from a touchpad, with the run-out the system adds after you lift your fingers
    const now = performance.now(), gap = now - S.last, d = Math.hypot(dx, dy);
    if (S.hush) { if (gap < 140 && d <= S.d * 1.35 + 3) { S.d = Math.max(d, S.d * 0.9); S.last = now; return; } S.hush = false; }
    if (gap > 160) S.ax = S.ay = 0; S.ax += dx; S.ay += dy; S.d = S.d * 0.6 + d * 0.4; let axis = S.on && S.goal === null ? S.axis : Math.abs(S.ax) >= Math.abs(S.ay) ? 'x' : 'y'; if (!S.on && Math.hypot(S.ax, S.ay) < 5) { S.last = now; return; }
    const u = (axis === 'x' ? dx : dy) * speed() / (axis === 'x' ? 520 : 460); if (d < 2.2 && S.on && gap < 60 && Math.abs(S.v) < 0.5) { S.last = now; S.hush = true; return release(); } move(u, axis, view);
  }
  function release() { if (!S.on || S.goal !== null) return; const throwTo = S.x + Math.max(-0.45, Math.min(0.45, S.v * 0.16)); S.goal = S.b && throwTo > 0.42 ? 1 : 0; kick(); }
  function stop() { S.on = false; S.goal = null; document.body.classList.remove('gliding'); }
  function cancel() { if (S.on) { stop(); S.hush = true; } }
  function frame(now, dt) {
    if (!S.on) return false; dt = Math.max(0.001, dt); const was = S.x;
    if (S.goal === null) { S.x += (S.t - S.x) * damp(reduced() ? 60 : 34, dt); const v = (S.x - was) / dt; S.v += (v - S.v) * 0.45; if (now - S.last > 85) release(); }
    else { const w = 11.5, k = Math.exp(-w * dt), e = S.x - S.goal, q = (S.v + w * e) * dt; S.x = S.goal + (e + q) * k; S.v = (S.v - w * q) * k; } // a spring with no bounce, starting at the speed your fingers had
    if (S.x < 0 && S.goal === null) { const p = -S.x, t = -S.t; face(-S.dir); S.x = p; S.t = Math.max(0, t); S.v = -S.v; } else if (S.x < 0) S.x = 0;
    while (S.b && S.x >= 1 - (S.goal === 1 ? 0.0015 : 0)) { const done = S.goal === 1; S.a = S.b; commit(S.a); load(A, S.a); S.passed++; if (done) { S.x = 0; cur.pos.copy(A.pos); cur.at.copy(A.at); cur.fov = A.fov; stop(); return true; } S.x = Math.max(0, S.x - 1); S.t = Math.max(0, S.t - 1); face(S.dir); }
    if (S.goal === 0 && S.x < 0.0015 && Math.abs(S.v) < 0.02) { cur.pos.copy(A.pos); cur.at.copy(A.at); cur.fov = A.fov; stop(); return true; }
    const h = Math.exp(-9 * dt); rest.pos.multiplyScalar(h); rest.at.multiplyScalar(h); rest.fov *= h;
    if (S.b) { const s = soft(Math.min(1, S.x)); cur.pos.lerpVectors(A.pos, B.pos, s); cur.at.lerpVectors(A.at, B.at, s); cur.fov = A.fov + (B.fov - A.fov) * s; }
    else { const g = S.dir * 0.42 * (1 - Math.exp(-S.x * 2.4)); f.copy(A.at).sub(A.pos).normalize(); r.crossVectors(f, UP).normalize(); cur.pos.copy(A.pos); cur.at.copy(A.at); cur.fov = A.fov; if (S.axis === 'x') { cur.pos.addScaledVector(r, g * 0.6); cur.at.addScaledVector(r, g); } else cur.pos.addScaledVector(f, -g * 0.8); } // the end of the row gives a little, then comes back
    cur.pos.add(rest.pos); cur.at.add(rest.at); cur.fov += rest.fov; return true;
  }
  return { state: S, move, wheel, release, frame, cancel };
}
// a wheel that clicks, not a touchpad: it always reports whole notches
let padAt = 0; export function notched(e) { const w = Math.abs(e.wheelDeltaY || e.wheelDeltaX || 0), n = e.deltaMode !== 0 || (w >= 120 && w % 120 === 0 && Math.abs(e.deltaY || e.deltaX) >= 50); const now = performance.now(); if (!n) padAt = now; return n && now - padAt > 400; }
