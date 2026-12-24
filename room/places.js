// The House: floors instead of drives, rooms instead of folders, lights instead of "running" lists.
// Rooms and shelf things are lists that merge item by item, so a phone and a laptop can both change them.
import * as kv from './kv.js';
import { DIAGRAMS } from './data.js';

export const FLOORS = [ // top to bottom
  { id: 'play', name: 'Play', color: '#7a5cc2', about: 'Games, music, football' },
  { id: 'create', name: 'Create', color: '#d9567a', about: 'Reels, brand, decks' },
  { id: 'build', name: 'Build', color: '#2a9f90', about: 'Products and code' },
  { id: 'studio', name: 'Room', color: '#d7262b', about: 'Your desktop: bench, whiteboard, wall, shelf' },
  { id: 'sell', name: 'Sell', color: '#4f74dc', about: 'Leads, calls, clients' },
  { id: 'study', name: 'Study', color: '#4a8a58', about: 'College and learning' },
  { id: 'ops', name: 'Ops', color: '#b98d2e', about: 'People, money, letters' },
  { id: 'archive', name: 'Archive', color: '#857663', about: 'Finished and put away' },
];
export const floorOf = (id) => FLOORS.find((f) => f.id === id) || FLOORS[2];
export const STATES = { on: 'Running', needs_you: 'Needs you', off: 'Left off', done: 'Finished' };

const R = (id, floor, name, state, next, o = {}) => ({ id, floor, name, state, next, left: '', trail: [], links: [], bp: '', order: 0, t: 1, ...o });
const SEED = [ // the sample projects: rename them, delete them, add your own
  R('garden', 'build', 'Garden App', 'needs_you', 'Review the watering screen', { bp: 'b2' }),
  R('bakery', 'build', 'Bakery Site', 'on', 'Ship the order form', { bp: 'b1', order: 1, links: [{ label: 'Local site', target: 'http://localhost:3000' }] }),
  R('weather', 'build', 'Weather Bot', 'off', '', { order: 2 }),
  R('market', 'sell', 'Market Stall', 'on', 'Call ten cafes about samples', { bp: 'b3' }),
  R('lessons', 'sell', 'Music lessons', 'needs_you', 'Send the price list', { order: 1 }),
  R('film', 'create', 'Short Film', 'on', 'Cut the kitchen scene'),
  R('logo', 'create', 'Band logo', 'off', 'Pick one of the three sketches', { order: 1 }),
  R('club', 'ops', 'Robotics club', 'needs_you', 'Reply to new members'),
  R('letters', 'ops', 'Letters', 'off', '', { order: 1 }),
  R('spanish', 'study', 'Spanish', 'off', '', { board: 'study' }),
  R('music', 'play', 'Music', 'off', '', { special: 'lava' }),
  R('football', 'play', 'Football', 'off', '', { special: 'kick', order: 1 }),
  R('games', 'play', 'Games', 'off', '', { special: 'shelf', order: 2 }),
  R('blog', 'archive', 'Old blog', 'done', ''),
  R('arm', 'archive', 'Robot arm', 'off', '', { order: 1 }),
  R('board', 'archive', 'Board game', 'off', '', { order: 2 }),
];
const T = (id, kind, title, target, note, color, order) => ({ id, kind, title, target, note, color, order, t: 1 });
const THINGS = [
  T('chess', 'game', 'Chess', 'https://lichess.org', 'Free, in the browser', '#e2557b', 0),
  T('notes', 'artifact', 'This week', 'deck:live', 'Your bench as a whiteboard deck', '#1f6fe0', 1),
  T('lamp', 'music', 'Lava lamp', 'view:lava', 'Play a song and watch it move', '#e07a2b', 2),
];

function list(key, seed) { const d = kv.get(key); const items = { ...Object.fromEntries(seed.map((s) => [s.id, s])), ...(d?.items || {}) }; return items; }
const alive = (items) => Object.values(items).filter((x) => !x.x);
export const rooms = () => alive(list('rooms', SEED)).sort((a, b) => (a.order || 0) - (b.order || 0) || a.name.localeCompare(b.name));
export const room = (id) => { const r = list('rooms', SEED)[id]; return r && !r.x ? r : null; };
export const roomsOn = (floor) => rooms().filter((r) => r.floor === floor);
export const things = () => alive(list('things', THINGS)).sort((a, b) => (a.order || 0) - (b.order || 0));
export const thing = (id) => { const r = list('things', THINGS)[id]; return r && !r.x ? r : null; };
function put(key, seed, it) { const items = list(key, seed); items[it.id] = { ...items[it.id], ...it, t: Date.now() }; kv.set(key, { items }); return items[it.id]; }
export const saveRoom = (r) => put('rooms', SEED, r);
export const saveThing = (r) => put('things', THINGS, r);
export const dropRoom = (id) => put('rooms', SEED, { id, x: 1 });
export const dropThing = (id) => put('things', THINGS, { id, x: 1 });
export const newId = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
export function step(id, txt, patch = {}) { // a footprint on the room's trail
  const r = room(id); if (!r) return null; const trail = [{ t: Date.now(), txt }, ...(r.trail || [])].slice(0, 40); return saveRoom({ id, trail, ...patch });
}
export const lastTouch = (r) => (r.trail && r.trail[0] ? r.trail[0].t : 0);
// Everything you left: not finished, light off or waiting for you, longest untouched first.
// A box can hold several works: `in` says which box a project is kept in.
export const works = () => rooms().filter((r) => !r.special && !r.box); // the projects themselves, without boxes, music and games
export const inside = (id) => rooms().filter((r) => r.in === id && r.id !== id);
export const boxOf = (r) => (r?.in && r.in !== r.id ? room(r.in) : null);
export const isBox = (r) => !!r && !r.special && (r.box || inside(r.id).length > 0);
export const leftOff = () => rooms().filter((r) => !r.special && !r.box && r.state !== 'on' && r.state !== 'done').sort((a, b) => (b.state === 'needs_you') - (a.state === 'needs_you') || lastTouch(a) - lastTouch(b));
export const byName = (n) => { const k = n.toLowerCase().replace(/[^a-z0-9]/g, ''); return rooms().find((r) => r.name.toLowerCase().replace(/[^a-z0-9]/g, '') === k); };
export { DIAGRAMS };
export const rawRoom = (id) => list('rooms', SEED)[id] || null; export const rawThing = (id) => list('things', THINGS)[id] || null; export const sampleRoom = (id) => SEED.find((s) => s.id === id) || null; // for the setup file: also what was put away
