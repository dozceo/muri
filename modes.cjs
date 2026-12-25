// Three ways to run the laptop: full speed, every day, and saver. Everyday is the laptop as you had it: the first change writes
// down what was there, and Everyday puts exactly that back. And the scan: what runs that you may not need, with the reason beside it.
// Muri ends or switches nothing by itself. What was measured, and what was left out because it does nothing: docs/MODES.md.
const path = require('path');
const BALANCED = '381b4222-f694-41f0-9685-ff5bb260df2e', NONE = '00000000-0000-0000-0000-000000000000', BEST = 'ded574b5-45a0-4f42-8737-46345c09c238', ECO = '961cc777-2547-4f9d-8174-7d86181b8a7a';
const NAMES = { full: 'Full speed', day: 'Everyday', saver: 'Saver' };
const b64 = (s) => Buffer.from(String(s)).toString('base64'), text = (s) => Buffer.from(s || '', 'base64').toString();
function read(l) { const p = String(l).split(','); if (p.length < 14) return null; const n = (i) => Number(p[i]); return { ac: p[0] === '1', percent: n(1), mw: n(2), left: n(3), plan: p[4], overlay: p[5], hz: n(6), calm: n(7), top: n(8), boostAC: n(9), boostDC: n(10), saver: n(11), saving: p[12] === '1', cpu: n(13) }; }

// programs that often stay behind without a window. end: may be ended from the scan; the text says what you lose
const KNOWN = [
  [/^(steam|steamwebhelper|epicgameslauncher|epicwebhelper|eadesktop|eabackgroundservice|ealauncher|eaconnect_microsoft|riotclientservices|riotclientux|galaxyclient|ubisoftconnect|upc|battle\.net)\.exe$/i, 'Game launcher. Only needed while you play', true],
  [/^(googleupdate|googleupdater|updater|adobearm|jusched|jucheck|microsoftedgeupdate|braveupdate)\.exe$/i, 'Looks for updates. It comes back by itself when needed', true],
  [/^(adobeipcbroker|ccxprocess|creative cloud|creative cloud helper|coresync|acrotray|adobecollabsync|adobenotificationclient|adobe desktop service)\.exe$/i, 'Adobe’s helper. Only needed while you use Adobe', true],
  [/^(monect.*|pcremote.*|remoteserverwin|teamviewer.*|anydesk|rustdesk|parsecd)\.exe$/i, 'Lets another device control this computer. End it unless you’re using that now', true],
  [/^(qbittorrent|utorrent|bittorrent|transmission-qt|webtorrent.*)\.exe$/i, 'Downloads and shares files in the background', true],
  [/^(discord|slack|ms-teams|teams|whatsapp|whatsapp\.root|telegram|zoom|skype|olk|chatgpt)\.exe$/i, 'Mail or chat. Nothing new from it until you open it again', true],
  [/^(omen.*|hp\.omen.*|lightstudio.*)\.exe$/i, 'The laptop maker’s gaming panel. Fan and light choices you made in it may wait until you open it', true],
  [/^(smart ?widgets?.*|widgetsplatformruntime|widgetservice)\.exe$/i, 'Desktop widgets', true],
  [/^(emp_ud.*)\.exe$/i, 'For an Epson projector on a USB cable', true],
  [/^(snippingtool)\.exe$/i, 'Snipping Tool, still waiting after a screenshot', true],
  [/^(spotify|itunes|itunestray|applemusic)\.exe$/i, 'Music, without a window', true],
  [/^(widgets|phoneexperiencehost|crossdeviceservice|copilot|yourphone)\.exe$/i, 'A Windows extra: widgets, Phone Link or Copilot', true],
  [/^(msedge|chrome|brave|opera|vivaldi|duckduckgo)\.exe$/i, 'A browser that runs in the background without a window', true],
  [/^(docker desktop|com\.docker\.backend|com\.docker\.build)\.exe$/i, 'Docker. Its containers stop too', true],
  [/^(ollama|ollama app|lm studio)\.exe$/i, 'A local AI model. It loads again when you ask it something', true],
  [/^(onedrive|googledrivefs|dropbox)\.exe$/i, 'Keeps your files in sync. That pauses until you open it again', true],
  [/^(nvidia overlay|nvidia share|nvidia app)\.exe$/i, 'NVIDIA’s recording overlay', true],
  [/^(node|bun|deno|python|pythonw|java|javaw)\.exe$/i, 'A script or local site you or a tool started. Stop it where you started it', false],
];
// services from the laptop maker and from programs, that start with Windows whether you use them or not
const EXTRA = [
  [/[\\/](apphelpercap|sysinfocap|networkcap|diagscap)\.exe/i, 'HP’s support helper. HP Support Assistant works less well without it'],
  [/touchpointanalytics|hpinsights|insightsanalytics/i, 'Sends HP information about how the laptop is used'], [/hpprintscandoctor/i, 'Printer repair tool'],
  [/monect/i, 'Lets a phone control this computer'], [/xtuservice/i, 'Intel’s overclocking tool'], [/emp_ud/i, 'For an Epson projector on a USB cable'],
  [/armsvc|adobeupdateservice|googleupdater?\.exe|edgeupdate|braveupdate/i, 'Looks for updates'], [/eabackgroundservice|epiconlineservices|steamservice|galaxy.*service/i, 'Game launcher'], [/teamviewer_service|anydesk|rustdesk/i, 'Lets another device control this computer'],
]; // never here: keys, touchpad, sound, graphics, network and security. Those services stay
const THREE_D = /^(blender|resolve|unity|unrealeditor|godot.*|cinema 4d|maya|3dsmax|houdini.*|obs64|premiere.*|afterfx.*|photoshop|solidworks|sldworks|matlab|ltspice)\.exe$/i; // these want the big chip
const known = (k) => KNOWN.find(([re]) => re.test(k));
// what each mode asks for, built on how the laptop was
function target(mode, was, now) {
  if (mode === 'day') return { ...was };
  if (mode === 'full') return { ...was, plan: BALANCED, overlay: BEST, hz: now.top };
  return { ...was, plan: BALANCED, overlay: ECO, hz: now.calm, boostAC: 0, boostDC: 0, saver: 100 };
}

const storeName = (n) => { const [pub, ...r] = n.split('\\')[0].split('_')[0].split('.'), rest = r.join(' '); return (/\d|^Microsoft/i.test(pub) || !pub ? rest || pub : rest.toLowerCase().includes(pub.toLowerCase()) ? rest : (pub + ' ' + rest).trim()).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^Duck Duck Go/, 'DuckDuckGo'); }; // a Store program's name, from its package

module.exports = ({ cfg, save, ask, send, memory, relaunch, resting, openSettings, runWsl, elevate, own = '\n', later = setTimeout }) => {
  let p = null, busy = false, report = null, timer = null, changedAt = 0, stopped = false, unsaved = 0; const kept = () => cfg.scanKeep || [];
  const mode = () => cfg.mode || 'day', side = (x) => (x.ac ? 'ac' : 'dc');
  async function look() { const r = read(await ask('power')); if (r) { p = r; learn(); } return p; }
  // watts from the battery, learned per mode, so the difference on this laptop is a measured one
  function learn() { if (!p || p.ac || p.mw < 1000 || p.mw > 250000 || Date.now() - changedAt < 90000) return; const w = (cfg.watts = cfg.watts || {}), o = w[mode()] || { w: 0, n: 0 }; o.n++; o.w += (p.mw / 1000 - o.w) / Math.min(o.n, 60); w[mode()] = o; if (++unsaved >= 10) { unsaved = 0; save(); } }
  const set = async (...a) => { const r = String(await ask('pset ' + a.join(' '))); return r.startsWith('ok'); };
  async function apply(to, from) {
    const out = [], did = (t, ok) => out.push({ t, ok });
    if (to.plan && to.plan !== from.plan) did(to.plan === BALANCED ? 'Balanced power plan' : 'Your own power plan', await set('plan', to.plan));
    if (to.overlay !== from.overlay) did('Power mode: ' + ({ [BEST]: 'best performance', [ECO]: 'best efficiency', [NONE]: 'balanced' }[to.overlay] || 'as it was'), await set('overlay', to.overlay));
    if (to.boostAC >= 0 && to.boostDC >= 0 && (to.boostAC !== from.boostAC || to.boostDC !== from.boostDC)) did(to.boostDC === 0 ? 'No short bursts of extra processor speed' : 'Processor bursts as they were', await set('boost', to.boostAC, to.boostDC));
    if (to.saver >= 0 && to.saver !== from.saver) did(to.saver === 100 ? 'Windows energy saver whenever it’s on battery' : 'Windows energy saver as it was', await set('saver', to.saver));
    if (to.hz && to.hz !== from.hz) did(`Screen at ${to.hz} Hz, was ${from.hz}`, await set('hz', to.hz)); return out;
  }
  const snap = (x) => ({ plan: x.plan, hz: x.hz, boostAC: x.boostAC, boostDC: x.boostDC, saver: x.saver });
  async function go(to) {
    if (!NAMES[to]) return state(); if (busy) return state(); busy = true;
    try {
      const now = await look(); if (!now) return { ...state(), did: { ok: false, error: 'Windows didn’t answer.' } }; const from = mode(); if (from === to && !cfg.modeAgain) return state();
      if (from === 'day') { cfg.before = snap(now); cfg.overlays = { [side(now)]: now.overlay }; save(); } else if (cfg.overlays && !cfg.overlays[side(now)]) cfg.overlays[side(now)] = now.overlay; // written down before anything changes
      const was = { ...(cfg.before || snap(now)), overlay: cfg.overlays?.[side(now)] || NONE }, steps = await apply(target(to, was, now), now); cfg.mode = to; changedAt = Date.now();
      if (to === 'day') { const o = { ...(cfg.overlays || {}) }; delete o[side(now)]; cfg.owed = o; cfg.before = cfg.overlays = null; } else cfg.owed = null;
      cfg.steps = steps; save(); await look(); const again = (from === 'saver') !== (to === 'saver'); if (again) later(relaunch, 900); return { ...state(), did: { ok: true, again } }; // the graphics chip is chosen when Muri starts
    } finally { busy = false; }
  }
  // Windows keeps one power mode for the charger and one for the battery: the other one follows when you plug in or out. And a restart forgets the refresh rate
  async function settle() {
    if (busy) return; busy = true; try { const now = await look(); if (!now) return; const s = side(now);
      if (mode() === 'day') { if (cfg.owed?.[s]) { await set('overlay', cfg.owed[s]); delete cfg.owed[s]; save(); } }
      else { cfg.overlays = cfg.overlays || {}; if (!cfg.overlays[s]) { cfg.overlays[s] = now.overlay; save(); } await apply(target(mode(), { ...(cfg.before || snap(now)), overlay: cfg.overlays[s] }, now), now); }
      changedAt = Date.now(); await look();
    } finally { busy = false; } tell();
  }
  async function auto() { if (cfg.autoSaver && mode() !== 'saver' && p && !p.ac && p.percent >= 0 && p.percent <= 25 && !cfg.autoDone) { cfg.autoDone = true; await go('saver'); } else if (p?.ac && cfg.autoDone) { cfg.autoDone = false; save(); } }
  const state = () => ({ ok: !!p, mode: mode(), names: NAMES, power: p && { ac: p.ac, percent: p.percent, w: p.mw / 1000, left: p.left, hz: p.hz, cpu: p.cpu, saving: p.saving }, watts: Object.fromEntries(Object.entries(cfg.watts || {}).filter(([, v]) => v.n >= 10).map(([k, v]) => [k, Math.round(v.w * 10) / 10])), steps: cfg.steps || [], auto: !!cfg.autoSaver });
  const tell = () => send('room:modes', state());

  /* ---------- the scan ---------- */
  const extras = async () => { const l = String(await ask('services')); if (l === '-' || l.startsWith('error')) return []; return l.split(';').map((x) => x.split(',').map(text)).map(([n, d, f]) => ({ n, d, why: EXTRA.find(([re]) => re.test(f))?.[1] })).filter((x) => x.why && /^[\w .()\-]{1,120}$/.test(x.n)); };
  async function scan() {
    const t0 = Date.now(), [, chipLine, startLine, now] = [await memory.look(), await ask('chip'), await ask('starts'), await look()]; const apps = memory.raw(), G = [], group = (t, s, items) => { items = items.filter((i) => !kept().includes(i.id)); if (items.length) G.push({ t, s, items }); };
    const tidy = (a) => ({ name: memory.nameOf(a), icon: '', path: a.path });
    // settings that cost more than they give
    const set1 = []; if (now && now.plan !== BALANCED && mode() === 'day') set1.push({ id: 'plan', name: 'Windows isn’t on its Balanced plan', why: 'Extra plans such as Ultimate Performance use more power and measure about the same speed', act: 'plan', b: 'Use Balanced' });
    if (memory.squeezes() === 0) set1.push({ id: 'squeeze', name: 'Memory squeezing is off', why: 'The SysMain service is switched off, so memory fills sooner', act: 'squeeze', b: 'Turn it on' });
    if (now && !now.ac && now.hz > now.calm && mode() !== 'saver') set1.push({ id: 'hz', name: `The screen runs at ${now.hz} Hz on battery`, why: `${now.calm} Hz uses less, and only scrolling looks less smooth`, act: 'hz', b: `Use ${now.calm} Hz` }); group('Settings', '', set1);
    // behind the scenes, without a window
    const sys = (a) => memory.system(a) || a.me; group('Running without a window', 'You may not need these right now', apps.filter((a) => !a.wins && !sys(a) && !a.sound && a.mb >= 15 && known(a.key)).sort((x, y) => y.mb - x.mb).map((a) => { const [, why, end] = known(a.key); return { id: 'end:' + a.key, ...tidy(a), why, mb: a.mb, act: end ? 'end' : '', key: a.key, b: 'End it' }; }));
    group('Open, but not used for a while', '', apps.filter((a) => a.wins && !sys(a) && !a.seen && !a.sound && !a.busy && a.idle > 3600 && a.mb > 250).map((a) => ({ id: 'shut:' + a.key, ...tidy(a), why: `Last used ${Math.round(a.idle / 3600)} h ago`, mb: a.mb, act: 'shut', key: a.key, b: 'Close it' })));
    const wsl = apps.find((a) => /^vmmemwsl(\.exe)?$/i.test(a.key)), vm = apps.find((a) => /^vmmem(\.exe)?$/i.test(a.key)); if (vm && vm.mb > 200) group('A hidden Linux machine', '', [{ id: 'vm', name: 'Vmmem', why: 'Usually the workspace of the Claude app. Quit Claude from its tray icon and open it again to get this back', mb: vm.mb, act: '' }]);
    const sv = await extras(); if (sv.length) { group('Helpers that start with Windows', 'They would then start only when something asks for them. Windows asks you once', sv.map((x) => ({ id: 'svc:' + x.n, name: x.d, why: x.why, act: '', left: true }))); const g = G[G.length - 1]; if (g?.items[0]?.id.startsWith('svc:')) g.all = { act: 'svc', key: 'off', b: g.items.length > 1 ? `Rest all ${g.items.length}` : 'Rest it' }; }
    if (cfg.rested?.length) G.push({ t: 'Resting now', s: `${cfg.rested.length} ${cfg.rested.length === 1 ? 'helper starts' : 'helpers start'} only when needed`, items: [], all: { act: 'svc', key: 'on', b: 'Put them back' } });
    if (wsl && wsl.mb > 200) group('Linux inside Windows', '', [{ id: 'wsl', name: 'WSL is running', why: 'Everything open in Linux stops. It starts again when you need it', mb: wsl.mb, act: 'wsl', b: 'Shut it down' }]);
    // who keeps the big graphics chip awake
    const [chip = '', used = ''] = String(chipLine).startsWith('error') ? [] : String(chipLine).split('|'), only = / \(only\)$/.test(chip), short = /nvidia/i.test(chip) ? 'NVIDIA' : 'big graphics';
    if (used && !only) {
      const list = used.split(',').map((x) => x.split(':')), names = String(await ask('names ' + list.map((x) => x[0]).join(','))).split(',').map(text), by = new Map(); names.forEach((k, i) => by.set(k, (by.get(k) || 0) + Number(list[i][1])));
      const on = apps.filter((a) => by.has(a.key) && !memory.system(a) && !THREE_D.test(a.key) && !memory.GAMES.test(a.path)), prefs = on.length ? String(await ask('prefs ' + on.map((a) => b64(a.path)).join(','))).split(',') : [];
      group(`Keeping the ${short} chip awake`, 'On battery this is often the biggest drain. The small chip is enough for these', on.map((a, i) => (a.me ? { id: 'chip:me', name: 'Muri', why: mode() === 'saver' ? 'It moves to the small chip when it starts again' : 'The room is 3D. Saver rests it and moves it to the small chip', act: '' } : { id: 'chip:' + a.key, ...tidy(a), why: prefs[i] === '1' ? 'Set to the small chip. It counts from its next start' : 'Counts from its next start', act: prefs[i] === '1' ? '' : 'chip', key: a.key, b: 'Use the small chip' })));
    }
    if (startLine && startLine !== '-' && !String(startLine).startsWith('error')) {
      const st = String(startLine).split(';').map((x) => x.split(',')).map(([w, on, mine, n, c]) => ({ w, on: on === '1', mine: mine === '1', n: text(n), c: text(c) })).filter((x) => x.on && !x.c.toLowerCase().includes(own.toLowerCase()) && !/muri|securityhealth|defender|mcafee|realtek|rtkaud|synaptics|elan|touchpad/i.test(x.n + x.c));
      group('Starts with Windows', 'It can still be opened by hand', st.map((x) => { const exe = (x.c.match(/([^\\/"]+\.exe)/i) || [])[1] || '', k = known(exe) || (x.w === 'p' && [storeName(x.n).split(' ')[0], storeName(x.n).replace(/ |Desktop$/g, '')].map((q) => known(q + '.exe')).find(Boolean)); return { id: 'start:' + x.w + ':' + x.n, name: (x.w === 'p' ? storeName(x.n) : x.n).replace(/_[0-9A-F]{16,}$/i, '').replace(/\.(lnk|vbs|bat|cmd)$/i, ''), why: k ? k[1] : 'Muri doesn’t know this one', act: x.mine ? 'start' : 'startpage', key: x.w + ':' + x.n, b: x.mine ? 'Don’t start it' : 'Open settings' }; }));
    }
    const rest = apps.filter((a) => !a.wins && !sys(a) && !known(a.key) && a.mb >= 150 && !/^vmmem/i.test(a.key)).slice(0, 5); group('Also running', 'Muri doesn’t know these, so it leaves them to you', rest.map((a) => ({ id: 'also:' + a.key, ...tidy(a), why: '', mb: a.mb, act: '' })));
    for (const i of G.flatMap((g) => g.items)) { if (i.path) i.icon = await memory.iconOf(i.path); delete i.path; }
    report = { at: Date.now(), ms: Date.now() - t0, seen: apps.reduce((s, a) => s + a.n, 0), mb: G.filter((g) => /window|while|Linux/.test(g.t)).flatMap((g) => g.items).filter((i) => i.act).reduce((s, i) => s + (i.mb || 0), 0), groups: G }; return { ...state(), report };
  }
  async function act(what, key) {
    key = String(key || ''); const app = memory.raw().find((a) => a.key === key), done = async (ok, error) => ({ ...(await scan()), did: { ok, error } });
    if (what === 'look') { if (!p) await look(); return state(); } if (what === 'go') return go(key); if (what === 'scan') return scan();
    if (what === 'auto') { cfg.autoSaver = key === '1'; cfg.autoDone = false; save(); return state(); }
    if (what === 'keep') { cfg.scanKeep = [...kept(), key.slice(0, 200)].slice(-80); save(); return done(true); } if (what === 'unkeep') { cfg.scanKeep = []; save(); return done(true); }
    if (what === 'end') { if (!app || app.wins || memory.system(app) || app.me || !known(key)?.[2]) return done(false, 'It’s no longer there.'); const r = await ask('end ' + b64(key)); await new Promise((s) => setTimeout(s, 700)); return done(r.startsWith('ok'), 'Windows didn’t let Muri end it.'); }
    if (what === 'shut') { const r = await memory.act('close', key); return done(r.did?.ok !== false, r.did?.error); }
    if (what === 'chip') { if (!app?.path || app.me) return done(false, 'It’s no longer there.'); return done((await ask(`prefer 1 ${b64(app.path)}`)) === 'ok', 'Windows didn’t accept it.'); }
    if (what === 'start') { const [w, ...n] = key.split(':'); return done((await ask(`start ${'fp'.includes(w) ? w : 'u'} 0 ${b64(n.join(':'))}`)) === 'ok', 'Windows didn’t accept it.'); }
    if (what === 'svc') {
      const back = key === 'on', l = back ? (cfg.rested || []) : (await extras()).filter((x) => !kept().includes('svc:' + x.n)).map((x) => x.n); if (!l.length) return done(true); const names = l.map((n) => `'${n.replace(/'/g, "''")}'`).join(',');
      const r = await elevate(back ? `foreach ($n in ${names}) { try { Set-Service $n -StartupType Automatic; Start-Service $n } catch {} }; exit 0` : `foreach ($n in ${names}) { try { Set-Service $n -StartupType Manual; Stop-Service $n -Force } catch {} }; exit 0`); if (!r.ok) return done(false, r.error);
      const still = new Set((await extras()).map((x) => x.n)); cfg.rested = back ? l.filter((n) => !still.has(n)) : [...new Set([...(cfg.rested || []), ...l.filter((n) => !still.has(n))])]; save(); const bad = l.filter((n) => still.has(n) !== back).length; return done(!bad, `${bad} didn’t change.`); // read back from Windows, not assumed
    }
    if (what === 'startpage') { openSettings('ms-settings:startupapps'); return state(); }
    if (what === 'plan') { const ok = await set('plan', BALANCED); return done(ok, 'Windows didn’t accept it.'); }
    if (what === 'hz') { await look(); return done(await set('hz', p.calm), 'The screen didn’t accept it.'); }
    if (what === 'squeeze') { const r = await memory.act('squeeze'); return done(!!r.did?.ok, r.did?.error); }
    if (what === 'wsl') { const ok = await runWsl(); return done(ok, 'WSL didn’t answer.'); } return state();
  }
  function beat() { clearTimeout(timer); if (!stopped) timer = setTimeout(async () => { if (!busy) { await look().catch(() => {}); await auto().catch(() => {}); tell(); } beat(); }, p?.ac ? 60000 : 30000); }
  return { start: async () => { await settle().catch(() => {}); beat(); }, stop: () => { stopped = true; clearTimeout(timer); }, act, go, settle, state, mode, leave: async () => { if (mode() !== 'day') { const f = relaunch; relaunch = () => {}; await go('day'); relaunch = f; } } };
};
Object.assign(module.exports, { read, target, known, EXTRA, storeName, BALANCED, BEST, ECO, NONE });
