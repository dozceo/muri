// The one search box. In the room it opens with Ctrl+K; the desktop app also shows it over any program (Ctrl+Alt+K, Ctrl+Alt+N for a thought).
import { isDark } from './dark.js';
import { iconFor } from './appicons.js';
import * as P from './places.js';
import * as TH from './thoughts.js';
import { hear, tell } from './saying.js';
import { all as books } from './books.js';
import { parseTimer } from './timer.js';
import { families, versions, rootOf, deckById } from './decks.js';
import { APP, MODES, MODE_INFO, getApps, store, SOURCES, blocksFor, openTarget, lsGet } from './data.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// "build v2 of My talk", "make the latest version of the whiteboard and make it shorter"
export function newVersion(raw) {
  const m = raw.match(/^(?:(?:hey |ok )?(?:claude|ai|muri)[, ]+)?(?:please )?(?:build|make|create|write|draw|give me|do)\s+(?:(?:me|a|an|the|my)\s+)*(?:(latest|newest|updated|up[- ]to[- ]date|current)\s+version|(?:next|new|second|another)\s+version|v(?:ersion)?\.?\s*\d+(?:\.\d+)?)\b\s*(?:(?:of|for)\s+)?(.*)$/i); if (!m) return null;
  const rest = m[2].trim(), low = rest.toLowerCase(), all = families(), d = all.filter((x) => low.includes(x.title.toLowerCase())).sort((a, b) => b.title.length - a.title.length)[0] || (!rest || /^(?:the |my |this |that )*(?:white ?board|deck|board|slides?)\b/.test(low) ? deckById(lsGet('deck', 'live')) || all[0] : null); if (!d) return null;
  const said = d.title && low.includes(d.title.toLowerCase()) ? rest.slice(low.indexOf(d.title.toLowerCase()) + d.title.length) : rest.replace(/^(?:(?:the|my|this|that)\s+)*(?:white ?board|deck|board|slides?)\b/i, ''); const v = versions(rootOf(d)).reduce((n, x) => Math.max(n, x.v || 1), 1) + 1;
  return { k: 'Whiteboard', t: `Build v${v} of ${d.title}`, s: 'AI writes it, you keep the old one', act: ['remake', d.id, said.replace(/^[\s,.;:-]*(?:and|with|but|so)?\s*(?:ok|okay|please)?[\s,.]*/i, '').replace(/[\s,.]*\b(?:ok|okay|please)[\s.]*$/i, ''), !!m[1]], c: '#D23441', z: 500 };
}
const TONE = ['#2a9f90', '#4f74dc', '#d9567a', '#b98d2e', '#7a5cc2', '#4a8a58']; const tone = (s) => TONE[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % TONE.length];
const words = (s) => s.toLowerCase().split(/[\s\-_.·/\\]+/);
function rank(q, r) { const t = r.t.toLowerCase(), w = words(t), toks = q.split(/\s+/); if (t === q) return 130; if (t.startsWith(q)) return 95; if (toks.every((k) => w.some((x) => x.startsWith(k)))) return 74; if (toks.every((k) => t.includes(k))) return 48; const all = (r.t + ' ' + (r.s || '') + ' ' + r.k).toLowerCase(); return toks.every((k) => all.includes(k)) ? 26 : 0; }

/* H: { act(array), toast, boards(), extra() -> more rows, ask(q, el), close() }; quick: true in the small window */
export function createPalette({ box, input, list, answer, H, quick }) {
  let rows = [], sel = 0, seq = 0, mode = 'find', pc = { q: '', apps: [], files: [] }, timer = 0; const kinds = { note: 'Say or write it. Name a project and a day, and it goes there.', find: APP ? 'Find an app, a file, a project… or write a thought' : 'Search, or ask Claude…' };
  const base = () => {
    const out = []; const add = (k, t, act, s, o = {}) => out.push({ k, t, act, s, ...o });
    P.rooms().filter((r) => r.box).forEach((r) => add('Box', r.name, ['visit', r.id], P.inside(r.id).map((x) => x.name).join(', '), { w: 5 })); P.works().forEach((r) => add('Project', r.name, ['mat', r.id], r.left || r.next, { c: P.floorOf(r.floor).color, w: r.state === 'on' || r.state === 'needs_you' ? 10 : 4 }));
    [['room', 'Room'], ['bench', 'Workbench'], ['board', 'Whiteboard'], ['shelf', 'Shelf'], ['wall', 'Aspirations wall'], ['inbox', 'Inbox'], ['ledger', 'Sales ledger'], ['library', 'Library'], ['lava', 'Lava lamp and music'], ['kick', 'Football keep-ups'], ['house', 'House (early look)']].forEach(([k, l]) => add('Place', l, ['go', k]));
    add('Desk', 'Diagrams', ['plan', 'all'], 'All blueprints and projects', { w: 9 });
    getApps().filter((a) => /^https?:/i.test(a.target) || (APP && /Downloads/i.test(a.name))).forEach((a) => add('Link', a.name, ['open', a.target], a.target.replace(/^https?:\/\//, ''), { w: 6 }));
    books().forEach((b) => add('Book', b.t, ['book', b.id], b.a)); P.things().forEach((t) => add('Shelf', t.title, ['thing', t.id], t.note)); H.boards().forEach((b) => add('Board', b.name, ['board', b.id]));
    add('Do', 'My week', ['week'], 'What moved, what stood still, what’s coming'); if (APP?.modes) { add('Do', 'Full speed', ['runmode', 'full'], 'Performance'); add('Do', 'Everyday', ['runmode', 'day'], 'Performance: Windows the way you had it'); add('Do', 'Saver', ['runmode', 'saver'], 'Performance: the longest battery'); add('Do', 'Scan for what I don’t need', ['scan'], 'What runs, what starts with Windows, what drains the battery'); } if (APP?.memory) add('Do', 'Memory', ['memory'], 'How full it is, what fills it, what naps'); if (APP) add('Do', 'All apps', ['apps'], 'Every program on this PC, with your icons'); add('Do', isDark() ? 'Light mode' : 'Dark mode', ['dark'], 'The room and everything in it'); if (lsGet('pet', true) !== false) add('Do', 'Play with your companion', ['pet'], 'Feed it, wash it, dress it up, talk to it'); add('Do', 'Make a film', ['film'], 'One idea, a storyboard, a finished film'); add('Do', 'All my work', ['work'], 'What, why, how important, what’s next', { w: 8 }); add('Do', 'Where I left off', ['left']); add('Do', 'Go through everything I left', ['round']); add('Do', 'New project', ['new']); add('Do', 'More or fewer things in the room', ['level'], 'A few, a fair amount, a lot'); add('Do', 'Show me around', ['tour']); add('Do', 'Close the day', ['close-day'], 'One line about where you stopped'); add('Do', 'Focus for 50 minutes', ['focus'], 'The room goes dark except your task'); add('Do', 'Roll up the mat', ['rollup']); add('Place', 'Radio', ['go', 'radio'], 'Volume, battery, Wi-Fi'); add('Do', 'Blueprint room', ['look', 'lines'], 'White lines on blue, light on the battery'); add('Do', 'Real room', ['look', 'real'], 'Wood, light and shadows'); if (APP?.checkup) { add('Do', 'Check-up', ['checkup'], 'Is everything working on this laptop?'); add('Do', 'Look for a new Muri', ['updates']); } MODES.forEach((m) => add('Mode', MODE_INFO[m].label + ' mode', ['mode', m]));
    TH.all().forEach((t) => add('Thought', t.text, t.room ? ['visit', t.room] : ['go', 'inbox'], P.room(t.room)?.name || 'Inbox'));
    if (!quick) { MODES.forEach((m) => blocksFor(m).forEach((b) => b.title !== 'Empty slot' && add('Block', b.title, ['block', m, b.slot], b.next_action))); store.items.filter((i) => i.source !== 'thought').forEach((i) => add('Inbox', i.meta?.short || i.title, ['go', 'inbox'], (SOURCES[i.source] || SOURCES.other).label + ' · ' + (i.sender || ''))); store.blueprints.forEach((p) => add('Blueprint', p.title, ['plan', p.id], p.project)); }
    return out.concat(H.extra?.() || []);
  };
  const glyph = (r) => (r.icon ? `<img src="${r.icon}" alt="">` : `<i style="--k:${r.c || tone(r.k)}">${esc(r.k === 'File' || r.k === 'Folder' ? '' : r.t[0]?.toUpperCase() || '')}</i>`);
  function build() {
    const raw = input.value.trim(), q = raw.toLowerCase(); let out;
    const nv = newVersion(raw); if (mode === 'note' && nv) { rows = [nv]; sel = 0; return draw(raw); } if (mode === 'note') { const p = hear(raw); rows = raw ? [{ k: 'Save', t: p.text || raw, s: tell(p), act: ['note'], c: p.room ? P.floorOf(p.room.floor).color : '#1d2730' }] : []; sel = 0; return draw(raw); }
    if (!q) { const recent = P.works().filter((r) => P.lastTouch(r)).sort((a, b) => P.lastTouch(b) - P.lastTouch(a)).slice(0, 4).map((r) => ({ k: 'Project', t: r.name, s: r.left || r.next, act: ['mat', r.id], c: P.floorOf(r.floor).color })); out = [{ k: 'Do', t: 'Where I left off', act: ['left'] }, ...recent, ...base().filter((r) => ['Place', 'Link'].includes(r.k))].slice(0, 8); }
    else {
      out = base().map((r) => ({ ...r, z: rank(q, r) + (r.w || 0) })).filter((r) => r.z > (r.w || 0)); if (pc.q === q) { pc.apps.forEach((a) => out.push({ k: 'App', t: a.name, icon: iconFor(a), act: ['open', a.path], z: a.s + 14 })); pc.files.forEach((f) => out.push({ k: f.dir ? 'Folder' : 'File', t: f.name, s: f.sub, icon: f.icon, act: ['open', f.path], path: f.path, z: f.s - 12 })); }
      const tm = parseTimer(raw); if (tm) out.push({ k: 'Timer', t: `Start a ${tm}-minute timer`, act: ['timer', tm], c: '#2450cf', z: 400 }); if (/^(stop|cancel)( the)?( timer)?$/.test(q)) out.push({ k: 'Timer', t: 'Stop the timer', act: ['timer', 0], c: '#d8262c', z: 400 });
      if (nv) out.push(nv); const had = new Set(); out = out.sort((a, b) => b.z - a.z).filter((r) => { const k = (r.k === 'App' || r.k === 'Link' ? 'app' : r.k) + r.t.toLowerCase() + (r.path || ''); if (had.has(k)) return false; had.add(k); return true; }).slice(0, 9);
      out.push({ k: 'Thought', t: raw, act: ['note'], say: 1 }, { k: 'Claude', t: raw, act: ['ask'], say: 1 });
    }
    rows = out; sel = Math.min(sel, rows.length - 1); if (sel < 0) sel = 0; draw(raw);
  }
  function draw() {
    if (answer) answer.hidden = true; list.hidden = false; const hint = (r, i) => (r.act[0] === 'note' && mode === 'find' ? '<kbd>Ctrl ↵</kbd>' : i === sel && r.path ? '<kbd>Ctrl O</kbd>' : '');
    list.innerHTML = rows.map((r, i) => `<li role="option" class="${i === sel ? 'on' : ''}${r.say ? ' say' : ''}" data-i="${i}"${r.path ? ` data-path="${esc(r.path)}"` : ''} aria-selected="${i === sel}">${r.say ? `<em>${r.act[0] === 'ask' ? 'Ask Claude' : 'Save as a thought'}</em>` : glyph(r)}<b>${esc(r.t)}</b>${r.s ? `<span>${esc(r.s)}</span>` : ''}${r.say ? '' : `<small>${esc(r.k)}</small>`}${hint(r, i)}</li>`).join('') || (mode === 'note' ? '' : '<li class="none">Nothing found</li>'); list.children[sel]?.scrollIntoView({ block: 'nearest' }); H.sized?.();
  }
  function look() { // ask the PC, a moment after you stop typing
    clearTimeout(timer); const q = input.value.trim().toLowerCase(); if (!APP?.find || mode === 'note' || !q) return; const me = ++seq; timer = setTimeout(async () => { const r = await APP.find(q).catch(() => null); if (!r || me !== seq || r.ok === false) return; pc = { q, apps: r.apps || [], files: r.files || [] }; build(); }, pc.q && q.startsWith(pc.q) ? 40 : 70);
  }
  function save() { const raw = input.value.trim(); if (!raw) return; H.act(['thought', raw]); input.value = ''; H.saved?.(hear(raw)); }
  async function run(r) { if (!r) return; const a = r.act; if (a[0] === 'note') return save(); if (a[0] === 'ask') return H.ask(input.value.trim(), answer, list); if (a[0] === 'open') { H.close(); const x = await openTarget(a[1]); if (!x.ok) H.toast('Not opened', x.msg); return; } if (a[0] === 'timer' && H.told) { H.act(a); return H.told(a[1] ? a[1] + ' minutes on the clock' : 'Timer stopped'); } H.close(); H.act(a); }
  input.addEventListener('input', () => { sel = 0; build(); look(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, rows.length - 1); draw(); e.preventDefault(); } else if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); draw(); e.preventDefault(); }
    else if (e.key === 'Enter') { e.preventDefault(); if (e.isComposing) return; if (mode === 'note' && rows[0]?.act[0] === 'remake') run(rows[0]); else if (mode === 'note' || e.ctrlKey || e.metaKey) save(); else run(rows[sel]); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o' && rows[sel]?.path) { e.preventDefault(); H.close(); APP.showInFolder(rows[sel].path); }
    else if (e.key === 'Tab' && quick) { e.preventDefault(); open(mode === 'note' ? 'find' : 'note', true); } else if (e.key === 'Escape') { e.preventDefault(); H.close(); }
    e.stopPropagation();
  });
  list.addEventListener('click', (e) => { const li = e.target.closest('li[data-i]'); if (li) run(rows[Number(li.dataset.i)]); }); list.addEventListener('pointermove', (e) => { const li = e.target.closest('li[data-i]'); if (li && Number(li.dataset.i) !== sel) { sel = Number(li.dataset.i); [...list.children].forEach((x, i) => x.classList.toggle('on', i === sel)); } });
  function open(m = 'find', keep) { mode = m; if (!keep) input.value = ''; box.dataset.mode = m; input.placeholder = kinds[m]; sel = 0; pc = { q: '', apps: [], files: [] }; input.focus(); build(); look(); setTimeout(() => { if (document.activeElement !== input) input.focus(); }, 10); }
  return { open, rebuild: build };
}
