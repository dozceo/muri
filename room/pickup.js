// "Where you left off": the first thing you see. The last project with the line you wrote, and what was open on the PC.
import * as P from './places.js';
import * as TH from './thoughts.js';
import { APP, openTarget } from './data.js';
import { ago, startProject } from './sheet.js';

const $ = (s) => document.querySelector(s); const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
let H = {}, pc = null, main = null, pulse = null, open = false; const el = () => $('#pickup');
export const isOpen = () => open;
const same = (a, b) => a && b && a.replace(/[\\/]+$/, '').toLowerCase() === b.replace(/[\\/]+$/, '').toLowerCase();
function choose() { // the project whose folder was open last, else the one you touched last, else one that needs you
  const all = P.rooms().filter((r) => !r.special && r.state !== 'done' && r.floor !== 'archive'); const f = pc?.folders?.find((x) => x.open && all.some((r) => same(r.dir, x.path))); const byDir = f && all.find((r) => same(r.dir, f.path)); const last = all.filter((r) => P.lastTouch(r)).sort((a, b) => P.lastTouch(b) - P.lastTouch(a))[0];
  if (byDir && (!last || f.t > P.lastTouch(last))) return byDir; return last || all.find((r) => r.state === 'needs_you') || all[0] || null;
}
export async function openPickup() { open = true; if (APP?.recent) pc = await APP.recent().catch(() => null); if (!open) return; main = choose(); pulse = null; render(); el().classList.add('on'); if (main?.dir && APP?.pulse) { const id = main.id; const p = await APP.pulse(main.dir).catch(() => null); if (open && main?.id === id && p) { pulse = p; render(); } } }
export function closePickup() { if (!open) return; open = false; el().classList.remove('on'); }
export function refreshPickup() { if (open) { main = (main && P.room(main.id)) || choose(); render(); } }
export const pulseLine = (p) => (!p ? '' : [p.file ? `${p.file.split('/').pop()} changed ${ago(p.fileAt)}` : '', p.branch ? 'on ' + p.branch : ''].filter(Boolean).join(', '));
function render() {
  const r = main, f = r && P.floorOf(r.floor); const left = P.leftOff().length, n = TH.all().length; const folders = (pc?.folders || []).filter((x) => !same(x.path, r?.dir)).slice(0, 3), files = (pc?.files || []).slice(0, 5 - Math.min(2, folders.length));
  el().innerHTML = `<header><b>Where you left off</b><button class="sx" data-a="close" aria-label="Close">×</button></header>
    ${r ? `<section style="--c:${f.color}"><button class="pj" data-a="see"><i></i>${esc(r.name)}</button><p>${esc(r.left || r.next || (pulse ? '' : 'No note yet. Leave one line when you stop.'))}</p>${pulse && pulseLine(pulse) ? `<p class="dim">${esc(pulseLine(pulse))}</p>` : P.lastTouch(r) ? `<p class="dim">${ago(P.lastTouch(r))}</p>` : ''}${pulse?.commit ? `<p class="dim">Last commit: ${esc(pulse.commit)}</p>` : ''}
    <div class="acts"><button class="btn pri" data-a="go">Keep going</button><button class="btn" data-a="see">Open project</button></div></section>` : ''}
    ${folders.length || files.length ? `<div class="again"><p class="sub">Open again</p>${folders.map((x, i) => `<button data-a="folder" data-i="${pc.folders.indexOf(x)}"><i style="--k:#4f74dc">${esc(x.name[0]?.toUpperCase())}</i><b>${esc(x.name)}</b><span>${esc(x.label)}</span></button>`).join('')}${files.map((x, i) => `<button data-a="file" data-i="${i}">${x.icon ? `<img src="${x.icon}" alt="">` : '<i style="--k:#8a8f96"></i>'}<b>${esc(x.name)}</b><span>${x.t ? ago(x.t) : ''}</span></button>`).join('')}</div>` : ''}
    <footer>${left > 1 ? `<button data-a="round">Go through all ${left}</button>` : ''}${n ? `<button data-a="inbox">${n} thought${n > 1 ? 's' : ''} to sort</button>` : `<button data-a="note">Save a thought</button>`}</footer>`;
}
export function initPickup(hooks) {
  H = hooks; el().addEventListener('click', async (e) => { const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
    if (a === 'close') return closePickup(); if (a === 'round') { closePickup(); return H.round(); } if (a === 'inbox') { closePickup(); return H.go('inbox'); } if (a === 'note') { closePickup(); return H.note(); } if (a === 'see') { closePickup(); return H.visit(main.id); }
    if (a === 'go') { const id = main.id; closePickup(); H.mat(id); return startProject(id); } if (a === 'folder') { const x = pc.folders[Number(b.dataset.i)]; const r = await APP.openWith(x.app, x.path); if (!r.ok) H.toast('Not opened', r.error); return; } if (a === 'file') { const r = await openTarget(pc.files[Number(b.dataset.i)].path); if (!r.ok) H.toast('Not opened', r.msg); } });
}
