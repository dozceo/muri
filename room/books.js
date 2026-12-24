// What's in your library: the PDF and EPUB files in a folder you chose (the app), or books you added (a browser),
// with where you stopped, the lines you kept, and a cover for each.
import { lsGet, lsSet, APP } from './data.js';

/* ---------- a small store for whole books and covers ---------- */
let dbp = null; const db = () => (dbp = dbp || new Promise((ok, no) => { const r = indexedDB.open('muri-books', 1); r.onupgradeneeded = () => { r.result.createObjectStore('files'); r.result.createObjectStore('covers'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
async function box(store, mode, f) { try { const d = await db(); return await new Promise((ok, no) => { const q = f(d.transaction(store, mode).objectStore(store)); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); } catch (e) { return null; } }
const hash = (s) => { let h = 5381; for (const c of s) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return 'k' + h.toString(36); };

/* ---------- names: most files carry their title and writer in the file name ---------- */
export function nameOf(file) {
  let s = String(file).split('/').pop().replace(/\.(pdf|epub)$/i, '').replace(/(_|-)?compressed/gi, '').replace(/[_+]+/g, ' ').replace(/\s+/g, ' ').trim(), a = ''; if (!/\s/.test(s)) s = s.replace(/[.-]+/g, ' '); const m = s.match(/^(.*?)\s*\(([^()]{3,90})\)\s*$/); if (m && !/^\d+$/.test(m[2])) { s = m[1]; a = m[2].split(/,\s*(?=[A-Z][a-z]+\s[A-Z])| etc/)[0].replace(/,\s*\d{4}-?.*$/, ''); if (/^[^,\s]+, [^,]+$/.test(a)) a = a.split(', ').reverse().join(' '); }
  const by = s.match(/^(.*\S)\s+-\s+([A-Z][\w.]+(?:\s[A-Z][\w.]*)+)$/); if (!a && by) { s = by[1]; a = by[2]; } const cut = s.split(/\s+[-–:]\s+|:\s+|(?<=\w{3})\s+(?=(?:How to|Building a|The (?:Tactical|Step|Early)|A (?:Handbook|Field Guide|Personal))\b)/)[0]; const t = (cut.length > 3 ? cut : s).trim(); return { t: t[0] ? t[0].toUpperCase() + t.slice(1) : 'A book', a: a.trim() };
}

/* ---------- the list ---------- */
const lib = () => lsGet('lib', {}); export const kept = (id) => lib().items?.[id] || {};
export function keep(id, patch) { const l = lib(); lsSet('lib', { ...l, items: { ...l.items, [id]: { ...(l.items?.[id] || {}), ...patch } } }); }
export const setting = (k, v) => { if (v === undefined) return lib()[k]; lsSet('lib', { ...lib(), [k]: v }); return v; };
let files = null; export let folder = '';
export async function load() { // fresh from the folder each time the library opens
  if (APP?.books) { const r = await APP.books().catch(() => null); folder = r?.dir || ''; files = r?.books || []; } const mine = (await box('files', 'readonly', (s) => s.getAllKeys())) || []; files = [...(files || []).filter((f) => !f.own), ...mine.map((k) => ({ p: String(k), own: 1 }))]; return all();
}
export function all() { // named by hand first (setup), then the rest of the folder
  const said = new Map((lsGet('libNames', []) || []).map((x) => [x.p, x])), have = files || [], out = [], had = new Set(); const push = (f, s) => { const id = hash(f?.p || s.p); if (had.has(id) || s?.hide) return had.add(id); had.add(id); const n = s?.t ? s : nameOf(f.p), k = kept(id); out.push({ id, p: f?.p || s.p, own: f?.own, here: !!f, size: f?.size || 0, m: f?.m || 0, t: k.t || n.t, a: k.a ?? n.a ?? '', cat: s?.cat || (f && !f.own && f.p.includes('/') ? f.p.split('/')[0] : 'Added'), c: s?.c, epub: /\.epub$/i.test(f?.p || s.p), ...{ page: k.page || 0, pages: k.pages || 0, marks: k.marks || [], at: k.at || 0 } }); };
  for (const f of have) push(f, said.get(f.p)); for (const [p, s] of said) if (!have.some((f) => f.p === p)) push(null, s); return out.sort((a, b) => b.at - a.at || a.cat.localeCompare(b.cat) || a.t.localeCompare(b.t));
}
export async function addFile(file) { if (!/\.(pdf|epub)$/i.test(file.name)) throw new Error('Books are PDF or EPUB files.'); if (file.size > 300e6) throw new Error('That one is over 300 MB.'); const ok = await box('files', 'readwrite', (s) => s.put(file, file.name)); if (ok === null) throw new Error('There was no room to keep it here.'); await load(); return hash(file.name); }
export async function removeFile(b) { await box('files', 'readwrite', (s) => s.delete(b.p)); return load(); }
export async function source(b) { // what the reader opens
  if (b.own) return { data: new Uint8Array(await (await box('files', 'readonly', (s) => s.get(b.p))).arrayBuffer()) }; if (APP?.books && b.here) return { url: new URL('book/' + b.p.split('/').map(encodeURIComponent).join('/'), location.href).href }; throw new Error('This book is on your laptop. Open it in the Muri app there.');
}

/* ---------- covers: the first page of the file, made once ---------- */
let pdfjs = null; export async function pdf() { if (!pdfjs) { pdfjs = await import(new URL('lib/pdfjs/pdf.min.mjs', document.baseURI).href); pdfjs.GlobalWorkerOptions.workerSrc = new URL('lib/pdfjs/pdf.worker.min.mjs', document.baseURI).href; } return pdfjs; }
export async function openPdf(b) { // a big book is read in pieces, only the ones a page needs
  const s = await source(b), P = await pdf(); let from = s; if (s.url && b.size) { const head = new Uint8Array(await (await fetch(s.url, { headers: { Range: 'bytes=0-65535' } })).arrayBuffer()), t = new P.PDFDataRangeTransport(b.size, head); t.requestDataRange = (a, z) => { fetch(s.url, { headers: { Range: `bytes=${a}-${z - 1}` } }).then((r) => { if (!r.ok) throw new Error('gone'); return r.arrayBuffer(); }).then((d) => t.onDataRange(a, new Uint8Array(d))).catch(() => t.abort?.()); }; from = { range: t }; } return P.getDocument({ ...from, isEvalSupported: false, enableXfa: false, disableAutoFetch: true, rangeChunkSize: 262144, useSystemFonts: true }).promise;
}
const chain = { p: Promise.resolve(), want: '' }; const key = (b) => b.id + ':' + b.m;
export function cover(b) { chain.want = b.id; const job = chain.p.then(async () => { const had = await box('covers', 'readonly', (s) => s.get(key(b))); if (had) return had === '-' ? null : had; if (!b.own && !(APP?.books && b.here)) return null; let url = null; try { url = b.epub ? await (await import('./epub.js')).coverOf(await source(b)) : await firstPage(b); } catch (e) { url = null; } await box('covers', 'readwrite', (s) => s.put(url || '-', key(b))); return url; }); chain.p = job.catch(() => null); return job.catch(() => null); }
async function firstPage(b) { const d = await openPdf(b); try { const p = await d.getPage(1), v0 = p.getViewport({ scale: 1 }), v = p.getViewport({ scale: 460 / v0.width }), c = document.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.round(Math.min(v.height, v.width * 1.7)); await p.render({ canvas: c, viewport: v, background: '#fff' }).promise; keep(b.id, { pages: d.numPages }); return c.toDataURL('image/jpeg', 0.82); } finally { d.loadingTask?.destroy?.(); } }
