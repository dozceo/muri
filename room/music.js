// Sound for the room: a built-in beat, your own song, the microphone, or (in the Windows app) whatever the PC is playing.
// levels() gives bass, mid and treble 0..1 for the lava lamp, the speakers and the room lights.
import { APP } from './data.js';

let ac = null, an = null, out = null, buf = null, node = null, el = null, seq = 0, stream = null; const S = { on: false, kind: '', name: '', err: '' }; const subs = []; const lv = { bass: 0, mid: 0, high: 0, all: 0 };
export const music = S; export const onMusic = (f) => subs.push(f); const tell = () => subs.forEach((f) => f(S));
function graph() { if (ac) { ac.resume(); return; } ac = new (window.AudioContext || window.webkitAudioContext)(); an = ac.createAnalyser(); an.fftSize = 512; an.smoothingTimeConstant = 0.72; out = ac.createGain(); out.gain.value = 0.7; out.connect(ac.destination); buf = new Uint8Array(an.frequencyBinCount); }
export function volume(v) { graph(); out.gain.value = v; }
export function stop() { clearInterval(seq); seq = 0; if (el) { el.pause(); } if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; } if (node) { try { node.disconnect(); } catch (e) { /* done */ } node = null; } S.on = false; tell(); }

/* the house beat: a slow two-chord loop, made here with oscillators */
export function beat() {
  stop(); graph(); const bus = ac.createGain(); bus.gain.value = 0.9; bus.connect(an); bus.connect(out); node = bus; const spb = 60 / 78 / 4; let step = 0, next = ac.currentTime + 0.06; const f = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const noise = ac.createBuffer(1, ac.sampleRate * 0.3, ac.sampleRate); const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const env = (t, a, d, v) => { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(bus); return g; };
  const tone = (type, n, t, a, d, v, cut) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f(n); const g = env(t, a, d, v); if (cut) { const l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = cut; o.connect(l); l.connect(g); } else o.connect(g); o.start(t); o.stop(t + a + d + 0.05); };
  const hit = (t, d, v, hp) => { const s = ac.createBufferSource(); s.buffer = noise; const h = ac.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = hp; const g = env(t, 0.001, d, v); s.connect(h); h.connect(g); s.start(t); s.stop(t + d + 0.03); };
  const kick = (t) => { const o = ac.createOscillator(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14); const g = env(t, 0.002, 0.3, 0.95); o.connect(g); o.start(t); o.stop(t + 0.35); };
  const chords = [[57, 60, 64, 67], [53, 57, 60, 64], [50, 53, 57, 60], [52, 55, 59, 62]], bass = [33, 29, 38, 28], lead = [76, 0, 0, 72, 0, 74, 0, 0, 67, 0, 0, 69, 0, 0, 0, 0];
  seq = setInterval(() => { while (next < ac.currentTime + 0.14) { const s = step % 16, bar = Math.floor(step / 16) % 4, sw = s % 2 ? spb * 0.22 : 0, t = next + sw; if (s === 0 || s === 7 || s === 10) kick(t); if (s === 4 || s === 12) hit(t, 0.17, 0.34, 1400); if (s % 2 === 0) hit(t, 0.035, s % 4 ? 0.13 : 0.07, 7500); if (s === 0) chords[bar].forEach((n) => { tone('triangle', n, t, 0.05, spb * 15, 0.085, 1300); tone('sine', n + 12, t, 0.3, spb * 14, 0.02); }); if (s === 0 || s === 6 || s === 11) tone('sine', bass[bar], t, 0.012, spb * 4, 0.5); const l = lead[(s + bar * 5) % 16]; if (l && Math.floor(step / 64) % 2) tone('triangle', l, t, 0.01, 0.45, 0.07, 2400); next += spb; step++; } }, 40);
  Object.assign(S, { on: true, kind: 'beat', name: 'House beat', err: '' }); tell();
}
export async function file(f) {
  stop(); graph(); if (!el) { el = new Audio(); el.loop = true; el._n = ac.createMediaElementSource(el); el._n.connect(an); el._n.connect(out); } if (el._u) URL.revokeObjectURL(el._u); el._u = URL.createObjectURL(f); el.src = el._u; try { await el.play(); Object.assign(S, { on: true, kind: 'file', name: f.name.replace(/\.[^.]+$/, ''), err: '' }); } catch (e) { S.err = 'This browser can’t play that file.'; } tell();
}
async function live(get, kind, name) { stop(); graph(); try { stream = await get(); stream.getVideoTracks().forEach((t) => t.stop()); if (!stream.getAudioTracks().length) throw new Error('No sound came with it.'); node = ac.createMediaStreamSource(new MediaStream(stream.getAudioTracks())); node.connect(an); Object.assign(S, { on: true, kind, name, err: '' }); } catch (e) { S.err = kind === 'mic' ? 'The microphone isn’t available here.' : 'Couldn’t listen to this PC’s sound.'; } tell(); }
export const mic = () => live(() => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }), 'mic', 'Microphone');
export const pc = () => live(() => navigator.mediaDevices.getDisplayMedia({ video: true, audio: true }), 'pc', 'This PC');
export const canPc = !!APP; export const canMic = !window.claude?.use && !!navigator.mediaDevices?.getUserMedia;
export function toggle() { if (S.on) { if (S.kind === 'file') { el.pause(); S.on = false; tell(); } else stop(); } else if (S.kind === 'file' && el?.src) { el.play(); S.on = true; tell(); } else beat(); }
export function levels() {
  if (S.on && an) { an.getByteFrequencyData(buf); const avg = (a, b) => { let t = 0; for (let i = a; i < b; i++) t += buf[i]; return t / (b - a) / 255; }; const b = avg(1, 5), m = avg(6, 32), h = avg(40, 130); lv.bass += (b - lv.bass) * (b > lv.bass ? 0.6 : 0.16); lv.mid += (m - lv.mid) * 0.3; lv.high += (Math.min(1, h * 2) - lv.high) * 0.35; } else { lv.bass *= 0.93; lv.mid *= 0.93; lv.high *= 0.93; } lv.all = (lv.bass + lv.mid + lv.high) / 3; return lv;
}
export function thud(v = 1, pitch = 150) { try { graph(); const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(pitch, t); o.frequency.exponentialRampToValueAtTime(pitch * 0.38, t + 0.1); g.gain.setValueAtTime(0.35 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.2); } catch (e) { /* silent */ } }
