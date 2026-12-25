// Whiteboard decks played on the room's whiteboard, using the whiteboard-deck engine.
// Kinds: the live "This week" deck (drawn from your blocks and inbox), built deck files,
// decks you import (.html built by the whiteboard-deck skill) and decks written by AI from your description.
import { ask } from './brain.js';
import { KIT_API, STYLE, EXAMPLE_BOARD } from './kit-api.js';
import { scriptOf } from './remake.js';
import * as P from './places.js';
import * as DAY from './day.js';
import { STAGES } from './matkinds.js';
import { MODES, MODE_INFO, blocksFor, counts, itemsFor, lsGet, lsSet, cfg, SOURCES } from './data.js';

let template = null;
export async function engine() { if (!template) template = await (await fetch('decks/template.html')).text(); return template; }
export async function deckFromContent(js) { return withBridge((await engine()).replace('/*__BENCH_CONTENT__*/', js.replace(/<\/script/gi, '<\\/script'))); }
// Talks to the room: two-finger swipes walk to the next wall, and a picture of the slide goes on the board, so it stays there when you step back.
const BRIDGE = '<script>' + "(function(){\n  var up=function(m){parent.postMessage(m,\"*\")};\n  addEventListener(\"wheel\",function(e){if(e.ctrlKey)e.preventDefault();up({room:\"wheel\",dx:e.deltaX,dy:e.deltaY,pinch:e.ctrlKey,mode:e.deltaMode})},{passive:false});\n  var pos=function(){try{return [si,step]}catch(e){return null}},t1=0,t2=0,css=null,busy=false,last=\"\";\n  var fonts=function(){if(css===null)css=[].map.call(document.querySelectorAll(\"style\"),function(s){return (s.textContent.match(/@font-face\\s*\\{[^}]*\\}/g)||[]).join(\"\")}).join(\"\");return css};\n  var pic=function(u){return new Promise(function(ok){var i=new Image();i.onload=function(){(i.decode?i.decode():Promise.resolve()).then(function(){ok(i)},function(){ok(i)})};i.onerror=function(){ok(null)};i.src=u})};\n  async function snap(){ // a picture of the board as it stands now: ink first, then the figures, in the order they lie\n    if(busy)return;busy=true;try{\n      var stage=document.getElementById(\"stage\"),b=(document.getElementById(\"board\")||stage||document.body).getBoundingClientRect();if(!stage||b.width<80)return;\n      var W=1300,H=750,s=Math.min(W/b.width,H/b.height),ox=(W-b.width*s)/2,oy=(H-b.height*s)/2,c=document.createElement(\"canvas\");c.width=W;c.height=H;var x=c.getContext(\"2d\");x.fillStyle=\"#fbfbf8\";x.fillRect(0,0,W,H);\n      var defs=document.getElementById(\"inkdefs\"),kids=[].slice.call(stage.childNodes);if(stage.tagName.toLowerCase()===\"svg\")kids=[stage];\n      for(var n=0;n<kids.length;n++){var k=kids[n];if(!k.getBoundingClientRect||getComputedStyle(k).display===\"none\")continue;var r=k.getBoundingClientRect(),X=ox+(r.left-b.left)*s,Y=oy+(r.top-b.top)*s;if(!r.width)continue;\n        if(k.tagName.toLowerCase()===\"canvas\"){x.globalAlpha=+(k.style.opacity||1);x.drawImage(k,X,Y,r.width*s,r.height*s);x.globalAlpha=1;continue}\n        var q=k.cloneNode(true);q.setAttribute(\"xmlns\",\"http://www.w3.org/2000/svg\");q.setAttribute(\"width\",Math.round(r.width*s));q.setAttribute(\"height\",Math.round(r.height*s));q.removeAttribute(\"style\");if(defs&&q.innerHTML.indexOf(\"url(#ip\")>=0)q.insertBefore(defs.cloneNode(true),q.firstChild);\n        [].forEach.call(q.querySelectorAll(\".st>:first-child\"),function(p){p.style.visibility=\"\"});\n        if(q.querySelector(\"text\")){var st=document.createElementNS(\"http://www.w3.org/2000/svg\",\"style\");st.textContent=fonts()+'.hand,.f-note{font-family:\"Hand Note\"}.f-marker{font-family:\"Marker\"}.f-poster,.disp{font-family:\"Hand Poster\"}.type,.f-type{font-family:Inter,sans-serif}';q.insertBefore(st,q.firstChild)}\n        var im=await pic(\"data:image/svg+xml;charset=utf-8,\"+encodeURIComponent(new XMLSerializer().serializeToString(q)));if(im)x.drawImage(im,X,Y,r.width*s,r.height*s)}\n      var u=c.toDataURL(\"image/webp\",.86);if(u!==last){last=u;up({room:\"snap\",url:u,pos:pos()})}\n    }catch(e){}finally{busy=false}}\n  var soon=function(){clearTimeout(t1);clearTimeout(t2);t1=setTimeout(snap,900);t2=setTimeout(snap,3200)};\n  addEventListener(\"message\",function(e){var d=e.data;if(e.source!==parent||!d||d.room!==\"go\"||!d.pos)return;try{go(d.pos[0],d.pos[1],false)}catch(x){}soon()});\n  var wait=setInterval(function(){var s=document.getElementById(\"stage\");if(!s||!s.childNodes.length)return;clearInterval(wait);new MutationObserver(soon).observe(s,{childList:true});new MutationObserver(soon).observe(document.getElementById(\"dots\")||s,{childList:true});up({room:\"ready\",n:(function(){try{return SLIDES.length}catch(e){return 0}})()});soon()},200);\n})();" + '<\/script>';
// Keys that belong to the room come out of the slide, keys pressed beside it go in; its full screen fills the window; a figure is never drawn at no size, which would stop the slide.
const HANDS = '<script>' + `(function(){var up=function(m){parent.postMessage(m,"*")},P=CanvasRenderingContext2D.prototype,di=P.drawImage;P.drawImage=function(i){if(i&&i.getContext&&(!i.width||!i.height))return;return di.apply(this,arguments)};
  var b=document.getElementById("bFs");Element.prototype.requestFullscreen=function(){up({room:"full"});return Promise.resolve()};if(b)b.style.display="";try{history.replaceState(null,"","#1.1")}catch(e){}
  addEventListener("keydown",function(e){var m=document.querySelector("#map.open");if(e.isTrusted&&((e.key==="Escape"&&!m)||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k")||e.key==="/")){e.preventDefault();e.stopImmediatePropagation();up({room:"key",key:e.key.toLowerCase()})}},true);
  addEventListener("message",function(e){var d=e.data;if(e.source===parent&&d&&d.room==="key")document.dispatchEvent(new KeyboardEvent("keydown",{key:d.key,shiftKey:!!d.shift,bubbles:true}))});
})();` + '<\/script>';
export function withBridge(html) { const i = html.toLowerCase().lastIndexOf('</body>'); return i < 0 ? html + BRIDGE + HANDS : html.slice(0, i) + BRIDGE + HANDS + html.slice(i); }

const S = (s, n) => JSON.stringify(String(s || '').length > n ? String(s).slice(0, n - 1) + '…' : String(s || ''));

// The live deck: drawn fresh from today's list, your four boxes, your research and the inbox every time it opens.
export function liveContent(mode) {
  const now = new Date(), day = now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }), J = JSON.stringify, H = (t) => String(t || '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  const td = DAY.today().items, all = counts(), mine = itemsFor(), rs = P.works().filter((r) => r.mat?.kind === 'research'), co = P.works().find((r) => r.mat?.kind === 'company'), monday = (now.getDay() + 6) % 7;
  let js = `const REG={};chapter(1,'Today','#D23441');\n`;
  js += `board({title:'TODAY',short:'Today',steps:[
 {say:${J(`It is <b>${H(day)}</b>. ${td.length ? (td.every((t) => t.done) ? 'All done for today.' : `Next: <b>${H((td.find((t) => !t.done) || {}).t)}</b>.`) : 'Nothing is on your stand yet. Tap it on the bench and write up to three.'}`)},draw:K=>{K.fig('calendar',70,190,400,480,{title:${J(now.toLocaleDateString(undefined, { month: 'short' }).toUpperCase())},on:${monday},past:${monday},ry:.4});${td.map((t, i) => `K.rect(560,${200 + i * 170},66,66,{sw:4});${t.done ? `K.check(594,${232 + i * 170},32);` : ''}K.text(664,${252 + i * 170},${S(t.t, 48)},{size:${String(t.t).length > 32 ? 36 : 48},c:'${t.done ? 'm' : td.findIndex((q) => !q.done) === i ? 'r' : 'k'}'});${t.from && P.room(t.from) ? `K.text(666,${302 + i * 170},${S(P.room(t.from).name, 40)},{size:32,c:'b'});` : ''}`).join('')}}}
]});\n`;
  js += `board({title:'WHAT I AM DOING',short:'Four boxes',steps:[
 {say:'My four boxes. Anything in <b>red</b> needs me.',draw:K=>{${MODES.map((m, i) => { const b = blocksFor(m).filter((x) => x.title !== 'Empty slot' && x.state !== 'done').slice(0, 3), x0 = 80 + (i % 2) * 750, y0 = 170 + Math.floor(i / 2) * 290, c = ['g', 'b', 'r', 'o'][i]; return `K.slab(${x0},${y0},690,256,{fill:'w',c:'${c}'});K.word(${x0 + 28},${y0 + 66},${S(MODE_INFO[m].label, 10)},{size:58,c:'${c}'});${b.map((x, k) => `K.text(${x0 + 32},${y0 + 122 + k * 48},${S(x.title, 34)},{size:36,c:'${x.state === 'needs_you' ? 'r' : 'k'}'});`).join('')}${b.length ? '' : `K.text(${x0 + 32},${y0 + 130},'nothing here yet',{size:34,c:'m'});`}`; }).join('')}}}
]});\n`;
  if (co) { const ps = (co.mat.parts || []).map((id) => P.room(id)).filter(Boolean).slice(0, 8); if (ps.length) js += `chapter(2,${S(co.name, 24)},'#128048');\nboard({title:${S(co.name.toUpperCase(), 24)},short:${S(co.name, 24)},steps:[
 {say:${J(`Everything in <b>${H(co.name)}</b> and what each part needs next.`)},draw:K=>{K.ball(800,450,92,{c:'r'});K.say(800,450,${S(co.name, 14)},{size:44,w:150,c:'w'});${ps.map((p, i) => { const a = -Math.PI / 2 + (i / ps.length) * Math.PI * 2, x = Math.round(800 + Math.cos(a) * 560), y = Math.round(450 + Math.sin(a) * 235); return `K.line(${Math.round(800 + Math.cos(a) * 110)},${Math.round(450 + Math.sin(a) * 100)},${Math.round(800 + Math.cos(a) * 390)},${Math.round(450 + Math.sin(a) * 172)},{c:'m'});K.text(${x},${y},${S(p.name, 18)},{size:38,a:'middle',c:'${p.state === 'needs_you' ? 'r' : 'k'}'});K.text(${x},${y + 34},${S(p.next, 26)},{size:25,a:'middle',c:'b'});`; }).join('')}}}
]});\n`; }
  rs.forEach((r, n) => { const at = Math.max(0, Math.min(4, r.mat.stage || 0)), q = (r.mat.questions || []).slice(0, 3), rd = (r.mat.reading || []).slice(0, 2); js += `chapter(${n + 3},${S(r.name, 24)},'#1D4CC4');\nboard({title:${S((r.mat.topic || r.name).toUpperCase(), 28)},short:${S(r.name, 24)},steps:[
 {say:${J(`You are at <b>${STAGES[at].toLowerCase()}</b>. ${at < 2 ? 'Nothing has to be proved yet.' : ''}`)},draw:K=>{const {group:G3,place:P3}=F3;K.fig(()=>G3(FIG.stairs({n:5,labels:${J(STAGES)}}),P3(FIG.person({pose:'${at < 2 ? 'think' : 'point'}',shirt:'b',noShadow:1}),[${((at - 2) * 0.62).toFixed(2)},${(0.26 * (at + 1)).toFixed(2)},.26],.4,.6)),60,170,900,560,{ry:-.34,rx:.2,gap:11});}}${q.length ? `,
 {say:'What you are asking right now.',draw:K=>{${q.map((t, i) => `K.sticky(${1010 + (i % 2) * 290},${160 + Math.floor(i / 2) * 210},260,180,${S(t, 44)},{rot:${i % 2 ? 3 : -3},size:30,bg:'${['#FFE77A', '#BDE7FF', '#FFD1D6'][i]}'});`).join('')}}}` : ''}${rd.length ? `,
 {say:'What you are reading.',draw:K=>{K.fig('books',1010,540,200,190,{ry:.4});${rd.map((t, i) => `K.text(1230,${620 + i * 52},${S(t.t, 22)},{size:32,c:'b'});`).join('')}}}` : ''}
]});\n`; });
  js += `chapter(0,'Inbox','#E07A10');\nboard({title:'WAITING FOR ME',short:'Inbox',steps:[
 {say:${J(`<b>${all.reply} to reply</b>, <b>${all.do} to do</b> and ${all.read} to read.`)},draw:K=>{K.fig('mail',60,240,400,400,{ry:.4});${['reply', 'do', 'read'].map((k, i) => `K.word(620,${270 + i * 170},'${all[k]}',{size:96,c:'${['r', 'b', 'k'][i]}',a:'middle'});K.text(720,${262 + i * 170},'${{ reply: 'to reply', do: 'to do', read: 'to read' }[k]}',{size:46});`).join('')}}},
 {say:'The ones that matter most.',draw:K=>{${mine.filter((x) => x.kind !== 'read').sort((a, b) => b.priority - a.priority).slice(0, 3).map((x, i) => `K.text(960,${240 + i * 170},${S(x.title, 26)},{size:36,c:'${x.priority >= 3 ? 'r' : 'k'}'});K.text(960,${280 + i * 170},${S(x.sender || '', 30)},{size:27,c:'b'});`).join('') || "K.text(960,260,'nothing is waiting',{size:40,c:'g'});K.check(1010,330,30);"}}}
]});\n`;
  return js;
}

export const BUILT = [{ id: 'live', title: 'Today', kind: 'live' }];
// Decks that belong together, such as a training: { deck id: name of the set }
export const setOf = (id) => lsGet('deckSets', {})[id] || '';
export function putInSet(id, name) { const m = { ...lsGet('deckSets', {}) }; if (name) m[id] = String(name).trim().slice(0, 30); else delete m[id]; lsSet('deckSets', m); }
export function grouped(all) { const sets = new Map([['', []]]); all.forEach((d) => { const s = setOf(d.id); if (!sets.has(s)) sets.set(s, []); sets.get(s).push(d); }); return [...sets].filter(([, l]) => l.length); }
export async function deckFile(d) { // the whole deck as one page that opens anywhere, without the room around it
  if (d.kind === 'file') return (await fetch(d.src)).text(); if (d.kind === 'import') return d.html; return (await engine()).replace('/*__BENCH_CONTENT__*/', (d.kind === 'ai' ? d.js : liveContent('build')).replace(/<\/script/gi, '<\\/script'));
}
export function savedDecks() { return lsGet('decks', []); }
export function saveDeck(d) { const all = savedDecks().filter((x) => x.id !== d.id); all.unshift(d); return !!lsSet('decks', all); } // when there is no room for it, nothing you had is thrown away
// Versions of one deck: the first is the deck itself, the others point back to it
export const rootOf = (d) => d.of || d.id, allDecks = () => [...BUILT, ...savedDecks()], deckById = (id) => allDecks().find((d) => d.id === id);
export const versions = (root) => allDecks().filter((d) => rootOf(d) === root).sort((a, b) => (a.v || 1) - (b.v || 1));
export const nameOf = (d) => d.title + (d.v > 1 ? ' v' + d.v : '');
export function families() { const seen = new Set(), out = []; for (const d of allDecks()) { const r = rootOf(d); if (seen.has(r)) continue; seen.add(r); const l = versions(r); out.push(l.find((x) => x.id === lsGet('deckLast', {})[r]) || l[l.length - 1]); } return out; }
export const usedVersion = (d) => lsSet('deckLast', { ...lsGet('deckLast', {}), [rootOf(d)]: d.id });
export async function deckScript(d) { return d.kind === 'ai' ? d.js : d.kind === 'live' ? liveContent('build') : scriptOf(d.kind === 'file' ? await (await fetch(d.src)).text() : d.html); }
export function removeDeck(id) { lsSet('decks', savedDecks().filter((x) => x.id !== id)); }

// Writes a new deck's content.js with the user's own AI key (Claude, Gemini or OpenRouter).
export async function generate(description) {
  const c = cfg();
  const sys = `You write content.js files for a whiteboard-deck engine. Reply with JavaScript only, no markdown fences.\n\n# API\n${KIT_API}\n\n# House style\n${STYLE}\n\n# Example board\n${EXAMPLE_BOARD}\nStart with: const REG={};\nUse chapter(...) and board(...). 3 to 8 boards, 3 to 6 steps each, few words on the board, captions carry the explanation. Never invent statistics, results or real people.`;
  let text = '';
  if (!c.aiKey || c.aiProvider === 'claude') text = await ask(description, { system: sys, tier: 'complex' });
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
