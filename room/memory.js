// The light in the top bar, and the small card under it: the performance mode, how full the memory is, who fills it, what is
// napping, and a scan for what you may not need. The work is done by the Windows app (memory.cjs, modes.cjs). In a browser there is nothing here.
import { APP } from './data.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const gb = (mb) => (mb >= 1000 ? (mb / 1024).toFixed(1) + ' GB' : Math.round(mb) + ' MB');
const HEAD = ['Memory is fine', 'Memory is getting full', 'Memory is full'];
const ago = (s) => (s < 90 ? 'just now' : s < 5400 ? Math.round(s / 60) + ' min ago' : Math.round(s / 3600) + ' h ago');
const SAYS = { nap: () => 'napping', sound: () => 'playing or listening', seen: () => 'on the screen', busy: () => 'working', idle: (a) => 'last used ' + ago(a.idle), back: () => 'in the background' };

const MODES = [['full', 'Full speed'], ['day', 'Everyday'], ['saver', 'Saver']];
const TELLS = { full: 'All the speed for what’s in front of you. Best while plugged in.', day: 'Windows the way you had it.', saver: 'The longest battery. The room rests as a picture, and everything runs calmly.' };
const time = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);

export function initMemory({ btn, toast }) {
  const box = document.createElement('div'); box.id = 'memo'; box.className = 'glass'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Memory'); document.body.append(box);
  let s = null, m = null, rep = null, view = 'now', pick = '', all = false, sure = '', wait = '', html = '';
  const isOpen = () => box.classList.contains('on');
  function light() { btn.hidden = !s?.ok; if (!s?.ok) return; const u = 1 - s.free / s.total, t = `${HEAD[s.level]}: ${gb(s.total - s.free)} of ${gb(s.total)} in use`; btn.dataset.l = s.level; btn.title = t; btn.setAttribute('aria-label', t); btn.querySelector('.u').style.strokeDashoffset = String(50.3 * (1 - u)); }
  const row = (a) => {
    const on = pick === a.key, acts = !on ? '' : `<div class="mg">${a.s === 'nap' ? '<button data-a="wake">Wake it</button>' : a.may && !['seen', 'sound'].includes(a.s) ? '<button data-a="nap">Nap now</button>' : ''}${a.may || a.never ? `<button data-a="never">${a.never ? 'May nap again' : 'Never nap'}</button>` : ''}${a.shut ? `<button data-a="close" class="${sure === a.key ? 'pri' : ''}">${sure === a.key ? 'Tap again to close' : 'Close it'}</button>` : ''}${!a.may && !a.never && !a.shut ? `<span>${a.me ? 'This is Muri. It hands memory back while something covers it.' : 'Part of Windows, or a program without a window.'}</span>` : ''}</div>`;
    return `<li class="${a.s}${on ? ' on' : ''}"><button class="mr" data-k="${esc(a.key)}" aria-expanded="${on}">${a.icon ? `<img src="${esc(a.icon)}" alt="">` : `<i>${esc(a.name[0]?.toUpperCase() || '')}</i>`}<b>${esc(a.name)}<small>${wait === a.key ? 'one moment…' : SAYS[a.s](a) + (a.never ? ', never naps' : '')}</small></b><span>${gb(a.mb)}</span></button>${acts}</li>`;
  };
  // the modes, and what the battery gives
  function modes() {
    if (!m?.ok) return ''; const p = m.power, w = m.watts || {}, other = Object.entries(w).filter(([k]) => k !== m.mode).map(([k, v]) => `${m.names[k]} ${Math.round(v)} W`), mine = w[m.mode] ? `${m.names[m.mode]} ${Math.round(w[m.mode])} W` : '';
    const line = p.ac ? 'Plugged in' : p.w > 1 ? `On battery, using ${p.w.toFixed(p.w < 10 ? 1 : 0)} W${p.left > 0 ? `, about ${time(p.left)} left` : ''}` : 'On battery';
    return `<div class="mm" role="group" aria-label="Performance">${MODES.map(([k, t]) => `<button data-a="go" data-m="${k}" class="${m.mode === k ? 'on' : ''}" aria-pressed="${m.mode === k}" ${wait === 'go' ? 'disabled' : ''}>${t}</button>`).join('')}</div><p>${wait === 'go' ? 'One moment…' : TELLS[m.mode]}</p><p class="mp">${line}${mine && other.length ? `. Measured here: ${[mine, ...other].join(', ')}` : ''}.</p>`
      + (m.steps?.length ? `<details class="md" ${steps ? 'open' : ''}><summary>What changed</summary><ul>${m.steps.map((x) => `<li>${x.ok ? '' : '<b>Not done: </b>'}${esc(x.t)}</li>`).join('')}</ul></details>` : '') + `<label class="ms ma"><input type="checkbox" data-c="auto" ${m.auto ? 'checked' : ''}><span>Saver by itself at 25% battery</span></label><hr>`;
  }
  let steps = false;
  // the scan: similar things together, you tick what you don't want, one button ends it all and keeps it from starting
  let chosen = new Set(), opened = new Set();
  const state = (i) => [i.runs ? 'running' : '', i.starts ? 'starts by itself' : ''].filter(Boolean).join(', ');
  function scanView() {
    if (!rep) return `<div class="mh"><button data-a="back" aria-label="Back">‹</button><h2>Scanning…</h2></div><p>Looking at everything that runs and starts.</p>`;
    const F = rep.families || [], every = F.flatMap((f) => f.items), on = every.filter((i) => chosen.has(i.id)), mb = on.reduce((n, i) => n + i.mb, 0), n = F.length;
    return `<div class="mh"><button data-a="back" aria-label="Back">‹</button><h2>${n ? 'Tick what you don’t need' : 'Nothing extra is running'}</h2></div><p>${rep.seen} tasks checked${rep.mb > 50 ? `. These hold ${gb(rep.mb)}` : ''}. Nothing changes until you tap the button.</p>`
      + F.map((f) => { const c = f.items.filter((i) => chosen.has(i.id)).length, op = opened.has(f.id); return `<section class="mfam${c ? ' on' : ''}"><label><input type="checkbox" data-f="${f.id}" ${c === f.items.length ? 'checked' : ''} ${c && c < f.items.length ? 'data-some' : ''}><b>${esc(f.t)}<small>${f.items.length === 1 ? esc(f.items[0].name) : f.items.length + ' things'}</small></b><em>${f.mb > 5 ? gb(f.mb) : ''}</em></label>${c ? `<p class="mlose">${esc(f.lose)}.</p>` : ''}<button class="lnk" data-a="open-f" data-f2="${f.id}" aria-expanded="${op}">${op ? 'Hide the list' : 'Show the list'}</button>${op ? `<ul>${f.items.map((i) => `<li><label><input type="checkbox" data-one="${esc(i.id)}" ${chosen.has(i.id) ? 'checked' : ''}>${i.icon ? `<img src="${esc(i.icon)}" alt="">` : `<i>${esc(i.name[0]?.toUpperCase() || '')}</i>`}<b>${esc(i.name)}<small>${state(i)}</small></b><em>${i.mb > 5 ? gb(i.mb) : ''}</em></label></li>`).join('')}</ul>` : ''}</section>`; }).join('')
      + (rep.off?.length ? `<h3>Kept off</h3><ul class="moff">${rep.off.map((o) => `<li><b>${esc(o.name)}${o.back ? '<small>It came back by itself. Tick it again above</small>' : ''}</b><button data-a="put" data-i="${esc(o.id)}">Put back</button></li>`).join('')}</ul>` : '')
      + rep.groups.map((g) => `<h3>${esc(g.t)}</h3>${g.s ? `<p>${esc(g.s)}</p>` : ''}<ul>${g.items.map((i) => `<li class="mi">${i.icon ? `<img src="${esc(i.icon)}" alt="">` : `<i>${esc(i.name[0]?.toUpperCase() || '')}</i>`}<b>${esc(i.name)}${i.mb ? `<em>${gb(i.mb)}</em>` : ''}${i.why ? `<small>${esc(i.why)}</small>` : ''}</b>${i.act ? `<div class="mg"><button data-a="fix" data-i="${esc(i.id)}" class="${sure === i.id ? 'pri' : ''}" ${wait === i.id ? 'disabled' : ''}>${wait === i.id ? 'One moment…' : sure === i.id ? 'Tap again to ' + esc(i.b[0].toLowerCase() + i.b.slice(1)) : esc(i.b)}</button><button data-a="keep" data-i="${esc(i.id)}">Leave it</button></div>` : ''}</li>`).join('')}</ul>`).join('')
      + `<div class="mf"><button class="lnk" data-a="scan">Scan again</button><button class="lnk" data-a="unkeep">Show what I left</button></div>`
      + (on.length || wait === 'off' ? `<div class="mgo"><button class="mk" data-a="off" ${wait === 'off' ? 'disabled' : ''}>${wait === 'off' ? 'Ending them… Windows may ask for a Yes' : `End ${on.length} and keep off${mb > 50 ? ' (' + gb(mb) + ')' : ''}`}</button></div>` : '');
  }
  function render() {
    if (!isOpen()) return; let h;
    if (view === 'scan') h = scanView(); else if (!s?.ok) h = `<h2>Memory</h2><p>${esc(s?.error || 'Looking…')}</p>`;
    else {
      const used = s.total - s.free, list = s.apps.slice(0, all ? 14 : 4);
      h = modes() + `<h2 data-l="${s.level}">${HEAD[s.level]}</h2><p>${gb(used)} of ${gb(s.total)} in use${s.packed > 50 ? `, with ${gb(s.packed)} squeezed` : ''}.${s.level === 2 ? ' Closing one big program helps the most.' : s.level === 1 && s.tight ? ' Closing something helps more than a nap now.' : ''}</p><div class="mb" aria-hidden="true"><i data-l="${s.level}" style="width:${Math.round((used / s.total) * 100)}%"></i></div>`
        + (s.squeezes === 0 ? `<div class="mw"><p><b>Windows isn’t squeezing memory.</b> Its SysMain service is switched off, so memory fills sooner.</p><button data-a="squeeze" ${wait === 'squeeze' ? 'disabled' : ''}>${wait === 'squeeze' ? 'Waiting for Windows…' : 'Turn it on'}</button></div>` : '')
        + `<ul>${list.map(row).join('')}</ul>${s.apps.length > 4 ? `<button class="lnk" data-a="all">${all ? 'Show fewer' : 'Show more'}</button>` : ''}`
        + (m?.ok ? '<button class="mk" data-a="scan">Scan for what I don’t need</button>' : '')
        + `<label class="ms"><input type="checkbox" data-c="nap" ${s.nap || s.always ? 'checked' : ''} ${s.always ? 'disabled' : ''}><span>Nap programs I’m not using<small>${s.always ? 'Always on in this mode.' : 'They stay open, and wake when you click them.'}</small></span></label>`;
    }
    if (h !== html) { const top = box.scrollTop, f = document.activeElement?.closest?.('#memo') ? document.activeElement : null, k = f?.dataset.k, a = f?.dataset.a; box.innerHTML = html = h; box.querySelectorAll('[data-some]').forEach((x) => { x.indeterminate = true; }); if (f?.dataset.f) box.querySelector(`[data-f="${f.dataset.f}"]`)?.focus(); else if (f?.dataset.one) [...box.querySelectorAll('[data-one]')].find((x) => x.dataset.one === f.dataset.one)?.focus(); else if (k) [...box.querySelectorAll('.mr')].find((x) => x.dataset.k === k)?.focus(); else if (a) box.querySelector(`[data-a="${a}"]${f.dataset.m ? `[data-m="${f.dataset.m}"]` : ''}`)?.focus(); box.scrollTop = top; }
  }
  function set(x) { if (!x) return; s = x; if (pick && !s.apps?.some((a) => a.key === pick)) pick = ''; light(); render(); }
  async function go(what, key) { wait = key || what; render(); let r = null; try { r = await APP.memory(what, key); } catch (e) { /* said below */ } wait = ''; if (r?.did && !r.did.ok) toast('Not done', r.did.error || ''); else if (what === 'squeeze' && r?.did?.ok) toast('Windows squeezes memory again', 'Restart the laptop once so it takes full effect.'); if (!r) toast('Not done', 'The Windows app didn’t answer.'); set(r); render(); }
  function setM(x) { if (!x) return; if (x.report) rep = x.report; m = x; render(); }
  async function modeGo(k) {
    if (k === m?.mode) return; wait = 'go'; render(); let x = null; try { x = await APP.modes('go', k); } catch (e) { /* said below */ } wait = ''; setM(x); if (!x?.did?.ok) return toast('Not changed', x?.did?.error || 'Windows didn’t answer.');
    const no = (x.steps || []).filter((q) => !q.ok).length; steps = no > 0; render(); toast(x.names[k], x.did.again ? 'Muri starts again on the other graphics chip.' : no ? `${no} ${no === 1 ? 'part' : 'parts'} didn’t change. It’s in the list.` : k === 'day' ? 'Everything is back as you had it.' : 'On now.');
  }
  async function scan(what = 'scan', key = '') { view = 'scan'; if (what === 'scan') { rep = null; chosen = new Set(); opened = new Set(); } render(); try { const x = await APP.modes(what, key); wait = ''; if (x?.did && !x.did.ok) toast(what === 'off' ? 'Not all of it' : 'Not done', x.did.error || ''); else if (what === 'off') toast('Ended, and kept off', 'You can put them back from the same list.'); if (what === 'off' && x?.did?.ok) chosen = new Set(); setM(x); } catch (e) { wait = ''; view = 'now'; toast('Not scanned', 'The Windows app didn’t answer.'); render(); } }
  function open() { if (!APP?.memory) return toast('Memory', 'The memory light works in the Windows app.'); if (isOpen()) return; box.classList.add('on'); btn.setAttribute('aria-expanded', 'true'); html = ''; render(); APP.memory('open').then(set).catch(() => {}); APP.modes?.('look').then(setM).catch(() => {}); }
  function close() { if (!isOpen()) return; box.classList.remove('on'); btn.setAttribute('aria-expanded', 'false'); pick = sure = ''; all = false; view = 'now'; steps = false; APP.memory('shut-panel').catch(() => {}); }
  btn.addEventListener('click', (e) => { e.stopPropagation(); if (isOpen()) close(); else open(); });
  box.addEventListener('click', (e) => {
    e.stopPropagation(); const r = e.target.closest('.mr'), b = e.target.closest('[data-a]'), a = b?.dataset.a;
    if (r) { pick = pick === r.dataset.k ? '' : r.dataset.k; sure = ''; return render(); } if (!a) return; if (a === 'go') return modeGo(b.dataset.m); if (a === 'scan') return scan(); if (a === 'back') { view = 'now'; sure = ''; return render(); } if (a === 'unkeep') return scan('unkeep'); if (a === 'keep') return scan('keep', b.dataset.i);
    if (a === 'fix') { const i = rep?.groups.flatMap((g) => g.items).find((x) => x.id === b.dataset.i); if (!i) return; if (['end', 'shut', 'wsl'].includes(i.act) && sure !== i.id) { sure = i.id; return render(); } sure = ''; wait = i.id; render(); return scan(i.act, i.key || ''); }
    if (a === 'open-f') { const k = b.dataset.f2; if (!opened.delete(k)) opened.add(k); return render(); }
    if (a === 'off') { const ids = [...chosen].filter((i) => rep.families.some((f) => f.items.some((x) => x.id === i))); wait = 'off'; render(); return scan('off', JSON.stringify(ids)); }
    if (a === 'put') { wait = b.dataset.i; b.disabled = true; b.textContent = 'One moment…'; return scan('back', JSON.stringify([b.dataset.i])); }
    if (a === 'all') { all = !all; return render(); }
    if (a === 'close' && sure !== pick) { sure = pick; return render(); } sure = ''; go(a, a === 'squeeze' ? '' : pick);
  });
  box.addEventListener('change', (e) => {
    const d = e.target.dataset; if (d.f) { const f = rep.families.find((x) => x.id === d.f); f.items.forEach((i) => (e.target.checked ? chosen.add(i.id) : chosen.delete(i.id))); return render(); } if (d.one) { if (e.target.checked) chosen.add(d.one); else chosen.delete(d.one); return render(); }
    if (e.target.dataset.c === 'auto') return void APP.modes('auto', e.target.checked ? '1' : '0').then(setM).catch(() => {}); if (e.target.dataset.c === 'nap') go(e.target.checked ? 'on' : 'off'); });
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); btn.focus(); } });
  addEventListener('pointerdown', (e) => { if (isOpen() && !box.contains(e.target) && !btn.contains(e.target)) close(); }, true);
  box.addEventListener('toggle', (e) => { if (e.target.matches('.md')) steps = e.target.open; }, true);
  if (APP?.modes) { APP.onModes(setM); APP.modes('look').then(setM).catch(() => {}); }
  if (APP?.memory) { APP.onMemory(set); APP.memory('look').then(set).catch(() => {}); }
  return { open, close, isOpen, set, setM, scan: () => { open(); if (APP?.modes) scan(); }, go: (k) => (APP?.modes ? modeGo(k) : open()) };
}
