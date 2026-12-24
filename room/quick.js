// The small window that opens over any program: find something, or save a thought.
import * as kv from './kv.js';
import './dark.js';
import { APP } from './data.js';
import { createPalette } from './palette.js';
import { claudeUrl } from './brain.js';
import { houseBrief } from './brief.js';
import { tell } from './saying.js';
import { mic } from './voice.js';

const $ = (s) => document.querySelector(s); const box = $('#box'); let timer = 0;
const close = () => APP.hideQuick();
const H = {
  act: (a) => (a[0] === 'thought' ? APP.doInRoom({ cmd: 'thought', text: a[1] }) : APP.doInRoom({ cmd: 'act', act: a })), close, toast: (t, s) => APP.doInRoom({ cmd: 'toast', t, s }),
  boards: () => Object.values(kv.get('boards')?.items || {}).filter((b) => !b.x && b.name), ask: (q) => { close(); APP.open(claudeUrl(houseBrief() + '\n\n' + q)); },
  saved: (p) => H.told(tell(p)), told: (t) => { box.classList.add('saved'); $('#said span').textContent = t; clearTimeout(timer); timer = setTimeout(close, 750); },
};
const pal = createPalette({ box, input: $('#q'), list: $('#list'), quick: true, H });
function open(m) { clearTimeout(timer); kv.fresh(); box.classList.remove('saved'); box.style.animation = 'none'; void box.offsetWidth; box.style.animation = ''; document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.m === m)); pal.open(m); }
mic($('#mic'), $('#q')); APP.onQuick(open); $('#tabs').addEventListener('click', (e) => { const m = e.target.dataset.m; if (m) open(m); }); new MutationObserver(() => document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.m === box.dataset.mode))).observe(box, { attributes: true, attributeFilter: ['data-mode'] });
addEventListener('pointerdown', (e) => { if (!e.target.closest('#box')) close(); }); window.__open = open;
