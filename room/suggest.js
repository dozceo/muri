// Small letters from Muri itself: one suggestion each, with yes, no or not now. Nothing changes until you say yes.
import * as P from './places.js';
import { lsGet, lsSet } from './data.js';
import { when } from './saying.js';

const DAY = 864e5; const pend = () => lsGet('sug', []), said = () => lsGet('sugSaid', {}); // said: { key: until when it stays quiet }
export function offer(s) { // s: { key, room, title, body, yes, do: { patch, txt, act, item }, from }
  if ((said()[s.key] || 0) > Date.now()) return false; const all = pend(), i = all.findIndex((x) => x.key === s.key); if (i >= 0) { all[i] = { ...all[i], ...s }; lsSet('sug', all); return false; } lsSet('sug', [...all, { ...s, id: 'sg-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), t: Date.now() }].slice(-30)); return true;
}
export function withdraw(keep) { const all = pend(), n = all.filter(keep); if (n.length !== all.length) lsSet('sug', n); return n.length !== all.length; } // what stopped being true goes by itself
export const all = () => pend(); export const get = (id) => pend().find((s) => s.id === id);
export const asItems = () => pend().map((s) => { const r = P.room(s.room); return { id: s.id, source: s.from || 'muri', sender: s.from === 'tool' ? 'From your AI tools' : s.read ? 'From Muri' : 'Muri suggests', title: s.title, body: s.body || '', mode: ['build', 'sell', 'create', 'ops'].includes(r?.floor) ? r.floor : 'ops', kind: s.read ? 'read' : 'do', priority: s.prio ?? 2, received_at: new Date(s.t).toISOString(), status: 'new', sug: s.read ? 0 : 1, yes: s.yes || 'Yes' }; });
export function answer(id, a) { // gives back what was done, in words, and the way to undo it
  const s = get(id); if (!s) return null; lsSet('sug', pend().filter((x) => x.id !== id)); const m = said(); for (const k in m) if (m[k] < Date.now()) delete m[k]; m[s.key] = Date.now() + (a === 'later' ? 3 : a === 'no' ? 60 : s.again || 14) * DAY; lsSet('sugSaid', m); if (a !== 'yes') return { s, a };
  const r = P.room(s.room), was = {}; if (r && s.do?.patch) { for (const k in s.do.patch) was[k] = r[k] ?? ''; P.step(r.id, s.do.txt || s.title, s.do.patch); } return { s, a, undo: r && s.do?.patch ? () => P.saveRoom({ id: r.id, ...was }) : null };
}
/* ---------- lines your AI tools wrote: "- Project | done: … | next: … | due: 2026-12-30" ---------- */
const find = (n) => { const k = String(n).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); return P.works().find((r) => [r.name, ...String(r.aka || '').split(',')].some((q) => q.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim() === k)); };
export function fromTools(lines) { let n = 0; for (const l of lines.slice(0, 40)) { const [name, ...rest] = String(l).replace(/^\s*[-*]\s*/, '').split('|').map((x) => x.trim()), r = find(name); if (!r) continue; const f = {}; rest.forEach((x) => { const m = x.match(/^(done|next|due|stopped)\s*:\s*(.+)$/i); if (m) f[m[1].toLowerCase()] = m[2].slice(0, 200); }); const patch = {}; if (f.next) patch.next = f.next.slice(0, 160); if (f.stopped) patch.left = f.stopped; if (/^\d{4}-\d\d-\d\d$/.test(f.due || '')) patch.due = f.due; if (!f.done && !Object.keys(patch).length) continue;
  if (offer({ key: 'tool:' + r.id + ':' + JSON.stringify(f).slice(0, 160), room: r.id, from: 'tool', title: f.done ? `${r.name}: ${f.done}` : `${r.name}: next, ${f.next || f.stopped || when(patch.due)}`, body: [f.next && 'Next step: ' + f.next, patch.due && 'Due ' + when(patch.due), 'Write this into the project?'].filter(Boolean).join('. '), yes: 'Write it in', do: { txt: f.done ? 'Finished: ' + f.done : 'From your AI tools', patch }, prio: 2, again: 365 })) n++; } return n; }
