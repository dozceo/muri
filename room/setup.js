// A setup file: your projects, their folders and links, the blocks, blueprints, shelf, apps and pictures, all in one go.
// Muri takes setup.json from its data folder once. What you changed yourself always stays; only samples and empty places are filled.
import * as kv from './kv.js';
import * as P from './places.js';
import conf from './config.js';
import { APP, lsGet, lsSet, exportAll, sampleBlock, sampleBlueprint, APPS_DEFAULT, loadModes } from './data.js';

const LS = 'muri.'; const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null); const list = (v) => (Array.isArray(v) ? v : []);
const empty = (v) => v == null || v === '' || (Array.isArray(v) && !v.length);
const FIELDS = ['name', 'floor', 'state', 'next', 'left', 'links', 'bp', 'dir', 'kit', 'board', 'order', 'trail', 'mat', 'side', 'in', 'box', 'aka', 'what', 'why', 'imp', 'due', 'pic'];

function fill(it, now, sample) { // which of these may go in
  const out = {}; for (const k of FIELDS) { if (!(k in it)) continue; if (!now || list(it.set).includes(k) || empty(now[k]) || (sample && same(now[k], sample[k]))) out[k] = it[k]; } return out;
}
const blankFlow = (id) => { const n = kv.get('flow-' + id)?.graph; return !n || (list(n.nodes).every((b) => /^New block$/i.test(b.label || '')) && !list(n.edges).length && !list(n.notes).length); }; // a drawing nobody has drawn in yet

export function applySetup(s) {
  const n = { rooms: 0, blocks: 0, blueprints: 0, shelf: 0, photos: 0 };
  list(s.rooms).forEach((it) => { if (!it?.id || !it.name) return; const now = P.rawRoom(it.id), sample = P.sampleRoom(it.id); if (now?.x) return; const put = fill(it, now, sample); if (!now) Object.assign(put, { state: it.state || 'off', floor: it.floor || 'build', next: it.next || '', left: it.left || '', links: list(it.links), trail: list(it.trail), bp: it.bp || '', order: it.order || 0 }); if (Object.keys(put).length) { P.saveRoom({ id: it.id, ...put }); n.rooms++; } });
  if (s.clearSamples) { const keep = new Set(list(s.rooms).map((r) => r.id)); P.rooms().forEach((r) => { if (!r.special && !keep.has(r.id) && r.t === 1 && P.sampleRoom(r.id)) P.dropRoom(r.id); }); lsSet('own', true); }
  list(s.things).forEach((it) => { if (!it?.id || !it.title) return; const now = P.rawThing(it.id); if (now?.x || (now && now.t > 1)) return; P.saveThing(it); n.shelf++; });
  if (s.blocks) { const mine = lsGet('blocks', {}); for (const k in s.blocks) { const b = s.blocks[k], old = sampleBlock(k); if (!old || (mine[k] && !same(mine[k], old))) continue; mine[k] = { ...old, opens: [], ...b, mode: old.mode, slot: old.slot }; n.blocks++; } lsSet('blocks', mine); }
  if (s.blueprints) { // always under new ids: The diagram app keeps its own copy of a drawing by its id
    const drop = new Set(list(s.dropBlueprints)), untouched = (b) => blankFlow(b.id) && (empty(b.mermaid) || /^\s*flowchart \w+\s+New_block\[New block\]\s*$/.test(b.mermaid) || same(b.mermaid, sampleBlueprint(b.id)?.mermaid));
    const all = (lsGet('blueprints', null) || sampleBlueprint()).filter((b) => !(drop.has(b.id) && untouched(b))), add = list(s.blueprints).filter((b) => b?.id && b.title && !all.some((x) => x.id === b.id)).map((b) => ({ project: '', note: '', link: P.DIAGRAMS, mermaid: '', ...b }));
    lsSet('blueprints', [...add, ...all]); n.blueprints = add.length;
  }
  if (s.shelf) { const now = lsGet('shelf', {}); lsSet('shelf', { ...s.shelf, ...Object.fromEntries(Object.entries(now).filter(([, v]) => v)) }); }
  if (s.apps) { const now = lsGet('apps', null) || APPS_DEFAULT.map((a) => ({ ...a })), names = new Set(now.map((a) => a.name.toLowerCase())); lsSet('apps', [...now, ...list(s.apps).filter((a) => a.name && a.target && !names.has(a.name.toLowerCase()))]); }
  if (s.drawers && !list(lsGet('drawers', [])).length) lsSet('drawers', list(s.drawers).slice(0, 4));
  if (s.pin) { lsSet('drawers', list(s.pin).slice(0, 4)); lsSet('drawersPinned', true); lsSet('drawerCount', list(s.pin).length > 3 ? 4 : 3); } // drawers you asked for by name
  if (s.level && !lsGet('level', 0)) lsSet('level', s.level);
  if (s.modes && !lsGet('modes', null)) { lsSet('modes', s.modes); loadModes(); }
  if (s.ledger && !(lsGet('ledger', null)?.items || []).length) lsSet('ledger', s.ledger);
  if (s.libNames) lsSet('libNames', s.libNames);
  if (s.brands && !(lsGet('filmBrands', []) || []).length) lsSet('filmBrands', s.brands);
  if (s.deckSets) lsSet('deckSets', { ...s.deckSets, ...lsGet('deckSets', {}) });
  if (s.wall && !lsGet('wall', null)) lsSet('wall', s.wall);
  for (const id in s.photos || {}) if (/^([pf]\d+|g-[a-z0-9]+|w-[a-z0-9-]+)$/.test(id) && /^data:image\//.test(s.photos[id])) { try { if (!localStorage.getItem(LS + 'room.' + id)) { localStorage.setItem(LS + 'room.' + id, s.photos[id]); n.photos++; } } catch (e) { /* full */ } }
  return n;
}
// Before anything is drawn: is there a setup we haven't taken yet? Everything you had is saved next to it first.
export async function takeSetup() {
  const s = APP?.setup ? (await APP.setup().catch(() => null))?.setup : conf.setup ? await fetch(conf.setup).then((r) => (r.ok ? r.json() : null)).catch(() => null) : null;
  if (!s?.id || lsGet('setup', '') === s.id) return null;
  if (APP?.setupBackup) { const safe = await APP.setupBackup(JSON.stringify(exportAll())).catch(() => null); if (!safe?.ok) return { error: safe?.error || 'The backup could not be written' }; }
  const n = applySetup(s); lsSet('setup', s.id); return n;
}
