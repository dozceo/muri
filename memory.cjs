// The memory light, and naps for programs you aren't using. The measuring and the resting happen in memory.cs, inside the desktop
// helper; what to rest, and when, is decided here. Nothing is ever closed unless you tap Close yourself.
const fs = require('fs'), path = require('path'); const { spawn } = require('child_process');
const WAIT = [600, 180, 60]; // seconds out of sight before a nap: with room to spare, getting full, full
const LEAVE = /^(explorer|muri|electron|applicationframehost|systemsettings|taskmgr|searchhost|startmenuexperiencehost|shellexperiencehost|textinputhost|lockapp|wispr flow|obs64|obs32)\.exe$/i;
const GAMES = /[\\/](steamapps|riot games|epic games|ea games|ubisoft|battle\.net|xboxgames)[\\/]|anticheat|vanguard/i; // their guards don't like being touched
const b64 = (s) => Buffer.from(String(s)).toString('base64'), text = (s) => Buffer.from(s || '', 'base64').toString();
// "total,free,…#program;program" from memory.cs
function read(line) {
  const [h, rest = ''] = String(line).split('#'), n = h.split(',').map(Number); if (n.length < 7 || !n[0]) return null;
  return { total: n[0], free: n[1], limit: n[2], limitFree: n[3], packed: n[4], hears: n[5] === 1, squeezes: n[6], apps: rest.split(';').filter(Boolean).map((x) => { const p = x.split(','); return { key: text(p[0]), n: +p[1], mb: +p[2], cpu: +p[3], io: +p[4], wins: +p[5], seen: p[6] === '1', sound: p[7] === '1', nap: p[8] === '1', idle: +p[9], path: text(p[10]), title: text(p[11]), me: p[13] === '1' }; }) };
}
const levelOf = (m) => { const f = m.free / m.total, l = m.limitFree / m.limit; return f < 0.08 || l < 0.06 ? 2 : f < 0.16 || l < 0.12 ? 1 : 0; };
const nameOf = (a) => (/^vmmemwsl/i.test(a.key) ? 'Linux (WSL)' : /^vmmem/i.test(a.key) ? 'A Linux machine, usually Claude’s' : /^(msmpeng|mssense)/i.test(a.key) ? 'Windows Defender' : a.key === 'svchost.exe' ? 'Windows services' : (a.title || '').replace(/\s*\((?:tm|r)\)|[®™]/gi, '').trim() || a.key.replace(/\.exe$/i, ''));
const system = (a) => !a.path || /^[a-z]:\\windows\\/i.test(a.path);
const mayNap = (a, never = []) => a.wins > 0 && !a.me && !system(a) && !LEAVE.test(a.key) && !GAMES.test(a.path) && !never.includes(a.key);

const PACE = { full: [180, 60, 30], day: WAIT, saver: [120, 60, 30] }; // in the other two modes programs rest sooner
module.exports = ({ cfg, save, ask, send, data, pids, resting, covered, iconFor, tell }) => {
  const mode = () => cfg.mode || 'day', naps = () => cfg.nap || mode() !== 'day';
  const FILE = path.join(data, 'naps.txt'), before = new Map(), calm = new Map(), packed = new Set(), pics = new Map(); let now = null, level = 0, up = 0, down = 0, busy = false, timer = null, open = false, restAt = 0, restDone = false, told = 0, err = '', stopped = false;
  const never = () => cfg.napNever || [];
  const keep = (r) => { if (!r.startsWith('ok ')) return false; try { const s = r.slice(3); if (s === '-') fs.rmSync(FILE, { force: true }); else fs.writeFileSync(FILE, s); } catch (e) { /* only matters after a crash */ } return true; };
  // a program that is working (a render, an upload, a build) is left alone: three quiet looks in a row before it may nap
  function working(m, t) { for (const a of m.apps) { const b = before.get(a.key), s = b ? (t - b.t) / 1000 : 0; a.busy = !!b && s > 0 && ((a.cpu - b.cpu) / 1000 / s > 0.3 || (a.io - b.io) / s > 800); calm.set(a.key, b && !a.busy ? (calm.get(a.key) || 0) + 1 : 0); before.set(a.key, { t, cpu: a.cpu, io: a.io }); } for (const k of before.keys()) if (!m.apps.some((a) => a.key === k)) { before.delete(k); calm.delete(k); } }
  function weigh(m) { const l = levelOf(m); if (l > level) { down = 0; if (++up >= 2) { level = l; up = 0; } } else if (l < level) { up = 0; if (++down >= 3) { level = l; down = 0; } } else up = down = 0; if (!now) level = l; }
  // which programs to rest now, biggest first; pack = its memory is also moved aside, only when it's needed
  function plan(m) {
    if (!naps() || !m.hears) return []; const out = [];
    for (const a of [...m.apps].sort((x, y) => y.mb - x.mb)) { if (!a.nap) packed.delete(a.key); if (!mayNap(a, never()) || a.seen || a.sound) continue; if (a.nap) { if (level > 0 && !packed.has(a.key)) out.push({ key: a.key, pack: true }); } else if (a.idle >= PACE[mode()][level] && (calm.get(a.key) || 0) >= 3) out.push({ key: a.key, pack: level > 0 }); }
    return out.slice(0, level ? 3 : 1);
  }
  async function rest(key, pack) { const r = await ask(`nap ${pack ? 1 : 0} ${b64(key)}`); if (!keep(r)) return false; if (pack) packed.add(key); const a = now?.apps.find((x) => x.key === key); if (a) a.nap = true; return true; }
  async function look() {
    if (busy || stopped) return state(); busy = true;
    try {
      const m = read(await ask('mem ' + process.pid)); if (!m) { err = 'Muri couldn’t read the memory on this computer.'; return state(); } err = ''; working(m, Date.now()); weigh(m); now = m;
      for (const p of plan(m)) if (!stopped) await rest(p.key, p.pack);
      // Muri's own memory, once each time something has covered it for a while
      if (!resting()) { restAt = 0; restDone = false; } else if (!restAt) restAt = Date.now(); else if (!restDone && Date.now() - restAt > (level || mode() !== 'day' ? 15000 : 60000)) { restDone = true; if (level || mode() !== 'day') send('room:deep', true); await new Promise((r) => setTimeout(r, 400)); await ask('pack ' + pids().join(',')); }
      if (level === 2 && covered() && cfg.memTell !== false && Date.now() - told > 7200000) { told = Date.now(); const big = m.apps.filter((a) => a.wins && !a.me && !system(a)).sort((x, y) => y.mb - x.mb)[0]; tell('Memory is full', big ? `${nameOf(big)} uses the most: ${gb(big.mb)}. Tap to see what you can close.` : 'Tap to see what fills it.'); }
      const s = await state(); send('room:memory', s); return s;
    } finally { busy = false; }
  }
  const gb = (mb) => (mb >= 1000 ? (mb / 1024).toFixed(1) + ' GB' : Math.round(mb) + ' MB');
  async function state() {
    if (!now) return { ok: false, error: err }; const list = [...now.apps].sort((x, y) => y.mb - x.mb).slice(0, 14);
    if (open) await Promise.all(list.map(async (a) => { if (a.path && !pics.has(a.key)) { pics.set(a.key, ''); try { pics.set(a.key, (await iconFor(a.path)) || ''); } catch (e) { /* a letter instead */ } } }));
    return { ok: true, error: err, level, total: now.total, free: now.free, packed: now.packed, squeezes: now.squeezes, tight: now.limitFree / now.limit < 0.12, nap: !!cfg.nap, always: mode() !== 'day', naps: now.apps.filter((a) => a.nap).length, apps: list.map((a) => ({ key: a.key, name: a.me ? 'Muri' : nameOf(a), mb: a.mb, n: a.n, idle: a.idle, wins: a.wins, icon: pics.get(a.key) || '', me: a.me, may: mayNap(a, never()), never: never().includes(a.key), shut: a.wins > 0 && !a.me && !system(a), s: a.nap ? 'nap' : a.sound ? 'sound' : a.seen ? 'seen' : a.busy ? 'busy' : a.wins ? 'idle' : 'back' })) };
  }
  function beat() { clearTimeout(timer); if (!stopped) timer = setTimeout(async () => { await look().catch(() => {}); beat(); }, open ? 3000 : mode() === 'saver' ? 20000 : naps() ? 10000 : 30000); }
  async function act(what, key) {
    key = String(key || ''); const a = now?.apps.find((x) => x.key === key);
    if (what === 'open' || what === 'shut-panel') { open = what === 'open'; beat(); return open ? look() : state(); }
    if (what === 'look') return now ? state() : look();
    if (what === 'on' || what === 'off') { cfg.nap = what === 'on'; save(); if (!naps()) keep(await ask('wakeall')); beat(); return look(); }
    if (what === 'squeeze') { const r = await squeeze(); return { ...(await look()), did: r }; }
    if (!a) return { ...(await state()), did: { ok: false, error: 'It’s no longer open.' } };
    if (what === 'never') { cfg.napNever = never().includes(key) ? never().filter((k) => k !== key) : [...never(), key].slice(-60); save(); if (a.nap) keep(await ask('wake ' + b64(key))); return look(); }
    if (what === 'wake') { keep(await ask('wake ' + b64(key))); return look(); }
    if (what === 'nap') { if (!mayNap(a, never())) return state(); const ok = await rest(key, true); return { ...(await look()), did: ok ? { ok } : { ok, error: 'Windows didn’t let Muri rest it.' } }; }
    if (what === 'close') { if (a.me || system(a)) return state(); const r = await ask('shut ' + b64(key)); await new Promise((s) => setTimeout(s, 1200)); return { ...(await look()), did: { ok: r.startsWith('ok'), error: 'It didn’t answer.' } }; }
    return state();
  }
  // Windows asks for permission itself, every time
  function elevate(code) {
    const e = Buffer.from("$ErrorActionPreference='Stop'; " + code, 'utf16le').toString('base64');
    return new Promise((res) => { const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `try { $p = Start-Process powershell.exe -Verb RunAs -WindowStyle Hidden -Wait -PassThru -ArgumentList '-NoProfile -EncodedCommand ${e}'; exit $p.ExitCode } catch { exit 5 }`], { windowsHide: true, stdio: 'ignore' }); p.on('error', () => res({ ok: false, error: 'Windows couldn’t start it.' })); p.on('exit', (c) => res(c === 0 ? { ok: true } : { ok: false, error: c === 5 ? 'Windows needs your Yes for this.' : 'Windows didn’t accept it.' })); });
  }
  const squeeze = () => elevate('try { Set-Service SysMain -StartupType Automatic; Start-Service SysMain; Enable-MMAgent -MemoryCompression; exit 0 } catch { exit 3 }');
  async function start() { try { const s = fs.readFileSync(FILE, 'utf8').trim(); if (/^[\d:,]+$/.test(s)) await ask('putright ' + s); fs.rmSync(FILE, { force: true }); } catch (e) { /* nothing was left napping */ } await look().catch(() => {}); beat(); }
  return { start, look, act, state, elevate, every: async () => read(await ask('mem ' + process.pid + ' all'))?.apps || [], raw: () => now?.apps || [], squeezes: () => now?.squeezes, nameOf, system, GAMES, iconOf: async (f) => { try { return (await iconFor(f)) || ''; } catch (e) { return ''; } }, stop: () => { stopped = true; clearTimeout(timer); try { fs.rmSync(FILE, { force: true }); } catch (e) { /* no file */ } } };
};
Object.assign(module.exports, { read, levelOf, nameOf, mayNap });
