// Say it once and it's filed: "the bakery site needs a new menu by Friday" lands on Bakery Site as its next step, due Friday.
// No AI needed. It looks for a project's name (or another name you gave it), a day, and what you mean.
import * as P from './places.js';
import * as TH from './thoughts.js';

const DAY = 864e5, iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const month = (s) => MONTHS.findIndex((m) => m.startsWith(s.toLowerCase().slice(0, 3)));
export const daysTo = (d, now = new Date()) => { const a = new Date(d + 'T12:00'), b = new Date(now); b.setHours(12, 0, 0, 0); return Math.round((a - b) / DAY); };
export function when(d, now = new Date()) { if (!d) return ''; const n = daysTo(d, now); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n < 0 ? -n + ' days late' : n < 7 ? new Date(d + 'T12:00').toLocaleDateString(undefined, { weekday: 'long' }) : new Date(d + 'T12:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); }

/* ---------- a day, in words ---------- */
export function findDay(text, now = new Date()) { // { d: '2026-12-25', at: the words that said so }
  const lead = '(?:\\b(?:by|before|on|due|due on|due by|this|until|for)\\s+)?', add = (n) => { const d = new Date(now); d.setDate(d.getDate() + n); return iso(d); }; let m;
  if ((m = text.match(new RegExp(lead + '\\b(day after tomorrow|today|tonight|tomorrow)\\b', 'i')))) return { d: add({ today: 0, tonight: 0, tomorrow: 1 }[m[1].toLowerCase()] ?? 2), at: m[0] };
  if ((m = text.match(/\b(?:in|within)\s+(\d{1,2}|a|one|two|three|four|five|six|ten)\s+(day|week|month)s?\b/i))) { const n = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, ten: 10 }[m[1].toLowerCase()] || Number(m[1]); return { d: add(n * { day: 1, week: 7, month: 30 }[m[2].toLowerCase()]), at: m[0] }; }
  if ((m = text.match(new RegExp(lead + '\\b(next\\s+)?(' + DAYS.join('|') + ')\\b', 'i')))) { let n = (DAYS.indexOf(m[2].toLowerCase()) - now.getDay() + 7) % 7 || 7; if (m[1] && n < 7 - ((now.getDay() + 6) % 7)) n += 7; return { d: add(n), at: m[0] }; }
  if ((m = text.match(new RegExp(lead + '\\b(?:the\\s+)?(end of the week|this weekend|the weekend|next week|end of the month|next month)\\b', 'i')))) { const k = m[1].toLowerCase(), wd = (now.getDay() + 6) % 7; if (k.includes('weekend')) return { d: add(Math.max(0, 5 - wd)), at: m[0] }; if (k === 'end of the week') return { d: add(wd < 5 ? 4 - wd : 6 - wd), at: m[0] }; if (k === 'next week') return { d: add(7 - wd), at: m[0] }; const e = new Date(now.getFullYear(), now.getMonth() + (k === 'next month' ? 2 : 1), 0); return { d: iso(k === 'next month' ? new Date(now.getFullYear(), now.getMonth() + 1, 1) : e), at: m[0] }; }
  const names = MONTHS.map((q) => q.slice(0, 3) + '(?:' + q.slice(3) + ')?').join('|'); let day, mon, yr;
  if ((m = text.match(new RegExp(lead + '\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(' + names + ')\\b(?:\\s+(\\d{4}))?', 'i')))) [day, mon, yr] = [m[1], month(m[2]), m[3]]; else if ((m = text.match(new RegExp(lead + '\\b(' + names + ')\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4}))?', 'i')))) [mon, day, yr] = [month(m[1]), m[2], m[3]]; else if ((m = text.match(new RegExp(lead + '\\b(\\d{1,2})[/-](\\d{1,2})(?:[/-](\\d{2,4}))?\\b')))) [day, mon, yr] = [m[1], Number(m[2]) - 1, m[3]];
  if (m && day >= 1 && day <= 31 && mon >= 0 && mon < 12) { let y = yr ? Number(yr) : now.getFullYear(); if (y < 100) y += 2000; let d = new Date(y, mon, Number(day), 12); if (d.getMonth() !== mon) return null; if (!yr && d < now && now - d > DAY) d = new Date(y + 1, mon, Number(day), 12); return { d: iso(d), at: m[0] }; }
  return null;
}

/* ---------- which project ---------- */
const norm = (s) => String(s || '').toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), COMMON = new Set(['the', 'a', 'an', 'and', 'of', 'for', 'my', 'our', 'app', 'site', 'page', 'project', 'new', 'work', 'works', 'plan', 'plans', 'to', 'in', 'on']);
export const namesOf = (r) => [r.name, ...String(r.aka || '').split(',')].map((s) => s.trim()).filter(Boolean);
export function whichRoom(text, rooms = P.works()) { // the project whose name is said; the longest one wins
  const t = ' ' + norm(text) + ' '; let best = null; const seen = {}; rooms.forEach((r) => new Set(namesOf(r).flatMap((n) => norm(n).split(' '))).forEach((w) => { seen[w] = (seen[w] || 0) + 1; }));
  for (const r of rooms) for (const n of namesOf(r)) { const k = norm(n); if (!k) continue; let s = 0, said = ''; if (t.includes(' ' + k + ' ') || (k.length > 4 && t.includes(' ' + k + 's '))) { s = 100 + k.length; said = k; } else { const ws = k.split(' ').filter((w) => w.length > 2 && !COMMON.has(w)); const hit = ws.filter((w) => t.includes(' ' + w + ' ') || (w.length > 4 && t.includes(' ' + w + 's '))); if (hit.length && (hit.length === ws.length || hit.some((w) => seen[w] === 1 && w.length > 4))) { s = 40 * (hit.length / ws.length) + hit.join('').length; said = hit.join(' '); } } if (s && (!best || s > best.s)) best = { r, s, said, full: s > 100 }; }
  return best;
}

/* ---------- what you mean ---------- */
const cap = (s) => { s = s.replace(/\s+/g, ' ').replace(/^[\s,.:;-]+|[\s,;:-]+$/g, '').replace(/\.$/, ''); return s ? s[0].toUpperCase() + s.slice(1) : ''; };
const NEED = /\b(?:needs?(?:\s+to)?|has to|have to|must|should|next(?:\s+(?:step|thing))?(?:\s+is)?(?:\s+to)?|(?:i|we)\s+(?:want|need|have|should|will|must)(?:\s+to)?|(?:i|we)['’]ll|to ?do)\b/i;
export function hear(text, { rooms = P.works(), now = new Date() } = {}) {
  const raw = String(text || '').replace(/\s+/g, ' ').trim(); if (!raw) return null; const head = TH.parse(raw), at = head.room ? { r: head.room, said: '', full: true } : whichRoom(raw, rooms), r = at?.r || null; let body = head.room ? head.text : raw; const day = findDay(body, now); if (day) body = body.replace(day.at, ' ');
  const out = { room: r, text: cap(head.room ? head.text : raw), due: day?.d || '', kind: 'thought' }; if (!r) return out;
  // take the project's own name out of the sentence, with the little words around it
  if (!head.room) { const names = namesOf(r).sort((a, b) => b.length - a.length), esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'); for (const n of [...names, at.said]) { const q = new RegExp('\\b(?:(?:for|in|on|of|to|about|with)\\s+)?(?:(?:the|my|our)\\s+)?' + esc(n) + '(?:s|[’\']s)?\\b(?:\\s+(?:app|site|project))?', 'i'); if (n && q.test(body)) { const m = body.match(q); body = body.replace(q, m.index < 3 ? ' ' : /^(for|in|on|of|to|about|with)\b/i.test(m[0]) ? ' ' : ' it '); break; } } }
  const all = body.toLowerCase(); let m;
  if (/\b(put|move|set)\b.*\b(away|on the shelf|aside|for later)\b|\b(park|shelve|pause|stop working on|drop)\b/.test(all)) return { ...out, kind: 'state', state: 'off', text: '' };
  if (/\b(is|was|it is|its)?\s*\b(finished|complete|completed|all done|shipped|launched)\b\s*[.!]?$/.test(all.trim()) && all.trim().split(' ').length < 6) return { ...out, kind: 'state', state: 'done', text: '' };
  if ((m = body.match(/\b(?:i\s+)?(?:have\s+)?(?:finished|done with|completed|did)\b\s*(.*)$/i)) && m[1].trim().length > 2) return { ...out, kind: 'done', text: cap(m[1].replace(/\bit\b\s*$/i, '')) || r.next };
  if ((m = body.match(/\b(?:i\s+)?(?:stopped|left off|left it|paused)\s+(?:at|on|with|when|while)?\s*(.*)$/i)) && m[1].trim()) return { ...out, kind: 'left', text: cap(m[1]) };
  if (/\b(resume|pick up|start(?: on| with)?|begin|back to work on|working on)\b\s*(it)?\s*$/.test(all.trim())) return { ...out, kind: 'state', state: 'on', text: '' };
  if (/\b(most important|top priority|very important|urgent)\b/.test(all) && !NEED.test(body)) return { ...out, kind: 'important', text: '' };
  if (day && !cap(body.replace(/\b(is|its|it|due|the|on|by|exam|are)\b/gi, ''))) return { ...out, kind: 'due', text: '' };
  if (NEED.test(body)) { const k = body.split(NEED).filter(Boolean).pop(); return { ...out, kind: 'next', text: cap(k.replace(/^\s*(it|is)\b/i, '')) || out.text }; }
  if (day || head.room) return { ...out, kind: day ? 'next' : 'thought', text: cap(body.replace(/^\s*(it|is)\b/i, '').replace(/\s+\b(it|is|due)\s*$/i, '')) || out.text };
  return out;
}
export function tell(h) { // one short line: what will happen
  if (!h) return ''; const n = h.room?.name || '', by = h.due ? (daysTo(h.due) < 7 ? ', ' : ', by ') + when(h.due) : '';
  return !h.room ? 'To your inbox' + by : h.kind === 'next' ? `Next step for ${n}${by}` : h.kind === 'due' ? `${n} is due ${when(h.due)}` : h.kind === 'done' ? `Done, for ${n}` : h.kind === 'left' ? `Where you stopped on ${n}` : h.kind === 'important' ? `${n} becomes important` : h.kind === 'state' ? { off: `Put ${n} away`, on: `${n} is running again`, done: `${n} is finished` }[h.state] : `A thought for ${n}${by}`;
}
export function file(h, mode) { // does it, and gives back the way to undo it
  if (!h) return null; if (!h.room || h.kind === 'thought') { const t = TH.add((h.room ? h.room.name + ': ' : '') + h.text + (h.due ? ' (' + when(h.due) + ')' : ''), mode); return t && { undo: () => TH.finish(t.id), thought: t }; }
  const r = P.room(h.room.id), was = {}; const put = (txt, patch) => { for (const k in patch) was[k] = r[k] ?? ''; P.step(r.id, txt, patch); }; const due = h.due ? { due: h.due } : {}, live = r.state === 'off' || r.state === 'done' ? { state: 'on' } : {};
  if (h.kind === 'next') put('Next: ' + h.text, { next: h.text.slice(0, 160), ...due, ...live }); else if (h.kind === 'due') put('Due ' + when(h.due), r.mat?.kind === 'study' ? { mat: { ...r.mat, exam: { t: r.mat.exam?.t || '', d: h.due } } } : due); else if (h.kind === 'left') put(h.text, { left: h.text.slice(0, 600) }); else if (h.kind === 'important') put('Important', { imp: 3 }); else if (h.kind === 'state') put(P.STATES[h.state], { state: h.state, ...(h.state === 'done' ? { due: '' } : {}) });
  else { const same = norm(r.next) && norm(h.text).split(' ').filter((w) => norm(r.next).includes(w)).length >= norm(h.text).split(' ').length * 0.6; put('Finished: ' + h.text, same ? { next: '', due: '' } : {}); }
  return { undo: () => P.saveRoom({ id: r.id, ...was }), room: r.id };
}
