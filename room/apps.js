// The app drawer: every program on the PC, one tap away, with an icon of its own. Pin the ones you use; they also stand in the room.
import { APP, lsGet, lsSet } from './data.js';
import { iconFor, lookOf, setLook, guess, svg, SYMBOLS, TILES, asPng } from './appicons.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]), key = (p) => String(p).toLowerCase();
const FIRST = [/chrome$|^firefox|edge$/i, /^antigravity$/i, /^cursor$/i, /visual studio code/i, /^figma/i, /^notion$/i, /^discord$|^whatsapp|^slack/i, /davinci resolve$|premiere/i, /^obsidian/i, /^spotify/i, /^steam$/i]; // what most people want near, until you choose
export function initApps(H) {
  const box = document.createElement('div'); box.id = 'apps'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Apps'); document.body.append(box);
  const rail = document.createElement('nav'); rail.id = 'rail'; rail.setAttribute('aria-label', 'Pinned apps'); document.body.append(rail);
  let all = [], q = '', edit = null, sel = -1, drag = null, loading = null, more = false;
  const name = (a) => lookOf(a.path).name || a.name, by = (p) => all.find((a) => key(a.path) === p);
  const pins = () => { const p = lsGet('appPins', null); if (p) return p; const l = []; FIRST.forEach((re) => { const a = all.find((x) => re.test(x.name)); if (a) l.push(key(a.path)); }); return l.slice(0, 8); };
  const setPins = (l) => { lsSet('appPins', l); render(); paintRail(); };
  const load = () => (loading = loading || (APP?.apps ? APP.apps().catch(() => []) : Promise.resolve([])).then((l) => { if (Array.isArray(l) && l.length) all = l.sort((a, b) => a.name.localeCompare(b.name)); loading = null; paintRail(); if (box.classList.contains('on')) render(); }));
  const tile = (a, pinned) => `<button class="ap" data-p="${esc(key(a.path))}" ${pinned ? 'draggable="true"' : ''} title="${esc(name(a))}"><img src="${iconFor(a)}" alt="" draggable="false"><span>${esc(name(a))}</span></button>`;
  function lists() {
    const seen = all.filter((a) => !lookOf(a.path).hide), l = q.toLowerCase().trim(); if (l) return [['', seen.concat(all.filter((a) => lookOf(a.path).hide)).map((a) => { const n = name(a).toLowerCase(), z = n.startsWith(l) ? 3 : n.split(/[\s\-.]+/).some((w) => w.startsWith(l)) ? 2 : n.includes(l) ? 1 : 0; return [a, z * 100 + a.use]; }).filter((x) => x[1] >= 100).sort((a, b) => b[1] - a[1]).map((x) => x[0])]];
    const p = pins(), top = p.map(by).filter(Boolean), rest = seen.filter((a) => !p.includes(key(a.path))); return [['Pinned', top], ['All apps', rest.filter((a) => !a.sys)], ['Windows tools', rest.filter((a) => a.sys)]];
  }
  function render() {
    const L = lists(), n = L.reduce((s, x) => s + x[1].length, 0);
    const body = !APP ? '<p class="ae">Your Windows apps show here when Muri runs as the app on your laptop.</p>' : !all.length ? '<p class="ae">Looking for your apps…</p>' : !n ? `<p class="ae">No app called “${esc(q)}”.</p>` : L.map(([t, l]) => (!l.length ? '' : t === 'Windows tools' && !more ? `<button class="lnk" data-a="more">Show ${l.length} Windows tools</button>` : `${t ? `<h3>${t}</h3>` : ''}<div class="ag">${l.map((a) => tile(a, t === 'Pinned')).join('')}</div>`)).join('');
    if (!box.querySelector('.as')) box.innerHTML = `<div class="as"><header><input id="ap-q" type="search" placeholder="Find an app" autocomplete="off" spellcheck="false" aria-label="Find an app"><button class="sx" data-a="close" aria-label="Close">×</button></header><div class="ab"></div><footer><span>Right-click an app to change its icon, pin it or hide it</span><label><input type="checkbox" id="ap-rail" ${lsGet('appRail', true) ? 'checked' : ''}>Keep pinned apps in the room</label></footer></div><div class="ax" hidden></div>`;
    box.querySelector('.ab').innerHTML = body; mark();
  }
  const cells = () => [...box.querySelectorAll('.ab .ap')]; function mark() { cells().forEach((c, i) => c.classList.toggle('on', i === sel)); if (sel >= 0) cells()[sel]?.scrollIntoView({ block: 'nearest' }); }
  async function launch(p) { const a = by(p); if (!a) return; const r = await APP.open(a.path); if (r?.ok) { close(); H.toast('Opening ' + name(a)); a.use += 6; } else H.toast('It didn’t open', r?.error || ''); }
  /* ---- change one ---- */
  function change(p) {
    const a = by(p); if (!a) return; edit = p; if (!box.classList.contains('on')) open(); const l = lookOf(a.path), d = guess(a.name), g = l.g ?? d.g, c = l.c ?? d.c, on = pins().includes(p), x = box.querySelector('.ax'); x.hidden = false;
    x.innerHTML = `<form class="ac"><header><img src="${iconFor(a)}" alt=""><input id="ap-n" maxlength="40" value="${esc(name(a))}" aria-label="Name"><button type="button" class="sx" data-a="done" aria-label="Close">×</button></header>
      <div class="seg" role="group" aria-label="Which icon">${[['muri', 'Muri icon', !l.own && !l.pic], ['own', 'Its own', !!l.own && !l.pic], ['pic', 'My picture', !!l.pic]].map(([k, t, y]) => `<button type="button" data-a="k-${k}" class="${y ? 'on' : ''}" aria-pressed="${y}" ${k === 'own' && !a.icon ? 'disabled' : ''}>${t}</button>`).join('')}</div>
      ${l.pic || l.own ? '' : `<div class="at">${TILES.map((t, i) => `<button type="button" data-c="${i}" style="--k:${t}" class="${i === c ? 'on' : ''}" aria-label="Colour ${i + 1}"></button>`).join('')}</div><div class="ay"><button type="button" data-g="" class="${g ? '' : 'on'}" aria-label="First letter"><img src="data:image/svg+xml,${encodeURIComponent(svg('', c, name(a)))}" alt=""></button>${SYMBOLS.map((s) => `<button type="button" data-g="${s}" class="${s === g ? 'on' : ''}" aria-label="${s}"><img src="data:image/svg+xml,${encodeURIComponent(svg(s, c, name(a)))}" alt=""></button>`).join('')}</div>`}
      <footer><button type="button" class="btn" data-a="pin">${on ? 'Unpin' : 'Pin'}</button><button type="button" class="btn" data-a="hide">${l.hide ? 'Show it again' : 'Hide'}</button><button type="button" class="btn" data-a="desk">Put on my Windows desktop</button><button class="btn pri">Done</button></footer></form>`;
  }
  const keepName = () => { const a = by(edit), i = box.querySelector('#ap-n'); if (a && i) setLook(a.path, { name: i.value.trim() && i.value.trim() !== a.name ? i.value.trim() : undefined }); };
  const shut = () => { if (!edit) return; keepName(); edit = null; box.querySelector('.ax').hidden = true; render(); paintRail(); };
  async function doing(k) {
    const a = by(edit); if (!a) return; keepName();
    if (k === 'k-muri') setLook(a.path, { own: undefined, pic: undefined }); if (k === 'k-own') setLook(a.path, { own: 1, pic: undefined });
    if (k === 'k-pic') { const f = await new Promise((ok) => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = () => ok(i.files[0]); i.oncancel = () => ok(null); i.click(); }); if (!f) return; const u = URL.createObjectURL(f); try { setLook(a.path, { pic: await asPng(u, 128) }); } catch (e) { H.toast('Not used', 'That picture can’t be read.'); } URL.revokeObjectURL(u); }
    if (k === 'pin') { const l = pins(); return setPins(l.includes(edit) ? l.filter((x) => x !== edit) : [...l, edit]), change(edit); }
    if (k === 'hide') { setLook(a.path, { hide: lookOf(a.path).hide ? undefined : 1 }); if (pins().includes(edit)) setPins(pins().filter((x) => x !== edit)); return shut(); }
    if (k === 'desk') { const r = await APP.dressed(name(a), a.path, await asPng(iconFor(a))); return H.toast(r?.ok ? 'On your Windows desktop' : 'Not made', r?.ok ? r.file.replace(/\.lnk$/, '') + ', with this icon. You can pin it to the taskbar from there.' : r?.error || ''); }
    render(); paintRail(); change(edit);
  }
  /* ---- the pinned ones, standing in the room ---- */
  function paintRail() { const l = pins().map(by).filter(Boolean).slice(0, 9), on = !!APP && lsGet('appRail', true) && l.length > 0; rail.hidden = !on; if (on) rail.innerHTML = l.map((a) => `<button data-p="${esc(key(a.path))}" aria-label="${esc(name(a))}"><img src="${iconFor(a)}" alt="" draggable="false"><span>${esc(name(a))}</span></button>`).join('') + '<button data-a="all" aria-label="All apps"><i><b></b><b></b><b></b><b></b></i><span>All apps</span></button>'; }
  function open() { q = ''; sel = -1; edit = null; box.innerHTML = ''; render(); box.classList.add('on'); load(); setTimeout(() => box.querySelector('#ap-q')?.focus(), 30); }
  function close() { box.classList.remove('on'); edit = null; }
  box.addEventListener('click', (e) => { const t = e.target; if (t === box) return edit ? shut() : close(); if (t.classList.contains('ax')) return shut(); const g = t.closest('[data-g]'), c = t.closest('[data-c]'), b = t.closest('[data-a]')?.dataset.a, p = t.closest('.ap')?.dataset.p; if (edit && (g || c)) { keepName(); setLook(by(edit).path, g ? { g: g.dataset.g || ' ' } : { c: Number(c.dataset.c) }); return change(edit); } if (b === 'close') return close(); if (b === 'done') return shut(); if (b === 'more') { more = true; return render(); } if (b) return doing(b); if (p) launch(p); });
  box.addEventListener('submit', (e) => { e.preventDefault(); shut(); }); box.addEventListener('input', (e) => { if (e.target.id === 'ap-q') { q = e.target.value; sel = q.trim() ? 0 : -1; render(); } }); box.addEventListener('change', (e) => { if (e.target.id === 'ap-rail') { lsSet('appRail', e.target.checked); paintRail(); } });
  const menu = (e) => { const p = e.target.closest('[data-p]')?.dataset.p; if (p) { e.preventDefault(); e.stopPropagation(); change(p); } }; box.addEventListener('contextmenu', menu); rail.addEventListener('contextmenu', menu);
  rail.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a) return open(); launch(b.dataset.p); });
  box.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); return edit ? shut() : close(); } if (edit) return; const c = cells(), w = c.length ? Math.max(1, c.filter((x) => x.offsetTop === c[0].offsetTop).length) : 1, d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: w, ArrowUp: -w }[e.key]; if (d && !(e.target.id === 'ap-q' && Math.abs(d) === 1 && sel < 0)) { e.preventDefault(); sel = Math.max(0, Math.min(c.length - 1, sel < 0 ? 0 : sel + d)); return mark(); } if (e.key === 'Enter' && e.target.id === 'ap-q' && c.length) { e.preventDefault(); launch(c[Math.max(0, sel)].dataset.p); } });
  box.addEventListener('dragstart', (e) => { drag = e.target.closest('.ap')?.dataset.p || null; e.dataTransfer.effectAllowed = 'move'; e.stopPropagation(); }); box.addEventListener('dragover', (e) => { if (drag) { e.preventDefault(); e.stopPropagation(); } }); box.addEventListener('drop', (e) => { if (!drag) return; e.preventDefault(); e.stopPropagation(); const to = e.target.closest('.ap')?.dataset.p, l = pins().filter((x) => x !== drag), i = l.indexOf(to); if (i >= 0) { l.splice(i, 0, drag); setPins(l); } drag = null; });
  if (APP?.apps) setTimeout(load, 1200); return { open, close, isOpen: () => box.classList.contains('on'), toggle: () => (box.classList.contains('on') ? close() : open()), icon: (a) => iconFor(a), load, change };
}
