// Canvas-drawn textures for the bench objects: block tops, mode keys, tray labels,
// blueprint tags and the split-flap clock.
import * as THREE from 'three';
import { MODE_INFO, SOURCES } from './data.js';

const maple = new Image(); maple.src = window.muriPack?.['maple.webp'] || 'tex/maple.webp';
export const ready = Promise.all([
  new Promise((r) => { maple.onload = r; maple.onerror = r; }),
  document.fonts ? Promise.all(['700 40px "Space Grotesk"', '500 40px "Space Grotesk"', '700 40px "JetBrains Mono"', '400 40px "Archivo Black"', '40px "Hand"', '40px "Marker"', '400 40px "Bagel Fat One"'].map((f) => document.fonts.load(f).catch(() => 0))) : 0,
]);
const STATE = { running: ['RUNNING', null], needs_you: ['NEEDS YOU', '#F0A63A'], idle: ['IDLE', '#8a8176'], done: ['DONE', '#C9A456'] };
export const stateColor = (b, modeColor) => STATE[b.state]?.[1] || modeColor;

function tex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function wrap(ctx, text, x, y, maxW, lh, maxLines) {
  const words = String(text || '').split(/\s+/); let line = '', n = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? line + ' ' + words[i] : words[i];
    if (ctx.measureText(test).width > maxW && line) {
      if (++n === maxLines) { ctx.fillText(line.replace(/\s*$/, '…'), x, y); return n; }
      ctx.fillText(line, x, y); y += lh; line = words[i];
    } else line = test;
  }
  if (line) { ctx.fillText(line, x, y); n++; }
  return n;
}
function mapleBg(ctx, w, h, ox = 0, oy = 0) { if (maple.width) ctx.drawImage(maple, ox, oy, w, h, 0, 0, w, h); else { ctx.fillStyle = '#e8d6b4'; ctx.fillRect(0, 0, w, h); } }

export function blockCanvas() { const c = document.createElement('canvas'); c.width = c.height = 512; return { c, t: tex(c) }; }
export function drawBlock(bc, b, mode, i) {
  const ctx = bc.c.getContext('2d'); const col = MODE_INFO[mode].color; const sc = stateColor(b, col);
  mapleBg(ctx, 512, 512, (i * 220) % 380, (i * 130) % 80);
  ctx.fillStyle = sc; ctx.beginPath(); ctx.arc(58, 60, 16, 0, 7); ctx.fill();
  ctx.fillStyle = '#3c2614'; ctx.font = '700 28px "JetBrains Mono"'; ctx.fillText(STATE[b.state]?.[0] || 'IDLE', 88, 70);
  ctx.fillStyle = '#6b4a2c'; ctx.font = '700 30px "JetBrains Mono"'; ctx.fillText((b.org || '').toUpperCase().slice(0, 22), 40, 140);
  ctx.fillStyle = '#2a190b'; let ts = 60; const widest = () => { ctx.font = `700 ${ts}px "Space Grotesk"`; return Math.max(...String(b.title || '').split(/\s+/).map((w) => ctx.measureText(w).width)); }; while (widest() > 436 && ts > 34) ts -= 3; const n = wrap(ctx, b.title, 40, 210, 440, 64, 2);
  ctx.fillStyle = '#5a3d24'; ctx.font = '500 30px "Space Grotesk"'; wrap(ctx, '→ ' + (b.next_action || ''), 40, 210 + n * 64 + 26, 440, 38, 3);
  ctx.fillStyle = 'rgba(90,60,30,.25)'; ctx.fillRect(40, 450, 432, 14); ctx.fillStyle = sc; ctx.fillRect(40, 450, 432 * Math.max(0.03, b.progress || 0), 14);
  bc.t.needsUpdate = true;
}

export function keyCanvas(mode, on) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 192; const ctx = c.getContext('2d'); const m = MODE_INFO[mode];
  if (on) { ctx.fillStyle = m.color; ctx.fillRect(0, 0, 384, 192); } else mapleBg(ctx, 384, 192, 100 + MODE_INFO[mode].label.length * 40, 300);
  ctx.fillStyle = on ? '#fff8e8' : m.color; ctx.beginPath(); ctx.arc(46, 64, 14, 0, 7); ctx.fill();
  ctx.fillStyle = on ? '#14100a' : '#2a190b'; ctx.font = '700 62px "Space Grotesk"'; ctx.fillText(m.label, 74, 86);
  ctx.font = '700 28px "JetBrains Mono"'; ctx.fillStyle = on ? '#14100a' : '#5a3d24'; ctx.fillText(m.sub, 30, 150);
  return tex(c);
}

export function labelCanvas(text, sub, { bg = '#e9d9b6', fg = '#2a1a0c', w = 256, h = 96 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#efd48a'); g.addColorStop(0.45, '#b38c3f'); g.addColorStop(0.6, '#e0c070'); g.addColorStop(1, '#8c6a2b');
  ctx.fillStyle = bg === 'brass' ? g : bg; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.font = `700 ${sub ? 34 : 40}px "Space Grotesk"`; ctx.fillText(text, w / 2, sub ? h / 2 - 2 : h / 2 + 14);
  if (sub) { ctx.font = '700 26px "JetBrains Mono"'; ctx.fillText(sub, w / 2, h / 2 + 32); }
  return tex(c);
}

export function sheetCanvas(source) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const ctx = c.getContext('2d');
  ctx.fillStyle = '#f6efe1'; ctx.fillRect(0, 0, 128, 256); ctx.fillStyle = 'rgba(120,140,170,.35)';
  for (let y = 70; y < 256; y += 22) ctx.fillRect(12, y, 104, 2);
  ctx.fillStyle = (SOURCES[source] || SOURCES.other).color; ctx.fillRect(0, 0, 128, 26);
  return tex(c);
}

/* ---------- split-flap clock ---------- */
const FW = 1024, FH = 576;
export class Flap {
  constructor() { this.c = document.createElement('canvas'); this.c.width = FW; this.c.height = FH; this.t = tex(this.c); this.rows = {}; this.anim = []; }
  layout() {
    return {
      time: { x: 70, y: 44, n: 5, w: 150, h: 210, size: 170 },
      now: { x: 196, y: 300, n: 22, w: 34, h: 56, size: 42, label: 'NOW' },
      next: { x: 196, y: 376, n: 22, w: 34, h: 56, size: 42, label: 'NEXT' },
      inbox: { x: 196, y: 452, n: 22, w: 34, h: 56, size: 42, label: 'INBOX' },
    };
  }
  set(name, text, now = performance.now()) {
    const L = this.layout()[name]; const s = String(text).toUpperCase().padEnd(L.n).slice(0, L.n);
    const old = this.rows[name] || ' '.repeat(L.n); if (old === s) return false;
    for (let i = 0; i < L.n; i++) if (old[i] !== s[i]) this.anim.push({ name, i, from: old[i], to: s[i], t0: now + i * 28, dur: 260 });
    this.rows[name] = s; return true;
  }
  busy() { return this.anim.length > 0; }
  draw(now = performance.now()) {
    const ctx = this.c.getContext('2d'); const L = this.layout();
    ctx.fillStyle = '#121212'; ctx.fillRect(0, 0, FW, FH);
    ctx.fillStyle = '#C9A456'; ctx.font = '700 22px "JetBrains Mono"';
    ['now', 'next', 'inbox'].forEach((k) => ctx.fillText(L[k].label, 60, L[k].y + 36));
    ctx.fillText(':', 412, 178);
    for (const k in L) {
      const R = L[k]; const s = this.rows[k] || ' '.repeat(R.n);
      for (let i = 0; i < R.n; i++) {
        const a = this.anim.find((x) => x.name === k && x.i === i);
        const x = R.x + i * (R.w + (k === 'time' ? 22 : 4)) + (k === 'time' && i > 1 ? 30 : 0);
        if (k === 'time' && i === 2) continue;
        let t = a ? Math.min(1, Math.max(0, (now - a.t0) / a.dur)) : 1;
        this.cell(ctx, x, R.y, R.w, R.h, R.size, a ? a.from : s[i], s[i], t);
      }
    }
    this.anim = this.anim.filter((a) => now - a.t0 < a.dur);
    this.t.needsUpdate = true;
  }
  cell(ctx, x, y, w, h, size, from, to, t) {
    const half = h / 2;
    const glyph = (ch, clipTop) => {
      ctx.save(); ctx.beginPath(); ctx.rect(x, clipTop ? y : y + half, w, half); ctx.clip();
      ctx.fillStyle = '#262626'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#f2efe6'; ctx.font = `700 ${size}px "JetBrains Mono"`; ctx.textAlign = 'center';
      ctx.fillText(ch, x + w / 2, y + h / 2 + size * 0.36); ctx.restore();
    };
    glyph(to, true); glyph(t < 0.5 ? from : to, false);
    if (t < 1) {
      const k = t < 0.5 ? 1 - t * 2 : (t - 0.5) * 2; ctx.save();
      if (t < 0.5) { ctx.translate(0, y + half); ctx.scale(1, k); ctx.translate(0, -(y + half)); glyph(from, true); }
      else { ctx.translate(0, y + half); ctx.scale(1, k); ctx.translate(0, -(y + half)); glyph(to, false); }
      ctx.restore();
    }
    ctx.fillStyle = '#0b0b0b'; ctx.fillRect(x, y + half - 1.5, w, 3);
  }
}

export function tagCanvas(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96; const ctx = c.getContext('2d');
  ctx.fillStyle = '#f4efe2'; ctx.fillRect(0, 0, 256, 96); ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 4; ctx.strokeRect(4, 4, 248, 88);
  ctx.fillStyle = '#1c2a44'; ctx.font = '700 30px "Space Grotesk"'; ctx.textAlign = 'center'; wrap(ctx, text, 128, 42, 230, 32, 2);
  return tex(c);
}

/* ---------- wall supergraphics ---------- */
export const PX = 420; // canvas pixels per metre of wall
function mk(wm, hm) { const c = document.createElement('canvas'); c.width = Math.round(wm * PX); c.height = Math.round(hm * PX); return c; }
function fitFont(ctx, text, maxW, size, face = 'Archivo Black') { let s = size; ctx.font = `400 ${s}px "${face}"`; while (ctx.measureText(text).width > maxW && s > 10) { s -= 4; ctx.font = `400 ${s}px "${face}"`; } return s; }

// The red wrap-around: one wide canvas across the corner, split into the left-wall and back-wall parts.
export function cornerMural(cfg, leftW, backW, h) {
  const W = leftW + backW, full = mk(W, h), ctx = full.getContext('2d'), w = full.width, hh = full.height;
  ctx.fillStyle = cfg.color; ctx.beginPath();
  ctx.moveTo(w * 0.02, hh); ctx.bezierCurveTo(w * 0.1, hh * 0.35, w * 0.3, hh * 0.08, w * 0.62, hh * 0.05); ctx.lineTo(w, hh * 0.05); ctx.lineTo(w, hh * 0.74);
  ctx.bezierCurveTo(w * 0.85, hh * 0.8, w * 0.8, hh * 0.92, w * 0.78, hh); ctx.closePath(); ctx.fill();
  ctx.fillStyle = cfg.ink; const lines = cfg.lines.filter(Boolean); 
  // the words stand on the back wall, each line as wide as the block, so the shelf never covers them
  const bx = (leftW + 0.42) * PX, bw = (backW - 0.42 - 0.2) * PX; const sizes = lines.map((l) => { ctx.font = '400 100px "Archivo Black"'; return Math.min(hh * 0.27, 100 * bw / ctx.measureText(l.toUpperCase()).width); }); const cap = 0.735, gap = hh * 0.034; let y = Math.max(hh * 0.12, (hh * 0.8 - sizes.reduce((a, s) => a + s * cap + gap, -gap)) / 2 + hh * 0.05);
  ctx.textBaseline = 'alphabetic'; lines.forEach((l, i) => { const s = sizes[i]; y += s * cap; ctx.font = `400 ${s}px "Archivo Black"`; ctx.fillText(l.toUpperCase(), bx - s * 0.05, y); y += gap; });
  const part = (x0, ww) => { const c = document.createElement('canvas'); c.width = Math.round(ww * PX); c.height = hh; c.getContext('2d').drawImage(full, Math.round(x0 * PX), 0, c.width, hh, 0, 0, c.width, hh); return tex(c); };
  return { left: part(0, leftW), back: part(leftW, backW) };
}
// "Meet. Work. Create." style: heavy words with round dots.
export function wordsMural(cfg, wm, hm) {
  const c = mk(wm, hm), ctx = c.getContext('2d'), w = c.width, h = c.height; const lines = cfg.lines.filter(Boolean);
  const lh = Math.min(h / (lines.length + 0.6), w * 0.33); let maxW = 0;
  lines.forEach((l, i) => { ctx.font = `400 ${lh}px "Archivo Black"`; maxW = Math.max(maxW, ctx.measureText(l).width + lh * 0.5 + (i % 2) * lh * 0.35); });
  const size = maxW > w * 0.86 ? lh * (w * 0.86) / maxW : lh; const y0 = (h - lines.length * size * 0.98) / 2 + size * 0.82;
  ctx.font = `400 ${size}px "Archivo Black"`; ctx.fillStyle = cfg.ink;
  lines.forEach((l, i) => { const x = w * 0.05 + (i % 2) * size * 0.35; const y = y0 + i * size * 0.98; ctx.fillText(l, x, y); const tw = ctx.measureText(l).width; ctx.beginPath(); ctx.arc(x + tw + size * 0.2, y - size * 0.1, size * 0.13, 0, 7); ctx.fill(); });
  return tex(c);
}
// Red rounded bracket with big quote marks around a frame, plus the quote line above it.
export function quoteFrame(cfg, wm, hm, inner) {
  const c = mk(wm, hm), ctx = c.getContext('2d'), w = c.width, h = c.height; const lw = PX * 0.035; const r = PX * 0.16;
  const [ix, iy, iw, ih] = inner.map((v) => v * PX);
  ctx.strokeStyle = cfg.color; ctx.fillStyle = cfg.color; ctx.lineWidth = lw; ctx.lineCap = 'round';
  const L = ix - PX * 0.12, T = iy - PX * 0.12, R = ix + iw + PX * 0.12, B = iy + ih + PX * 0.12;
  ctx.beginPath(); ctx.moveTo(R - PX * 0.62, T); ctx.lineTo(L + r, T); ctx.arcTo(L, T, L, T + r, r); ctx.lineTo(L, B - PX * 0.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(L + PX * 0.62, B); ctx.lineTo(R - r, B); ctx.arcTo(R, B, R, B - r, r); ctx.lineTo(R, T + PX * 0.5); ctx.stroke();
  const mark = (x, y, s, flip) => { for (const dx of [0, s * 0.62]) { ctx.save(); ctx.translate(x + dx, y); if (flip) ctx.rotate(Math.PI); ctx.beginPath(); ctx.moveTo(-s * 0.24, -s * 0.45); ctx.lineTo(s * 0.24, -s * 0.45); ctx.lineTo(s * 0.24, s * 0.05); ctx.lineTo(-s * 0.05, s * 0.5); ctx.lineTo(-s * 0.16, s * 0.5); ctx.lineTo(-s * 0.02, s * 0.05); ctx.lineTo(-s * 0.24, s * 0.05); ctx.closePath(); ctx.fill(); ctx.restore(); } };
  mark(R - PX * 0.5, T + PX * 0.02, PX * 0.34, false); mark(L + PX * 0.18, B - PX * 0.02, PX * 0.34, true);
  if (cfg.text) { ctx.fillStyle = cfg.ink; const t = cfg.text + (cfg.by ? '   — ' + cfg.by : ''); const size = fitFont(ctx, t, (R - L) - PX * 0.75, PX * 0.2); ctx.font = `400 ${size}px "Archivo Black"`; ctx.fillText(cfg.text, L + PX * 0.05, T - PX * 0.07); if (cfg.by) { const tw = ctx.measureText(cfg.text).width; ctx.font = `700 ${size * 0.62}px "Space Grotesk"`; ctx.fillText('— ' + cfg.by, L + PX * 0.05 + tw + size * 0.6, T - PX * 0.07); } }
  return tex(c);
}

/* ---------- NOW board pages (flip over the top, fall down the back) ---------- */
export function nowPage({ mode, now, next, line, time }) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 720; const ctx = c.getContext('2d'); const col = MODE_INFO[mode].color;
  ctx.fillStyle = '#f7f3ea'; ctx.fillRect(0, 0, 1024, 720);
  ctx.fillStyle = col; ctx.fillRect(0, 0, 1024, 118);
  for (let x = 60; x < 1000; x += 84) { ctx.fillStyle = '#2a2a2a'; ctx.beginPath(); ctx.arc(x, 22, 9, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#fff'; ctx.font = '400 62px "Archivo Black"'; ctx.fillText('NOW', 48, 100);
  ctx.font = '700 46px "JetBrains Mono"'; ctx.textAlign = 'right'; ctx.fillText(time, 976, 98); ctx.textAlign = 'left';
  ctx.fillStyle = '#16181c'; const size = fitFont(ctx, now.split(' ').sort((a, b) => b.length - a.length)[0] || '', 900, 96);
  ctx.font = `400 ${Math.min(size, 92)}px "Archivo Black"`; wrap(ctx, now, 48, 230, 930, Math.min(size, 92) * 1.05, 3);
  if (next) { ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(48, 560, 928, 3); }
  ctx.fillStyle = '#5a5248'; ctx.font = '700 34px "Space Grotesk"'; if (next) wrap(ctx, 'NEXT · ' + next, 48, 612, 930, 40, 1);
  ctx.fillStyle = col; ctx.font = '700 30px "JetBrains Mono"'; ctx.fillText(line, 48, 676);
  return tex(c);
}
