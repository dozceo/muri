// The Windows key and the Copilot key, for whatever you choose in Settings. The watching is done by keys-helper.ps1, a small
// program of its own; it answers with F13 and F14, which hardly any keyboard has. Without a choice it doesn't run at all.
const { spawn } = require('child_process'); const path = require('path');
const DOES = ['windows', 'find', 'note', 'say', 'apps', 'room', 'pet', 'claude', 'nothing'], ONES = ['winKey', 'copilotKey'], ALL = ['winKey', 'winTwice', 'copilotKey', 'copilotTwice'];
const DEF = { winKey: 'windows', winTwice: 'room', copilotKey: 'windows', copilotTwice: 'pet' };
module.exports = ({ cfg, run, calm, tell }) => {
  let p = null, state = 'off', tries = 0, pulse = null, stopped = false; const last = {};
  const on = (k) => cfg[k] !== 'windows', any = () => process.platform === 'win32' && ONES.some(on), line = (s) => { try { p?.stdin.write(s + '\n'); } catch (e) { /* gone */ } };
  // the first press acts at once; a second one right after it takes that back and does the other thing
  function press(k, now = Date.now()) {
    const two = cfg[k === 'winKey' ? 'winTwice' : 'copilotTwice']; if (last[k] && now - last[k] < 420 && two !== 'nothing' && two !== cfg[k]) { last[k] = 0; calm(); return setTimeout(() => run(two), 90); }
    last[k] = now; if (cfg[k] !== 'nothing') run(cfg[k]);
  }
  function start() {
    if (p || stopped) return; const me = p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'keys-helper.ps1')], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] }); let buf = '';
    me.stdin.on('error', () => {}); me.on('error', () => { state = 'error'; });
    me.stdout.on('data', (d) => { buf += d; const l = buf.split(/\r?\n/); buf = l.pop(); for (const s of l) { if (s === 'ready') send(); else if (s === 'on') { if (state !== 'on') { state = 'on'; tell(); } setTimeout(() => { if (p === me) tries = 0; }, 60000).unref?.(); } else if (s.startsWith('error')) { state = 'error'; console.error('keys:', s); tell(); } } });
    me.on('exit', () => { if (p !== me) return; p = null; clearInterval(pulse); if (stopped || !any()) { state = 'off'; return; } if (state !== 'error') state = 'off'; if (++tries < 4) setTimeout(() => any() && start(), 4000 * tries); else { state = 'error'; tell(); } });
    clearInterval(pulse); pulse = setInterval(() => line('beat'), 10000);
  }
  const send = () => line(`keys ${on('winKey') ? 1 : 0} ${on('copilotKey') ? 1 : 0}`);
  function apply() { if (!any()) { const q = p; p = null; clearInterval(pulse); try { q?.stdin.write('quit\n'); } catch (e) { /* gone */ } state = 'off'; return; } tries = 0; if (p) send(); else start(); }
  const shortcuts = () => (any() ? [...(on('winKey') ? [['F13', () => press('winKey')]] : []), ...(on('copilotKey') ? [['F14', () => press('copilotKey')], ['Super+Shift+F14', () => press('copilotKey')]] : [])] : []);
  function set(o) { let ch = false; for (const k of ALL) if (DOES.includes(o[k]) && o[k] !== cfg[k] && !(o[k] === 'windows' && !ONES.includes(k))) { cfg[k] = o[k]; ch = true; } return ch; }
  return { apply, shortcuts, set, press, state: () => state, again: () => line('again'), stop: () => { stopped = true; clearInterval(pulse); try { p?.stdin.write('quit\n'); } catch (e) { /* gone */ } } };
};
module.exports.DEF = DEF; module.exports.ALL = ALL;
