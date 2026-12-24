// A film from one idea. This part asks the questions, writes the storyboard and keeps everything; filmset.js builds it in 3D.
// With an AI (Claude on claude.ai, or your own key) the questions and the storyboard are written for your idea.
// Without one, a plain set of questions and a good simple order of shots do the job, in your own words.
import * as THREE from 'three';
import * as P from './places.js';
import { lsGet, lsSet } from './data.js';
import { ask, canAsk } from './brain.js';

/* ---------- where it is kept: the films with your settings, pictures and clips on this computer only ---------- */
export const films = () => lsGet('films', []); export const film = (id) => films().find((f) => f.id === id);
export function save(f) { const l = films().filter((x) => x.id !== f.id); lsSet('films', [{ ...f, at: Date.now() }, ...l].slice(0, 30)); return f; }
export function drop(id) { const f = film(id); lsSet('films', films().filter((x) => x.id !== id)); if (f) used(f).forEach((m) => { if (!films().some((x) => used(x).includes(m))) media('readwrite', (s) => s.delete(m)); }); }
export const used = (f) => [...(f.shots || []).flatMap((s) => s.pic || []), ...(f.extra || []), f.voice].filter(Boolean);
export const fresh = () => ({ id: 'm' + Date.now().toString(36), t: '', idea: '', a: {}, more: [], len: 30, shape: 'wide', feel: 'warm', words: true, brand: brands()[0]?.id || '', shots: [], extra: [], step: 'idea' });
let dbp = null; const db = () => (dbp = dbp || new Promise((ok, no) => { const r = indexedDB.open('muri-film', 1); r.onupgradeneeded = () => r.result.createObjectStore('m'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
const media = async (mode, fn) => { try { const d = await db(); return await new Promise((ok, no) => { const q = fn(d.transaction('m', mode).objectStore('m')); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); } catch (e) { return null; } };
export async function keep(file) { if (!/^(image|video|audio)\//.test(file.type)) throw new Error('That file is not a picture, a clip or a sound.'); if (file.size > 400e6) throw new Error('That file is over 400 MB.'); const id = 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); if ((await media('readwrite', (s) => s.put({ name: file.name || 'clip', type: file.type, blob: file }, id))) === null) throw new Error('There’s no room to keep it in this browser.'); return id; }
export const blobOf = (id) => media('readonly', (s) => s.get(id));
const open = new Map(); // id → what the film set needs: { tex, w, h, video, paint }
export async function load(ids) { const m = new Map(); await Promise.all([...new Set(ids)].map(async (id) => { if (!open.has(id)) { const r = await blobOf(id); if (!r || /^audio/.test(r.type)) return; open.set(id, /^video/.test(r.type) ? await clip(r.blob) : await still(r.blob)); } const q = open.get(id); if (q) m.set(id, q); })).catch((e) => console.warn('film', e)); return m; }
async function still(blob, most = 2400) { const b = await createImageBitmap(blob).catch(() => null); let w = b?.width, h = b?.height, src = b; if (!b) { const im = new Image(); im.src = URL.createObjectURL(blob); await im.decode(); src = im; w = im.naturalWidth || 1000; h = im.naturalHeight || 1000; } const k = Math.min(1, most / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(2, Math.round(w * k)); c.height = Math.max(2, Math.round(h * k)); const x = c.getContext('2d'); x.drawImage(src, 0, 0, c.width, c.height); let clear = false; try { const d = x.getImageData(0, 0, c.width, 1).data; clear = d[3] < 200 || d[d.length - 1] < 200; } catch (e) { /* fine */ } return { tex: tex(c), w: c.width, h: c.height, clear, c }; }
async function clip(blob) { const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.loop = true; v.src = URL.createObjectURL(blob); await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('This clip can’t be played here.')); setTimeout(ok, 8000); }); const k = Math.min(1, 1920 / Math.max(v.videoWidth, v.videoHeight, 1)), c = document.createElement('canvas'); c.width = Math.max(2, Math.round(v.videoWidth * k)); c.height = Math.max(2, Math.round(v.videoHeight * k)); const x = c.getContext('2d'), t = tex(c); const paint = () => { x.drawImage(v, 0, 0, c.width, c.height); t.needsUpdate = true; }; paint(); return { tex: t, w: c.width, h: c.height, video: v, paint, c }; }
const tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.keep = 1; return t; };
export async function thumb(id) { const m = (await load([id])).get(id); if (!m) return ''; const c = document.createElement('canvas'), k = 220 / Math.max(m.w, m.h); c.width = Math.max(2, m.w * k); c.height = Math.max(2, m.h * k); c.getContext('2d').drawImage(m.c, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.8); }

/* ---------- names it can be made for: one film, a version each ---------- */
export const brands = () => lsGet('filmBrands', []); export const brand = (id) => brands().find((b) => b.id === id);
export function saveBrand(b) { const l = brands(), i = l.findIndex((x) => x.id === b.id); if (i < 0) l.push(b); else l[i] = b; lsSet('filmBrands', l); return b; } export const dropBrand = (id) => lsSet('filmBrands', brands().filter((b) => b.id !== id));
export async function shrink(file, most = 640) { const m = await still(file, most); return m.c.toDataURL('image/webp', 0.9); }
export const nameOf = (f) => brand(f.brand)?.n || f.a?.name || P.room(f.room)?.name || 'Your name';
const logos = new Map(); export async function dress(f) { const b = brand(f.brand) || { n: f.a?.name || P.room(f.room)?.name || '', c: ['#d8262c', '#ffc531'] }; let logoTex = null; if (b.logo) { if (!logos.has(b.logo)) logos.set(b.logo, await still(await (await fetch(b.logo)).blob(), 1000).catch(() => null)); logoTex = logos.get(b.logo); } return { ...b, logoTex }; }

/* ---------- the questions ---------- */
export const ASK = [
  { k: 'name', q: 'What is it called?', h: 'The name of the shop, the school or the product' },
  { k: 'who', q: 'Who should see it?', h: 'Parents of class 10 students in town' },
  { k: 'pain', q: 'What is hard for them today?', h: 'Every order is on a paper slip' },
  { k: 'what', q: 'What do you give them, in one line?', h: 'One list of every order, on your phone' },
  { k: 'three', q: 'Two to four things it does. One on each line.', h: 'Orders by phone\nBills in one tap\nA list for the kitchen', area: 1 },
  { k: 'proof', q: 'A number or a sentence from a real customer, if you have one', h: '40 shops use it every day' },
  { k: 'act', q: 'What should they do at the end?', h: 'Call 98000 00000' },
];
const about = (f) => { const r = f.room && P.room(f.room); return r ? [r.name, r.what, r.why, r.next && 'Next: ' + r.next].filter(Boolean).join('. ') : ''; };
const told = (f) => [`The idea: ${f.idea}`, about(f) && `The project it is about: ${about(f)}`, ...ASK.filter((q) => f.a[q.k]).map((q) => `${q.q} ${f.a[q.k]}`), ...(f.more || []).filter((q) => q.a).map((q) => `${q.q} ${q.a}`)].filter(Boolean).join('\n');
export async function askMore(f) { // up to three questions only this idea needs
  if (!(await canAsk())) return []; const r = await ask(`${told(f)}\n\nBefore you write the film, what else must you know? Ask at most three short questions that the lines above don't answer and that would change what is shown. Plain words, one thing each. If nothing is missing, give an empty list.\nAnswer with JSON only: {"questions":["..."]}`, { json: true, system: 'You make short films for small companies. You only use what you are told.' }).catch(() => null); return (r?.questions || []).filter((q) => typeof q === 'string').slice(0, 3).map((q) => ({ q: q.slice(0, 160), a: '' }));
}

/* ---------- the storyboard ---------- */
export const KIND = { title: 'Big words', phone: 'A phone', screen: 'A computer screen', photos: 'Pictures', list: 'A list', number: 'A number', chat: 'A chat', swap: 'Before and after', end: 'The end' };
export const short = (t, n = 9) => { const w = String(t || '').trim().replace(/[.।]+$/, '').split(/\s+/).slice(0, n); if (w.length === n) while (w.length > 2 && /^(a|an|the|of|on|in|to|and|or|for|with|your|is|are|that)$/i.test(w[w.length - 1])) w.pop(); return w.join(' ').replace(/[,;:]$/, ''); }, listOf = (t) => String(t || '').split(/\n|;/).map((x) => x.replace(/^\s*[-*•\d.)]+\s*/, '').trim()).filter(Boolean), up = (t) => t.charAt(0).toUpperCase() + t.slice(1), secs = (t, min = 2.6) => Math.max(min, Math.min(7, String(t || '').split(/\s+/).filter(Boolean).length / 2.6 + 0.7));
export function plainBoard(f) { // your own words, in an order that works
  const a = f.a, s = [], three = listOf(a.three).slice(0, 4), num = String(a.proof || '').match(/[₹$€£]?\s?\d[\d,.]*\d?\s?[%+]?/), add = (o) => s.push({ s: secs(o.say, o.k === 'list' ? 3.6 : 2.6), ...o });
  add({ k: 'title', words: short(a.pain || f.idea), say: a.pain ? up(a.pain) + '.' : up(f.idea) }); if (f.len >= 30 && a.who) add({ k: 'title', words: 'For ' + short(a.who.replace(/^for /i, '').replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase()), 8), say: '' }); if (a.pain && a.what) add({ k: 'swap', items: [short(a.pain, 8), '{name}'], say: 'Now there is {name}.' });
  add({ k: 'phone', words: short(a.what || f.idea), say: up(a.what || f.idea) + '.', pic: [], need: 'A screenshot of it, upright' }); if (three.length) add({ k: 'list', words: 'What you get', items: three.map((t) => short(t, 8)), say: three.join('. ') + '.' }); if (f.len >= 30) add({ k: 'photos', words: '', say: '', pic: [], need: 'Real people using it, or the place itself' });
  if (num) add({ k: 'number', n: num[0].replace(/\s/g, ''), words: short(a.proof.replace(num[0], '').trim(), 6), say: up(a.proof) + '.' }); else if (a.proof) add({ k: 'chat', items: [short(a.proof, 12)], say: '' }); if (f.len >= 45) add({ k: 'screen', words: 'See it work', pic: [], need: 'A screenshot from a computer', say: '' }); add({ k: 'end', words: a.what && a.what.length < 48 ? short(a.what, 10) : '', act: a.act || '', say: a.act ? up(a.act) + '.' : '' }); return tidy(s, f);
}
const RULES = `You write storyboards for short 3D films with big clay letters, slabs, phones and pictures. The film is built from your JSON by a program, so keep to these shots:
- title: "words" (at most 7 words) stand up as huge letters
- phone: a phone shows one upright picture; "words" (at most 7) beside it; needs a picture
- screen: a browser window shows one wide picture; "words" beside it; needs a picture
- photos: one to four photos drop in; optional "words"; needs pictures
- list: "items" (2 to 4, at most 6 words each) with ticks; "words" is the heading
- number: "n" counts up (like "₹12,500" or "40%"), "words" says what it is
- chat: "items" (2 to 4 messages, at most 12 words); a message from the company starts with "> "
- swap: "items" is exactly two things of at most 3 words: the old way, then the new way that lands on it and flattens it
- end: always last. The name and logo stand up; "words" is one short line; "act" is what to do now
Every shot has "k" (the kind), "s" (seconds, 2 to 7) and "say" (one spoken sentence, or ""). For a shot with a picture add "need": exactly which picture or clip to give, in plain words.
Rules: The first shot must make the right person stop: say what is hard for them, or ask it. One idea per shot. Never two shots of the same kind in a row, except title. Spoken words fit the time: at most 2.6 words a second. The seconds add up to the length you are asked for. Write {name} where the name of the company, school or product goes, so the film can be made again for another name. Plain, warm, spoken words; no slogans, no exclamation marks, no “not X but Y”. Use only facts you are given: no invented numbers, customers, quotes, prices, places or features. If there is no real number, there is no number shot. Write in the language the answers are written in.`;
export async function writeBoard(f, note = '') {
  if (!(await canAsk())) return { shots: plainBoard(f), by: 'plain' }; const old = note && f.shots?.length ? `\n\nThe storyboard now:\n${JSON.stringify(f.shots.map(({ pic, ...s }) => s))}\n\nChange it like this: ${note}` : '';
  const r = await ask(`${told(f)}\n\nLength: about ${f.len} seconds. Shape: ${{ wide: 'wide, 16 to 9', tall: 'upright, for reels', square: 'square' }[f.shape]}. Feeling: ${f.feel}.${old}\n\nAnswer with JSON only: {"title":"at most 5 words","shots":[{"k":"title","s":3,"words":"","items":[],"n":"","act":"","need":"","say":""}]}`, { json: true, system: RULES, tier: 'complex' }); const l = tidy(Array.isArray(r) ? r : r?.shots, f); if (!l.length) throw new Error('The storyboard came back empty. Try once more.'); return { shots: l, t: typeof r.title === 'string' ? r.title.slice(0, 60) : '', by: 'ai' };
}
export function tidy(list, f) { // only what the film set can build, with your pictures kept where they were
  const had = (f.shots || []).filter((s) => s.pic?.length).map((s) => ({ ...s })), str = (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : ''); const out = (Array.isArray(list) ? list : []).filter((s) => KIND[s?.k]).slice(0, 16).map((s, i) => { const o = { id: s.id || 's' + i + Math.random().toString(36).slice(2, 5), k: s.k, s: Math.max(2, Math.min(9, Number(s.s) || 3)), words: str(s.words, 90), say: str(s.say, 220) }; if (['list', 'chat', 'swap'].includes(o.k)) { o.items = (Array.isArray(s.items) ? s.items : []).map((t) => str(t, 90)).filter(Boolean).slice(0, o.k === 'swap' ? 2 : 4); if (o.items.length < (o.k === 'chat' ? 1 : 2)) { o.k = 'title'; o.words = o.words || o.items[0] || ''; delete o.items; } } if (o.k === 'number') { o.n = str(String(s.n ?? ''), 14); if (!/\d/.test(o.n)) { o.k = 'title'; delete o.n; } } if (o.k === 'end') o.act = str(s.act, 60); if (['phone', 'screen', 'photos'].includes(o.k)) { o.need = str(s.need, 140) || 'A picture for this moment'; o.pic = (s.pic || []).slice(0, 4); if (!o.pic.length) { const j = had.findIndex((h) => h.k === o.k); if (j >= 0) o.pic = had.splice(j, 1)[0].pic; } } if (o.k === 'title' && !o.words) o.words = short(o.say, 7) || '{name}'; return o; });
  const e = out.findIndex((s) => s.k === 'end'); if (e >= 0 && e !== out.length - 1) out.push(...out.splice(e, 1)); if (out.length && e < 0) out.push({ id: 'end' + Date.now().toString(36), k: 'end', s: 4, words: '', act: f.a?.act || '', say: '' }); return out;
}
export const needs = (f) => (f.shots || []).filter((s) => ['phone', 'screen', 'photos'].includes(s.k)); export const total = (f) => (f.shots || []).reduce((n, s) => n + (s.s || 3), 0);
export function without(s) { const o = { ...s, k: 'title', words: s.words || short(s.say, 7) }; delete o.pic; delete o.need; return o.words ? o : null; } // you don't have that picture: the shot becomes words, or goes
export function unsure(f, s) { // numbers in a shot that you never gave
  const mine = told(f).replace(/[,\s]/g, ''), l = [s.words, s.n, s.say, s.act, ...(s.items || [])].join(' ').match(/\d[\d,.]*\d|\d/g) || []; return [...new Set(l.filter((n) => !mine.includes(n.replace(/,/g, ''))))].filter((n) => f.by === 'ai' && !(s.mine || []).includes(n));
}
