// Muri adapts: it looks at what you wrote, what's due and which folders moved, and from that picks better things for today
// and writes you a small letter now and then. It never changes anything by itself.
import * as P from './places.js';
import * as SUG from './suggest.js';
import * as LEDGER from './ledger.js';
import { lsGet, lsSet, APP, power } from './data.js';
import { daysTo, when } from './saying.js';

const DAY = 864e5; export const moves = () => lsGet('moves', { at: 0, rooms: {} }); // what the folders said last time
export const on = (k) => lsGet('adapt', {})[k] !== false; // folders | letters | sunday
const due = (r) => (r.mat?.kind === 'study' ? r.mat.exam?.d : r.due) || '', firm = () => P.works().filter((r) => r.mat?.kind === 'company'), firmOf = (id) => firm().find((c) => (c.mat.parts || []).includes(id));
export const lastMove = (r) => Math.max(P.lastTouch(r), moves().rooms[r.id]?.last || 0);

/* ---------- how much a project asks for you right now ---------- */
export function score(r, { drawers = [], now = Date.now() } = {}) {
  if (r.state === 'done' || r.floor === 'archive') return -100; const d = due(r), n = d ? daysTo(d, new Date(now)) : null, m = moves().rooms[r.id] || {}, home = drawers.indexOf(r.id), c = firmOf(r.id), at = c ? drawers.indexOf(c.id) : -1; let s = (r.imp || 0) * 12;
  if (n !== null && n > -8) s += n <= 0 ? 60 : n <= 1 ? 50 : n <= 3 ? 36 : n <= 7 ? 22 : n <= 14 ? 9 : 0; if (r.state === 'needs_you') s += 10; if (r.state === 'off') s -= 30; if (home >= 0) s += 20 - home * 3; else if (at >= 0) s += 12 - at * 2; if (r.side) s -= 6;
  s += Math.min(14, Math.log2((m.n7 || 0) + (m.c7 || 0) * 4 + 1) * 2.6); const t = (now - P.lastTouch(r)) / DAY; if (t < 2) s += 7; else if (t < 7) s += 3; return s;
}
export function picks(drawers = [], n = 6) { // what should stand on the bench today, best first: never three from one place, and always one for an exam that's near
  const all = P.works().filter((r) => r.next && !['done'].includes(r.state) && r.floor !== 'archive' && !(r.state === 'off' && !(r.imp > 1) && !due(r))).map((r) => ({ r, s: score(r, { drawers }) })).sort((a, b) => b.s - a.s), out = [], used = {};
  for (const { r } of all) { const c = firmOf(r.id)?.id || r.in || r.id, k = r.mat?.kind === 'company' ? r.id : c; if ((used[k] || 0) >= 2) continue; if (r.mat?.kind === 'company' && all.some((x) => (r.mat.parts || []).includes(x.r.id) && x.r.next === r.next)) continue; used[k] = (used[k] || 0) + 1; out.push(r.id); }
  const ex = all.find(({ r }) => r.mat?.kind === 'study' && due(r) && daysTo(due(r)) >= 0 && daysTo(due(r)) <= 14); if (ex && out.indexOf(ex.r.id) > 2) { out.splice(out.indexOf(ex.r.id), 1); out.splice(2, 0, ex.r.id); } return out.slice(0, n);
}

/* ---------- letters ---------- */
const weeks = (ms) => { const w = Math.round(ms / DAY / 7); return w < 2 ? Math.round(ms / DAY) + ' days' : w < 9 ? w + ' weeks' : Math.round(ms / DAY / 30) + ' months'; };
export function letters({ drawers = [], today = [], now = Date.now() } = {}) { // looks for reasons to write, best one first. Gives back how many are new
  const why = [], mv = moves(), has = (r) => today.some((t) => t.from === r.id || (r.next && t.t === r.next));
  for (const r of P.works()) {
    const d = due(r), n = d ? daysTo(d, new Date(now)) : null, m = mv.rooms[r.id] || {}, still = now - lastMove(r), fixed = drawers.includes(r.id); if (r.state === 'done' || r.floor === 'archive') continue;
    if (r.mat?.kind === 'study' && n !== null && n >= 0 && n <= 14 && r.next && !has(r)) why.push([90 - n, { key: 'exam:' + r.id + ':' + d, room: r.id, title: n === 0 ? 'The exam is today' : n === 1 ? 'The exam is tomorrow' : `${n} days to ${r.mat.exam?.t || 'the exam'}`, body: `Put “${r.next}” on today’s stand?`, yes: 'Put it on', did: 'On your stand', do: { act: ['today-add', r.id] }, again: 1 }]);
    else if (n !== null && n <= 2 && n > -8 && r.next && !has(r)) why.push([80 - n, { key: 'due:' + r.id + ':' + d, room: r.id, title: `${r.name} is ${n < 0 ? when(d) : 'due ' + when(d)}`, body: `Next step: ${r.next}. Put it on today’s stand?`, yes: 'Put it on', did: 'On your stand', do: { act: ['today-add', r.id] }, again: 1 }]);
    if (r.state === 'off' && ((m.n7 || 0) >= 8 || (m.c7 || 0) >= 2)) why.push([60 + Math.min(20, m.n7), { key: 'awake:' + r.id, room: r.id, title: `Is ${r.name} running again?`, body: `${m.c7 ? m.c7 + ' commits' : m.n7 + ' files changed'} there this week. It’s marked as left off.`, yes: 'Yes, it’s running', did: r.name + ' is running', do: { txt: 'Running again', patch: { state: 'on' } } }]);
    if (r.state !== 'off' && !r.next && ((m.n7 || 0) >= 5 || (r.imp || 0) >= 2)) why.push([50 + (r.imp || 0) * 5, { key: 'next:' + r.id, room: r.id, title: `What’s next for ${r.name}?`, body: m.n7 >= 5 ? `You worked on it this week, but no next step is written.` : 'It’s important, but no next step is written.', yes: 'Write it', do: { act: ['work', r.id] }, again: 4 }]);
    if (r.state === 'on' && !fixed && !firmOf(r.id) && (r.imp || 0) < 2 && !d && lastMove(r) && still > 21 * DAY) why.push([30 + Math.min(20, still / DAY / 7), { key: 'quiet:' + r.id, room: r.id, title: `Put ${r.name} away?`, body: `Nothing has moved there for ${weeks(still)}. Its files stay where they are.`, yes: 'Put it away', did: r.name + ' is in the binders', do: { txt: 'Put away, nothing moved for ' + weeks(still), patch: { state: 'off' } } }]);
  }
  const bare = LEDGER.read().items.find((i) => !i.p); if (bare) why.push([28, { key: 'price:' + bare.id, title: `What does ${bare.n} cost?`, body: 'It’s in the sales ledger without a price.', yes: 'Open the ledger', do: { act: ['go', 'ledger'] }, again: 7 }]);
  for (const f of lsGet('newDirs', [])) why.push([45, { key: 'dir:' + f, title: `A new folder: ${f.split(/[\\/]/).pop()}`, body: 'Is it a new project? Muri makes one with this folder in it.', yes: 'Make it a project', did: 'It’s on the shelf', do: { act: ['new-from', f] }, again: 365 }]);
  why.sort((a, b) => b[0] - a[0]); const true_ = new Set(why.map((w) => w[1].key)); SUG.withdraw((s) => s.from === 'tool' || s.read || true_.has(s.key)); let fresh = 0; for (const [p, s] of why) { if (SUG.all().filter((x) => x.from !== 'tool' && !x.read).length >= 3 && !SUG.all().some((x) => x.key === s.key)) break; if (SUG.offer({ ...s, prio: p > 70 ? 3 : 2 })) fresh++; } return fresh;
}
export function sunday(now = new Date(), force) { // one letter a week: what moved, what got stuck, what's coming
  const d = new Date(now - 4 * 3600e3), sun = new Date(d); sun.setDate(d.getDate() - d.getDay()); const key = 'week:' + sun.toISOString().slice(0, 10); if (!force && (lsGet('weekLetter', '') === key || (!lsGet('weekLetter', '') && d.getDay() !== 0))) return false; lsSet('weekLetter', key);
  const t = +now, all = P.works().filter((r) => r.floor !== 'archive'), mv = moves().rooms, moved = all.map((r) => ({ r, n: (r.trail || []).filter((x) => t - x.t < 7 * DAY).length * 3 + (mv[r.id]?.n7 || 0) + (mv[r.id]?.c7 || 0) * 4 })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n), did = all.flatMap((r) => (r.trail || []).filter((x) => t - x.t < 7 * DAY && /^Finished:/.test(x.txt || ''))).length, stuck = all.filter((r) => ['on', 'needs_you'].includes(r.state) && !moved.some((x) => x.r === r) && lastMove(r)).sort((a, b) => lastMove(a) - lastMove(b)), next = all.filter((r) => due(r) && daysTo(due(r), now) >= 0 && daysTo(due(r), now) <= 8).sort((a, b) => due(a).localeCompare(due(b))), names = (l, n = 3) => l.slice(0, n).map((x) => (x.r || x).name).join(', ') + (l.length > n ? ` and ${l.length - n} more` : '');
  const body = [did ? `Finished: ${did} thing${did > 1 ? 's' : ''}.` : '', moved.length ? `Moved: ${names(moved)}.` : 'Nothing moved this week. That can be a rest.', stuck.length ? `Stood still: ${names(stuck)}.` : '', next.length ? `Coming up: ${next.slice(0, 3).map((r) => `${r.name}, ${when(due(r), now)}`).join('; ')}.` : 'Nothing has a date for the next week.', stuck[0] ? `One question: is ${stuck[0].name} still worth your time?` : ''].filter(Boolean).join('\n'); return SUG.offer({ key, read: 1, title: 'Your week', body, prio: 3 });
}
/* ---------- looking at the folders, now and then ---------- */
export async function look(root) { // on the laptop only; every half hour, every two hours on battery
  if (!APP?.activity || !on('folders')) return false; const m = moves(); if (Date.now() - m.at < (power.battery ? 120 : 28) * 6e4) return false; const r = await APP.activity(P.works().filter((x) => x.dir).map((x) => [x.id, x.dir]), root || '').catch(() => null); if (!r?.rooms) return false; lsSet('moves', { at: r.at, rooms: r.rooms });
  if (r.folders) { const had = lsGet('dirs', null), mine = P.works().map((x) => (x.dir || '').toLowerCase()).filter(Boolean); lsSet('dirs', r.folders); if (had) { const was = new Set(had), fresh = r.folders.filter((f) => !was.has(f) && !mine.some((d) => d.startsWith(f.toLowerCase()) || f.toLowerCase().startsWith(d + '\\'))); lsSet('newDirs', [...lsGet('newDirs', []).filter((f) => r.folders.includes(f) && !mine.some((d) => d === f.toLowerCase())), ...fresh].slice(-3)); } } return true;
}
