// Your projects in plain words, for Claude.
import * as P from './places.js';
import { store } from './data.js';

export const ago = (t) => { if (!t) return ''; const m = Math.round((Date.now() - t) / 60000); if (m < 2) return 'just now'; if (m < 60) return m + ' min ago'; if (m < 1440) return Math.round(m / 60) + ' h ago'; const d = Math.round(m / 1440); return d === 1 ? 'yesterday' : d < 30 ? d + ' days ago' : Math.round(d / 30) + ' months ago'; };
export function houseBrief() { return P.works().filter((r) => !r.special).map((r) => `${r.name} [${P.floorOf(r.floor).name}, ${P.STATES[r.state]}]${r.next ? ' next: ' + r.next : ''}${r.left ? ' stopped at: ' + r.left : ''}${P.lastTouch(r) ? ' last here ' + ago(P.lastTouch(r)) : ''}`).join('\n') + '\nInbox: ' + (store.sample ? 'only sample items' : store.items.slice(0, 15).map((i) => `${i.kind} · ${i.sender}: ${i.title}`).join(' | ') || 'empty'); }
