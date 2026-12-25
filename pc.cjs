// What Muri knows about the PC: installed apps, files, what you had open last, and how to open a project's tools.
const path = require('path'); const fs = require('fs'); const os = require('os'); const { Worker } = require('worker_threads'); const { spawn } = require('child_process'); const { fileURLToPath } = require('url');
module.exports = function makePc({ app, shell, dialog, win, ask, iconFor, openTarget, run, IS_WIN }) {
  const home = app.getPath('home'), data = app.getPath('userData'), appData = app.getPath('appData'); const json = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
  const isDir = (p) => { try { return fs.statSync(p).isDirectory(); } catch (e) { return false; } };
  /* ---- how often you open things, so your own things come first ---- */
  const USES = path.join(data, 'uses.json'); const uses = json(USES, {}); let usesT = null;
  function used(t) { const k = String(t).toLowerCase(); const u = uses[k] || { n: 0, t: 0 }; uses[k] = { n: u.n + 1, t: Date.now() }; clearTimeout(usesT); usesT = setTimeout(() => { try { fs.writeFileSync(USES, JSON.stringify(uses)); } catch (e) { /* not fatal */ } }, 1500); }
  const habit = (t) => { const u = uses[String(t).toLowerCase()]; if (!u) return 0; const d = (Date.now() - u.t) / 864e5; return Math.min(40, u.n * 6) * (d < 1 ? 1.2 : d < 7 ? 1 : d < 30 ? 0.6 : 0.3); };
  /* ---- installed apps ---- */
  let apps = [], appsAt = 0, appsBusy = null; const NOT_APP = /(uninstall|readme|release notes|license|help$|documentation|website|remove |repair|report a bug|user guide|manuals?\b|module docs|\bfaqs?\b|get help|^visit |support center|check for updates|error reporter|install additional|reset preferences|speed test|about java|pydoc)/i, SYSTEM = /[\\/](administrative tools|maintenance|system tools|accessibility|accessories|windows powershell|microsoft office tools)[\\/]/i;
  function walkLnk(dir, out, depth = 0) { let es = []; try { es = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; } for (const e of es) { const p = path.join(dir, e.name); if (e.isDirectory()) { if (depth < 4) walkLnk(p, out, depth + 1); } else if (/\.(lnk|url|appref-ms)$/i.test(e.name)) { const name = e.name.replace(/\.[^.]+$/, ''); if (!NOT_APP.test(name)) out.push({ name, path: p }); } } }
  async function loadApps() {
    const out = [];
    if (IS_WIN) {
      walkLnk(path.join(process.env.ProgramData || 'C:\\ProgramData', 'Microsoft', 'Windows', 'Start Menu', 'Programs'), out); walkLnk(path.join(appData, 'Microsoft', 'Windows', 'Start Menu', 'Programs'), out);
      const r = await ask('apps'); if (r && !r.startsWith('error')) { try { const have = new Set(out.map((a) => a.name.toLowerCase())); [].concat(JSON.parse(Buffer.from(r, 'base64').toString('utf8'))).forEach((a) => { if (a?.Name && a?.AppID && !have.has(a.Name.toLowerCase()) && !NOT_APP.test(a.Name)) out.push({ name: a.Name, path: 'shell:AppsFolder\\' + a.AppID, store: 1 }); }); } catch (e) { /* only the Start menu then */ } }
    } else for (const d of ['/usr/share/applications', '/var/lib/snapd/desktop/applications', path.join(home, '.local/share/applications')]) { let fs_ = []; try { fs_ = fs.readdirSync(d); } catch (e) { continue; } fs_.filter((f) => f.endsWith('.desktop')).forEach((f) => { try { const t = fs.readFileSync(path.join(d, f), 'utf8'); if (/^NoDisplay=true/m.test(t)) return; const n = t.match(/^Name=(.+)$/m); if (n) out.push({ name: n[1].trim(), path: path.join(d, f) }); } catch (e) { /* skip */ } }); }
    const seen = new Map(); out.forEach((a) => { const k = a.name.toLowerCase(); if (!seen.has(k)) seen.set(k, a); }); apps = [...seen.values()]; appsAt = Date.now();
  }
  // every program, for the app drawer: name, what opens it, Windows' own picture, and how much you use it
  async function allApps() { await getApps(); await Promise.all(apps.filter((a) => !a.store && a.icon === undefined).map(async (a) => { a.icon = await iconFor(a.path, path.extname(a.path).toLowerCase()).catch(() => ''); })); return apps.map((a) => ({ name: a.name, path: a.path, icon: a.icon || '', store: !!a.store, sys: SYSTEM.test(a.path), use: habit(a.path) })); }
  // a real Windows shortcut that wears the picture you chose in Muri, on the Desktop
  function dressed(name, target, png) {
    if (!IS_WIN) return { ok: false, error: 'This works on Windows' }; const a = apps.find((x) => x.path === target); if (!a) return { ok: false, error: 'That program isn’t there any more' }; const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(png)); if (!m || m[1].length > 2e6) return { ok: false, error: 'No picture' };
    try {
      const img = Buffer.from(m[1], 'base64'), head = Buffer.alloc(22); head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4); head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12); head.writeUInt32LE(img.length, 14); head.writeUInt32LE(22, 18); // an .ico with one 256 px picture in it
      const clean = String(name || a.name).replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'App', dir = path.join(data, 'icons'); fs.mkdirSync(dir, { recursive: true }); const ico = path.join(dir, clean + ' ' + Date.now().toString(36) + '.ico'); fs.writeFileSync(ico, Buffer.concat([head, img]));
      let from = { target: a.path }; if (/\.lnk$/i.test(a.path)) { try { from = shell.readShortcutLink(a.path); } catch (e) { /* plain link */ } } if (a.store) from = { target: path.join(process.env.windir || 'C:\\Windows', 'explorer.exe'), args: a.path };
      let out = path.join(app.getPath('desktop'), clean + '.lnk'); if (fs.existsSync(out)) out = path.join(app.getPath('desktop'), clean + ' - Muri.lnk'); const done = shell.writeShortcutLink(out, fs.existsSync(out) ? 'replace' : 'create', { target: from.target, args: from.args || '', cwd: from.cwd || '', description: from.description || a.name, icon: ico, iconIndex: 0, ...(from.appUserModelId ? { appUserModelId: from.appUserModelId } : {}) });
      return done ? { ok: true, file: path.basename(out) } : { ok: false, error: 'Windows did not take the shortcut' };
    } catch (e) { return { ok: false, error: e.message }; }
  }
  const getApps = () => { if (!apps.length || Date.now() - appsAt > 6e5) appsBusy = appsBusy || loadApps().finally(() => { appsBusy = null; }); return apps.length ? Promise.resolve() : appsBusy; };
  /* ---- the file index ---- */
  let w = null, seq = 0; const waits = new Map(); const stat = { n: 0, at: 0 };
  function start() {
    const roots = [home]; if (IS_WIN) 'DEFGH'.split('').forEach((l) => { if (isDir(l + ':\\')) roots.push(l + ':\\'); });
    const known = ['desktop', 'documents', 'downloads'].map((k) => { try { return app.getPath(k); } catch (e) { return null; } }).filter(Boolean); known.forEach((k) => { if (!roots.some((r) => k.toLowerCase().startsWith(r.toLowerCase()))) roots.push(k); }); // OneDrive or moved folders
    try { w = new Worker(path.join(__dirname, 'finder.cjs'), { workerData: { roots, watch: [...known, path.join(home, 'Muri')].filter(isDir), store: path.join(data, 'files.gz'), home } }); } catch (e) { console.error('finder', e); return; }
    w.on('message', (m) => { if (m.stat) return Object.assign(stat, m.stat); const f = waits.get(m.id); if (f) { waits.delete(m.id); f(m.r); } }); w.on('error', (e) => { console.error('finder', e); w = null; waits.forEach((f) => f([])); waits.clear(); }); getApps();
  }
  const files = (q, limit) => (w ? new Promise((res) => { const id = ++seq; waits.set(id, res); w.postMessage({ id, find: q, limit }); setTimeout(() => { if (waits.delete(id)) res([]); }, 2500); }) : Promise.resolve([]));
  async function find(q) {
    q = String(q || '').trim().slice(0, 120); if (!q) return { apps: [], files: [], stat }; await getApps(); const l = q.toLowerCase(), toks = l.split(/\s+/);
    const A = apps.map((a) => { const n = a.name.toLowerCase(); let s = n === l ? 120 : n.startsWith(l) ? 90 : n.split(/[\s\-.]+/).some((x) => x.startsWith(l)) ? 70 : toks.every((t) => n.includes(t)) ? 45 : 0; if (!s && l.length > 1 && n.split(/\s+/).map((x) => x[0]).join('').startsWith(l)) s = 40; return s ? { ...a, s: s + habit(a.path) - Math.min(12, n.length / 4) } : null; }).filter(Boolean).sort((a, b) => b.s - a.s).slice(0, 6);
    const F = (l.length > 1 ? await files(q, 14) : []).map((f) => ({ ...f, s: f.s + habit(f.path) })).sort((a, b) => b.s - a.s).slice(0, 9);
    await Promise.all([...A.filter((a) => !a.store), ...F].map(async (x) => { x.icon = await iconFor(x.path, x.dir ? '.folder' : path.extname(x.path).toLowerCase()); })); return { apps: A, files: F, stat };
  }
  /* ---- editors: what they had open last ---- */
  const L = process.env.LOCALAPPDATA || '';
  const ED = { cursor: { label: 'Cursor', dirs: ['Cursor'], exe: [path.join(L, 'Programs', 'cursor', 'Cursor.exe'), 'C:\\Program Files\\cursor\\Cursor.exe'], bin: 'cursor' }, antigravity: { label: 'Antigravity', dirs: ['Antigravity', 'Antigravity IDE'], exe: [path.join(L, 'Programs', 'Antigravity', 'Antigravity.exe'), path.join(L, 'Programs', 'Antigravity IDE', 'Antigravity IDE.exe')], bin: 'antigravity' }, code: { label: 'VS Code', dirs: ['Code'], exe: [path.join(L, 'Programs', 'Microsoft VS Code', 'Code.exe'), 'C:\\Program Files\\Microsoft VS Code\\Code.exe'], bin: 'code' } };
  function exeOf(id) { const e = ED[id]; if (!e) return null; for (const x of e.exe) if (IS_WIN && fs.existsSync(x)) return x; const a = apps.find((p) => p.name.toLowerCase() === e.label.toLowerCase() || p.name.toLowerCase().startsWith(e.label.toLowerCase())); if (IS_WIN && a && /\.lnk$/i.test(a.path)) { try { const t = shell.readShortcutLink(a.path).target; if (t && /\.exe$/i.test(t) && fs.existsSync(t)) return t; } catch (x) { /* no target */ } } if (!IS_WIN) for (const d of (process.env.PATH || '').split(':')) if (d && fs.existsSync(path.join(d, e.bin))) return path.join(d, e.bin); return null; }
  const fromUri = (u) => { try { return u && u.startsWith('file://') ? fileURLToPath(u) : ''; } catch (e) { return ''; } };
  function editorFolders() { const out = []; for (const id in ED) for (const d of ED[id].dirs) { const f = path.join(appData, d, 'User', 'globalStorage', 'storage.json'); let st; try { st = fs.statSync(f); } catch (e) { continue; } const j = json(f, {}), ws = j.windowsState || {}; const list = [ws.lastActiveWindow, ...(ws.openedWindows || [])].map((x) => fromUri(x?.folder)).filter(Boolean); let more = []; try { more = Object.keys(j.profileAssociations?.workspaces || {}).map(fromUri).filter(Boolean).reverse(); } catch (e) { /* older version */ } [...new Set([...list, ...more])].slice(0, 6).forEach((p, i) => { if (isDir(p)) out.push({ app: id, label: ED[id].label, path: p, name: path.basename(p), t: i < list.length ? st.mtimeMs - i * 1000 : 0, open: i < list.length }); }); } return out.sort((a, b) => b.t - a.t); }
  function recentFiles() {
    const out = [], had = new Set(); const push = (p, t) => { const k = p.toLowerCase(); if (had.has(k)) return; had.add(k); let st; try { st = fs.statSync(p); } catch (e) { return; } if (st.isFile() && !/\.(lnk|url|exe|msi|dll|tmp|ini)$/i.test(p)) out.push({ name: path.basename(p), path: p, t }); };
    if (IS_WIN) { const dir = path.join(appData, 'Microsoft', 'Windows', 'Recent'); let ns = []; try { ns = fs.readdirSync(dir).filter((n) => /\.lnk$/i.test(n)).map((n) => { try { return [n, fs.statSync(path.join(dir, n)).mtimeMs]; } catch (e) { return [n, 0]; } }).sort((a, b) => b[1] - a[1]).slice(0, 40); } catch (e) { /* recent files are turned off */ } for (const [n, t] of ns) { if (out.length >= 8) break; try { const p = shell.readShortcutLink(path.join(dir, n)).target; if (p) push(p, t); } catch (e) { /* a web page or gone */ } } }
    else { try { const x = fs.readFileSync(path.join(home, '.local/share/recently-used.xbel'), 'utf8'); [...x.matchAll(/<bookmark href="([^"]+)"[^>]*modified="([^"]+)"/g)].map((m) => [fromUri(m[1].replace(/&amp;/g, '&')), Date.parse(m[2])]).sort((a, b) => b[1] - a[1]).slice(0, 12).forEach(([p, t]) => p && push(p, t)); } catch (e) { /* none */ } }
    return out.slice(0, 8);
  }
  async function recent() { const folders = editorFolders(), fl = recentFiles(); await Promise.all(fl.map(async (f) => { f.icon = await iconFor(f.path, path.extname(f.path).toLowerCase()); })); return { folders, files: fl }; }
  /* ---- a project's folder: what changed last, and which tools fit it ---- */
  function pulse(dir) {
    if (!isDir(dir)) return null; const out = { dir, name: path.basename(dir) }; const git = path.join(dir, '.git');
    try { const h = fs.readFileSync(path.join(git, 'HEAD'), 'utf8').trim(); out.branch = h.startsWith('ref:') ? h.split('refs/heads/')[1] : 'detached'; const lg = fs.readFileSync(path.join(git, 'logs', 'HEAD'), 'utf8').trim().split('\n').pop(); const m = lg.match(/> (\d+) [+-]\d+\t(?:commit[^:]*: )?(.*)$/); if (m) { out.commit = m[2].slice(0, 90); out.commitAt = m[1] * 1000; } } catch (e) { /* not a git folder */ }
    try { const u = fs.readFileSync(path.join(git, 'config'), 'utf8').match(/url = (.+)/); if (u) { const r = u[1].trim().replace(/^git@([^:]+):/, 'https://$1/').replace(/\.git$/, ''); if (/^https:\/\/[^\s@]+$/.test(r)) out.repo = r; } } catch (e) { /* no remote */ }
    const p = json(path.join(dir, 'package.json'), null); if (p?.scripts) { const s = p.scripts.dev ? 'dev' : p.scripts.start ? 'start' : ''; if (s) { const c = p.scripts[s], dp = { ...p.dependencies, ...p.devDependencies }; const port = (c.match(/(?:-p|--port)[ =](\d{2,5})/) || [])[1] || (dp.next || dp['react-scripts'] ? 3000 : dp.astro ? 4321 : dp.vite ? 5173 : dp.nuxt ? 3000 : ''); out.dev = s; if (port) out.site = 'http://localhost:' + port; } }
    let best = null, n = 0; const q = [[dir, 0]]; while (q.length && n < 4000) { const [d, k] = q.shift(); let es = []; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { continue; } for (const e of es) { if (e.name.startsWith('.') || /^(node_modules|dist|build|out|coverage|venv|__pycache__|target|package-lock\.json|pnpm-lock\.yaml|next-env\.d\.ts)$/.test(e.name)) continue; const f = path.join(d, e.name); if (e.isDirectory()) { if (k < 6) q.push([f, k + 1]); continue; } if (++n > 4000) break; try { const m = fs.statSync(f).mtimeMs; if (!best || m > best[1]) best = [f, m]; } catch (x) { /* gone */ } } }
    if (best) { out.file = path.relative(dir, best[0]).replace(/\\/g, '/'); out.filePath = best[0]; out.fileAt = best[1]; } out.tools = Object.keys(ED).filter((id) => exeOf(id)); return out;
  }
  async function openWith(tool, dir) {
    if (typeof dir !== 'string' || !path.isAbsolute(dir) || !isDir(dir)) return { ok: false, error: 'That folder isn’t there any more' };
    if (ED[tool]) { const x = exeOf(tool); if (!x) return { ok: false, error: ED[tool].label + ' isn’t installed' }; used(dir); return run(x, [dir]); }
    if (tool === 'folder') { const e = await shell.openPath(dir); return e ? { ok: false, error: e } : { ok: true }; }
    const wt = dir.replace(/;/g, '\\;'); if (tool === 'term') return IS_WIN ? run('wt.exe', ['-d', wt]) : run('foot', ['-D', dir]);
    if (tool === 'dev') { const s = pulse(dir)?.dev; if (!s) return { ok: false, error: 'No start script in this folder' }; const cmd = s === 'dev' ? ['npm', 'run', 'dev'] : ['npm', 'start']; if (!IS_WIN) return run('foot', ['-D', dir, '-H', ...cmd]); const r = await run('wt.exe', ['-w', '0', 'nt', '-d', wt, '--title', path.basename(dir).replace(/;/g, ' '), 'cmd', '/k', ...cmd]); return r; }
    return { ok: false, error: 'Unknown tool' };
  }
  async function pickFolder(from) { const r = await dialog.showOpenDialog(win(), { title: 'Which folder is this project in?', defaultPath: from && isDir(from) ? from : home, properties: ['openDirectory'] }); return r.canceled ? null : r.filePaths[0]; }
  return { start, allApps, dressed, find, recent, pulse, openWith, pickFolder, used, stat, count: () => apps.length, ready: getApps, rebuild: () => w && w.postMessage({ rebuild: 1 }), stop: () => { try { w && w.terminate(); } catch (e) { /* gone */ } } };
};
