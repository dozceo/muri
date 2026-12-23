// The Desktop drawer: your real Windows Desktop folder inside the room, with the real icons.
// Open, rename (F2), move to the Recycle Bin (Delete), right-click, drag files out to other apps, drop files in.
import { APP, openTarget } from './data.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
let H = {}, files = [], sel = null, renaming = null, loaded = false;
const SYS = [
  { name: 'Recycle Bin', path: 'shell:RecycleBinFolder', sys: true, svg: '<path d="M6 7h12l-1 13H7L6 7zM4 7h16M9 7V4h6v3M10 11v6M14 11v6"/>' },
  { name: 'This PC', path: 'shell:MyComputerFolder', sys: true, svg: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>' },
];

export function initDesktop(hooks) {
  H = hooks; wire();
  if (APP) { APP.onDesktopChanged(() => { loaded = false; if (isOpen()) load(); }); load(); }
}
export const isOpen = () => $('#desk').classList.contains('on');
export async function openDesktop(o = {}) {
  $('#desk').classList.add('on'); document.querySelector('#dock [data-v=desktop]')?.classList.add('on');
  if (!loaded || o.select) await load();
  if (o.select) { sel = o.select; renaming = o.rename ? o.select : null; render(); }
}
export function closeDesktop() { $('#desk').classList.remove('on'); renaming = null; document.querySelector('#dock [data-v=desktop]')?.classList.remove('on'); }
export function toggleDesktop() { if (isOpen()) closeDesktop(); else openDesktop(); }
export function desktopFiles() { return files; }

async function load() {
  if (APP) { try { files = await APP.desktopList(); loaded = true; } catch (e) { files = []; } }
  render();
}
function item(f) {
  const on = sel === f.path ? ' on' : '';
  const glyph = f.sys ? f.svg : f.dir ? '<path d="M3 6h6l2 2h10v11H3z"/>' : '<path d="M6 3h8l4 4v14H6zM14 3v4h4"/>';
  const pic = f.icon && !f.sys ? `<img src="${f.icon}" alt="">` : `<svg viewBox="0 0 24 24" aria-hidden="true">${glyph}</svg>`;
  const label = renaming === f.path ? `<input class="dr" value="${esc(f.file)}" aria-label="New name" spellcheck="false">` : `<span>${esc(f.name)}</span>`;
  return `<div class="di${on}" role="button" tabindex="0" data-p="${esc(f.path)}" ${f.sys ? '' : 'draggable="true"'} title="${esc(f.sys ? f.name : f.file)}">${pic}${label}</div>`;
}
function render() {
  const el = $('#desk');
  if (!APP) {
    el.innerHTML = `<header><b>Desktop</b><button class="x" data-act="close" aria-label="Close">×</button></header><p class="dim pad">Your Windows Desktop files show here when the room runs as the Muri app on your PC.</p>`;
    return;
  }
  el.innerHTML = `<header><b>Desktop</b><span class="dim">${files.length} item${files.length === 1 ? '' : 's'}</span>
      <button class="ib" data-act="folder" title="New folder" aria-label="New folder"><svg viewBox="0 0 24 24"><path d="M3 7h6l2 2h10v10H3zM12 12v5M9.5 14.5h5"/></svg></button>
      <button class="ib" data-act="text" title="New text document" aria-label="New text document"><svg viewBox="0 0 24 24"><path d="M6 3h8l4 4v14H6zM9 12h6M9 16h6"/></svg></button>
      <button class="ib" data-act="openfolder" title="Open the Desktop folder" aria-label="Open the Desktop folder"><svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/></svg></button>
      <button class="x" data-act="close" aria-label="Close">×</button></header>
    <div class="grid" role="list">${SYS.map(item).join('')}${files.map(item).join('')}</div>
    ${files.length ? '' : '<p class="dim pad">Your Desktop is empty. Drop files here to put them on it.</p>'}
    <footer class="dim">Double-click to open · F2 rename · Delete to Recycle Bin · drag out to any app</footer>`;
  const inp = el.querySelector('input.dr');
  if (inp) { inp.focus(); const dot = inp.value.lastIndexOf('.'); inp.setSelectionRange(0, dot > 0 && !files.find((f) => f.path === renaming)?.dir ? dot : inp.value.length); }
}
async function commitRename(inp) {
  const p = renaming; renaming = null; const f = files.find((x) => x.path === p);
  if (!f || inp.value.trim() === f.file) return render();
  const r = await APP.rename(p, inp.value.trim());
  if (!r.ok) H.toast('Not renamed', r.error); else sel = r.path;
  await load();
}
async function open(p) { const r = await openTarget(p); if (!r.ok) H.toast('Not opened', r.msg); }
async function trash(p) { const f = files.find((x) => x.path === p); if (!f) return; const r = await APP.trash(p); if (r.ok) H.toast('Moved to the Recycle Bin', f.file); else H.toast('Not moved', r.error); }

function wire() {
  const el = $('#desk');
  el.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    if (b) {
      const a = b.dataset.act;
      if (a === 'close') return closeDesktop();
      if (a === 'folder' || a === 'text') { const r = await APP.desktopNew(a); if (!r.ok) H.toast('Not created', r.error); return; }
      if (a === 'openfolder') { const c = await APP.getConfig(); return open(c.desktopDir); }
    }
    const d = e.target.closest('.di'); if (!d || e.target.matches('input')) return;
    sel = d.dataset.p; el.querySelectorAll('.di').forEach((x) => x.classList.toggle('on', x === d));
  });
  el.addEventListener('dblclick', (e) => { const d = e.target.closest('.di'); if (d && !e.target.matches('input')) open(d.dataset.p); });
  el.addEventListener('contextmenu', (e) => {
    if (!APP) return; e.preventDefault(); e.stopPropagation();
    const d = e.target.closest('.di');
    if (d && !d.dataset.p.startsWith('shell:')) { sel = d.dataset.p; el.querySelectorAll('.di').forEach((x) => x.classList.toggle('on', x === d)); APP.itemMenu(d.dataset.p); }
    else if (!d) APP.roomMenu();
  });
  el.addEventListener('keydown', (e) => {
    if (e.target.matches('input.dr')) {
      if (e.key === 'Enter') { e.preventDefault(); commitRename(e.target); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); renaming = null; render(); }
      e.stopPropagation(); return;
    }
    if (!sel) return;
    if (e.key === 'Enter') { e.preventDefault(); open(sel); }
    else if (e.key === 'F2' && !sel.startsWith('shell:')) { e.preventDefault(); renaming = sel; render(); }
    else if (e.key === 'Delete' && !sel.startsWith('shell:')) { e.preventDefault(); trash(sel); }
    e.stopPropagation();
  });
  el.addEventListener('focusout', (e) => { if (e.target.matches('input.dr') && renaming) commitRename(e.target); });
  el.addEventListener('dragstart', (e) => { const d = e.target.closest('.di'); if (!d || !APP) return; e.preventDefault(); APP.startDrag(d.dataset.p); });
}
