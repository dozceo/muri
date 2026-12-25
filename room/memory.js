// The memory light in the top bar, and the small card under it: how full, who fills it, and what is napping.
// The work is done by the Windows app (memory.cjs, memory.cs). In a browser there is nothing here.
import { APP } from './data.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const gb = (mb) => (mb >= 1000 ? (mb / 1024).toFixed(1) + ' GB' : Math.round(mb) + ' MB');
const HEAD = ['Memory is fine', 'Memory is getting full', 'Memory is full'];
const ago = (s) => (s < 90 ? 'just now' : s < 5400 ? Math.round(s / 60) + ' min ago' : Math.round(s / 3600) + ' h ago');
const SAYS = { nap: () => 'napping', sound: () => 'playing or listening', seen: () => 'on the screen', busy: () => 'working', idle: (a) => 'last used ' + ago(a.idle), back: () => 'in the background' };

export function initMemory({ btn, toast }) {
  const box = document.createElement('div'); box.id = 'memo'; box.className = 'glass'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Memory'); document.body.append(box);
  let s = null, pick = '', all = false, sure = '', wait = '', html = '';
  const isOpen = () => box.classList.contains('on');
  function light() { btn.hidden = !s?.ok; if (!s?.ok) return; const u = 1 - s.free / s.total, t = `${HEAD[s.level]}: ${gb(s.total - s.free)} of ${gb(s.total)} in use`; btn.dataset.l = s.level; btn.title = t; btn.setAttribute('aria-label', t); btn.querySelector('.u').style.strokeDashoffset = String(50.3 * (1 - u)); }
  const row = (a) => {
    const on = pick === a.key, acts = !on ? '' : `<div class="mg">${a.s === 'nap' ? '<button data-a="wake">Wake it</button>' : a.may && !['seen', 'sound'].includes(a.s) ? '<button data-a="nap">Nap now</button>' : ''}${a.may || a.never ? `<button data-a="never">${a.never ? 'May nap again' : 'Never nap'}</button>` : ''}${a.shut ? `<button data-a="close" class="${sure === a.key ? 'pri' : ''}">${sure === a.key ? 'Tap again to close' : 'Close it'}</button>` : ''}${!a.may && !a.never && !a.shut ? `<span>${a.me ? 'This is Muri. It hands memory back while something covers it.' : 'Part of Windows, or a program without a window.'}</span>` : ''}</div>`;
    return `<li class="${a.s}${on ? ' on' : ''}"><button class="mr" data-k="${esc(a.key)}" aria-expanded="${on}">${a.icon ? `<img src="${esc(a.icon)}" alt="">` : `<i>${esc(a.name[0]?.toUpperCase() || '')}</i>`}<b>${esc(a.name)}<small>${wait === a.key ? 'one moment…' : SAYS[a.s](a) + (a.never ? ', never naps' : '')}</small></b><span>${gb(a.mb)}</span></button>${acts}</li>`;
  };
  function render() {
    if (!isOpen()) return; let h;
    if (!s?.ok) h = `<h2>Memory</h2><p>${esc(s?.error || 'Looking…')}</p>`;
    else {
      const used = s.total - s.free, list = s.apps.slice(0, all ? 14 : 6);
      h = `<h2 data-l="${s.level}">${HEAD[s.level]}</h2><p>${gb(used)} of ${gb(s.total)} in use${s.packed > 50 ? `, with ${gb(s.packed)} squeezed` : ''}.${s.level === 2 ? ' Closing one big program helps the most.' : s.level === 1 && s.tight ? ' Closing something helps more than a nap now.' : ''}</p><div class="mb" aria-hidden="true"><i data-l="${s.level}" style="width:${Math.round((used / s.total) * 100)}%"></i></div>`
        + (s.squeezes === 0 ? `<div class="mw"><p><b>Windows isn’t squeezing memory.</b> Its SysMain service is switched off, so memory fills sooner.</p><button data-a="squeeze" ${wait === 'squeeze' ? 'disabled' : ''}>${wait === 'squeeze' ? 'Waiting for Windows…' : 'Turn it on'}</button></div>` : '')
        + `<ul>${list.map(row).join('')}</ul>${s.apps.length > 6 ? `<button class="lnk" data-a="all">${all ? 'Show fewer' : 'Show more'}</button>` : ''}`
        + `<label class="ms"><input type="checkbox" ${s.nap ? 'checked' : ''}><span>Nap programs I’m not using<small>They stay open, and wake when you click them.</small></span></label>`;
    }
    if (h !== html) { const f = document.activeElement?.closest?.('#memo') ? document.activeElement : null, k = f?.dataset.k, a = f?.dataset.a; box.innerHTML = html = h; if (k) [...box.querySelectorAll('.mr')].find((x) => x.dataset.k === k)?.focus(); else if (a) box.querySelector(`[data-a="${a}"]`)?.focus(); }
  }
  function set(x) { if (!x) return; s = x; if (pick && !s.apps?.some((a) => a.key === pick)) pick = ''; light(); render(); }
  async function go(what, key) { wait = key || what; render(); let r = null; try { r = await APP.memory(what, key); } catch (e) { /* said below */ } wait = ''; if (r?.did && !r.did.ok) toast('Not done', r.did.error || ''); else if (what === 'squeeze' && r?.did?.ok) toast('Windows squeezes memory again', 'Restart the laptop once so it takes full effect.'); if (!r) toast('Not done', 'The Windows app didn’t answer.'); set(r); render(); }
  function open() { if (!APP?.memory) return toast('Memory', 'The memory light works in the Windows app.'); if (isOpen()) return; box.classList.add('on'); btn.setAttribute('aria-expanded', 'true'); html = ''; render(); APP.memory('open').then(set).catch(() => {}); }
  function close() { if (!isOpen()) return; box.classList.remove('on'); btn.setAttribute('aria-expanded', 'false'); pick = sure = ''; all = false; APP.memory('shut-panel').catch(() => {}); }
  btn.addEventListener('click', (e) => { e.stopPropagation(); if (isOpen()) close(); else open(); });
  box.addEventListener('click', (e) => {
    e.stopPropagation(); const r = e.target.closest('.mr'), b = e.target.closest('[data-a]'), a = b?.dataset.a;
    if (r) { pick = pick === r.dataset.k ? '' : r.dataset.k; sure = ''; return render(); } if (!a) return; if (a === 'all') { all = !all; return render(); }
    if (a === 'close' && sure !== pick) { sure = pick; return render(); } sure = ''; go(a, a === 'squeeze' ? '' : pick);
  });
  box.addEventListener('change', (e) => { if (e.target.type === 'checkbox') go(e.target.checked ? 'on' : 'off'); });
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); btn.focus(); } });
  addEventListener('pointerdown', (e) => { if (isOpen() && !box.contains(e.target) && !btn.contains(e.target)) close(); }, true);
  if (APP?.memory) { APP.onMemory(set); APP.memory('look').then(set).catch(() => {}); }
  return { open, close, isOpen, set };
}
