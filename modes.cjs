// Three ways to run the laptop: full speed, every day, and saver. Everyday is the laptop as you had it: the first change writes
// down what was there, and Everyday puts exactly that back. And the scan: what runs that you may not need, with the reason beside it.
// Muri ends or switches nothing by itself. What was measured, and what was left out because it does nothing: docs/MODES.md.
const path = require('path');
const BALANCED = '381b4222-f694-41f0-9685-ff5bb260df2e', NONE = '00000000-0000-0000-0000-000000000000', BEST = 'ded574b5-45a0-4f42-8737-46345c09c238', ECO = '961cc777-2547-4f9d-8174-7d86181b8a7a';
const NAMES = { full: 'Full speed', day: 'Everyday', saver: 'Saver' };
const b64 = (s) => Buffer.from(String(s)).toString('base64'), text = (s) => Buffer.from(s || '', 'base64').toString();
function read(l) { const p = String(l).split(','); if (p.length < 14) return null; const n = (i) => Number(p[i]); return { ac: p[0] === '1', percent: n(1), mw: n(2), left: n(3), plan: p[4], overlay: p[5], hz: n(6), calm: n(7), top: n(8), boostAC: n(9), boostDC: n(10), saver: n(11), saving: p[12] === '1', cpu: n(13) }; }

// Similar things together: [id, name, what you lose, which]. Tested on the file, the name and the Store package, never on the folder
const FAMILIES = [
  ['maker', 'HP and OMEN helpers', 'Fan and light choices made in OMEN go back to normal until you open it. The laptop’s special keys keep working', /(^|[^a-z])omen|lightstudio|apphelpercap|sysinfocap|networkcap|diagscap|touchpoint ?analytics|hp ?insights|hpsupportassistant/i],
  ['remote', 'Phone and remote control', 'Your phone, or another device, can’t reach this laptop through them', /monect|pc ?remote|remoteserverwin|teamviewer|anydesk|rustdesk|parsecd|phoneexperiencehost|crossdevice|yourphone|phone ?link/i],
  ['widgets', 'Widgets and small Windows extras', 'No news panel or desktop widgets. A screenshot with Win+Shift+S still works', /widget|snippingtool|screensketch|copilot/i],
  ['browser', 'Browsers in the background', 'They open a little slower the first time', /^(duckduckgo|msedge|chrome|brave|opera|vivaldi|firefox)\b/i],
  ['chat', 'Chat and mail', 'Nothing new from them until you open them', /^(discord|slack|ms-?teams|teams|whatsapp|5319275a\.whatsapp|telegram|zoom|skype|olk|chatgpt|openai\.chatgpt|microsoft\.outlookforwindows)/i],
  ['games', 'Game launchers and tuning', 'Games start their launcher themselves when you play', /^steam|steam client|epicgames|epicwebhelper|epiconline|eadesktop|eabackground|ealauncher|eaconnect|riotclient|galaxy(client|comm)|ubisoftconnect|battle\.net|xtuservice/i],
  ['nvidia', 'NVIDIA extras', 'No recording overlay and no driver update messages. Games and graphics stay the same', /nvidia (app|overlay|share)|nvsphelper|shadowplay|nvcontainerlocalsystem/i],
  ['adobe', 'Adobe helpers', 'Adobe programs start them when you open one', /adobearm|armsvc|adobeipcbroker|ccxprocess|creative cloud|coresync|acrotray|adobecollabsync|adobeupdateservice|adobenotification|ags(service|m)|agmservice/i],
  ['print', 'Projector and printer tools', 'Plugging in an Epson projector over USB needs it back on. Printing still works', /emp_?ud|epson|printscandoctor/i],
  ['cloud', 'Cloud sync', 'Files stop syncing until you open it', /^(onedrive|googledrivefs|dropbox)/i],
  ['update', 'Update checkers', 'Java won’t tell you about updates', /jusched|jucheck|javaupdate|java update/i],
  ['down', 'Downloads and music', 'They run only while you use them', /^(qbittorrent|utorrent|bittorrent|transmission|webtorrent|spotify|itunes|applemusic)/i],
  ['dev', 'Developer tools', 'Containers and local AI models stop too', /docker|^ollama|^lm studio/i],
];
// never offered: keys, touchpad, sound, graphics drivers, network, security, and what keeps Chrome and Edge safe
const KEEP = /systemevent|hotkey|\betd|elan|synaptics|rtk|realtek|audio|\bdts|nvdisplay|igfx|igcc|intel.?graphics|mcafee|defend|msmpeng|securityhealth|bluetooth|wlan|google ?updat|edge ?update|\bmuri\b/i;
const familyOf = (t) => (KEEP.test(t) ? null : FAMILIES.find((f) => t.split('|').some((x) => x && f[3].test(x))) || null);
const THREE_D = /^(blender|resolve|unity|unrealeditor|godot.*|cinema 4d|maya|3dsmax|houdini.*|obs64|premiere.*|afterfx.*|photoshop|solidworks|sldworks|matlab|ltspice)\.exe$/i; // these want the big chip
// what each mode asks for, built on how the laptop was
function target(mode, was, now) {
  if (mode === 'day') return { ...was };
  if (mode === 'full') return { ...was, plan: BALANCED, overlay: BEST, hz: now.top };
  return { ...was, plan: BALANCED, overlay: ECO, hz: now.calm, boostAC: 0, boostDC: 0, saver: 100 };
}

const storeName = (n) => { const [pub, ...r] = n.split('\\')[0].split('_')[0].split('.'), rest = r.join(' '); return (/\d|^Microsoft/i.test(pub) || !pub ? rest || pub : rest.toLowerCase().includes(pub.toLowerCase()) ? rest : (pub + ' ' + rest).trim()).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^Duck Duck Go/, 'DuckDuckGo'); }; // a Store program's name, from its package

module.exports = ({ cfg, save, ask, send, memory, relaunch, resting, runWsl, elevate, wait = 1500, own = '\n', later = setTimeout }) => {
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
  /* everything that belongs to one program, as one line: what runs, its services, what starts it. picks: the last list that was shown */
  let picks = new Map(), seen = 0; const rows = (l) => (!l || l === '-' || String(l).startsWith('error') ? [] : String(l).split(';').map((x) => x.split(',')));
  const pkgOf = (p) => (String(p).match(/\\WindowsApps\\([^\\_]+)_/i) || [])[1] || '', exeOf = (c) => (String(c).match(/[^\\/"=\s][^\\/"=]*?\.exe/gi) || []).map((x) => x.toLowerCase()).find((x) => !/^(cmd|powershell|pwsh|wscript|cscript|rundll32|explorer|update|conhost)\.exe$/.test(x)) || ''; // the program itself, not what starts it
  async function collect() {
    const all = await memory.every(), sv = rows(await ask('services')).map((r) => r.map(text)), st = rows(await ask('starts')).map(([w, on, , n, c]) => ({ w, on: on === '1', n: text(n), c: text(c) })).filter((x) => x.on && !x.c.toLowerCase().includes(own.toLowerCase())), tk = rows(await ask('tasks')).map((r) => r.map(text));
    const L = new Map(); seen = all.reduce((n, a) => n + a.n, 0);
    const at = (id, fam, name) => { id = id.toLowerCase(); if (!L.has(id)) L.set(id, { id, fam, name, mb: 0, keys: [], wins: 0, svc: [], run: [], task: [], path: '', svcRuns: false }); return L.get(id); };
    for (const [n, d, f] of sv) { const e = exeOf(f), q = familyOf([e, n, d].join('|')); if (q) at(e || n, q[0], d || n).svc.push(n); }
    for (const x of st) { const pkg = x.w === 'p' ? x.n.split('\\')[0].split('_')[0] : '', e = exeOf(x.c), t = [e, x.n, pkg, pkg && storeName(x.n)].join('|'); if (KEEP.test(t)) continue; const q = familyOf(t); at(pkg || (e || x.n), q ? q[0] : 'other', x.w === 'p' ? storeName(x.n) : x.n.replace(/_[0-9A-F]{16,}$/i, '').replace(/\.(lnk|vbs|bat|cmd)$/i, '')).run.push({ w: x.w, n: x.n }); }
    for (const [n, p, c] of tk) { const e = exeOf(c), q = familyOf([e, n].join('|')); if (q) at(e || n, q[0], n).task.push({ p, n }); }
    for (const a of all) {
      if (a.me || memory.GAMES.test(a.path) || a.sound) continue; const pkg = pkgOf(a.path), id = [pkg, a.key].map((x) => x.toLowerCase()).find((x) => x && L.has(x)), q = id ? null : familyOf([a.key, a.title, pkg].join('|')); if (!id && !q) continue; const m = id ? L.get(id) : null;
      if (!m && memory.system(a)) continue; if (a.wins && (a.seen || a.idle < 1800)) { if (m) m.open = true; continue; } // in use: only what starts it is offered
      const t = m || at(pkg || a.key, q[0], memory.nameOf(a)); t.mb += a.mb; if (memory.system(a)) { t.svcRuns = true; continue; } if (t.svc.length && !a.wins) t.svcRuns = true; t.keys.push(a.key); t.wins += a.wins; t.path = t.path || a.path; if (a.title && t.keys.length === 1 && !t.svc.length) t.name = memory.nameOf(a);
    }
    return [...L.values()];
  }
  const q1 = (x) => `'${String(x).replace(/['\u2018\u2019\u201a\u201b]/g, (c) => c + c)}'`, AP = 'HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\';
  // one question from Windows for everything you picked; without a Yes nothing is changed at all
  async function off(ids) {
    const l = ids.map((i) => picks.get(i)).filter(Boolean); if (!l.length) return { ok: false, error: 'Nothing was picked.' }; const S = [];
    for (const m of l) { for (const n of m.svc) S.push(`Set-Service ${q1(n)} -StartupType Disabled; Stop-Service ${q1(n)} -Force`); for (const r of m.run) if ('mw'.includes(r.w)) S.push(`$k = ${q1(AP + (r.w === 'w' ? 'Run32' : 'Run'))}; if (!(Test-Path $k)) { New-Item $k -Force | Out-Null }; Set-ItemProperty $k -Name ${q1(r.n)} -Type Binary -Value ([byte[]](3,0,0,0,0,0,0,0,0,0,0,0))`); for (const t of m.task) S.push(`Disable-ScheduledTask -TaskPath ${q1(t.p)} -TaskName ${q1(t.n)} | Out-Null`); }
    if (S.length) { const r = await elevate(S.map((x) => `try { ${x} } catch {}`).join('; ') + '; exit 0'); if (!r.ok) return r; }
    cfg.off = cfg.off || {}; for (const m of l) { const o = (cfg.off[m.id] = cfg.off[m.id] || { name: m.name, svc: [], run: [], task: [] }), put = (k, x) => { if (!o[k].some((y) => JSON.stringify(y) === JSON.stringify(x))) o[k].push(x); }; m.svc.forEach((x) => put('svc', x)); m.run.forEach((x) => put('run', x)); m.task.forEach((x) => put('task', x)); } save();
    for (const m of l) for (const r of m.run) if ('ufp'.includes(r.w)) await ask(`start ${r.w} 0 ${b64(r.n)}`);
    for (const m of l) for (const k of m.keys) await ask(`end ${b64(k)}`); await new Promise((r) => setTimeout(r, wait));
    for (const m of await collect()) if (ids.includes(m.id) && !m.wins) for (const k of m.keys) await ask(`end ${b64(k)}`); await new Promise((r) => setTimeout(r, wait / 2)); // some only hide beside the clock when their window closes. Starting is switched off first, so nothing brings them straight back
    const left = await collect(), bad = ids.filter((i) => left.some((m) => m.id === i)); return bad.length ? { ok: false, error: `${bad.length} of ${ids.length} didn’t end or can still start. They’re in the list.` } : { ok: true };
  }
  async function back(ids) {
    const l = ids.filter((i) => cfg.off?.[i]), S = []; for (const i of l) { const o = cfg.off[i]; for (const n of o.svc) S.push(`Set-Service ${q1(n)} -StartupType Automatic; Start-Service ${q1(n)}`); for (const r of o.run) if ('mw'.includes(r.w)) S.push(`Set-ItemProperty ${q1(AP + (r.w === 'w' ? 'Run32' : 'Run'))} -Name ${q1(r.n)} -Type Binary -Value ([byte[]](2,0,0,0,0,0,0,0,0,0,0,0))`); for (const t of o.task) S.push(`Enable-ScheduledTask -TaskPath ${q1(t.p)} -TaskName ${q1(t.n)} | Out-Null`); }
    if (S.length) { const r = await elevate(S.map((x) => `try { ${x} } catch {}`).join('; ') + '; exit 0'); if (!r.ok) return r; } for (const i of l) { for (const r of cfg.off[i].run) if ('ufp'.includes(r.w)) await ask(`start ${r.w} 1 ${b64(r.n)}`); delete cfg.off[i]; } save(); return { ok: true };
  }
  // an update of a program likes to switch its helper on again: looked at once after every start, and you are told
  async function returned() { const ids = Object.keys(cfg.off || {}); if (!ids.length) return; const M = await collect(), l = M.filter((m) => cfg.off[m.id] && m.svc.length + m.run.length + m.task.length > 0); if (l.length) send('room:toast', { t: l.length === 1 ? `${l[0].name} starts with Windows again` : `${l.length} things start with Windows again`, s: 'You had switched that off. Scan to end them again.' }); }
  async function scan() {
    const t0 = Date.now(), [, chipLine, now] = [await memory.look(), await ask('chip'), await look()]; const apps = memory.raw(), G = [], group = (t, s, items) => { items = items.filter((i) => !kept().includes(i.id)); if (items.length) G.push({ t, s, items }); };
    const tidy = (a) => ({ name: memory.nameOf(a), icon: '', path: a.path });
    // settings that cost more than they give
    const set1 = []; if (now && now.plan !== BALANCED && mode() === 'day') set1.push({ id: 'plan', name: 'Windows isn’t on its Balanced plan', why: 'Extra plans such as Ultimate Performance use more power and measure about the same speed', act: 'plan', b: 'Use Balanced' });
    if (memory.squeezes() === 0) set1.push({ id: 'squeeze', name: 'Memory squeezing is off', why: 'The SysMain service is switched off, so memory fills sooner', act: 'squeeze', b: 'Turn it on' });
    if (now && !now.ac && now.hz > now.calm && mode() !== 'saver') set1.push({ id: 'hz', name: `The screen runs at ${now.hz} Hz on battery`, why: `${now.calm} Hz uses less, and only scrolling looks less smooth`, act: 'hz', b: `Use ${now.calm} Hz` }); group('Settings', '', set1);
    const M = await collect(); picks = new Map(M.map((m) => [m.id, m])); const fams = [...FAMILIES.map(([id, t, lose]) => ({ id, t, lose })), { id: 'other', t: 'Others that start with Windows', lose: 'Muri doesn’t know these. Leave the ones you’re not sure about' }];
    const families = fams.map((f) => { const l = M.filter((m) => m.fam === f.id && !kept().includes(m.id)).sort((x, y) => y.mb - x.mb); return { ...f, mb: l.reduce((n, m) => n + m.mb, 0), items: l.map((m) => ({ id: m.id, name: m.name, mb: m.mb, runs: m.keys.length > 0 || m.svcRuns, starts: m.svc.length + m.run.length + m.task.length > 0, path: m.path })) }; }).filter((f) => f.items.length).sort((x, y) => (x.id === 'other') - (y.id === 'other') || y.mb - x.mb);
    const sys = (a) => memory.system(a) || a.me;
    group('Open, but not used for a while', '', apps.filter((a) => a.wins && !sys(a) && !a.seen && !a.sound && !a.busy && a.idle > 3600 && a.mb > 250 && !M.some((m) => m.keys.includes(a.key))).map((a) => ({ id: 'shut:' + a.key, ...tidy(a), why: `Last used ${Math.round(a.idle / 3600)} h ago`, mb: a.mb, act: 'shut', key: a.key, b: 'Close it' })));
    const wsl = apps.find((a) => /^vmmemwsl(\.exe)?$/i.test(a.key)), vm = apps.find((a) => /^vmmem(\.exe)?$/i.test(a.key)); if (vm && vm.mb > 200) group('A hidden Linux machine', '', [{ id: 'vm', name: 'Vmmem', why: 'Usually the workspace of the Claude app. Quit Claude from its tray icon and open it again to get this back', mb: vm.mb, act: '' }]);
    if (wsl && wsl.mb > 200) group('Linux inside Windows', '', [{ id: 'wsl', name: 'WSL is running', why: 'Everything open in Linux stops. It starts again when you need it', mb: wsl.mb, act: 'wsl', b: 'Shut it down' }]);
    // who keeps the big graphics chip awake
    const [chip = '', used = ''] = String(chipLine).startsWith('error') ? [] : String(chipLine).split('|'), only = / \(only\)$/.test(chip), short = /nvidia/i.test(chip) ? 'NVIDIA' : 'big graphics';
    if (used && !only) {
      const list = used.split(',').map((x) => x.split(':')), names = String(await ask('names ' + list.map((x) => x[0]).join(','))).split(',').map(text), by = new Map(); names.forEach((k, i) => by.set(k, (by.get(k) || 0) + Number(list[i][1])));
      const on = apps.filter((a) => by.has(a.key) && !memory.system(a) && !THREE_D.test(a.key) && !memory.GAMES.test(a.path)), prefs = on.length ? String(await ask('prefs ' + on.map((a) => b64(a.path)).join(','))).split(',') : [];
      group(`Keeping the ${short} chip awake`, 'On battery this is often the biggest drain. The small chip is enough for these', on.map((a, i) => (a.me ? { id: 'chip:me', name: 'Muri', why: mode() === 'saver' ? 'It moves to the small chip when it starts again' : 'The room is 3D. Saver rests it and moves it to the small chip', act: '' } : { id: 'chip:' + a.key, ...tidy(a), why: prefs[i] === '1' ? 'Set to the small chip. It counts from its next start' : 'Counts from its next start', act: prefs[i] === '1' ? '' : 'chip', key: a.key, b: 'Use the small chip' })));
    }
    const rest = apps.filter((a) => !a.wins && !sys(a) && a.mb >= 150 && !/^vmmem/i.test(a.key) && !M.some((m) => m.keys.includes(a.key))).slice(0, 5); group('Also running', 'Muri doesn’t know these, so it leaves them to you', rest.map((a) => ({ id: 'also:' + a.key, ...tidy(a), why: '', mb: a.mb, act: '' })));
    for (const i of [...G.flatMap((g) => g.items), ...families.flatMap((f) => f.items)]) { if (i.path) i.icon = await memory.iconOf(i.path); delete i.path; }
report = { at: Date.now(), ms: Date.now() - t0, seen, families, groups: G, mb: families.reduce((n, f) => n + f.mb, 0), off: Object.entries(cfg.off || {}).map(([id, o]) => ({ id, name: o.name, back: M.some((m) => m.id === id) })) }; return { ...state(), report };
  }
  async function act(what, key) {
    key = String(key || ''); const app = memory.raw().find((a) => a.key === key), done = async (ok, error) => ({ ...(await scan()), did: { ok, error } });
    if (what === 'look') { if (!p) await look(); return state(); } if (what === 'go') return go(key); if (what === 'scan') return scan();
    if (what === 'auto') { cfg.autoSaver = key === '1'; cfg.autoDone = false; save(); return state(); }
    if (what === 'keep') { cfg.scanKeep = [...kept(), key.slice(0, 200)].slice(-80); save(); return done(true); } if (what === 'unkeep') { cfg.scanKeep = []; save(); return done(true); }
    if (what === 'off' || what === 'back') { let ids = []; try { ids = JSON.parse(key).map(String).slice(0, 200); } catch (e) { /* nothing picked */ } const r = await (what === 'off' ? off(ids) : back(ids)); return done(r.ok, r.error); }
    if (what === 'shut') { const r = await memory.act('close', key); return done(r.did?.ok !== false, r.did?.error); }
    if (what === 'chip') { if (!app?.path || app.me) return done(false, 'It’s no longer there.'); return done((await ask(`prefer 1 ${b64(app.path)}`)) === 'ok', 'Windows didn’t accept it.'); }
    if (what === 'plan') { const ok = await set('plan', BALANCED); return done(ok, 'Windows didn’t accept it.'); }
    if (what === 'hz') { await look(); return done(await set('hz', p.calm), 'The screen didn’t accept it.'); }
    if (what === 'squeeze') { const r = await memory.act('squeeze'); return done(!!r.did?.ok, r.did?.error); }
    if (what === 'wsl') { const ok = await runWsl(); return done(ok, 'WSL didn’t answer.'); } return state();
  }
  function beat() { clearTimeout(timer); if (!stopped) timer = setTimeout(async () => { if (!busy) { await look().catch(() => {}); await auto().catch(() => {}); tell(); } beat(); }, p?.ac ? 60000 : 30000); }
  return { start: async () => { if (cfg.rested) { cfg.off = cfg.off || {}; for (const n of cfg.rested) cfg.off['svc:' + n] = { name: n, svc: [n], run: [], task: [] }; delete cfg.rested; save(); } await settle().catch(() => {}); beat(); setTimeout(() => returned().catch(() => {}), 90000).unref?.(); }, stop: () => { stopped = true; clearTimeout(timer); }, act, go, settle, state, mode, leave: async () => { if (mode() !== 'day') { const f = relaunch; relaunch = () => {}; await go('day'); relaunch = f; } } };
};
Object.assign(module.exports, { read, target, familyOf, FAMILIES, storeName, BALANCED, BEST, ECO, NONE });
