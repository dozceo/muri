// Today: up to three things. What you didn't finish yesterday comes along, and the rest is filled from the drawers' next steps.
import * as P from './places.js';
import { lsGet, lsSet } from './data.js';

const key = (d = new Date()) => { const q = new Date(d - 4 * 3600e3); return q.getFullYear() + '-' + String(q.getMonth() + 1).padStart(2, '0') + '-' + String(q.getDate()).padStart(2, '0'); }; // the day turns at four in the morning
let drawers = () => []; export const fromDrawers = (f) => { drawers = f; };
const live = (it) => { if (!it.from || it.done) return it; const r = P.room(it.from); return r?.next ? { ...it, t: r.next } : it; };
export function today() {
  const d = key(); let s = lsGet('today', null);
  if (!s || s.d !== d) {
    const left = (s?.items || []).filter((i) => !i.done), did = new Set((s?.items || []).filter((i) => i.done).map((i) => i.t)); const items = left.slice(0, 3);
    for (const id of drawers()) { const r = P.room(id); if (items.length >= 3) break; if (!r?.next || did.has(r.next) || items.some((i) => i.from === id || i.t === r.next)) continue; items.push({ t: r.next, from: id }); }
    s = { d, items, auto: !left.length }; lsSet('today', s);
  } else if (s.auto && !s.items.some((i) => i.done) && s.items.length < 3) { // still untouched: a drawer that got its next step later joins in
    const items = s.items.slice(); for (const id of drawers()) { const r = P.room(id); if (items.length >= 3) break; if (!r?.next || items.some((i) => i.from === id || i.t === r.next)) continue; items.push({ t: r.next, from: id }); } if (items.length !== s.items.length) { s = { ...s, items }; lsSet('today', s); }
  }
  return { ...s, items: s.items.map(live) };
}
function note(s) { const log = { ...lsGet('todayLog', {}) }; log[s.d] = [s.items.filter((i) => i.done).length, s.items.length]; for (const k of Object.keys(log).sort().slice(0, -60)) delete log[k]; lsSet('todayLog', log); }
export function setToday(list) { const s = today(), was = s.items; const items = list.map((t) => String(t).trim().slice(0, 90)).filter(Boolean).slice(0, 3).map((t) => was.find((i) => i.t === t) || { t }); const n = { d: s.d, items }; lsSet('today', n); note(n); return n; }
export function add(t, from) { const s = today(), items = s.items.slice(); if (items.some((x) => (from && x.from === from) || x.t === t)) return false; if (items.length >= 3) { const i = items.findLastIndex((x) => !x.done); if (i < 0) return false; items.splice(i, 1); } items.unshift({ t, ...(from ? { from } : {}) }); const n = { d: s.d, items }; lsSet('today', n); note(n); return true; }
export function tick(i) { const s = today(), it = s.items[i]; if (!it) return null; const items = s.items.map((x, k) => (k === i ? { ...x, done: !x.done } : x)); const n = { ...s, items }; lsSet('today', n); note(n); if (!it.done && it.from && P.room(it.from)) P.step(it.from, 'Finished: ' + it.t); return items[i]; }
export const first = () => today().items.find((i) => !i.done) || null;
export function week() { const log = lsGet('todayLog', {}), now = new Date(Date.now() - 4 * 3600e3), mon = new Date(now); mon.setDate(now.getDate() - ((now.getDay() + 6) % 7)); return 'MTWTFSS'.split('').map((l, i) => { const d = new Date(mon); d.setDate(mon.getDate() + i); d.setHours(12); const k = key(d), v = log[k]; return { l, d: k, now: k === key(), later: k > key(), done: v?.[0] || 0, of: v?.[1] || 0 }; }); }
