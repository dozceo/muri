// Whiteboard decks played on the room's whiteboard, using the whiteboard-deck engine.
// Kinds: the live "This week" deck (drawn from your blocks and inbox), built deck files,
// decks you import (.html built by the whiteboard-deck skill) and decks written by AI from your description.
import { ask } from './brain.js';
import { KIT_API, STYLE, EXAMPLE_BOARD } from './kit-api.js';
import { MODES, MODE_INFO, blocksFor, counts, itemsFor, lsGet, lsSet, cfg, SOURCES } from './data.js';

let template = null;
async function engine() { if (!template) template = await (await fetch('decks/template.html')).text(); return template; }
export async function deckFromContent(js) { return withBridge((await engine()).replace('/*__BENCH_CONTENT__*/', js.replace(/<\/script/gi, '<\\/script'))); }
// Lets two-finger swipes made over the board reach the room (to walk to the next wall or zoom out).
const BRIDGE = '<script>addEventListener("wheel",function(e){if(e.ctrlKey)e.preventDefault();parent.postMessage({room:"wheel",dx:e.deltaX,dy:e.deltaY,pinch:e.ctrlKey,mode:e.deltaMode},"*")},{passive:false});<\/script>';
export function withBridge(html) { const i = html.toLowerCase().lastIndexOf('</body>'); return i < 0 ? html + BRIDGE : html.slice(0, i) + BRIDGE + html.slice(i); }

const S = (s, n) => JSON.stringify(String(s || '').length > n ? String(s).slice(0, n - 1) + '…' : String(s || ''));

// The live board: built fresh from the current blocks and inbox every time it opens.
export function liveContent(mode) {
  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  const cols = MODES.map((m, i) => ({ m, x: 90 + i * 375, b: blocksFor(m) }));
  const all = counts(); const mine = itemsFor(mode);
  const top = (k) => mine.filter((i) => i.kind === k).slice(0, 4);
  const ci = MODES.indexOf(mode);
  let js = `const REG={};chapter(1,'This week','${MODE_INFO[mode].color}');\n`;
  js += `board({title:'THIS WEEK',short:'This week',steps:[
 {say:'This week, drawn from your bench. Today is <b>${today}</b>.',draw:K=>{K.text(1500,104,${S(today, 30)},{size:24,c:'m',a:'end'});}},
 {say:'Four modes, three blocks each. <b>Black</b> is the work, <b>red</b> is what needs you.',draw:K=>{${cols.map((c) => `K.head(${c.x},180,${S(MODE_INFO[c.m].label, 10)},{size:26});` + c.b.map((b, j) => `K.text(${c.x + 4},${262 + j * 120},${S(b.title, 22)},{size:24,c:'${b.state === 'needs_you' ? 'r' : 'k'}'});K.text(${c.x + 4},${296 + j * 120},${S('→ ' + (b.next_action || ''), 30)},{size:17,c:'m'});`).join('')).join('')}}},
 {say:'You are in <b>${MODE_INFO[mode].label}</b> mode now.',draw:K=>{K.ell(${cols[ci].x + 150},440,330,560,{c:'r',sw:3.2,rough:1.4});}},
 {say:'The inbox holds <b>${all.reply} to reply</b>, <b>${all.do} to do</b> and ${all.read} to read.',draw:K=>{K.sticky(1290,600,230,120,${S(all.reply + ' reply\n' + all.do + ' do · ' + all.read + ' read', 40)},{rot:-3,size:26});}}
]});\n`;
  js += `board({title:'INBOX · ${MODE_INFO[mode].label}',short:'Inbox',steps:[
 {say:'Your inbox for this mode, sorted into three piles.',draw:K=>{K.head(90,190,'REPLY',{size:26});K.head(600,190,'DO',{size:26});K.head(1110,190,'READ',{size:26});K.line(560,170,560,700,{c:'m'});K.line(1070,170,1070,700,{c:'m'});}},
 ${['reply', 'do', 'read'].map((k, ci2) => `{say:${S(k === 'reply' ? 'People waiting on you.' : k === 'do' ? 'Things to act on.' : 'Just to know.', 60)},draw:K=>{${top(k).map((it, j) => `K.text(${100 + ci2 * 510},${282 + j * 100},${S(it.title, 28)},{size:22,c:'${it.priority >= 3 ? 'r' : 'k'}'});K.label(${210 + ci2 * 510},${316 + j * 100},${S((SOURCES[it.source] || SOURCES.other).label + ' · ' + (it.sender || ''), 34)},{size:16});`).join('') || `K.text(${110 + ci2 * 510},300,'nothing here',{size:22,c:'g'});K.check(${150 + ci2 * 510},360,18);`}}}`).join(',\n ')}
]});\n`;
  const bl = blocksFor(mode);
  js += `board({title:'NEXT ACTIONS',short:'Next actions',steps:[
 ${bl.map((b, j) => `{say:${S('<b>' + b.title + '</b>: ' + (b.next_action || ''), 140)},draw:K=>{K.rect(110,${220 + j * 150},44,44,{sw:2.4});${b.state === 'done' ? `K.check(132,${242 + j * 150},16);` : ''}K.text(190,${254 + j * 150},${S(b.next_action, 46)},{size:32});K.label(380,${292 + j * 150},${S(b.org + ' · ' + b.title, 40)},{size:18});${b.state === 'needs_you' ? `K.star(1300,${246 + j * 150},26,{c:'r'});` : ''}}}`).join(',\n ')}
]});\n`;
  return js;
}

export const BUILT = [{ id: 'live', title: 'This week', kind: 'live' }];
export function savedDecks() { return lsGet('decks', []); }
export function saveDeck(d) { const all = savedDecks().filter((x) => x.id !== d.id); all.unshift(d); while (all.length && !lsSet('decks', all)) all.pop(); return all.some((x) => x.id === d.id); }
export function removeDeck(id) { lsSet('decks', savedDecks().filter((x) => x.id !== id)); }

// Writes a new deck's content.js with the user's own AI key (Gemini or OpenRouter).
export async function generate(description) {
  const c = cfg();
  const sys = `You write content.js files for a whiteboard-deck engine. Reply with JavaScript only, no markdown fences.\n\n# API\n${KIT_API}\n\n# House style\n${STYLE}\n\n# Example board\n${EXAMPLE_BOARD}\nStart with: const REG={};\nUse chapter(...) and board(...). 3 to 8 boards, 3 to 6 steps each, few words on the board, captions carry the explanation. Never invent statistics, results or real people.`;
  let text = '';
  if (!c.aiKey) text = await ask(description, { system: sys, tier: 'complex' });
  else if (c.aiProvider === 'openrouter') {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + c.aiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: c.aiModel || 'google/gemini-2.5-pro', messages: [{ role: 'system', content: sys }, { role: 'user', content: description }] }) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || 'OpenRouter error'); text = j.choices?.[0]?.message?.content || '';
  } else {
    const model = c.aiModel || 'gemini-2.5-pro';
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(c.aiKey)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: 'user', parts: [{ text: description }] }] }) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || 'Gemini error'); text = j.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
  }
  text = text.replace(/^```(?:js|javascript)?\s*/i, '').replace(/```\s*$/, '').trim();
  if (!/board\s*\(/.test(text)) throw new Error('The AI reply had no boards in it. Try describing the boards more concretely.');
  return text;
}
