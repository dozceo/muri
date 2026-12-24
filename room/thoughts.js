// Thoughts: one line, saved in two seconds. They land in the inbox under Do, or in a project when you start with its name.
import * as kv from './kv.js';
import * as P from './places.js';

const items = () => kv.get('thoughts')?.items || {};
export const all = () => Object.values(items()).filter((t) => !t.x).sort((a, b) => b.at - a.at);
export const forRoom = (id) => all().filter((t) => t.room === id);
function put(t) { const m = { ...items() }; m[t.id] = { ...m[t.id], ...t, t: Date.now() }; // finished ones are cleared out after a month
  for (const k in m) if (m[k].x && Date.now() - m[k].t > 30 * 864e5) delete m[k]; kv.set('thoughts', { items: m }); return m[t.id]; }
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
// "garden: buy seeds" or "@garden buy seeds" goes to Garden App
export function parse(text) {
  const s = String(text || '').replace(/\s+/g, ' ').trim(); const rooms = P.works().filter((r) => !r.special);
  const m = s.match(/^@?([^:]{2,40}?)\s*:\s+(.+)$/) || (s[0] === '@' ? s.match(/^@(\S+)\s+(.+)$/) : null);
  if (m) { const k = norm(m[1]); const r = rooms.find((x) => norm(x.name) === k) || (k.length > 2 && rooms.find((x) => norm(x.name).split(' ').some((w) => w.startsWith(k)) || norm(x.name).startsWith(k))); if (r) return { room: r, text: m[2] }; }
  return { room: null, text: s };
}
export function add(text, mode = 'ops') { const p = parse(text); if (!p.text) return null; const f = p.room?.floor; const t = put({ id: 'th-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), text: p.text.slice(0, 500), room: p.room?.id || '', mode: ['build', 'sell', 'create', 'ops'].includes(f) ? f : mode, at: Date.now() }); return { ...t, name: p.room?.name || '' }; }
export const finish = (id) => put({ id, x: 1 });
export const move = (id, room) => put({ id, room });
export const undo = (id) => put({ id, x: 0 });
export const asItems = () => all().map((t) => ({ id: t.id, source: 'thought', sender: P.room(t.room)?.name || '', title: t.text, body: '', mode: t.mode || 'ops', kind: 'do', priority: 2, received_at: new Date(t.at).toISOString(), status: 'new' }));
