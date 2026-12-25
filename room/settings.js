// One settings centre for the whole room, plus the search launcher (Ctrl+K).
import { store, MODES, MODE_INFO, blocksFor, saveBlock, saveBlueprint, cfg, saveCfg, DEFAULT_API, isConfigured, getCustom, saveCustom, CUSTOM_DEFAULT,
  saveMode, getApps, saveApps, APPS_DEFAULT, getShelf, saveShelf, getPerf, savePerf, PERF_PRESETS, exportAll, importAll, resetAll, APP, openTarget, lsGet, lsSet, saveFile, SOURCES } from './data.js';
import { BUILT, savedDecks, removeDeck, setOf, nameOf } from './decks.js';
import * as kv from './kv.js';
import * as P from './places.js';
import { flowApp, setFlowApp } from './plan.js';
import { ask, kind, claudeUrl } from './brain.js';
import { createPalette } from './palette.js';
import { mic } from './voice.js';
import { houseTools, houseBrief } from './sheet.js';
import { workBrief } from './brief.js';
import conf from './config.js';
import { look as darkLook, setLook } from './dark.js';
import { setPetFile, dropPetFile } from './pet.js';
import { boards } from './board.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
let H = {};
export function initSettings(hooks) { H = hooks; wire(); }

const TABS = [['look', 'Look'], ['sync', 'Sync'], ['drawers', 'Drawers'], ['bench', 'The four boxes'], ['blueprints', 'Blueprints'], ['apps', 'Apps'], ['shelf', 'Shelf'], ['inbox', 'Inbox'], ['tools', 'AI tools'], ['adapt', 'Adapting'], ['board', 'Whiteboard'], ['perf', 'Performance'], ['app', 'Windows app'], ['backup', 'Backup']];
let tab = 'look', benchMode = 'build';
export function openSettings(t) { if (t) tab = t; H.closePanels?.(); $('#settings').classList.add('on'); render(); if (APP && H.refreshAppCfg) H.refreshAppCfg().then(() => { if ($('#settings.on') && (tab === 'app' || tab === 'inbox')) render(); }); }
export function closeSettings() { $('#settings').classList.remove('on'); }

function render() {
  const el = $('#settings');
  el.innerHTML = `<div class="s-win" role="dialog" aria-label="Settings"><nav>${TABS.map(([k, l]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</nav>
    <section class="s-body">${PAGES[tab]()}</section><button class="s-x" data-act="close" aria-label="Close settings">×</button></div>`;
}
const field = (label, id, v, attrs = '') => `<label>${label}<input id="${id}" value="${esc(v)}" ${attrs}></label>`;
const area = (label, id, v, rows = 3) => `<label>${label}<textarea id="${id}" rows="${rows}">${esc(v)}</textarea></label>`;
const color = (label, id, v) => `<label>${label}<input id="${id}" type="color" value="${esc(v)}"></label>`;
const check = (label, id, on) => `<label class="tg"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}> ${label}</label>`;

const PAGES = {
  look() {
    const c = getCustom();
    return `<h2>Look</h2><p class="dim">Light or dark, the big wall graphics, and how the room behaves.</p>
      <div class="seg" role="group" aria-label="Light or dark">${[['light', 'Light'], ['dark', 'Dark'], ['auto', 'Same as this computer']].map(([k, l]) => `<button type="button" data-act="theme" data-theme="${k}" class="${darkLook() === k ? 'on' : ''}" aria-pressed="${darkLook() === k}">${l}</button>`).join('')}</div>
      <div class="grp">${check('<b>Corner wrap</b> · back-left', 'c-corner', c.corner.on)}${area('Words, one line each', 'c-corner-lines', c.corner.lines.join('\n'))}<div class="row">${color('Colour', 'c-corner-color', c.corner.color)}${color('Letters', 'c-corner-ink', c.corner.ink)}</div></div>
      <div class="grp">${check('<b>Word wall</b> · back-right', 'c-words', c.words.on)}${area('Words, one per line (a dot is added)', 'c-words-lines', c.words.lines.join('\n'), 4)}<div class="row">${color('Letters', 'c-words-ink', c.words.ink)}</div></div>
      <div class="grp">${check('<b>Quote frame</b> · around the aspirations board', 'c-quote', c.quote.on)}${field('Quote', 'c-quote-text', c.quote.text)}${field('By', 'c-quote-by', c.quote.by)}<div class="row">${color('Frame', 'c-quote-color', c.quote.color)}${color('Letters', 'c-quote-ink', c.quote.ink)}</div></div>
      <div class="grp"><label>How much is on your plate?<select id="c-level">${[[1, 'A few things: one task, windows, timer, notes'], [2, 'A fair amount: adds project mats, inbox, closing time'], [3, 'A lot: adds modes, blocks and blueprints']].map(([k, l]) => `<option value="${k}" ${H.level() === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label>Room<select id="c-room">${[['real', 'Wood, light and shadows'], ['lines', 'Blueprint: white lines on blue, easy on the battery']].map(([k, l]) => `<option value="${k}" ${(H.roomLook?.() || 'real') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label>Closing time<select id="c-close">${[['off', 'Never ask'], ...['16:00', '17:00', '18:00', '18:30', '19:00', '20:00', '21:00', '22:00', '23:00'].map((k) => [k, new Date('2026-01-01T' + k).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })])].map(([k, l]) => `<option value="${k}" ${lsGet('closeAt', '18:30') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>${check('A running timer darkens the room and closes the inbox', 'c-dark', lsGet('focusDark', true))}</div>
      <div class="grp"><label>Light<select id="c-light">${[['clock', 'Follows the clock'], ['day', 'Always day, in light mode'], ['night', 'Always night']].map(([k, l]) => `<option value="${k}" ${lsGet('light', 'clock') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label>Scrolling<select id="c-scroll">${[[0.65, 'Slow'], [1, 'Normal'], [1.5, 'Fast'], [2.1, 'Very fast']].map(([k, l]) => `<option value="${k}" ${lsGet('scrollSpeed', 1) === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label>Opening<select id="c-intro">${[['full', 'The full reel, then short the rest of the day'], ['short', 'Always short'], ['off', 'None']].map(([k, l]) => `<option value="${k}" ${lsGet('intro', 'full') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>${check('Show where I left off when Muri opens', 'c-left', lsGet('leftCard', true))}${check('Show a zone’s name when you point at it', 'c-labels', c.labels)}${check('The Muri rug', 'c-rug', c.rug !== false)}${check('Your own 3D model in the room: it floats beside you, carries your letters and today’s first thing, and sleeps while you focus', 'c-pet', lsGet('pet', true) !== false)}${check('Let it fly about the room by itself', 'c-petfly', lsGet('petFly', true) !== false)}<label>Its size<select id="c-petsize">${[[0.5, 'Tiny'], [0.62, 'Small'], [0.8, 'Medium'], [0.98, 'As big as a chair']].map(([k, l]) => `<option value="${k}" ${(lsGet('petSize', 0) || 0.62) === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label><div class="acts"><label class="btn sm">Add a 3D model (.glb)<input type="file" accept=".glb" data-act="petfile" hidden></label><button class="btn sm" data-act="pet-back">${conf.pet ? 'The one it came with' : 'Take it out'}</button></div>${check('Room moves gently with the mouse', 'c-parallax', c.parallax)}</div>
      <div class="acts"><button class="btn pri" data-act="save-look">Apply</button><button class="btn" data-act="reset-look">Back to default</button></div>`;
  },
  drawers() {
    const n = lsGet('drawerCount', 3) === 4 ? 4 : 3, ids = H.drawers(), all = P.works().filter((r) => !r.special);
    return `<h2>Drawers</h2><p class="dim">What lives under the bench. Pull a drawer and its mat rolls out. What lies on the mat is in the project itself, under “When it rolls out”.</p>
      <div class="grp"><label>How many<select id="dr-n"><option value="3" ${n === 3 ? 'selected' : ''}>Three</option><option value="4" ${n === 4 ? 'selected' : ''}>Four</option></select></label>${Array.from({ length: n }, (_, i) => `<label>${['First', 'Second', 'Third', 'Fourth'][i]} drawer<select id="dr-${i}">${all.map((r) => `<option value="${esc(r.id)}" ${ids[i] === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></label>`).join('')}${check('Always keep these. Other projects roll out without taking a drawer', 'dr-pin', lsGet('drawersPinned', false))}</div>
      <div class="acts"><button class="btn pri" data-act="save-drawers">Save</button></div>`;
  },
  bench() {
    const rows = blocksFor(benchMode), mine = lsGet('modes', {})[benchMode] || {};
    return `<h2>The four boxes</h2><p class="dim">Give each box your own name and up to three things you are doing in it. The keys on the bench swap between them. ${store.live ? 'Saved to Supabase.' : 'Saved in this browser until the inbox service is connected.'}</p>
      <div class="seg">${MODES.map((m) => `<button data-bm="${m}" class="${m === benchMode ? 'on' : ''}" style="--c:${MODE_INFO[m].color}">${MODE_INFO[m].label}</button>`).join('')}</div>
      <div class="grp"><div class="row">${field('Its name', 'bm-label', mine.label || MODE_INFO[benchMode].label, 'maxlength="10"')}${field('In a few words', 'bm-sub', MODE_INFO[benchMode].sub, 'maxlength="20"')}</div></div>
      ${rows.map((b) => `<div class="grp blk" data-slot="${b.slot}"><div class="row3">${field('Project', 'b-org-' + b.slot, b.org)}${field('Title', 'b-title-' + b.slot, b.title)}<label>State<select id="b-state-${b.slot}">${['running', 'needs_you', 'idle', 'done'].map((s) => `<option value="${s}" ${b.state === s ? 'selected' : ''}>${s.replace('_', ' ')}</option>`).join('')}</select></label></div>
        <div class="row">${field('Next action', 'b-next-' + b.slot, b.next_action)}${field('Progress %', 'b-prog-' + b.slot, Math.round((b.progress || 0) * 100), 'type="number" min="0" max="100"')}</div>
        ${area('Opens: one per line, “label | folder, file, app or link”', 'b-opens-' + b.slot, (b.opens || []).map((o) => o.label + ' | ' + o.target).join('\n'), 2)}</div>`).join('')}
      <div class="acts"><button class="btn pri" data-act="save-bench">Save ${MODE_INFO[benchMode].label} blocks</button></div>`;
  },
  blueprints() {
    flowApp().then((h) => { const e = $('#fb-st'); if (e) e.textContent = h ? 'The diagram app is here and runs on every blueprint.' : 'Add your diagram app file once and it runs on every blueprint.'; });
    return `<h2>Blueprints</h2><p class="dim">One roll in the crate per blueprint. Click a roll on the bench: it unrolls and the diagram app runs on the paper. Each blueprint keeps its own drawing.</p>
      <div class="grp"><p class="dim" id="fb-st">Checking the diagram app…</p>${check('Blueprint colours (off: the app’s own look)', 'fb-paper', lsGet('fb.paper', true))}<button class="btn" data-act="fb-all">Open the diagram app</button><label class="btn">Choose a the diagram app file<input type="file" accept=".html,text/html" data-act="fbfile" hidden></label></div>
      ${store.blueprints.map((p, i) => `<div class="grp" data-bp="${i}"><div class="row">${field('Title', 'p-title-' + i, p.title)}${field('Project', 'p-project-' + i, p.project)}</div>${field('Note', 'p-note-' + i, p.note)}${area('Mermaid', 'p-mm-' + i, p.mermaid, 3)}<div class="acts"><button class="btn" data-act="bp-del" data-i="${i}">Remove</button></div></div>`).join('')}
      <div class="acts"><button class="btn" data-act="bp-add">Add a blueprint</button><button class="btn pri" data-act="save-bp">Save blueprints</button></div>`;
  },
  sync() {
    const t = kv.status; const line = { claude: 'Your projects, whiteboards, blueprints and shelf are in your private space on this page. Open the page on your phone or laptop, signed in to Claude, and they’re there.', supabase: 'Signed in as ' + esc(kv.signedIn()) + '. Everything is kept in your own Supabase project.', local: 'Everything is on this device only.' }[t.kind];
    return `<h2>Sync</h2><p class="dim">${line}</p>
      <div class="grp"><p><b class="${t.state === 'error' ? 'bad' : t.kind === 'local' ? '' : 'ok'}">${t.state === 'error' ? 'Problem' : t.state === 'saving' ? 'Saving…' : t.kind === 'local' ? 'Not syncing' : 'In sync'}</b> ${esc(t.msg)}</p>${t.kind === 'supabase' ? '<button class="btn" data-act="sign-out">Sign out</button>' : ''}</div>
      ${kv.canSignIn && t.kind !== 'supabase' ? `<form class="grp" data-f="signin"><h3>Sign in</h3><p class="dim">Only the workspace owner can open this room.</p><label>Email<input id="si-email" type="email" autocomplete="username" required></label><label>Password<input id="si-pass" type="password" autocomplete="current-password" required></label><div class="acts"><button class="btn pri">Sign in</button><span class="bad" id="si-err"></span></div></form>` : ''}
      ${t.kind === 'claude' ? '<p class="dim">The page itself is shared by link, but nobody else can see what you write in it.</p>' : ''}`;
  },
  apps() {
    const apps = getApps();
    return `<h2>Apps</h2><p class="dim">What the search (Ctrl+K) can launch. A target can be an app, a folder, a file or a link. ${APP ? 'Launching works here.' : 'Apps and folders launch from the desktop app; links work anywhere.'}</p>
      <div class="tbl">${apps.map((a, i) => `<div class="row3 app" data-i="${i}">${field('Name', 'a-name-' + i, a.name)}${field('Target', 'a-target-' + i, a.target)}${field('Modes', 'a-modes-' + i, a.modes, 'placeholder="build sell"')}<button class="btn sm" data-act="app-test" data-i="${i}">Open</button><button class="btn sm" data-act="app-del" data-i="${i}" aria-label="Remove ${esc(a.name)}">×</button></div>`).join('')}</div>
      <div class="acts"><button class="btn" data-act="app-add">Add an app</button><button class="btn pri" data-act="save-apps">Save apps</button><button class="btn" data-act="apps-default">Back to the default list</button></div>`;
  },
  shelf() {
    const m = getShelf();
    return `<h2>Shelf</h2><p class="dim">What each finished work, left-off project and hobby on the shelves opens when you click it: a folder, a file, an app or a link.</p>
      <div class="grp">${Object.entries(m).map(([k, t], i) => `<div class="row" style="grid-template-columns:200px 1fr auto;align-items:end"><b style="padding-bottom:18px">${esc(k)}</b>${field('Opens', 'sh-' + i, t, 'data-k="' + esc(k) + '" placeholder="C:\\Projects\\…  or  https://…"')}<button class="btn sm" data-act="shelf-test" data-i="${i}">Open</button></div>`).join('')}</div>
      <div class="acts"><button class="btn pri" data-act="save-shelf">Save</button></div>`;
  },
  inbox() {
    const c = cfg(); const ing = DEFAULT_API.replace('bench-api', 'bench-ingest');
    return `<h2>Inbox</h2><p class="dim">Letters can come from an inbox service of your own: docs/INBOX.md has the four calls it needs. ${store.live ? '<b class="ok">Connected.</b>' : store.error ? '<b class="bad">Not connected:</b> ' + esc(store.error) : 'Not connected yet. Showing sample items.'}</p>
      <div class="grp">${field('bench-api address', 's-api', c.api)}${field('Bench API key', 's-key', c.key, 'type="password" autocomplete="off" placeholder="the BENCH_API_KEY you set in Supabase"')}
      <div class="acts"><button class="btn pri" data-act="save-inbox">Save and connect</button></div></div>
      <div class="grp"><h3>Sending things in</h3><p class="dim">Anything can drop a sheet into the tray with one POST:</p>
      <pre>POST ${esc(ing)}
x-bench-key: &lt;BENCH_INGEST_KEY&gt;
{"source":"whatsapp","sender":"…","title":"…","body":"…"}</pre>
      <p class="dim">Sources: ${Object.keys(SOURCES).join(', ')}. Mode, pile and urgency are filled in for you. Gmail and Zoho are pulled by <code>bench-mail-pull</code> once their keys are set; GitHub can post here as a webhook.</p>
      <button class="btn" data-act="copy" data-v="${esc(ing)}">Copy the address</button></div>
      ${APP ? `<div class="grp"><h3>Downloads</h3>${check('Add new files in Downloads to the tray', 's-dl', !!H.appCfg?.()?.watchDownloads)}${field('Ingest key, so new files also reach Supabase (optional)', 's-ingest', '', 'type="password" autocomplete="off" placeholder="' + (H.appCfg?.()?.hasIngestKey ? 'saved · type to replace' : 'BENCH_INGEST_KEY') + '"')}<div class="acts"><button class="btn" data-act="save-dl">Save</button></div></div>` : ''}`;
  },
  board() {
    const c = cfg(); const decks = [...BUILT, ...savedDecks()];
    return `<h2>Whiteboard</h2><p class="dim">Decks the board can play. Import any deck built with the whiteboard-deck skill, or write one with AI from the board. New version, beside a deck’s name, has AI build v2 of it and keeps the old one.</p>
      <div class="grp">${decks.map((d) => `<div class="li"><b>${esc(nameOf(d))}</b><span class="dim">${{ live: 'live from your bench', file: 'built in', import: 'imported', ai: 'written with AI' }[d.kind]}${setOf(d.id) ? ' · ' + esc(setOf(d.id)) : ''}</span>${d.kind === 'import' || d.kind === 'ai' ? `<button class="btn sm" data-act="deck-del" data-id="${esc(d.id)}">Remove</button>` : ''}</div>`).join('')}</div>
      <div class="grp"><h3>AI for decks and films</h3><div class="row"><label>Provider<select id="s-prov"><option value="claude" ${c.aiProvider === 'claude' ? 'selected' : ''}>Claude</option><option value="gemini" ${c.aiProvider === 'gemini' ? 'selected' : ''}>Gemini</option><option value="openrouter" ${c.aiProvider === 'openrouter' ? 'selected' : ''}>OpenRouter</option></select></label>${field('Model (optional)', 's-model', c.aiModel, 'placeholder="gemini-2.5-pro"')}</div>
      ${field('API key', 's-ai', c.aiKey, 'type="password" autocomplete="off"')}<p class="dim">Keys stay on this computer. For Claude, make one at platform.claude.com.</p><div class="acts"><button class="btn pri" data-act="save-ai">Save</button></div></div>`;
  },
  perf() {
    const p = getPerf();
    return `<h2>Performance</h2><p class="dim">The room only draws when something moves, so it costs nothing while you work in other windows. These set how good each frame looks.</p>
      <div class="seg big">${Object.entries(PERF_PRESETS).map(([k, v]) => `<button data-preset="${k}" class="${p.preset === k ? 'on' : ''}"><b>${v.label}</b><span>${k === 'auto' ? (p.preset === 'auto' ? 'now ' + PERF_PRESETS[p.runs].label.toLowerCase() : 'by charger') : k === 'battery' ? 'lowest power' : k === 'balanced' ? 'steady' : 'sharpest, soft glow'}</span></button>`).join('')}</div>
      <div class="grp">${check('Soft contact shadows (ambient occlusion)', 'p-ao', p.ao)}${check('Window glow (bloom)', 'p-bloom', p.bloom)}${check('Smooth edges (anti-aliasing)', 'p-msaa', p.msaa > 0)}
      <label>Resolution <output id="p-scale-v">${Math.round(p.scale * 100)}%</output><input id="p-scale" type="range" min="0.5" max="2" step="0.25" value="${p.scale}"></label>
      <label>Shadow detail<select id="p-shadow">${[1024, 2048, 4096].map((s) => `<option ${p.shadow === s ? 'selected' : ''} value="${s}">${s === 1024 ? 'Low' : s === 2048 ? 'Medium' : 'High'}</option>`).join('')}</select></label>
      <p class="dim">While the camera moves, contact shadows and glow pause, then one sharp frame is drawn when it stops.</p></div>
      <div class="acts"><button class="btn pri" data-act="save-perf">Apply</button></div>`;
  },
  adapt() {
    const g = lsGet('adapt', {}), m = lsGet('moves', { at: 0, rooms: {} }), l = P.works().map((r) => ({ r, n: (m.rooms[r.id]?.n7 || 0), c: m.rooms[r.id]?.c7 || 0 })).filter((x) => x.n || x.c).sort((a, b) => b.n + b.c * 4 - a.n - a.c * 4).slice(0, 6);
    return `<h2>Adapting</h2><p class="dim">Muri picks today’s three things from what’s due, what matters and what’s moving. Now and then it writes you a letter with one suggestion. It never changes anything by itself.</p>
      <div class="grp">${check('<b>Look at my project folders</b> · names, dates and commit titles, never what’s inside', 'ad-folders', g.folders !== false)}${check('<b>Letters with a suggestion</b> · three at most, answered with yes, no or not now', 'ad-letters', g.letters !== false)}${check('<b>A letter each Sunday</b> · what moved, what stood still, what’s coming', 'ad-sunday', g.sunday !== false)}<div class="acts"><button class="btn pri" data-act="save-adapt">Save</button><button class="btn" data-act="week-now">Write the week’s letter now</button></div></div>
      ${APP?.activity ? `<div class="grp"><h3>This week</h3>${l.length ? l.map((x) => `<div class="li"><b>${esc(x.r.name)}</b><span class="dim">${[x.n && x.n + ' files changed', x.c && x.c + ' commits'].filter(Boolean).join(', ')}</span></div>`).join('') : '<p class="dim">' + (m.at ? 'Nothing changed in your project folders this week.' : 'Muri looks a minute after it opens, then every half hour.') + '</p>'}</div>` : ''}`;
  },
  tools() { // one brief for every AI tool
    const a = H.appCfg?.() || {}, n = P.works().filter((r) => r.state !== 'done' && r.floor !== 'archive').length;
    return `<h2>AI tools</h2><p class="dim">One brief of all your work, so you never explain it again. It holds what, why, what’s next and where the files are, for ${n} projects. No messages, no keys.</p>
      ${APP?.brief ? `<div class="grp"><h3>A file they can all read</h3><p class="dim">${a.briefDir ? `Muri keeps <b>WORK.md</b> up to date in <b>${esc(a.briefDir)}</b>. Point Claude, Cursor or any other tool at that folder.` : 'Choose a folder, and Muri keeps <b>WORK.md</b> up to date in it.'}</p><p class="dim">When a tool finishes something it adds a line to <b>WORK-UPDATES.md</b>. That line comes to your inbox as a letter, and nothing changes until you say yes.</p><div class="acts"><button class="btn pri" data-act="brief-dir">${a.briefDir ? 'Another folder' : 'Choose the folder'}</button>${a.briefDir ? '<button class="btn" data-act="brief-off">Stop</button>' : ''}</div></div>` : ''}
      <div class="grp"><h3>For a chat</h3><p class="dim">Paste it at the start of a new chat.</p><div class="acts"><button class="btn${APP?.brief ? '' : ' pri'}" data-act="brief-copy">Copy the brief</button><button class="btn" data-act="brief-save">Save as a file</button></div></div>`;
  },
  app() {
    if (!APP) return `<h2>Desktop app</h2><p class="dim">You're viewing the room in a browser. The Muri app for Windows makes the room your real desktop, with no Lively: it sits where your desktop icons were, shows your Desktop files, opens your real apps and folders, adds new downloads to the tray and starts with Windows.</p>
      <div class="grp"><h3>Install</h3><ol class="dim"><li>Open the <code>muri</code> folder.</li><li>Double-click <b>START-ROOM.bat</b>. The first run installs it (about 2 minutes).</li><li>Press <b>Ctrl+Alt+Space</b> any time to bring the room forward.</li></ol></div>`;
    const a = H.appCfg?.() || {};
    return `<h2>Desktop app</h2><p class="dim">Muri ${esc(a.version || '')} · Ctrl+Alt+K opens search from anywhere. Right-click the room for the desktop menu.</p>
      <div class="grp">${check('<b>Use the room as my desktop</b> · it sits where your desktop icons were, stays on Win+D and has no taskbar button. Your Desktop files are in the Desktop drawer (D).', 'x-desk', a.desktopMode)}
      <p class="dim">${a.desktopMode ? (a.attached ? 'The room is your desktop now.' : 'The room couldn’t join the Windows desktop, so it’s running as a window.') : 'The room runs as a normal window.'} Ctrl+Alt+Space works like Win+D: it shows the room, press again to bring your windows back.</p></div>
      <div class="grp">${check('Start with Windows', 'x-login', a.startAtLogin)}<div class="row3">${field('Show the room', 'x-hotkey', a.hotkey || 'Control+Alt+Space')}${field('Find anything', 'x-find', a.findKey || 'Control+Alt+K')}${field('Save a thought', 'x-note', a.noteKey || 'Control+Alt+N')}</div><p class="dim">These work in every program. ${a.indexed ? Number(a.indexed).toLocaleString() + ' files and folders are in the search.' : 'The file list is being read for the first time.'} <button class="lnk" data-act="reindex">Read it again</button></p>
      ${a.winKey ? `<h3>The Windows key and the Copilot key</h3><div class="row3 two">${keyPick('Windows key', 'k-win', a.winKey, 1)}${keyPick('Pressed twice', 'k-win2', a.winTwice)}${keyPick('Copilot key', 'k-cop', a.copilotKey, 1)}${keyPick('Pressed twice', 'k-cop2', a.copilotTwice)}</div><p class="dim">${a.keysState === 'error' ? 'Muri couldn’t watch the keys on this computer, so they work as before. An antivirus program can cause this.' : 'Win+E, Win+Shift+S and the others stay as they are. Ctrl+Esc opens Start.'} The second press only counts when the key opens Muri.</p>` : ''}
      ${check('Send the room back when I open an app from it', 'x-hide', a.hideOnLaunch)}
      ${check('Pictures of my open windows in the box. They stay in memory on this laptop.', 'x-pics', a.linePics)}${check('Look for a new Muri once a day', 'x-up', a.lookForUpdates)}
      <div class="acts"><button class="btn pri" data-act="save-app">Save</button><button class="btn" data-act="do-checkup">Check-up</button><button class="btn" data-act="app-folder">Open the data folder</button><button class="btn" data-act="app-quit">Quit the app</button></div></div>`;
  },
  backup() {
    return `<h2>Backup</h2><p class="dim">Everything you changed here (walls, apps, blocks, blueprints, decks, photos, keys) is kept on this computer. Save a copy or move it to another computer.</p>
      <div class="grp"><div class="acts"><button class="btn pri" data-act="export">${APP ? 'Save a backup file' : 'Copy backup to clipboard'}</button><label class="btn">Restore from a file<input type="file" accept=".json,application/json" data-act="import" hidden></label></div></div>
      <div class="grp"><h3>Start over</h3><p class="dim">Clears every setting, photo and saved deck in this room. Your Supabase data stays.</p><button class="btn danger" data-act="reset-all">Reset the room…</button></div>`;
  },
};

const KEY_DOES = [['windows', 'As Windows does it'], ['find', 'Search'], ['apps', 'All my apps'], ['room', 'The room, and back'], ['note', 'Save a thought'], ['say', 'Say a thought'], ['pet', 'My companion'], ['claude', 'Claude'], ['nothing', 'Nothing']];
const keyPick = (l, id, now, own) => `<label>${l}<select id="${id}">${KEY_DOES.filter(([k]) => own || k !== 'windows').map(([k, n]) => `<option value="${k}"${k === now ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`;
async function act(t) {
  const a = t.dataset.act; const v = (id) => $('#' + id)?.value ?? ''; const c = (id) => !!$('#' + id)?.checked;
  const lines = (id) => v(id).split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 6);
  const done = (msg, sub = '') => H.toast(msg, sub);
  try {
    if (a === 'close') return closeSettings();
    if (a === 'sign-out') { kv.signOut(); return render(); }
    if (a === 'copy') { try { await navigator.clipboard.writeText(t.dataset.v); done('Copied'); } catch (e) { done('Copy refused', t.dataset.v); } return; }
    if (a === 'save-look' || a === 'reset-look') {
      const cur = getCustom();
      const n = a === 'reset-look' ? JSON.parse(JSON.stringify(CUSTOM_DEFAULT)) : { ...cur,
        corner: { on: c('c-corner'), lines: lines('c-corner-lines'), color: v('c-corner-color'), ink: v('c-corner-ink') },
        words: { on: c('c-words'), lines: lines('c-words-lines'), ink: v('c-words-ink') },
        quote: { on: c('c-quote'), text: v('c-quote-text'), by: v('c-quote-by'), color: v('c-quote-color'), ink: v('c-quote-ink') },
        rug: c('c-rug'), labels: c('c-labels'), parallax: c('c-parallax') };
      if (a === 'save-look') { lsSet('closeAt', v('c-close')); lsSet('focusDark', c('c-dark')); lsSet('level', Number(v('c-level'))); H.levelChanged(); H.dayChanged(); if (v('c-room') !== H.roomLook()) { saveCustom(n); return H.act(['look', v('c-room')]); } lsSet('light', v('c-light')); lsSet('scrollSpeed', Number(v('c-scroll')) || 1); lsSet('intro', v('c-intro')); lsSet('leftCard', c('c-left')); H.petChanged(c('c-pet'), c('c-petfly'), Number(v('c-petsize'))); } saveCustom(n); H.customChanged(); H.lightChanged(); render(); return done('Look updated');
    }
    if (a === 'save-adapt') { lsSet('adapt', { folders: c('ad-folders'), letters: c('ad-letters'), sunday: c('ad-sunday') }); H.adaptNow?.(); return done('Saved'); } if (a === 'week-now') { H.closePanels(); return H.act(['week']); }
    if (a === 'theme') { setLook(t.dataset.theme); return render(); }
    if (a === 'pet-back') { await dropPetFile(); H.petChanged(); return done(conf.pet ? 'Back again' : 'Taken out'); }
    if (a === 'brief-copy') { try { await navigator.clipboard.writeText(workBrief()); return done('Copied', 'Paste it into any AI chat.'); } catch (e) { return done('Couldn’t copy', 'Save it as a file instead.'); } }
    if (a === 'brief-save') { await saveFile('WORK.md', workBrief(), 'text/markdown'); return; }
    if (a === 'brief-dir' || a === 'brief-off') { const r = await APP.briefFolder(a === 'brief-off'); if (!r.ok) return r.error ? done('Not changed', r.error) : undefined; await H.refreshAppCfg(); H.briefNow?.(true); return render(); }
    if (a === 'save-drawers') { const n = Number(v('dr-n')), was = lsGet('drawerCount', 3), ids = [...new Set([0, 1, 2, 3].map((i) => v('dr-' + i)).filter(Boolean))].slice(0, n); lsSet('drawerCount', n); lsSet('drawers', ids); lsSet('drawersPinned', c('dr-pin')); if (n !== was) return H.act(['again']); H.drawersChanged(); return done('Drawers saved'); }
    if (a === 'save-bench') {
      saveMode(benchMode, { label: v('bm-label').trim(), sub: v('bm-sub').trim() }); H.modesChanged();
      for (const b of blocksFor(benchMode)) {
        const s = b.slot;
        await saveBlock({ ...b, org: v('b-org-' + s), title: v('b-title-' + s) || 'Untitled', state: v('b-state-' + s), next_action: v('b-next-' + s),
          progress: Math.min(1, Math.max(0, Number(v('b-prog-' + s)) / 100)), opens: v('b-opens-' + s).split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((p) => p[0] && p[1]).map(([label, target]) => ({ label, target })) });
      }
      H.blocksChanged(); return done(MODE_INFO[benchMode].label + ' blocks saved');
    }
    if (a === 'fb-all') { H.closePanels(); return H.act(['plan', 'all']); }
    if (a === 'bp-add') { store.blueprints.push({ id: 'b' + Date.now(), title: 'New blueprint', project: '', link: '', note: '', mermaid: '' }); return render(); }
    if (a === 'bp-del') { store.blueprints.splice(Number(t.dataset.i), 1); lsSet('blueprints', store.blueprints); H.blueprintsChanged(); return render(); }
    if (a === 'save-bp') {
      for (let i = 0; i < store.blueprints.length; i++) await saveBlueprint({ ...store.blueprints[i], title: v('p-title-' + i) || 'Untitled', project: v('p-project-' + i), note: v('p-note-' + i), mermaid: v('p-mm-' + i) });
      if (c('fb-paper') !== lsGet('fb.paper', true)) { lsSet('fb.paper', c('fb-paper')); H.flowChanged(true); } H.blueprintsChanged(); return done('Blueprints saved');
    }
    if (a === 'app-add') { const apps = readApps(); apps.push({ name: 'New app', target: '', modes: '' }); saveApps(apps); return render(); }
    if (a === 'app-del') { const apps = readApps(); apps.splice(Number(t.dataset.i), 1); saveApps(apps); return render(); }
    if (a === 'app-test') { const r = await openTarget(v('a-target-' + t.dataset.i)); return r.ok ? done('Opened') : done('Not opened', r.msg); }
    if (a === 'save-apps') { saveApps(readApps()); return done('Apps saved'); }
    if (a === 'apps-default') { saveApps(APPS_DEFAULT.map((x) => ({ ...x }))); return render(); }
    if (a === 'shelf-test') { const r = await openTarget(v('sh-' + t.dataset.i)); return r.ok ? done('Opened') : done('Not opened', r.msg); }
    if (a === 'save-shelf') { const m = {}; document.querySelectorAll('#settings [data-k]').forEach((i) => { m[i.dataset.k] = i.value.trim(); }); saveShelf(m); return done('Shelf saved'); }
    if (a === 'save-inbox') { saveCfg({ ...cfg(), api: v('s-api').trim() || DEFAULT_API, key: v('s-key').trim() }); await H.refresh(true); render(); return done(store.live ? 'Connected' : 'Not connected', store.live ? 'Inbox and blocks are live.' : store.error || 'Check the key.'); }
    if (a === 'save-dl') { const p = { watchDownloads: c('s-dl') }; if (v('s-ingest').trim()) p.ingestKey = v('s-ingest').trim(); await H.setAppCfg(p); render(); return done('Saved'); }
    if (a === 'save-ai') { saveCfg({ ...cfg(), aiProvider: v('s-prov'), aiModel: v('s-model').trim(), aiKey: v('s-ai').trim() }); return done('Saved'); }
    if (a === 'deck-del') { removeDeck(t.dataset.id); return render(); }
    if (a === 'save-perf') {
      const now = getPerf(); const p = { preset: now.preset === 'auto' ? now.runs : now.preset, ao: c('p-ao'), bloom: c('p-bloom'), msaa: c('p-msaa') ? 4 : 0, scale: Number(v('p-scale')), shadow: Number(v('p-shadow')) };
      savePerf(p); H.perfChanged(); return done('Performance applied');
    }
    if (a === 'reindex') { APP.rebuildIndex(); return H.toast('Reading your files', 'New ones show up in a minute.'); }
    if (a === 'save-app') { const r = await H.setAppCfg({ desktopMode: c('x-desk'), startAtLogin: c('x-login'), hotkey: v('x-hotkey').trim() || 'Control+Alt+Space', findKey: v('x-find').trim() || 'Control+Alt+K', noteKey: v('x-note').trim() || 'Control+Alt+N', hideOnLaunch: c('x-hide'), linePics: c('x-pics'), lookForUpdates: c('x-up'), ...($('#k-win') ? { winKey: v('k-win'), winTwice: v('k-win2'), copilotKey: v('k-cop'), copilotTwice: v('k-cop2') } : {}) }); render(); return r?.hotkeyError ? done('Hotkey not available', r.hotkeyError) : done('Saved'); }
    if (a === 'do-checkup') { closeSettings(); return H.act(['checkup']); }
    if (a === 'app-folder') return APP?.openDataFolder();
    if (a === 'app-quit') return APP?.quit();
    if (a === 'export') { const json = JSON.stringify(exportAll()); if (APP) { const r = await APP.saveBackup(json); return r?.ok ? done('Backup saved', r.path) : done('Not saved', r?.error || ''); } try { await navigator.clipboard.writeText(json); done('Backup copied', 'Paste it into a .json file to keep it.'); } catch (e) { done('Copy refused'); } return; }
    if (a === 'reset-all') {
      if (t.dataset.sure !== '1') { t.dataset.sure = '1'; t.textContent = 'Click again to clear everything'; return; }
      resetAll(); location.reload();
    }
  } catch (e) { done('Something went wrong', String(e.message || e)); }
}
function readApps() { return [...document.querySelectorAll('#settings .app')].map((r) => { const i = r.dataset.i; return { name: $('#a-name-' + i).value, target: $('#a-target-' + i).value, modes: $('#a-modes-' + i).value }; }); }

function wire() {
  const el = $('#settings');
  el.addEventListener('click', (e) => {
    if (e.target === el) return closeSettings();
    const tb = e.target.closest('[data-tab]'); if (tb) { tab = tb.dataset.tab; return render(); }
    const bm = e.target.closest('[data-bm]'); if (bm) { benchMode = bm.dataset.bm; return render(); }
    const pr = e.target.closest('[data-preset]'); if (pr) { savePerf({ preset: pr.dataset.preset }); H.perfChanged(); render(); return H.toast(PERF_PRESETS[pr.dataset.preset].label + ' quality'); }
    const b = e.target.closest('[data-act]'); if (b && b.tagName !== 'INPUT') act(b);
  });
  el.addEventListener('input', (e) => { if (e.target.id === 'p-scale') $('#p-scale-v').textContent = Math.round(e.target.value * 100) + '%'; });
  el.addEventListener('change', (e) => {
    if (e.target.dataset.act === 'petfile' && e.target.files[0]) { setPetFile(e.target.files[0]).then(async () => { H.petChanged(true); const ok = await H.petChanged(); render(); if (!ok) throw new Error('That model can’t be opened. Try another .glb file.'); H.toast('Your 3D model is in the room', 'Tap it, or turn it off in Settings, Look.'); }).catch((x) => H.toast('Not added', x.message)); }
    if (e.target.dataset.act === 'fbfile' && e.target.files[0]) { e.target.files[0].text().then(setFlowApp).then(() => { H.flowChanged(); H.toast('The diagram app added', 'It runs on every blueprint now.'); render(); }).catch((x) => H.toast('Not added', x.message)); return; }
    if (e.target.dataset.act !== 'import' || !e.target.files[0]) return;
    const r = new FileReader(); r.onload = () => { try { const n = importAll(JSON.parse(r.result)); H.toast('Restored ' + n + ' settings', 'Reloading…'); setTimeout(() => location.reload(), 900); } catch (err) { H.toast('That file isn’t a room backup'); } }; r.readAsText(e.target.files[0]);
  });
  el.addEventListener('submit', async (e) => { if (e.target.dataset.f !== 'signin') return; e.preventDefault(); const er = $('#si-err'); er.textContent = 'Signing in…'; try { await kv.signIn($('#si-email').value.trim(), $('#si-pass').value); await H.refresh(true); render(); H.toast('Signed in', 'Your room follows you now.'); } catch (x) { er.textContent = x.message; } });
  kv.onStatus(() => { if ($('#settings.on') && tab === 'sync' && !$('#si-pass')?.value) render(); });
  // the search box: rows and ranking live in palette.js
  const pal = $('#palette'), list = $('#pal-list'), answer = $('#pal-a'), inp = $('#pal-q');
  async function concierge(q) { // Claude knows your projects and can change them, stick notes and take you places
    if (!q) return; list.hidden = true; answer.hidden = false; const sys = 'You are the assistant inside this person’s 3D room, which is their computer desktop. It holds their projects, each with a state, a next step and a note of where they stopped. Answer in at most 90 words of plain text, no markdown. Use the tools when they ask you to change something or go somewhere; never invent facts about their projects.\n\nPROJECTS NOW\n' + houseBrief();
    if ((await kind()) === 'none') { closePalette(); openTarget(claudeUrl(sys + '\n\nQUESTION\n' + q)); return; }
    answer.textContent = 'Thinking…'; try { const t = await ask(q, { system: sys, tools: houseTools(), onText: (x) => { answer.textContent = x; } }); answer.textContent = t || 'Done.'; } catch (x) { answer.textContent = x.message; }
  }
  const P_ = createPalette({ box: $('#palette .box'), input: inp, list, answer, H: { act: (a) => H.act(a), toast: H.toast, boards, ask: concierge, close: closePalette, saved: () => closePalette(),
    extra: () => [...(H.desktopFiles?.() || []).map((f) => ({ k: f.dir ? 'Folder' : 'File', t: f.name, s: 'Desktop', icon: f.icon, path: f.path, act: ['open', f.path], w: 6 })), ...TABS.map(([k, l]) => ({ k: 'Settings', t: l, act: ['settings', k] }))] } });
  pal.addEventListener('click', (e) => { if (e.target === pal) closePalette(); }); $('#pal-save').addEventListener('click', () => { if (inp.value.trim()) H.act(['thought', inp.value.trim()]); closePalette(); });
  mic($('#pal-mic'), inp, { say: H.toast }); window.openPalette = (m) => { pal.classList.add('on'); P_.open(m); };
}
export function closePalette() { $('#palette').classList.remove('on'); $('#pal-q').blur(); }
export function openPalette(m = 'find') { window.openPalette(m); }
