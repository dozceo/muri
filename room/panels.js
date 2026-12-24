// Panels over the room: inbox, block card, blueprint viewer and the whiteboard deck menu. Settings live in settings.js.
import { store, MODE_INFO, SOURCES, KINDS, itemsFor, setItem, saveBlock, saveBlueprint, cfg, timeAgo, lsGet, lsSet, openTarget, saveFile } from './data.js';
import { gmail, gmailOn, gmailAvailable, loadGmail } from './feeds.js';
import { BUILT, savedDecks, saveDeck, deckFromContent, liveContent, generate, withBridge, grouped, setOf, putInSet, deckFile } from './decks.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
let hooks = {};
export function initPanels(h) { hooks = h; }
export function closeAll() { document.querySelectorAll('.panel.on').forEach((p) => p.classList.remove('on')); }
function open(id) { closeAll(); $(id).classList.add('on'); }
export function toast(t, s) { hooks.toast?.(t, s); }

/* ---------------- inbox ---------------- */
let inboxFilter = { mode: 'current', source: '' };
let canGmail = false; gmailAvailable().then((v) => { canGmail = v; if ($('#inbox.on')) renderInbox(); });
export function openInbox() { renderInbox(); open('#inbox'); }
export function renderInbox() {
  const el = $('#inbox'); const mode = hooks.mode();
  const list = itemsFor(inboxFilter.mode === 'current' ? mode : '').filter((i) => !inboxFilter.source || i.source === inboxFilter.source);
  const srcs = [...new Set(itemsFor(inboxFilter.mode === 'current' ? mode : '').map((i) => i.source))];
  el.querySelector('.ph-sub').innerHTML = [store.live ? 'Live from your inbox service.' : '', gmailOn() ? (gmail.error ? esc(gmail.error) : 'Gmail is live, last 5 days.') : '', store.sample ? 'These are sample items.' : '', store.error ? 'Couldn’t reach the inbox service (' + esc(store.error) + ').' : ''].filter(Boolean).join(' ') + (!gmailOn() && canGmail ? ' <button class="btn sm" data-act="gmail">Show my Gmail</button>' : '') + (!store.live && !canGmail ? ' <button class="lnk" data-act="settings">Connect it</button>' : '');
  el.querySelector('.chips').innerHTML =
    `<button class="chip ${inboxFilter.mode === 'current' ? 'on' : ''}" data-f="mode:current">${MODE_INFO[mode].label} only</button><button class="chip ${inboxFilter.mode === 'all' ? 'on' : ''}" data-f="mode:all">All modes</button><span class="sep"></span>` +
    `<button class="chip ${!inboxFilter.source ? 'on' : ''}" data-f="source:">All sources</button>` + srcs.map((s) => `<button class="chip ${inboxFilter.source === s ? 'on' : ''}" data-f="source:${s}"><i style="background:${SOURCES[s].color}"></i>${SOURCES[s].label}</button>`).join('');
  el.querySelector('.cols').innerHTML = ['reply', 'do', 'read'].map((k) => {
    const its = list.filter((i) => i.kind === k);
    return `<section><h3>${KINDS[k]} <span>${its.length}</span></h3>${its.map((i) => `
      <article class="card p${i.priority}" data-id="${esc(i.id)}">
        <div class="meta"><i style="background:${(SOURCES[i.source] || SOURCES.other).color}"></i>${esc((SOURCES[i.source] || SOURCES.other).label)} · ${esc(i.sender || '')}<span>${timeAgo(i.received_at)}</span></div>
        <b>${esc(i.meta?.short || i.title)}</b>${i.body ? `<p>${esc(i.body)}</p>` : ''}
        <div class="acts">${i.sug ? `<button data-act="sg-yes"><b>${esc(i.yes)}</b></button><button data-act="sg-no">No</button><button data-act="sg-later">Not now</button>` : '<button data-act="done">Done</button><button data-act="snooze">Tomorrow</button><button data-act="block">Make a block</button>'}${i.url ? `<button data-act="open" data-v="${esc(i.url)}">Open</button>` : ''}<em style="color:${MODE_INFO[i.mode]?.color || '#888'}">${MODE_INFO[i.mode]?.label || ''}</em></div>
      </article>`).join('') || '<p class="empty">Nothing here.</p>'}</section>`;
  }).join('');
}
async function inboxAct(btn) {
  const card = btn.closest('.card'); const id = card?.dataset.id; const act = btn.dataset.act;
  if (act === 'settings') return hooks.openSettings('inbox');
  if (act === 'gmail') { btn.disabled = true; btn.textContent = 'Asking Gmail…'; await loadGmail(); await hooks.refresh(true); if (gmail.error) toast('Gmail', gmail.error); return renderInbox(); }
  if (act === 'open') { const r = await openTarget(btn.dataset.v); if (!r.ok) toast('Not opened', r.msg); return; }
  if (!id) return;
  try {
    if (act.startsWith('sg-')) { card.classList.add('gone'); hooks.suggest(id, act.slice(3)); }
    if (act === 'done') { card.classList.add('gone'); await setItem(id, { status: 'done' }); toast('Filed', 'Moved to the archive drawer.'); }
    if (act === 'snooze') { const t = new Date(); t.setDate(t.getDate() + 1); t.setHours(9, 0, 0, 0); card.classList.add('gone'); await setItem(id, { status: 'snoozed', snooze_until: t.toISOString() }); toast('Snoozed', 'Back on the tray tomorrow at 9.'); }
    if (act === 'block') { const it = store.items.find((i) => i.id === id); hooks.pickSlot(it); return; }
    setTimeout(() => { renderInbox(); hooks.refresh(); }, 250);
  } catch (e) { toast('Could not update', String(e.message || e)); }
}

/* ---------------- block card ---------------- */
let cardBlock = null;
export function openBlock(b, at) {
  cardBlock = { ...b, opens: [...(b.opens || [])] }; renderBlock(false); open('#block');
  const el = $('#block'); el.style.left = Math.min(innerWidth - 420, Math.max(16, at.x - 190)) + 'px'; el.style.top = Math.max(60, Math.min(innerHeight - el.offsetHeight - 90, at.y - el.offsetHeight - 40)) + 'px';
}
function renderBlock(edit) {
  const b = cardBlock; const el = $('#block'); const col = MODE_INFO[b.mode].color;
  const opens = (b.opens || []).map((o) => `<button class="btn" data-act="open" data-v="${esc(o.target)}" title="${esc(o.target)}">${esc(o.label)}</button>`).join('');
  el.innerHTML = edit ? `
    <h3 style="--c:${col}">Edit block · ${MODE_INFO[b.mode].label} slot ${b.slot}</h3>
    <label>Project<input id="b-org" value="${esc(b.org)}"></label><label>Title<input id="b-title" value="${esc(b.title)}"></label>
    <label>Next action<input id="b-next" value="${esc(b.next_action)}"></label>
    <div class="row"><label>State<select id="b-state">${['running', 'needs_you', 'idle', 'done'].map((s) => `<option ${b.state === s ? 'selected' : ''} value="${s}">${s.replace('_', ' ')}</option>`).join('')}</select></label>
    <label>Progress %<input id="b-prog" type="number" min="0" max="100" value="${Math.round((b.progress || 0) * 100)}"></label></div>
    <label>Detail<input id="b-detail" value="${esc(b.detail)}"></label>
    <label>Opens (one per line: label | folder path or URL)<textarea id="b-opens" rows="3">${esc((b.opens || []).map((o) => o.label + ' | ' + o.target).join('\n'))}</textarea></label>
    <label>Blueprint<select id="b-bp"><option value="">none</option>${store.blueprints.map((p) => `<option ${b.blueprint === p.id ? 'selected' : ''} value="${esc(p.id)}">${esc(p.title)}</option>`).join('')}</select></label>
    <div class="acts"><button class="btn pri" data-act="save">Save</button><button class="btn" data-act="cancel">Cancel</button></div>` : `
    <div class="st" style="--c:${col}">${esc(b.org)} · ${esc(b.state.replace('_', ' '))}</div><h2>${esc(b.title)}</h2>
    <p class="next">→ ${esc(b.next_action || 'No next action yet')}</p><div class="bar"><i style="width:${Math.round((b.progress || 0) * 100)}%;background:${col}"></i></div>
    <p class="dt">${esc(b.detail || '')}</p><div class="opens">${opens || '<span class="dim">Nothing to open yet. Add a folder or link in Edit.</span>'}${b.blueprint ? `<button class="btn" data-act="bp">Blueprint</button>` : ''}</div>
    <div class="acts"><button class="btn" data-act="edit">Edit</button><button class="btn" data-act="finish">Done → shelf</button><button class="btn" data-act="close">Close</button></div>`;
}
async function blockAct(btn) {
  const a = btn.dataset.act; const b = cardBlock;
  if (a === 'close' || a === 'cancel') { if (a === 'cancel') return renderBlock(false); return closeAll(); }
  if (a === 'edit') return renderBlock(true);
  if (a === 'open') { const r = await openTarget(btn.dataset.v); if (!r.ok) toast('Not opened', r.msg); return; }
  if (a === 'bp') { closeAll(); return hooks.unroll(b.blueprint); }
  if (a === 'finish') { b.state = 'done'; b.progress = 1; await saveBlock(b); hooks.blockChanged(b); toast('Moved to the shelf', b.title + ' joins Completed works. The slot is free.'); return closeAll(); }
  if (a === 'save') {
    Object.assign(b, { org: $('#b-org').value, title: $('#b-title').value || 'Untitled', next_action: $('#b-next').value, state: $('#b-state').value,
      progress: Math.min(1, Math.max(0, Number($('#b-prog').value) / 100)), detail: $('#b-detail').value, blueprint: $('#b-bp').value,
      opens: $('#b-opens').value.split('\n').map((l) => l.split('|').map((s) => s.trim())).filter((p) => p[0] && p[1]).map(([label, target]) => ({ label, target })) });
    try { await saveBlock(b); hooks.blockChanged(b); renderBlock(false); toast('Saved', b.title); } catch (e) { toast('Could not save', String(e.message || e)); }
  }
}
export function pickSlot(item) {
  const el = $('#slot'); const mode = hooks.mode();
  el.innerHTML = `<h3>Put “${esc(item.title)}” on which slot?</h3><p class="dim">It replaces that ${MODE_INFO[mode].label} block.</p><div class="acts">` +
    hooks.blocks(mode).map((b) => `<button class="btn" data-slot="${b.slot}">${b.slot}. ${esc(b.title)}</button>`).join('') + '<button class="btn" data-slot="0">Cancel</button></div>';
  open('#slot');
  el.onclick = async (e) => {
    const s = Number(e.target.dataset.slot); if (Number.isNaN(s) || e.target.dataset.slot === undefined) return; closeAll(); if (!s) return;
    const b = { mode, slot: s, org: (SOURCES[item.source] || SOURCES.other).label.toUpperCase(), title: item.meta?.short || item.title, next_action: item.kind === 'reply' ? 'Reply to ' + (item.sender || 'them') : item.title, state: 'needs_you', progress: 0, detail: item.sender || '', opens: item.url ? [{ label: 'Open source', target: item.url }] : [], blueprint: '' };
    await saveBlock(b); await setItem(item.id, { status: 'done' }); hooks.blockChanged(b); hooks.refresh(); toast('New block', b.title);
  };
}

/* ---------------- blueprint viewer ---------------- */
let bp = null;
export function openBlueprint(p) { bp = p; renderBlueprint(false); open('#blueprint'); const sh = $('#blueprint .sheet'); sh.classList.remove('unroll'); void sh.offsetWidth; sh.classList.add('unroll'); }
function pins() { return lsGet('pins.' + bp.id, []); }
function renderBlueprint(edit) {
  const el = $('#blueprint .sheet');
  el.innerHTML = edit ? `<h2>Edit blueprint</h2><label>Title<input id="p-title" value="${esc(bp.title)}"></label><label>Project<input id="p-project" value="${esc(bp.project)}"></label>
    <label>Note<input id="p-note" value="${esc(bp.note)}"></label>
    <label>Mermaid (paste from your diagram app › Copy Mermaid)<textarea id="p-mm" rows="6">${esc(bp.mermaid)}</textarea></label>
    <div class="acts"><button class="btn pri" data-act="save">Save</button><button class="btn" data-act="view">Cancel</button></div>` : `
    <div class="bp-head"><div><small>${esc(bp.project || '')}</small><h2>${esc(bp.title)}</h2><p>${esc(bp.note || '')}</p></div>
      <div class="acts"><button class="btn" data-act="edit">Edit</button><button class="btn" data-act="close">Close</button></div></div>
    <div class="bp-body"><div class="flow">${flowHtml(bp.mermaid)}</div>
      <div class="pins">${pins().map((u, i) => `<figure style="--r:${(i % 2 ? 1 : -1) * (2 + i)}deg"><span class="needle"></span><img alt="Pinned picture ${i + 1}" src="${u}"><button data-act="unpin" data-i="${i}" aria-label="Remove picture">×</button></figure>`).join('')}
        <label class="drop">Pin a photo or screenshot<input type="file" accept="image/*" data-act="pin"></label></div></div>`;
}
// Draws a simple left-to-right flow from the diagram app's Mermaid export.
function flowHtml(mm) {
  if (!mm || !mm.trim()) return '<p class="dim">No diagram yet. Draw it in the diagram app on the bench, or paste Mermaid here with Edit.</p>';
  const nodes = new Map(); const edges = [];
  const node = (tok) => { const m = tok.trim().match(/^([\w-]+)\s*(?:\[\(?([^\]\)]*)\)?\]|\(\(?([^)]*)\)?\)|\{([^}]*)\})?/); if (!m) return null; const id = m[1]; const label = m[2] || m[3] || m[4]; if (!nodes.has(id) || label) nodes.set(id, label || nodes.get(id) || id); return id; };
  mm.split('\n').slice(1).forEach((line) => { const parts = line.split(/-->|---|==>|-\.->/); if (parts.length < 2) { node(line); return; } for (let i = 0; i < parts.length - 1; i++) { const a = node(parts[i].replace(/\|[^|]*\|/g, '')), b = node(parts[i + 1].replace(/\|[^|]*\|/g, '')); if (a && b) edges.push([a, b]); } });
  const depth = new Map(); [...nodes.keys()].forEach((k) => depth.set(k, 0));
  for (let r = 0; r < 20; r++) edges.forEach(([a, b]) => { if (depth.get(b) <= depth.get(a)) depth.set(b, depth.get(a) + 1); });
  const cols = []; nodes.forEach((label, id) => { const d = depth.get(id); (cols[d] = cols[d] || []).push([id, label]); });
  return `<div class="cols">${cols.map((c) => `<div>${c.map(([, l]) => `<span>${esc(l)}</span>`).join('')}</div>`).join('<b>→</b>')}</div>`;
}
async function bpAct(t) {
  const a = t.dataset.act;
  if (a === 'close') return closeAll();
  if (a === 'edit') return renderBlueprint(true);
  if (a === 'view') return renderBlueprint(false);
  if (a === 'copy') { const r = await openTarget(bp.link); if (!r.ok) toast('Not opened', r.msg); return; }
  if (a === 'unpin') { const p = pins(); p.splice(Number(t.dataset.i), 1); lsSet('pins.' + bp.id, p); return renderBlueprint(false); }
  if (a === 'save') {
    Object.assign(bp, { title: $('#p-title').value || 'Untitled', project: $('#p-project').value, note: $('#p-note').value, mermaid: $('#p-mm').value });
    try { await saveBlueprint(bp); hooks.blueprintsChanged(); renderBlueprint(false); toast('Saved', bp.title); } catch (e) { toast('Could not save', String(e.message || e)); }
  }
}
function pinFile(f) {
  const r = new FileReader(); r.onload = () => { const img = new Image(); img.onload = () => {
    const c = document.createElement('canvas'); const s = Math.min(1, 520 / Math.max(img.width, img.height)); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const p = pins(); p.push(c.toDataURL('image/jpeg', 0.82)); if (!lsSet('pins.' + bp.id, p)) toast('Browser storage is full', 'Remove a pinned picture first.'); renderBlueprint(false);
  }; img.src = r.result; }; r.readAsDataURL(f);
}

/* ---------------- whiteboard decks ---------------- */
let currentDeck = lsGet('deck', 'live');
export function deckBar(show) { const el = $('#decks'); el.classList.toggle('on', show); if (!show) el.classList.remove('open'); if (show) renderDeckBar(); }
function renderDeckBar() {
  const all = [...BUILT, ...savedDecks()]; const cur = all.find((d) => d.id === currentDeck) || BUILT[0];
  $('#decks').innerHTML = `<button class="dk-cur" data-act="menu" aria-expanded="${$('#decks').classList.contains('open')}"><i></i>${esc(cur.title)}<span>▾</span></button>
    <div class="dk-menu" role="menu"><button role="menuitem" data-act="mine">My whiteboard</button><hr>${grouped(all).map(([s, l]) => (s ? `<p>${esc(s)}</p>` : '') + l.map((d) => `<button role="menuitem" class="${d.id === currentDeck ? 'on' : ''}" data-deck="${esc(d.id)}">${esc(d.title)}${d.kind === 'live' ? '<em>live</em>' : ''}</button>`).join('')).join('')}
    <hr>${cur.kind === 'live' ? '' : '<button role="menuitem" data-act="give">Save a copy to send</button><button role="menuitem" data-act="set">' + (setOf(cur.id) ? 'Change its set…' : 'Put it in a set…') + '</button>'}<label role="menuitem">Import a deck file…<input type="file" accept=".html,text/html" data-act="import" hidden></label><button role="menuitem" data-act="ai">New deck with AI…</button><button role="menuitem" data-act="manage">Manage decks…</button></div>`;
}
export async function loadDeck(frame, id = currentDeck) {
  currentDeck = id; lsSet('deck', id);
  const d = [...BUILT, ...savedDecks()].find((x) => x.id === id) || BUILT[0];
  frame.removeAttribute('srcdoc'); frame.removeAttribute('src');
  if (d.kind === 'file') frame.srcdoc = withBridge(await (await fetch(d.src)).text());
  else if (d.kind === 'live') frame.srcdoc = await deckFromContent(liveContent(hooks.mode()));
  else if (d.kind === 'import') frame.srcdoc = withBridge(d.html);
  else if (d.kind === 'ai') frame.srcdoc = await deckFromContent(d.js);
  renderDeckBar();
}
async function decksAct(t, frame) {
  const box = $('#decks');
  if (t.dataset.act === 'menu') { box.classList.toggle('open'); return renderDeckBar(); }
  box.classList.remove('open');
  if (t.dataset.act === 'mine') return hooks.myBoard();
  if (t.dataset.act === 'give') { const d = [...BUILT, ...savedDecks()].find((x) => x.id === currentDeck); toast('Getting it ready', d.title); const ok = await saveFile(d.title.replace(/[^\p{L}\p{N} ._-]+/gu, '').trim() + '.html', await deckFile(d), 'text/html'); if (ok) toast('Saved', 'One file. It opens in any browser, also on a phone.'); return; }
  if (t.dataset.act === 'set') { const d = [...BUILT, ...savedDecks()].find((x) => x.id === currentDeck), names = [...new Set(Object.values(lsGet('deckSets', {})))]; return hooks.paper(`<header><b>Which set is it in?</b><button type="button" class="sx" data-w="no" aria-label="Close">×</button></header><p class="wp">Decks in one set stand together, such as a training for your team.</p><label>Set<input id="k-set" maxlength="30" autocomplete="off" list="k-sets" value="${esc(setOf(d.id))}" placeholder="Team training"></label><datalist id="k-sets">${names.map((n) => `<option value="${esc(n)}">`).join('')}</datalist><footer><button class="btn pri">Keep</button></footer>`, (el) => { putInSet(d.id, el.querySelector('#k-set').value); renderDeckBar(); }); }
  if (t.dataset.act === 'manage') return hooks.openSettings('board');
  if (t.dataset.deck) return loadDeck(frame, t.dataset.deck);
  if (t.dataset.act === 'ai') {
    const el = $('#aideck'); el.innerHTML = `<h2>New deck with AI</h2><p class="dim">Describe what each board should show and how you'd draw it: what goes where, what connects to what, which stories are real. It's written in your whiteboard style by ${window.claude?.use ? 'Claude' : cfg().aiProvider === 'claude' ? 'Claude' : cfg().aiProvider === 'openrouter' ? 'your OpenRouter model' : 'your Gemini model'}.</p>
      <label>Deck title<input id="a-title" placeholder="e.g. Onboarding a new college"></label><label>Boards<textarea id="a-desc" rows="8" placeholder="Board 1: the problem, a principal on a call asking how it works…"></textarea></label>
      <div class="acts"><button class="btn pri" data-act="gen">Write the deck</button><button class="btn" data-act="close">Cancel</button></div><p class="dim" id="a-status"></p>`;
    open('#aideck'); return;
  }
}
async function aiAct(t, frame) {
  if (t.dataset.act === 'close') return closeAll();
  if (t.dataset.act !== 'gen') return;
  const st = $('#a-status'); st.textContent = 'Writing your boards…'; t.disabled = true;
  try {
    const js = await generate(`Deck title: ${$('#a-title').value}\n\n${$('#a-desc').value}`);
    const d = { id: 'ai-' + Date.now(), title: $('#a-title').value || 'AI deck', kind: 'ai', js };
    if (!saveDeck(d)) toast('Not saved', 'Browser storage is full; the deck plays but won’t be kept.');
    closeAll(); await loadDeck(frame, d.id);
  } catch (e) { st.textContent = String(e.message || e); t.disabled = false; }
}
function importDeck(f, frame) {
  const r = new FileReader(); r.onload = async () => {
    const d = { id: 'imp-' + Date.now(), title: f.name.replace(/\.html?$/i, ''), kind: 'import', html: r.result };
    if (!saveDeck(d)) toast('Playing, not saved', 'The file is too big to keep in this browser.');
    await loadDeck(frame, d.id);
  }; r.readAsText(f);
}

export function wirePanels(frame) {
  $('#inbox').addEventListener('click', (e) => { const b = e.target.closest('button[data-act]'); if (b) return inboxAct(b); const f = e.target.closest('[data-f]'); if (f) { const [k, v] = f.dataset.f.split(':'); inboxFilter[k] = v; renderInbox(); } if (e.target.closest('[data-close]')) closeAll(); });
  $('#block').addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) blockAct(b); });
  $('#blueprint').addEventListener('click', (e) => { const b = e.target.closest('button[data-act]'); if (b) bpAct(b); else if (e.target.id === 'blueprint') closeAll(); });
  $('#blueprint').addEventListener('change', (e) => { if (e.target.dataset.act === 'pin' && e.target.files[0]) pinFile(e.target.files[0]); });
  $('#decks').addEventListener('click', (e) => { const b = e.target.closest('[data-deck],[data-act=ai],[data-act=menu],[data-act=manage],[data-act=mine],[data-act=give],[data-act=set]'); if (b) decksAct(b, frame); });
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#decks')) $('#decks').classList.remove('open'); });
  $('#decks').addEventListener('change', (e) => { if (e.target.dataset.act === 'import' && e.target.files[0]) importDeck(e.target.files[0], frame); });
  $('#aideck').addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) aiAct(b, frame); });
}
