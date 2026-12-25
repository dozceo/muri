// Dark mode for everything. The colours in index.html are written once, for light; here each rule that has a colour gets a dark twin,
// so a new panel is dark by itself. Choose in Settings, Look: light, dark, or the same as the computer.
import conf from './config.js';
import { lsGet, lsSet } from './data.js';

const sys = matchMedia('(prefers-color-scheme: dark)'), told = []; let sheet = null, was = null;
export const look = () => lsGet('theme', '') || conf.theme || 'light';
export const isDark = () => { const l = look(); return l === 'dark' || (l === 'auto' && sys.matches); };
export function setLook(l) { lsSet('theme', l); apply(); }
export const onDark = (f) => told.push(f);

const COLOUR = /#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|\b(?:white|black)\b/gi;
function rgba(s) { s = s.toLowerCase(); if (s === 'white') return [255, 255, 255, 1]; if (s === 'black') return [0, 0, 0, 1]; if (s[0] === '#') { let h = s.slice(1); if (h.length < 6) h = [...h].map((c) => c + c).join(''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(h.length > 6 ? parseInt(h.slice(6), 16) / 255 : 1); } const n = s.match(/[\d.]+%?/g).map((x) => (x.endsWith('%') ? parseFloat(x) / 100 : Number(x))); return [n[0], n[1], n[2], n[3] ?? 1]; }
const out = (r, g, b, a = 1) => `rgba(${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v)))).join(',')},${Math.round(a * 1000) / 1000})`, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const info = (c) => { const [r, g, b] = c, hi = Math.max(r, g, b), lo = Math.min(r, g, b); return { l: (0.3 * r + 0.59 * g + 0.11 * b) / 255, s: (hi - lo) / 255 }; };
// one colour, by what it is used for: ground, ink (text, icons), edge (lines), or shade (a shadow)
function turn(s, use) {
  const c = rgba(s), { l, s: sat } = info(c), a = c[3]; if (!a) return s;
  if (use === 'shade') return l < 0.5 ? out(0, 0, 0, Math.min(0.75, a * 1.7)) : out(c[0], c[1], c[2], a * 0.1);
  if (use === 'ink') { if (l > 0.62) return s; if (sat > 0.28) return out(...mix(c.slice(0, 3), [255, 255, 255], Math.max(0.15, (0.66 - l) / (1 - l))), a); return out(...mix([240, 243, 245], [150, 161, 171], Math.min(1, Math.max(0, l - 0.13) / 0.42)), a < 1 ? Math.min(1, a * 1.1) : 1); }
  if (use === 'edge') { if (sat > 0.3) return s; return a < 1 ? (l < 0.5 ? out(255, 255, 255, Math.min(0.5, a * 1.15)) : out(255, 255, 255, a * 0.16)) : l < 0.4 ? out(214, 221, 227) : out(62, 72, 81); }
  if (a < 0.6 && c[0] >= 8 && c[0] <= 22 && c[2] > c[0]) return out(4, 6, 9, a + 0.25); // the veil behind an open panel
  if (a < 0.32) return l < 0.5 && sat < 0.3 ? out(255, 255, 255, Math.min(0.24, a * 1.35)) : s; // a light veil over a dark thing stays
  if (l > 0.8 && sat < 0.14) return a < 1 ? out(25, 31, 37, Math.min(0.96, a + 0.12)) : l > 0.995 ? out(37, 45, 53) : out(24, 30, 36);
  if (l > 0.78 && sat < 0.42) return out(...mix([24, 30, 36], c, 0.24), a); // a pastel keeps its hint of colour
  if (l < 0.22 && sat < 0.16) return a < 1 ? out(44, 53, 62, a) : out(62, 74, 86);
  return s;
}
const split = (s, by) => { const o = []; let d = 0, q = '', i0 = 0; for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c === q && s[i - 1] !== '\\') q = ''; } else if (c === '"' || c === "'") q = c; else if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--; else if (c === by && !d) { o.push(s.slice(i0, i)); i0 = i + 1; } } o.push(s.slice(i0)); return o.map((x) => x.trim()).filter(Boolean); };
const all = (v, use) => v.replace(COLOUR, (c) => turn(c, use));
const PROPS = /^(background(-color|-image)?|color|border(-(top|right|bottom|left))?(-color)?|outline(-color)?|fill|stroke|caret-color|box-shadow|text-shadow|--ink2?|--glass|--edge)$/;
const KEEP = /#blueprint|#planbar|#flowframe|\.pbar \.pri|\.pb\.pri|\.needle|#loading|#fade|\.textLayer|body\.nite|figure|\.swatch|\.leaf|\.bk\b|#rail|#den/;
function twin(sel, css) {
  if (KEEP.test(sel)) return ''; const list = split(css, ';').map((d) => { const i = d.indexOf(':'); return [d.slice(0, i).trim(), d.slice(i + 1).trim()]; }).filter(([p]) => PROPS.test(p)); if (!list.length) return '';
  const pri = /\.pri\b/.test(sel), get = (n) => list.find(([p]) => p === n)?.[1] || '', bg = get('background-color') || get('background'), g = (bg.match(COLOUR) || [])[0], gi = g && rgba(g), vivid = gi && gi[3] > 0.6 && info(gi).s > 0.34 && info(gi).l > 0.5, o = [];
  for (const [p, v0] of list) {
    const imp = /!important/.test(v0) ? ' !important' : '', v = v0.replace(/\s*!important/, ''); let n = v;
    if (p.startsWith('background')) n = pri && /^(rgb|#)/.test(v) ? '#eef1f3' : /url\(/.test(v) ? v : all(v, 'ground'); else if (p === 'color') n = pri ? '#14191e' : vivid ? v : all(v, 'ink'); else if (p === 'fill' || p === 'stroke' || p === 'caret-color' || p.startsWith('--ink')) n = all(v, 'ink');
    else if (p === '--glass') n = all(v, 'ground'); else if (p === '--edge' || p.startsWith('border') || p.startsWith('outline')) n = pri ? all(v, 'ground').replace(COLOUR, '#eef1f3') : all(v, 'edge');
    else if (p === 'box-shadow') n = split(v, ',').map((x) => { const len = x.replace(COLOUR, '').match(/-?[\d.]+(px)?/g) || []; return all(x, (parseFloat(len[2]) || 0) === 0 ? 'edge' : 'shade'); }).join(', '); else if (p === 'text-shadow') n = all(v, 'shade');
    o.push(`${p}:${n}${imp}`);
  }
  if (vivid && !get('color')) o.push('color:#15191d'); return o.join(';');
}
const under = (sel) => split(sel, ',').map((s) => (/^(:root|html)$/.test(s) ? 'body.dark' : /^body/.test(s) ? s.replace(/^body/, 'body.dark') : 'body.dark ' + s)).join(',');
function walk(rules) { let t = ''; for (const r of rules) { if (r.selectorText !== undefined) { const d = twin(r.selectorText, r.style.cssText); if (d) t += `${under(r.selectorText)}{${d}}\n`; } else if (r.media) { const m = walk(r.cssRules); if (m) t += `@media ${r.media.mediaText}{${m}}\n`; } } return t; }
const EXTRA = `
body.dark .s-win nav{background:#10151a}body.dark pre{background:#0f1418}body.dark .s-win nav button.on{background:#2c3640;color:#fff}
body.dark #hover,body.dark #tip,body.dark #toast{background:rgba(48,58,68,.96);color:#fff}body.dark .pbar{background:rgba(33,41,49,.96)}
body.dark #inbox,body.dark #block,body.dark #slot,body.dark #aideck{background:rgba(24,30,36,.94)}
body.dark #reader .rs canvas,body.dark #reader .rs iframe{filter:invert(.9) hue-rotate(180deg)}
body.dark #film{background:#0e1114}body.dark #deckframe{filter:invert(.9) hue-rotate(180deg)}body.dark #wboard{background:#22282d}
body.dark #memo .mm .on{background:#e4eaee;color:#1d2730}body.dark #memo .mk{background:#e4eaee;color:#1d2730}
body.dark .bk{box-shadow:0 34px 70px rgba(0,0,0,.7),0 0 0 9px #3d2a1c}body.dark .bk.ep,body.dark .bk .pg,body.dark .pg.no{background:#211e1a}
body.dark ::placeholder{color:#93a0ab}body.dark :is(input,select,textarea){color-scheme:dark}body.dark option{background:#252d35;color:#f0f3f5}
`;
function apply() {
  const d = isDark(); if (d === was) return; was = d;
  if (d && !sheet) { sheet = document.createElement('style'); let t = ''; for (const s of [...document.styleSheets]) { try { t += walk(s.cssRules); } catch (e) { /* not ours to read */ } } sheet.textContent = t + EXTRA; document.head.append(sheet); }
  document.body.classList.toggle('dark', d); if (document.getElementById('c')) document.documentElement.style.colorScheme = d ? 'dark' : 'light'; told.forEach((f) => f(d));
}
sys.addEventListener('change', apply); addEventListener('storage', (e) => { if (!e.key || /theme$/.test(e.key)) apply(); }); apply();
