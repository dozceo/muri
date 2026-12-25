// The next version of a deck, written by AI: you say what should change, it plans board by board, writes only the boards that change,
// tries each one out of sight, has a broken one mended once, and keeps the version you had.
import { ask, canAsk, claudeUrl } from './brain.js';
import { KIT_API, STYLE, EXAMPLE_BOARD } from './kit-api.js';

/* ---------- a deck's own script, taken out of its page and cut into boards ---------- */
const END = "const card=document.getElementById('card'),sayEl=";
export function scriptOf(html) { const i = html.indexOf(END); if (i < 0) return ''; const a = html.lastIndexOf('<script>', i), own = html.slice(a + 8, i).trim(); if (/\bboard\s*\(/.test(own)) return own; const z = html.lastIndexOf('</script>', a), s = html.lastIndexOf('<script>', z); return s < 0 ? '' : html.slice(s + 8, z).trim(); }
// the end of a text, a comment, a pattern or a `text ${with code}` that starts at i; i itself when nothing like that starts there
function past(js, i, last) {
  const c = js[i], d = js[i + 1], n = js.length; let e;
  if (c === '/' && d === '/') return (e = js.indexOf('\n', i)) < 0 ? n : e; if (c === '/' && d === '*') return (e = js.indexOf('*/', i + 2)) < 0 ? n : e + 2;
  if (c === "'" || c === '"') { i++; while (i < n && js[i] !== c) i += js[i] === '\\' ? 2 : 1; return i + 1; }
  if (c === '`') { i++; while (i < n && js[i] !== '`') { if (js[i] === '\\') i += 2; else if (js[i] === '$' && js[i + 1] === '{') { let deep = 1, l = ''; i += 2; while (i < n && deep) { const j = past(js, i, l); if (j > i) { i = j; l = '`'; continue; } if (js[i] === '{') deep++; if (js[i] === '}') deep--; if (!/\s/.test(js[i])) l = js[i]; i++; } } else i++; } return i + 1; }
  if (c === '/' && (!last || /[(,=:[!&|?{};+\-*%<>~^]/.test(last))) { let set = false; i++; while (i < n && js[i] !== '\n' && (set || js[i] !== '/')) { if (js[i] === '\\') i++; else if (js[i] === '[') set = true; else if (js[i] === ']') set = false; i++; } i++; while (/[a-z]/.test(js[i] || '')) i++; return i; }
  return i;
}
export function cut(js) { // top-level statements, whatever is inside them
  const out = [], n = js.length; let from = 0, depth = 0, i = 0, last = ''; const push = (to) => { const s = js.slice(from, to).trim(); if (s && s !== ';') out.push(s); from = to; last = ''; };
  while (i < n) {
    const c = js[i], j = past(js, i, last); if (j > i) { if (c !== '/' || !/[/*]/.test(js[i + 1])) last = '`'; i = j; continue; }
    if (/[([{]/.test(c)) depth++; else if (/[)\]}]/.test(c)) depth--;
    if (depth === 0 && c === ';') { i++; push(i); continue; }
    if (depth === 0 && c === '\n' && /[)\]}`\w]/.test(last)) { const next = js.slice(i).replace(/^(?:\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/)+/, ''); if (!next || /^[A-Za-z_$]/.test(next) || (last === '}' && /^[{(]/.test(next))) { push(i); i++; continue; } }
    if (!/\s/.test(c)) last = c; i++;
  }
  push(n); return out;
}
const bare = (s) => s.replace(/^(?:\s+|\/\/[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/)+/, ''), text = (s) => String(s || '').replace(/\\(['"`\\])/g, '$1').replace(/\\u\{?([0-9a-f]{4,5})\}?/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/<[^>]+>/g, '').replace(/\\n/g, ' ').replace(/\s+/g, ' ').trim();
const lit = (s, k) => { const m = s.match(new RegExp('\\b' + k + '\\s*:\\s*(\'(?:\\\\.|[^\'\\\\])*\'|"(?:\\\\.|[^"\\\\])*"|`(?:\\\\.|[^`\\\\])*`)')); return m ? text(m[1].slice(1, -1)) : ''; };
export function parts(js) { // help: things boards lean on. The rest, in order: chapters and boards
  const help = [], list = []; for (const s of cut(js)) { const b = bare(s); if (!b) continue; if (/^chapter\s*\(/.test(b)) list.push({ kind: 'chapter', src: s, name: text((b.match(/,\s*(['"`])(.*?)\1/) || [])[2]) });
    else if (/^(const|let|var|function|class|async\s+function|import|export)\b/.test(b) || (!/^(board|for|\[|\{|\w+\s*\(|[\w.$]+\.forEach)/.test(b))) { help.push(s); list.push({ kind: 'help', src: s }); }
    else { const says = [...b.matchAll(/\bsay\s*:\s*('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`)/g)].map((m) => text(m[1].slice(1, -1))); list.push({ kind: 'board', src: s, name: lit(b, 'title') || lit(b, 'short') || text((b.match(/\(\s*['"`].*?['"`]\s*,\s*(['"`])(.*?)\1/) || [])[2]) || 'Board', says: says.length ? says : [...b.matchAll(/'((?:\\.|[^'\\]){24,})'/g)].slice(0, 3).map((m) => text(m[1])) }); } }
  let n = 0; list.forEach((p) => { if (p.kind !== 'help') p.n = ++n; }); return { help, list, shown: list.filter((p) => p.n), boards: list.filter((p) => p.kind === 'board') };
}
const outline = (d, len = 170) => d.shown.map((p) => (p.kind === 'chapter' ? `${p.n}. CHAPTER: ${p.name}` : `${p.n}. BOARD: ${p.name}${p.says.length ? ' — ' + p.says.map((s) => s.slice(0, len)).join(' / ') : ''}`)).join('\n');
const RULES = 'Never invent statistics, results or real people. Keep the owner\'s facts, stories, words and second-language lines unless they ask to change them. Few words on a board; the caption carries the explanation.';
const wanted = (o) => [o.say?.trim() && 'The owner says: ' + o.say.trim(), ...(o.picks || []), o.facts && `What is true in the owner's work today (use only what belongs in this deck, correct what is out of date, leave the rest out):\n${o.facts.slice(0, 9000)}`].filter(Boolean).join('\n');
export const PICKS = { fresh: ['Latest version', 'Bring it up to date: compare every board with what is true today and change what is old.'], draw: ['Better drawings', 'Redraw the boards so each one shows a scene or a picture of the idea with figures, not boxes of words. The message stays.'], short: ['Shorter', 'Make it clearly shorter: merge or drop boards that repeat, and tighten captions.'], plain: ['Simpler words', 'Use simple everyday words in captions and on the boards.'] };

/* ---------- trying boards where you can't see them ---------- */
const frameFor = (html, ms, on) => new Promise((ok) => { const f = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-scripts'); f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1; Object.assign(f.style, { position: 'fixed', left: '0', top: '0', width: '1280px', height: '720px', border: 0, opacity: 0, zIndex: -1, pointerEvents: 'none' }); const end = (v) => { clearTimeout(t); removeEventListener('message', h); f.remove(); ok(v); }, h = (e) => { if (e.source === f.contentWindow && e.data?.try) on(e.data, end); }, t = setTimeout(() => end(null), ms); addEventListener('message', h); f.srcdoc = html; document.body.appendChild(f); });
const safe = (s) => s.replace(/<\/script/gi, '<\\/script');
export async function reads(srcs) { // is each one JavaScript at all? One broken board must not take the deck with it
  const got = await frameFor(srcs.map((s, i) => `<script>var E='';onerror=function(m){E=String(m);return true}<\/script><script>function b${i}(){${safe(s)}\n}<\/script><script>parent.postMessage({try:1,i:${i},ok:typeof b${i}==='function',e:E},'*')<\/script>`).join('') + "<script>parent.postMessage({try:1,end:1},'*')<\/script>", 9000, (d, end) => { if (d.end) end(res); else res[d.i] = d.ok ? '' : d.e || 'It isn’t valid JavaScript'; }); return got || res;
}
let res = [];
const PROBE = "<script>(function(){var w=setInterval(function(){if(!window.READY)return;clearInterval(w);var out=[];(window.__at||[]).forEach(function(q){var bad=[];if(q.e)bad.push('It stops with: '+q.e);for(var i=q.a;i<q.b;i++){try{bad=bad.concat(lintBoard(i))}catch(e){bad.push('Drawing it stops with: '+(e&&e.message||e))}}if(!q.e&&q.b<=q.a)bad.push('It makes no board');out.push({k:q.k,a:q.a,bad:bad.slice(0,12)})});parent.postMessage({try:1,out:out,n:SLIDES.length},'*')},120)})()<\/script>";
export async function tryOut(engine, list, marks) { // marks: which ones to look at. Gives { k: [what is wrong] }, or null when the deck doesn't start
  const js = list.map((p, k) => (marks.has(k) ? `{const __a=SLIDES.length;let __e='';try{${p.src}\n}catch(e){__e=String(e&&e.message||e)}(window.__at=window.__at||[]).push({k:${k},a:__a,b:SLIDES.length,e:__e})}` : p.src)).join('\n');
  const html = engine.replace('/*__BENCH_CONTENT__*/', () => safe(js)), i = html.toLowerCase().lastIndexOf('</body>'); return frameFor(html.slice(0, i) + PROBE + html.slice(i), 45000, (d, end) => { if (d.out) end({ n: d.n, bad: Object.fromEntries(d.out.map((x) => [x.k, x.bad])), at: Object.fromEntries(d.out.map((x) => [x.k, x.a])) }); });
}

/* ---------- writing it ---------- */
const clean = (t) => { const m = String(t).match(/```(?:js|javascript)?\s*\n([\s\S]*?)```/i); return (m ? m[1] : String(t)).trim(); };
const boxed = (js) => { const d = parts(js); if (!d.boards.length) throw new Error('no board in the answer'); const own = d.list.filter((p) => p.kind !== 'chapter').map((p) => p.src).join('\n'); return d.help.length || d.boards.length > 1 ? `{\n${own}\n}` : own; };
const SYS = () => `You write boards for a whiteboard-deck engine, as JavaScript.\n\n# API\n${KIT_API}\n\n# House style\n${STYLE}\n\n# Example board\n${EXAMPLE_BOARD}\n\n${RULES}`;
export async function build({ js, title, v, say, picks, facts, only, engine, step, stopped }) {
  const d = parts(js); if (!d.boards.length) throw new Error('There are no boards to work from in this deck.'); const want = wanted({ say, picks, facts }), check = () => { if (stopped()) throw Object.assign(new Error('Stopped'), { stop: 1 }); }; let plan;
  if (only) plan = { boards: d.shown.map((p) => (p.n === only ? { edit: p.n, how: 'As the owner asks.' } : { keep: p.n })), say: '' };
  else {
    step('Reading the deck and planning…'); plan = await ask(`This is the deck "${title}". You plan version ${v}.\n\n${outline(d)}\n\n${want}\n\nReturn JSON: {"say":"one short plain sentence: what is different in version ${v}","boards":[...]}. "boards" is the whole new deck in order. Each entry is one of {"keep":number} (unchanged), {"edit":number,"how":"what to change on this board, concretely"}, {"add":"TITLE IN CAPS","how":"what the board shows, step by step, and how it is drawn"}, {"chapter":"Name"} for a new chapter. Leave a number out to drop it. Keep what doesn't need to change; keep chapters in front of their boards. At most 14 entries may be edit or add. ${RULES}`, { json: true, tier: 'complex' });
  }
  check(); const by = new Map(d.shown.map((p) => [p.n, p])), out = [], jobs = []; const COL = ['#D23441', '#1D4CC4', '#128048', '#E8801A', '#6B3FD4', '#C22A72']; let ch = d.shown.filter((p) => p.kind === 'chapter').length;
  for (const e of Array.isArray(plan.boards) ? plan.boards : []) {
    if (e.keep && by.has(Number(e.keep))) out.push({ ...by.get(Number(e.keep)) }); else if (e.chapter) { ch++; out.push({ kind: 'chapter', src: `chapter(${ch},${JSON.stringify(String(e.chapter).slice(0, 40))},'${COL[ch % 6]}');`, name: e.chapter }); }
    else if (e.edit && by.get(Number(e.edit))?.kind === 'chapter') out.push({ ...by.get(Number(e.edit)) }); else if ((e.edit && by.has(Number(e.edit))) || e.add) { const was = e.edit ? by.get(Number(e.edit)) : null, p = { kind: 'board', src: was?.src || '', name: was?.name || String(e.add), was, how: String(e.how || ''), fresh: 1 }; out.push(p); if (jobs.length < 14) jobs.push(p); else if (!was) out.pop(); }
  }
  if (!out.some((p) => p.kind === 'board')) throw new Error('The AI gave back an empty plan. Say a little more about what should change.'); if (!jobs.length && out.length === d.shown.length) throw new Error('The AI found nothing to change. Say more exactly what should be different.');
  const lean = d.help.join('\n').slice(0, 14000), write = (p, extra = '') => ask(`Deck: "${title}", version ${v}.\n${want}\n\nThe whole deck, for context:\n${out.map((x) => (x.kind === 'chapter' ? '# ' : '- ') + x.name).join('\n')}\n\n${lean ? `Already defined, you may use them, don't define them again:\n${lean}\n\n` : ''}${p.was ? `The board as it is now:\n${p.was.src}\n\nChange: ${p.how}` : `Write a new board titled "${p.name}". ${p.how}`}\n${extra}\nReply with the one board({...}); call as JavaScript, nothing else.`, { system: SYS(), tier: 'complex' });
  let done = 0; const name = (p) => p.name.toLowerCase().replace(/^./, (c) => c.toUpperCase()), tellStep = () => step(`Drawing board ${Math.min(done + 1, jobs.length)} of ${jobs.length}`, done / jobs.length); const lost = [];
  const one = async (p) => { check(); tellStep(); let err = null; for (let k = 0; k < 2; k++) { try { p.src = boxed(clean(await write(p, err ? 'Your last answer could not be used: ' + err : ''))); err = null; break; } catch (e) { if (e.code === 'no-ai' || /key|reach|allowed|busy/i.test(e.message || '')) throw e; err = e.message; } } if (err) p.dead = 1; done++; tellStep(); };
  const q = [...jobs]; await Promise.all([0, 1].map(async () => { while (q.length) await one(q.shift()); })); check();
  // helpers go back where they stood: in front, in their order
  const all = () => [...d.list.filter((p) => p.kind === 'help'), ...out.filter((p) => !p.dead || p.was)]; const back = (p) => { p.src = p.was?.src || ''; p.dead = 1; lost.push(name(p)); }; jobs.filter((p) => p.dead).forEach(back);
  step('Trying every new board…', 1); const read = async (l) => { res = []; const r = await reads(l.map((p) => p.src)); return l.filter((p, i) => r[i] !== '').map((p) => [p, [r[l.indexOf(p)] || 'It can’t be read']]); };
  const look = async (l) => { const bad = new Map(l.length ? await read(l) : []); const good = l.filter((p) => !bad.has(p)), kept = new Map(); bad.forEach((_, p) => { kept.set(p, p.src); p.src = p.was?.src || ''; }); const a = all(), r = good.length ? await tryOut(engine, a, new Set(good.map((p) => a.indexOf(p)))) : null; kept.forEach((s, p) => { p.src = s; }); if (good.length && !r) return null; good.forEach((p) => { const b = r.bad[a.indexOf(p)]; if (!b) bad.set(p, ['It never ran']); else if (b.length) bad.set(p, b); }); return bad; };
  const fatal = (b) => b.some((x) => !/^step \d+: /.test(x)); let live = jobs.filter((p) => !p.dead), bad = await look(live); if (!bad) throw new Error('The new version doesn’t start in Muri. Your deck is untouched. Try again, or ask for a smaller change.');
  if (bad.size) { check(); let i = 0; for (const [p, b] of bad) { check(); step(`Mending board ${++i} of ${bad.size}`, i / bad.size); const was = p.src; try { p.src = boxed(clean(await write({ ...p, was: { src: was }, how: 'Keep it as it is, but fix these faults:\n' + b.slice(0, 8).join('\n') }))); const again = await look([p]); const nb = again?.get(p) || (again ? [] : ['?']); if (fatal(nb) || nb.length > b.length) { p.src = was; if (fatal(b)) back(p); } } catch (e) { p.src = was; if (fatal(b)) back(p); } } }
  check(); const js2 = all().map((p) => p.src).filter(Boolean).join('\n'), end = await tryOut(engine, all(), new Set()); if (!end) throw new Error('The new version doesn’t start in Muri. Your deck is untouched. Try again.'); if (jobs.length && !jobs.some((p) => !p.dead)) throw new Error('None of the new boards worked, so nothing changed. Try again with a smaller change.');
  const first = out.filter((p) => p.kind === 'board').findIndex((p) => p.fresh && !p.dead); return { js: js2, first: Math.max(0, first), said: text(plan.say).slice(0, 160), changed: jobs.filter((p) => !p.dead).length, lost };
}

/* ---------- without a key: the same through your own Claude chat ---------- */
export const hasAI = canAsk;
export function forChat({ js, title, v, say, picks, facts }) {
  const d = parts(js); return `${SYS()}\n\n# The task\nWrite version ${v} of my deck "${title}".\n${wanted({ say, picks, facts })}\n\nReply with ONE JavaScript code block and nothing else: the whole deck in order. For every chapter or board that stays as it is, write only keep(number); with its number from below. Write changed and new boards in full as board({...}); and new chapters as chapter(number,'Name','#colour'); What you leave out is dropped. Don't repeat the helpers.\n\n# The deck now\n${d.list.map((p) => (p.n ? `// ---- number ${p.n}\n` : '// ---- helper, stays\n') + p.src).join('\n')}`;
}
export const chatUrl = () => claudeUrl('').replace(/\?.*$/, '');
export async function fromChat(answer, { js, engine }) {
  const d = parts(js), by = new Map(d.shown.map((p) => [p.n, p])), out = []; for (const s of cut(clean(answer))) { const b = bare(s), m = b.match(/^keep\s*\(\s*(\d+)\s*\)/); if (m) { if (by.has(Number(m[1]))) out.push({ ...by.get(Number(m[1])) }); } else if (/^chapter\s*\(/.test(b)) out.push({ kind: 'chapter', src: s }); else if (b) out.push({ kind: 'board', src: s, fresh: 1 }); }
  const mine = out.filter((p) => p.fresh); if (!out.some((p) => p.kind === 'board')) throw new Error('There are no boards in that. Copy Claude’s whole answer and paste it here.'); res = []; const r = await reads(mine.map((p) => p.src)), broken = r.findIndex((x) => x !== ''); if (mine.length && broken >= 0) throw new Error(`Board ${out.indexOf(mine[broken]) + 1} is broken or was cut off (${r[broken]}). Ask Claude to send the whole answer again.`);
  const all = [...d.list.filter((p) => p.kind === 'help' && !mine.some((q) => q.src.trim() === p.src.trim())), ...out], t = await tryOut(engine, all, new Set(all.map((p, i) => (p.fresh ? i : -1)).filter((i) => i >= 0))); const stop = t && Object.values(t.bad).flat().find((x) => !/^step \d+: |makes no board/.test(x)); if (!t || !t.n || stop) throw new Error(stop ? 'One board doesn’t draw. ' + stop + '. Send that sentence to Claude and paste the new answer.' : 'That deck doesn’t start. Ask Claude to check it and send it again.');
  return { js: all.map((p) => p.src).join('\n'), first: Math.max(0, out.filter((p) => p.kind === 'board').findIndex((p) => p.fresh)), said: '', changed: mine.length, lost: [] };
}
