// What Muri sees of the laptop while you work: your open windows, the volume, its own health,
// a look inside a file, and new versions of itself. Everything here stays on this computer.
const path = require('path'); const fs = require('fs'); const os = require('os'); const crypto = require('crypto'); const { pathToFileURL } = require('url');
const readZip = require('./zip.cjs');
const { BrowserWindow, desktopCapturer, nativeImage, powerMonitor, screen, globalShortcut, net } = require('electron');

module.exports = function makeDesk({ app, ask, win, hwnd, send, cfg, saveCfg, isAttached, reattach, isResting, isStill = () => false, shortcuts, pc, iconFor, quit, IS_WIN, PKG, started }) {
  const DATA = app.getPath('userData'), HERE = app.getAppPath(); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const timers = []; const every = (ms, f) => { const t = setInterval(f, ms); t.unref?.(); timers.push(t); };

  /* ---------- the windows you have open ---------- */
  const NICE = { chrome: 'Chrome', msedge: 'Edge', firefox: 'Firefox', brave: 'Brave', code: 'VS Code', cursor: 'Cursor', explorer: 'Files', windowsterminal: 'Terminal', powershell: 'PowerShell', cmd: 'Terminal', claude: 'Claude', antigravity: 'Antigravity', figma: 'Figma', notion: 'Notion', obsidian: 'Obsidian', blender: 'Blender', resolve: 'DaVinci Resolve', winword: 'Word', excel: 'Excel', powerpnt: 'PowerPoint', notepad: 'Notepad', spotify: 'Spotify', discord: 'Discord', slack: 'Slack' };
  const SKIP = /^(textinputhost|shellexperiencehost|searchhost|startmenuexperiencehost|lockapp|nvidia overlay|nvidia share|nvcontainer|gamebar|gamebarftserver|cua-driver)$/i; // helpers and overlays, never something you opened
  const b64 = (s) => Buffer.from(s || '', 'base64').toString('utf8');
  let list = [], front = 0, vol = { v: -1, m: false }, looking = false, key = '', failed = '', known = false; const pics = new Map(); // handle -> { url, sum, t }
  function parse(r) {
    const [v, rest = ''] = r.split('#'), [a, m] = v.split('|'); vol = { v: Number(a), m: m === '1' };
    list = rest ? rest.split(';').map((q) => { const [h, min, fg, p, d, t] = q.split(','); const file = b64(p), exe = path.win32.basename(file).replace(/\.exe$/i, ''), title = b64(t); const store = /^applicationframehost$/i.test(exe); const name = store ? title : NICE[exe.toLowerCase()] || b64(d).replace(/^(Google|Microsoft|Mozilla) /, '').slice(0, 28) || exe; return { h: Number(h), min: min === '1', fg: fg === '1', path: file, exe, app: name, title: store ? '' : tidy(title, name, b64(d)) }; }).filter((w) => w.h && !SKIP.test(w.exe)) : [];
    front = (list.find((w) => w.fg) || list.find((w) => !w.min) || {}).h || 0;
  }
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function tidy(t, ...names) { for (const n of names) if (n) t = t.replace(new RegExp('\\s+[-\\u2013\\u2014]\\s+(Google |Microsoft |Mozilla )?' + esc(n) + '$', 'i'), ''); return t.replace(/^[\u25cf*•]\s*/, '').trim(); }
  const icons = new Map(); async function iconOf(w) { if (!w.path) return ''; if (!icons.has(w.path)) icons.set(w.path, await iconFor(w.path, '.exe').catch(() => '')); return icons.get(w.path); }
  async function look(quietly) {
    if (looking || !IS_WIN || !win()) return; looking = true; let r; try { r = await ask('look ' + hwnd()); } finally { looking = false; }
    if (!r || r.startsWith('error')) { failed = r || 'no answer'; return; } failed = ''; known = true; const was = vol.v + '|' + vol.m, f0 = front; parse(r);
    const k = list.map((w) => [w.h, w.min, w.h === front, w.title].join()).sort().join('|'); if (vol.v + '|' + vol.m !== was) send('desk:volume', vol);
    if (k !== key) { key = k; for (const h of pics.keys()) if (!list.some((w) => w.h === h)) pics.delete(h); await tell(); if (front !== f0 && !quietly) setTimeout(() => shoot(), 1100); }
  }
  async function snapshot() { return Promise.all(list.map(async (w) => ({ h: w.h, app: w.app, title: w.title, min: w.min, front: w.h === front, icon: await iconOf(w) }))); }
  const tell = async () => send('desk:windows', await snapshot());
  // Small pictures of the windows for the card box. Kept in memory only. A minimised window keeps its last picture.
  let shooting = false, shotAt = 0, own = false; const seen = { asked: 0, empty: 0, from: '', error: '' }; // own: Chromium's capture doesn't work here, so the helper takes them
  async function shoot() {
    if (shooting || cfg.linePics === false || !list.some((w) => !w.min)) return; shooting = true; shotAt = Date.now(); const out = {};
    const take = (h, j) => { const sum = crypto.createHash('md5').update(j).digest('hex'); if (pics.get(h)?.sum === sum) return; const url = 'data:image/jpeg;base64,' + j.toString('base64'); pics.set(h, { url, sum, t: Date.now() }); out[h] = url; }; const got = new Set();
    if (!own) try {
      for (const s of await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 640, height: 400 }, fetchWindowIcons: false })) {
        const h = Number(String(s.id).split(':')[1]), w = list.find((x) => x.h === h); seen.asked++; if (!w || w.min) continue; if (s.thumbnail.isEmpty()) { seen.empty++; continue; }
        got.add(h); take(h, s.thumbnail.toJPEG(74)); seen.from = 'chromium';
      }
      if (!got.size) own = true;
    } catch (e) { own = true; seen.error = e.message; }
    for (const w of list.filter((q) => !q.min && !got.has(q.h)).slice(0, 8)) { const r = await ask('shot ' + w.h); if (r.length > 200) { take(w.h, Buffer.from(r, 'base64')); seen.from = own ? 'helper' : seen.from + '+helper'; } else if (r.startsWith('error')) { seen.error = r; break; } }
    shooting = false; if (Object.keys(out).length) send('desk:pics', out);
  }
  async function act(what, h) {
    h = Number(h); const w = list.find((x) => x.h === h); if (!w || !['front', 'min', 'close'].includes(what)) return { ok: false, error: 'That window is gone' }; const r = await ask(what + ' ' + h); if (r !== 'ok') { look(); return { ok: false, error: r === 'gone' ? 'That window is gone' : 'Windows didn’t allow it' }; }
    if (what === 'close') { await sleep(900); await look(); if (list.some((x) => x.h === h)) { await ask('front ' + h); return { ok: true, asks: true, app: w.app }; } } else setTimeout(look, 350); return { ok: true };
  }
  async function volume(v) { const r = await ask(v === undefined ? 'vol' : 'vol ' + Math.max(0, Math.min(1, Number(v) || 0)).toFixed(3)); return knob(r); }
  async function mute(m) { return knob(await ask('mute ' + (m ? 1 : 0))); }
  function knob(r) { if (!/^-?[\d.]+\|[01]$/.test(r)) return { v: -1, m: false }; const [a, m] = r.split('|'); vol = { v: Number(a), m: m === '1' }; return vol; }

  /* ---------- the check-up: is everything really working on this computer? ---------- */
  let last = null; const CHECK = path.join(DATA, 'check-up'); try { last = JSON.parse(fs.readFileSync(path.join(CHECK, 'report.json'), 'utf8')); } catch (e) { /* first time */ }
  const inRoom = (js, ms = 4000) => Promise.race([win() ? win().webContents.executeJavaScript(js) : Promise.reject(new Error('no room')), sleep(ms).then(() => { throw new Error('the room didn’t answer'); })]);
  async function checkup(why = 'you asked') {
    const rows = [], add = (id, t, ok, s = '') => rows.push({ id, t, ok, s }); const desk = IS_WIN ? await ask('isdesk ' + hwnd()) : 'none'; const joined = isAttached() && (!IS_WIN || /^(Progman|WorkerW)$/.test(desk));
    add('desk', 'Is the desktop', cfg.desktopMode ? joined : null, cfg.desktopMode ? (joined ? 'inside ' + (desk === 'none' ? 'the session' : desk) : 'runs as a window: ' + desk) : 'you chose a window');
    const keys = shortcuts(), up = keys.filter((k) => globalShortcut.isRegistered(k)); add('keys', `${up.length} of ${keys.length} shortcuts`, up.length === keys.length, up.length === keys.length ? '' : 'taken: ' + keys.filter((k) => !up.includes(k)).join(', '));
    add('wake', 'Wakes after sleep', cfg.wake ? !!cfg.wake.ok : null, cfg.wake ? cfg.wake.s || '' : 'not slept yet');
    await pc().ready?.(); const n = pc().count?.() || 0; add('apps', n ? `Finds ${n} apps` : 'Finds my apps', n > 0, '');
    if (IS_WIN) { await look(true); add('windows', 'Sees my windows', known && !failed, failed || list.length + ' open'); }
    if (screen.getAllDisplays().length > 1) add('second', 'Second screen', true, 'keeps the normal desktop');
    let room = null, bad = ''; try { room = await inRoom('window.muriHealth ? window.muriHealth() : null'); } catch (e) { bad = e.message; }
    last = { at: Date.now(), why, ok: rows.every((r) => r.ok !== false) && !bad, version: app.getVersion(), windows: os.release(), electron: process.versions.electron, opens: started.room ? Math.round(started.room / 100) / 10 : 0, rows, room, bad, volume: vol, pictures: { ...seen, have: pics.size }, login: IS_WIN ? app.getLoginItemSettings({ path: process.execPath, args: [HERE] }).openAtLogin : null, displays: screen.getAllDisplays().map((d) => ({ size: d.size, scale: d.scaleFactor })), memory: app.getAppMetrics().map((m) => [m.type, Math.round(m.memory.workingSetSize / 1024)]) };
    try { fs.mkdirSync(CHECK, { recursive: true }); fs.writeFileSync(path.join(CHECK, 'report.json'), JSON.stringify(last, null, 1)); } catch (e) { /* the tag still shows it */ }
    send('desk:checkup', last); return last;
  }
  // CHECK-UP.bat: walk through the room, take a picture at each stop, and write down what happened.
  let walking = false;
  async function walk() {
    if (walking || !win()) return; walking = true; const log = []; try { fs.rmSync(CHECK, { recursive: true, force: true }); fs.mkdirSync(CHECK, { recursive: true }); } catch (e) { /* keep the old ones */ }
    await look(true); await shoot(); await checkup('CHECK-UP.bat'); const steps = await inRoom('window.muriHealth ? window.muriHealth.steps() : []').catch(() => []);
    for (const s of steps) { const t = Date.now(); let r = 'ok'; try { r = await inRoom(`window.muriHealth.run(${JSON.stringify(s)})`, 15000) || 'ok'; } catch (e) { r = 'failed: ' + e.message; } try { const img = await win().webContents.capturePage(); fs.writeFileSync(path.join(CHECK, s + '.jpg'), img.toJPEG(82)); } catch (e) { r += ' · no picture: ' + e.message; } log.push([s, r, Date.now() - t]); }
    const r = await checkup('CHECK-UP.bat'); r.walk = log; r.windowsOpen = list.map((w) => ({ app: w.app, min: w.min, picture: pics.has(w.h) })); try { fs.writeFileSync(path.join(CHECK, 'report.json'), JSON.stringify(r, null, 1)); } catch (e) { /* no disk */ } walking = false; return r;
  }
  // After sleep: join the desktop again if Windows dropped us, and draw. If the room doesn't answer, load it again.
  async function woke() {
    await sleep(5000); let s = '', ok = true; const desk = IS_WIN && cfg.desktopMode ? await ask('isdesk ' + hwnd()) : 'none';
    if (IS_WIN && cfg.desktopMode && !/^(Progman|WorkerW)$/.test(desk)) { ok = await reattach(); s = ok ? 'joined the desktop again' : 'could not join the desktop'; }
    try { await inRoom('window.muriHealth ? window.muriHealth.wake() : 1', 6000); } catch (e) { s = 'opened again by itself'; win()?.webContents.reload(); }
    cfg.wake = { t: Date.now(), ok, s }; saveCfg(); setTimeout(() => checkup('after sleep'), 4000);
  }

  /* ---------- a look inside a file ---------- */
  const TEXT = /\.(txt|md|markdown|json|jsonc|js|mjs|cjs|jsx|ts|tsx|css|scss|html?|xml|ya?ml|toml|ini|cfg|conf|env\.example|py|java|kt|dart|c|h|cpp|hpp|cs|go|rs|rb|php|sh|ps1|bat|cmd|sql|log|srt|vtt|ino|asc|net|cir|gitignore|editorconfig)$/i;
  const jpeg = (img, max = 1500) => { const s = img.getSize(), k = Math.min(1, max / Math.max(s.width, s.height)); return 'data:image/jpeg;base64,' + (k < 1 ? img.resize({ width: Math.round(s.width * k), quality: 'best' }) : img).toJPEG(86).toString('base64'); };
  const words = (xml, para) => xml.replace(new RegExp('</' + para + '>', 'g'), '\n').replace(/<w:tab\/>/g, '\t').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, '’').replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n').trim();
  async function peek(p) {
    if (typeof p !== 'string' || !path.isAbsolute(p)) return { ok: false, error: 'Nothing to show' }; let st; try { st = fs.statSync(p); } catch (e) { return { ok: false, error: 'That file isn’t there any more' }; }
    const name = path.basename(p), ext = path.extname(p).toLowerCase(), base = { ok: true, name, ext: ext.slice(1).toUpperCase(), size: st.size, t: st.mtimeMs };
    try {
      if (st.isDirectory()) { const all = fs.readdirSync(p, { withFileTypes: true }).filter((d) => !/^(desktop\.ini|thumbs\.db)$/i.test(d.name)); return { ...base, ext: 'Folder', kind: 'list', count: all.length, rows: all.sort((a, b) => b.isDirectory() - a.isDirectory() || a.name.localeCompare(b.name)).slice(0, 40).map((d) => ({ n: d.name, d: d.isDirectory() })) }; }
      if (/^\.(png|jpe?g|webp|bmp|ico)$/.test(ext)) { const img = nativeImage.createFromPath(p); if (!img.isEmpty()) return { ...base, kind: 'image', url: jpeg(img), dims: Object.values(img.getSize()).join(' × ') }; }
      if (/^\.(gif|svg|avif|webp)$/.test(ext) && st.size < 12e6) return { ...base, kind: 'image', url: `data:image/${ext === '.svg' ? 'svg+xml' : ext.slice(1)};base64,` + fs.readFileSync(p).toString('base64') };
      if (/^\.(csv|tsv)$/.test(ext)) { const s = head(p, 60000), sep = ext === '.tsv' ? '\t' : ','; return { ...base, kind: 'table', rows: s.split(/\r?\n/).slice(0, 40).map((l) => cells(l, sep).slice(0, 10)) }; }
      if (TEXT.test(name) || !ext) { const s = head(p, 24000); if (!/\u0000/.test(s)) return { ...base, kind: 'text', code: !/\.(txt|md|markdown|srt|log)$/i.test(name) && !!ext, text: s }; }
      if (ext === '.docx' && st.size < 60e6) return { ...base, kind: 'text', text: words(readZip(fs.readFileSync(p)).get('word/document.xml').read().toString('utf8'), 'w:p').slice(0, 12000) };
      if (ext === '.pptx' && st.size < 200e6) { const z = readZip(fs.readFileSync(p)); const th = z.get('docProps/thumbnail.jpeg'); const slides = [...z.keys()].filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k)).sort((a, b) => a.match(/\d+/)[0] - b.match(/\d+/)[0]); if (th) return { ...base, kind: 'image', url: 'data:image/jpeg;base64,' + th.read().toString('base64'), dims: slides.length + ' slides' }; return { ...base, kind: 'text', text: slides.slice(0, 12).map((k, i) => `${i + 1}. ` + words(z.get(k).read().toString('utf8'), 'a:p')).join('\n\n') }; }
      if (ext === '.xlsx' && st.size < 40e6) return { ...base, kind: 'table', rows: sheet(readZip(fs.readFileSync(p))) };
      if (ext === '.pdf') { const url = await pdf(p, st); if (url) return { ...base, kind: 'image', page: true, url }; }
      const th = await nativeImage.createThumbnailFromPath(p, { width: 900, height: 900 }).catch(() => null); if (th && !th.isEmpty() && /^\.(mp4|mov|mkv|avi|webm|heic|psd|ai|blend|glb|stl|cr2|nef|arw|dng|tiff?)$/.test(ext)) return { ...base, kind: 'image', url: jpeg(th) };
    } catch (e) { base.why = e.message; }
    return { ...base, kind: 'info', icon: await iconFor(p, ext).catch(() => '') };
  }
  function head(p, n) { const f = fs.openSync(p, 'r'), b = Buffer.alloc(n), k = fs.readSync(f, b, 0, n, 0); fs.closeSync(f); return b.subarray(0, k).toString('utf8').replace(/^\uFEFF/, ''); }
  function cells(l, sep) { const out = []; let s = '', q = false; for (let i = 0; i < l.length; i++) { const c = l[i]; if (q) { if (c === '"') { if (l[i + 1] === '"') { s += '"'; i++; } else q = false; } else s += c; } else if (c === '"') q = true; else if (c === sep) { out.push(s); s = ''; } else s += c; } out.push(s); return out; }
  function sheet(z) {
    const un = (s) => words(s, 'x-none'); const shared = z.get('xl/sharedStrings.xml') ? [...z.get('xl/sharedStrings.xml').read().toString('utf8').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => un(m[1])) : []; const k = [...z.keys()].filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort()[0]; const x = z.get(k).read().toString('utf8'), rows = [];
    for (const m of x.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) { const row = []; for (const c of m[1].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) { const col = [...c[1]].reduce((a, q) => a * 26 + q.charCodeAt(0) - 64, 0) - 1; if (col > 9) continue; const v = (c[3] || '').match(/<v>([\s\S]*?)<\/v>/); row[col] = /t="s"/.test(c[2]) ? shared[Number(v?.[1])] || '' : v ? un(v[1]) : un(c[3] || ''); } rows.push(Array.from(row, (v) => v || '')); if (rows.length >= 40) break; } return rows;
  }
  const pdfs = new Map(); let pdfWin = null, pdfT = null, pdfQ = Promise.resolve();
  function pdf(p, st) { const k = p + st.mtimeMs; if (pdfs.has(k)) return Promise.resolve(pdfs.get(k)); const job = pdfQ.then(() => page(p)).then((u) => { if (u) { pdfs.set(k, u); if (pdfs.size > 12) pdfs.delete(pdfs.keys().next().value); } return u; }).catch(() => null); pdfQ = job; return job; }
  async function page(p) { // Chromium's own PDF viewer, in a window nobody sees, photographed once
    if (!pdfWin || pdfWin.isDestroyed()) { pdfWin = new BrowserWindow({ width: 900, height: 1230, show: false, frame: false, skipTaskbar: true, focusable: false, webPreferences: { plugins: true, sandbox: true, contextIsolation: true, nodeIntegration: false, offscreen: true, partition: 'pdf' } }); pdfWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); }
    clearTimeout(pdfT); pdfT = setTimeout(() => { if (pdfWin && !pdfWin.isDestroyed()) pdfWin.destroy(); pdfWin = null; }, 60000); const w = pdfWin; let img = null; const paint = (e, d, i) => { img = i; }; w.webContents.on('paint', paint);
    try { await w.loadURL(pathToFileURL(p).href + '#toolbar=0&navpanes=0&scrollbar=0&view=Fit'); let same = 0, lastSum = ''; for (let i = 0; i < 24 && same < 3; i++) { await sleep(150); if (!img) continue; const sum = crypto.createHash('md5').update(img.resize({ width: 60 }).toBitmap()).digest('hex'); same = sum === lastSum ? same + 1 : 0; lastSum = sum; } } finally { w.webContents.off('paint', paint); }
    if (!img || img.isEmpty()) return null; return jpeg(trim(img));
  }
  function trim(img) { // keep the page, cut the viewer's dark border and scroll bar away
    const { width: w, height: h } = img.getSize(), b = img.toBitmap(), k = Math.max(1, Math.round(Math.sqrt(b.length / 4 / (w * h)))), W = w * k, H = h * k; const light = (x, y) => { const i = (y * W + x) * 4; return b[i] > 215 && b[i + 1] > 215 && b[i + 2] > 215; };
    const run = (n, m, at) => { let best = [0, 0], s = -1, gap = 0; for (let i = 0; i <= n; i++) { let c = 0; if (i < n) for (let j = 0; j < m; j += 8) c += at(i, j); if (i < n && c > m / 8 * 0.3) { if (s < 0) s = i; gap = 0; } else if (s >= 0 && (++gap > n * 0.012 || i === n)) { if (i - gap - s > best[1] - best[0]) best = [s, i - gap]; s = -1; } } return best; }; // the longest stretch that is mostly paper
    const [x0, x1] = run(W, H, (i, j) => light(i, j)), [y0, y1] = run(H, W, (i, j) => light(j, i)); if (x1 - x0 < W * 0.3 || y1 - y0 < H * 0.3) return img; return img.crop({ x: Math.ceil(x0 / k), y: Math.ceil(y0 / k), width: Math.floor((x1 - x0) / k), height: Math.floor((y1 - y0) / k) });
  }
  // the newest things in a project's folder, to lay on its mat
  function newest(dir, n = 4) {
    const out = [], q = [[dir, 0]]; let seen = 0; while (q.length && seen < 5000) { const [d, k] = q.shift(); let es = []; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { continue; } for (const e of es) { if (++seen > 5000) break; if (/^[.~$]/.test(e.name) || /^(node_modules|dist|build|out|coverage|venv|__pycache__|target|android|ios|desktop\.ini|thumbs\.db|package-lock\.json|pnpm-lock\.yaml|yarn\.lock|next-env\.d\.ts)$/i.test(e.name)) continue; const f = path.join(d, e.name); if (e.isDirectory()) { if (k < 4) q.push([f, k + 1]); continue; } if (/\.(lnk|url|exe|dll|tmp|lock|map|pyc|zip|rar|7z|log)$/i.test(e.name)) continue; try { out.push({ name: e.name, path: f, t: fs.statSync(f).mtimeMs }); } catch (x) { /* gone */ } } }
    return out.sort((a, b) => b.t - a.t).slice(0, n);
  }

  /* ---------- new versions ---------- */
  const REPO = PKG.muri?.updates || ''; const newer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
  const DROP = path.join(HERE, 'updates'), OLD = path.join(HERE, 'previous'); let found = null;
  const inside = (buf) => { const z = readZip(buf); const pk = [...z.keys()].filter((k) => /(^|\/)package\.json$/.test(k) && !/node_modules/.test(k)).sort((a, b) => a.length - b.length)[0]; if (!pk) throw new Error('There is no Muri in that file'); const j = JSON.parse(z.get(pk).read().toString('utf8')); if (j.name !== PKG.name) throw new Error('There is no Muri in that file'); const root = pk.slice(0, -'package.json'.length); const news = z.get(root + 'NEWS.md')?.read().toString('utf8') || ''; return { z, root, pkg: j, notes: lines(news) }; };
  const lines = (md) => (String(md).split(/^## /m)[1] || String(md)).split(/\r?\n/).filter((l) => /^\s*[-*] /.test(l)).map((l) => l.replace(/^\s*[-*] /, '').replace(/[*_`]/g, '').trim().slice(0, 60)).slice(0, 5);
  async function updates(asked) {
    let best = null; try { for (const f of fs.readdirSync(DROP).filter((x) => /\.zip$/i.test(x))) { try { const i = inside(fs.readFileSync(path.join(DROP, f))); if (newer(i.pkg.version, app.getVersion()) && (!best || newer(i.pkg.version, best.version))) best = { version: i.pkg.version, notes: i.notes, file: path.join(DROP, f) }; } catch (e) { console.error('update', f, e.message); } } } catch (e) { /* no updates folder */ }
    if (REPO && (asked || cfg.lookForUpdates !== false)) { try { const r = await net.fetch('https://api.github.com/repos/' + REPO + '/releases/latest', { headers: { accept: 'application/vnd.github+json', 'user-agent': 'Muri' } }); if (r.ok) { const j = await r.json(), v = String(j.tag_name || '').replace(/^v/, ''), a = (j.assets || []).find((x) => /\.zip$/i.test(x.name) && /^sha256:[0-9a-f]{64}$/.test(x.digest || '')); if (a && newer(v, app.getVersion()) && (!best || newer(v, best.version))) best = { version: v, notes: lines(j.body), url: a.browser_download_url, sha: a.digest.slice(7), size: a.size }; } } catch (e) { /* offline */ } }
    found = best && cfg.skip !== best.version ? best : asked ? best : null; tellUpdate(); return state();
  }
  const state = () => ({ now: app.getVersion(), next: found ? { version: found.version, notes: found.notes } : null, old: cfg.updated && fs.existsSync(path.join(OLD, 'package.json')) ? { version: cfg.updated.from, at: cfg.updated.at } : null }); const tellUpdate = () => send('desk:update', state());
  const KEEP = new Set(['node_modules', 'previous', 'updates', '.git']); // never copied, never replaced
  function copyApp(from, to) { fs.mkdirSync(to, { recursive: true }); for (const n of fs.readdirSync(from)) if (!KEEP.has(n)) fs.cpSync(path.join(from, n), path.join(to, n), { recursive: true }); }
  async function install() {
    if (!found) return { ok: false, error: 'There is no new version' };
    try {
      let buf; if (found.file) buf = fs.readFileSync(found.file); else { if (found.size > 300e6) throw new Error('That file is too big'); const r = await net.fetch(found.url); if (!r.ok) throw new Error('The download failed'); buf = Buffer.from(await r.arrayBuffer()); if (crypto.createHash('sha256').update(buf).digest('hex') !== found.sha) throw new Error('The download was damaged, so it wasn’t used'); }
      const { z, root, pkg } = inside(buf); const want = String(pkg.dependencies?.electron || pkg.devDependencies?.electron || '').match(/\d+/)?.[0]; if (want && Number(want) > Number(process.versions.electron.split('.')[0])) throw new Error('This one needs START-ROOM.bat to install it. Unzip it over this folder and run that.');
      const files = [...z.keys()].filter((k) => k.startsWith(root) && !KEEP.has(k.slice(root.length).split('/')[0])).map((k) => [k, path.join(HERE, k.slice(root.length))]); if (files.some(([, f]) => path.relative(HERE, f).startsWith('..') || path.isAbsolute(path.relative(HERE, f)))) throw new Error('That file isn’t safe to open');
      const data = files.map(([k, f]) => [f, z.get(k).read()]); // read everything first: a broken file stops here, before anything changes
      fs.rmSync(OLD, { recursive: true, force: true }); copyApp(HERE, OLD); for (const [f, d] of data) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f + '.new', d); fs.renameSync(f + '.new', f); }
      if (found.file) fs.rmSync(found.file, { force: true }); cfg.updated = { from: app.getVersion(), to: pkg.version, at: Date.now() }; cfg.skip = ''; cfg.tries = 0; saveCfg(); setTimeout(() => { app.relaunch(); quit(); }, 700); return { ok: true, version: pkg.version };
    } catch (e) { return { ok: false, error: e.message }; }
  }
  function goBack() { if (!fs.existsSync(path.join(OLD, 'package.json'))) return { ok: false, error: 'The old version isn’t here any more' }; try { const from = app.getVersion(); copyApp(OLD, HERE); cfg.skip = from; cfg.updated = null; cfg.tries = 0; saveCfg(); setTimeout(() => { app.relaunch(); quit(); }, 700); return { ok: true }; } catch (e) { return { ok: false, error: e.message }; } }
  function keep() { cfg.updated = null; saveCfg(); try { fs.rmSync(OLD, { recursive: true, force: true }); } catch (e) { /* in use */ } tellUpdate(); return state(); }

  function start() {
    if (IS_WIN) { const slow = () => powerMonitor.isOnBatteryPower() || cfg.mode === 'saver'; let n = 0; every(2000, () => { n++; if (isStill()) return; if (slow() && n % 2) return; if (isResting() && n % 3) return; look(); if (Date.now() - shotAt > (slow() ? 60000 : 20000)) shoot(); }); look().then(() => setTimeout(shoot, 1500)); }
    powerMonitor.on('resume', woke); powerMonitor.on('on-ac', () => send('desk:power', false)); powerMonitor.on('on-battery', () => send('desk:power', true));
    setTimeout(() => checkup('at the start'), 9000); every(24 * 3600e3, () => checkup('daily')); setTimeout(updates, 15000); every(24 * 3600e3, () => updates());
  }
  return { start, stop: () => timers.forEach(clearInterval), snapshot, pictures: () => Object.fromEntries([...pics].map(([h, p]) => [h, p.url])), act, volume, mute, vol: () => vol, checkup, last: () => last, walk, peek, newest, updates, state, install, goBack, keep, shoot, look, _pic: (h, url) => pics.set(h, { url }) };
};
