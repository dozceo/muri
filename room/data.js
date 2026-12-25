// Bench data: inbox items, mode blocks and blueprints.
// Live from an inbox service of your own when its address and key are set in Settings; otherwise sample data,
// with your edits kept in this browser.

import * as kv from './kv.js';
import conf from './config.js';
import { gmail, gmailOn } from './feeds.js';
import * as TH from './thoughts.js';
import * as SUG from './suggest.js';

export const MODES = ['build', 'sell', 'create', 'ops'];
export const MODE_INFO = {
  build: { label: 'BUILD', sub: 'code · ship', color: '#2FB5A3' },
  sell: { label: 'SELL', sub: 'call · close', color: '#6E8EE8' },
  create: { label: 'CREATE', sub: 'shoot · cut', color: '#E0607E' },
  ops: { label: 'OPS', sub: 'plan · hire', color: '#C9A456' },
};
// The four boxes can carry your own names; what they are for stays the same underneath.
const MODE_FIRST = JSON.parse(JSON.stringify(MODE_INFO));
export function loadModes() { const s = lsGet('modes', {}); for (const m of MODES) { const o = s[m] || {}; Object.assign(MODE_INFO[m], MODE_FIRST[m], o.label ? { label: String(o.label).toUpperCase().slice(0, 10) } : {}, o.sub ? { sub: String(o.sub).slice(0, 20) } : {}); } }
export function saveMode(m, patch) { lsSet('modes', { ...lsGet('modes', {}), [m]: { ...(lsGet('modes', {})[m] || {}), ...patch } }); loadModes(); }
export const SOURCES = {
  whatsapp: { label: 'WhatsApp', color: '#25A366' },
  gmail: { label: 'Gmail', color: '#D6453A' },
  zoho: { label: 'Zoho Mail', color: '#E08A1E' },
  github: { label: 'GitHub', color: '#3C3F45' },
  deploy: { label: 'Deploy', color: '#7A57C8' },
  app: { label: 'Your app', color: '#2B6FD9' },
  calls: { label: 'Calls', color: '#1F8F86' },
  file: { label: 'Downloads', color: '#8C7A5C' },
  thought: { label: 'Thought', color: '#1D2730' },
  muri: { label: 'Letter', color: '#D8262C' },
  tool: { label: 'Your AI tools', color: '#6B3FD4' },
  other: { label: 'Other', color: '#8A8F96' },
};
export const KINDS = { reply: 'Reply', do: 'Do', read: 'Read' };

const LS = 'muri.bench.';
export function lsGet(k, d) { try { const v = localStorage.getItem(LS + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
// These follow you between devices (see kv.js); the rest stay on this device.
const SYNCED = ['custom', 'shelf', 'blocks', 'blueprints', 'done', 'light', 'today', 'todayLog', 'modes', 'deckSets', 'ledger', 'sug', 'sugSaid', 'adapt', 'lib', 'films', 'filmBrands'];
export function lsSet(k, v) { let ok = true; try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (e) { ok = false; } if (SYNCED.includes(k)) kv.set('set-' + k, v); return ok; }
export function fromSync(key, v) { if (!key.startsWith('set-')) return false; try { localStorage.setItem(LS + key.slice(4), JSON.stringify(v)); } catch (e) { /* full */ } return true; }

loadModes();
export const DEFAULT_API = ''; // an inbox service of your own, if you have one (see docs/INBOX.md)
export function cfg() { return { api: DEFAULT_API, key: '', aiProvider: 'gemini', aiKey: '', aiModel: '', ...lsGet('cfg', {}) }; }
export function saveCfg(c) { lsSet('cfg', c); }

const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString();
const SAMPLE_ITEMS = [
  { id: 's1', source: 'whatsapp', sender: 'City Bakery', title: 'Can we start on Monday?', body: 'They want the starter plan and ask if the menu can go online too.', mode: 'sell', kind: 'reply', priority: 3, received_at: ago(0.6) },
  { id: 's2', source: 'deploy', sender: 'bakery-site · main', title: 'Build failed: order form', body: 'Type error in the orders table.', mode: 'build', kind: 'do', priority: 3, received_at: ago(1.2) },
  { id: 's3', source: 'whatsapp', sender: 'Market group', title: 'Two cafes asked for samples', body: '', mode: 'sell', kind: 'do', priority: 2, received_at: ago(2) },
  { id: 's4', source: 'github', sender: 'garden-app', title: 'PR to review: watering screen', body: '', mode: 'build', kind: 'do', priority: 2, received_at: ago(3) },
  { id: 's5', source: 'gmail', sender: 'Green Gym', title: 'Send me the price again', body: 'And is there a discount for six months?', mode: 'sell', kind: 'reply', priority: 2, received_at: ago(4) },
  { id: 's6', source: 'zoho', sender: 'Payments', title: 'Payment received, January', body: '', mode: 'ops', kind: 'read', priority: 1, received_at: ago(5) },
  { id: 's7', source: 'app', sender: 'Order form', title: '5 new orders', body: '', mode: 'sell', kind: 'read', priority: 1, received_at: ago(6) },
  { id: 's8', source: 'file', sender: 'Downloads', title: 'band-logo.zip', body: '1.9 MB', mode: 'create', kind: 'read', priority: 1, received_at: ago(10) },
  { id: 's9', source: 'gmail', sender: 'New member', title: 'Can I join the club?', body: '', mode: 'ops', kind: 'reply', priority: 1, received_at: ago(12) },
];
const B = (mode, slot, org, title, next_action, state, progress, detail, opens = []) => ({ mode, slot, org, title, next_action, state, progress, detail, opens, blueprint: '' });
const SAMPLE_BLOCKS = [
  B('build', 1, 'BAKERY SITE', 'Order form', 'Ship the order form', 'running', 0.6, 'dev server :3000', [{ label: 'Local site', target: 'http://localhost:3000' }]),
  B('build', 2, 'GARDEN APP', 'Watering screen', 'Review the watering screen', 'needs_you', 0.4, 'waiting for you'),
  B('build', 3, 'WEATHER BOT', 'Morning message', 'Sketch what it says', 'idle', 0.17, 'not started this week'),
  B('sell', 1, 'MARKET STALL', 'Cafe calls', 'Call ten cafes about samples', 'running', 0.4, "today's list"),
  B('sell', 2, 'MUSIC LESSONS', 'Price list', 'Send the price list', 'needs_you', 0.7, 'two people asked'),
  B('sell', 3, 'BAKERY SITE', 'Second bakery', 'Ask for an intro', 'idle', 0.28, 'an idea'),
  B('create', 1, 'SHORT FILM', 'Kitchen scene', 'Cut the kitchen scene', 'running', 0.4, 'takes are in'),
  B('create', 2, 'BAND LOGO', 'Three sketches', 'Pick one', 'needs_you', 0.5, 'draft'),
  B('create', 3, 'SHORT FILM', 'Poster', 'Find a still', 'idle', 0.1, 'later'),
  B('ops', 1, 'ROBOTICS CLUB', 'New members', 'Reply to new members', 'needs_you', 0.5, 'three waiting'),
  B('ops', 2, 'HOME', 'Backups', 'Check last night', 'running', 0.75, 'nightly'),
  B('ops', 3, 'LETTERS', 'Letters', 'Nothing due', 'idle', 0, 'quiet'),
];
export const DIAGRAMS = '%USERPROFILE%\\diagrams\\index.html';
const SAMPLE_BLUEPRINTS = [
  { id: 'b1', title: 'Order flow', project: 'Bakery Site', note: 'form, payment, kitchen', link: DIAGRAMS, mermaid: 'flowchart LR\n  A[Order form] --> B[Payment] --> C[Kitchen]\n  B --> D[Receipt]' },
  { id: 'b2', title: 'Garden sensors', project: 'Garden App', note: 'soil, sun, water', link: DIAGRAMS, mermaid: 'flowchart LR\n  S[Soil] --> G[Garden App]\n  L[Light] --> G\n  G --> W[Water]' },
  { id: 'b3', title: 'First call', project: 'Market Stall', note: 'call, sample, order', link: DIAGRAMS, mermaid: 'flowchart LR\n  C[Call] --> S[Sample] --> O[Order]' },
  { id: 'b4', title: 'Bench inbox', project: 'Muri', note: 'collect, sort, tray, act', link: DIAGRAMS, mermaid: 'flowchart LR\n  M[Messages] --> I[Inbox]\n  E[Mail] --> I\n  I --> S[Sort] --> T[Tray]' },
];

export const sampleBlock = (key) => { const b = SAMPLE_BLOCKS.find((x) => x.mode + x.slot === key); return b ? { ...b } : null; };
export const sampleBlueprint = (id) => (id ? SAMPLE_BLUEPRINTS.find((b) => b.id === id) || null : SAMPLE_BLUEPRINTS.map((b) => ({ ...b })));

const state = { live: false, error: '', items: [], blocks: [], blueprints: [] };
export const store = state;

async function api(path, opt = {}) {
  const c = cfg();
  const r = await fetch(c.api.replace(/\/$/, '') + path, { ...opt, headers: { 'Content-Type': 'application/json', ...(c.key ? { 'x-bench-key': c.key } : { Authorization: 'Bearer ' + (await kv.token()) }), ...(opt.headers || {}) } });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'HTTP ' + r.status);
  return r.json();
}
export function isConfigured() { const c = cfg(); return !!(c.api && (c.key || kv.signedIn())); }

export async function loadAll() {
  const done = lsGet('done', {});
  if (isConfigured()) {
    try {
      const [items, blocks, blueprints] = await Promise.all([api('/items'), api('/blocks'), api('/blueprints')]);
      Object.assign(state, { live: true, error: '', items: [...[...SUG.asItems(), ...TH.asItems(), ...localItems(), ...gmail.items].filter((l) => !(done[l.id] && (!done[l.id].until || done[l.id].until > Date.now()))).filter((l) => !items.some((i) => i.title === l.title && i.source === l.source)), ...items], blocks, sample: false, blueprints: blueprints.map((b) => ({ ...b, alias: SAMPLE_BLUEPRINTS.find((x) => x.title === b.title)?.id })) });
      return state;
    } catch (e) { state.error = String(e.message || e); }
  }
  state.live = false;
  const samples = window.bench || conf.setup || gmailOn() ? [] : SAMPLE_ITEMS;
  state.sample = samples.length > 0;
  state.items = [...SUG.asItems(), ...TH.asItems(), ...localItems(), ...gmail.items, ...samples].filter((i) => !done[i.id] || (done[i.id].until && done[i.id].until < Date.now())).map((i) => ({ ...i, status: 'new' }));
  const ob = lsGet('blocks', {});
  state.blocks = SAMPLE_BLOCKS.map((b) => ({ ...b, ...(ob[b.mode + b.slot] || {}) }));
  const bp = lsGet('blueprints', null);
  state.blueprints = bp || SAMPLE_BLUEPRINTS.map((b) => ({ ...b }));
  return state;
}

export function blocksFor(mode) { return [1, 2, 3].map((s) => state.blocks.find((b) => b.mode === mode && b.slot === s) || B(mode, s, '', 'Empty slot', 'Drag an inbox item here', 'idle', 0, '')); }
export function itemsFor(mode) { return state.items.filter((i) => !mode || i.mode === mode); }
export function counts(list = state.items) { const c = { reply: 0, do: 0, read: 0 }; list.forEach((i) => { c[i.kind] = (c[i.kind] || 0) + 1; }); return c; }

export async function setItem(id, patch) {
  const it = state.items.find((i) => i.id === id);
  if (/^(loc|gm|th|sg)-/.test(String(id))) { if (String(id).startsWith('sg-')) { SUG.answer(id, patch.status === 'snoozed' ? 'later' : 'no'); } else if (patch.status === 'done' && String(id).startsWith('th-')) TH.finish(id); else if (patch.status === 'done' && String(id).startsWith('loc-')) dropLocalItem(id); else { const d = lsGet('done', {}); d[id] = { until: Date.parse(patch.snooze_until) || 0 }; lsSet('done', d); } }
  else if (state.live) await api('/items/' + id, { method: 'PATCH', body: JSON.stringify(patch) });
  else { const d = lsGet('done', {}); d[id] = { until: patch.snooze_until ? Date.parse(patch.snooze_until) : 0 }; lsSet('done', d); }
  if (patch.status === 'done' || patch.status === 'snoozed') state.items = state.items.filter((i) => i.id !== id);
  return it;
}
export async function saveBlock(b) {
  const i = state.blocks.findIndex((x) => x.mode === b.mode && x.slot === b.slot);
  if (i >= 0) state.blocks[i] = b; else state.blocks.push(b);
  if (state.live) await api('/blocks', { method: 'PUT', body: JSON.stringify([b]) });
  else { const ob = lsGet('blocks', {}); ob[b.mode + b.slot] = b; lsSet('blocks', ob); }
}
export async function removeBlueprint(id) {
  const i = state.blueprints.findIndex((x) => x.id === id); if (i < 0) return; state.blueprints.splice(i, 1);
  if (state.live) await api('/blueprints/' + encodeURIComponent(id), { method: 'DELETE' }).catch(() => {}); else lsSet('blueprints', state.blueprints);
}
export async function saveBlueprint(bp) {
  if (state.live) { const [x] = await api('/blueprints', { method: 'PUT', body: JSON.stringify([bp]) }); Object.assign(bp, x); }
  const i = state.blueprints.findIndex((x) => x.id === bp.id);
  if (i >= 0) state.blueprints[i] = bp; else state.blueprints.push(bp);
  if (!state.live) lsSet('blueprints', state.blueprints);
}
export const timeAgo = (iso) => { const m = Math.max(1, Math.round((Date.now() - Date.parse(iso)) / 60000)); return m < 60 ? m + 'm' : m < 1440 ? Math.round(m / 60) + 'h' : Math.round(m / 1440) + 'd'; };

// Room look you can change in Customize: wall graphics, the quote, labels and motion.
export const CUSTOM_DEFAULT = {
  corner: { on: true, lines: ["DON'T BE", 'BUSY BE', 'PRODUCTIVE'], color: '#D7262B', ink: '#FFFFFF' },
  words: { on: true, lines: ['Build', 'Sell', 'Create', 'Ops'], ink: '#1B1D22', line: '#D9A62E' },
  quote: { on: true, text: 'Make the room you want to work in.', by: '', color: '#D7262B', ink: '#1B1D22' },
  labels: true, parallax: true, rug: true,
};
export function getCustom() { const c = lsGet('custom', {}); const d = JSON.parse(JSON.stringify(CUSTOM_DEFAULT)); for (const k in c) d[k] = typeof d[k] === 'object' ? { ...d[k], ...c[k] } : c[k]; return d; }
export function saveCustom(c) { return lsSet('custom', c); }

// Apps for the launcher (search). Paths are the ones installed on this laptop; %VARS% are expanded by the desktop app.
export const APPS_DEFAULT = [
  { name: 'VS Code', target: '%LOCALAPPDATA%\\Programs\\Microsoft VS Code\\Code.exe', modes: 'build' },
  { name: 'Terminal', target: 'wt.exe', modes: 'build ops' },
  { name: 'Chrome', target: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', modes: 'build sell create ops' },
  { name: 'GitHub', target: 'https://github.com', modes: 'build' },
  { name: 'Gmail', target: 'https://mail.google.com', modes: 'sell ops' },
  { name: 'WhatsApp', target: 'https://web.whatsapp.com', modes: 'sell' },
  { name: 'Downloads', target: '%USERPROFILE%\\Downloads', modes: 'build sell create ops' },
];
export function getApps() { return lsGet('apps', null) || APPS_DEFAULT.map((a) => ({ ...a })); }
export function saveApps(a) { return lsSet('apps', a); }

// Rendering quality. The room renders only when something moves, so idle costs nothing.
export const PHONE = matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 820;
export const PERF_PRESETS = {
  auto: { label: 'Automatic' }, // full looks while charging, the light version on battery
  phone: { label: 'Phone', scale: 0.6, msaa: 4, ao: false, bloom: false, shadow: 1024 },
  battery: { label: 'Battery', scale: 0.75, msaa: 0, ao: false, bloom: false, shadow: 1024 },
  balanced: { label: 'Balanced', scale: 1, msaa: 4, ao: true, bloom: false, shadow: 2048 },
  beautiful: { label: 'Beautiful', scale: 1.5, msaa: 4, ao: true, bloom: true, shadow: 4096 },
};
export const power = { battery: false, nvidia: false };
export function getPerf() {
  const p = lsGet('perf', { preset: PHONE ? 'phone' : 'auto' }); if (power.saver) return { ...PERF_PRESETS.battery, preset: p.preset || 'auto', runs: 'battery' }; const key = p.preset === 'auto' ? (power.battery ? 'battery' : power.nvidia ? 'beautiful' : 'balanced') : p.preset;
  const { preset, ...own } = p; return { ...(PERF_PRESETS[key] || PERF_PRESETS.balanced), ...(preset === 'auto' ? {} : own), preset: preset || 'auto', runs: key };
}
export function savePerf(p) { return lsSet('perf', p); }

// Everything this room keeps in the browser, for backup and restore.
export function exportAll() { const out = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('muri.')) out[k] = localStorage.getItem(k); } } catch (e) { /* no storage */ } return out; }
export function importAll(obj) { let n = 0; for (const k in obj) if (k.startsWith('muri.') && typeof obj[k] === 'string') { try { localStorage.setItem(k, obj[k]); n++; } catch (e) { /* full */ } } return n; }
export function resetAll() { try { Object.keys(localStorage).filter((k) => k.startsWith('muri.')).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* no storage */ } }

// Opens a folder, file, app or link: through the desktop app when it's running, otherwise links only.
export const APP = typeof window !== 'undefined' && window.bench ? window.bench : null;
export async function openTarget(t) {
  if (/diagrams[\\/](index|diagrams)\.html$/i.test(String(t))) { dispatchEvent(new Event('muri-flow')); return { ok: true }; } // The diagram app opens on the bench, not in a browser
  if (!t) return { ok: false, msg: 'Nothing to open' };
  if (APP) { const r = await APP.open(t); return r?.ok ? { ok: true } : { ok: false, msg: r?.error || 'Could not open' }; }
  if (/^https?:\/\//.test(t)) { const a = document.createElement('a'); a.href = t; a.target = '_blank'; a.rel = 'noopener'; a.click(); return { ok: true }; }
  try { await navigator.clipboard.writeText(t); } catch (e) { /* refused */ }
  return { ok: false, msg: 'Folders and apps open in the Muri desktop app. Path copied.' };
}

// Hands you a file: a normal download, or Claude's own save window when the room runs on claude.ai.
export async function saveFile(filename, data, type = 'text/plain') {
  const d = window.claude?.use ? await window.claude.use('downloads').catch(() => null) : null; const blob = data instanceof Blob ? data : new Blob([data], { type });
  if (d) { try { await d.save({ filename, data: blob }); return true; } catch (e) { return false; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}

// Items that only live on this computer (new files in Downloads when the inbox service isn't connected).
export function localItems() { return lsGet('local', []); }
export function addLocalItem(it) {
  const all = localItems().filter((x) => x.id !== it.id); all.unshift({ status: 'new', priority: 1, kind: 'read', mode: 'ops', received_at: new Date().toISOString(), ...it });
  lsSet('local', all.slice(0, 40)); return all[0];
}
export function dropLocalItem(id) { lsSet('local', localItems().filter((x) => x.id !== id)); }

// What each thing on the shelves opens. Empty means "ask me in Settings".
export const SHELF_DEFAULT = {
  'MIDI keyboard': '', Camera: '', 'Arduino · circuits': '', 'Blender sculpture': '',
};
export function getShelf() { return { ...SHELF_DEFAULT, ...lsGet('shelf', {}) }; }
export function saveShelf(m) { return lsSet('shelf', m); }

export const bpById = (id) => (id ? state.blueprints.find((b) => b.id === id || b.alias === id) : null);
