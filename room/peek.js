// Press and hold a file: its page comes up to you. Let go and it drops back. Works in the Desktop drawer, on a project's mat and in search.
import { APP } from './data.js';
const $ = (s) => document.querySelector(s); const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const size = (n) => (n > 1e9 ? (n / 1e9).toFixed(1) + ' GB' : n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB'); const day = (t) => { const d = new Date(t), q = new Date(); return d.toDateString() === q.toDateString() ? 'today ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: d.getFullYear() === q.getFullYear() ? undefined : 'numeric' }); };
let on = null, wait = 0, from = null, eat = false, down = null;
export const canPeek = !!APP?.peek; export const isPeeking = () => !!on;

function body(r) {
  if (r.kind === 'image') return `<img src="${r.url}" alt="">`; if (r.kind === 'text') return `<pre class="${r.code ? 'code' : ''}">${esc(r.text) || '(empty)'}</pre>`; if (r.kind === 'table') return `<table>${r.rows.map((q, i) => `<tr>${q.map((c) => (i ? `<td>${esc(c)}</td>` : `<th>${esc(c)}</th>`)).join('')}</tr>`).join('')}</table>`;
  if (r.kind === 'list') return `<ul>${r.rows.map((q) => `<li class="${q.d ? 'd' : ''}">${esc(q.n)}</li>`).join('') || '<li>Empty</li>'}</ul>`; return `<div class="no">${r.icon ? `<img src="${r.icon}" alt="">` : ''}<p>There’s no picture of this kind of file. Open it to see it.</p></div>`;
}
export async function peek(path, rect) {
  if (!canPeek || on === path) return; on = path; from = rect; const el = $('#peek'); const r = await APP.peek(path).catch(() => null); if (on !== path) return; if (!r?.ok) { on = null; return; }
  el.className = 'k-' + r.kind + (r.page ? ' page' : ''); el.innerHTML = `<div class="pg"><header><b>${esc(r.name)}</b><span>${esc([r.ext, r.dims, r.count !== undefined ? r.count + ' items' : size(r.size), day(r.t)].filter(Boolean).join(', '))}</span></header><div class="in">${body(r)}</div></div>`; const pic = el.querySelector('.in > img'); if (pic && !pic.complete) await new Promise((ok) => { pic.onload = pic.onerror = ok; setTimeout(ok, 1200); }); if (on !== path) return;
  el.classList.add('on'); const pg = el.firstChild; if (!matchMedia('(prefers-reduced-motion: reduce)').matches) pg.animate([{ transform: spot(pg), opacity: 0.2 }, { opacity: 1, offset: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,.9,.25,1.06)' });
}
function spot(pg) { const b = pg.getBoundingClientRect(), f = from || { x: innerWidth / 2 - 40, y: innerHeight - 80, w: 80, h: 100 }; return `translate(${f.x + f.w / 2 - b.x - b.width / 2}px, ${f.y + f.h / 2 - b.y - b.height / 2}px) scale(${Math.max(0.08, f.w / b.width)}) rotateX(48deg)`; }
export function unpeek() { clearTimeout(wait); if (!on) return; on = null; const el = $('#peek'), pg = el.firstChild; if (!el.classList.contains('on')) return; const end = () => { if (!on) { el.className = ''; el.innerHTML = ''; } }; if (!pg || matchMedia('(prefers-reduced-motion: reduce)').matches) return end(); const a = pg.animate([{ transform: 'none', opacity: 1 }, { transform: spot(pg), opacity: 0 }], { duration: 230, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' }); a.onfinish = end; setTimeout(end, 400); }
// start: a finger or the mouse goes down on something with a file behind it
export function hold(e, path, rect) { if (!canPeek || !path || e.button) return; down = { x: e.clientX, y: e.clientY }; eat = false; clearTimeout(wait); wait = setTimeout(() => { eat = true; peek(path, rect); }, 240); }
export const ate = () => { const v = eat; eat = false; return v; }; // true when the click that follows was really a hold
export function initPeek() {
  if (!canPeek) return; addEventListener('pointermove', (e) => { if (down && !on && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7) { clearTimeout(wait); down = null; } }, true); const up = () => { down = null; clearTimeout(wait); if (on && !on.pinned) unpeek(); }; addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true); addEventListener('blur', up);
  addEventListener('wheel', (e) => { if (on) { $('#peek .in')?.scrollBy(0, e.deltaY); e.preventDefault(); e.stopPropagation(); } }, { capture: true, passive: false });
  addEventListener('pointerdown', (e) => { const d = e.target.closest?.('#desk .di[data-p], #sheet .fi[data-p], #pal-list li[data-path]'); if (!d) return; const p = d.dataset.p || d.dataset.path; if (!p || p.startsWith('shell:') || e.target.matches('input')) return; const b = d.getBoundingClientRect(); hold(e, p, { x: b.x, y: b.y, w: b.width, h: b.height }); }, true);
  addEventListener('click', (e) => { if (eat && e.target.closest?.('#desk, #sheet, #pal-list')) { eat = false; e.preventDefault(); e.stopPropagation(); } }, true);
  addEventListener('keydown', (e) => { if (e.key !== ' ' || e.repeat || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const d = $('#desk.on .di.on[data-p]'); if (on) { e.preventDefault(); e.stopPropagation(); return unpeek(); } if (!d || d.dataset.p.startsWith('shell:')) return; e.preventDefault(); e.stopPropagation(); const b = d.getBoundingClientRect(); peek(d.dataset.p, { x: b.x, y: b.y, w: b.width, h: b.height }); }, true); // Space: look, and Space again to put it down
}
